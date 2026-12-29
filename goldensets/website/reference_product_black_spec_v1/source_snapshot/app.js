// Datum Nadir: one watch on a workbench.
// Every layer is painted once on a canvas. After that only transforms move it.
'use strict';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 899px)');
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const TAU = Math.PI * 2;
const R = 200;                 // case radius in drawing units. This example is 38 mm, so 19 mm = 200
const FULL_HOURS = 40;         // this example's spring

/* ---------- small drawing helpers ---------- */

function seeded(n) {
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

function noiseTile(strength) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 160;
  const g = tile.getContext('2d'), data = g.createImageData(160, 160), rnd = seeded(91);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = rnd() > 0.5 ? 255 : 0;
    data.data.set([v, v, v, rnd() * strength], i);
  }
  g.putImageData(data, 0, 0);
  return tile;
}

const fineNoise = noiseTile(62);

// grain at one device pixel whatever the drawing scale is
function grain(g, path, alpha = 1, size = 1) {
  const pattern = g.createPattern(fineNoise, 'repeat');
  pattern.setTransform(new DOMMatrix().scale(size / g.px));
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = pattern;
  g.fill(path);
  g.restore();
}

function stops(gradient, list) {
  for (let i = 0; i < list.length; i += 2) gradient.addColorStop(list[i], list[i + 1]);
  return gradient;
}
const linear = (g, x0, y0, x1, y1, list) => stops(g.createLinearGradient(x0, y0, x1, y1), list);
const radial = (g, x, y, r0, r1, list) => stops(g.createRadialGradient(x, y, r0, x, y, r1), list);

function disc(x, y, r) {
  const p = new Path2D();
  p.arc(x, y, r, 0, TAU);
  return p;
}

function ring(g, r, width, style, x = 0, y = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.lineWidth = width;
  g.strokeStyle = style;
  g.stroke();
}

function fill(g, path, style) {
  g.fillStyle = style;
  g.fill(path);
}

// a polished chamfer: bright where the window catches it, dark between
function polish(g, turn = 0) {
  return stops(g.createConicGradient(turn, 0, 0), [
    0, '#8b8a84', .1, '#f8f7f0', .2, '#6d6c66', .38, '#54534e', .5, '#bcbab2',
    .62, '#ffffff', .72, '#8a8983', .86, '#4d4c47', 1, '#8b8a84']);
}

function spaced(g, text, x, y, gap) {
  const widths = [...text].map((c) => g.measureText(c).width);
  let at = x - (widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  [...text].forEach((c, i) => {
    g.fillText(c, at, y);
    at += widths[i] + gap;
  });
}

function arcText(g, text, radius, middle, outward, gap) {
  const chars = [...text];
  const widths = chars.map((c) => g.measureText(c).width + gap);
  const sweep = widths.reduce((a, b) => a + b, 0) / radius;
  const way = outward ? 1 : -1;
  let angle = middle - (way * sweep) / 2;
  chars.forEach((c, i) => {
    const at = angle + (way * widths[i]) / radius / 2;
    g.save();
    g.translate(Math.cos(at) * radius, Math.sin(at) * radius);
    g.rotate(at + (way * Math.PI) / 2);
    g.fillText(c, 0, 0);
    g.restore();
    angle += (way * widths[i]) / radius;
  });
}

/* ---------- strap, lugs, case ---------- */

const LUG = new Path2D('M104 -168 L105 -229 C106 -247 128 -250 137 -234 C154 -202 170 -150 174 -94 L112 -110 Z');

function mirrored(path, sx, sy) {
  const p = new Path2D();
  p.addPath(path, new DOMMatrix([sx, 0, 0, sy, 0, 0]));
  return p;
}

function strapHalf(way, len) {
  const p = new Path2D(), tail = way > 0 && len < 800;
  p.moveTo(-105, way * 150);
  p.lineTo(105, way * 150);
  p.bezierCurveTo(105, way * 300, 93, way * 420, 90, way * (tail ? len - 60 : len));
  if (tail) {
    p.quadraticCurveTo(86, len - 18, 0, len);
    p.quadraticCurveTo(-86, len - 18, -90, len - 60);
  } else {
    p.lineTo(-90, way * len);
  }
  p.bezierCurveTo(-93, way * 420, -105, way * 300, -105, way * 150);
  p.closePath();
  return p;
}

function leather(g, len, underside) {
  const body = underside
    ? [0, '#4e3526', .15, '#94704f', .5, '#a98360', .85, '#8e6a4a', 1, '#452e20']
    : [0, '#2b1a10', .12, '#5b3a26', .42, '#77523a', .72, '#5e3c28', 1, '#27180e'];
  for (const way of [-1, 1]) {
    const half = strapHalf(way, len);
    fill(g, half, linear(g, -105, 0, 105, 0, body));
    grain(g, half, underside ? .55 : .75, 1.7);
    g.save();
    g.clip(half);
    // the case shades the leather where it goes under
    g.fillStyle = linear(g, 0, way * 190, 0, way * 300, [0, '#1208048c', 1, '#12080400']);
    g.fillRect(-120, Math.min(way * 190, way * 300), 240, 110);
    g.restore();
    for (const side of [-1, 1]) {
      const stitch = new Path2D();
      stitch.moveTo(side * 90, way * 190);
      stitch.bezierCurveTo(side * 90, way * 300, side * 78, way * 420, side * 76, way * (len < 800 ? len - 62 : len));
      g.setLineDash([15, 10]);
      g.lineCap = 'round';
      g.lineWidth = 3.6;
      g.strokeStyle = '#1a0e08a0';
      g.save();
      g.translate(1.5, 2);
      g.stroke(stitch);
      g.restore();
      g.strokeStyle = underside ? '#5a3d29' : '#d8c6a4';
      g.stroke(stitch);
      g.setLineDash([]);
    }
  }
  // keeper on the upper strap, holes on the lower one
  if (len > 500) {
    const keeper = new Path2D();
    keeper.roundRect(-105, -505, 210, 40, 8);
    g.fillStyle = '#0d060355';
    g.fillRect(-99, -468, 198, 9);
    fill(g, keeper, linear(g, 0, -505, 0, -465, [0, '#7d5940', .4, '#5a3925', 1, '#2d1c11']));
    grain(g, keeper, .6, 1.7);
  }
  for (let y = 400; y < Math.min(len - 90, 640); y += 46) {
    fill(g, disc(0, y, 9), '#c9b08a55');
    fill(g, disc(0, y + 1.5, 7.5), '#1b0f08');
  }
  if (len < 800) buckle(g, 10 - len);
}

function buckle(g, top) {
  const frame = new Path2D();
  frame.roundRect(-112, top - 8, 224, 62, 20);
  frame.roundRect(-84, top + 10, 168, 26, 8);
  g.fillStyle = linear(g, -110, top, 110, top + 60, [0, '#dddbd3', .5, '#96948d', 1, '#5b5a54']);
  g.fill(frame, 'evenodd');
  g.fillStyle = linear(g, 0, top, 0, top + 62, [0, '#c4c2ba', 1, '#6a6963']);
  g.fillRect(-6, top + 2, 12, 56);
}

function bracelet(g, len) {
  for (const way of [-1, 1]) {
    for (let at = 176; at < len; at += 43) {
      const y = way > 0 ? at : -at - 40;
      const half = 104 - Math.min(16, (at - 176) / 30);
      for (const [x, w, lift] of [[-half, half * .52, 0], [-half * .46, half * .92, 1], [half * .48, half * .52, 0]]) {
        const link = new Path2D();
        link.roundRect(x, y, w, 40, 7);
        fill(g, link, linear(g, 0, y, 0, y + 40, lift ? [0, '#dcdbd4', .35, '#a9a8a1', 1, '#66655f'] : [0, '#bebdb6', .4, '#8f8e88', 1, '#55544f']));
        grain(g, link, .45);
      }
    }
  }
}

function lugs(g) {
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const lug = mirrored(LUG, sx, sy);
    fill(g, lug, linear(g, -150, -170, 150, 170, [0, '#d8d6ce', .45, '#98968f', 1, '#57564f']));
    grain(g, lug, .6);
    g.save();
    g.clip(lug);
    g.lineWidth = 13;
    const tone = sy > 0 ? (sx < 0 ? '253,252,245' : '188,186,176') : (sx < 0 ? '226,224,214' : '84,83,76');
    g.strokeStyle = linear(g, 0, -235 * sy, 0, -100 * sy, [0, `rgb(${tone})`, .55, `rgb(${tone})`, 1, `rgba(${tone},0)`]);
    g.stroke(mirrored(new Path2D('M108 -244 C118 -250 131 -246 137 -234 C154 -202 170 -150 174 -94'), sx, sy));
    g.lineWidth = 3;
    g.strokeStyle = '#2b2a2650';
    g.stroke(mirrored(new Path2D('M105 -110 L105 -229'), sx, sy));
    g.restore();
  }
}

