'use strict';
const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DOTS = Math.min(window.devicePixelRatio || 1, 1.5);
const TEX = 12; // texture dots per inch

/* The room in inches: x runs along the wall, y goes up from a level line. */
const WALL = 163.625;
const HEIGHT = 97.1875; // at the left end
const room = { drop: 1.25, fall: 0.625, lean: 0.75 };
const floorAt = x => -room.fall * x / WALL;
const ceilAt = x => HEIGHT - (room.drop + room.fall) * x / WALL;
const wallAt = y => -room.lean * y / HEIGHT; // where the leaning left wall stands
const STOCK = (WALL - 156) / 2; // store boxes add up to 156, the rest is filler
const stockMouth = x => ceilAt(x) - 93; // open space between a store box and its crown

const WOODS = {
  oak: { name: 'Rift white oak', base: '#c49a6b', dark: '108,70,34', light: '242,218,176', figure: 0.45,
    say: 'White oak hides fingerprints. Rift cutting keeps the grain straight and the door flatter through the seasons.' },
  walnut: { name: 'Walnut', base: '#6e4a33', dark: '34,18,8', light: '184,138,96', figure: 1.25,
    say: 'Walnut gets lighter in the sun, not darker. Leave a sample on your windowsill for two weeks and see.' },
  sage: { name: 'Sage painted maple', base: '#8d9f89', paint: true,
    say: 'Paint lies flat on maple. In a dry winter you may see a hairline at a joint. That’s wood moving, not failing.' },
  ink: { name: 'Ink painted maple', base: '#364a5e', paint: true,
    say: 'Dark paint shows dust and scratches sooner. Lovely up high, harder on the door by the bin.' }
};
const METALS = {
  brass: { name: 'Aged brass', hi: '#fff0c2', mid: '#b48d3c', lo: '#4e3810', say: 'Aged brass starts brown and polishes itself where your thumb goes.' },
  black: { name: 'Matte black', hi: '#8d8d8a', mid: '#2a2a29', lo: '#070707', say: 'Matte black hides fingerprints. A ring on your finger can rub it bright.' },
  nickel: { name: 'Brushed nickel', hi: '#ffffff', mid: '#b6bbb6', lo: '#555b58', say: 'Brushed nickel hides water spots better than polished chrome.' }
};
const STONES = {
  soapstone: { name: 'Soapstone', base: '#515b57', say: 'Soapstone takes a hot pot and ignores lemon. It scratches, and the scratches sand out.' },
  marble: { name: 'Honed marble', base: '#e6e5e0', say: 'Honed marble etches from lemon and vinegar. Pick it if you like a counter that shows its age.' },
  quartz: { name: 'Gray quartz', base: '#b7b4ac', say: 'Quartz never needs sealing. Still use a trivet, because a hot pan can scorch the resin.' }
};
const pick = { wood: 'oak', metal: 'brass', stone: 'soapstone' };
let kind = $('input[name="kind"]:checked').value;

function inches(value) { // the way a carpenter writes it: 95 15/16
  const sixteenths = Math.round(Math.abs(value) * 16);
  const whole = Math.floor(sixteenths / 16);
  let top = sixteenths % 16, bottom = 16;
  while (top && top % 2 === 0) { top /= 2; bottom /= 2; }
  if (!top) return String(whole);
  return whole ? `${whole} ${top}/${bottom}` : `${top}/${bottom}`;
}

/* wood and stone */
function blank(width, height) {
  return Object.assign(document.createElement('canvas'), { width, height });
}
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

function grain(width, height, wood, seed) {
  const canvas = blank(width, height), c = canvas.getContext('2d'), r = random(seed);
  const bit = (style, x, y, w, h) => { c.fillStyle = style; c.fillRect(x, y, w, h); };
  bit(wood.base, 0, 0, width, height);
  if (wood.paint) {
    for (let i = 0; i < width / 4; i++) bit(r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.028)', r() * width, 0, 1 + r() * 3, height);
    return canvas;
  }
  for (let i = 0; i < width / 13; i++) bit(`rgba(${r() < 0.55 ? wood.dark : wood.light},${0.05 + r() * 0.1})`, r() * width, 0, 3 + r() * 24, height);
  for (let i = 0; i < width / 3; i++) {
    let x = r() * width;
    c.strokeStyle = `rgba(${wood.dark},${0.1 + r() * 0.3})`;
    c.lineWidth = 0.6 + r() * 1.1;
    c.beginPath();
    c.moveTo(x, -10);
    for (let y = 70; y <= height + 70; y += 70) { x += (r() - 0.5) * 2.6; c.lineTo(x, y); }
    c.stroke();
  }
  for (let i = 0; i < width * height / 700; i++) bit(`rgba(${r() < 0.65 ? wood.dark : wood.light},.28)`, r() * width, r() * height, 1.2, 2 + r() * 8);
  return canvas;
}

// flat-cut figure: arches stacked up the middle of a pair of doors, their legs running down nearly straight
function figure(canvas, centre, wood, seed) {
  const c = canvas.getContext('2d'), r = random(seed);
  for (let apex = r() * 60 - 200; apex < canvas.height; apex += 34 + r() * 50) {
    const spread = (7 + r() * 9) * TEX, round = 60 + r() * 90;
    c.strokeStyle = `rgba(${wood.dark},${(0.07 + r() * 0.17) * wood.figure})`;
    c.lineWidth = 2 + r() * 7;
    c.beginPath();
    for (const side of [-1, 1]) {
      c.moveTo(centre, apex);
      for (let t = 2; t < 560; t += t < 40 ? 4 : 18) {
        const out = spread * Math.sqrt(1 - Math.exp(-t / round)) + Math.sin(t / 37 + apex) * 3.5 + t * 0.03;
        c.lineTo(centre + side * out, apex + t);
      }
    }
    c.stroke();
  }
}

function turned(upright) { // lying down, for rails
  const level = blank(upright.height, upright.width), c = level.getContext('2d');
  c.translate(level.width, 0);
  c.rotate(Math.PI / 2);
  c.drawImage(upright, 0, 0);
  return level;
}

let timber = {};
function cutTimber() {
  if (timber.key === pick.wood) return;
  const wood = WOODS[pick.wood];
  const upright = grain(48 * TEX, 180 * TEX, wood, 11);
  const veneer = grain(192 * TEX, 112 * TEX, wood, 5);
  if (!wood.paint) [[19, 3], [55, 8], [102, 21], [147, 13]].forEach(([x, seed]) => figure(veneer, (x + 12) * TEX, wood, seed));
  timber = { key: pick.wood, upright, level: turned(upright), veneer };
}

let slab = {};
function cutStone() {
  if (slab.key === pick.stone) return;
  const canvas = blank(96 * TEX, 6 * TEX), c = canvas.getContext('2d'), r = random(17);
  c.fillStyle = STONES[pick.stone].base;
  c.fillRect(0, 0, canvas.width, canvas.height);
  const speck = (colour, count, size) => {
    c.fillStyle = colour;
    for (let i = 0; i < count; i++) c.fillRect(r() * canvas.width, r() * canvas.height, r() * size, r() * size);
  };
  const vein = (colour, count, width) => {
    c.strokeStyle = colour;
    for (let i = 0; i < count; i++) {
      let x = r() * canvas.width, y = r() * canvas.height;
      c.lineWidth = 0.4 + r() * width;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 9; j++) c.lineTo(x += 8 + r() * 18, y += (r() - 0.5) * 14);
      c.stroke();
    }
  };
  if (pick.stone === 'soapstone') { speck('rgba(190,205,198,.18)', 1100, 4); vein('rgba(214,226,220,.3)', 34, 1.8); }
  if (pick.stone === 'marble') { speck('rgba(150,150,145,.12)', 500, 8); vein('rgba(108,112,110,.45)', 44, 2.2); }
  if (pick.stone === 'quartz') { speck('rgba(70,66,60,.45)', 2400, 3); speck('rgba(255,255,255,.7)', 1600, 3); }
  slab = { key: pick.stone, canvas };
}

