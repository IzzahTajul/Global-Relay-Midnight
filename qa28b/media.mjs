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
await press('collect')
await run(`window.parts=[];window.rec=testAudio[0].createScriptProcessor(2048,1,1)
for(let b of testAudio[0].buses)b.node.connect(rec)
rec.onaudioprocess=e=>parts.push(e.inputBuffer.getChannelData(0).slice())
rec.connect(testAudio[0].destination)`)
await sleep(4000)
await press('closeAlbum')
await run("startJourney();stop=5;begin()")
await sleep(1850)
await run("ui.hintBtn.click()")
await sleep(2050)
await run("start=stage().options.indexOf(stage().city)-elapsed*dir*stage().speed;launch()")
await sleep(1420)
await run("finish()")
await sleep(2500)
let [rate,raw]=await run(`(()=>{
rec.disconnect();rec.onaudioprocess=null
const a=new Int16Array(parts.length*2048)
for(let j=0;j<parts.length;j++)for(let i=0;i<2048;i++)a[2048*j+i]=Math.trunc(parts[j][i]*32767)
let s='',b=new Uint8Array(a.buffer)
for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192))
return [testAudio[0].sampleRate,btoa(s)]
})()`)
let pcm=Buffer.from(raw,'base64'),header=Buffer.alloc(44)
header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16)
header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
fs.writeFileSync('qa28b/audio-preview.wav',Buffer.concat([header,pcm]))
const samples=new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2)
console.log('rate seconds peak',rate,samples.length/rate,samples.reduce((max,n)=>Math.max(max,Math.abs(n)),0)/32768)
await run(`function fit(){
 let a=ui.results.getBoundingClientRect(),b=ui.results.parentElement.getBoundingClientRect()
 return [a.top-b.top,b.bottom-a.bottom,ui.game.scrollHeight-innerHeight]
}
function fixture(){
 startJourney()
 stageResults=journey.map(s=>({city:s.city,stars:3,perfect:true}))
 journeyAwards=medals.map(m=>m[0])
 stars=18;bonusTokens=2;bestStreak=6;perfects=6;stop=5
 finish()
}`)
for(const [w,h] of [[640,480],[375,667],[844,390]]){
 await size(w,h,w===375)
 await run('fixture()')
 await sleep(150)
 console.log(w,'results',await run('fit()'))
 await run('openAlbum()');await sleep(110)
 console.log('album',await run("[ui.shelf.scrollHeight-ui.shelf.clientHeight,ui.closeAlbum.getBoundingClientRect().bottom-innerHeight]"))
 if(w===375)await shot('portrait-collection')
 await run("ui.closeAlbum.click();goHome();tutorial(false);practiceAction()")
 if(w===375)await shot('portrait-practice')
 console.log('practice',await run("[ui.game.scrollHeight-innerHeight,ui.city.clientHeight]"))
 await run("startJourney();stop=5;begin()")
 if(w===640)await shot('compact')
 console.log('play',await run("[ui.game.scrollWidth-innerWidth,ui.game.scrollHeight-innerHeight]"))
 await run("pendingAwards=medals.slice(1).map(m=>m[0]);reveal()")
 console.log('map',await run("[ui.map.getBoundingClientRect().height,ui.game.scrollHeight-innerHeight]"))
 if(w===844)await shot('mapstress')
}
console.log(errors)
await send('Browser.close')
}finally{chrome.kill()}
