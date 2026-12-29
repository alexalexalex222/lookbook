/* The jury box: twelve chairs, what their owners left on them, and afternoon light through tall windows.
   Feet, y up, the jury looks along +z toward you. Every pass takes one sun ray and one piece of sky, and passes
   are averaged, so a still view settles into soft light and then nothing more is drawn. */
const OAK = [.36, .185, .075], PALE = [.43, .235, .10], LEATHER = [.028, .085, .058], BRASS = [.62, .40, .12]
const WOOD = 1, HIDE = 2, PLASTER = 3, FLOOR = 4, METAL = 5, CLOTH = 6
const ROWS = [{ y: .55, z: 1.5, x: -.62 }, { y: 1.45, z: -2.5, x: .62 }]
const seat = i => { const r = ROWS[i < 6 ? 0 : 1]; return [(i % 6 - 2.5) * 2.62 + r.x, r.y, r.z] }

/* ---- turning things ---- */
const turnBy = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)] }
const both = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]
const spin = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1] + w * v[0], b = z * v[0] - x * v[2] + w * v[1], c = x * v[1] - y * v[0] + w * v[2]; return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)] }
const STILL = [0, 0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]

/* one list of rounded blocks, one of round rods; r is the rounding, bend curves a block like a chair back */
function pieces() {
  const block = [], rod = [], nail = []
  let at = [0, 0, 0], q = STILL
  const put = (list, p, half, color, mat, turn, r, bend) => { const w = spin(q, p), t = turn ? both(q, turn) : q; list.push(at[0] + w[0], at[1] + w[1], at[2] + w[2], ...half, ...t, ...color, mat, r, bend, (list.length * .0137) % 1, 0) }
  return {
    blocks: block, rods: rod, nails: nail,
    from(p, turn) { at = p; q = turn },
    box: (x, y, z, w, h, d, color, mat = 0, { turn, r = .02, bend = 0 } = {}) => put(block, [x, y, z], [w / 2, h / 2, d / 2], color, mat, turn, Math.min(r, w / 2, h / 2, d / 2), bend),
    rod: (x, y, z, w, h, color, mat = 0, turn) => put(rod, [x, y, z], [w / 2, h / 2, w / 2], color, mat, turn, 0, 0),
    nail: (x, y, z) => put(nail, [x, y, z], [.0275, .0275, .0275], BRASS, METAL, null, .0275, 0),
    ball: (x, y, z, w, color, mat = 0) => put(block, [x, y, z], [w / 2, w / 2, w / 2], color, mat, null, w / 2, 0)
  }
}

