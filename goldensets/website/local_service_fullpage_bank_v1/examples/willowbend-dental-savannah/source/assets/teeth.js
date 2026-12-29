/* Twenty-eight teeth, in millimeters, each with its own coat of pink dye.
   openMouth(canvas) → { draw, pose, brushAt, contact, spot, left, dye, copy }. The dye comes off only where the brush has been, so left() is a count, not a guess. */
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const noise = (x, y, z) => { const s = Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.55; return s - Math.floor(s) }
/* width along the arch, height of crown, depth, kind: from the middle to the last molar */
const TOP = [[8.5, 10.6, 7, 'i'], [6.6, 9.5, 6.2, 'i'], [7.6, 10.6, 8, 'c'], [7, 8.7, 9, 'p'], [6.8, 8.2, 9.2, 'p'], [10.2, 7.5, 11, 'm'], [9.6, 7, 10.8, 'm']]
const LOW = [[5.3, 8.9, 5.8, 'i'], [5.9, 9.1, 6.2, 'i'], [6.9, 10.4, 7.6, 'c'], [7.1, 8.8, 7.7, 'p'], [7.2, 8.1, 8.3, 'p'], [11, 7.5, 10.4, 'm'], [10.4, 7.1, 10.1, 'm']]
const SHAPE = { i: { n: 2.5, top: 1.5, thin: .27 }, c: { n: 2.3, top: 3, thin: .42 }, p: { n: 2.6, top: 2.6, thin: 1 }, m: { n: 3.3, top: 2.4, thin: 1 } }
const CAP = .58, NU = 40, NV = 32

function arch(A, B) {
  const t = [0], x = [0], z = [B]; let s = [0]; for (let i = 1; i <= 240; i++) { const a = i / 240 * 2.3; x.push(A * Math.sin(a)); z.push(B * Math.cos(a)); t.push(a); s.push(s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])) }
  return d => { const m = Math.abs(d), g = d < 0 ? -1 : 1; let i = 1; while (i < 240 && s[i] < m) i++; const k = (m - s[i - 1]) / (s[i] - s[i - 1]), a = mix(t[i - 1], t[i], k), l = Math.hypot(A * Math.cos(a), B * Math.sin(a)); const tx = A * Math.cos(a) / l, tz = -g * B * Math.sin(a) / l; return { x: g * A * Math.sin(a), z: B * Math.cos(a) - 12, tx, tz, nx: -tz, nz: tx } }
}
const ARCH = [arch(27.5, 43), arch(25.5, 40)], teeth = []
for (const [jaw, set] of [TOP, LOW].entries()) for (const side of [-1, 1]) { let s = 0; set.forEach(([w, h, d, kind], i) => { teeth.push({ jaw, side, i, w, h, d, kind, s: side * (s + w / 2), f: ARCH[jaw](side * (s + w / 2)), up: jaw ? 1 : -1, id: teeth.length, lean: kind === 'i' ? (jaw ? .1 : .2) : kind === 'c' ? .08 : jaw ? -.1 : .03 }); s += w }) }
const gumAt = (t, x) => 2.3 * Math.pow(Math.min(1, Math.abs(x) / (t.w / 2)), 2.6)

