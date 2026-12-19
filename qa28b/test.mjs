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
await send('Network.setBlockedURLs',{urls:['*city-2.png*']})
await send('Page.navigate',{url})
await until("!ui.loadRetry.hidden && phase==='loading'")
await send('Network.setBlockedURLs',{urls:[]})
await run('ui.loadRetry.click()')
await until("phase==='home'&&readyImages.length===18")
console.log('loader restored')
await shot('home')
await press('action')
await test("phase==='practice'&&!act&&journey.length===0",'first practice')
await press('action');await until("practicePosition>.65");await shot('tutorial')
await until("Math.abs(practicePosition-1)<.14")
await press('action')
await test("practiceStep===2&&stars===0&&discovered.size===0&&!unlocked.size&&!act",'tutorial isolated')
await press('action');await press('action')
await test("phase==='guide'&&readSave('relayTutorial','')==='completed'",'tutorial persisted')
await press('action');await sleep(500)
console.log('sound',await run("[testAudio.length,testAudio[0].state,testAudio[0].buses.map(b=>b.node.gain.value),peak()]"))
await test("testAudio.length===1&&peak()[0]>0",'music signal')
await run("soundtrack.cue('finish')");await sleep(50)
await test("peak()[1]>0",'effects signal')
await press('sound');await sleep(180)
await test("testAudio[0].buses.every(b=>b.node.gain.value===0)&&peak().every(x=>x===0)",'mute all')
await press('sound')
await run(`function aim(i){start=i-dir*elapsed*stage().speed;drawRail()}
function hit(){aim(stage().options.indexOf(stage().city));ui.action.click()}
function tab(id){document.querySelector('[data-tab='+id+']').click()}
function tick(t){last-=t*1000}
function bounds(){let rect=ui.dashboard.open?ui.dashboard:ui.album.open?ui.album:ui.game;return [...rect.querySelectorAll('button')].filter(b=>b.offsetHeight>0&&!b.closest('#shelf')).filter(b=>{let r=b.getBoundingClientRect();return r.left<0||r.top<0||r.bottom>innerHeight+1||r.right>innerWidth+1}).map(b=>b.id||b.textContent)}
aim(.5);ui.action.click();ui.action.click()`)
await test("act().rockets===2&&act().misses===1",'repeat miss')
await run("hit();tick(2)");await until("phase==='map'")
await test("unlocked.has(0)&&!ui.award.hidden&&stars===2",'first badge')
await shot('notification')
await press('action');await press('pause')
await test("phase==='paused'&&ui.dashboard.open",'pause')
await sleep(170)
await test("testAudio[0].state==='suspended'",'pause audio')
const frozen=await run('[elapsed,spark,act().rockets]')
await run('ui.action.click();launch();ui.hintBtn.click();openAlbum()');await sleep(300)
check(JSON.stringify(frozen)===JSON.stringify(await run('[elapsed,spark,act().rockets]')),'paused leakage')
await test("!ui.album.open&&!ui.dashboard.querySelector('img')&&!ui.shelf.children.length",'spoiler guard')
await shot('progress')
await run("tab('badges')");await shot('achievements')
await run("tab('settings')");await shot('settings')
await run(`function slider(k,x){ui[k].value=x;ui[k].dispatchEvent(new Event('input'))}
ui.music.click();ui.effects.click();slider('musicVolume',32);slider('effectsVolume',58);ui.motion.click()`)
await test("!prefs.music&&!prefs.effects&&prefs.motion&&prefs.musicVolume===32&&prefs.effectsVolume===58",'settings')
await press('resume');await sleep(150)
await test("phase==='play'&&testAudio[0].state==='running'&&testAudio[0].buses.every(b=>b.node.gain.value===0)",'disabled buses')
await press('pause');await run("tab('settings');ui.music.click();ui.motion.click()");await press('resume');await sleep(250)
await test("peak()[0]>0&&peak()[1]===0&&Math.abs(testAudio[0].buses[0].node.gain.value-.32)<.001",'music only')
await press('pause');await run("tab('settings');ui.effects.click();ui.music.click()");await press('resume');await run("soundtrack.cue('hint')");await sleep(75)
await test("peak()[0]===0&&peak()[1]>0&&Math.abs(testAudio[0].buses[1].node.gain.value-.58)<.001",'effects only')
await press('pause')
await run("ui.music.click();slider('musicVolume',20);slider('effectsVolume',45);ui.leave.click();ui.stay.click()")
await test("phase==='paused'&&ui.confirmHome.hidden",'home cancelled')
await run("ui.leave.click();ui.abandon.click()")
await test("phase==='home'&&discovered.size===1&&!stars",'confirmed home')
await press('action');await test("phase==='guide'",'no repeated tutorial')
await press('action')
async function journeyRun(){
 for(let i=0;i<6;i++){
  if(i===3){
   await run("ui.pause.click()");const p=await run('elapsed');await sleep(130);check(p===await run('elapsed'),'memory')
   await run("ui.resume.click();tick(3.1)");await until("phase==='play'")
  }
  await test("phase==='play'&&stop==="+i,'stage '+(i+1))
  await run('hit();tick(2)');await until("['bonus','map'].includes(phase)")
  if(await run("phase==='bonus'")){
    await run("ui.pause.click()");const p=await run('elapsed');await sleep(130);check(p===await run('elapsed'),'bonus')
    await run("ui.resume.click();resolveBonus(bonusQ.correct);ui.action.click()")
  }
  await run("ui.action.click()")
 }
 await run('tick(5.2)');await until("phase==='end'")
 await test("stars===18&&bestStreak===6&&bonusTokens===2&&midnightGenius&&[0,2,3,4,5].every(i=>unlocked.has(i))",'journey conditions')
}
await journeyRun()
await run('ui.collect.click()');await shot('collection')
await test("ui.album.open&&ui.shelf.children.length===14&&ui.shelf.querySelectorAll('img').length===discovered.size",'collection')
await run("ui.closeAlbum.click();ui.action.click();ui.action.click()")
await journeyRun()
await test("testAudio.length===1&&pendingAwards.length===0&&!journeyAwards.includes('First Spark')",'replay')
await run("ui.homeBtn.click();ui.action.click();ui.action.click();ui.pause.click()")
await send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,autoRepeat:true})
await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32})
await test("phase==='paused'&&act().rockets===3",'repeat key isolation')
for(let [w,h] of [[640,480],[375,667],[844,390]]){
 await size(w,h,w===375)
 for(let id of ['summary','badges','settings']){
  await run("tab('"+id+"')")
  await sleep(120)
  console.log(w,id,await run("[bounds(),ui.dashboard.querySelector('.pages').scrollHeight-ui.dashboard.querySelector('.pages').clientHeight]"))
  if(id==='summary'&&w===375)await shot('portrait')
  if(id==='badges'&&w===844)await shot('landscape')
 }
}
await run("ui.resume.click();stop=5;begin()")
for(let v of ['puzzle','fog','spotlight','scrambled']){
 await run("stage().variant='"+v+"';begin();tick(1.01)")
 await sleep(60);await run('ui.pause.click()')
 const state=()=>run("[elapsed,spark,ui.city.innerHTML,ui.city.getAttribute('style'),...pausedAnimations.map(a=>a.currentTime)]")
 await sleep(60);const a=JSON.stringify(await state());await sleep(290)
 check(a===JSON.stringify(await state()),'freeze '+v)
 await run('ui.resume.click()');await sleep(60);check(a!==JSON.stringify(await state()),'resume '+v)
 console.log('frozen',v)
}
console.log('runtime errors',errors)
await send('Browser.close')
}finally{chrome.kill()}

