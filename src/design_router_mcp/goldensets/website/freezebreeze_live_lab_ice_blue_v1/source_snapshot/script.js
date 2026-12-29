const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)'), root = document.body
const LIGHTS = { 'Electric blue': [80, 178, 255], Violet: [172, 130, 255], Mint: [118, 240, 196], 'Crisp white': [226, 240, 255] }
const now = { fan: true, mist: false, light: false, colour: 'Electric blue' }

// ---- the ribbons: three chains of points, pinned to the grille and pushed by the air
const air = $('#air'), ctx = air.getContext('2d'), fan = $('#fan'), hero = $('#demo')
const WORDS = ['Cool air', 'for the person', 'in front of it.'], N = 24
let W = 0, H = 0, size = 80, ribbons = [], puffs = [], push = 0, running = 0, last = 0, clock = 0
let dots = 1
function measure() {
  const dpr = dots = Math.min(devicePixelRatio || 1, 1.5), slim = innerWidth <= 820; W = hero.clientWidth; H = hero.clientHeight; air.width = W * dpr; air.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  slack = !slim; const f = { x: fan.offsetLeft, y: fan.offsetTop, w: fan.offsetWidth, h: fan.offsetHeight }, at = (u, v) => [f.x + u * f.w, f.y + v * f.h]
  size = slim ? Math.min(W * .087, 42) : Math.min(W * .067, H * .114, 112); ctx.font = `800 ${size}px Gabarito`
  const pins = slim ? [[.40, .69], [.43, .745], [.46, .79]] : [[.30, .585], [.285, .655], [.30, .73]], ways = slim ? [[-.97, .22], [-.90, .44], [-.80, .62]] : [[-1, -.435], [-1, -.295], [-1, -.135]]
  ribbons = WORDS.map((text, i) => { const [x, y] = at(...pins[i]), wide = ctx.measureText(text).width, edge = slim ? 14 : Math.max(20, W * .044) - size * .2, long = slim ? wide + size * 1.5 : Math.max(wide + size * 1.3, (x - edge) / Math.abs(Math.cos(Math.atan2(ways[i][1], 1)))), step = long / (N - 1); const old = ribbons[i]
    const p = old ? old.p.map((q, k) => k ? q : { ...q }) : Array.from({ length: N }, (_, k) => ({ x: x - k * .4, y: y + k * step * .98, px: x - k * .4, py: y + k * step * .98 }))
    return { text, x, y, step, way: ways[i], p, i, long, floor: slim ? 1e5 : f.y + f.h * (.955 - i * .022), glyphs: [...text].map((c, k) => [c, ctx.measureText(text.slice(0, k)).width]) } })
  source = at(.31, .66); glowPaint()
}
let source = [0, 0], slack = true, ease = 1
function physics(dt) {
  clock += dt; push += ((now.fan ? 1 : 0) - push) * Math.min(1, dt * (now.fan ? 1.7 : 3.2))
  for (const r of ribbons) {
    const p = r.p, give = slack ? .62 + .38 * push : 1, speed = 1500 * push, still = calm.matches ? 0 : 1
    for (let k = 1; k < N; k++) { const q = p[k], s = k / (N - 1), vx = (q.x - q.px) / dt, vy = (q.y - q.py) / dt, wave = Math.sin(clock * 7.2 - s * 7 + r.i * 2.1) + .6 * Math.sin(clock * 4.1 - s * 4.2 + r.i * 5)
      const ax = (r.way[0] * speed - vx) * 5 * push - vx * .9, ay = (r.way[1] * speed - vy) * 5 * push - vy * .9 + 1500 + wave * 900 * s * push * still * ease - 1500 * push * .82
      const nx = q.x + vx * dt * .995 + ax * dt * dt, ny = q.y + vy * dt * .995 + ay * dt * dt; q.px = q.x; q.py = q.y; q.x = nx; q.y = ny; const floor = r.floor; if (q.y > floor) { q.y = floor; q.px += (q.x - q.px) * .35; q.py = q.y } }
    for (let n = 0; n < 14; n++) { p[0].x = r.x; p[0].y = r.y; for (let k = 1; k < N; k++) { const a = p[k - 1], b = p[k], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, d = (l - r.step * give) / l * (k === 1 ? 1 : .5); if (k > 1) { a.x += dx * d; a.y += dy * d } b.x -= dx * d; b.y -= dy * d } }
    p[0].px = r.x; p[0].py = r.y
  }
}
// a smooth line through the chain, from the loose end back to the grille
function line(r) { const p = r.p, out = []; let s = 0; for (let k = N - 1; k > 0; k--) { const a = p[Math.min(N - 1, k + 1)], b = p[k], c = p[k - 1], d = p[Math.max(0, k - 2)]; for (let j = 0; j < 5; j++) { const t = j / 5, t2 = t * t, t3 = t2 * t, f = (A, B, C, D) => .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t2 + (3 * B - A - 3 * C + D) * t3); out.push([f(a.x, b.x, c.x, d.x), f(a.y, b.y, c.y, d.y)]) } } out.push([p[0].x, p[0].y])
  return out.map((q, k) => { const a = out[Math.max(0, k - 1)], b = out[Math.min(out.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (k) s += Math.hypot(q[0] - out[k - 1][0], q[1] - out[k - 1][1]); return { x: q[0], y: q[1], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, s } }) }
let dark = 0
function draw() {
  ctx.clearRect(0, 0, W, H); const beam = LIGHTS[now.colour], mix = (a, b, t) => a + (b - a) * t; fog(0)
  for (const r of ribbons) {
    const c = line(r), total = c[c.length - 1].s, half = s => size * .60 * Math.min(1, .30 + .70 * Math.min(1, (total - s) / (size * 1.8)))
    const rim = (d, h) => { ctx.beginPath(); const n0 = c[0]; ctx.moveTo(n0.x + n0.tx * size * .3, n0.y + n0.ty * size * .3 + d); for (const q of c) ctx.lineTo(q.x + q.ty * half(q.s) * h, q.y - q.tx * half(q.s) * h + d); for (let k = c.length - 1; k >= 0; k--) { const q = c[k]; ctx.lineTo(q.x - q.ty * half(q.s) * h, q.y + q.tx * half(q.s) * h + d) } ctx.closePath() }
    // a soft shadow from five thin layers: far cheaper than a real blur on every frame
    ctx.fillStyle = `rgba(12,28,42,${mix(.045, .10, dark)})`; for (let n = 0; n < 5; n++) { rim(size * .25, 1.24 - n * .085); ctx.fill() }
    ctx.fillStyle = `rgb(${[0, 1, 2].map(n => Math.round(mix([238, 246, 249][n], [48, 69, 89][n], dark)))})`; rim(0, 1); ctx.fill()
    for (let k = 1; k < c.length; k++) { if (c[k - 1].s < size * .3) continue; const a = c[k - 1], b = c[k], lit = Math.max(0, Math.min(1, .76 + b.ty * .7 + Math.sin(b.s / size * 1.35 + clock * 2.2 * push + r.i * 2) * .20)), near = Math.pow(Math.max(0, 1 - (total - b.s) / (size * 7)), 1.6), v = [0, 1, 2].map(n => Math.round(mix(mix([186, 207, 219][n], [252, 254, 255][n], lit), mix([26, 44, 60][n], [58, 80, 100][n], lit) + beam[n] * near * .5, dark)))
      ctx.fillStyle = `rgb(${v})`; ctx.beginPath(); const g = half(a.s), G = half(b.s), e = .6; ctx.moveTo(a.x + a.ty * g - a.tx * e, a.y - a.tx * g - a.ty * e); ctx.lineTo(b.x + b.ty * G + b.tx * e, b.y - b.tx * G + b.ty * e); ctx.lineTo(b.x - b.ty * G + b.tx * e, b.y + b.tx * G + b.ty * e); ctx.lineTo(a.x - a.ty * g - a.tx * e, a.y + a.tx * g - a.ty * e); ctx.fill() }
    ctx.font = `800 ${size}px Gabarito`; ctx.fillStyle = dark > .5 ? '#eff7fb' : '#132738'; let k = 0; const dpr = dots
    for (const [ch, off] of r.glyphs) { if (ch === ' ') continue; const w = ctx.measureText(ch).width, s = size * .46 + off + w / 2; if (s > total - size) break; while (k < c.length - 2 && c[k + 1].s < s) k++; const a = c[k], b = c[k + 1], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, tx = a.tx + (b.tx - a.tx) * t, ty = a.ty + (b.ty - a.ty) * t; if (slack && push < .5 && Math.abs(ty) > .72) continue // hanging straight down, the letters only make scraps
      ctx.save(); ctx.setTransform(tx * dpr, ty * dpr, -ty * dpr, tx * dpr, x * dpr, y * dpr); ctx.fillText(ch, -w / 2, size * .33); ctx.restore() }
  }
  fog(1)
}
function fog(front) {
  for (const m of puffs) { if (m.front !== front) continue; ctx.globalAlpha = m.a * Math.min(1, m.t * 5) * Math.max(0, 1 - m.t / m.life); const d = m.r * (1 + m.t * 2.6); ctx.drawImage(puff, m.x - d, m.y - d, d * 2, d * 2) } ctx.globalAlpha = 1
}
const puff = document.createElement('canvas'); puff.width = puff.height = 96
function puffPaint() { const g = puff.getContext('2d'), c = dark > .5 ? LIGHTS[now.colour].map(v => Math.round(v * .55 + 90)) : [255, 255, 255], r = g.createRadialGradient(48, 48, 0, 48, 48, 48); g.clearRect(0, 0, 96, 96); r.addColorStop(0, `rgba(${c},.85)`); r.addColorStop(.45, `rgba(${c},.32)`); r.addColorStop(1, `rgba(${c},0)`); g.fillStyle = r; g.fillRect(0, 0, 96, 96) }
function mist(dt) {
  if (now.mist) for (let n = 0; n < (W > 820 ? 4 : 2); n++) if (puffs.length < 260) { const s = size * .5, up = (Math.random() - .5); puffs.push({ x: source[0] + (Math.random() - .5) * s, y: source[1] + up * size * 2.1, vx: -(260 + Math.random() * 420), vy: up * 190 + (W > 820 ? 0 : 230), r: size * (.16 + Math.random() * .30), a: 0, t: 0, front: 0, life: 1.3 + Math.random() * 1.5 }); const m = puffs[puffs.length - 1]; m.front = Math.random() < .3 ? 1 : 0; m.a = m.front ? .07 + Math.random() * .08 : .26 + Math.random() * .26 }
  for (const m of puffs) { m.t += dt; const v = .12 + .88 * push; m.x += m.vx * dt * v; m.y += (m.vy * v + 40 * (1 - push)) * dt; m.vx *= 1 - dt * .35 } puffs = puffs.filter(m => m.t < m.life)
}
// full speed while someone is playing, half speed when they stop, and after a while the ribbons hold still
let touched = performance.now(), skip = false
function frame(t) { running = 0; const quiet = t - touched; if (quiet > 25000) return; if (quiet > 3500 && (skip = !skip)) return wake()
  const dt = Math.min(.04, (t - last) / 1000 || .016); last = t; ease = Math.min(1, (25000 - quiet) / 4000); dark += ((now.light ? 1 : 0) - dark) * Math.min(1, dt * 6); for (let n = 0; n < 2; n++) physics(dt / 2); mist(dt); draw(); wake() }
let shown = true; function wake() { if (!running && shown && !document.hidden && !calm.matches) running = requestAnimationFrame(frame) }
function settle() { dark = now.light ? 1 : 0; push = now.fan ? 1 : 0; puffs = []; for (let n = 0; n < 420; n++) { physics(1 / 90); if (n > 260) mist(1 / 60) } draw() }
new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) { last = touched = performance.now(); wake() } }).observe(hero); document.addEventListener('visibilitychange', wake)
for (const what of ['pointermove', 'pointerdown', 'keydown']) hero.addEventListener(what, () => { if (performance.now() - touched > 25000) last = performance.now(); touched = performance.now(); wake() })
let was = null; hero.addEventListener('pointermove', e => { const b = hero.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; if (was && !calm.matches) for (const r of ribbons) for (const q of r.p) { const d = Math.hypot(q.x - x, q.y - y); if (d < size) { const f = (1 - d / size) * .5; q.px -= Math.max(-14, Math.min(14, (x - was[0]) * f)); q.py -= Math.max(-14, Math.min(14, (y - was[1]) * f)) } } was = [x, y] })

