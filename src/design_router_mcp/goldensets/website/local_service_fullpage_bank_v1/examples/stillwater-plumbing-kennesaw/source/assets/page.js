const $ = (s, el = document) => el.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)'), now = () => performance.now() / 1000
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), DROP = .25, GALLON = 3785.41, BUCKET = 5, BATH = 40   // milliliters, milliliters, gallons, gallons

/* ---- one number runs the page: seconds from one drop to the next ---- */
let period = 1, yours = false
const perDay = () => 86400 / period * DROP / GALLON
const say = n => n >= 100 ? Math.round(n).toLocaleString('en-US') : n >= 10 ? Math.round(n) : String(Math.round(n * 10) / 10)
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
function paceWords() { const n = 1 / period; if (Math.abs(period - 1) < .08) return 'one drop a second'; if (period < 1) return `${n > 1.92 && Math.abs(n - Math.round(n)) < .08 ? WORDS[Math.round(n)] : n.toFixed(1)} drops a second`; const s = Math.round(period * 2) / 2; return `a drop every ${s === Math.round(s) ? WORDS[s] || s : s} seconds` }
const big = s => s[0].toUpperCase() + s.slice(1)
function baths(g) { const b = g / BATH; return b < .4 ? 'a few sinkfuls' : b < .7 ? 'half a bath' : b < 1.4 ? 'a whole bath' : `${b < 10 ? WORDS[Math.round(b)] : Math.round(b)} baths` }
function until(hours) {
  const d = new Date(Date.now() + hours * 36e5), at = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase(), today = new Date(), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(today).setHours(0, 0, 0, 0)) / 864e5)
  return days > 6 ? `in ${WORDS[days] || days} days` : `${days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'on ' + d.toLocaleDateString('en-US', { weekday: 'long' })} at ${at}`
}
function tell() {
  const g = perDay(), full = BUCKET / g * 24
  $('#pace').textContent = yours ? `Yours is ${paceWords()}.` : big(paceWords()) + ' is'
  $('#day').textContent = `${say(g)} gallons a day.`; $('#weeks').textContent = `Three weeks of that is ${baths(g * 21)}.`
  $('#when').textContent = `A five-gallon bucket would be full ${until(full)}.` + (g > BUCKET ? ' By this time tomorrow it’s on the floor.' : ` This is it by this time tomorrow, with ${say(g)} gallons in.`)
  $('#sums').innerHTML = [['A night', g / 3], ['Three weeks', g * 21], ['A year', g * 365]].map(([k, v]) => `<div><dt>${k}</dt><dd>${say(v)} gallons</dd></div>`).join('')
  $('#sum').textContent = `A drop is about a quarter of a milliliter, and at this pace there are ${Math.round(86400 / period).toLocaleString('en-US')} in a day. ${g < 25 ? 'The water costs you very little. It’s the noise.' : 'That one you’ll see on the bill.'}`
  rate.value = Math.round(Math.log(15 / period) / Math.log(60) * 100); rate.setAttribute('aria-valuetext', `${paceWords()}, ${say(g)} gallons a day`)
  note()
}

/* ---- the drip ---- */
const night = $('.night'), water = $('#drip'); let drip = null, falls = [], next = now() + .9, seenNight = true, raf = 0, slow = 0
try { drip = openDrip(water) } catch (e) { console.warn(e) }
if (!drip) document.body.classList.add('flat')
function draw(at = now()) {
  if (!drip) return; const w = night.clientWidth, h = night.clientHeight, phone = w <= 860, dots = Math.min(devicePixelRatio || 1, phone ? 2 : 1.35), scale = phone ? Math.min(h / 10.6, w / 4.9) : Math.min(h / 9.2, w / 13)
  drip.size(Math.round(w * dots), Math.round(h * dots)); falls = falls.filter(t => at - t < 5.6)
  const last = falls.length ? falls[falls.length - 1] : next - period, swell = clamp((at - last) / Math.max(.1, next - last), 0, 1)
  drip.draw({ axis: [(phone ? w * .74 : w * .67) * dots, (phone ? h * .42 : h * .5) * dots], scale: scale * dots, swell: clamp((swell - .08) / .92, 0, 1), ages: falls.map(t => at - t) })
}
const go = () => { if (!raf && drip && seenNight && !document.hidden && !calm.matches) raf = requestAnimationFrame(frame) }
function frame() { raf = 0; const at = now(); if (at >= next) { falls.push(next < at - .2 ? at : next); next = falls[falls.length - 1] + period } const busy = falls.length && at - falls[falls.length - 1] < 3.4; if (busy || at - slow > .05) { slow = at; draw(at) } go() }

