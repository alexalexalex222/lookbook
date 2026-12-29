// The room is painted once into a canvas. People, shoes and bags are SVG on top,
// and only move while the clock does (plus a couple of seconds after).
'use strict'

const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const END = 75 // ten minutes early, the hour, five for shoes

const gym = $('.gym'), floor = $('#floor'), life = $('#life'), opener = $('.opener')
const lesson = $('.lesson'), stage = $('.stage'), scrub = $('#scrub'), play = $('#play')

let chosen = { day: 'Tuesday', time: '19:00', track: 'Striking' }
let room, cast, bags, tags
let goal = 0, shown = 0, phase = 0.4, aliveUntil = 0, frame = 0, before = 0
let playing = false, onScreen = true
const NOT_OURS = -99
let ourScroll = NOT_OURS // where we last put the page, so our own scrolling is not read back

/* what is happening to you, minute by minute */

const STORY = [
  [0, 'You’re at the door. I’m on the desk. Yes, we saw you through the window. Come in.'],
  [3, 'Shoes come off at the edge of the mat. That is the whole shoe question.'],
  [7, 'You fill your bottle and stand next to the water, which is where new people stand.'],
  [10, 'Everyone skips rope. You trip. So did the person next to you, ten seconds ago.'],
  [18, 'Stance. Left foot forward, hands by your cheeks. The coach comes over and tucks your elbow in.'],
  [22, 'Your partner has done this for a year. They hold the pads. You miss the first three. Everyone does.'],
  [30, 'Swap. You hold the pads and they hit the pads. Nobody is hitting you.'],
  [36, 'Water. Nobody is timing how long you take.'],
  [40, 'Half hit bags, half stay on pads. You get a bag. Hit as softly as you like. It doesn’t mind.'],
  [48, 'Two regulars spar in the ring. You don’t. You stand at the side and watch, which is allowed.'],
  [54, 'One more round on the pads. Your arms weigh about as much as a sofa.'],
  [62, 'Everyone sits down against the wall. So does the one who looked like they never get tired.'],
  [68, 'Someone asks if you’re coming next week. You hear yourself say probably.'],
  [73, 'Shoes back on. That was the whole thing, and you did it.'],
]
const OTHERWISE = {
  grappling: {
    10: 'The warm-up is sliding across the mat on your back. It’s called shrimping and it looks silly on everyone.',
    18: 'First lesson: tap twice on your partner or the mat, and everything stops at once.',
    22: 'Your partner has done this for a year. They let you work. You get stuck. Everyone does.',
    30: 'You learn one way out from underneath. You forget it. They show you again.',
    40: 'Slow rounds from one position, with someone new. Tap early. Nobody keeps score.',
    48: 'You sit this one out by the wall. People do.',
    54: 'One more round. You remember about half of the way out. Half is good.',
  },
  foundations: {
    10: 'Everyone skips rope. You trip. Most of this room trips, which is why it’s called Foundations.',
    18: 'The coach names things as you do them: jab, cross, guard. There is no quiz.',
    22: 'You’re paired with someone a few months ahead of you. They hold the pads. You miss. Fine.',
    40: 'You get a bag, at half speed. Slow and straight beats hard.',
    48: 'The coach shows the next move in the middle of the mat. You copy it, badly at first.',
  },
}
const kind = () => chosen.track.toLowerCase()
const moments = () => STORY.map(([at, text]) => [at, OTHERWISE[kind()]?.[at] || text])

/* the room, measured */

