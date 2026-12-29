// Marks the link of the section you are reading. Without this script the links still work.
const links = [...document.querySelectorAll('.bar__links a')];
const sections = links.map((a) => document.querySelector(a.hash)).filter(Boolean);

const watch = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    for (const a of links) a.hash === `#${entry.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
}, { rootMargin: '-30% 0px -60% 0px' });

sections.forEach((s) => watch.observe(s));