/* ---- tapping along ---- */
let taps = []
function tapped() {
  const t = now(); if (taps.length && t - taps[taps.length - 1] > 16) taps = []; if (taps.length && t - taps[taps.length - 1] < .09) return
  taps.push(t); taps = taps.slice(-7); falls.push(t); const gaps = taps.slice(1).map((v, i) => v - taps[i]).sort((a, b) => a - b)
  if (gaps.length >= 2) { period = clamp(gaps[gaps.length >> 1], .12, 16); yours = true; tell(); $('#how').textContent = gaps.length < 4 ? 'Got it. A few more to be sure.' : 'That’s the one. Stop when you like.' } else $('#how').textContent = gaps.length ? 'And again.' : 'Keep going, with the drip.'
  next = t + (gaps.length ? Math.max(period, gaps[gaps.length >> 1]) : 16) * 1.12; if (calm.matches) draw(t + .24); go()
}
const tap = $('#tap'); tap.addEventListener('pointerdown', e => { if (!e.button) tapped() }); tap.addEventListener('click', e => { if (!e.detail) tapped() })
addEventListener('keydown', e => { if (e.key === ' ' && e.target === document.body && seenNight && !e.repeat) { e.preventDefault(); tapped() } })

/* ---- the bucket ---- */
const morning = $('.morning'), rate = $('#rate'); let pail = null, held = 0, spill = 0, rough = 0, seenPail = false, praf = 0, before = 0, began = 0
try { pail = drip && openBucket($('#pail')) } catch (e) { console.warn(e) }
const wants = () => { const f = perDay() / BUCKET; return [Math.min(1, f), clamp((f - 1) * .9 + (f > 1 ? .28 : 0), 0, 1)] }
function drawPail(t = 0) { if (!pail) return; const w = $('#pail').clientWidth, h = $('#pail').clientHeight, phone = w <= 860, dots = Math.min(devicePixelRatio || 1, phone ? 2 : 1.35), scale = phone ? Math.min(h / 47, w / 40) : Math.min(h / 56, w / 72); pail.size(Math.round(w * dots), Math.round(h * dots)); pail.draw({ at: [(phone ? w * .46 : w * .70) * dots, (phone ? h * .53 : h * .52) * dots], scale: scale * dots, level: held, spill, time: t, rough }) }
function pour(t) {
  praf = 0; const dt = Math.min(.05, (t - before) / 1000 || .016), [a, b] = wants(); before = t; held += clamp(a - held, -dt * 1.1, dt * .55); if (Math.abs(a - held) < .001) held = a; const want = held > .995 ? b : 0; spill += clamp(want - spill, -dt * 1.4, dt * .5)
  const settled = held === a && Math.abs(want - spill) < .002; rough = settled ? Math.max(0, rough - dt * 1.1) : Math.min(1, rough + dt * 3); drawPail((t - began) / 1000); if (!(settled && rough === 0) && seenPail) praf = requestAnimationFrame(pour)
}
function fill() { if (!pail) return; if (calm.matches) { [held, spill] = wants(); return drawPail() } if (!praf && seenPail) { before = performance.now(); if (!rough) began = before; praf = requestAnimationFrame(pour) } }
rate.addEventListener('input', () => { period = 15 / 60 ** (rate.value / 100); yours = true; tell(); fill() })

