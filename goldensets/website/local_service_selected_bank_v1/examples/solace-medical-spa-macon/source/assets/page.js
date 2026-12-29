const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)'), CARD = [85.6, 53.98]           // every bank card, in millimeters

/* ---- how many of this screen's pixels make a millimeter: a guess, until a card says better ---- */
let mm = 0; try { mm = +localStorage.getItem('solace-mm') || 0 } catch {}
let sure = !!mm; if (!mm) mm = matchMedia('(pointer: coarse)').matches ? (Math.min(screen.width, screen.height) > 700 ? 5.2 : 6.04) : devicePixelRatio >= 2 && screen.width <= 1800 ? 5 : 4.3

/* ---- what each amount means ---- */
const SAY = [
  [.3, 'A line beside your mouth. You’d see it. Nobody else would.'],
  [.7, 'Half a syringe. Most people’s first lips.'],
  [1.3, 'Both lips, or a little in each cheek. You look like you slept.'],
  [2.3, 'Cheeks and lips, on two different days. Somebody asks if you changed your hair.'],
  [3.3, 'Cheeks, chin and lips. Your sister knows.'],
  [4.4, 'People look at you half a second longer.'],
  [5.2, 'A whole teaspoon. This is where friends notice, and we’d have stopped by now.'],
  [9, 'We’d say no.']
]
let ml = 1, shown = 1
const range = $('#ml'), says = $('#says')
$$('.scale p span').forEach((s, i) => { s.style.left = (i + 1 - .1) / 5.9 * 100 + '%' })
const amount = v => { const n = Math.round(v * 10) / 10; return `${n} ${n <= 1 ? 'syringe' : 'syringes'}` }
const WORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], PART = { 1: 'A fifth of a teaspoon', 2: 'Two fifths of a teaspoon', 2.5: 'Half a teaspoon', 3: 'Three fifths of a teaspoon', 4: 'Four fifths of a teaspoon', 5: 'A whole teaspoon', 6: 'More than a teaspoon' }
function head() {
  const n = Math.round(ml * 10) / 10, whole = n === Math.round(n); $('h1').textContent = n === .5 ? 'This is half a syringe of filler.' : n < 1 ? `This is ${WORD[Math.round(n * 10)] || Math.round(n * 10)} ${n === .1 ? 'tenth' : 'tenths'} of a syringe.` : `This is ${whole ? WORD[n] : n} ${n === 1 ? 'syringe' : 'syringes'} of filler.`
  $('.head p').textContent = `${PART[n] || (n < 1 ? 'A few drops' : n > 5 ? 'More than a teaspoon' : `About ${PART[Math.round(n)].toLowerCase()}`)}, at its real size. Put your finger on it.`
}
function speak() { head(); says.textContent = SAY.find(s => ml <= s[0] + .001)[1]; range.setAttribute('aria-valuetext', `${amount(ml)}. ${says.textContent}`) }
range.addEventListener('input', () => { ml = +range.value; speak(); go() })

/* ---- the picture ---- */
const silver = $('#silver'), hero = $('.spoon'); let spoon = null, busy = false, last = 0
try { spoon = openSpoon() } catch (e) { console.warn(e) }
if (!spoon) document.body.classList.add('still')
function spot() {   // where the bowl sits, and which way the handle runs
  const w = hero.clientWidth, h = hero.clientHeight, phone = w < 800
  return phone ? { x: Math.max(30 * mm * .62, w * .455), y: h * .525 + Math.max(0, mm - 6) * 6, turn: -1.02 } : { x: Math.min(w - 128 * mm, Math.max(w * .47, 420)) , y: h * .47, turn: -.12 }
}
function draw() {
  const at = spot(); if (!spoon) { hero.style.backgroundSize = `${1440 / 7.4 * mm}px`; hero.style.backgroundPosition = `${at.x - 413 / 7.4 * mm}px ${at.y - 280 / 7.4 * mm}px`; return }
  const w = hero.clientWidth, h = hero.clientHeight, dots = Math.min(devicePixelRatio || 1, w > 1000 ? 1.5 : 2)
  spoon.copy(silver, { w: Math.round(w * dots), h: Math.round(h * dots), at: [at.x * dots, at.y * dots], mm: mm * dots, turn: at.turn, ml: shown })
}
function tick(t) { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; shown += (ml - shown) * (1 - Math.exp(-dt * 11)); if (Math.abs(ml - shown) < .006) shown = ml; draw(); if (shown !== ml) requestAnimationFrame(tick); else busy = false }
function go() { if (calm.matches) { shown = ml; return draw() } if (!busy) { busy = true; last = performance.now(); requestAnimationFrame(tick) } }

