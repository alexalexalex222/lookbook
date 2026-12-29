/* Draws the pieces from house.js in daylight. Every pass takes one sun ray and one piece of sky, each with its own
   shadow map, and passes are averaged, so a still view settles into soft light and then nothing more is drawn. */
function openLot() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true })
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null

  const PLACE = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in vec3 iPos; layout(location=3) in vec3 iHalf;
  layout(location=4) in vec4 iTurn; layout(location=5) in vec4 iColor; layout(location=6) in vec4 iTime;
  uniform mat4 uView; uniform float uWeek; uniform vec3 uLift;
  vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  vec3 place() {
    float p = clamp((uWeek - iTime.x) / .28, 0., 1.), off = iTime.z > 2.5 ? uLift.z : iTime.z > 1.5 ? uLift.y : iTime.z > .5 ? uLift.x : 0.;
    float on = step(.001, p) * step(uWeek, iTime.y) * step(off, .99);
    vec3 w = spin(iTurn, aV * iHalf) * on + iPos;
    p = 1. - p; w.y += p * p * 5. + off * off * 16.;
    return w;
  }`
  const SHADOW_V = PLACE + `void main() { gl_Position = uView * vec4(place(), 1.); }`
  const SHADOW_F = `#version 300 es
  precision mediump float; void main() {}`
  const V = PLACE + `
  out vec3 vW, vN, vL, vH; flat out vec4 vColor; flat out float vSeed;
  void main() { vec3 w = place(); vW = w; vN = spin(iTurn, normalize(aN / iHalf * min(iHalf.x, min(iHalf.y, iHalf.z)))); vL = aV * iHalf; vH = iHalf; vColor = iColor; vSeed = iTime.w; gl_Position = uView * vec4(w, 1.); }`
  const F = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  in vec3 vW, vN, vL, vH; flat in vec4 vColor; flat in float vSeed; out vec4 color;
  uniform vec3 uEye, uSun, uSky, uPaint; uniform float uWeek; uniform mat4 uSunView, uSkyView; uniform sampler2DShadow uSunMap, uSkyMap; uniform sampler2D uClay;
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
  vec3 heaven(vec3 d) { return mix(vec3(.93, .95, .93), vec3(.36, .56, .80), smoothstep(-.05, .8, d.y)); }
  float open(sampler2DShadow map, mat4 view, vec3 w) { vec3 p = (view * vec4(w, 1.)).xyz * .5 + .5; if (any(lessThan(p, vec3(0))) || any(greaterThan(p, vec3(1)))) return 1.; return texture(map, vec3(p.xy, p.z - .0012)); }
  void main() {
    vec3 n = normalize(vN), c = vColor.rgb, eye = normalize(uEye - vW); float m = vColor.a, shine = 0., glow = 0.;
    // the grain follows the longest side of the piece
    vec3 l = vH.y > vH.x && vH.y > vH.z ? vL.yxz : vH.z > vH.x ? vL.zxy : vL.xyz; l += vSeed * 40.;
    if (m > .5 && m < 1.5) { float g = noise(vec2(l.x * .55, (l.y + l.z) * 15.)); c *= .74 + .4 * g + .1 * noise(vec2(l.x * 3., (l.y - l.z) * 40.)); }
    else if (m < 2.5 && m > 1.5) c *= .78 + .26 * noise(l.xy * vec2(2.2, 7.)) + .22 * noise(l.xy * vec2(9., 2.6) + 7.);
    else if (m > 2.5 && m < 3.5) c *= .88 + .14 * noise(vW.xz * 1.3 + vW.y) + .08 * noise(vW.xz * 9. + vW.y * 9.);
    else if (m > 3.5 && m < 4.5) {
      vec2 g = abs(n.y) > .5 ? vW.xz : abs(n.x) > .5 ? vW.zy : vW.xy;
      vec3 a = texture(uClay, g / 11.).rgb, b = texture(uClay, g.yx / 37. + .3).rgb;
      c *= pow(a, vec3(2.2)) * (.55 + 1.9 * b.g); c *= .86 + .3 * noise(g * .11);
      // where the truck has been
      float lane = min(abs(abs(vW.x - 29. - 2.5 * sin(vW.z * .06)) - 2.7), abs(abs(vW.z - 24. - 1.5 * sin(vW.x * .08)) - 2.7));
      c *= 1. - .34 * smoothstep(.75, .3, lane) * (.6 + .4 * noise(g * 2.)) * step(.5, n.y);
      if (vW.y < -.3) c *= .62;
    }
    else if (m > 5.5 && m < 6.5) {
      float wet = smoothstep(0., .5, (uWeek - 19.75) * 58. - (vW.x + 18.) + 2. * noise(vW.xy));
      c = mix(vec3(.60, .60, .55) * (.93 + .1 * noise(vW.xy * 3.)), uPaint, wet);
    }
    else if (m > 7.5 && m < 8.5) { float seam = smoothstep(.13, .06, vH.x > vH.z ? vH.x - abs(vL.x) : vH.z - abs(vL.z)); c *= 1. - .07 * noise(vW.xy * 1.5) * step(uWeek, 19.9); c = mix(c, vec3(.86, .85, .80), seam * (1. - smoothstep(14.9, 15.4, uWeek)) * .7); }
    else if (m > 8.5 && m < 9.5) c *= .62 + .55 * noise(vW.xz * 9.) + .35 * noise(vW.xz * 2.1);
    if (m > 9.5) glow = 1.;
    if (m > 4.5 && m < 5.5) shine = .28;
    if (m > 6.5 && m < 7.5) { shine = .8; c *= .5; }

    vec3 at = vW + n * .1;
    vec3 light = vec3(1., .90, .74) * 2.35 * max(dot(n, uSun), 0.) * open(uSunMap, uSunView, at);
    light += heaven(uSky) * 1.5 * max(dot(n, uSky), 0.) * open(uSkyMap, uSkyView, at);
    light += vec3(.62, .34, .22) * .20 * (.5 - .5 * n.y) + .05;
    vec3 o = c * light;
    if (shine > 0.) {
      vec3 r = reflect(-eye, n); float f = pow(1. - max(dot(n, eye), 0.), 4.); r.y = m > 6. ? r.y + .22 : r.y;
      vec3 seen = r.y < 0. ? vec3(.62, .43, .34) : mix(vec3(.30, .36, .36), heaven(r), smoothstep(.02, .13 + .05 * noise(vec2(r.x * 30., 1.)), r.y));
      o += seen * (shine * (m > 6. ? .55 : .35) + f * shine);
      if (m > 6.) o += vec3(1., .62, .25) * .42 * smoothstep(23.6, 24.5, uWeek);
    }
    o = mix(o, c * 2.2, glow);
    float far = length(vW.xz - uEye.xz) - length(uEye.xz), haze = 1. - smoothstep(16., 92., far);
    color = vec4(o * haze, haze);
  }`
  const FLAT = `#version 300 es
  void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`
  const SUM = `#version 300 es
  precision highp float; uniform sampler2D uPic; out vec4 color; void main() { color = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0); }`
  const SHOW = `#version 300 es
  precision highp float; uniform sampler2D uPic; uniform float uN; out vec4 color;
  void main() { vec4 c = texelFetch(uPic, ivec2(gl_FragCoord.xy), 0) / uN; float a = clamp(c.a, 0., 1.); vec3 o = a > 0. ? c.rgb / a : vec3(0); o = o * (1. + o * .10) / (1. + o * .62) * 1.22; o = pow(clamp(o, 0., 1.), vec3(1. / 2.2)); color = vec4(o * a, a); }`

  function program(v, f) {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s) }
    gl.linkProgram(p)
    const at = {}
    return { use: () => gl.useProgram(p), at: name => at[name] ??= gl.getUniformLocation(p, name) }
  }
  const main = program(V, F), shade = program(SHADOW_V, SHADOW_F), sum = program(FLAT, SUM), show = program(FLAT, SHOW)

  /* a box and a ball, drawn many times */
  function shape(data) {
    const vao = gl.createVertexArray(), many = gl.createBuffer(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12) }
    gl.bindBuffer(gl.ARRAY_BUFFER, many)
    let off = 0
    ;[3, 3, 4, 4, 4].forEach((size, i) => { gl.enableVertexAttribArray(i + 2); gl.vertexAttribPointer(i + 2, size, gl.FLOAT, false, 72, off); gl.vertexAttribDivisor(i + 2, 1); off += size * 4 })
    const it = { count: 0, fill(list) { gl.bindBuffer(gl.ARRAY_BUFFER, many); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW); it.count = list.length / 18 }, draw() { gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, data.length / 6, it.count) } }
    return it
  }
  const cube = [], globe = []
  for (const axis of [0, 1, 2]) for (const side of [-1, 1]) {
    const n = [0, 0, 0]; n[axis] = side
    for (const [a, b] of side > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) { const v = [0, 0, 0]; v[axis] = side; v[(axis + 1) % 3] = a; v[(axis + 2) % 3] = b; cube.push(...v, ...n) }
  }
  const spot = (i, j) => { const t = i / 14 * Math.PI, f = j / 20 * Math.PI * 2; return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)] }
  for (let i = 0; i < 14; i++) for (let j = 0; j < 20; j++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const v = spot(i + a, j + b); globe.push(...v, ...v) }
  const boxes = shape(cube), balls = shape(globe)

  function shadowMap(size) {
    const tex = gl.createTexture(), fb = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE])
    return { tex, fb, size }
  }
  const sunMap = shadowMap(2048), skyMap = shadowMap(2048)
  const clay = gl.createTexture()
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
  function look(eye, z) { const x = unit(cross(Math.abs(z[1]) > .99 ? [0, 0, 1] : [0, 1, 0], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]) }
  const rayView = d => times(new Float32Array([1 / 46, 0, 0, 0, 0, 1 / 46, 0, 0, 0, 0, -1 / 90, 0, 0, 0, 0, 1]), look([0, 5, 2], d))   // everything within 46 feet of the house
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }

  let view, n = 0, wide = 0, high = 0
  /* v: { w, h (dots), x, y (where the house stands), scale (dots per foot), yaw, pitch, week, lift [roof, front, back], paint [r,g,b] } */
  function set(v) {
    if (v.w !== wide || v.h !== high) { wide = canvas.width = v.w; high = canvas.height = v.h; pic?.drop(); total?.drop(); pic = target(wide, high, true); total = target(wide, high) }
    const far = 120, back = [Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch)], aim = [0, 5, 0]
    view = { ...v, back, eye: aim.map((a, i) => a + back[i] * far), f: v.scale * far }
    view.look = look(view.eye, back)
    n = 0
  }
  const lens = (jx, jy) => { const { w, h, f, x, y } = view, near = 20, far = 900; return new Float32Array([2 * f / w, 0, 0, 0, 0, 2 * f / h, 0, 0, 1 - 2 * (x + jx) / w, 2 * (y + jy) / h - 1, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]) }
  function project([x, y, z]) { const m = view.look, X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = -(m[2] * x + m[6] * y + m[10] * z + m[14]); return [view.x + view.f * X / Z, view.y - view.f * Y / Z, Z] }

  function depthPass(map, m) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, map.fb); gl.viewport(0, 0, map.size, map.size); gl.clear(gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(shade.at('uView'), false, m); boxes.draw(); balls.draw()
  }
  function pass() {
    const i = n + 1
    // the sun stands over the viewer's left shoulder, a little spread out; the sky is one direction at a time
    const a = view.yaw - .86 + (halton(i, 2) - .5) * .05, e = .74 + (halton(i, 3) - .5) * .05, sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
    const up = .06 + .94 * halton(i, 5), ring = halton(i, 7) * Math.PI * 2, r = Math.sqrt(1 - up * up), sky = [Math.cos(ring) * r, up, Math.sin(ring) * r]
    const sunView = rayView(sun), skyView = rayView(sky)
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND)
    shade.use(); gl.uniform1f(shade.at('uWeek'), view.week); gl.uniform3fv(shade.at('uLift'), view.lift)
    depthPass(sunMap, sunView); depthPass(skyMap, skyView)
    gl.bindFramebuffer(gl.FRAMEBUFFER, pic.fb); gl.viewport(0, 0, wide, high); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    main.use()
    gl.uniformMatrix4fv(main.at('uView'), false, times(lens(halton(i, 2) - .5, halton(i, 3) - .5), view.look)); gl.uniform1f(main.at('uWeek'), view.week); gl.uniform3fv(main.at('uLift'), view.lift); gl.uniform3fv(main.at('uPaint'), view.paint)
    gl.uniform3fv(main.at('uEye'), view.eye); gl.uniform3fv(main.at('uSun'), sun); gl.uniform3fv(main.at('uSky'), sky); gl.uniformMatrix4fv(main.at('uSunView'), false, sunView); gl.uniformMatrix4fv(main.at('uSkyView'), false, skyView)
    ;[[sunMap.tex, 'uSunMap'], [skyMap.tex, 'uSkyMap'], [clay, 'uClay']].forEach(([t, name], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(main.at(name), k) })
    boxes.draw(); balls.draw()
    gl.bindFramebuffer(gl.FRAMEBUFFER, total.fb); if (!n) gl.clear(gl.COLOR_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); sum.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pic.tex); gl.uniform1i(sum.at('uPic'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3)
    n++
  }
  function draw(passes, onto) {
    for (let i = 0; i < passes; i++) pass()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, wide, high); gl.disable(gl.BLEND); show.use(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, total.tex); gl.uniform1i(show.at('uPic'), 0); gl.uniform1f(show.at('uN'), n); gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (onto) { if (onto.width !== wide || onto.height !== high) { onto.width = wide; onto.height = high } const g = onto.getContext('2d'); g.clearRect(0, 0, wide, high); g.drawImage(canvas, 0, 0) }
    return n
  }
  async function load(src) {
    const img = new Image(); img.src = src; await img.decode()
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, clay); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic'); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8)
  }
  return { set, draw, project, load, fill(box, ball) { boxes.fill(box); balls.fill(ball) } }
}
