/* One side of a jaw, engraved. Everything is in millimeters: x runs from the front teeth to the back ones, y is up, and the teeth meet at 0.
   openPlate(canvas) gives { draw(v), icon(target, v) } or null. It draws only when asked. */
function openPlate(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!gl) return null
  const frag = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec4 uView; uniform vec4 uMove; uniform vec4 uBone; uniform vec4 uFix; uniform vec4 uWas; uniform vec3 uGround;
out vec4 o;
#define LEAN uMove.x
#define DROP uMove.y
#define LOSS uBone.x
#define HEAL uBone.y
#define WIDE uBone.z
#define KIND uFix.x
#define ON uFix.y
#define GRAFT uFix.z
const int N = 14;
/* where, how wide, crown height, root length */
const vec4 A[N] = vec4[N](vec4(-12.2,5.2,8.,12.), vec4(-6.4,5.7,8.4,13.), vec4(0.,6.9,9.6,16.), vec4(7.1,7.,8.2,14.), vec4(14.2,7.1,7.9,14.4), vec4(23.4,11.,7.4,13.6), vec4(34.4,10.6,7.1,13.),
  vec4(-10.,8.3,9.6,12.5), vec4(-2.7,6.6,8.8,13.), vec4(4.5,7.5,9.7,17.), vec4(11.7,7.,8.3,13.6), vec4(18.7,6.8,8.1,14.), vec4(27.4,10.2,7.5,13.), vec4(37.2,9.6,7.2,12.4));
/* kind (0 cutter, 1 eye tooth, 2 small back, 3 two humps, 4 three humps), tilt, neck */
const vec3 B[N] = vec3[N](vec3(0,.0,.66), vec3(0,.02,.66), vec3(1,.02,.74), vec3(2,-.02,.72), vec3(2,-.03,.72), vec3(4,-.04,.83), vec3(3,-.06,.84),
  vec3(0,.0,.7), vec3(0,-.03,.68), vec3(1,-.04,.72), vec3(2,.0,.7), vec3(2,.01,.7), vec3(3,.02,.8), vec3(3,.05,.8));
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { float n = hash(p); return vec2(n, hash(p + n + 7.1)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 3.) * .3 + noise(p * 4.3 + 9.) * .15; }
/* a line of ink every s millimeters, as wide as the shade is dark */
float ink(float c, float tone, float s) { float v = c / s, f = abs(fract(v) - .5) * 2., a = min(1., length(vec2(dFdx(v), dFdy(v))) * 2.2); float k = 1. - clamp(tone, 0., 1.); return smoothstep(k - a * .5, k + a * .5, f) * step(.01, tone) * (1. - smoothstep(.75, 1.3, a)) + tone * smoothstep(.75, 1.3, a) * .8; }
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

