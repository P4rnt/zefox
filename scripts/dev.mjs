/* Minimal static dev server for dist/ (binds 0.0.0.0 so the sandbox preview works). */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, normalize } from 'node:path';
import { DIST } from './lib/html.mjs';

const PORT = Number(process.env.PORT || 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.md': 'text/markdown; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = resolve(DIST, normalize(p).replace(/^([/\\])+/, ''));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    const s = await stat(file);
    if (s.isDirectory()) throw new Error('dir');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    try {
      const data = await readFile(resolve(DIST, '404.html'));
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    } catch { res.writeHead(404); res.end('Not found'); }
  }
}).listen(PORT, '0.0.0.0', () => console.log(`Personal Life OS preview → http://0.0.0.0:${PORT}/`));
