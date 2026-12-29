// A number with a date stops being shown as true once it's too old. Better no number than an old one.
document.querySelectorAll('.known [data-days]').forEach((p) => {
  const time = p.querySelector('time');
  const old = p.querySelector('.known__old');
  const age = (Date.now() - Date.parse(`${time.dateTime}T12:00`)) / 864e5;
  if (age <= Number(p.dataset.days)) return;
  const day = new Date(`${time.dateTime}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  old.querySelector('b').textContent = day;
  p.dataset.stale = '';
  p.replaceChildren(p.querySelector('data'), old);
  old.hidden = false;
});