/* what somebody left behind */
const LEFT = [
  g => { g.ball(-.2, .2, .1, .5, [.72, .42, .07], CLOTH); g.ball(.2, .15, .25, .36, [.62, .2, .16], CLOTH); g.rod(-.05, .36, .2, .035, 1.05, PALE, WOOD, both(turnBy(Z, 1.0), turnBy(X, .4))); g.rod(-.2, .38, .1, .035, 1.05, PALE, WOOD, both(turnBy(Z, -.9), turnBy(X, .3))) },
  g => { g.box(0, .17, 0, .74, .36, .8, [.06, .12, .24], CLOTH, { r: .17 }); g.box(0, .04, .5, .62, .05, .42, [.05, .1, .2], CLOTH, { r: .025, bend: -.1 }) },
  g => { g.rod(.28, .52, .1, .32, .86, [.05, .22, .19], METAL); g.rod(.28, 1.05, .1, .25, .24, [.55, .55, .52], METAL); g.box(-.32, .1, .2, .5, .12, .62, [.58, .4, .2], HIDE, { r: .06, turn: turnBy(Y, .3) }) },
  g => { g.box(-.08, .1, .1, .56, .16, .82, [.72, .66, .55], 0, { turn: turnBy(Y, .35) }); g.box(-.08, .19, .1, .58, .03, .84, [.55, .11, .08], 0, { turn: turnBy(Y, .35) }); for (const x of [-.17, .13]) g.box(x, .25, .2, .2, .04, .16, [.03, .03, .03], METAL, { r: .02, turn: turnBy(Y, .35) }) },
  g => { g.box(0, 1.98, -.83, 1.72, .5, .5, [.58, .23, .12], CLOTH, { r: .2, bend: .1 }); g.box(0, 1.52, -.55, 1.45, .95, .13, [.55, .21, .11], CLOTH, { r: .06, bend: .1 }); g.box(-.92, 1.2, -.6, .34, 1.5, .2, [.6, .24, .13], CLOTH, { r: .1, turn: turnBy(Z, -.1) }) },
  g => { g.rod(.98, .1, .82, .085, 2.9, [.2, .09, .04], WOOD, both(turnBy(X, -.16), turnBy(Z, .08))); g.box(.88, 1.55, .6, .42, .1, .1, [.2, .09, .04], WOOD, { r: .05 }) },
  g => { for (const [x, z, a] of [[-.2, .15, .5], [.22, .05, -.3]]) { g.box(x, .1, z, .4, .14, .56, [.68, .47, .2], HIDE, { r: .07, turn: turnBy(Y, a) }); for (const k of [-.13, 0, .13]) g.box(x + k + Math.sin(a) * .36, .1, z + .36, .11, .12, .36, [.66, .45, .19], HIDE, { r: .055, turn: turnBy(Y, a) }) } },
  g => { g.rod(-.98, .35, .75, .24, 1.9, [.09, .12, .24], CLOTH, both(turnBy(X, -.2), turnBy(Z, -.09))); g.rod(-1.07, 1.45, .53, .07, .5, [.42, .25, .1], WOOD, both(turnBy(X, -.2), turnBy(Z, -.09))) },
  g => { g.box(0, .42, .02, 1.02, .72, .46, [.34, .05, .07], HIDE, { r: .14 }); g.box(0, .66, .26, .24, .12, .05, BRASS, METAL); for (const s of [-1, 1]) g.box(s * .3, .92, .02, .07, .46, .07, [.3, .04, .06], HIDE, { r: .035, turn: turnBy(Z, s * .3) }); g.box(0, 1.13, .02, .46, .07, .07, [.3, .04, .06], HIDE, { r: .035 }) },
  g => { for (let i = 0; i < 4; i++) g.box(i % 2 * .02, .06 + i * .045, .05, 1.05 - i % 2 * .03, .04, .8, [.66, .64, .57], 0, { turn: turnBy(Y, -.22 + i * .02) }); g.box(-.03, .235, -.12, .7, .012, .1, [.1, .1, .1], 0, { turn: turnBy(Y, -.2), r: .003 }); g.box(.2, .235, .2, .34, .012, .3, [.32, .32, .3], 0, { turn: turnBy(Y, -.2), r: .003 }) },
  g => { g.rod(1.02, .98, .35, .29, .48, [.8, .77, .7]); g.rod(1.02, .97, .35, .305, .24, [.42, .25, .12], CLOTH); g.rod(1.02, 1.23, .35, .31, .05, [.06, .05, .05]) },
  g => { g.box(-.04, .07, .05, .72, .06, .98, [.82, .7, .28], 0, { turn: turnBy(Y, -.18) }); g.box(-.12, .11, -.38, .72, .07, .09, [.3, .1, .07], 0, { turn: turnBy(Y, -.18) }); g.rod(.12, .14, .15, .05, .62, [.8, .5, .06], 0, both(turnBy(Y, .6), turnBy(X, Math.PI / 2))) }
]

function chair(g, i, sway) {
  const p = seat(i), swivel = turnBy(Y, sway.turn), lean = both(swivel, turnBy(X, sway.lean))
  g.from(p, swivel)
  g.rod(0, .5, 0, .26, .95, [.3, .3, .28], METAL)
  for (const a of [.785, 2.356]) g.box(0, .12, 0, 1.9, .14, .24, OAK, WOOD, { turn: turnBy(Y, a), r: .06 })
  g.from([p[0], p[1] + 1.05, p[2]], lean)
  g.box(0, .06, 0, 1.74, .18, 1.66, OAK, WOOD, { r: .07 })
  g.box(0, .28, .03, 1.72, .36, 1.68, LEATHER, HIDE, { r: .16 })
  const back = turnBy(X, -.17)
  g.box(0, 1.55, -.92, 1.9, 2.2, .14, OAK, WOOD, { r: .06, bend: .12, turn: back })
  g.box(0, 1.52, -.78, 1.58, 1.76, .26, LEATHER, HIDE, { r: .12, bend: .12, turn: back })
  for (const s of [-1, 1]) {
    g.box(s * 1, .62, .32, .13, 1.0, .2, OAK, WOOD, { r: .05 }); g.box(s * .98, .55, -.7, .13, .9, .2, OAK, WOOD, { r: .05 })
    g.box(s * 1.01, 1.1, -.12, .24, .12, 1.62, PALE, WOOD, { r: .055 })
    for (let k = 0; k < 6; k++) { const n = spin(back, [s * .7, k * .27 - .68, .145 + .12 * .49]); g.nail(n[0], n[1] + 1.52, n[2] - .78) }
  }
  for (let k = 0; k < 7; k++) { const x = (k - 3) * .21, n = spin(back, [x, .8, .145 + .12 * x * x]); g.nail(n[0], n[1] + 1.52, n[2] - .78) }
  g.from(spin(lean, [0, .46, 0]).map((v, k) => v + [p[0], p[1] + 1.05, p[2]][k]), lean)
  LEFT[i](g)
}

