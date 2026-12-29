'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const behavior = () => (still.matches ? 'auto' : 'smooth');

/* what the tech says */

// lines: just poured, a few minutes, ten minutes on (only for what a glass can show)
const SYMPTOMS = {
	milky: { lines: ['Milky. Set it down and watch the bottom.', 'Clearing from the bottom up. That’s air leaving.', 'Milky that clears is nearly always just air.'],
		detail: 'It usually starts down the well. If the tap spits or hisses too, open a window, keep flames away and call us. It can be gas. Only a lab can tell you it’s safe to drink.',
		name: 'milky water', tag: 'Usually not urgent', tell: 'Does it clear after standing? When did it start?',
		parts: { pump: ['How far the water drops while the pump runs, and whether the drop pipe is letting air in.', 'Run the cold and the hot separately. If only the hot is milky, look at the water heater, not the well.'] } },
	cloudy: { lines: ['Cloudy. Give it a few minutes.', 'Not clearing much yet.', 'Still cloudy after ten minutes is something fine in the water. Get it tested.'],
		detail: 'Could be silt, or water getting in from above. If it turned after heavy rain or flooding, don’t drink it until a lab says so.',
		name: 'water that stays cloudy', tag: 'Get it tested', tell: 'When did it start? Any rain or digging before it?',
		parts: { wellhead: ['The cap, the seal and the ground around the casing. Then a sample goes to a lab.', 'Walk out and look for a cracked cap, ruts or puddles near it.'] } },
	gritty: { lines: ['Grit. Let it sit and see where it goes.', 'It’s dropping. Heavy bits first.', 'Grit on the bottom is sediment. Start at the filter.'],
		detail: 'It can start in the filter or down the well.',
		name: 'grit in the water', tag: 'Usually planned', tell: 'Does it settle out? When did it start?',
		parts: { filter: ['The filter housing and what is caught in it.', 'When was the cartridge last changed? Is it brown and packed?'],
			pump: ['How close the pump sits to the bottom, and how the water level holds up.', 'Did it start after heavy use, like filling a pool or watering all day?'] } },
	orange: { lines: ['Looks clear at the tap. Keep watching.', 'It’s turning. That’s iron meeting the air.', 'Clear, then orange, is iron. Measure it before you buy a filter.'],
		detail: 'Mostly it stains sinks and laundry and tastes like pennies. Orange straight from the tap can be rust in a tank or pipe, so tell us that. Only a lab can tell you it’s safe to drink.',
		name: 'orange water', tag: 'Usually planned', tell: 'Orange from the tap, or only after standing?',
		parts: { rock: ['Iron comes out of the rock. We measure how much before we pick a treatment.', 'Watch a white bucket of cold water for half an hour. Look for orange slime in the toilet tank.'],
			filter: ['Any softener or iron filter you have, and how old its media is.', 'Find the date of the last service or salt fill.'] } },
	black: { lines: ['Black specks. Let them settle.', 'Settling. Save one for later.', 'Black specks are usually rubber, filter carbon or manganese.'],
		detail: 'Rubber and carbon come from your own equipment. Manganese comes out of the ground.',
		name: 'black specks', tag: 'Usually planned', tell: 'At every tap, hot and cold?',
		parts: { tank: ['The tank bladder, supply hoses and gaskets, for rubber breaking down.', 'Rub a speck on white paper. A greasy black smear points to rubber.'],
			filter: ['Any carbon media, and a sample tested for manganese.', 'Hard little grains after a new cartridge are often carbon.'] } },
	clear: { lines: ['Looks fine so far.', 'Still clear.', 'Clear and stays clear. Only a lab can tell you it’s safe to drink.'],
		detail: 'Test a private well once a year for bacteria and nitrates, even when it looks and smells fine.',
		name: 'clear water', tag: 'Yearly check', tell: 'What made you look?',
		parts: { wellhead: ['The cap and the seal, which is where trouble gets in.', 'Keep the ground around the cap clear and draining away from it.'] } },
	nothing: { lines: ['Nothing at all is power, the pressure switch or the pump.'],
		detail: 'Reset the well breaker once, no more. No water is urgent, so send us your number.',
		name: 'no water at all', tag: 'Urgent', tell: 'Did it stop all at once? Is a breaker tripped?',
		parts: { breaker: ['Power at the switch and pump, and why a breaker tripped.', 'Reset the well breaker once. If it trips again, leave it off.'],
			tank: ['The pressure switch contacts, the gauge and the tank pressure.', 'Read the gauge by the tank. Zero means no pressure. Leave the switch cover on; it’s live.'],
			pump: ['Whether the pump is drawing current, and the wire down to it.', 'Did it quit all at once, or get weaker first? Tell us which.'] } },
	pressure: { name: 'weak pressure', tag: 'Usually planned', tell: 'Weak everywhere, or at one fixture?',
		parts: { tank: ['The tank’s air charge and the pressure where the switch cuts in.', 'Run a tap and note the gauge’s high and low.'],
			filter: ['A loaded filter starves the house. We check the pressure lost across it.', 'Unscrew the screen on a slow faucet and look.'],
			pump: ['Whether the pump still makes its pressure, or has worn.', 'Did it fade over months or drop in a day?'] } },
	cycling: { name: 'a clicking pump', tag: 'Address soon', tell: 'How often does it start? Is a tap running?',
		parts: { tank: ['Tank pre-charge, how long it takes to draw down, and the switch contacts.', 'With every tap shut, count how often the pump starts. It should stay off.'],
			line: ['Whether the check valve and line hold pressure between cycles.', 'Look for wet ground between well and house, and listen for a running toilet.'] } },
	smell: { name: 'an odd smell or taste', tag: 'Usually planned', tell: 'At every tap? Any digging or work nearby?',
		parts: { wellhead: ['The seal, and anything disturbed near it.', 'Is it at every tap? Rotten eggs from the hot side only is often the water heater.'],
			filter: ['How old the filter and treatment media are.', 'Note the date of the last cartridge change.'] } },
	filter: { name: 'a new filter', tag: 'Planned project', tell: 'What should it remove? What’s installed now?',
		parts: { filter: ['Your water, flow, space and goal, before we name equipment.', 'Bring any water test you have. If you have none, we start with what’s installed.'] } },
};

const MARKS = [0, 1, 3, 10, 30, 60];
const minutesAt = pos => { const i = Math.min(4, Math.floor(pos / 200)); return mix(MARKS[i], MARKS[i + 1], pos / 200 - i); };
const timeWords = m => (m < 0.4 ? 'just now' : m > 59.5 ? '1 hour' : `${Math.max(1, Math.round(m))} min`);

const state = { look: 'milky', stays: false, other: null, poured: false };
const glassKey = () => (state.look === 'milky' && state.stays ? 'cloudy' : state.look);
const symptom = () => state.other || glassKey();

/* the glass */

const stage = $('.stage');
const canvas = $('#scene');
const time = $('#time');
const fillButton = $('#fill');
const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true });
const pour = { level: 0, running: false, draining: false, minutes: 0, live: 0, creep: 0, spin: 0, turn: 0, drips: 0, heldAt: 0 };
let geo = null;
let frameId = 0;
let lastStamp = 0;
let onScreen = true;
let touched = false;

const HEADER = `#version 300 es
precision highp float;
uniform vec2 res; uniform float dpr;
uniform vec4 glass, shape;`;

