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
await send('Page.addScriptToEvaluateOnNewDocument',{source:`
window.testAudio=[]
window.AudioContext=class extends AudioContext{
 constructor(){super();testAudio.push(this);this.buses=[];this.active=new Set()}
 createGain(){let node=super.createGain();if(this.buses.length<2){
 const meter=this.createAnalyser();meter.fftSize=2048;node.connect(meter)
 this.buses.push({node,meter})
 }return node}
 createOscillator(){const osc=super.createOscillator();this.active.add(osc);osc.addEventListener('ended',()=>this.active.delete(osc));return osc}
}
window.peak=()=>testAudio[0].buses.map(({meter})=>{let values=new Float32Array(2048);meter.getFloatTimeDomainData(values);return Math.max(...values.map(Math.abs))})
`})
const shot=async(name)=>{await sleep(130);fs.writeFileSync('qa28b/screens/'+name+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'))}
const press=async id=>{
 const pt=await run("(()=>{let b=ui."+id+".getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()")
 for(let type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x:pt.x,y:pt.y,button:'left',clickCount:1})
 await sleep(55)
}
async function test(expr,name){let ok=await run(expr);check(ok,name+' '+JSON.stringify(await run('[phase,elapsed,stop]')));console.log('pass',name)}

await send('Page.navigate',{url})
await until("phase==='home'")
await press('action');await press('skip')
await test("phase==='guide'&&localStorage.relayTutorial.includes('skipped')&&!act&&stars===0&&unlocked.size===0",'skip')
await run("localStorage.relayBest='13';localStorage.relayDiscovered=JSON.stringify(Array.from({length:13},(_,i)=>i))")
await send('Page.reload');await sleep(550);await until("phase==='home'")
await test("best===13&&discovered.size===13&&tutorialStatus==='skipped'&&unlocked.size===1",'prior saves')
await press('action');await press('action')
await run(`function aim(){start=stage().options.indexOf(stage().city)-elapsed*dir*stage().speed;drawRail()}
function win(){aim();ui.action.click()}
function simulate(id){let c=Relay25.cities[id];stage().city=c;stage().options=[c,...Relay25.cities.filter(x=>x!==c).slice(0,3)];begin()}
simulate(13);win()`)
await test("unlocked.size===2&&unlocked.has(1)&&discovered.size===14&&pendingAwards.length===1",'world unlock')
await run("recordProgress();recordProgress()")
await test('pendingAwards.length===1','once')
await send('Page.reload');await sleep(550);await until("phase==='home'")
await test('best===13&&discovered.size===14&&unlocked.has(1)&&!pendingAwards.length','persist world')
await press('action');await press('action')
await run(`function hitNow(){start=stage().options.indexOf(stage().city)-elapsed*dir*stage().speed;drawRail();launch()}
stop=5;begin();ui.hintBtn.click();hitNow()`)
await test("!unlocked.has(3)&&!midnightGenius&&stars===3",'manual hint excludes Genius')
await run("begin(true);hitNow()")
await test("!unlocked.has(3)&&!midnightGenius&&lastEarned===2",'retry excludes Genius')
await run("startJourney();stop=5;begin();elapsed=4.2;hitNow()")
await test("!unlocked.has(3)&&!midnightGenius",'late Genius excluded')
await run("startJourney();stop=5;begin();elapsed=10.001;launch()")
await test("phase==='failed'&&!unlocked.has(3)",'timeout')
await run("ui.action.click()")
await test("phase==='play'&&act().rockets===3&&s6Retried",'retry')
await run("goHome();startJourney();stop=5;begin();hitNow()")
await test('unlocked.has(3)&&midnightGenius','eligible Genius')
await run("bonusTokens=1;startBonus();last-=10001;resolveBonus(bonusQ.correct)")
await test("bonusTokens===1&&!unlocked.has(4)",'expired bonus rejected')
await run("startBonus();resolveBonus(bonusQ.correct)")
await test("unlocked.has(4)&&bonusTokens===2",'expert')
await run("startJourney();stars=15;streak=5;stop=5;begin();hitNow()")
await test("unlocked.size===6&&stars===18&&streak===6",'perfect milestones')
await run("ui.pause.click();setPref('motion',true);setPref('musicVolume',21);save('relayBest',18)")
await send('Page.reload');await sleep(550);await until("phase==='home'")
await test("unlocked.size===6&&best===18&&prefs.motion&&prefs.musicVolume===21&&lifetime.streak===6&&lifetime.tokens===2",'all badges and settings reloaded')
await press('collect');await test("ui.shelf.querySelectorAll('img').length===14",'home collection')
await press('closeAlbum')
const blocked=await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})"})
await send('Page.reload');await sleep(600);await until("phase==='home'")
await test("!best&&!unlocked.size&&!discovered.size",'storage blocked')
await press('action');await press('skip');await press('action')
await run("start=stage().options.indexOf(stage().city)-elapsed*dir*stage().speed;launch()")
await test("phase==='win'&&discovered.size===1&&unlocked.has(0)",'in-memory progress')
await run("goHome();startJourney();begin()")
await send('Emulation.setTouchEmulationEnabled',{enabled:true})
async function tap(id){
 const pt=await run("(()=>{let b=ui."+id+".getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()")
 for(let type of ['touchStart','touchEnd'])await send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[pt]:[]})
}
await run("start=.5-elapsed*dir*stage().speed")
await tap('action');await tap('action');await sleep(140)
await test("act().misses===1&&act().rockets===2",'rapid touch')
await tap('pause');await sleep(120)
await test("phase==='paused'",'touch pause')
await tap('resume');await sleep(130)
await test("phase==='play'",'touch resume')
await run("goHome();startJourney();begin();ui.pause.click();ui.music.click();ui.resume.click()")
await test("!prefs.music&&discovered.size===1",'blocked prefs')
await run('ui.pause.click();ui.music.click();ui.resume.click()')
const orig=(await send('Target.getTargetInfo')).targetInfo.targetId
async function hide(t){
 let tab=await send('Target.createTarget',{url:'about:blank',background:false})
 await sleep(150)
 let state=await run("[document.hidden,phase,elapsed,testAudio[0].state]")
 await sleep(t)
 await send('Target.activateTarget',{targetId:orig})
 await send('Target.closeTarget',{targetId:tab.targetId})
 await sleep(130)
 console.log('visibility',state,await run("[document.hidden,phase,elapsed,testAudio[0].state]"))
 return state
}
let state=await hide(600)
if(state[0]){
 await test("!document.hidden&&phase==='paused'&&testAudio[0].state==='suspended'",'real hidden')
 await press('resume')
 await run('start=stage().options.indexOf(stage().city)-elapsed*dir*stage().speed;launch()')
 await hide(2000)
 await test("phase==='win'&&elapsed<1",'hidden win')
 await run("show('final','5','countdown')")
 await hide(1500)
 await test("phase==='final'&&elapsed<1",'hidden final')
}else{
 console.log('headless did not hide target')
}
console.log('errors',errors)
await send('Browser.close')
}finally{chrome.kill()}
