// Fills in each number, and takes away any row that has none. No rows left means no section.
// While you build, data-draft on <html> keeps the empty rows in view.
const papers = document.querySelector('.papers');
const draft = document.documentElement.hasAttribute('data-draft');
papers.querySelectorAll('[data-number]').forEach((row) => {
  const number = row.dataset.number.trim();
  if (number) row.querySelector('b').textContent = number;
  else if (draft) Object.assign(row.querySelector('b'), { textContent: '[the real number]' }).dataset.empty = '';
  else row.remove();
});
if (!papers.querySelector('[data-number]')) papers.remove();
