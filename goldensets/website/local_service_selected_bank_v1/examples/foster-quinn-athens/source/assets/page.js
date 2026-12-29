const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]

/* ---- who is listening ----
   start: how they feel before you say anything. want: what would turn them, and how far.
   ask: what they think while it is missing. got: what they think when they see it. */
const JURY = [
  { is: 'The knitting', start: -.1, want: { witness: .45, photo: .35 }, ask: { witness: 'One side will say green. So will the other.', photo: 'I’d sooner see it than hear about it.' }, got: { witness: 'A stranger stood there in the rain and saw it. That counts.', photo: 'There. Now I can see the corner.' }, sore: 'party', bad: 'That’s a lot of party for a broken arm.', own: 'One good afternoon in three weeks. I’d have posted it too.', done: 'It hangs together. No dropped stitches.' },
  { is: 'The blue cap', start: -.85, want: { van: .85, photo: .3 }, ask: { van: 'I drive for a living. How fast was that truck going?', photo: 'Where did the truck end up? Show me.' }, got: { van: 'Forty-one in a thirty-five. I know that hurry.', photo: 'That’s the front corner. So the truck did the hitting.' }, sore: 'text', bad: 'A new car. There it is.', own: 'Fair enough. I’ve said worse about my dispatcher.', done: 'That driver was running late. You can tell.' },
  { is: 'The lunch bag', start: -.05, want: { xray: .6, witness: .2 }, ask: { xray: 'How bad a break? Could they still work?', witness: 'Did nobody stop?' }, got: { xray: 'That’s not six weeks. That’s a season off work.', witness: 'Good. Somebody stopped.' }, sore: 'party', bad: 'Well enough to go to a party, then.', own: 'So the niece carried the cake. Fine.', done: 'I’d have lost my job over that arm.' },
  { is: 'The paperback', start: -.35, want: { photo: .6, phone: .3 }, ask: { photo: 'When, exactly? Nobody has said.', phone: 'And the three minutes before that?' }, got: { photo: 'Eight minutes to six, and the road is wet. Now I have somewhere to start.', phone: 'Nothing between 5:12 and 6:04. So nobody was texting.' }, sore: 'fine', bad: 'There’s a hole in the story, and they walked around it.', own: 'They showed me the hole before I fell in it.', done: 'The times line up. I checked twice.' },
  { is: 'The coat', start: -.55, want: { van: .4, xray: .35 }, ask: { van: 'Who hit who? Just say it.', xray: 'So what are we being asked for?' }, got: { van: 'That’s a number. Thank you.', xray: 'All right. That I can see from here.' }, sore: 'text', bad: 'I took a day off work for this?', own: 'Good. Say it and move on.', done: 'We could be out of here by four.' },
  { is: 'The cane', start: .25, want: { xray: .4, officer: .2 }, ask: { xray: 'I know what a bad break is. Is this one?', officer: 'Who came? Somebody always writes it down.' }, got: { xray: 'Mine still aches when it rains.', officer: 'The officer remembers them holding that arm.' }, sore: 'fine', bad: '“I’m fine.” It’s right there in the ambulance notes.', own: 'I said I was fine too, the day I fell. You do.', done: 'They’ll feel that arm every winter.' },
  { is: 'The garden gloves', start: -.25, want: { officer: .5, photo: .35 }, ask: { officer: 'Says it was raining. Who else says so?', photo: 'Damp road, or standing water?' }, got: { officer: 'The officer was standing in it. It was raining.', photo: 'Look at that shine. Nothing stops quickly on that.' }, sore: 'party', bad: 'Looks like a nice day out.', own: 'You still have a life with one arm. You have to.', done: 'Rain, light, truck. All right.' },
  { is: 'The umbrella', start: -.45, want: { phone: .4, van: .35 }, ask: { phone: 'In rain like that, were both hands on the wheel?', van: 'If it was that wet, who was hurrying?' }, got: { phone: 'Nothing on the phone the whole way. Good.', van: 'Six over the limit, in the wet. No.' }, sore: 'fine', bad: 'So which is it, fine or broken?', own: 'Shock does that. And they told us themselves.', done: 'They were careful. It didn’t help them.' },
  { is: 'The red bag', start: 0, want: { witness: .4, officer: .2 }, ask: { witness: 'Somebody saw. Somebody always sees.', officer: 'What did the officer see?' }, got: { witness: 'And that stranger wants nothing from anybody.', officer: 'The officer has no side in this.' }, sore: 'text', bad: '“Buy me a new car.” So that’s what this is about.', own: 'I’ve sent worse. And they read it out themselves.', done: 'I’d want somebody to believe me, too.' },
  { is: 'The newspaper', start: -1.35, want: { van: .45, witness: .4 }, ask: { van: 'Everybody sues. What did the company do wrong?', witness: 'A cousin, was it? Or somebody real?' }, got: { van: 'So the company had that number all along.', witness: 'Doesn’t know either one of them. Hm.' }, sore: 'text', bad: 'Knew it.', own: 'Well. Nobody made them say it.', done: 'I still think people sue too much.' },
  { is: 'The coffee', start: -.4, want: { phone: .7, van: .1 }, ask: { phone: 'They were on their phone. Everyone is.', van: 'And the driver? Looking at a phone, too?' }, got: { phone: 'Huh. They weren’t on their phone.', van: 'So it was the truck.' }, sore: 'party', bad: 'Four pictures. Laughing in every one.', own: 'Nobody posts the bad nights.', done: 'I’d have bet money on that phone.' },
  { is: 'The legal pad', start: -.45, want: { officer: .4, witness: .4 }, ask: { officer: 'Who wrote it down at the time? I would have.', witness: 'I’m counting who says green. So far, one.' }, got: { officer: 'Rain. That’s two people now.', witness: 'Green. That’s two people now.' }, sore: 'fine', bad: 'They left that out. I’ve underlined it.', own: 'They told us the bad part themselves. I wrote that down, too.', done: 'Two columns. One is a lot longer.' }
]
const LOUDEST = { text: 8, fine: 5, party: 10 }, UNEVEN = [.05, -.06, .08, 0, -.05, .06, -.07, .04, -.03, .09, 0, -.06]

