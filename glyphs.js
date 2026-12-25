// Glyph recognition for Spellbound.
// Uses the $P point-cloud recognizer (Vatavu, Anthony, Wobbrock 2012), which
// handles multi-stroke drawings in any stroke order and direction.
// A single fast straight stroke is treated as a melee slash before $P runs.

const N = 40; // points per normalized cloud

// ---------- $P core ----------
function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++)
    if (pts[i].id === pts[i - 1].id) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

function resample(points, n) {
  const pts = points.map(p => ({ ...p }));
  const I = pathLength(pts) / (n - 1);
  if (I === 0) return Array.from({ length: n }, () => ({ ...pts[0] }));
  let D = 0;
  const out = [{ ...pts[0] }];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i].id !== pts[i - 1].id) continue;
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (D + d >= I) {
      const t = (I - D) / d;
      const q = { x: pts[i - 1].x + t * (pts[i].x - pts[i - 1].x), y: pts[i - 1].y + t * (pts[i].y - pts[i - 1].y), id: pts[i].id };
      out.push(q);
      pts.splice(i, 0, q);
      D = 0;
    } else D += d;
  }
  while (out.length < n) out.push({ ...pts[pts.length - 1] });
  return out.slice(0, n);
}

function normalize(points) {
  let pts = resample(points, N);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  const s = Math.max(maxX - minX, maxY - minY) || 1;
  pts = pts.map(p => ({ x: (p.x - minX) / s, y: (p.y - minY) / s, id: p.id }));
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p.x; cy += p.y; }
  cx /= pts.length; cy /= pts.length;
  return pts.map(p => ({ x: p.x - cx, y: p.y - cy, id: p.id }));
}

function cloudDistance(a, b, start) {
  const n = a.length, matched = new Array(n).fill(false);
  let sum = 0, i = start;
  do {
    let min = Infinity, idx = -1;
    for (let j = 0; j < n; j++) {
      if (matched[j]) continue;
      const d = Math.hypot(a[i].x - b[j].x, a[i].y - b[j].y);
      if (d < min) { min = d; idx = j; }
    }
    matched[idx] = true;
    const w = 1 - ((i - start + n) % n) / n;
    sum += w * min;
    i = (i + 1) % n;
  } while (i !== start);
  return sum;
}

function greedyMatch(pts, tmpl) {
  const step = Math.floor(Math.pow(pts.length, 0.5));
  let min = Infinity;
  for (let i = 0; i < pts.length; i += step) {
    min = Math.min(min, cloudDistance(pts, tmpl, i), cloudDistance(tmpl, pts, i));
  }
  return min;
}

// ---------- shape helpers (unit square, y points down) ----------
function circle(cx = 0.5, cy = 0.5, rx = 0.5, ry = rx, start = -Math.PI / 2, seg = 48) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const a = start + (i / seg) * Math.PI * 2;
    p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return p;
}
function poly(pts, close = false) {
  const out = pts.map(p => [...p]);
  if (close) out.push([...pts[0]]);
  return out;
}
function regular(n, cx, cy, r, rot = -Math.PI / 2) {
  return Array.from({ length: n }, (_, i) => [cx + Math.cos(rot + (i / n) * Math.PI * 2) * r, cy + Math.sin(rot + (i / n) * Math.PI * 2) * r]);
}
function star(cx, cy, r) {
  const v = regular(5, cx, cy, r);
  return poly([v[0], v[2], v[4], v[1], v[3]], true);
}
function bolt(cx, cy, s, mirror = false) {
  const m = mirror ? -1 : 1;
  const pts = [[0.15, -0.5], [-0.25, 0.0], [0.25, 0.0], [-0.15, 0.5]];
  return pts.map(([x, y]) => [cx + x * s * m, cy + y * s]);
}
function zig(cx, cy, s, mirror = false) {
  const m = mirror ? -1 : 1;
  const pts = [[-0.3, -0.5], [0.3, -0.17], [-0.3, 0.17], [0.3, 0.5]];
  return pts.map(([x, y]) => [cx + x * s * m, cy + y * s]);
}

function spiral(mirror = false, turns = 2.25, seg = 60) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, a = -Math.PI / 2 + t * turns * Math.PI * 2, r = 0.5 * (1 - t * 0.88);
    p.push([0.5 + Math.cos(a) * r * (mirror ? -1 : 1), 0.5 + Math.sin(a) * r]);
  }
  return p;
}
function infinity(seg = 64) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2, d = 1 + Math.sin(t) ** 2;
    p.push([0.5 + 0.5 * Math.cos(t) / d, 0.5 + 0.5 * Math.sin(t) * Math.cos(t) / d]);
  }
  return p;
}
function uShape(seg = 40) {
  const p = [[0, 0], [0, 0.5]];
  for (let i = 1; i < seg; i++) { const a = Math.PI - (i / seg) * Math.PI; p.push([0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]); }
  p.push([1, 0.5], [1, 0]);
  return p;
}
function heart(seg = 60) {
  const p = [];
  for (let i = 0; i <= seg; i++) {
    const t = (i / seg) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    p.push([0.5 + x / 34, 0.45 - y / 34]);
  }
  return p;
}

