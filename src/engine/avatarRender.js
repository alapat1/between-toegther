// The heavy part (DiceBear + the Open Peeps style). Loaded lazily by
// avatar.js so it never blocks the first screen; the service worker caches it
// after the first visit, so avatars also work offline.
import { createAvatar } from '@dicebear/core';
import * as openPeeps from '@dicebear/open-peeps';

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
