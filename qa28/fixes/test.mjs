import {spawn} from 'node:child_process'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {tmpdir} from 'node:os'
const profile=fs.mkdtempSync(resolve(tmpdir(),'relayQA-'))
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'])
const sleep=t=>new Promise(r=>setTimeout(r,t))
try {
let file=profile+'/DevToolsActivePort'
for(let i=0;i<100&&!fs.existsSync(file);i++)await sleep(100)
const port=fs.readFileSync(file,'utf8').split('\n')[0].trim()
const tabs=await (await fetch('http://127.0.0.1:'+port+'/json')).json()
const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl)
await new Promise(r=>ws.onopen=r)
let n=0,pending={},errors=[]
ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id)pending[m.id](m);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception.description)}
async function send(method,params={}){let id=++n;let m=await new Promise(r=>{pending[id]=r;ws.send(JSON.stringify({method,params,id}))});if(m.error)throw Error(JSON.stringify(m.error));return m.result}
async function run(expression){let r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description);return r.result.value}
const size=(width,height,mobile=false)=>send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1})
await send('Runtime.enable')
await size(960,640)
const url=pathToFileURL(resolve('game/index.html')).href
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
async function until(expr){for(let i=0;i<100;i++){if(await run(expr).catch(()=>false))return;await sleep(65)}console.log(errors,await run('[phase,ui.loadProgress.value,ui.loadMessage.innerText,typeof window.unblock, readyImages.map(i=>i.src.split("/").pop())]'));throw Error(expr)}
await send('Page.enable');await send('Network.enable')
await send('Network.setBlockedURLs',{urls:['*city-2.png*']})
await send('Page.navigate',{url})
await until("!ui.loadRetry.hidden && phase==='loading' && document.querySelector('main').hidden")
console.log('B1 blocked')
await send('Network.setBlockedURLs',{urls:[]})
let preload=await send('Page.addScriptToEvaluateOnNewDocument',{source:`const orig=Image.prototype.decode;Image.prototype.decode=async function(){await orig.call(this);if(this.src.includes('city-2.png'))await new Promise(r=>window.unblock=r)}`})
await run('ui.loadRetry.click()')
await until("typeof window.unblock==='function'&&ui.loadProgress.value===17")
check(await run("phase==='loading' && !ui.loading.hidden && document.querySelector('main').hidden"),'early play')
await run('unblock()')
await until("phase==='home'&&ui.loadProgress.value===18&&ui.loading.hidden")
console.log('B1 retry and delay pass')
await send('Page.removeScriptToEvaluateOnNewDocument',preload)
await run(`audible=false;ui.action.click();ui.action.click()
function prep(){begin();start=1;dir=1;let s=stage();s.options=[...Relay25.cities.filter(c=>c!==s.city).slice(0,3),s.city];drawRail()}
function check(ok,msg){if(!ok)throw Error(msg)}
prep()`)
async function input(touch){
 let pt=await run("(()=>{let b=ui.action.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()")
 for(let clickCount of [1,2]){
 if(touch){for(let type of ['touchStart','touchEnd'])await send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[pt]:[]})}
 else for(let type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...pt,button:'left',clickCount})
 await sleep(45)
 }
 await sleep(90)
 check(await run("act().rockets===2&&act().misses===1&&elapsed>0"),'repeat '+touch)
}
await input(false)
await size(390,844,true);await send('Emulation.setTouchEmulationEnabled',{enabled:true})
await run('prep()');await input(true)
console.log('G1 mouse/touch pass')
console.log(await run(`(()=>{
const original=performance.now.bind(performance);let clock=1000;performance.now=()=>clock
prep();start=2.5;launch();clock+=150;launch();check(phase==='win','next target')
prep();launch();clock+=350;launch();check(act().rockets===1,'later miss')
stop=4
for(let ms of [9999,10000,11000]){
 bonusTokens=0;startBonus();clock+=ms;resolveBonus(bonusQ.correct);check(phase==='bonus_result'&&bonusTokens===Number(ms<10000),'deadline '+ms)
}
startBonus();clock+=10001;ui.pause.click();check(phase==='bonus_result','pause after expiry')
startBonus();clock+=9500;ui.pause.click();clock+=20000;ui.action.click();clock+=501;resolveBonus(bonusQ.correct);check(bonusTokens===0,'pause time')
performance.now=original
check(facts[1].includes('333')&&facts[5].includes('1931')&&Relay25.cities[1].clues[1].includes('orange')&&Relay25.cities[9].clues[0].includes('Orange'),'facts')
return 'G1 next valid, G4 deadline/pause, G9 pass'
})()`))
await run(`function sample(){
 journey=Relay25.journey();stop=5
 journey.forEach((s,i)=>s.city=Relay25.cities[[1,13,11,12,10,9][i]])
 reveal()
}
function validate(){
 const labels=[...ui.route.querySelectorAll('text')],r=labels.map(e=>e.getBoundingClientRect())
 const frame=ui.map.getBoundingClientRect()
 check(labels.length===stop+1,'count')
 for(let i=0;i<r.length;i++){
 let b=r[i];check(b.left>=frame.left&&b.right<=frame.right&&b.top>=frame.top&&b.bottom<=frame.bottom,'outside')
 for(let a of r.slice(i+1))check(b.right<=a.left||a.right<=b.left||b.bottom<=a.top||a.bottom<=b.top,'intersection')
 if(!ui.routeKey.hidden)check(ui.routeKey.children[i].textContent===(i+1)+'. '+journey[i].city.city,'key')
 }
 check(ui.routeKey.hidden||ui.routeKey.children.length===stop+1,'spoiler')
}
sample()`)
for(let [w,h] of [[640,480],[390,844],[844,390],[1280,800]]){
 await size(w,h,w<500);await sleep(120)
 console.log(w,await run("validate();[ui.routeKey.hidden,ui.map.getBoundingClientRect().height]"))
 if(w===640||w===844)fs.writeFileSync('qa28/fixes/map'+w+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'))
 console.log(await run(`(()=>{
 for(stop=0;stop<6;stop++){reveal();validate()}
 stop=5
 let bad=0
 for(let i=0;i<50;i++){startBonus();let a=ui.bonusCard.getBoundingClientRect(),b=ui.bonusCard.parentElement.getBoundingClientRect();if(a.top<b.top-1||a.bottom>b.bottom+1)bad++
 resolveBonus(null);a=ui.bonusCard.getBoundingClientRect();b=ui.bonusCard.parentElement.getBoundingClientRect();if(a.top<b.top-1||a.bottom>b.bottom+1)bad++}
 sample();return ['clipped bonus',bad]
})()`))
}
console.log('errors',errors)
await send('Browser.close')
}finally{chrome.kill()}


