const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const plan = { height: 6, lattice: false, boards: 'tight', face: 'them', ground: 'flat', age: false, clock: 18, brace: 'up', wide: 4 }

/* ---- choices ---- */
const CHOICES = {
  height: [[4, '4 ft'], [5, '5 ft'], [6, '6 ft']],
  boards: [['tight', 'Tight'], ['both', 'Both sides'], ['gaps', 'Gaps'], ['flat', 'Sideways']],
  face: [['them', 'Them'], ['us', 'You']],
  ground: [['flat', 'Flat'], ['rake', 'Hill, follow it'], ['step', 'Hill, step it']],
  brace: [['up', 'Going up'], ['down', 'Going down'], ['none', 'Left out']]
}
for (const box of $$('[data-of]')) {
  const of = box.dataset.of
  box.innerHTML = CHOICES[of].map(([v, name]) => `<label><input type="radio" name="${of}" value="${v}" ${plan[of] === v ? 'checked' : ''}>${name}</label>`).join('')
  box.addEventListener('change', e => { plan[of] = of === 'height' ? +e.target.value : e.target.value; of === 'brace' ? gate() : build() })
}
for (const k of ['lattice', 'age']) $(`[name=${k}]`).addEventListener('change', e => { plan[k] = e.target.checked; build() })
$('#clock').addEventListener('input', e => { plan.clock = +e.target.value; $('#time').textContent = clock(plan.clock); if (yard) { yard.clock(plan.clock); wake() } })

/* ---- the picture ---- */
const canvas = $('.yard canvas'), slider = $('.walk input')
let yard = null, at = 0, want = 0, frame = 0
try { yard = openYard(canvas) } catch { yard = null }
if (!yard) canvas.hidden = $('.walk').hidden = true
function size() {
  const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r)
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
}
function paint() {
  frame = 0
  const far = want - at
  at = calm.matches || Math.abs(far) < .002 ? want : at + far * .11
  const small = canvas.clientWidth < 700
  yard.draw(at * 1.02, { lift: small ? .3 : .24, fov: small ? 58 : 40, reach: small ? 19.5 : 18.5, aim: 3.1 })
  if (at !== want) wake()
}
const wake = () => { if (yard && !frame) frame = requestAnimationFrame(paint) }
function walk(to, slide = true) {
  want = Math.max(-1, Math.min(1, to))
  if (slide) slider.value = Math.round(want * 100)
  slider.setAttribute('aria-valuetext', want < -.6 ? 'In your yard' : want > .6 ? 'In their yard' : 'Standing on the line')
  $('.yard').classList.toggle('there', Math.abs(want) > .35) // you’ve gone to look; the headline can stop asking
  $$('.walk button').forEach(b => b.setAttribute('aria-pressed', Math.abs(+b.dataset.go - want) < .4))
  wake()
}
slider.addEventListener('input', () => walk(slider.value / 100, false))
$$('.walk button').forEach(b => b.addEventListener('click', () => walk(+b.dataset.go)))
let held = null
canvas.addEventListener('pointerdown', e => { held = { x: e.clientX, from: want }; canvas.setPointerCapture(e.pointerId) })
canvas.addEventListener('pointermove', e => { if (held) walk(held.from - (e.clientX - held.x) / Math.min(canvas.clientWidth * .55, 520)) })
for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => held = null)

/* ---- the sun on the tomatoes: a plant half its height up, four feet from the fence ---- */
function sunHours() {
  const open = { tight: 0, both: .06, gaps: .43, flat: .08 }[plan.boards]
  let had = 0, lost = 0, from = 0
  for (let t = 7; t < 20.8; t += 1 / 12) {
    const [x, y] = sunAt(t); if (y < .14) continue
    if (x > 0 && 2.3 + 22.8 * y / x < 13) continue // still behind their own house
    had += 1 / 12
    if (x >= 0) continue
    const hit = 2.3 + 4.2 * y / -x, blocked = hit < plan.height ? 1 - open : plan.lattice && hit < plan.height + 1 ? .5 : 0
    lost += blocked / 12
    if (blocked && !from) from = t
  }
  return { had, lost, from }
}
const clock = t => { const m = Math.round(t * 60 / 5) * 5, h = Math.floor(m / 60); return `${(h + 11) % 12 + 1}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''} ${h < 12 ? 'am' : 'pm'}` }
const hours = n => { const q = Math.round(n * 4) / 4, w = Math.floor(q), f = ['', '¼', '½', '¾'][(q - w) * 4]; return q < 1 ? `${q * 60} minutes` : `${w}${f} hour${q === 1 ? '' : 's'}` }

