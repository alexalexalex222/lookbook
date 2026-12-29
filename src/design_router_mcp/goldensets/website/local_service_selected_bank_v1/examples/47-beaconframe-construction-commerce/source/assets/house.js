/* The house as a list of its real pieces. Every piece knows the week it arrives, in feet, y up, the street at +z.
   One piece: x y z, half sizes, turn (quaternion), color, material, week in, week out, group (1 roof, 2 front, 3 back), seed. */
const WOOD = 1, PLY = 2, STONE = 3, DIRT = 4, METAL = 5, SIDING = 6, GLASS = 7, BOARD = 8, GRASS = 9, GLOW = 10
const HALF = 18, DEEP = 12, SLAB = .7, TALL = 9, PITCH = .74
const SLOPE = Math.atan(PITCH), RIDGE = SLAB + TALL + PITCH * DEEP + .35

function pieces() {
  const boxes = [], balls = []
  let seed = 0
  const rgb = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2))
  const memo = {}
  function add(list, x, y, z, a, b, c, color, mat, week, o = {}) {
    if (a <= 0 || b <= 0 || c <= 0) return
    const [r, g, l] = memo[color] ||= rgb(color), t = (o.turn || 0) / 2, s = Math.sin(t), k = o.axis || 'y'
    list.push(x, y, z, a, b, c, k === 'x' ? s : 0, k === 'y' ? s : 0, k === 'z' ? s : 0, Math.cos(t), r, g, l, mat, week, o.until ?? 99, o.group || 0, (seed = (seed * 16807 + 11) % 2147483647) / 2147483647)
  }
  return { boxes, balls, box: (...a) => add(boxes, ...a), ball: (...a) => add(balls, ...a) }
}

/* the solid parts of a wall once its openings are cut out: [from, to, bottom, top] */
function solids(from, to, holes, low, high) {
  const out = []
  let at = from
  for (const [a, b, bottom, top] of [...holes].sort((p, q) => p[0] - q[0])) {
    if (a > at) out.push([at, a, low, high])
    if (bottom > low) out.push([a, b, low, bottom])
    if (top < high) out.push([a, b, top, high])
    at = b
  }
  if (to > at) out.push([at, to, low, high])
  return out
}

