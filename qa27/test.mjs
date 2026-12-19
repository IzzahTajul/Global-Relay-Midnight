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
console.log(await run('[navigator.userAgent,phase,Relay25.cities.map(c=>[c.city,c.utc])]'))
await send('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})"})
await send('Page.reload')
await sleep(700)
await run(fs.readFileSync('qa27/browser.js','utf8'))
console.log('images',await run("Promise.all(Relay25.cities.map(async c=>{let i=new Image;i.src=c.image;await i.decode();return i.width+'x'+i.height}))"))
const source=fs.readFileSync('game/Relay25/relay.js','utf8')
await run("window.qaOrder=("+source.replace('const Relay25 = ','').replace('return {cities,DIFFICULTY,journey,attempt}','return puzzleOrder')+")")
console.log('matrix',await run('matrix()'))
for(let [w,h,m] of [[640,480,false],[390,844,true],[844,390,true],[960,640,false]]){
 await size(w,h,m)
 for(let v of ['puzzle','fog','spotlight','scrambled']){
 await run("fixture(2,'"+v+"');stars=12;elapsed=3.4;drawRail()")
 await sleep(390)
 void (await run("[ui.action,ui.hintBtn,ui.city,ui.rail].map(e=>{let b=e.getBoundingClientRect();return [b.x,b.y,b.right,b.bottom].map(Math.round)})"))
 if(w===960)fs.writeFileSync('qa27/screens/'+v+'.png',Buffer.from((await send('Page.captureScreenshot')).data,'base64'))
 }
}
await run("ui.homeBtn.click();ui.action.click();ui.action.click()")
for(let i=0;i<6;i++){
 if(i===3){await run('clock+=3100');await sleep(90)}
 console.log(await run("assert(phase==='play','stage');aim(stage().options.indexOf(stage().city));ui.action.click();assert(phase==='win','win');clock+=1800;stage().mode"))
 await sleep(100)
 await run("if(phase==='bonus'){resolveBonus(bonusQ.correct);ui.action.click()}assert(phase==='map','map');ui.action.click()")
}
await run('clock+=5100')
await sleep(150)
console.log(await run("[phase,stars,bonusTokens,ui.results.querySelectorAll('.card').length,ui.results.innerText]"))
await run("ui.action.click();ui.action.click();assert(!midnightGenius&&stars===0&&act().rockets===3,'replay');delete performance.now;last=performance.now()")
await sleep(500)
console.log('live',await run('[phase,elapsed,celebrateRaf]'))
await send('Page.reload')
await sleep(650)
await size(390,844,true)
await send('Emulation.setTouchEmulationEnabled',{enabled:true})
async function tap(id){
 let button=await run("(()=>{const b=ui."+id+".getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()")
 await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[button]})
 await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await sleep(120)
}
await tap('action');await tap('action')
console.log('touch',await run('phase'))
await size(640,480)
await run("audible=false;stop=5;begin()")
await sleep(10300)
console.log('timeout',await run('[phase,elapsed]'))
for(let type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,code:'Space',key:' ',windowsVirtualKeyCode:32})
console.log('keyboard retry',await run('[phase,act(),s6Retried]'))
await run("ui.homeBtn.click();ui.action.click();ui.action.click()")
console.log('live route',await run(`new Promise((done,fail)=>{
 let deadline=Date.now()+50000
 function play(){
 if(Date.now()>deadline||phase==='failed')return fail(Error(phase))
 if(phase==='play'&&Math.abs(spark-stage().options.indexOf(stage().city))<.07)ui.action.click()
 else if(phase==='bonus')[...ui.bonusCard.querySelectorAll('button')].find(b=>b.textContent===bonusQ.correct).click()
 else if(['map','bonus_result'].includes(phase))ui.action.click()
 else if(phase==='end')return done([journey.map(s=>s.city.city),phase,stars,bonusTokens,stageResults.length,midnightGenius])
 requestAnimationFrame(play)
 }play()
})`))
await run('ui.action.click();ui.action.click()')
await send('Page.setWebLifecycleState',{state:'frozen'})
await sleep(500)
await send('Page.setWebLifecycleState',{state:'active'})
console.log('hidden',await run('[phase,elapsed,document.hidden]'))

console.log(errors)
await send('Browser.close')
}finally{chrome.kill()}




