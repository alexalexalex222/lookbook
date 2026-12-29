const form = document.querySelector('.move');
const steps = [...form.querySelectorAll('[data-ask]')];
const left = form.querySelector('.move__left');
const error = form.querySelector('.move__error');
const back = form.querySelector('[data-back]');
const next = form.querySelector('[data-next]');
const look = form.querySelector('.move__look');
let at = 'size';
let checking = false;                                         // true after "Change": one answer, then back to the check

const answer = (name) => (new FormData(form).get(name) || '').trim();
const skipped = () => [...form.querySelectorAll('input:checked')].map((i) => i.dataset.skip).filter(Boolean);
const path = () => steps.map((s) => s.dataset.ask).filter((name) => !skipped().includes(name));
const reachable = (v) => /\S+@\S+\.\S+/.test(v) || v.replace(/\D/g, '').length >= 7;
const complaint = (name) => (name === 'reach' ? !reachable(answer(name)) && 'We need an email or a phone number to send it to.' : !answer(name) && 'Pick the closest one. We can fix it on the phone.');

function show(name, focus = true) {
  at = name;
  const way = path();
  const here = way.indexOf(at);
  const more = way.length - 1 - here;
  steps.forEach((s) => { s.hidden = s.dataset.ask !== at; });
  left.textContent = at === 'look' ? 'That’s everything.' : more === 1 ? 'Last question.' : `${['', '', 'Two', 'Three', 'Four', 'Five'][more] || more} short questions.`;
  back.style.visibility = here ? 'visible' : 'hidden';
  next.hidden = at === 'look';
  error.textContent = '';
  if (at === 'look') {
    look.replaceChildren(...way.slice(0, -1).map((n) => {
      const li = document.createElement('li');
      const change = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Change' });
      change.setAttribute('aria-label', `Change: ${answer(n)}`);
      change.addEventListener('click', () => { checking = true; show(n); });
      li.append(answer(n), change);
      return li;
    }));
  }
  if (focus) form.querySelector(`[data-ask="${at}"] :is(legend, h2)`).focus();
}

function forward() {
  const wrong = complaint(at);
  form.elements.reach.setAttribute('aria-invalid', String(at === 'reach' && !!wrong));
  if (wrong) { error.textContent = wrong; return form.querySelector(`[data-ask="${at}"] input`).focus(); }
  const way = path();
  const gap = way.find((n) => n !== 'look' && complaint(n));  // a changed answer can bring a skipped question back
  show(checking ? gap || 'look' : way[way.indexOf(at) + 1]);
  if (at === 'look') checking = false;
}

next.addEventListener('click', forward);
back.addEventListener('click', () => { const way = path(); show(way[way.indexOf(at) - 1]); });
form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); forward(); } });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const where = form.getAttribute('action');                  // set action="…" on the form to make it real
  const data = new FormData(form);
  skipped().forEach((n) => data.delete(n));
  let words = 'An example page, so nothing was sent.';
  if (where) {
    try { const r = await fetch(where, { method: 'POST', body: data }); if (!r.ok) throw 0; words = 'We have it. The price comes to the address you gave.'; }
    catch { error.textContent = 'It didn’t go through. Your answers are still here. Try again.'; return; }
  }
  left.textContent = words;
  form.querySelector('[type="submit"]').hidden = true;
  back.style.visibility = 'hidden';
  look.querySelectorAll('button').forEach((b) => b.remove());
});

show('size', false);
