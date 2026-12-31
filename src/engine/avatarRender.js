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

// Open Peeps draws hair in solid black, so on most styles a "hair colour" did
// nothing. The hair path also carries the thin face outline, so we can't just
// recolour it: instead lay a tinted copy on top with the thin lines eroded away.
// Result: coloured hair, and the black ink outline stays.
// No hair to colour, or already drawn in the chosen colour (braids are too thin to tint).
const COLOURED = ['noHair1', 'noHair2', 'noHair3', 'hatBeanie', 'cornrows', 'cornrows2'];
const HEAD_GROUP = '<g transform="matrix(.99789 0 0 1 156 62)">';
function tintHair(svg, color) {
  const at = svg.indexOf(HEAD_GROUP);
  if (at < 0) return svg;
  const end = svg.indexOf('</g></g>', at);
  const head = svg.slice(at, end);
  // Most styles put the black on each path, a few put it on a group around them.
  const group = /<g fill="#000">(.*?)<\/g>/s.exec(svg.slice(at));
  const paths = head.match(/<path [^>]*fill="#000"[^>]*\/>/g)
    || (group && group[1].match(/<path [^>]*\/>/g).map((p) => p.replace('<path ', '<path fill="#000" ')));
  if (!paths) return svg;
  const tint = paths.map((p) => p.replace('fill="#000"', `fill="#${color}" filter="url(#hair)"`)).join('');
  const filter = '<filter id="hair" x="-10%" y="-10%" width="120%" height="120%"><feMorphology operator="erode" radius="9"/><feMorphology operator="dilate" radius="3"/></filter>';
  return svg.slice(0, end) + tint + svg.slice(end).replace('</svg>', `<defs>${filter}</defs></svg>`);
}
// Tall buns and wide hats run past the artwork's own frame. A game character has
// no frame, so give it more headroom (the bottom edge stays put).
const uncrop = (svg) => svg.replace('viewBox="0 0 704 704"', 'viewBox="-35 -70 774 774"')
  .replace(/<mask id="viewboxMask">.*?<\/mask>/s, '').replace(' mask="url(#viewboxMask)"', '');
const toUri = (svg) => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);

const partCache = new Map();
/** Render a customised look: every part is pinned, so the result never depends on a seed. */
export function renderParts(p, { face = null, cutout = false } = {}) {
  const key = 'dc' + Object.values(p).join('.') + '/' + (face || '') + (cutout ? '/c' : '');
  let uri = partCache.get(key);
  if (!uri) {
    const svg = createAvatar(openPeeps, {
      seed: 'x',
      head: [HEADS[p.h]],
      face: [face || FACES[p.f]],
      facialHair: p.b ? [BEARDS[p.b - 1]] : [],
      facialHairProbability: p.b ? 100 : 0,
      accessories: p.a ? [GLASSES[p.a - 1]] : [],
      accessoriesProbability: p.a ? 100 : 0,
      maskProbability: 0,
      skinColor: [SKIN[p.k]],
      clothingColor: [CLOTHES[p.c]],
      headContrastColor: [HAIR[p.r]],
      ...(cutout ? {} : { backgroundColor: [PART_BG[p.g]], backgroundType: ['solid'] })
    }).toString();
    const colored = p.r && !COLOURED.includes(HEADS[p.h]) ? tintHair(svg, HAIR[p.r]) : svg;
    uri = toUri(cutout ? uncrop(colored) : colored);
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

const poseCache = new Map();
/** The same person pulling a given face, with no background: a game character. */
export function renderPose(a, face) {
  if (a.kind === 'dc') return renderParts(a.parts, { face, cutout: true });
  const seed = a.seed || 'guest';
  const key = seed + '/' + face;
  let uri = poseCache.get(key);
  if (!uri) {
    uri = toUri(uncrop(createAvatar(openPeeps, { seed, face: [face], maskProbability: 0 }).toString()));
    poseCache.set(key, uri);
  }
  return uri;
}
