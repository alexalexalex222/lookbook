const kit = document.querySelector('.kit');
const say = kit.querySelector('.kit__say');
const list = kit.querySelector('.kit__list');
const none = kit.querySelector('.kit__none');
let timer;

// One message at a time. It waits while someone is on it with a mouse or the keyboard.
function tell(words, undo) {
  clearTimeout(timer);
  const p = document.createElement('p');
  p.append(words);
  if (undo) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Undo' });
    b.addEventListener('click', () => { undo(); say.replaceChildren(); });
    p.append(b);
  }
  say.replaceChildren(p);
  const leave = () => { timer = setTimeout(() => { if (say.matches(':hover, :focus-within')) return leave(); say.replaceChildren(); }, undo ? 8000 : 2500); };
  leave();
}

// Don't ask "Are you sure?". Do it, and let them take it back.
list.addEventListener('click', (e) => {
  const button = e.target.closest('[data-remove]');
  if (!button) return;
  const row = button.closest('li');
  const after = row.nextElementSibling;
  const name = row.querySelector('span').textContent;
  (after || row.previousElementSibling)?.querySelector('button').focus();   // never leave the keyboard nowhere
  row.remove();
  none.hidden = list.children.length > 0;
  tell(`${name} is off the list.`, () => { list.insertBefore(row, after); none.hidden = true; button.focus(); });
});

kit.querySelector('[data-copy]').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  try { await navigator.clipboard.writeText(button.dataset.copy); button.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren(kit.querySelector('code')); button.textContent = 'Selected, now copy'; }
  setTimeout(() => { button.textContent = 'Copy'; }, 2000);
});

// A quick answer never flashes "Working". A slow one says what it's waiting for.
kit.querySelector('[data-work]').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true');
  const slow = setTimeout(() => { button.textContent = 'Asking the shelf…'; }, 300);
  await new Promise((r) => setTimeout(r, 900));                              // put your real request here
  clearTimeout(slow);
  button.dataset.is = 'done';
  button.textContent = 'Held until Saturday';
  tell('An example, so nothing was really held.');
});