const shown = [], sore = {}   // exhibits in the order you put them up; what you did about each sore spot
let picked = -1
const mood = i => { const j = JURY[i]; let m = j.start; for (const e of shown) m += .1 + (j.want[e] || 0); for (const k in sore) m += sore[k] === 'own' ? (j.sore === k ? .1 : -.03) : (j.sore === k ? -1 : -.25); return m }
const stance = i => { const m = mood(i), away = Math.min(1, Math.max(0, (.45 - m) / 1.3)); return { turn: away * 1.1 + UNEVEN[i] * (away > .05 ? 1 : .5), lean: Math.max(-.07, Math.min(.05, m * .07)) } }
function thought(i) {
  const j = JURY[i]
  if (sore[j.sore] === 'found') return j.bad
  const miss = Object.keys(j.want).sort((a, b) => j.want[b] - j.want[a]).find(e => !shown.includes(e))
  return miss ? j.ask[miss] : sore[j.sore] && j.is !== 'The newspaper' ? j.own : j.done
}

/* ---- the box ---- */
const hall = $('#room'), box = $('#box'), seats = $('#seats'), calm = matchMedia('(prefers-reduced-motion: reduce)')
let court = null
try { court = openCourt() } catch (e) { console.warn(e) }
if (!court) box.hidden = true
let from = JURY.map(() => ({ turn: 0, lean: 0 })), to = from, now = from, glow = 0, glowTo = 0, spot = [0, 0, 0], began = 0, last = 0, ticking = false, moving = false, size
function measure() {
  const w = hall.clientWidth, h = hall.clientHeight, small = w < 700, dots = Math.min(devicePixelRatio || 1, small ? 2 : 1.5), scale = Math.min(w / (small ? 20.6 : 25), h / 11.8)
  size = { w: Math.round(w * dots), h: Math.round(h * dots), x: w / 2 * dots, y: (h - scale * (small ? 3.3 : 3)) * dots, scale: scale * dots, yaw: 0, pitch: small ? .42 : .32, dots }
}
const aim = () => court.set({ ...size, pick: glow, at: spot })
function place() {
  const s = size.dots, at = p => court ? court.project(p).map(v => v / s) : [size.x / s + p[0] * size.scale / s, size.y / s - (p[1] - 3) * size.scale / s * .95 + p[2] * size.scale / s * .3], edge = at([0, 4.25, .6])[1]
  $$('button', seats).forEach((b, i) => {
    const [x, y, z] = seat(i), half = Math.max(22, size.scale / s * 1.15), mid = at([x, y + 2.4, z])[0], foot = i < 6 ? at([x, y + 1, z + .8])[1] : edge - 2
    let top = at([x, y + 3.75, z - 1])[1]; top = Math.min(top, foot - 44)
    b.style.cssText = `left:${mid - half}px;width:${half * 2}px;top:${top}px;height:${foot - top}px`
  })
}
function tick(t) {
  if (moving) {
    if (t - last < 30) return requestAnimationFrame(tick)
    last = t; began ||= t
    let busy = false
    now = to.map((b, i) => { const a = from[i], p = Math.min(1, Math.max(0, (t - began - Math.abs(i % 6 - 2.5) * 45 - (i > 5) * 60) / 620)), e = p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; if (p < 1) busy = true; return { turn: a.turn + (b.turn - a.turn) * e, lean: a.lean + (b.lean - a.lean) * e } })
    glow += (glowTo - glow) * .25
    if (!busy) { now = to; glow = glowTo; moving = false }
    court.sit(now); aim(); court.draw(5, box)
    return requestAnimationFrame(tick)
  }
  if (t - last < 30) return requestAnimationFrame(tick)
  last = t
  if (court.draw(4, box) < 44) return requestAnimationFrame(tick)
  ticking = false
}
function turn() {
  if (!court) return
  from = now; to = JURY.map((_, i) => stance(i)); began = 0
  if (calm.matches) { now = to; glow = glowTo; court.sit(now); aim() } else moving = true
  if (!ticking) { ticking = true; requestAnimationFrame(tick) }
}
function resize() { measure(); if (court) { aim(); if (!ticking) { ticking = true; requestAnimationFrame(tick) } } place() }