const ROOM = `${HEADER}
uniform sampler2D photo; uniform vec3 place, haze; uniform vec3 spout;
uniform float level, milk, front, iron, cloud, clock;
out vec4 o;
vec3 room(vec2 q) {
	vec2 uv = (q - place.xy) / (place.z * vec2(1280., 720.));
	return mix(texture(photo, uv).rgb, vec3(.24, .25, .2), smoothstep(.995, 1.05, uv.y));
}
// shadow on the granite, and the bright spot the glass throws into it
vec3 counter(vec2 p, vec3 c) {
	float r = shape.x;
	vec2 q = p - glass.xy;
	c *= 1. - .2 * smoothstep(1.2, .3, length((q - vec2(r * .5, r * .2)) / vec2(r * 1.6, r * .38)));
	c *= 1. - .25 * smoothstep(1.25, .92, length(q / vec2(r * 1.04, r * shape.z * 1.15)));
	float spot = smoothstep(1.1, 0., length((q - vec2(r * .4, r * .3)) / vec2(r * .74, r * .09)));
	vec3 tint = mix(vec3(1., .93, .76), vec3(1., .62, .26), iron);
	return c + tint * spot * (.14 + .24 * step(.05, level)) * (1. - .6 * milk - .8 * cloud);
}
vec3 water(vec3 c, float up, float chord) {
	c = mix(c, vec3(dot(c, vec3(.3, .6, .1))), .3) * mix(vec3(1.), vec3(.86, .955, 1.), chord);
	float fill = max(milk * smoothstep(front - .05, front + .17, up), cloud);
	float grain = fract(sin(dot(floor(gl_FragCoord.xy / 2.), vec2(12.99, 78.23))) * 43758.5453);
	c = mix(c, haze * (.82 + .15 * sqrt(chord) + .05 * grain), fill * (.76 + .22 * sqrt(chord)));
	float rust = clamp(iron * (.72 + .5 * up), 0., 1.);
	return mix(c, c * vec3(.95, .6, .22) + vec3(.13, .045, 0.), rust * (.45 + .55 * chord));
}
float band(float x, float at, float w) { return smoothstep(w, w * .35, abs(x - at)); }
	float ringDistance(vec2 e, vec2 r) { float l = max(length(e), .001); return (l - 1.) / length(e / r / l); }
void main() {
	vec2 p = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr;
	float cx = glass.x, yb = glass.y, H = glass.z, Rt = glass.w, Rb = shape.x, kt = shape.y, kb = shape.z, wall = shape.w;
	float yt = yb - H, dx = p.x - cx, foot = .11;
	float line = mix(foot, .84, level), surfaceY = yb - line * H;
	vec3 col = counter(p, room(p));

	float sideF = clamp((yb - p.y) / H, 0., 1.);
	float half_ = mix(Rb, Rt, sideF);
	float side = half_ - abs(dx);
	float top = p.y - (yt - kt * Rt * sqrt(max(0., 1. - dx * dx / (Rt * Rt))));
	float bottom = yb + kb * Rb * sqrt(max(0., 1. - dx * dx / (Rb * Rb))) - p.y;
	float inside = clamp(min(side, min(top, bottom)) + .5, 0., 1.);
	float frontRim = 0.;

	if (inside > 0.) {
		// height on the front wall that this pixel looks through
		float f = (yb - p.y) / H, R = Rb, u = 0.;
		for (int i = 0; i < 3; i++) {
			float h = clamp(f, 0., 1.), k = mix(kb, kt, h);
			R = mix(Rb, Rt, h); u = clamp(dx / R, -1., 1.);
			f = (yb - p.y + k * R * sqrt(1. - u * u)) / H;
		}
		float ub = dx / (R - wall);
		float sr = mix(Rb, Rt, line) - wall, sk = mix(kb, kt, line) * sr;
		vec2 se = vec2(dx / sr, (p.y - surfaceY) / sk);
		vec3 g;
		if (f < foot) {
			g = room(vec2(cx - dx * .7, yb - H * .05 - (p.y - yb) * 1.3)) * vec3(.9, .965, .975);
			if (level > .01) g = mix(g, water(g, .02, .8), .75);
			g = mix(g, vec3(1.), smoothstep(.016, 0., abs(f - foot * .9)) * (.85 - .5 * u * u));
			g += .2 * smoothstep(.028, 0., abs(f - .028)) * (.6 + .4 * sin(u * 8.));
			g *= 1. - .38 * smoothstep(.7, 1., abs(u));
		} else if (level > .005 && f <= line) {
			// a glass of water is a lens: the window behind it turns round
			float w = clamp(ub, -.985, .985);
			float bend = clamp(tan(2. * (asin(w) - asin(w / 1.333))), -4., 4.) * (R - wall) * 2.4;
			float x = cx + w * (R - wall), y = p.y + (p.y - (yb - .46 * H)) * .14;
			g = vec3(room(vec2(x - bend * .965, y)).r, room(vec2(x - bend, y)).g, room(vec2(x - bend * 1.04, y)).b);
			float chord = sqrt(1. - w * w);
			g = water(g, clamp((f - foot) / max(line - foot, .001), 0., 1.), chord);
			g *= 1. - .5 * smoothstep(.83, 1., abs(ub));
			g += .2 * smoothstep(.035, 0., abs(abs(ub) - .925));
		} else {
			g = room(p - vec2(sign(u) * pow(abs(u), 7.) * R * .55, 0.));
			g = mix(g, vec3(.9, .95, .98), .06) * (1. - .17 * pow(abs(u), 5.));
		}
		if (level > .005) {
			if (length(se) < 1. && f > line) {
				vec3 under = water(room(vec2(cx - dx * .5, p.y + H * .2)), 1., .9);
				g = mix(under, vec3(.94, .975, 1.), .34);
			}
			float d = ringDistance(se, vec2(sr, sk)), near = step(surfaceY, p.y);
			g = mix(g, vec3(1.), smoothstep(2.4, 0., abs(d + 1.)) * (.5 + .45 * near));
			g = mix(g, vec3(.33, .47, .56), smoothstep(2., 0., abs(d - 1.8)) * .45 * near);
		}
		float edge = abs(dx) / half_;
		g = mix(g, vec3(.33, .45, .53), smoothstep(.955, 1., edge) * .68);
		g += .22 * smoothstep(.016, 0., abs(edge - .945));
		g = mix(g, vec3(.34, .46, .54), smoothstep(2., 0., bottom - 1.) * .55);
		float tall = smoothstep(.13, .24, f) * smoothstep(.95, .84, f);
		g = mix(g, vec3(1.), band(u, -.72, .09) * tall * (.34 + .3 * f) * (1. - .85 * band(f, .57, .02))
			+ band(u, -.55, .022) * tall * .28 + band(u, .78, .035) * tall * .42);
		col = mix(col, g, inside);
	}

	// the rim
	vec2 re = vec2(dx / Rt, (p.y - yt) / (kt * Rt));
	if (length(re) < 1.1) {
		float d = ringDistance(re, vec2(Rt, kt * Rt));
		float lit = .7 + .3 * sin(atan(re.y, re.x) * 2. + .7);
		float dark = smoothstep(1.5, 0., abs(d + .2)) * .72, bright = smoothstep(2.8, .7, abs(d + 3.)) * lit;
		col = mix(mix(col, vec3(.36, .49, .57), dark), vec3(1.), bright);
		col = mix(col, vec3(.55, .69, .78), smoothstep(1.3, 0., abs(d + 6.2)) * .5);
		frontRim = bright * step(yt, p.y);
	}

	if (spout.z > 0.) {
		float end = level > .005 ? surfaceY : yb - foot * H;
		float y = p.y - spout.y;
		float d = p.x - spout.x - sin(y * .11 - clock * 21.) * 1.3 * clamp(y / 110., 0., 1.);
		float w = (6. - 1.8 * clamp(y / 260., 0., 1.)) * spout.z;
		if (y > 0. && p.y < end && abs(d) < w + 1.) {
			vec3 s = mix(room(p - vec2(d * 5., 0.)), vec3(.9, .96, 1.), .25 + .5 * milk + .5 * cloud);
			s = mix(s, vec3(.36, .52, .63), smoothstep(w * .4, w, abs(d)) * .7);
			s += .4 * smoothstep(1.7, 0., abs(d + w * .38));
			col = mix(col, s, clamp(w - abs(d) + .5, 0., 1.) * .94);
		}
		if (level > .005) {
			float foam = smoothstep(30., 5., length((p - vec2(spout.x, end + 3.)) * vec2(1., 3.)));
			float n = fract(sin(dot(floor(p * .5) + floor(clock * 22.), vec2(12.99, 78.23))) * 43758.5453);
			col = mix(col, vec3(1.), foam * (.3 + .55 * step(.55, n)) * spout.z);
		}
		col = mix(col, vec3(1.), frontRim);
	}
	o = vec4(col, 1.);
}`;