vec2 rootOf(vec2 p, float cx, float bend, float r0, float L) { float t = clamp(-p.y / L, 0., 1.), x = p.x - cx - bend * t * t, r = r0 * (1. - .42 * t) * sqrt(max(0., 1. - pow(t, 4.5))); float d = r - abs(x); if (p.y < -L + .9) d = min(d, .62 * r0 * (1. - length(vec2(x / (.62 * r0), (p.y + L - .9) / .9)))); return vec2(d, sqrt(max(0., r * r - x * x))); }
/* one tooth standing on its neck: how far inside, how far it bulges toward you */
vec2 crownOf(vec2 p, vec4 a, vec3 b, float grow) {
  float hw0 = a.y * .5 + grow, n = hw0 * b.z, h = a.z + grow, t = clamp(p.y / h, 0., 1.);
  float hw = mix(n, hw0, smoothstep(-.12, .66, t)) * (1. - .13 * smoothstep(.66, 1.08, t)), u = p.x / hw0, top;
  if (b.x < .5) top = h * (1. - .03 * u * u - .05 * smoothstep(.55, 1., u)); else if (b.x < 1.5) top = h * (1. - .30 * pow(abs(u), 1.25)); else if (b.x < 2.5) top = h * (1. - .26 * pow(abs(u - .04), 1.5));
  else if (b.x < 3.5) top = h * (.915 - .085 * cos(6.283 * u)); else top = h * (.92 + .08 * cos(9.42 * (u + .02)));
  float d = smin(hw - abs(p.x), top - p.y, 1.7), D = a.y * (b.x < 1.5 ? .34 : .46), q = clamp(abs(p.x) / hw, 0., 1.);
  float z = D * pow(max(0., 1. - pow(q, 2.7)), .5) * mix(.80, 1., smoothstep(0., .45, t)) * pow(clamp((top - p.y) / (h * .34), 0., 1.), .42);
  if (b.x > 3.5) z -= D * .17 * smoothstep(.28, .95, t) * (exp(-pow((u + .35) * 9., 2.)) + exp(-pow((u - .32) * 9., 2.)));
  else if (b.x > 2.5) z -= D * .19 * smoothstep(.3, .95, t) * exp(-pow(u * 8.5, 2.));
  else z += D * .10 * exp(-pow(u * 3., 2.)) * smoothstep(.1, .7, t);
  return vec2(d, max(z, 0.));
}
vec2 toothOf(vec2 p, vec4 a, vec3 b) {
  float n = a.y * .5 * b.z; vec2 r;
  if (b.x > 2.5) {
    vec2 r1 = rootOf(p, -n * .52, .7, n * .55, a.w), r2 = rootOf(p, n * .50, .9, n * .52, a.w * .95); float tr = smoothstep(-5.4, -2.6, p.y), q = clamp(p.x / n, -1., 1.);
    r = vec2(smax(r1.x, r2.x, .9), smax(r1.y, r2.y, .6)); vec2 trunk = vec2(min(n * 1.0 - abs(p.x), p.y + 4.2 - .9 * q * q), n * .82 * sqrt(max(0., 1. - q * q)) * tr); r = vec2(smax(r.x, trunk.x, 1.), smax(r.y, trunk.y, .8) - .5 * exp(-p.x * p.x * 1.6) * smoothstep(-.5, -3.6, p.y));
  } else r = rootOf(p, 0., b.x < 1.5 ? .5 : .7, n * .99, a.w);
  r.x = min(r.x, 1.4 - p.y); vec2 c = crownOf(p, a, b, 0.); c.x = min(c.x, p.y + .5);
  float up = smoothstep(-.9, .5, p.y); return vec2(max(r.x, c.x), mix(max(r.y, 0.), c.y, up));
}
/* the four that move, or stand still */
void place(int i, float lean, float drop, out vec2 at, out float tilt) { at = vec2(A[i].x, -7.1); tilt = B[i].y; if (i == 6) { tilt += lean; at += vec2(-sin(lean) * 9.5, -(1. - cos(lean)) * 5. - lean * 1.6); } if (i == 12) at.y += drop; if (i == 5) at.x -= sin(lean) * 4.5; }
vec2 local(vec2 q, vec2 at, float tilt) { return turn(q - at, -tilt); }

float gapOf(float x) { float r = 28.6 - sin(LEAN) * 9.; return smoothstep(17.3, 19.6, x) * (1. - smoothstep(r - 2.2, r + .3, x)); }
float crest(float x, bool up) { float g = up ? 0. : gapOf(x), w = up ? cos((x + 2.) * .86) : cos((x - 3.6) * .87); return -9.1 + .32 * w * (1. - g) - (up ? 0. : (LOSS - GRAFT * 1.2) * g) + (noise(vec2(x * .8, 4.)) - .5) * .35; }
float margin(float x, bool up) {
  float m = 9.; for (int i = up ? 7 : 0; i < (up ? 14 : 7); i++) { if (i == 5) continue; vec2 at; float tl; place(i, LEAN, DROP * .75, at, tl); float u = abs(x - at.x) / (A[i].y * .5); m = min(m, at.y + .45 + 2.7 * pow(u, 2.3) + step(1.35, u) * 9.); }
  float cap = mix(-4.25, -6.1, up ? smoothstep(40.6, 44., x) : smoothstep(38.6, 42., x + sin(LEAN) * 5.)); if (!up) cap = mix(cap, crest(x, false) + 2.35 - .5 * (1. - HEAL), gapOf(x)); return smin(m, cap, 1.1);
}
/* the sponge inside a bone */
vec3 sponge(vec2 p, float dens, float s) {
  p += (vec2(noise(p * .5), noise(p * .5 + 20.)) - .5) * 1.6; vec2 g = p / s; g.y *= .8; vec2 i = floor(g), f = fract(g); float a = 9., b = 9.; vec2 na = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(x, y), r = c + hash2(i + c) * .86 + .07 - f; float d = dot(r, r); if (d < a) { b = a; a = d; na = r; } else b = min(b, d); }
  float e = sqrt(b) - sqrt(a), w = mix(.10, .34, dens), hole = smoothstep(w, w + .16, e), lit = smoothstep(-.35, .5, dot(normalize(na + 1e-4), vec2(-.6, .7))); return vec3(hole, lit, e);
}
struct Lay { vec3 c; float a; };
void over(inout Lay l, vec3 c, float a) { l.c = mix(l.c, c, a); l.a = max(l.a, a); }
const vec3 INK = vec3(.17, .11, .07), IVORY = vec3(.965, .925, .82), OCHRE = vec3(.83, .62, .36), BONE = vec3(.93, .83, .63), CORAL = vec3(.87, .43, .37), STEEL = vec3(.66, .72, .75);
const vec3 SUN = normalize(vec3(-.52, .60, .62));
float shade(vec3 n) { return 1. - max(0., dot(n, SUN)); }
vec3 normalOf(float z, float zx, float zy, float e) { return normalize(vec3(-(zx - z) / e, -(zy - z) / e, 1.)); }
float PX;
float edge(float d) { return smoothstep(-.6 * PX, .6 * PX, d); }

