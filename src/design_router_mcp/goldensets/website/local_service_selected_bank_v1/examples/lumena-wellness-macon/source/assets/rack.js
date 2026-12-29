/* Seven glass tubes in a wire rack, in front of a window. Each tube bends the light behind it: every dot follows one ray
   through the outer wall, the inner wall, whatever is inside, and out again. Liquid stays level when a tube is tipped.
   Lengths inside a tube are in tube radii: the rounded end sits at 0, the glass ends at 11, the cap at 12.7. */
function openRack(canvas, names) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' })
  if (!gl) return null
  const V = `#version 300 es
  uniform vec4 uBox; uniform vec2 uSize; out vec2 vAt;
  void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vAt = mix(uBox.xy, uBox.zw, c); gl_Position = vec4(vAt / uSize * vec2(2, -2) + vec2(-1, 1), 0, 1); }`
  const F = `#version 300 es
  precision highp float;
  in vec2 vAt; out vec4 color;
  uniform sampler2D uWindow, uNames; uniform vec2 uSize; uniform float uBench, uUnit; uniform int uWhat;
  uniform vec4 uAll[7];                       // where each tube stands, how big, how full, how settled
  uniform vec4 uTube, uIn; uniform vec3 uCap, uSway; uniform vec3 uRods;
  const float RI = .84;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  vec3 pane(vec2 p) { float w = max(uSize.x, uBench * 1440. / 810.), h = w * 810. / 1440.; return pow(texture(uWindow, vec2((p.x - uSize.x * .5) / w + .5, 1. - (uBench - p.y) / h)).rgb, vec3(2.2)); }
  vec3 steel(float d) { float n = clamp(d, -1., 1.), up = -n; vec3 c = mix(vec3(.10, .13, .15), vec3(.62, .70, .75), smoothstep(-.9, .75, up)); c += vec3(1.) * exp(-pow((up - .55) / .13, 2.)) * .8; return c * (.75 + .25 * sqrt(max(0., 1. - n * n))); }
  vec3 bench(vec2 p) {
    float d = (p.y - uBench) / uUnit;
    vec3 c = mix(vec3(.60, .68, .71), vec3(.84, .885, .90), smoothstep(0., 3.4, d));
    vec3 seen = pane(vec2(p.x, uBench - (p.y - uBench) * 1.5)); c = mix(c, seen, .42 * exp(-d * .30));
    return c * mix(.72, 1., smoothstep(0., .35, d));
  }
  vec3 behind(vec2 p) {
    vec3 c = p.y < uBench ? pane(p) : bench(p);
    if (uRods.z > uRods.y) for (int i = 0; i < 2; i++) { float d = (p.y - (i == 0 ? uRods.x : uRods.x + uUnit * 5.1) + uUnit * .55) / (uUnit * .13); if (abs(d) < 1.3 && p.x > uRods.y && p.x < uRods.z) c = mix(c, steel(d) * .75, smoothstep(1.3, .9, abs(d))); }
    return c;
  }
  void main() {
    if (uWhat == 0) {
      vec3 c = behind(vAt);
      if (vAt.y > uBench) for (int i = 0; i < 7; i++) {   // the light that comes through each tube lands on the bench
        vec4 t = uAll[i]; float d = (vAt.y - uBench) / t.y, x = (vAt.x - t.x - (t.x - uSize.x * .5) * d * .010) / (t.y * (1. + d * .10)), fade = exp(-d * .42);
        float body = smoothstep(1.35, .55, abs(x)), core = exp(-x * x * 16.);
        vec3 red = mix(vec3(.62, .10, .10), vec3(.93, .74, .34), t.w), glow = mix(vec3(.95, .16, .12), vec3(1., .84, .40), t.w);
        c *= mix(vec3(1.), mix(vec3(.80, .85, .87), red, t.z), body * fade * .72);
        c += mix(vec3(.26), glow * .34, t.z) * core * fade;
      }
      color = vec4(pow(c, vec3(1. / 2.2)) + (hash(vAt) - .5) / 255., 1.); return;
    }
    if (uWhat == 1) {   // a rod of the rack, lying or standing
      vec2 mid = uTube.xy, half_ = uTube.zw; vec2 q = (vAt - mid); bool lying = half_.x > half_.y; float r = lying ? half_.y : half_.x, d = (lying ? q.y : q.x) / r, far = lying ? abs(q.x) - half_.x + r : abs(q.y) - half_.y + r;
      float a = far > 0. ? length(vec2(d * r, far)) / r : abs(d); a = smoothstep(1. + .7 / r, 1. - .7 / r, a);
      color = vec4(pow(steel(lying ? d : d * .8 - .1), vec3(1. / 2.2)) * a, a); return;
    }
    /* one tube */
    float R = uTube.z, s = sin(uTube.w), k = cos(uTube.w), px = 1. / R;
    vec2 q = (vAt - uTube.xy) / R; vec2 p = vec2(k * q.x - s * -q.y, s * q.x + k * -q.y);   // x across, y along
    // the cap
    float capR = 1.23, cy = p.y, lip = smoothstep(12.7, 12.35, cy), wide = capR - .10 * (1. - sqrt(max(0., 1. - pow(max(0., cy - 12.4) / .3, 2.)))) + .05 * smoothstep(.12, 0., abs(cy - 9.75));
    float capA = smoothstep(wide + px * .7, wide - px * .7, abs(p.x)) * smoothstep(9.6 - px * .7, 9.6 + px * .7, cy) * smoothstep(12.7 + px * .7, 12.7 - px * .7, cy);
    vec3 o = vec3(0); float A = 0.;
    vec2 e = p.y > 0. ? vec2(sign(p.x + 1e-5), 0.) : normalize(p + 1e-5); float rho = p.y > 0. ? abs(p.x) : length(p);
    float glass = smoothstep(1. + px * .6, 1. - px * .6, rho) * step(p.y, 11.);
    if (glass > 0. && capA < 1.) {
      rho = min(rho, .9995); float z = sqrt(1. - rho * rho);
      vec2 up = vec2(-sin(uSway.x), cos(uSway.x)); float level = uIn.x, gel = uIn.y, w = sqrt(max(0., RI * RI - rho * rho));
      float high = p.x * up.x + (p.y - level) * up.y - .11 * pow(rho / RI, 9.) * step(rho, RI), rim = .17 * w;
      bool inside = rho < RI, wet = inside && uIn.x > -1. && high < rim, face = wet && high > -rim, layered = uIn.z > .001;
      // which liquid: clear serum on top once it has settled, then a band of gel, then the red cells
      float split = mix(level + .4, gel, uIn.z); bool serum = layered && p.y > split + .28, band = layered && abs(p.y - split) <= .28;
      float n = wet ? 1.35 : 1.;
      vec2 at = vec2(rho, z), d = refract(vec2(0, -1), at, 1. / 1.5); float glassy = 0., chord = 0.; bool lost = false;
      float b = dot(at, d), disc = b * b - (1. - RI * RI);
      if (disc > 0.) {
        float t = -b - sqrt(disc); glassy += t; at += d * t; vec2 dn = refract(d, at / RI, 1.5 / n);
        if (dot(dn, dn) < .5) lost = true; else {
          d = dn; t = -2. * dot(at, d); chord = t; at += d * t; dn = refract(d, -at / RI, n / 1.5); if (dot(dn, dn) < .5) lost = true; else d = dn;
          if (!lost) { b = dot(at, d); t = -b + sqrt(b * b + 1. - RI * RI); glassy += t; at += d * t; dn = refract(d, -at, 1.5); if (dot(dn, dn) < .5) lost = true; else d = dn; }
        }
      } else { float t = -2. * b; glassy += t; at += d * t; vec2 dn = refract(d, -at, 1.5); if (dot(dn, dn) < .5) lost = true; else d = dn; }
      float shift = at.x + (d.y < -.05 ? d.x / -d.y : sign(d.x) * 9.) * 5.5 - rho;
      vec2 off = e * clamp(shift, -11., 11.); vec2 sc = vec2(k * off.x + s * off.y, -(-s * off.x + k * off.y));
      vec3 light = behind(vAt + sc * R); if (lost) light = vec3(.10, .14, .16);
      light *= exp(-vec3(.20, .07, .09) * glassy);
      vec3 T = vec3(1.), milk = vec3(0);
      if (wet) {
        vec3 absorb = vec3(2.1, 7.5, 6.6); float body = 1.;
        if (serum) { absorb = vec3(.05, .26, 1.5); body = 0.; } else if (band) { absorb = vec3(1.1, 1.3, 1.9); body = .35; } else if (layered) absorb = mix(absorb, vec3(2.2, 9., 9.), uIn.z);
        T = exp(-absorb * chord); milk = (band ? vec3(.80, .78, .66) * .45 : vec3(.30, .006, .014) * (.16 + .95 * pow(max(0., dot(vec2(e.x * rho, z), vec2(-.62, .78))), 1.6))) * (1. - exp(-2.2 * chord)) * (band ? 1. : body);
        if (serum) milk = vec3(.55, .42, .10) * .10;
      }
      o = light * T + milk;
      if (face) { // the top of the liquid, seen a little from above
        vec3 skin = serum ? vec3(.86, .70, .30) : vec3(.42, .02, .03); o = mix(o, skin * (.75 + .5 * pane(vAt).g), .8); o += vec3(.5) * smoothstep(.05, 0., abs(high - rim)) * .5;
      }
      if (wet) o *= 1. - .5 * smoothstep(.07, 0., abs(high + rim)) * step(rho, RI);
      // paper label, wound most of the way round
      float turn = mod(asin(clamp(p.x, -1., 1.)) + uSway.y + 3.1416, 6.2832) - 3.1416; vec2 uv = vec2((turn + 1.30) / 1.86, (7.55 - p.y) / 5.3); float edge = 1.4 * px;
      if (p.y > 0.) {
        float on = smoothstep(0., edge, uv.x * 1.86) * smoothstep(0., edge, (1. - uv.x) * 1.86) * smoothstep(0., edge, uv.y * 5.3) * smoothstep(0., edge, (1. - uv.y) * 5.3);
        if (on > 0.) { vec4 t = textureLod(uNames, vec2((uIn.w + clamp(uv.x, .01, .99)) / 7., clamp(uv.y, 0., 1.)), max(0., log2(96. / R))); vec3 paper = pow(t.rgb, vec3(2.2)) * mix(vec3(.80, .84, .86), vec3(.74, .62, .62), wet ? .8 : 0.) * (.50 + .5 * z); o = mix(o, paper, on); }
      }
      // light coming back off the front of the glass
      vec3 nn = vec3(e * rho, z); float f = .035 + .965 * pow(1. - z, 5.);
      o = mix(o, vec3(.80, .87, .90) * .85, f * .8);
      float run = smoothstep(-.9, .2, p.y) * smoothstep(9.5, 8.6, p.y);
      o += vec3(1.) * run * (.62 * smoothstep(.035, 0., abs(p.x + .60) - .045) + .16 * smoothstep(.05, 0., abs(p.x + .44) - .02) + .30 * smoothstep(.03, 0., abs(p.x - .73) - .012));
      if (p.y < 0.) { float g = length(p - vec2(-.35, -.42)); o += .5 * smoothstep(.20, .05, g); }
      o += .34 * smoothstep(.030, 0., abs(rho - .905)) * smoothstep(-.6, .4, p.y + e.x * .3) + .10 * smoothstep(.02, 0., abs(rho - .845));
      o *= mix(1., .45, smoothstep(9.0, 9.62, p.y));
      A = glass;
    }
    if (capA > 0.) {
      float cx = clamp(p.x / wide, -1., 1.), cz = sqrt(1. - cx * cx), rib = sin(asin(cx) * 30.), low = smoothstep(9.8, 10.0, cy) * smoothstep(12.2, 11.9, cy);
      vec3 c = uCap * (.30 + .42 * cz + .26 * pow(1. - cz, 1.5)); c *= 1. + .16 * rib * low * cz; c += uCap * .5 * smoothstep(.35, 0., abs(cx + .58)) * .8 + vec3(1.) * .20 * smoothstep(.13, .02, abs(cx + .60)) ;
      c += (vec3(.9, .95, 1.) * .40 * smoothstep(12.30, 12.62, cy) + uCap * .25 * smoothstep(12.0, 12.3, cy)); c *= mix(.68, 1., smoothstep(9.6, 9.95, cy)); c *= 1. - .35 * smoothstep(.05, 0., abs(cy - 12.02));
      o = mix(o, c, capA); A = max(A, capA);
    }
    if (A <= 0.) discard;
    o = o * (1. + o * .08) / (1. + o * .06);
    vec3 out_ = pow(clamp(o, 0., 1.), vec3(1. / 2.2)); if (uSway.z < 1.) { float grey = dot(out_, vec3(.3, .6, .1)); out_ = mix(vec3(grey), out_, mix(.35, 1., uSway.z)); A *= mix(.42, 1., uSway.z); }
    color = vec4(out_ * A, A);
  }`
  const p = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s) }
  gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray())
  const known = {}, at = n => known[n] ??= gl.getUniformLocation(p, n)
  function picture(unit, source) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }
  /* seven paper labels side by side: the name runs up the tube, then a row of bars */
  function labels() {
    const c = document.createElement('canvas'), w = 180, h = 510; c.width = w * 7; c.height = h
    const g = c.getContext('2d'); g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, c.width, h)
    names.forEach((name, i) => {
      g.save(); g.translate(i * w, 0); g.fillStyle = '#7a1522'; g.fillRect(0, 0, w, 14)
      g.translate(118, h - 24); g.rotate(-Math.PI / 2); g.fillStyle = '#1a2830'; g.font = '640 45px Commissioner, sans-serif'; g.font = `640 ${Math.min(45, 45 * 338 / g.measureText(name).width)}px Commissioner, sans-serif`; g.fillText(name, 0, 0); g.font = '500 23px Commissioner, sans-serif'; g.fillText('Lumena  Macon GA', 0, 34); g.restore()
      g.fillStyle = '#1a2830'; let y = 34; for (let b = 0; y < 122; b++) { const t = 2 + (b * 7 + i * 5) % 5; g.fillRect(i * w + 62, y, 92, t); y += t + 2 + (b * 3 + i) % 4 }
    })
    return c
  }
  const set = (n, ...v) => gl[`uniform${v.length}f`](at(n), ...v)
  const box = (a, b, c, d) => { set('uBox', a, b, c, d); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
  function rod(x, y, hx, hy) { gl.uniform1i(at('uWhat'), 1); set('uTube', x, y, hx, hy); box(x - hx - 2, y - hy - 2, x + hx + 2, y + hy + 2) }
  function tube(t, i) {
    gl.uniform1i(at('uWhat'), 2); set('uTube', t.x, t.y, t.R, t.tip); set('uIn', t.level, t.split, t.settled, i); set('uCap', ...t.cap); set('uSway', t.water, t.roll || 0, t.there)
    const c = Math.cos(t.tip), s = Math.sin(t.tip), xs = [], ys = []
    for (const [a, b] of [[-1.4, -1.2], [1.4, -1.2], [-1.4, 12.9], [1.4, 12.9]]) { xs.push(t.x + (c * a + s * b) * t.R); ys.push(t.y - (-s * a + c * b) * t.R) }
    box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))
  }
  /* v: { w, h (dots), bench, unit, rack: [left, right, foot], tubes, held } */
  function draw(v) {
    if (canvas.width !== v.w || canvas.height !== v.h) { canvas.width = v.w; canvas.height = v.h }
    gl.viewport(0, 0, v.w, v.h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const [l, r, foot] = v.rack, u = v.unit, low = foot - u * .35, high = foot - u * 5.45
    gl.uniform1i(at('uWindow'), 0); gl.uniform1i(at('uNames'), 1); set('uSize', v.w, v.h); set('uBench', v.bench); set('uUnit', u); set('uRods', high, l, r)
    gl.uniform4fv(at('uAll'), v.tubes.flatMap(t => [t.home, t.R0, Math.max(0, Math.min(1, (t.level + .8) / 3)) * t.there * (t.off ? 0 : 1), t.settled]))
    gl.uniform1i(at('uWhat'), 0); box(0, 0, v.w, v.h)
    v.tubes.forEach((t, i) => { if (i !== v.held) tube(t, i) })
    for (const y of [high, low]) rod((l + r) / 2, y, (r - l) / 2, u * .15)
    for (const x of [l, r]) rod(x, (high - u * .1 + v.bench) / 2 + u * .2, u * .17, (v.bench - high) / 2 + u * .3)
    if (v.held >= 0) tube(v.tubes[v.held], v.held)
  }
  async function load(src) { const img = new Image(); img.src = src; await Promise.all([img.decode(), document.fonts.load('640 50px Commissioner'), document.fonts.load('500 24px Commissioner')]); picture(0, img); picture(1, labels()) }
  return { draw, load }
}
