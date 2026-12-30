import assert from 'node:assert/strict';
import { parseAvatar, formatAvatar, randomAvatar, STYLES, loadRenderer } from '../src/engine/avatar.js';
import { inviteLink, parseHash } from '../src/engine/link.js';
import { hairFor, CHOICES, poseFor, HEADS, FACES, BEARDS, GLASSES, SKIN, CLOTHES, HAIR, KEYS, randomParts, encodeParts, decodeParts } from '../src/engine/avatarParts.js';
import * as openPeeps from '@dicebear/open-peeps';

let n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('  ✓ ' + name); } catch (e) { console.error('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; } };
console.log('avatars');
const r = await loadRenderer();
await t('renderer loads on demand', () => { assert.ok(r && typeof r.render === 'function'); });
await t('new format round-trips and renders an SVG data URI', () => {
  const a = parseAvatar(formatAvatar('op', 'k3j9x2ab'));
  assert.equal(a.kind, 'db'); assert.equal(a.style, 'op'); assert.equal(a.seed, 'k3j9x2ab');
  assert.ok(r.render(a.style, a.seed).startsWith('data:image/svg+xml'));
});
await t('same seed -> identical image; different seed -> different image', () => {
  assert.equal(r.render('op', 'abc12345'), r.render('op', 'abc12345'));
  assert.notEqual(r.render('op', 'abc12345'), r.render('op', 'zzz99999'));
});
await t("every offered style renders", () => { for (const s of STYLES) assert.ok(r.render(s.id, "seedseed").length > 200, s.id); });
await t('stored value fits the profiles.avatar column (<= 24 chars)', () => { for (let i = 0; i < 200; i++) assert.ok(randomAvatar().length <= 24); });
await t('legacy emoji avatars still render', () => { const a = parseAvatar('🦊|2'); assert.equal(a.kind, 'emoji'); assert.equal(a.emoji, '🦊'); });
await t('missing or garbage avatars fall back to a stable default', () => {
  const a = parseAvatar(null, 'user-123'); const b = parseAvatar('garbage', 'user-123');
  assert.equal(a.kind, 'db'); assert.deepEqual(a, b);
});
await t('part lists match the installed Open Peeps (upgrade drift check)', () => {
  const d = openPeeps.schema.properties;
  assert.deepEqual(HEADS, d.head.default); assert.deepEqual(FACES, d.face.default);
  assert.deepEqual(BEARDS, d.facialHair.default); assert.deepEqual(GLASSES, d.accessories.default);
  assert.deepEqual(SKIN.slice(0, 5), d.skinColor.default); assert.deepEqual(CLOTHES, d.clothingColor.default); assert.deepEqual(HAIR, d.headContrastColor.default);
});
await t('custom looks round-trip, and every random one fits the 24-char column', () => {
  for (let i = 0; i < 500; i++) { const p = randomParts(); const code = encodeParts(p); assert.ok(code.length <= 24, code); assert.deepEqual(decodeParts(code), p); }
});
await t('the largest possible code still fits 24 chars', () => {
  assert.ok(encodeParts({ h: 47, f: 29, b: 16, a: 8, k: 4, c: 6, r: 9, g: 4 }).length <= 24);
});
await t('malformed or out-of-range codes are rejected, not rendered', () => {
  for (const bad of ['dc:', 'dc:1.2.3', 'dc:99.0.0.0.0.0.0.0', 'dc:a.b.c.d.e.f.g.h', 'dc:-1.0.0.0.0.0.0.0']) assert.equal(decodeParts(bad), null, bad);
  assert.equal(parseAvatar('dc:99.0.0.0.0.0.0.0', 'u1').kind, 'db', 'falls back to a default');
});
await t('every part renders a distinct image', () => {
  const base = { h: 0, f: 0, b: 0, a: 0, k: 0, c: 0, r: 0, g: 0 };
  const seen = new Set([r.renderParts(base)]);
  for (const [k, n] of [['h', HEADS.length], ['f', FACES.length]]) for (let i = 1; i < n; i++) seen.add(r.renderParts({ ...base, [k]: i }));
  assert.equal(seen.size, 1 + (HEADS.length - 1) + (FACES.length - 1));
  assert.notEqual(r.renderParts({ ...base, b: 3 }), r.renderParts(base), 'beard shows'); assert.notEqual(r.renderParts({ ...base, a: 2 }), r.renderParts(base), 'glasses show');
});
await t('the picker only offers parts that exist', () => {
  for (const [k, list] of Object.entries(CHOICES)) for (const v of list) { assert.ok(v >= 0, k); assert.ok(decodeParts(encodeParts({ h: 0, f: 0, b: 0, a: 0, k: 0, c: 0, r: 0, g: 0, [k]: v })), k + v); }
  assert.ok(!CHOICES.a.slice(1).includes(0) && !CHOICES.b.slice(1).includes(0));
});
await t('hair colour changes the hair on every offered style with hair', () => {
  const base = { h: 0, f: 22, b: 0, a: 0, k: 0, c: 0, r: 0, g: 0 };
  for (const h of CHOICES.h) {
    const coloured = decodeURIComponent(r.renderParts({ ...base, h, r: 9 })).includes('fill="#c93305"');
    assert.equal(coloured, !HEADS[h].startsWith('noHair'), HEADS[h]); // a bald head must not pick up a tinted outline
  }
});
await t('a character keeps its look and only changes face', () => {
  for (const code of [encodeParts({ h: 6, f: 22, b: 1, a: 3, k: 5, c: 2, r: 9, g: 0 }), 'db:op:k3j9x2ab', '🦊|2', null]) {
    const a = parseAvatar(code, 'user-123');
    const x = r.renderPose(a, poseFor('lol', a)), y = r.renderPose(a, poseFor('rage', a));
    assert.ok(x.startsWith('data:image/svg+xml')); assert.notEqual(x, y);
    const strip = (u) => decodeURIComponent(u).replace(/<g transform="translate\(315 248\)">.*?<\/g>/s, '');
    assert.equal(strip(x), strip(y));
  }
});
await t('invite links carry who sent them, survive odd names, and old links still work', () => {
  const link = inviteLink('https://x.dev/', 'ABCD', { name: 'Zoë & Sam #1', avatar: 'dc:6.22.0.3.4.1.5.0' });
  assert.deepEqual(parseHash(link.slice(link.indexOf('#'))), { code: 'ABCD', inviter: { name: 'Zoë & Sam #1', avatar: 'dc:6.22.0.3.4.1.5.0' } });
  assert.deepEqual(parseHash('#/r/abcd'), { code: 'ABCD', inviter: null });
  assert.equal(parseHash('#/nope'), null); assert.equal(parseHash(''), null);
  assert.equal(parseHash('#/r/ABCD?from=' + 'x'.repeat(99)).inviter.name.length, 24);
});
await t('woman/man only change the starting look: every hairstyle stays on offer', () => {
  for (const st of ['woman', 'man', 'any']) { assert.deepEqual([...hairFor(st)].sort(), [...CHOICES.h].sort()); for (let i = 0; i < 100; i++) assert.ok(randomAvatar(st).length <= 24); }
  for (let i = 0; i < 200; i++) assert.equal(randomParts('woman').b, 0);
});
console.log(`\n${n} passed`);