/* ---- hearing them ---- */
JURY.forEach((j, i) => seats.insertAdjacentHTML('beforeend', `<button type="button" aria-pressed="false" tabindex="${i ? -1 : 0}"></button>`))
const chairs = $$('button', seats)
const where = i => (i < 6 ? 'front row' : 'back row')
function hear(i, words) {
  picked = i; hall.classList.toggle('hearing', i >= 0); glowTo = i < 0 ? 0 : 1
  if (i >= 0) { spot = seat(i); $('#said').textContent = words || thought(i); $('#whose').textContent = `${JURY[i].is}, ${where(i)}` }
}
function tell(i, words) {
  hear(i, words); turn()
  const facing = JURY.filter((_, k) => stance(k).turn < .34).length
  $('#tally').textContent = facing < 2 ? 'Hardly anyone is facing you.' : facing < 5 ? 'A few of them have turned your way.' : facing < 8 ? 'About half of them have turned your way.' : facing < 12 ? 'Most of them are facing you. Not all.' : 'All twelve are facing you, for now.'
  chairs.forEach((b, k) => { b.setAttribute('aria-pressed', k === picked); b.setAttribute('aria-label', `${JURY[k].is}, ${where(k)}. ${stance(k).turn < .34 ? 'Facing you' : stance(k).turn < .8 ? 'Half turned away' : 'Turned away'}.`) })
  let p = 0, d = 0
  $$('.ex').forEach(b => { const n = shown.indexOf(b.dataset.ex); b.setAttribute('aria-pressed', n >= 0); $('.mark', b).textContent = n < 0 ? '' : `P-${n + 1}` })
  p = shown.length
  $$('.sore').forEach(li => { const how = sore[li.dataset.bad], m = $('.mark', li); m.textContent = !how ? '' : how === 'own' ? `P-${++p}` : `D-${++d}`; m.classList.toggle('theirs', how === 'found'); for (const r of $$('input', li)) r.checked = r.value === how; $('[value=found] + span', li).textContent = how === 'found' ? 'They found it' : 'Say nothing' })
  $('#over').hidden = !shown.length && !Object.keys(sore).length
}
seats.addEventListener('click', e => { const i = chairs.indexOf(e.target.closest('button')); if (i < 0) return; chairs.forEach((b, k) => { b.tabIndex = k === i ? 0 : -1 }); tell(i === picked ? -1 : i) })
seats.addEventListener('keydown', e => {
  const i = chairs.indexOf(document.activeElement), step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 6, ArrowDown: -6 }[e.key], n = i + step
  if (!step) return
  e.preventDefault(); if (n < 0 || n > 11 || (Math.abs(step) === 1 && (n / 6 | 0) !== (i / 6 | 0))) return
  chairs[i].tabIndex = -1; chairs[n].tabIndex = 0; chairs[n].focus(); tell(n)
})
addEventListener('keydown', e => { if (e.key === 'Escape' && picked >= 0) tell(-1) })
$$('.ex').forEach(b => b.addEventListener('click', () => {
  const e = b.dataset.ex, n = shown.indexOf(e), who = JURY.reduce((best, j, i) => (j.want[e] || 0) > (JURY[best].want[e] || 0) ? i : best, 0)
  n < 0 ? shown.push(e) : shown.splice(n, 1)
  tell(who, JURY[who][n < 0 ? 'got' : 'ask'][e])
}))
$$('.sore input').forEach(r => r.addEventListener('change', () => { sore[r.name] = r.value; const who = LOUDEST[r.name]; tell(who, JURY[who][r.value === 'own' ? 'own' : 'bad']) }))
$('#over').addEventListener('click', () => { shown.length = 0; for (const k in sore) delete sore[k]; tell(-1); $('.ex').focus({ preventScroll: true }) })

