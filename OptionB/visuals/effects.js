const pins=[[331.21,123.87],[319.69,54.32],[281.69,86.86],[182.35,41.14],[179.87,38.49],[106,49.29]]
function drawRoute(stop) {
  const markup=pins.map(([x,y],i)=>{
    const [px,py]=pins[i-1]||pins[0]
    const lift=Math.min(24,Math.hypot(x-px,y-py)*.33)
    let arc=''
    if(i && i<=stop){
      const curve=i===1 ? '355 86' : (px+x)/2+' '+(Math.min(y,py)-lift)
      arc='<path pathLength="1" class="'+(i===stop?'latest':'')+'" stroke="#ffda59" stroke-width="1.4" fill="none" d="M'+px+' '+py+' Q'+curve+' '+x+' '+y+'"/>'
    }
    const shift=i===3?6:i===4?-6:0
    const lead=shift?'<path stroke="white" stroke-width=".5" d="M'+x+' '+y+' l'+shift+' '+shift+'"/>':''
    return arc+lead+'<g transform="translate('+(x+shift)+' '+(y+shift)+')"><circle fill="'+(i<=stop?'#ffca41':'#214966')+'" r="2.6" stroke="white"/>'+(i===stop?'<circle r="5" fill="none" stroke="gold"/>':'')+'</g>'
  })
  document.getElementById('route').innerHTML=markup.join('')
}
function celebrate(finale){
  const canvas=document.getElementById('show')
  const ctx=canvas.getContext('2d')
  const width=canvas.width=innerWidth
  const height=canvas.height=innerHeight
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const rocket=new Image()
  rocket.src='visuals/rocket.svg'
  const start=performance.now()
  function paint(now){
    ctx.clearRect(0,0,width,height)
    const t=(now-start)/1000
    if(t<.35 && !finale)ctx.drawImage(rocket,width/2-32,height*(.9-1.6*t),64,64)
    for(let i=0;i<(finale?12:2);i++){
      const age=t-(finale?i*.23:.35+i*.16)
      if(age<0||age>1)continue
      ctx.fillStyle=['#ffd24d','#62ffef','#ff7dc1'][i%3]
      ctx.globalAlpha=1-age
      for(let j=0;j<48;j++){
        const angle=j*Math.PI/24
        const radius=Math.min(width,height)*.24*Math.sqrt(age)*(j%2?.72:1)
        ctx.beginPath()
        ctx.arc(width*(i%2?.82:.18)+radius*Math.cos(angle),height*(.22+i%3*.14)+radius*Math.sin(angle)+55*age*age,2.6,0,2*Math.PI)
        ctx.fill()
      }
    }
    ctx.globalAlpha=1
    if(t<(finale?3.7:1.6))requestAnimationFrame(paint)
  }
  requestAnimationFrame(paint)
}
