const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)'), RIVER = [.059, .231, .212], DEEP = [.039, .169, .157], IVORY = [.953, .918, .824]

/* ---- what a gap does. Bone: a review of 20 studies. Teeth: most move a millimeter or less; "this one" is near the far end of what has been measured. ---- */
const soon = (y, t) => 1 - Math.exp(-y / t)
function mouth(y, bad) { return { lean: (bad ? .315 : .05) * soon(y, 2), drop: (bad ? 2.3 : .6) * soon(y, 2.2), loss: 1.25 * soon(y, .22) + 1.1 * soon(y, 3), heal: Math.min(1, y / .45), wide: 10.5 - 3.8 * soon(y, .17) - 1.4 * soon(y, 2.5) } }
const WAYS = [
  { name: 'Leave it', cost: '$0', note: 'and one X-ray a year' },
  { name: 'Partial', cost: '$1,200 to $2,500', note: 'comes out at night' },
  { name: 'Bridge', cost: '$3,000 to $5,500', note: 'leans on two good teeth' },
  { name: 'Implant', cost: '$3,500 to $6,000', note: 'stands on its own' }
]
let year = 0, bad = 1, pick = 0, at = 0, on = 1
const NEED = 6                           // how wide the bone has to be to hold a screw
const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
function days(y) { const m = Math.max(1, Math.round(y * 12)), h = Math.round(y * 2), n = h >> 1; return y < .06 ? 'the day it came out' : y < .96 ? `${NUM[m]} month${m > 1 ? 's' : ''}` : h === 3 ? 'a year and a half' : `${NUM[n]}${h % 2 ? ' and a half' : ''} year${h > 2 ? 's' : ''}` }
const degrees = r => Math.round(r * 57.3), mm = v => (Math.round(v * 10) / 10).toFixed(1)
const treated = () => pick > 0 && year >= at - .001
/* what the plate should show for a way tried at year t0, looked at in year y */
function state(y, way, t0) {
  const now = mouth(y, bad); if (!way || y < t0 - .001) return { ...now, kind: 0, graft: 0, ghost: [0, 0] }
  const then = mouth(t0, bad), s = { ...then, kind: way, graft: 0, ghost: [now.lean, now.drop], heal: 1 }
  if (way === 3) s.graft = then.wide < NEED ? 1 : 0; else { s.loss = now.loss; s.wide = now.wide }
  return s
}

/* ---- the plate ---- */
const jaw = $('#jaw'), cut = $('#cut'); let plate = null, view = null
try { plate = openPlate(document.createElement('canvas')) } catch (e) { console.warn(e) }
if (!plate) document.body.classList.add('still')
function measure() {
  const w = jaw.clientWidth, h = jaw.clientHeight, dots = Math.min(devicePixelRatio || 1, w > 1000 ? 1.5 : 2), phone = innerWidth < 900, k = phone ? Math.min(w / 45, h / 45) : Math.min(w / 97, h / 44.5)
  const x0 = phone ? w * .5 - 22.5 * k : Math.max(330 + 60 + 9 * k, w * (innerWidth > 1240 ? .575 : .64) - 23.4 * k), y0 = phone ? h * .47 : h * .47
  view = { w: Math.round(w * dots), h: Math.round(h * dots), at: [x0 * dots, y0 * dots], mm: k * dots, line: Math.max(.40, 5 / k), from: phone ? -14 : -1, top: phone ? y0 / k - 1 : (y0 - 66) / k, ground: RIVER, k, x0, y0, dots }
}
function draw() {
  if (!plate) return
  const s = state(year, pick, at), v = { ...view, ...s, on: s.kind ? on : 0 }
  if (cut.clientWidth) plate.copy(cut, { ...v, w: 285, h: 402, at: [142, 66], mm: 12.6, line: .5 }, true)
  plate.copy(jaw, v); tags(s)
}
function icons() { if (plate) $$('.ways canvas').forEach((c, i) => { const s = state(Math.max(at, year), i, pick ? at : year), on_ = i === pick; plate.copy(c, { ...view, ...s, ghost: [s.lean, s.drop], on: s.kind ? 1 : 0, top: 60, w: 260, h: 260, at: [260 * -.75, 108], mm: 260 / 23, line: .62, from: -30, ground: on_ ? IVORY : DEEP }) }) }
function tags(s) {
  const put = (el, x, y, text) => { el.textContent = text; el.style.left = view.x0 + x * view.k + 'px'; el.style.top = jaw.offsetTop + view.y0 - y * view.k + 'px' }
  put($('#t-top'), 22.6 - s.lean * 5, -3.3, !s.kind && s.drop > .25 && view.k > 11 ? `down ${mm(s.drop)} mm` : ''); put($('#t-lean'), 43.6, -2.7, innerWidth < 900 ? '' : s.kind ? (s.ghost[0] - s.lean > .06 ? 'dashes:\nleft alone' : '') : degrees(s.lean) > 1 ? `leans ${degrees(s.lean)}°` : '')
  $('#t-cut').textContent = `The same spot, end on. ${s.graft ? 'New bone, 7.6 mm.' : `${mm(s.wide)} mm wide.`}`
}
let busy = false, last = 0, runs = 0
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; let more = false
  if (on < 1) { on = Math.min(1, on + dt / (pick === 3 ? 1.7 : .9)); more = true }
  if (runs) { year = Math.min(runs, year + dt * 1.5); more = year < runs; if (!more) { runs = 0; settle() } showYear() }
  draw(); if (more) requestAnimationFrame(tick); else busy = false
}
function go() { if (calm.matches) { on = 1; if (runs) { year = runs; runs = 0; showYear(); settle() } return draw() } if (!busy) { busy = true; last = performance.now(); requestAnimationFrame(tick) } }

