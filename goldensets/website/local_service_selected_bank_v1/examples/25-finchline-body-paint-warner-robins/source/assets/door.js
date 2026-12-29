// The door: one flat picture, shaded dot by dot as if it were a curved, painted steel panel facing a parking lot.
// Everything on it is measured in inches from the middle of the scratch.
const PAINT = `#version 300 es
precision highp float;
uniform sampler2D sky;
uniform vec2 size, mid, eye, handle;   // canvas dots, where (0,0) sits, how far you lean, where the handle is
uniform float scale, belt, gap;        // dots per inch, height of the window line, where the door ends
uniform float depth;                   // how deep the scratch goes at its worst, in microns
uniform float from, to, front;         // repair: the look before, the look after, how far the gun has got (0..1)
uniform float summers, matching;       // second picture: years in the sun, how the new paint was mixed
uniform bool pair;
out vec4 dot_;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float crease(float x) { return 4.6 + .045 * x - .0007 * x * x; }

// How the panel leans, as a slope. Above the crease it faces the sky, below it the ground.
vec2 lean(vec2 p) {
  float d = p.y - crease(p.x);
  float below = -.12 + .262 * smoothstep(-.2, 3.0, -d) - .030 * max(-d - 3.0, 0.);
  float above = .16 + .020 * d;
  return vec2(p.x * .0052, mix(below, above, smoothstep(-.10, .34, d)));
}

float cup(vec2 q) {
  q /= vec2(3.3, 1.5); q.y += .12;
  float d = pow(pow(abs(q.x), 3.4) + pow(abs(q.y), 3.4), 1. / 3.4);
  return -.55 * (1. - smoothstep(.45, 1.02, d));
}

// What the panel sees in a given direction. blur 0 is a mirror, 6 is fog.
vec3 see(vec3 r, float blur) {
  float up = degrees(asin(clamp(r.y, -1., 1.))), side = degrees(atan(r.x, r.z));
  float v = up > 0. ? .615 - up / 50. * .615 : .615 - up / 34. * .385;
  vec3 c = textureLod(sky, vec2(.47 + side / 150., clamp(v, .01, .99)), blur).rgb;
  c = pow(c, vec3(2.2));
  return mix(vec3(dot(c, vec3(.25, .6, .15))), c, .72) * 2.4;
}

// The scratch: how far off it we are, and how deep it is here in microns.
vec2 scratch(vec2 p) {
  float s = (p.x + 6.4) / 12.2;
  float line = -1.45 + .25 * p.x - .012 * p.x * p.x + .07 * sin(p.x * .8) + .022 * (noise(vec2(p.x * 4., 1.)) - .5);
  float worst = pow(max(sin(3.1416 * clamp(pow(max(s, 0.), .85), 0., 1.)), 0.), .55) * (.86 + .14 * noise(vec2(p.x * 1.7, 3.)));
  return vec2((p.y - line) * .965, s > 0. && s < 1. ? depth * worst : 0.);
}

const vec3 GREEN = vec3(.003, .046, .024);

struct Coat { vec3 paint; float gloss, rough; vec2 slope; };
// The door at each stage. 0 as found, 1 sanded, 2 primed, 3 colored, 4 clear on top.
Coat coat(float stage, Coat found, Coat hurt, vec2 p, float near) {
  if (stage < .5) return hurt;
  if (stage > 3.5) return found;
  if (stage > 2.5) return Coat(GREEN * 1.55 + vec3(.012, .020, .017), .07, 5., found.slope);
  float grit = .86 + .14 * (noise(p * vec2(9., 60.)) + noise(p * vec2(60., 9.)));
  vec3 a = mix(found.paint, vec3(.035, .10, .075), .7) * grit;
  float rim = near + (noise(p * 1.3) - .5) * .5, bite = depth / 125.;
  if (stage < 1.5) {
    // sanded back in rings, each layer showing at the edge of the next
    a = mix(a, vec3(.05, .19, .14), smoothstep(2.6, 2.2, rim));
    a = mix(a, vec3(.33, .34, .33) * grit, smoothstep(1.6, 1.3, rim));
    a = mix(a, vec3(.50, .51, .52) * grit, smoothstep(.62 * bite, .62 * bite - .3, rim) * step(.7, bite));
  } else a = mix(a, vec3(.30, .31, .31), smoothstep(3.5, 2.6, rim));
  return Coat(a, .10, 5., found.slope);
}

void main() {
  vec2 p = (vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - mid) / scale;
  p.y = -p.y;
  float px = 1. / scale;
  vec3 at = vec3(p, 0), from_ = vec3(eye.x, 7. + eye.y, 58.), v = normalize(at - from_);
  vec3 c;

  if (p.y > belt && !pair) {
    // the window: dark glass that faces the sky a little
    vec3 n = normalize(vec3(p.x * .004, .30, 1.));
    c = see(reflect(v, n), 1.5) * vec3(.030, .036, .038) + vec3(.0035, .0045, .005);
    c = mix(c, vec3(.004), smoothstep(belt + 1.3, belt + .4, p.y) * .8);
    float seal = smoothstep(belt + .52 + px, belt + .52 - px, p.y);
    c = mix(c, vec3(.0025) + .03 * smoothstep(.12, .0, abs(p.y - belt - .34)), seal);
  } else {
    vec2 slope = lean(p);
    // orange peel: sprayed paint is never quite flat
    slope += (vec2(noise(p * 5.), noise(p * 5. + 40.)) - .5) * .0026;
    float sun = summers * .045, gloss = 1., rough = 0., shadow = 1.;
    vec3 paint = GREEN;
    float flake = pow(hash(floor(p * scale * .8)), 14.);

    // the edge of the door
    float g = p.x - gap, edge = abs(g);
    slope.x += sign(g) * -.9 * exp(-edge * 7.);
    float crack = smoothstep(.10 + px, .10 - px, edge);

    if (pair) {
      // left: a fender that has stood outside. right: the door we just painted.
      vec3 old = mix(GREEN, vec3(.052, .118, .086), clamp(sun, 0., .75));
      vec3 fresh = matching < .5 ? GREEN : mix(old, GREEN, .24);
      paint = g > 0. ? fresh : matching > 1.5 ? mix(old, fresh, smoothstep(-20., 0., g)) : old;   // blended: no line at the gap
      gloss = g < 0. ? 1. - sun * .35 : 1.;
      rough = g < 0. ? sun * 1.6 : 0.;
    } else {
      // handle: a scooped cup with a bar across it
      vec2 q = p - handle; float e = .06;
      vec2 dent = vec2(cup(q + vec2(e, 0)) - cup(q - vec2(e, 0)), cup(q + vec2(0, e)) - cup(q - vec2(0, e))) / (2. * e);
      slope -= dent * .8;
      vec2 b = q - vec2(clamp(q.x, -3.7, 3.7), .42 - .010 * q.x * q.x);
      float bar = length(b * vec2(1., .92)), inCup = -cup(q);
      vec2 u = q - vec2(clamp(q.x, -3.7, 3.7), -.36 - .010 * q.x * q.x);
      shadow = 1. - inCup * .75 * smoothstep(1.35, .2, length(u));
      if (bar < .56) { slope = b / .56 * vec2(.8, 1.15) + vec2(q.x * .012, .10); shadow = 1.; }
      shadow *= 1. - .6 * smoothstep(.2, 0., abs(bar - .60)) * step(.56, bar) * step(.05, inCup);
      float lock = length(q - vec2(5.3, .1));
      if (lock < .42) { slope = (q - vec2(5.3, .1)) * .5; paint = vec3(.35); if (abs(q.x - 5.3) < .05 && abs(q.y - .1) < .22) shadow = .05; }

      // the scratch and everything that gets done about it
      vec2 sc = scratch(p);
      float wide = mix(.018, .058, clamp(depth / 125., 0., 1.)) * (.25 + .75 * sc.y / max(depth, 1.)) + px * .22;
      float across = clamp(abs(sc.x) / wide, 0., 1.), cut = sc.y * (1. - pow(across, 1.8));
      float inside = sc.y > 0. ? smoothstep(wide + px, wide - px, abs(sc.x)) : 0.;
      vec3 bare = cut < 45. ? mix(paint, vec3(.26, .34, .30), .55) : cut < 63. ? vec3(.055, .20, .145) : cut < 110. ? vec3(.36, .37, .36) : vec3(.62, .63, .64);
      // two hairlines beside it, only ever in the clear
      float hair = max(smoothstep(px * 1.3, 0., abs(sc.x - .21 - .02 * p.x)) * step(-4.2, p.x) * step(p.x, 2.6), smoothstep(px * 1.3, 0., abs(sc.x + .16 - .012 * p.x)) * step(-1., p.x) * step(p.x, 4.4)) * step(1., depth);
      vec2 torn = vec2(-.27, 1.) * sign(sc.x) * across * .9;

      float near = length(vec2(max(abs(p.x + .3) - 5., 0.), sc.x)) ;                       // inches from the damage
      float done = step(.999, front), high = 1. - (p.y + 7.5) / (belt + 7.5), reach = size.x / scale * .5 + 3.;
      for (float k = 0.; k < 5. && front > .001; k++) {
        // the gun goes side to side down the door, each pass lapping over the last
        float way = mod(k, 2.) < .5 ? p.x : -p.x, now = clamp(front * 5. - k, 0., 1.);
        float wet = smoothstep(.95, .25, abs(high * 5. - k - .5)) * smoothstep(-2., 2., mix(-reach, reach, now) - way);
        done = 1. - (1. - done) * (1. - wet);
      }

      Coat found = Coat(paint, gloss, rough, slope);
      Coat hurt = Coat(mix(paint, bare, inside), mix(gloss, cut > 110. ? 6. : .5, inside), mix(rough, 4., inside), slope + torn * inside);
      hurt.paint = mix(hurt.paint, vec3(.12, .17, .15), hair * .5 * (1. - inside));
      Coat a = coat(from, found, hurt, p, near), b_ = coat(to, found, hurt, p, near);
      paint = mix(a.paint, b_.paint, done); gloss = mix(a.gloss, b_.gloss, done); rough = mix(a.rough, b_.rough, done); slope = mix(a.slope, b_.slope, done);
      shadow *= 1. - .35 * smoothstep(1.2, 0., belt - p.y);
    }

    vec3 n = normalize(vec3(slope, 1.));
    vec3 r = reflect(v, n);
    float face = clamp(dot(-v, n), 0., 1.), fresnel = .060 + .94 * pow(1. - face, 5.);
    vec3 soft = see(normalize(n + vec3(0, .55, 0)), 7.);
    c = paint * (soft * .30 + .05);
    c += paint * see(r, 5.) * (.42 + flake * 1.5) * mix(1., .5, step(1., rough)) ;        // the metal in the color
    c += see(r, rough + 1.1) * fresnel * gloss * 1.55;
    c *= shadow;
    c = mix(c, vec3(.0015), crack);
  }
  c = 1. - exp(-c * 2.1);
  dot_ = vec4(pow(c, vec3(1. / 2.2)), 1.);
}`

function openDoor() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [kind, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 p = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1.; gl_Position = vec4(p, 0, 1); }'], [gl.FRAGMENT_SHADER, PAINT]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader))
  }
  gl.linkProgram(program); gl.useProgram(program)
  const at = {}
  const set = (name, ...v) => { at[name] ??= gl.getUniformLocation(program, name); gl[`uniform${v.length}f`](at[name], ...v) }
  let ready = false
  return {
    async load() {
      const picture = new Image()
      picture.src = SKY
      await picture.decode()
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      ready = true
    },
    // Paint one picture and copy it onto a visible canvas.
    draw(onto, options) {
      if (!ready) return
      const w = onto.width, h = onto.height
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h)
      set('size', w, h)
      for (const [name, v] of Object.entries(options)) {
        if (name === 'pair') { at.pair ??= gl.getUniformLocation(program, 'pair'); gl.uniform1i(at.pair, v ? 1 : 0) }
        else set(name, ...[v].flat())
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      onto.getContext('2d').drawImage(canvas, 0, 0)
    }
  }
}