function caseFront(g) {
  const body = disc(0, 0, R);
  fill(g, body, linear(g, -150, -170, 150, 170, [0, '#d8d6ce', .45, '#98968f', 1, '#57564f']));
  grain(g, body, .6);
  ring(g, R - 2.5, 4.5, polish(g, 2.4));
  lugs(g);
  ring(g, R - 7, 1.6, '#3f3e3960');
  const bezel = disc(0, 0, R - 8);
  fill(g, bezel, linear(g, -130, -165, 140, 165, [0, '#c4c2ba', .55, '#8d8b84', 1, '#77756e']));
  grain(g, bezel, .65);
  ring(g, 176, 3.4, polish(g, 5.6));
  fill(g, disc(0, 0, 174), linear(g, -125, -125, 125, 125, [0, '#1d1d1a', .5, '#5f5e58', 1, '#c9c7bd']));
}

/* ---------- dial ---------- */

// numerals drawn for this dial, on a 10 by 16 grid
const GLYPHS = {
  1: 'M2.2 3.6 L6.2 0 L6.2 16',
  2: 'M1 4.4 C1 -1.4 9.2 -1.4 9.2 4.2 C9.2 7.6 5 10 1 16 L9.6 16',
  3: 'M1.2 0 L9 0 L4.6 6.4 C11.4 5.8 11.4 16 4.8 16 C2.9 16 1.6 15.2 .8 14.2',
  6: 'M7.8 0 C3.4 3.6 .6 7.4 .6 11.2 C.6 17.6 9.4 17.6 9.4 11.2 C9.4 5.6 2.6 5 .9 9.2',
  9: 'M2.2 16 C6.6 12.4 9.4 8.6 9.4 4.8 C9.4 -1.6 .6 -1.6 .6 4.8 C.6 10.4 7.4 11 9.1 6.8'
};

function numeral(g, text, x, y) {
  const s = 2.15, wide = [...text].length * 10 + (text.length - 1) * 3.4;
  [...text].forEach((c, i) => {
    g.save();
    g.translate(x - (wide * s) / 2 + i * 13.4 * s, y - 8 * s);
    g.scale(s, s);
    const path = new Path2D(GLYPHS[c]);
    g.lineCap = g.lineJoin = 'round';
    g.translate(.7, 1);
    g.lineWidth = 2.7;
    g.strokeStyle = '#000000b0';
    g.stroke(path);
    g.translate(-.7, -1);
    g.strokeStyle = linear(g, 0, 0, 10, 16, [0, '#ffffff', .55, '#e4e4da', 1, '#b9bbb2']);
    g.stroke(path);
    g.restore();
  });
}

function baton(g, angle) {
  g.save();
  g.rotate(angle);
  g.fillStyle = '#00000090';
  g.fillRect(-3, -148, 10, 27);
  g.fillStyle = '#f7f7f0';
  g.fillRect(-5, -151, 5, 27);
  g.fillStyle = '#a9aca3';
  g.fillRect(0, -151, 5, 27);
  g.restore();
}

function dial(g) {
  const face = disc(0, 0, 168);
  fill(g, face, radial(g, -55, -75, 0, 290, [0, '#41504b', .45, '#27322f', 1, '#111715']));
  grain(g, face, .42);
  fill(g, face, radial(g, 8, 10, 138, 170, [0, '#0000', 1, '#000000a0']));
  for (let i = 0; i < 240; i++) {
    const five = i % 20 === 0, second = i % 4 === 0;
    g.save();
    g.rotate((i / 240) * TAU);
    g.fillStyle = five ? '#f4f4ec' : second ? '#d5d8cf' : '#8f978f';
    g.fillRect(five ? -1.3 : second ? -.7 : -.45, -163, five ? 2.6 : second ? 1.4 : .9, five ? 9 : second ? 7 : 3.6);
    g.restore();
  }
  for (const i of [1, 2, 4, 5, 7, 8, 10, 11]) baton(g, (i / 12) * TAU);
  numeral(g, '12', 0, -129);
  numeral(g, '3', 133, 0);
  numeral(g, '6', 0, 129);
  numeral(g, '9', -133, 0);

  // the datum mark from engineering drawings: a filled triangle on a line
  g.fillStyle = '#eceee4';
  g.fillRect(-13, -87, 26, 2);
  g.beginPath();
  g.moveTo(-7, -86);
  g.lineTo(7, -86);
  g.lineTo(0, -97);
  g.fill();
  g.textBaseline = 'middle';
  g.font = '600 21px "Instrument Sans", sans-serif';
  spaced(g, 'DATUM', 0, -68, 6);
  g.font = '500 16px "Instrument Sans", sans-serif';
  spaced(g, 'NADIR', 0, 58, 5.5);
  g.fillStyle = '#aab3aa';
  g.font = '500 9.5px "Instrument Sans", sans-serif';
  spaced(g, 'HAND-WOUND', 0, 76, 2.6);
}

function dateWindow(g) {
  const hole = new Path2D();
  hole.roundRect(-25, 104, 50, 46, 4);
  fill(g, hole, '#eceee6');
  g.lineWidth = 4;
  g.strokeStyle = linear(g, -25, 104, 25, 150, [0, '#57564f', 1, '#eceae2']);
  g.stroke(hole);
  const day = new Date(Date.now() - 2 * 864e5).getDate();   // two days in a drawer
  g.fillStyle = '#16201d';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 29px "Instrument Sans", sans-serif';
  g.fillText(day, 0, 129);
}

/* ---------- hands ---------- */

function handShape(g, kind, shadow) {
  if (kind === 'second') {
    g.fillStyle = shadow || '#e8763c';
    g.fillRect(-1.5, -160, 3, 196);
    g.fill(disc(0, 30, 7));
    g.fill(disc(0, 0, 9));
    return;
  }
  const [long, wide] = kind === 'hour' ? [98, 10] : [150, 8];
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(0, -long - 6);
    g.lineTo(side * wide * .55, -long + 16);
    g.lineTo(side * wide, -10);
    g.lineTo(side * 4, 24);
    g.lineTo(0, 24);
    g.closePath();
    g.fillStyle = shadow || (side < 0 ? '#fbfbf6' : '#abaea6');
    g.fill();
  }
  if (!shadow) {
    g.fillStyle = '#3c4642';
    g.fillRect(-1.1, -long + 26, 2.2, long - 52);
  }
}

