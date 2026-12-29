// Four states: wrong, sending, done, failed. Whatever was typed stays typed until it has really arrived.
const letter = document.querySelector('.letter');
const field = letter.querySelector('input');
const button = letter.querySelector('button');
const note = letter.querySelector('.letter__note');
const label = button.textContent;

function show(state, words) {
  letter.dataset.state = state;
  note.textContent = words;
  field.setAttribute('aria-invalid', String(state === 'wrong'));
  const busy = state === 'sending';
  button.setAttribute('aria-disabled', String(busy));
  button.textContent = busy ? 'Sending…' : label;
}

field.addEventListener('input', () => { if (letter.dataset.state === 'wrong') show('', ''); });

letter.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (letter.dataset.state === 'sending') return;
  if (!field.value.trim() || !field.checkValidity()) {
    show('wrong', field.value.trim() ? 'That address is missing something. It should look like you@example.com.' : 'We need an address to write to.');
    return field.focus();
  }
  const where = letter.getAttribute('action');               // set action="…" on the form to make it real
  if (!where) return show('done', 'An example page, so nothing was sent.');
  show('sending', '');
  try {
    const answer = await fetch(where, { method: 'POST', body: new FormData(letter) });
    if (!answer.ok) throw new Error(answer.status);
    show('done', `Thank you. We’ll write to ${field.value} in July.`);
  } catch {
    show('failed', 'It didn’t go through, and your address is still here. Try again, or call us.');
  }
});
