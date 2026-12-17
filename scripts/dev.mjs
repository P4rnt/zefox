/* Local dev + preview server for dist/ (binds 0.0.0.0 so the sandbox preview works).
   Serves the built site AND a tiny local-first community API so the Study Community page
   works with zero cloud:
     GET  /api/community/state   → the shared JSON state
     PUT  /api/community/state   → replace it (only if `rev` is not older than what is stored)
     POST /api/community/state   → merge a newer state (same rule)
   State lives in `.local/community-state.json` (git-ignored) — delete the file to reset.
   Only accepts JSON ≤ 512 KB with a `communities` array; no auth because it is a local preview server. */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat, rename } from 'node:fs/promises';
import { resolve, extname, normalize, join } from 'node:path';
import { DIST, ROOT } from './lib/html.mjs';

const PORT = Number(process.env.PORT || 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.md': 'text/markdown; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
const STATE_DIR = join(ROOT, '.local');
const STATE_FILE = process.env.COMMUNITY_STATE_PATH || join(STATE_DIR, 'community-state.json');
const EMPTY = { v: 1, rev: 0, users: {}, communities: [], members: [], study: [], statuses: [] };

let writeChain = Promise.resolve();
async function readState() {
  try { return JSON.parse(await readFile(STATE_FILE, 'utf8')); } catch { return null; }
}
function writeState(next) {
  writeChain = writeChain.then(async () => {
    await mkdir(STATE_DIR, { recursive: true });
    const tmp = STATE_FILE + '.' + process.pid + '.tmp';
    await writeFile(tmp, JSON.stringify(next));
    await rename(tmp, STATE_FILE);
  }).catch(() => {});
  return writeChain;
}
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(body);
}
function readBody(req, limit = 512 * 1024) {
  return new Promise((resolveP) => {
    const chunks = []; let size = 0; let over = false;
    req.on('data', (c) => { size += c.length; if (size > limit) { over = true; return; } chunks.push(c); });
    req.on('end', () => { if (over) return resolveP(null); try { resolveP(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { resolveP(undefined); } });
    req.on('error', () => resolveP(undefined));
  });
}
function validState(s) {
  return s && typeof s === 'object' && Array.isArray(s.communities) && Array.isArray(s.members) && Array.isArray(s.study) && Array.isArray(s.statuses) && s.users && typeof s.users === 'object';
}
async function handleApi(req, res, pathname) {
  if (pathname === '/api/community/state') {
    if (req.method === 'GET') {
      const cur = await readState();
      return sendJson(res, 200, cur && validState(cur) ? cur : EMPTY);
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      if (!/^application\/json/i.test(req.headers['content-type'] || '')) return sendJson(res, 415, { error: 'content-type must be application/json' });
      const body = await readBody(req);
      if (body === undefined) return sendJson(res, 400, { error: 'invalid json' });
      if (body === null) return sendJson(res, 413, { error: 'state too large (512 KB max)' });
      if (!validState(body)) return sendJson(res, 400, { error: 'not a community state' });
      const cur = (await readState()) || EMPTY;
      const curRev = Number(cur.rev) || 0, nextRev = Number(body.rev) || 0;
      // Last-writer-wins, but never roll back to an older revision from a stale tab.
      const merged = nextRev >= curRev ? body : cur;
      if (nextRev >= curRev) await writeState(merged);
      return sendJson(res, 200, merged);
    }
    res.writeHead(405, { Allow: 'GET, PUT, POST' });
    return res.end();
  }
  if (pathname === '/api/community/ping') return sendJson(res, 200, { ok: true, local: true });
  return sendJson(res, 404, { error: 'unknown api route' });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    let p = decodeURIComponent(url.pathname);
    if (p.startsWith('/api/community/')) return await handleApi(req, res, p);
    if (p.endsWith('/')) p += 'index.html';
    const file = resolve(DIST, normalize(p).replace(/^([/\\])+/, ''));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    const s = await stat(file);
    if (s.isDirectory()) throw new Error('dir');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': data.length, 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    try {
      const data = await readFile(resolve(DIST, '404.html'));
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    } catch { res.writeHead(404); res.end('Not found'); }
  }
});
server.listen(PORT, '0.0.0.0', () => console.log(`Personal Life OS preview → http://0.0.0.0:${PORT}/  (community API: /api/community/state)`));
