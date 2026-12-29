const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)')
const house = $('#house'), clock = $('#time'), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k

/* ---- what you can try, cheapest first ---- */
const FIXES = {
  vent:   ['Move the laundry off the vent', 'free', (a, b) => `${b}° in the bedroom, down from ${a}°. There’s been a vent under there the whole time.`],
  filter: ['Change the gray filter', '$12', (a, b) => `The bedroom goes from ${a}° to ${b}°. Twelve dollars, and sometimes it’s all of it.`],
  shut:   ['Shut the bedroom door', 'free', (a, b) => `Worse. ${b}°, up from ${a}°. Cool air only comes in if the old air can get out, and you’ve just shut it in.`],
  colder: ['Turn it down to 68', 'every month', (a, b, t) => `${b}° in the bedroom. But it’s ${t.kitchen}° in the kitchen, it never stops running, and the dog’s in a sweater.`],
  attic:  ['Insulate the attic', 'about $2,000', (a, b, t) => `It’s ${t.roof}° under that roof, and now it stays up there. The bedroom’s ${b}°, down from ${a}°.${tried.filter ? '' : ' But try the twelve-dollar one first.'}`]
}
const tried = {}
$('#fixes').innerHTML = Object.entries(FIXES).map(([id, [name, cost]]) => `<li><button type="button" data-fix="${id}" aria-pressed="false"><b>${name}</b><small>${cost}</small></button></li>`).join('')