/* the drawing hand: g is the canvas being drawn, cam says where the room sits on it */
let g, cam;
const X = x => cam.x + x * cam.s;
const Y = y => cam.y - y * cam.s;

// size a canvas to its box and aim it: (cx, cy) in the room lands in the middle
function aim(canvas, cx, cy, fit) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const w = Math.round(width * DOTS), h = Math.round(height * DOTS);
  if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
  g = canvas.getContext('2d');
  g.setTransform(DOTS, 0, 0, DOTS, 0, 0);
  const s = fit(width, height);
  cam = { s, x: width / 2 - cx * s, y: height / 2 + cy * s, width, height };
}

function path(points) {
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
  g.closePath();
}
function fill(points, style) { path(points); g.fillStyle = style; g.fill(); }
function rect(x, y, w, h, style) { g.fillStyle = style; g.fillRect(X(x), Y(y + h), w * cam.s, h * cam.s); }
function line(x1, y1, x2, y2, style, width = 1, dash = []) {
  g.beginPath();
  g.moveTo(X(x1), Y(y1));
  g.lineTo(X(x2), Y(y2));
  g.strokeStyle = style;
  g.lineWidth = width;
  g.setLineDash(dash);
  g.stroke();
  g.setLineDash([]);
}
function oval(x, y, rx, ry, style, from = 0, to = 7) {
  g.fillStyle = style;
  g.beginPath();
  g.ellipse(X(x), Y(y), rx * cam.s, ry * cam.s, 0, from, to);
  g.fill();
}
function round(x, y, w, h, radius, style) {
  g.beginPath();
  g.roundRect(X(x), Y(y + h), w * cam.s, h * cam.s, [radius].flat().map(r => r * cam.s));
  if (style) { g.fillStyle = style; g.fill(); }
}
function blend(x1, y1, x2, y2, colours) {
  const gradient = g.createLinearGradient(x1, y1, x2, y2);
  colours.forEach((colour, i) => gradient.addColorStop(i / (colours.length - 1), colour));
  return gradient;
}
// a soft shadow that fades away from one edge of a rectangle
function shade(x, y, w, h, strength, from = 'top') {
  const [x1, y1, x2, y2] = { top: [0, y + h, 0, y], left: [x, 0, x + w, 0] }[from];
  rect(x, y, w, h, blend(X(x1), Y(y1), X(x2), Y(y2), [`rgba(18,10,2,${strength})`, 'rgba(18,10,2,0)']));
}
function within(shape, paint) {
  g.save();
  shape();
  g.clip();
  paint();
  g.restore();
}

// cut a piece of texture (u, v in inches) and lay it in the room
function lay(texture, x, y, w, h, u, v) {
  if (w > 0 && h > 0) g.drawImage(texture, u * TEX, v * TEX, w * TEX, h * TEX, X(x), Y(y + h), w * cam.s, h * cam.s);
}
const stile = (x, y, w, h, shift = 0) => lay(timber.upright, x, y, w, h, Math.abs(x * 7.3 + shift) % (47 - w), 110 - y - h);
const rail = (x, y, w, h, shift = 0) => lay(timber.level, x, y, w, h, x + 12 + shift, Math.abs(y * 5.1 + shift) % (47 - h));
const panel = (x, y, w, h) => lay(timber.veneer, x, y, w, h, x + 12, 104 - y - h);

/* hardware */
function ball(px, py, R) {
  const metal = METALS[pick.metal];
  g.fillStyle = 'rgba(15,8,2,.36)';
  g.beginPath();
  g.ellipse(px + R * 0.3, py + R * 0.8, R * 1.05, R * 0.95, 0, 0, 7);
  g.fill();
  const shine = g.createRadialGradient(px - R * 0.35, py - R * 0.4, R * 0.08, px, py, R);
  shine.addColorStop(0, metal.hi);
  shine.addColorStop(0.45, metal.mid);
  shine.addColorStop(1, metal.lo);
  g.fillStyle = shine;
  g.beginPath();
  g.arc(px, py, R, 0, 7);
  g.fill();
}
const knobs = (...points) => points.forEach(([x, y]) => ball(X(x), Y(y), Math.max(0.75 * cam.s, 2.4)));
function bar(x, y, w, metal = METALS[pick.metal]) {
  rect(x + 0.3, y - 1.1, w, 0.7, 'rgba(15,8,2,.3)');
  rect(x + 1, y - 0.5, 0.7, 1, metal.lo);
  rect(x + w - 1.7, y - 0.5, 0.7, 1, metal.lo);
  round(x, y - 0.45, w, 0.9, 0.45, blend(0, Y(y + 0.5), 0, Y(y - 0.5), [metal.hi, metal.mid, metal.lo]));
}

/* one inset door or drawer front: a dark gap, a frame, a panel set back */
function inset(x, y, w, h, drawer) {
  rect(x, y, w, h, '#150d07');
  const gap = Math.max(0.125, 0.9 / cam.s);
  x += gap; y += gap; w -= 2 * gap; h -= 2 * gap;
  const f = Math.min(2.25, h * 0.22);
  stile(x, y, f, h);
  stile(x + w - f, y, f, h, 13);
  rail(x + f, y, w - 2 * f, f);
  rail(x + f, y + h - f, w - 2 * f, f, 9);
  panel(x + f, y + f, w - 2 * f, h - 2 * f);
  const deep = Math.min(0.55, h * 0.08);
  shade(x + f, y + h - f - deep, w - 2 * f, deep, 0.5);
  shade(x + f, y + f, deep * 0.8, h - 2 * f, 0.36, 'left');
  rect(x + f, y + f, w - 2 * f, 0.11, 'rgba(255,238,210,.4)');
  rect(x + w - f - 0.1, y + f, 0.1, h - 2 * f, 'rgba(255,238,210,.3)');
  rect(x, y + h - 0.13, w, 0.13, 'rgba(255,240,215,.45)');
  rect(x, y, w, 0.13, 'rgba(20,10,2,.25)');
  if (!drawer) return;
  if (w > 26) knobs([x + w * 0.24, y + h / 2], [x + w * 0.76, y + h / 2]);
  else knobs([x + w / 2, y + h / 2]);
}

/* the room */
const tile = blank(12, 12); // hatching for the cut walls, floor and ceiling
{
  const c = tile.getContext('2d');
  c.fillStyle = '#dde1da';
  c.fillRect(0, 0, 12, 12);
  c.strokeStyle = '#b4bcb4';
  c.lineWidth = 1.3;
  for (const d of [-12, 0, 12]) { c.moveTo(d, 12); c.lineTo(d + 12, 0); }
  c.stroke();
}
const outline = () => [
  [wallAt(floorAt(0)), floorAt(0)], [wallAt(HEIGHT), ceilAt(wallAt(HEIGHT))],
  [WALL, ceilAt(WALL)], [WALL, floorAt(WALL)]
];

