/* Under the oak. The photograph was taken on an overcast day; the sun is worked out here and laid over it.
   Lengths are in meters: x runs east (right), z runs north (away from you), the trunk stands at z = 14.3.
   A map of the canopy says how open the leaves are overhead. For any spot and any hour we look up toward the sun, ask the
   map, and get either a few coins of light, a lot of them, or open sky. The hours are the same sum, added up over a day. */
const TREE = { x: 0, z: 14.3 }, CAM = { up: 3.5, f: 900, x: 800, y: 420 }, PIC = [1536, 1152]
const LAND = { x: -17, z: 1, w: 34, d: 34, n: 96 }, SKY = { x: -44, z: -30, w: 88, n: 176 }, LOW = 3.6, HIGH = 8.2
const step01 = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

/* how open the leaves are: 0 shut, 1 sky */
const lump = (x, y) => { const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v }
const open = new Float32Array(SKY.n * SKY.n)
{
  const holes = [[-6.8, 6.2, 2.2, .36], [5.8, 9, 1.8, .30], [9, 16, 2.2, .34], [-9.2, 15.5, 1.8, .3], [2, 21.5, 2.4, .3]]
  for (let j = 0; j < SKY.n; j++) for (let i = 0; i < SKY.n; i++) {
    const x = SKY.x + (i + .5) / SKY.n * SKY.w, z = SKY.z + (j + .5) / SKY.n * SKY.w, dx = x - TREE.x, dz = z - TREE.z, a = Math.atan2(dz, dx)
    const r = Math.hypot(dx, dz) / (12.9 * (1 + .09 * Math.sin(3 * a + 1.2) + .07 * Math.sin(5 * a + .4) + .035 * Math.sin(11 * a)))
    const leafy = lump(x * .9, z * .9) * .6 + lump(x * 2.3 + 9, z * 2.3) * .4 - .5; let v = step01(.70, 1.10, r + leafy * .34); for (const [hx, hz, hr, hv] of holes) v = Math.max(v, (hv + leafy * .3) * step01(hr, hr * .25, Math.hypot(x - hx, z - hz)))
    open[j * SKY.n + i] = v * (1 - .72 * step01(1.75, 2.2, r))   // farther out stand the neighbors' trees
  }
}
function skyAt(x, z) {
  const u = Math.max(0, Math.min(SKY.n - 1.001, (x - SKY.x) / SKY.w * SKY.n - .5)), v = Math.max(0, Math.min(SKY.n - 1.001, (z - SKY.z) / SKY.w * SKY.n - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * SKY.n + i
  return (open[o] * (1 - a) + open[o + 1] * a) * (1 - b) + (open[o + SKY.n] * (1 - a) + open[o + SKY.n + 1] * a) * b
}
/* where the sun stands over Savannah in the middle of April */
function sunAt(hour) {
  const w = (hour - 13) * Math.PI / 12, lat = .5585, dec = .17, up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(w)
  return { east: -Math.cos(dec) * Math.sin(w), north: Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(w), up }
}
const sunny = (x, z, s) => { const o = skyAt(x + s.east / s.up * LOW, z + s.north / s.up * LOW) * .5 + .5, h = skyAt(x + s.east / s.up * HIGH, z + s.north / s.up * HIGH); return (.035 + .965 * h * (2 * o - 1 > .04 ? 1 : .12 + 22 * (o - .5))) * step01(.22, .42, s.up) }
/* hours of sun on every patch of ground, kept half hour by half hour so the day can be watched adding up */
const days = [new Float32Array(LAND.n * LAND.n)]
for (let k = 0; k < 20; k++) {
  const s = sunAt(8.25 + k / 2), was = days[k], now = new Float32Array(was)
  for (let j = 0; j < LAND.n; j++) for (let i = 0; i < LAND.n; i++) now[j * LAND.n + i] += .5 * sunny(LAND.x + (i + .5) / LAND.n * LAND.w, LAND.z + (j + .5) / LAND.n * LAND.d, s)
  days.push(now)
}
function hoursAt(x, z, day = days[20]) {
  const u = Math.max(0, Math.min(LAND.n - 1.001, (x - LAND.x) / LAND.w * LAND.n - .5)), v = Math.max(0, Math.min(LAND.n - 1.001, (z - LAND.z) / LAND.d * LAND.n - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * LAND.n + i
  return (day[o] * (1 - a) + day[o + 1] * a) * (1 - b) + (day[o + LAND.n] * (1 - a) + day[o + LAND.n + 1] * a) * b
}

function openOak(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) return null
  const V = `#version 300 es
  uniform vec4 uBox, uFit; uniform vec2 uSize; out vec2 vPic, vUv;
  void main() { vUv = vec2(gl_VertexID & 1, gl_VertexID >> 1); vPic = mix(uBox.xy, uBox.zw, vUv); vec2 s = vPic * uFit.z + uFit.xy; gl_Position = vec4(s / uSize * vec2(2, -2) + vec2(-1, 1), 0, 1); }`
  const F = `#version 300 es
  precision highp float;
  in vec2 vPic, vUv; out vec4 color;
  uniform sampler2D uOak, uBark, uPlants, uOpen, uHours; uniform vec4 uSun; uniform vec3 uWarm; uniform vec4 uLand, uSky; uniform vec3 uMode; uniform vec2 uWant; uniform vec4 uAim;
  uniform vec4 uSet[24]; uniform int uCount, uWhat; uniform vec4 uOne; uniform float uPix;
  const vec3 CAM = vec3(800., 420., 3150.);   // eye x, eye level, height times focal length
  vec4 rnd(vec2 p) { uvec2 q = uvec2(ivec2(p) + 4096); uvec4 v = uvec4(q, q.x * 1597334677u ^ q.y * 3812015801u, q.y); v = v * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> 16u; v.x += v.y * v.w; v.y += v.z * v.x; return vec4(v & 0xffffu) / 65535.; }
  float sky(vec2 p) { return texture(uOpen, (p - uSky.xy) / uSky.zw).r; }
  /* every gap between leaves throws a round picture of the sun, stretched where it lands at a slant */
  float coins(vec2 p, float much, float slant) {
    vec2 dir = normalize(uSun.xy + 1e-4); float sum = 0.;
    for (int k = 0; k < 3; k++) {
      float c = k == 0 ? 1.15 : k == 1 ? .62 : .36; vec2 g = p / c + float(k) * 17.3, id = floor(g);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 n = id + vec2(i, j); vec4 r = rnd(n + float(k) * 211.); vec4 r2 = rnd(n + 977. + float(k) * 31.); vec2 d = (g - n - .5 - (r.yz - .5) * .9) * c;
        d = vec2(dot(d, dir) * slant, dot(d, vec2(-dir.y, dir.x))); float R = c * mix(.10, .30, r.w * r.w) * mix(1., 1.5, much);
        sum += smoothstep(r.x - .03, r.x + .03, much * (k == 2 ? 1.1 : .9)) * smoothstep(R * 1.25, R * .62, length(d)) * mix(.45, 1., r2.x);
      }
    }
    return min(sum, 1.35);
  }
  float sunOn(vec2 p, float high) {   // p on the ground, high above it
    vec2 slope = uSun.xy / uSun.z; float a = sky(p + slope * max(0., ${LOW.toFixed(1)} - high)), b = sky(p + slope * max(0., ${HIGH.toFixed(1)} - high)), o = b * clamp(.12 + 11. * a, 0., 1.);
    vec2 q = p + slope * (${HIGH.toFixed(1)} - high); float few = coins(q, mix(.10, .80, smoothstep(.0, .62, o)), max(uSun.z, .34));
    float wide = 1. - .85 * min(1., coins(q * .8 + 40., .42, max(uSun.z, .34))); return mix(few, max(wide, few), smoothstep(.34, .97, o)) * smoothstep(.22, .42, uSun.z);
  }
  vec3 film(vec3 c) { c = max(c, 0.); return pow(c * (1. + c * .22) / (1. + c * .92), vec3(1. / 2.2)); }
  vec3 band(float h) { vec3 a = vec3(.016, .085, .12), b = vec3(.07, .27, .12), c = vec3(.62, .47, .08), d = vec3(1.05, .80, .46); return mix(mix(mix(a, b, smoothstep(1.85, 2.15, h)), c, smoothstep(3.8, 4.2, h)), d, smoothstep(5.8, 6.2, h)); }
  void main() {
    vec3 shade = vec3(.22, .325, .335), sun = uWarm;
    if (uWhat == 1) {   // one plant, standing up in the same light
      vec4 t = texture(uPlants, vec2((uOne.w + clamp(vUv.x, .004, .996)) / 5., vUv.y)); if (t.a < .02) discard;
      float wide = uOne.z, high = (1. - vUv.y) * wide; vec2 g = uOne.xy + vec2((vUv.x - .5) * wide, 0.);
      float L = sunOn(g, high) * .85; vec3 c = pow(t.rgb / max(t.a, .02), vec3(2.2)); c *= shade * mix(.55, 1.25, 1. - vUv.y) * 1.25 + sun * L * .85; c = film(c * 1.25);
      float a = t.a * abs(uMode.z); if (uMode.z < 0.) c = mix(vec3(dot(c, vec3(.3, .6, .1))), c, .25); color = vec4(c * a, a); return;
    }
    vec3 pic = pow(texture(uOak, vPic / vec2(1536., 1152.)).rgb, vec3(2.2)), c; float bark = texture(uBark, vPic / vec2(1536., 1152.)).r, dy = vPic.y - CAM.y, floor_ = smoothstep(462., 486., vPic.y);
    float dayl = smoothstep(.15, .7, uSun.z);
    vec3 far = pic * mix(vec3(.50, .58, .52), vec3(.80, .92, .66), dayl) + vec3(.9, .85, .6) * smoothstep(.35, .9, dot(pic, vec3(.33))) * sun * .22;
    c = far * mix(1., .72, smoothstep(320., 60., vPic.y));
    if (floor_ > 0.) {
      float z = CAM.z / max(dy, 30.); vec2 p = vec2((vPic.x - CAM.x) * z / 900., z); float L = sunOn(p, 0.), wet = 1.;
      for (int i = 0; i < uCount; i++) { vec2 d = (p - uSet[i].xy + uSun.xy * uSet[i].z * .16) / vec2(uSet[i].z * .42, uSet[i].z * .34); wet *= 1. - .72 * uSet[i].w * smoothstep(1.25, .1, length(d)); }
      vec3 leaf = pic; vec3 g = leaf * shade + leaf * sun * L * 1.15; g *= wet;
      vec2 at = (p - uLand.xy) / uLand.zw; float h = texture(uHours, at).r, lum = .35 + 1.5 * dot(pic, vec3(.33));
      if (uMode.x > 0.) { float line = 1.; for (float e = 2.; e < 7.; e += 2.) line *= smoothstep(.6, 1.8, abs(h - e) / max(fwidth(h), 1e-4)); g = mix(g, band(h) * lum * mix(1.9, 1., line) * mix(.7, 1.25, L), .74 * uMode.x); }
      if (uMode.y > 0.) { float in_ = smoothstep(uWant.x - .12, uWant.x + .12, h) * smoothstep(uWant.y + .12, uWant.y - .12, h), e = min(abs(h - uWant.x), abs(h - uWant.y)) / max(fwidth(h), 1e-4); vec3 yes = g * vec3(.94, 1.17, .84) + pic * vec3(.015, .055, .015), no = g * vec3(.40, .45, .46); g = mix(g, mix(no, yes, in_), uMode.y); g += vec3(.55, .62, .40) * (1. - smoothstep(.5, 1.6, e)) * uMode.y * .55 * step(z, 26.); }
      if (uAim.w > 0.) { float d = length((p - uAim.xy)), w = max(length(vec2(dFdx(d), dFdy(d))), 1e-4); g = mix(g, vec3(1.), .85 * uAim.w * smoothstep(1.6, .6, abs(d - uAim.z) / w)); }
      g *= mix(1., .55, smoothstep(17., 40., z)); c = mix(c, g, floor_);
    }
    if (bark > 0.) { vec2 p = vec2((vPic.x - CAM.x) * 14.3 / 900., 13.2); float high = max(0., (640. - vPic.y) * 14.3 / 900.), L = sunOn(p + vec2(0., -high * .35), high) * .9; c = mix(c, pic * shade * 1.5 + pic * sun * L * 1.5, bark); }
    c = film(c * 1.35); c *= 1. - .30 * smoothstep(.55, 1.25, length((vUv - .5) * vec2(1.5, 1.2))); color = vec4(c, 1.);
  }`
  const prog = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s) }
  gl.linkProgram(prog); gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray())
  const known = {}, at = n => known[n] ??= gl.getUniformLocation(prog, n), set = (n, ...v) => gl[`uniform${v.length}f`](at(n), ...v)
  const tex = [0, 1, 2, 3, 4].map(() => gl.createTexture())
  function bind(k, linear = gl.LINEAR) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, tex[k]); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, linear], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b) }
  function numbers(k, n, list) { bind(k); const half = new Float32Array(list); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, n, n, 0, gl.RED, gl.FLOAT, half) }
  ;['uOak', 'uBark', 'uPlants', 'uOpen', 'uHours'].forEach((n, k) => gl.uniform1i(at(n), k)); numbers(3, SKY.n, open)
  set('uLand', LAND.x, LAND.z, LAND.w, LAND.d); set('uSky', SKY.x, SKY.z, SKY.w, SKY.w)
  let shown = null
  /* v: { w, h (dots), fit: [x, y, scale], hour, map, plan, want, aim: [x, z, r, on], day, plants: [{ x, z, size, kind, on, bad }] } */
  function draw(v) {
    if (canvas.width !== v.w || canvas.height !== v.h) { canvas.width = v.w; canvas.height = v.h }
    if (shown !== v.day) { numbers(4, LAND.n, v.day); shown = v.day }
    const s = sunAt(v.hour), low = 1 - step01(.3, .8, s.up); gl.viewport(0, 0, v.w, v.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    set('uSize', v.w, v.h); set('uFit', v.fit[0], v.fit[1], v.fit[2], 0); set('uSun', s.east, s.north, s.up, 0); set('uWarm', 3.9 - low * .5, 3.35 - low * 1.0, 2.35 - low * 1.35)
    set('uMode', v.map, v.plan, 1); set('uWant', ...v.want); set('uAim', ...v.aim)
    const back = [...v.plants].sort((a, b) => b.z - a.z); gl.uniform1i(at('uCount'), back.length); if (back.length) gl.uniform4fv(at('uSet'), back.flatMap(p => [p.x, p.z, p.size, p.on * (p.bad ? .4 : 1)]))
    gl.uniform1i(at('uWhat'), 0); set('uBox', 0, 0, ...PIC); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.uniform1i(at('uWhat'), 1)
    for (const p of back) { const [x, y] = toPic(p.x, p.z), w = p.size * CAM.f / p.z, g = w * (.72 + .28 * p.on); set('uOne', p.x, p.z, p.size, p.kind); set('uMode', 0, 0, p.bad ? -p.on * .8 : p.on); set('uBox', x - g / 2, y + w * .03 - g, x + g / 2, y + w * .03); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
  }
  async function load(list) { for (const [k, src] of list.entries()) { const im = new Image(); im.src = src; await im.decode(); bind(k, gl.LINEAR_MIPMAP_LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, k === 2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D) } }
  return { draw, load }
}
const toPic = (x, z) => [CAM.x + x * CAM.f / z, CAM.y + CAM.up * CAM.f / z]
const toLand = (px, py) => { const z = CAM.up * CAM.f / Math.max(py - CAM.y, 30); return [(px - CAM.x) * z / CAM.f, z] }