const BITS = `${HEADER}
in vec4 seed;
uniform float level, minutes, turn;
uniform int kind;
out vec4 tone; out float lump;
void main() {
	float r = sqrt(seed.x) * .96, a = seed.y * 6.2832 + turn * (.45 + seed.w);
	float x = r * cos(a), z = r * sin(a);
	float h = seed.z, size = 2., t = minutes;
	tone = vec4(1.); lump = seed.y * 7.;
	if (kind == 1) {
		float clearTo = .2 * t;
		h = clearTo < 1. ? clearTo + fract(seed.z + (.05 + .45 * seed.w * seed.w) * t) * (1. - clearTo) : 2.;
		size = 1.5 + 3.4 * pow(seed.w, 5.);
		tone.a = .95 * exp(-t / 14.);
	} else if (kind == 2) {
		h -= (.14 + .9 * seed.w * seed.w) * t;
		size = 1.8 + 3.6 * seed.w * seed.w;
		if (h <= .012) h = .006 + .06 * (1. - r * r) * fract(seed.z * 37.);
		float c = fract(seed.y * 13.);
		tone.rgb = c < .4 ? vec3(.66, .5, .29) : c < .75 ? vec3(.4, .27, .15) : vec3(.34, .34, .33);
	} else if (kind == 3) {
		h = max(.02 + .05 * fract(seed.z * 53.), h - max(0., t - 12.) * .012 * seed.w);
		size = 1.6 + 2.8 * seed.w * seed.w;
		tone = vec4(.66, .3, .05, .85 * smoothstep(2. + 24. * fract(seed.z * 7.), 9. + 40. * fract(seed.z * 7.), t));
	} else if (kind == 4) {
		h -= (.02 + .45 * seed.w * seed.w) * t;
		size = 2.4 + 4.4 * seed.w * seed.w;
		if (h <= .014) h = .012 + .03 * fract(seed.z * 29.);
		tone.rgb = seed.y < .8 ? vec3(.07, .09, .1) : vec3(.22, .16, .12);
	} else {
		h = fract(h + .03 * sin(t * .4 + seed.w * 20.));
		size = 1.4 + 2. * seed.w;
		tone = vec4(seed.y < .6 ? vec3(.97, .98, .99) : vec3(.6, .66, .68), .7);
	}
	float f = mix(.11, mix(.11, .84, level), h);
	float R = mix(shape.x, glass.w, f) - shape.w - 3.;
	float k = mix(shape.z, shape.y, f);
	vec2 px = vec2(glass.x + clamp(x * 1.16, -.95, .95) * R, glass.y - f * glass.z + z * k * R);
	tone.rgb = mix(tone.rgb, vec3(.74, .82, .86), max(0., -z) * .3);
	gl_Position = (h > .99 || level < .02) ? vec4(2., 2., 0., 1.) : vec4(px.x / res.x * 2. - 1., 1. - px.y / res.y * 2., 0., 1.);
	gl_PointSize = size * dpr * (1. + .18 * z) * clamp(glass.z / 380., .65, 1.1);
}`;

const BITS_PAINT = `#version 300 es
precision highp float; precision highp int;
uniform int kind;
in vec4 tone; in float lump; out vec4 o;
void main() {
	vec2 q = gl_PointCoord * 2. - 1.;
	float d = length(q);
	if (kind == 1) {
		float rim = smoothstep(.35, .85, d);
		vec3 c = mix(vec3(1.), vec3(.6, .72, .8), rim * .75);
		float a = smoothstep(1., .7, d) * mix(.55, .8, rim) * tone.a;
		o = vec4(c * a, a);
	} else {
		float edge = .8 + .2 * sin(atan(q.y, q.x) * 3. + lump);
		float a = smoothstep(edge, edge - .35, d) * tone.a;
		o = vec4(tone.rgb * a, a);
	}
}`;

const QUAD = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

const programs = {};
function compile(name, vertex, fragment) {
	const program = gl.createProgram();
	for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
		const shader = gl.createShader(kind);
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	programs[name] = program;
}

let seedArray = null;
function buildGlass(image) {
	compile('room', QUAD, ROOM);
	compile('bits', BITS, BITS_PAINT);
	const texture = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
	for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
	let n = 9173;
	const random = () => (n = (n * 16807) % 2147483647) / 2147483647;
	const seeds = new Float32Array(4200 * 4).map(random);
	seedArray = gl.createVertexArray();
	gl.bindVertexArray(seedArray);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
	const slot = gl.getAttribLocation(programs.bits, 'seed');
	gl.enableVertexAttribArray(slot);
	gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 0, 0);
}

// placed from the page layout, so the glass sits between the words at any width
function layout() {
	const box = stage.getBoundingClientRect();
	const at = selector => { const b = $(selector).getBoundingClientRect(); return { left: b.left - box.left, right: b.right - box.left, top: b.top - box.top, bottom: b.bottom - box.top }; };
	const W = box.width, H = box.height, wide = innerWidth >= 900;
	let cx, base, tall;
	if (wide) {
		const left = at('.looks').right, right = at('.verdict').left;
		cx = (left + right) / 2 - 22;
		base = at('.clock').top - 26;
		tall = Math.min(450, base - 200, (right - left) * 0.86);
	} else {
		base = at('.verdict').top - 14;
		tall = clamp(base - at('.intro').bottom - 84, 140, Math.min(300, W * 0.72));
		cx = W * 0.42;
	}
	const rim = tall * 0.29, foot = tall * 0.245, rimK = 0.15, footK = 0.21;
	const bottom = base - foot * footK;
	const scale = Math.max(W / 1280, base / 592);
	const offset = [clamp(cx - 668 * scale, W - 1280 * scale, 0), base - 592 * scale];
	const spout = bottom - tall - rim * rimK - (wide ? Math.max(24, tall * 0.1) : 14);
	geo = { W, H, wide, cx, bottom, tall, rim, foot, rimK, footK, wall: Math.max(3, rim * 0.045), scale, offset, spout,
		riser: cx + rim + (wide ? 58 : 30), deck: offset[1] + 572 * scale };
	const dpr = Math.min(devicePixelRatio || 1, 1.5);
	geo.dpr = dpr;
	canvas.width = Math.round(W * dpr);
	canvas.height = Math.round(H * dpr);
	drawTap();
}

