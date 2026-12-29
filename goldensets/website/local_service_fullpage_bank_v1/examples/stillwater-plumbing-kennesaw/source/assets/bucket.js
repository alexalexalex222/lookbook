/* A five-gallon enamel bucket in morning light, in centimeters, seen by somebody standing over it.
   openBucket(canvas) gives { size(w, h), draw(look) } or null. look: { at: [x, y], scale, level: 0 to 1, spill: 0 to 1, time } */
function openBucket(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null
  const frag = `#version 300 es
precision highp float;
uniform vec4 uView; uniform vec4 uWater; /* level, spill, seconds */
out vec4 o;
const vec3 PAGE = vec3(.816, .855, .867), L = normalize(vec3(-.62, .74, .30)); const float TOP = 34., PITCH = .98, FAR = 150.;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float wall(float y) { return 12. + 2.5 * y / TOP; }
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
float shell(vec3 p) { vec2 q = vec2(length(p.xz), p.y); float d = seg(q, vec2(12., .5), vec2(14.5, TOP)) - .26; d = min(d, seg(q, vec2(0., .5), vec2(12., .5)) - .26); return d; }
float rim(vec3 p) { return length(vec2(length(p.xz) - 14.72, p.y - TOP)) - .52; }
/* the bail lies down against the front */
vec2 bail(vec3 p) { vec3 q = p - vec3(0., 30.6, 0.); vec3 e = vec3(0., -.36, .933); vec2 a = vec2(q.x, dot(q, e)); float off = dot(q, vec3(0., .933, .36)); float r = length(a); float d = a.y > 0. ? length(vec2(r - 15.75, off)) : length(vec3(abs(a.x) - 15.75, a.y, off)); float ear = length(max(abs(p - vec3(sign(p.x) * 15.15, 30.4, 0.)) - vec3(.5, 1.7, 1.3), 0.)) - .35; float grip = max(length(vec2(r - 15.75, off)) - .98 - .06 * cos(p.x * 1.1), abs(p.x) - 4.6); if (a.y < 0.) grip = 9.; return vec2(min(d - .26, ear), grip); }
float map(vec3 p) { vec2 b = bail(p); return min(min(shell(p), rim(p)), min(b.x, b.y)); }
vec3 normal(vec3 p) { vec2 e = vec2(.03, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
vec3 room(vec3 d, float s) { vec3 c = mix(vec3(.50, .53, .54), vec3(.80, .85, .88), smoothstep(-.1, 1., d.y)); vec2 u = d.xz / max(.2, d.y + .15); float w = smoothstep(-1.15 - s, -1.15 + s, u.x) * smoothstep(.12 + s, .12 - s, u.x) * smoothstep(-1.0 - s, -1.0 + s, u.y) * smoothstep(.2 + s, .2 - s, u.y); w *= mix(.2, 1., smoothstep(0., .04 + s, abs(u.x + .52) - .03)) * mix(.2, 1., smoothstep(0., .04 + s, abs(u.y + .42) - .03)); return c + vec3(1.35, 1.42, 1.46) * w * step(0., d.y); }
float lit(vec3 p) { float s = 1., t = .5; for (int i = 0; i < 22; i++) { float d = map(p + L * t); s = min(s, 7. * d / t); if (s < .01) break; t += clamp(d, .5, 5.); if (t > 46.) break; } return smoothstep(0., 1., s); }
float rings(vec2 p) { float r = length(p - vec2(.6, -.4)), h = 0.; for (int i = 0; i < 3; i++) { float t = mod(uWater.z, 1.1) + float(i) * 1.1; if (uWater.z - t < -1.1) continue; float c = 7. * t, g = (r - c) / (1.1 + t * 1.3); h += .10 * exp(-1.1 * t) * sin((r - c) * 1.9) * exp(-g * g); } return h * uWater.w; }
vec3 enamel(vec3 p, vec3 rd) {
  vec3 n = normal(p); float r = length(p.xz); vec2 b = bail(p); bool inside = r < wall(p.y) && p.y < TOP - .1 && p.y > .4; float a = atan(p.x, p.z);
  float s = lit(p + n * .12), key = max(0., dot(n, L)) * s; float ao = inside ? mix(.42, 1., smoothstep(0., 34., p.y)) : mix(.62, 1., smoothstep(0., 9., p.y)); vec3 amb = mix(vec3(.50, .50, .49), vec3(.66, .70, .73), n.y * .5 + .5) * ao;
  vec3 base = vec3(.90, .915, .905); float gloss = .045;
  if (rim(p) < .02) { base = vec3(.018, .040, .125); float chip = smoothstep(.10, .06, abs(a - .62)) * smoothstep(.55, .75, noise(vec2(a * 60., p.y * 3.))); base = mix(base, vec3(.05, .045, .04), chip); }
  if (b.x < .02) { base = vec3(.30, .31, .32); gloss = .35; } if (b.y < .02) { base = mix(vec3(.36, .20, .10), vec3(.50, .30, .16), noise(vec2(p.x * .7, atan(p.y - 24., p.z - 14.) * 6.))); gloss = .03; }
  float wetSide = 0.; if (uWater.y > 0. && !inside && b.x > .02 && b.y > .02) { float run = smoothstep(.50, .62, noise(vec2(a * 9. + 2., p.y * .05))) * smoothstep(1.0, .35, abs(a - .35)); wetSide = run * smoothstep(34. - 60. * uWater.y, 34. - 60. * uWater.y + 5., p.y); n = normalize(n + vec3(cos(a * 90. + sin(p.y * .5)), 0., 0.) * .16 * wetSide); gloss += .16 * wetSide; }
  vec3 c = base * (amb + vec3(1.02, .99, .94) * key * .78); vec3 rf = reflect(rd, n); float f = gloss + (1. - gloss) * pow(1. - max(0., -dot(rd, n)), 5.) * .6; float dark = inside ? .55 : 1.; return c * (1. - f * .5) + room(rf, .10) * f * dark;
}
bool hitAll(vec3 ro, vec3 rd, float from, float to, out vec3 p, out float t) { t = from; for (int i = 0; i < 90; i++) { p = ro + rd * t; float d = map(p); if (d < .012) return true; t += d * .95; if (t > to) break; } return false; }
vec3 floor_(vec3 p, vec3 rd) {
  float r = length(p.xz); if (r > 62.) return PAGE; float s = lit(p + vec3(0., .05, 0.)); float contact = smoothstep(20., 11.5, r); vec3 c = PAGE * mix(.70, 1., s) * (1. - .42 * contact * contact);
  if (uWater.y > 0.) { vec2 q = p.xz - vec2(6., 10.); float edge = length(q * vec2(.86, 1.12)) - (6. + 19. * uWater.y) * (1. + .28 * (noise(p.xz * .13 + 3.) - .5) + .10 * (noise(p.xz * .5) - .5)); float w = smoothstep(.25, -.25, edge), lip = smoothstep(1.3, .0, abs(edge + .7)); vec3 n = normalize(vec3(0., 1., 0.) + vec3(noise(p.xz * .3) - .5, 0., noise(p.xz * .3 + 7.) - .5) * .05 + vec3(q.x, 0., q.y) / 26. * lip * .7); vec3 r2 = reflect(rd, n); vec3 h; float t; vec3 m = hitAll(p + n * .1, r2, .1, 60., h, t) ? enamel(h, r2) * .8 : room(r2, .03); c = mix(c, c * vec3(.80, .85, .87) * .92 + min(m, vec3(1.25)) * .16, w); }
  return c;
}
vec3 look(vec2 px) {
  vec2 s = (px - uView.xy) / uView.z; float cp = cos(PITCH), sp = sin(PITCH); vec3 fwd = vec3(0., -sp, -cp), up = vec3(0., cp, -sp), at = vec3(0., 15., 0.); vec3 ro = at - fwd * FAR, rd = normalize(fwd + vec3(1., 0., 0.) * s.x / FAR + up * s.y / FAR);
  float tf = -ro.y / rd.y; vec3 p; float t; vec3 oc = ro - vec3(0., 17., 0.); float b = dot(oc, rd), q = b * b - dot(oc, oc) + 24.5 * 24.5; bool hit = false; float level = .76 + (TOP + .12 - .76) * uWater.x;
  if (q > 0.) hit = hitAll(ro, rd, -b - sqrt(q), min(tf, -b + sqrt(q)), p, t); vec3 c = vec3(0.);
  float tw = (level - ro.y) / rd.y; vec3 w = ro + rd * tw; bool water = uWater.x > .002 && length(w.xz) < wall(level) - .2 && (!hit || tw < t) && tw < tf + 1.;
  if (water) { float e = .04, h = rings(w.xz); float edge = smoothstep(1.2, 0., wall(level) - .2 - length(w.xz)); vec3 n = normalize(vec3(h - rings(w.xz + vec2(e, 0.)), e, h - rings(w.xz + vec2(0., e)))); n = normalize(n - vec3(w.x, 0., w.z) / 14. * edge * .5); vec3 rf = refract(rd, n, .752); vec3 h2; float t2; vec3 deep = hitAll(w + rf * .05, rf, .0, 60., h2, t2) ? enamel(h2, rf) : vec3(.4); deep *= exp(-t2 * vec3(.019, .0065, .005)) * vec3(.94, .98, .99); float f = .02 + .98 * pow(1. - max(0., -dot(rd, n)), 5.); vec3 m = reflect(rd, n); vec3 h3; float t3; vec3 up_ = hitAll(w + n * .05, m, .05, 40., h3, t3) ? enamel(h3, m) : room(m, .015); c = mix(deep, up_, clamp(f * 1.5, 0., 1.)) + room(m, .01) * .055; }
  else if (hit) c = enamel(p, rd); else return floor_(ro + rd * tf, rd);
  c = min(c, vec3(1.6)); return c / (1. + max(vec3(0.), c - .72) * .45);
}
void main() { vec2 f = gl_FragCoord.xy; vec3 c = .5 * (look(f + vec2(-.25, .25)) + look(f + vec2(.25, -.25))); o = vec4(c, 1.); }`
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s }
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}')); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog)
  const uView = gl.getUniformLocation(prog, 'uView'), uWater = gl.getUniformLocation(prog, 'uWater')
  return {
    size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) } },
    draw(v) { gl.uniform4f(uView, v.at[0], canvas.height - v.at[1], v.scale, 0); gl.uniform4f(uWater, v.level, v.spill, v.time, v.rough); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  }
}
