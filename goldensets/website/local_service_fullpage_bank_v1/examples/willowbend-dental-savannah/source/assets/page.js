const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)')
const box = $('.mouth'), canvas = $('#view'), say = $('#say'), main = $('#main'), hold = $('#hold'), mouth = openMouth(canvas), pose = mouth && mouth.pose, pct = v => Math.round(v * 100)
const FIRST = mouth ? $('p', say).textContent : 'The pink is plaque. Go around with us, eight places, two minutes, with your own brush.'
if (!mouth) { document.documentElement.classList.add('flat'); $('p', say).textContent = FIRST }
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/* ---- how the mouth sits in the window: wide windows show it huge, tall ones open it wider ---- */
const VIEWS = {
  front: { yaw: 0, pitch: 0, w: 72, h: 50, z: 16, x: 0 }, right: { yaw: 52, pitch: 3, w: 74, h: 58, x: 4, z: 6 }, left: { yaw: -52, pitch: 3, w: 74, h: 58, x: -4, z: 6 },
  topin: { yaw: 180, pitch: -46, w: 74, h: 56, low: 95, open: 0, top: 0, x: 0, y: 5, z: 9 }, lowin: { yaw: 180, pitch: 46, w: 74, h: 56, up: 95, open: 0, top: 0, x: 0, y: -5, z: 9 }
}
let view = 'front', from = null, goal = null, turnT = 1, state = 'start'
function fit(v) {
  const as = canvas.clientWidth / canvas.clientHeight, T = Math.tan(13 * Math.PI / 180), H = Math.max(v.h, v.w / as), gap = Math.min(33, H / 2 - 13), deg = Math.asin(Math.max(6, gap) / 84) * 180 / Math.PI
  return { yaw: v.yaw, pitch: v.pitch, dist: H / (2 * T), x: v.x || 0, y: v.y || 0, z: v.z, top: v.top ?? deg * .92, open: v.open ?? deg, up: v.up || 0, low: v.low || 0, fwd: 0, sx: 0, sy: v.sy || 0 }
}
function turnTo(v, name) { if (!mouth) return; view = name || view; goal = fit(v); from = { ...pose }; let d = goal.yaw - from.yaw; d = (d % 360 + 540) % 360 - 180; from.yaw = goal.yaw - d; turnT = calm.matches ? 1 : 0; if (calm.matches) Object.assign(pose, goal); for (const b of $$('.turn button')) b.setAttribute('aria-pressed', b.dataset.view === name); wake() }