function shell() {
  g.fillStyle = g.createPattern(tile, 'repeat');
  g.fillRect(0, 0, cam.width, cam.height);
  fill(outline(), blend(X(0), 0, X(WALL), 0, ['#d3d7ce', '#e0e3db', '#cfd3ca']));
  g.strokeStyle = '#2b3531';
  g.lineWidth = 2;
  g.stroke();
  const grout = 'rgba(50,66,58,.14)';
  for (let row = 0; row < 6; row++) {
    const y = 36 + row * 3;
    line(wallAt(y), y, WALL, y, grout);
    for (let x = (row % 2) * 3 + 3; x < WALL; x += 6) line(x, y, x, y + 3, grout);
  }
}

const yard = blank(250, 380); // the view out of the window
{
  const c = yard.getContext('2d'), r = random(29);
  const sky = c.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, '#b9d3df');
  sky.addColorStop(0.6, '#eef3e8');
  c.fillStyle = sky;
  c.fillRect(0, 0, 250, 380);
  for (const [top, colours, count, size] of [[230, ['#94ab8c', '#a6bb9c', '#84a082'], 260, 15], [300, ['#5f7f59', '#6f8f62', '#4d6c4a'], 320, 12]]) {
    for (let i = 0; i < count; i++) {
      c.fillStyle = colours[i % 3];
      c.beginPath();
      c.ellipse(r() * 270 - 10, top + r() * r() * (380 - top) * 1.3 - Math.sin(r() * 3) * 24, size * (0.4 + r()), size * (0.3 + r() * 0.7), r() * 3, 0, 7);
      c.fill();
    }
  }
}

function windowAndSill() {
  const white = '#f7f6f1';
  shade(39.5, 41, 33, 3, 0.2);
  rect(39.5, 43.5, 31, 42, white);
  g.drawImage(yard, X(42), Y(83), 26 * cam.s, 37 * cam.s);
  rect(54.55, 46, 0.9, 37, white);
  rect(42, 66, 26, 1.1, white);
  shade(42, 80, 26, 3, 0.28);
  shade(42, 46, 1.6, 37, 0.2, 'left');
  g.strokeStyle = 'rgba(40,52,46,.45)';
  g.lineWidth = 1;
  g.strokeRect(X(39.5), Y(85.5), 31 * cam.s, 42 * cam.s);
  g.strokeRect(X(42), Y(83), 26 * cam.s, 37 * cam.s);
  rect(38.5, 43, 33, 1.6, '#fbfaf5');
  rect(38.5, 42.6, 33, 0.4, 'rgba(30,30,20,.28)');
  fill([[60.6, 44.6], [65.4, 44.6], [66.2, 49], [59.8, 49]], '#b4643f');
  rect(59.6, 48.6, 6.8, 1, '#c4744d');
  const r = random(41);
  for (let i = 0; i < 46; i++) oval(63 + (r() - 0.5) * 7, 51 + (r() - 0.4) * 5.5, 0.5 + r() * 0.6, 0.35 + r() * 0.4, ['#4f7a48', '#6b9558', '#3f6340'][i % 3]);
}

/* our kitchen: one face frame cut to the wall, ceiling and floor */
const doorTop = () => ceilAt(WALL - 1.75) - 1.75; // level tops, set by the low end of the ceiling

function ourKitchen() {
  const top = doorTop();
  const frame = [
    [[wallAt(4), 4], [wallAt(34.75), 34.75], [131, 34.75], [131, 4]],
    [[wallAt(52.5), 52.5], [wallAt(HEIGHT), ceilAt(wallAt(HEIGHT))], [37.5, ceilAt(37.5)], [37.5, 52.5]],
    [[37.5, 86], [37.5, ceilAt(37.5)], [72.5, ceilAt(72.5)], [72.5, 86]],
    [[72.5, 52.5], [72.5, ceilAt(72.5)], [131, ceilAt(131)], [131, 52.5]],
    [[131, 4], [131, ceilAt(131)], [WALL, ceilAt(WALL)], [WALL, 4]]
  ];
  const trace = () => {
    g.beginPath();
    for (const part of frame) {
      part.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)));
      g.closePath();
    }
  };
  within(trace, () => {
    for (let x = -4; x < WALL; x += 24) stile(x, -4, 24, 108);
    rail(-4, top, 172, 8);
    rect(-4, top, 172, 0.2, 'rgba(20,10,2,.4)');
    rect(-4, top + 0.2, 172, 0.25, 'rgba(255,240,215,.32)');
    for (const [x, w, y] of [[1.75, 35.75, 52.5], [74, 57, 52.5], [-4, 135, 33.25], [-4, 135, 4]]) rail(x, y, w, 1.5);
  });
  within(() => path([[wallAt(4), 4], [WALL, 4], [WALL, floorAt(WALL)], [wallAt(floorAt(0)), floorAt(0)]]), () => {
    rail(-4, -4, 172, 8);
    rect(-4, -4, 172, 8, 'rgba(14,8,2,.45)');
  });
  shade(0, 1.2, WALL, 2.8, 0.7);

  for (const x of [1.75, 18.875]) inset(x, 54, 17.125, top - 54);
  for (let i = 0; i < 3; i++) inset(74 + i * 18.5, 54, 18.5, top - 54);
  knobs([17.3, 57.6], [20.45, 57.6], [90.9, 57.6], [94.1, 57.6], [112.6, 57.6]);
  inset(1.75, 27.75, 34.25, 5.5, true);
  inset(1.75, 17.25, 34.25, 9, true);
  inset(1.75, 5.5, 34.25, 10.25, true);
  inset(37.5, 5.5, 17.5, 20);
  inset(55, 5.5, 17.5, 20);
  inset(74, 5.5, 24, 27.75); // dishwasher panel
  bar(79, 29.5, 14);
  inset(99.5, 27.75, 30, 5.5, true);
  inset(99.5, 5.5, 15, 20.75);
  inset(114.5, 5.5, 15, 20.75);
  for (const x of [132.75, 147.25]) { inset(x, 5.5, 14.5, 52); inset(x, 59, 14.5, top - 59); }
  knobs([53, 21.5], [57, 21.5], [112.4, 22.5], [116.6, 22.5], [145.4, 50], [149.1, 50], [145.4, 63], [149.1, 63]);
  shade(131, 4, 1.2, 82, 0.25, 'left');
}

