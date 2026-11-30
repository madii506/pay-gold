// dev server: static files with clean URLs, /api/* through the real handlers (upstreams may be unreachable from here)
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), PORT = +process.env.PORT || 8990;
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml', '.md': 'text/markdown', '.zip': 'application/zip' };
const HDR = (JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')).headers.find(h => h.source === '/(.*)') || { headers: [] }).headers;
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); HDR.forEach(h => res.setHeader(h.key, h.value));
  if (u.pathname.startsWith('/api/')) {
    const f = path.join(ROOT, 'api', u.pathname.slice(5) + '.js');
    if (!fs.existsSync(f) || path.basename(f).startsWith('_')) { res.statusCode = 404; return res.end('{"error":"no such api"}'); }
    try { delete require.cache[require.resolve(f)]; return await require(f)(req, res); } catch (e) { res.statusCode = 500; return res.end(JSON.stringify({ error: e.message })); }
  }
  let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
  let f = path.join(ROOT, p); if (!path.extname(f)) f += '.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.statusCode = 404; f = path.join(ROOT, '404.html'); }
  res.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('pay dev on', PORT));
