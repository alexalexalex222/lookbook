// The whole card opens its link, and you can still select and copy the words in it. Without this the link itself works.
document.querySelectorAll('.shoes li').forEach((card) => {
  const link = card.querySelector('h3 a');
  card.dataset.whole = '';
  card.addEventListener('click', (e) => {
    if (e.target.closest('a') || String(getSelection())) return;
    if (e.metaKey || e.ctrlKey) open(link.href, '_blank', 'noopener');
    else link.click();
  });
});