/* ---- what to bring ---- */
const KIND = {
  hurt: { long: 'Two years', rule: 'is the usual time to file in Georgia, counted from the day it happened. If a city truck or bus did it, you may have only six months to put the city on notice.', since: 'The day it happened', due: d => `Usually by ${on(later(d, 0, 24))}. If a city was involved, by ${on(later(d, 0, 6))}.`, last: d => later(d, 0, 24), have: ['Photos, with the dates still on them', 'The name of anyone who stopped', 'Every bill and letter, opened or not', 'The first page of your car insurance', 'What you were wearing, unwashed'], leave: ['Don’t post. Not even the good days.', 'Don’t delete old posts either. That looks worse, and it can be held against you.', 'Don’t give the other side’s insurer a recorded statement.'], pay: 'If we take it, we’re paid a share of what you recover: a third if it settles, forty percent if we file. Recover nothing and you owe us no fee. Court costs are separate, and you’ll see them in writing before you sign.', about: 'getting hurt' },
  sued: { long: 'Thirty days', rule: 'is the usual time to answer, counted from the day somebody handed you the papers. Do nothing and you can lose without anyone hearing your side.', since: 'The day you were handed the papers', due: d => `Answer by ${on(later(d, 30))}.`, last: d => later(d, 30), have: ['The papers, and the envelope they came in', 'The contract, if there was one', 'Every text and email with them', 'Your insurance policies. One of them may cover this.', 'The names of anyone who knows what happened'], leave: ['Don’t call them to sort it out.', 'Don’t delete anything, even if it makes you look bad.', 'Don’t leave the envelope on the counter.'], pay: 'If we take it, it’s by the hour, with a ceiling you set. We tell you before we get near it.', about: 'being sued' },
  charged: { long: 'Your court date', rule: 'is on the ticket or your bond papers. Miss it and the judge can send someone for you. After a DUI arrest you have thirty days to fight for your license.', since: 'The day you were arrested', due: d => `For a DUI, ask for your license hearing by ${on(later(d, 30))}.`, last: d => later(d, 30), have: ['The ticket or the bond papers', 'The names of anyone who was there', 'Your calendar for that day', 'Any medicine you take', 'What you’ve already said, and who you said it to'], leave: ['Don’t explain it to the police. Say you want a lawyer, then stop talking.', 'Don’t call the witnesses.', 'Don’t talk about it on the jail phone. It’s recorded.'], pay: 'If we take it, it’s one flat fee, agreed before we stand up next to you. A trial is a second fee, and you’ll know that number, too.', about: 'being charged' },
  money: { long: 'Six years', rule: 'is the usual time to sue on a written contract in Georgia. On a handshake it’s four.', since: 'The day they broke the deal', due: d => `In writing, by ${on(later(d, 0, 72))}. On a handshake, by ${on(later(d, 0, 48))}.`, last: d => later(d, 0, 72), have: ['The contract, every version of it', 'The invoices, and who paid what', 'The email where it went wrong', 'The names of everyone who signed', 'The number you’d settle for, honestly'], leave: ['Don’t send the long email.', 'Don’t delete the short ones.', 'Don’t sign anything “just for now.”'], pay: 'If we take it, it’s by the hour, with a ceiling you set. If it costs more to fight than to walk away, we’ll say so in the first hour.', about: 'the money you’re owed' }
}
const later = (d, days, months = 0) => { const n = new Date(d.getFullYear(), d.getMonth() + months, 1), end = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate(); return new Date(n.getFullYear(), n.getMonth(), Math.min(d.getDate(), end) + days) }
const on = d => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const kind = () => KIND[$('[name=kind]:checked').value], num = ['nothing', 'one thing', 'two things', 'three things', 'four things', 'five things']
function when() {
  const v = $('#day').value, out = $('#due'); if (!v) return out.textContent = ''
  const [y, m, d] = v.split('-').map(Number), day = new Date(y, m - 1, d), today = new Date(new Date().toDateString())
  out.textContent = day > today ? 'That day hasn’t come yet.' : kind().last(day) < today ? `That usually ran out on ${on(kind().last(day))}. Call us anyway, today. There are exceptions.` : kind().due(day)
}
const bringing = () => $$('#have input:checked').length
const carry = () => { const n = bringing(); $('#with').textContent = n ? `You’re bringing ${num[n]}. That’s plenty.` : '' }
function change() {
  const k = kind()
  $('#long').textContent = k.long; $('#rule').textContent = k.rule; $('#since').textContent = k.since; $('#pay').textContent = k.pay
  $('#have').innerHTML = k.have.map(t => `<li><label><input type="checkbox"><span>${t}</span></label></li>`).join(''); $('#leave').innerHTML = k.leave.map(t => `<li>${t}</li>`).join('')
  when(); carry()
}
$$('[name=kind]').forEach(r => r.addEventListener('change', change)); $('#day').addEventListener('input', when); $('#have').addEventListener('change', carry)

