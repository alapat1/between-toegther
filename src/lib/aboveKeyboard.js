// Keeps a screen's main button in view while the phone's keyboard is up.
export function aboveKeyboard(node) {
  const vv = window.visualViewport;
  if (!vv) return {};
  function place() {
    const open = vv.scale < 1.05 && vv.height < document.documentElement.clientHeight * 0.8;
    node.classList.toggle('lifted', open);
    node.style.transform = '';
    if (!open) return;
    const lift = node.getBoundingClientRect().bottom - (vv.offsetTop + vv.height);
    if (lift > 0) node.style.transform = `translateY(${-Math.round(lift)}px)`;
  }
  vv.addEventListener('resize', place); vv.addEventListener('scroll', place);
  place();
  return { destroy() { vv.removeEventListener('resize', place); vv.removeEventListener('scroll', place); } };
}