function measure(pxW, pxH) {
  const upright = pxW < pxH * 1.15
  const scale = upright ? Math.min(pxW / 700, pxH / 1000) : Math.min(pxW / 1440, pxH / 660)
  const w = pxW / scale, h = pxH / scale
  // people are larger than life, more so on short screens
  const r = { pxW, pxH, upright, scale, w, h, size: upright ? 1.34 : clamp(1.2 / scale, 1.28, 1.55) }
  r.at = ([u, v]) => [r.mat.x + u * r.mat.w, r.mat.y + v * r.mat.h]
  const spread = (j, n, from, to) => from + (to - from) * j / (n - 1)
  // your shoes go mid-row
  const place = i => [5, 0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11][i]
  const inLine = i => [2, 0, 1, 3, 4, 5][i] // you're third for water
  // nobody stands on a grid: a steady wobble from -1 to 1
  r.wobble = (i, n = 0) => ((i * 53 + n * 29 + 11) % 19 - 9) / 9

  if (upright) {
    r.mat = { x: 26, y: 356, w: w - 52, h: h - 356 - 180 }
    r.rubber = { x: 14, y: 30, w: w - 28, h: 314 }
    r.ring = { x: w - 296, y: 52, s: 274 }
    r.bags = [0, 1, 2, 3, 4, 5].map(j => [116 + (j % 3) * (w - 468) / 2, 128 + Math.floor(j / 3) * 144])
    r.bagSide = () => [-48, 0, 0]
    r.doorOut = [w * 0.44, h + 50]
    r.doorIn = [w * 0.44, h - 56]
    r.desk = { x: w - 214, y: h - 92, w: 170, h: 46 }
    r.host = [w - 128, h - 26, -90]
    r.water = [w - 44, h - 128]
    r.showers = { x: 14, y: h - 126, w: 178, h: 112 }
    r.bench = { x: w * 0.56, y: h - 56, w: 76, h: 26 }
    const edge = r.mat.y + r.mat.h
    r.shoe = i => [spread(place(i), 12, 48, w - 100), edge + 26]
    r.atShoes = i => [spread(place(i), 12, 48, w - 100), edge - 6 - (place(i) % 2) * 48]
    r.sit = i => [i % 2 ? w - 36 : 36, spread(Math.floor(i / 2), 6, r.mat.y + 44, edge - 40) + r.wobble(i) * 12, (i % 2 ? 180 : 0) + r.wobble(i, 1) * 12]
    r.queue = i => [w - 104 - inLine(i) * 70, h - 128]
    r.warm = i => [[0.2, 0.5, 0.8][i % 3] + r.wobble(i) * 0.04, [0.14, 0.38, 0.62, 0.86][Math.floor(i / 3)] + r.wobble(i, 1) * 0.03]
    r.row = i => [[0.2, 0.5, 0.8][i % 3] + r.wobble(i, 2) * 0.04, [0.34, 0.52, 0.7, 0.88][Math.floor(i / 3)] + r.wobble(i, 3) * 0.025]
    r.pair = [[0.27, 0.34], [0.73, 0.2], [0.73, 0.5], [0.27, 0.66], [0.73, 0.8], [0.27, 0.9]]
    r.front = [0.5, 0.1]
    r.first = [[w * 0.6, h - 96], [w * 0.31, h - 100], [w - 338, 210]] // the mat is all headline at first
    r.watch = i => [r.ring.x - 150 + (i % 5) * 92, r.mat.y + 30 + Math.floor(i / 5) * 84 + (i % 2) * 14]
    r.labels = [['Ring', r.ring.x + 137, 346], ['Bags', 116 + (w - 468) / 4, 200], ['Water', w - 44, h - 158], ['Showers', 103, h - 24], ['Front desk', w - 129, h - 100], ['Door', w * 0.44 + 82, h - 24]]
  } else {
    const side = 336
    r.mat = { x: 252, y: 48, w: w - 252 - side, h: h - 48 - 20 }
    r.rubber = { x: w - side + 10, y: 30, w: side - 24, h: h - 44 }
    r.ring = { x: w - 306, y: 46, s: clamp(h * 0.4, 236, 290) }
    const top = r.ring.y + r.ring.s + 50
    r.bags = [0, 1, 2, 3, 4, 5].map(j => [j % 2 ? w - 90 : w - 236, spread(Math.floor(j / 2), 3, top, h - 46)])
    r.bagSide = () => [-48, 0, 0]
    r.doorOut = [-50, h * 0.62]
    r.doorIn = [48, h * 0.62]
    r.desk = { x: 46, y: 104, w: 146, h: 50 }
    r.host = [112, 84, 90]
    r.shelf = { x: 46, y: 190, w: 146, h: 34 }
    r.water = [46, 286]
    r.bench = { x: 66, y: h * 0.62 + 52, w: 130, h: 28 }
    r.showers = { x: 14, y: h - 150, w: 200, h: 136 }
    r.shoe = i => [r.mat.x - 28, spread(place(i), 12, r.mat.y + 40, h - 56)]
    r.atShoes = i => [r.mat.x + 4 + (place(i) % 2) * 48, spread(place(i), 12, r.mat.y + 40, h - 56)]
    r.sit = i => [spread(i, 12, r.mat.x + 46, r.mat.x + r.mat.w - 46) + r.wobble(i) * 13, h - 36 - Math.abs(r.wobble(i, 1)) * 8, -90 + r.wobble(i, 2) * 14]
    r.queue = i => [104 + inLine(i) * 66, 300]
    r.warm = i => [[0.2, 0.4, 0.6, 0.8][i % 4] + r.wobble(i) * 0.035, [0.24, 0.52, 0.8][Math.floor(i / 4)] + r.wobble(i, 1) * 0.06]
    r.row = i => [0.18 + (i % 6) * 0.128 + r.wobble(i, 2) * 0.02, (i < 6 ? 0.52 : 0.78) + r.wobble(i, 3) * 0.04]
    r.pair = [[0.36, 0.38], [0.64, 0.3], [0.86, 0.52], [0.16, 0.68], [0.46, 0.76], [0.73, 0.8]]
    r.front = [0.5, 0.13]
    r.first = [r.at([0.74, 0.86]), r.at([0.12, 0.86]), r.at([0.93, 0.2])]
    r.watch = i => [r.mat.x + r.mat.w - 36 - (i % 2) * 66 - (i * 17) % 23, r.mat.y + 34 + i * 50 + (i % 3) * 12]
    r.labels = [['Front desk', 119, 174], ['Borrow gloves here', 119, 244], ['Water', 46, 326], ['Door', 38, h * 0.62 + 54], ['Showers', 114, h - 22], ['Ring', w - 306 + r.ring.s / 2, r.ring.y + 46], ['Bags', w - 163, (top * 3 + h - 46) / 4], ['The window you watched through', 128, 52]]
  }
  return r
}

/* the room, painted */

