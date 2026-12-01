// The heavy part (DiceBear + the Open Peeps style). Loaded lazily by
// avatar.js so it never blocks the first screen; the service worker caches it
// after the first visit, so avatars also work offline.
import { createAvatar } from '@dicebear/core';
import * as openPeeps from '@dicebear/open-peeps';
import { HEADS, FACES, BEARDS, GLASSES, SKIN, CLOTHES, HAIR, BACKGROUNDS as PART_BG } from './avatarParts.js';

// Backgrounds come from the app's own palette so every avatar sits in the brand.
const BACKGROUNDS = ['00B1D2', 'CF5C78', 'F4C12C', '80D481', 'FFBA52'];

const cache = new Map();
/** SVG data URI for a style+seed (memoised — the picker grid draws many). */
// One style (Open Peeps, CC0). Avatars saved with any older style id render in it too.
export function render(_styleId, seed) {
  const key = seed;
  let uri = cache.get(key);
  if (!uri) {
    uri = createAvatar(openPeeps, { seed, backgroundColor: BACKGROUNDS, backgroundType: ['solid'] }).toDataUri();
    cache.set(key, uri);
  }
  return uri;
}

const partCache = new Map();
/** Render a customised look: every part is pinned, so the result never depends on a seed. */
export function renderParts(p) {
  const key = 'dc' + Object.values(p).join('.');
  let uri = partCache.get(key);
  if (!uri) {
    uri = createAvatar(openPeeps, {
      seed: 'x',
      head: [HEADS[p.h]],
      face: [FACES[p.f]],
      facialHair: p.b ? [BEARDS[p.b - 1]] : [],
      facialHairProbability: p.b ? 100 : 0,
      accessories: p.a ? [GLASSES[p.a - 1]] : [],
      accessoriesProbability: p.a ? 100 : 0,
      maskProbability: 0,
      skinColor: [SKIN[p.k]],
      clothingColor: [CLOTHES[p.c]],
      headContrastColor: [HAIR[p.r]],
      backgroundColor: [PART_BG[p.g]],
      backgroundType: ['solid']
    }).toDataUri();
    partCache.set(key, uri);
  }
  return uri;
}

/** Render any parsed avatar (see parseAvatar). Emoji avatars have no image. */
export function renderAvatar(a) {
  if (a.kind === 'dc') return renderParts(a.parts);
  if (a.kind === 'db') return render(a.style, a.seed);
  return null;
}
