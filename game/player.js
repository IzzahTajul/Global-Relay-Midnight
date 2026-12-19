function readSave(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch {}
}
const prefs = {
  music: true, effects: true, musicVolume: 15, effectsVolume: 45, muted: false,
  motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  ...readSave('relaySettings', {})
}
const medals = [
  ['First Spark', 'Complete your first city.', '✦'],
  ['World Explorer', 'Discover all 14 landmarks.', '◎'],
  ['Perfect Traveller', 'Earn 18 stars in one relay.', '★'],
  ['Midnight Genius', 'Stage 6 first launch with 6s left or more. No hint or retry.', '☾'],
  ['Time-Zone Expert', 'Get both bonuses in one relay.', '◷'],
  ['Rocket Master', 'Land six perfect launches in a row.', '◆']
]
const storedMedals = readSave('relayMedals', [])
const unlocked = new Set(Array.isArray(storedMedals) ? storedMedals : [])
const lifetime = {stars:0, streak:0, tokens:0, ...readSave('relayMilestones', {})}
let pendingAwards = [], journeyAwards = []
function recordProgress(migrate = false) {
  lifetime.stars = Math.max(lifetime.stars, best, stars)
  lifetime.streak = Math.max(lifetime.streak, bestStreak)
  lifetime.tokens = Math.max(lifetime.tokens, bonusTokens)
  const earned = [discovered.size > 0, discovered.size === 14, lifetime.stars === 18,
    midnightGenius, lifetime.tokens === 2, lifetime.streak === 6]
  earned.forEach((yes, i) => {
    if (!yes || unlocked.has(i)) return
    unlocked.add(i)
    if (!migrate) {
      pendingAwards.push(medals[i][0])
      journeyAwards.push(medals[i][0])
    }
  })
  save('relayMedals', [...unlocked])
  save('relayMilestones', lifetime)
}
function displayAwards(state) {
  ui.award.hidden = true
  if (state !== 'map' || !pendingAwards.length) return
  ui.award.textContent = '★ Unlocked · ' + pendingAwards.join('  •  ')
  pendingAwards = []
  ui.award.hidden = false
  soundtrack.cue('badge')
}
function applySettings() {
  document.body.classList.toggle('reduced', prefs.motion)
  ui.sound.textContent = prefs.muted ? 'Sound off' : 'Sound on'
  ui.master.textContent = prefs.muted ? 'Unmute all' : 'Mute all'
  for (const id of ['music','effects','motion']) ui[id].checked = prefs[id]
  for (const type of ['music','effects']) {
    ui[type+'Volume'].value = prefs[type+'Volume']
    ui[type+'Level'].textContent = prefs[type+'Volume'] + '%'
  }
  soundtrack.mix()
}
function setPref(key,value) {
  prefs[key] = value
  save('relaySettings',prefs)
  applySettings()
}
function switchTab(id) {
  for (const btn of ui.dashboard.querySelectorAll('[data-tab]')) {
    const active = btn.dataset.tab === id
    btn.setAttribute('aria-pressed',active)
    ui[btn.dataset.tab].hidden = !active
  }
  ui.dashboard.querySelector('.pages').scrollTop = 0
}
function populateDashboard() {
  const metrics = [['Stage',(stop+1)+' / 6'],['Stars',stars+' / 18'],['Rockets',act().rockets],
    ['Perfect launches',perfects],['Perfect Streak',streak],['Bonus tokens',bonusTokens+' / 2']]
  ui.summary.innerHTML = '<div class="metrics">' + metrics.map(([label,value]) =>
    '<div><b>'+value+'</b>'+label+'</div>').join('') + '</div><p>Completed cities</p><div class="visited">' +
    (stageResults.map(r => r.city.city).join(' · ') || 'Your first city awaits') + '</div>'
  const counts = [Number(discovered.size > 0)+'/1', discovered.size+'/14', lifetime.stars+'/18',
    '0/1', lifetime.tokens+'/2', lifetime.streak+'/6']
  ui.badges.innerHTML = '<p>Lifetime · '+unlocked.size+'/6 badges · '+discovered.size+'/14 landmarks</p><div class="medals">' +
    medals.map(([name,desc,symbol],i) => '<div class="'+(unlocked.has(i)?'earned':'locked')+'"><i>'+symbol+
    '</i><div><b>'+name+'</b><small>'+desc+'</small><em>'+(unlocked.has(i)?'Unlocked':'Locked · '+counts[i])+'</em></div></div>').join('')+'</div>'
  ui.confirmHome.hidden = true
  ui.pauseActions.hidden = false
  switchTab('summary')
}
let pausedAnimations = []
function freezeVisuals() {
  pausedAnimations = ui.game.getAnimations({subtree:true}).filter(anim => anim.playState === 'running')
  for (const anim of pausedAnimations) anim.pause()
}
function thawVisuals() {
  for (const anim of pausedAnimations) if (anim.playState === 'paused') anim.play()
  pausedAnimations = []
}
function pauseRelay() {
  if (!['play','preview','bonus'].includes(phase)) return
  if (phase === 'play' && !syncPlayClock()) return
  if (phase === 'bonus' || phase === 'preview') {
    advanceClock()
    if (elapsed >= limit()) {
      if (phase === 'bonus') return resolveBonus(null)
      startPlayStage(stage())
    }
  }
  pausedFrom = phase
  phase = 'paused'
  soundtrack.freeze(true)
  freezeVisuals()
  populateDashboard()
  ui.dashboard.showModal()
  ui.resume.focus()
}
function resumeRelay() {
  if (phase !== 'paused' || document.hidden) return
  ui.dashboard.close()
  phase = pausedFrom
  last = performance.now()
  thawVisuals()
  soundtrack.freeze(false)
  if (phase === 'play') ui.action.focus()
  else ui.pause.blur()
}
function openAlbum() {
  if (!['home','end'].includes(phase)) return
  ui.albumCount.textContent = discovered.size + ' of 14 discovered'
  ui.shelf.replaceChildren()
  function select(c, button) {
    for (const tile of ui.shelf.children) tile.setAttribute('aria-pressed',tile===button)
    ui.exhibit.innerHTML = c ?
      '<img alt="" src="'+c.image+'"><div><h3>'+c.landmark+'</h3><b>'+c.city+', '+c.country+'</b><p>'+facts[c.id]+'</p></div>' :
      '<span>?</span><div><h3>Unknown landmark</h3><p>Complete a city to reveal its artwork and story.</p></div>'
  }
  for (const c of Relay25.cities) {
    const tile = document.createElement('button')
    const seen = discovered.has(c.id)
    tile.setAttribute('aria-label', seen ? c.landmark : 'Undiscovered landmark')
    tile.disabled = !seen
    if (seen) {
      tile.innerHTML = '<img src="'+c.image+'" alt="">'
      tile.onclick = () => select(c,tile)
    } else tile.textContent = '?'
    ui.shelf.append(tile)
  }
  const first = Relay25.cities.find(c => discovered.has(c.id))
  select(first,first && ui.shelf.children[first.id])
  ui.album.showModal()
  ui.closeAlbum.focus()
}

