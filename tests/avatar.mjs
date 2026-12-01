import assert from 'node:assert/strict';
import { parseAvatar, formatAvatar, randomAvatar, STYLES, loadRenderer } from '../src/engine/avatar.js';
import { HEADS, FACES, BEARDS, GLASSES, SKIN, CLOTHES, HAIR, KEYS, randomParts, encodeParts, decodeParts } from '../src/engine/avatarParts.js';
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
  assert.deepEqual(SKIN, d.skinColor.default); assert.deepEqual(CLOTHES, d.clothingColor.default); assert.deepEqual(HAIR, d.headContrastColor.default);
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
console.log(`\n${n} passed`);