/* ---- what each side gets ---- */
function ledger() {
  const { height: h, lattice, boards, face, ground } = plan, sun = sunHours(), both = boards === 'both'
  const yours = [
    both ? ['The same fence they see.', 'Boards on both sides of the rails. It takes about a quarter more wood.'] : face === 'them' ? ['The posts and rails.', 'You gave away the smooth side. Yours has somewhere to hang a hose.'] : ['The smooth side.', 'They’ll notice who got it.'],
    boards === 'gaps' ? ['Not much hiding.', 'Two and a half inches between boards. It keeps things in, not out of sight.'] : h === 4 ? ['Hello over the top.', 'Leaning height. You can hand someone a tomato.'] : h === 5 ? ['Eyes and hats.', 'You can talk standing up, and nobody sees you sitting down.'] : ['Nobody looking in.', 'Standing or sitting. Unless their deck is higher than the lawn.'],
    ground === 'step' ? ['A way out for the dog.', 'Level panels leave ten inches of air at the low end of each one. A dog finds it in a day.'] : h === 4 ? ['A dog doing the math.', 'Four feet is a jump, for a bored one.'] : ground === 'rake' ? ['A dog that stays home.', 'The boards follow the hill, so there’s no gap to find.'] : ['A dog that stays home.', 'The boards stop an inch and a half off the grass, so they don’t rot either.']
  ]
  const left = sun.had - sun.lost
  const theirs = [
    both ? ['The same fence you see.', 'Nobody gets the back of it.'] : face === 'them' ? ['The smooth side.', 'That’s the custom, and some neighborhoods require it.'] : ['The back of your fence.', 'Posts and rails, from the kitchen, every day.'],
    [`Shade on the tomatoes from ${clock(sun.from)}.`, `About ${hours(sun.lost)} less July sun a day, out of ${hours(sun.had).replace(/ .*/, '')}. ${left >= 8 ? 'Tomatoes want eight, so they’ll be fine.' : 'Tomatoes want eight.'}`],
    boards === 'gaps' ? ['A view of your pool.', 'And you get one of their grill. Fine, if you like each other.'] : both ? ['A breeze.', 'Air comes through between the rows, and a sliver of your yard from the side.'] : boards === 'flat' ? ['Thin lines of light.', 'Half an inch between boards. Solid from the chair, less so up close.'] : h === 6 ? ['No breeze.', 'A solid wall stops the air, and a storm leans on all of it at once.'] : ['A wall, but a low one.', 'They still see your trees, and the sky over them.']
  ]
  if (lattice) theirs[2] = ['A softer top.', 'A foot of lattice lets some light through. Something will want to climb it.']
  const put = (id, list) => $(id).innerHTML = list.map(([a, b]) => `<li><p class="lead">${a}</p><p>${b}</p></li>`).join('')
  put('#yours', yours); put('#theirs', theirs)
}

/* ---- the note ---- */
const letter = $('#letter'), KIND = { tight: 'tight cedar boards', both: 'cedar boards on both sides', gaps: 'cedar pickets with gaps', flat: 'cedar boards running sideways' }
let edited = false
const grow = () => { letter.style.height = 'auto'; letter.style.height = letter.scrollHeight + 4 + 'px' }
function write() {
  if (edited) return
  const { height: h, boards, face, lattice } = plan, sun = sunHours(), side = boards === 'both' ? 'It looks the same from both sides.' : face === 'them' ? 'The good side would face you.' : 'The posts would be on your side, unless you’d mind.'
  const trade = h === 6 && boards !== 'gaps' ? 'If that’s too much, we could go five feet, or open up the top.' : 'If that’s a problem, tell me and we’ll look again.'
  letter.value = `Hi,\n\nWe’re thinking about a fence along the line between us: ${{ 4: 'four', 5: 'five', 6: 'six' }[h]} feet high${lattice ? ' with a foot of lattice on top' : ''}, ${KIND[boards]}. ${side}\n\nI looked at it from your yard first. In July it would shade your tomatoes from about ${clock(sun.from)}. ${trade}\n\nNothing is ordered. Could we walk the line together this weekend, before anybody digs?\n\nYour neighbor`
  grow()
}
letter.addEventListener('input', () => { edited = true; $('#again').hidden = false; grow() })
$('#again').addEventListener('click', () => { edited = false; $('#again').hidden = true; write(); letter.focus() })
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget
  try { await navigator.clipboard.writeText(letter.value); b.textContent = 'Copied' } catch { letter.focus(); letter.select(); b.textContent = 'Selected. Press copy.' }
  $('#did').textContent = b.textContent; clearTimeout(b.wait); b.wait = setTimeout(() => b.textContent = 'Copy the note', 2600)
})
$('#print').addEventListener('click', () => print())