/* store boxes: level, in 3-inch steps, with the gaps covered */
function printedDoor(x, y, w, h, drawer) { // full overlay, and the same printed picture on every front
  rect(x, y, w, h, '#170f08');
  x += 0.2; y += 0.2; w -= 0.4; h -= 0.4;
  const f = Math.min(2.25, h * 0.22);
  lay(timber.upright, x, y, f, h, 4, 20);
  lay(timber.upright, x + w - f, y, f, h, 4, 20);
  lay(timber.level, x + f, y, w - 2 * f, f, 30, 4);
  lay(timber.level, x + f, y + h - f, w - 2 * f, f, 30, 4);
  lay(timber.veneer, x + f, y + f, w - 2 * f, h - 2 * f, 30, 20);
  rect(x, y, w, h, 'rgba(236,232,224,.1)');
  shade(x + f, y + h - f - 0.35, w - 2 * f, 0.35, 0.35);
  rect(x, y + h - 0.12, w, 0.12, 'rgba(255,240,215,.35)');
  if (drawer) knobs([x + w / 2, y + h / 2]);
}
function stockBox(x, y, w, h) {
  rect(x, y, w, h, '#241a12');
  for (const i of [0, 1]) printedDoor(x + 0.15 + i * (w - 0.3) / 2, y + 0.15, (w - 0.3) / 2, h - 0.3);
}
const mouth = (a, b) => [[a, 90], [a, ceilAt(a) - 3], [b, ceilAt(b) - 3], [b, 90]];
const RUNS = [[STOCK, STOCK + 33], [STOCK + 69, STOCK + 123], [STOCK + 123, STOCK + 156]];
const fillers = () => [
  [[wallAt(4), 4], [wallAt(34.75), 34.75], [STOCK, 34.75], [STOCK, 4]],
  [[wallAt(54), 54], [wallAt(90), 90], [STOCK, 90], [STOCK, 54]],
  [[STOCK + 156, 4], [STOCK + 156, 90], [WALL, 90], [WALL, 4]]
];
const underBoxes = () => [[wallAt(0), 0], [WALL, 0], [WALL, floorAt(WALL)], [wallAt(floorAt(0)), floorAt(0)]];

function storeKitchen() {
  for (const points of fillers()) within(() => path(points), () => {
    for (let x = -4; x < WALL; x += 24) lay(timber.upright, x, -4, 24, 108, 8, 2);
  });
  fill(underBoxes(), '#141210');
  rect(STOCK, 0, 156, 4, '#2a2826');

  stockBox(STOCK, 54, 33, 36);
  stockBox(STOCK + 69, 54, 27, 36);
  stockBox(STOCK + 96, 54, 27, 36);
  rect(STOCK, 4, 156, 30.75, '#241a12');
  for (const [y, h] of [[27.5, 7], [16, 11.4], [4.15, 11.75]]) printedDoor(STOCK + 0.15, y, 32.7, h, true);
  printedDoor(STOCK + 33.15, 4.15, 17.85, 30.5);
  printedDoor(STOCK + 51, 4.15, 17.85, 30.5);
  rect(STOCK + 69.2, 4, 23.6, 30.75, blend(X(STOCK + 69), 0, X(STOCK + 93), 0, ['#8e9391', '#d9dcda', '#a4a9a7', '#c6cac8']));
  rect(STOCK + 69.2, 30, 23.6, 0.25, 'rgba(0,0,0,.35)');
  bar(STOCK + 72, 27.5, 18, METALS.nickel);
  printedDoor(STOCK + 93.15, 27.5, 29.7, 7, true);
  printedDoor(STOCK + 93.15, 4.15, 14.85, 23.25);
  printedDoor(STOCK + 108, 4.15, 14.85, 23.25);

  const tall = STOCK + 123;
  rect(tall, 4, 33, 86, '#241a12');
  for (const x of [tall + 0.15, tall + 16.5]) {
    printedDoor(x, 4.15, 16.35, 49.8);
    printedDoor(x, 54.15, 16.35, 35.7);
  }
  knobs([STOCK + 48.6, 21.5], [STOCK + 53.4, 21.5], [STOCK + 105.4, 23], [STOCK + 110.6, 23], [tall + 14, 48], [tall + 19, 48], [tall + 14, 60], [tall + 19, 60]);

  for (const [a, b] of RUNS) { // crown nailed to the ceiling, with the mouth open below it
    fill(mouth(a, b), '#1b1512');
    const crown = [[a - 0.4, ceilAt(a) - 3], [a - 1.2, ceilAt(a)], [b + 1.2, ceilAt(b)], [b + 0.4, ceilAt(b) - 3]];
    within(() => path(crown), () => lay(timber.level, a - 2, 82, b - a + 4, 18, a + 12, 3));
    line(a - 0.4, ceilAt(a) - 3, b + 0.4, ceilAt(b) - 3, 'rgba(20,10,2,.55)', 1.5);
    line(a - 0.7, ceilAt(a) - 2.1, b + 0.7, ceilAt(b) - 2.1, 'rgba(255,240,215,.55)', 1.2);
    line(a - 1, ceilAt(a) - 0.8, b + 1, ceilAt(b) - 0.8, 'rgba(20,10,2,.35)', 1.2);
  }
}

/* counter and clutter */
function worktop(end) {
  const start = wallAt(36);
  shade(start, 31.5, end - start, 3.2, 0.42);
  for (const [a, b] of [[start, 39], [71, end]]) {
    within(() => path([[a, 34.6], [a, 36.2], [b, 36.2], [b, 34.6]]), () => {
      for (let x = -4; x < WALL; x += 96) g.drawImage(slab.canvas, X(x), Y(36.2), 96 * cam.s, 6 * cam.s);
    });
    rect(a, 35.95, b - a, 0.25, 'rgba(255,255,255,.55)');
    rect(a, 34.6, b - a, 0.2, 'rgba(0,0,0,.4)');
  }
  shade(39, 23.8, 32, 2.4, 0.4);
  round(39, 26, 32, 10.3, [0.25, 0.25, 2, 2], blend(0, Y(36), 0, Y(26), ['#fff', '#f4f5f2', '#eceeea', '#c3c8c4']));
  rect(39, 34.9, 32, 0.3, 'rgba(60,70,64,.22)');
}

function tap() {
  const metal = METALS[pick.metal];
  g.lineCap = 'round';
  for (const [width, colour, dx] of [[1.35, metal.lo, 0], [0.95, metal.mid, 0], [0.25, metal.hi, -0.2]]) {
    g.beginPath();
    g.moveTo(X(52 + dx), Y(36));
    g.lineTo(X(52 + dx), Y(46));
    g.bezierCurveTo(X(52 + dx), Y(52.5), X(60 + dx), Y(52.5), X(60 + dx), Y(46.5));
    g.lineTo(X(60 + dx), Y(44));
    g.strokeStyle = colour;
    g.lineWidth = width * cam.s;
    g.stroke();
  }
  line(52, 39, 55.5, 41.2, metal.mid, 0.8 * cam.s);
  rect(50.7, 36, 2.6, 1.4, metal.mid);
  g.lineCap = 'butt';
}

