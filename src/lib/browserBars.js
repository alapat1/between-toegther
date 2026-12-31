// The phone's browser colours its own bars to match the page. This keeps them on
// the colour of the screen that's showing instead of the one before it.
// use:browserBars, or use:browserBars={colour} when the background isn't one colour.
const HOME = '#101a66';
const stack = [];

function paint() {
  const colour = stack.length ? stack[stack.length - 1].colour : HOME;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour); // Chrome, and Safari up to iOS 18
  document.documentElement.style.backgroundColor = document.body.style.backgroundColor = stack.length ? colour : '';
}

// Safari on iOS 26 colours its bars from whatever sits behind them, but only looks
// again when that changes. If it looked while a sheet was still up, it keeps the
// sheet's colour: so once things are still, nudge the screen to be looked at again.
let timer = null;
function nudge() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const node = stack[stack.length - 1]?.node;
    if (!node || window.scrollY || getComputedStyle(node).position !== 'fixed') return;
    node.style.position = 'absolute';
    setTimeout(() => { node.style.position = ''; }, 60);
  }, 450);
}

/** For sheets and cards that cover a screen: use:covers */
export function covers() { return { destroy: nudge }; }

export function browserBars(node, given) {
  const me = { node, colour: HOME };
  const read = () => { me.colour = given || getComputedStyle(node).backgroundColor; paint(); };
  stack.push(me); read(); nudge();
  return {
    update(next) { given = next; read(); },
    destroy() { stack.splice(stack.indexOf(me), 1); paint(); }
  };
}