// Each spell's template variants: arrays of strokes, each stroke an array of [x,y].
export const GLYPHS = {
  fireball: [
    [circle()], [circle(0.5, 0.5, 0.5, 0.42)], [circle(0.5, 0.5, 0.42, 0.5)],
  ],
  lightning: [
    [bolt(0.5, 0.5, 1)], [bolt(0.5, 0.5, 1, true)], [zig(0.5, 0.5, 1)], [zig(0.5, 0.5, 1, true)],
  ],
  frost: [
    [poly(regular(3, 0.5, 0.58, 0.5), true)],
    [poly([[0.5, 0], [1, 0.9], [0, 0.9]], true)],
  ],
  ward: [
    [poly([[0, 0], [1, 0], [1, 1], [0, 1]], true)],
    [poly([[0, 0], [0.85, 0], [0.85, 1], [0, 1]], true)],
    [poly([[0, 0], [1, 0], [1, 0.85], [0, 0.85]], true)],
  ],
  meteor: [
    [circle(), star(0.5, 0.52, 0.42)],
    [circle(), star(0.5, 0.52, 0.48)],
  ],
  storm: [
    [circle(), bolt(0.5, 0.5, 0.62)], [circle(), bolt(0.5, 0.5, 0.62, true)],
    [circle(), zig(0.5, 0.5, 0.6)], [circle(), zig(0.5, 0.5, 0.6, true)],
  ],
  blink: [
    [poly([[0, 1], [0.5, 0], [1, 1]])], [poly([[0.1, 1], [0.5, 0], [0.9, 1]])],
  ],
  drain: [[heart()]],
  fox: [
    [poly([[0, 0], [0.3, 0.32], [0.7, 0.32], [1, 0], [0.88, 0.55], [0.5, 1], [0.12, 0.55]], true)],
    [poly([[0.05, 0], [0.32, 0.36], [0.68, 0.36], [0.95, 0], [0.85, 0.6], [0.5, 1], [0.15, 0.6]], true)],
  ],
  totem: [
    [circle(0.5, 0.32, 0.32), [[0.5, 0.64], [0.5, 1]]],
    [circle(0.5, 0.3, 0.3), [[0.5, 0.3], [0.5, 1]]],
  ],
  sentinel: [
    [poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], true)],
    [poly([[0.5, 0], [0.85, 0.5], [0.5, 1], [0.15, 0.5]], true)],
  ],
  rod: [
    [zig(0.72, 0.5, 1), [[0.2, 0], [0.2, 1]]],
    [bolt(0.72, 0.5, 1), [[0.2, 0], [0.2, 1]]],
    [zig(0.72, 0.5, 1, true), [[0.2, 0], [0.2, 1]]],
  ],
  // Orbiting Blades: a circle plus dots. Dots are taps, so this one is matched by a rule, not by $P.
  blades: [[circle(), [[0.5, 0.25], [0.5, 0.27]], [[0.28, 0.62], [0.28, 0.64]], [[0.72, 0.62], [0.72, 0.64]]]],
  gravity: [[spiral()], [spiral(true)], [spiral(false, 1.75)], [spiral(true, 1.75)]],
  chrono: [
    [poly([[0, 0], [1, 0], [0, 1], [1, 1]], true)],
    [poly([[0.1, 0], [0.9, 0], [0.1, 1], [0.9, 1]], true)],
  ],
  // Arcane Missile: a ^ chevron, like an arrowhead flying up
  missile: [[poly([[0, 1], [0.5, 0], [1, 1]])], [poly([[0.1, 1], [0.5, 0], [0.9, 1]])]],
  // Magic Bolt (neutral basic attack): a V, like a checkmark without the short side
  strike: [[poly([[0, 0], [0.5, 1], [1, 0]])], [poly([[0.1, 0], [0.5, 1], [0.9, 0]])]],
  // Support cards
  mend: [[[[0.5, 0], [0.5, 1]], [[0, 0.5], [1, 0.5]]], [[[0, 0.5], [1, 0.5]], [[0.5, 0], [0.5, 1]]]],
  focus: [[infinity()], [infinity().map(([x, y]) => [1 - x, y])]],
  shuffle: [[[[0, 0], [1, 1]], [[1, 0], [0, 1]]], [[[1, 0], [0, 1]], [[0, 0], [1, 1]]]],
  empower: [[[[0.5, 1], [0.5, 0]], [[0.1, 0.4], [0.5, 0], [0.9, 0.4]]], [[[0.1, 0.4], [0.5, 0], [0.9, 0.4]], [[0.5, 0], [0.5, 1]]]],
  haste: [[[[0, 0], [0.45, 0.5], [0, 1]], [[0.55, 0], [1, 0.5], [0.55, 1]]]],
  quick: [[uShape()], [uShape().reverse()]],
  overcharge: [
    [poly([[0, 0], [1, 0], [1, 1], [0, 1]], true), zig(0.5, 0.5, 0.6)],
    [poly([[0, 0], [1, 0], [1, 1], [0, 1]], true), bolt(0.5, 0.5, 0.62)],
  ],
  blizzard: [
    [poly(regular(3, 0.5, 0.5, 0.5), true), poly(regular(3, 0.5, 0.5, 0.5, Math.PI / 2), true)],
    [circle(), poly(regular(3, 0.5, 0.5, 0.48), true), poly(regular(3, 0.5, 0.5, 0.48, Math.PI / 2), true)],
  ],
};

// Multi-stroke spells whose first stroke can be a lone straight line (cross, plus, arrow).
// That first line also reads as a slash, so the pad keeps it around for a follow-up stroke.
export const LINE_FIRST = Object.keys(GLYPHS).filter(n => GLYPHS[n].some(v => v.length > 1 && v[0].length === 2));