// ---- the light in the tank, tinted
const glow = $('#glow'), gx = glow.getContext('2d'), pics = {}
const pic = n => pics[n] ||= Object.assign(new Image(), { src: `assets/${n}-light.webp`, onload: glowPaint })
function glowPaint() { const p = pic(body); if (!p.complete || !p.naturalWidth) return; gx.globalCompositeOperation = 'copy'; gx.drawImage(p, 0, 0, 900, 1050); gx.globalCompositeOperation = 'multiply'; gx.fillStyle = `rgb(${LIGHTS[now.colour]})`; gx.fillRect(0, 0, 900, 1050) }

// ---- the three switches
let body = 'cream'
function line1() { const { fan, mist, light } = now
  if (!fan && !mist && !light) return 'Your desk, without it.'
  if (light && !fan) return `Just the light. ${now.colour}, sitting quietly in the water.`
  if (light) return mist ? 'Fan, mist and light, all at once.' : `The light sits in the water. This is ${now.colour.toLowerCase()}.`
  if (mist) return fan ? 'Water from the tank, carried out as a fine mist.' : 'Mist with the fan off. It hangs around the grille.'
  return 'A tabletop fan with a water tank on top. It plugs into USB-C.' }
function show() { root.classList.toggle('on', now.fan); root.classList.toggle('hot', !now.fan && !now.light && !now.mist); root.classList.toggle('night', now.light); for (const k of ['fan', 'mist', 'light']) $(`#k-${k}`).setAttribute('aria-pressed', now[k]); $('#lights').hidden = !now.light; $('#say').textContent = line1(); root.style.setProperty('--beam', `rgb(${LIGHTS[now.colour]})`); glowPaint(); setTimeout(puffPaint, 250); mine(); if (calm.matches) settle(); else wake() }
for (const k of ['fan', 'mist', 'light']) $(`#k-${k}`).addEventListener('click', () => { now[k] = !now[k]; show() })
$('#lights').append(...Object.entries(LIGHTS).map(([name, c]) => { const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'radio', name: 'light', value: name, checked: name === now.colour }), s = document.createElement('span'); i.setAttribute('aria-label', name); s.style.setProperty('--c', `rgb(${c})`); l.append(i, s); return l }))
$('#lights').addEventListener('change', e => { now.colour = e.target.value; show() })

