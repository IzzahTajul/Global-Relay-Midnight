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
const url=globalThis.baseURL||pathToFileURL(resolve('game/index.html')).href
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
async function until(expr){for(let i=0;i<200;i++){if(await run(expr).catch(()=>false))return;await sleep(65)}console.log(errors,await run('[phase,ui.loadProgress.value,ui.loadMessage.innerText,typeof window.unblock, readyImages.map(i=>i.src.split("/").pop())]'));throw Error(expr)}
await send('Page.enable');await send('Network.enable')

const web=url.startsWith('http')
if(!web)await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
await send('Page.addScriptToEvaluateOnNewDocument',{source:`
window.tracks=[];window.starts=[];window.sources=[];window.contexts=[]
window.Audio=class extends Audio{
 constructor(path){super(path);tracks.push(this);this.name=path.split('/').pop().split('.')[0];this.addEventListener("play",()=>starts.push(this.name))}
}
const get=window.fetch
window.fetch=async(...a)=>{
 if(window.deny)throw Error('simulated fetch rejection')
 const response=await get(...a)
 if(window.delay&&String(a[0]).includes('tutorial'))await new Promise(r=>window.release=r)
 return response
}
window.AudioContext=class extends AudioContext{
 constructor(){super();this.buses=[];contexts.push(this)}
 createGain(){const g=super.createGain();if(this.buses.length<2){const m=this.createAnalyser();m.fftSize=4096;g.connect(m);this.buses.push({g,m})}return g}
 async decodeAudioData(bytes){const size=bytes.byteLength,b=await super.decodeAudioData(bytes);b.name=({1647011:'magic',769296:'midnight',905342:'tutorial',204425:'victory'})[size];return b}
 createBufferSource(){let s=super.createBufferSource(),start=s.start.bind(s),stop=s.stop.bind(s)
 s.start=(t,offset)=>{s.offset=offset;s.began=this.currentTime;sources.push(s);starts.push(s.buffer.name);return start(t,offset)}
 s.stop=()=>{s.done=true;return stop()};s.onended=()=>s.done=true;return s}
}
window.live=()=>[...tracks.filter(t=>!t.paused&&!t.ended).map(t=>t.name),...sources.filter(s=>!s.done).map(s=>s.buffer.name)]
window.time=()=>tracks.length?tracks.find(t=>!t.paused)?.currentTime:contexts[0].currentTime
window.peak=(i=0)=>{let m=contexts[0].buses[i].m,v=new Float32Array(4096);m.getFloatTimeDomainData(v);return Math.max(...v.map(Math.abs))}
window.statusQA=()=>[phase,live(),starts,tracks.map(t=>[t.name,t.currentTime,t.duration,t.volume,t.muted,t.paused,t.ended]),contexts[0]?.state,contexts.length?peak():null]
`})
async function tap(id){
 const pt=await run("(()=>{let b=ui."+id+".getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()")
 for(let type of ['touchStart','touchEnd'])await send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[pt]:[]})
 await sleep(110)
}
async function assert(expr,name){if(!await run(expr)){console.log(await run('statusQA()'),errors);throw Error(name)}console.log('pass',name)}
async function boundary(name){
 if(web)return
 await run("window.looping=tracks.find(x=>x.name==='"+name+"');looping.currentTime=looping.duration-.25")
 await sleep(750)
 await assert("looping.loop&&!looping.paused&&looping.currentTime>0&&looping.currentTime<1.5",'loop boundary '+name)
}

