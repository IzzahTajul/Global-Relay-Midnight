import http from 'node:http'
const server=http.createServer((req,res)=>{
 const p=req.url.slice(1)
 if(!/^(game\/[\w./-]+|qa28\/frame.html)$/.test(p)||p.includes('..')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
 const mime={js:'application/javascript',html:'text/html',css:'text/css',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml'}
 res.setHeader('Content-Type',mime[p.split('.').pop()]||'text/plain')
 res.end(fs.readFileSync(p))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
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
await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/qa28/frame.html'})
await sleep(750)
async function click(x,y){for(let type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})}
await click(320,445);await sleep(200);await click(320,445);await sleep(300)
console.log(await run('document.body.innerHTML.slice(0,250)'))
console.log((await send('Target.getTargets')).targetInfos.map(x=>[x.type,x.url]))
fs.writeFileSync('qa28/http.png',Buffer.from((await send('Page.captureScreenshot',{clip:{x:0,y:0,width:640,height:480,scale:1}})).data,'base64'))
let tree=await send('Page.getFrameTree')
console.log('iframe',tree.frameTree.childFrames?.length,errors,log.slice(-2))
let dom=(await send('DOMSnapshot.captureSnapshot',{computedStyles:[]}));console.log(dom.strings.filter(x=>/Launch when|Start relay|Beat the clock|Stop 1|0:15/.test(x)&&x.length<100))



await send('Browser.close')
}finally{chrome.kill();server.close()}