function wall(p, w) {
  const { along, at, out, from, to, holes = [], group } = w, low = SLAB, high = SLAB + TALL
  // s runs along the wall, d is how far a piece sits out from the framing
  const put = (s, y, d, hs, hy, hd, color, mat, week, o) => along === 'x' ? p.box(s, y, at + d * out, hs, hy, hd, color, mat, week, { group, ...o }) : p.box(at + d * out, y, s, hd, hy, hs, color, mat, week, { group, ...o })
  const when = (start, span, s) => start + span * (s - from) / (to - from)
  const cut = holes.map(h => [h[0], h[1], h[2] + low, h[3] + low]), inside = s => cut.find(h => s > h[0] - .2 && s < h[1] + .2)
  const lumber = ['#d8b27a', '#cfa66c', '#dfbd88', '#d3ab74']
  const stick = (s, y0, y1, week, half = .075) => put(s, (y0 + y1) / 2, 0, half, (y1 - y0) / 2, .16, lumber[Math.abs(Math.round(s * 7)) % 4], WOOD, week)

  const F = w.frame
  for (const [a, b, y0] of solids(from, to, cut, low, high)) if (y0 === low) put((a + b) / 2, low + .075, 0, (b - a) / 2, .075, .16, '#9fae7c', WOOD, F)
  for (let s = from + .1; s <= to; s += 4 / 3) if (!inside(s)) stick(s, low + .15, high - .3, when(F + .05, .35, s))
  stick(to - .1, low + .15, high - .3, F + .4)
  for (const [a, b, y0, y1] of cut) {
    const t = when(F + .08, .35, a)
    for (const s of [a - .08, b + .08]) { stick(s - Math.sign(b - s + a - s) * -.15, low + .15, high - .3, t); stick(s, low + .15, y1, t + .04) }
    put((a + b) / 2, y1 + .4, 0, (b - a) / 2 + .15, .4, .16, '#c99c5f', WOOD, t + .1)
    for (let s = a + .6; s < b; s += 4 / 3) { stick(s, y1 + .8, high - .3, t + .14); if (y0 > low) stick(s, low + .15, y0 - .15, t + .14) }
    if (y0 > low) put((a + b) / 2, y0 - .075, 0, (b - a) / 2, .075, .16, '#d8b27a', WOOD, t + .12)
  }
  for (const y of [.225, .075]) put((from + to) / 2, high - y, 0, (to - from) / 2, .073, .16, '#dfbd88', WOOD, F + .45)

  const rects = solids(from, to, cut, low, high)
  const sheets = (d, thick, color, mat, start, span, wide = 4) => { for (const [a, b, y0, y1] of rects) for (let s = a; s < b - .01; s += wide) { const e = Math.min(b, s + wide); put((s + e) / 2, (y0 + y1) / 2, d, (e - s) / 2 - .012, (y1 - y0) / 2, thick, color, mat, when(start, span, s)) } }
  if (w.outside) {
    sheets(.21, .04, '#c79f66', PLY, w.outside, .3)
    sheets(.29, .04, '#ffffff', SIDING, 12.75, .45)
    for (let s = Math.ceil(from + .3); s < to; s += 1) for (const [a, b, y0, y1] of rects) if (s > a + .05 && s < b - .05) put(s, (y0 + y1) / 2, .36, .07, (y1 - y0) / 2, .04, '#ffffff', SIDING, when(12.85, .45, s))
    for (const [a, b, y0, y1] of cut) for (const [s, y, hs, hy] of [[a - .15, (y0 + y1) / 2, .17, (y1 - y0) / 2 + .3], [b + .15, (y0 + y1) / 2, .17, (y1 - y0) / 2 + .3], [(a + b) / 2, y1 + .17, (b - a) / 2 + .42, .17], ...(y0 > low ? [[(a + b) / 2, y0 - .12, (b - a) / 2 + .42, .12]] : [])]) put(s, y, .42, hs, hy, .07, '#f3f0e6', 0, 13.25)
  }
  if (w.wool) sheets(-.02, .12, '#e79a97', PLY, 11.95, .35, 4 / 3)
  sheets(-.21, .04, '#e9e6de', BOARD, 13.85, .4)
  if (!w.outside) sheets(.21, .04, '#e9e6de', BOARD, 13.95, .4)
}

/* a window or a door, standing in its hole */
function glazing(p, along, at, out, h, week, panes, group) {
  const [a, b, y0, y1] = h, mid = (a + b) / 2, y = SLAB + (y0 + y1) / 2, hy = (y1 - y0) / 2
  const put = (s, yy, d, hs, hhy, hd, color, mat) => along === 'x' ? p.box(s, yy, at + d * out, hs, hhy, hd, color, mat, week, { group }) : p.box(at + d * out, yy, s, hd, hhy, hs, color, mat, week, { group })
  put(mid, y, .1, (b - a) / 2, hy, .03, '#31464f', GLASS)
  for (let i = 0; i <= panes; i++) put(a + (b - a) * i / panes, y, .16, .1, hy, .1, '#2b3236', 0)
  for (const yy of [y - hy + .08, y + hy - .08, y + hy * .3]) put(mid, yy, .16, (b - a) / 2, .07, .09, '#2b3236', 0)
}

