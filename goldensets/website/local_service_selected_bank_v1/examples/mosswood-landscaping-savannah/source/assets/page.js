const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]

/* ---- five plants that will live under an oak, and how much sun each one wants in a day ---- */
const PLANTS = [
  { id: 'fern', name: 'Shield fern', many: 'shield ferns', lo: .8, hi: 3.2, wants: '1 to 3 hours', size: 1.25, cost: 9, small: true, yes: 'It’ll fill in by the second spring.', dark: 'Even a fern wants more than that. Try cast-iron.', hot: 'It’d be crisp by June.' },
  { id: 'cast-iron', name: 'Cast-iron plant', many: 'cast-iron plants', lo: 0, hi: 2.6, wants: 'under 2½', size: 1.05, cost: 14, small: true, yes: 'It would grow in a closet.', dark: '', hot: 'Sun bleaches it yellow. Go deeper in.' },
  { id: 'azalea', name: 'Azalea', many: 'azaleas', lo: 2.9, hi: 5.6, wants: '3 to 5½', size: 1.6, cost: 28, yes: 'Enough to bloom, not enough to burn.', dark: 'It would live there for years and never bloom.', hot: 'Too much afternoon. The leaves go gray.' },
  { id: 'turks-cap', name: 'Turk’s cap', many: 'Turk’s caps', lo: 1.9, hi: 6.6, wants: '2 to 6½', size: 1.6, cost: 16, yes: 'Hummingbirds find it by August.', dark: 'All leaves, no flowers.', hot: 'It’d wilt every day at three.' },
  { id: 'palmetto', name: 'Dwarf palmetto', many: 'dwarf palmettos', lo: 1.4, hi: 11, wants: '1½ and up', size: 1.9, cost: 32, yes: 'Leave it alone for three years. It likes that.', dark: 'It would sulk. Give it an hour more.', hot: '' }
]
const planted = []                       // { x, z, kind }, exactly what stands on the ground
let hand = -1, hour = 9, view = 0, spot = null, bad = null, trowel = false