vec3 enamel(vec2 p, vec3 n, float z, vec3 base) {
  float t = shade(n), s = uView.w; vec3 c = base * (1.05 - .30 * t); c = mix(c, c * vec3(.90, .86, .78), smoothstep(2.2, 0., p.y) * .7);
  c = mix(c, INK, ink(p.y - z * .62, smoothstep(.34, 1.15, t) * .62, s) * .72); c = mix(c, INK, ink(p.y * .5 + p.x * .9 + z * .5, smoothstep(.72, 1.2, t) * .5, s) * .55);
  return c + vec3(1., .98, .92) * pow(max(0., dot(reflect(-SUN, n), vec3(0, 0, 1))), 26.) * .30;
}
vec3 rootInk(vec2 p, vec3 n, float z) { float t = shade(n), s = uView.w; vec3 c = mix(vec3(.93, .78, .52), OCHRE, smoothstep(0., -9., p.y)) * (1.08 - .42 * t); c = mix(c, INK, ink(asin(clamp(n.x, -1., 1.)) * 1.5 + p.x * .35 + noise(p * vec2(1., .35)) * .25, .16 + .55 * smoothstep(.3, 1.1, t), s * .9) * .62); return mix(c, INK, ink(p.y - z * .4, smoothstep(.75, 1.2, t) * .55, s) * .6); }
vec3 metal(vec2 p, vec3 n) { float t = shade(n); vec3 c = mix(vec3(.93, .96, .97), vec3(.30, .37, .41), smoothstep(.12, 1.0, t)); return mix(c, vec3(.10, .15, .18), ink(p.x * 1.2 + p.y * .15, smoothstep(.45, 1.1, t) * .6, uView.w * .8) * .7); }