function paint() {
  const dpr = Math.min(devicePixelRatio || 1, 2)
  floor.width = Math.round(room.pxW * dpr)
  floor.height = Math.round(room.pxH * dpr)
  const g = floor.getContext('2d')
  g.setTransform(room.scale * dpr, 0, 0, room.scale * dpr, 0, 0)
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const { w, h, mat, rubber } = room

  const box = (x, y, bw, bh, fill, r = 0) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill() }
  const dot = (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
  const line = (points, stroke, width) => { g.strokeStyle = stroke; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke() }

  box(0, 0, w, h, '#cbae86')
  for (let y = 30; y < h; y += 26) {
    for (let x = -rnd() * 160; x < w; ) {
      const len = 90 + rnd() * 150
      box(x, y, len, 26, ['#c9ab82', '#d0b48d', '#c4a57c', '#ccb089'][Math.floor(rnd() * 4)])
      line([[x, y], [x, y + 26]], '#8c6c4855', 1.2)
      line([[x + 8, y + 6 + rnd() * 14], [x + len - 12, y + 6 + rnd() * 14]], '#9c7b5426', 1)
      x += len
    }
    line([[0, y], [w, y]], '#8c6c4860', 1.1)
  }

  box(rubber.x, rubber.y, rubber.w, rubber.h, '#66757d')
  for (let i = 0; i < rubber.w * rubber.h / 70; i++) box(rubber.x + rnd() * rubber.w, rubber.y + rnd() * rubber.h, 1.6, 1.6, rnd() > 0.5 ? '#ffffff2b' : '#10181c38')

  // interlocking mats, no two quite the same grey
  const tile = 96
  g.save()
  g.beginPath(); g.rect(mat.x, mat.y, mat.w, mat.h); g.clip()
  for (let y = mat.y; y < mat.y + mat.h; y += tile) {
    for (let x = mat.x; x < mat.x + mat.w; x += tile) box(x, y, tile, tile, ['#8fa3ad', '#8ca0aa', '#92a6b0', '#899da8', '#90a4ae'][Math.floor(rnd() * 5)])
  }
  const seam = (x0, y0, dx, dy, length) => {
    const points = []
    for (let s = 0; s < length; s += 24) {
      for (const [along, out] of [[0, 0], [8, 0], [8, 4], [16, 4], [16, 0], [24, 0]]) points.push([x0 + dx * (s + along) + dy * out, y0 + dy * (s + along) + dx * out])
    }
    line(points, '#2b424e4d', 1.3)
    line(points.map(([x, y]) => [x + 1.4, y + 1.4]), '#ffffff30', 1)
  }
  for (let x = mat.x + tile; x < mat.x + mat.w; x += tile) seam(x, mat.y, 0, 1, mat.h)
  for (let y = mat.y + tile; y < mat.y + mat.h; y += tile) seam(mat.x, y, 1, 0, mat.w)
  for (let i = 0; i < mat.w * mat.h / 80; i++) box(mat.x + rnd() * mat.w, mat.y + rnd() * mat.h, 1.5, 1.5, rnd() > 0.5 ? '#ffffff2e' : '#1d303a2e')

  // the worn patch where everybody stands
  const [wx, wy] = room.at([0.47, 0.57]), reach = Math.min(mat.w, mat.h) * 0.46
  g.save(); g.translate(wx, wy); g.scale(room.upright ? 0.9 : 1.45, room.upright ? 1.3 : 0.8)
  const worn = g.createRadialGradient(0, 0, 0, 0, 0, reach)
  worn.addColorStop(0, '#dfe7ea70'); worn.addColorStop(0.6, '#dfe7ea30'); worn.addColorStop(1, '#dfe7ea00')
  dot(0, 0, reach, worn)
  // scuffs: faint short drags, every which way
  for (let i = 0; i < 220; i++) {
    const a = rnd() * 7, d = Math.sqrt(rnd()) * reach * 0.85, x = Math.cos(a) * d, y = Math.sin(a) * d, from = rnd() * 7
    g.strokeStyle = rnd() > 0.45 ? '#ffffff17' : '#2439441c'
    g.lineWidth = 1 + rnd() * 3.5
    g.beginPath(); g.arc(x, y, 8 + rnd() * 20, from, from + 0.3 + rnd() * 0.6); g.stroke()
  }
  g.restore()
  g.restore()

  // hand-laid tape
  const tape = (x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 130)
    for (let i = 0; i < n; i++) {
      const j = () => rnd() * 2.6 - 1.3
      const p = k => [x0 + (x1 - x0) * k / n + j(), y0 + (y1 - y0) * k / n + j()]
      line([p(i), p(i + 1)], rnd() > 0.5 ? '#eef1ee' : '#e2e7e5', 10)
    }
  }
  const { x: mx, y: my, w: mw, h: mh } = mat
  tape(mx + 6, my + 6, mx + mw - 6, my + 6); tape(mx + mw - 6, my + 6, mx + mw - 6, my + mh - 6)
  tape(mx + mw - 6, my + mh - 6, mx + 6, my + mh - 6); tape(mx + 6, my + mh - 6, mx + 6, my + 6)

  paintSun(g)

  const spots = Array.from({ length: 12 }, (_, i) => room.shoe(i))
  const xs = spots.map(spot => spot[0]), ys = spots.map(spot => spot[1])
  const left = Math.min(...xs) - 20, top = Math.min(...ys) - 20
  box(left, top, Math.max(...xs) - left + 20, Math.max(...ys) - top + 20, '#35434b30', 8)

  const wall = '#35434b'
  box(0, h - 13, w, 13, wall); box(w - 13, 0, 13, h, wall); box(0, 0, 13, h, wall)
  const [dx, dy] = room.doorIn
  if (room.upright) {
    box(dx - 48, h - 13, 96, 13, '#b4956c')
    line([[dx - 46, h - 8], [dx - 46 + 62, h - 8 - 62]], '#7a5637', 9)
    g.setLineDash([3, 7]); g.strokeStyle = '#35434b99'; g.lineWidth = 2; g.beginPath(); g.arc(dx - 46, h - 8, 90, -0.8, 0); g.stroke(); g.setLineDash([])
  } else {
    box(0, dy - 48, 13, 96, '#b4956c')
    line([[8, dy - 46], [8 + 62, dy - 46 + 62]], '#7a5637', 9)
    g.setLineDash([3, 7]); g.strokeStyle = '#35434b99'; g.lineWidth = 2; g.beginPath(); g.arc(8, dy - 46, 90, 0.8, 1.57); g.stroke(); g.setLineDash([])
  }

  box(0, 0, w, 30, '#6b4636')
  for (let x = 30; x < w - 60; x += 172) {
    const pw = Math.min(146, w - 40 - x)
    box(x, 5, pw, 20, '#d3e6ea'); box(x, 5, pw, 6, '#eef7f8')
    for (const k of [0.33, 0.66]) box(x + pw * k - 2, 5, 4, 20, '#2b353b')
    box(x, 25, pw, 4, '#e9e6de')
  }
}

// sun through every other window: long and gold in the evening, short at noon
function paintSun(g) {
  const hour = parseInt(chosen.time)
  const [lean, length, light] = hour < 10 ? [0.6, 250, '255,241,214'] : hour < 15 ? [0.15, 150, '255,253,244'] : [-0.62, 270, '255,214,146']
  const sill = 92
  for (let x = 30 + 172; x < room.w - 120; x += 344) {
    const quad = (a, b, from, to, grow) => {
      const at = (px, d) => [x + px + lean * d, sill + d]
      g.beginPath()
      for (const [px, d] of [[a - grow, from - grow], [b + grow, from - grow], [b + grow, to + grow], [a - grow, to + grow]]) g.lineTo(...at(px, d))
      g.fill()
    }
    for (const [grow, alpha] of [[9, 0.07], [3, 0.09], [0, 0.17]]) {
      g.fillStyle = `rgba(${light},${alpha})`
      for (const [a, b] of [[0, 68], [78, 146]]) {
        quad(a, b, 0, length * 0.56, grow)
        quad(a, b, length * 0.56 + 10, length, grow)
      }
    }
  }
}

/* people */

const NS = 'http://www.w3.org/2000/svg'
const make = (tag, attrs, parent) => {
  const node = document.createElementNS(NS, tag)
  for (const k in attrs) node.setAttribute(k, attrs[k])
  parent.appendChild(node)
  return node
}
const set = (node, attrs) => { for (const k in attrs) node.setAttribute(k, attrs[k]) }

const SHIRTS = ['#b4622d', '#33505f', '#5f7350', '#e6e2d6', '#4d4561', '#7a3f4a', '#26333a', '#48808a', '#c3bba8', '#35563f', '#8a6a9a', '#54626e', '#16191b', '#2f4e61']
const SKIN = ['#e0ac88', '#c48a64', '#8a573c', '#efc4a2', '#a86f4e']
const HAIR = ['#2b201a', '#6a4329', '#141312', '#b08d5c', '#3a2a1f', '#77736d']
const YOU = 0, PARTNER = 1, COACH = 12, HOST = 13

