let clock=performance.now()
performance.now=()=>clock
audible=false
function assert(ok,msg){if(!ok)throw Error(msg+' '+phase+' '+stop+' '+elapsed)}
function fixture(id,v){
 journey=Relay25.journey();stop=5;midnightGenius=s6Retried=false
 let s=stage(),c=Relay25.cities[id]
 s.puzzleOrder=qaOrder(c.bounds);s.variant=v;s.city=c;s.clues=c.clues;s.options=Relay25.cities.slice(id).concat(Relay25.cities).slice(0,4)
 begin()
}
function aim(slot){start=slot-dir*elapsed*stage().speed;drawRail()}
function matrix(){
 let rows=[]
 for(let c of Relay25.cities)for(let v of Relay25.DIFFICULTY.stage6Variants){
 fixture(c.id,v)
 let s=stage(),a=ui.cityArt,css=()=>getComputedStyle(a),prop=k=>parseFloat(ui.city.style.getPropertyValue('--'+k))
 assert(s.seconds===10&&ui.timer.textContent==='0:10'&&act().rockets===3,'initial')
 let prev=0,bright=0,top=101
 for(let t=0;t<7;t++){
 elapsed=t;drawRail()
 if(v==='puzzle'){
 let count=ui.puzzleGrid.querySelectorAll('.open').length
 assert(ui.puzzleGrid.children.length===16&&getComputedStyle(ui.puzzleGrid).gridTemplateColumns.split(' ').length===4&&count===[3,4,5,6,8,10,13][t],'puzzle')
 }else if(v==='fog'){
 assert(css().clipPath.startsWith('inset')&&prop('fog-top')<top&&prop('fog-bright')>bright,'fog')
 top=prop('fog-top');bright=prop('fog-bright')
 }else if(v==='spotlight'){
 const f=c.spotFocals,k=t*.55,i=Math.floor(k),p=f[i%f.length],q=f[(i+1)%f.length]
 assert(css().clipPath.startsWith('circle')&&prop('spot-r')>prev&&['spot-x','spot-y'].every((key,j)=>Math.abs(prop(key)-p[j]-(q[j]-p[j])*(k-i))<.06),'spot')
 prev=prop('spot-r')
 }else{
 let pieces=[...ui.scrambleBox.children],slots=pieces.map(e=>Math.round(parseFloat(e.style.left)*.03)+3*Math.round(parseFloat(e.style.top)*.03)),fixed=slots.filter((x,i)=>x===i).length
 assert(slots.slice().sort().join('')==='012345678'&&new Set(pieces.map(e=>e.style.backgroundPosition)).size===9&&pieces.every(e=>e.style.backgroundImage.includes(c.image))&&fixed>=prev&&fixed>=[0,1,2,3,4,5,7][t]&&(t||fixed===0),'scramble')
 prev=fixed
 }
 }
 elapsed=7;drawRail()
 assert(ui.timer.textContent==='0:03'&&css().clipPath==='none'&&css().filter==='none'&&css().backgroundImage.includes(c.image)&&ui.puzzleGrid.hidden&&ui.scrambleBox.hidden&&ui.scanline.hidden,'full')
 let hits=new Set()
 for(let i=0;i<180;i++){elapsed=7+i/60;drawRail();if(Math.abs(spark-Math.round(spark))<=s.landingWidth/2)hits.add(Math.round(spark))}
 assert(hits.size===4,'rail')
 begin();elapsed=2;drawRail();let label=ui.kicker.textContent
 ui.pause.click();clock+=12000;ui.action.click();assert(elapsed===2&&label===ui.kicker.textContent,'resume')
 aim(1);launch();assert(act().rockets===2&&elapsed===2&&ui.hint.textContent===s.clues[1],'first')
 launch();assert(act().rockets===1&&!act().canHint&&ui.hint.textContent===s.clues[2],'second')
 launch();assert(phase==='failed','fail')
 ui.action.click();assert(stage()===s&&act().rockets===3&&elapsed===0,'retry')
 aim(0);launch();assert(phase==='win'&&!midnightGenius,'retry genius')
 fixture(c.id,v);ui.hintBtn.click();ui.hintBtn.click();aim([...crossed][0]);launch()
 assert(act().rockets===2&&act().misses===0&&!crossed.has(0),'paid')
 aim(0);launch();assert(!midnightGenius&&phase==='win','hint genius')
 for(let t of [4,4.001,10]){
 fixture(c.id,v);start=-dir*t*s.speed;clock+=t*1000;launch()
 assert(midnightGenius===(t===4)&&phase===(t===10?'failed':'win'),'boundary '+t)
 }
 fixture(c.id,v);aim(2);launch();aim(0);launch();assert(!midnightGenius&&phase==='win','miss genius')
 rows.push([c.city,v])
 }
 return rows.length
}