function build() {
  $('#side').disabled = plan.boards === 'both'
  if (yard) { yard.set({ height: plan.height, lattice: plan.lattice, boards: plan.boards, face: plan.face, slope: plan.ground !== 'flat', step: plan.ground === 'step', age: plan.age ? 1 : 0 }); wake() }
  ledger(); write(); count()
}

/* ---- the line ---- */
$('#string').addEventListener('click', e => {
  const on = $('#plat').classList.toggle('pulled')
  e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.textContent = on ? 'Let go of the string' : 'Pull a string between the pins'
})

/* ---- the gate, seen from the back ---- */
function gate() {
  const { brace, wide } = plan, ft = 74, w = wide * ft, h = 5 * ft, x = 320 - w / 2, y = 70, tilt = brace === 'up' ? .12 * wide : brace === 'down' ? .72 * wide : .95 * wide, drop = Math.tan(tilt * Math.PI / 180) * wide * 12
  const plank = (px, py, pw, ph, i, turn = '') => `<g ${turn}><rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="url(#${pw > ph ? 'h' : 'c'}${i % 3})"/><rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="none" stroke="#5b2a10" stroke-opacity=".45"/></g>`
  const n = Math.round(w / 34), bw = w / n, post = (px, i) => plank(px, 34, 30, 446, i)
  let boards = ''; for (let i = 0; i < n; i++) boards += plank(x + i * bw, y, bw, h, i)
  const y1 = y + 58, y2 = y + h - 58, long = Math.hypot(w - 10, y2 - y1), lean = Math.atan2(y2 - y1, w - 10) * 180 / Math.PI
  const slant = brace === 'none' ? '' : brace === 'up' ? plank(x + 5, y2 - 13, long, 26, 1, `transform="rotate(${-lean} ${x + 5} ${y2})"`) : plank(x + 5, y1 - 13, long, 26, 1, `transform="rotate(${lean} ${x + 5} ${y1})"`)
  const hinge = hy => `<path d="M${x - 24} ${hy - 7}h${w * .34 + 20}l10 7-10 7h${-(w * .34 + 20)}z" fill="#23261f"/>`
  const pic = $('#gatepic'), first = !pic.innerHTML
  if (first) pic.innerHTML = `<defs>${['c0', 'c1', 'c2', 'h0', 'h1', 'h2'].map((id, k) => [id, k % 3, k > 2]).map(([id, i, flat]) => `<pattern id="${id}" width="150" height="420" patternUnits="userSpaceOnUse" patternTransform="translate(${i * 57} ${i * 90})${flat ? ' rotate(90)' : ''}"><image href="${THINGS.cedar[1]}" width="150" height="420" preserveAspectRatio="none"/><rect width="150" height="420" fill="#7a2f0a" opacity="${[.2, .34, .1][i]}"/></pattern>`).join('')}</defs><path d="M0 480H640V520H0Z" fill="#5d7f3b"/><g id="posts"></g><g class="leaf"></g><g id="latch"></g>`
  $('#posts').innerHTML = post(x - 36, 1) + post(x + w + 6, 2) + `<path d="M0 480H640" stroke="#3f5f28" stroke-width="5"/>`
  const leaf = pic.querySelector('.leaf'); leaf.innerHTML = `<g stroke="none">${boards}${plank(x, y + 38, w, 28, 0)}${plank(x, y + h - 66, w, 28, 2)}${slant}${hinge(y + 52)}${hinge(y + h - 52)}<rect x="${x + w - 34}" y="${y + 120}" width="46" height="9" rx="2" fill="#23261f"/></g>`
  leaf.style.transformOrigin = `${x}px ${y}px`; leaf.style.transform = `skewY(${tilt}deg)`
  $('#latch').innerHTML = `<path d="M${x + w + 8} ${y + 134}v-17h12v26" fill="none" stroke="#23261f" stroke-width="6"/>`
  $('#feet').textContent = `${wide} feet wide`.replace('.5', '½')
  const inch = Math.round(drop * 2) / 2, low = `${String(inch).replace(/^0?\.5/, 'half an').replace('.5', '½')} inch${inch > 1 ? 'es' : ''}`
  $('#says').innerHTML = brace === 'up' ? `<b>${wide > 4.5 ? 'It holds, for now.' : 'It latches.'}</b>${wide > 4.5 ? `Down ${low}. Past four feet we’d hang two gates, or put steel inside.` : 'The weight pushes down the board and into the bottom hinge, where the post can take it.'}` : brace === 'down' ? `<b>${low[0].toUpperCase() + low.slice(1)} low after a winter.</b>The weight pulls the board’s own nails out. Only a steel cable should run this way.` : `<b>${low[0].toUpperCase() + low.slice(1)} low, and dragging.</b>Four corners and nothing holding them square. You lift it with your foot by spring.`
}
$('#wide').addEventListener('input', e => { plan.wide = +e.target.value; gate() })