/* ---- asking ---- */
const form = $('form'), sent = $('.sent')
const need = { who: v => v ? '' : 'Tell us your name.', reach: v => /\S+@\S+\.\S+/.test(v) || v.replace(/\D/g, '').length >= 10 ? '' : v ? 'That doesn’t look like a whole phone number or email.' : 'How do we reach you?' }
const check = n => { const el = form[n], w = need[n](el.value.trim()); $(`#e-${n}`).textContent = w; el.setAttribute('aria-invalid', !!w); return !w }
for (const n in need) form[n].addEventListener('input', () => { if (form[n].getAttribute('aria-invalid') === 'true') check(n) })
form.addEventListener('submit', e => {
  e.preventDefault(); const bad = Object.keys(need).filter(n => !check(n)); if (bad.length) return form[bad[0]].focus()
  $('h2', sent).textContent = `Thanks, ${form.who.value.trim().split(' ')[0]}.`; $('p', sent).textContent = `We’d call ${form.reach.value.trim()} today about ${kind().about}${bringing() ? `, and you’d bring ${num[bringing()]}` : ''}.`
  form.hidden = true; sent.hidden = false; sent.focus({ preventScroll: true })
})
$('button', sent).addEventListener('click', () => { sent.hidden = true; form.hidden = false; form.who.focus() })

change(); measure(); if (court) { court.sit(now); aim() }
place(); tell(-1)
let slow; addEventListener('resize', () => { clearTimeout(slow); slow = setTimeout(resize, 120) })
