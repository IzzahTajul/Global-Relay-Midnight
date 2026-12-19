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

await tap('sound')
await assert("contexts.length===1&&prefs.muted&&tracks.every(t=>t.muted)",'sound control unlock and mute')
await tap('sound');await single('magic')
await run(`window.samples=[];window.watch=true;function meter(){if(!watch)return;samples.push([performance.now(),...tracks.map(t=>t.volume)]);requestAnimationFrame(meter)};meter()`)
await tap('action')
await single('tutorial')
const samples=await run("watch=false;samples.filter(s=>s.length===3&&s[1]>0&&s[2]>0)")
check(samples.length>=3,'fade samples')
const span=samples.at(-1)[0]-samples[0][0]
console.log('crossfade sampled span',span,'ms; samples',samples.length)
check(samples.every(s=>Math.abs(s[1]+s[2]-.15)<.001)&&span>200&&span<380,'crossfade envelope')
await run("practiceAction();practicePosition=1;practiceAction();practiceAction();practiceAction()")
await single('magic');await assert("phase==='guide'&&tutorialStatus==='completed'",'complete practice')
await run("ui.action.click();stop=5;begin()")
await single('midnight')
await run("failStage('fixture')")
await single('midnight')
await run("ui.action.click();startBonus()")
await single('midnight')
await run("resolveBonus(null)")
await single('midnight')
await assert("phase==='bonus_result'&&Math.abs(tracks.at(-1).volume-.066)<.001",'ducked feedback')
await run("ui.action.click()");await single('magic')
await run("ui.pause.click();setPref('music',false)")
await assert("tracks.every(t=>t.muted)&&contexts[0].buses[1].g.gain.value>0",'independent music switch')
await run("setPref('music',true);setPref('effects',false)")
await assert("tracks[0].volume>0&&contexts[0].buses[1].g.gain.value===0",'independent effects switch')
console.log('errors',errors)
await send('Browser.close')
}finally{chrome.kill()}
