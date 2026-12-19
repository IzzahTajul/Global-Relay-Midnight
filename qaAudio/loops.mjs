import http from 'node:http'

const server=globalThis.localServer=http.createServer((req,res)=>{
 const p=req.url.slice(1)
 if(!/^game\/[\w./-]+$/.test(p)||p.includes('..')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
 const mime={js:'application/javascript',html:'text/html',css:'text/css',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml',mp3:'audio/mpeg'}
 res.setHeader('Content-Type',mime[p.split('.').pop()]||'text/plain')
 res.end(fs.readFileSync(p))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
globalThis.baseURL='http://127.0.0.1:'+server.address().port+'/game/index.html'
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

await send('Page.navigate',{url})
await until("phase==='home'")
for(const name of ['magic','tutorial','midnight']){
 const [rate,raw,stats]=await run(`(async()=>{
 const rate=44100
 const ctx=new OfflineAudioContext(2,rate*4,rate)
 const bytes=await (await fetch('assets/music/${name}.mp3')).arrayBuffer()
 const buffer=await ctx.decodeAudioData(bytes)
 const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(ctx.destination);src.start(0,buffer.duration-2)
 const out=await ctx.startRendering(),pcm=new Int16Array(8*rate)
 const stats=[]
 for(let c=0;c<2;c++){
 let x=out.getChannelData(c)
 let jump=Math.abs(x[rate*2]-x[rate*2-1]),max=0
 for(let i=0;i<x.length;i++){
 if(i)max=Math.max(max,Math.abs(x[i]-x[i-1]))
 pcm[i*2+c]=Math.round(Math.max(-1,Math.min(1,x[i]))*32767)
 }
 stats.push([jump,max])
 }
 let b=new Uint8Array(pcm.buffer),s=''
 for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192))
 return [rate,btoa(s),stats]
})()`)
console.log(name,stats)
let pcm=Buffer.from(raw,'base64'),hdr=Buffer.alloc(44)
hdr.write('RIFF');hdr.writeUInt32LE(36+pcm.length,4);hdr.write('WAVEfmt ',8);hdr.writeUInt32LE(16,16);hdr.writeUInt16LE(1,20);hdr.writeUInt16LE(2,22);hdr.writeUInt32LE(rate,24);hdr.writeUInt32LE(rate*4,28);hdr.writeUInt16LE(4,32);hdr.writeUInt16LE(16,34);hdr.write('data',36);hdr.writeUInt32LE(pcm.length,40)
fs.writeFileSync('qaAudio/'+name+'-loop.wav',Buffer.concat([hdr,pcm]))
}
await send('Browser.close')
}finally{chrome.kill();server.close()}