/* ---- the years ---- */
const slide = $('#year'), when = $('#when'), flag = $('#flag'), along = y => `calc(22px + (100% - 44px) * ${y / 5})`
function showYear() { slide.value = year; slide.setAttribute('aria-valuetext', days(year)); const w = days(year); when.textContent = w === 'the day it came out' && innerWidth < 900 ? 'day one' : innerWidth < 900 && year >= .96 ? `${Math.floor(Math.round(year * 2) / 2)}${Math.round(year * 2) % 2 ? '½' : ''} year${year < 1.25 ? '' : 's'}` : w; when.style.left = along(Math.max(innerWidth < 900 ? .1 : .32, Math.min(4.85, year))); flag.hidden = !pick; flag.style.left = along(at); flag.firstChild.textContent = pick && Math.abs(year - at) > (innerWidth < 900 ? 1.1 : .5) ? WAYS[pick].name.toLowerCase() : '' }
slide.addEventListener('input', () => { runs = 0; year = +slide.value; showYear(); go(); clearTimeout(slide.wait); slide.wait = setTimeout(settle, 160) })
$('#mouth').addEventListener('change', e => { bad = +e.target.value; settle(); go() })

/* ---- the voice in the corner ---- */
function words() {
  const s = state(year, pick, at), d = days(year), D = d[0].toUpperCase() + d.slice(1), lean = degrees(s.lean)
  if (!treated()) {
    if (year < .06) return 'The day it came out. It closes over in a few weeks, and the bone starts to thin.'
    if (year < .96) return `${D}. The bone loses its width first, before any tooth has moved. Look at the cut on the right.`.replace(' Look at the cut on the right.', innerWidth > 1240 ? ' Look at the cut on the right.' : '')
    if (!bad) return year < 3 ? `${D}. The neighbors have moved about half a millimeter. You’d never know.` : `${D}. Still under a millimeter. In a mouth like this, leaving it is a perfectly good answer.`
    return year < 2.6 ? `${D}. The back one leans ${lean}° into the gap. The top one is coming down to look for something to bite.` : `${D}. Food packs in under the leaning one, and every way of fixing it is harder than it was at the start.`
  }
  const w = at < .06 ? 'the first day' : days(at), late = year > at + .4 ? ` It’s been ${days(year - at)} and nothing has moved.` : ' Now drag on, and see what stays put.'
  if (pick === 1) return `A partial, after ${w}. The cheapest thing that holds the others back. The bone goes on thinning under it.${late}`
  if (pick === 2) return `A bridge, after ${w}. Two visits, and you’ll forget it by the weekend. The catch: two good teeth get ground down to hold it.${lean > 9 ? ' The leaning one, more than we’d like.' : late}`
  return s.graft ? `An implant, after ${w}. The bone is ${mm(mouth(at, bad).wide)} mm wide and the screw wants ${NEED}, so we’d build it up first. Add four months.${late}` : `An implant, after ${w}. ${at < .25 ? 'We’d let it heal three months first. ' : ''}It leaves the neighbors alone, and the bone stays, because it has work to do again.${late}`
}
function settle() { $('#voice').textContent = words(); icons(); table(); gone() }

