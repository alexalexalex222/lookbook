// Two yards and the fence between them. Feet, x to the east, y up, north is -z.
// Nothing is drawn unless draw() is called.
const RISE = .11 // feet up per foot north, when the ground slopes
const LINE = { near: 6, bay: 8, bays: 5 }

// where the sun is over Marietta on July 15, by the clock on the kitchen wall
function sunAt(clock) {
  const lat = 33.95 * Math.PI / 180, tilt = 21.5 * Math.PI / 180
  const turn = (clock - 1 - .637 - .1 - 12) * Math.PI / 12
  const up = Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(tilt) * Math.cos(turn)
  const east = -Math.cos(tilt) * Math.sin(turn)
  const north = Math.cos(lat) * Math.sin(tilt) - Math.sin(lat) * Math.cos(tilt) * Math.cos(turn)
  return [east, up, -north]
}

function openYard(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' })
  if (!gl) return null
  const MAP = 3072, names = Object.keys(THINGS), layer = Object.fromEntries(names.map((n, i) => [n, i]))
  const plan = { height: 6, lattice: false, boards: 'tight', face: 'them', slope: false, step: false, age: 0 }
  let sun = sunAt(17), dirty = true, dark = true

  /* ---- shaders ---- */
  const light = `
uniform highp sampler2DShadow all, hard;
uniform mat4 toSun; uniform vec3 sun, sunColor, sky, eye;
float lit(highp sampler2DShadow m, vec3 p) {
  vec3 s = (toSun * vec4(p, 1.)).xyz * .5 + .5; s.z -= .0009;
  if (s.x < 0. || s.y < 0. || s.x > 1. || s.y > 1.) return 1.;
  float v = 0.; for (int i = 0; i < 9; i++) v += texture(m, s + vec3(vec2(i % 3 - 1, i / 3 - 1) * 1.1 / ${MAP}., 0.)); return v / 9.;
}
vec3 air(vec3 d) {
  float up = max(d.y, 0.), near = max(dot(d, sun), 0.), low = 1. - smoothstep(.1, .75, sun.y);
  vec3 c = mix(mix(vec3(.62, .86, 1.12), vec3(1.25, .98, .7), low * (.12 + .8 * smoothstep(-.2, 1., dot(normalize(d.xz), normalize(sun.xz))))), vec3(.12, .4, .98), pow(up, .55));
  return c + sunColor * (pow(near, 700.) * 9. + pow(near, 24.) * .16 + pow(near, 5.) * .1 * low);
}
vec3 film(vec3 c) { c *= .82; c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }`
  const program = (vs, fs) => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp sampler2DArray;\n' + text); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name) }
    return { p, at }
  }
  const solidVS = `
layout(location=0) in vec3 P; layout(location=1) in vec3 N; layout(location=2) in vec2 T; layout(location=3) in vec4 K;
uniform mat4 view; uniform vec3 right;
out vec3 at, n; out vec2 uv; flat out vec4 k; flat out float card;
void main() { at = P; n = N; uv = T; k = K; card = 0.;
  if (N.z > 5.) { at += right * N.x; at.y += N.y; card = 1.; }
  gl_Position = view * vec4(at, 1.); }`
  const solid = program(solidVS, light + `
in vec3 at, n; in vec2 uv; flat in vec4 k; flat in float card; out vec4 o;
uniform sampler2DArray tex; uniform float age; uniform vec4 feet[12];
void main() {
  vec3 c = pow(k.gba, vec3(2.2)), V = normalize(at - eye); float a = 1., shade = 1.;
  if (card > .5) {
    vec4 t = texture(tex, vec3(uv, k.r)); a = clamp((t.a - .45) / max(fwidth(t.a), .001) + .5, 0., 1.); if (a < .02) discard;
    c *= pow(t.rgb / max(t.a, .01), vec3(2.2));
    float front = .5 - .5 * dot(normalize(V.xz), normalize(sun.xz));
    vec3 l = sunColor * lit(hard, at + vec3(0., 0., .0)) * mix(.14, .5, front) + sky * .56;
    c *= l;
  } else {
    vec3 m = normalize(n);
    if (k.r > -.5) {
      if (k.r < ${layer.grass}.5 && k.r > ${layer.grass}. - .5) {
        vec3 g = texture(tex, vec3(at.xz / 5.3, k.r)).rgb, far = texture(tex, vec3(at.xz / 41., k.r), 3.).rgb;
        g = pow(mix(g, vec3(.36, .47, .2), .42), vec3(2.2)); g *= mix(.75, 1.3, smoothstep(.2, .6, far.g));
        g = mix(vec3(dot(g, vec3(.3, .6, .1))), g, .68) * vec3(1.2, .96, .7) * (1. + .07 * sign(sin(at.x * 1.7)));
        c = g;
        for (int i = 0; i < 12; i++) shade *= 1. - .62 * exp(-dot(at.xz - feet[i].xy, at.xz - feet[i].xy) / (feet[i].z * feet[i].z) * 2.2) * feet[i].w;
        if (at.z < 6.2 && at.z > -34.2) shade *= 1. - .5 * exp(-abs(at.x) * 1.5);
      } else {
        vec3 w = mix(texture(tex, vec3(uv, k.r)).rgb, texture(tex, vec3(uv, ${layer.silver}.)).rgb, age);
        c *= pow(w, vec3(2.2)) * mix(vec3(.74, .55, .44), vec3(.8, .8, .82), age);
      }
    } else if (k.r < -2.5) { vec3 r = reflect(V, m); r.y = abs(r.y) + .12; c = mix(c, air(normalize(r)) * .55, .55);
    } else if (k.r < -1.5) { float b = fract(at.y * 2.1); c *= mix(.62, 1., smoothstep(0., .1, b)) * mix(1.04, .94, b); }
    float s = max(dot(m, sun), 0.); s *= s > 0. ? lit(all, at + m * .04) : 0.;
    vec3 fill = sky * (.72 + .28 * m.y) * mix(1., .75, step(m.y, .5)) + vec3(.1, .13, .03) * max(-m.y * .5 + .5, 0.) * sunColor.r * .5;
    c *= sunColor * s + fill * shade;
  }
  float d = length(at - eye); c = mix(c, air(normalize(vec3(V.x, .06, V.z))), 1. - exp(-max(d - 26., 0.) * .0027));
  o = vec4(film(c), a);
}`)
  const caster = program(solidVS, `
in vec3 at, n; in vec2 uv; flat in vec4 k; flat in float card; uniform sampler2DArray tex; out vec4 o;
void main() { if (card > .5 && texture(tex, vec3(uv, k.r)).a < .5) discard; o = vec4(1.); }`)
  const blades = program(`
layout(location=0) in vec4 B; uniform mat4 view; uniform vec3 right; uniform float rise; uniform sampler2DArray tex;` + light + `
out vec3 c;
void main() {
  float d = distance(vec3(B.x, 0., B.y), eye), w = .012 + d * .0011, tip = float(gl_VertexID == 2), a = B.w * 6.283;
  vec3 p = vec3(B.x, -rise * B.y - .01, B.y); vec3 root = p;
  p += right * (float(gl_VertexID) - .5) * w * (1. - tip); p += tip * vec3(cos(a) * B.z * .45, B.z, sin(a) * B.z * .45);
  gl_Position = view * vec4(p, 1.);
  vec3 V = normalize(root - eye); float s = lit(all, root + vec3(0., .12, 0.));
  c = pow(mix(textureLod(tex, vec3(B.xy / 5.3, ${layer.grass}.), 3.).rgb, vec3(.44, .53, .25), .62), vec3(2.2)) * vec3(1.14, .95, .72) * (.75 + .5 * fract(B.w * 7.3));
  float glow = pow(max(dot(normalize(V.xz), normalize(sun.xz)), 0.), 3.);
  c *= mix(.55, 1.25, tip) * (sunColor * s * (max(sun.y, .25) * .8 + glow * .9 * tip) + sky * .8);
  c = film(mix(c, air(normalize(vec3(V.x, .06, V.z))), 1. - exp(-max(d - 26., 0.) * .0027)));
}`, 'in vec3 c; out vec4 o; void main() { o = vec4(c, 1.); }')
  const above = program('out vec2 q; void main() { q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(q, .99999, 1.); }', light + `
in vec2 q; out vec4 o; uniform vec3 ahead, right, over; 
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float f(vec2 p) { vec2 i = floor(p), r = fract(p); r *= r * (3. - 2. * r); return mix(mix(h(i), h(i + vec2(1, 0)), r.x), mix(h(i + vec2(0, 1)), h(i + 1.), r.x), r.y); }
void main() { vec3 d = normalize(ahead + right * q.x + over * q.y), c = air(d);
  vec2 p = d.xz / (d.y + .12) * 1.6; float m = 0., g = .5; for (int i = 0; i < 5; i++) { m += g * f(p * vec2(.7, 1.5)); p = p * 2.1 + 7.; g *= .5; }
  c = mix(c, vec3(1.04, .99, .94) * (.75 + .3 * sunColor), smoothstep(.46, .78, m) * .7 * smoothstep(.0, .2, d.y));
  o = vec4(film(c), 1.); }`)

  /* ---- pictures ---- */
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, names.length)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic')
  if (sharp) gl.texParameteri(gl.TEXTURE_2D_ARRAY, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  const ready = Promise.all(names.map(async (n, i) => {
    const img = new Image(); img.src = THINGS[n][1]; await img.decode()
    const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(img, 0, 0, 512, 512)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, c)
  })).then(() => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); dark = true })

  const shadowMap = () => {
    const t = gl.createTexture(), f = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, MAP, MAP)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE])
    return { t, f }
  }
  const all = shadowMap(), hard = shadowMap()

  /* ---- building things ---- */
  let v = []
  const ground = z => plan.slope ? -RISE * z : 0
  const quad = (a, b, c, d, n, k, uv = [0, 0, 1, 0, 1, 1, 0, 1]) => { for (const i of [0, 1, 2, 0, 2, 3]) v.push(...[a, b, c, d][i], ...n, uv[i * 2], uv[i * 2 + 1], ...k) }
  const WHITE = [-1, .93, .92, .88]
  // a box, leaning with the hill if its two ends stand at different heights (dy)
  const box = (x, y, z, w, h, d, k, dy = 0, cut = 0) => {
    const u = (Math.sin(v.length * 3.7) * .5 + .5) * .6, g = Math.sin(v.length * 1.9) * 3, a = [x - w / 2, x + w / 2], b = [y, y + h], c = [z - d / 2, z + d / 2], up = [dy, 0] // far end is higher
    const P = (i, j, l) => [a[i], b[j] + up[l], c[l]], long = d > h
    const grain = (across, along) => long ? [u, g, u, g + along / 3, u + across * .8, g + along / 3, u + across * .8, g] : [u, g, u + across * .8, g, u + across * .8, g + along / 3, u, g + along / 3]
    if (cut) for (const i of [0, 1]) { // a board with its two top corners cut off
      const X = a[i], T = b[1], n = [i ? 1 : -1, 0, 0]
      quad([X, b[0] + dy, c[0]], [X, b[0], c[1]], [X, T - cut, c[1]], [X, T - cut + dy, c[0]], n, k, grain(d, h - cut))
      quad([X, T - cut + dy, c[0]], [X, T - cut, c[1]], [X, T, c[1] - cut], [X, T + dy, c[0] + cut], n, k, [u, g + (h - cut) / 3, u + d * .8, g + (h - cut) / 3, u + (d - cut) * .8, g + h / 3, u + cut * .8, g + h / 3])
    } else { quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0), [-1, 0, 0], k, grain(d, long ? d : h)); quad(P(1, 0, 0), P(1, 0, 1), P(1, 1, 1), P(1, 1, 0), [1, 0, 0], k, grain(d, long ? d : h)) }
    const t = cut
    quad([a[0], b[0], c[1]], [a[1], b[0], c[1]], [a[1], b[1] - t, c[1]], [a[0], b[1] - t, c[1]], [0, 0, 1], k, [u, 0, u + w, 0, u + w, h / 3, u, h / 3])
    quad([a[0], b[0] + dy, c[0]], [a[1], b[0] + dy, c[0]], [a[1], b[1] - t + dy, c[0]], [a[0], b[1] - t + dy, c[0]], [0, 0, -1], k, [u, 0, u + w, 0, u + w, h / 3, u, h / 3])
    quad([a[0], b[1], c[1] - t], [a[1], b[1], c[1] - t], [a[1], b[1] + dy, c[0] + t], [a[0], b[1] + dy, c[0] + t], [0, 1, 0], k, [u, 0, u + w, 0, u + w, d / 3, u, d / 3])
    if (t) for (const [z1, z2, y1, y2, s] of [[c[1], c[1] - t, 0, 0, 1], [c[0], c[0] + t, dy, dy, -1]]) quad([a[0], b[1] - t + y1, z1], [a[1], b[1] - t + y1, z1], [a[1], b[1] + y2, z2], [a[0], b[1] + y2, z2], [0, .7, .7 * s], k)
  }
  const card = (name, x, z, h, flip, tone = 1, wide = THINGS[name][0], sink = .04) => {
    const w = h * wide / 2 * (flip ? -1 : 1), y = ground(z) - sink, k = [layer[name], tone, tone, tone]
    for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) v.push(x, y, z, i * w, j * h, 9, i / 2 + .5, 1 - j, ...k)
  }
  const wood = () => { const r = q => (Math.sin(v.length * q) * 43758.5453 % 1 + 1) % 1, t = .8 + r(12.9898) * .3, red = r(7.31) * .1; return [layer.cedar, t, t * (1 - red), t * (1 - red * 1.5)] }

  function fence() {
    const { height, boards, slope } = plan, stepped = slope && plan.step, side = plan.face === 'them' ? 1 : -1, both = boards === 'both'
    for (let b = 0; b <= LINE.bays; b++) {
      const z = LINE.near - b * LINE.bay, base = ground(z), above = stepped && b < LINE.bays ? ground(z - LINE.bay) : base
      box(0, base - .4, z, .3, above - base + height + (plan.lattice ? 1 : 0) + .62, .3, wood()); box(0, above + height + (plan.lattice ? 1 : 0) + .2, z, .4, .07, .4, wood())
      if (b === LINE.bays) break
      const z2 = z - LINE.bay, mid = (z + z2) / 2, hill = stepped ? 0 : ground(z2) - ground(z), foot = (stepped ? ground(z2) : ground(z)) + .12
      const at = q => foot + hill * (z - q) / LINE.bay, rx = both ? 0 : side * .21
      const rail = y => box(rx, foot + y, mid, .125, .29, LINE.bay - (both ? .3 : 0), wood(), hill)
      for (const y of height > 4.5 ? [.55, height / 2, height - .8] : [.55, height - .8]) if (boards !== 'flat') rail(y)
      if (boards === 'flat') {
        for (let y = 0; y + .45 < height; y += .5) box(side * .18, foot + y, mid, .06, .458, LINE.bay - .02, wood(), hill)
        box(0, foot, mid, .12, height - .1, .29, wood(), 0)
      } else {
        const [wide, gap] = boards === 'gaps' ? [.29, .22] : both ? [.458, .29] : [.458, .008], step = wide + gap
        const rows = both ? [[1, 0], [-1, step / 2]] : [[side, 0]]
        for (const [s, slip] of rows) for (let q = z - slip - wide / 2 - .02; q - wide / 2 > z2 - .02; q -= step) {
          const x = both ? s * .09 : s * .3
          box(x, at(q + wide / 2), q, .055, height - (Math.sin(q * 91) * .5 + .5) * .03, wide, wood(), hill * wide / LINE.bay, boards === 'gaps' ? .12 : .06)
        }
      }
      if (plan.lattice) {
        const y = foot + height, k = wood(), put = (p, q, thick) => { // a thin strip from (z, y) to (z, y)
          const s = .065, X = thick
          for (const f of [1, -1]) quad([X + f * .012, p[1], p[0] - s], [X + f * .012, p[1], p[0] + s], [X + f * .012, q[1], q[0] + s], [X + f * .012, q[1], q[0] - s], [f, 0, 0], k)
        }
        for (const lean of [1, -1]) for (let q = z2 - 1; q < z + 1; q += .36) {
          const s0 = Math.max(q, z2 + .15), s1 = Math.min(q + 1, z - .15); if (s1 <= s0) continue
          const h0 = lean > 0 ? s0 - q : 1 - (s0 - q), h1 = lean > 0 ? s1 - q : 1 - (s1 - q), lift = c => hill * (z - c) / LINE.bay
          put([s0, y + h0 + lift(s0)], [s1, y + h1 + lift(s1)], lean * .02)
        }
        box(0, y + .98, mid, .2, .09, LINE.bay, wood(), hill); box(0, y - .06, mid, .2, .09, LINE.bay, wood(), hill)
      }
    }
    // the line itself: a string from the last post to a stake
    const s = 9.6; box(0, ground(s) - .1, s, .09, 1.25, .09, [-1, .86, .72, .5]); box(0, ground(s) + .95, (s + LINE.near) / 2, .025, .025, s - LINE.near, [-1, 1, .36, .5], ground(LINE.near) - ground(s)); box(.03, ground(s) + .7, s + .05, .02, .28, .16, [-1, 1, .36, .5])
  }
  function house(side, wall, roof) {
    const near = side * 27, far = side * 54, z1 = -9, z2 = -46, y = Math.min(ground(z1), ground(z2)) - 1, top = ground(-22) + 9.6, k = [-2, ...wall], ridge = top + 6.2, mid = (near + far) / 2
    quad([near, y, z1], [near, y, z2], [near, top, z2], [near, top, z1], [-side, 0, 0], k); quad([near, y, z1], [far, y, z1], [far, top, z1], [near, top, z1], [0, 0, 1], k); quad([near, y, z2], [far, y, z2], [far, top, z2], [near, top, z2], [0, 0, -1], k)
    for (const [z, n] of [[z1, 1], [z2, -1]]) quad([near, top, z], [far, top, z], [mid, ridge, z], [mid, ridge, z], [0, 0, n], k)
    const lip = side * 1.6, r = [-1, ...roof], up = [-side * .5, .86, 0]
    quad([near - lip, top - .9, z1 + 1.2], [near - lip, top - .9, z2 - 1.2], [mid, ridge + .1, z2 - 1.2], [mid, ridge + .1, z1 + 1.2], up, r); quad([far + lip, top - .9, z1 + 1.2], [far + lip, top - .9, z2 - 1.2], [mid, ridge + .1, z2 - 1.2], [mid, ridge + .1, z1 + 1.2], [side * .5, .86, 0], r)
    box(near - lip, top - 1.15, (z1 + z2) / 2, .12, .42, z1 - z2 + 2.4, WHITE)
    const g = ground(-22), glass = [-3, .16, .2, .22]
    for (const [z, w, y0, h] of [[-15, 3, 3.6, 4], [-23, 6, .7, 6.9], [-31, 3, 3.6, 4], [-38, 3, 3.6, 4]]) {
      box(near - side * .06, g + y0 - .3, z, .16, h + .6, w + .6, WHITE); box(near - side * .16, g + y0, z, .06, h, w, glass); box(near - side * .2, g + y0, z, .06, h, .16, WHITE)
      if (h < 5) box(near - side * .2, g + y0 + h / 2 - .06, z, .06, .13, w, WHITE)
    }
    for (const x of [near + side * 6, near + side * 16]) { box(x, g + 3.3, z1 + .06, 3.6, 4.6, .16, WHITE); box(x, g + 3.6, z1 + .16, 3, 4, .06, glass); box(x, g + 5.5, z1 + .2, 3, .13, .06, WHITE) }
    box(near - side * 2.4, g - .6, -23, 4.6, 1.1, 9, [-1, .66, .64, .6])
  }
  const FEET = [[-8, -3.6, 3.1, 1], [-2.6, -1.5, 1, 1], [-11.5, -11, 1.1, .9], [4.2, .5, 1, 1], [4.2, -2.8, 1, 1], [4.2, -6.1, 1, 1], [4.2, -9.4, 1, 1], [9.6, -7, 1.7, 1], [12.4, -14, 1.2, 1], [19.6, -17, 2, 1], [-20.5, -16, 2, 1], [22.4, -32, 2, 1]]
  const things = () => {
    card('dog', -2.6, -1.5, 2.5, true); card('trike', -11.5, -11, 2, true)
    ;[.5, -2.8, -6.1, -9.4].forEach((z, i) => card('tomato', 4.2, z, 4.7 - i % 2 * .4, i % 2))
    card('chair', 9.6, -7, 3.4); card('grill', 12.4, -14, 3.5); card('shrub', 19.6, -17, 3.8); card('shrub', 22.4, -32, 3.8, true); card('shrub', -20.5, -16, 3.7, true)
  }
  const woods = () => {
    card('pool', -8, -3.5, 2.15, false, 1, 2.45)
    for (let i = 0; i < 64; i++) {
      const r = (Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1, a = i / 64 * Math.PI * 2, d = 88 + r * 20 - (i % 3) * 9
      const h = 13 + r * 9; card('oak', Math.sin(a) * d * 1.15, -14 + Math.cos(a) * d, h, i % 2, .7 + r * .3, undefined, h * .2)
    }
    card('oak', -15, -66, 21, false, .95); card('oak', 19, -74, 20, true, .9)
  }
  const mesh = () => { const a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); [[0, 3, 0], [1, 3, 12], [2, 2, 24], [3, 4, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o) }); return { a, b, n: 0 } }
  const fill = (m, make) => { v = []; make(); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); m.n = v.length / 12; v = [] }
  const M = { lawn: mesh(), fence: mesh(), homes: mesh(), things: mesh(), woods: mesh() }
  let hill = null
  function build() {
    if (hill !== plan.slope) {
      hill = plan.slope
      fill(M.lawn, () => { const k = [layer.grass, 1, 1, 1], n = plan.slope ? [0, 1, RISE] : [0, 1, 0]; quad([-130, ground(60), 60], [130, ground(60), 60], [130, ground(-120), -120], [-130, ground(-120), -120], n, k) })
      fill(M.homes, () => { house(-1, [.9, .84, .66], [.4, .36, .34]); house(1, [.64, .74, .78], [.3, .32, .35]) })
      fill(M.things, things); fill(M.woods, woods)
    }
    fill(M.fence, fence); dirty = false; dark = true
  }
  const lawn = gl.createVertexArray(), N = 80000
  { // blades of grass, thicker near the fence line and the viewer
    const d = new Float32Array(N * 4); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < N; i++) {
      const close = i < N * .07, x = close ? (r() - .5) * .9 : (r() - .5) * 42, z = close ? 6.5 - r() * 41 : 14.5 - Math.pow(r(), 1.5) * 46
      d.set([x, z, (close ? .3 : .13) + r() * .17, r()], i * 4)
    }
    gl.bindVertexArray(lawn); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 1)
  }

  /* ---- the camera ---- */
  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a); return a.map(x => x / l) }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return o }
  const facing = (from, to) => { const f = unit(sub(to, from)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f); return { f, r, u, m: [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, from), -dot(u, from), dot(f, from), 1] } }

  let last = null
  function draw(turn, frame = {}) {
    if (dirty) build()
    const w = canvas.width, h = canvas.height, wideness = w / h
    const sunEye = facing(sun.map((x, i) => x * 60 + [0, 0, -9][i]), [0, 0, -9]), R = 40
    const toSun = mul([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 70, 0, 0, 0, -1, 1].map(x => x), sunEye.m), flat = unit([sun[0], 0, sun[2]])
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex)
    if (dark) {
      gl.useProgram(caster.p); gl.uniform1i(caster.at.tex, 0); gl.uniformMatrix4fv(caster.at.view, false, toSun); gl.uniform3f(caster.at.right, flat[2], 0, -flat[0]); gl.viewport(0, 0, MAP, MAP)
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2)
      for (const [m, list] of [[all, [M.fence, M.homes, M.things]], [hard, [M.fence, M.homes]]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.clear(gl.DEPTH_BUFFER_BIT); for (const x of list) { gl.bindVertexArray(x.a); gl.drawArrays(gl.TRIANGLES, 0, x.n) } }
      gl.disable(gl.POLYGON_OFFSET_FILL); dark = false
    }
    const reach = frame.reach || 18.5, eyeAt = [Math.sin(turn) * reach, 0, -5 + Math.cos(turn) * reach]; eyeAt[1] = ground(eyeAt[2]) + 5.35
    const aim = [0, ground(-5) + (frame.aim ?? 3.1), -5], cam = facing(eyeAt, aim), tall = Math.tan((frame.fov || (wideness > 1.7 ? 37 : 47)) * Math.PI / 360), n = .2, far = 260
    const view = mul([1 / tall / wideness, 0, 0, 0, 0, 1 / tall, 0, 0, 0, (frame.lift || 0), -(far + n) / (far - n), -1, 0, 0, -2 * far * n / (far - n), 0], cam.m)
    last = view
    const low = 1 - Math.min(1, Math.max(0, sun[1] / .62)), dusk = Math.min(1, Math.max(.0, sun[1] / .1)), sunColor = [3.1 * dusk, (3 - low * 1.25) * dusk, (2.75 - low * 2.05) * dusk], sky = [.5 - low * .1, .62 - low * .16, .86 - low * .22]
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, all.t); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, hard.t); gl.activeTexture(gl.TEXTURE0)
    const use = ({ p, at }) => { gl.useProgram(p); gl.uniform1i(at.tex, 0); gl.uniform1i(at.all, 1); gl.uniform1i(at.hard, 2); gl.uniformMatrix4fv(at.view, false, view); gl.uniformMatrix4fv(at.toSun, false, toSun); gl.uniform3fv(at.sun, sun); gl.uniform3fv(at.sunColor, sunColor); gl.uniform3fv(at.sky, sky); gl.uniform3fv(at.eye, eyeAt); const flatRight = unit([cam.r[0], 0, cam.r[2]]); gl.uniform3fv(at.right, flatRight) }
    use(solid); gl.uniform1f(solid.at.age, plan.age); gl.uniform4fv(solid.at.feet, FEET.flat())
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    for (const x of [M.fence, M.homes, M.things, M.lawn, M.woods]) { gl.bindVertexArray(x.a); gl.drawArrays(gl.TRIANGLES, 0, x.n) }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    use(blades); gl.uniform1f(blades.at.rise, plan.slope ? RISE : 0); gl.bindVertexArray(lawn); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, N)
    use(above); const lift = (frame.lift || 0)
    gl.uniform3fv(above.at.ahead, cam.f.map((x, i) => x + cam.u[i] * tall * lift)); gl.uniform3fv(above.at.right, cam.r.map(x => x * tall * wideness)); gl.uniform3fv(above.at.over, cam.u.map(x => x * tall)); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS)
  }
  return {
    ready, draw,
    set(next) { Object.assign(plan, next); dirty = true },
    clock(t) { sun = sunAt(t); dark = true },
    // where a spot in the yard is on the canvas, 0 to 1
    spot([x, y, z]) { const m = last, p = [x, y + ground(z), z, 1], q = [0, 1, 3].map(j => m[j] * p[0] + m[4 + j] * p[1] + m[8 + j] * p[2] + m[12 + j]); return q[2] > 0 ? [q[0] / q[2] * .5 + .5, .5 - q[1] / q[2] * .5] : null }
  }
}
