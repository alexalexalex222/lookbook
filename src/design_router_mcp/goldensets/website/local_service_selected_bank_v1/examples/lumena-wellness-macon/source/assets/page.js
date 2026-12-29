const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]

/* ---- the seven tubes. Cap colors are the lab's own code: lavender keeps cells whole, the others get spun ---- */
const LAVENDER = [.42, .33, .62], GOLD = [.80, .50, .06], RED = [.55, .03, .05], GREEN = [.05, .36, .20]
const TUBES = [
  { id: 'count', name: 'Blood count', say: 'blood count', cap: LAVENDER, tells: 'Counts your red cells, white cells and platelets. Short of red cells means less oxygen everywhere, and stairs that got longer.', not: 'It won’t say why they’re low. That’s the iron and B12 tubes.' },
  { id: 'iron', name: 'Iron', say: 'iron', cap: GOLD, spin: true, tells: 'How much iron you have put away. The cupboard can be empty for months before your blood count notices.', not: 'It reads too high when you have a cold, so we wait until you’re well.' },
  { id: 'thyroid', name: 'Thyroid', say: 'thyroid', cap: RED, spin: true, tells: 'A gland in your neck that sets the pace for everything. Slow: tired, cold, heavier, hair thinning. Fast: shaky, hot, awake.', not: 'One odd number isn’t an answer. We repeat it before anybody takes a pill.' },
  { id: 'sugar', name: 'Sugar', say: 'three-month sugar', cap: LAVENDER, tells: 'Red cells live about three months and pick up sugar the whole time. A good breakfast this morning won’t fool it.', not: 'It can read wrong if you’re anemic, so we look at your blood count, too.' },
  { id: 'd', name: 'Vitamin D', say: 'vitamin D', cap: GOLD, spin: true, tells: 'Mostly about bones. Plenty of people run a little low by February, even in Georgia.', not: 'It won’t explain a tired year. If it’s low, the fix is a tablet that costs pennies.' },
  { id: 'b12', name: 'B12', say: 'B12', cap: RED, spin: true, tells: 'Nerves and blood both need it. It comes from meat, eggs and milk, so vegans run low. So do people on metformin.', not: 'Near the edge, the number is a poor judge. Tingling feet are a better one.' },
  { id: 'liver', name: 'Liver, kidneys', say: 'liver and kidneys', cap: GREEN, spin: true, tells: 'The two that clear up after everything you swallow, plus your salts. We don’t start weight medicine without it.', not: 'A normal result isn’t a clean slate. A liver can be unhappy and quiet.' }
]
// words, short words, tubes that could explain it, what we'd add, and the tube that note argues against
const FEELINGS = [
  ['Tired all the time', 'tired', 'count iron thyroid sugar liver', 'Not vitamin D. Low D makes bones ache more than it makes people tired.', 'd'],
  ['Cold hands and feet', 'cold hands', 'count iron thyroid', 'Not sugar. Cold hands are hardly ever that.', 'sugar'],
  ['Hair coming out', 'hair coming out', 'iron thyroid', 'Not biotin, whatever the ad says. Stop taking it two days before, too. It can fool the thyroid test.'],
  ['Weight won’t move', 'weight', 'thyroid sugar liver', 'No vitamin makes weight come off, so we don’t go looking for one.'],
  ['Thirsty, up at night', 'thirsty', 'sugar liver', 'Come this week, not next month. High sugar doesn’t wait well.'],
  ['Tingling feet', 'tingling feet', 'b12 sugar', 'Take metformin, or something for acid? Tell us. Both can run B12 down.'],
  ['Winded on the stairs', 'winded', 'count iron', 'If it started this week, skip us and see a doctor today.'],
  ['Sore bones', 'sore bones', 'd liver', 'This is what vitamin D is for. A tablet does it, not a drip.'],
  ['Low for weeks', 'low', 'thyroid b12', 'Blood can rule a few things out. It can’t see a hard year, so we’ll ask. If it ever feels like too much, call or text 988.'],
  ['Heavy periods', 'heavy periods', 'count iron', 'Iron leaves with the blood. Your gynecologist should hear about this, too.'],
  ['I just want a drip', 'a drip', '', ''],
  ['Chest pain', 'chest pain', '', '']
]
const DRIP = 10, CHEST = 11, NUM = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'All seven'], SPOONS = ['', 'under a teaspoon', 'about a teaspoon and a half', 'about two and a half teaspoons', 'about a tablespoon', 'about four teaspoons', 'about five teaspoons', 'just under two tablespoons']