function person(i, layer) {
  const g = make('g', {}, layer)
  make('ellipse', { cx: 7, cy: 10, rx: 22, ry: 21, fill: 'url(#soft)' }, g)
  const body = make('g', {}, g)
  const skin = SKIN[(i * 3 + 1) % SKIN.length], shirt = SHIRTS[i]
  const stroke = (colour, width) => make('path', { fill: 'none', stroke: colour, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, body)
  const parts = {
    g, body,
    rope: stroke('#14191c', 2.2),
    legs: stroke(i % 3 ? '#26343c' : '#465962', 10),
    feet: [0, 1].map(() => make('ellipse', { rx: 8, ry: 5.5, fill: skin }, body)),
    arms: stroke(skin, 8),
    torso: make('path', { d: 'M-7-20C6-23 12-12 12 0S6 23-7 20C-14 17-12 8-12 0S-14-17-7-20Z', fill: shirt, stroke: '#1c242966', 'stroke-width': 1.4 }, body),
    hands: [0, 1].map(() => make('circle', { r: 5.2, fill: skin }, body)),
    pads: [0, 1].map(() => {
      const pad = make('g', {}, body)
      make('ellipse', { rx: 6.5, ry: 10, fill: '#1c2429', stroke: '#eef0ec', 'stroke-width': 2.4 }, pad)
      make('circle', { r: 2.6, fill: '#eef0ec' }, pad)
      return pad
    }),
    skin,
  }
  const head = make('g', { transform: 'translate(2 0)' }, body)
  for (const y of [-10, 10]) make('circle', { cy: y, r: 2.8, fill: skin }, head)
  make('circle', { r: 10.5, fill: i === COACH ? skin : HAIR[(i * 5 + 2) % HAIR.length] }, head)
  make('path', { d: 'M5-8C12-5 13 5 5 8 8 3 8-3 5-8Z', fill: skin }, head)
  if (i === YOU) make('circle', { r: 27, fill: 'none', stroke: '#b4622d', 'stroke-width': 3.5 }, g)
  return parts
}

// a pose; forward is +x
function limbs(state, p, offset) {
  const c = (p * 1.2 + offset) % 1
  const jab = c < 0.28 ? Math.sin(Math.PI * c / 0.28) : 0
  const cross = c > 0.46 && c < 0.74 ? Math.sin(Math.PI * (c - 0.46) / 0.28) : 0
  switch (state.pose) {
    case 'walk': { const swing = Math.sin(state.stride / 15); return { l: [swing * 11, -23], r: [-swing * 11, 23], stride: swing * 16 } }
    case 'guard': { const bob = Math.sin(p * 5 + offset * 7) * 1.6; return { l: [17 + bob, -9], r: [14 + bob, 11] } }
    case 'punch': return { l: [17 + jab * 26, -10 + jab * 6], r: [13 + cross * 32, 11 - cross * 8], glove: true, hit: Math.max(jab, cross), turn: jab * 9 - cross * 15 }
    case 'spar': return { l: [17 + jab * 20, -10], r: [14 + cross * 24, 10], glove: true, turn: Math.sin(p * 3 + offset * 9) * 14, step: Math.sin(p * 2.2 + offset * 9) * 8 }
    case 'hold': return { l: [23 - jab * 4, -13], r: [23 - cross * 4, 13], pads: true }
    case 'skip': { const a = p * 8.5 + offset * 9; return { l: [1, -29], r: [1, 29], rope: Math.cos(a), hop: 1 + 0.09 * Math.max(0, Math.sin(a)) } }
    case 'drink': return { l: [3, -22], r: [15, 3] }
    case 'point': return { l: [3, -22], r: [31, 8] }
    case 'wave': return { l: [3, -22], r: [20, 24 + Math.sin(p * 7) * 6] }
    case 'sit': return { l: [15, -17], r: [15, 17], legs: 'M-3-8L31-10M-3 8L31 11', feet: [[36, -10], [36, 11]], hop: 1 + Math.sin(p * 3.4 + offset * 9) * 0.025 }
    case 'guardDown': return { l: [25, -13], r: [25, 13], legs: 'M-6-9Q12-31 31-17M-6 9Q12 31 31 17', feet: [[32, -16], [32, 16]] }
    case 'kneel': return { l: [25, -9], r: [24, 10], legs: 'M-6-9Q-8-28-27-17M-6 9Q-8 28-27 17', feet: [[-30, -16], [-30, 16]] }
    case 'shrimp': { const k = Math.sin(p * 4 + offset * 9) * 9; return { l: [20, -14], r: [20, 14], legs: `M-6-8Q${-20 + k}-24 ${-34 + k}-9M-6 8Q-26 12-42 9`, feet: [[-36 + k, -8], [-45, 9]] } }
    default: return { l: [3, -22], r: [3, 22] }
  }
}

/* who goes where, and when */

// A key means: by minute t, be at this spot doing this. The walk there comes first.
function choreograph() {
  const k = kind(), grappling = k === 'grappling', r = room
  const people = Array.from({ length: 14 }, () => ({ keys: [], off: Infinity, on: Infinity }))
  const toward = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0])
  const key = (i, t, spot, pose = 'stand', face = 0, extra) => people[i].keys.push({ t, x: spot[0], y: spot[1], pose, face: Array.isArray(face) ? toward(spot, face) : face * Math.PI / 180, ...extra })
  const middle = r.at([0.5, 0.5]), front = r.at(r.front)
  const inward = r.upright ? -90 : 0
  const arrives = [0, -1, -1, 1, 1.7, 2.5, 3.2, 4, 4.8, 5.6, 6.6, 8.4]
  const waits = [[0.07, 0.56], [0.74, 0.8], [0.12, 0.86], [0.9, 0.68], [0.18, 0.2], [0.82, 0.24], [0.3, 0.9], [0.62, 0.9], [0.14, 0.42], [0.88, 0.45], [0.42, 0.88], [0.1, 0.72]]

  const together = (t, k2, spot, poses, rot = 0) => [0, 1].forEach(side => {
    const i = k2 * 2 + side, centre = r.at(spot), gap = (grappling ? 18 : 37) * r.size
    const here = [centre[0] + (side ? gap : -gap), centre[1]]
    const pose = poses[side]
    key(i, t + rot + k2 * 0.12, here, pose, side ? 180 : 0, grappling ? { pivot: centre, seed: k2 } : undefined)
  })

  for (let i = 0; i < 12; i++) {
    const a = arrives[i]
    if (a < 0) {
      key(i, 0, r.first[i - 1], i === PARTNER ? 'sit' : 'guard', i === PARTNER ? inward : middle)
      people[i].off = 0
    } else if (i === YOU) {
      key(i, 0, r.doorIn, 'stand', r.upright ? -90 : 0)
      key(i, 3.4, r.atShoes(i), 'stand', inward)
      key(i, 6.8, [r.water[0] + (r.upright ? -40 : 40), r.water[1]], 'drink', r.water)
      key(i, 9.4, r.at(waits[i]), 'stand', middle)
      people[i].off = 3.4
    } else {
      key(i, 0, r.doorOut)
      key(i, a, r.doorIn)
      key(i, a + 1.4, r.atShoes(i), 'stand', inward)
      key(i, a + 3, r.at(waits[i]), 'stand', middle)
      people[i].off = a + 1.4
    }

    const [u, v] = r.warm(i)
    if (grappling) {
      key(i, 11.6, r.at([u * 0.7 + 0.04, v]), 'shrimp', 0)
      key(i, 17, r.at([u * 0.7 + 0.24, v]), 'shrimp', 180, { via: 'shrimp' })
    } else {
      key(i, 11.6, r.at([u, v]), 'skip', -90 + r.wobble(i, 4) * 24)
    }
    key(i, 18.8, r.at(r.row(i)), 'guard', front)
  }

  // partners, then the swap
  for (let n = 0; n < 6; n++) {
    together(23.2, n, r.pair[n], grappling ? ['guardDown', 'kneel'] : ['punch', 'hold'])
    together(30.2, n, r.pair[n], grappling ? ['kneel', 'guardDown'] : ['hold', 'punch'], 0)
  }

  for (let i = 0; i < 12; i++) {
    const spot = i < 6 ? r.queue(i) : r.at([[0.24, 0.62], [0.33, 0.78], [0.2, 0.84], [0.45, 0.66], [0.55, 0.84], [0.38, 0.5]][i - 6])
    key(i, 37.2, spot, 'drink', i < 6 ? r.water : middle)
  }

  // the middle of the hour
  if (grappling) {
    for (let n = 0; n < 6; n++) together(42, n, r.pair[(n + 2) % 6], n % 2 ? ['kneel', 'guardDown'] : ['guardDown', 'kneel'])
    for (const i of [YOU, PARTNER]) { const [x, y, face] = r.sit(i + 2); key(i, 49.4, [x, y], 'sit', face) }
  } else {
    // half the room takes a bag each, the other half stays on the pads
    for (let i = 0; i < 6; i++) {
      const bag = r.bags[i], [dx, dy, face] = r.bagSide(i)
      key(i, 41.8, [bag[0] + dx * r.size, bag[1] + dy * r.size], 'punch', face)
    }
    for (let n = 3; n < 6; n++) together(41.8, n, r.pair[[0, 4, 2][n - 3]], ['punch', 'hold'])
    if (k === 'foundations') {
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * 2 * Math.PI + r.wobble(i) * 0.12, c = r.at([0.5, 0.55]), far = 146 + r.wobble(i, 1) * 24
        key(i, 49.6, [c[0] + Math.cos(a) * far * 1.25, c[1] + Math.sin(a) * far], 'guard', c)
      }
    } else {
      const ring = [r.ring.x + r.ring.s / 2, r.ring.y + r.ring.s / 2]
      let w = 0
      for (let i = 0; i < 12; i++) {
        if (i === 4 || i === 5) key(i, 49.6, [ring[0] + (i === 4 ? -34 : 34), ring[1]], 'spar', i === 4 ? 0 : 180)
        else { const spot = r.watch((w++ + 2) % 10); key(i, 49.6 + w * 0.05, spot, w % 4 === 3 ? 'sit' : 'stand', ring) }
      }
    }
  }

  // one more round, the wall, shoes, home
  for (let n = 0; n < 6; n++) together(55.6, n, r.pair[n], grappling ? (n % 2 ? ['guardDown', 'kneel'] : ['kneel', 'guardDown']) : ['punch', 'hold'])
  for (let i = 0; i < 12; i++) {
    const [x, y, face] = r.sit(i)
    key(i, 63.4, [x, y], 'sit', face)
    key(i, 71.2 + (i % 4) * 0.25, r.atShoes(i), 'stand', r.shoe(i))
    people[i].on = 71.6 + (i % 4) * 0.25
    if (i === YOU) key(i, 74.4, r.doorIn, 'stand', middle)
    else { key(i, 72.9 + (i % 5) * 0.2, r.doorIn); key(i, 73.8 + (i % 5) * 0.25, r.doorOut) }
  }

  const nextTo = ([x, y], dx, dy) => [x + dx * r.size, y + dy * r.size]
  const c = (t, spot, pose = 'stand', face = middle) => key(COACH, t, spot, pose, face)
  c(0, r.first[2])
  c(11, r.at([0.07, 0.1]))
  c(18, front)
  const mine = r.at(r.row(YOU))
  c(20.4, nextTo(mine, 40, -30), 'point', mine)
  c(21.9, front)
  const beside = n => r.upright ? r.at([0.5, r.pair[n][1]]) : nextTo(r.at(r.pair[n]), 0, grappling ? -82 : -72)
  c(25, beside(1), 'stand', r.at(r.pair[1]))
  c(28, beside(4), 'stand', r.at(r.pair[4]))
  c(32, beside(0), 'point', r.at(r.pair[0]))
  c(36, front)
  if (grappling) {
    c(43, r.at([0.5, 0.56]), 'point')
    c(50, r.at([0.5, 0.55]), 'point', r.at([0.5, 1]))
  } else {
    c(43, r.at(r.upright ? [0.5, 0.06] : [0.93, 0.8]), 'point', r.bags[2])
    if (k === 'striking') c(50, [r.ring.x + r.ring.s / 2, r.ring.y + r.ring.s - 40], 'stand', [r.ring.x + r.ring.s / 2, r.ring.y])
    else c(50, r.at([0.5, 0.55]), 'guard', r.at([0.5, 1]))
  }
  c(56.5, beside(2), 'stand', r.at(r.pair[2]))
  c(59.5, beside(0), 'point', r.at(r.pair[0]))
  c(64, front)

  const [hx, hy, hf] = r.host
  key(HOST, 0, [hx, hy], 'wave', hf)
  key(HOST, 6, [hx, hy], 'stand', hf)
  key(HOST, 74, [hx, hy], 'wave', hf)
  return people
}

