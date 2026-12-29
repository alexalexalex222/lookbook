/* A teaspoon and what is in it, in millimeters. The bowl holds five milliliters level, and the gel is worked out to the volume you ask for.
   openSpoon() gives { copy(canvas, v) } or null. It draws only when asked. */
const BOWL = { a: 24, b: 16, d: 7.6 }
/* how far up the bowl a mound of so many cubic millimeters reaches (0 to 1), and how high it stands */
function mound(ml) {
  const v = ml * 1000 / (Math.PI * BOWL.a * BOWL.b), f = s => .5454 * BOWL.d * s ** 4.4 + .625 * 6.5 * s ** 3; let lo = 0, hi = 1.1
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (f(m) < v) lo = m; else hi = m } return { s: lo, h: 6.5 * lo }
}
/* the same gel on a flat plate: how wide a drop of so many milliliters sits */
const drop = ml => Math.cbrt(ml * 1000 / (Math.PI * .625 * .56))
function openSpoon() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null
  const frag = `#version 300 es
precision highp float;
uniform vec4 uView; /* where 0,0 is, dots to a millimeter, turn */
uniform vec4 uGel;  /* s, height, flat drop radius, wobble */
uniform vec4 uLook; /* mode: 0 spoon on clay, 1 drop on white; */
out vec4 o;
const vec3 V = normalize(vec3(.0, .40, -1.)), L = normalize(vec3(-.52, .60, .72));
const float A = 24., B = 16., D = 7.6, TH = .75;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.03 + 3.1) * .27 + noise(p * 4.1 + 7.) * .15 + noise(p * 8.3) * .08; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
/* egg shaped: a little narrower toward the tip */
float wide(float x) { return B * (1. + .10 * clamp(x / A, -1., 1.) - .05 * pow(clamp(x / A, -1., 1.), 2.)); }
float rho(vec2 p) { return length(vec2(p.x / A, p.y / wide(p.x))); }
float bowlZ(vec2 p) { float r = min(rho(p), 1.); return TH * 2. + D * pow(r, 2.4) + .012 * (p.x + A); }
float handleW(float x) { return mix(2.35, 3.0, smoothstep(24., 44., x)) + 5.6 * smoothstep(48., 116., x); }
float handleZ(float x) { float t = clamp((x - 22.) / 104., 0., 1.); return TH + D + 1.2 + 11.5 * sin(pow(t, .72) * 3.0) * (1. - .25 * t) - 7.6 * smoothstep(.45, 1., t); }
float outline(vec2 p) { float r = rho(p), e = (r - 1.) * mix(B, A, abs(p.x) / (abs(p.x) + abs(p.y) * 1.4 + .01)); float w = handleW(p.x); float h = max(abs(p.y) - w, 20. - p.x); if (p.x > 118.) h = length(vec2((p.x - 118.) * 1.05, p.y)) - w; return smin(e, h, 5.); }
float mid(vec2 p) { float k = smoothstep(19., 33., p.x), w = handleW(p.x), h = handleZ(p.x) - .035 * p.y * p.y * smoothstep(60., 30., p.x) - .019 * p.y * p.y; return mix(bowlZ(p), h, k); }
float spoon(vec3 p) { float a = outline(p.xy), z = abs(p.z - mid(p.xy)) * .74 - TH; vec2 q = vec2(a, z) + .45; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - .45; }
vec3 spoonN(vec3 p) { vec2 e = vec2(.05, 0.); return normalize(vec3(spoon(p + e.xyy) - spoon(p - e.xyy), spoon(p + e.yxy) - spoon(p - e.yxy), spoon(p + e.yyx) - spoon(p - e.yyx))); }
/* the top of the gel: a slow mound with a small curl where the needle left it */
float gelZ(vec2 p) {
  if (uLook.x > .5) { float r = length(p * vec2(.97, 1.03)) / uGel.z; return .56 * uGel.z * pow(max(0., 1. - r * r), .6) + (r > 1. ? -(r - 1.) * 8. : 0.); }
  float r = rho(p) / max(uGel.x, .001); vec2 q = p - vec2(1.5, -.6) * uGel.x; float curl = .34 * uGel.x * sin(length(q) * 1.15 - atan(q.y, q.x) * 1. ) * smoothstep(.75, .1, r) * smoothstep(.0, .2, r);
  return TH * 2. + D * pow(uGel.x, 2.4) + .012 * (p.x + A) + uGel.y * pow(max(0., 1. - r * r), .6) + curl + (r > 1. ? -(r - 1.) * 20. : 0.);
}
vec3 gelN(vec2 p) { float e = .06; return normalize(vec3(gelZ(p - vec2(e, 0)) - gelZ(p + vec2(e, 0)), gelZ(p - vec2(0, e)) - gelZ(p + vec2(0, e)), 2. * e)); }
float groove(vec2 p) { vec2 c = p - vec2(-60., -190.); float r = length(c), a = atan(c.y, c.x); float w = r * .52 + 2.2 * noise(vec2(a * 5., r * .05)) + .8 * noise(vec2(a * 16., r * .3)); return .30 * sin(w) + .16 * sin(w * 2.37 + 1.) + .16 * noise(vec2(a * 60., r * 2.2)) + .05 * noise(p * 3.); }
vec3 clay(vec2 p) { float n = fbm(p * .03 + 2.), g = noise(p * vec2(1.1, 1.3)), f = noise(p * 5.); vec3 c = mix(vec3(.128, .050, .031), vec3(.196, .080, .050), n); return c * (.90 + .16 * g + .06 * f); }
/* the room: one tall window up and to the left, a pale wall, a dark door, clay all round below */
vec3 room(vec3 r, float rough) {
  vec3 c = mix(vec3(.16, .13, .12), vec3(.62, .58, .55), smoothstep(-.05, .95, r.z)); vec2 d = r.xy / max(.18, r.z + .22);
  float s = .10 + rough, w = smoothstep(-1.55 - s, -1.55 + s, d.x) * smoothstep(-.12 + s, -.12 - s, d.x) * smoothstep(.02 - s, .02 + s, d.y) * smoothstep(1.75 + s, 1.75 - s, d.y); float bar = smoothstep(.0, .05 + rough, abs(d.x + .84) - .03);
  c += vec3(2.1, 2.05, 1.98) * w * mix(.35, 1., bar) * smoothstep(-.05, .1, r.z);
  float strip = smoothstep(.85 - s, .85 + s, d.x) * smoothstep(1.5 + s, 1.5 - s, d.x) * smoothstep(-1.3, -.8, d.y) * smoothstep(1.4, .9, d.y); c += vec3(.62, .58, .55) * strip;
  float door = smoothstep(-.1 - s, -.2, d.y) * smoothstep(-1.5, -.6, d.y) * smoothstep(1.2, .3, abs(d.x + .2)); c *= 1. - .72 * door;
  vec3 low = uLook.x > .5 ? vec3(.8) : vec3(.25, .105, .066) * 1.15; return mix(low * (1. + .4 * smoothstep(-1., 0., r.z)), c, smoothstep(-.10, .12, r.z));
}
float shadow(vec3 p, float k) { float s = 1., t = 1.2; for (int i = 0; i < 26; i++) { float d = spoon(p + L * t); s = min(s, .5 + .5 * k * d / t); if (s < 0.) break; t += clamp(d, .7, 5.); if (t > 60.) break; } s = clamp(s, 0., 1.); return s * s * (3. - 2. * s); }
vec3 silver(vec3 p, vec3 n) {
  float grain = noise(p.xy * vec2(.6, 9.)) - .5, fine = noise(p.xy * 7.) - .5; n = normalize(n + vec3(.012 * fine, .022 * grain, 0.)); vec3 r = reflect(V, n); float f = pow(1. - max(0., -dot(V, n)), 5.);
  vec3 c = room(r, .05) * mix(vec3(.93, .905, .865), vec3(1.), f); /* the bowl sees itself */ float in_ = 1. - smoothstep(.75, 1.05, rho(p.xy)); float deep = in_ * smoothstep(.75, .1, r.z) ; c = mix(c, c * vec3(.62, .57, .54), deep * .7);
  return c * mix(.78, 1., smoothstep(0., 5., p.z));
}
vec3 tone(vec3 c) { c = c * (1. + c * .10) / (1. + c * .62); return pow(clamp(c * 1.12, 0., 1.), vec3(1. / 2.2)); }
vec3 look(vec2 px) {
  vec2 q = (px - uView.xy) / uView.z; float cs = cos(uView.w), sn = sin(uView.w); q = mat2(cs, sn, -sn, cs) * q; vec3 c;
  if (uLook.x > .5) { /* a drop on a white plate */
    float R = uGel.z, g = gelZ(q), hitz = -1.; vec3 v = V, p; float t0 = 9., found = 0.; for (int i = 0; i < 40; i++) { p = vec3(q, 0.) - v * (t0 / -v.z) * 1.; p.z = t0; vec2 xy = q + v.xy / -v.z * -t0; float h = gelZ(xy); if (h > t0 && h > 0.) { found = 1.; p = vec3(xy, t0); break; } t0 -= .24; if (t0 < 0.) break; }
    vec2 s2 = q - vec2(.62, -.70) * R * .42; float sh = smoothstep(R * 1.25, R * .55, length(s2)); vec3 plate = vec3(.80, .785, .765); vec2 cu = q - vec2(.50, -.58) * R * .74; float ca = exp(-dot(cu, cu) / (R * R * .085));
    c = plate * (1. - .40 * sh * (1. - smoothstep(R * .98, R * .9, length(q)) * .4)); c += vec3(1., .98, .95) * ca * .42;
    if (found > .5) { vec3 n = gelN(p.xy); vec3 rf = refract(v, n, 1. / 1.42); vec2 b = p.xy + rf.xy / max(.2, -rf.z) * p.z; float edge = 1. - smoothstep(.62, 1., length(b * vec2(.97, 1.03)) / R); vec2 cb = b - vec2(.5, -.58) * R * .52; float foc = exp(-dot(cb, cb) / (R * R * .10)); vec3 in_ = vec3(.80, .785, .765) * (.50 + .34 * edge) + vec3(.62, .60, .57) * foc; in_ *= mix(vec3(1.), vec3(.955, .975, .98), clamp(p.z / 5., 0., 1.)); float f = .025 + .975 * pow(1. - max(0., -dot(v, n)), 5.); c = mix(in_, room(reflect(v, n), .03), clamp(f, 0., 1.)); c += vec3(1.) * 0.; vec3 r = reflect(v, n); vec2 d = r.xy / max(.18, r.z + .22); float w = smoothstep(-1.45, -1.35, d.x) * smoothstep(-.2, -.3, d.x) * smoothstep(.12, .22, d.y) * smoothstep(1.6, 1.5, d.y) * smoothstep(.02, .06, abs(d.x + .84)); c += vec3(.55) * w; }
    return tone(c * 1.12) / tone(vec3(.80, .785, .765) * 1.12) * vec3(.8902, .8745, .8549);
  }
  c = clay(q); float e0 = .35, h0 = groove(q); vec3 gn = normalize(vec3(h0 - groove(q + vec2(e0, 0)), h0 - groove(q + vec2(0, e0)), e0 * 3.4)); c *= .42 + .74 * max(0., dot(gn, L)); vec3 wet = reflect(V, gn); vec2 wd = wet.xy / max(.18, wet.z + .22); float sheen = smoothstep(-1.9, -.7, wd.x) * smoothstep(.5, -.5, wd.x) * smoothstep(-.25, .6, wd.y) * smoothstep(2.1, 1., wd.y); c += vec3(.074, .040, .029) * sheen * (.55 + .45 * noise(q * .12));
  bool nearSpoon = q.x > -46. && q.x < 150. && abs(q.y) < 44.;
  if (nearSpoon) { float s = shadow(vec3(q, .02), 2.6), s2 = shadow(vec3(q, .02), 9.); float contact = smoothstep(7., 0., spoon(vec3(q, .3))); c *= mix(.20, 1., s * .72 + s2 * .28) * (1. - .45 * contact * contact);
    /* light thrown back off the silver */ c += vec3(.15, .07, .045) * exp(-pow((outline(q) - 4.) / 3.5, 2.)) * smoothstep(4., -12., q.y + q.x * .15) * smoothstep(26., 4., q.x) * .42; }
  if (q.x > -27. && q.x < 131. && abs(q.y) < 27.) {
    vec3 p; float top = 24., t = 0., hit = 0.; vec3 ro = vec3(q - V.xy / -V.z * -0. , 0.) - V * (top / -V.z); /* start above, and land on q */
    float gelTop = 0.; bool gel = false;
    for (int i = 0; i < 96; i++) { p = ro + V * t; float d = spoon(p); if (uGel.x > .02 && !gel) { float r = rho(p.xy); if (r < uGel.x * 1.02) { float g = p.z - gelZ(p.xy); if (g < .01 && p.z > bowlZ(p.xy)) { gel = true; hit = 2.; break; } d = min(d, max(.02, g * .5)); } } if (d < .006) { hit = 1.; break; } t += d * .8; if (p.z < 0.) break; }
    if (hit > 1.5) { vec3 n = gelN(p.xy), rf = refract(V, n, 1. / 1.42); vec3 b = p; for (int i = 0; i < 22; i++) { float h = b.z - bowlZ(b.xy) - TH; if (h < .02) break; b += rf * h * .7; } vec3 bn = spoonN(vec3(b.xy, bowlZ(b.xy) + TH)); float thick = distance(p, b);
      vec3 r2 = reflect(rf, bn), out_ = normalize(vec3(r2.xy * 1.35, max(.1, r2.z))); vec3 in_ = room(out_, .10) * vec3(.93, .905, .865); in_ *= exp(-thick * vec3(.030, .020, .016)); in_ = mix(in_, vec3(.62, .64, .64), 1. - exp(-thick * .018)); float f = .026 + .974 * pow(1. - max(0., -dot(V, n)), 5.); c = mix(in_, room(reflect(V, n), .015), f); { vec3 h = reflect(V, n); vec2 d = h.xy / max(.18, h.z + .22); float w = smoothstep(-1.45, -1.35, d.x) * smoothstep(-.2, -.3, d.x) * smoothstep(.12, .22, d.y) * smoothstep(1.6, 1.5, d.y) * smoothstep(.02, .06, abs(d.x + .84)); c += vec3(.62) * w; } float rim = rho(p.xy) / uGel.x; c *= 1. - .5 * smoothstep(.80, 1., rim);
    } else if (hit > .5) { vec3 n = spoonN(p); c = silver(p, n); float r = rho(p.xy); if (uGel.x > .02) c *= 1. - .38 * smoothstep(uGel.x * 1.32, uGel.x, r) * smoothstep(1.05, .9, r); }
  }
  return tone(c * 1.25);
}
void main() { vec3 c = vec3(0.); const vec2 S[2] = vec2[2](vec2(-.25, .25), vec2(.25, -.25)); for (int i = 0; i < 2; i++) c += look(gl_FragCoord.xy + S[i]); c *= .5; if (uLook.x < .5) c += (hash(gl_FragCoord.xy * .37) - .5) / 160.; o = vec4(c, 1.); }`
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s }
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}')); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog)
  const uView = gl.getUniformLocation(prog, 'uView'), uGel = gl.getUniformLocation(prog, 'uGel'), uLook = gl.getUniformLocation(prog, 'uLook')
  /* v: w h in dots, at [x, y] from the top left, mm = dots to a millimeter, turn, ml, flat */
  return { copy(to, v) {
    if (canvas.width < v.w || canvas.height < v.h) { canvas.width = Math.max(canvas.width, v.w); canvas.height = Math.max(canvas.height, v.h) }
    const m = mound(v.ml); gl.viewport(0, 0, v.w, v.h); gl.uniform4f(uView, v.at[0], v.h - v.at[1], v.mm, v.turn || 0); gl.uniform4f(uGel, v.ml > .004 ? m.s : 0, m.h, drop(v.ml), 0); gl.uniform4f(uLook, v.flat ? 1 : 0, 0, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (to.width !== v.w || to.height !== v.h) { to.width = v.w; to.height = v.h } to.getContext('2d').drawImage(canvas, 0, canvas.height - v.h, v.w, v.h, 0, 0, v.w, v.h)
  } }
}
