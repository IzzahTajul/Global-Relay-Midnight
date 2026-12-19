const fs=require('fs'),assert=require('assert/strict')
let seed=28029
Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
const Relay25=eval(fs.readFileSync('game/Relay25/relay.js','utf8')+';Relay25')
const src=fs.readFileSync('game/game.js','utf8')
let journey,stop
const bonus=eval(src.slice(src.indexOf('function formatClock'),src.indexOf('function startBonus'))+';buildBonusQuestion')
const pos=[0,0,0],ranks=[[0,0,0],[0,0,0]]
let simultaneous=0,orders=0
function time(h){return (h%12||12)+':00 '+(h>=12?'PM':'AM')+', 1 January'}
for(let i=0;i<12000;i++){
 journey=Relay25.journey();stop=2+(i%4)
 const completed=journey.slice(0,stop+1).map(t=>t.city)
 const b=bonus(),p=completed.at(-2),c=completed.at(-1),d=p.utc-c.utc
 assert.equal(new Set(b.opts).size,3);assert(b.opts.includes(b.correct))
 pos[b.opts.indexOf(b.correct)]++
 for(const t of journey.slice(stop+1))assert(!JSON.stringify(b).includes(t.city.city))
 if(!b.context){
 orders++
 const cities=b.opts.map(name=>completed.find(o=>o.city===name))
 assert.equal(new Set(cities.map(o=>o.utc)).size,3)
 assert.equal(b.correct,cities.sort((a,b)=>b.utc-a.utc)[0].city)
 }else{
 for(const x of [p,c])assert(b.context.includes(x.city+' UTC'+(x.utc>=0?'+':'')+x.utc))
 if(!d)simultaneous++
 const isClock=b.q.startsWith('At')
 assert.equal(b.correct,isClock?time(d):d===0?'0 hours (simultaneous)':d===1?'1 hour':d+' hours')
 const values=b.opts.map(o=>isClock?(parseInt(o)%12+(o.includes('PM')?12:0)-(o.includes('December')?24:0)):parseInt(o))
 ranks[+isClock][values.sort((a,b)=>a-b).indexOf(d)]++
 }
}
assert(pos.every(n=>n>3750&&n<4250));assert(ranks.flat().every(n=>n>100));console.log({pos,ranks,orders,simultaneous})
