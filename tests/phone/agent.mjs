// Serves the built site with one small script added, which lets a test ask the
// page questions from outside. Used for Safari, whose own remote inspector is
// too unreliable on a build machine.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
const AGENT = `<script>(() => { const id = Math.random().toString(36).slice(2);
  window.__errors = []; addEventListener('error', (e) => __errors.push(e.message)); addEventListener('unhandledrejection', (e) => __errors.push(String(e.reason)));
  const say = (m) => navigator.sendBeacon('/__say', m);
  const AC = window.AudioContext; window.__sound = []; if (AC) window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__sound.push(this); this.addEventListener('statechange', () => say('now ' + this.state)); } resume() { say('resume while ' + this.state); const r = super.resume(); say('resume returned'); return r; } };
  const post = (u, b) => fetch(u, { method: 'POST', body: JSON.stringify(b) });
  (async () => { for (;;) { try { const job = await (await post('/__next', { id })).json(); if (job.stop) return; if (!job.js) continue; let out; try { out = { value: await (0, eval)(job.js) }; } catch (e) { out = { error: String(e) }; } await post('/__done', { n: job.n, ...out }); } catch { await new Promise((r) => setTimeout(r, 300)); } } })(); })();</script>`;

export function serve(root = 'dist', port = 4173) {
  const said = []; const gone = new Set(); let n = 0, page = '', idle = null, queue = []; const open = new Map();
  const send = (res, v) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)); };
  const pump = () => { if (idle && queue.length) { const r = idle; idle = null; send(r, queue.shift()); } };
  const body = async (req) => { let s = ''; for await (const c of req) s += c; return JSON.parse(s); };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    if (path === '/__next') {
      const { id } = await body(req); if (gone.has(id)) return send(res, { stop: true }); // a tab left behind
      if (page && page !== id) { gone.add(page); } page = id; idle = res;
      const t = setTimeout(() => { if (idle === res) { idle = null; send(res, {}); } }, 10000);
      res.on('close', () => { clearTimeout(t); if (idle === res) idle = null; }); pump(); return;
    }
    if (path === '/__say') { let m = ''; for await (const c of req) m += c; said.push(`${new Date().toISOString().slice(14, 23)} ${m}`); if (said.length > 14) said.shift(); return send(res, {}); }
    if (path === '/__done') { const r = await body(req); send(res, {}); const p = open.get(r.n); open.delete(r.n); if (p) r.error ? p.no(new Error(r.error)) : p.ok(r.value ?? null); return; }
    if (path === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;height:100vh;background:#fff">${AGENT}`); return; }
    const file = root + (path === '/' || !extname(path) ? '/index.html' : path);
    try { let data = await readFile(file); if (file.endsWith('.html')) data = String(data).replace('<head>', `<head>${AGENT}`); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }); res.end(data); } catch { res.writeHead(404); res.end(); }
  }).listen(port, '127.0.0.1');
  return {
    said,
    page: () => page,
    close: () => server.close(),
    eval: (js, ms = 15000) => new Promise((ok, no) => {
      const job = { n: ++n, js }; const t = setTimeout(() => { open.delete(job.n); queue = queue.filter((j) => j !== job); no(new Error('the page did not answer')); }, ms);
      open.set(job.n, { ok: (v) => { clearTimeout(t); ok(v); }, no: (e) => { clearTimeout(t); no(e); } }); queue.push(job); pump();
    })
  };
}