// The canonical drawing for the spellbook and for the "glyph lock-in" flash.
export function canonical(spell) { return GLYPHS[spell][0]; }
// The player's own super sigil: stored as normalized strokes, matched with the same $P distance.
export function sigilFrom(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const sc = Math.max(x1 - x0, y1 - y0) || 1, ox = (sc - (x1 - x0)) / 2, oy = (sc - (y1 - y0)) / 2;
  return strokes.map(s => s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map(p => [+((p.x - x0 + ox) / sc).toFixed(3), +((p.y - y0 + oy) / sc).toFixed(3)]));
}
export function setSigil(name, sig) { GLYPHS[name] = [sig]; }
export function sigilDist(strokes, sig) {
  const a = [], b = [];
  strokes.forEach((s, id) => s.forEach(p => a.push({ x: p.x, y: p.y, id })));
  sig.forEach((s, id) => s.forEach(([x, y]) => b.push({ x, y, id })));
  if (a.length < 6 || b.length < 2) return Infinity;
  return greedyMatch(normalize(a), normalize(b)) + Math.abs(strokes.length - sig.length) * 0.5;
}

const TEMPLATES = [];
for (const [name, variants] of Object.entries(GLYPHS)) {
  if (name === 'blades') continue;
  for (const strokes of variants) {
    const pts = [];
    strokes.forEach((s, id) => s.forEach(([x, y]) => pts.push({ x, y, id })));
    TEMPLATES.push({ name, strokes: strokes.length, cloud: normalize(pts) });
  }
}

// How strict each spell is. Lower = drawing must be closer to the template.
// Advanced spells are stricter, as the player asked.
// Per-shape grading scale (see recognize). Tuned with a jittered-drawing simulation so a
// normal-quality drawing of each basic shape crits about equally often.
export const GRADE_EASE = { circle: 0.5, square: 0.72, triangle: 1.25, zigzag: 1.2, wave: 1.6, star: 1.3, missile: 1.3, strike: 1.3 };
export const STRICTNESS = { missile: 1.6, strike: 1.6, mend: 1.7, focus: 1.6, shuffle: 1.7, empower: 1.6, haste: 1.6, quick: 1.6, overcharge: 1.5, fireball: 1.7, lightning: 1.8, frost: 1.75, ward: 1.8, meteor: 1.5, storm: 1.45, blizzard: 1.6, blink: 1.6, drain: 1.7, gravity: 1.5, chrono: 1.5, totem: 1.6, sentinel: 1.7, rod: 1.6, blades: 1.7, fox: 1.5 };

// Partial drawings of multi-stroke spells: the first 1..n-1 strokes of every variant, plus each
// stroke on its own (strokes can come in any order). Used to wait longer for the next stroke.
const PREFIXES = [];
function addPrefixes(name) {
  for (const strokes of GLYPHS[name]) {
    if (strokes.length < 2) continue;
    const parts = [];
    for (let k = 1; k < strokes.length; k++) parts.push(strokes.slice(0, k));
    strokes.forEach(s => parts.push([s]));
    for (const part of parts) {
      if (part.some(s => { let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const [x, y] of s) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return Math.hypot(x1 - x0, y1 - y0) < 0.05; })) continue; // dots
      if (name === 'blades' && part.some(s => s.length === 2 && Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) < 0.1)) continue; // dots: matched by rule
      const pts = [];
      part.forEach((s, id) => s.forEach(([x, y]) => pts.push({ x, y, id })));
      PREFIXES.push({ name, strokes: part.length, cloud: normalize(pts) });
    }
  }
}
for (const name of Object.keys(GLYPHS)) addPrefixes(name);

// Does the drawing so far look like the start of a multi-stroke spell in `allowed`?
export function awaitsMore(strokes, allowed) {
  const pts = [];
  strokes.forEach((s, id) => s.forEach(p => pts.push({ x: p.x, y: p.y, id })));
  if (pts.length < 6) return false;
  // The shape alone decides, however messy: a card in hand has this base and needs more strokes.
  const rec = recognizeRecipes(strokes, (allowed || Object.keys(RECIPES)).filter(n => RECIPES[n])), part = rec.__partial; delete rec.__partial;
  if (part && part.cost <= 2.4 && part.cost <= Math.min(...Object.values(rec)) + 0.05) return true;
  const cloud = normalize(pts);
  return PREFIXES.some(t => t.strokes === strokes.length && (!allowed || allowed.includes(t.name)) && greedyMatch(cloud, t.cloud) <= STRICTNESS[t.name] * 1.5);
}