/* ---- the washer ---- */
const MOVES = [
  ['', 'Here’s your faucet, sawn in half.', 'The black washer should sit tight on the brass. Yours has a groove worn in it, so water gets by, a drop at a time.', '', 'Start'],
  ['Shut the water off.', 'Two valves under the sink, clockwise. Open the faucet and let it run out. Then put a rag in the drain, because the screw always falls.', 'Don’t force an old valve. It can snap off in your hand. Shut the main and call us.', 'It’s off'],
  ['Take the handle off.', 'Pop the little cap off with a butter knife. One screw under it. Lift the handle straight up.', 'Wiggle it, don’t pry. If it still holds, it’s rusted to the stem. We have a puller for that.', 'Handle’s off'],
  ['Undo the big nut.', 'Wrench on it, counterclockwise. Tape on the jaws keeps the chrome nice.', 'If the whole faucet turns with it, stop. You’re twisting the pipe under the sink. Call us.', 'Nut’s off'],
  ['Wind the stem out.', 'Turn it the way you’d open the water. It comes up like a long screw.', 'A squirt of penetrating oil and ten minutes with a cup of coffee. Then try again.', 'It’s out'],
  ['There’s your drip.', 'One brass screw, one worn-out washer. Take the stem to the hardware store and match the washer to it.', 'Screw head gone? Take the whole stem along. They sell those too.', 'Got a new one'],
  ['Put it back the way it came.', 'New washer, screw, stem, nut, handle. Open the valves slowly. Then stand there and listen.', 'Still dripping? The brass it sits on is pitted. We can grind that smooth or change it.', 'Start over']
]
let move = 0, stuckAt = 0
function show(n, focus) {
  move = n; const m = MOVES[n], [title, more, help, label] = n ? m : [m[1], m[2], '', m[4]]; $('#faucet').dataset.move = n; $('#which').textContent = n ? `Move ${WORDS[n]} of six` : 'Before you start'; $('#move').textContent = title; $('#more').textContent = more; $('#next').textContent = label
  $('#back').hidden = !n; $('#stuck').hidden = !n; $('#stuck').textContent = n === 6 ? 'Still dripping' : n === 5 ? 'The screw’s ruined' : 'It won’t budge'; $('#help p').textContent = help; $('#help').hidden = true; $('#stuck').setAttribute('aria-expanded', false); if (focus) $('#move').focus({ preventScroll: true })
}
$('#next').addEventListener('click', () => show(move === 6 ? 0 : move + 1, true)); $('#back').addEventListener('click', () => show(move - 1, true))
$('#stuck').addEventListener('click', () => { const open = $('#help').hidden; $('#help').hidden = !open; $('#stuck').setAttribute('aria-expanded', open); stuckAt = open ? move : 0; note() })

/* ---- the call ---- */
const form = $('form'), sent = $('.sent'), STUCK = ['', 'the valve under the sink is stuck', 'the handle won’t come off', 'the nut won’t turn', 'the stem won’t come out', 'the screw’s ruined', 'it still drips with a new washer']
function note() { $('#note').textContent = `We’ll know it’s ${paceWords()}, ${say(perDay())} gallons a day${stuckAt ? `, and that ${STUCK[stuckAt]}` : ''}.` }
const need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We’ll need a number to call.' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
form.addEventListener('submit', e => {
  e.preventDefault(); const wrong = Object.keys(need).filter(n => !check(n)); if (wrong.length) return form[wrong[0]].focus()
  $('h3', sent).textContent = `Sleep well, ${form.who.value.trim().split(' ')[0]}.`; $('p', sent).textContent = `We’d call ${form.phone.value.trim()} about the ${form.what.value}. Until then, tie a string to the spout and let it hang in the drain. The drops run down it without a sound.`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })

/* ---- draw only what's in view ---- */
new IntersectionObserver(([e]) => { seenNight = e.isIntersecting; if (seenNight) { next = Math.max(next, now() + .3); go() } }).observe(night)
new IntersectionObserver(([e]) => { seenPail = e.isIntersecting; if (seenPail) fill() }, { threshold: .3 }).observe($('.words'))
new IntersectionObserver(([e]) => $('#faucet').classList.toggle('seen', e.isIntersecting)).observe($('#faucet'))
document.addEventListener('visibilitychange', () => { next = now() + .4; go() })
let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { draw(); drawPail() }, 100) })
tell(); show(0); if (calm.matches) { falls = [now()]; next = now() + 1; draw(now() + .24); fill() } else { draw(); drawPail(); go() }
