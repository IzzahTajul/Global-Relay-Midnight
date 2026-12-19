const cities = [
  ['Sydney','Sydney Opera House',331,124,'Sydney celebrates two hours before Tokyo.','White sails by a harbour'],
  ['Tokyo','Tokyo Tower',320,54,'Tokyo celebrates one hour before Kuala Lumpur.','A red and white tower in Japan'],
  ['Kuala Lumpur','Petronas Twin Towers',282,87,'Kuala Lumpur celebrates seven hours before Paris.','Twin towers joined by a skybridge'],
  ['Paris','Eiffel Tower',182,41,'Paris celebrates one hour before London.','An iron tower beside the Seine'],
  ['London','Tower Bridge',180,38,'London celebrates five hours before New York.','Two towers over the Thames'],
  ['New York','Empire State Building',106,49,'Sydney celebrated 16 hours earlier!','A skyscraper in Manhattan']
]
const ui = Object.fromEntries([...document.querySelectorAll('[id]')].map(el => [el.id,el]))
let phase = 'home', stop = 0, stars = 0, best = 0, trips = 0
let elapsed = 0, start = 0, spark = 0, misses = 0, choices = []
let audio, audible = true, last = performance.now()
try {
  best = Number(localStorage.relayBest || 0)
  trips = Number(localStorage.relayTrips || 0)
} catch {}
function beep(hz) {
  if (!audio || !audible) return
  const voice = audio.createOscillator()
  const gain = audio.createGain()
  voice.frequency.value = hz
  gain.gain.value = .08
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.24)
  voice.connect(gain).connect(audio.destination)
  voice.start()
  voice.stop(audio.currentTime+.25)
}
function show(state, title, hint, button) {
  phase = state
  document.body.dataset.phase=state
  if(state==="win"||state==="end") celebrate(state==="end")
  ui.city.style.backgroundImage="url(visuals/city-"+stop+".png)"
  ui.title.textContent = title
  ui.hint.textContent = hint
  ui.action.hidden = !button
  ui.action.textContent = button || ''
  ui.cover.hidden = state !== 'home'
  ui.city.hidden = !['play','win','guide'].includes(state)
  ui.city.className = state === 'win' ? 'win' : ''
  ui.map.toggleAttribute('hidden', !['map','end','final'].includes(state))
  ui.rail.hidden = state !== 'play'
  ui.pause.hidden = state !== 'play'
  ui.timer.textContent = ''
  ui.progress.textContent = state === 'home' ? 'Best ★ '+best : 'Stop '+(stop+1)+'/6 • ★ '+stars
  elapsed = 0
  last = performance.now()
}
function begin() {
  const others = cities.map((_,i)=>i).filter(i=>i!==stop)
  choices = [stop]
  while (choices.length < 4) choices.push(...others.splice(Math.floor(Math.random()*others.length),1))
  for (let i=3;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[choices[i],choices[j]] = [choices[j],choices[i]]
  }
  ui.rail.replaceChildren(ui.spark,...choices.map(i=>{
    const label = document.createElement('span')
    label.textContent = cities[i][0]
    return label
  }))
  ui.city.style.filter = trips%3===1 ? 'brightness(.36)' : ''
  misses = 0
  start = Math.random()*6
  show('play','Which city is this?',trips%3===2 ? cities[stop][5] : 'Launch when the spark reaches your city.', 'Launch')
  drawRail()
}
function drawRail() {
  ui.timer.style.setProperty("--fuse", 25*(1-elapsed/limit())+"%")
  const travel = (start+elapsed*(.85+.07*stop))%6
  spark = 3-Math.abs(3-travel)
  ui.spark.style.left = (12.5+25*spark)+'%'
  Array.from(ui.rail.children).slice(1).forEach((el,i)=>el.classList.toggle('active',Math.abs(i-spark)<=.41))
  ui.timer.textContent = '0:'+String(Math.ceil(limit()-elapsed)).padStart(2,'0')
}
function limit(){return [15,15,13,13,12,12][stop]}
function retry(message) {
  misses++
  beep(180)
  elapsed = 0
  ui.hint.textContent = misses>=2 ? 'Hint • '+cities[stop][5] : message
  start = (start+1.5)%6
  drawRail()
}
function launch() {
  const slot = Math.round(spark)
  const distance = Math.abs(spark-slot)
  if (distance>.41) return retry('Between cities! Wait for the glow.')
  if (choices[slot]!==stop) return retry('Try another city!')
  const earned = 1+Number(!misses)+Number(distance<=.15)
  stars += earned
  beep(880)
  ui.city.style.filter = 'brightness(1.25)'
  show('win','Midnight reached!',cities[stop][0]+' • '+'★'.repeat(earned))
}
function reveal() {
  drawRoute(stop)
  show('map',cities[stop][0]+' • '+cities[stop][1],cities[stop][4],stop===5?'Final countdown':'Next city')
}
function finish() {
  best = Math.max(best,stars)
  trips++
  try { localStorage.relayBest = best; localStorage.relayTrips = trips } catch {}
  show('end','Happy New Year 2027!',stars+' / 18 stars • Best '+best,'Play again')
  beep(1040)
}
ui.action.onclick = ()=>{
  if (!audio && window.AudioContext) audio = new AudioContext()
  audio?.resume()
  if (phase==='home'||phase==='end') {
    stop = stars = 0
    ui.city.style.filter = ''
    show('guide','Follow the spark','Spot the city. Tap Launch or press Space when its name glows.','Start relay')
  } else if (phase==='guide') begin()
  else if (phase==='play') launch()
  else if (phase==='paused') {
    phase='play'
    last=performance.now()
    ui.title.textContent='Which city is this?'
    ui.rail.hidden=ui.pause.hidden=ui.city.hidden=false
    ui.action.textContent='Launch'
  } else if (phase==='map') {
    if (stop===5) show('final','5','All six cities are lit!')
    else { stop++; begin() }
  }
}
ui.sound.onclick=()=>{
  audible=!audible
  ui.sound.textContent=audible?'Sound on':'Sound off'
  beep(660)
}
ui.pause.onclick=()=>{
  if(phase!=='play') return
  phase='paused'
  ui.rail.hidden=ui.pause.hidden=ui.city.hidden=true
  ui.title.textContent='Paused'
  ui.action.textContent='Resume'
}
document.onvisibilitychange=()=>{if(document.hidden) ui.pause.click()}
document.onkeydown=e=>{
  if(e.code==='Space' && phase==='play'){
    e.preventDefault()
    if(!e.repeat) ui.action.click()
  }
}
function frame(now) {
  if(!document.hidden && phase!=='paused') elapsed+=Math.max(0,now-last)/1000
  last=now
  if(phase==='play'){
    if(elapsed>=limit()) retry('Time’s up! Try again.')
    drawRail()
  } else if(phase==='win' && elapsed>=1.65) reveal()
  else if(phase==='final'){
    ui.title.textContent=Math.ceil(5-elapsed)
    if(elapsed>=5) finish()
  }
  requestAnimationFrame(frame)
}
show('home','','Beat the clock. Close out 2026.','Play')
requestAnimationFrame(frame)