function point(t, u, v) {                                         // u: around the tooth (.25 faces the cheek, .75 the tongue), v: gum to tip
  const a = u * TAU, c = Math.cos(a), s = Math.sin(a), q = SHAPE[t.kind], e = 2 / q.n, X = Math.sign(c) * Math.abs(c) ** e, Z = Math.sign(s) * Math.abs(s) ** e, k = Math.min(1, v / CAP), over = v > CAP ? (v - CAP) / (1 - CAP) * Math.PI / 2 : 0, r = Math.max(0, Math.cos(over)) ** .62, front = q.thin < 1
  const hw = t.w / 2 * mix(.80, 1.015, Math.sin(Math.min(1, k * 1.2) * Math.PI / 2)), hd = t.d / 2 * (front ? mix(1, q.thin, k ** 1.1) : mix(.92, 1, Math.sin(k * 2.6))), Xr = X * r, Zr = Z * r
  let y = -3 + k * (t.h - q.top + 3) + q.top * Math.sin(over), z = Zr * hd; const x = Xr * hw, crown = soft(.55, 1, k)
  if (t.kind === 'c') y -= 2.4 * Math.abs(Xr) ** 1.3 * crown; if (t.kind === 'i') y -= .7 * Xr * Xr * crown
  if (t.kind === 'm') y -= (1.7 * Math.exp(-Zr * Zr * 9) * (1 - .55 * Xr * Xr) + 1.1 * Math.exp(-Xr * Xr * 15) * (1 - .4 * Zr * Zr)) * soft(.1, .8, Math.sin(over)); if (t.kind === 'p') y -= 2.3 * Math.exp(-Zr * Zr * 8) * (1 - .75 * Xr * Xr) * soft(.1, .8, Math.sin(over))
  if (front && Z < 0) z += 1.3 * Math.sin(Math.PI * k) * -Zr; z += t.lean * y - (front ? .012 * y * y : 0)
  const f = t.f; return [f.x + x * f.tx + z * f.nx, t.up * (y - t.h), f.z + x * f.tz + z * f.nz, y - gumAt(t, x), Math.abs(X), over]
}
function normal(t, u, v) { const e = .004, a = point(t, u - e, v), b = point(t, u + e, v), c = point(t, u, Math.max(0, v - e)), d = point(t, u, Math.min(.995, v + e)), n = norm(cross(minus(b, a), minus(d, c))), p = point(t, u, v), m = [t.f.x, t.up * -t.h * .5, t.f.z]; return dot(n, minus(p, m)) < 0 ? n.map(q => -q) : n }

