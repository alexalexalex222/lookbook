const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 760px)')
const dark = $('.dark'), light = $('.light'), items = $$('#whispers > li:not(.big, .own)'), status = $('.count span')
const LEFT = ['', 'One left.', 'Two left.', 'Three left.', 'Four left.', 'Five left.', 'Six left.', 'Seven left.', 'Eight left.', 'Nine left.', 'Ten left.', 'Eleven left.']

/* ---- one light: it follows the pointer, or the focus, or on a phone the middle of the screen. What's near it gets louder. ---- */
let spots = [], here = { x: 0, y: 0 }, want = { x: 0, y: 0 }, raf = 0
function measure() { const f = dark.getBoundingClientRect(); spots = items.map(li => { const b = $('button', li), r = li.getBoundingClientRect(), pad = parseFloat(getComputedStyle(li).paddingLeft); return { x: r.left - f.left + pad + b.offsetWidth * .36, y: r.top - f.top + parseFloat(getComputedStyle(li).paddingTop) + b.offsetHeight / 2 - 10 } }) }
function paint() {
  light.style.transform = `translate(${here.x}px, ${here.y}px)`
  const reach = narrow.matches ? 150 : 290
  items.forEach((li, i) => { const s = spots[i], d = narrow.matches ? Math.abs(s.y - here.y) : Math.hypot((s.x - here.x) * .85, (s.y - here.y) * 1.15), k = Math.max(0, Math.min(1, 1.18 - d / reach)), t = +(k * k * (3 - 2 * k)).toFixed(2); if (li.t !== t) { li.t = t; li.style.setProperty('--t', t) } })
}
function frame() { raf = 0; const k = calm.matches ? 1 : .17; here.x += (want.x - here.x) * k; here.y += (want.y - here.y) * k; if (Math.hypot(want.x - here.x, want.y - here.y) < .6) Object.assign(here, want); else raf = requestAnimationFrame(frame); paint() }
function shine(x, y) { want = { x, y }; if (!raf && !document.body.classList.contains('lit')) raf = requestAnimationFrame(frame) }
dark.addEventListener('pointermove', e => { if (narrow.matches) return; const f = dark.getBoundingClientRect(); shine(e.clientX - f.left, e.clientY - f.top) })
const middle = () => { if (narrow.matches && !document.body.classList.contains('lit')) { const top = -dark.getBoundingClientRect().top; if (top < dark.offsetHeight) shine(innerWidth * .45, top + innerHeight * (.62 - .12 * Math.min(1, top / 300))) } }
addEventListener('scroll', middle, { passive: true })
function start() { measure(); if (narrow.matches) middle(); else shine(spots[0].x + 10, spots[0].y + 6) }
addEventListener('resize', start)

/* ---- tap one and it's answered in a normal voice ---- */
function tell(li, on = true) {
  li.classList.toggle('said', on); $('button', li).setAttribute('aria-expanded', on); $('p', li).setAttribute('aria-hidden', !on); if (narrow.matches) requestAnimationFrame(measure)
  const n = items.filter(i => !i.classList.contains('said')).length; status.textContent = n ? LEFT[n] : 'That’s all of them. Lights on.'; $('#all').textContent = n ? 'Just tell me everything' : 'Lights off'; document.body.classList.toggle('lit', !n)
}
items.forEach((li, i) => { const b = $('button', li), p = $('p', li); p.id = 'a' + i; p.setAttribute('aria-hidden', true); b.setAttribute('aria-expanded', false); b.setAttribute('aria-controls', p.id); b.addEventListener('click', () => tell(li, !li.classList.contains('said'))); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) shine(spots[i].x, spots[i].y) }) })
$('#all').addEventListener('click', () => { const left = items.filter(i => !i.classList.contains('said')); if (!left.length) { items.forEach(li => tell(li, false)); return start() } left.forEach((li, i) => setTimeout(tell, calm.matches ? 0 : i * 130, li)) })

