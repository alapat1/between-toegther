// Plays the games on a real phone system against a friend in another browser.
// node tests/phone/run.mjs ios|android|desk OUT_DIR   (the site on localhost:4173)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import * as phones from './phones.mjs';
import { RULES, edgeAt } from '../../src/games/board/rules.js';
const { sleep } = phones;
const [, , kind = 'desk', out = 'phone-out'] = process.argv;
mkdirSync(out, { recursive: true }); process.env.OUT = out;
const URL0 = 'http://localhost:4173/';
const t0 = Date.now(); const lines = []; let failed = 0; let shots = 0;
const log = (...a) => { const l = `${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s  ${a.join(' ')}`; lines.push(l); console.log(l); };

const p = await phones[kind]();
log('phone:', kind, p.about(), 'page sits at', p.off.map((n) => Math.round(n)).join(','));
const q = JSON.stringify;
const shot = (name) => p.shot(`${out}/${String(++shots).padStart(2, '0')}-${name}.png`).catch((e) => log('no screenshot', name, e.message.slice(0, 80)));
// the first visible match, optionally by its text
const FIND = `const find = (sel, text) => [...document.querySelectorAll(sel)].find((e) => { const r = e.getBoundingClientRect(); return r.width && !e.disabled && getComputedStyle(e).visibility !== 'hidden' && (!text || e.textContent.includes(text)); });`;
const inPage = (body) => p.eval(`(() => { ${FIND} ${body} })()`);
async function until(what, body, ms = 25000) {
  if (kind === 'ios') ms *= 2; // build machines run the iPhone slowly
  const end = Date.now() + ms;
  for (;;) { const v = await inPage(body).catch(() => null); if (v) return v; if (Date.now() > end) throw new Error(`waited for ${what}`); await sleep(250); }
}
const has = (sel, text, ms) => until(`${sel} ${text || ''}`, `return !!find(${q(sel)}, ${q(text || '')});`, ms);
async function tap(sel, text, ms) {
  await has(sel, text, ms);
  // wait for it to stop moving, then touch the middle and make sure nothing is on top
  let was = ''; let at;
  for (let i = 0; i < 24; i++) {
    at = await inPage(`const e = find(${q(sel)}, ${q(text || '')}); if (!e) return null; const v = e.getBoundingClientRect(); if (v.bottom > innerHeight || v.top < 0) e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const top = document.elementFromPoint(x, y); return [Math.round(x), Math.round(y), !!top && (e.contains(top) || top.contains(e)), top ? String(top.className.baseVal ?? top.className) : 'nothing'];`);
    if (at && String(at) === was && (at[2] || i > 14)) break; was = String(at); await sleep(250);
  }
  if (!at) throw new Error(`${sel} went away`);
  if (!at[2]) log('NOTE', sel, text || '', 'is covered by', at[3]);
  await tapAt(at[0], at[1]);
}
// Chrome's address bar slides away as a page scrolls, and the page moves up with it
const aimed = [];
const tapAt = async (x, y) => {
  const h = await p.eval(`(() => { if (!window.__felt) { window.__felt = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click']) addEventListener(t, (e) => { __felt.push(t + ' ' + Math.round(e.clientX) + ',' + Math.round(e.clientY) + ' ' + String(e.target.className?.baseVal ?? e.target.className).slice(0, 30) + ' @' + (Date.now() % 1000000)); if (__felt.length > 12) __felt.shift(); }, true); } return innerHeight; })()`);
  aimed.push(`${Math.round(x)},${Math.round(y)} h${h} @${Date.now() % 1000000}`); if (aimed.length > 5) aimed.shift();
  await p.touch(x + p.off[0], y + p.off[1] - (kind === 'android' ? h - p.tall : 0));
  // The emulator's Chrome now and then reports every touch 24px below where it
  // draws the page. No site can fix that, so note it and aim higher from then on.
  if (kind === 'android') {
    const at = await p.eval(`(window.__felt || []).filter((f) => f.startsWith('pointerdown')).pop()`).catch(() => null);
    const dy = at ? +at.match(/,(-?\d+)/)[1] - Math.round(y) : 0;
    if (at && Math.abs(dy) > 4 && Math.abs(dy) < 60 && Math.abs(+at.match(/ (\d+),/)[1] - Math.round(x)) < 3) { p.off[1] -= dy; log(`NOTE Chrome reports touches ${dy}px off, correcting`); }
  }
};

