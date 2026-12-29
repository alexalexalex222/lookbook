/* One drip over black water at night, in centimeters. A drop swells under the spout, lets go, falls and rings.
   openDrip(canvas) gives { size(w, h), draw(look) } or null. look: { axis: [x, y] in dots, scale: dots to a centimeter, swell: 0 to 1, ages: seconds since each drop let go }. */
const FALL = .44, LIP = 6.1, HANG = LIP - .62, DROPS = 6
function openDrip(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null
  const frag = `#version 300 es
precision highp float;
uniform vec4 uView;  /* where the drop's line crosses the middle, dots to a centimeter, how swollen the next drop is */
uniform float uAge[${DROPS}];
out vec4 o;
const float LIP = ${LIP}, HANG = ${HANG}, FALL = ${FALL}, FAR = 24., PITCH = .285;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float box(float v, float a, float b, float s) { return smoothstep(a - s, a + s, v) * smoothstep(b + s, b - s, v); }
/* the room at night: a tall window with bars straight ahead, a brighter one far to the left, and dark */
vec3 night(vec3 d, float s) {
  float dim = d.y < 0. ? .30 : 1.; d.y = abs(d.y); float el = asin(clamp(d.y, -1., 1.)), az = atan(d.x, -d.z);
  vec3 c = mix(vec3(.0012, .0022, .0038), vec3(.010, .017, .027), smoothstep(.0, .9, el)); c += vec3(.007, .012, .019) * exp(-pow((az + .1) / .5, 2.)) * exp(-pow((el - .40) / .3, 2.));
  float u = (az + .175) / .30, v = (el - .325) / .235; float w = box(u, 0., 1., s) * box(v, 0., 1., s * 1.3);
  w *= 1. - smoothstep(.030 + s * .7, .012 - s * .3, abs(u - .5)); w *= 1. - smoothstep(.040 + s * .7, .018 - s * .3, abs(v - .52));
  c += vec3(.50, .67, .86) * (.62 + .55 * v) * w;
  float e = box(az, -1.62, -1.02, .05 + s) * box(el, .16, 1.05, .05 + s) * (1. - .85 * smoothstep(.045, .02, abs(az + 1.32))); c += vec3(1.35, 1.55, 1.75) * e;
  float r = box(az, 1.35, 1.55, .06 + s) * box(el, .1, .9, .1); c += vec3(.95, .62, .36) * r * .5;
  return c * dim;
}
/* everything that stands on the drop's own line, by distance from the line and height */
float swell() { return uView.w; }
float column(vec3 p, out int kind) {
  float r = length(p.xz), d = 9.; kind = 0;
  /* the spout */ vec2 q = vec2(r - .92, LIP - p.y); float body = length(max(q + .10, 0.)) + min(max(q.x, q.y) + .10, 0.) - .10; float ring = max(abs(p.y - LIP - .62) - .05, r - 1.0); body = max(body, -(max(r - .62, p.y - LIP - .5))); body = max(body, -max(abs(p.y - LIP - .78) - .035, .87 - r)); d = body;
  /* the drop that hangs */ float s = swell(), R = .15 + .235 * pow(s, .6); float y = LIP + .10 - .72 * pow(s, 1.35) - .05; float film = max(length(vec3(p.x, (p.y - LIP - .16) * 1.9, p.z)) - .62, -9.); float bead = length(vec3(p.x, (p.y - y) * mix(1., .86, s), p.z)) - R; float hang = smin(film, bead, .42 - .16 * s); if (hang < d) { d = hang; kind = 1; }
  for (int i = 0; i < ${DROPS}; i++) { float a = uAge[i]; if (a < 0.) continue;
    if (a < FALL) { float k = a / FALL, yy = HANG * (1. - k * k), wob = 1. + .16 * sin(a * 34.) * exp(-a * 5.); float b = length(vec3(p.x * wob, (p.y - yy) / wob, p.z * wob)) - .385; /* the tail it lets go of */ float tl = .34 * exp(-a * 26.); b = smin(b, length(vec3(p.x, (p.y - yy - .42) * .5, p.z)) - tl * .4, .2); if (b < d) { d = b; kind = 1; } }
    else { float t = a - FALL; if (t < .62) { float h = 1.75 * sin(clamp((t - .07) / .46, 0., 1.) * 3.1416); if (h > .02) { float rr = .085 + .06 * smoothstep(h, 0., p.y) + .42 * exp(-max(p.y, 0.) * 6.5); float j = max((r - rr) * .55, p.y - h); float top = length(p - vec3(0., h, 0.)) - .15; j = smin(j, top, .16); if (j < d) { d = j; kind = 1; } }
        float u = t - .20, by = 1.75 + 2.6 * u - 11. * u * u; if (u > 0. && by > .0) { float b = length(p - vec3(.02, by, 0.)) - .115; if (b < d) { d = b; kind = 1; } } } } }
  return d;
}
vec3 columnN(vec3 p) { int k; vec2 e = vec2(.004, 0.); return normalize(vec3(column(p + e.xyy, k) - column(p - e.xyy, k), column(p + e.yxy, k) - column(p - e.yxy, k), column(p + e.yyx, k) - column(p - e.yyx, k))); }
/* rings: one packet of waves for each drop, wider and lower as it goes out */
float rings(vec2 p) { float r = length(p), h = 0.; for (int i = 0; i < ${DROPS}; i++) { float t = uAge[i] - FALL; if (t < 0. || t > 5.) continue; float c = 3.5 * t, w = .32 + .62 * t, k = 6.6 / (1. + .33 * t); float g = (r - c) / w; h += .105 * exp(-1.05 * t) * smoothstep(0., .1, t) / sqrt(.35 + r * .5) * sin((r - c) * k) * exp(-g * g); h -= .20 * exp(-r * r * 5.5) * exp(-t * 9.) * cos(t * 13.); } return h; }
bool march(vec3 ro, vec3 rd, float to, out vec3 p, out int kind) {
  /* only a ray that passes near the line can touch anything */ vec2 h = rd.xz; float t0 = -dot(ro.xz, h) / dot(h, h); vec2 near = ro.xz + h * t0; float m = dot(near, near); if (m > 1.1) return false;
  float half_ = sqrt((1.1 - m) / dot(h, h)), t = max(0., t0 - half_), end = min(to, t0 + half_); for (int i = 0; i < 64; i++) { p = ro + rd * t; float d = column(p, kind); if (d < .0025) return true; t += d * .82; if (t > end) break; } return false;
}
vec3 wet(vec3 p, vec3 rd) { vec3 n = columnN(p); float f = .02 + .98 * pow(1. - max(0., -dot(rd, n)), 5.); vec3 a = refract(rd, n, .752); /* out through the far side, as if it were a ball */ float R = .38; vec3 q = p + a * (-2. * dot(-n * R, a)) * -1.; vec3 c = p - n * R; float tt = max(0., 2. * dot(c - p, a)); vec3 n2 = normalize(c - (p + a * tt)); vec3 b = refract(a, n2, 1.33); if (dot(b, b) < .1) b = reflect(a, n2); return night(b, .02) * 1.9 * (1. - f) + vec3(.010, .017, .026) + night(reflect(rd, n), .008) * (f + .34) * 1.5; }
vec3 chrome(vec3 p, vec3 rd) { vec3 n = columnN(p); vec3 r = reflect(rd, n); return night(r, .05) * .62 + vec3(.010, .014, .020) * max(0., .4 + n.x * -.6); }
vec3 look(vec2 px) {
  vec2 s = (px - uView.xy) / uView.z; float cp = cos(PITCH), sp = sin(PITCH); vec3 fwd = vec3(0., -sp, -cp), up = vec3(0., cp, -sp), at = vec3(0., 2.7, 0.); vec3 ro = at - fwd * FAR, rd = normalize(fwd + vec3(1., 0., 0.) * s.x / FAR + up * s.y / FAR);
  float tw = rd.y < -.001 ? -ro.y / rd.y : 999.; vec3 p; int kind; vec3 c;
  if (march(ro, rd, tw, p, kind)) c = kind == 1 ? wet(p, rd) : chrome(p, rd);
  else if (tw > 900.) c = night(rd, .1);
  else { p = ro + rd * tw; float e = .012, h = rings(p.xz); vec3 n = normalize(vec3(h - rings(p.xz + vec2(e, 0.)), e, h - rings(p.xz + vec2(0., e)))); float slow = .010 * sin(p.x * 1.3 + p.z * .6) + .008 * sin(p.z * 2.1 - p.x * .5); n = normalize(n + vec3(slow, 0., slow * .7)); vec3 r = reflect(rd, n); r.y = abs(r.y); float f = .02 + .98 * pow(1. - max(0., -dot(rd, n)), 5.); float g = clamp(f * 3.4, 0., 1.);
    vec3 q; int k; vec3 seen = march(p + vec3(0., .02, 0.), r, 40., q, k) ? (k == 1 ? wet(q, r) : chrome(q, r)) : night(r, .012 + min(.05, .0012 * dot(p.xz, p.xz))); c = seen * mix(.55, 1., g) + vec3(.0006, .0014, .0024); }
  if (kind == 0 && column(p, kind) > .02) c = mix(c, vec3(.0035, .0062, .0098), smoothstep(-.17, -.03, rd.y));
  c = c * 1.25 / (1. + c * .55); return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}
void main() { vec2 f = gl_FragCoord.xy; vec3 c; if (abs(f.x - uView.x) < uView.z * 1.15) c = .5 * (look(f + vec2(-.25, .25)) + look(f + vec2(.25, -.25))); else c = look(f); o = vec4(c + (hash(f * .37) - .5) / 200., 1.); }`
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s }
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}')); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog)
  const uView = gl.getUniformLocation(prog, 'uView'), uAge = gl.getUniformLocation(prog, 'uAge')
  return {
    size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) } },
    draw(v) { gl.uniform4f(uView, v.axis[0], canvas.height - v.axis[1], v.scale, v.swell); const a = new Float32Array(DROPS).fill(-1); v.ages.slice(-DROPS).forEach((t, i) => { a[i] = t }); gl.uniform1fv(uAge, a); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  }
}
