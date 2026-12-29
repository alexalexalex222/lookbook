// SignalStack: one night, replayed. The stage is worked out from the clock plus
// your clicks, so you can drag back and forth and nothing you did is lost.
(() => {
'use strict';

const $ = (selector, from = document) => from.querySelector(selector);
const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];
const el = (tag, className = '', ...children) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
};
const button = (label, className, run) => {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', run);
  return node;
};
const write = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const capital = text => text[0].toUpperCase() + text.slice(1);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- the 61 alerts, in the order they arrived ---------- */
// ~ folds into the search line, ^ into the certificate line, the rest into the database.
// After ?? is why SignalStack is unsure the alert belongs.
const ALERTS = `
orders-db: connections 500/500 (max_connections reached) since 03:00:09Z
[FIRING:1] HighErrorRate checkout-api 5xx 14.2% > 2% (5m) severity=critical
ERROR pq: remaining connection slots are reserved for superuser
[P1][Triggered] p99 latency checkout-api 4.8s > 1.5s env:prod region:us-east-1
Warning Unhealthy pod/checkout-api-7d9f8b6c4-x2kqp Readiness probe failed
GET https://shop.example.com/checkout -> 503 (3/3 regions) took 30001ms
payments-api: context deadline exceeded calling orders-svc POST /v1/orders
[FIRING:4] DBPoolWaiting pool=orders waiting=212 max=40 instance=10.4.12.7
~search-reindex: batch 212/900 still running after 2h10m (usually 40m)
sidekiq OrderConfirmationJob failed: ActiveRecord::ConnectionTimeoutError
cart-api: upstream connect error or reset before headers
Warning BackOff pod/checkout-api-7d9f8b6c4-9mz4t Back-off restarting container
orders-svc: sqlalchemy.exc.TimeoutError: QueuePool limit of size 20 overflow 10
[Triggered] Stripe webhook deliveries failing 38% (HTTP 500) endpoint /hooks
disk /var 91% used on log-02 (inodes 64%) threshold=90% ?? Only the timing matches. No database in it.
ALB 5XX count 1,204 in 60s target-group=tg-checkout-prod az=us-east-1b
checkout-api panic: invalid memory address or nil pointer dereference (conn)
[FIRING:2] KubePodCrashLooping namespace=shop container=api restarts=5
email-worker queue depth 4,812 (was 12) oldest job 143s ?? No database error in its own log.
^cert-watch: *.staging.example.com expires in 6 days (2027-01-02)
GET https://shop.example.com/cart -> 200 but took 11240ms (limit 3000ms)
orders-db: active_sessions 500 waiting_on=ClientRead oldest=00:03:11
inventory-svc: deadline exceeded after 5.000s ReserveStock order_id=88412
~[P4] search index age 3h12m > 3h index=products_v7
[P2] Apdex mobile-api 0.41 < 0.85 (5m) top txn: POST /checkout/confirm
admin: 504 Gateway Time-out GET /admin/orders?page=1 upstream=orders-svc
FATAL: too many connections for role "checkout_rw" (pid 28114)
[RESOLVED>FIRING] HighErrorRate checkout-api flapping (3x)
synthetic 'buy one item' step 4/6 (Pay) failed: #confirm not found
fraud-check: timeout 10s waiting for order 88412907 to exist
orders-db: replication lag replica-2 38s > 30s (write backlog)
nginx upstream timed out (110: Connection timed out) while reading response
[FIRING:6] TargetDown job=orders-svc 6/8 instances unhealthy cluster=prod
HikariPool-1 - Connection is not available, request timed out after 30000ms
reconciler: payment captured but order missing: 17 in last 5m
[Triggered] SLO burn rate checkout-availability 14.4x over 1h
shipping-label worker: retry 5/5 failed psycopg2.OperationalError
~reindex-cron missed heartbeat 03:00 (job still holds its lock)
ERROR POST /v1/orders 500 request_id=9c1e77f4 err="driver: bad connection"
Warning Unhealthy pod/orders-svc-5c8b7-q7wld Liveness probe failed: HTTP 503
cart-api p95 2.9s > 800ms slowest span: orders.GetOpenCart (2.7s)
[FIRING:1] DBIdleInTransaction 187 > 60s application=checkout-api
pgbouncer: client_login_timeout (age=60s) db=orders user=checkout_rw
GET https://shop.example.com/health -> 503 {"db":"fail","cache":"ok"}
lambda order-receipt Task timed out after 30.03 seconds (x212)
[P1] checkout 5xx ratio 22.7% env:prod team:shop monitor:4417
autoscaler: checkout-api scaled 8 -> 24 replicas (cpu 91%)
orders-db: CPU 97% for 3m (db.r6g.2xlarge)
support inbox: 'I paid twice and got nothing' (3 new)
~search-api WARN serving stale index products_v6 (age=11600s)
refunds-api: lock timeout on table orders (55P03) canceling statement
[FIRING:3] HighMemory checkout-api goroutines=41882 (was 310)
kafka consumer lag orders.created group=fulfil partition=3 lag=9410
retry storm: checkout-api -> orders-svc 9,204 rps (normal 400)
mobile crash spike: CheckoutViewController NSURLError -1001 (x61)
[Triggered] log volume checkout-api 40x baseline (ERROR) last 5m
healthz orders-svc: dial tcp 10.4.12.7:5432: i/o timeout
report-cron: nightly_sales skipped, could not acquire connection
GET https://api.example.com/v1/orders -> 502 (2/3 regions)
[FIRING:1] CheckoutConversionLow orders/min 0.4 (expected 31)
gift-card-svc circuit breaker OPEN dependency=orders-db
`.trim().split('\n').map(row => {
  const [text, doubt] = row.split(' ?? ');
  const line = { '~': 'search', '^': 'cert' }[text[0]];
  return { line: line || 'db', text: line ? text.slice(1) : text, doubt };
});
const DISK = ALERTS.findIndex(a => a.text.startsWith('disk'));

