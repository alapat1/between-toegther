// The Open Peeps (CC0) building blocks a player can mix, and the compact code
// we store: "dc:<hair>.<face>.<beard>.<glasses>.<skin>.<clothes>.<hairColor>.<background>".
// Beard/glasses 0 = none, otherwise 1 + index. tests/avatar.mjs checks these
// lists against the installed @dicebear/open-peeps so an upgrade can't drift.
export const HEADS = ['afro', 'bangs', 'bangs2', 'bantuKnots', 'bear', 'bun', 'bun2', 'buns', 'cornrows', 'cornrows2', 'dreads1', 'dreads2', 'flatTop', 'flatTopLong', 'grayBun', 'grayMedium', 'grayShort', 'hatBeanie', 'hatHip', 'hijab', 'long', 'longAfro', 'longBangs', 'longCurly', 'medium1', 'medium2', 'medium3', 'mediumBangs', 'mediumBangs2', 'mediumBangs3', 'mediumStraight', 'mohawk', 'mohawk2', 'noHair1', 'noHair2', 'noHair3', 'pomp', 'shaved1', 'shaved2', 'shaved3', 'short1', 'short2', 'short3', 'short4', 'short5', 'turban', 'twists', 'twists2'];
export const FACES = ['angryWithFang', 'awe', 'blank', 'calm', 'cheeky', 'concerned', 'concernedFear', 'contempt', 'cute', 'cyclops', 'driven', 'eatingHappy', 'explaining', 'eyesClosed', 'fear', 'hectic', 'lovingGrin1', 'lovingGrin2', 'monster', 'old', 'rage', 'serious', 'smile', 'smileBig', 'smileLOL', 'smileTeethGap', 'solemn', 'suspicious', 'tired', 'veryAngry'];
export const BEARDS = ['chin', 'full', 'full2', 'full3', 'full4', 'goatee1', 'goatee2', 'moustache1', 'moustache2', 'moustache3', 'moustache4', 'moustache5', 'moustache6', 'moustache7', 'moustache8', 'moustache9'];
export const GLASSES = ['eyepatch', 'glasses', 'glasses2', 'glasses3', 'glasses4', 'glasses5', 'sunglasses', 'sunglasses2'];
export const SKIN = ['ffdbb4', 'edb98a', 'd08b5b', 'ae5d29', '694d3d'];
export const CLOTHES = ['e78276', 'ffcf77', 'fdea6b', '78e185', '9ddadb', '8fa7df', 'e279c7'];
export const HAIR = ['2c1b18', 'e8e1e1', 'ecdcbf', 'd6b370', 'f59797', 'b58143', 'a55728', '724133', '4a312c', 'c93305'];
// Backgrounds use the app's own palette.
export const BACKGROUNDS = ['00B1D2', 'CF5C78', 'F4C12C', '80D481', 'FFBA52'];

// part key -> [label, list size (incl. "none" slot where relevant)]
export const KEYS = ['h', 'f', 'b', 'a', 'k', 'c', 'r', 'g'];
const SIZES = { h: HEADS.length, f: FACES.length, b: BEARDS.length + 1, a: GLASSES.length + 1, k: SKIN.length, c: CLOTHES.length, r: HAIR.length, g: BACKGROUNDS.length };

const rnd = (n) => Math.floor(Math.random() * n);

export function randomParts() {
  const p = {};
  for (const k of KEYS) p[k] = rnd(SIZES[k]);
  // facial hair and glasses are the exception, not the rule
  if (Math.random() < 0.75) p.b = 0;
  if (Math.random() < 0.7) p.a = 0;
  return p;
}

export const encodeParts = (p) => 'dc:' + KEYS.map((k) => p[k]).join('.');

/** -> parts object, or null if the code is malformed or out of range. */
export function decodeParts(code) {
  if (!code || !code.startsWith('dc:')) return null;
  const vals = code.slice(3).split('.').map(Number);
  if (vals.length !== KEYS.length) return null;
  const p = {};
  for (let i = 0; i < KEYS.length; i++) {
    const v = vals[i];
    if (!Number.isInteger(v) || v < 0 || v >= SIZES[KEYS[i]]) return null;
    p[KEYS[i]] = v;
  }
  return p;
}