function things() {
  round(7.6, 36.2, 10, 13, 2, 'rgba(30,30,20,.16)');
  round(6, 36, 10, 14, 2, blend(X(6), 0, X(16), 0, ['#8a5a34', '#b07c4c', '#9a6a40', '#a8744a', '#855530']));
  oval(11, 47.4, 1, 1, '#d8dcd4');
  for (const [x, y] of [[24.2, 40.6], [28.4, 40.8], [26.3, 42.6]]) {
    oval(x, y, 2.3, 1.8, '#d6a712');
    oval(x - 0.5, y + 0.5, 1.2, 0.8, '#f2d152');
  }
  oval(26.3, 40.4, 7, 4.4, '#f1f0ea', 0, Math.PI);
  rect(19.3, 40.1, 14, 0.5, '#d5d6ce');
  g.strokeStyle = '#21211f';
  g.lineWidth = 0.9 * cam.s;
  g.beginPath();
  g.arc(X(88), Y(43), 3.6 * cam.s, Math.PI * 1.08, Math.PI * 1.92);
  g.stroke();
  fill([[91, 40], [95.6, 44.2], [96.4, 43.4], [92.5, 38]], '#9c3418');
  oval(88, 36.2, 5.4, 6.8, blend(X(83), Y(43), X(94), Y(36), ['#e8774f', '#b4401f', '#71260f']), Math.PI, 0);
  rect(86.6, 42.8, 2.8, 1, '#21211f');
  for (const [x, lean] of [[114.6, -3.2], [116.2, -0.4], [117.6, 2.8]]) {
    line(x, 40, x + lean, 49.5, '#b98a58', 0.8 * cam.s);
    oval(x + lean, 50.2, 1.1, 1.7, '#c99b68');
  }
  rect(112.6, 36.2, 7.2, 7.4, blend(X(112.5), 0, X(120), 0, ['#77817b', '#c4ccc4', '#69736d']));
  rect(112.2, 43.2, 8, 0.8, '#97a19a');
}

function scene(which) {
  const store = which === 'store';
  shell();
  windowAndSill();
  if (store) storeKitchen(); else ourKitchen();
  worktop(store ? STOCK + 123 : 131);
  tap();
  things();
  if (store) return;
  shade(wallAt(52), 49, 37.5, 3.5, 0.26);
  shade(72.5, 49, 58.5, 3.5, 0.26);
}

/* the carpenter's red pencil */
const PENCIL = '#b8391a';
function dimension(x1, y1, x2, y2) {
  line(x1, y1, x2, y2, PENCIL, 1.3);
  for (const [x, y] of [[x1, y1], [x2, y2]]) line(x - 1.4, y - 1.4, x + 1.4, y + 1.4, PENCIL, 2);
}
function strike(points) {
  within(() => path(points), () => {
    g.beginPath();
    for (let x = -cam.height; x < cam.width; x += 7) { g.moveTo(x, cam.height); g.lineTo(x + cam.height, 0); }
    g.strokeStyle = '#ff5b33';
    g.lineWidth = 1.6;
    g.stroke();
  });
  path(points);
  g.strokeStyle = '#e84a22';
  g.lineWidth = 1.5;
  g.stroke();
}
function findings() {
  if (kind === 'store') {
    RUNS.forEach(([a, b]) => strike(mouth(a, b)));
    fillers().forEach(strike);
    strike(underBoxes());
    return;
  }
  const red = '#ff6a42', left = wallAt(HEIGHT) + 0.6; // the scribe line, just inside each cut edge
  line(wallAt(4) + 0.6, 4, left, ceilAt(0) - 0.6, red, 1.8, [7, 4]);
  line(left, ceilAt(0) - 0.6, WALL - 0.6, ceilAt(WALL) - 0.6, red, 1.8, [7, 4]);
  line(wallAt(0), floorAt(0) + 0.6, WALL, floorAt(WALL) + 0.6, red, 1.8, [7, 4]);
}

/* the big drawing */
const main = $('#elevation'), scroller = $('.sheet-scroll'), notes = $('#notes');
const VIEW = { left: -17, right: WALL + 17, bottom: -13, top: 108 };
const ACROSS = VIEW.right - VIEW.left, UP = VIEW.top - VIEW.bottom;
const spotsNow = () => ({
  ceiling: { letter: 'A', x: STOCK + 7, y: ceilAt(STOCK + 7) - 5, span: 17 },
  corner: { letter: 'B', x: STOCK + 1, y: 60, span: 17 },
  floor: { letter: 'C', x: WALL - 7.5, y: 2.5, span: 15 }
});

function sizeWall() {
  const space = scroller.clientWidth, narrow = space < 700;
  const height = narrow ? 372 : Math.max(430, Math.min(640, window.innerHeight - 316, space * UP / ACROSS));
  const width = narrow ? height * ACROSS / UP : space;
  main.style.height = `${Math.round(height)}px`;
  main.style.width = `${Math.round(width)}px`;
  $('.slide-hint').hidden = width <= space + 4;
}

function drawWall() {
  aim(main, (VIEW.left + VIEW.right) / 2, (VIEW.top + VIEW.bottom) / 2, (w, h) => Math.min(h / UP, w / ACROSS));
  scene(kind);
  findings();

  const left = wallAt(HEIGHT) - 8, right = WALL + 8, base = floorAt(WALL) - 6.5, level = HEIGHT + 3.2;
  for (const [x1, y1, x2, y2] of [
    [left - 3, floorAt(0), wallAt(0), floorAt(0)], [left - 3, HEIGHT, wallAt(HEIGHT), HEIGHT],
    [WALL, floorAt(WALL), right + 3, floorAt(WALL)], [WALL, ceilAt(WALL), right + 3, ceilAt(WALL)],
    [0, base - 2, 0, floorAt(0)], [WALL, base - 2, WALL, floorAt(WALL)]
  ]) line(x1, y1, x2, y2, PENCIL);
  dimension(left, floorAt(0), left, HEIGHT);
  dimension(right, floorAt(WALL), right, ceilAt(WALL));
  dimension(0, base, WALL, base);
  line(left, level, WALL + 3, level, PENCIL, 1.2, [9, 3, 2, 3]);
  line(wallAt(0) - 3, 0, WALL + 3, 0, PENCIL, 1.2, [9, 3, 2, 3]);

  const note = (x, y, text, look = '') => `<span class="${look}" style="left:${X(x).toFixed(1)}px;top:${Y(y).toFixed(1)}px">${text}</span>`;
  let html = note(left, HEIGHT / 2, inches(HEIGHT), 'tall up') +
    note(right, HEIGHT / 2, inches(HEIGHT - room.drop), 'tall up') +
    note(WALL / 2, base, inches(WALL), 'tall') +
    note(WALL * 0.3, level, 'level line') +
    note(WALL * 0.78, base + 0.2, room.fall ? `floor falls ${inches(room.fall)}` : 'floor is level');
  for (const spot of Object.values(spotsNow())) {
    g.beginPath();
    g.arc(X(spot.x), Y(spot.y), spot.span / 2 * cam.s, 0, 7);
    g.strokeStyle = '#1d2522';
    g.lineWidth = 1.5;
    g.setLineDash([4, 3]);
    g.stroke();
    g.setLineDash([]);
    html += note(spot.x + (spot.letter === 'C' ? -spot.span : spot.span) / 2, spot.y, spot.letter, 'spot');
  }
  if (kind === 'store') {
    html += note(STOCK + 23, 87, `${inches(stockMouth(STOCK))} open`, 'bad') +
      note(STOCK + 141, 87, `${inches(stockMouth(STOCK + 156))} open`, 'bad') +
      note(wallAt(20) + STOCK / 2 + 1, 19, `filler ${inches(STOCK - wallAt(20))}`, 'bad up') +
      note(WALL - STOCK / 2, 43, `filler ${inches(STOCK)}`, 'bad up');
  } else {
    html += note(55, ceilAt(55) - 4.2, 'scribed to your ceiling');
  }
  notes.innerHTML = html;

  const grips = { drop: [WALL, ceilAt(WALL)], fall: [WALL, floorAt(WALL)], lean: [wallAt(HEIGHT), ceilAt(0)] };
  for (const grip of $$('.grip')) {
    const [x, y] = grips[grip.dataset.grip];
    grip.style.left = `${X(x)}px`;
    grip.style.top = `${Y(y)}px`;
  }
}