function house(h) {
  const p = pieces(), { box, ball } = p
  const step = (from, to, by, go) => { for (let v = from; v < to - .001; v += by) go(v, Math.min(to, v + by)) }

  /* ---- the lot ---- */
  box(0, -3, -164, 320, 3, 150, '#ffffff', DIRT, -1); box(0, -3, 164, 320, 3, 150, '#ffffff', DIRT, -1)
  box(-170, -3, 0, 150, 3, 14, '#ffffff', DIRT, -1); box(170, -3, 0, 150, 3, 14, '#ffffff', DIRT, -1)
  box(0, -3, 0, 16.6, 3, 10.6, '#ffffff', DIRT, -1); box(0, -4.6, 0, 20, 2.8, 14, '#b08a78', DIRT, -1)
  const ring = (week, until, top = 0) => {
    step(-20, 20, 2.5, (a, b) => { for (const z of [12.3, -12.3]) box((a + b) / 2, top - .9, z, (b - a) / 2, .9, 1.7, '#ffffff', DIRT, week < 0 ? -1 : week + (a + 20) / 150, { until: until + (a + 20) / 70 }) })
    step(-10.6, 10.6, 2.12, (a, b) => { for (const x of [18.3, -18.3]) box(x, top - .9, (a + b) / 2, 1.7, .9, (b - a) / 2, '#ffffff', DIRT, week < 0 ? -1 : week + .15, { until: until + .3 + (a + 10) / 70 }) })
  }
  ring(-1, 1.7); ring(3.95, 99)
  for (const [x, z, s, t] of [[-24, 14, 2.6, 0], [-25.5, 9.5, 3.1, .2], [-24.6, 4.8, 2.4, .4], [-26, .4, 3, .5], [24.4, -8, 2.5, .3], [25.6, -12, 3, .5]]) ball(x, -.3, z, s * 1.25, s * .62, s, '#f0d8cc', DIRT, 1.8 + t, { until: 4.2 + t / 3 })
  step(-46, 46, 4, (a, b) => { box((a + b) / 2, 1, -25, 2, 1, .04, '#23272b', 0, .8 + (a + 46) / 400, { until: 22.4 }); box(a, 1.3, -24.9, .06, 1.3, .06, '#b99762', WOOD, .75 + (a + 46) / 400, { until: 22.4 }) })

  /* ---- week 1: stakes and string ---- */
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    for (const [dx, dz, along] of [[3.4, 0, 0], [0, 3.4, 1]]) {
      const cx = x * (HALF + dx), cz = z * (DEEP + dz)
      for (const e of [-1.4, 1.4]) box(cx + (along ? e : 0), .9, cz + (along ? 0 : e), .09, 1.1, .09, '#d8b27a', WOOD, .5, { until: 4.3 })
      box(cx, 1.7, cz, along ? 1.7 : .06, .16, along ? .06 : 1.7, '#dfbd88', WOOD, .6, { until: 4.3 })
    }
  }
  for (const z of [-DEEP, DEEP]) box(0, 1.9, z, HALF + 3.4, .035, .035, '#ff5a36', GLOW, .8, { until: 4.25 })
  for (const x of [-HALF, HALF]) box(x, 1.9, 0, .035, .035, DEEP + 3.4, '#ff5a36', GLOW, .85, { until: 4.25 })

  /* ---- week 3: the pipes that end up under the floor ---- */
  const drain = h.drain
  box(drain, .12, -7, .2, .2, 6.2, '#f4f4f0', 0, 2.75, { until: 4 }); box(drain, .9, -1.2, .2, .9, .2, '#f4f4f0', 0, 2.85, { until: 15.9 })
  box((drain + 3) / 2, .12, -8.5, Math.abs(3 - drain) / 2 + .1, .18, .18, '#f4f4f0', 0, 2.9, { until: 4 }); box(3, .9, -8.5, .16, .9, .16, '#f4f4f0', 0, 2.95, { until: 15.9 })
  box(-3, .9, -8.5, .16, .9, .16, '#f4f4f0', 0, 3, { until: 15.9 }); box((drain - 3) / 2, .12, -9, Math.abs(3 + drain) / 2 + .1, .18, .18, '#f4f4f0', 0, 2.95, { until: 4 })

  /* ---- week 4: concrete ---- */
  for (const z of [-DEEP - .1, DEEP + .1]) box(0, .35, z, HALF + .2, .36, .08, '#caa165', WOOD, 3.1, { until: 4.7 })
  for (const x of [-HALF - .1, HALF + .1]) box(x, .35, 0, .08, .36, DEEP + .2, '#caa165', WOOD, 3.1, { until: 4.7 })
  step(-HALF, HALF, 3, (a, b) => box((a + b) / 2, SLAB / 2 - .3, 0, (b - a) / 2, SLAB / 2 + .3, DEEP, '#c9c6bd', STONE, 3.75 + (a + HALF) / 90))

  /* ---- weeks 5 to 8: walls, then roof ---- */
  const door = [h.door - 1.6, h.door + 1.6, 0, 6.9], win = [h.window - 3, h.window + 3, 2.6, 6.9]
  const ends = [[-8, -5, 2.6, 6.9], [4.5, 7.5, 2.6, 6.9]], rear = [[-14, -9, 2.6, 6.9], [-1.2, 1.2, 4.4, 6.9], [9, 14, 2.6, 6.9]]
  wall(p, { along: 'x', at: -DEEP + .16, out: -1, from: -HALF, to: HALF, holes: rear, frame: 4.72, outside: 6.85, wool: 1, group: 3 })
  for (const x of [-1, 1]) wall(p, { along: 'z', at: x * (HALF - .16), out: x, from: -DEEP, to: DEEP, holes: ends, frame: 4.85, outside: 6.95, wool: 1 })
  wall(p, { along: 'x', at: DEEP - .16, out: 1, from: -HALF, to: HALF, holes: [door, win], frame: 4.95, outside: 7, wool: 1, group: 2 })
  wall(p, { along: 'x', at: 0, out: 1, from: -HALF + .3, to: HALF - .3, holes: [[-9, -6, 0, 6.9], [-1.4, 1.4, 0, 0], [6, 9, 0, 6.9]].filter(v => v[3]), frame: 5 })
  for (const x of [-4.4, 4.4]) wall(p, { along: 'z', at: x, out: 1, from: -DEEP + .3, to: -.3, holes: [[-10.4, -7.6, 0, 6.9]], frame: 5.05 })

  const long = (DEEP + 1.5) / Math.cos(SLOPE), wide = HALF + 1.2
  const slope = (side, x, u, v, hx, hu, hv, color, mat, week, o) => box(x, RIDGE - u * Math.sin(SLOPE) + v * Math.cos(SLOPE), side * (u * Math.cos(SLOPE) + v * Math.sin(SLOPE)), hx, hv, hu, color, mat, week, { group: 1, axis: 'x', turn: side * SLOPE, ...o })
  step(-HALF, HALF + .1, 2, x => {
    const t = 5.9 + (x + HALF) / 90
    for (const s of [-1, 1]) slope(s, x, long / 2, -.25, .08, long / 2, .25, '#d5ae76', WOOD, t)
    box(x + .16, SLAB + TALL + .2, 0, .07, .22, DEEP, '#cfa66c', WOOD, t - .1, { group: 1 })
  })
  box(0, RIDGE - .25, 0, HALF, .3, .08, '#c99c5f', WOOD, 5.85, { group: 1 })
  for (const s of [-1, 1]) {
    for (let u = long, k = 0; u > .1; u -= 4, k++) step(-wide, wide, 6.4, (a, b) => { const top = Math.max(0, u - 4); slope(s, (a + b) / 2, (u + top) / 2, .05, (b - a) / 2 - .01, (u - top) / 2 - .01, .04, '#c79f66', PLY, 6.95 + k * .06 + (a + wide) / 300) })
    step(-wide, wide, 1.6, (a, b) => {
      const t = 7.85 + (a + wide) / 95 + (s < 0 ? .06 : 0)
      slope(s, (a + b) / 2, long / 2, .15, (b - a) / 2, long / 2 + .1, .05, '#565f66', METAL, t); slope(s, a, long / 2, .26, .05, long / 2 + .1, .09, '#565f66', METAL, t)
    })
    for (const x of [-wide, wide]) slope(s, x, long / 2, -.2, .09, long / 2 + .05, .36, '#f3f0e6', 0, 12.7)
    box(0, RIDGE - long * Math.sin(SLOPE) - .22, s * (long * Math.cos(SLOPE) + .02), wide, .3, .08, '#f3f0e6', 0, 12.9, { group: 1 })
  }
  box(0, RIDGE + .26, 0, wide, .06, .4, '#565f66', METAL, 8.32, { group: 1 })
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) { const o = z > 0 ? { group: 2 } : { group: 3 }; box(x * (HALF - .12), SLAB + TALL / 2, z * (DEEP + .3), .3, TALL / 2, .06, '#f3f0e6', 0, 13.15, o); box(x * (HALF + .3), SLAB + TALL / 2, z * (DEEP - .12), .06, TALL / 2, .3, '#f3f0e6', 0, 13.15) }
    box(x * (HALF + .28), SLAB + TALL, 0, .07, .3, DEEP + .1, '#f3f0e6', 0, 13.2)
  }
  // the two gable ends
  for (const x of [-1, 1]) {
    const under = z => RIDGE - .3 - Math.abs(z) * PITCH, foot = SLAB + TALL
    const strip = (z, hz, d, thick, color, mat, week) => { const y = under(z) + (hz > .2 ? hz * PITCH * .8 : 0); if (y > foot) box(x * (HALF - .16 + d), (foot + y) / 2, z, thick, (y - foot) / 2, hz, color, mat, week, { group: 1 }) }
    step(-DEEP, DEEP, 4 / 3, z => strip(z + .66, .075, 0, .16, '#d8b27a', WOOD, 6.3))
    step(-DEEP, DEEP, .5, z => { strip(z + .25, .25, .21, .04, '#c79f66', PLY, 7.05 + (z + 12) / 120); strip(z + .25, .25, .29, .04, '#ffffff', SIDING, 12.9 + (z + 12) / 80) })
    step(-DEEP + 1, DEEP, 1, z => strip(z, .07, .36, .04, '#ffffff', SIDING, 13.25))
  }

  /* ---- week 9: windows and the door ---- */
  glazing(p, 'x', DEEP - .16, 1, win, 8.9, 3, 2)
  for (const e of ends) for (const x of [-1, 1]) glazing(p, 'z', x * (HALF - .16), x, e, 8.8, 1)
  rear.forEach(e => glazing(p, 'x', -DEEP + .16, -1, e, 8.85, e[1] - e[0] > 4 ? 2 : 1, 3))
  const F = { group: 2 }, d = h.door
  box(d, SLAB + 3.4, DEEP - .02, 1.5, 3.4, .1, '#e0a526', 0, 8.9, F)
  for (const x of [-.95, -.32, .32, .95]) box(d + x, SLAB + 2.5, DEEP + .1, .035, 2.3, .03, '#a87612', 0, 8.95, F)
  box(d, SLAB + 5.7, DEEP + .08, 1, .55, .04, '#31464f', GLASS, 8.95, F); ball(d + 1.2, SLAB + 3.1, DEEP + .22, .13, .13, .13, '#2b3236', METAL, 8.95, F)
  box(d, SLAB + 7.9, DEEP + 1.35, 2.5, .1, 1.5, '#565f66', METAL, 13.3, F)
  for (const x of [-2.1, 2.1]) box(d + x, SLAB + 7.15, DEEP + 1.1, .1, .1, 1.25, '#c08a4d', WOOD, 13.2, { ...F, axis: 'x', turn: -.62 })

  /* ---- weeks 10 to 13: what's inside the walls ---- */
  const tube = (x0, x1, y0, y1, z, color, week, fat = .06) => box((x0 + x1) / 2, (y0 + y1) / 2, z, Math.abs(x1 - x0) / 2 + fat, Math.abs(y1 - y0) / 2 + fat, fat, color, 0, week, { until: 15.4 })
  const lamp = h.light, side = Math.sign(lamp)
  tube(side * 4.8, lamp, 8.5, 8.5, -.24, '#f2c31b', 10.3); tube(lamp, lamp, 6.3, 8.5, -.24, '#f2c31b', 10.5); box(lamp, 6.2, -.2, .22, .3, .14, '#2f6fc4', 0, 10.1, { until: 15.4 })
  for (const x of [-15, -11, 13, 16]) { tube(x, x, 1.9, 8.5, -.24, '#f2c31b', 10.6); box(x, 1.8, -.2, .2, .28, .14, '#2f6fc4', 0, 10.2, { until: 15.4 }) }
  tube(-3.6, 3.6, 2.6, 2.6, -.24, '#cf3b31', 11.1, .07); tube(-3.6, 3.6, 2.2, 2.2, -.24, '#2d6fbb', 11.2, .07); tube(h.toilet, h.toilet, 1, 2.2, -.24, '#2d6fbb', 11.3, .07)
  box(0, SLAB + TALL - .9, -5.2, 12, .5, .6, '#b9bfc2', METAL, 11.25, { until: 14, group: 1 })

  /* ---- weeks 16 to 19: rooms ---- */
  step(-DEEP + .4, DEEP - .4, .72, (a, b) => box(0, SLAB + .05, (a + b) / 2, HALF - .4, .05, (b - a) / 2 - .01, ['#b98350', '#b07a48', '#c08b58'][Math.floor(a * 7 + 99) % 3], WOOD, 16.85 + (a + 12) / 55))
  const t = h.toilet
  box(t, SLAB + .75, -1.5, .42, .75, .55, '#f7f7f3', 0, 18.1); ball(t, SLAB + 1.25, -2.1, .75, .42, 1, '#f7f7f3', 0, 18.1); ball(t, SLAB + 1.62, -2.1, .72, .09, .96, '#dfe2df', 0, 18.15); box(t, SLAB + 2.25, -.72, .85, .85, .38, '#f7f7f3', 0, 18.12); box(t, SLAB + 3.14, -.72, .9, .06, .42, '#eceeea', 0, 18.14)
  box(-3, SLAB + .9, -8.6, 1.2, .9, 2.6, '#f2f3ef', 0, 18.3); box(-3, SLAB + 1.72, -8.6, .92, .12, 2.3, '#c4d3d6', 0, 18.32); box(3.2, SLAB + 1.4, -5, .95, 1.4, 1.5, '#3f5f6c', 0, 18.5); box(3.2, SLAB + 2.86, -5, 1.02, .08, 1.58, '#eeeeea', STONE, 18.6)

  /* ---- weeks 23 and 24: lamp, bed, steps, grass ---- */
  box(lamp, 6.2, -.42, .16, .2, .2, '#2b3236', METAL, 21); ball(lamp, 6.35, -.95, .42, .42, .42, '#ffd58a', GLOW, 21)
  const bed = side * 13.2; box(bed, SLAB + 1.1, -4.2, 2.6, .45, 3.3, '#e9ebe7', 0, 23.75); box(bed, SLAB + 1.35, -5, 2.68, .34, 2.5, '#52798a', 0, 23.8); box(bed, SLAB + 2, -.65, 2.8, 1.7, .16, '#a87440', WOOD, 23.7); for (const x of [-1.2, 1.2]) box(bed + x, SLAB + 1.75, -1.8, 1, .25, .65, '#f7f7f3', 0, 23.85)
  box(d, .25, DEEP + 1.9, 2.6, .28, 1.9, '#cfccc4', STONE, 21.95); box(d, .12, DEEP + 4.2, 2.6, .14, .5, '#cfccc4', STONE, 22)
  step(DEEP + 4.8, 62, 3, (a, b) => box(d, .03, (a + b) / 2, 1.9, .06, (b - a) / 2 - .06, '#cfccc4', STONE, 22.05 + (a - 16) / 200))
  step(-26, 62, 2.4, (a, b) => step(-50 - (a * 7 % 3), 50, 6, (l, r) => {
    const z = (a + b) / 2, x = (l + r) / 2
    if (Math.abs(z) < DEEP + 1.2 && Math.abs(x) < HALF + 2.6) return
    const lay = (x0, x1) => { if (x1 - x0 > .1) box((x0 + x1) / 2, .02, z, (x1 - x0) / 2 - .015, .1, (b - a) / 2 - .015, ['#5f7d3a', '#66853e', '#587535'][Math.floor(Math.abs(x * 3 + z * 5)) % 3], GRASS, 22.75 + (z + 26) / 220 + (x + 50) / 500) }
    if (z > DEEP && r > d - 2 && l < d + 2) { lay(l, d - 2); lay(d + 2, r) } else lay(l, r)
  }))

  /* ---- around the site ---- */
  for (let y = 0; y < 5; y++) for (let i = 0; i < 7; i++) box(-27 + i * .62, .3 + y * .34, 14, .29, .15, 7, ['#d8b27a', '#cfa66c', '#dfbd88'][(i + y * 2) % 3], WOOD, 4.3, { until: 5.1 + (4 - y) * .4 + i * .05 })
  for (let y = 0; y < 6; y++) box(28, .25 + y * .2, 15, 2, .09, 4, '#c79f66', PLY, 6.4, { until: 7.3 + (5 - y) * .12 })
  const loo = { until: 22.3 }; box(-40, 3.7, -8, 1.9, 3.6, 1.9, '#2f7f9e', 0, .6, loo); box(-40, 7.4, -8, 2.05, .25, 2.05, '#eef1ee', 0, .6, loo); box(-40, 3.6, -6.05, 1.4, 3.1, .06, '#e6ecea', 0, .6, loo); ball(-39, 3.6, -5.95, .12, .12, .12, '#23272b', 0, .6, loo)
  const skip = { until: 21.8 }; box(33, 2, -10, 3.4, 1.8, 7, '#476a4a', METAL, 5, skip); for (let i = 0; i < 6; i++) box(36.4, 2, -16 + i * 2.4, .1, 1.8, .14, '#3a583d', METAL, 5, skip)

  /* ---- marks a late change leaves ---- */
  for (const m of h.marks || []) {
    const o = { until: m.until }
    if (m.thing === 'door' || m.thing === 'window') {
      const w = m.thing === 'door' ? 1.7 : 3.1, y0 = m.thing === 'door' ? 0 : 2.5
      box(m.x, SLAB + (y0 + 7) / 2, DEEP + .2, w, (7 - y0) / 2, .1, '#d2ab72', PLY, m.week, { ...o, group: 2 })
      for (let s = -w + .1; s <= w; s += 1.1) box(m.x + s, SLAB + (y0 + 7) / 2, DEEP + .34, .08, (7 - y0) / 2, .06, '#dfbd88', WOOD, m.week, { ...o, group: 2 })
    }
    if (m.thing === 'toilet') {
      const a = Math.min(m.x, t), b = Math.max(m.x, t)
      box((a + b) / 2, SLAB + .1, -1.9, (b - a) / 2 + .8, .06, 1, '#7a4a35', DIRT, m.week, o); box((a + b) / 2, SLAB + .22, -1.9, (b - a) / 2, .14, .14, '#f4f4f0', 0, m.week, o)
      for (let i = 0; i < 16; i++) box(a - 1 + (b - a + 2) * ((i * .37) % 1), SLAB + .22, -3.2 - (i * .61) % 1.1, .16 + (i * .23) % .26, .13 + (i * .17) % .16, .2, '#c9c6bd', STONE, m.week, { ...o, turn: i })
    }
    if (m.thing === 'light') {
      const a = Math.min(m.x, lamp), b = Math.max(m.x, lamp)
      box((a + b) / 2, 7.6, -.27, (b - a) / 2 + .3, .28, .03, '#4b3a2b', 0, m.week, o); for (const x of [m.x, lamp]) box(x, 6.9, -.27, .3, .9, .03, '#4b3a2b', 0, m.week, o); box((a + b) / 2, 7.6, -.31, (b - a) / 2, .06, .05, '#f2c31b', 0, m.week, o)
    }
  }
  return p
}