// =====================================================================
// Element cards: base shape + rider marks (design rules, feature item 24)
// =====================================================================
// A card is drawn as its element's base shape plus small marks, each mark a separate stroke:
//   curl = small loop beside it, underline = line below, check = ✓, tail = line sticking out,
//   cross = small x, ring = circle around it, through = line across it, xin = X inside,
//   inner:<shape> = smaller shape inside, beside:<shape> = second shape next to it.
//   Magic circles: inring = a second circle inside the first, core:<shape> = a shape in the middle of both, across = a line through both.
function wave(seg = 40, periods = 1.5) { const p = []; for (let i = 0; i <= seg; i++) { const t = i / seg; p.push([t, 0.5 - 0.28 * Math.sin(t * periods * Math.PI * 2)]); } return p; }
const BASE_SHAPES = {
  circle: [[circle()], [circle(0.5, 0.5, 0.5, 0.42)], [circle(0.5, 0.5, 0.42, 0.5)]],
  triangle: [[poly(regular(3, 0.5, 0.58, 0.5), true)], [poly([[0.5, 0], [1, 0.9], [0, 0.9]], true)]],
  square: [[poly([[0, 0], [1, 0], [1, 1], [0, 1]], true)], [poly([[0, 0], [0.85, 0], [0.85, 1], [0, 1]], true)], [poly([[0, 0], [1, 0], [1, 0.85], [0, 0.85]], true)]],
  zigzag: [[bolt(0.5, 0.5, 1)], [bolt(0.5, 0.5, 1, true)], [zig(0.5, 0.5, 1)], [zig(0.5, 0.5, 1, true)]],
  wave: [[wave()], [wave().map(([x, y]) => [1 - x, y])], [wave(40, 1)], [wave(40, 2)]],
  star: [[star(0.5, 0.52, 0.5)]],
};
const SHAPE_T = [];
for (const [shape, variants] of Object.entries(BASE_SHAPES)) for (const v of variants) SHAPE_T.push({ shape, cloud: normalize(v[0].map(([x, y]) => ({ x, y, id: 0 }))) });

export const RECIPES = {};
// game.js registers each element card's recipe: { base, marks: [...] }
export function registerRecipe(name, base, marks = [], strict = 1.65) {
  RECIPES[name] = { base, marks };
  STRICTNESS[name] = strict;
  GLYPHS[name] = [recipeDrawing(base, marks)];
  if (!LINE_FIRST.includes(name) && GLYPHS[name][0][0].length === 2) LINE_FIRST.push(name);
  addPrefixes(name);
}
function fit(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) for (const [x, y] of s) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const sc = Math.max(x1 - x0, y1 - y0) || 1, ox = (sc - (x1 - x0)) / 2, oy = (sc - (y1 - y0)) / 2;
  return strokes.map(s => s.map(([x, y]) => [(x - x0 + ox) / sc, (y - y0 + oy) / sc]));
}
const tf = (strokes, s, dx, dy) => strokes.map(st => st.map(([x, y]) => [0.5 + (x - 0.5) * s + dx, 0.5 + (y - 0.5) * s + dy]));
function recipeDrawing(base, marks) {
  let out = [BASE_SHAPES[base][0][0]];
  for (const m of marks) {
    const [k, arg] = m.split(':');
    if (k === 'curl') out.push(circle(1.2, 1.1, 0.19)); // bigger would read as a second shape
    if (k === 'underline') out.push([[0.05, 1.18], [0.95, 1.18]]);
    if (k === 'check') out.push([[0.86, 0.98], [0.98, 1.12], [1.22, 0.8]]);
    if (k === 'tail') out.push([[1.02, 0.5], [1.45, 0.5]]);
    if (k === 'dot') { const [x, y] = marks.includes('ring') ? [1.32, -0.32] : base === 'square' ? [1.3, 0.1] : [1.12, 0.06]; out.push([[x, y], [x + 0.005, y + 0.005]]); } // outside the ring, which would hide it, and off the square's corner
    if (k === 'cross') out.push([[0.98, -0.18], [1.22, 0.06]], [[1.22, -0.18], [0.98, 0.06]]);
    if (k === 'ring') out.push(circle(0.5, 0.5, 0.78));
    if (k === 'through') out.push([[-0.2, 0.62], [1.2, 0.62]]);
    if (k === 'xin') out.push([[0.22, 0.22], [0.78, 0.78]], [[0.78, 0.22], [0.22, 0.78]]);
    if (k === 'inring') out.push(circle(0.5, 0.5, 0.35));
    if (k === 'core') out.push(...tf(BASE_SHAPES[arg][0], 0.4, 0, 0));
    if (k === 'across') out.push([[-0.12, 0.5], [1.12, 0.5]]);
    if (k === 'inner') { const same = marks.filter(o => o === m).length > 1; out.push(...tf(BASE_SHAPES[arg][0], same ? 0.42 : 0.48, same ? (out.length > 1 ? 0.17 : -0.17) : 0, 0.02)); } // two of the same stand side by side
    if (k === 'beside') out.push(...tf(BASE_SHAPES[arg][0], 0.8, 1.1, 0));
  }
  return fit(out);
}