function drawDetails() {
  for (const [name, spot] of Object.entries(spotsNow())) {
    aim($(`#near-${name}`), spot.x, spot.y, w => w / spot.span);
    scene(kind);
    findings();
  }
}

function words() {
  const top = doorTop(), under = -floorAt(STOCK + 156), say = (id, text) => { $(id).textContent = text; };
  if (kind === 'store') {
    say('#say-ceiling', stockMouth(STOCK) > 0.1 ? `${inches(stockMouth(STOCK))} in of dark mouth between the box and its crown.` : 'The crown just closes here.');
    say('#say-corner', `A filler strip, ${inches(STOCK)} in at the floor and ${inches(STOCK - wallAt(90))} in up top.`);
    say('#say-floor', under > 0.03 ? `Boxes sit level on shims. ${inches(under)} in of daylight under this end.` : 'Your floor is level, so the box sits flat.');
    say('#verdict', 'Store boxes come in set sizes, so your wall’s faults end up as strips and gaps.');
  } else {
    say('#say-ceiling', `No gap. The top rail is cut from ${inches(ceilAt(1.75) - top)} in here down to ${inches(ceilAt(WALL - 1.75) - top)} in at the far end.`);
    say('#say-corner', `The end stile follows your plaster: ${inches(1.75)} in at the floor, ${inches(1.75 + room.lean * 0.95)} in up top.`);
    say('#say-floor', room.fall ? `Toe kick cut to the floor, ${inches(4 - floorAt(WALL))} in tall at this end.` : 'A level floor, so the toe kick is 4 in all the way.');
    say('#verdict', 'Ours takes your wall’s faults in the frame, so every door stays a true rectangle with an eighth of an inch round it.');
  }
  main.setAttribute('aria-label', `Kitchen wall, ${inches(HEIGHT)} in high on the left and ${inches(HEIGHT - room.drop)} on the right, with ${kind === 'store' ? 'store boxes, gaps and filler strips' : 'our cabinets cut to fit'}.`);
  for (const id of ['drop', 'fall', 'lean']) {
    const text = `${inches(room[id])} in`;
    $(`#${id}-out`).textContent = text;
    $(`#${id}`).setAttribute('aria-valuetext', text);
    $(`#${id}`).value = room[id];
  }
}

// the close look in the wood section, and the slip that travels with the request
function drawClose() {
  aim($('#close'), 31, 44, (w, h) => Math.max(w / 66, h / 52));
  scene('ours');
}
function drawSlip() {
  aim($('#thumb'), WALL / 2, 47, (w, h) => Math.min(w / (WALL + 12), h / 106));
  scene('ours');
  const rows = [['Ceiling drops', `${inches(room.drop)} in`], ['Floor falls', `${inches(room.fall)} in`], ['Corner leans', `${inches(room.lean)} in`],
    ['Wood', WOODS[pick.wood].name], ['Metal', METALS[pick.metal].name], ['Counter', STONES[pick.stone].name]];
  $('#slip').innerHTML = rows.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('');
}

/* redraw only when something changes */
let queued = 0, later = 0, wiping = 0;
function redraw() {
  cancelAnimationFrame(wiping);
  cutTimber();
  cutStone();
  drawWall();
  drawDetails();
  words();
  clearTimeout(later);
  later = setTimeout(() => { drawClose(); drawSlip(); drawDrawer(); }, 140);
}
function soon() {
  queued = queued || requestAnimationFrame(() => { queued = 0; redraw(); });
}

// a pencil line runs across the drawing and leaves the other kitchen behind it
function swap(next) {
  const copy = () => { const c = blank(main.width, main.height); c.getContext('2d').drawImage(main, 0, 0); return c; };
  const before = copy();
  kind = next;
  redraw();
  if (calm) return;
  const after = copy(), c = main.getContext('2d'), began = performance.now();
  const from = Math.round(scroller.scrollLeft * DOTS);
  const to = Math.min(main.width, from + Math.round(scroller.clientWidth * DOTS));
  const step = now => {
    const p = Math.min(1, Math.max(0, now - began) / 700);
    const edge = Math.round(from + (to - from) * (1 - (1 - p) ** 2));
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(after, 0, 0);
    if (p === 1) return;
    if (edge < to) c.drawImage(before, edge, 0, to - edge, main.height, edge, 0, to - edge, main.height);
    c.fillStyle = PENCIL;
    c.fillRect(edge - 2, 0, 4, main.height);
    wiping = requestAnimationFrame(step);
  };
  step(began);
}

/* the drawer */
const drawer = $('#drawer-view'), pull = $('#pull'), tags = $('#tags');
const MAPLE = { base: '#dec59b', dark: '146,104,60', light: '255,242,218' };
const FRONT = 0.85; // the plane of the cabinet frame, in inches back
const JOINT = 1.2; // how deep the dovetails run
const TAILS = [[0.4, 1.9, 0.8, 1.5], [2.25, 3.75, 2.65, 3.35], [4.1, 5.6, 4.5, 5.2]]; // wide at the end, narrow at the root
const DARK = 'rgba(62,36,12,.82)';
let maple, chosen = {};

const flat = ([x, y, z]) => [x * 0.93 + z * 0.62, x * 0.27 - z * 0.4 - y];
const sheets = (wood, seed) => { const upright = grain(30 * TEX, 30 * TEX, wood, seed); return { upright, level: turned(upright) }; };

// paint one flat face: corner o, edges u and v (one inch each), outline in (u, v) inches
function face(view, o, u, v, points, texture, tone) {
  const at = point => { const [x, y] = flat(point); return [view.x + x * view.s, view.y + y * view.s]; };
  const p0 = at(o), pu = at(o.map((n, i) => n + u[i])), pv = at(o.map((n, i) => n + v[i]));
  g.save();
  g.setTransform(...[pu[0] - p0[0], pu[1] - p0[1], pv[0] - p0[0], pv[1] - p0[1], ...p0].map(n => n * DOTS));
  g.beginPath();
  points.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b));
  g.closePath();
  g.save();
  g.clip();
  if (typeof texture === 'string') { g.fillStyle = texture; g.fill(); }
  else if (texture === slab.canvas) for (let v = -2; v < 9; v += 6) g.drawImage(texture, -2, v, 96, 6);
  else g.drawImage(texture, -2, -2, 30, 30);
  if (tone) { g.fillStyle = tone; g.fill(); }
  g.restore();
  g.lineWidth = 1 / view.s;
  g.strokeStyle = 'rgba(60,38,18,.55)';
  g.stroke();
  g.restore();
}
const span = (u1, v1, u2, v2) => [[u1, v1], [u2, v1], [u2, v2], [u1, v2]];
const flatFaces = { // the three faces this view can see
  top: (view, p, ...rest) => face(view, [p.x0, p.y1, p.z0], [1, 0, 0], [0, 0, 1], ...rest),
  front: (view, p, ...rest) => face(view, [p.x0, p.y1, p.z0], [1, 0, 0], [0, -1, 0], ...rest),
  side: (view, p, ...rest) => face(view, [p.x1, p.y1, p.z0], [0, 0, 1], [0, -1, 0], ...rest)
};