function where(actor, t) {
  const keys = actor.keys
  let i = 0
  while (i + 1 < keys.length && keys[i + 1].t <= t) i++
  const a = keys[i], b = keys[i + 1]
  if (b) {
    const far = Math.hypot(b.x - a.x, b.y - a.y)
    const takes = Math.min(b.t - a.t, clamp(far / 230, 0.5, 2.6))
    if (far > 2 && t > b.t - takes) {
      const f = (t - b.t + takes) / takes, e = f * f * (3 - 2 * f)
      const heading = Math.atan2(b.y - a.y, b.x - a.x)
      return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, face: b.via ? b.face : heading, pose: b.via || 'walk', stride: far * e }
    }
  }
  return a
}

/* putting the room together */

// the fractions are each drawing's margins
function furnish(layer) {
  const put = (name, x, y, width, height, [left, top, right, bottom]) =>
    make('image', { href: `assets/${name}.svg`, x: x - left * width, y: y - top * height, width: width * (1 + left + right), height: height * (1 + top + bottom), preserveAspectRatio: 'none' }, layer)
  const { ring, showers, desk, shelf, water, bench } = room
  put('ring', ring.x, ring.y, ring.s, ring.s, [0.05, 0.1, 0.09, 0.179])
  put('showers', showers.x, showers.y, showers.w, showers.h, [0.05, 0.103, 0.09, 0.176])
  put('desk', desk.x, desk.y, desk.w, desk.h, [0.05, 0.1, 0.0875, 0.18])
  put('cooler', water[0] - 22, water[1] - 22, 44, 44, [0.045, 0.09, 0.091, 0.182])
  put('bench', bench.x, bench.y, bench.w, bench.h, [0.054, 0.2, 0.085, 0.133])
  if (shelf) put('gloves', shelf.x, shelf.y, shelf.w, shelf.h, [0.055, 0.118, 0.096, 0.176])
}