Lay jaw(vec2 q, bool up, float fade) {
  Lay l = Lay(uGround, 0.); float s = uView.w, ny = up ? -1. : 1., cr = crest(q.x, up), g = up ? 0. : gapOf(q.x);
  /* bone */
  float inB = cr - q.y, floorY = up ? -23.5 - 2.5 * sin(q.x * .1) : -31. + .5 * sin(q.x * .13), low = q.y - floorY;
  if (inB > -.4) {
    float rim = min(inB, up ? 9. : low), dens = clamp(.55 - rim * .05 + .25 * noise(q * .3) + g * .0 - g * (1. - smoothstep(9., 14., inB)) * .30 * HEAL * (1. - ON * step(2.5, KIND)), 0., 1.);
    vec3 sp = sponge(q, dens, 1.25); vec3 c = BONE * (1. + .05 * (fbm(q * 3.) - .5)); vec3 hole = mix(vec3(.46, .27, .14), vec3(.80, .56, .32), sp.y); c = mix(c, hole, sp.x * smoothstep(.5, 1.7, rim + noise(q * 2.) * .5)); c = mix(c, INK, ink(q.y * .7 - q.x * .7 + sp.z, sp.x * (1. - sp.y) * .7, s * .8) * .6);
    float hard = 1. - smoothstep(.5, 1.5, rim); c = mix(c, vec3(.975, .91, .76), hard * .85); c = mix(c, INK, ink(inB + .1 * noise(q * 3.), .22 * hard, .42) * .5);
    if (GRAFT > 0. && !up) { float gr = g * GRAFT * (1. - smoothstep(1.8, 3.2, inB)); vec3 w = sponge(q * 1.7, .1, 1.); c = mix(c, mix(vec3(.72, .84, .86), vec3(.97, .99, .98), w.x), gr); }
    over(l, c, edge(inB) * (up ? 1. : edge(low)));
    if (!up) l.c = mix(l.c, INK, (1. - smoothstep(0., .16 + PX, abs(low))) * .7);
    l.c = mix(l.c, INK, (1. - smoothstep(.0, .12 + PX * .6, abs(inB - .05))) * .75);
    if (!up) { /* the nerve */ float y = -25.7 + 1.1 * sin(q.x * .09 + .6), d = 1.35 - abs(q.y - y); vec3 n = normalize(vec3(0., (q.y - y) / 1.35, .8)); vec3 k = mix(vec3(.56, .33, .20), vec3(.93, .75, .40), smoothstep(.45, .62, d)) * (1.1 - .5 * shade(n)); float ar = .42 - abs(q.y - y - .55); k = mix(k, vec3(.74, .22, .17) * (1.15 - .5 * shade(n)), edge(ar)); k = mix(k, INK, ink(q.x + (q.y - y) * .4, .25, s) * .35); l.c = mix(l.c, k, edge(d)); l.c = mix(l.c, INK, (1. - smoothstep(0., .1 + PX, abs(d))) * .6); }
  }
  /* where the lost tooth stood, still open the first weeks */
  if (!up && HEAL < 1.) { vec2 at; float tl; place(5, 0., 0., at, tl); vec2 p = local(q, at, tl); vec2 t = toothOf(p, A[5], B[5]); float in_ = edge(t.x) * step(q.y, cr + .2) * (1. - HEAL); vec3 c = mix(vec3(.38, .13, .10), vec3(.60, .27, .20), fbm(q * 1.6)); c = mix(c, INK, ink(q.x + q.y * .6, .45, s) * .5); l.c = mix(l.c, c, in_); l.c = mix(l.c, vec3(.98, .92, .78), (1. - smoothstep(.1, .3, abs(t.x + .22))) * step(q.y, cr) * (1. - HEAL)); }
  /* the teeth */
  for (int i = up ? 7 : 0; i < (up ? 14 : 7); i++) {
    if (i == 5 || abs(q.x - A[i].x) > 14.) continue; vec2 at; float tl; place(i, LEAN, DROP, at, tl); vec2 p = local(q, at, tl); if (abs(p.x) > 7.5 || p.y > 11. || p.y < -19.) continue;
    vec2 t = toothOf(p, A[i], B[i]); float deep = step(q.y, cr + .05);
    if (t.x < 0.) { l.c = mix(l.c, vec3(.985, .93, .79), (1. - smoothstep(.12, .3, abs(t.x + .52))) * deep * .9); l.c = mix(l.c, vec3(.40, .16, .10), smoothstep(-.42, -.3, t.x) * deep * .9); }
    if (t.x > -.1) {
      float e = .07; vec3 n = normalOf(t.y, toothOf(p + vec2(e, 0), A[i], B[i]).y, toothOf(p + vec2(0, e), A[i], B[i]).y, e); n.xy = turn(n.xy, tl); n.y *= ny; n = normalize(mix(n, vec3(n.xy * 1.2, .25), smoothstep(.5, 0., t.x) * .5));
      float cej = -.45 + .9 * pow(abs(p.x) / (A[i].y * .5 * B[i].z), 2.); vec3 c = mix(rootInk(p, n, t.y), enamel(p, n, t.y, IVORY), smoothstep(cej - .12, cej + .12, p.y)); c = mix(c, INK, (1. - smoothstep(.0, .13, abs(p.y - cej))) * .45);
      over(l, c, edge(t.x)); l.c = mix(l.c, INK, (1. - smoothstep(.02, .13 + PX * .5, abs(t.x - .03))) * .85);
    }
  }
  /* what we put in, behind the gum */
  float mid = 23.4 - sin(LEAN) * 4.6, span = 11. - sin(LEAN) * 8.2;
  if (!up && KIND > 2.5 && ON > 0.) {
    float lift = (1. - smoothstep(0., .55, ON)) * 16., y0 = crest(mid, false) + .3; vec2 p = vec2(q.x - mid, q.y - y0 - lift); float L = 10.5, t = clamp(-p.y / L, 0., 1.), th = abs(fract(p.y / 1.05 + p.x * .09 + lift * .9) - .5) * 2., r = mix(2.2, 1.55, t * t) - (p.y > -1.2 ? .25 : .42 * th) ; r *= sqrt(1. - pow(t, 14.));
    float d = min(r - abs(p.x), min(p.y + L, -p.y + 2.9)); if (p.y > 0.) d = min(1.75 - .1 * p.y - abs(p.x), 2.9 - p.y);
    if (d > -.8) { l.c = mix(l.c, vec3(.985, .93, .79), (1. - smoothstep(.3, .75, -d)) * step(q.y, crest(q.x, false)) * .8); vec3 n = normalize(vec3(p.x / 2., (p.y < -1.2 ? (fract(p.y / 1.05 + p.x * .09 + lift * .9) - .5) * 1.1 : 0.), sqrt(max(.03, 1. - p.x * p.x / 5.)))); over(l, metal(p, n), edge(d)); l.c = mix(l.c, INK, (1. - smoothstep(.02, .12 + PX * .5, abs(d - .03))) * .8); }
  }
  /* gum */
  float m = margin(q.x, up), b = mix(cr - 1.0 - .45 * noise(vec2(q.x * 1.3, 2.)), cr + .02, g), dG = min(m - q.y, q.y - b);
  if (dG > -.2) {
    float T = clamp((q.y - b) / max(.4, m - b), 0., 1.), e = .1, T2 = clamp((q.y - margin(q.x + e, up) + m - b) / max(.4, m - b), 0., 1.); float z = sqrt(max(0., T * (1. - T) * 4.)), slope = (margin(q.x + e, up) - m) / e;
    vec3 n = normalize(vec3(-slope * .35 * T, ((T - .45) * 1.9) * ny, .75)); float t = shade(n); vec3 c = CORAL * (1.16 - .52 * t); c = mix(c, vec3(.96, .62, .53), smoothstep(.75, 1., T) * .45); float dots = smoothstep(.30, .18, length(fract(turn(q, .5) * 1.7) - .5 + (hash2(floor(turn(q, .5) * 1.7)) - .5) * .5));
    c = mix(c, c * .78, dots * .5 * smoothstep(.1, .4, z)); c = mix(c, vec3(.36, .08, .07), ink(q.x + slope * .4 * (q.y - b) + n.y * .2, smoothstep(.32, 1.1, t) * .72, s) * .62);
    if (!up) c = mix(c, vec3(.46, .13, .11), g * (1. - HEAL) * smoothstep(3.4, .5, abs(q.x - 23.)) * .7);
    over(l, c, edge(dG)); l.c = mix(l.c, vec3(.30, .06, .05), (1. - smoothstep(.02, .13 + PX * .5, abs(dG - .02))) * .85);
  }
  /* what we put in, above the gum */
  if (!up && KIND > .5 && ON > 0.) {
    bool imp = KIND > 2.5, bri = KIND > 1.5 && !imp; float arrive = imp ? smoothstep(.55, 1., ON) : ON, lift = (1. - arrive) * (1. - arrive) * 13., gy = crest(mid, false) + 2.2;
    float wide = imp ? min(10.4, span - .3) : span + (bri ? .5 : -.4); vec4 a = vec4(0., wide, -gy - DROP * .82 + .25, 1.); vec3 bb = vec3(wide < 9. ? 3. : 4., -.03, imp ? .52 : .80); vec2 p = local(q, vec2(mid, gy + lift), -.03);
    if (!imp && !bri) { /* the pink saddle and two wires */
      float sd = min(gy + 1.9 + lift + .5 * cos((q.x - mid) * .9) - q.y, q.y - (margin(q.x, false) - 1.1 + lift)), in_ = min(q.x - (mid - span * .5 - .4), mid + span * .5 + .5 - q.x); sd = smin(sd, in_, .8);
      vec3 n = normalize(vec3(0., (q.y - gy - .5 - lift) * .5, .8)); over(l, mix(vec3(.93, .52, .52) * (1.18 - .5 * shade(n)), vec3(.5, .12, .14), ink(q.x, smoothstep(.4, 1., shade(n)) * .5, s) * .5), edge(sd)); l.c = mix(l.c, vec3(.35, .08, .08), (1. - smoothstep(.02, .13 + PX * .5, abs(sd))) * .8);
    }
    vec2 t = crownOf(p, a, bb, 0.); t.x = min(t.x, p.y + (imp ? .3 : bri ? .9 * (1. - pow(abs(p.x) / (wide * .5), 2.)) : -.6)); 
    if (bri) { for (int k = 0; k < 2; k++) { int i = k == 0 ? 4 : 6; vec2 at; float tl; place(i, LEAN, 0., at, tl); vec2 r = local(q, at + vec2(0, lift), tl); vec2 c = crownOf(r, A[i], B[i], .28); c.x = min(c.x, r.y - .25);
        if (c.x > -.1) { float e = .07; vec3 n = normalOf(c.y, crownOf(r + vec2(e, 0), A[i], B[i], .28).y, crownOf(r + vec2(0, e), A[i], B[i], .28).y, e); vec3 cc = enamel(r, n, c.y, vec3(.985, .965, .90)); cc = mix(cc, vec3(.76, .60, .30), (1. - smoothstep(.12, .3, abs(r.y - .42))) * .9); over(l, cc, edge(c.x)); l.c = mix(l.c, INK, (1. - smoothstep(.02, .13 + PX * .5, abs(c.x - .03))) * .85); }
        vec2 j = q - vec2(mid + (k == 0 ? -1. : 1.) * wide * .5, gy + lift + a.z * .56); float d = 1. - length(j / vec2(.9, 1.7)); if (d > -.2) { over(l, enamel(vec2(0, 3.), normalize(vec3(0, j.y * .4, 1.)), .2, vec3(.95, .92, .85)), edge(d * .9)); } } }
    if (t.x > -.1) { float e = .07; vec3 n = normalOf(t.y, crownOf(p + vec2(e, 0), a, bb, 0.).y, crownOf(p + vec2(0, e), a, bb, 0.).y, e); over(l, enamel(p, n, t.y, vec3(.985, .965, .90)), edge(t.x)); l.c = mix(l.c, INK, (1. - smoothstep(.02, .13 + PX * .5, abs(t.x - .03))) * .85); }
    if (!imp && !bri) for (int k = 0; k < 2; k++) { int i = k == 0 ? 4 : 6; vec2 at; float tl; place(i, LEAN, 0., at, tl); vec2 r = local(q, at + vec2(0, lift), tl); float hw = A[i].y * .5, sg = k == 0 ? 1. : -1., u = clamp(r.x * sg / hw, -1., 1.), y = 2.6 + 1.5 * u - .5 * u * u; float d = .30 - abs(r.y - y); d = min(d, min(hw * .97 - r.x * sg + .4, r.x * sg + hw * .55)); if (d > -.2) { over(l, metal(r, normalize(vec3(0., (r.y - y) * 2.4, .7))), edge(d)); l.c = mix(l.c, INK, (1. - smoothstep(.0, .06 + PX * .5, abs(d))) * .8); } }
  }
  l.a *= fade; return l;
}
/* one slice across the gap, cheek on the left */
vec3 slice(vec2 q) {
  Lay l = Lay(uGround, 0.); float s = uView.w, dep = -LOSS + GRAFT * 1.2 - q.y, was = -q.y; float W = mix(WIDE, 7.6, GRAFT), push = (10.5 - WIDE) * .22 * (1. - GRAFT * .7);
  #define SIDE(dp, w0) (mix((w0) * .5, 6.6, smoothstep(1.5, 10., dp)) * sqrt(clamp(1. - pow(max(0., 1. - (dp) / 2.6), 2.4), 0., 1.)) * sqrt(clamp(1. - pow(max(0., ((dp) - 19.) / 6.2), 2.4), 0., 1.)))
  float off = push * (1. - smoothstep(2., 11., dep)), hw = SIDE(dep, W), d = min(hw - abs(q.x - off), dep + .3), hw0 = SIDE(was, 10.5), d0 = hw0 - abs(q.x); float dg = min(dep + 2.6, 0.) ;
  float gumD = min(SIDE(dep + 2.1, W + 2.4) + .45 - abs(q.x - off), min(dep + 2.1, 7.6 + .4 * sin(q.x * 2.) - dep)); d = min(d, 25.1 - dep); d0 = min(d0, 25.1 - was);
  { vec3 n = normalize(vec3((q.x - off) * .16, .3, .8)); float t = shade(n); vec3 c = CORAL * (1.16 - .5 * t); c = mix(c, vec3(.36, .08, .07), ink(q.y + q.x * .3, smoothstep(.3, 1., t) * .7, s) * .6); over(l, c, edge(gumD)); l.c = mix(l.c, vec3(.30, .06, .05), (1. - smoothstep(.02, .14 + PX * .5, abs(gumD))) * .85); }
  if (d > -.2) { vec3 sp = sponge(q + 40., clamp(.45 - .04 * d, 0., 1.), 1.25); vec3 c = BONE; c = mix(c, mix(vec3(.46, .27, .14), vec3(.80, .56, .32), sp.y), sp.x * smoothstep(1.1, 1.9, d)); c = mix(c, vec3(.975, .91, .76), 1. - smoothstep(1., 1.6, d)); c = mix(c, INK, ink(d, .2 * (1. - smoothstep(1., 1.6, d)), .45) * .5);
    if (GRAFT > 0.) { float gr = GRAFT * smoothstep(-.4, -1.4, q.x - (push * 1.6) + WIDE * .5 - .9) * (1. - smoothstep(5., 8., dep)); vec3 w = sponge(q * 1.7, .1, 1.); c = mix(c, mix(vec3(.72, .84, .86), vec3(.97, .99, .98), w.x), clamp(gr, 0., 1.)); }
    if (HEAL < 1.) { float sk = 2.6 * sqrt(clamp(1. - pow(dep / 12.5, 3.), 0., 1.)) - abs(q.x); c = mix(c, mix(vec3(.38, .13, .10), vec3(.60, .27, .20), fbm(q * 1.6)), edge(sk) * (1. - HEAL)); }
    over(l, c, edge(d)); l.c = mix(l.c, INK, (1. - smoothstep(.02, .14 + PX * .5, abs(d))) * .85); }
  { float r = 1.5 - length(q - vec2(.8, -19.4)); vec3 c = mix(vec3(.56, .33, .20), vec3(.93, .75, .40), smoothstep(.3, .5, r)); over(l, c, edge(r)); l.c = mix(l.c, vec3(.74, .22, .17), edge(.5 - length(q - vec2(.4, -18.8)))); l.c = mix(l.c, INK, (1. - smoothstep(0., .1 + PX * .5, abs(r))) * .7); }
  if (KIND > 2.5 && ON > 0.) { float lift = (1. - smoothstep(0., .55, ON)) * 14.; vec2 p = vec2(q.x - off * .8, -dep + .2 + .0) - vec2(0., lift); float t = clamp(-p.y / 10.5, 0., 1.), th = abs(fract(p.y / 1.05 + p.x * .09 + lift * .9) - .5) * 2., r = (mix(2.2, 1.55, t * t) - (p.y > -1.2 ? .25 : .42 * th)) * sqrt(1. - pow(t, 14.)); float k = min(r - abs(p.x), min(p.y + 10.5, 2.4 - p.y)); vec3 n = normalize(vec3(p.x / 2., p.y < -1.2 ? (fract(p.y / 1.05 + p.x * .09 + lift * .9) - .5) * 1.1 : 0., sqrt(max(.03, 1. - p.x * p.x / 5.)))); over(l, metal(p, n), edge(k)); l.c = mix(l.c, INK, (1. - smoothstep(.02, .12 + PX * .5, abs(k))) * .8); }
  if (WIDE < 10.2) { float dash = step(.42, fract((q.y * 1.1 + abs(q.x) * .9 * step(was, 2.4)) * .9)); float od = min(d0, was); l.c = mix(l.c, IVORY, (1. - smoothstep(.05, .1 + PX, abs(d0))) * dash * step(-.3, was) * step(was, 11.) * (1. - edge(d + .1))); }
  return l.c;
}
void main() {
  PX = 1. / uView.z; vec2 P = (gl_FragCoord.xy - uView.xy) / uView.z; vec3 g = uGround;
  if (uFix.w > .5) { o = vec4(slice(P), 1.); return; }
  float fx = smoothstep(uWas.z - 9., uWas.z + 3., P.x + 2.5 * fbm(P * .22)) * (1. - smoothstep(42., 50., P.x + 3. * fbm(P * .25 + 5.))), fy = 1. - smoothstep(uWas.w - 7., uWas.w + 2., P.y + 3. * fbm(P * .2 + 9.)); float f = fx * fy;
  /* where the plate runs out it turns to loose lines, as unfinished plates do */
  float lines = abs(fract((P.x * .5 + P.y) / uView.w / 1.6) - .5) * 2., loose = smoothstep(lines - .12, lines + .12, f * 1.35 - .08); loose = mix(loose, 1., smoothstep(.72, .95, f));
  vec3 c = g; Lay a = jaw(P, false, 1.); c = mix(c, a.c, a.a * loose); Lay b = jaw(vec2(P.x, -P.y), true, 1.); c = mix(c, b.c, b.a * loose);
  if (ON < .001 || KIND < .5) { } else { /* where they would be by now if nobody had done anything */
    vec2 at; float tl; place(6, uWas.x, 0., at, tl); vec2 p = local(P, at, tl); float d = 9.; if (abs(p.x) < 7. && p.y > -2.) d = abs(crownOf(p, A[6], B[6], 0.).x) + step(p.y, .2) * 9.; place(12, 0., uWas.y, at, tl); p = local(vec2(P.x, -P.y), at, tl); if (abs(p.x) < 7. && p.y > -2.) d = min(d, abs(crownOf(p, A[12], B[12], 0.).x) + step(p.y, .2) * 9.);
    float gone = max(abs(uWas.x - LEAN) * 8., abs(uWas.y - DROP)); c = mix(c, dot(c, vec3(.33)) > .35 ? vec3(.04, .20, .18) : vec3(.98, .86, .56), (1. - smoothstep(.1, .1 + PX, d)) * step(.4, fract((P.x + P.y) * .9)) * smoothstep(.15, .4, gone)); }
  o = vec4(c, 1.);
}`
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s }
  const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}')); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog)
  const U = n => gl.getUniformLocation(prog, n), u = Object.fromEntries(['uRes', 'uView', 'uMove', 'uBone', 'uFix', 'uWas', 'uGround'].map(n => [n, U(n)]))
  /* v: w h in dots, at [x, y] = where 0,0 lands from the top left, mm = dots to a millimeter, lean drop loss heal wide, kind on graft, ghost [lean, drop], from = left end of the plate, line = millimeters between lines */
  function paint(v, slice) {
    gl.viewport(0, 0, v.w, v.h); gl.uniform2f(u.uRes, v.w, v.h); gl.uniform4f(u.uView, v.at[0], v.h - v.at[1], v.mm, v.line); gl.uniform4f(u.uMove, v.lean, v.drop, 0, 0); gl.uniform4f(u.uBone, v.loss, v.heal, v.wide, 0)
    gl.uniform4f(u.uFix, v.kind, v.on, v.graft, slice ? 1 : 0); gl.uniform4f(u.uWas, v.ghost[0], v.ghost[1], v.from, v.top); gl.uniform3f(u.uGround, ...v.ground); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function size(w, h) { if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h } }
  return {
    draw(v) { size(v.w, v.h); paint(v, false) },
    /* the same plate, small, copied onto another canvas (slice: the cut across the gap) */
    copy(to, v, slice) { size(Math.max(canvas.width, v.w), Math.max(canvas.height, v.h)); paint(v, slice); to.width = v.w; to.height = v.h; to.getContext('2d').drawImage(canvas, 0, canvas.height - v.h, v.w, v.h, 0, 0, v.w, v.h) }
  }
}