function sInfo(s) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const len = pathLength(s), a = s[0], b = s[s.length - 1], chord = Math.hypot(b.x - a.x, b.y - a.y);
  return { s, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, diag: Math.hypot(x1 - x0, y1 - y0), len, chord, a, b,
    closed: chord < len * 0.2 && len > 0, straight: len > 0 && chord / len > 0.86 };
}
function segX(p1, p2, p3, p4) {
  const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x); if (!d) return false;
  const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d, u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
  return t > -0.15 && t < 1.15 && u > -0.15 && u < 1.15;
}
// Rushed drawings: wobbly sides, round corners and open ends still count.
// What a closed stroke is, however stretched, slanted or rounded: the outline is first evened out to the same width in
// every direction, then a square still bulges out 4 times and a triangle 3 times, while a circle or an oval doesn't.
export function closedKind(stroke) {
  const q = resample(stroke.map(p => ({ x: p.x, y: p.y, id: 0 })), 64), n = q.length;
  let A = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < n; i++) {
    const a = q[i], b = q[(i + 1) % n], k = a.x * b.y - b.x * a.y;
    A += k / 2; mx += (a.x + b.x) * k / 6; my += (a.y + b.y) * k / 6;
    xx += (a.x * a.x + a.x * b.x + b.x * b.x) * k / 12; yy += (a.y * a.y + a.y * b.y + b.y * b.y) * k / 12;
    xy += (a.x * b.y + 2 * a.x * a.y + 2 * b.x * b.y + b.x * a.y) * k / 24;
  }
  if (Math.abs(A) < 1e-9) return null;
  mx /= A; my /= A; xx = xx / A - mx * mx; yy = yy / A - my * my; xy = xy / A - mx * my;
  const u = Math.sqrt(xx), v = xy / u, w2 = yy - v * v;
  if (!(u > 0) || !(w2 > xx * 0.01)) return null; // almost a line
  const w = Math.sqrt(w2), ring = q.map(p => { const x = (p.x - mx) / u, y = (p.y - my - v * x) / w; return [Math.atan2(y, x), Math.hypot(x, y)]; }).sort((a, b) => a[0] - b[0]);
  const M = 48, rad = [];
  for (let i = 0, k = 0; i < M; i++) {
    const t = -Math.PI + (i + 0.5) / M * 2 * Math.PI; while (k < n && ring[k][0] < t) k++;
    const b = ring[k % n], a = ring[(k + n - 1) % n], d = (b[0] - a[0] + 2 * Math.PI) % (2 * Math.PI), e = (t - a[0] + 2 * Math.PI) % (2 * Math.PI);
    rad.push(a[1] + (b[1] - a[1]) * (d > 0 ? Math.min(1, e / d) : 0));
  }
  const mean = rad.reduce((a, b) => a + b, 0) / M;
  const bulge = k => { let c = 0, z = 0; rad.forEach((v, i) => { const t = (i + 0.5) / M * 2 * Math.PI; c += v * Math.cos(k * t); z += v * Math.sin(k * t); }); return 2 * Math.hypot(c, z) / M / mean; };
  const b3 = bulge(3), b4 = bulge(4);
  if (b3 > 0.125 && b3 > b4) return 'triangle';
  if (b4 > 0.034) { boxFill(stroke); return boxFill.tilt > 0.6 ? null : 'square'; } // a square on its tip is another sign
  return 'circle';
}
const endsMeet = (i, k) => i.len > 0 && i.chord < i.len * k;
// Distance of one stroke to each base shape (lower = closer), with the square/circle/corner checks.
const shapeCache = new WeakMap();
function shapeDists(s) {
  const hit = shapeCache.get(s); if (hit && hit.n === s.length) return hit.d; // strokes grow while drawing, so key on length too
  const cloud = normalize(s.map(p => ({ x: p.x, y: p.y, id: 0 }))), d = {};
  for (const t of SHAPE_T) { const v = greedyMatch(cloud, t.cloud); if (!(t.shape in d) || v < d[t.shape]) d[t.shape] = v; }
  const c = corners(s), inf = sInfo(s);
  const kind = endsMeet(inf, 0.25) ? closedKind(s) : null;
  if (kind) { // the shape is clear: no extra cost for its corners or an open end, and the other shapes move away
    d.circle += kind === 'circle' ? -0.3 : 0.55; d.square += kind === 'square' ? -0.55 : 0.55; d.triangle += kind === 'triangle' ? 0 : 0.6;
    d[kind] = Math.min(d[kind], 1.5); // rushed, but recognizable
    d.zigzag += 0.6 + 0.25 * Math.max(0, 2 - c); d.wave += 0.6 + 0.15 * Math.max(0, c - 1);
    shapeCache.set(s, { n: s.length, d });
    return d;
  }
  const fill = inf.closed ? boxFill(s) : 0, sq = inf.closed && (fill < 0.805 || boxFill.tilt < 0.45) ? Math.max(-1, Math.min(1, (fill - 0.805) / 0.04)) : 0;
  d.circle += 0.25 * Math.max(0, c - 1) + 0.55 * sq + (inf.closed ? 0 : 0.6);
  d.square += -0.55 * sq + (sq > 0.3 ? 0 : 0.2 * Math.abs(c - 4)) + (inf.closed ? 0 : 0.6);
  d.triangle += 0.2 * Math.abs(c - 3) + (inf.closed ? 0 : 0.6);
  d.zigzag += 0.25 * Math.max(0, 2 - c) + (inf.closed ? 0.6 : 0);
  d.wave += 0.15 * Math.max(0, c - 1) + (inf.closed ? 0.6 : 0);
  shapeCache.set(s, { n: s.length, d });
  return d;
}
// Split a drawing into a base stroke plus marks. Returns several readings (hypotheses).
function parseMarks(strokes) {
  // a tap (1 point) is a dot mark: give it a tiny length so it can be measured
  const inf = strokes.filter(s => s.length >= 1).map(s => s.length === 1 ? [s[0], { x: s[0].x + 0.5, y: s[0].y + 0.5 }] : s).map(sInfo);
  if (!inf.length) return [];
  const maxD = Math.max(...inf.map(i => i.diag));
  // two short crossing straight strokes = one cross mark
  const comps = [], used = new Set();
  for (let i = 0; i < inf.length; i++) for (let j = i + 1; j < inf.length; j++) {
    if (used.has(i) || used.has(j)) continue;
    const A = inf[i], B = inf[j];
    if (A.straight && B.straight && segX(A.a, A.b, B.a, B.b) && Math.max(A.diag, B.diag) < maxD * 0.999) {
      used.add(i); used.add(j);
      comps.push({ kind: 'cross', cx: (A.cx + B.cx) / 2, cy: (A.cy + B.cy) / 2, diag: Math.max(A.diag, B.diag), x0: Math.min(A.x0, B.x0), x1: Math.max(A.x1, B.x1), y0: Math.min(A.y0, B.y0), y1: Math.max(A.y1, B.y1) });
    }
  }
  inf.forEach((x, i) => { if (!used.has(i)) comps.push({ kind: 'stroke', ...x }); });
  const shapes = comps.filter(c => c.kind === 'stroke' && !(c.straight && c.diag > 0));
  if (!shapes.length) return [];
  shapes.sort((a, b) => b.diag - a.diag);
  const inside = (c, B, k = 0.12) => c.cx > B.x0 - B.w * k && c.cx < B.x1 + B.w * k && c.cy > B.y0 - B.h * k && c.cy < B.y1 + B.h * k;
  const markOf = (c, B) => {
    const r = c.diag / B.diag;
    if (c.diag < B.diag * 0.13) return { t: 'dot', low: c.cy > B.cy + B.h * 0.2 };
    if (c.kind === 'cross') return { t: inside(c, B, -0.1) && r > 0.45 ? 'xin' : 'cross' };
    if (c.straight) {
      const dx = Math.abs(c.b.x - c.a.x), dy = Math.abs(c.b.y - c.a.y);
      // distance from the base's centre to this line
      const L = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) || 1, dist = Math.abs((c.b.x - c.a.x) * (c.a.y - B.cy) - (c.a.x - B.cx) * (c.b.y - c.a.y)) / L;
      const span = c.x0 < B.x0 + B.w * 0.15 && c.x1 > B.x1 - B.w * 0.15;
      if (r > 0.75 && dist < B.diag * 0.25 && span) return { t: 'through' };
      if (dy < dx * 0.6 && c.cy > B.cy + B.h * 0.3 && c.cx > B.x0 && c.cx < B.x1) return { t: 'underline' }; // under the shape, not beside it
      return { t: 'tail' };
    }
    if (c === B) return null;
    if (inside(c, B, -0.08) && r > 0.2 && r < 0.95) return { t: 'inner', s: c.s };
    if (r >= 0.5) return { t: 'beside', s: c.s };
    if (c.closed || turning(c.s) > 4.2) return { t: 'curl' };
    if (corners(c.s) <= 2) return { t: 'check' };
    return { t: 'junk' };
  };
  const hyps = [];
  const build = (B, ringStroke) => {
    const marks = [];
    if (ringStroke) marks.push({ t: 'ring', s: ringStroke.s });
    for (const c of comps) {
      if (c === B || c === ringStroke) continue;
      const m = markOf(c, B); if (!m) continue;
      if (c.kind === 'stroke' && !c.straight && c.diag > B.diag * 0.2 && inside(c, B, -0.2)) { m.over = true; m.s = c.s; }
      marks.push(m);
    }
    hyps.push({ base: B.s, marks });
  };
  const B = shapes[0];
  build(B);
  // a round outer stroke around another shape: either "inner:shape" (read above) or "shape + ring"
  const inner = shapes.find(c => c !== B && inside(c, B, -0.08) && c.diag / B.diag > 0.35);
  if (inner && B.closed) build(inner, B);
  // two similar shapes side by side: either can be the base
  const second = shapes[1];
  if (second && second.diag / B.diag >= 0.5 && !inside(second, B, -0.08)) build(second);
  return hyps;
}
// On a phone the small loop at the lower right is easily drawn as a tap. The dot of a card sits at the upper
// right, so a low tap counts as the loop. rival: a card with this base and a loop is in hand too, so a low tap means that one.
function recipeCost(R, H, rival = false) {
  let cost = shapeDists(H.base)[R.base];
  const left = [...H.marks];
  let miss = 0;
  for (const m of R.marks) {
    const [k, arg] = m.split(':');
    let i = left.findIndex(x => x.t === (k === 'across' ? 'through' : k));
    if (k === 'inring' || k === 'core') { // two shapes inside: the bigger one is the second circle
      const size = x => x.t === 'inner' ? sInfo(x.s).diag : -1, best = left.reduce((a, x) => size(x) > size(a) ? x : a, { t: '' });
      i = left.indexOf(best);
    }
    if (i < 0 && k === 'curl') i = left.findIndex(x => x.t === 'dot' && x.low);
    // A second shape drawn too big, or over the edge of the first, is still the one inside it.
    if (i < 0 && k === 'inner') { i = left.findIndex(x => x.s && x.t !== 'ring' && x.over); if (i >= 0) cost += 0.3; }
    // A scribbled check mark can look like a loop and the other way round.
    if (i < 0 && (k === 'check' || k === 'curl')) { i = left.findIndex(x => x.t === 'junk' || x.t === (k === 'check' ? 'curl' : 'check')); if (i >= 0) cost += 0.35; }
    if (i < 0) { miss++; continue; }
    if (rival && k === 'dot' && left[i].low) cost += 0.3;
    const got = left.splice(i, 1)[0];
    if (arg) { const c = 0.45 * Math.max(0, shapeDists(got.s)[arg] - 0.6); cost += c > 0.6 ? 0.6 + (c - 0.6) * 0.15 : c; } // a messy second shape must not turn the card into the plain one
    if (k === 'inring') cost += 0.45 * Math.max(0, shapeDists(got.s).circle - 0.8);
    if (k === 'ring') cost += 0.6 * Math.max(0, shapeDists(got.s).circle - 0.8);
  }
  return { cost: cost + 0.9 * left.length, miss };
}
function recognizeRecipes(strokes, names) {
  const hyps = parseMarks(strokes), out = {};
  if (!hyps.length) return out;
  // A card needs ALL its strokes: a reading with a missing mark doesn't count. It is kept aside
  // (partial) so the pad can say "1 more stroke" instead of casting the base shape's card.
  for (const n of names) {
    const R = RECIPES[n], rival = names.some(o => RECIPES[o].base === R.base && RECIPES[o].marks.includes('curl')); let best = Infinity;
    for (const H of hyps) { const c = recipeCost(R, H, rival); if (!c.miss) best = Math.min(best, c.cost); else if (!(out.__partial?.cost <= c.cost)) out.__partial = { name: n, cost: c.cost, miss: c.miss }; }
    out[n] = best;
  }
  return out;
}

