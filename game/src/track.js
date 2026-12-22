// Lantern Hollow circuit: a closed Catmull-Rom spline sampled into a centerline,
// with item-box rows, boost pads, a dirt shortcut through the hairpin, and scenery.
export const ROAD_HALF = 108;
export const WORLD = { w: 2700, h: 1750 };

const CONTROL = [
  [520, 1430], [1120, 1500], [1720, 1410], [2160, 1140], [2060, 760],
  [2360, 430], [2060, 190], [1510, 270], [1160, 130], [770, 310],
  [430, 190], [250, 530], [530, 830], [310, 1130],
];
const PER_SEGMENT = 44;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((axis) => 0.5 * (
    2 * p1[axis] +
    (-p0[axis] + p2[axis]) * t +
    (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 +
    (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3
  ));
}

function buildCenterline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < PER_SEGMENT; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / PER_SEGMENT);
      pts.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0 });
    }
  }
  const m = pts.length;
  for (let i = 0; i < m; i++) {
    const a = pts[(i - 2 + m) % m], b = pts[(i + 2) % m];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len; pts[i].ty = dy / len;
    pts[i].nx = -pts[i].ty; pts[i].ny = pts[i].tx;
  }
  for (let i = 0; i < m; i++) {
    const a = pts[(i - 6 + m) % m], b = pts[(i + 6) % m];
    pts[i].curve = Math.abs(Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx));
    if (pts[i].curve > Math.PI) pts[i].curve = 2 * Math.PI - pts[i].curve;
  }
  return pts;
}

export const CENTERLINE = buildCenterline();
export const SAMPLES = CENTERLINE.length;

export function sampleAt(index) {
  return CENTERLINE[((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES];
}
export function pointAt(index, lateral = 0) {
  const s = sampleAt(index);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: Math.atan2(s.ty, s.tx) };
}

// Nearest centerline sample near a hint index (karts move continuously, so a
// window search is enough; a wide fallback catches shortcut jumps and respawns).
export function nearestSample(x, y, hint = 0) {
  let best = hint, bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k++) {
      const i = ((k % SAMPLES) + SAMPLES) % SAMPLES;
      const s = CENTERLINE[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  };
  scan(hint - 90, hint + 130);
  if (bestD > 320 * 320) scan(0, SAMPLES - 1);
  const s = CENTERLINE[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, dist: Math.sqrt(bestD), lateral };
}

// The dirt shortcut: a chord slicing the eastern hairpin, entered between hay bales.
export const SHORTCUT = [{ x: 2075, y: 735 }, { x: 2195, y: 470 }, { x: 2085, y: 215 }];
function distToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
}
export function shortcutDist(x, y) {
  return Math.min(
    distToSegment(x, y, SHORTCUT[0], SHORTCUT[1]),
    distToSegment(x, y, SHORTCUT[1], SHORTCUT[2]),
  );
}

// Surface under a point: asphalt is fast, rumble strips scrub a little,
// the dirt shortcut is slower per metre but much shorter, grass is a bog.
export function surfaceAt(x, y, hint = 0) {
  const near = nearestSample(x, y, hint);
  if (near.dist <= ROAD_HALF) return { kind: 'asphalt', grip: 1, top: 1, near };
  if (shortcutDist(x, y) <= 58) return { kind: 'dirt', grip: 0.82, top: 0.78, near };
  if (near.dist <= ROAD_HALF + 26) return { kind: 'rumble', grip: 0.9, top: 0.92, near };
  return { kind: 'grass', grip: 0.62, top: 0.45, near };
}

function rowAt(fraction, laterals, make) {
  const index = Math.floor(fraction * SAMPLES);
  return laterals.map((lat) => ({ ...pointAt(index, lat), index, ...make() }));
}

export function makeItemBoxes() {
  const boxes = [];
  for (const f of [0.07, 0.29, 0.51, 0.73, 0.885]) {
    boxes.push(...rowAt(f, [-66, -22, 22, 66], () => ({ active: true, timer: 0, spin: Math.random() * 6 })));
  }
  return boxes;
}

export function makeBoostPads() {
  const pads = [];
  const spots = [[0.17, -40], [0.4, 42], [0.62, -42], [0.83, 38], [0.035, 0]];
  for (const [f, lat] of spots) pads.push(...rowAt(f, [lat], () => ({})));
  pads.push({ x: 2188, y: 452, angle: -Math.PI / 2 + 0.18, index: Math.floor(0.36 * SAMPLES) });
  return pads;
}

// Deterministic scenery so every race of Lantern Hollow looks the same.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function makeScenery() {
  const rand = seededRandom(20261223);
  const items = [];
  let guard = 0;
  while (items.length < 240 && guard++ < 4000) {
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    if (nearestSample(x, y, 0).dist < ROAD_HALF + 78) continue;
    if (shortcutDist(x, y) < 105) continue;
    const roll = rand();
    const kind = roll < 0.52 ? 'pine' : roll < 0.74 ? 'lantern' : roll < 0.9 ? 'bush' : 'cottage';
    items.push({ x, y, kind, size: 0.75 + rand() * 0.7, hue: rand() });
  }
  // Lantern posts hugging the road edge light the racing line at dusk.
  for (let i = 0; i < SAMPLES; i += 26) {
    const side = (i / 26) % 2 === 0 ? 1 : -1;
    const p = pointAt(i, side * (ROAD_HALF + 34));
    items.push({ x: p.x, y: p.y, kind: 'lantern', size: 0.9, hue: (i % 78) / 78 });
  }
  // Hay bales mark the shortcut mouths, leaving a kart-sized gap.
  for (const [x, y] of [[1975, 745], [2185, 700], [1975, 155], [2195, 265]]) {
    items.push({ x, y, kind: 'hay', size: 1, hue: 0.5 });
  }
  return items;
}

// Eight grid slots staggered behind the start line, pole position first.
export function gridSlot(place) {
  const row = Math.floor(place / 2);
  const col = place % 2 === 0 ? -42 : 42;
  return pointAt(-14 - row * 13, col);
}
export const START_INDEX = 0;
