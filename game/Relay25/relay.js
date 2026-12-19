const Relay25 = (() => {
  const DIFFICULTY = {
    timers: [15, 14, 13, 12, 11, 10],
    speeds: [1.40, 1.55, 1.70, 1.80, 1.95, 2.10],
    landingWidths: [0.90, 0.86, 0.82, 0.80, 0.78, 0.76],
    perfectWidths: [0.35, 0.32, 0.30, 0.28, 0.26, 0.24],
    modes: ['full', 'shadow', 'detail', 'memory', 'detective', 'midnight'],
    stage6Variants: ['puzzle', 'fog', 'spotlight', 'scrambled'],
    previewSeconds: 3,
    bonusSeconds: 10
  }
  const SPOT_FOCALS = [
    [[38, 56], [52, 46], [66, 58]],
    [[50, 22], [50, 44], [50, 66]],
    [[38, 32], [50, 46], [62, 32]],
    [[50, 22], [50, 50], [50, 74]],
    [[30, 46], [50, 54], [70, 46]],
    [[50, 18], [50, 42], [50, 66]],
    [[50, 20], [50, 46], [50, 72]],
    [[34, 42], [50, 38], [66, 44]],
    [[50, 26], [50, 46], [50, 72]],
    [[36, 44], [56, 54], [70, 46]],
    [[50, 28], [50, 50], [50, 72]],
    [[36, 54], [50, 48], [64, 54]],
    [[50, 22], [50, 48], [50, 72]],
    [[50, 24], [50, 44], [50, 68]]
  ]
  let lastStage6Variant = null
  const FOCALS = [
    [52, 38], [50, 34], [50, 45], [50, 58], [50, 52], [50, 26], [50, 32],
    [50, 36], [50, 34], [45, 42], [50, 44], [50, 54], [50, 36], [50, 38]
  ]
  const BOUNDS = [
    [35.0, 86.5], [5.9, 85.0], [3.3, 82.2], [3.5, 82.2], [21.5, 79.5], [0.0, 80.1], [3.9, 95.1],
    [29.3, 95.1], [3.7, 94.3], [20.9, 93.9], [8.4, 93.9], [21.3, 93.9], [3.3, 94.3], [3.3, 94.3]
  ]
  const SIMILAR = [
    [7, 9, 4, 11, 3, 1],
    [3, 13, 8, 2, 6, 5],
    [4, 7, 5, 6, 13, 8],
    [1, 13, 8, 6, 2, 5],
    [9, 2, 0, 7, 10, 11],
    [6, 2, 8, 12, 13, 1],
    [5, 8, 2, 13, 3, 1],
    [2, 0, 4, 9, 5, 6],
    [13, 12, 1, 6, 3, 5],
    [4, 1, 0, 7, 2, 11],
    [12, 11, 4, 3, 5, 8],
    [10, 12, 0, 4, 9, 2],
    [8, 10, 13, 1, 6, 5],
    [8, 1, 3, 12, 6, 2]
  ]
  const cities = [
    ['Sydney','Australia','Sydney Opera House',11,151.21,-33.86,'My roofs look like sails','White shells overlap beside water','Music fills my harbour halls'],
    ['Tokyo','Japan','Tokyo Tower',9,139.75,35.66,'Look for a striped tower','My frame is orange and white','A broadcast antenna tops my lattice'],
    ['Kuala Lumpur','Malaysia','Petronas Twin Towers',8,101.71,3.16,'My silver peaks match','Two towers share a skybridge','Count two pointed spires'],
    ['Paris','France','Eiffel Tower',1,2.29,48.86,'My curved legs meet high above','Four iron feet surround an arch','A lattice narrows to a point'],
    ['London','United Kingdom','Tower Bridge',0,-.08,51.51,'My road opens for ships','Walkways join two stone towers','Blue spans cross a river'],
    ['New York','USA','Empire State Building',-5,-73.99,40.75,'My crown rises in steps','A mast tops my stepped roof','My rectangular windows form long rows'],
    ['Dubai','UAE','Burj Khalifa',4,55.27,25.2,'My silver tiers spiral upward','I narrow to a needle','Many setbacks lead to one thin tip'],
    ['Singapore','Singapore','Marina Bay Sands',8,103.86,1.28,'A ship seems to float in the sky','Three buildings share one roof','Trees grow on my long sky deck'],
    ['Toronto','Canada','CN Tower',-5,-79.39,43.64,'A disc balances on my stem','My concrete shaft supports a round deck','A thin antenna rises from a saucer'],
    ['San Francisco','USA','Golden Gate Bridge',-8,-122.48,37.82,'Orange towers hold curved cables','My road hangs over water','Orange suspension cables sweep across a bay'],
    ['Pisa','Italy','Leaning Tower of Pisa',1,10.4,43.72,'I stand at an angle','My arches form stacked rings','My pale cylinder leans sideways'],
    ['Amman','Jordan','Roman Theatre',3,35.94,31.95,'My seats climb a hillside','Stone steps curve around a stage','An audience sits in a semicircle'],
    ['Cairo','Egypt','Cairo Tower',2,31.22,30.05,'My walls look woven','Diamond shapes cover my shaft','A round crown tops a lattice cylinder'],
    ['Shanghai','China','Oriental Pearl Tower',8,121.5,31.24,'Pink spheres hang above the city','My legs spread like a tripod','Round beads climb a tall antenna']
  ].map(([city,country,landmark,utc,lon,lat,...clues],id)=>({
    city,country,landmark,utc,x:180+lon,y:90-lat,clues,id,image:'Relay25/art/city-'+id+'.png',focal:FOCALS[id],bounds:BOUNDS[id],spotFocals:SPOT_FOCALS[id]
  }))
  function shuffle(list){
    const copy = list.slice()
    for(let i=copy.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[copy[i],copy[j]]=[copy[j],copy[i]]
    }
    return copy
  }
  function pickDistractors(city, stageIdx){
    const simPool = SIMILAR[city.id].map(id => cities[id])
    const simCount = stageIdx === 0 ? 1 : stageIdx <= 3 ? 2 : 3
    const chosen = simPool.slice(0, simCount)
    const rest = shuffle(cities.filter(c => c.id !== city.id && !chosen.includes(c)))
    while (chosen.length < 3) chosen.push(rest.pop())
    return shuffle([...chosen, city])
  }
  function puzzleOrder(bounds){
    const [top, bot] = bounds || [5, 95]
    const priority = [], pad = []
    for(let i = 0; i < 16; i++){
      const r0 = Math.floor(i / 4) * 25, r1 = r0 + 25
      if(r1 > top && r0 < bot) priority.push(i)
      else pad.push(i)
    }
    // Every landmark has visible artwork in the four central cells.
    const order = [...shuffle(priority), ...shuffle(pad)]
    const first = order.findIndex(i => [5, 6, 9, 10].includes(i))
    ;[order[0], order[first]] = [order[first], order[0]]
    return order
  }
  function scrambleSequence(){
    let perm
    do { perm = shuffle([0,1,2,3,4,5,6,7,8]) } while (perm.some((v, i) => v === i))
    const steps = [perm.slice()]
    while (true) {
      const unfixed = []
      for(let i = 0; i < 9; i++) if(perm[i] !== i) unfixed.push(i)
      if(!unfixed.length) break
      const t = unfixed[Math.floor(Math.random() * unfixed.length)]
      const idx = perm.indexOf(t)
      ;[perm[t], perm[idx]] = [perm[idx], perm[t]]
      steps.push(perm.slice())
    }
    // Map each target fixed count 0..9 to the earliest step with >= k fixed pieces
    const seq = []
    for(let k = 0; k <= 9; k++){
      const found = steps.find(p => p.filter((v, i) => v === i).length >= k)
      seq.push((found || steps[steps.length - 1]).slice())
    }
    return seq
  }
  function journey(){
    const route = shuffle(cities).slice(0, 6).sort((a, b) => b.utc - a.utc)
    const avail = DIFFICULTY.stage6Variants.filter(v => v !== lastStage6Variant)
    const variant = avail[Math.floor(Math.random() * avail.length)]
    lastStage6Variant = variant
    const stages = route.map((city, i) => {
      const next = route[i + 1]
      const st = {
        city,
        mode: DIFFICULTY.modes[i],
        options: pickDistractors(city, i),
        clues: shuffle(city.clues),
        seconds: DIFFICULTY.timers[i],
        speed: DIFFICULTY.speeds[i],
        landingWidth: DIFFICULTY.landingWidths[i],
        perfectWidth: DIFFICULTY.perfectWidths[i],
        next,
        delay: next ? city.utc - next.utc : null
      }
      if(i === 5){
        st.variant = variant
        st.puzzleOrder = puzzleOrder(city.bounds)
        st.scrambleSeq = scrambleSequence()
      }
      return st
    })
    stages.bonusStops = shuffle([2, 3, 4, 5]).slice(0, 2).sort((a, b) => a - b)
    return stages
  }
  function attempt(retry=false){
    let rockets=3, misses=0, used=false, status='playing', stars=0
    function act(event){
      if(status==='playing'){
        if(event==='timeout') status='failed'
        if(event==='hint' && !used && rockets>1){
          rockets--
          used=true
        }
        if(event==='miss'){
          misses++
          if(--rockets===0) status='failed'
        }
        if(event==='hit'||event==='perfect'){
          stars=1+Number(!retry && !misses)+Number(event==='perfect')
          status='won'
        }
      }
      return {rockets,misses,used,status,stars,canHint:status==='playing'&&!used&&rockets>1}
    }
    return act
  }
  return {cities,DIFFICULTY,journey,attempt,shuffle}
})()
