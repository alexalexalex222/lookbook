// showModal() moves the focus in, keeps it in and closes on Escape. We add the rest.
document.querySelectorAll('[data-open]').forEach((button) => {
  const sheet = document.getElementById(button.dataset.open);
  button.addEventListener('click', () => sheet.showModal());
  sheet.addEventListener('close', () => button.focus());      // Safari doesn't do this for a tapped button
  sheet.addEventListener('click', (e) => {
    const outside = e.target === sheet;                       // the dark part around it
    if (outside || e.target.closest('[data-close], a[href^="#"]')) sheet.close();
  });
});
