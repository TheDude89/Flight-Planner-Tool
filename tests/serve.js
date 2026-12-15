// Serves the repo over http://localhost for tests that need the town list (data/us-towns.txt), which a file:// page
// can't load. serve() resolves to {url(path), close()}.
const http=require('http'),fs=require('fs'),path=require('path');const ROOT=path.resolve(__dirname,'..');
module.exports=()=>new Promise(res=>{const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':(f.endsWith('.html')?'text/html':'text/plain')+'; charset=utf-8'});fs.createReadStream(f).pipe(r)});
  srv.listen(0,()=>res({url:p=>`http://localhost:${srv.address().port}/${p.replace(/^\//,'')}`,close:()=>srv.close()}))});