/* somebody on the lot. swing: 0 standing, otherwise the phase of the walk */
function person(p, x, z, facing, shirt, hat, swing = 0, arms = 0) {
  const s = Math.sin(facing), c = Math.cos(facing), week = -1
  const at = (dx, y, dz, a, b, d, color, list = 'box', o) => p[list](x + dx * c + dz * s, y, z - dx * s + dz * c, a, b, d, color, 0, week, { turn: facing, ...o })
  const leg = Math.sin(swing) * .5
  at(-.3, 1.4, leg, .25, 1.35, .28, '#3c4a5c'); at(.3, 1.4, -leg, .25, 1.35, .28, '#364354')
  at(-.3, .18, leg + .16, .27, .18, .45, '#4a3526'); at(.3, .18, -leg + .16, .27, .18, .45, '#4a3526')
  at(0, 3.75, 0, .62, 1.05, .36, shirt)
  if (arms) { at(-.8, 4.9, .3, .17, .95, .2, shirt); at(.8, 4.9, .3, .17, .95, .2, shirt); at(-.8, 5.9, .3, .17, .17, .17, '#b98465', 'ball'); at(.8, 5.9, .3, .17, .17, .17, '#b98465', 'ball') }
  else { at(-.8, 3.75, -leg, .17, .95, .22, shirt); at(.8, 3.75, leg, .17, .95, .22, shirt) }
  at(0, 5.3, 0, .44, .52, .46, '#b98465', 'ball')
  if (hat) { at(0, 5.55, 0, .54, .44, .58, hat, 'ball'); at(0, 5.52, .12, .6, .06, .76, hat, 'ball') } else at(0, 5.5, -.08, .48, .42, .48, '#4a3526', 'ball')
}

