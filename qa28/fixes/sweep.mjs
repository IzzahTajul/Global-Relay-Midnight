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
await send('Network.setCacheDisabled',{cacheDisabled:true})
await send('Network.setBlockedURLs',{urls:['*theme.css*']})
await send('Page.navigate',{url});await sleep(650); console.log(await run("[...document.querySelectorAll('link')].map(l=>[l.href,!!l.sheet]),getComputedStyle(ui.loading).display"))
await until("!ui.loadRetry.hidden && phase==='loading'")
console.log('stylesheet error caught')
await send('Network.setBlockedURLs',{urls:[]})
await run('ui.loadRetry.click()')
await until("phase==='home'")
await run(`audible=false;ui.action.click();ui.action.click()
function check(ok,msg){if(!ok)throw Error(msg)}
function sample(){
 journey=Relay25.journey();stop=5
 journey.forEach((s,i)=>s.city=Relay25.cities[[1,13,11,12,10,9][i]])
 reveal()
}
function sweep(){
 sample()
 let total=0,numbers=0,overlaps=0,edge=0
 function visit(a,i){
 if(a.length<6){for(let k=i;k<14;k++)visit([...a,Relay25.cities[k]],k+1);return}
 function permute(p,left){
 if(left.length){for(const c of left)if(!left.some(o=>o.utc>c.utc))permute([...p,c],left.filter(o=>c!==o));return}
 drawRoute(p.map(city=>({city})),5)
 total++;if(!ui.routeKey.hidden)numbers++
 const labels=[...ui.route.querySelectorAll('text')].map(e=>e.getBoundingClientRect())
 const frame=ui.map.getBoundingClientRect()
 check(labels.length===6,'labels')
 for(let j=0;j<6;j++){
 const b=labels[j]
 if(b.left<frame.left||b.right>frame.right||b.top<frame.top||b.bottom>frame.bottom)edge++
 if(labels.slice(j+1).some(a=>b.right>a.left&&b.left<a.right&&b.bottom>a.top&&b.top<a.bottom))overlaps++
 }
 }
 permute([],a)
 }
 visit([],0)
 return {total,numbers,overlaps,edge}
}`)
for(let [w,h] of [[640,480],[1440,900]]){
 await size(w,h);await sleep(100)
 console.log(w,await run('sweep()'))
}
console.log(errors)
await send('Browser.close')
}finally{chrome.kill()}


