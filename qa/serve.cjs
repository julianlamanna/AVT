// Optional local QA server: efficient static responses, with contact requests proxied to PHP on :8080.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../dist');
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.json':'application/json; charset=utf-8'};
http.createServer((req,res) => {
  const parsed = new URL(req.url,'http://localhost');
  if (parsed.pathname === '/contact.php') {
    const forward = http.request({hostname:'127.0.0.1',port:8080,path:req.url,method:req.method,headers:req.headers}, upstream => {
      res.writeHead(upstream.statusCode,upstream.headers); upstream.pipe(res);
    });
    forward.on('error',()=>{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:false,message:'Iniciá el servidor PHP local para probar el formulario.'}));});
    req.pipe(forward); return;
  }
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(parsed.pathname)); } catch { res.writeHead(400).end(); return; }
  if (!file.startsWith(root + path.sep) && file !== root) {res.writeHead(403).end();return;}
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!parsed.pathname.endsWith('/')) {res.writeHead(301,{Location:parsed.pathname+'/'+parsed.search}).end();return;}
    file = path.join(file,'index.html');
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404).end('Not found');return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream','Content-Length':fs.statSync(file).size,'Cache-Control':path.extname(file)==='.html' ? 'no-cache' : 'public, max-age=3600'});
  fs.createReadStream(file).pipe(res);
}).listen(8081,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:8081/ (PHP form: port 8080)'));
