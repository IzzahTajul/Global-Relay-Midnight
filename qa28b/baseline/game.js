const facts = [
  'Its distinctive white roofs resemble sails on Sydney Harbour.',
  'This orange-and-white tower stands 333 metres tall and was built to broadcast radio and TV signals.',
  'A two-storey skybridge links its twin towers at the 41st and 42nd floors.',
  'Built for the 1889 World’s Fair, its iron lattice expands slightly in summer heat.',
  'Its twin bascules lift apart to let tall ships pass along the River Thames.',
  'In 1931, an airship briefly docked at the mast atop this 102-storey Art Deco building.',
  'Standing 828 metres tall, it is the tallest structure ever built.',
  'Its three hotel towers are topped by a 340-metre-long SkyPark.',
  'Its glass-floored observation deck looks straight down over Toronto from 342 metres.',
  'Its International Orange paint helps it stand out through San Francisco’s coastal fog.',
  'Soft ground beneath its foundation caused the bell tower to tilt during construction in 1178.',
  'Carved into a hillside in the 2nd century CE, its stone tiers seat 6,000 spectators.',
  'Its open concrete latticework is shaped like a traditional Egyptian lotus plant.',
  'Eleven spheres of varying sizes rise along its columns above Shanghai’s Pudong skyline.'
]
const STAGE_META = {
  full: ['Landmark Discovery', 'Which city is this?'],
  shadow: ['Shadow Mystery', 'Can you recognise this silhouette?'],
  detail: ['Spot the Detail', 'Which landmark does this belong to?'],
  memory: ['Flash Memory', 'Which city did you see?'],
  detective: ['City Detective', 'Can you solve the clues?'],
  midnight: ['Midnight Challenge', 'Can you recognise it before midnight?']
}
const STAGE6_NAMES = {
  puzzle: 'Puzzle Reveal',
  fog: 'Midnight Fog',
  spotlight: 'Moving Spotlight',
  scrambled: 'Scrambled Landmark'
}
const FOG_H = [[10, .15], [8, .30], [6, .50], [5, .65], [4, .85], [3, 1.00], [0, 1.00]]
const FOG_B = [[10, .35], [8, .45], [6, .60], [5, .75], [4, .90], [3, 1.00], [0, 1.00]]
const SPOT_D = [[10, .25], [8, .35], [6, .45], [5, .60], [4, .80], [3, 1.00], [0, 1.00]]
const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id, el]))
let journey = [], act = null, stageResults = [], crossed = new Set(), bonusDone = new Set()
let lastMiss = -Infinity
let phase = 'loading', stop = 0, stars = 0, best = 0, streak = 0, bestStreak = 0, perfects = 0, lastEarned = 0, bonusTokens = 0
let midnightGenius = false, s6Retried = false
let elapsed = 0, start = 0, dir = 1, spark = 0, pausedHint = '', pausedFrom = 'play', lastCount = 6
let memoryPeek = 0, revealBonus = 0, maxReveal = 0, bonusQ = null
let discovered = new Set()
let audio, audible = true, last = performance.now()
try {
  best = Number(localStorage.relayBest || 0)
  const saved = JSON.parse(localStorage.relayDiscovered || '[]')
  if (Array.isArray(saved)) discovered = new Set(saved)
} catch {}
function ensureAudio() {
  if (!audio && window.AudioContext) audio = new AudioContext()
  audio?.resume()
}
function beep(hz, delay = 0, dur = .24) {
  if (!audio || !audible) return
  const t = audio.currentTime + delay
  const voice = audio.createOscillator()
  const gain = audio.createGain()
  voice.frequency.value = hz
  gain.gain.setValueAtTime(.08, t)
  gain.gain.exponentialRampToValueAtTime(.001, t + dur)
  voice.connect(gain).connect(audio.destination)
  voice.start(t)
  voice.stop(t + dur + .01)
}
function stage() { return journey[stop] }
function limit() {
  if (phase === 'preview') return Relay25.DIFFICULTY.previewSeconds
  if (phase === 'bonus') return Relay25.DIFFICULTY.bonusSeconds
  return stage() ? stage().seconds : 15
}
function show(state, title, hint, button) {
  phase = state
  document.body.dataset.phase = state
  document.body.dataset.mode = stage() ? stage().mode : ''
  if (state === 'win' || state === 'end') celebrate(state === 'end', state === 'win' && midnightGenius && stop === 5)
  else stopCelebrate()
  const showKicker = ['play', 'preview'].includes(state) && stage()
  ui.kicker.hidden = !showKicker
  if (showKicker) {
    const st = stage()
    ui.kicker.textContent = st.mode === 'midnight' && st.variant ? STAGE6_NAMES[st.variant] : STAGE_META[st.mode][0]
  }
  ui.title.textContent = title
  ui.sub.hidden = state !== 'map'
  ui.factCard.hidden = state !== 'map'
  ui.hint.textContent = hint
  ui.action.hidden = !button
  ui.action.textContent = button || ''
  ui.homeBtn.hidden = state !== 'end'
  ui.hintBtn.hidden = !(state === 'play' && act && act().canHint)
  ui.rockets.hidden = state !== 'play'
  ui.bonusCard.hidden = !['bonus', 'bonus_result'].includes(state)
  ui.results.hidden = state !== 'end'
  ui.cover.hidden = state !== 'home'
  ui.city.hidden = !['play', 'preview', 'win', 'guide'].includes(state)
  if (state !== 'play') {
    ui.city.className = state === 'win' ? 'win' : ''
    ui.scanline.hidden = true
    ui.puzzleGrid.hidden = true
    ui.scrambleBox.hidden = true
  }
  if (state === 'guide' && stage()) ui.cityArt.style.backgroundImage = 'url(' + stage().city.image + ')'
  ui.map.toggleAttribute('hidden', !['map', 'end', 'final'].includes(state))
  ui.routeKey.hidden = true
  ui.rail.hidden = state !== 'play'
  ui.pause.hidden = !['play', 'preview', 'bonus'].includes(state)
  ui.timer.textContent = ''
  ui.timer.style.setProperty('--fuse', '0%')
  ui.progress.textContent = state === 'home' ? 'Best ★ ' + best + ' • ' + discovered.size + '/14' : 'Stop ' + (stop + 1) + '/6 • ★ ' + stars
  if (state === 'map' || state === 'final') drawRoute(journey, stop)
  elapsed = 0
  last = performance.now()
}
function updateHud() {
  if (!act) return
  const st = act()
  ui.rockets.textContent = '🚀'.repeat(st.rockets)
  ui.hintBtn.hidden = !(phase === 'play' && st.canHint)
  ui.progress.textContent = 'Stop ' + (stop + 1) + '/6 • ★ ' + stars
}
function applyModeVisual(mode, city, variant) {
  ui.cityArt.style.backgroundImage = 'url(' + city.image + ')'
  ui.cityArt.style.filter = ''
  ui.cityArt.style.removeProperty('--zoom')
  ui.city.style.removeProperty('--fog-top')
  ui.city.style.removeProperty('--fog-bright')
  ui.city.style.removeProperty('--spot-r')
  ui.city.style.removeProperty('--spot-x')
  ui.city.style.removeProperty('--spot-y')
  ui.puzzleGrid.hidden = true
  ui.scrambleBox.hidden = true
  ui.scanline.hidden = true
  ui.scanline.className = ''
  if (mode === 'detail' && city.focal) {
    ui.cityArt.style.setProperty('--fx', city.focal[0] + '%')
    ui.cityArt.style.setProperty('--fy', city.focal[1] + '%')
  }
  if (mode === 'midnight') {
    ui.city.className = variant || 'fog'
    if (variant === 'fog') {
      ui.scanline.hidden = false
      ui.scanline.className = 'fog'
    } else if (variant === 'puzzle') {
      ui.puzzleGrid.hidden = false
      ui.puzzleGrid.replaceChildren(...Array.from({ length: 16 }, () => {
        const d = document.createElement('div')
        d.className = 'puz-tile'
        return d
      }))
    } else if (variant === 'scrambled') {
      ui.scrambleBox.hidden = false
      ui.cityArt.style.backgroundImage = 'none'
      ui.scrambleBox.replaceChildren(...Array.from({ length: 9 }, (_, i) => {
        const d = document.createElement('div')
        d.className = 'scr-tile'
        d.style.backgroundImage = 'url(' + city.image + ')'
        d.style.backgroundPosition = ((i % 3) * 50) + '% ' + (Math.floor(i / 3) * 50) + '%'
        return d
      }))
    }
  } else {
    ui.city.className = mode === 'full' ? '' : mode
  }
}
function interpKeys(keys, rem) {
  if (rem >= keys[0][0]) return keys[0][1]
  for (let i = 0; i < keys.length - 1; i++) {
    const [t1, v1] = keys[i], [t2, v2] = keys[i + 1]
    if (rem <= t1 && rem >= t2) return v1 + (v2 - v1) * ((t1 - rem) / (t1 - t2))
  }
  return keys[keys.length - 1][1]
}
function updateMidnightReveal(rem) {
  const st = stage()
  if (!st || st.mode !== 'midnight') return
  const v = st.variant
  // Switch directly to the intact image at the deadline, even mid-transition.
  if (rem <= 3) {
    if (ui.city.className) applyModeVisual('full', st.city)
    return
  }
  const [top, bot] = st.city.bounds || [5, 95]
  if (v === 'puzzle') {
    const base = rem > 9 ? 3 : rem > 8 ? 4 : rem > 7 ? 5 : rem > 6 ? 6 : rem > 5 ? 8 : rem > 4 ? 10 : rem > 3 ? 13 : 16
    const count = Math.max(maxReveal, Math.min(16, base + revealBonus))
    maxReveal = count
    const tiles = ui.puzzleGrid.children
    for (let i = 0; i < count; i++) tiles[st.puzzleOrder[i]].classList.add('open')
  } else if (v === 'fog') {
    const p = Math.max(maxReveal, Math.min(1, interpKeys(FOG_H, rem) + revealBonus))
    maxReveal = p
    const b = Math.min(1, interpKeys(FOG_B, rem) + revealBonus * .5)
    const fogTop = bot - (bot - top) * p
    ui.city.style.setProperty('--fog-top', fogTop.toFixed(2) + '%')
    ui.city.style.setProperty('--fog-bright', b.toFixed(2))
    ui.scanline.hidden = p >= 1 || phase !== 'play'
  } else if (v === 'spotlight') {
    const d = Math.max(maxReveal, Math.min(1, interpKeys(SPOT_D, rem) + revealBonus))
    maxReveal = d
    if (d >= 1) {
      ui.city.className = ''
    } else {
      ui.city.className = 'spotlight'
      const rPct = (d * (bot - top) / 2).toFixed(2) + '%'
      ui.city.style.setProperty('--spot-r', rPct)
      const focals = st.city.spotFocals || [[50, 50]]
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
      let sx = focals[0][0], sy = focals[0][1]
      if (!reduce && focals.length > 1) {
        const cycle = (elapsed * .55) % focals.length
        const i0 = Math.floor(cycle), i1 = (i0 + 1) % focals.length, f = cycle - i0
        sx = focals[i0][0] + (focals[i1][0] - focals[i0][0]) * f
        sy = focals[i0][1] + (focals[i1][1] - focals[i0][1]) * f
      }
      ui.city.style.setProperty('--spot-x', sx.toFixed(1) + '%')
      ui.city.style.setProperty('--spot-y', sy.toFixed(1) + '%')
    }
  } else if (v === 'scrambled') {
    const base = rem > 9 ? 0 : rem > 8 ? 1 : rem > 7 ? 2 : rem > 6 ? 3 : rem > 5 ? 4 : rem > 4 ? 5 : rem > 3 ? 7 : 9
    const fixed = Math.max(maxReveal, Math.min(9, base + revealBonus))
    maxReveal = fixed
    const perm = st.scrambleSeq[fixed]
    const pieces = ui.scrambleBox.children
    for (let slot = 0; slot < 9; slot++) {
      const pieceId = perm[slot]
      const el = pieces[pieceId]
      el.style.left = ((slot % 3) * 33.3333) + '%'
      el.style.top = (Math.floor(slot / 3) * 33.3333) + '%'
    }
  }
}
function startPlayStage(st) {
  if (st.mode === 'memory') {
    ui.cityArt.style.backgroundImage = 'none'
    ui.cityArt.style.filter = ''
    ui.city.className = 'clue'
    ui.mystery.hidden = false
    ui.scanline.hidden = true
  } else {
    ui.mystery.hidden = true
    applyModeVisual(st.mode, st.city, st.variant)
  }
  const initialHint = st.mode === 'detective' ? st.clues[0] : 'Launch when the spark reaches your city.'
  show('play', STAGE_META[st.mode][1], initialHint, 'Launch')
  updateHud()
  drawRail()
}
function begin(isRetry = false) {
  const st = stage()
  if (stop === 5 && isRetry) s6Retried = true
  lastMiss = -Infinity
  act = Relay25.attempt(isRetry)
  crossed = new Set()
  memoryPeek = 0
  revealBonus = 0
  maxReveal = 0
  ui.rail.style.setProperty('--pz', (st.perfectWidth * 100) + '%')
  ui.rail.replaceChildren(ui.spark, ...st.options.map(opt => {
    const label = document.createElement('span')
    label.textContent = opt.city
    return label
  }))
  ui.mystery.hidden = true
  ui.city.style.setProperty('--city-scale', st.mode === 'detail' || st.mode === 'midnight' ? 1 : 1.18)
  start = Math.random() * 6
  dir = Math.random() < .5 ? 1 : -1
  if (st.mode === 'memory') {
    applyModeVisual('full', st.city)
    show('preview', 'Remember this landmark!', 'Answers appear in 3 seconds…', '')
    drawPreviewTimer()
  } else {
    startPlayStage(st)
  }
}
function drawPreviewTimer() {
  const rem = Math.max(1, Math.ceil(Relay25.DIFFICULTY.previewSeconds - elapsed))
  ui.timer.textContent = '0:' + String(rem).padStart(2, '0')
  ui.timer.style.setProperty('--fuse', 25 * Math.max(0, 1 - elapsed / Relay25.DIFFICULTY.previewSeconds) + '%')
  ui.hint.textContent = 'Memorise the landmark! (' + rem + 's)'
}
function drawRail() {
  const st = stage()
  if (!st) return
  const rem = Math.max(0, st.seconds - elapsed)
  ui.timer.style.setProperty('--fuse', 25 * (rem / st.seconds) + '%')
  if (st.mode === 'midnight') updateMidnightReveal(rem)
  const travel = (((start + dir * elapsed * st.speed) % 6) + 6) % 6
  spark = 3 - Math.abs(3 - travel)
  ui.spark.style.left = (12.5 + 25 * spark) + '%'
  const landHalf = st.landingWidth / 2
  Array.from(ui.rail.children).slice(1).forEach((el, i) => el.classList.toggle('active', !crossed.has(i) && Math.abs(i - spark) <= landHalf))
  ui.timer.textContent = '0:' + String(Math.max(1, Math.ceil(rem))).padStart(2, '0')
}
function failStage(msg) {
  streak = 0
  beep(150)
  show('failed', 'Stage failed!', msg, 'Try again')
}
function handleMiss() {
  // Ignore rapid repeat misses without locking out a valid passing target.
  const now = performance.now()
  if (now - lastMiss < 300) return
  lastMiss = now
  const st = stage()
  const res = act('miss')
  streak = 0
  beep(180)
  updateHud()
  if (res.status === 'failed') return failStage('Out of rockets! Try this stage again with 3 fresh rockets.')
  if (st.mode === 'midnight') {
    if (st.variant === 'puzzle') revealBonus += res.misses === 1 ? 2 : 3
    else if (st.variant === 'scrambled') revealBonus += res.misses === 1 ? 1 : 2
    else revealBonus += res.misses === 1 ? .10 : .15
    updateMidnightReveal(Math.max(0, st.seconds - elapsed))
  }
  if (res.misses === 1) {
    ui.hint.textContent = st.clues[1]
  } else {
    if (st.mode !== 'midnight') {
      ui.mystery.hidden = true
      ui.city.style.setProperty('--city-scale', 1.18)
      applyModeVisual('full', st.city)
    }
    ui.hint.textContent = st.clues[2]
  }
}
function advanceClock() {
  const now = performance.now()
  elapsed += Math.max(0, now - last) / 1000
  last = now
}
function syncPlayClock() {
  advanceClock()
  if (checkExpired()) return false
  drawRail()
  return true
}
function checkExpired() {
  if (elapsed >= limit()) {
    act('timeout')
    failStage('Time’s up! Try this stage again with 3 fresh rockets.')
    return true
  }
  return false
}
function launch() {
  if (phase !== 'play') return
  if (!syncPlayClock()) return
  const st = stage()
  const slot = Math.round(spark)
  const distance = Math.abs(spark - slot)
  if (distance > st.landingWidth / 2) return handleMiss()
  if (crossed.has(slot)) {
    beep(220)
    ui.hint.textContent = 'Removed city — wait for another!'
    return
  }
  if (st.options[slot].id !== st.city.id) return handleMiss()
  const perfect = distance <= st.perfectWidth / 2
  const remAtWin = st.seconds - elapsed
  const wasFirst = act().misses === 0 && !act().used && !s6Retried
  const res = act(perfect ? 'perfect' : 'hit')
  if (res.status !== 'won') return
  if (stop === 5 && wasFirst && remAtWin >= 6) midnightGenius = true
  if (perfect) perfects++
  streak = perfect ? streak + 1 : 0
  bestStreak = Math.max(bestStreak, streak)
  lastEarned = res.stars
  stars += res.stars
  stageResults[stop] = { city: st.city, stars: res.stars, mode: st.mode, perfect }
  discovered.add(st.city.id)
  try { localStorage.relayDiscovered = JSON.stringify([...discovered]) } catch {}
  beep(perfect ? 1040 : 880)
  ui.mystery.hidden = true
  ui.scanline.hidden = true
  ui.city.style.setProperty('--city-scale', 1.2)
  applyModeVisual('full', st.city)
  ui.cityArt.style.filter = 'brightness(1.25)'
  const comboTxt = streak >= 2 ? ' • Combo x' + streak + '!' : ''
  show('win', perfect ? 'Perfect timing!' + comboTxt : 'Midnight reached!', st.city.landmark + ' • ' + '★'.repeat(res.stars))
}
function formatClock(diffHours) {
  const day = diffHours >= 0 ? '1 January' : '31 December'
  const h24 = ((diffHours % 24) + 24) % 24
  const ampm = h24 < 12 ? 'AM' : 'PM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return h12 + ':00 ' + ampm + ', ' + day
}
function buildBonusQuestion() {
  const completed = journey.slice(0, stop + 1).map(s => s.city)
  const cur = completed[completed.length - 1]
  const prev = completed[completed.length - 2]
  const { shuffle } = Relay25
  const distinct = [...new Map(shuffle(completed).map(c => [c.utc, c])).values()]
  const type = Math.floor(Math.random() * 3)
  const offset = c => c.city + ' UTC' + (c.utc >= 0 ? '+' : '') + c.utc
  if (type === 1 && distinct.length >= 3) {
    const choices = shuffle(distinct).slice(0, 3)
    const first = choices.reduce((a, b) => a.utc > b.utc ? a : b)
    return {
      q: 'Which of these completed cities celebrated New Year first?',
      opts: shuffle(choices.map(c => c.city)),
      correct: first.city,
      exp: offset(first) + ' reached midnight before the others.'
    }
  }
  const diff = prev.utc - cur.utc
  const clock = type !== 2
  const format = clock ? formatClock : h => h === 0 ? '0 hours (simultaneous)' : h + (h === 1 ? ' hour' : ' hours')
  // Randomise the answer's numeric rank as well as its button position.
  const lower = shuffle([1, 2, 3, 4]).map(n => diff - n).filter(n => clock || n >= 0)
  const higher = shuffle([1, 2, 3, 4]).map(n => diff + n).filter(n => clock || n <= 19)
  const rank = shuffle([0, 1, 2].filter(n => lower.length >= n && higher.length >= 2 - n))[0]
  const values = [diff, ...lower.slice(0, rank), ...higher.slice(0, 2 - rank)]
  return {
    q: clock
      ? 'At midnight on 1 January in ' + cur.city + ', what time is it in ' + prev.city + '?'
      : 'How many hours apart are the New Year celebrations in ' + prev.city + ' and ' + cur.city + '?',
    context: offset(prev) + '  •  ' + offset(cur),
    opts: shuffle(values.map(format)),
    correct: format(diff),
    exp: clock ? 'It is ' + format(diff) + ' in ' + prev.city + '.'
      : diff === 0 ? 'Both cities celebrate at the same time!' : prev.city + ' is ' + format(diff) + ' ahead of ' + cur.city + '.'
  }
}
function startBonus() {
  bonusDone.add(stop)
  bonusQ = buildBonusQuestion()
  ui.bonusCard.innerHTML = '<div class="q">' + bonusQ.q + '</div><div class="opts">' + bonusQ.opts.map(o => '<button type="button">' + o + '</button>').join('') + '</div><div class="exp" hidden></div>'
  if (bonusQ.context) {
    const context = document.createElement('p')
    context.className = 'offsets'
    context.textContent = bonusQ.context
    ui.bonusCard.querySelector('.q').append(context)
  }
  Array.from(ui.bonusCard.querySelectorAll('.opts button')).forEach(btn => {
    btn.onclick = () => resolveBonus(btn.textContent)
  })
  show('bonus', 'Time-Zone Bonus!', '10 seconds to earn a bonus token. Stars stay the same.', '')
}
function resolveBonus(choice) {
  if (phase !== 'bonus') return
  if (choice !== null) {
    advanceClock()
    if (elapsed >= limit()) choice = null
  }
  const ok = choice === bonusQ.correct
  if (ok) {
    bonusTokens++
    beep(1040)
  } else {
    beep(220)
  }
  Array.from(ui.bonusCard.querySelectorAll('.opts button')).forEach(b => {
    b.disabled = true
    if (b.textContent === bonusQ.correct) b.classList.add('ok')
    else if (b.textContent === choice) b.classList.add('bad')
  })
  const exp = ui.bonusCard.querySelector('.exp')
  exp.hidden = false
  exp.textContent = (ok ? '★ Bonus token earned! ' : choice === null ? 'Time’s up! ' : 'Not quite! ') + bonusQ.exp
  show('bonus_result', ok ? 'Bonus Token Earned!' : 'Time-Zone Fact', '', 'Continue')
  ui.bonusCard.hidden = false
}
window.addEventListener('resize', () => {
  if (phase === 'map' || phase === 'final') drawRoute(journey, stop)
})
function reveal() {
  const st = stage()
  ui.sub.textContent = st.city.city + ', ' + st.city.country
  let tz = ''
  if (stop === 0) {
    const utcSign = st.city.utc >= 0 ? '+' : ''
    tz = st.city.city + ': 12:00 AM, 1 January • UTC: ' + formatClock(-st.city.utc) + ' (UTC' + utcSign + st.city.utc + ')'
  } else {
    const prev = journey[stop - 1].city
    const diff = prev.utc - st.city.utc
    const pair = st.city.city + ': 12:00 AM, 1 January • ' + prev.city + ': ' + formatClock(diff)
    const msg = diff === 0
      ? prev.city + ' celebrated New Year simultaneously!'
      : prev.city + ' celebrated New Year ' + diff + (diff === 1 ? ' hour' : ' hours') + ' earlier!'
    tz = pair + '<br>' + msg
  }
  ui.factCard.innerHTML = '<div><b>Did you know?</b> ' + facts[st.city.id] + '</div><div class="tz">' + tz + '</div><div>Stage reward: ' + '★'.repeat(lastEarned) + ' (' + lastEarned + '/3)</div>'
  show('map', st.city.landmark, '', stop === 5 ? 'Final countdown' : 'Next city')
}
function finish() {
  best = Math.max(best, stars)
  try { localStorage.relayBest = best } catch {}
  const cardsHtml = stageResults.map(r => '<div class="card"><b>' + r.city.city + '</b><small>' + r.city.landmark + '</small><span>' + '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars) + '</span></div>').join('')
  const ach = []
  if (bonusTokens === 2) ach.push('Time-Zone Expert')
  if (midnightGenius) ach.push('Midnight Genius')
  if (perfects >= 3) ach.push('Sharp Shooter')
  if (discovered.size >= 10) ach.push('Grand Explorer')
  if (stars === 18) ach.push('Perfect Relay')
  const achHtml = ach.length ? '<div class="achievements">' + ach.map(a => '<span class="unlock">🏅 ' + a + '</span>').join('') + '</div>' : ''
  ui.results.innerHTML = '<h2>World Relay Complete</h2><div class="cards">' + cardsHtml + '</div><div class="stats">' + stars + ' / 18 stars • Perfect: ' + perfects + ' • Best Streak: ' + bestStreak + ' • Bonus: ' + bonusTokens + '/2 • Best: ' + best + ' • Discovered: ' + discovered.size + '/14</div>' + achHtml
  show('end', 'Happy New Year 2027!', '', 'Play again')
  ;[523, 659, 784, 1046].forEach((hz, i) => beep(hz, i * .11, .28))
}
ui.hintBtn.onclick = e => {
  e.currentTarget.blur()
  if (phase !== 'play') return
  if (!syncPlayClock()) return
  const st = stage()
  if (!act().canHint) return
  const candidates = st.options.map((o, i) => i).filter(i => st.options[i].id !== st.city.id && !crossed.has(i))
  if (!candidates.length) return
  act('hint')
  const pick = candidates[Math.floor(Math.random() * candidates.length)]
  crossed.add(pick)
  ui.rail.children[pick + 1].classList.add('crossed')
  if (st.mode === 'full') ui.cityArt.style.filter = 'brightness(1.18)'
  else if (st.mode === 'shadow') ui.cityArt.style.filter = 'brightness(.22) drop-shadow(0 0 14px #ffe99f)'
  else if (st.mode === 'detail') ui.cityArt.style.setProperty('--zoom', '165%')
  else if (st.mode === 'memory') {
    memoryPeek = 1.2
    ui.mystery.hidden = true
    applyModeVisual('full', st.city)
  } else if (st.mode === 'detective') ui.cityArt.style.filter = 'brightness(.38) blur(2px)'
  else if (st.mode === 'midnight') {
    if (st.variant === 'puzzle') revealBonus += 3
    else if (st.variant === 'scrambled') revealBonus += 2
    else revealBonus += .20
    updateMidnightReveal(Math.max(0, st.seconds - elapsed))
  }
  beep(520)
  updateHud()
  ui.hint.textContent = 'Eliminated ' + st.options[pick].city + '! (' + act().rockets + ' rockets left)'
}
ui.action.onclick = () => {
  ensureAudio()
  if (phase === 'home' || phase === 'end') {
    journey = Relay25.journey()
    stop = stars = streak = bestStreak = perfects = bonusTokens = 0
    midnightGenius = false
    s6Retried = false
    stageResults = []
    bonusDone = new Set()
    ui.city.style.filter = ''
    show('guide', 'Follow the spark', 'Spot the landmark. Tap Launch or press Space when its city glows. 3 rockets per stage.', 'Start relay')
  } else if (phase === 'guide') begin(false)
  else if (phase === 'play') launch()
  else if (phase === 'failed') begin(true)
  else if (phase === 'bonus_result') reveal()
  else if (phase === 'paused') {
    phase = pausedFrom
    last = performance.now()
    ui.hint.textContent = pausedHint
    if (phase === 'play') {
      ui.kicker.hidden = false
      ui.kicker.textContent = STAGE6_NAMES[stage().variant] || STAGE_META[stage().mode][0]
      ui.title.textContent = STAGE_META[stage().mode][1]
      ui.rail.hidden = ui.pause.hidden = ui.city.hidden = ui.rockets.hidden = false
      ui.hintBtn.hidden = !(act && act().canHint)
      ui.action.hidden = false
      ui.action.textContent = 'Launch'
      drawRail()
    } else if (phase === 'preview') {
      ui.kicker.hidden = false
      ui.kicker.textContent = STAGE_META.memory[0]
      ui.title.textContent = 'Remember this landmark!'
      ui.city.hidden = ui.pause.hidden = false
      ui.action.hidden = true
      drawPreviewTimer()
    } else if (phase === 'bonus') {
      ui.kicker.hidden = true
      ui.title.textContent = 'Time-Zone Bonus!'
      ui.bonusCard.hidden = ui.pause.hidden = false
      ui.action.hidden = true
    }
  } else if (phase === 'map') {
    if (stop === 5) { lastCount = 6; show('final', '5', 'All six cities are lit!') }
    else { stop++; begin(false) }
  }
}
ui.homeBtn.onclick = () => {
  ensureAudio()
  stop = stars = streak = bestStreak = perfects = bonusTokens = 0
  midnightGenius = false
  s6Retried = false
  stageResults = []
  bonusDone = new Set()
  ui.city.style.filter = ''
  show('home', '', 'Beat the clock. Close out 2026.', 'Play')
}
ui.sound.onclick = e => {
  ensureAudio()
  audible = !audible
  ui.sound.textContent = audible ? 'Sound on' : 'Sound off'
  e.currentTarget.blur()
  beep(660)
}
ui.pause.onclick = e => {
  if (!['play', 'preview', 'bonus'].includes(phase)) return
  if (phase === 'play' && !syncPlayClock()) return
  if (phase === 'bonus') {
    advanceClock()
    if (elapsed >= limit()) return resolveBonus(null)
  }
  pausedFrom = phase
  phase = 'paused'
  pausedHint = ui.hint.textContent
  ui.rail.hidden = ui.pause.hidden = ui.city.hidden = ui.hintBtn.hidden = ui.rockets.hidden = ui.bonusCard.hidden = ui.kicker.hidden = true
  ui.title.textContent = 'Paused'
  ui.hint.textContent = audible ? 'Game paused.' : 'Game paused • Sound muted.'
  ui.action.hidden = false
  ui.action.textContent = 'Resume'
  e?.currentTarget?.blur()
}
document.onvisibilitychange = () => { if (document.hidden) ui.pause.onclick() }
document.onkeydown = e => {
  if (e.code === 'Space' || e.code === 'Enter') {
    if (e.repeat) { e.preventDefault(); return }
    if (e.target === ui.sound || e.target === ui.pause || e.target === ui.hintBtn || e.target === ui.homeBtn) return
    if (['home', 'guide', 'play', 'failed', 'bonus_result', 'map', 'paused', 'end'].includes(phase)) {
      e.preventDefault()
      ui.action.click()
    }
  }
}
function frame() {
  const now = performance.now()
  const dt = Math.max(0, now - last) / 1000
  last = now
  if (!document.hidden && phase !== 'paused') {
    elapsed += dt
    if (memoryPeek > 0 && phase === 'play') {
      memoryPeek -= dt
      if (memoryPeek <= 0) {
        memoryPeek = 0
        if (act && act().misses < 2) {
          ui.cityArt.style.backgroundImage = 'none'
          ui.city.className = 'clue'
          ui.mystery.hidden = false
        }
      }
    }
  }
  if (phase === 'preview') {
    if (elapsed >= Relay25.DIFFICULTY.previewSeconds) startPlayStage(stage())
    else drawPreviewTimer()
  } else if (phase === 'play') {
    if (!checkExpired()) drawRail()
  } else if (phase === 'win' && elapsed >= 1.65) {
    if (journey.bonusStops && journey.bonusStops.includes(stop) && !bonusDone.has(stop)) startBonus()
    else reveal()
  } else if (phase === 'bonus') {
    const rem = Math.max(0, Relay25.DIFFICULTY.bonusSeconds - elapsed)
    ui.timer.textContent = '0:' + String(Math.max(1, Math.ceil(rem))).padStart(2, '0')
    ui.timer.style.setProperty('--fuse', 25 * (rem / Relay25.DIFFICULTY.bonusSeconds) + '%')
    if (elapsed >= Relay25.DIFFICULTY.bonusSeconds) resolveBonus(null)
  } else if (phase === 'final') {
    const n = Math.max(1, Math.ceil(5 - elapsed))
    ui.title.textContent = n
    if (n < lastCount) { lastCount = n; beep(440 + (5 - n) * 60, 0, .12) }
    if (elapsed >= 5) finish()
  }
  requestAnimationFrame(frame)
}
// Retain the decoded images for the CSS backgrounds and celebration canvas.
const readyImages = []
async function loadGame() {
  if (document.querySelector('link[data-failed]')) {
    return loadingFailed()
  }
  const paths = ['assets/cover.jpg', 'visuals/night.jpg', 'visuals/world.svg', 'visuals/rocket.svg',
    ...Relay25.cities.map(c => c.image)]
  ui.loadProgress.max = paths.length
  let timeout
  try {
    const images = paths.map(async path => {
      const image = new Image()
      image.src = path
      await image.decode()
      readyImages.push(image)
      ui.loadProgress.value++
    })
    await Promise.race([
      Promise.all(images),
      new Promise((_, reject) => { timeout = setTimeout(reject, 20000) })
    ])
    show('home', '', 'Beat the clock. Close out 2026.', 'Play')
    ui.loading.hidden = true
    document.querySelector('main').hidden = false
    requestAnimationFrame(frame)
  } finally {
    clearTimeout(timeout)
  }
}
if (ui.loadRetry.hidden) loadGame().catch(loadingFailed)