function build() {
  const { width, height } = gym.getBoundingClientRect()
  if (!width || !height) return
  room = measure(width, height)
  life.setAttribute('viewBox', `0 0 ${room.w} ${room.h}`)
  life.replaceChildren()
  const defs = make('defs', {}, life)
  const soft = make('radialGradient', { id: 'soft' }, defs)
  make('stop', { offset: 0.35, 'stop-color': '#101a20', 'stop-opacity': 0.4 }, soft)
  make('stop', { offset: 1, 'stop-color': '#101a20', 'stop-opacity': 0 }, soft)

  furnish(life)
  const words = make('g', {}, life)
  for (const [text, x, y] of room.labels) {
    const [g, half] = tag(words, text, room.upright ? 12 : 13.5, 3)
    const inset = half / room.scale + 16 // keep long names inside the walls
    g.setAttribute('transform', `translate(${clamp(x, inset, room.w - inset)} ${y - 4}) scale(${1 / room.scale})`)
  }

  const shoeLayer = make('g', {}, life)
  const peopleLayer = make('g', {}, life)
  const shoes = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = room.shoe(i)
    const g = make('g', { transform: `translate(${x} ${y}) rotate(${(room.upright ? 0 : 90) + (i * 37) % 23 - 11})` }, shoeLayer)
    const colour = i === YOU ? '#b4622d' : ['#eceae4', '#26333a', '#8b3f36', '#54626e', '#1c2429', '#d9d3c4'][i % 6]
    for (const side of [-6.5, 6.5]) {
      make('rect', { x: side - 5, y: -12, width: 10, height: 24, rx: 5, fill: colour, stroke: '#1c242955' }, g)
      make('ellipse', { cx: side, cy: 4, rx: 2.8, ry: 5.5, fill: '#1c242999' }, g)
    }
    return g
  })

  const actors = choreograph()
  cast = actors.map((actor, i) => ({ ...actor, ...person(i, peopleLayer), shoes: shoes[i] }))

  const bagLayer = make('g', {}, life)
  // bags from above: a long shadow, the leather side, the stitched top, four chains to a swivel
  bags = room.bags.map(([x, y]) => {
    const g = make('g', {}, bagLayer)
    make('ellipse', { cx: 24, cy: 30, rx: 38, ry: 36, fill: 'url(#soft)' }, g)
    make('path', { d: 'M0 0 10 13', stroke: '#2a1d1a', 'stroke-width': 52, 'stroke-linecap': 'round' }, g)
    make('circle', { r: 26, fill: '#55393a' }, g)
    make('circle', { r: 20.5, fill: 'none', stroke: '#bd9d90', 'stroke-width': 1.4, 'stroke-dasharray': '3.5 3' }, g)
    make('path', { d: 'M-21-4A21 21 0 0 1-6-21', fill: 'none', stroke: '#ffffff45', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g)
    const chains = [{ stroke: '#171f23', 'stroke-width': 4.5 }, { stroke: '#dbe1e2', 'stroke-width': 2.2, 'stroke-dasharray': '4.5 2' }]
      .map(look => make('path', { fill: 'none', ...look }, g))
    const hook = make('circle', { r: 5.5, fill: '#dbe1e2', stroke: '#171f23', 'stroke-width': 2.2 }, g)
    return { x, y, g, chains, hook }
  })

  const tagLayer = make('g', {}, life)
  tags = [['You', YOU, '#a3541f', '#fff'], ['Coach', COACH, '#1c2429', '#fff'], ['Your partner', PARTNER, '#fff']]
    .map(([text, who, back, ink]) => ({ g: tag(tagLayer, text, 13.5, 11, back, ink)[0], who }))

  const { mat, scale, upright } = room
  const css = opener.style
  css.setProperty('--ox', `${(mat.x + (upright ? 16 : 44)) * scale}px`)
  css.setProperty('--oy', `${(mat.y + (upright ? 26 : 46)) * scale}px`)
  css.setProperty('--ow', `${(mat.w - (upright ? 32 : 120)) * scale}px`)
  css.setProperty('--os', `${clamp(mat.w * scale * (upright ? 0.089 : 0.064), 28, 68)}px`)

  paint()
  render()
}

// a name on a strip of chalk tape, or round-ended for a person
function tag(layer, text, size, round, back = '#f4f4f0', ink = '#1c2429') {
  const half = text.length * size * 0.27 + 8
  const g = make('g', {}, layer)
  make('rect', { x: -half, y: -size * 0.8, width: half * 2, height: size * 1.6, rx: round, fill: back }, g)
  make('text', { y: size * 0.34, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill: ink }, g).textContent = text
  return [g, half]
}

/* one frame */

