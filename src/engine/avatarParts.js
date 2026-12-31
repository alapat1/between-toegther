// The Open Peeps (CC0) building blocks a player can mix, and the compact code
// we store: "dc:<hair>.<face>.<beard>.<glasses>.<skin>.<clothes>.<hairColor>.<background>".
// Beard/glasses 0 = none, otherwise 1 + index. tests/avatar.mjs checks these
// lists against the installed @dicebear/open-peeps so an upgrade can't drift.
export const HEADS = ['afro', 'bangs', 'bangs2', 'bantuKnots', 'bear', 'bun', 'bun2', 'buns', 'cornrows', 'cornrows2', 'dreads1', 'dreads2', 'flatTop', 'flatTopLong', 'grayBun', 'grayMedium', 'grayShort', 'hatBeanie', 'hatHip', 'hijab', 'long', 'longAfro', 'longBangs', 'longCurly', 'medium1', 'medium2', 'medium3', 'mediumBangs', 'mediumBangs2', 'mediumBangs3', 'mediumStraight', 'mohawk', 'mohawk2', 'noHair1', 'noHair2', 'noHair3', 'pomp', 'shaved1', 'shaved2', 'shaved3', 'short1', 'short2', 'short3', 'short4', 'short5', 'turban', 'twists', 'twists2'];
export const FACES = ['angryWithFang', 'awe', 'blank', 'calm', 'cheeky', 'concerned', 'concernedFear', 'contempt', 'cute', 'cyclops', 'driven', 'eatingHappy', 'explaining', 'eyesClosed', 'fear', 'hectic', 'lovingGrin1', 'lovingGrin2', 'monster', 'old', 'rage', 'serious', 'smile', 'smileBig', 'smileLOL', 'smileTeethGap', 'solemn', 'suspicious', 'tired', 'veryAngry'];
export const BEARDS = ['chin', 'full', 'full2', 'full3', 'full4', 'goatee1', 'goatee2', 'moustache1', 'moustache2', 'moustache3', 'moustache4', 'moustache5', 'moustache6', 'moustache7', 'moustache8', 'moustache9'];
export const GLASSES = ['eyepatch', 'glasses', 'glasses2', 'glasses3', 'glasses4', 'glasses5', 'sunglasses', 'sunglasses2'];
export const SKIN = ['ffdbb4', 'edb98a', 'd08b5b', 'ae5d29', '694d3d', '4b3024'];
export const CLOTHES = ['e78276', 'ffcf77', 'fdea6b', '78e185', '9ddadb', '8fa7df', 'e279c7'];
export const HAIR = ['2c1b18', 'e8e1e1', 'ecdcbf', 'd6b370', 'f59797', 'b58143', 'a55728', '724133', '4a312c', 'c93305'];
// Backgrounds use the app's own palette.
export const BACKGROUNDS = ['00B1D2', 'CF5C78', 'F4C12C', '80D481', 'FFBA52'];

// part key -> [label, list size (incl. "none" slot where relevant)]
export const KEYS = ['h', 'f', 'b', 'a', 'k', 'c', 'r', 'g'];
const SIZES = { h: HEADS.length, f: FACES.length, b: BEARDS.length + 1, a: GLASSES.length + 1, k: SKIN.length, c: CLOTHES.length, r: HAIR.length, g: BACKGROUNDS.length };

const rnd = (n) => Math.floor(Math.random() * n);

// What the picker offers: a short, balanced choice. The full lists above stay so
// every look saved earlier still renders.
const at = (list, names, off = 0) => names.map((n) => list.indexOf(n) + off);
export const CHOICES = {
  h: at(HEADS, ['short4', 'pomp', 'shaved3', 'flatTop', 'twists', 'noHair1', 'afro', 'cornrows', 'bantuKnots', 'dreads2', 'longCurly', 'long', 'bangs2', 'mediumBangs', 'bun2', 'buns', 'hijab', 'turban']),
  k: [0, 1, 2, 3, 4, 5],
  r: at(HAIR, ['2c1b18', '4a312c', '724133', 'a55728', 'd6b370', 'c93305', 'f59797', 'e8e1e1']),
  f: at(FACES, ['smile', 'calm', 'cheeky', 'cute', 'suspicious', 'serious']),
  a: [0, ...at(GLASSES, ['glasses2', 'glasses5', 'glasses4', 'sunglasses'], 1)],
  b: [0, ...at(BEARDS, ['chin', 'full2', 'goatee2', 'moustache5'], 1)],
  c: [0, 1, 2, 3, 4, 5, 6]
};

// Starting points only: every hairstyle stays available to everyone.
const HAIR_FOR = {
  man: at(HEADS, ['short4', 'pomp', 'shaved3', 'flatTop', 'twists', 'noHair1', 'afro', 'cornrows', 'dreads2', 'turban']),
  woman: at(HEADS, ['long', 'longCurly', 'bangs2', 'mediumBangs', 'bun2', 'buns', 'afro', 'cornrows', 'bantuKnots', 'hijab'])
};
/** All hair choices, the ones matching the chosen style first. */
export const hairFor = (style) => { const first = HAIR_FOR[style] || []; return [...first, ...CHOICES.h.filter((h) => !first.includes(h))]; };

// Moods a game can ask for -> the Open Peeps face that acts it.
const MOODS = { think: 'suspicious', smug: 'cheeky', awe: 'awe', lol: 'smileLOL', love: 'lovingGrin1', big: 'smileBig', mad: 'angryWithFang', rage: 'rage', no: 'contempt', fear: 'concernedFear' };
/** 'rest' is the player's own chosen face; anything else is a mood. */
export function poseFor(mood, a) {
  if (MOODS[mood]) return MOODS[mood];
  return a && a.kind === 'dc' ? FACES[a.parts.f] : 'smile';
}

export function randomParts(style = 'any') {
  const p = {};
  for (const k of KEYS) p[k] = CHOICES[k] ? CHOICES[k][rnd(CHOICES[k].length)] : rnd(SIZES[k]);
  // first impressions: start with a friendly face
  p.f = CHOICES.f[[0, 3][rnd(2)]];
  // facial hair and glasses are the exception, not the rule
  if (HAIR_FOR[style]) p.h = HAIR_FOR[style][rnd(HAIR_FOR[style].length)];
  if (style === 'woman' || Math.random() < (style === 'man' ? 0.5 : 0.75)) p.b = 0;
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