// Practice uses its own position, choices and result. Never create a journey or an attempt here.
let tutorialStatus = readSave('relayTutorial', '')
let practiceStep = 0, practiceStart = false, practicePosition = 0
function tutorial(fromPlay) {
  practiceStart = fromPlay
  practiceStep = 0
  show('practice','Find the Sydney Opera House','Look for white sails by the water. The matching city is Sydney.','Follow the spark')
  ui.progress.textContent = 'Practice • Untimed'
  ui.city.hidden = false
  ui.mystery.hidden = true
  applyModeVisual('full', Relay25.cities[0])
  ui.city.style.setProperty('--city-scale',1)
  ui.rail.hidden = false
  ui.rail.style.setProperty('--pz','35%')
  ui.rail.replaceChildren(ui.spark,...['Tokyo','Sydney','Paris','London'].map(name=>{
    const label = document.createElement('span')
    label.textContent = name
    return label
  }))
  practiceRail()
}
function practiceRail() {
  practicePosition = 3 - Math.abs(3 - (elapsed * 1.12) % 6)
  ui.spark.style.left = (12.5 + 25 * practicePosition) + '%'
  ;[...ui.rail.children].slice(1).forEach((el,i)=>el.classList.toggle('active',Math.abs(practicePosition-i)<=.45))
}
function practiceAction() {
  if (practiceStep === 0) {
    practiceStep = 1
    ui.title.textContent = 'Launch when Sydney glows'
    ui.hint.textContent = 'Follow the spark. Tap Launch or press Space. Aim for the centre diamond ◆ for perfect timing.'
    ui.action.textContent = 'Launch'
  } else if (practiceStep === 1) {
    const distance = Math.abs(practicePosition-1)
    if (distance > .45) {
      ui.hint.textContent = 'Wait for Sydney to turn gold, then launch. Try again for free!'
      soundtrack.cue('miss')
      return
    }
    practiceStep = 2
    soundtrack.cue(distance <= .175 ? 'perfect' : 'hit')
    ui.title.textContent = distance <= .175 ? 'Perfect timing!' : 'Sydney reached!'
    ui.hint.textContent = 'Each stage starts with 3 rockets. A miss costs 1. A hint costs 1 and removes a wrong city. The clock keeps running.'
    ui.action.textContent = 'Scoring'
  } else if (practiceStep === 2) {
    practiceStep = 3
    ui.title.textContent = 'Earn up to 3 stars per city'
    ui.hint.textContent = '★ Finish the stage   ★ Hit on your first launch without retrying   ★ Land a perfect launch. Hints keep your first-launch star available.'
    ui.action.textContent = practiceStart ? 'Start relay' : 'Done'
    ui.skip.hidden = true
  } else exitPractice('completed')
}
function exitPractice(status) {
  tutorialStatus = status
  save('relayTutorial',status)
  if (practiceStart) startJourney()
  else goHome()
}
function setupPlayer() {
  applySettings()
  recordProgress(true)
  for (const id of ['music','effects','motion','musicVolume','effectsVolume']) {
    ui[id].oninput = () => setPref(id,ui[id].type === 'range' ? ui[id].valueAsNumber : ui[id].checked)
  }
  ui.sound.onclick = ui.master.onclick = e => {
    setPref('muted',!prefs.muted)
    e.currentTarget.blur()
  }
  ui.pause.onclick = pauseRelay
  ui.resume.onclick = resumeRelay
  ui.dashboard.oncancel = e => {
    e.preventDefault()
    if (!ui.confirmHome.hidden) ui.stay.click()
    else resumeRelay()
  }
  for (const btn of ui.dashboard.querySelectorAll('[data-tab]')) btn.onclick = () => switchTab(btn.dataset.tab)
  ui.leave.onclick = () => {
    ui.pauseActions.hidden = true
    ui.confirmHome.hidden = false
    ui.stay.focus()
  }
  ui.stay.onclick = () => {
    ui.pauseActions.hidden = false
    ui.confirmHome.hidden = true
    ui.resume.focus()
  }
  ui.abandon.onclick = () => {
    ui.dashboard.close()
    pausedAnimations = []
    soundtrack.reset()
    soundtrack.freeze(false)
    goHome()
  }
  ui.collect.onclick = openAlbum
  ui.closeAlbum.onclick = () => ui.album.close()
  ui.album.onclose = () => { ui.shelf.replaceChildren(); ui.exhibit.replaceChildren() }
  ui.how.onclick = () => tutorial(false)
  ui.skip.onclick = () => exitPractice('skipped')
  document.addEventListener('click',e=>{if(e.isTrusted) soundtrack.unlock()},true)
  document.addEventListener('keydown',e=>{if(e.isTrusted && !e.repeat) soundtrack.unlock()},true)
}