/* ---- asking ---- */
const form = $('form'), F = form.elements
function parts() {
  const feet = Math.max(8, Math.min(2000, +F.feet.value || 0)), gates = Math.max(0, Math.min(9, Math.round(+F.gates.value || 0))), per = { tight: 12 / 5.6, both: 24 / 9, gaps: 2, flat: plan.height * 2 / 8 }[plan.boards], posts = Math.ceil(feet / 8) + 1 + gates
  return { feet, gates, posts, bags: posts * 2, boards: Math.ceil(feet * per / 5) * 5, deep: (plan.height + (plan.lattice ? 1 : 0)) / 2 }
}
const count = () => { const p = parts(); $('#count').textContent = `About ${p.posts} posts, ${String(p.deep).replace('.5', '½')} feet into the ground, ${p.bags} bags of concrete and ${p.boards} boards.` }
form.addEventListener('input', e => { count(); if (e.target.getAttribute('aria-invalid')) { e.target.removeAttribute('aria-invalid'); $('.wrong').textContent = '' } })
form.addEventListener('submit', e => {
  e.preventDefault()
  const bad = !F.name.value.trim() ? [F.name, 'Tell us your name.'] : !/\S+@\S+\.\S+|(\d\D*){10}/.test(F.reach.value) ? [F.reach, 'We need a phone number or an email to answer.'] : null
  $('.wrong').textContent = bad ? bad[1] : ''
  if (bad) { bad[0].setAttribute('aria-invalid', true); bad[0].focus(); return }
  const p = parts(), box = $('.sent')
  box.innerHTML = '<p class="big"></p><p></p><p>Nothing was really sent. Gatewood is an example business.</p><button class="btn" type="button">Change something</button>'
  box.children[0].textContent = `Thanks, ${F.name.value.trim().split(' ')[0]}. Bring the neighbors.`
  box.children[1].textContent = `${p.feet} feet, ${plan.height} high, ${KIND[plan.boards]}${plan.lattice ? ', lattice on top' : ''}, ${p.gates ? p.gates + (p.gates > 1 ? ' gates' : ' gate') : 'no gate'}. We’d answer at ${F.reach.value.trim()}.`
  form.hidden = true; box.hidden = false; box.focus()
  box.lastChild.addEventListener('click', () => { box.hidden = true; form.hidden = false; F.name.focus() })
})

$('#time').textContent = clock(plan.clock)
build(); gate(); walk(0)
if (yard) yard.ready.then(() => { size(); yard.clock(plan.clock); wake(); new ResizeObserver(() => { size(); wake() }).observe(canvas) })
document.fonts.ready.then(grow); addEventListener('resize', grow)