// the drawer as solid pieces; z runs back into the cabinet
function pieces(p) {
  const ease = t => t * t * (3 - 2 * t);
  const z = -19.8 * ease(Math.min(1, p / 0.45)), apart = Math.max(0, (p - 0.45) / 0.55), e = ease(apart);
  const solid = (id, [x0, x1, y0, y1, z0, z1], [dx, dy, dz]) =>
    ({ id, x0: x0 + dx, x1: x1 + dx, y0: y0 + dy, y1: y1 + dy, z0: z0 + z + dz, z1: z1 + z + dz });
  const bottom = solid('bottom', [0.35, 21.65, 0.6, 0.95, 1.6, 20.35], [0, 9.5 * ease(Math.max(0, (apart - 0.25) / 0.75)), 0]);
  const list = [
    solid('slide', [2, 3.6, -0.75, -0.1, 1.2, 20.6], [0, -4.2 * e, 0]),
    solid('slide', [18.4, 20, -0.75, -0.1, 1.2, 20.6], [0, -4.2 * e, 0]),
    solid('left', [0, 0.75, 0, 6, FRONT, 20.85], [-4.4 * e, 0, 0]),
    solid('back', [0.75, 21.25, 0, 5.6, 20.1, 20.85], [0, 0, 3.6 * e]),
    bottom,
    solid('inner', [0, 22, 0, 6, FRONT, FRONT + JOINT], [0, 0, -3.4 * e]),
    solid('right', [21.25, 22, 0, 6, FRONT, 20.85], [4.8 * e, 0, 0]),
    solid('face', [-0.7, 22.7, -0.45, 6.85, 0, FRONT], [0, 0, -9.4 * e])
  ];
  if (bottom.y0 > 4) list.push(...list.splice(4, 1)); // once it has lifted clear, it is nearest the eye
  return { list, e };
}

function drawPiece(view, piece, e) {
  const part = { ...piece }, { id } = part;
  if (e === 0) { // still in the cabinet: hide whatever is behind the frame
    if (part.z0 >= FRONT) return;
    part.z1 = Math.min(part.z1, FRONT);
  }
  const w = part.x1 - part.x0, h = part.y1 - part.y0, d = part.z1 - part.z0;
  const { top, front, side } = flatFaces;
  const light = 'rgba(255,250,235,.16)', dim = 'rgba(30,14,2,.26)';

  if (id === 'slide') {
    top(view, part, span(0, 0, w, d), '#c9cecb');
    front(view, part, span(0, 0, w, h), '#a9b0ac');
    side(view, part, span(0, 0, d, h), '#868d8a');
  } else if (id === 'left' || id === 'right') {
    const end = TAILS.slice().reverse().flatMap(([lo, hi, rootLo, rootHi]) => // the flared fingers at the front end
      [[JOINT, 6 - rootHi], [0, 6 - hi], [0, 6 - lo], [JOINT, 6 - rootLo]].map(([u, v]) => [Math.min(u, d), v]));
    top(view, part, span(0, JOINT, w, Math.max(JOINT, d)), maple.upright, light);
    side(view, part, [[Math.min(JOINT, d), 0], ...end, [Math.min(JOINT, d), 6], [d, 6], [d, 0]], maple.level, 'rgba(40,20,5,.14)');
    for (const [lo, hi] of TAILS) front(view, part, span(0, 6 - hi, w, 6 - lo), '#b08a5c');
    if (id === 'left') side(view, part, span(JOINT, 5.05, d - 0.6, 5.45), DARK); // the groove for the bottom
  } else if (id === 'face') {
    const f = 1.3;
    top(view, part, span(0, 0, w, d), chosen.level, light);
    front(view, part, span(0, 0, w, h), chosen.level);
    side(view, part, span(0, 0, d, h), chosen.upright, dim);
    front(view, part, span(f, f, w - f, h - f), chosen.level, 'rgba(30,14,2,.14)');
    front(view, part, span(f, f, w - f, f + 0.4), 'rgba(30,14,2,.5)');
    front(view, part, span(f, h - f - 0.16, w - f, h - f), 'rgba(255,240,215,.6)');
    for (const x of [part.x0 + w * 0.26, part.x0 + w * 0.74]) {
      const [px, py] = flat([x, part.y0 + h / 2, part.z0 - 0.7]);
      ball(view.x + px * view.s, view.y + py * view.s, 0.78 * view.s);
    }
  } else {
    top(view, part, span(0, 0, w, d), id === 'bottom' ? maple.upright : maple.level, light);
    front(view, part, span(0, 0, w, h), maple.level, 'rgba(40,20,5,.04)');
    side(view, part, span(0, 0, d, h), id === 'inner' ? '#bd9566' : maple.level, dim);
    if (id === 'bottom') for (const v of [0.09, 0.18, 0.27]) front(view, part, span(0, v, w, v + 0.03), 'rgba(110,70,30,.55)');
    if (id === 'back' && e > 0.05) front(view, part, span(0, h - 0.95, w, h - 0.55), DARK);
    if (id === 'inner' && e > 0.05) for (const [lo, hi, rootLo, rootHi] of TAILS) {
      side(view, part, [[0, 6 - hi], [JOINT, 6 - rootHi], [JOINT, 6 - rootLo], [0, 6 - lo]], '#6b4a28'); // sockets for the tails
    }
  }
}

function cabinetAround(view) {
  const { top, front, side } = flatFaces;
  const counter = { x0: -5, x1: 27, y0: 9.8, y1: 11.2, z0: -0.5, z1: 7 };
  face(view, [-4, 9.8, FRONT], [1, 0, 0], [0, -1, 0], span(0, 0, 30, 21), chosen.upright, 'rgba(30,14,2,.12)');
  face(view, [-0.85, 7, FRONT], [1, 0, 0], [0, -1, 0], span(0, 0, 23.7, 7.6), '#1d140d');
  const below = { x0: -0.7, x1: 22.7, y0: -10, y1: -2.2, z0: 0 };
  face(view, [-0.85, -2.1, FRONT], [1, 0, 0], [0, -1, 0], span(0, 0, 23.7, 8), '#1d140d');
  drawPiece(view, { ...below, id: 'face', z1: FRONT }, 1);
  top(view, counter, span(0, 0, 32, 7.5), slab.canvas, 'rgba(255,255,255,.14)');
  front(view, counter, span(0, 0, 32, 1.4), slab.canvas);
  side(view, counter, span(0, 0, 7.5, 1.4), slab.canvas, 'rgba(0,0,0,.25)');
}

function bounds(solids) {
  const corners = solids.flatMap(p => [p.x0, p.x1].flatMap(x => [p.y0, p.y1].flatMap(y => [p.z0, p.z1].map(z => flat([x, y, z])))));
  return corners.reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [1e9, 1e9, -1e9, -1e9]);
}