function openMouth(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false }); if (!gl) return null
  /* ---- shapes ---- */
  const mesh = (pos, nor, inf, idx) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); [[pos, 3], [nor, 3], [inf, 4]].forEach(([d, n], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0) }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); return { vao, n: idx.length } }
  const grid = (idx, base, nu, nv) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, b, c, b, c + 1, c) } }
  const jaws = [0, 1].map(jaw => {
    const pos = [], nor = [], inf = [], idx = []
    for (const t of teeth) if (t.jaw === jaw) { const base = pos.length / 3; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU, v = Math.min(.995, j / NV), p = point(t, u, v), n = normal(t, u, v); pos.push(p[0], p[1], p[2]); nor.push(...n); inf.push(u, v, t.id, clamp(.42 + .58 * soft(-.4, 2.6, p[3]), 0, 1) * (1 - .5 * soft(.86, 1, p[4]) * (p[5] ? .3 : 1)) * (p[5] ? mix(1, .8, soft(.9, 1.5, p[5])) : 1)) } grid(idx, base, NU, NV) }
    return { teeth: mesh(pos, nor, inf, idx), gum: gum(jaw) }
  })
  function gum(jaw) {
    const own = teeth.filter(t => t.jaw === jaw).sort((a, b) => a.s - b.s), last = own[13], end = last.s + last.w / 2, NS = 300, pos = [], nor = [], inf = [], idx = [], up = jaw ? 1 : -1, rows = []
    for (let i = 0; i <= NS; i++) {
      const s = mix(-end - 5, end + 5, i / NS), m = clamp(s, -end + .01, end - .01); let n = 0; while (n < 13 && m > own[n].s + own[n].w / 2) n++
      const t = own[n], x = m - t.s, near = own[clamp(n + (x > 0 ? 1 : -1), 0, 13)], k = Math.abs(x) / t.w, h = mix(t.h, near.h, k), d = mix(t.d, near.d, k) / 2, tail = Math.max(0, (Math.abs(s) - end) / 5), shut = Math.sqrt(Math.max(0, 1 - tail * tail)), g = gumAt(t, x), swell = .75 * Math.cos(x / t.w * Math.PI), f = ARCH[jaw](s), lean = t.lean * g
      rows.push([[0, -15], [d + 1, -15], [d + 2, -13.500], [d + 1.9 + swell, -9], [d + 1.3 + swell, -4], [d + 1.05 + swell * .5, -1 + g * .6], [d + .75 + swell * .2, g - .5], [d + .3, g + .15], [d - .5, g - .1], [d * .5, g - 1.2], [0, g - .9], [-d * .5, g - 1.2], [-d + .5, g - .1], [-d - .3, g + .15], [-d - .75, g - .5], [-d - 1.1, -1 + g * .6], [-d - 1.7, -4], [-d - 2.4, -9], [-d - 2.2, -13.500], [-d - 1.2, -15], [0, -15]].map(([z, y]) => { const zz = z * shut + lean, yy = mix(-15, y, shut) - (tail ? 1.5 * tail : 0); return [f.x + zz * f.nx, up * (yy - h), f.z + zz * f.nz, y - g] }))
    }
    const NQ = rows[0].length - 1
    rows.forEach((row, i) => row.forEach((p, j) => { const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(NS, i + 1)][j], c = row[Math.max(0, j - 1)], d = row[Math.min(NQ, j + 1)]; let n = norm(cross(minus(b, a), minus(d, c))); if (jaw) n = n.map(v => -v); pos.push(p[0], p[1], p[2]); nor.push(...n); inf.push(0, 0, 0, mix(.62, 1, soft(0, 3.5, Math.abs(p[3] + .2)))) }))
    grid(idx, 0, NQ, NS); return mesh(pos, nor, inf, idx)
  }
  const stick = (() => {                                          // the brush: bristle ends at 0, handle along +x
    const pos = [], nor = [], inf = [], idx = [], ring = (path, sides, kind) => { const base = pos.length / 3; path.forEach(([c, ry, rz, ax], j) => { for (let i = 0; i <= sides; i++) { const a = i / sides * TAU, e = sides > 9 ? .62 : 1, cy = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, cz = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e; pos.push(...(ax ? [c[0] + cy * ry, c[1], c[2] + cz * rz] : [c[0], c[1] + cy * ry, c[2] + cz * rz])); nor.push(...norm(ax ? [cy, ax === 2 ? -3 : 0, cz] : [j === 0 ? -1.5 : 0, cy / ry, cz / rz])); inf.push(kind === 1 ? c[1] / 9 : 0, 0, kind, 1) } }); grid(idx, base, sides, path.length - 1) }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const x = (i - 3.5) * 2.6, z = (j - 1.5) * 2.3; ring([[[x * 1.04, 0, z * 1.05], .1, .1, 2], [[x * 1.04, .1, z * 1.05], 1.15, 1.05, 1], [[x, 9, z], .95, .9, 1]], 7, 1) }
    ring([[[-13.500, 11, 0], .1, .1], [[-13.300, 11, 0], 1.3, 2.2], [[-12.600, 11, 0], 1.9, 3.7], [[-11, 11, 0], 2.3, 4.9], [[-7, 11, 0], 2.4, 5.6], [[3, 11, 0], 2.4, 5.6], [[8, 11, 0], 2.3, 5], [[12, 11, 0], 2.1, 3.8], [[17, 11.100, 0], 2, 2.7], [[24, 11.500, 0], 2, 2.3], [[42, 13, 0], 2.5, 2.8], [[62, 13.500, 0], 4, 5], [[95, 11.500, 0], 4.2, 5.4], [[140, 12, 0], 4, 5], [[190, 14, 0], 4, 5]], 20, 2); return mesh(pos, nor, inf, idx)
  })()
  /* ---- the dye: one small sheet per tooth ---- */
  const W = 48, H = 32, N = teeth.length, sheet = new Uint8Array((W + 1) * H * N), cells = [], dye = new Float32Array(W * H * N)
  teeth.forEach(t => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + .001) / W, v = Math.min(.99, (j + .5) / H), p = point(t, u, v), a = point(t, u + .5 / W, v), b = point(t, u, Math.min(.995, v + .5 / H)), n = normal(t, u, v), open = p[3] > -.1; cells.push({ p, n, t, area: open ? Math.hypot(...cross(minus(a, p), minus(b, p))) : 0, inner: u > .5, gum: p[3] < 1.7, reach: p[5] < .2 && p[4] > .93 ? .035 : p[3] < 1 ? .4 : p[5] > 1 && t.kind !== 'i' ? .7 : 1 }) } })
  let start = 1; const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); let stale = true
  const pink = i => dye[i] > .42 ? cells[i].area : 0
  function left(test = () => true) { let a = 0, b = 0; for (let i = 0; i < cells.length; i++) if (cells[i].area && test(cells[i])) { b += cells[i].area; a += pink(i) } return b ? a / b : 0 }
  function paint(on = true) { cells.forEach((c, i) => { const g = noise(c.t.id, Math.floor(i % W / 3), Math.floor(i / W % H / 3)); dye[i] = on ? clamp(.72 + .3 * g + (c.gum ? .2 : 0) - (c.p[5] > .6 && c.t.kind === 'i' ? .35 * g : 0), 0, 1) : 0 }); stale = true; start = left() }
  function send() { for (let k = 0; k < N; k++) for (let j = 0; j < H; j++) { const a = (k * H + j) * (W + 1), b = (k * H + j) * W; for (let i = 0; i < W; i++) sheet[a + i] = dye[b + i] * 255; sheet[a + W] = sheet[a] } gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W + 1, H * N, 0, gl.RED, gl.UNSIGNED_BYTE, sheet); stale = false }
  /* ---- light ---- */
  const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 f; uniform mat4 M, VP; out vec3 P, N, L; out vec4 F; void main(){ vec4 w = M * vec4(p, 1.); P = w.xyz; N = mat3(M) * n; L = p; F = f; gl_Position = VP * w; }`
  const FS = `#version 300 es