function buildHands(parent, s) {
  const hands = [];
  for (const kind of ['hour', 'minute', 'second']) {
    const lift = { hour: 5, minute: 8, second: 11 }[kind];
    const shadow = layer(parent, -170, -170, 340, 340, s, 'hand');
    shadow.shadowColor = '#000000a6';
    shadow.shadowBlur = 6 * shadow.px;
    shadow.shadowOffsetX = 1000 * shadow.px;
    shadow.translate(-1000, 0);
    handShape(shadow, kind, '#000');
    const top = layer(parent, -170, -170, 340, 340, s, 'hand');
    handShape(top, kind);
    hands.push({ kind, el: top.canvas, shade: shadow.canvas, offset: `translate(${lift * s * .7}px, ${lift * s}px)` });
  }
  const cap = layer(parent, -14, -14, 28, 28, s);
  fill(cap, disc(0, 0, 8), radial(cap, -3, -3, 0, 11, [0, '#ffffff', .6, '#b7b9b1', 1, '#5b5e58']));
  fill(cap, disc(0, 0, 2.4), '#2c302d');
  return hands;
}

/* ---------- crystal ---------- */

function windowReflection(g, strength) {
  const panes = [
    'M-134 -62 Q-126 -108 -90 -136 L-70 -108 Q-97 -90 -106 -52 Z',
    'M-82 -141 Q-55 -157 -22 -160 L-19 -126 Q-43 -123 -63 -112 Z',
    'M-100 -41 Q-91 -80 -64 -101 L-43 -73 Q-61 -60 -71 -31 Z',
    'M-57 -104 Q-41 -115 -18 -118 L-15 -85 Q-28 -83 -38 -77 Z'
  ];
  g.save();
  g.shadowColor = `rgba(236,246,250,${strength})`;
  g.shadowBlur = 7 * g.px;
  g.shadowOffsetX = 1000 * g.px;
  g.translate(-1000, 0);
  g.fillStyle = '#000';
  for (const pane of panes) g.fill(new Path2D(pane));
  g.restore();
}

function topReflection(g) {
  windowReflection(g, .5);
  g.lineCap = 'round';
  for (const [r, from, to, width, alpha] of [[161, 3.5, 4.3, 3, .55], [160, .35, 1.15, 5, .2]]) {
    g.beginPath();
    g.arc(0, 0, r, from, to);
    g.lineWidth = width;
    g.strokeStyle = `rgba(255,255,255,${alpha})`;
    g.stroke();
  }
}

// with nothing coated, the underside throws a second window over the dial
function underReflection(g) {
  g.save();
  g.translate(44, 66);
  windowReflection(g, .55);
  g.restore();
  g.save();
  g.rotate(.18);
  g.scale(1.12, 1.12);
  windowReflection(g, .3);
  g.restore();
}

// a coating on top, a year later: purple bloom, and streaks through it that do not polish out
function scratchedCoating(g) {
  const rnd = seeded(5);
  fill(g, disc(0, 0, 168), linear(g, -150, -150, 150, 150, [0, '#8d7fd24a', .5, '#8d7fd210', 1, '#5c9d9a38']));
  g.lineCap = 'round';
  for (let i = 0; i < 75; i++) {
    const x = (rnd() - .5) * 300, y = (rnd() - .5) * 300;
    const angle = .5 + (rnd() - .5) * (i % 3 ? .5 : 3), long = 6 + rnd() * rnd() * 90;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(angle) * long * .5, y + Math.sin(angle) * long * .5 + 4,
      x + Math.cos(angle) * long, y + Math.sin(angle) * long);
    g.lineWidth = .5 + rnd() * 1.1;
    g.strokeStyle = `rgba(225,214,255,${.25 + rnd() * .6})`;
    g.stroke();
  }
}

/* ---------- crown ---------- */

function drawCrown(g, turned, flip) {
  g.save();
  g.clearRect(flip ? -290 : 180, -60, 110, 120);
  if (flip) g.scale(-1, 1);
  const shape = new Path2D();
  shape.roundRect(208, -37, 37, 74, [5, 12, 12, 5]);
  g.fillStyle = linear(g, 0, -16, 0, 16, [0, '#e4e2da', .5, '#77756e', 1, '#3a3935']);
  g.fillRect(190, -15, 22, 30);
  g.fillStyle = '#2b2a2670';
  for (let x = 196; x < 210; x += 4) g.fillRect(x, -15, 1.6, 30);
  fill(g, shape, linear(g, 0, -37, 0, 37, [0, '#8f8d86', .22, '#e9e7df', .55, '#9b9991', 1, '#3f3e39']));
  grain(g, shape, .5);
  g.save();
  g.clip(shape);
  // flutes run round the barrel, so they travel as it turns
  for (let i = 0; i < 26; i++) {
    const at = turned + (i / 26) * TAU, facing = Math.cos(at);
    if (facing < .06) continue;
    const y = Math.sin(at) * 38;
    g.fillStyle = `rgba(30,29,26,${.3 + .45 * facing})`;
    g.fillRect(210, y - 2.4 * facing, 26, 3.6 * facing);
    g.fillStyle = `rgba(255,253,244,${.5 * facing})`;
    g.fillRect(210, y + 1.2 * facing, 26, 1.3 * facing);
  }
  g.restore();
  g.fillStyle = linear(g, 0, -37, 0, 37, [0, '#f6f4ec', .5, '#b9b7af', 1, '#5c5b55']);
  g.fillRect(237, -34, 3, 68);
  g.restore();
}

/* ---------- a year of marks ---------- */

// [month, x1, y1, x2, y2, width]
const MARKS = [
  [1, 111, 217, 128, 203, 3], [1, 115, 223, 126, 216, 1.6],
  [3, 184, -64, 196, -30, 2.6], [4, -122, -236, -141, -214, 1.8],
  [6, -158, -100, -130, -134, 1.8], [6, -154, -86, -137, -112, 1.2], [6, -168, -82, -160, -96, 1.2],
  [7, 60, 187, 92, 172, 2], [8, -112, 222, -128, 200, 2.2], [10, 132, -130, 152, -108, 1.8],
  [11, -40, 192, -8, 196, 1.4]
];