const chosen = []        // feelings, in the order you picked them
let held = -1, alarm = false
const wanted = () => TUBES.filter(t => chosen.some(f => FEELINGS[f][2].split(' ').includes(t.id)))
const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`
const capital = s => s[0].toUpperCase() + s.slice(1)

/* ---- the rack ---- */
const stage = $('#stage'), glass = $('#glass'), slots = $('#tubes'), words = $('#words'), calm = matchMedia('(prefers-reduced-motion: reduce)')
const FULL = 8.3, EMPTY = -2
const now = TUBES.map(t => ({ cap: t.cap, level: EMPTY, split: 4.2, settled: 0, there: 1, lift: 0, tip: 0, water: 0, swing: 0, roll: 0, spun: false, off: false }))
let rack = null, place, running = false, last = 0, lean = 0, ready = false
try { rack = openRack(glass, TUBES.map(t => t.name)) } catch (e) { console.warn(e) }
if (!rack) { glass.hidden = true; stage.classList.add('plain') }   // no 3D: the buttons draw themselves

function measure() {
  const w = stage.clientWidth, h = stage.clientHeight, small = innerWidth < 1100, dots = 2
  const bench = small ? h - 50 : h * .668, unit = Math.min(small ? w / 24.6 : w * .0265, (bench - (small ? 6 : 66)) / 16.1), step = Math.max(unit * 3.12, small ? 45 : 0)
  const mid = small ? w / 2 : w - Math.max(20, Math.min(64, w * .04)) - unit * 2 - step * 3
  place = { w, h, small, dots, bench, unit, step, first: mid - step * 3, foot: bench - unit * 1.42 }
  const left = place.first - unit * 1.7, right = place.first + step * 6 + unit * 1.7
  words.style.cssText = small ? '' : `left:${left}px;width:${right - left}px;top:${bench + 54}px`
  $$('button', slots).forEach((b, i) => { const half = Math.max(22.5, Math.min(step / 2, unit * 1.6)); b.style.cssText = `--cap:${b.style.getPropertyValue('--cap')};left:${place.first + step * i - half}px;width:${half * 2}px;top:${place.foot - unit * 12.7}px;height:${bench - place.foot + unit * 12.7}px` })
}
function draw() {
  if (!ready) return
  const { w, h, dots: d, bench, unit, step, first, foot } = place
  const tubes = now.map((t, i) => {
    const R = unit * (1 + .10 * t.lift), x = first + step * i, py = foot - 6 * unit - t.lift * unit * 1.5   // tipped about its middle
    return { ...t, x: (x - Math.sin(t.tip) * 6 * R) * d, y: (py + Math.cos(t.tip) * 6 * R) * d, home: x * d, R: R * d, R0: unit * d, off: t.lift > .5 }
  })
  rack.draw({ w: Math.round(w * d), h: Math.round(h * d), bench: bench * d, unit: unit * d, rack: [(first - unit * 1.7) * d, (first + step * 6 + unit * 1.7) * d, foot * d], tubes, held: held >= 0 ? held : now.reduce((b, t, i) => t.lift > .02 ? i : b, -1) })
}
function aim(i) {
  const need = wanted().includes(TUBES[i]), any = chosen.length > 0
  return { level: !alarm && (need || (!any && held === i)) ? FULL : EMPTY, there: alarm || (any && !need && held !== i) ? 0 : 1, lift: held === i ? 1 : 0, tip: held === i ? lean : 0, settled: now[i].spun ? 1 : 0 }
}
function tick(t) {
  const dt = Math.min(.04, (t - last) / 1000 || .016); last = t; let busy = false
  now.forEach((s, i) => {
    const a = aim(i), ease = k => 1 - Math.exp(-dt * k)
    if (s.level !== a.level) { busy = true; const v = (a.level > s.level ? 11 : 17) * dt; s.level = Math.abs(a.level - s.level) < v ? a.level : s.level + Math.sign(a.level - s.level) * v }
    for (const [k, speed] of [['there', 7], ['lift', 9], ['tip', 11], ['settled', 3]]) { if (Math.abs(a[k] - s[k]) > .002) { s[k] += (a[k] - s[k]) * ease(speed); busy = true } else s[k] = a[k] }
    s.swing += ((s.tip - s.water) * 95 - s.swing * 5) * dt; s.water += s.swing * dt
    if (Math.abs(s.swing) > .01 || Math.abs(s.tip - s.water) > .002) busy = true; else { s.water = s.tip; s.swing = 0 }
    if (s.roll > 0) { s.roll = Math.max(0, s.roll - dt * 26 * Math.min(1, .12 + s.roll / 9)); busy = true }
  })
  draw(); if (busy) requestAnimationFrame(tick); else running = false
}
function go() {
  if (calm.matches) { now.forEach((s, i) => Object.assign(s, aim(i), { roll: 0, swing: 0 }, { water: aim(i).tip })); return draw() }
  if (!running && ready) { running = true; last = performance.now(); requestAnimationFrame(tick) }
}

/* ---- what the bench says ---- */
function speak() {
  const need = wanted(), n = need.length, spoons = SPOONS[n], tube = TUBES[held], full = held >= 0 && aim(held).level === FULL
  alarm = chosen.includes(CHEST)
  let html, short
  if (alarm) { html = `<h2>Stop reading. Call 911.</h2><p>Chest pain isn’t a wellness question, and nothing in this rack will answer it in time.</p><a class="call" href="tel:911">Call 911</a>`; short = '<a href="tel:911">Chest pain? Call 911 now.</a>' }
  else if (tube) {
    const spun = now[held].spun
    html = `<h2>${tube.name === 'Sugar' ? 'Three-month sugar' : tube.name}</h2><div class="two"><p>${tube.tells}</p><p>${tube.not}</p></div>` +
      (chosen.length && !need.includes(tube) ? '<p class="no">We’d leave this one empty for what you’ve told us.</p>' : spun ? '<p class="no">The yellow part is what gets tested. The gel keeps the red out of it.</p>' : full && !tube.spin ? '<p class="no">This one isn’t spun. The lab needs the cells whole.</p>' : '') +
      `${rack ? '<button type="button" class="text" data-do="tip">Tip it</button>' : ''}${rack && full && tube.spin && !spun ? '<button type="button" class="text" data-do="spin">Spin it</button>' : ''}<button type="button" class="text" data-do="back">Put it back</button>`
    short = `${tube.name}. ${tube.tells.split('. ')[0]}.`
  } else if (!chosen.length) { html = '<h2>Seven tubes, all empty.</h2><p>Pick what sounds like you. Or pick up a tube and tip it to the light.</p>'; short = 'Seven tubes, all empty.' }
  else if (!n) { html = '<h2>None of them.</h2><div class="two"><p>If you aren’t short of anything, most of a vitamin drip is in the toilet by dinner.</p><p>We do give drips, when you can’t keep food down or a tablet won’t go in.</p></div>'; short = 'None of them. Save your $180.' }
  else {
    const f = [...chosen].reverse().find(f => f === DRIP || !need.some(t => t.id === FEELINGS[f][4])), note = f === undefined ? 'Anything more would be us selling you something.' : f === DRIP ? 'And hold off on the drip. If one of these is low, a tablet usually does it.' : FEELINGS[f][3]
    html = `<h2>${n === 7 ? 'All seven.' : `${NUM[n]}. Leave ${NUM[7 - n].toLowerCase()} empty.`}</h2><div class="two"><p>${capital(list(need.map(t => t.say)))}. That’s ${spoons} of blood.</p><p>${note}</p></div>`
    short = `${NUM[n]}: ${list(need.map(t => t.say))}.`
  }
  words.innerHTML = html; $('#short').innerHTML = short
  $$('button', slots).forEach((b, i) => { b.setAttribute('aria-pressed', i === held); b.dataset.full = aim(i).level === FULL; b.dataset.dim = !aim(i).there; b.setAttribute('aria-label', `${TUBES[i].name}. ${aim(i).level === FULL ? 'Full' : 'Empty'}.`) })
  const said = chosen.filter(f => f < DRIP).map(f => FEELINGS[f][1])
  $('#told').textContent = alarm ? 'You said chest pain. Please call 911, not us.' : said.length ? `You told us: ${list(said)}. We’d fill ${NUM[n].toLowerCase()} ${n === 1 ? 'tube' : 'tubes'}.` : ''
}
const update = () => { speak(); go() }

$('.feel div').innerHTML = FEELINGS.map((f, i) => `<label><input type="checkbox" value="${i}"><svg viewBox="0 0 15 21" aria-hidden="true"><path d="M7.5 1.5C10 6 13.6 9.3 13.6 13.7a6.1 6.1 0 01-12.2 0C1.4 9.3 5 6 7.5 1.5z"/></svg><span>${f[0]}</span></label>`).join('')
$('.feel').addEventListener('change', e => {
  const f = +e.target.value, i = chosen.indexOf(f); i < 0 ? chosen.push(f) : chosen.splice(i, 1)
  held = -1; lean = 0; now.forEach(s => { s.spun = false }); update()
})

/* ---- picking one up ---- */
TUBES.forEach((t, i) => slots.insertAdjacentHTML('beforeend', `<button type="button" tabindex="${i ? -1 : 0}" style="--cap:${['#9a83c4', '#dfa92c', '#b8202f', '#1f7f56'][[LAVENDER, GOLD, RED, GREEN].indexOf(t.cap)]}"><span>${t.name}</span></button>`))
const tubes = $$('button', slots)
function pick(i) { held = held === i ? -1 : i; lean = held < 0 ? 0 : -.17; if (alarm) held = -1; update() }
let drag = null
slots.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) drag = { i: tubes.indexOf(b), x: e.clientX, from: held === tubes.indexOf(b) ? lean : 0, moved: false } })
addEventListener('pointermove', e => {
  if (!drag || alarm) return
  const dx = e.clientX - drag.x; if (!drag.moved && Math.abs(dx) < 7) return
  if (!drag.moved) { drag.moved = true; if (held !== drag.i) { held = drag.i; lean = 0; speak() } }
  lean = Math.max(-1.3, Math.min(1.3, drag.from + dx / 130)); go()
})
let skip = false
const drop = () => { if (drag?.moved) { skip = true; setTimeout(() => { skip = false }, 60); lean = Math.sign(lean || -1) * Math.min(.17, Math.abs(lean)); go() } drag = null }
addEventListener('pointerup', drop); addEventListener('pointercancel', drop)
slots.addEventListener('click', e => { const i = tubes.indexOf(e.target.closest('button')); if (i < 0 || skip) return; tubes.forEach((b, k) => { b.tabIndex = k === i ? 0 : -1 }); pick(i) })
slots.addEventListener('keydown', e => {
  const i = tubes.indexOf(document.activeElement), n = i + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] || 0); if (n === i || n < 0 || n > 6) return
  e.preventDefault(); tubes[i].tabIndex = -1; tubes[n].tabIndex = 0; tubes[n].focus(); if (held !== n) pick(n)
})
addEventListener('keydown', e => { if (e.key === 'Escape' && held >= 0) pick(held) })
let back
words.addEventListener('click', e => {
  const what = e.target.dataset.do; if (!what) return
  if (what === 'back') { const i = held; pick(held); return tubes[i].focus({ preventScroll: true }) }
  if (what === 'tip') { clearTimeout(back); lean = lean > 0 ? -.95 : .95; go(); back = setTimeout(() => { if (held >= 0) { lean = Math.sign(lean) * .17; go() } }, 1500); return }
  now[held].spun = true; now[held].roll = Math.PI * 12; speak(); go(); $('[data-do=tip]', words).focus({ preventScroll: true })
})

/* ---- asking for an hour ---- */
const form = $('form'), sent = $('.sent')
const need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We’ll need a number for the results call.' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
$('#faint').addEventListener('change', e => { $('#kind').textContent = e.target.checked ? 'Good to know. You’ll be lying down, and nobody will mention it.' : '' })
form.addEventListener('submit', e => {
  e.preventDefault(); const bad = Object.keys(need).filter(n => !check(n)); if (bad.length) return form[bad[0]].focus()
  const n = wanted().length
  $('h2', sent).textContent = `Thanks, ${form.who.value.trim().split(' ')[0]}.`; $('p', sent).textContent = `We’d call ${form.phone.value.trim()} to set an hour ${form.when.value}${n ? `, with ${NUM[n].toLowerCase()} ${n === 1 ? 'tube' : 'tubes'} ready` : ''}${$('#faint').checked ? ' and the couch made up' : ''}. Eat breakfast.`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })

measure(); speak()
if (rack) rack.load(WINDOW).then(() => { ready = true; go() })
let slow; addEventListener('resize', () => { clearTimeout(slow); slow = setTimeout(() => { measure(); go() }, 100) })