// Total signed turning of one stroke, in radians (a circle is about 2*PI).
function turning(stroke) {
  const pts = resample(stroke.map(p => ({ x: p.x, y: p.y, id: 0 })), 48);
  let sum = 0;
  for (let i = 2; i < pts.length; i++) {
    const a1 = Math.atan2(pts[i - 1].y - pts[i - 2].y, pts[i - 1].x - pts[i - 2].x);
    const a2 = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    sum += d;
  }
  return Math.abs(sum);
}

// Count sharp corners in one stroke, to tell circles from squares and triangles.
// How much of its tightest bounding box a closed shape fills (any rotation):
// squares fill ~0.9-1 even with rounded corners, circles and ellipses ~0.79.
export function boxFill(stroke) {
  const pts = resample(stroke.map(p => ({ x: p.x, y: p.y, id: 0 })), 48);
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a.x * b.y - b.x * a.y; }
  area = Math.abs(area) / 2;
  let best = Infinity, bestT = 0;
  for (let k = 0; k < 18; k++) {
    const t = k / 18 * Math.PI / 2, c = Math.cos(t), sn = Math.sin(t);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { const x = p.x * c - p.y * sn, y = p.x * sn + p.y * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const ar = (x1 - x0) * (y1 - y0); if (ar < best) { best = ar; bestT = t; }
  }
  boxFill.tilt = Math.min(bestT, Math.PI / 2 - bestT); // 0 = upright box, PI/4 = diamond
  return best > 0 ? area / best : 0;
}
function corners(stroke) {
  const pts = resample(stroke.map(p => ({ x: p.x, y: p.y, id: 0 })), 36);
  const ang = [];
  for (let i = 3; i < pts.length - 3; i++) {
    const a1 = Math.atan2(pts[i].y - pts[i - 3].y, pts[i].x - pts[i - 3].x);
    const a2 = Math.atan2(pts[i + 3].y - pts[i].y, pts[i + 3].x - pts[i].x);
    let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
    ang.push(d);
  }
  let c = 0;
  for (let i = 0; i < ang.length; i++) {
    if (ang[i] > 0.9 && ang[i] >= (ang[i - 1] ?? 0) && ang[i] > (ang[i + 1] ?? 0)) c++;
  }
  // A closed shape's start/end point is also a corner if the ends meet at an angle.
  const s = pts[0], e = pts[pts.length - 1];
  if (Math.hypot(s.x - e.x, s.y - e.y) < pathLength(pts) * 0.12) {
    const a1 = Math.atan2(e.y - pts[pts.length - 4].y, e.x - pts[pts.length - 4].x);
    const a2 = Math.atan2(pts[3].y - s.y, pts[3].x - s.x);
    let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > 0.9) c++;
  }
  return c;
}