function room(g) {
  g.from([0, 0, 0], STILL)
  g.box(0, -.5, 6, 90, 1, 44, [.2, .22, .19], FLOOR)
  g.box(0, .275, 1.35, 18.4, .55, 4.3, OAK, WOOD); g.box(0, .72, -2.75, 18.4, 1.45, 4.1, OAK, WOOD); g.box(0, 1.47, -.72, 18.4, .07, .16, PALE, WOOD)
  // the wall behind: boards below, plaster above
  g.box(0, 16, -5.4, 90, 40, .6, [.36, .44, .35], PLASTER)
  g.box(0, 3, -5.05, 90, 6, .16, OAK, WOOD)
  for (let x = -40; x <= 40; x += 3.2) g.box(x, 3.05, -4.94, .42, 6, .12, PALE, WOOD)
  g.box(0, 6.05, -4.92, 90, .36, .28, PALE, WOOD); g.box(0, 6.26, -4.84, 90, .1, .44, PALE, WOOD); g.box(0, 5.45, -4.93, 90, .5, .14, PALE, WOOD)
  // the front of the box
  for (const s of [-1, 1]) { g.box(s * 9.15, 1.7, -.6, .3, 3.4, 8.7, OAK, WOOD, { r: .05 }); g.box(s * 9.15, 3.44, -.6, .52, .14, 8.9, PALE, WOOD, { r: .06 }); g.box(s * 9.15, 1.5, 3.85, .55, 3, .55, PALE, WOOD, { r: .05 }) }
  g.box(0, 1.02, 3.85, 18, 2.04, .2, OAK, WOOD)
  for (let i = 0; i <= 6; i++) g.box((i - 3) * 2.95, 1.02, 3.97, .34, 2.02, .1, PALE, WOOD)
  g.box(0, .18, 3.98, 18, .36, .12, PALE, WOOD); g.box(0, 1.86, 3.98, 18, .3, .12, PALE, WOOD); g.box(0, 2.1, 3.9, 18.3, .13, .52, PALE, WOOD, { r: .05 })
  for (let i = 0; i <= 6; i++) g.rod((i - 3) * 2.95, 2.36, 3.9, .07, .42, BRASS, METAL)
  g.rod(0, 2.6, 3.9, .11, 18, BRASS, METAL, turnBy(Z, Math.PI / 2))
}

