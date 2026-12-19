const fs=require('fs'),assert=require('assert/strict')
let seed=28026
Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
const R=eval(fs.readFileSync('game/Relay25/relay.js','utf8')+';Relay25')
const src=fs.readFileSync('game/game.js','utf8')
let journey,stop
const bonus=eval(src.slice(src.indexOf('function formatClock'),src.indexOf('function startBonus'))+';buildBonusQuestion')
const counts=Array(14).fill(0),final=counts.slice(),v={},pos=[0,0,0],windows=Array.from({length:6},()=>[]),sets=new Map()
let ties=0,old
for(let n=0;n<10000;n++){
 journey=R.journey()
 const s=journey[5]
 assert.equal(new Set(journey.map(t=>t.city)).size,6)
 assert.notEqual(old,s.variant);old=s.variant
 v[old]=(v[old]||0)+1;final[s.city.id]++
 assert.deepEqual([...s.puzzleOrder].sort((a,b)=>a-b),Array.from({length:16},(_,i)=>i))
 s.scrambleSeq.forEach((p,i)=>{assert.equal([...p].sort().join(''),'012345678');assert(p.filter((x,j)=>x===j).length>=i);assert(i||p.every((x,j)=>x!==j));if(i)assert(s.scrambleSeq[i-1].every((x,j)=>x!==j||p[j]===j))})
 assert.equal(new Set(journey.bonusStops).size,2)
 journey.forEach((t,i)=>{
 counts[t.city.id]++
 assert(!i||journey[i-1].city.utc>=t.city.utc)
 assert.equal(new Set(t.options).size,4);assert(t.options.includes(t.city))
 if(i>=4){let k=t.options.map(c=>c.id).sort().join();if(!sets.has(k))sets.set(k,new Set());sets.get(k).add(t.city.city)}
 let x=Math.random()*6,end=x+t.seconds*t.speed,j=t.options.indexOf(t.city),r=t.landingWidth/2,wait=Infinity,num=0
 for(let a=-1;a<10;a++)for(let z of new Set([j,(6-j)%6])){
 let p=a*6+z
 if(p+r>x&&p-r<end){num++;wait=Math.min(wait,Math.max(0,p-r-x)/t.speed)}
 }
 assert(num>0);windows[i].push([num,wait])
 })
 for(stop of journey.bonusStops){
 assert(stop>=2&&stop<=5)
 const b=bonus(),c=journey[stop].city,p=journey[stop-1].city,d=p.utc-c.utc
 if(!d)ties++
 let ans=b.q.startsWith('When')?((d%12||12)+':00 '+(d>=12?'PM':'AM')+', 1 January'):b.q.startsWith('Which')?journey[0].city.city:!d?'0 hours (simultaneous)':d===1?'1 hour':d+' hours'
 assert.equal(ans,b.correct);assert.equal(new Set(b.opts).size,3);assert(b.opts.includes(ans))
 if(b.q.startsWith('Which'))assert.equal(new Set(b.opts.map(o=>journey.slice(0,stop+1).find(t=>t.city.city===o).city.utc)).size,3)
 pos[b.opts.indexOf(ans)]++
 }
}
for(let retry of [false,true])for(let paid of [0,1])for(let miss=0;miss<3-paid;miss++)for(let perfect of [0,1]){
 const a=R.attempt(retry);if(paid)a('hint');for(let k=0;k<miss;k++)a('miss')
 let res=a(perfect?'perfect':'hit');assert.equal(res.stars,1+Number(!retry&&!miss)+perfect);assert.deepEqual(a('miss'),res)
}
console.log({counts,final,v,pos,ties,sets:sets.size,collisions:[...sets.values()].filter(x=>x.size>1).map(x=>[...x])})
for(let w of windows){for(let i of [0,1]){let a=w.map(x=>x[i]).sort((a,b)=>a-b);console.log([a[0],a.reduce((x,y)=>x+y)/a.length,a[9499],a.at(-1)])}}
for(let [i,c] of R.cities.entries())console.log(c.city,new Intl.DateTimeFormat('en',{timeZone:['Australia/Sydney','Asia/Tokyo','Asia/Kuala_Lumpur','Europe/Paris','Europe/London','America/New_York','Asia/Dubai','Asia/Singapore','America/Toronto','America/Los_Angeles','Europe/Rome','Asia/Amman','Africa/Cairo','Asia/Shanghai'][i],timeZoneName:'longOffset'}).format(new Date(Date.UTC(2027,0,1,-c.utc))))
console.log(process.versions.tz)
const rand=Math.random
let routes=0,total=0
function enumerate(a,i){
 if(a.length<6){for(let j=i;j<14;j++)enumerate([...a,R.cities[j]],j+1);return}
 function permute(prefix,left){
 if(left.length){for(const c of left)if(!left.some(o=>o.utc>c.utc))permute([...prefix,c],left.filter(o=>c!==o));return}
 routes++
 journey=prefix.map(city=>({city}))
 for(stop=2;stop<6;stop++)for(let k=0;k<3;k++){
 let once=true
 Math.random=()=>{if(once){once=false;return (k+.5)/3}return rand()}
 const b=bonus(),d=prefix[stop-1].utc-prefix[stop].utc
 const date=new Date(Date.UTC(2027,0,1,d))
 const clock=date.toLocaleTimeString('en-US',{timeZone:'UTC',hour:'numeric',minute:'2-digit'}).replace(/\s/g,' ')+', 1 January'
 const ans=b.q.startsWith('When')?clock:b.q.startsWith('Which')?prefix[0].city:!d?'0 hours (simultaneous)':d===1?'1 hour':d+' hours'
 assert.equal(ans,b.correct);assert.equal(new Set(b.opts).size,3);assert.equal(b.opts.filter(o=>o===ans).length,1)
 if(b.q.startsWith('Which'))assert.equal(new Set(b.opts.map(o=>prefix.slice(0,stop+1).find(t=>t.city===o).utc)).size,3)
 else if(b.q.startsWith('How'))assert(b.opts.every(o=>parseInt(o)>=d))
 total++
 }
 }
 permute([],a)
}
enumerate([],0);console.log({routes,total})
