function drawRoute(stages, stop) {
  const completed = stages.slice(0, stop + 1)
  const route = document.getElementById('route')
  const key = document.getElementById('routeKey')
  key.hidden = true
  key.replaceChildren()
  const scale = () => Math.max(.45, route.getScreenCTM().a)
  if (5.5 * scale() >= 11) {
    route.innerHTML = routeMarkup(completed, stop, 0)
    const boxes = [...route.querySelectorAll('text')].map(label => label.getBoundingClientRect())
    const overlaps = boxes.some((a, i) => boxes.slice(i + 1).some(b =>
      a.left < b.right + 4 && b.left < a.right + 4 && a.top < b.bottom + 4 && b.top < a.bottom + 4))
    if (!overlaps) return
  }
  key.replaceChildren(...completed.map(({ city }, i) => {
    const item = document.createElement('li')
    item.textContent = (i + 1) + '. ' + city.city
    return item
  }))
  key.hidden = false
  route.innerHTML = routeMarkup(completed, stop, 9 / scale())
}

function routeMarkup(completed, stop, radius) {
  const placed = []
  return completed.map((st, i) => {
    const { x, y, city } = st.city
    const prev = i ? completed[i - 1].city : st.city
    const lift = Math.min(24, Math.hypot(x - prev.x, y - prev.y) * .28)
    let arc = ''
    if (i) {
      const curve = (prev.x + x) / 2 + ' ' + Math.max(8, Math.min(y, prev.y) - lift)
      arc = '<path pathLength="1" class="' + (i === stop ? 'latest' : '') + '" stroke="#ffda59" stroke-width="1.4" fill="none" d="M' + prev.x + ' ' + prev.y + ' Q' + curve + ' ' + x + ' ' + y + '"/>'
    }
    if (radius) {
      // Separate nearby numbered pins while keeping a line to the true location.
      let px = x, py = y
      for (let n = 0; placed.some(p => Math.hypot(px - p.x, py - p.y) < radius * 2.35); n++) {
        const angle = n * Math.PI / 4
        const distance = radius * 2.4 * (1 + Math.floor(n / 8))
        px = x + distance * Math.cos(angle)
        py = y + distance * Math.sin(angle)
      }
      placed.push({x: px, y: py})
      const line = '<path stroke="#fff" d="M' + x + ' ' + y + ' L' + px + ' ' + py + '"/>'
      const ring = i === stop ? '<circle class="beacon" r="' + radius * 1.15 + '" fill="none" stroke="gold"/>' : ''
      return arc + line + '<g transform="translate(' + px + ' ' + py + ')">' + ring +
        '<circle fill="#ffca41" stroke="#fff" r="' + radius + '"/>' +
        '<text text-anchor="middle" y="' + radius * .44 + '" font-size="' + radius * 1.32 +
        '" font-weight="800" fill="#08163e">' + (i + 1) + '</text></g>'
    }
    let ox = 0, oy = 0
    for (const p of placed) {
      if (Math.hypot(x - p.x, y - p.y) < 15) {
        oy = p.oy >= 0 ? -7 : 7
        ox = x > p.x ? 7 : -7
      }
    }
    placed.push({ x: x + ox, y: y + oy, ox, oy })
    const lead = (ox || oy) ? '<path stroke="#fff" stroke-width=".6" d="M' + x + ' ' + y + ' l' + ox + ' ' + oy + '"/>' : ''
    const labelY = oy < 0 ? -5.5 : 8.5
    const label = '<text x="0" y="' + labelY + '" text-anchor="middle" font-size="5.5" font-weight="700" fill="#fffbde" stroke="#08163e" stroke-width="1.4" paint-order="stroke">' + city + '</text>'
    const pulse = i === stop ? '<circle class="beacon" r="5.5" fill="none" stroke="gold" stroke-width="1.3"/>' : ''
    return arc + lead + '<g transform="translate(' + (x + ox) + ' ' + (y + oy) + ')"><circle fill="#ffca41" r="2.6" stroke="white"/>' + pulse + label + '</g>'
  }).join('')
}
let celebrateRaf = 0
function stopCelebrate(){
  if(celebrateRaf){cancelAnimationFrame(celebrateRaf);celebrateRaf=0}
  const canvas=document.getElementById('show')
  if(canvas){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height)}
}
function celebrate(finale, genius = false){
  stopCelebrate()
  const canvas=document.getElementById('show')
  const ctx=canvas.getContext('2d')
  const width=canvas.width=innerWidth
  const height=canvas.height=innerHeight
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const rocket=new Image()
  rocket.src='visuals/rocket.svg'
  const bursts = finale ? 12 : genius ? 6 : 2
  const confetti=finale?Array.from({length:48},(_,i)=>({
    x:(i+.5)/48*width,
    y:-20-(i*37)%180,
    vy:95+(i*29)%110,
    vx:((i%5)-2)*18,
    size:4+(i%4)*2,
    color:['#ffd24d','#ffca41','#75f2eb','#ff7dc1'][i%4]
  })):[]
  const start=performance.now()
  function paint(now){
    ctx.clearRect(0,0,width,height)
    const t=(now-start)/1000
    if(t<.35 && !finale)ctx.drawImage(rocket,width/2-32,height*(.9-1.6*t),64,64)
    for(let i=0;i<bursts;i++){
      const age=t-(finale?i*.23:genius?.28+i*.16:.35+i*.16)
      if(age<0||age>1)continue
      ctx.fillStyle=genius?'#ffd24d':['#ffd24d','#62ffef','#ff7dc1'][i%3]
      ctx.globalAlpha=1-age
      for(let j=0;j<48;j++){
        const angle=j*Math.PI/24
        const radius=Math.min(width,height)*(genius?.28:.24)*Math.sqrt(age)*(j%2?.72:1)
        const bx = genius ? width*(.15+(i%3)*.35) : width*(i%2?.82:.18)
        const by = genius ? height*(.20+Math.floor(i/3)*.22) : height*(.22+i%3*.14)
        ctx.beginPath()
        ctx.arc(bx+radius*Math.cos(angle),by+radius*Math.sin(angle)+55*age*age,genius?3.2:2.6,0,2*Math.PI)
        ctx.fill()
      }
    }
    for(const c of confetti){
      const cy=(c.y+c.vy*t)%(height+40)
      const cx=c.x+Math.sin(t*3+c.y)*18+c.vx*t*.2
      ctx.globalAlpha=Math.max(0,1-t/4)
      ctx.fillStyle=c.color
      ctx.fillRect(cx,cy,c.size,c.size*.6)
    }
    ctx.globalAlpha=1
    if(t<(finale?3.8:genius?2.0:1.6))celebrateRaf=requestAnimationFrame(paint)
    else celebrateRaf=0
  }
  celebrateRaf=requestAnimationFrame(paint)
}