/* ---- something else ---- */
const MORE = [
  [/hurt|pain|ouch|sting/, 'Does it hurt?', 'Like a rubber band snapping. Legs are easier than a Brazilian, and the second visit is easier than the first.'],
  [/smell|stink|sweat|shower|clean/, 'What if I smell?', 'You won’t. You get a wipe and a minute alone first, same as everybody.'],
  [/trim|too long|scissor/, 'Should I trim first?', 'Leave it. A grain of rice is long enough, and if it’s longer we’ll trim it here.'],
  [/pregnan|expecting|due date/, 'Can I come if I’m pregnant?', 'Usually, yes. Skin’s more tender, so check with your doctor, and tell us so we can prop you up.'],
  [/retin|accutane|isotret|tret|acid|acne/, 'I use retinol.', 'Stop it on that skin a week before. If you take isotretinoin, wait until you’ve been off it for six months.'],
  [/herpes|cold sore|outbreak|flare|rash|infect|wart/, 'My skin’s not right this week.', 'Then don’t come this week. Call, say exactly that, and we’ll move it. Nobody asks.'],
  [/diabet|thinner|warfarin|medic|pill/, 'I take medication.', 'Put it on the card. If you have diabetes or take a blood thinner, ask your doctor first.'],
  [/sunburn|tan\b|tanning|beach/, 'I got some sun.', 'Not on a burn, sorry. Give it a week after it’s stopped peeling.'],
  [/ingrown|bump|razor burn/, 'Will I get bumps?', 'A few, maybe, the first time. Loose clothes, and start exfoliating on day three.'],
  [/tattoo|piercing/, 'I have a tattoo there.', 'Healed ones are fine. A new one needs a month. Piercings can stay in.'],
  [/scars?\b|c-section|surgery|mole|skin tag|hemorrh/, 'There’s a scar. Or a mole. Or something.', 'We’ve seen it, and we go around it. Point if you’d rather not say.'],
  [/fat|weight|size|big|belly|stretch/, 'What about my body?', 'What about it? The table’s wide and it goes up and down.'],
  [/old\b|too old|age\b|gray|grey|menopause|i(['’]| a)?m [4-9]\d|[4-9]\d years/, 'Am I too old for this?', 'No. Gray hair comes out like any other. Skin gets thinner, so we go slower.'],
  [/teen|daughter|under 18|\b1[2-7]\b/, 'Can my daughter come?', 'Yes, with you in the building. Under 18 we do faces, underarms and legs.'],
  [/\bmen\b|\bman\b|\bguys?\b|\bmale\b|husband|boyfriend/, 'Do you do men?', 'Yes. Backs, chests, shoulders and brows.'],
  [/trans|nonbinary|non-binary|pronoun|gender|gay|queer/, 'Will I be okay here?', 'Yes. Tell us your name and the words you’d like us to use, and we’ll use them.'],
  [/sex|tonight|date\b/, 'And, um, tonight?', 'Give it a day or two. Skin needs to close up first.'],
  [/gym|work out|yoga|run|swim|pool|bath|sauna/, 'Can I work out after?', 'Tomorrow evening at the soonest. Sweat and rubbing are what make bumps.'],
  [/price|cost|much|money|\$|tip/, 'What does it cost?', 'A Brazilian is $95 and a bikini line is $55. Tip if you’d like to. We don’t watch.'],
  [/late|cancel|move|resched/, 'What if I can’t make it?', 'Free to cancel until 24 hours before. If you’re late, call. Ten minutes we can make up.'],
  [/thick|darker|grow back|coarse/, 'Will it grow back thicker?', 'No. It comes back softer, and there’s less of it every time.'],
  [/park|car\b|bus\b|train|marta/, 'Where do I park?', 'Behind the building. Nobody sees which door you came out of.'],
  [/how long|lasts?\b|grow|come back/, 'How long does it last?', 'Three to five weeks. It comes back softer.'],
  [/wax|sugar|hot|burn/, 'Is it hot?', 'No, it’s about as warm as you are. Sugar, lemon and water.'],
  [/kid|baby|child|toddler/, 'I’d have to bring my kid.', 'Bring them. There’s a chair and a box of crayons.'],
  [/nervous|scared|anxious|panic|embarrass|shy/, 'I’m embarrassed.', 'So was nearly everybody, the first time. It wears off in about four minutes.']
]
const OWN = [/sock|shoe/, /cry|scream|swear/, /period|tampon|menstr/, /talk|chat|quiet|silen/, /stop|halfway|quit/, /fart|gas|toot/, /naked|undress|underwear|clothes|shirt|bra\b/, /normal|look like|ugly|weird|different/, /friend|bring|with me|alone/, /shav|razor/, /backs?\b|butt|behind|crack/]
const ASKED = items.map((li, i) => [OWN[i], $('button span', li).innerHTML.replace('<br>', ' '), $('p', li).textContent]), ANSWERS = [...ASKED.slice(0, 7), ...MORE, ...ASKED.slice(7)]
$('#ask').addEventListener('submit', e => {
  e.preventDefault(); const q = $('#mine').value.trim().toLowerCase(), box = $('.heard'); box.textContent = ''; const add = (t, s) => { const el = document.createElement(t); el.textContent = s; box.append(el) }
  if (!q) { $('#mine').focus(); return add('span', 'Go on. Nobody can hear you.') }
  const hit = ANSWERS.find(a => new RegExp(`(^|[^a-z0-9])(${a[0].source})`).test(q)); if (hit) { add('b', hit[1]); add('span', hit[2]) } else { add('b', 'That’s a new one.'); add('span', 'We don’t have it written down. Text it to 404.555.0166, no name needed, and a person will answer.') }
})

/* ---- the card ---- */
const form = $('#book'), sent = $('.sent'), need = { call: v => v ? '' : 'Any name will do.', text: v => v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That looks a few digits short.' : 'We need this to text you a time.' }
const check = id => { const el = $('#' + id), w = need[id](el.value.trim()); $('#e-' + id).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const id in need) $('#' + id).addEventListener('input', () => { if ($('#' + id).getAttribute('aria-invalid') === 'true') check(id) })
form.addEventListener('submit', e => {
  e.preventDefault(); const bad = Object.keys(need).filter(id => !check(id)); if (bad.length) return $('#' + bad[0]).focus()
  const know = $$('[name=know]:checked').map(i => i.value), said = know.length ? ' ' + know.map((k, i) => i ? k : k[0].toUpperCase() + k.slice(1)).join('; ') + '.' : ''
  $('.slip').textContent = `${$('#call').value.trim()}. ${$('#what').value.split(',')[0]}, ${$('#where').value}.${said}`; form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('.text').addEventListener('click', () => { sent.hidden = true; form.hidden = false; $('#call').focus() })
document.fonts.ready.then(start); start()
