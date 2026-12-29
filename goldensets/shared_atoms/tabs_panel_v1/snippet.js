// Tab enters the row once. Arrows move along it, Home and End jump to the ends.
document.querySelectorAll('.year').forEach((root) => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];

  function choose(tab, focus) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).toggleAttribute('data-on', on);
    }
    if (focus) { tab.focus(); tab.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }

  root.addEventListener('click', (e) => { const tab = e.target.closest('[role="tab"]'); if (tab) choose(tab); });
  root.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(e.target);
    if (i < 0) return;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    choose(tabs[(to + tabs.length) % tabs.length], true);
  });

  root.dataset.ready = '';
  choose(tabs[0]);
});
