const assert=require('node:assert/strict')
const R=eval(require('node:fs').readFileSync('game/Relay25/relay.js','utf8')+';Relay25')
let last,seen=new Set()
for(let i=0;i<10000;i++){
 const j=R.journey(),s=j[5]
 assert.equal(new Set(j.map(x=>x.city.id)).size,6)
 assert(j.every((x,k)=>!k||x.city.utc<=j[k-1].city.utc))
 assert(j.every(x=>new Set(x.options).size===4&&x.options.includes(x.city)))
 assert(j.bonusStops.length===2&&j.bonusStops[0]>=2&&j.bonusStops[1]<=5&&j.bonusStops[0]<j.bonusStops[1])
 assert.notEqual(last,s.variant);last=s.variant;seen.add(s.city.city)
 assert([5,6,9,10].includes(s.puzzleOrder[0])&&new Set(s.puzzleOrder).size===16)
 s.scrambleSeq.forEach((p,k)=>{
 assert.equal([...p].sort().join(''),'012345678')
 assert(p.filter((x,t)=>x===t).length>=k)
 assert(k||p.every((x,t)=>x!==t))
 if(k)assert(s.scrambleSeq[k-1].every((x,t)=>x!==t||p[t]===t))
 })
}
console.log(seen)
