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
await send('Page.navigate',{url})
await sleep(650)
await send('Log.enable')
await send('Network.enable')
let log=[],original=ws.onmessage
ws.onmessage=e=>{original(e);let m=JSON.parse(e.data);if(m.method==='Log.entryAdded'||m.method==='Network.loadingFailed')log.push(m.params)}
await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0})
await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}})"})
await send('Page.reload');await sleep(650)
console.log(await run("Promise.all(Relay25.cities.map(async c=>{let i=new Image;i.src=c.image;await i.decode();return i.width}))"))
await send('Emulation.setTouchEmulationEnabled',{enabled:true})
async function tap(id){
 let point=await run("(()=>{let b=ui."+id+".getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()")
 for(let type of ['touchStart','touchEnd'])await send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[point]:[]})
 await sleep(120)
}
async function space(){for(let type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,code:'Space',key:' ',windowsVirtualKeyCode:32})}
await size(390,844,true);await tap('action');await space();await tap('hintBtn')
console.log('interaction',await run('[phase,act(),audio.state]'))
await tap('pause');let e=await run('elapsed');await sleep(600);console.log('paused',await run('[phase,elapsed-'+e+']'))
await space()
console.log('frame',await run('new Promise(done=>{let a=performance.now(),t=elapsed,k=0;requestAnimationFrame(function f(){k++;if(performance.now()-a<1500)requestAnimationFrame(f);else done([k,performance.now()-a,(elapsed-t)*1000])})})'))
await run(`audible=false;
function setup(){journey=Relay25.journey();journey.forEach((s,i)=>s.city=Relay25.cities[[0,2,7,3,4,9][i]]);stop=5;stageResults=journey.map(s=>({city:s.city,stars:3}));stars=18;bonusTokens=2;midnightGenius=true;perfects=6;discovered=new Set(Relay25.cities.map(c=>c.id))}
function box(e){let b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round)}
function layout(){
 setup();reveal()
 let labels=[...document.querySelectorAll('#route text')],r=labels.map(box),over=[]
 r.forEach(([x,y,u,v],i)=>r.slice(i+1).forEach(([a,b,c,d],j)=>{if(a<u&&b<v&&x<c&&y<d)over.push([labels[i].textContent,labels[i+j+1].textContent])}))
 let section=document.querySelector('section'),out={over,px:r[0][3]-r[0][1]}
 for(let i=0;i<100;i++){startBonus();if(bonusQ.q.startsWith('When'))break}
 out.q=[box(section),box(ui.bonusCard),box(ui.bonusCard.querySelector('button'))]
 resolveBonus(null);out.ans=[box(section),box(ui.bonusCard),box(ui.bonusCard.querySelector('.exp'))]
 finish();out.end=[box(section),box(ui.results),box(ui.action)]
 return out
}`)
for(let [w,h] of [[640,480],[844,390],[390,844],[320,568],[1280,720]]){
 await size(w,h,w<500);console.log(w,JSON.stringify(await run('layout()')))
}
console.log('late bonus',await run("startBonus();last-=11000;bonusTokens=0;resolveBonus(bonusQ.correct);[phase,bonusTokens]"))
console.log('double',await run("stop=5;begin();start=.5;ui.action.click();ui.action.click();[act(),ui.hint.textContent]"))
console.log('map',await run("setup();reveal();[...document.querySelectorAll('#route text')].map(e=>[e.textContent,box(e)])"))
console.log('memory before',await send('Memory.getDOMCounters'))
await run("for(let i=0;i<100;i++){setup();begin();finish();ui.action.click()}0")
await send('HeapProfiler.collectGarbage')
console.log('after',await send('Memory.getDOMCounters'),await run('[phase,celebrateRaf]'))
await run("ui.action.click()");await sleep(250)
await send('Page.setWebLifecycleState',{state:'frozen'});await sleep(500);await send('Page.setWebLifecycleState',{state:'active'})
console.log('hidden',await run('[phase,document.hidden]'),errors,log.slice(0,3))
await send('Browser.close')
}finally{chrome.kill()}
