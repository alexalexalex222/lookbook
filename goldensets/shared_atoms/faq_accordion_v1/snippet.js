// Lets you send someone one answer: page.html#bites opens it and scrolls there. Opening an answer puts its link in the address bar.
const openFromLink = () => {
  const target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target instanceof HTMLDetailsElement) { target.open = true; target.scrollIntoView({ block: 'center' }); }
};
addEventListener('hashchange', openFromLink);
openFromLink();

document.querySelectorAll('.shy details[id] > summary').forEach((summary) => {
  summary.addEventListener('click', () => {
    const { id, open } = summary.parentElement;
    if (!open) history.replaceState(null, '', `#${id}`);     // it is about to open
  });
});
