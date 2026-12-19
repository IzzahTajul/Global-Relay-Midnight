import http from 'node:http'
import fs from 'node:fs'
const server=globalThis.localServer=http.createServer((req,res)=>{
 const p=req.url.slice(1)
 if(!/^game\/[\w./-]+$/.test(p)||p.includes('..')||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
 const mime={js:'application/javascript',html:'text/html',css:'text/css',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml',mp3:'audio/mpeg'}
 res.setHeader('Content-Type',mime[p.split('.').pop()]||'text/plain')
 res.end(fs.readFileSync(p))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
globalThis.baseURL='http://127.0.0.1:'+server.address().port+'/game/index.html'
await import('./check.mjs')
