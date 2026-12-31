// Which card comes next: heat ladder, place, no repeats.
import assert from 'node:assert/strict';
import { choose, fits, levelOf, TIERS } from '../src/engine/deck.js';
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('✓', name); };
const cards = []; let id = 0;
for (const theme in TIERS) for (const tier of ['easy', 'fun', 'wild', 'spicy']) for (const type of ['truth', 'dare']) for (let i = 0; i < 5; i++) cards.push({ id: ++id, theme, tier, type, text: `${theme} ${tier} ${type} ${i}` });
const by = (i) => cards.find((c) => c.id === i);

t('heat climbs with the rounds and drops after "too far"', () => {
  const at = (round, cool = 0, theme = 'romantic') => levelOf({ theme, round, totalRounds: 12, cool });
  assert.deepEqual([0, 3, 6, 9, 11].map((r) => at(r)), [0, 1, 2, 3, 3]);
  assert.equal(at(11, 1), 2); assert.equal(at(0, 3), 0); assert.equal(at(11, 0, 'casual'), 1);
});
t('casual and playful never reach the flirty sets, even when they run out', () => {
  for (const theme of ['casual', 'playful']) {
    const all = choose(cards, { theme, level: 9, type: 'dare', seen: cards.map((c) => c.id), n: 99 });
    assert.ok(all.length && all.every((c) => TIERS[theme].includes(by(c.id).tier)));
  }
});
t('a full run through a theme repeats nothing; then the oldest come back first', () => {
  const seen = [];
  for (let i = 0; i < 20; i++) { const [c] = choose(cards, { theme: 'romantic', level: i % 4, type: 'truth', seen }); assert.ok(!seen.includes(c.id)); seen.unshift(c.id); }
  assert.equal(choose(cards, { theme: 'romantic', level: 3, type: 'truth', seen })[0].id, seen.at(-1));
});
t('the same wording under another id counts as seen', () => {
  const twins = [{ id: 1, theme: 'romantic', tier: 'easy', type: 'truth', text: "What's next?" }, { id: 2, theme: 'unfiltered', tier: 'easy', type: 'truth', text: 'whats next' }, { id: 3, theme: 'unfiltered', tier: 'easy', type: 'truth', text: 'other' }];
  for (let i = 0; i < 20; i++) assert.equal(choose(twins, { theme: 'unfiltered', level: 0, type: 'truth', seen: [1] })[0].id, 3);
});
t('gentle cards never go above the cooled level', () => {
  const got = choose(cards, { theme: 'romantic', level: 1, type: 'dare', seen: [], n: 99, gentle: true });
  assert.ok(got.every((c) => ['easy', 'fun'].includes(by(c.id).tier)));
});
t('cards fit where the players are', () => {
  const F = (x, ...places) => assert.deepEqual(['together', 'call', 'text'].filter((p) => fits(x, p, 'unfiltered')), places, x);
  F('sit in my lap for thirty seconds and tell me when', 'together');
  F('lie your head on my chest and listen', 'together');
  F('grab me by the collar or the front of my shirt', 'together');
  F('blow me a kiss on camera and tell me one thing', 'call');
  F('do your best impression of a robot', 'together', 'call');
  F('tell me the nicest thing anyone has said about you', 'together', 'call', 'text');
  F('show the oldest photo in your camera roll', 'together', 'call', 'text');
  assert.equal(fits('describe what it would be like to kiss them', 'call', 'casual'), false);
});
console.log(`\n${n} passed`);