/* ---- the brushing: by hand, or by itself while a button is held or the guide is running ---- */
let hand = null, auto = null, dirty = true, raf = 0, last = 0, seconds = 0, beat = 0, seen = true, shown = ''
const QUAD = { topleft: 0, topright: 7, lowleft: 14, lowright: 21 }
function along(base, inside, k) {                                 // k 0..1: three times along, and on the inside the last one is over the tops
  const passes = inside ? [.2, .5, .97] : [.18, .4, .66], p = Math.min(passes.length - 1, Math.floor(k * passes.length)), f = k * passes.length - p, go = p % 2 ? 1 - f : f, at = go * 6.98, i = Math.floor(at), X = ((at - i) * 2 - 1) * (base % 14 ? 1 : -1)
  return mouth.spot(base + i, inside ? .75 + .13 * X : .25 - .13 * X, passes[p])
}
const SWEEP = { front: [[0, 0], [7, 0], [21, 0], [14, 0]], right: [[7, 0], [21, 0]], left: [[0, 0], [14, 0]], topin: [[0, 1], [7, 1]], lowin: [[14, 1], [21, 1]] }
function sweep(t) { const s = SWEEP[view], each = 7, n = Math.floor(t / each) % s.length; return along(s[n][0], s[n][1], (t % each) / each) }
function begin() { if (state === 'start' || state === 'done' || state === 'after' || state === 'look') { if (state !== 'start') { mouth.paint(); seconds = 0 } setState('brush') } }
function wake() { dirty = true; if (!raf && seen) { last = performance.now(); raf = requestAnimationFrame(frame) } }
function frame(now) {
  raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let busy = false
  if (turnT < 1) { turnT = Math.min(1, turnT + dt / .85); const e = 1 - (1 - turnT) ** 3; for (const k in goal) pose[k] = from[k] + (goal[k] - from[k]) * e; busy = true; mouth.look(canvas.width, canvas.height) }
  if (guide && !guide.paused) { step(dt); busy = true }
  else if (auto && turnT > .7) { auto.t += dt; beat += dt; seconds += dt; mouth.brushAt(sweep(auto.t), dt, .3, calm.matches ? 0 : Math.sin(beat * 38) * .9); busy = true }
  else if (hand && turnT === 1) { const c = mouth.contact(hand.x, hand.y); canvas.style.cursor = c ? 'none' : 'default'; if (c) { if (hand.down) { beat += dt; seconds += dt } mouth.brushAt(c, hand.down ? dt : 0, hand.fresh ? 1 : .45, hand.down && !calm.matches ? Math.sin(beat * 38) * .8 : 0); hand.fresh = false } else { if (!hand.down) mouth.brushAt(null); hand.fresh = true } busy = hand.down }
  mouth.draw(); if (!guide && state !== 'after') { const s = clock(seconds); if (s !== shown) $('#time').textContent = shown = s } dirty = false; if (busy && seen && !document.hidden) raf = requestAnimationFrame(frame)
}
if (mouth) {
  const at = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 } }, busy = () => guide || auto
  canvas.addEventListener('pointerdown', e => { if (busy() || e.button) return; hand = { ...at(e), down: true, fresh: true }; if (!mouth.contact(hand.x, hand.y)) { hand = e.pointerType === 'touch' ? null : { ...hand, down: false }; return } canvas.setPointerCapture(e.pointerId); begin(); wake() })
  canvas.addEventListener('pointermove', e => { if (busy()) return; if (e.pointerType === 'touch' && !hand) return; hand = { fresh: !hand, ...hand, ...at(e) }; wake() })
  const lift = e => { if (!hand) return; hand.down = false; if (e.pointerType === 'touch' || e.type === 'pointerleave') { hand = null; if (!busy()) mouth.brushAt(null) } wake() }; for (const n of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(n, lift)
  canvas.addEventListener('touchstart', e => { const t = e.touches[0]; if (!busy() && e.touches.length === 1 && mouth.contact(at(t).x, at(t).y)) e.preventDefault() }, { passive: false })
  const press = on => { if (guide || on === !!auto) return; if (on) { begin(); auto = { t: hold.t || 0 } } else { hold.t = auto.t; auto = null; mouth.brushAt(null) } hold.classList.toggle('on', on); wake() }
  hold.addEventListener('pointerdown', e => { hold.setPointerCapture(e.pointerId); press(true) }); for (const n of ['pointerup', 'pointercancel', 'blur']) hold.addEventListener(n, () => press(false)); hold.addEventListener('contextmenu', e => e.preventDefault())
  hold.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(true) } }); hold.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') press(false) })
}
$('.turn').addEventListener('click', e => { const v = e.target.dataset.view; if (!v || guide) return; if (state === 'done' || state === 'after' || state === 'look') setState('look'); hold.t = 0; turnTo(VIEWS[v], v) })

/* ---- where everybody misses ---- */
const SPOTS = [
  { id: 'behind', name: 'Behind the bottom front ones', test: c => c.t.jaw === 1 && c.t.i < 3 && c.inner, view: { ...VIEWS.lowin, pitch: 38, w: 50, h: 42, y: 5, z: 24 }, on: 'lowin', why: 'Your spit comes out right there, and it’s full of minerals. Miss it for a couple of days and it sets like grout.', high: true },
  { id: 'back', name: 'The very last ones', test: c => c.t.i === 6, view: { yaw: 62, pitch: -12, w: 54, h: 44, x: 14, y: -7, z: 0, top: 0, open: 0, low: 95 }, on: 'right', why: 'You gagged a bit, so you stopped one tooth early. Close your mouth halfway and the brush fits.' },
  { id: 'gum', name: 'Along the gums', test: c => c.gum, view: { ...VIEWS.front, w: 46, h: 38, y: -3, z: 26, top: 0, open: 0, low: 95 }, on: 'front', why: 'Bristles went flat across the middle. Tip them up into the edge, where it’s soft.' }
]
function button(text, fn, cls) { const b = document.createElement('button'); b.type = 'button'; b.append(...[].concat(text)); if (cls) b.className = cls; b.addEventListener('click', fn); return b }
const para = (text, cls) => { const p = document.createElement('p'); p.textContent = text; if (cls) p.className = cls; return p }, bold = t => { const b = document.createElement('b'); b.textContent = t; return b }
function score() {
  const l = mouth.left(), row = document.createElement('div'), s = Math.floor(seconds); row.className = 'spots'; SPOTS.forEach(p => { p.left = mouth.left(p.test); row.append(button([p.name + ' ', bold(pct(p.left) + '%')], () => show(p))) })
  const time = s < 90 ? `after ${s} second${s === 1 ? '' : 's'}` : `after ${clock(s)}`; say.replaceChildren(para(pct(l) + '%', 'big'), para(l > .12 ? `still pink ${time}.${s < 100 ? ' Most people think that was two minutes.' : ''} Look:` : `still pink ${time}. You’re who we tell the others about.`), row)
  const worst = [...SPOTS].sort((a, b) => b.left - a.left)[0]; $('#score').hidden = false; $('#score').textContent = `We’ll put this on it: ${pct(l)}% missed in ${s} seconds, mostly ${worst.name.toLowerCase()}.`
}
function show(p) { setState('look'); box.classList.toggle('high', !!p.high); box.classList.toggle('deep', !p.high); say.replaceChildren(para(p.name, 'place'), para(`${pct(p.left)}% still pink. ${p.why}`)); turnTo(p.view, p.on) }