function drawDrawer() {
  maple = maple || sheets(MAPLE, 23);
  if (chosen.key !== pick.wood) chosen = { key: pick.wood, ...sheets(WOODS[pick.wood], 31) };
  const { list, e } = pieces(pull.value / 100);
  aim(drawer, 0, 0, () => 1);
  const { width, height } = cam;
  g.clearRect(0, 0, width, height);

  // fit the cabinet while the drawer is whole, then only the loose pieces as it comes apart
  const together = bounds([{ x0: -5, x1: 27, y0: -10, y1: 11.2, z0: -0.5, z1: 7 }, ...list]), loose = bounds(list);
  const k = Math.min(1, e * 2), room = width < 500 ? 16 : 48;
  const [left, top, right, bottom] = together.map((n, i) => n + (loose[i] - n) * k);
  const s = Math.min((width - room) / (right - left), (height - room) / (bottom - top));
  const view = { s, x: width / 2 - (left + right) / 2 * s, y: height / 2 - (top + bottom) / 2 * s };

  g.globalAlpha = Math.max(0, 1 - e * 2.5);
  if (g.globalAlpha > 0) cabinetAround(view);
  g.globalAlpha = 1;
  for (const piece of list) drawPiece(view, piece, e);
  nameParts(view, list, e);
}

function nameParts(view, list, e) { // labels with a leader line back to the part
  const lit = $('.parts [aria-pressed="true"]')?.dataset.part;
  const of = id => list.find(piece => piece.id === id);
  const front = of('face'), inner = of('inner'), left = of('left'), right = of('right'), bottom = of('bottom'), slide = list[1];
  const reach = Math.min(1, cam.width / 640), shown = Math.min(1, (e - 0.3) * 2.5);
  let html = '';
  if (e > 0.3) for (const [part, text, point, dx, dy] of [
    ['face', 'Front', [front.x0 + 3, front.y1, front.z0], -10, -50],
    ['joint', 'Tails', [right.x1, 3, right.z0 + 0.4], 64, -14],
    ['joint', 'Pins', [inner.x1, 2.05, inner.z0 + 0.6], 46, 52],
    ['groove', 'Groove', [left.x1, 0.75, left.z0 + 11], -24, -70],
    ['bottom', 'Bottom', [11, bottom.y1, (bottom.z0 + bottom.z1) / 2], 8, -48],
    ['slide', 'Slide', [slide.x1, slide.y0, slide.z0 + 9], 60, 34]
  ]) {
    const [x, y] = flat(point), ax = view.x + x * view.s, ay = view.y + y * view.s;
    const lx = Math.max(34, Math.min(cam.width - 34, ax + dx * reach)), ly = Math.max(14, Math.min(cam.height - 14, ay + dy * reach));
    g.globalAlpha = shown;
    g.strokeStyle = g.fillStyle = part === lit ? PENCIL : '#1d2522';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(lx, ly);
    g.stroke();
    g.beginPath();
    g.arc(ax, ay, part === lit ? 6 : 3.5, 0, 7);
    g.fill();
    g.globalAlpha = 1;
    html += `<span class="${part === lit ? 'lit' : ''}" style="left:${lx.toFixed(1)}px;top:${ly.toFixed(1)}px;opacity:${shown}">${text}</span>`;
  }
  tags.innerHTML = html;
}

let drawerFrame = 0, gliding = 0;
const drawerSoon = () => { drawerFrame = drawerFrame || requestAnimationFrame(() => { drawerFrame = 0; drawDrawer(); }); };
function glide(target) {
  cancelAnimationFrame(gliding);
  const start = +pull.value, began = performance.now();
  if (calm) { pull.value = target; drawDrawer(); return; }
  const step = now => {
    const t = Math.min(1, Math.max(0, now - began) / 900);
    pull.value = start + (target - start) * t * t * (3 - 2 * t);
    drawDrawer();
    if (t < 1) gliding = requestAnimationFrame(step);
  };
  gliding = requestAnimationFrame(step);
}

/* hands */
function dragging(element, down, move) {
  element.setPointerCapture(down.pointerId);
  element.classList.add('held');
  const done = () => { element.classList.remove('held'); element.removeEventListener('pointermove', move); };
  element.addEventListener('pointermove', move);
  element.addEventListener('pointerup', done, { once: true });
  element.addEventListener('pointercancel', done, { once: true });
}

for (const id of ['drop', 'fall', 'lean']) {
  $(`#${id}`).addEventListener('input', event => { room[id] = +event.target.value; soon(); });
}
for (const grip of $$('.grip')) {
  grip.addEventListener('pointerdown', down => {
    down.preventDefault();
    const id = grip.dataset.grip, start = room[id], most = +$(`#${id}`).max;
    dragging(grip, down, event => {
      const travel = id === 'lean' ? down.clientX - event.clientX : event.clientY - down.clientY;
      room[id] = Math.round(Math.max(0, Math.min(most, start + travel / 48)) * 16) / 16;
      soon();
    });
  });
}
$$('input[name="kind"]').forEach(radio => radio.addEventListener('change', () => swap(radio.value)));
for (const [name, choices] of [['wood', WOODS], ['metal', METALS], ['stone', STONES]]) {
  const choose = () => {
    pick[name] = $(`input[name="${name}"]:checked`).value;
    $(`#${name}-say`).textContent = choices[pick[name]].say;
  };
  $$(`input[name="${name}"]`).forEach(radio => radio.addEventListener('change', () => { choose(); redraw(); }));
  choose();
}

pull.addEventListener('input', () => { cancelAnimationFrame(gliding); drawerSoon(); });
drawer.addEventListener('pointerdown', down => {
  cancelAnimationFrame(gliding);
  const start = +pull.value, slope = down.pointerType === 'mouse' ? 0.6 : 0; // a swipe down only scrolls
  dragging(drawer, down, event => {
    const travel = (down.clientX - event.clientX) + (event.clientY - down.clientY) * slope;
    pull.value = start + travel / drawer.clientWidth * 170;
    drawerSoon();
  });
});
const partButtons = $$('.parts button');
partButtons.forEach(button => button.addEventListener('click', () => {
  const on = button.getAttribute('aria-pressed') !== 'true';
  partButtons.forEach(other => other.setAttribute('aria-pressed', String(on && other === button)));
  if (on && pull.value < 100) glide(100); else drawDrawer();
}));

/* the request */
const form = $('#ask'), sent = $('#sent');
const checks = {
  name: value => value.length > 1 ? '' : 'Tell us who to ask for.',
  reach: value => /\S+@\S+\.\S+/.test(value) || value.replace(/\D/g, '').length >= 10 ? '' : 'Give us a phone number with its area code, or an email.',
  street: value => value.length > 4 ? '' : 'Which street and town is the kitchen on?'
};
function check(name) {
  const input = form.elements[name], problem = checks[name](input.value.trim());
  input.setAttribute('aria-invalid', String(Boolean(problem)));
  $(`#${name}-err`).textContent = problem;
  return !problem;
}
for (const name of Object.keys(checks)) {
  form.elements[name].addEventListener('input', () => { if (form.elements[name].getAttribute('aria-invalid') === 'true') check(name); });
}
form.addEventListener('submit', event => {
  event.preventDefault();
  const bad = Object.keys(checks).filter(name => !check(name));
  if (bad.length) { form.elements[bad[0]].focus(); return; }
  $('#sent-title').textContent = `Got it, ${form.elements.name.value.trim().split(/\s+/)[0]}. Your wall is written down.`;
  form.hidden = true;
  sent.hidden = false;
  sent.focus();
});
$('#again').addEventListener('click', () => {
  sent.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});

let lastWidth = 0;
new ResizeObserver(() => {
  if (document.documentElement.clientWidth === lastWidth) return;
  lastWidth = document.documentElement.clientWidth;
  sizeWall();
  redraw();
}).observe(document.documentElement);