// strokes: array of arrays of {x,y} in screen pixels.
export function isSlash(strokes) {
  if (strokes.length !== 1) return null;
  const s = strokes[0];
  if (s.length < 2) return null;
  const a = s[0], b = s[s.length - 1];
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  let len = 0;
  for (let i = 1; i < s.length; i++) len += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
  if (chord < 40 || chord / len < 0.9) return null;
  return { dx: (b.x - a.x) / chord, dy: (b.y - a.y) / chord, len: chord };
}

// allowed: optional list of spell names to match against (the player's hand). With a list,
// the closest allowed spell is cast as long as the drawing is recognizable.
// Strokes drawn end to start that together close a shape (a triangle or square drawn with a
// lifted finger) are joined, so lifting doesn't add a stroke. Open chains (a whip's tail) stay apart.
function joinClosed(strokes) {
  if (strokes.length < 2 || strokes.some(s => s.length < 2)) return strokes;
  if (strokes.some(s => { const i = sInfo(s); return i.diag > 20 && endsMeet(i, 0.25); })) return strokes; // whole shapes, not sides of one
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const tol = Math.hypot(x1 - x0, y1 - y0) * 0.14, near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < tol;
  for (let i = 1; i < strokes.length; i++) if (!near(strokes[i - 1][strokes[i - 1].length - 1], strokes[i][0])) return strokes;
  if (!near(strokes[strokes.length - 1][strokes[strokes.length - 1].length - 1], strokes[0][0])) return strokes;
  return [strokes.flat()];
}
export function recognize(strokes, allowed) {
  strokes = joinClosed(strokes);
  const ok = n => !allowed || allowed.includes(n);
  // Dots (taps) next to a circle make Orbiting Blades.
  if (strokes.length >= 3) {
    const size = s => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); } return Math.hypot(x1 - x0, y1 - y0); };
    const big = Math.max(...strokes.map(size));
    const dots = strokes.filter(s => size(s) < big * 0.15), rest = strokes.filter(s => size(s) >= big * 0.15);
    if (dots.length >= 2 && rest.length === 1 && ok('blades')) {
      const r = recognize(rest, allowed && ['fireball', ...allowed]);
      if (r && r.ok) return { ...r, name: 'blades' };
    }
  }
  const pts = [];
  strokes.forEach((s, id) => s.forEach(p => pts.push({ x: p.x, y: p.y, id })));
  if (pts.length < 6) return null;
  const cloud = normalize(pts);
  const scores = {};
  for (const t of TEMPLATES) {
    if (!ok(t.name) || RECIPES[t.name]) continue;
    let d = greedyMatch(cloud, t.cloud);
    // Penalize stroke-count mismatch a little, so a lone circle stays a fireball.
    d += Math.abs(t.strokes - strokes.length) * 0.6;
    if (!(t.name in scores) || d < scores[t.name]) scores[t.name] = d;
  }
  if (strokes.length === 1) {
    const c = corners(strokes[0]);
    for (const k of ['fireball', 'ward', 'frost', 'blink', 'chrono', 'sentinel', 'fox', 'drain', 'gravity']) scores[k] ??= Infinity;
    scores.fireball += 0.25 * Math.max(0, c - 1);
    // Squares vs circles: judge by shape fill, so you don't have to stop at each corner.
    const ends = Math.hypot(strokes[0][0].x - strokes[0][strokes[0].length - 1].x, strokes[0][0].y - strokes[0][strokes[0].length - 1].y);
    const closed = ends < pathLength(strokes[0]) * 0.18, fill = closed ? boxFill(strokes[0]) : 0;
    const sq = closed && (fill < 0.805 || boxFill.tilt < 0.45) ? Math.max(-1, Math.min(1, (fill - 0.805) / 0.04)) : 0; // -1 round ... +1 square
    scores.ward -= 0.55 * sq; scores.fireball += 0.55 * sq;
    scores.ward += 0.2 * Math.max(0, c - 5) + (sq > 0.3 ? 0 : 0.2 * Math.abs(c - 4));
    scores.frost += 0.2 * Math.abs(c - 3);
    scores.blink += 0.25 * Math.abs(c - 1);
    if (scores.missile !== undefined) scores.missile += 0.25 * Math.abs(c - 1) + (closed ? 0.6 : 0);
    if (scores.strike !== undefined) scores.strike += 0.25 * Math.abs(c - 1) + (closed ? 0.6 : 0);
    scores.chrono += 0.2 * Math.abs(c - 4);
    scores.sentinel += 0.2 * Math.abs(c - 4);
    scores.fox += 0.15 * Math.max(0, 4 - c);
    scores.drain += 0.1 * Math.max(0, c - 3);
    // Spirals wind around much more than circles do.
    const turn = turning(strokes[0]);
    scores.gravity += turn < 9 ? 0.8 : 0;
    scores.fireball += turn > 9.5 ? 0.6 : 0;
    if (scores.focus !== undefined) scores.focus += turn > 4 ? 0.6 : 0;
    scores.fireball += turn < 3.5 ? 0.6 : 0;
  }
  if (strokes.length >= 2 && scores.overcharge !== undefined) {
    // Square frame (Overcharge) vs round frame (Thunderstorm, Meteor): check the biggest stroke.
    const big = strokes.reduce((a, b) => pathLength(b) > pathLength(a) ? b : a);
    const e = Math.hypot(big[0].x - big[big.length - 1].x, big[0].y - big[big.length - 1].y);
    if (e < pathLength(big) * 0.18) {
      const f = boxFill(big), sq = Math.max(-1, Math.min(1, (f - 0.805) / 0.04));
      scores.overcharge -= 0.6 * sq; if (sq > 0) for (const k of ['storm', 'meteor']) if (scores[k] !== undefined) scores[k] += 0.6 * sq;
    }
  }
  // Element cards are scored by base shape + marks; this replaces any legacy score for them.
  const rec = recognizeRecipes(strokes, Object.keys(RECIPES).filter(ok)), partial = rec.__partial; delete rec.__partial;
  Object.assign(scores, rec);
  const ranked = Object.entries(scores).filter(([, d]) => d < Infinity).sort((a, b) => a[1] - b[1]);
  // A multi-stroke card whose strokes are only partly drawn: say how many are missing.
  const more = partial && (!ranked.length || partial.cost < ranked[0][1]) && partial.cost <= 2.4 ? { name: partial.name, dist: partial.cost, ok: false, more: partial.miss, grade: 'rough', ranked } : null;
  if (!ranked.length) return more;
  const [name, dist] = ranked[0];
  const limit = STRICTNESS[name];
  // Loose acceptance, graded: a rough drawing still casts (weaker), a clean one is normal, a near-perfect one crits.
  const rough = allowed ? Math.min(limit * 1.9, 2.8) : Math.min(limit * 1.35, 2.15);
  if (more && !(dist <= rough)) return more;
  // Some shapes are naturally easier to draw cleanly (a circle) than others (a wave), so the
  // perfect/good thresholds are scaled per shape to give every element a similar crit rate.
  const gl = limit * (GRADE_EASE[RECIPES[name]?.base] ?? GRADE_EASE[name] ?? 1);
  const grade = dist <= gl * 0.5 ? 'perfect' : dist <= gl ? 'good' : 'rough';
  return { name, dist, ok: dist <= rough, grade, ranked };
}