// ---- the chair and the desk, seen from above
const room = $('#room'), you = $('#you'), hub = { x: 460, y: 288 }, seat = { x: 250, y: 470 }; let facing = 180
const SVG = 'http://www.w3.org/2000/svg', wisps = [-13, 0, 13].map(d => { const p = document.createElementNS(SVG, 'path'); p.setAttribute('stroke', '#fff'); p.setAttribute('stroke-width', 7); p.dataset.d = d; $('#breeze').append(p); return p }), hairs = [-40, -20, 0, 20, 40].map(d => { const p = document.createElementNS(SVG, 'path'); p.dataset.d = d; $('#hair').append(p); return p })
const rad = d => d * Math.PI / 180, turnTo = (a, b) => ((b - a + 540) % 360) - 180
function place() {
  const dx = seat.x - hub.x, dy = seat.y - hub.y, far = Math.hypot(dx, dy), way = Math.atan2(dy, dx) * 180 / Math.PI, off = Math.abs(turnTo(facing, way)), hit = off < 24 && far < 330, faint = off < 24 && !hit
  $('#feel').textContent = hit ? 'There it is. Right in the face.' : faint ? 'You’re lined up, but a long way off. We haven’t measured how far it reaches, so pull the chair in.' : off > 120 ? 'Behind it there’s nothing at all.' : 'Nothing over here. It’s blowing past you.'; $('#turn').disabled = off < 6; $('#turn').hidden = hit || faint
  you.style.transform = `translate(${seat.x / 900 * room.clientWidth}px, ${seat.y / 640 * room.clientWidth * 640 / 900}px) translate(-50%, -50%) rotate(${way + 90}deg)`; $('#top').style.setProperty('--r', `${facing - 90}deg`)
  hairs.forEach(p => { const a = rad(+p.dataset.d - 90), x = Math.cos(a) * 17, y = Math.sin(a) * 17 - 4; p.setAttribute('d', hit ? `M${x} ${y}q${x * .3 + 5} 24 ${x * .8 - 4} ${46 + Math.abs(x)}` : `M${x} ${y}q${x * .3} -2 ${x * .5} 9`) })
}
let sway = 0; function wisp(t = 0) { const len = 300; wisps.forEach((p, i) => { const a = rad(facing + +p.dataset.d), n = [-Math.sin(a), Math.cos(a)]; let d = ''; for (let k = 0; k <= 14; k++) { const s = 62 + len * k / 14, w = Math.sin(k * .8 - t / 190 + i * 2) * (2 + k * .7); d += `${k ? 'L' : 'M'}${(hub.x + Math.cos(a) * s + n[0] * w).toFixed(1)} ${(hub.y + Math.sin(a) * s + n[1] * w).toFixed(1)}` } p.setAttribute('d', d); p.setAttribute('stroke-dasharray', '46 30'); p.setAttribute('stroke-dashoffset', -t / 5); p.setAttribute('opacity', .9) }) }
new IntersectionObserver(([e]) => { cancelAnimationFrame(sway); wisp(); if (e.isIntersecting && !calm.matches) { let n = 0; const go = t => { if (n++ % 3 === 0) wisp(t); sway = requestAnimationFrame(go) }; sway = requestAnimationFrame(go) } }).observe(room)
const move = (x, y) => { x = Math.max(130, Math.min(770, x)); y = Math.max(115, Math.min(525, y)); if (x > 250 && x < 670 && y > 134 && y < 454) { const l = x - 250, r = 670 - x, t = y - 134, b = 454 - y, m = Math.min(l, r, t, b); if (m === l) x = 250; else if (m === r) x = 670; else if (m === t) y = 134; else y = 454 } seat.x = x; seat.y = Math.max(115, y); place() }
let held = false; you.addEventListener('pointerdown', e => { held = true; you.setPointerCapture(e.pointerId) }); for (const t of ['pointerup', 'pointercancel']) you.addEventListener(t, () => { held = false })
you.addEventListener('pointermove', e => { if (!held) return; const b = $('#plan').getBoundingClientRect(); move((e.clientX - b.left) / b.width * 900, (e.clientY - b.top) / b.height * 640) })
you.addEventListener('keydown', e => { const d = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -28], ArrowDown: [0, 28] }[e.key]; if (d) { e.preventDefault(); move(seat.x + d[0], seat.y + d[1]) } })
$('#turn').addEventListener('click', () => { const way = Math.atan2(seat.y - hub.y, seat.x - hub.x) * 180 / Math.PI; facing += turnTo(facing, way); place(); $('#turn').blur(); you.focus({ preventScroll: true }) })