const inHalves = h => { const n = Math.round(h * 2), w = n >> 1, half = n % 2; return n < 1 ? 'Almost no sun' : n === 1 ? 'Half an hour of sun' : `${w}${half ? '½' : ''} ${n === 2 ? 'hour' : 'hours'} of sun` }
const clock = h => { const m = Math.round(h * 4) * 15, H = Math.floor(m / 60), M = m % 60; return m === 720 ? 'noon' : `${(H + 11) % 12 + 1}${M ? ':' + String(M).padStart(2, '0') : ''} ${H < 12 ? 'am' : 'pm'}` }
const sayList = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`

/* ---- the picture ---- */
const scene = $('#scene'), shade = $('#shade'), ground = $('#ground'), note = $('#note'), calm = matchMedia('(prefers-reduced-motion: reduce)')
let oak = null, ready = false, busy = false, last = 0, fit = [0, 0, 1], dots = 1, map = 0, plan = 0, want = [0, 2]
try { oak = openOak(shade) } catch (e) { console.warn(e) }
if (!oak) { shade.hidden = true; document.body.classList.add('still'); $('.say p').textContent = 'That bare circle isn’t dead. It’s dark. Pick a plant, then a spot, and we’ll say if it would live.' }
function measure() {
  const w = scene.clientWidth, h = scene.clientHeight, phone = innerWidth < 800; dots = Math.min(devicePixelRatio || 1, w > 1000 ? 1.5 : 2)
  const k = Math.max(w / PIC[0], h / (phone ? 1010 : 1152)); fit = [Math.min(0, Math.max(w - PIC[0] * k, w / 2 - (phone ? 800 : 768) * k)), -(PIC[1] * k - h) * (phone ? 1 : .5), k]
  if (!oak) { scene.style.backgroundSize = `${PIC[0] * k}px`; scene.style.backgroundPosition = `${fit[0]}px ${fit[1]}px` }
}
const toScreen = (x, z) => { const [a, b] = toPic(x, z); return [a * fit[2] + fit[0], b * fit[2] + fit[1]] }
function draw() {
  if (!ready) return
  const k = Math.max(0, Math.min(20, Math.round((hour - 8) * 2))), p = PLANTS[hand]
  const all = planted.map(q => ({ x: q.x, z: q.z, size: PLANTS[q.kind].size * (q.tiny ? .72 : 1), kind: q.kind, on: q.on })); if (bad) all.push({ x: bad.x, z: bad.z, size: PLANTS[bad.kind].size, kind: bad.kind, on: bad.on, bad: true })
  oak.draw({ w: Math.round(scene.clientWidth * dots), h: Math.round(scene.clientHeight * dots), fit: fit.map(v => v * dots), hour, map, plan, want, day: plan > map || hand >= 0 ? days[20] : days[k], aim: spot ? [spot.x, spot.z, p ? p.size * .42 : .45, 1] : [0, 0, 1, 0], plants: all })
}
let runs = 0                             // the hour the day is running toward, or 0
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; let more = false
  const ease = (v, to, k) => { const n = v + (to - v) * (1 - Math.exp(-dt * k)); if (Math.abs(n - to) < .004) return to; more = true; return n }
  map = ease(map, hand < 0 && view ? 1 : 0, 7); plan = ease(plan, hand >= 0 ? 1 : 0, 7)
  for (const q of planted) q.on = ease(q.on, 1, 9); if (bad) bad.on = ease(bad.on, 1, 9)
  if (runs) { hour = Math.min(runs, hour + dt * 1.15); if (hour >= runs) stop(); else more = true; showHour() }
  draw(); if (more) requestAnimationFrame(tick); else busy = false
}
function go() {
  if (calm.matches) { map = hand < 0 && view ? 1 : 0; plan = hand >= 0 ? 1 : 0; planted.forEach(q => { q.on = 1 }); if (bad) bad.on = 1; return draw() }
  if (!busy && ready) { busy = true; last = performance.now(); requestAnimationFrame(tick) }
}

/* ---- the sun ---- */
const sun = $('#sun'), when = $('#clock')
function showHour() {
  sun.value = hour; const f = (hour - 8) / 10; when.textContent = clock(hour); when.style.left = `calc(23px + (100% - 46px) * ${f})`; sun.setAttribute('aria-valuetext', clock(hour))
  $$('.arc p span').forEach((s, i) => { s.style.opacity = Math.abs(i / 5 - f) < (innerWidth < 800 ? .15 : .07) ? 0 : 1 })
}
function stop() { runs = 0; $('#run').textContent = 'Run the day' }
sun.addEventListener('input', () => { stop(); hour = +sun.value; showHour(); go() })
$('#run').addEventListener('click', () => {
  if (runs) return stop()
  if (calm.matches) { hour = hour >= 18 ? 8 : Math.min(18, Math.floor(hour) + 1); showHour(); return go() }   // without motion the day goes an hour a press
  if (hour > 17.9) hour = 8; runs = 18; $('#run').textContent = 'Stop'; go()
})

/* ---- words beside the spot you touched ---- */
function tell(html, small) {
  note.hidden = false; note.className = 'note' + (small ? ' small' : ''); note.innerHTML = html
  const [x, y] = toScreen(spot.x, spot.z), w = note.offsetWidth, h = note.offsetHeight, W = scene.clientWidth, H = scene.clientHeight, r = small ? 30 : hand < 0 ? 34 : 16 + PLANTS[hand].size * .5 * CAM.f / spot.z * fit[2]
  let left = x + r + w < W - 12 ? x + r : x - r - w; if (left < 12) left = Math.max(12, Math.min(W - w - 12, x - w / 2))
  const beside = left > x || left + w < x, floor = H - h - ($('#key').hidden ? 12 : 64); note.style.left = left + 'px'; note.style.top = Math.max(150, Math.min(floor, beside ? y - h / 2 : y - h - 46)) + 'px'
}
const quiet = () => { note.hidden = true; bad = null; trowel = false }
const near = (x, z) => Math.hypot(x - TREE.x, (z - TREE.z) * 1.1)
function touch() {   // a tap or Enter on the ground
  quiet(); const { x, z } = spot, h = hoursAt(x, z), p = PLANTS[hand], who = planted.findIndex(q => Math.hypot(q.x - x, q.z - z) < .62)
  if (near(x, z) < 1.75) return tell('<b>That’s the tree.</b>Nothing goes within an arm’s length of the trunk. It has to breathe.')
  if (who >= 0) { const q = PLANTS[planted[who].kind]; tell(`<b>${q.name}. ${inHalves(h)}.</b>${p ? 'Give the next one more room. ' : ''}<button type="button" data-do="lift" data-n="${who}">Dig it up</button>`); return }
  if (!p) { const fits = PLANTS.filter(q => h >= q.lo && h <= q.hi).map(q => q.name.replace(/^(Shield|Cast|Dwarf|Azalea)/, s => s.toLowerCase())); return tell(`<b>${inHalves(h)} a day.</b>${fits.length ? `Good for ${sayList(fits)}.` : 'Too much for shade plants. Roses, maybe.'}`) }
  if (h < p.lo || h > p.hi) { bad = { x, z, kind: hand, on: 0 }; tell(`<b>No. ${inHalves(h)}.</b>${h < p.lo ? p.dark : p.hot}`); return go() }
  if (near(x, z) < 4) {
    trowel = p.small
    return tell(`<b>Stop. Not with a spade.</b>These roots feed the whole tree. ${p.small ? 'With a trowel, in a pocket between them, and only as deep as your middle finger.' : `${p.name} comes in a bigger pot than they’ll let you bury. Go farther out.`}${p.small ? '<br><button type="button" data-do="trowel">Use a trowel</button>' : ''}`)
  }
  put(h)
}
function put(h, tiny) {
  if (planted.length >= 22) return tell('<b>That’s plenty.</b>Leave some ground for the leaves to fall on.')
  const p = PLANTS[hand]; planted.push({ x: spot.x, z: spot.z, kind: hand, on: 0, tiny }); tell(`<b>Yes. ${inHalves(h)}.</b>${p.yes}`); lists(); go()
}
note.addEventListener('click', e => {
  const d = e.target.dataset; if (d.do === 'trowel') { quiet(); put(hoursAt(spot.x, spot.z), true) } else if (d.do === 'lift') { planted.splice(+d.n, 1); quiet(); lists(); go() } else return
  ground.focus({ preventScroll: true })
})
function place(e) { const b = scene.getBoundingClientRect(), [x, z] = toLand((e.clientX - b.left - fit[0]) / fit[2], (e.clientY - b.top - fit[1]) / fit[2]); return (e.clientY - b.top - fit[1]) / fit[2] < 530 ? null : { x, z } }
let down = null
ground.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || (!note.hidden && !note.classList.contains('small') && spot && Math.hypot(e.clientX - down?.x, e.clientY - down?.y) < 40)) return
  if (hand < 0 && !view) return
  const at = place(e); bad = null; spot = at; if (at && near(at.x, at.z) > 1.75) tell(inHalves(hoursAt(at.x, at.z)), true); else quiet(); go()
})
ground.addEventListener('pointerleave', () => { if (note.classList.contains('small')) { note.hidden = true; spot = null; go() } })
ground.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY } })
ground.addEventListener('click', e => { const at = place(e); if (!at) { spot = null; quiet(); return go() } spot = at; touch(); go() })
ground.addEventListener('keydown', e => {
  const by = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, .5], ArrowDown: [0, -.5] }[e.key]
  if (by) { e.preventDefault(); bad = null; spot = spot ? { x: Math.max(-9, Math.min(9, spot.x + by[0])), z: Math.max(4.6, Math.min(22, spot.z + by[1])) } : { x: -2, z: 7 }; tell(near(spot.x, spot.z) < 1.75 ? 'The trunk' : inHalves(hoursAt(spot.x, spot.z)), true); go() }
  else if ((e.key === 'Enter' || e.key === ' ') && spot) { e.preventDefault(); const yes = trowel && !note.hidden; if (yes) { quiet(); put(hoursAt(spot.x, spot.z), true) } else touch(); go() }
})
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!note.hidden) { quiet(); spot = null } else hold(-1); go() })

/* ---- the tray ---- */
$('#plants').insertAdjacentHTML('beforeend', PLANTS.map((p, i) => `<label><input type="radio" name="plant" value="${i}"><img src="assets/${p.id}.webp" alt="" width="200" height="200"><b>${p.name}</b><small>${p.wants}</small></label>`).join(''))
function hold(i) { hand = i; if (i >= 0) want = [PLANTS[i].lo, PLANTS[i].hi]; $$('#plants input').forEach((r, k) => { r.checked = k === i }); $('#key').hidden = i >= 0 || !view; quiet(); spot = null; go() }
$('#plants').addEventListener('click', e => { if (e.target.matches('input') && +e.target.value === hand && e.detail) hold(-1) })   // tap it again to put it down
$('#plants').addEventListener('change', e => { const i = +e.target.value; setTimeout(() => hold(i)) })
$('#view').addEventListener('change', e => { view = +e.target.value; hold(-1); if (view && hour < 17.9 && !calm.matches && !runs) $('#run').click(); else if (view && calm.matches) { hour = 18; showHour(); go() } })

/* ---- the list ---- */
function lists() {
  const n = planted.length, by = PLANTS.map((p, i) => planted.filter(q => q.kind === i).length), sum = by.reduce((s, c, i) => s + c * PLANTS[i].cost, 0)
  $('#count').textContent = n ? `${n} ${n === 1 ? 'plant' : 'plants'} on your list` : 'Your list is empty'
  $('#mine').innerHTML = n ? `<ul>${PLANTS.map((p, i) => by[i] ? `<li><img src="assets/${p.id}.webp" alt="" width="200" height="200"><b>${p.name}</b><span>${by[i]} at $${p.cost}</span><div class="step"><button type="button" data-less="${i}" aria-label="Take out one ${p.name}">−</button></div></li>` : '').join('')}</ul><p class="sum">$${sum} in plants.</p><p>Planting is $65 an hour, and ${n < 8 ? 'this is a morning' : 'this is a day'}. We’d bring them between November and February.</p>` : '<p>Nothing yet. That’s fine, Callum can work it out standing there. Or go back <a href="#top">under the tree</a> and try a fern.</p>'
  salt()
}
$('#mine').addEventListener('click', e => { const i = e.target.dataset.less; if (i === undefined) return; planted.splice(planted.findLastIndex(q => q.kind === +i), 1); lists(); go(); ($(`[data-less="${i}"]`) || $('#mine a') || $('#mine button'))?.focus({ preventScroll: true }) })
function salt() { const by = $('#where').value === 'Tybee Island'; $('#salt').textContent = !by ? '' : planted.some(q => q.kind === 2) ? 'Salt burns azaleas out there. We’d bring Turk’s cap in their place.' : 'We’ll pick for salt.' }
$('#where').addEventListener('change', salt)
const form = $('form'), sent = $('.sent')
const need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We’ll need a number to call.' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
form.addEventListener('submit', e => {
  e.preventDefault(); const wrong = Object.keys(need).filter(n => !check(n)); if (wrong.length) return form[wrong[0]].focus()
  const n = planted.length; $('h3', sent).textContent = `Thanks, ${form.who.value.trim().split(' ')[0]}.`
  $('p', sent).textContent = `Callum would call ${form.phone.value.trim()} and pick a clear morning to stand under it${n ? `, with your list of ${n}` : ''}. ${form.hug.value === 'one' ? 'It’s young. Good time to start.' : form.hug.value === 'two' ? 'A two-person oak is about a hundred years old.' : 'Three or more? Please don’t let anyone park under it until then.'}`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })

measure(); showHour(); lists()
if (oak) oak.load(PICTURES).then(() => { ready = true; draw(); if (!calm.matches && scrollY < 200) { runs = 11; go() } })   // two hours go by as you arrive
let slow; addEventListener('resize', () => { clearTimeout(slow); slow = setTimeout(() => { measure(); note.hidden = true; spot = null; go() }, 100) })