function drawTap() {
	const { cx, spout, riser, deck, wide } = geo;
	const arch = spout - (wide ? 66 : 30);
	const neck = deck - (deck - spout) * 0.4;
	const d = `M${riser} ${neck}V${spout - 8}C${riser} ${arch - 12} ${cx} ${arch - 12} ${cx} ${spout - 8}`;
	$$('#tap path:not(.stem)').forEach(p => p.setAttribute('d', d));
	const set = (selector, values) => Object.entries(values).forEach(([k, v]) => $(selector).setAttribute(k, v));
	set('#tap .shade', { cx: riser + 9, cy: deck + 5, rx: 44, ry: 9 });
	set('#tap .flange', { x: riser - 27, y: deck - 10, width: 54, height: 14, rx: 6 });
	set('#tap .body', { x: riser - 16, y: neck, width: 32, height: deck - neck - 9, rx: 7 });
	set('#tap .collar', { x: riser - 20, y: neck - 5, width: 40, height: 11, rx: 4 });
	set('#tap .nozzle', { x: cx - 12, y: spout - 14, width: 24, height: 16, rx: 3 });
	const button = { x: riser + (wide ? 68 : 52), y: neck - 2 };
	set('#tap .stem', { d: `M${riser + 12} ${neck + 22}L${button.x} ${button.y}` });
	fillButton.style.left = `${button.x}px`;
	fillButton.style.top = `${button.y}px`;
}

function water(t) {
	const key = glassKey();
	const w = { milk: 0, front: -1, iron: 0, cloud: 0, haze: [0.93, 0.95, 0.96], kind: 0, count: 0 };
	if (key === 'milky') Object.assign(w, { milk: Math.exp(-t / 17), front: 0.2 * t - 0.04, haze: [0.99, 1, 1.01], kind: 1, count: 4200 });
	if (key === 'cloudy') Object.assign(w, { cloud: 0.55, kind: 5, count: 900 });
	if (key === 'gritty') Object.assign(w, { cloud: 0.22 * Math.exp(-t / 4) + 0.02, haze: [0.76, 0.67, 0.5], kind: 2, count: 1100 });
	if (key === 'orange') { const iron = 1 - Math.exp(-t / 11); Object.assign(w, { iron, cloud: 0.16 * iron, haze: [0.86, 0.52, 0.2], kind: 3, count: 800 }); }
	if (key === 'black') Object.assign(w, { kind: 4, count: 230 });
	if (key === 'clear') Object.assign(w, { kind: 1, count: 46 });
	return w;
}

function draw() {
	if (!geo || !seedArray) return;
	const { W, H, dpr, cx, bottom, tall, rim, foot, rimK, footK, wall, scale, offset, spout } = geo;
	const t = pour.minutes + pour.live;
	const w = water(t);
	const clock = performance.now() / 1000 % 100;
	const use = (name, settings) => {
		const program = programs[name];
		gl.useProgram(program);
		const all = { res: [W, H], dpr, glass: [cx, bottom, tall, rim], shape: [foot, rimK, footK, wall], ...settings };
		for (const [key, value] of Object.entries(all)) {
			const where = gl.getUniformLocation(program, key);
			if (key === 'kind') gl.uniform1i(where, value);
			else if (value.length) gl[`uniform${value.length}fv`](where, value);
			else gl.uniform1f(where, value);
		}
	};
	gl.viewport(0, 0, canvas.width, canvas.height);
	gl.disable(gl.BLEND);
	const wet = pour.level > 0 ? 1 : 0;
	const cough = pour.drips > 0 && Math.sin(pour.drips * 17) > 0.55 ? 0.4 : 0;
	use('room', { place: [offset[0], offset[1], scale], haze: w.haze, milk: w.milk * wet, front: w.front, iron: w.iron * wet, cloud: w.cloud * wet,
		level: pour.level, clock, spout: [cx, spout, pour.running ? 1 : cough] });
	gl.drawArrays(gl.TRIANGLES, 0, 3);

	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	if (w.count && pour.level > 0.02) {
		use('bits', { level: pour.level, minutes: t, turn: pour.turn, kind: w.kind });
		gl.bindVertexArray(seedArray);
		gl.drawArrays(gl.POINTS, 0, w.count);
	}
}

/* pouring and waiting */

function wake() {
	if (!frameId && onScreen && !document.hidden) frameId = requestAnimationFrame(tick);
}

function tick(stamp) {
	frameId = 0;
	const dt = lastStamp ? Math.min(0.05, (stamp - lastStamp) / 1000) : 0.016;
	lastStamp = stamp;
	let busy = false;
	if (pour.draining) {
		pour.level = Math.max(0, pour.level - dt * 4);
		if (!pour.level) { pour.draining = false; startPour(); }
		busy = true;
	} else if (pour.running) {
		pour.level = Math.min(1, pour.level + dt * 0.62);
		pour.spin = Math.max(pour.spin, 3.2);
		if (pour.level === 1) {
			pour.running = false;
			fillButton.classList.remove('on');
			$('.clock').classList.add('nudge');
			say();
			snapshotSoon();
		}
		busy = true;
	} else if (pour.creep > 0 && pour.level > 0) {
		// bubbles keep rising for a few seconds
		pour.creep -= dt;
		pour.live += dt * 0.022 * clamp(pour.creep / 4, 0, 1);
		busy = true;
	}
	if (pour.spin > 0.03) {
		pour.turn += pour.spin * dt;
		pour.spin *= Math.exp(-dt / 1.3);
		busy = true;
	}
	if (pour.drips > 0) { pour.drips -= dt; busy = true; }
	draw();
	if (busy) wake();
	else { lastStamp = 0; snapshotSoon(); }
}

function setClock(pos) {
	time.value = pos;
	pour.minutes = minutesAt(pos);
	pour.live = 0;
	pour.creep = 0;
	time.style.setProperty('--fill', `${pos / 10}%`);
	say();
}

function startPour() {
	setClock(0);
	if (state.look === 'nothing') {
		pour.level = 0;
		pour.running = false;
		pour.drips = still.matches ? 0 : 1.5;
		fillButton.classList.remove('on');
	} else if (still.matches || !onScreen) {
		// nobody is watching, so it is simply full
		pour.level = 1;
	} else {
		pour.running = true;
		pour.creep = 7;
	}
	state.poured = true;
	say();
	wake();
}

// empty the glass, then draw a new one
function freshGlass() {
	pour.running = false;
	pour.draining = false;
	if (pour.level > 0 && !still.matches && onScreen) pour.draining = true;
	else { pour.level = 0; startPour(); }
	wake();
	snapshotSoon();
}

function pressTap() {
	touched = true;
	pour.heldAt = performance.now();
	fillButton.classList.add('on');
	if (pour.running || pour.draining) return;
	if (state.look === 'nothing' || pour.level >= 0.99 || pour.minutes > 0) freshGlass();
	else startPour();
}