/* ---------- time: seconds from 3:00:00, on a night that runs 2:58 to 3:41 ---------- */
const clock = s => {
  const minutes = 180 + Math.floor(s / 60);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
};
const arrival = i => i === 0 ? 9 : i < 11 ? 16 + i * 4 : i < 26 ? 61 + (i - 11) * 4
  : i < 44 ? 121 + Math.round((i - 26) * 3.3) : i < 52 ? 182 + (i - 44) * 7 : 248 + (i - 52) * 34;
const foldAt = i => Math.max(240 + i * 1.2, arrival(i));

// The first six minutes get most of the track.
const STOPS = [[0, -120], [100, 0], [640, 360], [1000, 2460]];
const between = (value, from, to) => {
  let k = 1;
  while (k < STOPS.length - 1 && value > STOPS[k][from]) k++;
  const [a, b] = [STOPS[k - 1], STOPS[k]];
  return b[to] + (value - b[from]) * (b[to] - a[to]) / (b[from] - a[from]);
};
const toSeconds = position => between(position, 0, 1);
const toPosition = seconds => between(seconds, 1, 0);

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const words = n => n < 20 ? ONES[n] : ['twenty', 'thirty', 'forty', 'fifty', 'sixty'][Math.floor(n / 10) - 2] + (n % 10 ? '-' + ONES[n % 10] : '');

/* ---------- what you have done ---------- */
const night = { t: 120, old: false, name: '', claimAt: null, tries: [], pulled: new Map(), took: new Map(), parked: new Map(), open: null };
const TRIES = {
  restart: { did: 'restarted the checkout pods', short: 'restarted the pods', result: 'Full again in ninety seconds. Not that.', minutes: 3 },
  limit: { did: 'raised the connection limit to 800', short: 'raised the limit', result: 'Full again in four minutes. Something is leaking them.', minutes: 4 },
  rollback: { did: 'rolled back checkout-api v481, deployed 2:57', short: 'rolled it back', result: 'Connections are falling.', minutes: 6 },
};

const me = () => night.name || 'You';
const has = name => name === 'You' ? 'you have' : `${name} has`;
const mineAt = s => night.claimAt !== null && s >= night.claimAt;
const ownerAt = s => mineAt(s) ? me() : s >= 360 ? 'Priya' : null;

// Who tried what. Left alone, Priya restarts at 3:10 and rolls back at 3:17.
function plan() {
  const list = [{ at: 600, id: 'restart' }, { at: 1020, id: 'rollback' }]
    .filter(a => !mineAt(a.at) && !night.tries.some(t => t.id === a.id))
    .map(a => ({ ...a, who: 'Priya' }));
  list.push(...night.tries.map(t => ({ ...t, who: me(), yours: true })));
  if (!list.some(a => a.id === 'rollback')) list.push({ at: Math.max(1020, night.claimAt + 360), id: 'rollback', who: 'Priya', steppedIn: true });
  list.sort((a, b) => a.at - b.at);
  const back = list.find(a => a.id === 'rollback');
  return { list: list.filter(a => a.at <= back.at), fixedAt: back.at + 360 };
}
const latest = s => plan().list.filter(a => a.at <= s).pop();

const pulledAt = (i, s) => night.pulled.has(i) && s >= night.pulled.get(i);
const unnamed = (i, s) => !(night.took.get(i) <= s) && !(night.parked.get(i) <= s);
const lineOf = (i, s) => night.old ? null : pulledAt(i, s) ? 'x' + i : foldAt(i) <= s ? ALERTS[i].line : null;

function headline(s, count) {
  if (s < 9) return ['Nothing.', 'Six people carry the pager. All six are asleep.'];
  const so = capital(words(count));
  if (night.old) {
    if (s < 180) return [so + '.', 'Every one of them goes to Priya, to Sam and to Jo.'];
    if (s < 360) return ['Three phones.', 'Priya, Sam and Jo are all up, each reading a different alert.'];
    if (s < 840) return ['Nobody has it.', 'Three people awake, each hoping one of the others is on it.'];
    if (s < 1440) return ['Two restarts.', 'Sam and Jo restart the same pods, forty seconds apart.'];
    if (s < 2100) return ['Who rolled back?', 'Somebody did. Nobody wrote it down.'];
    return ['Fixed. Probably.', 'Three people up for forty minutes, and nothing to read at nine.'];
  }
  if (s < 180) return [so + '.', count < 2 ? 'The orders database has no connections left.' : 'Your checkout is down and every tool words it differently. Drag to 3:06.'];
  if (s < 240) return ['One page.', `${so} alerts so far. Only whoever is on call gets woken, once.`];
  const owner = ownerAt(s);
  const out = [...night.pulled.keys()].filter(i => pulledAt(i, s));
  const loose = out.filter(i => unnamed(i, s)).length;
  if (!owner) {
    if (s < 300) return ['Folding.', 'Same database, same few minutes. They go in one pile.'];
    return [capital(words(3 + out.length)) + ' lines.', 'One of them can’t wait till morning. Put your name on it.'];
  }
  const { fixedAt } = plan();
  if (s >= fixedAt) return loose ? ['Nearly quiet.', 'Checkout is fixed. What you pulled out still has no name.'] : ['Quiet.', `Fixed at ${clock(fixedAt)}. Back to bed. Nobody else was woken.`];
  const last = latest(s);
  if (last) return [`${last.who} ${TRIES[last.id].short}.`, TRIES[last.id].result];
  if (loose) return [capital(words(1 + loose)) + ' things.', `${capital(has(owner))} the database. What you pulled out still needs a name.`];
  return [`One thing, and ${has(owner)} it.`, 'The other two can wait till nine.'];
}

