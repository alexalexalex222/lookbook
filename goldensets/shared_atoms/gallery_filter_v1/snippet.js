const root = document.querySelector('.signs');
const buttons = [...root.querySelectorAll('[data-show]')];
const items = [...root.querySelectorAll('[data-on]')];
const count = root.querySelector('.signs__count');
const none = root.querySelector('.signs__none');

function show(kind, remember = true) {
  const picked = buttons.find((b) => b.dataset.show === kind) || buttons[0];
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === picked)));
  const all = picked.dataset.show === 'all';
  items.forEach((i) => { i.hidden = !all && i.dataset.on !== picked.dataset.show; });
  const shown = items.filter((i) => !i.hidden).length;
  none.hidden = shown > 0;
  count.textContent = all ? `All ${shown}.` : shown ? `${shown} of ${items.length}.` : '';
  if (remember) history.replaceState(null, '', all ? location.pathname + location.search : `#${picked.dataset.show}`);
}

root.addEventListener('click', (e) => { const b = e.target.closest('[data-show]'); if (b) show(b.dataset.show); });
show(location.hash.slice(1) || 'all', false);                 // page.html#window opens on windows
