import http from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = import.meta.dirname;
const dist = path.join(root, 'dist');
const portFile = path.join(root, '.lumina-port');
const host = '127.0.0.1';
let hash = 2166136261;
for (let i = 0; i < root.length; i++) hash = Math.imul(hash ^ root.charCodeAt(i), 16777619);
const marker = (hash >>> 0).toString(16);
const kind = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml' };
const flags = process.argv.slice(2);
const explicitPort = flags.indexOf('--port');
const noOpen = flags.includes('--no-open');
if (!existsSync(path.join(dist,'index.html'))) {
  console.error('找不到 dist/index.html。请先在项目目录运行 npm install 和 npm run build。');
  process.exit(1);
}

function localFile(request, response) {
  response.setHeader('X-Lumina-Atelier', marker);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET','HEAD'].includes(request.method)) { response.writeHead(405,{Allow:'GET, HEAD'}).end(); return; }
  let decoded;
  try { decoded = decodeURIComponent(new URL(request.url, 'http://' + host).pathname); }
  catch { response.writeHead(400).end(); return; }
  if (/[\\:\u0000]/.test(decoded) || decoded.split('/').some(part => part === '..')) { response.writeHead(400).end(); return; }
  const file = path.resolve(dist, '.' + (decoded === '/' ? '/index.html' : decoded));
  const relative = path.relative(dist,file);
  if (relative.startsWith('..') || path.isAbsolute(relative)) { response.writeHead(403).end(); return; }
  try {
    const stat = statSync(file);
    if (!stat.isFile()) throw new Error('file');
    response.writeHead(200,{'Content-Type':kind[path.extname(file)] || 'application/octet-stream',
      'Content-Length':stat.size,'Cache-Control':relative.startsWith('assets' + path.sep) ? 'public, max-age=31536000, immutable' : 'no-cache'});
    if (request.method === 'HEAD') response.end();
    else {
      const input = createReadStream(file);
      input.once('error', () => response.destroy());
      response.once('close', () => input.destroy());
      input.pipe(response);
    }
  } catch { response.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('文件不存在'); }
}

function launch(url) {
  if (noOpen) return;
  const command = process.platform === 'win32' ? ['rundll32.exe','url.dll,FileProtocolHandler',url]
    : process.platform === 'darwin' ? ['open',url] : ['xdg-open',url];
  const child = spawn(command[0],command.slice(1),{stdio:'ignore',windowsHide:true,detached:true});
  child.on('error', () => console.log('请在浏览器打开 ' + url));
  child.unref();
}

function occupiedByStudio(port) {
  return new Promise(resolve => {
    const request = http.request({host,port,method:'HEAD',path:'/',timeout:900}, response => {
      response.resume(); resolve(response.statusCode === 200 && response.headers['x-lumina-atelier'] === marker);
    });
    request.on('error', () => resolve(false));
    request.on('timeout', () => { request.destroy(); resolve(false); });
    request.end();
  });
}

let port = 48721;
if (explicitPort >= 0) port = Number(flags[explicitPort+1]);
else {
  try { port = Number(readFileSync(portFile,'utf8').trim()) || port; } catch { /* 首次启动使用默认端口。 */ }
}
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('端口应为 0–65535 的整数。');
const server = http.createServer(localFile);
async function listen(wanted) {
  try {
    await new Promise((resolve,reject) => {
      const failure = error => { reject(error); };
      server.once('error',failure);
      server.listen(wanted,host,() => { server.off('error',failure); resolve(); });
    });
  } catch (error) {
    if (error.code !== 'EADDRINUSE' || explicitPort >= 0) throw error;
    if (await occupiedByStudio(wanted)) {
      const url = 'http://' + host + ':' + wanted + '/';
      console.log('拾光画册工坊已在运行 ' + url);
      launch(url);
      return;
    }
    await listen(0);
    return;
  }
  const actual = server.address().port;
  if (explicitPort < 0) {
    try { writeFileSync(portFile,String(actual),'utf8'); } catch { /* 只读目录仍可启动。 */ }
  }
  const url = 'http://' + host + ':' + actual + '/';
  console.log('拾光画册工坊 ' + url);
  launch(url);
  process.once('SIGINT', () => server.close());
  process.once('SIGTERM', () => server.close());
}
await listen(port);