/* ---- two minutes, together ---- */
const PLACES = [
  [7, 0, 'Top right, outside', 'Tip the bristles up at the gum. Little circles.', 52], [0, 0, 'Top left, outside', 'All the way back. Close your mouth a bit and it fits.', -52], [0, 1, 'Top left, behind', 'Same circles. Then scrub along the tops.', 148], [7, 1, 'Top right, behind', 'Stand the brush up on end for the front ones.', -148],
  [21, 0, 'Bottom right, outside', 'Bristles down at the gum now.', 52], [14, 0, 'Bottom left, outside', 'You’re over halfway. Don’t speed up.', -52], [14, 1, 'Bottom left, behind', 'Move your tongue. It’ll come back.', 148], [21, 1, 'Bottom right, behind', 'Brush on end, behind the front ones. This is the bit you miss.', -148]
]
let guide = null, awake = null
function place(n) {
  const [base, inside, name, tip, yaw] = PLACES[n], top = base < 14; guide.n = n; guide.t = 0; box.classList.toggle('high', !top); box.classList.toggle('deep', top)
  say.replaceChildren(para(name, 'place'), para(tip)); if (mouth) turnTo({ yaw, pitch: inside ? (top ? -34 : 36) : top ? -6 : 14, w: 66, h: 58, x: 0, y: top ? -9 : 9, z: 8, top: 0, open: 0, up: top ? 0 : 95, low: top ? 95 : 0 }); bars()
}
const bars = () => $$('.eight i').forEach((i, k) => i.style.setProperty('--p', k < guide.n ? '100%' : k === guide.n ? guide.t / 15 * 100 + '%' : '0%'))
function step(dt) {
  guide.t += dt; beat += dt; const left = Math.max(0, Math.ceil(15 - guide.t)); if (left !== guide.left) { guide.left = left; $('#time').textContent = `0:${String(left).padStart(2, '0')}`; bars() }
  if (mouth && turnT > .6) mouth.brushAt(along(PLACES[guide.n][0], PLACES[guide.n][1], Math.min(.999, Math.max(0, (guide.t - .7) / 14.2))), dt, .25, calm.matches ? 0 : Math.sin(beat * 38) * .9)
  if (guide.t >= 15) guide.n === 7 ? finish() : place(guide.n + 1)
}
function together() { if (mouth) { mouth.paint(); hand = auto = null } guide = { n: 0, t: 0, paused: false, before: mouth ? mouth.left() : 1 }; setState('guide'); place(0); if (!mouth) guide.tick = setInterval(() => !guide.paused && step(.25), 250); if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { awake = w }, () => {}); wakeSafe() }
const wakeSafe = () => mouth && wake()
function quit() { if (guide && guide.tick) clearInterval(guide.tick); guide = null; if (awake) { awake.release(); awake = null } if (mouth) mouth.brushAt(null) }
function finish() { quit(); setState('after'); const l = mouth ? mouth.left() : 0; say.replaceChildren(...(mouth ? [para(pct(l) + '%', 'big')] : []), para('Nobody gets it all. What’s left is in between them, and that’s what floss is for. Tonight, then.')); if (mouth) turnTo(VIEWS.front, 'front') }