async function single(name){await until("live().includes('"+name+"')");await sleep(400);await assert("live().join()==='"+name+"'","one "+name)}
await size(375,667,true);await send('Emulation.setTouchEmulationEnabled',{enabled:true})
await send('Page.navigate',{url});await until("phase==='home'")
await assert("contexts.length===0&&prefs.musicVolume===15&&prefs.effectsVolume===45",'startup')
await tap('collect');await single('magic');await tap('closeAlbum')
console.log(await run('statusQA()'))
await boundary('magic');await tap('how');await single('tutorial');await assert(web?"peak()>0":"time()>0",'tutorial signal')
await boundary('tutorial');await tap('skip');await single('magic')
await assert("phase==='home'&&starts.filter(n=>n==='magic').length===2",'tutorial return')
await tap('action');await tap('action')
await assert("phase==='play'&&testPosition()".replace('testPosition()',web?"sources.at(-1).offset>0":"time()>0.5"),'same playhead')
await run("ui.hintBtn.click()");await sleep(100)
await assert("peak(1)>0&&act().rockets===2",'hint and SFX')
await tap('pause')
await run("window.position=contexts[0].currentTime;window.head=tracks.find(t=>t.name==='magic')?.currentTime")
await sleep(550)
await assert("phase==='paused'&&contexts[0].state==='suspended'&&position===contexts[0].currentTime&&(!tracks.length||tracks[0].currentTime===head)",'frozen')
await tap('resume');await single('magic')
await assert("contexts[0].state==='running'&&(!tracks.length||time()>head&&time()<head+1)",'resume')
await tap('sound')
await assert("prefs.muted&&contexts[0].buses.every(x=>x.g.gain.value===0)&&tracks.every(t=>t.muted)",'immediate mute')
await tap('sound')
await run(`window.hit=()=>{start=stage().options.indexOf(stage().city)-elapsed*dir*stage().speed;ui.action.click()};journey.bonusStops=[2,5];window.magicStarts=starts.length`)
for(let i=0;i<6;i++){
 if(i===3){await assert("phase==='preview'",'memory');await run("last-=3050");await until("phase==='play'")}
 if(i===5){
  await single('midnight');await assert(web?"peak()>0":"time()>0",'midnight signal')
  await boundary('midnight');await run("last-=10010;launch();ui.action.click()")
  await assert("phase==='play'&&s6Retried&&starts.filter(n=>n==='midnight').length===1",'retry')
 }
 await run("hit()")
 await assert("phase==='win'&&live().join()==='"+(i===5?'midnight':'magic')+"'",'win '+i)
 await run("last-=1800");await until("phase==='bonus'||phase==='map'")
 if(i===2||i===5){
  await sleep(425)
  await assert("live().join()==='"+(i===5?'midnight':'magic')+"'&&(!tracks.length||Math.abs(tracks.find(t=>!t.paused).volume-.066)<.001)",'bonus duck')
  await run("resolveBonus(bonusQ.correct);ui.action.click()")
 }
 if(i===5)await single('magic')
 await assert("phase==='map'&&live().join()==='magic'",'landmark '+i)
 if(i===4)await assert("starts.length===magicStarts",'no restart through stages 1–5')
 await run("ui.action.click()")
}
await sleep(2650)
console.log('countdown',await run('statusQA()'))
await assert("phase==='final'&&(!tracks.length||tracks[0].volume<.09&&tracks[0].volume>.04)",'countdown fade')
await until("phase==='end'");await single('victory')
console.log('end',await run('statusQA()'))
await assert("starts.filter(n=>n==='victory').length===1&&(!tracks.length?!sources.at(-1).loop:!tracks.at(-1).loop)",'victory once')
await sleep(10000)
await assert("live().length===0&&starts.filter(n=>n==='victory').length===1&&peak()===0",'results silent')
await tap('action');await single('magic')
await assert("phase==='guide'&&contexts.length===1&&(!tracks.length?sources.at(-1).offset===0:time()<1)",'replay fresh')
await run("finish()");await sleep(200);await run("goHome()");await single('magic')
await run("for(let i=0;i<12;i++){tutorial(false);exitPractice('skipped')}")
await single('magic')
await run("setPref('musicVolume',34);setPref('muted',true)")
await send('Page.reload');await sleep(600);await until("phase==='home'")
await tap('collect');await tap('closeAlbum')
await assert("prefs.muted&&prefs.musicVolume===34&&starts.length===0",'muted reload')
await tap('sound');await single('magic')
await assert("Math.abs(contexts[0].buses[0].g.gain.value-.34)<.001",'stored volume')
const orig=(await send('Target.getTargetInfo')).targetInfo.targetId
await tap('action');await tap('action')
let tab=await send('Target.createTarget',{url:'about:blank',background:false});await sleep(540)
await assert("document.hidden&&phase==='paused'&&contexts[0].state==='suspended'&&tracks.every(t=>t.paused)",'hidden')
await send('Target.activateTarget',{targetId:orig});await send('Target.closeTarget',{targetId:tab.targetId});await sleep(180)
await tap('resume');await single('magic')
if(web){
 await run("goHome();window.delay=true;tutorial(false)")
 await until("typeof window.release==='function'")
 await run("exitPractice('skipped');release()")
 await single('magic')
 await assert("!starts.includes('tutorial')",'stale start cancelled')
 await run("window.deny=true;startJourney();stop=5;begin()");await single('midnight')
 await assert("tracks.some(t=>t.name==='midnight'&&t.currentTime>0)",'media fallback')
}else{
 await run("goHome();window.Audio.prototype.play=()=>Promise.reject(Error('blocked'));tutorial(false)")
 await sleep(450);await run("exitPractice('skipped');startJourney();begin()")
 await assert("phase==='play'&&act().rockets===3",'playback denied does not block game')
}
console.log('errors',errors)
await send('Browser.close')
}finally{chrome.kill();globalThis.localServer?.close()}