function yearOfMarks(g, month) {
  g.clearRect(-330, -460, 660, 920);
  if (!month) return;
  const rnd = seeded(33);
  g.lineCap = 'round';
  const line = (x1, y1, x2, y2, width) => {
    for (const [dx, colour, w] of [[1.3, '#2b2a2690', width], [0, '#fffef8', width * .72]]) {
      g.beginPath();
      g.moveTo(x1 + dx, y1 + dx);
      g.lineTo(x2 + dx, y2 + dx);
      g.lineWidth = w;
      g.strokeStyle = colour;
      g.stroke();
    }
  };
  // hairlines all over the metal, a few more each month
  g.globalAlpha = .6;
  for (let i = 0; i < 150; i++) {
    const when = 1 + rnd() * 11, r = 179 + rnd() * 18, at = i % 3 ? .2 + rnd() * 2.6 : rnd() * TAU;
    const x = Math.cos(at) * r, y = Math.sin(at) * r, lean = at + 1.4 + rnd() * .9, long = 3 + rnd() * 9;
    if (when <= month) line(x, y, x + Math.cos(lean) * long, y + Math.sin(lean) * long, .35 + rnd() * .5);
  }
  g.globalAlpha = 1;
  // a real knock is a bundle of fine scores: thin at both ends, never quite parallel, bright on one lip and dark on the other
  const knock = (x1, y1, x2, y2, width) => {
    const long = Math.hypot(x2 - x1, y2 - y1), nx = (y1 - y2) / long, ny = (x2 - x1) / long;
    for (let k = 0; k < Math.round(width * 3); k++) {
      const off = (rnd() - .5) * width * 3.2, a = rnd() * .3, b = 1 - rnd() * .35, bow = (rnd() - .5) * 3, fat = .5 + rnd() * width * .32;
      const px = (u, o) => x1 + (x2 - x1) * u + nx * (off + o), py = (u, o) => y1 + (y2 - y1) * u + ny * (off + o), mid = (a + b) / 2;
      for (const [shift, colour] of [[.9, 'rgba(34,32,27,.5)'], [0, `rgba(255,254,247,${.55 + rnd() * .4})`]]) {
        g.beginPath();
        g.moveTo(px(a, shift), py(a, shift));
        g.quadraticCurveTo(px(mid, bow + fat + shift), py(mid, bow + fat + shift), px(b, shift), py(b, shift));
        g.quadraticCurveTo(px(mid, bow - fat + shift), py(mid, bow - fat + shift), px(a, shift), py(a, shift));
        g.fillStyle = colour;
        g.fill();
      }
    }
  };
  for (const [when, x1, y1, x2, y2, width] of MARKS) if (when <= month) knock(x1, y1, x2, y2, width);
  const newest = MARKS.filter((mark) => mark[0] <= month).pop();
  if (newest && month < 12) {
    const [, x1, y1, x2, y2] = newest;
    ring(g, Math.hypot(x2 - x1, y2 - y1) / 2 + 17, 3, '#e8763c', (x1 + x2) / 2, (y1 + y2) / 2);
  }
  // edges that get touched burnish to a shine
  const shine = Math.max(0, month - 5) / 7;
  for (const [at, span] of [[2.7, .7], [.55, .45], [-1.1, .3]]) {
    g.lineCap = 'butt';
    for (let k = 0; k < 9; k++) {
      g.beginPath();
      g.arc(0, 0, 195, at + span * k * .055, at + span * (1 - k * .055));
      g.lineWidth = 5 - k * .3;
      g.strokeStyle = `rgba(255,253,240,${.13 * shine})`;
      g.stroke();
    }
    g.lineCap = 'round';
  }
  // and the leather creases where the buckle holds it
  if (month >= 4) {
    for (const [y, dark] of [[-318, 1], [-334, .6], [300, .7], [322, .4]]) {
      const depth = dark * Math.min(1, (month - 3) / 7);
      g.beginPath();
      g.moveTo(-96, y);
      g.bezierCurveTo(-40, y + 9, 30, y - 6, 96, y + 3);
      g.lineWidth = 6;
      g.strokeStyle = `rgba(22,11,5,${.7 * depth})`;
      g.stroke();
      g.translate(0, 5);
      g.lineWidth = 2;
      g.strokeStyle = `rgba(196,150,112,${.6 * depth})`;
      g.stroke();
      g.translate(0, -5);
    }
  }
}

/* ---------- the back and the movement ---------- */

const BARREL = new Path2D('M-140.6 19.8 A142 142 0 0 1 71 -123 C34 -92 40 -24 -6 -8 C-52 8 -82 -10 -140.6 19.8 Z');
const TRAIN = new Path2D('M92 -108 A142 142 0 0 1 112 87 C72 54 98 22 52 2 C18 -14 44 -66 92 -108 Z');
const COCK = new Path2D('M96 105 A142 142 0 0 1 48 134 L22 84 C14 68 20 50 36 48 C54 46 62 66 56 80 Z');

function bevelled(g, path, stripes) {
  g.save();
  g.translate(3, 4);
  fill(g, path, '#14130f66');
  g.restore();
  fill(g, path, '#bdbcb4');
  g.save();
  g.clip(path);
  g.rotate(-.62);
  for (let x = -220; x < 220; x += 25) {
    g.fillStyle = linear(g, x, 0, x + 25, 0, [0, '#8f8e87', .4, stripes || '#e9e8e0', 1, '#a9a8a0']);
    g.fillRect(x, -220, 25.5, 440);
  }
  g.restore();
  grain(g, path, .35);
  g.lineWidth = 3;
  g.strokeStyle = linear(g, -120, -120, 120, 120, [0, '#ffffff', .5, '#dddcd4', 1, '#6a6962']);
  g.stroke(path);
}

function screw(g, x, y, r, slot) {
  fill(g, disc(x, y, r + 2.5), '#77766f');
  fill(g, disc(x, y, r), radial(g, x - r / 3, y - r / 3, 0, r * 1.5, [0, '#7ea2ee', .45, '#274a9c', 1, '#101f4c']));
  g.save();
  g.translate(x, y);
  g.rotate(slot);
  g.fillStyle = '#0a1230';
  g.fillRect(-r, -1.3, r * 2, 2.6);
  g.restore();
}

function jewel(g, x, y, r = 6) {
  fill(g, disc(x, y, r + 5), radial(g, x - 3, y - 3, 0, r + 7, [0, '#fff0c0', .6, '#c49a4c', 1, '#7a5a22']));
  fill(g, disc(x, y, r), radial(g, x - 2, y - 2, 0, r * 1.2, [0, '#ff9aa8', .4, '#c11f45', 1, '#56051c']));
  fill(g, disc(x, y, r * .28), '#2a0009');
}

function toothed(g, x, y, r, teeth, colours) {
  g.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const at = (i / (teeth * 2)) * TAU, out = i % 2 ? r - 4.5 : r;
    g.lineTo(x + Math.cos(at) * out, y + Math.sin(at) * out);
    g.lineTo(x + Math.cos(at + .62 * (Math.PI / teeth)) * out, y + Math.sin(at + .62 * (Math.PI / teeth)) * out);
  }
  g.closePath();
  g.fillStyle = stops(g.createConicGradient(0, x, y), colours);
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = '#3b3a34';
  g.stroke();
  for (let k = 8; k < r - 8; k += 4.5) ring(g, k, 1, k % 9 < 4.5 ? '#ffffff38' : '#00000022', x, y);
}

const STEEL = [0, '#8c8b84', .12, '#f1f0ea', .3, '#8f8e87', .5, '#d9d8d0', .62, '#fbfaf4', .8, '#86857e', 1, '#8c8b84'];
const BRASS = [0, '#9c7a35', .15, '#f6dd98', .35, '#a8853d', .55, '#e8cc84', .7, '#fdebb0', .85, '#93722f', 1, '#9c7a35'];

function caseBack(g) {
  const body = disc(0, 0, R);
  fill(g, body, linear(g, -150, -170, 150, 170, [0, '#d2d0c8', .45, '#989690', 1, '#5b5a54']));
  grain(g, body, .6);
  ring(g, R - 2.5, 4.5, polish(g, 2.4));
  lugs(g);
  fill(g, disc(0, 0, R - 9), linear(g, -140, -160, 140, 160, [0, '#cbc9c1', .5, '#97958e', 1, '#66655e']));
  grain(g, disc(0, 0, R - 9), .6);
  ring(g, 150, 2, '#3f3e3990');
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i / 6) * TAU);
    g.fillStyle = '#34332e';
    g.fillRect(183, -10, 13, 20);
    g.fillStyle = '#f1efe680';
    g.fillRect(183, 9, 13, 2);
    g.restore();
  }
  fill(g, disc(0, 0, 148), '#1b1b17');
}