/* ---- the bar under it ---- */
function setState(s) {
  state = s; box.dataset.state = s; if (s !== 'look' && s !== 'guide') box.classList.remove('high', 'deep'); const bar = $('.bar'), old = $('.eight'); if (old) old.remove(); $('.turn').hidden = s === 'guide'; hold.hidden = s === 'guide'; $$('.extra').forEach(e => e.remove())
  if (s === 'guide') { const g = document.createElement('div'); g.className = 'eight'; g.setAttribute('aria-hidden', true); for (let i = 0; i < 8; i++) g.append(document.createElement('i')); $('.time').after(g); $('.acts').append(button('Stop', () => { quit(); reset() }, 'extra')) }
  main.textContent = { start: 'Do it with us', brush: 'That’s me done', done: 'Do it with us', look: 'Do it with us', guide: 'Pause', after: 'Paint it pink again' }[s]
  if (s === 'after') $('#time').textContent = '2:00'; shown = s === 'after' || s === 'guide' ? '' : shown
}
function reset() { if (mouth) mouth.paint(); seconds = 0; setState('start'); say.replaceChildren(para(FIRST)); $('#time').textContent = shown = '0:00'; turnTo(VIEWS.front, 'front') }
main.addEventListener('click', () => {
  if (state === 'brush') { hand = null; mouth.brushAt(null); setState('done'); score(); turnTo(VIEWS.front, 'front') }
  else if (state === 'guide') { guide.paused = !guide.paused; main.textContent = guide.paused ? 'Keep going' : 'Pause'; wakeSafe() } else if (state === 'after') reset(); else together()
})

/* ---- pictures further down, taken from the same mouth ---- */
const TONES = [[22, 'Thirty years of coffee. Healthy, if that’s all it is.'], [62, 'What they were at twenty. Whitening gets you about here: $350, trays at home, two weeks.'], [86, 'Television.'], [101, 'Bathroom tile. We’d talk you out of it.']]
function smile() { const v = +$('#tone').value, s = TONES.find(t => v < t[0])[1]; if ($('#tonesays').textContent !== s) $('#tonesays').textContent = s; $('#tone').setAttribute('aria-valuetext', s); if (mouth) mouth.copy($('#smile'), { yaw: 0, pitch: -3, dist: 66, x: 0, y: 2.6, z: 24, top: 0, open: -1.4, fwd: -2.6 }, v / 100) }
$('#tone').addEventListener('input', smile)
function size() { if (!mouth) return; const d = Math.min(2, devicePixelRatio || 1); canvas.width = canvas.clientWidth * d; canvas.height = canvas.clientHeight * d; if (turnT < 1) Object.assign(pose, goal); turnT = 1; if (state !== 'guide' && state !== 'look') { goal = fit(VIEWS[view]); Object.assign(pose, goal) } mouth.look(canvas.width, canvas.height); wake() }
addEventListener('resize', size); size(); setState('start')
if (mouth) { let once = false; new IntersectionObserver(es => { if (once || !es.some(e => e.isIntersecting)) return; once = true; mouth.copy($('#clench'), { yaw: 38, pitch: -2, dist: 142, x: 4, y: 0, z: 8, top: 0, open: -2.2, fwd: -2.6 }, .55); smile() }, { rootMargin: '600px' }).observe($('#cleaning')); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() }).observe(canvas) } else smile()

/* ---- the request ---- */
const form = $('form'), sent = $('.sent'), need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We need a number to call.' }
const check = id => { const el = $('#' + id), w = need[id](el.value.trim()); $('#e-' + id).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const id in need) $('#' + id).addEventListener('input', () => { if ($('#' + id).getAttribute('aria-invalid') === 'true') check(id) })
form.addEventListener('submit', e => { e.preventDefault(); const bad = Object.keys(need).filter(id => !check(id)); if (bad.length) return $('#' + bad[0]).focus(); const s = $('#score'); $('h3', sent).textContent = `Thanks, ${$('#who').value.trim().split(' ')[0]}.`; $('p', sent).textContent = `We’d call ${$('#phone').value.trim()} about ${$('[name=why]:checked').value}.${s.hidden ? '' : ' ' + s.textContent.replace('We’ll put this on it: ', 'Your card says ')}`; form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true }) })
$('.text').addEventListener('click', () => { sent.hidden = true; form.hidden = false; $('#who').focus() })