// ---- yours
function mine() { const c = $('[name=body]:checked').value; $('#mine').textContent = `${c === 'cream' ? 'Cream, with the tan strap' : 'Black, with the black strap'}, and the light on ${now.colour.toLowerCase()}.` }
function dress() { body = $('[name=body]:checked').value; $('.still').src = `assets/${body}.webp`; $('.spin').src = `assets/${body}-on.webp`; $('.still').alt = `A ${body} tabletop fan with a clear water tank on top, five buttons, a round grille and a carrying strap.`; glowPaint(); mine() }
document.querySelectorAll('[name=body]').forEach(i => i.addEventListener('change', dress))
const mail = $('#mail'), good = () => /^\S+@\S+\.\S+$/.test(mail.value.trim()), check = () => { const ok = good(); $('#mail-no').textContent = ok ? '' : mail.value.trim() ? 'That email is missing something.' : 'We need an email to tell you.'; mail.setAttribute('aria-invalid', !ok); return ok }
mail.addEventListener('input', () => { if ($('#mail-no').textContent) check() })
$('#form').addEventListener('submit', e => { e.preventDefault(); if (!check()) return mail.focus(); const box = $('.note'), old = [...box.childNodes], h = Object.assign(document.createElement('p'), { id: 'mine', tabIndex: -1, textContent: `${$('[name=body]:checked').value === 'cream' ? 'Cream' : 'Black'} it is.` }), p = Object.assign(document.createElement('p'), { textContent: `This page is a design sample, so nothing was sent and ${mail.value.trim()} stays on your screen.` }), b = Object.assign(document.createElement('button'), { type: 'button', className: 'go', textContent: 'Go back' }); b.style.marginTop = '1.2rem'; const pickers = document.querySelectorAll('[name=body]'); pickers.forEach(i => { i.disabled = true }); box.replaceChildren(h, p, b); h.focus(); b.onclick = () => { box.replaceChildren(...old); pickers.forEach(i => { i.disabled = false }); mail.focus() } })

const again = () => { measure(); place(); if (calm.matches) settle(); else { last = performance.now(); wake() } }
let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { ribbons = []; again() }, 120) })
puffPaint(); show(); place(); document.fonts.load('800 80px Gabarito').finally(() => { ribbons = []; again() })