/* ---- the drops ---- */
const PLACES = [
  ['A line by the mouth', .2, '0.1 to 0.3', 'It softens. It doesn’t vanish, and we won’t chase it.'],
  ['Under one eye', .3, '0.2 to 0.4', 'The one we turn down most. Often it’s sleep, or salt.'],
  ['Both lips', .6, '0.5 to 1', 'Big for three days, then the size you came for.'],
  ['One cheek', .8, '0.5 to 1', 'Done well, it lifts the line by your mouth too.'],
  ['A chin', 1, '1', 'You’d be surprised. It changes the whole side view.']
]
$('#drops').innerHTML = PLACES.map(p => `<article><canvas aria-hidden="true"></canvas><div><h3>${p[0]}</h3><b>${p[2]} syringe</b><p>${p[3]}</p></div></article>`).join('')
function drops() {
  if (!spoon) return; const dots = Math.min(devicePixelRatio || 1, 2), w = 27 * mm, h = 27 * mm
  $$('.drops canvas').forEach((c, i) => { c.style.width = w + 'px'; c.style.height = h + 'px'; spoon.copy(c, { w: Math.round(w * dots), h: Math.round(h * dots), at: [11.5 * mm * dots, 13 * mm * dots], mm: mm * dots, ml: PLACES[i][1], flat: true }) })
}

/* ---- the card ---- */
const card = $('#card'), bank = $('#bank'), pull = $('#pull'); let was = mm
const upright = () => CARD[0] * mm > hero.clientWidth - 60
function lay() { const [a, b] = upright() ? [CARD[1], CARD[0]] : CARD; bank.style.width = a * mm + 'px'; bank.style.height = b * mm + 'px'; bank.style.borderRadius = 3.18 * mm + 'px' }
const fit = v => { mm = Math.max(3, Math.min(9, v)); lay(); draw() }
$('#check').addEventListener('click', () => { was = mm; card.hidden = false; lay(); $('#fits').focus({ preventScroll: true }) })
$('#less').addEventListener('click', () => fit(mm - .05)); $('#more').addEventListener('click', () => fit(mm + .05))
function shut(keep) { if (!keep) { mm = was; draw() } else { sure = true; try { localStorage.setItem('solace-mm', mm.toFixed(3)) } catch {} } card.hidden = true; label(); drops(); $('#check').focus({ preventScroll: true }) }
const label = () => { $('#check').textContent = sure ? 'Matched to your card' : 'Is it really that size?' }
$('#fits').addEventListener('click', () => shut(true))
addEventListener('keydown', e => {
  if (card.hidden) return; if (e.key === 'Escape') shut(false); if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); fit(mm + .05) } if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); fit(mm - .05) }
  if (e.key === 'Tab') { const b = $$('button', card), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus() }
})
pull.addEventListener('pointerdown', e => { e.preventDefault(); pull.setPointerCapture(e.pointerId); const b = bank.getBoundingClientRect(), cx = b.left + b.width / 2, side = upright() ? CARD[1] : CARD[0], off = e.clientX - b.right; pull.onpointermove = m => fit(Math.max(3, (m.clientX - off - cx) * 2 / side)) })
for (const n of ['pointerup', 'pointercancel']) pull.addEventListener(n, () => { pull.onpointermove = null })

/* ---- three towns ---- */
const DAYS = { Macon: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], Madison: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], Perry: ['Tue', 'Wed', 'Thu'] }, LONG = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' }
const form = $('form'), sent = $('.sent')
function days() { const had = form.day?.value, list = DAYS[form.town.value]; $$('.days label').forEach(l => l.remove()); $('.days').insertAdjacentHTML('beforeend', list.map((d, i) => `<label><input type="radio" name="day" value="${d}"${(list.includes(had) ? d === had : !i) ? ' checked' : ''} aria-label="${LONG[d]}"><span>${d}</span></label>`).join('')) }
$('.town').addEventListener('change', days)
const need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We’ll need a number to call.' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
form.addEventListener('submit', e => {
  e.preventDefault(); const wrong = Object.keys(need).filter(n => !check(n)); if (wrong.length) return form[wrong[0]].focus()
  $('h3', sent).textContent = `Thanks, ${form.who.value.trim().split(' ')[0]}.`; $('p', sent).textContent = `We’d call ${form.phone.value.trim()} to set up a talk in ${form.town.value} on a ${LONG[form.day.value]}. You left the spoon at ${amount(ml)}${ml > 5.2 ? '. We’ll talk about that' : ''}.`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })

speak(); label(); days(); draw(); drops()
if (spoon && !calm.matches && scrollY < 200) { shown = .1; draw(); setTimeout(go, 500) }   // the syringe empties as you arrive
let slow; addEventListener('resize', () => { clearTimeout(slow); slow = setTimeout(() => { draw(); if (!card.hidden) lay() }, 100) })
