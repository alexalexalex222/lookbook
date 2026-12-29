// moved(items, change): do any change to the page, and the items slide from where they were to where they are now.
//
//   moved(document.querySelectorAll('.job'), () => list.append(doneJob));
//
// Sort a list, open a panel, move a card to another column: the eye keeps hold of each thing.
// With reduced motion on, the change just happens. Nothing here runs while the page is still.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export function moved(items, change, { time = 260 } = {}) {
  const all = [...items];
  if (calm.matches) { change(); return Promise.resolve([]); }
  const before = new Map(all.map((el) => [el, el.getBoundingClientRect()]));
  change();
  const goings = [];
  for (const el of all) {
    const was = before.get(el);
    const now = el.getBoundingClientRect();
    if (!el.isConnected || !was.width || !now.width) continue;
    const x = was.left - now.left;
    const y = was.top - now.top;
    if (!x && !y) continue;
    el.classList.add('moving');
    const going = el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: time, easing: 'cubic-bezier(.2, 0, 0, 1)' });
    going.onfinish = going.oncancel = () => el.classList.remove('moving');
    goings.push(going.finished.catch(() => {}));
  }
  return Promise.all(goings);
}
