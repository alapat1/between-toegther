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

export function browserBars(node, given) {
  const me = { colour: HOME };
  const read = () => { me.colour = given || getComputedStyle(node).backgroundColor; paint(); };
  stack.push(me); read();
  // Safari on iOS 26 looks at what sits behind its bars, but only when that
  // changes. Our first look can be while a sheet is still sliding away, so nudge
  // it once things are still.
  let t = null;
  if (getComputedStyle(node).position === 'fixed') {
    t = setTimeout(() => {
      if (window.scrollY) return;
      node.style.position = 'absolute';
      requestAnimationFrame(() => requestAnimationFrame(() => { node.style.position = ''; }));
    }, 500);
  }
  return {
    update(next) { given = next; read(); },
    destroy() { clearTimeout(t); stack.splice(stack.indexOf(me), 1); paint(); }
  };
}