function releaseTap() {
	if (!pour.heldAt) return;
	// a tap fills the glass; a long hold stops when you let go
	if (performance.now() - pour.heldAt > 450 && pour.running) { pour.running = false; say(); }
	pour.heldAt = 0;
	fillButton.classList.remove('on');
}

fillButton.addEventListener('pointerdown', e => { if (e.button === 0) { fillButton.setPointerCapture(e.pointerId); pressTap(); } });
fillButton.addEventListener('pointerup', releaseTap);
fillButton.addEventListener('pointercancel', releaseTap);
fillButton.addEventListener('click', e => { if (e.detail === 0) { pressTap(); pour.heldAt = 0; fillButton.classList.remove('on'); } });

time.addEventListener('input', () => {
	touched = true;
	pour.running = false;
	pour.draining = false;
	if (state.look !== 'nothing') { pour.level = pour.level || 1; state.poured = true; }
	if (!still.matches) pour.spin = Math.max(pour.spin, 0.35);
	setClock(+time.value);
	draw();
	wake();
	snapshotSoon();
});

/* words on the counter */

const verdict = $('#verdict');
const put = (node, text) => { if (node.textContent !== text) node.textContent = text; };

function say() {
	const key = glassKey();
	const words = SYMPTOMS[key];
	const nothing = key === 'nothing';
	const stageNo = nothing ? 0 : pour.minutes < 0.8 ? 0 : pour.minutes < 8 ? 1 : 2;
	const late = nothing || stageNo === 2;
	put(verdict, state.poured ? words.lines[stageNo] : 'Fill the glass and see.');
	put($('#detail'), late ? words.detail : stageNo ? 'Keep going to ten minutes.' : 'Now drag the clock. What the water does next is the clue.');
	const stays = $('#stays');
	stays.hidden = !(state.look === 'milky' && stageNo === 2);
	put(stays, state.stays ? 'Mine did clear' : 'Mine’s still cloudy');
	const tag = $('#tag');
	put(tag, late ? words.tag : '');
	tag.hidden = !late;
	tag.classList.toggle('urgent', nothing);
	time.disabled = nothing;
	put($('#time-out'), nothing ? 'no water' : timeWords(pour.minutes));
	time.setAttribute('aria-valuetext', timeWords(pour.minutes));
	canvas.setAttribute('aria-label', `A glass on a kitchen counter. ${state.poured ? words.lines[stageNo] : 'It is empty.'}`);
	put($('#sat'), nothing ? 'Nothing to stand' : `Stood: ${timeWords(pour.minutes)}`);
}

$$('.looks input').forEach(input => input.addEventListener('click', () => {
	touched = true;
	choose(input.value);
}));

$('#stays').addEventListener('click', () => {
	state.stays = !state.stays;
	state.other = null;
	spread();
	say();
	draw();
	snapshotSoon();
});

// one choice, carried to the glass, the well, the ticket and the record
function choose(key) {
	const isGlass = !!SYMPTOMS[key].lines;
	if (isGlass) {
		const look = key === 'cloudy' ? 'milky' : key;
		const changed = look !== state.look;
		state.other = null;
		state.stays = key === 'cloudy';
		state.look = look;
		$(`.looks input[value="${look}"]`).checked = true;
		if (changed || !state.poured) freshGlass();
		else { say(); draw(); snapshotSoon(); }
	} else {
		// these still have water to look at
		if (state.look === 'nothing') choose('clear');
		state.other = key;
	}
	spread();
}

