const note = document.querySelector('.note');
const button = note.querySelector('button[type="submit"]');
const state = note.querySelector('.note__state');
const summary = note.querySelector('.note__wrong');
const label = button.textContent;

// Say what to do, not what went wrong.
const ASK = {
  kind: 'Pick what it is, so the right person reads this.',
  story: 'A few words are enough. What did you see or hear?',
  reach: 'Leave a phone number or an email, or we can’t answer.',
};
const looksReachable = (v) => /\S+@\S+\.\S+/.test(v) || v.replace(/\D/g, '').length >= 7;

function problems() {
  const data = new FormData(note);
  const found = [];
  if (!data.get('kind')) found.push('kind');
  if (!data.get('story').trim()) found.push('story');
  if (!looksReachable(data.get('reach'))) found.push('reach');
  return found;
}

function mark(name, wrong) {
  const inputs = note.querySelectorAll(`[name="${name}"]`);
  const box = inputs[0].closest('fieldset, .note__field');
  let error = box.querySelector('.note__error');
  if (wrong && !error) {
    error = Object.assign(document.createElement('span'), { className: 'note__error', id: `${name}-error`, textContent: ASK[name] });
    box.append(error);
  }
  if (!wrong) error?.remove();
  inputs.forEach((i) => {
    i.setAttribute('aria-invalid', String(wrong));
    const ids = (i.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && id !== `${name}-error`);
    if (wrong) ids.push(`${name}-error`);
    ids.length ? i.setAttribute('aria-describedby', ids.join(' ')) : i.removeAttribute('aria-describedby');
  });
}

function set(to) {
  note.dataset.state = to;
  button.setAttribute('aria-disabled', String(to === 'sending'));
  button.textContent = to === 'sending' ? 'Sending…' : label;
}

// Once a field has been marked, it clears itself the moment it's right.
note.addEventListener('input', (e) => {
  if (e.target.getAttribute('aria-invalid') === 'true') mark(e.target.name, problems().includes(e.target.name));
  if (!note.querySelector('.note__error')) summary.hidden = true;
});

note.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (note.dataset.state === 'sending') return;
  const wrong = problems();
  ['kind', 'story', 'reach'].forEach((name) => mark(name, wrong.includes(name)));
  summary.hidden = !wrong.length;
  if (wrong.length) {
    summary.textContent = wrong.length === 1 ? 'One thing is missing.' : `${wrong.length === 2 ? 'Two' : 'Three'} things are missing.`;
    set('wrong');
    return note.querySelector(`[name="${wrong[0]}"]`).focus();
  }

  const said = new FormData(note);
  const where = note.getAttribute('action');                 // set action="…" on the form to make it real
  let words = 'This is an example, so nothing was sent. The bench would read:';
  if (where) {
    set('sending');
    try {
      const answer = await fetch(where, { method: 'POST', body: said });
      if (!answer.ok) throw new Error(answer.status);
      words = `It’s on the bench. We’ll answer at ${said.get('reach')}. This is what we got:`;
    } catch {
      set('failed');
      state.textContent = 'It didn’t go through. Everything you wrote is still here. Try again, or call us.';
      return;
    }
  }
  set('done');
  state.textContent = words;
  state.append(Object.assign(document.createElement('q'), { textContent: said.get('story').trim() }));
  state.tabIndex = -1;
  state.focus();
});