function render() {
  if (!cast) return
  const t = shown, p = phase, s = room.size
  const pushed = bags.map(() => [0, 0])
  const spots = cast.map((actor, i) => {
    const state = where(actor, t)
    let { x, y, face } = state
    if (state.pivot) {
      const turn = Math.sin(p * 0.6 + state.seed * 1.7) * 0.55, cos = Math.cos(turn), sin = Math.sin(turn)
      const ox = x - state.pivot[0], oy = y - state.pivot[1]
      x = state.pivot[0] + ox * cos - oy * sin
      y = state.pivot[1] + ox * sin + oy * cos
      face += turn
    }
    const pose = limbs(state, p, (i * 0.37) % 1)
    if (pose.step) x += Math.cos(face) * pose.step
    if (pose.hit) {
      room.bags.forEach(([bx, by], n) => {
        const far = Math.hypot(bx - x, by - y)
        if (far < 75 * s) { pushed[n][0] += (bx - x) / far * pose.hit * 12; pushed[n][1] += (by - y) / far * pose.hit * 12 }
      })
    }
    draw(actor, x, y, face * 180 / Math.PI + (pose.turn || 0), pose, s * (pose.hop || 1))
    if (actor.shoes) actor.shoes.style.display = t >= actor.off && t < actor.on ? '' : 'none'
    actor.g.style.display = y > room.h + 30 || x < -30 ? 'none' : ''
    return [x, y]
  })

  bags.forEach((bag, n) => {
    const sway = calm.matches ? 0 : Math.sin(p * 2.4 + n * 1.9) * 2.2
    const dx = pushed[n][0] + sway, dy = pushed[n][1] + sway * 0.5
    bag.g.setAttribute('transform', `translate(${bag.x + dx} ${bag.y + dy}) scale(${room.upright ? 0.92 : 1.08})`)
      const hung = [[-18, -18], [18, -18], [18, 18], [-18, 18]].map(end => `M${-dx} ${-dy}L${end}`).join('')
    for (const chain of bag.chains) chain.setAttribute('d', hung)
    set(bag.hook, { cx: -dx, cy: -dy })
  })

  const partnered = (t > 21.6 && t < 36.2) || (t > 54.4 && t < 62)
  tags.forEach(tag => {
    const [x, y] = spots[tag.who]
    tag.g.style.display = tag.who === PARTNER && !partnered ? 'none' : ''
    // partner's name goes underneath, clear of yours
    const up = tag.who === PARTNER ? 40 : -40
    const edge = 40 / room.scale
    const flip = y + up * s < 44 ? -up : up
    tag.g.setAttribute('transform', `translate(${clamp(x, edge, room.w - edge)} ${y + flip * s}) scale(${1 / room.scale})`)
  })

  opener.style.opacity = clamp(1 - (t - 0.6) / 3, 0, 1) // the headline makes way for the class
  showClock()
}

