// Real pixel-art icons (pixelarticons, MIT) — imported as raw SVG so only the
// ones we use end up in the bundle. All are 24x24 and follow currentColor.
import fire from 'pixelarticons/svg/fire.svg?raw';
import reload from 'pixelarticons/svg/reload.svg?raw';
import pointer from 'pixelarticons/svg/pointer.svg?raw';
import clapperboard from 'pixelarticons/svg/clapperboard.svg?raw';
import arrowsHorizontal from 'pixelarticons/svg/arrows-horizontal.svg?raw';
import trophy from 'pixelarticons/svg/trophy.svg?raw';
import userPlus from 'pixelarticons/svg/user-plus.svg?raw';
import settings from 'pixelarticons/svg/settings-cog.svg?raw';
import share from 'pixelarticons/svg/share.svg?raw';
import more from 'pixelarticons/svg/more-horizontal.svg?raw';
import close from 'pixelarticons/svg/close.svg?raw';
import check from 'pixelarticons/svg/check.svg?raw';
import arrowLeft from 'pixelarticons/svg/arrow-left.svg?raw';
import infoBox from 'pixelarticons/svg/info-box.svg?raw';
import volume from 'pixelarticons/svg/volume-2.svg?raw';
import volumeOff from 'pixelarticons/svg/volume-x.svg?raw';
import copy from 'pixelarticons/svg/copy.svg?raw';
import qr from 'pixelarticons/svg/qr-code.svg?raw';
import chevronRight from 'pixelarticons/svg/chevron-right.svg?raw';
import compass from 'pixelarticons/svg/compass.svg?raw';
import key from 'pixelarticons/svg/key.svg?raw';
import zap from 'pixelarticons/svg/zap.svg?raw';
import heart from 'pixelarticons/svg/heart.svg?raw';
import users from 'pixelarticons/svg/users.svg?raw';
import gamepad from 'pixelarticons/svg/gamepad.svg?raw';

export const ICONS = {
  // game categories
  wyr: arrowsHorizontal, tod: fire, spin: reload, fs: pointer, screening: clapperboard,
  // chrome
  trophy, invite: userPlus, settings, share, more, close, check, back: arrowLeft, info: infoBox,
  volume, volumeOff, copy, qr, chevron: chevronRight, zap, compass, key, heart, users, gamepad
};