precision highp float; in vec3 P, N, L; in vec4 F; uniform sampler2D dye; uniform vec3 eye, right, upv; uniform int kind; uniform float shade; out vec4 o;
float h3(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float pane(vec2 r, vec2 c, vec2 s, float b){ vec2 d = abs(r - c) - s; return smoothstep(b, -b, max(d.x, d.y)); }
void main(){
  vec3 V = normalize(eye - P), n = normalize(N); if (dot(n, V) < 0. && kind != 2) n = -n; vec3 back = normalize(cross(right, upv)), base; float wet = 1., ao = F.w, rough = .05;
  if (kind == 0) { float v = F.y, id = floor(F.z + .5), g = .5 / 32.; float d = texture(dye, vec2((F.x * 48. + .5) / 49., (id + clamp(v, g, 1. - g)) / 28.)).r;
    vec3 gumside = mix(vec3(.84,.64,.34), vec3(.97,.98,1.), shade), tip = mix(vec3(.93,.84,.64), vec3(1.), shade); base = mix(gumside, tip, smoothstep(.05, .5, v));
    float e = vn(L * 1.7) * .5 + vn(L * 4.3) * .3 + vn(L * 9.) * .2; float c = smoothstep(.40, .52, d + (e - .5) * .55); vec3 pk = mix(vec3(.99,.20,.58), vec3(.78,.0,.36), smoothstep(.45, 1., d + (e - .5) * .8)); base = mix(base, pk, c * .97); n = normalize(n + (vec3(vn(L * 5.), vn(L * 5. + 9.), vn(L * 5. + 17.)) - .5) * .16 * c); wet = mix(1., .7, c); rough = mix(.045, .12, c); }
  else if (kind == 1) { float e = vn(L * .9), s = vn(L * .55); base = mix(vec3(.93,.40,.38), vec3(.82,.24,.26), e * .6 + s * .4); n = normalize(n + (vec3(s, vn(L * .8 + 7.), vn(L * .8 + 13.)) - .5) * .30); rough = .10; wet = .8; }
  else { bool br = F.z < 1.5; base = br ? mix(vec3(.04,.62,.50), vec3(.97), smoothstep(.0, .4, F.x)) : vec3(1.,.72,.03); wet = br ? .1 : .8; if (br) ao = mix(1., .55, F.x); }
  base = pow(base, vec3(2.2)); vec3 key = normalize(-right * .55 + upv * .8 + back * .75), fill = normalize(right * .9 + upv * .1 + back * .5); float nk = dot(n, key), nf = dot(n, fill);
  float w = kind == 2 ? .15 : .38; vec3 li = vec3(1.02,1.,.97) * max(0., (nk + w) / (1. + w)) * 1.02 + vec3(.86,.96,.94) * max(0., (nf + .4) / 1.4) * .34 + mix(vec3(.34,.38,.37), vec3(.58,.61,.61), dot(n, upv) * .5 + .5) * .62;
  vec3 col = base * li * ao; vec3 R = reflect(-V, n); vec2 r = vec2(dot(R, right), dot(R, upv)); float F0 = .04 + .5 * pow(1. - max(0., dot(n, V)), 4.);
  float lamp = pane(r, vec2(-.42, .52), vec2(.20, .16), rough) + .55 * pane(r, vec2(.62, .1), vec2(.05, .42), rough) + .35 * pane(r, vec2(-.1, -.62), vec2(.3, .05), rough);
  col += wet * ao * (lamp * (.42 + F0) + F0 * vec3(.55,.80,.72)); col = col / (1. + max(0., max(col.r, max(col.g, col.b)) - .92) * .5); o = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), 1.);
}`
  const prog = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(prog, x) } gl.linkProgram(prog); gl.useProgram(prog)
  const U = Object.fromEntries(['M', 'VP', 'eye', 'right', 'upv', 'kind', 'shade'].map(k => [k, gl.getUniformLocation(prog, k)]))
  /* ---- where everything is ---- */
  const pose = { yaw: 0, pitch: 0, dist: 170, x: 0, y: 0, z: 14, top: 8, open: 24, up: 0, low: 0, fwd: 0, sx: 0, sy: 0 }, FOV = 26 * Math.PI / 180; let cam = {}, shade = .62, brush = null
  function jawMat(jaw, q = pose) { const a = (jaw ? q.open : -q.top) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hy = jaw ? 10 : -10, hz = -52, slide = jaw ? -q.low : q.up; return { r: [1, 0, 0, 0, c, s, 0, -s, c], t: [0, hy - (c * hy - s * hz) + slide, hz - (s * hy + c * hz) + (jaw ? q.fwd : 0)] } }
  const out = (m, p, w = 1) => [m.r[0] * p[0] + m.r[3] * p[1] + m.r[6] * p[2] + w * m.t[0], m.r[1] * p[0] + m.r[4] * p[1] + m.r[7] * p[2] + w * m.t[1], m.r[2] * p[0] + m.r[5] * p[1] + m.r[8] * p[2] + w * m.t[2]], into = (m, p, w = 1) => { const q = w ? minus(p, m.t) : p; return [dot(m.r.slice(0, 3), q), dot(m.r.slice(3, 6), q), dot(m.r.slice(6, 9), q)] }
  const m4 = m => [m.r[0], m.r[1], m.r[2], 0, m.r[3], m.r[4], m.r[5], 0, m.r[6], m.r[7], m.r[8], 0, ...m.t, 1]
  function look(w, h) {
    const q = pose, y = q.yaw * Math.PI / 180, p = q.pitch * Math.PI / 180, b = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], r = norm([Math.cos(y), 0, -Math.sin(y)]), u = cross(b, r), at = [q.x, q.y, q.z], e = [at[0] + b[0] * q.dist, at[1] + b[1] * q.dist, at[2] + b[2] * q.dist], f = 1 / Math.tan(FOV / 2), as = w / h, near = 20, far = 600, A = (far + near) / (near - far), B = 2 * far * near / (near - far), row = (v, k) => [v[0] * k, v[1] * k, v[2] * k, -dot(v, e) * k]
    const X = row(r, f / as), Y = row(u, f), Z = row(b, 1), c = [0, 1, 2, 3].map(i => [X[i] - q.sx * Z[i], Y[i] - q.sy * Z[i], A * Z[i] + (i === 3 ? B : 0), -Z[i]]).flat(); return cam = { e, r, u, b, f, as, vp: c }
  }
  function draw(w = canvas.width, h = canvas.height) {
    if (stale) send(); const c = look(w, h); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.uniformMatrix4fv(U.VP, false, c.vp); gl.uniform3fv(U.eye, c.e); gl.uniform3fv(U.right, c.r); gl.uniform3fv(U.upv, c.u); gl.uniform1f(U.shade, shade)
    const put = (m, k, x) => { gl.uniformMatrix4fv(U.M, false, m); gl.uniform1i(U.kind, k); gl.bindVertexArray(x.vao); gl.drawElements(gl.TRIANGLES, x.n, gl.UNSIGNED_INT, 0) }
    for (const j of [0, 1]) if ((j ? pose.low : pose.up) < 88) { const m = m4(jawMat(j)); put(m, 1, jaws[j].gum); put(m, 0, jaws[j].teeth) }
    if (brush) { const m = jawMat(brush.jaw), y = out(m, brush.n, 0), x = out(m, brush.along, 0), z = cross(x, y), o = out(m, brush.p); put([...x, 0, ...y, 0, ...z, 0, ...o, 1], 2, stick) }
  }
  /* ---- the brush: what is under the pointer, and what comes off ---- */
  function contact(px, py) {                                      // px, py in -1..1 across the canvas
    const q = pose, d = norm([0, 1, 2].map(i => cam.r[i] * (px - q.sx) * cam.as / cam.f + cam.u[i] * (py - q.sy) / cam.f - cam.b[i])); let best = null, score = 1e9
    for (const jaw of [0, 1]) { if ((jaw ? q.low : q.up) > 60) continue; const m = jawMat(jaw), o = into(m, cam.e), r = into(m, d, 0); for (const c of cells) { if (c.t.jaw !== jaw || !c.area) continue; const x = c.p[0] - o[0], y = c.p[1] - o[1], z = c.p[2] - o[2], t = x * r[0] + y * r[1] + z * r[2], off = Math.hypot(x - t * r[0], y - t * r[1], z - t * r[2]); if (off > 5 || dot(c.n, r) > .05) continue; const k = t + off * 9; if (k < score) { score = k; best = c } } }
    return best && { jaw: best.t.jaw, p: best.p.slice(0, 3), n: best.n }
  }
  const spot = (id, u, v) => { const t = teeth[id]; return { jaw: t.jaw, p: point(t, u, v).slice(0, 3), n: normal(t, u, v) } }
  function brushAt(c, dt = 0, k = 1, shake = 0) {                 // move the brush there; dt seconds of brushing
    if (!c) { brush = null; return } const m = jawMat(c.jaw), way = into(m, [0, 1, 2].map(i => cam.r[i] * .86 - cam.u[i] * .42 + cam.b[i] * .30), 0); if (!brush || brush.jaw !== c.jaw) brush = { jaw: c.jaw, p: c.p, n: c.n }
    brush.p = brush.p.map((v, i) => mix(v, c.p[i], k)); brush.n = norm(brush.n.map((v, i) => mix(v, c.n[i], k * .7))); const a = dot(way, brush.n); brush.along = norm(way.map((v, i) => v - a * brush.n[i])); const p = brush.p, n = brush.n, al = brush.along, ac = cross(al, n); if (shake) brush.p = p.map((v, i) => v + al[i] * shake)
    if (dt) for (let i = 0; i < cells.length; i++) { const e = cells[i]; if (e.t.jaw !== c.jaw || !e.area || !dye[i]) continue; const d = minus(e.p, p), x = dot(d, al) / 12, y = dot(d, ac) / 6.5, z = dot(d, n) / 7, q = x * x + y * y + z * z; if (q < 1 && dot(e.n, n) > -.1) { dye[i] = Math.max(0, dye[i] - 3.4 * dt * (1 - q * q) * e.reach); stale = true } }
  }
  function copy(to, change, tone) { const keep = { ...pose }, b = brush, s = shade, d = dye.slice(), w = canvas.width, h = canvas.height; Object.assign(pose, { sx: 0, sy: 0, up: 0, low: 0 }, change); brush = null; shade = tone; dye.fill(0); stale = true; const k = Math.min(1, w / to.width, h / to.height), tw = Math.floor(to.width * k), th = Math.floor(to.height * k); draw(tw, th); const c = to.getContext('2d'); c.clearRect(0, 0, to.width, to.height); c.drawImage(canvas, 0, h - th, tw, th, 0, 0, to.width, to.height); Object.assign(pose, keep); brush = b; shade = s; dye.set(d); stale = true; draw() }
  paint(); return { draw, pose, contact, spot, brushAt, left: test => left(test) / (test ? 1 : start), paint, copy, look }
}