/* ---- the night: what each room is at any moment ---- */
const IDS = ['bed', 'kid', 'landing', 'hall', 'living', 'kitchen', 'roof', 'out', 'run']
let log = night(tried), was = log, blend = 1, at = 10
function moment(t) { const i = Math.min(19, Math.floor(t)), k = t - i, o = {}; for (const id of IDS) o[id] = mix(mix(was[i][id], was[i + 1][id], k), mix(log[i][id], log[i + 1][id], k), blend); o.flow = log[i].flow; return o }
const HEAT = [[66, 74, 150, 176], [70, 111, 184, 192], [73, 160, 206, 182], [75.5, 226, 214, 146], [78, 245, 186, 94], [81, 240, 138, 62], [85, 222, 82, 38], [95, 176, 48, 24], [122, 128, 28, 16]]
function shade(f) { let i = 0; while (i < HEAT.length - 2 && f > HEAT[i + 1][0]) i++; const [a, b] = [HEAT[i], HEAT[i + 1]], k = clamp((f - a[0]) / (b[0] - a[0]), 0, 1); return `rgb(${[1, 2, 3].map(n => Math.round(mix(a[n], b[n], k)))})` }
const SKY = [[0, [40, 44, 70], [150, 92, 84]], [2.5, [16, 34, 44], [40, 66, 72]], [12, [12, 28, 36], [30, 54, 60]], [16.5, [22, 48, 62], [70, 96, 100]], [20, [96, 136, 150], [238, 190, 150]]]
function sky(t) { let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++; const [a, b] = [SKY[i], SKY[i + 1]], k = (t - a[0]) / (b[0] - a[0]); return [1, 2].map(n => `rgb(${a[n].map((v, j) => Math.round(mix(v, b[n][j], k)))})`) }
const time = t => { const m = Math.round((21 * 60 + t * 30) / 5) * 5 % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}` }
const put = (id, on) => $('#' + id).classList.toggle('gone', !on)
let text = ''
function draw() {
  const m = moment(at), r = Object.fromEntries(IDS.map(id => [id, Math.round(m[id])]))
  for (const id of ['bed', 'kid', 'landing', 'hall', 'living', 'kitchen']) { $('#r-' + id).style.fill = shade(m[id]); $('#t-' + id).textContent = r[id] + '°' }
  $('#r-attic').style.fill = shade(m.roof); $('#t-attic').textContent = r.roof + '°'; const [top, low] = sky(at); document.documentElement.style.setProperty('--sky', top); document.documentElement.style.setProperty('--low', low)
  $('#moon').style.transform = `translate(${at * 9}px, ${Math.pow((at - 9) / 9, 2) * 150}px)`; $('#moon').style.opacity = clamp((18 - at) / 3, 0, 1)
  const hot = m.bed >= 79.5, sheet = m.bed < 76.6, bliss = m.bed < 74.6 && !tried.shut, awake = at > 1.5 && at < 19; put('pair-out', hot); put('dad', hot && awake); put('pair-in', !hot); house.classList.toggle('sheet', sheet); put('kid-hot', m.kid >= 77.5); put('kid-cool', m.kid < 77.5); put('dog', !bliss); put('dog-up', bliss)
  $$('.high').forEach(e => e.classList.toggle('off', !sheet)); $$('.low, .legs').forEach(e => e.classList.toggle('off', sheet))
  for (const p of $$('#cool path')) { const to = p.dataset.to; p.style.opacity = to === 'run' ? clamp(m.run * (tried.filter ? 1.1 : .75), .2, 1) : clamp((m.flow[to] - .03) * 5.5, .0, .95) }
  for (const p of $$('#warm path')) p.style.opacity = p.dataset.from === 'roof' ? clamp((m.roof - 80) / 16, 0, 1) * (tried.attic ? .12 : .9) : clamp((m.landing - m.hall) / 8, 0, .7)
  $('#stat text').textContent = tried.colder ? 68 : 72; $('#hour').textContent = `${time(at)}, ${r.out}° outside`; clock.value = at; clock.setAttribute('aria-valuetext', `${time(at)}. Bedroom ${r.bed} degrees, hall ${r.hall}.`); return r
}
function say(t) { if (t !== text) $('#says').textContent = text = t }
function plain() { const r = draw(), n = Object.values(tried).filter(Boolean).length; say(r.bed <= 74 ? `${r.bed}° in the bedroom and ${r.hall}° in the hall. Everybody’s where they’re supposed to be. Shh.` : n ? `${time(at)}. ${r.bed}° in the bedroom, ${r.hall}° in the hall.` : `It’s ${r.hall}° in the hall, where the thermostat is, so the air conditioner thinks it’s doing fine. It’s ${r.bed}° in the bedroom. Try something.`) }

/* ---- the air moves for a while after you change something, and all the way through the night when you play it ---- */
let playing = false, moving = 0, raf = 0, last = 0, drift = 0, seen = true
function frame(now) {
  raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now
  if (playing) { at = Math.min(20, at + dt * 1.5); if (at === 20) stop(); plain() } else if (blend < 1) { blend = Math.min(1, blend + dt / 1.6); draw() }
  moving = playing ? 4 : Math.max(0, moving - dt); const run = moment(at).run * clamp(moving, 0, 1); drift += dt * run * 90
  $('#cool').style.strokeDashoffset = -drift; $('#warm').style.strokeDashoffset = -drift * .45; $('#blower').style.transform = `rotate(${drift * 3}deg)`
  if ((moving > 0 || blend < 1) && seen && !document.hidden) raf = requestAnimationFrame(frame)
}
function go(seconds) { moving = Math.max(moving, seconds); if (calm.matches) { blend = 1; return draw() } if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
function stop() { playing = false; $('#play').textContent = at >= 20 ? 'Play it again' : 'Play the night' }
$('#play').addEventListener('click', () => { if (playing) return stop(); if (calm.matches) { at = at >= 20 ? 0 : Math.min(20, at + 2); return plain() } if (at >= 20 || at === 10) at = 0; playing = true; blend = 1; $('#play').textContent = 'Stop'; go(4) })
clock.addEventListener('input', () => { stop(); at = +clock.value; blend = 1; plain(); go(2) })

function toggle(id) {
  if (at >= 20) at = 10; stop(); blend = 1; const before = Math.round(moment(at).bed); tried[id] = !tried[id]; was = log; log = night(tried); blend = 1
  const end = moment(at), r = Object.fromEntries(IDS.map(k => [k, Math.round(end[k])])); blend = 0
  for (const b of $$('#fixes button')) b.setAttribute('aria-pressed', !!tried[b.dataset.fix]); house.toggleAttribute('data-' + id, tried[id])
  say(!tried[id] ? `Back the way it was. ${r.bed}° in the bedroom.` : r.bed <= 74 && id !== 'colder' ? `${r.bed}°. Dad’s back upstairs, the dog’s on the bed, and nobody’s awake to thank you.` : FIXES[id][2](before, r.bed, r))
  if (form[id]) form[id].checked = tried[id]; go(5)
}
$('#fixes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) toggle(b.dataset.fix) }); $('#spots').addEventListener('click', e => { if (e.target.dataset.fix) toggle(e.target.dataset.fix) })
const light = (id, on) => $(`#spots [data-fix="${id}"]`).classList.toggle('lit', on)
for (const b of $$('#fixes button')) for (const [n, on] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) b.addEventListener(n, e => { if (e.pointerType !== 'touch') light(b.dataset.fix, on && (n !== 'focus' || b.matches(':focus-visible'))) })
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && moving) go(1); if (!seen) stop() }).observe(house)

/* ---- come and look at mine ---- */
const form = $('form'), sent = $('.sent')
const need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We’ll need a number to call.' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
form.addEventListener('submit', e => {
  e.preventDefault(); const wrong = Object.keys(need).filter(n => !check(n)); if (wrong.length) return form[wrong[0]].focus()
  const did = [['filter', 'the filter'], ['vent', 'the vents'], ['colder', 'the thermostat'], ['none', 'swearing']].filter(([n]) => form[n].checked).map(x => x[1]), list = did.length > 1 ? did.slice(0, -1).join(', ') + ' and ' + did[did.length - 1] : did[0]
  $('h3', sent).textContent = `Thanks, ${form.who.value.trim().split(' ')[0]}.`; $('p', sent).textContent = `We’d call ${form.phone.value.trim()} to set a time. ${list ? `You’ve tried ${list}, so we’d start with the attic and the ducts.` : 'Look at the filter while you wait. If you can’t see light through it, that’s twelve dollars and maybe no visit.'}`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })
plain(); go(6)