// --- the friend, in an ordinary browser ---
const b = await chromium.launch(process.env.HTTPS_PROXY && kind === 'desk' ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {});
const F = await (await b.newContext({ viewport: { width: 390, height: 780 }, permissions: ['clipboard-read', 'clipboard-write'] })).newPage();
F.setDefaultTimeout(kind === 'ios' ? 60000 : 25000); F.on('pageerror', (e) => log('friend page error', e.message));
let swap = null; // the hidden game is still reachable by invite
await F.route('**/rest/v1/game_invites*', (r) => { if (r.request().method() !== 'POST' || !swap) return r.continue(); r.continue({ postData: JSON.stringify({ ...JSON.parse(r.request().postData()), ...swap }) }); });

const only = process.env.ONLY?.split(','); // e.g. ONLY=wyr,tod to run some of it
async function part(name, fn) {
  if (only && name !== 'join' && !only.includes(name)) return;
  log('--', name);
  try { await fn(); log('OK', name); if (p.said) log('  sound:', p.said.splice(0).slice(-5).join(' | ')); } catch (e) {
    failed++; log('FAIL', name, '-', e.message.split('\n')[0]); if (p.said) log('  sound:', p.said.join(' | ')); log('  aimed:', aimed.join(' | ')); log('  felt:', (await p.eval('window.__felt').catch(() => []))?.join(' | ')); await shot(`FAIL-${name}`); await F.screenshot({ path: `${out}/FAIL-${name}-friend.png` }).catch(() => {});
    // get both back to the menu for the next part
    await F.goto(F.url()).catch(() => {}); await F.reload().catch(() => {}); await sleep(2500);
    if (await F.locator('[aria-label="game menu"]').count()) { await F.click('[aria-label="game menu"]').catch(() => {}); await F.click('text=End current game').catch(() => {}); await F.click('text="End game"').catch(() => {}); }
  }
  swap = null;
}
async function invite(row, shotName, options) {
  await F.click(`.row:has-text("${row}")`);
  await F.$eval('#rounds', (e) => { e.value = e.min; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await options?.();
  await F.click('text=Ask Phone'); await has('.sheet .main'); await sleep(700);
  if (shotName) await shot(shotName);
  await tap('.sheet .main');
  await F.waitForSelector('.stage');
  await F.click('text=Got it', { timeout: 3000 }).catch(() => {});
  if (await has('.howto button', '', 3000).catch(() => false)) { if (shotName) await shot(`${shotName}-rules`); await tap('.howto button'); await sleep(400); }
}
async function backToMenu() {
  await tap('.hud .text', 'Lobby'); await F.click('.hud .text:has-text("Lobby")').catch(() => {}); await F.waitForSelector('.menu .row'); await has('.menu .row');
}
const fits = async (name) => {
  const bad = await inPage(`const out = []; const w = innerWidth, h = innerHeight; for (const e of document.querySelectorAll('.stage button, .stage h2, .stage .count b, .stage p')) { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (!r.width || s.visibility === 'hidden' || s.opacity === '0' || s.pointerEvents === 'none' && e.tagName === 'BUTTON') continue; if (r.left < -2 || r.right > w + 2 || r.top < -2 || r.bottom > h + 2) out.push((e.textContent.trim() || e.className).slice(0, 24) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); } return { out: out.slice(0, 6), w, h, scroll: [document.documentElement.scrollWidth, scrollY] };`);
  log('layout', name, `${bad.w}x${bad.h}`, bad.out.length ? 'OUTSIDE THE SCREEN: ' + bad.out.join(' | ') : 'all on screen', bad.scroll[0] > bad.w ? `sideways scroll ${bad.scroll[0]}` : '');
};

await part('join', async () => {
  await F.goto(URL0); await F.click('.ledge'); await F.fill('.field', 'Friend'); await F.click('.ledge'); await F.click('text=Get my link'); await F.click('text=Copy link');
  const link = await F.evaluate(() => navigator.clipboard.readText());
  await p.open(link); await has('.field, .ledge'); await sleep(1500); await shot('invite-link');
  await inPage(`if (window.__errors) return 1; window.__errors = []; addEventListener('error', (e) => __errors.push(e.message)); addEventListener('unhandledrejection', (e) => __errors.push(String(e.reason))); return 1;`);
  if (!(await inPage(`return !!find('.field');`))) await tap('.ledge');
  await tap('.field'); await sleep(1500); await p.type('Phone'); await sleep(900); await shot('typing-name');
  const typed = await inPage(`return find('.field').value;`); log('typed', q(typed)); if (typed !== 'Phone') throw new Error(`the field says ${q(typed)}`);
  // the button has to be reachable with the keyboard still up
  const room = await inPage(`const r = find('.ledge').getBoundingClientRect(); return [Math.round(r.bottom), Math.round(visualViewport.offsetTop + visualViewport.height), Math.round(r.top - find('.field').getBoundingClientRect().bottom)];`);
  log('join button ends at', room[0], 'keyboard starts at', room[1], 'gap under the field', room[2]); if (room[0] > room[1] + 1 || room[2] < 0) throw new Error('the keyboard gets in the way of joining');
  await tap('.ledge');
  for (let i = 0; i < 3 && !(await inPage(`return !!find('.menu .row');`)); i++) { await sleep(1500); if (await inPage(`return !find('.menu .row') && !!find('.ledge');`)) await tap('.ledge'); }
  await F.waitForSelector('.them:not(.away)'); await has('.menu .row'); await sleep(900); await shot('menu');
});
if (failed) { await finish(); }

const board = (id, name, stopAt = 99) => part(id, async () => {
  await invite(name, `${id}-invite`); await has('.stage.board.mine'); await sleep(700); await shot(`${id}-start`); await fits(id);
  const moves = []; let v = RULES[id].replay(moves); const count = { ttt: '.mark', c5: '.well .disc', dots: '.edge.drawn' }[id];
  const spot = (m) => { if (id === 'ttt') return ['.squares', (m % 3 + 0.5) / 3, (Math.floor(m / 3) + 0.5) / 3]; if (id === 'c5') return ['.well', (m + 0.5) / 8, 0.5]; const e = edgeAt(m); return ['.block', (e.x + (e.across ? 0.5 : 0)) / 5, (e.y + (e.across ? 0 : 0.5)) / 5]; };
  while (!v.over && moves.length < stopAt) {
    const all = Array.from({ length: 60 }, (_, i) => i).filter((m) => RULES[id].legal(v, m));
    const best = (who) => all.find((m) => { const n = RULES[id].replay([...moves, m]); return id === 'dots' ? n.closed.length : n.winner === who; });
    // the phone plays to win, the friend plays anywhere harmless
    let m = v.turn === 0 ? best(0) : undefined;
    if (m === undefined && id === 'c5' && v.turn === 0 && v.height[2] < 8 && (v.height[2] === 0 || true)) m = [2, 3, 4, 5, 6].find((c) => v.height[c] === 0) ?? 2;
    if (m === undefined && id === 'c5') m = [0, 7, 1].find((c) => v.height[c] < 5) ?? all[0];
    if (m === undefined) m = all[(moves.length * 7) % all.length];
    const [sel, fx, fy] = spot(m);
    if (v.turn === 0) { await has('.stage.board.mine'); const [x, y] = await inPage(`const r = document.querySelector(${q(sel)}).getBoundingClientRect(); return [r.x + r.width * ${fx}, r.y + r.height * ${fy}];`); await tapAt(x, y); } else { await F.waitForSelector('.stage.board.mine'); const r = await F.locator(sel).boundingBox(); await F.mouse.click(r.x + r.width * fx, r.y + r.height * fy); }
    moves.push(m); v = RULES[id].replay(moves);
    const want = id === 'ttt' ? v.cells.filter((c) => c !== null).length : moves.length;
    await until(`move ${moves.length} on the phone`, `return document.querySelectorAll(${q(count)}).length === ${want};`, 12000);
    await F.waitForFunction(([c, n]) => document.querySelectorAll(c).length === n, [count, want], { timeout: kind === 'ios' ? 60000 : 12000 });
    if (moves.length === 5) await shot(`${id}-middle`);
  }
  if (!v.over) { // long games stop here; test leaving by the menu instead
    await shot(`${id}-later`); await tap('[aria-label="game menu"]'); await sleep(500); await shot(`${id}-menu`); await tap('.menu-item', 'End current game'); await sleep(400); await tap('button', 'End game'); await has('.menu .row'); await F.waitForSelector('.menu .row'); return;
  }
  await sleep(1500); await shot(`${id}-win`); await tap('.go.on', '', 15000); await has('.stage.result'); await sleep(1600); await shot(`${id}-result`); await fits(`${id} result`); await F.waitForSelector('.stage.result'); await backToMenu();
});
await board('ttt', 'Tic-tac-toe');
await board('c5', 'Connect 5');
await board('dots', 'Dots and boxes', 22);

await part('smash', async () => {
  swap = { game_type: 'fs', rounds: 1 };
  await invite('Tic-tac-toe'); await has('.stage.fs'); await tapAt(150, 480); await sleep(150); await shot('smash-ready'); await fits('smash');
  await tap('.go.on'); await F.click('.go.on'); await has('.stage.fs.play', '', 15000);
  const box = await inPage(`return [innerWidth, innerHeight];`); const start = Date.now(); let sent = 0; let took = false;
  const friend = (async () => { while (Date.now() - start < 26000) { await F.mouse.click(120 + Math.random() * 160, 560 + Math.random() * 160); await sleep(140); } })();
  while (Date.now() - start < 25500) {
    const y = box[1] * 0.8; // three fingers together is a system gesture on an iPhone, so two there
    await p.mash([[box[0] * 0.25, y], [box[0] * 0.75, y], ...(kind === 'ios' ? [] : [[box[0] * 0.5, y + 20]])]); sent += kind === 'ios' ? 10 : 3;
    if (!took && Date.now() - start > 6000) { took = true; await shot('smash-play'); }
    await sleep(60);
  }
  await friend; await sleep(400);
  const seen = await inPage(`return [...document.querySelectorAll('.count.m b, .count.t b')].map((e) => +e.textContent);`); log('fingers down', sent, 'counted [friend, phone]', seen);
  await has('.stage.fs.result', '', 20000); await sleep(1500); await shot('smash-result');
  const mine = await inPage(`return [...document.querySelectorAll('.versus b')].map((e) => +e.textContent);`); const theirs = await F.$$eval('.versus b', (e) => e.map((x) => +x.textContent)); log('final phone', mine, 'friend', theirs);
  if (mine[0] !== theirs[1] || mine[1] !== theirs[0]) throw new Error('the two scores differ');
  if (Math.abs(mine[0] - sent - 0) > 4) throw new Error(`${sent} touches but ${mine[0]} counted`);
  const zoom = await inPage(`return [visualViewport.scale, scrollX, scrollY];`); log('zoom and scroll after mashing', zoom); if (Math.abs(zoom[0] - 1) > 0.01) throw new Error('fast taps zoomed the page');
  await backToMenu();
});

await part('wyr', async () => {
  await invite('Would you rather'); await has('.stage.ask .side.a'); await sleep(600); await shot('wyr-ask'); await fits('would you rather');
  await F.click('.side.a', { position: { x: 60, y: 200 } }); await tap('.side.a'); await has('.stage.match', '', 15000); await sleep(1400); await shot('wyr-match');
  // the phone goes in a pocket and comes back
  await p.background(); await sleep(2500); await has('.stage'); await shot('back-from-background'); await sleep(4000); await shot('back-a-little-later'); log('visible to the app:', await p.eval('document.visibilityState'));
  const heard = () => p.eval(`(window.__sound || []).map((c) => c.state).join(',')`); const before = await heard();
  await tap('.go.on'); await sleep(800); const after = await heard(); if (kind !== 'android') { log('the game\'s sound on coming back:', before, '- after a tap:', after); if (after && after !== 'running' && process.env.VITE_WAKE !== '') throw new Error('no sound after coming back'); }
  await F.click('.go.on'); await has('.stage.ask .side.a'); log('still in step after coming back');
  await tap('[aria-label="game menu"]'); await tap('.menu-item', 'End current game'); await sleep(400); await tap('button', 'End game'); await has('.menu .row'); await F.waitForSelector('.menu .row');
});

await part('tod', async () => {
  await invite('Truth or dare'); await F.waitForSelector('.stage.tod');
  // whoever is up throws a dare, the other sends it
  const phoneUp = await until('someone to be up', `return find('button.card.dare') ? 'me' : document.querySelector('.stage.tod.turn') ? 'them' : '';`);
  await sleep(700); await shot('tod-turn'); await fits('truth or dare');
  if (phoneUp === 'me' && !(await F.locator('button.card.dare:enabled').count())) { await tap('button.card.dare'); await F.click('text=Send it'); await sleep(500); await shot('tod-fire'); await has('.stage.card .ask'); await sleep(900); await shot('tod-card'); await tap('button', 'Did it'); await F.click('.verdict button >> nth=0'); }
  else { await F.click('.card.dare'); await has('button', 'Send it'); await sleep(900); await shot('tod-deal'); await tap('button', 'Send it'); await F.click('text=Did it'); await has('.verdict button'); await sleep(600); await shot('tod-judge'); await tap('.verdict button'); }
  await has('.outcome'); await sleep(1200); await shot('tod-outcome'); await F.waitForSelector('.stage.turn', { timeout: 20000 });
});

async function finish() {
  const errs = [...p.errors, ...((await p.eval('window.__errors').catch(() => [])) || [])]; log('page errors on the phone:', errs.length ? errs.join(' | ') : 'none'); if (errs.length) failed++;
  log(failed ? `${failed} PROBLEM(S)` : 'ALL GOOD');
  writeFileSync(`${out}/log.txt`, lines.join('\n') + '\n');
  await b.close().catch(() => {}); await Promise.race([p.close(), sleep(8000)]).catch(() => {});
  process.exit(failed ? 1 : 0);
}
await finish();