/* ---------- the desk ---------- */
const desk = $('#desk');
const lines = $('#lines');
const slips = ALERTS.map((alert, i) => {
  const slip = el('div', 'slip', el('time', '', clock(arrival(i))), el('span', '', alert.text));
  slip.style.setProperty('--wait', `${(i % 14) * 14}ms`);
  $('#pile').append(slip);
  return slip;
});
// The same small mess every time.
const jitter = (i, salt) => {
  const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x) - .5;
};
const lineEl = key => $(`[data-line="${key}"]`, lines);

function placeSlips(s, count) {
  const width = desk.clientWidth;
  const height = parseFloat(getComputedStyle(desk).minHeight) || desk.clientHeight;
  const columns = width >= 820 ? 3 : width >= 560 ? 2 : 1;
  const cell = width / columns;
  const slipWidth = cell - (columns === 1 ? 40 : 26);
  const slipHeight = slips[0].offsetHeight;
  const rows = Math.ceil(Math.max(count, 1) / columns);
  const under = Math.max(0, ...$$('.line:not([hidden])', lines).map(card => card.offsetTop + card.offsetHeight + 24));
  const step = Math.max(0, Math.min(slipHeight - 3, (height - under - slipHeight - (columns === 1 ? 28 : 10)) / Math.max(1, rows - 1)));
  const owner = ownerAt(s);

  slips.forEach((slip, i) => {
    const line = lineOf(i, s);
    const here = arrival(i) <= s;
    const column = (i + Math.floor(i / columns)) % columns;
    let x = column * cell + (cell - slipWidth) / 2 + jitter(i, 1) * (columns === 1 ? 28 : 18);
    let y = height - slipHeight - 5 - Math.floor(i / columns) * step + jitter(i, 2) * 4;
    let turn = jitter(i, 3) * (columns === 1 ? 5 : 6);
    if (!here) { y -= 130; turn *= 4; }
    if (here && line) {
      const card = lineEl(line).offsetWidth ? lineEl(line) : main;
      x = card.offsetLeft + (card.offsetWidth - slipWidth) / 2;
      y = card.offsetTop + card.offsetHeight - slipHeight;
      turn = 0;
    }
    slip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(2)}deg)`;
    slip.style.width = slipWidth + 'px';
    slip.style.opacity = here && !line ? 1 : 0;
    slip.classList.toggle('folded', here && !!line);
    slip.classList.toggle('hot', night.old || !owner);
  });
}

/* ---------- the lines the slips fold into ---------- */
const narrow = () => matchMedia('(max-width: 860px)').matches;
const reveal = (node, block) => node.scrollIntoView({ block, behavior: calm.matches ? 'auto' : 'smooth' });
const main = lineEl('db');
const stamp = $('.stamp', main);
const claim = $('.claim', main);
const doubt = $('.doubt', main);
let stampedFor = null;

function pullButton(i) {
  const node = button(i === DISK ? 'These two aren’t the same' : 'Pull out', 'pull', () => pull(i));
  node.setAttribute('aria-label', `${node.textContent}: ${ALERTS[i].text}`);
  return node;
}

function renderLines(s) {
  const members = {};
  ALERTS.forEach((alert, i) => {
    const line = arrival(i) <= s && lineOf(i, s);
    if (line) (members[line] ||= []).push(i);
  });
  for (const card of $$('.line', lines)) {
    const list = members[card.dataset.line] || [];
    card.hidden = !list.length;
    if (!list.length) continue;
    write($('.count b', card), String(list.length));
    write($('.count span', card), list.length === 1 ? 'alert' : 'alerts');
    card.style.setProperty('--deck', `${Math.min(14, Math.round(list.length / 4))}px`);
    const toggle = $('.open', card);
    if (!toggle) continue;
    const isOpen = night.open === card.dataset.line;
    card.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', isOpen);
    write(toggle, isOpen ? 'Fold it back up' : list.length === 1 ? 'See it' : `See all ${list.length} inside`);
    $('.inside', card).hidden = !isOpen;
    if (isOpen) fillInside(card, list);
  }
  if (night.open && !members[night.open]) night.open = null;
  desk.classList.toggle('opened', !!night.open);
  desk.classList.toggle('folding', !night.old && s >= 240 && s < 300);
  renderMain(s, members.db || []);
  renderPulled(s);
}

function fillInside(card, list) {
  if (card.dataset.holds === list.join()) return;
  card.dataset.holds = list.join();
  const causal = card.dataset.line === 'db';
  const sorted = [...list].sort((a, b) => !!ALERTS[b].doubt - !!ALERTS[a].doubt || a - b);
  $('ol', card).replaceChildren(...sorted.map(i => {
    const { text, doubt } = ALERTS[i];
    const said = el('span', '', text);
    if (doubt) said.append(el('em', '', 'Least sure. ' + doubt));
    const row = el('li', doubt ? 'unsure' : '', el('time', '', clock(arrival(i))), said);
    if (causal) row.append(pullButton(i));
    return row;
  }));
}

function renderMain(s, list) {
  const owner = ownerAt(s);
  const mine = mineAt(s);
  const { fixedAt } = plan();
  const fixed = !!owner && s >= fixedAt;
  main.classList.toggle('hot', !owner);
  write(stamp, fixed ? `Fixed ${clock(fixedAt)}` : owner ? capital(has(owner)) + ' it' : 'Nobody has it');
  if (owner !== stampedFor) {
    stamp.classList.remove('stamped');
    if (owner) { void stamp.offsetWidth; stamp.classList.add('stamped'); }
    stampedFor = owner;
  }
  claim.hidden = mine || fixed;
  write($('button', claim), owner ? `Take it from ${owner}` : 'I’ve got it');
  const tries = $('.tries', main);
  tries.hidden = !mine || fixed || latest(s)?.id === 'rollback';
  for (const node of $$('button', tries)) node.disabled = night.tries.some(t => t.id === node.dataset.try);

  const last = latest(s);
  const note = fixed ? [fixedAt, 'Connections back to 40 of 500. Closed.']
    : last ? [last.at, `${last.who} ${TRIES[last.id].did}. ${TRIES[last.id].result}`]
      : owner === 'Priya' ? [360, 'Priya is reading the deploy list.'] : null;
  const line = $('.note', main);
  line.hidden = !note;
  if (note && line.dataset.holds !== note.join()) {
    line.dataset.holds = note.join();
    line.replaceChildren(el('time', '', clock(note[0])), note[1]);
  }

  const unsure = list.filter(i => ALERTS[i].doubt);
  doubt.hidden = !unsure.length || s < 300 || fixed || mine || night.open === 'db';
  if (doubt.dataset.holds !== unsure.join()) {
    doubt.dataset.holds = unsure.join();
    $('ul', doubt).replaceChildren(...unsure.map(i => el('li', '', el('span', '', ALERTS[i].text), pullButton(i))));
  }
}

function renderPulled(s) {
  for (const [i] of night.pulled) {
    const card = lineEl('x' + i);
    const took = night.took.get(i) <= s;
    const parked = night.parked.get(i) <= s;
    card.classList.toggle('hot', !took && !parked);
    write($('.meta', card), took ? `${capital(has(me()))} it.` : parked ? 'Waits till 9:00.' : 'Pulled out of the pile. Nobody has it yet.');
    $('[data-act="take"]', card).hidden = took;
    $('[data-act="park"]', card).hidden = parked || took;
  }
}

function pull(i) {
  stop();
  night.pulled.set(i, Math.floor(night.t));
  const card = $('#pulled').content.firstElementChild.cloneNode(true);
  card.dataset.line = 'x' + i;
  $('h2', card).textContent = ALERTS[i].text;
  for (const node of $$('[data-act]', card)) node.addEventListener('click', () => settle(i, node.dataset.act));
  lines.append(card);
  night.open = null;
  update();
  $('[data-act="take"]', card).focus({ preventScroll: true });
  reveal(card, 'nearest');
  announce('Pulled out. Nobody has it.');
}

function settle(i, act) {
  stop();
  night.took.delete(i);
  night.parked.delete(i);
  if (act === 'take') night.took.set(i, Math.floor(night.t));
  if (act === 'park') night.parked.set(i, Math.floor(night.t));
  if (act === 'back') {
    night.pulled.delete(i);
    lineEl('x' + i).remove();
  }
  update();
  (act === 'back' ? $('.open', main) : $('[data-act="back"]', lineEl('x' + i))).focus({ preventScroll: true });
  announce();
}

for (const toggle of $$('.open', lines)) {
  toggle.addEventListener('click', () => {
    stop();
    const key = toggle.closest('.line').dataset.line;
    night.open = night.open === key ? null : key;
    update();
    if (narrow() && night.open) reveal(lineEl(key), 'start');
  });
}
claim.addEventListener('submit', event => {
  event.preventDefault();
  stop();
  night.name = $('#who').value.trim();
  night.claimAt = Math.floor(night.t);
  update();
  $('.tries button:not(:disabled)', main)?.focus({ preventScroll: true });
  announce();
});
for (const node of $$('[data-try]', main)) {
  node.addEventListener('click', () => {
    const id = node.dataset.try;
    const last = night.tries[night.tries.length - 1];
    const at = Math.max(Math.floor(night.t), night.claimAt, last ? last.at + TRIES[last.id].minutes * 60 : 0);
    night.tries.push({ id, at });
    update();
    $('.open', main).focus({ preventScroll: true });
    play(Math.min(2460, at + TRIES[id].minutes * 60), 34);
  });
}

/* ---------- the three phones ---------- */
// name, job, when the old way wakes them
const PEOPLE = [['Priya', 'on call', 20], ['Sam', 'backup', 66], ['Jo', 'lead', 140]];
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>';
const BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6Zm-2.5 15a2.5 2.5 0 0 0 5 0Z"/></svg>';
const phones = PEOPLE.map(([name, job]) => {
  const glass = el('div', 'glass');
  const badge = el('b', 'badge');
  const state = el('span');
  const item = el('li', '', el('div', 'phone', glass, badge), el('p', 'who', name), el('p', 'state', state, el('span', 'job', job)));
  item.addEventListener('animationend', () => item.classList.remove('buzz'));
  $('#phones').append(item);
  return { item, glass, badge, state, buzzed: 0 };
});

function renderPhones(s, count) {
  phones.forEach((phone, n) => {
    const awake = night.old ? s >= PEOPLE[n][2] : n === 0 && s >= 180;
    let messages = [];
    if (night.old) messages = ALERTS.slice(Math.max(0, count - 5), count).map(a => a.text).reverse();
    else {
      messages = ['Checkout can’t reach its database. You’re on call.'];
      if (mineAt(s)) messages.unshift(`${capital(has(me()))} it. Go to sleep.`);
      else if (s >= plan().fixedAt) messages.unshift('Closed. Sleep.');
    }
    const holds = [awake, clock(s), ...(awake ? messages : [])].join('|');
    if (phone.glass.dataset.holds !== holds) {
      phone.glass.dataset.holds = holds;
      const asleep = el('div', 'zz');
      asleep.innerHTML = MOON + '<span>asleep</span>';
      const shown = awake ? messages.map((text, k) => el('p', night.old ? `msg raw${k ? '' : ' fresh'}` : 'msg', text)) : [asleep];
      phone.glass.replaceChildren(el('time', '', clock(s)), ...shown);
    }
    phone.item.classList.toggle('awake', awake);
    phone.item.classList.toggle('held', !night.old && !!ownerAt(s));
    phone.badge.hidden = !(night.old && awake);
    write(phone.badge, String(count));
    write(phone.state, !awake ? 'asleep' : night.old ? `${count} buzzes` : mineAt(s) ? 'stood down' : 'paged once');
    const buzzes = !awake ? 0 : night.old ? count : 1;
    if (buzzes > phone.buzzed && !calm.matches) phone.item.classList.add('buzz');
    phone.buzzed = buzzes;
  });
  const total = phones.reduce((sum, phone) => sum + phone.buzzed, 0);
  write($('#tally'), String(total));
  write($('#tallyWord'), night.old ? 'buzzes so far' : total === 1 ? 'page sent tonight' : 'pages sent tonight');
}

/* ---------- the time control ---------- */
const scrub = $('#scrub');
const stacks = {};
// One small strip for each alert, stacked at the moment it arrived.
const bars = ALERTS.map((alert, i) => {
  const bin = Math.round(toPosition(arrival(i)) / 14);
  const level = stacks[bin] = (stacks[bin] || 0) + 1;
  const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [name, value] of Object.entries({ x: bin * 14 - 5, y: 40 - level * 5.6, width: 10, height: 4 })) bar.setAttribute(name, value);
  $('#bars').append(bar);
  return bar;
});
for (const [s, kind = ''] of [[-120, 'first extra'], [0], [60, 'extra'], [120], [180, 'extra'], [240], [300, 'extra'], [360], [900, 'extra'], [1500, 'extra'], [2460, 'last']]) {
  const hour = el('li', kind, clock(s));
  hour.style.left = toPosition(s) / 10 + '%';
  $('#hours').append(hour);
}

function renderDial(s, said) {
  const position = toPosition(s);
  scrub.value = Math.round(position);
  scrub.setAttribute('aria-valuetext', `${clock(s)}. ${said}`);
  $('#needle').style.left = position / 10 + '%';
  write($('#needle span'), clock(s));
  const hot = night.old || !ownerAt(s);
  bars.forEach((bar, i) => {
    bar.classList.toggle('in', arrival(i) <= s);
    bar.classList.toggle('hot', hot);
  });
}

/* ---------- drawing and playing ---------- */
function render() {
  const s = night.t;
  const count = ALERTS.filter((alert, i) => arrival(i) <= s).length;
  const [said, sub] = headline(s, count);
  write($('#clock'), clock(s) + '.');
  write($('#said'), said);
  write($('#sub'), sub);
  $('#hush').hidden = count > 0;
  renderLines(s);
  placeSlips(s, count);
  renderPhones(s, count);
  renderDial(s, said);
}
const update = () => { render(); renderRecord(); };
const announce = text => write($('#live'), text || `${$('#clock').textContent} ${$('#said').textContent} ${$('#sub').textContent}`);
const setTime = s => { night.t = Math.min(2460, Math.max(-120, s)); render(); };

// Frames are only asked for while the night is actually playing.
let frame = 0;
const playButton = $('#play');
function play(until, speed = 62) {
  stop();
  if (calm.matches) { setTime(until); announce(); return; }
  let before;
  let position = toPosition(night.t);
  const end = toPosition(until);
  const step = now => {
    position = Math.min(end, position + Math.min(.1, (now - (before ?? now)) / 1000) * speed);
    before = now;
    setTime(position >= end ? until : toSeconds(position));
    if (position < end) frame = requestAnimationFrame(step);
    else { stop(); announce(); }
  };
  frame = requestAnimationFrame(step);
  playButton.classList.add('playing');
  playButton.setAttribute('aria-label', 'Pause');
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  playButton.classList.remove('playing');
  playButton.setAttribute('aria-label', 'Play the night');
}
playButton.addEventListener('click', () => {
  if (frame) return stop();
  night.open = null;
  if (night.t >= 2460) setTime(-30);
  play(2460);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); }).observe($('#night'));

scrub.addEventListener('input', () => { stop(); setTime(toSeconds(+scrub.value)); });
scrub.addEventListener('change', () => announce());
scrub.addEventListener('keydown', event => {
  const by = { ArrowLeft: -15, ArrowDown: -15, ArrowRight: 15, ArrowUp: 15, PageDown: -60, PageUp: 60, Home: -3000, End: 3000 }[event.key];
  if (!by) return;
  event.preventDefault();
  stop();
  setTime(Math.round(night.t) + by);
  announce();
});

for (const way of $$('.ways button')) {
  way.addEventListener('click', () => {
    const old = way.dataset.way === 'old';
    if (old === night.old) return;
    stop();
    night.old = old;
    night.open = null;
    for (const other of $$('.ways button')) other.setAttribute('aria-pressed', other === way);
    // Wind back a little so you can watch it happen.
    setTime(old ? 150 : 232);
    renderRecord();
    play(old ? 540 : Math.max(375, night.claimAt || 0), old ? 74 : 58);
  });
}

/* ---------- the morning after ---------- */
const TEAM = ['Priya', 'Sam', 'Jo', 'Ravi', 'Mei', 'Dee'];
const short = text => text.length > 34 ? text.slice(0, 32).trim() + '…' : text;
const pairs = rows => el('dl', '', ...rows.flatMap(([key, value]) => [el('dt', '', key), el('dd', '', value)]));
const entry = (time, who, what, yours) => el('li', yours ? 'yours' : '', el('time', '', time), el('b', '', who), el('span', '', what));
const CHAT = [['3:06', 'Sam', 'anyone else getting these?'], ['3:07', 'Jo', 'yeah. looking'], ['3:14', 'Sam', 'restarting checkout'],
  ['3:14', 'Jo', 'wait, I’m restarting checkout'], ['3:24', 'Jo', 'did someone roll back?'], ['3:25', 'Sam', 'not me'], ['3:41', 'Priya', 'i think it’s ok now?']];

function events() {
  const { list, fixedAt } = plan();
  const log = [
    [9, 'SignalStack', 'First alert: the orders database was using all 500 connections.'],
    [180, 'SignalStack', 'Paged Priya, who was on call. One page.'],
    [301, 'SignalStack', 'Folded the alerts into one line, with two small ones beside it.'],
  ];
  const add = (at, what) => log.push([at, me(), what, true]);
  if (night.claimAt === null || night.claimAt > 360) log.push([360, 'Priya', 'Took it.']);
  if (night.claimAt !== null) add(night.claimAt, night.claimAt > 360 ? 'Took it over from Priya.' : 'Took it.');
  for (const [i, at] of night.pulled) add(at, `Pulled “${short(ALERTS[i].text)}” out of the pile. Not the same thing.`);
  for (const [, at] of night.took) add(at, 'Took the one that was pulled out.');
  for (const [, at] of night.parked) add(at, 'Left the one that was pulled out for 9:00.');
  for (const a of list) {
    const did = (a.steppedIn ? 'stepped in and ' : '') + TRIES[a.id].did;
    log.push([a.at, a.who, `${capital(did)}. ${a.id === 'rollback' ? '' : TRIES[a.id].result}`, a.yours]);
  }
  log.push([fixedAt, 'SignalStack', 'Connections back to 40 of 500. Closed.']);
  return log.sort((a, b) => a[0] - b[0]);
}

function renderRecord() {
  const old = night.old;
  const touched = night.claimAt !== null || night.pulled.size > 0;
  write($('#recordHead'), old ? 'The morning after, without it.' : 'The morning after.');
  write($('#recordLead'), old ? 'A chat scroll. This is all anyone has to go on at nine.'
    : touched ? 'Your clicks are in it. Nobody has to remember anything at nine.'
      : 'Nobody has to remember anything at nine. You haven’t touched the night yet, so this is how Priya handled it. Claim it up there and your name goes here.');

  const up = old ? 3 : 1;
  $('#slept').replaceChildren(...TEAM.map((name, n) => {
    const person = el('li', n < up ? 'up' : '');
    person.innerHTML = n < up ? BELL : MOON;
    person.append(name, el('span', 'sr', n < up ? ' was woken' : ' slept'));
    return person;
  }));
  write($('#sleptLine'), old ? 'Three people woken. The other three next time.'
    : night.claimAt !== null ? `Priya was paged once. ${me()} took it. Nobody else was woken.` : 'Priya was woken. Five people slept.');

  const paper = $('#paper');
  if (old) {
    paper.replaceChildren(
      el('p', 'when', '#ops-chat, as found'),
      el('h3', '', 'Something was wrong with checkout.'),
      pairs([['Took it', 'Unclear'], ['Fixed by', 'Possibly a rollback'], ['Woken', 'Three people']]),
      el('ol', 'log', ...CHAT.map(line => entry(...line))),
    );
    return;
  }
  const { list, fixedAt } = plan();
  const owner = ownerAt(fixedAt - 1);
  const fix = list[list.length - 1];
  const waiting = ['search reindex', 'staging certificate'];
  for (const i of night.pulled.keys()) if (!night.took.has(i)) waiting.push(i === DISK ? 'disk on log-02' : short(ALERTS[i].text));
  paper.replaceChildren(
    el('p', 'when', `Written by itself, 3:00 to ${clock(fixedAt)}`),
    el('h3', '', 'Checkout could not reach the orders database.'),
    pairs([
      ['Took it', `${owner}, ${clock(mineAt(fixedAt - 1) ? night.claimAt : 360)}`],
      ['Fixed by', `${fix.who}, rolling back the 2:57 deploy`],
      ['Over at', `${clock(fixedAt)}, ${Math.round((fixedAt - 9) / 60)} minutes after the first alert`],
      ['Left for 9:00', waiting.join(', ')],
    ]),
    el('ol', 'log', ...events().map(([at, who, what, yours]) => entry(clock(at), who, what, yours))),
  );
}

/* ---------- this morning's queue ---------- */
// id, title, service, arrives by, since, rule, raw line, owner, snoozed until, first note
const morning = () => [
  ['search', 'Search reindex is still running', 'search-worker', 'log drain', '3:00', 'A job takes twice its usual time', 'search-reindex: batch 611/900 still running after 8h22m (usually 40m)', '', '', ['3:05', 'Held for the morning. Nobody paged.']],
  ['cert', 'Staging certificate expires in 6 days', 'edge', 'polling', '3:03', 'A certificate has under 7 days left', 'cert-watch: *.staging.example.com expires in 6 days (2027-01-02)', '', '', ['3:05', 'Held for the morning. Nobody paged.']],
  ['disk', 'Disk 91% full on log-02', 'log-02', 'webhook', '3:02', 'A disk is over 90%', ALERTS[DISK].text, '', '', ['3:02', 'Arrived with the database alerts.']],
  ['refunds', 'Payment webhooks still retrying', 'payments-api', 'webhook', '3:04', 'A retry is over an hour old', 'stripe: 212 events pending retry, oldest 6h08m', 'Sam', '', ['9:02', 'Sam took it.']],
  ['replica', 'Read replica is 40 seconds behind', 'reporting-db', 'polling', '8:47', 'Replica lag over 30 seconds', 'replica-2 lag=40.2s threshold=30s', 'Jo', '10:00', ['8:50', 'Jo snoozed it until 10:00.']],
  ['signin', 'Sign-in refresh errors on Android', 'mobile-api', 'log drain', '8:58', 'Errors rise on one app version', 'auth: refresh_token invalid_grant client=android/6.14.0 (x37 in 5m)', '', '', ['8:58', 'First seen.']],
].map(([id, title, service, via, since, rule, raw, owner, until, note]) => ({ id, title, service, via, since, rule, raw, owner, until, done: false, log: [note] }));

let items = morning();
const queue = { show: 'open', selected: 'search', minute: 12, before: null, snoozing: false };
const list = $('#list');
const panel = $('#panel');
const find = $('#find');
const open = item => !item.done && !item.until;
const SHOW = {
  open,
  nobody: item => open(item) && !item.owner,
  mine: item => !item.done && item.owner === me(),
  later: item => !item.done && !!item.until,
};
const shown = () => {
  const query = find.value.trim().toLowerCase();
  return items.filter(SHOW[queue.show]).filter(i => `${i.title} ${i.service} ${i.via} ${i.raw} ${i.owner}`.toLowerCase().includes(query));
};
const selected = () => shown().find(item => item.id === queue.selected) || shown()[0];
const rowFor = id => $(`[data-id="${id}"]`, list);
const said = text => { write($('#did span'), text); $('#undo').hidden = !queue.before; };

function renderQueue() {
  const visible = shown();
  const current = selected();
  queue.selected = current?.id ?? queue.selected;
  list.replaceChildren(...visible.map(item => {
    const holder = el('span', 'has', item.owner || 'Nobody');
    if (item.until) holder.append(el('small', '', `until ${item.until}`));
    const row = button(el('strong', '', item.title), `row${item.owner || item.until ? '' : ' hot'}`, () => choose(item.id, narrow()));
    row.append(el('span', 'src', `${item.service} · ${item.via} · since ${item.since}`), holder);
    row.dataset.id = item.id;
    row.setAttribute('aria-current', item === current);
    return el('li', '', row);
  }));
  renderEmpty(visible.length);
  renderPanel(current);
}

function choose(id, reveal) {
  queue.selected = id;
  queue.snoozing = false;
  renderQueue();
  rowFor(id).focus({ preventScroll: true });
  if (reveal) panel.scrollIntoView({ block: 'nearest' });
}

function renderEmpty(count) {
  const empty = $('#empty');
  empty.hidden = count > 0;
  if (count) return;
  const snoozed = items.filter(SHOW.later).length;
  const query = find.value.trim();
  const [head, text, action] = query
    ? [`Nothing matches “${query}”.`, 'Search looks at titles, services, names and the raw line.', 'Clear the search']
    : queue.show === 'open'
      ? ['Quiet. Go back to bed.', snoozed ? `${capital(words(snoozed))} snoozed. They will come back on their own.` : 'Nothing is waiting for anybody.', 'Start the morning again']
      : [{ nobody: 'Everything has a name on it.', mine: 'Nothing with your name on it.', later: 'Nothing is snoozed.' }[queue.show], '', 'Show all open'];
  write($('.empty-head', empty), head);
  write($('.empty-text', empty), text);
  write($('button', empty), action);
}

function show(name) {
  queue.show = name;
  queue.snoozing = false;
  for (const tab of $$('.tabs button')) tab.setAttribute('aria-pressed', tab.dataset.show === name);
  renderQueue();
}

function renderPanel(item) {
  panel.hidden = !item;
  if (!item) return;
  const acts = el('div', 'acts');
  if (item.owner !== me()) acts.append(button('I’ve got it', 'button', () => take(item)));
  const hand = el('select', '', new Option('Hand to…', ''), ...TEAM.filter(name => name !== item.owner).map(name => new Option(name)));
  hand.setAttribute('aria-label', 'Hand it to');
  hand.addEventListener('change', () => { if (hand.value) act(item, { owner: hand.value }, `Handed to ${hand.value}`); });
  acts.append(hand);
  if (item.until) acts.append(button('Wake it now', 'button line-button', () => act(item, { until: '' }, 'Back in the queue')));
  else {
    const snooze = button('Snooze until…', 'button line-button snooze', toggleSnooze);
    snooze.setAttribute('aria-expanded', queue.snoozing);
    acts.append(snooze);
  }
  acts.append(button('Done', 'plain', () => act(item, { done: true }, 'Closed it')));

  const until = time => act(item, { until: time, owner: item.owner || me() }, `Snoozed until ${time}`);
  const later = el('div', 'later', ...['10:00', '13:00', 'Monday 9:00'].map(time => button(time, '', () => until(time))));
  later.hidden = !queue.snoozing;

  panel.replaceChildren(
    el('h3', '', item.title),
    el('p', 'raw', item.raw),
    pairs([['Source', item.service], ['Arrives by', item.via], ['Rule', item.rule], ['Since', item.since], ['Owner', item.owner || 'Nobody yet']]),
    acts, later,
    el('ol', 'history', ...item.log.map(([time, what]) => el('li', '', el('time', '', time), what))),
  );
}

function toggleSnooze() {
  queue.snoozing = !queue.snoozing;
  renderPanel(selected());
  $(queue.snoozing ? '.later button' : '.snooze', panel)?.focus({ preventScroll: true });
}

// Every change goes through here, so every change is written down and can be undone.
function act(item, change, label) {
  queue.before = { item, was: { owner: item.owner, until: item.until, done: item.done, log: [...item.log] } };
  Object.assign(item, change);
  item.log.push([`9:${++queue.minute}`, `${me()}: ${label.toLowerCase()}.`]);
  queue.snoozing = false;
  said(`${label}: ${item.title}.`);
  renderQueue();
  ($('[aria-current="true"]', list) || $('#empty button')).focus({ preventScroll: true });
}
const take = item => act(item, { owner: me() }, 'Claimed');

$('#undo').addEventListener('click', () => {
  const { item, was } = queue.before;
  Object.assign(item, was);
  queue.selected = item.id;
  queue.before = null;
  said(`Put back: ${item.title}.`);
  renderQueue();
  rowFor(item.id)?.focus({ preventScroll: true });
});
$('#empty button').addEventListener('click', () => {
  if (find.value.trim()) { find.value = ''; renderQueue(); find.focus(); return; }
  if (queue.show === 'open') {
    items = morning();
    queue.before = null;
    said('Back to how the morning started.');
  }
  show('open');
  $('[data-id]', list)?.focus({ preventScroll: true });
});
for (const tab of $$('.tabs button')) tab.addEventListener('click', () => show(tab.dataset.show));
find.addEventListener('input', renderQueue);

function feed(on) {
  $('#stopped').hidden = on;
  $('.rows').classList.toggle('stale', !on);
  write($('#cut'), on ? 'Cut the feed' : 'Restore the feed');
}
$('#cut').addEventListener('click', () => feed(!$('#stopped').hidden));
$('#reconnect').addEventListener('click', () => { feed(true); $('#cut').focus(); });

let queueInView = false;
new IntersectionObserver(([entry]) => { queueInView = entry.isIntersecting; }, { rootMargin: '-35% 0px -35% 0px' }).observe($('#queue'));
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (!queueInView && !$('#queue').contains(document.activeElement)) return;
  if (event.target.matches('input, select, textarea')) {
    if (event.key === 'Escape') event.target.blur();
    return;
  }
  const visible = shown();
  const current = selected();
  if (event.key === 'j' || event.key === 'k') {
    const next = visible[visible.indexOf(current) + (event.key === 'j' ? 1 : -1)] || current;
    if (next) choose(next.id);
  } else if (event.key === 'c' && current) take(current);
  else if (event.key === 's' && current && !current.until) toggleSnooze();
  else if (event.key === '/') find.focus();
  else if (event.key === 'Escape' && queue.snoozing) toggleSnooze();
  else return;
  event.preventDefault();
});

/* ---------- asking for a trial ---------- */
const ask = $('#ask');
const sent = $('#sent');
const feeds = () => $$('input[name="feed"]:checked', ask).map(box => box.value);
const CHECKS = {
  email: [() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#email').value.trim()), 'We need an address we can write back to, like sam@yourcompany.com.'],
  team: [() => /^\d{1,3}$/.test($('#team').value.trim()) && +$('#team').value > 0, 'Type a number, like 6.'],
  feeds: [() => feeds().length > 0, 'Tick at least one. The closest is fine.'],
};
function check(id) {
  const [ok, message] = CHECKS[id];
  const good = ok();
  const wrong = $(`#${id}Wrong`);
  wrong.hidden = good;
  wrong.textContent = good ? '' : message;
  if (id !== 'feeds') {
    const input = $('#' + id);
    input.setAttribute('aria-invalid', !good);
    input.setAttribute('aria-describedby', id + 'Wrong');
  }
  return good;
}
ask.addEventListener('submit', event => {
  event.preventDefault();
  const bad = Object.keys(CHECKS).filter(id => !check(id));
  if (bad.length) return $(bad[0] === 'feeds' ? '#feeds input' : '#' + bad[0]).focus();
  const people = +$('#team').value;
  const where = $('input[name="host"]:checked', ask).value === 'cloud' ? 'in your cloud' : 'inside your own network';
  write($('p', sent), `A read-only copy for ${people} ${people === 1 ? 'person' : 'people'}, fed by ${feeds().join(' and ')}, running ${where}.`);
  ask.hidden = true;
  sent.hidden = false;
  sent.focus();
});
ask.addEventListener('input', event => {
  const id = event.target.name === 'feed' ? 'feeds' : event.target.id;
  if (CHECKS[id] && !$(`#${id}Wrong`).hidden) check(id);
});
$('#again').addEventListener('click', () => {
  sent.hidden = true;
  ask.hidden = false;
  $('#email').focus();
});

/* ---------- begin ---------- */
addEventListener('resize', render);
renderRecord();
renderQueue();
if (calm.matches) setTime(172);
else {
  setTime(140);
  setTimeout(() => play(176, 36), 300);
}
document.fonts.ready.then(render);
})();