function truck(p, x, z, turn) {
  const s = Math.sin(turn), c = Math.cos(turn)
  const at = (dx, y, dz, a, b, d, color, mat = 0, list = 'box') => p[list](x + dx * c + dz * s, y, z - dx * s + dz * c, a, b, d, color, mat, -1, { turn })
  at(0, 2.3, 0, 3.1, .95, 9, '#e8eae7', METAL); at(0, 2.6, -5.6, 2.6, .75, 3.2, '#3a3f42'); at(0, 4.1, .9, 2.7, 1.25, 2.8, '#e8eae7', METAL); at(0, 4.15, .9, 2.76, .8, 2.3, '#31464f', GLASS); at(0, 4.15, .9, 2.2, .85, 2.86, '#31464f', GLASS)
  at(0, 2.6, 9.02, 2.1, .4, .06, '#23272b'); for (const dx of [-2.4, 2.4]) { at(dx, 2.6, 9.02, .4, .3, .08, '#fdf5dd', GLOW); at(dx, 2.5, -9.02, .3, .4, .06, '#b8281c') }
  for (const dx of [-2.75, 2.75]) for (const dz of [-5.6, 5.6]) { at(dx, 1.3, dz, .5, 1.3, 1.3, '#1f2224', 0, 'ball'); at(dx * 1.12, 1.3, dz, .28, .7, .7, '#aeb4b5', METAL, 'ball') }
}