function draw(actor, x, y, degrees, pose, size) {
  actor.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(3)})`)
  actor.body.setAttribute('transform', `rotate(${degrees.toFixed(1)})`)
  const arm = ([hx, hy], side) => `M0 ${17 * side}Q${hx / 2 - 5} ${(hy + 17 * side) / 2 + 7 * side} ${hx} ${hy}`
  actor.arms.setAttribute('d', arm(pose.l, -1) + arm(pose.r, 1))
  ;[pose.l, pose.r].forEach(([hx, hy], n) => {
    set(actor.hands[n], { cx: hx, cy: hy, r: pose.glove ? 8 : 5.2, fill: pose.glove ? '#2f5570' : actor.skin, stroke: pose.glove ? '#14222c' : 'none' })
    actor.hands[n].style.display = pose.pads ? 'none' : ''
    actor.pads[n].setAttribute('transform', `translate(${hx + 3} ${hy})`)
    actor.pads[n].style.display = pose.pads ? '' : 'none'
  })
  actor.legs.setAttribute('d', pose.legs || '')
  const feet = pose.feet || (pose.stride ? [[pose.stride, -9], [-pose.stride, 9]] : null)
  actor.feet.forEach((foot, n) => {
    foot.style.display = feet ? '' : 'none'
    if (feet) set(foot, { cx: feet[n][0], cy: feet[n][1] })
  })
  actor.rope.setAttribute('d', pose.rope === undefined ? '' : `M1-29C${pose.rope * 54}-34 ${pose.rope * 54} 34 1 29`)
}

/* the clock */

const minutesOf = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
function clockAt(t) {
  const m = minutesOf(chosen.time) - 10 + Math.round(t)
  const hours = Math.floor(m / 60)
  return { digits: `${(hours + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}`, half: hours < 12 ? 'am' : 'pm' }
}

function showClock() {
  const now = clockAt(shown)
  if ($('#time').value === now.digits) return
  $('#time').value = now.digits
  $('#ampm').textContent = now.half
}

function tell() {
  const [at, text] = moments().findLast(([minute]) => minute <= goal + 0.01)
  // the last moment is the one place to offer the sheet
  const html = at === 73 ? `${text} <a href="#signin">Save my spot</a>` : text
  const say = $('#say')
  if (say.dataset.said !== html) say.innerHTML = say.dataset.said = html
  scrub.value = Math.round(goal)
  scrub.style.setProperty('--done', `${goal / END * 100}%`)
  const now = clockAt(goal)
  scrub.setAttribute('aria-valuetext', `${now.digits} ${now.half}. ${text}`)
  const parts = $$('.phases button')
  const current = parts.findLast(b => Number(b.dataset.at) <= goal + 0.01)
  parts.forEach(b => b.setAttribute('aria-current', String(b === current)))
}

// `frame` stays set while a tick runs, so nothing inside it can queue a second loop
function tick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - before) / 1000))
  before = now
  if (playing) {
    goTo(Math.min(END, goal + dt * END / 48))
    if (goal >= END) setPlaying(false)
  }
  shown = calm.matches || Math.abs(goal - shown) < 0.03 ? goal : shown + (goal - shown) * Math.min(1, dt * 8)
  const lively = !calm.matches && (playing || now < aliveUntil)
  if (lively) phase += dt
  render()
  frame = onScreen && !document.hidden && (lively || shown !== goal) ? requestAnimationFrame(tick) : 0
}

function wake() {
  aliveUntil = performance.now() + 2600
  if (frame) return
  if (!onScreen || document.hidden) { shown = goal; render(); return }
  before = performance.now()
  frame = requestAnimationFrame(tick)
}

function setTime(t) {
  goal = clamp(t, 0, END)
  tell()
  wake()
}

// the page's scroll is the clock, so anything that moves the clock moves the page to match
const track = () => ({ top: lesson.offsetTop - $('.top').offsetHeight, range: lesson.offsetHeight - stage.offsetHeight })
function goTo(t) {
  const { top, range } = track()
  ourScroll = Math.round(top + clamp(t, 0, END) / END * range)
  scrollTo({ top: ourScroll, behavior: 'instant' })
  setTime(t)
}
function fromScroll() {
  if (Math.abs(scrollY - ourScroll) <= 2) return
  ourScroll = NOT_OURS
  if (playing) setPlaying(false) // you moved the page, so you have the clock now
  const { top, range } = track()
  const t = clamp((scrollY - top) / range, 0, 1) * END
  if (Math.abs(t - goal) > 0.05) setTime(t)
}

function setPlaying(on) {
  playing = on
  play.innerHTML = on ? 'Pause' : '<span>Play<span class="long"> the hour</span></span>'
  if (on) wake()
}

addEventListener('scroll', fromScroll, { passive: true })
// any sign you want to go somewhere else stops the playback
for (const type of ['wheel', 'touchstart', 'keydown']) {
  addEventListener(type, e => { if (playing && !e.target.closest?.('#play')) setPlaying(false) }, { passive: true })
}
addEventListener('click', e => { if (playing && e.target.closest('a')) setPlaying(false) }, true)
scrub.addEventListener('input', () => { setPlaying(false); goTo(Number(scrub.value)) })
play.addEventListener('click', () => {
  if (!playing && goal > END - 1) goTo(0)
  setPlaying(!playing)
})
$('#next').addEventListener('click', () => {
  setPlaying(false)
  const next = moments().find(([at]) => at > goal + 0.5)
  goTo(next ? next[0] : END)
})
$('#prev').addEventListener('click', () => {
  setPlaying(false)
  const last = moments().findLast(([at]) => at < goal - 0.5)
  goTo(last ? last[0] : 0)
})
$$('.phases button').forEach(b => b.addEventListener('click', () => { setPlaying(false); goTo(Number(b.dataset.at)) }))

/* the week */

const classes = $$('.day button')
const dayOf = button => button.closest('.day').querySelector('h3').textContent
const trackOf = button => button.querySelector('b').textContent
const timeOf = button => button.querySelector('time').textContent
const open = classes.filter(b => b.matches('.built, .good'))
const WHY = {
  'Fight Lab': 'Fight Lab needs some striking or grappling first. Start on a copper one and you’ll get there.',
  Youth: 'That one is for ages 14 to 17. Booking for your kid? Put their age in the note on the sheet.',
  sparring: 'This one includes sparring. Come to it once you’ve had a few classes.',
  open: 'Open mat has no lesson. Ask at the desk about it once you’ve been a few times.',
}

$('#pick').append(...open.map((b, i) => new Option(`${dayOf(b)} ${timeOf(b)}, ${trackOf(b).toLowerCase()}`, i)))

function choose(button) {
  chosen = { day: dayOf(button), time: button.dataset.time, track: trackOf(button) }
  classes.forEach(b => b.setAttribute('aria-pressed', String(b === button)))
  $('#pick').value = open.indexOf(button)
  const early = clockAt(0)
  $('#picked').innerHTML = `<strong>${chosen.day}, ${timeOf(button)}, ${kind()}.</strong> Come at ${early.digits}.`
  $('#opener-day').textContent = chosen.day
  $('#when').textContent = `${chosen.day}, ${kind()}`
  $('#phase-work').textContent = kind() === 'grappling' ? 'Rounds' : 'Bags'
  $('#done').hidden = true
  $('#sheet').hidden = false
  setPlaying(false)
  goal = shown = 0
  $('#time').value = ''
  build()
  tell()
}

classes.forEach(b => {
  if (!b.matches('.built, .good')) b.removeAttribute('aria-pressed')
  else if (!b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', 'false')
  b.addEventListener('click', () => {
    if (open.includes(b)) choose(b)
    else $('#picked').textContent = WHY[b.dataset.why || trackOf(b)]
  })
})
$('#pick').addEventListener('change', e => choose(open[e.target.value]))

$$('.filters button').forEach(filter => filter.addEventListener('click', () => {
  const want = filter.dataset.filter
  $$('.filters button').forEach(f => f.setAttribute('aria-pressed', String(f === filter)))
  for (const b of classes) {
    const time = b.dataset.time, saturday = dayOf(b) === 'Saturday'
    const fits = { all: true, sat: saturday, early: !saturday && time < '09:00', lunch: !saturday && time === '12:00', evening: !saturday && time >= '18:00' }[want]
    b.hidden = !fits
  }
  $$('.day').forEach(day => day.classList.toggle('empty', !day.querySelector('button:not([hidden])')))
  // hours with nothing left in them fold away
  $$('.hours span').forEach((hour, i) => {
    const used = classes.some(b => !b.hidden && b.dataset.time === hour.dataset.time)
    $('.board').style.setProperty(`--r${i}`, used ? '74px' : '0px')
    hour.style.visibility = used ? '' : 'hidden'
  })
}))

$('#watch').addEventListener('click', e => {
  e.preventDefault()
  goTo(0)
  if (!calm.matches) setPlaying(true)
  ;(calm.matches ? $('#next') : play).focus({ preventScroll: true })
})

/* the bench */

$$('.thing').forEach(thing => {
  thing.setAttribute('aria-pressed', 'false')
  thing.addEventListener('click', () => {
    $$('.thing').forEach(other => other.setAttribute('aria-pressed', String(other === thing)))
    $('#verdict').innerHTML = `<strong>${thing.querySelector('span').textContent}.</strong> ${thing.dataset.say}`
  })
})

/* the sheet at the desk */

const sheet = $('#sheet'), done = $('#done')
const checks = {
  name: v => v.trim() ? '' : 'Tell us what to call you. A first name is plenty.',
  contact: v => /^\S+@\S+\.\S+$/.test(v.trim()) || v.replace(/\D/g, '').length >= 7 ? '' : 'Add an email or a phone number, so we can tell you if a time changes.',
  pick: v => v === '' ? 'Pick a class from the list.' : '',
}
function check(id) {
  const field = $('#' + id), problem = checks[id](field.value)
  field.setAttribute('aria-invalid', String(Boolean(problem)))
  $(`#${id}-error`).textContent = problem
  return !problem
}
Object.keys(checks).forEach(id => $('#' + id).addEventListener('input', () => {
  if ($('#' + id).getAttribute('aria-invalid') === 'true') check(id)
}))
sheet.addEventListener('submit', e => {
  e.preventDefault()
  const wrong = Object.keys(checks).filter(id => !check(id))
  if (wrong.length) {
    const field = $('#' + wrong[0])
    field.focus({ preventScroll: true })
    field.scrollIntoView({ block: 'center' })
    return
  }
  const button = open[$('#pick').value]
  $('#done-title').textContent = `See you ${dayOf(button)}, ${$('#name').value.trim()}.`
  $('#done-when').textContent = `${timeOf(button)}, ${trackOf(button).toLowerCase()}. Come at ${clockAt(0).digits}, and tell the desk it’s your first.`
  sheet.hidden = true
  done.hidden = false
  done.focus()
})
$('#again').addEventListener('click', () => {
  done.hidden = true
  sheet.hidden = false
  $('#pick').focus()
})

/* start */

$('#pick').value = open.findIndex(b => b.getAttribute('aria-pressed') === 'true')
let sizing = 0
new ResizeObserver(() => {
  const { width, height } = gym.getBoundingClientRect()
  if (room && Math.abs(width - room.pxW) < 1 && Math.abs(height - room.pxH) < 1) return
  clearTimeout(sizing)
  sizing = setTimeout(build, room ? 160 : 0)
}).observe(gym)
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting
  if (onScreen) wake()
}).observe(gym)
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() })
build()
fromScroll()
tell()
wake()