function movement(g) {
  const plate = disc(0, 0, 144);
  fill(g, plate, linear(g, -100, -100, 100, 100, [0, '#d8d7ce', 1, '#85847d']));
  g.save();
  g.clip(plate);
  // perlage: spots laid one over the next, each catching the window on one side
  for (let row = 0; row < 22; row++) {
    for (let col = 0; col < 23; col++) {
      const x = -150 + col * 13.5 + (row % 2) * 6.75, y = -150 + row * 14;
      fill(g, disc(x, y, 10), linear(g, x - 8, y - 8, x + 8, y + 8, [0, '#e9e8e0', .45, '#bebdb4', 1, '#98978f']));
      ring(g, 5, .8, '#ffffff45', x, y);
    }
  }
  g.restore();
  grain(g, plate, .35);
  // the going train, seen under the open part of the plate
  toothed(g, -66, 66, 46, 56, BRASS);
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(-66, 66);
    g.rotate((i / 5) * TAU + .3);
    fill(g, new Path2D('M8 -3 C20 -16 30 -18 32 0 C30 18 20 16 8 3 Z'), '#4b463580');
    g.restore();
  }
  jewel(g, -66, 66, 6);
  toothed(g, -6, 104, 27, 36, BRASS);
  jewel(g, -6, 104, 5);
  bevelled(g, BARREL);
  bevelled(g, TRAIN);
  jewel(g, 92, -38);
  jewel(g, 104, 26);
  jewel(g, 66, -74, 5);
  jewel(g, 40, -20, 4.5);
  screw(g, 116, -54, 9, .7);
  screw(g, 100, 62, 9, -.4);
  screw(g, -122, -20, 9, 1.9);
  screw(g, 40, -110, 9, .2);
  // the click: the little spring you hear while winding
  fill(g, new Path2D('M-104 -74 C-96 -88 -84 -92 -78 -86 L-86 -78 L-92 -78 C-96 -74 -98 -66 -96 -58 L-106 -60 Z'), '#d9d8d0');
  screw(g, -100, -66, 5, 1);
}

function ratchetWheel(g) {
  toothed(g, -42, -56, 52, 54, STEEL);
  screw(g, -42, -56, 12, .5);
}

function crownWheel(g) {
  toothed(g, -102, -6, 25, 26, STEEL);
  screw(g, -102, -6, 7, -.8);
}

function balance(g) {
  g.translate(36, 70);
  for (const [width, colour] of [[11, '#3c2d0c'], [8, '#d4ab55'], [2, '#fff0b8']]) ring(g, 50, width, colour);
  for (let i = 0; i < 3; i++) {
    g.save();
    g.rotate((i / 3) * TAU);
    g.fillStyle = linear(g, -4, 0, 4, 0, [0, '#8a6a27', .5, '#f3d58c', 1, '#8a6a27']);
    g.fillRect(-4, -48, 8, 48);
    for (const x of [-22, 22]) fill(g, disc(x * .7, -47 + Math.abs(x) * .22, 3.6), '#fbe6a8');
    g.restore();
  }
}

function hairspring(g) {
  g.translate(36, 70);
  g.beginPath();
  for (let a = 0; a < TAU * 7; a += .12) {
    const r = 7 + a * .72;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.lineWidth = 1.2;
  g.strokeStyle = '#2c4178';
  g.stroke();
}

function balanceCock(g) {
  bevelled(g, COCK, '#f2f1e9');
  screw(g, 70, 112, 8, 1.2);
  jewel(g, 36, 68, 5);
}

function engraving(g, words) {
  g.clearRect(-200, -200, 400, 400);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '600 15px "Instrument Sans", sans-serif';
  for (const [dx, colour] of [[.9, '#f6f4eb'], [0, '#3a3934']]) {
    g.save();
    g.translate(dx, dx);
    g.fillStyle = colour;
    arcText(g, 'DATUM  NADIR', 167, -Math.PI / 2, true, 4);
    arcText(g, words ? words.toUpperCase() : 'ONE WATCHMAKER', 167, Math.PI / 2, false, words && words.length > 16 ? 1.5 : 3.5);
    g.restore();
  }
}

/* ---------- assembling a watch ---------- */

function layer(parent, x, y, w, h, s, name) {
  const canvas = document.createElement('canvas');
  const px = s * Math.max(dpr, 1);
  canvas.width = Math.ceil(w * px);
  canvas.height = Math.ceil(h * px);
  if (name) canvas.className = name;
  canvas.style.cssText = `left:${x * s}px;top:${y * s}px;width:${w * s}px;height:${h * s}px`;
  parent.append(canvas);
  const g = canvas.getContext('2d');
  g.setTransform(px, 0, 0, px, -x * px, -y * px);
  g.px = px;
  return g;
}

function box(parent, name) {
  const el = document.createElement('div');
  el.className = name;
  parent.append(el);
  return el;
}

function shadowOf(parent, s, len) {
  const g = layer(parent, -330, -len - 60, 660, len * 2 + 120, s * .5, 'shadow');
  g.canvas.style.cssText = `left:${-330 * s}px;top:${(-len - 60) * s}px;width:${660 * s}px;height:${(len * 2 + 120) * s}px`;
  g.shadowColor = '#09150d80';
  g.shadowBlur = 24 * g.px;
  g.shadowOffsetX = 2000 * g.px;
  g.shadowOffsetY = 26 * g.px;
  g.translate(-2000 + 20, 0);
  const all = new Path2D(disc(0, 0, R));
  all.addPath(strapHalf(-1, len));
  all.addPath(strapHalf(1, len));
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) all.addPath(mirrored(LUG, sx, sy));
  all.rect(190, -36, 56, 72);
  fill(g, all, '#000');
}

function buildFront(parent, s, len) {
  const face = box(parent, 'face front');
  const base = layer(face, -250, -len, 500, len * 2, s);
  leather(base, len);
  caseFront(base);
  dial(base);
  const date = layer(face, -40, 90, 80, 76, s, 'date');
  dateWindow(date);
  const marks = layer(face, -210, -370, 420, 740, s);
  const crown = layer(face, 180, -60, 110, 120, s, 'crown');
  drawCrown(crown, 0);
  const hands = buildHands(face, s);
  const glass = box(face, 'glass');
  glass.style.cssText = `left:${-168 * s}px;top:${-168 * s}px;width:${336 * s}px;height:${336 * s}px`;
  const veil = layer(glass, -168, -168, 336, 336, s, 'under');
  veil.canvas.style.left = veil.canvas.style.top = '0';
  fill(veil, disc(0, 0, 168), '#dbe6e63a');
  const low = box(glass, 'glass-mid low');
  underReflection(layer(low, -250, -250, 500, 500, s, 'under'));
  const inner = box(glass, 'glass-mid high');
  const top = layer(inner, -200, -200, 400, 400, s, 'shine');
  topReflection(top);
  const scratched = layer(glass, -168, -168, 336, 336, s, 'scratched');
  scratched.canvas.style.left = scratched.canvas.style.top = '0';
  scratchedCoating(scratched);
  return { face, marks, crown, hands, glass };
}