/* ---- the four ways ---- */
$('#ways').insertAdjacentHTML('beforeend', WAYS.map((w, i) => `<label><input type="radio" name="way" value="${i}"${i ? '' : ' checked'}><canvas aria-hidden="true"></canvas><b>${w.name}</b><span>${w.cost}</span><small>${w.note}</small></label>`).join(''))
$('#ways').addEventListener('change', e => { runs = 0; pick = +e.target.value; at = pick ? year : 0; on = 0; if (!pick) on = 1; showYear(); settle(); go() })
function table() {
  const t = pick ? at : year, s = mouth(t, bad), lean = degrees(s.lean) > 9, thin = s.wide < NEED
  $('#side-h').textContent = t < .06 ? 'Side by side, on the day it comes out' : `Side by side, ${days(t)} in`
  const rows = [
    ['Nothing stops, if it was going to move.', 'Goes on thinning.', 'Left alone.', 'One a year', 'You already do', 'For good, if nothing moves', bad && t > 2.5 ? 'In this mouth we’d stop recommending it about now.' : 'Costs nothing to try. You can change your mind at next year’s picture.'],
    ['Held, while you wear it.', 'Goes on thinning.', 'Two get a wire around them.', '3 to 5', 'About a month', '5 to 8 years', 'You can start here and get an implant later.'],
    ['Stopped.', 'Goes on thinning, slowly.', lean ? 'Two ground down, one of them hard. Or straightened first.' : 'Two good ones ground down.', lean ? '2 to 3, more if we straighten' : '2 to 3', '2 to 3 weeks', '10 to 15 years', lean ? 'It was a simpler job at one year.' : 'Makes most sense when the two next door need crowns anyway.'],
    ['Stopped.', 'Stays.', 'Left alone.', thin ? '6 to 8' : '4 to 6', thin ? '8 to 12 months' : t < .25 ? '6 to 9 months' : '4 to 6 months', 'Often 20 years or more', thin ? 'Needs bone added first. About $600 to $1,500 more.' : 'The bone is still wide enough. That won’t last.']
  ], heads = ['The leaning', 'The bone', 'The teeth next door', 'Visits', 'Until you chew on it', 'Lasts']
  $('#four').innerHTML = WAYS.map((w, i) => `<article${i === pick ? ' class="on"' : ''}><h3>${w.name}</h3><p class="cost">${w.cost}</p><dl>${heads.map((h, k) => `<div><dt>${h}</dt><dd>${rows[i][k]}</dd></div>`).join('')}</dl><p class="also">${rows[i][6]}</p></article>`).join('')
}

/* ---- the form ---- */
const form = $('form'), sent = $('.sent'); let chose = false
function gone() { const y = pick ? at : year; if (!chose) form.gone.selectedIndex = y < .06 ? 0 : y < .75 ? 1 : y < 1.6 ? 2 : y < 3.6 ? 3 : 4 }
form.gone.addEventListener('change', () => { chose = true })
const need = { who: v => v ? '' : 'Tell us your name.', phone: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That number looks short.' : 'We’ll need a number to call.' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
form.addEventListener('submit', e => {
  e.preventDefault(); const wrong = Object.keys(need).filter(n => !check(n)); if (wrong.length) return form[wrong[0]].focus()
  $('h3', sent).textContent = `Thanks, ${form.who.value.trim().split(' ')[0]}.`
  $('p', sent).textContent = `We’d call ${form.phone.value.trim()} to find a time. ${form.jaw.value}, ${form.hand.value} side, ${form.gone.value.replace(/^It’s still in$/, 'tooth still in').toLowerCase()}. ${pick ? `You were looking at ${pick === 3 ? 'an implant' : pick === 1 ? 'a partial' : 'a bridge'}.` : 'You were leaning toward leaving it, and we might agree.'}`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })

measure(); showYear(); table(); gone(); draw(); icons()
if (scrollY < 200) { if (calm.matches) { year = 3; showYear(); draw(); icons(); table(); gone() } else setTimeout(() => { if (!year && !pick) { runs = 3; go() } }, 700) }   // three years go by as you arrive
let slow; addEventListener('resize', () => { clearTimeout(slow); slow = setTimeout(() => { measure(); showYear(); draw() }, 100) })