function spread() {
	const key = symptom();
	const info = SYMPTOMS[key];
	put($('#said'), info.name);
	$$('.others button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.other === key)));
	put($('#tag-saw'), capital(info.name));
	$('#f-look').value = key;
	$('#f-notes').placeholder = info.tell;
	$(`.water input[value="${key === 'nothing' ? 'no' : 'yes'}"]`).checked = true;
	urgency();
	$$('.stops li').forEach(li => {
		const check = info.parts[li.dataset.part];
		li.classList.toggle('lit', !!check);
		li.querySelector('.check')?.remove();
		li.querySelector('.what').hidden = !!check;
		if (!check) return;
		const block = document.createElement('div');
		block.className = 'check';
		block.innerHTML = `<p><b>We check</b>${check[0]}</p><p><b>You can check</b>${check[1]}</p>`;
		li.append(block);
	});
	drawWell();
}

$$('.others button').forEach(b => b.addEventListener('click', () => {
	choose(b.getAttribute('aria-pressed') === 'true' ? glassKey() : b.dataset.other);
}));

/* down the well */

const shaft = $('.shaft');
const ground = $('#ground');

function drawWell() {
	const W = shaft.clientWidth, H = shaft.clientHeight;
	const list = $('.stops');
	const narrow = innerWidth < 900;
	const left = narrow ? 0 : parseFloat(getComputedStyle(shaft).paddingLeft);
	const edge = list.offsetLeft - (narrow ? 4 : 18);
	const dw = edge - left;
	const li = name => $(`.stops li[data-part="${name}"]`);
	const mid = name => li(name).offsetTop + Math.min(li(name).offsetHeight / 2, 90);
	const y = { filter: mid('filter'), tank: mid('tank'), breaker: mid('breaker'), line: mid('line'), rock: mid('rock'), pump: mid('pump') };
	const yG = (li('breaker').offsetTop + li('breaker').offsetHeight + li('wellhead').offsetTop) / 2;
	const bottom = H - 70;
	const k = narrow ? 0.56 : 1; // size of the drawn parts
	const cw = narrow ? 30 : 76; // casing width
	const xc = left + dw * (narrow ? 0.56 : 0.2); // casing
	const xr = left + dw * (narrow ? 0.76 : 0.85); // riser in the house
	const xt = left + dw * (narrow ? 0.4 : 0.68); // tank
	const xb = left + dw * (narrow ? 0.42 : 0.43); // breaker panel
	const key = symptom();
	const lit = SYMPTOMS[key].parts;
	let n = 41;
	const rand = () => (n = (n * 16807) % 2147483647) / 2147483647;
	const out = [];
	const add = (...s) => out.push(...s);
	const rect = (x, yy, w, h, fill, rx = 0, extra = '') => `<rect x="${x}" y="${yy}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
	const path = (d, stroke, width, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
	const text = (x, yy, words, fill, size, anchor = 'start') => `<text x="${x}" y="${yy}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${words}</text>`;

	const shade = (id, stops, down = 0) => `<linearGradient id="${id}" x2="${down ? 0 : 1}" y2="${down}">${stops.map(([at, colour]) => `<stop offset="${at}" stop-color="${colour}"/>`).join('')}</linearGradient>`;
	add('<defs><radialGradient id="halo"><stop offset="0" stop-color="#ffe59a"/><stop offset=".55" stop-color="#ffc24a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>',
		shade('steel', [[0, '#58666f'], [0.3, '#e8eef1'], [0.6, '#9aa8b1'], [1, '#4c5a63']]), shade('tankblue', [[0, '#1d4f74'], [0.32, '#7fb4d8'], [0.62, '#2c6e9b'], [1, '#153a56']]),
		shade('clay', [[0, '#a56c46'], [1, '#7c5139']], 1), shade('gravel', [[0, '#94887a'], [1, '#6f6a66']], 1), shade('granite', [[0, '#62707b'], [1, '#2f3c47']], 1), '</defs>');

	// earth, from the grass to the bottom of the hole
	const wave = (yy, amp) => { let d = `M0 ${yy}`, x = 0, at = yy; while (x < W) { const step = 30 + rand() * 130, next = yy + (rand() - 0.5) * amp * 0.8; x += step; d += `Q${x - step / 2} ${(at + next) / 2 + (rand() - 0.5) * amp} ${x} ${next}`; at = next; } return d; };
	const layers = [[yG, '#4a3728', 2], [yG + 42, 'url(#clay)', 14], [(y.line + y.rock) / 2 + 20, 'url(#gravel)', 26], [y.rock - 66, 'url(#granite)', 36]];
	layers.forEach(([top, colour, amp]) => add(`<path d="${wave(top, amp)}V${H}H0Z" fill="${colour}"/>`));
	const chips = (from, to, count, colours, size, sides) => {
		for (let i = 0; i < count; i++) {
			const cx = rand() * W, cy = from + rand() * Math.max(10, to - from), r = size * (0.35 + rand());
			let d = '';
			for (let s = 0; s < sides; s++) { const a = (s / sides) * 6.283 + rand(), rr = r * (0.55 + rand() * 0.6); d += `${s ? 'L' : 'M'}${(cx + Math.cos(a) * rr * 1.5).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`; }
			add(`<path d="${d}Z" fill="${colours[i % colours.length]}"/>`);
		}
	};
	const area = W * H / 1400000;
	chips(yG + 6, yG + 40, 90 * area + 30, ['#665040', '#35261b'], 3, 5);
	chips(layers[1][0] + 20, layers[2][0] - 20, 220 * area + 40, ['#a57150', '#784b32', '#b08262'], 3.5, 5);
	chips(layers[2][0] + 28, layers[3][0] - 24, 130 * area + 40, ['#9d9283', '#6c6359', '#aca192'], 9, 5);
	chips(layers[3][0] + 40, H, 420 * area + 120, ['#6b7983', '#3c4852', '#83909a', '#36414b'], 6, 4);
	// boulders in the clay, and the big faces of the bedrock
	chips(layers[1][0] + 60, layers[2][0] - 50, 14, ['#b18462', '#6c4632'], narrow ? 7 : 15, 8);
	chips(layers[3][0] + 80, H - 40, 34, ['#ffffff12', '#0000001c'], narrow ? 24 : 56, 6);

	// water in the cracks of the rock
	const yw = y.rock;
	for (let i = 0; i < 7; i++) {
		const side = i % 2 ? 1 : -1;
		let x = xc + side * cw / 2, yy = yw + 30 + i * (bottom - yw - 60) / 7;
		const upper = [], lower = [];
		for (let s = 0; s < 7; s++) {
			const half = (narrow ? 2.4 : 5) * (1 - s / 7);
			upper.push(`${x.toFixed(1)} ${(yy - half).toFixed(1)}`);
			lower.unshift(`${x.toFixed(1)} ${(yy + half).toFixed(1)}`);
			x += side * dw * (0.03 + rand() * 0.07);
			yy -= rand() * 34 - 9;
		}
		add(`<path d="M${upper.join('L')}L${x.toFixed(1)} ${yy.toFixed(1)}L${lower.join('L')}Z" fill="${key === 'orange' ? '#e09a55' : '#8fd3f2'}" opacity=".9"/>`);
	}

	// the ridge behind, and a tree by the well
	[[118, '#b7d3e4'], [66, '#98bdd4']].forEach(([rise, colour]) => {
		let d = `M0 ${yG}L0 ${yG - rise * 0.6 * k}`;
		for (let x = 0; x < W;) { const step = 110 + rand() * 150; d += `Q${x + step / 2} ${yG - (rise + rand() * 80) * k} ${x + step} ${yG - rise * (0.4 + rand() * 0.6) * k}`; x += step; }
		add(`<path d="${d}V${yG}Z" fill="${colour}"/>`);
	});
	if (!narrow) {
		const tx = left + dw * 0.075;
		add(path(`M${tx} ${yG}v-120m0 50l-24 -34m24 10l26 -36`, '#5d4a39', 9));
		for (let i = 0; i < 16; i++) add(`<circle cx="${tx - 46 + rand() * 92}" cy="${yG - 122 - rand() * 82}" r="${20 + rand() * 18}" fill="${i % 2 ? '#5f8350' : '#4f7345'}"/>`);
	}

	// grass
	let blades = '';
	for (let x = 0; x < W; x += 7) blades += `M${x} ${yG + 3}l${(rand() - 0.5) * 7} ${-6 - rand() * 11}`;
	add(rect(0, yG - 2, W, 7, '#6d8f4a'), path(blades, '#6d8f4a', 2));

	// the house, cut open
	const hx0 = narrow ? 4 : left + dw * 0.35, hx1 = edge - (narrow ? 2 : 24);
	const roof = y.filter - (narrow ? 62 : 96);
	const floor = yG - 12;
	add(rect(hx0, roof, hx1 - hx0, yG - roof - 2, '#fbfaf6'),
		path(`M${hx0} ${roof}H${hx1}M${hx0} ${roof}V${yG}M${hx1} ${roof}V${yG}`, '#8b9aa4', narrow ? 3 : 5),
		`<path d="M${hx0 - (narrow ? 3 : 20)} ${roof + 2}L${(hx0 + hx1) / 2} ${roof - (narrow ? 34 : 62)}L${hx1 + (narrow ? 3 : 20)} ${roof + 2}Z" fill="#35566d"/>`,
		rect(hx0, floor, hx1 - hx0, 12, '#b9a98c'));
	for (let yy = roof + 20; yy < floor - 4; yy += 20) add(path(`M${hx0 + 3} ${yy}H${hx1 - 3}`, '#eae7dd', 1));
	const tapY = roof + (narrow ? 20 : 34);
	const tapX = narrow ? xr - 17 : left + dw * 0.49;
	if (!narrow) {
		// the kitchen end: a window, the counter, and your own glass on it
		const counter = tapY + 76, gx = tapX + 80;
		const colour = { orange: '#d8873a', nothing: 'none' }[glassKey()] || '#d3e7f1';
		add(rect(tapX - 62, roof + 16, 124, 74, '#cde5f2', 0, 'stroke="#8b9aa4" stroke-width="6"'),
			rect(hx0 + 3, counter, 236, 58, '#dbe5ea'), rect(hx0 + 3, counter - 9, 244, 11, '#77848b'),
			rect(tapX - 26, counter - 9, 52, 7, '#4b5a63', 3),
			`<path d="M${gx - 13} ${counter - 43}l3 34h20l3 -34z" fill="#ffffffaa" stroke="#6f8796" stroke-width="2"/>`,
			`<path d="M${gx - 11.6} ${counter - 33}l2 23h19.2l2 -23z" fill="${colour}"/>`);
	}

	// halos, behind the parts
	const spots = { filter: [xr, y.filter], tank: [xt, y.tank], breaker: [xb, y.breaker], wellhead: [xc, yG - 24 * k], line: [(xc + xr) / 2, y.line], rock: [xc, yw], pump: [xc, y.pump] };
	Object.keys(lit).forEach(p => add(`<circle cx="${spots[p][0]}" cy="${spots[p][1]}" r="${narrow ? 50 : 112}" fill="url(#halo)"/>`));

	const pw = narrow ? 6 : 12;
	// pipe: kitchen tap to casing
	const pipe = `M${tapX} ${tapY + (narrow ? 8 : 26)}V${tapY}H${xr}V${y.line}H${xc}`;
	add(path(pipe, '#43525c', pw, 'stroke-linejoin="round"'), path(pipe, key === 'orange' ? '#c9793a' : '#6fb4dc', pw * 0.45, 'stroke-linejoin="round"'));
	add(path(`M${xr} ${y.tank}H${xt}`, '#43525c', pw));

	// filter housing
	const cartridge = key === 'gritty' ? '#8d6a3f' : key === 'orange' ? '#c06a2a' : key === 'black' ? '#4a4f54' : '#e9e4d6';
	add(`<g transform="translate(${xr} ${y.filter}) scale(${k})">`,
		rect(-30, -44, 60, 20, '#22465f', 4), rect(-24, -26, 48, 78, '#bfe0f0', 14, 'stroke="#3b6b88" stroke-width="3"'),
		rect(-13, -18, 26, 62, cartridge, 4), path('M-13 -6H13M-13 6H13M-13 18H13M-13 30H13', '#00000033', 2),
		path('M-17 -18V40', '#ffffffaa', 4), '</g>');

	// pressure tank, switch and gauge
	const needle = key === 'nothing' ? -2.35 : key === 'pressure' ? -1.5 : 0.35;
	const tankTop = y.tank - 74 * k, tankEnd = narrow ? y.tank + 40 : floor - 18;
	add(path(`M${xt - 28 * k} ${tankEnd - 8}l${-6 * k} ${26 * k}M${xt + 28 * k} ${tankEnd - 8}l${6 * k} ${26 * k}`, '#33444f', 7 * k),
		rect(xt - 46 * k, tankTop, 92 * k, tankEnd - tankTop, 'url(#tankblue)', 42 * k),
		path(`M${xt - 44 * k} ${(tankTop + tankEnd) / 2}h${88 * k}`, '#123650', 3), rect(xt - 14 * k, tankTop - 8 * k, 28 * k, 12 * k, '#31444f', 3));
	add(`<g transform="translate(${xr} ${y.tank}) scale(${k})">`,
		rect(-18, -54, 36, 30, '#4c5960', 4), path('M0 -24V0', '#43525c', 6),
		`<circle cx="34" cy="-8" r="22" fill="#fff" stroke="#8a6b2c" stroke-width="5"/>`, path('M12 -4H4', '#43525c', 6),
		path(`M34 -8l${Math.sin(needle) * 15} ${-Math.cos(needle) * 15}`, '#a5461a', 3.5), path('M20 2l3 -3M48 2l-3 -3M34 -24v4', '#45545e', 2), '</g>');

	// breaker panel, and the wire down to the pump
	add(`<g transform="translate(${xb} ${y.breaker}) scale(${k})">`, rect(-36, -46, 72, 92, '#9aa6ad', 5, 'stroke="#525f67" stroke-width="3"'), rect(-26, -36, 52, 72, '#d5dcdf', 3));
	for (let i = 0; i < 8; i++) {
		const tripped = i === 3 && key === 'nothing';
		add(rect((i % 2 ? 3 : -21) + (tripped ? -5 : 0), -29 + Math.floor(i / 2) * 17, 18, 9, tripped ? '#c2481b' : '#3c4a53', 2));
	}
	add('</g>');
	const wire = `M${xb + 34 * k} ${y.breaker}H${xr - 40 * k}V${y.tank - 40 * k}H${xr - 14 * k}M${xr + 8 * k} ${y.tank - 30 * k}H${xr + pw}V${y.line - pw}H${xc + pw}V${y.pump - 70 * k}`;
	add(path(wire, '#e0a415', narrow ? 1.5 : 2.5, 'stroke-linejoin="round"'));

	// casing, the water standing in it, and the slots it comes in by
	const x0 = xc - cw / 2, wt = narrow ? 4 : 8;
	add(rect(x0, yG, cw, bottom - yG, '#24313a'), rect(x0, yw, cw, bottom - yw, key === 'orange' ? '#b4763f' : '#4c9cc9'),
		path(`M${x0} ${yw}q${cw / 4} -6 ${cw / 2} 0t${cw / 2} 0`, '#d8f2ff', 3),
		rect(x0 - wt, yG - 8, wt, bottom - yG + 8, 'url(#steel)'), rect(x0 + cw, yG - 8, wt, bottom - yG + 8, 'url(#steel)'));
	let slots = '';
	for (let yy = yw + 34; yy < bottom - 14; yy += 13) slots += `M${x0 - wt} ${yy}h${wt}M${x0 + cw} ${yy}h${wt}`;
	add(path(slots, '#22303a', 3));

	// pitless adapter, drop pipe, check valve and pump
	const ph = 130 * k, pumpTop = y.pump - ph / 2;
	add(path(`M${xc} ${y.line}V${pumpTop}`, '#141c22', pw), path(`M${xc - pw / 5} ${y.line + 6}V${pumpTop - 6}`, '#56666f', pw / 4),
		rect(x0 + cw - 2, y.line - pw, wt + 8 * k, pw * 2, '#b9892f', 3),
		rect(xc - 13 * k, pumpTop - 34 * k, 26 * k, 26 * k, '#b9892f', 4),
		rect(xc - 24 * k, pumpTop, 48 * k, ph, 'url(#steel)', 10 * k),
		path(`M${xc - 24 * k} ${pumpTop + 42 * k}h${48 * k}M${xc - 24 * k} ${pumpTop + 82 * k}h${48 * k}`, '#46545d', 3 * k));
	add(path([-2, -1, 0, 1, 2].map(i => `M${xc + i * 8 * k} ${pumpTop + 90 * k}v${24 * k}`).join(''), '#1f2c34', 3 * k));
	if (key === 'gritty') for (let i = 0; i < 90; i++) add(`<circle cx="${x0 + rand() * cw}" cy="${bottom - rand() * rand() * 30}" r="${1 + rand() * 2 * k}" fill="#c9a266"/>`);

	// wellhead cap
	add(`<g transform="translate(${xc} ${yG}) scale(${k})">`, rect(-46, -44, 92, 46, 'url(#steel)'), rect(-54, -58, 108, 18, '#2c6e9b', 7),
		path('M-38 -52h6M32 -52h6', '#dbe9f2', 5), rect(-64, -2, 128, 9, '#8c8478', 3), '</g>');
	add(rect(x0 - wt, bottom, cw + wt * 2, 9, '#38464f'));

	// depth, at the side
	const marks = [[yG, 0], [y.line, 4], [yw, 90], [y.pump, 180], [bottom, 220]];
	const size = narrow ? 11 : 15;
	const xd = narrow ? 5 : left + 8;
	add(path(`M${xd} ${yG}V${bottom}`, '#ffffffaa', 2));
	marks.forEach(([yy, ft]) => add(path(`M${xd} ${yy}h${narrow ? 8 : 16}`, '#fff', 3), text(xd, yy + (ft ? -7 : 20), `${ft} ft`, '#fff', size)));
	if (!narrow) add(text(x0 - wt - 9, yw + 22, 'water line', '#e3f6ff', size, 'end'), text(x0 - wt - 9, y.pump + 4, 'pump', '#fff', size, 'end'));

	// lines from each lit part to its note
	Object.keys(lit).forEach(p => {
		const [sx, sy] = spots[p];
		const note = mid(p);
		const from = sx + (p === 'rock' || p === 'pump' ? cw / 2 + 12 : (p === 'line' ? 0 : 56 * k));
		const d = `M${Math.min(from, edge - 8)} ${sy}H${edge - (narrow ? 4 : 30)}L${edge + 6} ${note}H${list.offsetLeft}`;
		add(path(d, '#1b2830', 6, 'opacity=".45"'), path(d, '#ffc24a', 2.5), `<circle cx="${Math.min(from, edge - 8)}" cy="${sy}" r="5" fill="#ffc24a"/>`);
	});

	ground.setAttribute('viewBox', `0 0 ${W} ${H}`);
	ground.innerHTML = out.join('');
}

function showWell() {
	const first = $('.stops li.lit') || $('.stops li');
	first.tabIndex = -1;
	first.focus({ preventScroll: true });
	first.scrollIntoView({ behavior: behavior(), block: 'center' });
}

/* the ticket */

const form = $('#ticket');
const capital = words => words[0].toUpperCase() + words.slice(1);
$('#f-look').append(...Object.entries(SYMPTOMS).map(([key, s]) => new Option(capital(s.name), key)));
const fields = {
	phone: { input: $('#f-phone'), test: v => (v.replace(/\D/g, '').length >= 7 ? '' : 'A number we can call back, at least 7 digits.') },
	name: { input: $('#f-name'), dry: true, test: v => (v.trim().length >= 2 ? '' : 'Who should we ask for?') },
	area: { input: $('#f-area'), dry: true, test: v => (v.trim().length >= 3 ? '' : 'A road, area or county is enough.') },
	email: { input: $('#f-email'), test: v => (!v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Like name@example.com, or leave it empty.') }
};
let lastWet = 'milky';

const isDry = () => $('.water input:checked').value === 'no';
const signs = () => $$('.signs input:checked').map(i => i.value);

function urgency() {
	const dry = isDry();
	if (!dry && symptom() !== 'nothing') lastWet = symptom();
	const note = $('#urgent-note');
	note.hidden = !dry && !signs().length;
	put(note, dry ? 'No water is urgent. A phone number is enough; we’ll get the rest when we call.' : 'That sounds urgent. Leave a number and we’ll treat it that way.');
	$('#phone-field').classList.toggle('wide', dry);
	Object.values(fields).filter(f => f.dry).forEach(f => {
		f.input.required = !dry;
		if (dry && f.input.getAttribute('aria-invalid')) check(f);
	});
}

function check(field) {
	const value = field.input.value;
	const message = field.dry && isDry() ? '' : field.test(value);
	if (message) field.input.setAttribute('aria-invalid', 'true');
	else field.input.removeAttribute('aria-invalid');
	put($(`#e-${field.input.name}`), message);
	return !message;
}

Object.values(fields).forEach(f => {
	f.input.addEventListener('input', () => { if (f.input.getAttribute('aria-invalid')) check(f); });
	f.input.addEventListener('blur', () => { if (f.input.value) check(f); });
});

$('#f-look').addEventListener('change', e => choose(e.target.value));
$$('.water input').forEach(i => i.addEventListener('change', () => choose(i.value === 'no' ? 'nothing' : lastWet)));
$$('.signs input').forEach(i => i.addEventListener('change', urgency));

form.addEventListener('submit', e => {
	e.preventDefault();
	const bad = Object.values(fields).filter(f => !check(f));
	if (bad.length) { bad[0].input.focus(); return; }
	const dry = isDry();
	const data = new FormData(form);
	const rows = [
		['What you saw', $('#f-look').selectedOptions[0].text],
		['It stood', dry ? 'No water to stand' : timeWords(pour.minutes)],
		['How soon', dry || signs().length ? `Urgent${signs().length ? `: ${signs().join(', ')}` : ''}` : SYMPTOMS[symptom()].tag],
		['Call', data.get('phone')],
		['Ask for', data.get('name')],
		['Where', data.get('area')],
		['Email', data.get('email')],
		['Also', data.get('notes')]
	].filter(([, v]) => v && v.trim());
	$('#summary').replaceChildren(...rows.flatMap(([term, value]) => {
		const dt = document.createElement('dt'), dd = document.createElement('dd');
		dt.textContent = term;
		dd.textContent = value;
		return [dt, dd];
	}));
	const lit = Object.values(SYMPTOMS[symptom()].parts)[0];
	put($('#meanwhile'), lit ? lit[1] : 'Keep any notes or water tests you have.');
	form.hidden = true;
	const done = $('#done');
	done.hidden = false;
	done.focus({ preventScroll: true });
	done.scrollIntoView({ behavior: behavior(), block: 'nearest' });
});

$('#again').addEventListener('click', () => {
	$('#done').hidden = true;
	form.hidden = false;
	fields.phone.input.focus();
});

// the ticket carries a picture of your own glass
let snapTimer = 0;
function snapshotSoon() {
	clearTimeout(snapTimer);
	snapTimer = setTimeout(() => {
		if (!geo || !seedArray) return;
		draw();
		const { cx, bottom, tall, footK, foot, dpr } = geo;
		const h = tall * 1.18, w = h * 224 / 308;
		$('#snap').getContext('2d').drawImage(canvas, (cx - w / 2) * dpr, (bottom + foot * footK * 2 - h) * dpr, w * dpr, h * dpr, 0, 0, 224, 308);
	}, 250);
}

function toVisit(focus) {
	form.hidden = false;
	$('#done').hidden = true;
	$('#visit').scrollIntoView({ behavior: behavior() });
	focus.focus({ preventScroll: true });
}

$('[data-nowater]').addEventListener('click', () => {
	touched = true;
	choose('nothing');
	toVisit(fields.phone.input);
});
$$('[data-goto]').forEach(b => b.addEventListener('click', () => (b.dataset.goto === 'well' ? showWell() : toVisit(fields.phone.input))));
$('#ask-upkeep').addEventListener('click', () => {
	toVisit(fields.phone.input);
	$('#f-notes').value = 'Asking about upkeep.';
});

/* start */

let settle = 0;
const relayout = () => {
	if (!seedArray) return;
	layout();
	draw();
	snapshotSoon();
};
new ResizeObserver(relayout).observe(stage);
new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(drawWell, 60); }).observe(shaft);
new IntersectionObserver(([entry]) => {
	onScreen = entry.isIntersecting;
	lastStamp = 0;
	if (onScreen) wake();
	else if (pour.draining || pour.running) {
		// scrolled away mid-pour: finish it for the ticket
		const emptying = pour.draining;
		pour.draining = pour.running = false;
		pour.level = emptying ? 0 : 1;
		if (emptying) startPour();
		snapshotSoon();
	}
}).observe(stage);
document.addEventListener('visibilitychange', () => { lastStamp = 0; wake(); });

say();
spread();

const photo = new Image();
photo.onload = () => {
	if (!gl) return;
	buildGlass(photo);
	document.fonts.ready.then(() => {
		relayout();
		drawWell();
		// the first glass pours itself; after that the tap is yours
		setTimeout(() => { if (!touched && !state.poured) startPour(); }, 350);
	});
};
photo.src = 'assets/counter-window.webp';