function buildBack(parent, s, len, metal) {
  const face = box(parent, 'face back');
  const base = layer(face, -250, -len, 500, len * 2, s);
  if (metal) bracelet(base, len);
  else leather(base, len, true);
  caseBack(base);
  const works = layer(face, -150, -150, 300, 300, s);
  movement(works);
  const ratchet = layer(face, -96, -110, 108, 108, s, 'ratchet');
  ratchetWheel(ratchet);
  const idler = layer(face, -129, -33, 54, 54, s, 'idler');
  crownWheel(idler);
  const spring = layer(face, -4, 30, 80, 80, s, 'hairspring');
  hairspring(spring);
  const wheel = layer(face, -22, 12, 116, 116, s, 'balance');
  balance(wheel);
  balanceCock(layer(face, -10, 30, 160, 130, s));
  const words = layer(face, -200, -200, 400, 400, s);
  engraving(words, '');
  const crown = layer(face, -290, -60, 110, 120, s, 'crown');
  drawCrown(crown, 0, true);
  const glass = layer(face, -150, -150, 300, 300, s);
  fill(glass, disc(0, 0, 148), linear(glass, -110, -130, 90, 120, [0, '#ffffff00', .2, '#ffffff30', .32, '#ffffff05', .42, '#ffffff1c', .5, '#ffffff00']));
  ring(glass, 147, 3, polish(glass, 4));
  return { face, ratchet: ratchet.canvas, idler: idler.canvas, crown, words };
}

/* ---------- the watch on the bench ---------- */

const bench = $('bench'), stage = $('stage'), grip = $('grip');
const watch = {};

const state = {
  part: 'wind',
  power: 0,          // 0 to 1 of the spring
  running: false,
  turned: 0,         // crown angle
  woundBy: 0,        // ratchet angle
  everRan: false,
  angles: { hour: 138.5, minute: 222, second: 132 },   // where it stopped
  coating: 'under',
  tip: 0,
  lean: 0,
  position: 'dialup',
  month: 0,
  dated: false
};

function stageScale() {
  const w = stage.clientWidth, h = stage.clientHeight;
  return Math.min(h * (phone.matches ? .56 : .57), w * (phone.matches ? .62 : .54), 520) / (R * 2);
}

function buildStage() {
  const s = stageScale();
  const len = Math.ceil(Math.max(stage.clientWidth, stage.clientHeight) / s / 2) + 130;
  bench.textContent = '';
  watch.s = s;
  watch.shadow = box(bench, 'anchor');
  shadowOf(watch.shadow, s, len);
  watch.tilt = box(bench, 'anchor tilt');
  watch.turn = box(watch.tilt, 'anchor turn');
  watch.front = buildFront(watch.turn, s, len);
  watch.back = buildBack(watch.turn, s, len);
  grip.style.width = `${Math.max(68 * s, 64)}px`;
  grip.style.height = `${Math.max(150 * s, 132)}px`;
  $('cue').style.left = `${227 * s}px`;
  const gaugeBox = document.querySelector('.gauge');
  gaugeBox.style.left = phone.matches ? '' : `${Math.min(stage.clientWidth - 132, stage.clientWidth * .47 + 222 * s)}px`;
  gaugeBox.style.top = phone.matches ? '' : `${stage.clientHeight / 2 + Math.max(150 * s, 132) / 2 + 8}px`;
  showState(false);
  showHands(false);
}

function showHands(sweep) {
  for (const set of [watch.front.hands, wrist.hands]) {
    for (const hand of set || []) {
      const turn = `rotate(${state.angles[hand.kind]}deg)`;
      hand.el.style.transition = hand.shade.style.transition = sweep ? 'transform 1.4s cubic-bezier(.45,0,.15,1)' : 'none';
      hand.el.style.transform = turn;
      hand.shade.style.transform = `${hand.offset} ${turn}`;
    }
  }
}

function setToNow(ahead) {
  const now = new Date(Date.now() + ahead);
  const beat = still.matches ? 0 : Math.floor(now.getMilliseconds() / (1000 / 6)) / 6;
  const second = now.getSeconds() + beat, minute = now.getMinutes() + second / 60;
  const target = { second: second * 6, minute: minute * 6, hour: ((now.getHours() % 12) + minute / 60) * 30 };
  for (const kind in target) {
    state.angles[kind] += (((target[kind] - state.angles[kind]) % 360) + 360) % 360;
  }
}

let ticking = 0;
const onScreen = new Set();

function tick() {
  clearTimeout(ticking);
  ticking = 0;
  if (!state.running || document.hidden || !onScreen.size) return;
  setToNow(0);
  showHands(false);
  const step = still.matches ? 1000 : 1000 / 6;
  ticking = setTimeout(tick, step - (Date.now() % step) + 2);
}

function beat() {
  const alive = state.running && !document.hidden && onScreen.has(stage) && state.part === 'back';
  stage.classList.toggle('beating', alive);
}

function start() {
  state.running = state.everRan = true;
  const sweep = still.matches ? 0 : 1450;
  setToNow(sweep);
  showHands(sweep > 0);
  clearTimeout(ticking);
  ticking = setTimeout(tick, sweep + 30);
  beat();
}

function stop() {
  state.running = false;
  clearTimeout(ticking);
  beat();
}

/* ---------- the spring ---------- */

const gauge = $('spring').getContext('2d');

// a real mainspring: loose it lies against the drum wall, wound it packs round the arbor
function drawSpring() {
  const size = 200, mid = size / 2, turns = 9, gap = 4.6, hub = 16, wall = 80;
  const inner = state.power * (turns - 1), outer = turns - 1 - inner;
  gauge.clearRect(0, 0, size, size);
  toothed(gauge, mid, mid, 99, 64, STEEL);
  fill(gauge, disc(mid, mid, 87), radial(gauge, mid - 20, mid - 25, 0, 130, [0, '#38433d', 1, '#131a16']));
  gauge.beginPath();
  const from = hub + inner * gap, to = wall - outer * gap;
  const total = (inner + 1 + outer) * TAU;
  for (let a = 0; a <= total; a += .08) {
    const turn = a / TAU;
    let r;
    if (turn < inner) r = hub + turn * gap;
    else if (turn > inner + 1) r = to + (turn - inner - 1) * gap;
    else {
      const k = turn - inner, ease = k * k * (3 - 2 * k);
      r = from + (to - from) * ease;
    }
    gauge.lineTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r);
  }
  gauge.lineWidth = 3.1;
  gauge.lineJoin = 'round';
  gauge.strokeStyle = '#e7e9df';
  gauge.stroke();
  gauge.fillStyle = '#c9c8c0';
  gauge.fill(disc(mid, mid, 12));
  gauge.save();
  gauge.translate(mid, mid);
  gauge.rotate(state.power * TAU * 5);
  gauge.fillStyle = '#1d2420';
  gauge.fillRect(-7, -2.5, 14, 5);
  gauge.restore();
}

const say = {
  heading: $('head'), lede: $('lede'), hint: $('hint'), label: $('spring-hours'),
  set(el, text) { if (el.textContent !== text) el.textContent = text; }
};

