const box = document.querySelector('.price');
const form = box.querySelector('form');
const rate = Number(box.dataset.rate);                        // dollars a square foot. Take it out and the page says "Ask us".
const least = Number(box.dataset.least) || 0;
const money = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

function work() {
  const w = +form.elements.wide.value;
  const l = +form.elements.long.value;
  form.elements.w.textContent = `${w} feet`;
  form.elements.l.textContent = `${l} feet`;
  form.elements.wide.setAttribute('aria-valuetext', `${w} feet`);
  form.elements.long.setAttribute('aria-valuetext', `${l} feet`);
  box.style.setProperty('--w', w);
  box.style.setProperty('--l', l);

  const area = w * l;
  const wash = Math.max(area * rate, least);
  const extras = [...form.querySelectorAll('[name="extra"]:checked')];
  const total = extras.reduce((sum, i) => sum + Number(i.value), wash);
  box.querySelector('.price__sum').textContent = rate ? money(total) : 'Ask us';
  box.querySelector('.price__why').textContent = !rate ? `Tell us it’s about ${area} square feet and we’ll say a number.`
    : [area * rate < least ? `Our smallest job, ${money(least)}` : `${area} square feet at ${money(rate)}`, ...extras.map((i) => `${money(+i.value)} because ${i.parentElement.textContent.trim().replace(/^[AT]/, (c) => c.toLowerCase())}`)].join(', plus ') + '.';
}
form.addEventListener('input', work);
form.addEventListener('submit', (e) => e.preventDefault());
work();