function openCourt() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null
  const PLACE = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aC; layout(location=1) in vec3 aN; layout(location=2) in vec3 iPos; layout(location=3) in vec3 iHalf;
  layout(location=4) in vec4 iTurn; layout(location=5) in vec4 iColor; layout(location=6) in vec4 iMore;
  uniform mat4 uView; uniform float uRod;
  vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  vec3 local, normal;
  vec3 place() {
    local = uRod > .5 ? aC * iHalf : aC * (iHalf - iMore.x) + aN * iMore.x; normal = aN;
    normal.x -= 2. * iMore.y * local.x * aN.z; local.z += iMore.y * local.x * local.x;
    return spin(iTurn, local) + iPos;
  }`
  const SHADOW_V = PLACE + 'void main() { gl_Position = uView * vec4(place(), 1.); }', SHADOW_F = '#version 300 es\nprecision mediump float; void main() {}'
  const V = PLACE + `
  out vec3 vW, vN, vL, vH; flat out vec4 vColor; flat out float vSeed;
  void main() { vW = place(); vN = spin(iTurn, normalize(normal)); vL = local; vH = iHalf; vColor = iColor; vSeed = iMore.z; gl_Position = uView * vec4(vW, 1.); }`
  const F = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vW, vN, vL, vH; flat in vec4 vColor; flat in float vSeed; out vec4 color;
  uniform vec3 uEye, uSun, uSky; uniform mat4 uSunView, uSkyView; uniform sampler2DShadow uSunMap, uSkyMap; uniform float uPick; uniform vec3 uAt;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  float open(sampler2DShadow map, mat4 view, vec3 w) { vec3 p = (view * vec4(w, 1.)).xyz * .5 + .5; if (any(lessThan(p, vec3(0))) || any(greaterThan(p, vec3(1)))) return 1.; return texture(map, vec3(p.xy, p.z - .0011)); }
  void main() {
    vec3 n = normalize(vN), c = vColor.rgb, eye = normalize(uEye - vW); float m = vColor.a, shine = 0., tight = 40.;
    vec3 l = vH.y > vH.x && vH.y > vH.z ? vL.yxz : vH.z > vH.x ? vL.zxy : vL.xyz; l += vSeed * 40.;
    if (m > .5 && m < 1.5) { // oak, quarter sawn: long grain and short flecks
      float across = l.y + l.z * .7, wave = noise(vec2(l.x * .35, across * 2.)) * .5;
      float g = noise(vec2(l.x * .5, across * 22. + wave * 9.)), fine = noise(vec2(l.x * 3., across * 90.));
      c *= .72 + .3 * g + .16 * fine + .14 * noise(vec2(l.x * .2 + vSeed * 9., across * 1.3)); shine = .09; tight = 24.;
    }
    else if (m > 1.5 && m < 2.5) { c *= .82 + .3 * noise(l.xy * 5.) + .1 * noise(l.xz * 60.); shine = .2; tight = 16.; }
    else if (m > 2.5 && m < 3.5) c *= .95 + .06 * noise(vW.xy * .6) + .025 * noise(vW.xy * 14.);
    else if (m > 3.5 && m < 4.5) { vec2 t = abs(fract(vW.xz / 1.5) - .5); c *= (.88 + .16 * noise(floor(vW.xz / 1.5) * 7.) + .08 * noise(vW.xz * 6.)) * (1. - .25 * step(.492, max(t.x, t.y))); shine = .12; }
    else if (m > 4.5 && m < 5.5) { shine = 1.1; tight = 60.; }
    else if (m > 5.5) c *= .74 + .42 * noise(vec2(l.x * 26., l.y * 9. + l.z * 9.)) ;
    vec3 at = vW + n * .035;
    float sun = max(dot(n, uSun), 0.) * open(uSunMap, uSunView, at), sky = max(dot(n, uSky), 0.) * open(uSkyMap, uSkyView, at);
    vec3 cool = mix(vec3(1., .98, .94), vec3(.92, 1., 1.05), smoothstep(.3, -.6, uSky.x));
    vec3 light = vec3(1., .80, .52) * 3.5 * sun + cool * 1.02 * sky + vec3(.34, .24, .15) * .20 * (.6 - .4 * n.y) + .035;
    vec3 o = c * light;
    if (shine > 0.) {
      float f = .25 + .75 * pow(1. - max(dot(n, eye), 0.), 3.); vec3 h = normalize(uSun + eye), k = normalize(uSky + eye);
      vec3 tint = m > 4.5 ? c * 1.7 : vec3(1.);
      o += tint * shine * f * (vec3(1., .85, .6) * 3. * pow(max(dot(n, h), 0.), tight * 2.) * sun + cool * 1.6 * pow(max(dot(n, k), 0.), tight) * sky);
    }
    // the chair you picked stands in a little more light
    if (uPick > 0.) { vec2 d = (vW.xz - uAt.xz) * vec2(1., .8); float near = vW.y > uAt.y + .1 ? exp(-pow(dot(d, d) * .42, 2.)) : 0.; o *= 1. + uPick * (near * 1.05 - .3 * (1. - near) * step(vW.y, 6.3)); }
    color = vec4(o, 1.);
  }`
  const FLAT = `#version 300 es
  void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`
  const SUM = `#version 300 es
  precision highp float; uniform sampler2D uPic; out vec4 color; void main() { color = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0); }`
  const SHOW = `#version 300 es
  precision highp float; uniform sampler2D uPic; uniform float uN; out vec4 color;
  void main() { vec3 o = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0).rgb / uN; o = o * (1. + o * .10) / (1. + o * .62) * 1.24; color = vec4(pow(clamp(o, 0., 1.), vec3(1. / 2.2)), 1.); }`
  function program(v, f) {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s) }
    gl.linkProgram(p)
    const at = {}
    return { use: () => gl.useProgram(p), at: name => at[name] ??= gl.getUniformLocation(p, name) }
  }
  const main = program(V, F), shade = program(SHADOW_V, SHADOW_F), sum = program(FLAT, SUM), show = program(FLAT, SHOW)

  /* a rounded block (its corners are eighths of a ball) and a round rod */
  function shape(data, isRod) {
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    return () => {
      const vao = gl.createVertexArray(), many = gl.createBuffer(); let count = 0, off = 0
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12) }
      gl.bindBuffer(gl.ARRAY_BUFFER, many)
      ;[3, 3, 4, 4, 4].forEach((size, i) => { gl.enableVertexAttribArray(i + 2); gl.vertexAttribPointer(i + 2, size, gl.FLOAT, false, 72, off); gl.vertexAttribDivisor(i + 2, 1); off += size * 4 })
      return { fill(list) { gl.bindBuffer(gl.ARRAY_BUFFER, many); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); count = list.length / 18 }, draw(p) { if (!count) return; gl.uniform1f(p.at('uRod'), isRod ? 1 : 0); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, data.length / 6, count) } }
    }
  }
  const brick = [], bead = [], tube = []
  for (const [solid, steps] of [[brick, [[-1, -1], [-.5, -1], [0, -1], [0, 1], [.5, 1], [1, 1]]], [bead, [[-1, 0], [0, 0], [1, 0]]]]) for (const axis of [0, 1, 2]) for (const side of [-1, 1]) for (let i = 0; i < steps.length - 1; i++) for (let j = 0; j < steps.length - 1; j++) for (const [a, b] of side > 0 ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
    const u = steps[i + a], w = steps[j + b], n = [0, 0, 0], c = [0, 0, 0]
    n[axis] = side; n[(axis + 1) % 3] = Math.tan(u[0] * Math.PI / 4); n[(axis + 2) % 3] = Math.tan(w[0] * Math.PI / 4); c[axis] = side; c[(axis + 1) % 3] = u[1]; c[(axis + 2) % 3] = w[1]
    const long = Math.hypot(...n); solid.push(...c, ...n.map(v => v / long))
  }
  for (let i = 0; i < 18; i++) { const [a, b] = [i, i + 1].map(k => [Math.cos(k / 9 * Math.PI), Math.sin(k / 9 * Math.PI)]); for (const [p, y] of [[a, -1], [b, 1], [b, -1], [a, -1], [a, 1], [b, 1]]) tube.push(p[0], y, p[1], p[0], 0, p[1]); for (const y of [1, -1]) for (const p of y > 0 ? [[0, 0], b, a] : [[0, 0], a, b]) tube.push(p[0], y, p[1], 0, y, 0) }
  const blockOf = shape(brick, false), rodOf = shape(tube, true), still = [blockOf(), rodOf()], moving = [blockOf(), rodOf()], blind = blockOf(), nails = shape(bead, false)()
  { const g = pieces(); room(g); still[0].fill(g.blocks); still[1].fill(g.rods) }

  function shadowMap(size) {
    const tex = gl.createTexture(), fb = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE])
    return { tex, fb, size }
  }
  const sunMap = shadowMap(2048), skyMap = shadowMap(1536)
  let pic, total
  function target(w, h, depth) {
    const tex = gl.createTexture(), fb = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    let rb; if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb) }
    return { tex, fb, drop() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); if (rb) gl.deleteRenderbuffer(rb) } }
  }

  /* ---- arithmetic ---- */
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o }
  function look(eye, z) { const x = unit(cross(Math.abs(z[1]) > .99 ? [0, 0, 1] : Y, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]) }
  const rayView = (d, wide) => times(new Float32Array([1 / wide, 0, 0, 0, 0, 1 / wide, 0, 0, 0, 0, -1 / 70, 0, 0, 0, 0, 1]), look([0, 4, 0], d))
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }

  /* two tall windows, somewhere behind your left shoulder */
  const SUN = [-1.02, .5], sunRay = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
  {
    const d = sunRay(...SUN), side = unit(cross(Y, d)), up = cross(d, side), g = pieces()
    const q = both(turnBy(Y, SUN[0]), turnBy(X, -SUN[1])), at = (s, u) => d.map((v, i) => v * 42 + side[i] * s + up[i] * u + [0, 4, 0][i])
    const bar = (s, u, w, h) => { g.from(at(s, u), q); g.box(0, 0, 0, w, h, .3, OAK) }
    bar(-34, 0, 40, 60); bar(34.8, 0, 40, 60); bar(0, 26, 60, 26); bar(0, -23, 60, 30); bar(.4, 0, 2.7, 60)
    for (const s of [-7.5, 7.9]) { for (const k of [-2.2, 2.2]) bar(s + k, 2, .34, 26); for (const k of [-3.6, 1, 5.6, 10]) bar(s, k, 13.5, .34) }
    blind.fill(g.blocks)
  }

  let view, n = 0, wide = 0, high = 0
  /* v: { w, h (dots), x, y (where the middle of the box stands), scale (dots per foot), yaw, pitch, pick, at } */
  function set(v) {
    if (v.w !== wide || v.h !== high) { wide = canvas.width = v.w; high = canvas.height = v.h; pic?.drop(); total?.drop(); pic = target(wide, high, true); total = target(wide, high) }
    const far = 46, back = [Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch)], aim = [0, 3, 0]
    view = { ...v, back, eye: aim.map((a, i) => a + back[i] * far), f: v.scale * far }; view.look = look(view.eye, back); n = 0
  }
  function sit(sways) { const g = pieces(); sways.forEach((s, i) => chair(g, i, s)); moving[0].fill(g.blocks); moving[1].fill(g.rods); nails.fill(g.nails); n = 0 }
  const lens = (jx, jy) => { const { w, h, f, x, y } = view, near = 10, far = 160; return new Float32Array([2 * f / w, 0, 0, 0, 0, 2 * f / h, 0, 0, 1 - 2 * (x + jx) / w, 2 * (y + jy) / h - 1, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]) }
  function project([x, y, z]) { const m = view.look, a = m[0] * x + m[4] * y + m[8] * z + m[12], b = m[1] * x + m[5] * y + m[9] * z + m[13], c = -(m[2] * x + m[6] * y + m[10] * z + m[14]); return [view.x + view.f * a / c, view.y - view.f * b / c] }
  const everything = (p, sunToo) => { for (const s of [...still, ...moving]) s.draw(p); if (sunToo) blind.draw(p) }
  function depthPass(map, m, sunToo) { gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(shade.at('uView'), false, m); everything(shade, sunToo) }
  function pass() {
    const i = n + 1, sun = sunRay(SUN[0] + (halton(i, 2) - .5) * .022, SUN[1] + (halton(i, 3) - .5) * .022)
    // daylight comes from the windows, the high ceiling and the room behind you
    const up = .02 + .98 * halton(i, 5), ring = (halton(i, 7) - .5) * 3.5 - .35, r = Math.sqrt(1 - up * up), sky = [Math.sin(ring) * r, up, Math.cos(ring) * r]
    const sunView = rayView(sun, 24), skyView = rayView(sky, 21)
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND)
    shade.use(); depthPass(sunMap, sunView, true); depthPass(skyMap, skyView, false)
    gl.bindFramebuffer(gl.FRAMEBUFFER, pic.fb); gl.viewport(0, 0, wide, high); gl.clearColor(.4, .46, .38, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    main.use()
    gl.uniformMatrix4fv(main.at('uView'), false, times(lens(halton(i, 2) - .5, halton(i, 3) - .5), view.look)); gl.uniform1f(main.at('uPick'), view.pick || 0); gl.uniform3fv(main.at('uAt'), view.at || [0, 0, 0])
    gl.uniform3fv(main.at('uEye'), view.eye); gl.uniform3fv(main.at('uSun'), sun); gl.uniform3fv(main.at('uSky'), sky); gl.uniformMatrix4fv(main.at('uSunView'), false, sunView); gl.uniformMatrix4fv(main.at('uSkyView'), false, skyView)
    ;[[sunMap.tex, 'uSunMap'], [skyMap.tex, 'uSkyMap']].forEach(([t, name], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(main.at(name), k) })
    everything(main); nails.draw(main)
    gl.bindFramebuffer(gl.FRAMEBUFFER, total.fb); if (!n) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); sum.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pic.tex); gl.uniform1i(sum.at('uPic'), 0); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3)
    n++
  }
  function draw(passes, onto) {
    for (let i = 0; i < passes; i++) pass()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); gl.disable(gl.BLEND); show.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, total.tex); gl.uniform1i(show.at('uPic'), 0); gl.uniform1f(show.at('uN'), n); gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (onto) { if (onto.width !== wide || onto.height !== high) { onto.width = wide; onto.height = high } onto.getContext('2d').drawImage(canvas, 0, 0) }
    return n
  }
  return { set, sit, draw, project }
}