function showPower() {
  const hours = state.power ? Math.max(1, Math.round(state.power * FULL_HOURS)) : 0;
  drawSpring();
  say.set(say.label, state.running ? `${hours} h left` : 'Stopped');
  grip.setAttribute('aria-valuenow', hours);
  grip.setAttribute('aria-valuetext', state.running ? `${hours} hours of spring` : 'Stopped');
  stage.classList.toggle('stopped', !state.running);
  if (state.running) {
    say.set(say.heading, 'It needs you for half a minute a day.');
    say.set(say.lede, 'Wind it over your coffee and it runs until tomorrow night. That is the whole job.');
  } else if (state.everRan) {
    say.set(say.heading, 'It has stopped again.');
    say.set(say.lede, 'Nothing is wrong. Wind it, set the time and carry on. There is no date to correct.');
  }
  const p = state.power;
  say.set(say.hint,
    p >= .999 ? 'Full. It stops you gently.' :
    p >= .82 ? 'Nearly there.' :
    p >= .5 ? 'Feel it tighten. Each turn takes less.' :
    state.running ? 'It has started. Keep going.' :
    state.everRan ? 'Turn the crown to start it again.' :
    p > 0 ? 'Once more.' :
    'Drag the crown up. Let your thumb slide back and go again.');
  $('after').hidden = !state.everRan;
}

function showCrown() {
  drawCrown(watch.front.crown, state.turned);
  drawCrown(watch.back.crown, state.turned, true);
  watch.back.ratchet.style.transform = `rotate(${state.woundBy}deg)`;
  watch.back.idler.style.transform = `rotate(${-state.woundBy * 2.1}deg)`;
}

// px is how far the thumb went up. The click lets it slide back without winding.
function wind(px) {
  if (px > 0 && state.power >= .999) {
    stage.classList.add('full');
    setTimeout(() => stage.classList.remove('full'), 220);
    return;
  }
  if (px > 0) {
    const gain = Math.min(1 - state.power, px * .0021 * (1 - .66 * state.power));
    state.power += gain;
    if (state.power > .995) state.power = 1;
    state.woundBy += gain * 620;
  }
  state.turned -= px * .021 * (1 - .55 * state.power);
  showCrown();
  if (!state.running && state.power >= .06) start();
  showPower();
}

let screwTimer = 0;
function unscrew() {
  stage.classList.add('unscrewed');
  clearTimeout(screwTimer);
  screwTimer = setTimeout(() => stage.classList.remove('unscrewed'), 1600);
}

let stroking = 0;
function stroke(px) {
  unscrew();
  cancelAnimationFrame(stroking);
  if (still.matches) return wind(px);
  let done = 0;
  const from = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - from) / 240), at = px * k * (2 - k);
    wind(at - done);
    done = at;
    if (k < 1) stroking = requestAnimationFrame(step);
  };
  stroking = requestAnimationFrame(step);
}

let drag = null;
grip.addEventListener('pointerdown', (e) => {
  grip.setPointerCapture(e.pointerId);
  drag = { y: e.clientY, travel: 0 };
  unscrew();
});
grip.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const up = drag.y - e.clientY;
  drag.y = e.clientY;
  drag.travel += Math.abs(up);
  wind(up);
  unscrew();
});
grip.addEventListener('pointerup', () => {
  if (drag && drag.travel < 6) stroke(85);
  drag = null;
});
grip.addEventListener('pointercancel', () => { drag = null; });
grip.addEventListener('keydown', (e) => {
  const way = { ArrowUp: 1, ArrowRight: 1, ' ': 1, Enter: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
  if (!way) return;
  e.preventDefault();
  stroke(way * 85);
});

/* ---------- how it sits ---------- */

const POSITIONS = {
  dialup: [0, 46, 0, 'Flat, dial to the sky. The way it rests on a desk.'],
  dialdown: [1, 46, 0, 'Flat, face down. The balance rides on its other pivot.'],
  crowndown: [0, 0, 90, 'On edge, crown down. Now gravity pulls across the wheel.'],
  crownup: [0, 0, -90, 'On edge, crown up. The same pull, from the other side.'],
  crownleft: [0, 0, 180, 'On edge, crown left. Twelve points down.'],
  crownright: [0, 0, 0, 'On edge, crown right. Twelve points up.']
};

let showingBack = false;

function pose() {
  const part = state.part;
  let back = false, flat = 0, round = 0, rx = 0, ry = 0;
  if (part === 'light') {
    ry = state.tip * 30;
    rx = state.lean * 20 + 5;
  }
  if (part === 'back') {
    back = true;
    if (state.position) {
      const [isBack, f, z] = POSITIONS[state.position];
      back = !!isBack;
      flat = f;
      round = z;
    }
  }
  return { back, turn: `rotateX(${flat}deg) rotate(${round}deg)${part === 'year' ? ' scale(1.13)' : ''}`, rx, ry };
}

function showPose(animate) {
  const { back, turn, rx, ry } = pose();
  watch.tilt.style.transform = `perspective(1500px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  watch.shadow.style.transform = `translate(${-ry * .9}px, ${rx * .9}px) perspective(1500px) ${turn}`;
  // the two surfaces of the glass throw their windows in opposite directions
  const [low, high] = watch.front.glass.querySelectorAll('.glass-mid');
  high.style.transform = `translate(${ry * 4.2 * watch.s}px, ${(20 - rx * 4.4) * watch.s}px)`;
  low.style.transform = `translate(${-ry * 2 * watch.s}px, ${(rx * 2 - 10) * watch.s}px)`;
  const swap = () => {
    watch.front.face.hidden = back;
    watch.back.face.hidden = !back;
    // seen from behind, the crown is on the other side
    grip.style.left = back ? `${-200 * watch.s - grip.offsetWidth}px` : `${200 * watch.s}px`;
    watch.turn.style.transform = `perspective(1500px) ${turn}`;
  };
  if (animate && back !== showingBack && !still.matches) {
    const before = watch.turn.style.transform || 'perspective(1500px)';
    watch.turn.animate([{ transform: `${before} rotateY(0deg)` }, { transform: `${before} rotateY(90deg)` }],
      { duration: 240, easing: 'ease-in' }).onfinish = () => {
      swap();
      watch.turn.animate([{ transform: `perspective(1500px) ${turn} rotateY(-90deg)` }, { transform: `perspective(1500px) ${turn} rotateY(0deg)` }],
        { duration: 330, easing: 'cubic-bezier(.2,.7,.2,1)' });
    };
  } else {
    swap();
  }
  showingBack = back;
}

function showState(animate) {
  stage.dataset.part = state.part;
  stage.dataset.coating = state.coating;
  stage.classList.toggle('dated', state.dated && state.part === 'wind');
  yearOfMarks(watch.front.marks, state.part === 'year' ? state.month : 0);
  showCrown();
  showPose(animate);
  beat();
}

/* ---------- reading ---------- */

const parts = [...document.querySelectorAll('.part')];
let seen = null, queued = false, swept = false;

function read() {
  queued = false;
  const line = window.innerHeight * (phone.matches ? .82 : .55);
  let part = 'wind';
  for (const el of parts) if (el.getBoundingClientRect().top < line) part = el.dataset.part;
  if (part !== state.part) {
    state.part = part;
    if (part === 'back') state.position = null;
    for (const b of document.querySelectorAll('[data-position]')) b.setAttribute('aria-pressed', 'false');
    showState(true);
    // the first time under the window, rock it once so the reflection is seen to move
    if (part === 'light' && !swept && !still.matches) {
      swept = true;
      state.tip = .8;
      showPose();
      setTimeout(() => { state.tip = Number($('tip').value) / 100; showPose(); }, 750);
    }
  }
  // the spring runs down as you read, about a day and a half from top to bottom
  const room = document.documentElement.scrollHeight - window.innerHeight;
  const progress = room > 0 ? window.scrollY / room : 0;
  if (seen === null) seen = progress;
  if (progress > seen) {
    if (state.running) {
      state.power = Math.max(0, state.power - (progress - seen) * .78);
      if (!state.power) stop();
      showPower();
    }
    seen = progress;
  }
}

window.addEventListener('scroll', () => {
  if (!queued) {
    queued = true;
    requestAnimationFrame(read);
  }
}, { passive: true });

/* ---------- controls ---------- */

$('tip').addEventListener('input', (e) => {
  state.tip = e.target.value / 100;
  showPose();
});

function follow(e) {
  if (state.part !== 'light' || e.target === grip) return;
  const r = stage.getBoundingClientRect();
  state.tip = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - .5) * 2.4));
  state.lean = Math.max(-.8, Math.min(.8, (.5 - (e.clientY - r.top) / r.height) * 1.6));
  if (e.pointerType === 'touch') state.lean = 0;
  $('tip').value = Math.round(state.tip * 100);
  showPose();
}
stage.addEventListener('pointermove', follow);
stage.addEventListener('pointerdown', follow);

const COATINGS = {
  none: 'Two windows and a milky haze. You would be tilting your wrist to read it.',
  under: 'One clean window on top, and the dial reads straight through it.',
  both: 'Almost no glare on day one. A year on, the top coating is streaked, and it cannot be polished out.'
};
for (const input of document.querySelectorAll('[name=coating]')) {
  input.addEventListener('change', () => {
    state.coating = input.value;
    $('coat-note').textContent = COATINGS[input.value];
    showState(false);
  });
}

const positionButtons = [...document.querySelectorAll('[data-position]')];
for (const button of positionButtons) {
  button.addEventListener('click', () => {
    state.position = button.dataset.position;
    for (const b of positionButtons) b.setAttribute('aria-pressed', String(b === button));
    $('position-note').textContent = POSITIONS[state.position][3];
    showPose(true);
  });
}

const AGES = [
  'Day one. An even, soft gray all over.',
  'Month one. A desk edge has found the lower lug.',
  'Month two. Fine lines start where your cuff rubs.',
  'Month three. A door frame leaves a bright line beside the crown.',
  'Month four. Another on the upper lug. The strap begins to crease.',
  'Month five. You have stopped checking for new ones.',
  'Month six. Keys in a pocket. Short lines across the bezel.',
  'Month seven. The leather has darkened into two folds.',
  'Month eight. The lower left lug catches a stone wall.',
  'Month nine. The edges you touch are starting to shine.',
  'Month ten. A long mark you can place to the afternoon.',
  'Month eleven. None of them change how it runs.',
  'One year. Matte in the middle, polished by you at the edges.'
];
$('age').addEventListener('input', (e) => {
  state.month = Number(e.target.value);
  $('age-note').textContent = AGES[state.month];
  e.target.setAttribute('aria-valuetext', AGES[state.month]);
  yearOfMarks(watch.front.marks, state.month);
});

$('drawer').addEventListener('click', () => {
  stop();
  state.power = 0;
  showPower();
  grip.focus({ preventScroll: true });
  if (phone.matches) window.scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
});

$('date').addEventListener('click', (e) => {
  state.dated = !state.dated;
  e.currentTarget.setAttribute('aria-pressed', String(state.dated));
  $('date-note').textContent = state.dated
    ? 'The 6 has to go. And after two days in a drawer the date is wrong until you thumb it round.'
    : '';
  stage.classList.toggle('dated', state.dated);
  if (state.dated && phone.matches) window.scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
});

/* ---------- true size ---------- */

const wrist = {}, scale = $('scale');
const BIGGEST = 8;

function sizeCard() {
  const mm = Number(scale.value), card = $('card');
  const [w, h] = phone.matches ? [53.98, 85.6] : [85.6, 53.98];
  card.style.width = `${w * mm}px`;
  card.style.height = `${h * mm}px`;
  card.style.borderRadius = `${3.18 * mm}px`;
  wrist.holder.style.transform = `scale(${mm / BIGGEST})`;
  scale.setAttribute('aria-valuetext', `Card drawn ${Math.round(85.6 * mm)} pixels long`);
}

function buildWrist() {
  const area = $('wrist'), s = (19 * BIGGEST) / R;
  area.textContent = '';
  wrist.holder = box(area, 'anchor');
  const len = 740;
  shadowOf(wrist.holder, s, len);
  wrist.hands = buildFront(wrist.holder, s, len).hands;
}

function fitScale() {
  scale.max = phone.matches ? Math.min(7, (document.documentElement.clientWidth - 8) / 53.98).toFixed(2) : 5.6;
  scale.value = phone.matches ? Math.min(6, scale.max - .5) : 3.8;
}

scale.addEventListener('input', sizeCard);

/* ---------- your name down ---------- */

const form = $('order'), done = $('done'), keep = {};

function buildKeep() {
  const host = $('keepsake'), s = Math.min(host.clientWidth * .74, 320) / (R * 2);
  host.textContent = '';
  const holder = box(host, 'anchor');
  const len = Math.ceil(host.clientHeight / s / 2) - 40;
  shadowOf(holder, s, len);
  const back = buildBack(holder, s, len, form.elements.strap.value === 'titanium');
  keep.words = back.words;
  engraving(keep.words, form.elements.words.value.trim());
}

form.addEventListener('input', (e) => {
  if (e.target.name === 'words') engraving(keep.words, e.target.value.trim());
  if (e.target.name === 'strap') buildKeep();
  if (e.target.getAttribute('aria-invalid')) check(e.target);
});

function check(input) {
  const value = input.value.trim();
  let wrong = '';
  if (input.name === 'name' && !value) wrong = 'Tell us who to write to.';
  if (input.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    wrong = value ? 'That address is missing something. It should look like sam@example.com.' : 'We need an email to tell you when yours is ready.';
  }
  $(`${input.name}-wrong`).textContent = wrong;
  if (wrong) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  return !wrong;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const bad = [form.elements.name, form.elements.email].filter((input) => !check(input));
  if (bad.length) return bad[0].focus();
  const strap = form.elements.strap.value === 'titanium' ? 'titanium bracelet' : 'brown leather strap';
  const words = form.elements.words.value.trim();
  $('done-text').textContent = `${form.elements.name.value.trim()}, a Nadir on the ${strap}${words ? `, with “${words}” on the back` : ''}.`;
  form.hidden = true;
  done.hidden = false;
  $('done-head').focus();
});

$('undo').addEventListener('click', () => {
  done.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});

/* ---------- start ---------- */

const watching = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) onScreen.add(entry.target);
    else onScreen.delete(entry.target);
  }
  tick();
  beat();
});

document.addEventListener('visibilitychange', () => {
  tick();
  beat();
});

function build() {
  buildStage();
  buildWrist();
  buildKeep();
  fitScale();
  sizeCard();
  showHands(false);
  showPower();
}

let width = 0, height = 0, resizing = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    // phone browsers change height as their bars slide away; only rebuild for a real change
    if (window.innerWidth === width && Math.abs(window.innerHeight - height) < 140) return;
    width = window.innerWidth;
    height = window.innerHeight;
    build();
    read();
  }, 220);
});

Promise.race([
  document.fonts.load('600 20px "Instrument Sans"'),
  new Promise((ok) => setTimeout(ok, 1500))
]).then(() => {
  width = window.innerWidth;
  height = window.innerHeight;
  build();
  read();
  watching.observe(stage);
  watching.observe($('wrist'));
  document.documentElement.classList.add('ready');
});
