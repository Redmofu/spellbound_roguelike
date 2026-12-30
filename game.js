// Spellbound: a phone roguelike where you draw spells.
// Left thumb moves, right thumb draws. Slash = straight swipe (restores MP).
import FX_PICS from './fx.js';
import * as THREE from 'three';
import { recognize, isSlash, canonical, LINE_FIRST, RECIPES, awaitsMore, registerRecipe, sigilFrom, setSigil, sigilDist } from './glyphs.js';

{
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// =====================================================================
// Data
// =====================================================================
const SPELLS = {
  slash: { name: 'Slash', tier: 0, cost: 0, color: '#c1f9f1', how: 'A quick straight swipe, in the direction you want to hit' },
  fireball: { name: 'Fireball', tier: 1, cost: 2, color: '#f26419', how: 'A circle' },
  lightning: { name: 'Chain Lightning', tier: 1, cost: 3, color: '#d9fffa', how: 'A zigzag bolt, top to bottom' },
  frost: { name: 'Frost Nova', tier: 1, cost: 3, color: '#00d6c7', how: 'A triangle' },
  ward: { name: 'Guard', tier: 1, cost: 2, color: '#f0e6e2', support: true, how: 'A square' },
  meteor: { name: 'Meteor', tier: 2, cost: 6, color: '#fe4d3b', how: 'A circle, then a five-point star inside it' },
  storm: { name: 'Thunderstorm', tier: 2, cost: 6, color: '#d9fffa', how: 'A circle, then a zigzag bolt inside it' },
  blizzard: { name: 'Blizzard', tier: 2, cost: 6, color: '#cceae5', how: 'Two overlapping triangles, one up and one down' },
  blink: { name: 'Blink', tier: 1, cost: 2, color: '#5fe8dc', how: 'A ^ chevron, like a roof' },
  drain: { name: 'Life Drain', tier: 1, cost: 3, color: '#ff5b47', how: 'A heart' },
  fox: { name: 'Spirit Fox', tier: 2, cost: 4, color: '#ffae93', how: 'A fox head in one line: ear, ear, cheek, chin, cheek' },
  totem: { name: 'Fire Totem', tier: 1, cost: 3, color: '#ff794a', how: 'A circle, then a line straight down from it' },
  sentinel: { name: 'Frost Sentinel', tier: 1, cost: 3, color: '#9eede3', how: 'A diamond' },
  rod: { name: 'Lightning Rod', tier: 1, cost: 3, color: '#d9fffa', how: 'A zigzag first, then a straight line down beside it' },
  blades: { name: 'Orbiting Blades', tier: 1, cost: 3, color: '#f6ddd5', how: 'A circle, then tap three dots inside it' },
  gravity: { name: 'Gravity Well', tier: 2, cost: 5, color: '#3d97f0', how: 'A spiral, from the outside in' },
  chrono: { name: 'Chrono Stop', tier: 2, cost: 5, color: '#b0d3fe', how: 'An hourglass: top line, diagonal, bottom line, diagonal back' },
  // Support cards: no damage, they set up your next spells.
  mend: { name: 'Mend', tier: 1, support: true, cost: 2, color: '#5fe8dc', how: 'A plus sign: one line down, one across' },
  focus: { name: 'Focus', tier: 1, support: true, cost: 0, color: '#5ea8fe', how: 'An infinity sign (a sideways 8) in one line' },
  shuffle: { name: 'Shuffle', tier: 1, support: true, cost: 0, color: '#5fe8dc', how: 'An X: two crossing lines' },
  empower: { name: 'Empower', tier: 1, support: true, cost: 1, color: '#ffae93', how: 'An arrow pointing up: a line up, then the ^ head' },
  haste: { name: 'Haste', tier: 1, support: true, cost: 2, color: '#ffc19b', how: 'A double chevron: two > marks side by side' },
  quick: { name: 'Quick Draw', tier: 1, support: true, cost: 1, color: '#fedad4', how: 'A U shape in one line' },
  overcharge: { name: 'Overcharge', tier: 2, support: true, cost: 2, color: '#ff806e', how: 'A square, then a zigzag bolt inside it' },
  hex: { name: 'Hex', tier: -1, cost: 0, color: '#95574d', how: 'It cannot be drawn', desc: 'Clogs your hand. Cast 2 other spells to clear it.' },
};
// Effect icons: a fixed set, so a hand card reads at a glance mid-fight.
// One colour, sharp corners, 24 x 24. ico(name) draws one in the text colour.
const GLYPHS = {
  target: 'M7.500 0H16.500L12 8ZM24 7.500V16.500L16 12ZM16.500 24H7.500L12 16ZM0 16.500V7.500L8 12ZM12 9.500L14.500 12 12 14.500 9.500 12Z',
  area: 'M12 0L14.500 7 21 3 17.500 9.500 24 12 17 14.500 21 21 14 17 12 24 10 17 3 21 7 14.500 0 12 6.500 9.500 3 3 9.500 7Z',
  chain: 'M15 0L3 14H10L6 24 21 9H13L19 0Z',
  block: 'M12 0L22 4 20 15 12 24 4 15 2 4ZM12 5V18.500L7.500 13.500 6.500 7Z',
  slow: 'M3 0H21V4L14.500 12 21 20V24H3V20L9.500 12 3 4ZM8 4L12 9 16 4Z',
  summon: 'M1 0L8 6H16L23 0 21 14 12 24 3 14ZM6 10L10.500 14.500 7 15ZM18 10L13.500 14.500 17 15Z',
  heal: 'M12 23L1 11 2.500 4 8 1.500 12 6.500 16 1.500 21.500 4 23 11Z',
  move: 'M1 2L12 12 1 22 5 12ZM11 2L23 12 11 22 15.500 12Z',
  mana: 'M12 0L20 8.500V15.500L12 24 4 15.500V8.500ZM12 4.500L7 9.500V14.500L12 12Z',
  cards: 'M0 5L12 1 17 17 5 22ZM15.500 3L24 6 18.500 23 9.500 21.500 19.500 18Z',
  buff: 'M12 0L22 12H16L18 24 12 18 6 24 8 12H2Z',
  status: 'M12 0L16 9.500 24 12 16 14.500 12 24 8 14.500 0 12 8 9.500Z',
  pierce: 'M24 0L20 13 16.500 9.500 4 24 0 20 14.500 7.500 11 4Z',
  echo: 'M8.500 2L16 12 8.500 22 1 12ZM8.500 7L5 12 8.500 17 12 12ZM16 2L23.500 12 16 22 14 19 19 12 14 5Z',
  smoke: 'M0 19L4 12 3 6 9 8 13 1 16 8 22 7 20 13 24 19 17 17 12 23 8 17Z',
  wings: 'M12 6L14 2 24 0 21 9 16 13 20 18 14 17 12 24 10 17 4 18 8 13 3 9 0 0 10 2Z',
  pen: 'M12 24L4 11 8 0H16L20 11ZM11.300 19V12L9.500 10 12 7.500 14.500 10 12.700 12V19Z',
  flame: 'M13 0L20 11 19 18 12 24 5 18 4 11 8 14ZM12.500 13L9 18.500 12 21 15.500 18Z',
  hammer: 'M2 2H17L23 8H15V11H11V8H2ZM10.500 13H15.500L17 24H9Z',
  moon: 'M15 0L7 7V16L16 24 5 21 0 12 5 3ZM18 5L19.500 9.500 24 11 19.500 12.500 18 17 16.500 12.500 12 11 16.500 9.500Z',
  book: 'M0 3L11 6V23L0 19ZM24 3L13 6V23L24 19Z',
  swords: 'M0 0L5 1 19 15 21 13 22.500 14.500 20 17 24 21 21 24 17 20 14.500 22.500 13 21 15 19 1 5ZM24 0L23 5 15.500 12.500 12.500 9.500 19 1ZM8.500 13.500L11.500 16.500 9 19 11 21 9.500 22.500 7 20 3 24 0 21 4 17 1.500 14.500 3 13 5 15Z',
  coins: 'M7 1H17L23 8V16L17 23H7L1 16V8ZM12 5L8 12 12 19 16 12Z',
  unknown: 'M4 8L6 2 12 0 19 3 20 9 14.500 13V16H9.500V10.500L14 8 13.500 5.500 11.500 5 9.500 8.500ZM12 18L15.500 21 12 24 8.500 21Z',
  link: 'M0 12L6 5 12 10 18 5 24 12 18 19 12 14 6 19ZM4.500 12L6.500 14.500 9.500 12 6.500 9.500ZM19.500 12L17.500 9.500 14.500 12 17.500 14.500Z',
};
const ico = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLYPHS[name]}"/></svg>`;
// Metal Mania's 1 looks like an I, so where a number stands alone its 1 is drawn.
const figures = n => String(n).replace(/1/g, '<svg class="one" viewBox="0 0 11 20" aria-label="1"><path d="M8 0V16L11 20H1L3.500 16V6L0 8Z"/></svg>');
const TAGS = { fireball: ['target', 'area'], lightning: ['chain'], frost: ['area', 'slow'], ward: ['block'], meteor: ['area'], storm: ['chain', 'area'], blizzard: ['area', 'slow'], blink: ['move'], drain: ['heal'], fox: ['summon', 'target'], totem: ['summon', 'target'], sentinel: ['summon', 'slow'], rod: ['summon', 'chain'], blades: ['summon'], gravity: ['area'], chrono: ['slow'], mend: ['heal'], focus: ['mana'], shuffle: ['cards'], empower: ['buff'], haste: ['move', 'mana'], quick: ['cards'], overcharge: ['buff'], hex: [] };
const BASIC = ['fireball', 'lightning', 'frost', 'ward', 'blink', 'drain', 'totem', 'sentinel', 'rod', 'blades'];
const ADVANCED = ['meteor', 'storm', 'blizzard', 'gravity', 'chrono', 'fox'];
SPELLS.super = { name: 'Super', tier: -2, cost: 0, color: '#f2a59c', how: 'Your own sigil', desc: 'Your super: draw your sigil when the Super meter is full.' };
const SUPPORT = ['mend', 'focus', 'shuffle', 'empower', 'haste', 'quick', 'overcharge'];
const SUMMONS = ['totem', 'sentinel', 'rod', 'blades', 'fox'];
const MAX_SUMMONS = 3;
const ONCE = ['mend', 'wildheat', 'icebreak', 'tearcircle', 'twincircle', 'strokecircle']; // gone for the rest of the fight once cast

// =====================================================================
// Elements: pick 2 of 5 per run (feature item 25). Each element card is its
// element's base shape plus rider marks (item 24), drawn as separate strokes.
// =====================================================================
const ELEMS = {
  fire: { name: 'Fire', color: '#f26419', base: 'circle', theme: 'Burn, and Heat that makes it stronger', starter: ['fireball'] },
  ice: { name: 'Ice', color: '#00d6c7', base: 'triangle', theme: 'Slow, Freeze and Cracks that Break', starter: ['frost'] },
  lightning: { name: 'Lightning', color: '#d9fffa', base: 'zigzag', theme: 'Many targets, builds Charge', starter: ['spark'] },
  arcane: { name: 'Arcane', color: '#3d97f0', base: '^ (missiles) and square (wards)', theme: 'Homing missiles, strong block', starter: ['missile'] },
  nature: { name: 'Nature', color: '#c4855f', base: 'wave', theme: 'Roots, healing and summons', starter: ['snare'] },
};
const ELEM_IDS = Object.keys(ELEMS);
const r0 = Math.round;
// Pillars and crates stop anything that flies straight, from you or from enemies --------
const clearLine = (ax, az, bx, bz) => !room.obs.some(o => segDist(o.x, o.z, { ax, az, bx, bz }) < o.r);
// The part of an enemy that can be hit from (x, z): its middle, else a side that sticks out. null = fully in the shadow.
function aimPoint(e, x = P.x, z = P.z) {
  const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1;
  for (const k of [0, 0.45, -0.45, 0.8, -0.8]) { const p = { x: e.x - dz / d * e.r * k, z: e.z + dx / d * e.r * k }; if (clearLine(x, z, p.x, p.z)) return p; }
  return null;
}
// How far a ray gets before a pillar or crate stops it.
function rayStop(x, z, dx, dz, max) {
  for (const o of room.obs) {
    const ox = o.x - x, oz = o.z - z, along = ox * dx + oz * dz, side = Math.abs(ox * dz - oz * dx);
    if (along > 0 && side < o.r) max = Math.min(max, Math.max(0, along - Math.sqrt(o.r * o.r - side * side)));
  }
  return max;
}
// A burst on a pillar happens on its surface, not inside it.
function surface(x, z) { for (const o of room.obs) { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1; if (d < o.r + 0.05) return { x: o.x + dx / d * (o.r + 0.05), z: o.z + dz / d * (o.r + 0.05) }; } return { x, z }; }
const burstHits = (x, z, r) => within(x, z, r).filter(e => aimPoint(e, x, z));
function nearestSeen(x, z, max, exclude) { return nearestEnemy(x, z, max, new Set([...(exclude || []), ...enemies.filter(e => !aimPoint(e, x, z))])); }
// Effect helpers --------------------------------------------------------
function aimDir(t) { t = t && (aimPoint(t) || t); if (t) { const dx = t.x - P.x, dz = t.z - P.z, d = Math.hypot(dx, dz) || 1; return [dx / d, dz / d]; } return [P.fx, P.fz]; }
function fireAt(s, t, o = {}) { const [dx, dz] = t && !t.dead ? aimDir(t) : o.dir || aimDir(null); launchFire(dx, dz, { dmg: s.dmg, splash: s.splash || 1.5, speed: 14 }, t, { scale: o.scale || 0.26, burn: o.burn, tok: castTok }); sfx('fire'); }
function addBlock(n, time) { P.block = (P.ward > 0 ? P.block : 0) + n; P.ward = Math.max(P.ward, time * BLOCK_LAST); P.fortMax = Math.max(P.fortMax || 0, P.block); ringFx(P.x, P.z, 2.2, '#3d97f0', 0.4); sfx('ward'); }
function drawExtra() { if (!hand || !hand.queue.length) return; if (hand.slots.length <= HAND) hand.slots.push(hand.queue.shift()); hand.quick = Math.max(hand.quick || 0, 3); hand.ver++; }
function refund(n) { setTimeout(() => { gainMp(n); num(P.x, 2.2, P.z, `+${n} MP`, '#f3e2d3'); }, 0); }
function within(x, z, r) { return enemies.filter(e => !e.dead && Math.hypot(e.x - x, e.z - z) < r + e.r); }
function root(e, t) { sprite('leafCast', e.x, 0.12, e.z, 1.6 + e.r * 1.6, { flat: true, color: FX_LOOK.nature.tint, grow: 0.5, life: 0.5, spin: -5 }); e.rootT = Math.max(e.rootT || 0, e.def.boss ? t * 0.3 : t); emit(e.x, 0.3, e.z, { n: 8, color: '#c4855f', speed: 2, up: 2, life: 0.5 }); }
function chill(e, t) { e.slowT = Math.max(e.slowT || 0, t); }
// ---------- growth within one fight ----------
// Fire: a cast that Burns somebody gives 1 Heat; every 3 Heat make Burn hit 1 harder.
// Ice: a card that Slows or Freezes an enemy leaves a Crack on it; the 3rd one Breaks for damage that rises with every Break.
// Neither runs out during the fight; clearRoom() resets Heat, and Cracks belong to the enemy.
const HEAT_STEP = 3, CRACKS = 3, BREAK_DMG = 5, BREAK_UP = 5;
const cracksNeeded = () => has('icepick') ? CRACKS - 1 : CRACKS;
const heatLv = () => state === 'room' ? Math.floor((P.heat || 0) / HEAT_STEP) : 0;
const burnDmg = () => 1 + heatLv();
const breakDmg = e => BREAK_DMG + BREAK_UP * (e.breaks || 0);
let castTok = null; // the cast being resolved: one cast gives Heat once, however many enemies it Burns
function gainHeat(n) {
  const was = heatLv(); P.heat = (P.heat || 0) + n;
  emit(P.x, 0.4, P.z, { n: 12, color: '#f26419', speed: 2, up: 4, life: 0.5 });
  if (heatLv() === was) return;
  num(P.x, 3, P.z, `Burn +${heatLv() - was}`, '#ffb35c', 36, 1.4); sfx('fire'); ringFx(P.x, P.z, 2.6, '#f26419', 0.5);
  heatFlight();
}
function ignite(e, t, tok) {
  const heats = tok && !tok.heat;
  if (e.dead) { // the hit killed it before it could burn: the flame still counts
    if (heats) { tok.heat = true; heatFrom(e); gainHeat(1); }
    return;
  }
  e.burn = Math.max(e.burn, t);
  if (heats) { tok.heat = true; gainHeat(1); }
}
// Returns true if this Crack makes the ice Break.
function crack(e) {
  if (e.dead || (e.type === 'golem' && e.weakEl !== 'ice')) return false; // the Golem shrugs Ice off while it is weak to something else
  e.cracks = (e.cracks || 0) + 1;
  emit(e.x, 1, e.z, { n: 8, color: '#cceae5', speed: 3, life: 0.35, size: 0.2 });
  if (e.badge?.crk) popBadge(e.badge.crk, 1.5, 320);
  if (e.cracks < cracksNeeded()) return false;
  breakIce(e); return true;
}
let breakSaid = 0;
function breakIce(e) {
  if (e.dead) return;
  const dmg = breakDmg(e); e.cracks = 0; e.breaks = (e.breaks || 0) + 1;
  sfx('ice'); shake(0.3, 0.25); ringFx(e.x, e.z, 2.2 + e.r, '#ffffff', 0.5); e.flash = 0.25;
  sprite('iceHit', e.x, 0.9, e.z, 3 + e.r * 2, { color: FX_LOOK.ice.tint, grow: 0.4, life: 0.5, alpha: 0.9 });
  emit(e.x, 1, e.z, { n: 30, color: '#dbf2ef', speed: 7, up: 3, life: 0.6, size: 0.4 });
  iceBurst(e);
  const t = performance.now(); if (t - breakSaid > 250) { breakSaid = t; num(e.x, 4.6, e.z, 'Break!', '#fff', 36, 1.2); } // said once when several Break together
  hurtEnemy(e, dmg, '#00d6c7', 0, 0, 'break');
  if (P.breakSpread) { const near = within(e.x, e.z, 3).filter(o => o !== e); setTimeout(() => { if (state === 'room') near.forEach(crack); }, 180); }
}
function burnTick(e) {
  e.burnTick = 1;
  if (P.burnSpread) for (const o of within(e.x, e.z, 2.5)) if (o !== e && !(o.burn > 0)) { o.burn = e.burn; emit(o.x, 0.8, o.z, { n: 10, color: '#f26419', speed: 3, up: 2, life: 0.4 }); }
  if (e.badge?.brn) popBadge(e.badge.brn, 1.35, 260);
  hurtEnemy(e, burnDmg(), '#f26419', 0, 0, 'burn');
}
// instant hit along a line from the player: pierce = all, else the first enemy
// under: runs through the ground (vines), so pillars don't stop it
function onLine(dx, dz, len, width, under) {
  const hits = []; if (!under) len = rayStop(P.x, P.z, dx, dz, len);
  for (const e of enemies) { if (e.dead) continue; const ax = e.x - P.x, az = e.z - P.z, along = ax * dx + az * dz, side = Math.abs(ax * dz - az * dx); if (along > 0 && along < len && side < width + e.r && (under || aimPoint(e))) hits.push([along, e]); }
  return hits.sort((a, b) => a[0] - b[0]);
}
function lineHit(t, len, width, color, fn, pierce = true, under = false) {
  const [dx, dz] = aimDir(t), hits = onLine(dx, dz, len, width, under);
  const list = pierce ? hits.map(h => h[1]) : hits.slice(0, 1).map(h => h[1]);
  const reach = under ? len : rayStop(P.x, P.z, dx, dz, len), end = pierce || !list.length ? reach : hits[0][0];
  if (end === reach && reach < len) blockFx(P.x + dx * end, P.z + dz * end, color);
  boltFx([new THREE.Vector3(P.x, 1, P.z), new THREE.Vector3(P.x + dx * end, 1, P.z + dz * end)], color, 0.05, 0.25); rushSprite(hitElement(color), dx, dz, end);
  list.forEach(e => fn(e, dx, dz));
  return list;
}
// The enemies a chain reaches: the first one, then each time the nearest one not hit yet.
function chainFrom(first, n, range = 8) {
  const list = [], hit = new Set();
  for (let cur = first; cur && list.length < n; cur = nearestEnemy(cur.x, cur.z, range, hit)) { list.push(cur); hit.add(cur); }
  return list;
}
// Lightning that shows a miss: it runs straight ahead and hits nothing.
// The puff where a shot is stopped by a pillar or crate.
function blockFx(x, z, color) { sfx('hit'); sprite('glow', x, 1, z, 1.6, { color, grow: 0.5, life: 0.2, alpha: 0.6 }); emit(x, 1, z, { n: 12, color, speed: 3, up: 1.5, life: 0.35, size: 0.25 }); emit(x, 1, z, { n: 6, color: '#96524a', speed: 2, up: 2, life: 0.5, size: 0.3 }); }
function missBolt(color, len) { const r = rayStop(P.x, P.z, P.fx, P.fz, len); if (r < len) blockFx(P.x + P.fx * r, P.z + P.fz * r, color); len = r; boltFx(jagged(new THREE.Vector3(P.x, 1.4, P.z), new THREE.Vector3(P.x + P.fx * len, 0.3, P.z + P.fz * len), 7, 0.25), color); }
function chainZap(first, dmg, n, color, onHit, missLen = 9) {
  let from = new THREE.Vector3(P.x, 1.6, P.z);
  sfx('zap');
  if (!first) return missBolt(color, missLen);
  for (const cur of chainFrom(first, n + moreChain(castTok?.el))) {
    const to = new THREE.Vector3(cur.x, 0.8, cur.z);
    boltFx(jagged(from, to), color); hurtEnemy(cur, dmg, color, 0, 0, 'zap!'); onHit?.(cur);
    from = to;
  }
}
// Boss fights: a Guard that stops an attack gives MP back, once per Guard.
const GUARD_MP = 2;
function guardPays() { if (!P.guardPay) return; P.guardPay = false; gainMp(GUARD_MP); num(P.x, 2.6, P.z, `+${GUARD_MP} MP`, '#7db9f5', true); }
// Who is attacking right now: set while an enemy acts, while its delayed attack lands and while its shot hits.
let acting = null;
const attacker = () => acting && !acting.dead ? acting : nearestEnemy(P.x, P.z, 20);
// Something flies from your shield to the attacker. Damage lands on arrival, so it never kills an enemy in the middle of its own move.
function payBack(e, dmg, o = {}) {
  if (!e || e.dead) return;
  fly('arcane', e, { x: o.x ?? P.x, z: o.z ?? P.z, w: o.w ?? 1.6, speed: o.speed ?? 20, hit: t => { sfx('hit'); hurtEnemy(t, dmg, '#3d97f0', 0, 0, 'reflect'); o.onHit?.(t); } });
}
// Mirror Ward: the attack goes back to whoever made it, twice as hard. Bosses take what they dealt, at most REFLECT_BOSS:
// reflecting alone must not win a boss fight. A room-wide attack is thrown back too, but breaks the mirror.
function mirrorBack(d, x = P.x, z = P.z, big = false) {
  const e = attacker(); guardPays(); shell.flash = 1; shell.turn = 1;
  sfx('mirror'); shake(big ? 0.4 : 0.15, 0.18);
  const dx = (e ? e.x : x + P.fx) - P.x, dz = (e ? e.z : z + P.fz) - P.z, l = Math.hypot(dx, dz) || 1;
  sprite('arcHit', P.x + dx / l, 1, P.z + dz / l, 3, { color: '#cfe6ff', grow: 0.3, life: 0.3 });
  emit(P.x + dx / l, 1, P.z + dz / l, { n: 16, color: '#cfe6ff', speed: 6, up: 2, life: 0.35, size: 0.28 });
  num(P.x, 2.4, P.z, 'Reflected!', '#cfe6ff', 28);
  if (e) payBack(e, e.def.boss ? Math.min(REFLECT_BOSS, d) : d * 2, { w: 2.6, speed: 24, onHit: t => { ringFx(t.x, t.z, 1.6 + t.r, '#cfe6ff', 0.35); shake(0.12, 0.12); } });
  if (big) { P.mirrorT = 0; shards('#cfe6ff'); sfx('shatter'); }
}
// Block riders: what happens to the attacker when your block soaks a hit.
function onBlockHit(soak) {
  guardPays();
  if (has('manaplate')) { gainMp(1); num(P.x, 3.1, P.z, '+1 MP', '#7db9f5', true); }
  const m = P.wardMods; if (!m) return;
  const e = attacker(), near = nearestEnemy(P.x, P.z, 3);
  if (m.cap) m.store = (m.store || 0) + soak;
  if (m.shell) { gainMp(1); num(P.x, 2.8, P.z, '+1 MP', '#f3e2d3', true); emit(P.x, 1, P.z, { n: 14, color: '#f3e2d3', speed: 3, up: 3, life: 0.5, size: 0.3 }); sfx('coin'); }
  if (near && m.chill) { chill(near, 3); crack(near); }
  if (!e) return;
  if (m.thorns) { shell.stab = 1; payBack(e, m.thorns, { w: 1.4, speed: 30 }); }
  if (m.glacier) { e.frozen = Math.max(e.frozen, e.def.boss ? 0.5 : 1.5); crack(e); }
  if (m.ember) { const [dx, dz] = aimDir(e); launchFire(dx, dz, { dmg: m.ember, splash: 1, speed: 14 }, e, { scale: 0.18 }); }
}
function onWardEnd() {
  const m = P.wardMods; P.wardMods = null; P.fort = false; P.fortMax = 0; if (!m) return;
  if (m.cap && m.store) { const total = m.store * 0.7, list = within(P.x, P.z, 9).slice(0, 4); list.forEach(e => { boltFx(jagged(new THREE.Vector3(P.x, 1.4, P.z), new THREE.Vector3(e.x, 0.8, e.z)), '#d9fffa'); hurtEnemy(e, total / list.length, '#d9fffa', 0, 0, 'zap'); }); if (list.length) { sfx('zap'); num(P.x, 2.6, P.z, 'Capacitor!', '#d9fffa', true); } }
  if (m.living) { run.hp = Math.min(run.maxHp, run.hp + m.living); num(P.x, 2, P.z, `+${m.living}`, '#5fe8dc', true); }
}
function wardMods(o) { P.wardMods = { ...(P.wardMods || {}), ...o }; }
// Ice walls and frost blooms ---------------------------------------------
function hitsWall(x, z) { return zones.some(zn => zn.kind === 'icewall' && segDist(x, z, zn) < 0.6); }
function segDist(x, z, w) { const vx = w.bx - w.ax, vz = w.bz - w.az, L = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((x - w.ax) * vx + (z - w.az) * vz) / L)); return Math.hypot(x - (w.ax + vx * t), z - (w.az + vz * t)); }
let wardWas = 0;
function updateElements(dt) {
  if (wardWas > 0 && !(P.ward > 0 && P.block > 0)) onWardEnd();
  wardWas = P.ward > 0 && P.block > 0 ? 1 : 0;
  if (P.mirrorT > 0) P.mirrorT -= dt;
  for (let i = zones.length - 1; i >= 0; i--) {
    const zn = zones[i];
    if (zn.kind !== 'icewall' && zn.kind !== 'bloom') continue;
    zn.t += dt;
    if (zn.kind === 'icewall') for (const e of enemies) { if (e.dead) continue; const d = segDist(e.x, e.z, zn); if (d < 0.7 + e.r) { const vx = zn.bz - zn.az, vz = -(zn.bx - zn.ax), L = Math.hypot(vx, vz) || 1, side = Math.sign((e.x - zn.ax) * vx + (e.z - zn.az) * vz) || 1; e.x += vx / L * side * (0.7 + e.r - d); e.z += vz / L * side * (0.7 + e.r - d); } }
    if (zn.kind === 'bloom') { zn.tick -= dt; if (zn.tick <= 0) { zn.tick = 1.5; for (const e of within(zn.x, zn.z, zn.r)) { root(e, 1.5); chill(e, 3); if (!zn.hit?.has(e)) { (zn.hit ||= new Set()).add(e); crack(e); } } } }
    if (zn.t >= zn.life) { (zn.meshes || []).forEach(m => scene.remove(m)); zones.splice(i, 1); }
  }
}
function makeIceWall(len, life) {
  const dx = P.fx, dz = P.fz, cx = P.x + dx * 2.4, cz = P.z + dz * 2.4, px = -dz, pz = dx;
  const zn = { kind: 'icewall', ax: cx - px * len / 2, az: cz - pz * len / 2, bx: cx + px * len / 2, bz: cz + pz * len / 2, t: 0, life, meshes: [] };
  for (let i = 0; i < 5; i++) { const k = i / 4 - 0.5, m = new THREE.Mesh(G.oct, add('#9eede3', 0.6)); m.scale.set(0.7, 1.4, 0.7); m.position.set(cx + px * len * k, 0.9, cz + pz * len * k); scene.add(m); zn.meshes.push(m); }
  zones.push(zn); sfx('ice');
}

// The cards --------------------------------------------------------------
// st(L): stats at level L (0 = base card, 1 = upgraded). fx(s, target, grade). look: which preview cartoon to show.
const ECARDS = {
  // Fire
  qfire: { el: 'fire', rar: 'common', name: 'Quick Fireball', cost: 2, base: 'circle', marks: ['curl'], look: 'fireball', aim: 'target', r: 1.4, st: L => ({ dmg: 2 + L, splash: 1.4 }), line: s => `Deal ${r0(s.dmg)}. Draw 1 card. +1 MP if it hits a Burning enemy.`, fx: (s, t) => { if (t && t.burn > 0) refund(1); fireAt(s, t); drawExtra(); } },
  guardflame: { el: 'fire', rar: 'common', name: 'Guarded Flame', cost: 2, base: 'circle', marks: ['underline'], look: 'fireball', aim: 'target', r: 1.4, st: L => ({ dmg: 2 + L, splash: 1.4, block: 5 + L * 2 }), line: s => `Deal ${r0(s.dmg)}. Block ${s.block}, +2 for every 3 Heat.`, fx: (s, t) => { fireAt(s, t); addBlock(s.block, 4); } },
  kindle: { el: 'fire', rar: 'common', name: 'Kindle', cost: 2, base: 'circle', marks: ['dot'], look: 'fireball', aim: 'target', r: 1.4, st: L => ({ dmg: 2, splash: 1.4, burn: 3 + L }), line: s => `Deal ${r0(s.dmg)}. Burn ${s.burn} s.`, fx: (s, t) => fireAt(s, t, { burn: s.burn }) },
  lance: { el: 'fire', rar: 'common', name: 'Fire Lance', cost: 2, base: 'circle', marks: ['tail'], look: 'lightning', aim: 'target', r: 1, st: L => ({ dmg: 3 + L, burn: 2 }), line: s => `Deal ${r0(s.dmg)}. Burn ${s.burn} s. Pierce.`, fx: (s, t) => { sfx('fire'); lineHit(t, 11, 0.7, '#f26419', e => { hurtEnemy(e, s.dmg, '#f26419', 0, 0, 'fire'); ignite(e, s.burn, castTok); }); } },
  firering: { el: 'fire', rar: 'uncommon', name: 'Firestorm Ring', cost: 3, base: 'circle', marks: ['ring'], look: 'meteor', aim: 'target', r: 3.2, st: L => ({ dmg: 3 + L, splash: 3.2, burn: 3 }), line: s => `Deal ${r0(s.dmg)} in a huge burst. Burn ${s.burn} s.`, fx: (s, t) => fireAt(s, t, { scale: 0.4, burn: s.burn }) },
  twinflame: { el: 'fire', rar: 'uncommon', name: 'Twin Flame', cost: 3, base: 'circle', marks: ['beside:circle'], look: 'fireball', aim: 'target', r: 1.4, st: L => ({ dmg: 3 + L, splash: 1.4, burn: 3 }), line: s => `Deal ${r0(s.dmg)} to 2 enemies. Burn ${s.burn} s.`, fx: (s, t) => { const t2 = twinTarget(t) || t, d2 = aimDir(t2); fireAt(s, t, { burn: s.burn }); castLater(() => state === 'room' && fireAt(s, t2, { dir: d2, burn: s.burn }), 120); } },
  combust: { el: 'fire', rar: 'uncommon', name: 'Combust', cost: 3, base: 'circle', marks: ['dot', 'ring'], look: 'meteor', aim: 'self', r: 12, st: L => ({ dmg: 2 + L }), line: s => `Burning enemies explode for ${s.dmg} plus all Burn damage left.`, fx: s => { let n = 0; for (const e of enemies.filter(e => !e.dead && e.burn > 0)) { const d = s.dmg + e.burn * burnDmg(); e.burn = 0; n++; ringFx(e.x, e.z, 1.8, '#f26419', 0.4); emit(e.x, 0.8, e.z, { n: 20, color: '#f26419', speed: 5, up: 3, life: 0.5 }); for (const o of within(e.x, e.z, 1.8)) hurtEnemy(o, o === e ? d : d * 0.4, '#f26419', 0, 0, 'fire'); } if (n) { sfx('boom'); shake(0.2, 0.2); } else padMsg('Nothing to combust', 'Set enemies on fire first (Kindle, Burn)', '#f26419'); } },
  // Rare growth cards change a rule for the rest of the fight, so they leave the deck until the next one (ONCE).
  wildheat: { el: 'fire', rar: 'rare', name: 'Spreading Fire', cost: 4, base: 'circle', marks: ['inner:square'], look: 'meteor', aim: 'self', r: 12, st: L => ({ heat: 3 + L * 3 }), line: s => `+${s.heat} Heat. This fight, Burn spreads to nearby enemies. Once per fight.`, fx: s => { P.burnSpread = true; gainHeat(s.heat); ringFx(P.x, P.z, 8, '#f26419', 0.7); } },
  // Ice
  shard: { el: 'ice', rar: 'common', name: 'Ice Shard', cost: 2, base: 'triangle', marks: ['tail'], look: 'lightning', aim: 'target', r: 1, st: L => ({ dmg: 3 + L }), line: s => `Deal ${r0(s.dmg)}, +2 if Cracked. Slow 2 s. Knock back.`, fx: (s, t) => { sfx('ice'); lineHit(t, 11, 0.6, '#00d6c7', (e, dx, dz) => { hurtEnemy(e, s.dmg + (e.cracks ? 2 : 0), '#00d6c7', dx * 14, dz * 14); chill(e, 2); crack(e); }, false); } },
  coldsnap: { el: 'ice', rar: 'common', name: 'Cold Snap', cost: 2, base: 'triangle', marks: ['dot'], look: 'frost', aim: 'self', r: 5.5, st: L => ({ dmg: 1, time: 4 + L * 1.5 }), line: s => `Deal ${s.dmg} around you. Slow ${s.time} s.`, fx: s => { sfx('ice'); ringFx(P.x, P.z, 5.5, '#00d6c7', 0.5); for (const e of within(P.x, P.z, 5.5)) { chill(e, s.time); hurtEnemy(e, s.dmg, '#00d6c7'); crack(e); } } },
  frostarmor: { el: 'ice', rar: 'common', name: 'Frost Armor', cost: 2, base: 'triangle', marks: ['underline'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 11 + L * 4 }), line: s => `Block ${s.block}. Slow and Crack attackers.`, fx: s => { addBlock(s.block, 4); wardMods({ chill: true }); } },
  insight: { el: 'ice', rar: 'common', name: 'Glacial Insight', cost: 2, base: 'triangle', marks: ['curl'], look: 'frost', aim: 'self', r: 2.6, st: L => ({ dmg: 1 + L, freeze: 1 + L * 0.4 }), line: s => `Deal ${s.dmg} around you. Freeze ${+s.freeze.toFixed(1)} s. Draw 1 card, 2 on a Break.`, fx: s => { const broke = novaAt(P.x, P.z, 2.6, s.dmg, s.freeze); drawExtra(); if (broke) drawExtra(); } },
  shatter: { el: 'ice', rar: 'uncommon', name: 'Shatter', cost: 3, base: 'triangle', marks: ['through'], look: 'frost', aim: 'self', r: 6, st: L => ({ dmg: 3 + L }), line: s => `Deal ${r0(s.dmg)} around you. Triple if Frozen or Cracked.`, fx: s => { sfx('ice'); ringFx(P.x, P.z, 6, '#ffffff', 0.4); for (const e of within(P.x, P.z, 6)) { const fr = e.frozen > 0 || e.cracks > 0; hurtEnemy(e, s.dmg * (fr ? 3 : 1), fr ? '#ffffff' : '#00d6c7'); if (fr) { e.frozen = 0; emit(e.x, 0.8, e.z, { n: 18, color: '#fff4f1', speed: 6, up: 3, life: 0.5 }); } } } },
  icewall: { el: 'ice', rar: 'uncommon', name: 'Ice Wall', cost: 3, base: 'triangle', marks: ['beside:triangle'], look: 'ward', aim: 'target', r: 1.5, st: L => ({ time: 5 + L * 2, len: 6 }), line: s => `A wall for ${s.time} s. Stops enemies and shots.`, fx: s => makeIceWall(s.len, s.time) },
  icebreak: { el: 'ice', rar: 'rare', name: 'Spreading Cracks', cost: 4, base: 'triangle', marks: ['inner:circle'], look: 'frost', aim: 'self', r: 12, st: L => ({ n: 1 + L }), line: s => `Break all enemies${s.n > 1 ? ' twice' : ''}. This fight, a Break Cracks nearby enemies. Once per fight.`, fx: s => { P.breakSpread = true; ringFx(P.x, P.z, 10, '#00d6c7', 0.7); for (let i = 0; i < s.n; i++) setTimeout(() => { if (state === 'room') enemies.filter(e => !e.dead && !(e.type === 'golem' && e.weakEl !== 'ice')).forEach(breakIce); }, i * 350); } },
  // Lightning (casting builds Charge)
  spark: { el: 'lightning', rar: 'starter', name: 'Spark', cost: 2, base: 'zigzag', marks: [], look: 'lightning', aim: 'target', r: 1.2, st: L => ({ dmg: 2 + L, n: 2 }), line: s => `Deal ${r0(s.dmg)}. Chain 2.`, fx: (s, t) => chainZap(t, s.dmg, s.n, '#d9fffa') },
  static: { el: 'lightning', rar: 'common', name: 'Static Burst', cost: 2, base: 'zigzag', marks: ['check'], look: 'lightning', aim: 'target', r: 1.2, st: L => ({ dmg: 2, mp: 1 + L }), line: s => `Deal ${r0(s.dmg)}. Chain 2. +${s.mp} MP.`, fx: (s, t) => { chainZap(t, s.dmg, 2, '#d9fffa'); refund(s.mp); } },
  jolt: { el: 'lightning', rar: 'common', name: 'Jolt', cost: 1, base: 'zigzag', marks: ['dot'], look: 'lightning', aim: 'target', r: 1.2, st: L => ({ dmg: 1 + L }), line: s => `Deal ${r0(s.dmg)}. Shock.`, fx: (s, t) => chainZap(t, s.dmg, 1, '#d9fffa', e => { e.shock = true; num(e.x, 2.4, e.z, 'Shocked', '#d9fffa'); }) },
  flash: { el: 'lightning', rar: 'common', name: 'Flash Step', cost: 2, base: 'zigzag', marks: ['tail'], look: 'blink', aim: 'move', r: 1, st: L => ({ dmg: 2 + L, dist: 5 + L }), line: s => `Dash ${s.dist} m. Deal ${r0(s.dmg)} to all you pass.`, fx: s => { const [dx, dz] = moveDir(), ox = P.x, oz = P.z; sfx('zap'); for (const e of enemies) { if (e.dead) continue; const t = Math.max(0, Math.min(1, ((e.x - ox) * dx + (e.z - oz) * dz) / s.dist)); if (Math.hypot(e.x - (ox + dx * s.dist * t), e.z - (oz + dz * s.dist * t)) < 1 + e.r) hurtEnemy(e, s.dmg, '#d9fffa', 0, 0, 'zap'); } P.x += dx * s.dist; P.z += dz * s.dist; collide(P, 0.4); P.inv = Math.max(P.inv, 0.35); hero.g.position.set(P.x, 0, P.z); boltFx(jagged(new THREE.Vector3(ox, 1, oz), new THREE.Vector3(P.x, 1, P.z), 6, 0.3), '#d9fffa'); } },
  overload: { el: 'lightning', rar: 'uncommon', name: 'Overload', cost: 3, base: 'zigzag', marks: ['beside:zigzag'], look: 'storm', aim: 'self', r: 9, st: L => ({ dmg: 2, n: 3 + L * 2 }), line: s => `${s.n} bolts, +1 per Charge (up to 10). Each deals ${r0(s.dmg)}.`, fx: s => { const n = s.n + Math.min(10, P.charge || 0); const list = enemies.filter(e => !e.dead); sfx('zap'); for (let i = 0; i < n && list.length; i++) { const e = pick(list); castLater(() => { if (e.dead || state !== 'room') return; boltFx(jagged(new THREE.Vector3(e.x, 10, e.z - 2), new THREE.Vector3(e.x, 0.3, e.z), 7, 0.6), '#d9fffa', 0.09, 0.25); hurtEnemy(e, s.dmg, '#d9fffa', 0, 0, 'zap!'); }, i * 110); } } },
  // Neutral basic attack, in every starter deck. Matched by its own template (no recipe).
  strike: { el: 'neutral', rar: 'starter', name: 'Magic Bolt', cost: 1, noRecipe: true, how: 'A V shape', look: 'lightning', aim: 'target', r: 1, st: L => ({ dmg: 2 + L }), line: s => `Deal ${r0(s.dmg)}.`, fx: (s, t) => { sfx('zap'); fly('neutral', t, { w: 2.1, hit: e => hurtEnemy(e, s.dmg, '#f0e6e2', 0, 0, 'zap!') }); } },
  // Arcane
  missile: { el: 'arcane', rar: 'starter', name: 'Arcane Missile', cost: 2, noRecipe: true, how: 'A ^ shape, like an arrowhead pointing up', look: 'lightning', aim: 'target', r: 1, st: L => ({ dmg: 1, n: 4 + L }), line: s => `${s.n} homing bolts. Each deals ${r0(s.dmg)}.`, fx: s => { const foe = P.foe && !P.foe.dead ? P.foe : nearestEnemy(P.x, P.z, 30); for (let i = 0; i < s.n; i++) castLater(() => { if (state === 'room') missileAt(s.dmg, foe || { x: P.x + P.fx * 9, z: P.z + P.fz * 9 }); }, i * 120); } },
  wardinsight: { el: 'arcane', rar: 'common', name: 'Ward of Insight', cost: 2, base: 'square', marks: ['curl'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 11 + L * 3 }), line: s => `Block ${s.block}. Draw 1 card.`, fx: s => { addBlock(s.block, 4); drawExtra(); } },
  spiked: { el: 'arcane', rar: 'common', name: 'Spiked Ward', cost: 2, base: 'square', marks: ['dot'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 8 + L * 3, thorns: 3 + L }), line: s => `Block ${s.block}. Attackers take ${s.thorns}.`, fx: s => { addBlock(s.block, 4); wardMods({ thorns: s.thorns }); } },
  shell: { el: 'arcane', rar: 'common', name: 'Mana Shell', cost: 2, base: 'square', marks: ['check'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 7 + L * 3, mp: 1 + L }), line: s => `Block ${s.block}. +${s.mp} MP, and +1 MP per hit blocked.`, fx: s => { addBlock(s.block, 4); wardMods({ shell: true }); refund(s.mp); } },
  repulse: { el: 'arcane', rar: 'common', name: 'Repulse', cost: 2, base: 'square', marks: ['tail'], look: 'ward', aim: 'self', r: 5, st: L => ({ block: 4 + L * 2, dmg: 2 }), line: s => `Block ${s.block}. Deal ${r0(s.dmg)}. Blow enemies and shots away.`, fx: s => { addBlock(s.block, 3); repulseWave(s.dmg); } },
  slam: { el: 'arcane', rar: 'uncommon', name: 'Ward Slam', cost: 3, base: 'square', marks: ['xin'], look: 'frost', aim: 'self', r: 4, st: L => ({ mul: 0.5 + L * 0.2 }), line: s => `Deal ${Math.round(s.mul * 100)}% of your Block around you.`, fx: s => { const d = Math.max(1, (P.ward > 0 ? P.block : 0) * s.mul); shake(0.35, 0.25); sfx('boom'); const [cx, cz] = [P.x, P.z]; shell.flash = 1; ringFx(cx, cz, 4, '#3d97f0', 0.5); domeFx(4, '#3d97f0'); shards('#3d97f0', 7); for (const e of within(cx, cz, 4)) hurtEnemy(e, d, '#3d97f0'); } },
  fortress: { el: 'arcane', rar: 'uncommon', name: 'Fortress', cost: 4, base: 'square', marks: ['inner:square'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 20 + L * 5 }), line: s => `Block ${s.block}. Lasts until used up.`, fx: s => { P.fort = true; P.fortMax = 0; shell.rise = 0; addBlock(s.block, Infinity); sfx('wall'); shake(0.25, 0.25); emit(P.x, 0.2, P.z, { n: 30, color: '#8fb9ea', speed: 4, up: 2, life: 0.5, spread: 1 }); } },
  mirror: { el: 'arcane', rar: 'rare', name: 'Mirror Ward', cost: 4, base: 'square', marks: ['ring'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 5 + L * 3, time: 4 + L * 1.5 }), line: s => `Block ${s.block}. Throw attacks back for ${s.time} s.`, fx: s => { addBlock(s.block, s.time + 3); P.mirrorT = s.time; shell.turn = 1; sfx('mirror'); } },
  // Nature
  snare: { el: 'nature', rar: 'starter', name: 'Vine Snare', cost: 2, base: 'wave', marks: [], look: 'lightning', aim: 'target', r: 1, st: L => ({ dmg: 2 + L, root: 1.8 + L * 0.5 }), line: s => `Deal ${r0(s.dmg)}. Root ${+s.root.toFixed(1)} s. Pierce.`, fx: (s, t) => lineHit(t, 9, 0.9, '#c4855f', e => { root(e, s.root); hurtEnemy(e, s.dmg, '#c4855f'); }, true, true) },
  whip: { el: 'nature', rar: 'common', name: 'Thorn Whip', cost: 2, base: 'wave', marks: ['tail'], look: 'lightning', aim: 'target', r: 1, st: L => ({ dmg: 3 + L }), line: s => `Deal ${r0(s.dmg)}. Pull the enemy to you.`, fx: (s, t) => { if (!t) return void boltFx([new THREE.Vector3(P.x, 1, P.z), new THREE.Vector3(P.x + P.fx * rayStop(P.x, P.z, P.fx, P.fz, 6), 0.6, P.z + P.fz * rayStop(P.x, P.z, P.fx, P.fz, 6))], '#c4855f', 0.06, 0.3); boltFx([new THREE.Vector3(P.x, 1, P.z), new THREE.Vector3(t.x, 1, t.z)], '#c4855f', 0.06, 0.3); hurtEnemy(t, s.dmg, '#c4855f'); if (!t.def.boss) { const dx = P.x - t.x, dz = P.z - t.z, d = Math.hypot(dx, dz) || 1; if (d > 1.6) { t.x += dx / d * (d - 1.5); t.z += dz / d * (d - 1.5); } } } },
  seed: { el: 'nature', rar: 'common', name: 'Seed Bomb', cost: 2, base: 'wave', marks: ['dot'], look: 'meteor', aim: 'target', r: 2.5, st: L => ({ dmg: 2, root: 2 + L * 0.5 }), line: s => `Bursts after 1 s. Deal ${s.dmg}. Root ${+s.root.toFixed(1)} s.`, fx: (s, t, grade, plan) => { const { x, z } = plan.spots[0]; discFx(x, z, 2.5, '#c4855f', 1, 0.25); castLater(() => { if (state !== 'room') return; ringFx(x, z, 2.5, '#c4855f', 0.5); for (const e of within(x, z, 2.5)) { root(e, s.root); hurtEnemy(e, s.dmg, '#c4855f'); } }, 1000); } },
  overgrowth: { el: 'nature', rar: 'rare', name: 'Overgrowth', cost: 4, base: 'circle', marks: ['inner:wave'], look: 'blizzard', aim: 'self', r: 12, st: L => ({ root: 3 + L, heal: 1 }), line: s => `Root all enemies ${s.root} s. Heal ${s.heal} for each.`, fx: s => { const list = enemies.filter(e => !e.dead); list.forEach(e => { root(e, s.root); hurtEnemy(e, 1, '#c4855f'); }); const h = list.length * s.heal; run.hp = Math.min(run.maxHp, run.hp + h); if (h) num(P.x, 2, P.z, `+${h}`, '#5fe8dc', true); ringFx(P.x, P.z, 10, '#c4855f', 0.8); } },
  // Fusion cards (only offered to that pair of elements)
  frostfire: { el: 'fusion', pair: 'fire+ice', rar: 'rare', name: 'Frostfire Comet', cost: 4, base: 'circle', marks: ['inner:triangle'], look: 'meteor', aim: 'crowd', r: 3, st: L => ({ dmg: 4 + L }), line: s => `Deal ${r0(s.dmg + 2)}. Burn 4 s. Freeze 1.5 s.`, fx: (s, t, grade, plan) => { const { x, z } = plan.spots[0], tok = castTok; castLater(() => { if (state !== 'room') return; sfx('boom'); shake(0.25, 0.25); ringFx(x, z, 3, '#f26419', 0.5); ringFx(x, z, 2.6, '#00d6c7', 0.5); for (const e of within(x, z, 3)) { hurtEnemy(e, s.dmg, '#feb9ad', 0, 0, 'fire'); ignite(e, 4, tok); e.frozen = Math.max(e.frozen, e.def.boss ? 0.5 : 1.5); hurtEnemy(e, 2, '#ffffff'); crack(e); } }, 450); discFx(x, z, 3, '#feb9ad', 0.5, 0.25); } },
  plasma: { el: 'fusion', pair: 'fire+lightning', rar: 'rare', name: 'Plasma Bolt', cost: 4, base: 'circle', marks: ['beside:zigzag'], look: 'lightning', aim: 'target', r: 1.2, st: L => ({ dmg: 3 + L }), line: s => `Deal ${r0(s.dmg)}. Chain 4. Burn 3 s.`, fx: (s, t) => chainZap(t, s.dmg, 4, '#fe9e7e', e => ignite(e, 3, castTok)) },
  ember: { el: 'fusion', pair: 'arcane+fire', rar: 'rare', name: 'Ember Bastion', cost: 4, base: 'square', marks: ['inner:circle'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 11 + L * 3, fire: 2 + L }), line: s => `Block ${s.block}. Fireballs hit attackers for ${s.fire}.`, fx: s => { addBlock(s.block, 6); wardMods({ ember: s.fire }); } },
  wildfire: { el: 'fusion', pair: 'fire+nature', rar: 'rare', name: 'Wildfire', cost: 4, base: 'wave', marks: ['beside:circle'], look: 'lightning', aim: 'target', r: 1, st: L => ({ root: 2.5 + L * 0.5, burn: 5 + L }), line: s => `Root ${s.root} s. Burn ${s.burn} s, and it spreads. Pierce.`, fx: (s, t) => { const hit = lineHit(t, 9, 1, '#fe9673', e => { root(e, s.root); ignite(e, s.burn, castTok); }, true, true); for (const e of hit) for (const o of within(e.x, e.z, 2)) o.burn = Math.max(o.burn, s.burn * 0.6); } },
  shatterstorm: { el: 'fusion', pair: 'ice+lightning', rar: 'rare', name: 'Shatterstorm', cost: 4, base: 'triangle', marks: ['inner:zigzag'], look: 'lightning', aim: 'target', r: 1.2, st: L => ({ dmg: 2 + L }), line: s => `Deal ${r0(s.dmg)}. Chain 5. Slow 3 s. Triple if Frozen.`, fx: (s, t) => chainZap(t, s.dmg, 5, '#c0f6ef', e => { if (e.frozen > 0) { hurtEnemy(e, s.dmg * 2, '#ffffff'); e.frozen = 0; } chill(e, 3); crack(e); }) },
  glacier: { el: 'fusion', pair: 'arcane+ice', rar: 'rare', name: 'Glacier Shell', cost: 4, base: 'square', marks: ['inner:triangle'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 16 + L * 4 }), line: s => `Block ${s.block}. Freeze attackers 1.5 s.`, fx: s => { addBlock(s.block, 5); wardMods({ glacier: true }); } },
  frostbloom: { el: 'fusion', pair: 'ice+nature', rar: 'rare', name: 'Frost Bloom', cost: 3, base: 'wave', marks: ['beside:triangle'], look: 'blizzard', aim: 'self', r: 3.2, st: L => ({ time: 6 + L * 2 }), line: s => `Ice flowers for ${s.time} s. Root and Slow.`, fx: s => { zones.push({ kind: 'bloom', x: P.x, z: P.z, r: 3.2, t: 0, life: s.time, tick: 0, meshes: [discFx(P.x, P.z, 3.2, '#9eede3', s.time, 0.25)] }); sfx('ice'); } },
  capacitor: { el: 'fusion', pair: 'arcane+lightning', rar: 'rare', name: 'Capacitor Ward', cost: 4, base: 'square', marks: ['inner:zigzag'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 12 + L * 3 }), line: s => `Block ${s.block}. Then deal back 70% of what it took.`, fx: s => { addBlock(s.block, 5); wardMods({ cap: true, store: 0 }); } },
  stormseed: { el: 'fusion', pair: 'lightning+nature', rar: 'rare', name: 'Storm Seed', cost: 3, base: 'wave', marks: ['beside:zigzag'], look: 'rod', aim: 'self', r: 1.4, st: L => ({ lv: 1 + L }), line: s => statLine('rod', s.lv + 1), fx: s => summon('rod', stats('rod', s.lv + 1), '') },
  livingward: { el: 'fusion', pair: 'arcane+nature', rar: 'rare', name: 'Living Ward', cost: 3, base: 'square', marks: ['inner:wave'], look: 'ward', aim: 'self', r: 2, st: L => ({ block: 12 + L * 3, heal: 2 + L }), line: s => `Block ${s.block}. Heal ${s.heal} when it ends.`, fx: s => { addBlock(s.block, 5); wardMods({ living: s.heal }); } },
};
// Existing spells joining the elements (their effects live in cast()).
const OLD_IN = {
  fireball: ['fire', 'starter', 'circle', []], meteor: ['fire', 'rare', 'circle', ['inner:star']],
  frost: ['ice', 'starter', 'triangle', []], blizzard: ['ice', 'rare'],
  lightning: ['lightning', 'common', 'zigzag', ['ring']], rod: ['lightning', 'uncommon'], storm: ['lightning', 'rare', 'circle', ['inner:zigzag', 'inner:zigzag']],
  ward: ['neutral', 'starter', 'square', []],
  drain: ['nature', 'common'], fox: ['nature', 'uncommon'],
};
const MARK_WORDS = { dot: 'a dot beside it (just tap)', curl: 'a small loop beside it', underline: 'a line underneath', check: 'a check mark ✓ beside it', tail: 'lift, then a short line beside it', cross: 'a small x beside it', ring: 'a circle around it', through: 'a line straight through it', xin: 'an X inside', inner: s => `a small ${s} inside`, beside: s => `a second ${s} next to it` };
const SHAPE_WORDS = { circle: 'A circle', triangle: 'A triangle', square: 'A square', zigzag: 'A zigzag, top to bottom', wave: 'A wave ~ left to right', star: 'a star' };
function howOf(base, marks) { const ws = marks.map(m => { const [k, a] = m.split(':'); const w = MARK_WORDS[k]; return typeof w === 'function' ? w(SHAPE_WORDS[a].replace(/^A /, '').toLowerCase().split(',')[0]) : w; }); return SHAPE_WORDS[base] + (ws.length ? ', then ' + ws.join(', then ') : ''); }
const MARK_ICON = { dot: 'status', curl: 'cards', underline: 'block', check: 'mana', ring: 'area', tail: 'pierce', cross: 'status' };
// Magic circles: drawn once, they lie under you until the fight ends and change a rule. No limit: copies add up,
// but every circle takes a place in the deck. Keepers (mini bosses) give them.
// st: what an upgrade changes.
// TEST_ON is for the next features to try: put them behind it, and only the Test version (or an address with #test) has them.
const TEST_ON = /^Test version/.test(document.title) || location.hash === '#test';
// Block lasts half as long again (Guard 4 s -> 6 s), so it outlives the pause between two enemy volleys (about 4.4 s).
const BLOCK_LAST = 1.5, BLOCK_SOON = 2, BLOCK_THIN = 0.3;
const TEAR_EVERY = 3; // Tearing Circle: this many cards tear for one free cast
const CIRCLES = {
  tearcircle: { el: 'neutral', rar: 'rare', name: 'Tearing Circle', cost: 3, base: 'circle', marks: ['inring', 'core:zigzag'], color: '#ff5b47', look: 'ward', aim: 'self', r: 2, st: L => ({ pow: 0.5 + L * 0.25 }), line: s => `This fight, every ${TEAR_EVERY}rd card that tears casts itself at ${s.pow * 100}% power.`, sub: `Every ${TEAR_EVERY}rd torn card casts itself`, how: 'A big circle, a circle inside it, then a small zigzag in the middle' },
  twincircle: { el: 'neutral', rar: 'rare', name: 'Twin Circle', cost: 3, base: 'circle', marks: ['inring', 'core:triangle'], color: '#ffc44d', look: 'ward', aim: 'self', r: 2, st: L => ({ mp: L }), line: s => `This fight, Perfect drawings cast twice${s.mp ? ` and give ${s.mp} MP` : ''}.`, sub: 'Perfect drawings cast twice', how: 'A big circle, a circle inside it, then a small triangle in the middle' },
  strokecircle: { el: 'neutral', rar: 'rare', name: 'One-Line Circle', cost: 3, base: 'circle', marks: ['inring', 'across'], color: '#8fd0ff', look: 'ward', aim: 'self', r: 2, st: L => ({ dmg: L }), line: s => `This fight, one-stroke spells hit once more${s.dmg ? `, for ${s.dmg} more damage` : ''}.`, sub: 'One-stroke spells hit once more', how: 'A big circle, a circle inside it, then a line through both' },
};
for (const [id, c] of Object.entries(CIRCLES)) c.fx = s => layCircle(id, s);
Object.assign(ECARDS, CIRCLES);
// Cinders sets a whole group on fire and hardly hurts, so weak enemies live long enough to burn.
ECARDS.cinders = { el: 'fire', rar: 'uncommon', name: 'Cinders', cost: 2, base: 'circle', marks: ['check'], look: 'fireball', aim: 'target', r: 2.6, st: L => ({ dmg: 1, splash: 2.6, burn: 4 + L * 2 }), line: s => `Deal ${r0(s.dmg)} in a big burst. Burn ${s.burn} s.`, fx: (s, t) => fireAt(s, t, { burn: s.burn }) };
ELEMS.lightning.theme = 'Charge makes every spell jump to more enemies';
ELEMS.arcane.theme = 'Every few casts, a spell repeats for free';
ELEMS.nature.theme = 'A tree grows beside you and copies your last element';
for (const [id, c] of Object.entries(ECARDS)) {
  SPELLS[id] = { name: c.name, tier: c.rar === 'rare' ? 2 : 1, cost: c.cost, color: c.el === 'fusion' ? '#feb9ad' : c.el === 'neutral' ? '#f0e6e2' : ELEMS[c.el].color, how: c.how || howOf(c.base, c.marks), el: c.el, rar: c.rar, pair: c.pair, support: c.el === 'neutral' || undefined };
  if (!c.noRecipe) registerRecipe(id, c.base, c.marks, c.rar === 'rare' ? 1.5 : c.rar === 'uncommon' ? 1.6 : 1.7);
  TAGS[id] = (c.marks || []).map(m => m.split(':')[0]).filter(m => MARK_ICON[m]).map(m => MARK_ICON[m]);
}
for (const [id, [el, rar, base, marks]] of Object.entries(OLD_IN)) {
  Object.assign(SPELLS[id], { el, rar });
  if (base) { registerRecipe(id, base, marks, 1.7); SPELLS[id].how = howOf(base, marks); }
}
const elemCards = el => Object.keys(SPELLS).filter(id => SPELLS[id].el === el);
const pairKey = els => [...els].sort().join('+');
function poolFor(r = run) { const els = r.elements || ['fire', 'ice', 'lightning', 'arcane']; return [...els.flatMap(elemCards).filter(id => SPELLS[id].rar !== 'starter' || true), ...SUPPORT, ...Object.keys(ECARDS).filter(id => ECARDS[id].pair === pairKey(els))]; }

// Runes change one spell for the whole run (one rune per spell).
const RUNES = {
  fireball: [
    { id: 'split', name: 'Split Rune', desc: '3 small fireballs, 60% damage each.' },
    { id: 'bounce', name: 'Bounce Rune', desc: 'Bounces to 2 more enemies, 70% damage.' },
    { id: 'big', name: 'Giant Rune', desc: 'Double burst, +60% damage, but flies slowly.' },
  ],
  lightning: [
    { id: 'overload', name: 'Overload Rune', desc: 'Triple damage to the first enemy.' },
    { id: 'fork', name: 'Fork Rune', desc: 'Chain +3, -20% damage.' },
  ],
  frost: [
    { id: 'wide', name: 'Wide Rune', desc: '60% larger, -25% damage.' },
    { id: 'deep', name: 'Deep Freeze Rune', desc: 'Freeze +1.5 s.' },
  ],
  blink: [{ id: 'trail', name: 'Trail Rune', desc: 'Also hits enemies you pass.' }],
  ward: [{ id: 'thorns', name: 'Thorns Rune', desc: 'Triple push damage. Reflects shots.' }],
  drain: [{ id: 'leech', name: 'Leech Rune', desc: 'Heals 2.5 times as much.' }],
  totem: [{ id: 'twin', name: 'Twin Rune', desc: '2 fireballs at a time.' }],
  rod: [{ id: 'arc', name: 'Arc Rune', desc: 'Zaps a second enemy too.' }],
  blades: [{ id: 'more', name: 'Legion Rune', desc: '+2 blades.' }],
};
const rune = name => run.runes?.[name];

// Auto-combos: upgrades that link two spells and trigger on their own.
const LINKS = [
  { id: 'chillshock', name: 'Chill Shock', needs: [['sentinel', 'frost', 'blizzard'], ['lightning', 'rod', 'storm']], desc: 'Lightning: double damage to Slowed or Frozen enemies.' },
  { id: 'kindling', name: 'Kindling', needs: [['totem'], ['fireball', 'meteor']], desc: 'Fire Totems Burn. Fireball and Meteor: +50% to Burning enemies.' },
  { id: 'conductor', name: 'Conductor', needs: [['rod']], desc: 'Each slash makes your Lightning Rods zap.' },
  { id: 'soulbond', name: 'Soul Bond', needs: [['fox', 'blades'], ['drain']], desc: 'Every 4th fox or blade hit: heal 1. Life Drain +2 s.' },
  { id: 'stormblades', name: 'Storm Blades', needs: [['blades'], ['lightning', 'rod', 'storm']], desc: 'Blade hits: 25% chance to zap another enemy.' },
  { id: 'froststep', name: 'Frost Step', needs: [['blink'], ['frost', 'sentinel', 'blizzard']], desc: 'Blink ends with a small Frost Nova.' },
];
const linked = id => run.links?.includes(id);
// run.spells keeps a card that was removed from the deck, so runes and combos ask the deck itself.
const inDeck = s => run.deck.some(c => cBase(c) === s);
const linkReady = l => !linked(l.id) && l.needs.every(g => g.some(inDeck));

// Primes: the spell you cast just before changes the next one.
const PRIMES = {
  'frost>fireball': { name: 'Frostfire', desc: 'The burst also Freezes.' },
  'ward>fireball': { name: 'Orbit Flame', desc: 'A fireball circles you, then launches.' },
  'lightning>meteor': { name: 'Leaping Meteor', desc: 'A second meteor falls on the next group.' },
  'totem>frost': { name: 'Totem Nova', desc: 'Fire Totems cast the Nova too.' },
  'fireball>lightning': { name: 'Plasma Arc', desc: 'The lightning also Burns.' },
  'drain>fox': { name: 'Blood Fox', desc: 'A bigger fox with double damage.' },
  'sentinel>blizzard': { name: 'Glacier', desc: 'The Blizzard also Freezes.' },
  'blink>meteor': { name: 'Comet Drop', desc: 'The Meteor lands at once where you left.' },
  'gravity>*': { name: 'Singularity', desc: 'Hits everything in the Gravity Well.' },
};
const PRIME_WINDOW = 5, DRAIN_TICK = 0.65;
function primeFor(prev, next) {
  if (!prev) return null;
  return PRIMES[`${prev}>${next}`] || (prev === 'gravity' && next !== 'gravity' && !SPELLS[next]?.support ? PRIMES['gravity>*'] : null);
}
function primesFrom(prev) {
  return Object.keys(run.spells).filter(n => n !== 'slash' && primeFor(prev, n)).map(n => [n, primeFor(prev, n)]);
}

// Ember Charm and Static Ring work on every card of their element.
const elementPower = name => (has('ember') && elsOf(name).includes('fire') ? 1.35 : 1) * (has('static') && elsOf(name).includes('lightning') ? 1.25 : 1);
const moreChain = els => has('static') && els?.includes('lightning') ? 2 : 0;
// live: with what this fight has added so far (Heat). Card texts use the plain numbers.
function stats(name, lv = run.spells[name] || 1, live = true) {
  if (ECARDS[name]) { const st = ECARDS[name].st(lv - 1); if (st.dmg) st.dmg *= elementPower(name); if (live && name === 'guardflame') st.block += 2 * heatLv(); return st; }
  const L = lv - 1, area = has('lens') ? 1.25 : 1, fire = has('ember') ? 1.35 : 1, zap = has('static') ? 1.25 : 1;
  switch (name) {
    case 'slash': return { dmg: 1 + L, range: 2.2 + L * 0.2, arc: 1.8, cd: 0.57 - L * 0.04 };
    case 'fireball': return { dmg: (3 + L + (live ? heatLv() : 0)) * fire, splash: (1.6 + L * 0.3) * area, speed: 14 };
    case 'lightning': return { dmg: (2 + L) * zap, chains: 3 + L + (has('static') ? 2 : 0), range: 8 };
    case 'frost': return { dmg: 2, radius: (3.6 + L * 0.6) * area, freeze: 1.8 + L * 0.5 };
    case 'ward': return { time: 4 + L * 1.5, dmg: 1 + L, radius: 2.8 * area, block: 8 + L * 3 };
    case 'meteor': return { dmg: (11 + L * 4) * fire, radius: (3.4 + L * 0.5) * area };
    case 'storm': return { dmg: (3 + L) * zap, waves: 3 + L };
    case 'blizzard': return { dmg: 1, radius: (5 + L * 0.6) * area, time: 5 + L * 3 };
    case 'blink': return { dist: 5 + L, dmg: 2 + L, radius: 2 * area };
    case 'drain': return { dmg: 1, time: 3 + L * 2, targets: 3, range: 6 };
    case 'fox': return { dmg: 2 + L, time: 10 + L * 2 };
    case 'totem': return { dmg: (1 + L) * fire, time: 10 + L * 2, rate: 1 + L * 0.3 };
    case 'sentinel': return { dmg: 1, time: 10 + L * 2, range: 5 * area, rate: Math.max(0.5, 1.3 - L * 0.4) };
    case 'rod': return { dmg: 1, time: 10 + L * 2, range: 5.5 * area, rate: Math.max(0.4, 0.9 - L * 0.25) / zap };
    case 'blades': return { dmg: 1, hitCd: Math.max(0.3, 0.7 - L * 0.23), time: 10 + L * 2, n: 3 + (L >= 2 ? 1 : 0) + (rune('blades') === 'more' ? 2 : 0) };
    case 'gravity': return { dmg: 4 + L * 2, radius: (4.5 + L * 0.5) * area, time: 2.4 };
    case 'chrono': return { time: 4 + L, slow: 0.3 };
    case 'mend': return { heal: 0.15 + L * 0.07 };
    case 'focus': return { mp: 6 + L * 3, time: 4 };
    case 'shuffle': return { mp: L * 2 };
    case 'empower': return { n: 2 + L, mul: 1.6 };
    case 'haste': return { time: 6 + L * 2 };
    case 'quick': return { casts: 4 + L * 2 };
    case 'overcharge': return { time: 5 + L * 2 };
  }
}
// The whole text of a spell card, small or enlarged: short sentences, each a keyword or an effect with its number.
// Never explain a keyword here; KEYWORDS does that in the box beside the card.
function statLine(name, lv) {
  if (SPELLS[name].desc) return SPELLS[name].desc;
  if (ECARDS[name]) {
    const st = stats(name, lv, false), more = moreChain(elsOf(name)); if (st.dmg) st.dmg = Math.round(st.dmg);
    const line = ECARDS[name].line(st);
    return !more ? line : name === 'jolt' ? `${line} Chain ${1 + more}.` : line.replace(/Chain (\d+)/, (_, n) => `Chain ${+n + more}`);
  }
  const s = stats(name, lv, false), d = Math.round(s.dmg);
  switch (name) {
    case 'slash': return `Deal ${d} to close enemies. +1 MP per hit.`;
    case 'fireball': return `Deal ${d} in a burst. +1 for every 3 Heat.`;
    case 'lightning': return `Deal ${d}. Chain ${s.chains}.`;
    case 'frost': return `Deal ${d} around you. Freeze ${+s.freeze.toFixed(1)} s.`;
    case 'ward': return `Block ${s.block}. Push enemies back. Perfect Block.`;
    case 'meteor': return `Deal ${d} in a big burst. Burn 4 s.`;
    case 'storm': return `Deal ${d} to all enemies, ${s.waves} times.`;
    case 'blizzard': return `Deal ${d * 2} a second around you for ${s.time} s. Slow.`;
    case 'blink': return `Teleport ${s.dist} m. Deal ${d} where you left.`;
    case 'drain': return `Deal ${d * Math.ceil(s.time / DRAIN_TICK)} to ${s.targets} enemies over ${s.time} s. Heals you.`;
    case 'fox': return `Summon for ${s.time} s. Each bite deals ${d}.`;
    case 'totem': case 'rod': return `Summon for ${s.time} s. Deals ${d} every ${+s.rate.toFixed(1)} s.`;
    case 'sentinel': return `Summon for ${s.time} s. Deals ${d} every ${+s.rate.toFixed(1)} s. Slow.`;
    case 'blades': return `Summon ${s.n} for ${s.time} s. Each cut deals ${d}.`;
    case 'gravity': return `Pull enemies together, then deal ${d}.`;
    case 'chrono': return `Enemies at 30% speed for ${s.time} s.`;
    case 'mend': return `Heal ${Math.round(s.heal * 100)}% HP. Once per fight.`;
    case 'focus': return `+${s.mp} MP over ${s.time} s.`;
    case 'shuffle': return s.mp ? `New hand. +${s.mp} MP.` : 'New hand.';
    case 'empower': return `Next ${s.n} spells: +60% damage.`;
    case 'haste': return `Move faster, double MP refill for ${s.time} s.`;
    case 'quick': return `Hold 5 cards for ${s.casts} casts.`;
    case 'overcharge': return `Double damage for ${s.time} s, but you take +25%.`;
  }
}

const LOW_HP = 0.4, DIRE_HP = 0.2, BANDAGE = 2, CHARGE_STEP = 3;
// el: only offered in runs with that element. Relics without it help every deck.
const RELICS = [
  { id: 'ember', el: 'fire', name: 'Ember Charm', desc: 'Fireball and Meteor: +35% damage.', color: '#ff794a', price: 70 },
  { id: 'fang', name: 'Vampire Fang', desc: 'Every 4th slash hit: heal 1.', color: '#ff5441', price: 85 },
  { id: 'crystal', name: 'Mana Crystal', desc: '+4 max MP.', color: '#d9b8a8', price: 60 },
  { id: 'boots', name: 'Wind Boots', desc: 'Move 18% faster.', color: '#5fe8dc', price: 55 },
  { id: 'whetstone', name: 'Whetstone', desc: 'Every 2nd slash: double damage.', color: '#ddd3d0', price: 60 },
  { id: 'echo', name: 'Echo Rune', desc: '25% chance a spell is free.', color: '#3d97f0', price: 90 },
  { id: 'chalice', name: 'Brimming Chalice', desc: 'Every 2nd slash that hits: +1 MP.', color: '#ffb3aa', price: 70 },
  { id: 'heart', name: 'Oak Heart', desc: '+5 max HP. Heal 5.', color: '#d49c79', price: 65 },
  { id: 'lens', name: 'Arcane Lens', desc: 'Spell areas +25%.', color: '#fed7d0', price: 75 },
  { id: 'phoenix', name: 'Phoenix Feather', desc: 'Revive once with half HP.', color: '#f9afa2', price: 110 },
  { id: 'bead', name: 'Meditation Bead', desc: 'MP refills twice as fast.', color: '#99ece1', price: 70 },
  { id: 'static', el: 'lightning', name: 'Static Ring', desc: 'Lightning hits 2 more enemies, +25% damage.', color: '#d9fffa', price: 75 },
  { id: 'frostheart', el: 'ice', name: 'Frost Heart', desc: 'Double damage to Frozen enemies.', color: '#cceae5', price: 80 },
  { id: 'quill', name: 'Quill of Haste', desc: 'Spells fire sooner after you draw.', color: '#ffdad4', price: 50 },
  { id: 'phantom', name: 'Phantom Blade', desc: 'A ghost blade hits the nearest enemy every 2 s.', color: '#c1f9f1', price: 95 },
];
RELICS.push(
  { id: 'inkpot', name: 'Ink Pot', desc: 'A Perfect drawing gives back 1 MP.', color: '#7db9f5', price: 85 },
  { id: 'bookmark', name: 'Bookmark', desc: 'The card you Keep starts your next fight as a 5th card.', color: '#fe624f', price: 80 },
  { id: 'hourglass', name: 'Cracked Hourglass', desc: `Below ${LOW_HP * 100}% HP: enemies at 30% speed for 4 s. Once per fight.`, color: '#b0d3fe', price: 85 },
);
RELICS.push(
  { id: 'hotcoal', el: 'fire', name: 'Hot Coal', desc: `Start each fight with ${HEAT_STEP} Heat.`, color: '#ff794a', price: 85 },
  { id: 'icepick', el: 'ice', name: 'Ice Pick', desc: 'Enemies Break at the 2nd Crack, not the 3rd.', color: '#5fe8dc', price: 95 },
  { id: 'stormjar', el: 'lightning', name: 'Storm Jar', desc: `Start each fight with ${CHARGE_STEP} Charge.`, color: '#d9fffa', price: 90 },
  { id: 'manaplate', el: 'arcane', name: 'Mana Plate', desc: 'Each hit you Block gives 1 MP.', color: '#3d97f0', price: 80 },
  { id: 'oldroot', el: 'nature', name: 'Old Root', desc: 'Your tree starts each fight with 1 attack.', color: '#ffb3aa', price: 85 },
  { id: 'lastdrop', name: 'Last Drop', desc: 'A card with 1 crystal left deals double damage.', color: '#ffd9d0', price: 95 },
  { id: 'twocolor', name: 'Two-Color Ring', desc: 'A spell of another element than your last: +1 damage.', color: '#f2a59c', price: 90 },
  { id: 'bandage', name: 'Bandage', desc: `Heal ${BANDAGE} after every fight.`, color: '#f3e6e2', price: 70 },
  { id: 'satchel', name: 'Wide Satchel', desc: 'Choose from 4 reward cards, not 3.', color: '#d49c79', price: 75 },
);
RELICS.find(r => r.id === 'ember').desc = 'Fire spells: +35% damage.';
RELICS.find(r => r.id === 'static').desc = 'Lightning spells: Chain +2, +25% damage.';
RELICS.find(r => r.id === 'quill').desc = 'Spells fire sooner. Every 3rd spell gives back 1 MP.';
const relicById = id => RELICS.find(r => r.id === id);

const ENEMIES = {
  slime: { name: 'Slime', hp: 3, speed: 2.4, dmg: 2, r: 0.5, gold: 3 },
  imp: { name: 'Imp', hp: 3, speed: 3.0, dmg: 2, r: 0.45, gold: 4 },
  wisp: { name: 'Wisp', hp: 3, speed: 2.4, dmg: 2, r: 0.4, gold: 5, noMelee: true },
  shield: { name: 'Shield Knight', hp: 9, speed: 1.7, dmg: 3, r: 0.6, gold: 6, shield: true },
  knight: { name: 'Hollow Knight', hp: 24, speed: 2.1, dmg: 4, r: 0.75, gold: 20, elite: true },
  witch: { name: 'The Abyss Witch', hp: 90, speed: 2.4, dmg: 3, r: 1.1, gold: 0, boss: true },
};
// Enemy roster (logic in the "Enemy roster" section near the end).
Object.assign(ENEMIES, {
  splitter: { name: 'Splitter Slime', hp: 4, speed: 2.3, dmg: 2, r: 0.55, gold: 4, intent: true },
  splitling: { name: 'Splitling', hp: 2, speed: 2.9, dmg: 1, r: 0.36, gold: 1 },
  thornback: { name: 'Thornback', hp: 6, speed: 1.6, dmg: 2, r: 0.65, gold: 5, intent: true },
  fuse: { name: 'Fuse Goblin', hp: 2, speed: 3.8, dmg: 5, r: 0.45, gold: 4, intent: true },
  shaman: { name: 'Shaman', hp: 4, speed: 2.2, dmg: 0, r: 0.45, gold: 7, intent: true },
  hexer: { name: 'Hexer', hp: 4, speed: 2.2, dmg: 2, r: 0.45, gold: 5, intent: true },
  ink: { name: 'Ink Sprite', hp: 3, speed: 2.6, dmg: 0, r: 0.42, gold: 5, intent: true },
  leech: { name: 'Mana Leech', hp: 4, speed: 2.7, dmg: 1, r: 0.5, gold: 5, intent: true },
  golem: { name: 'Glyph Golem', hp: 29, speed: 1.4, dmg: 4, r: 0.95, gold: 22, elite: true, intent: true },
  twinFire: { name: 'Fire Twin', hp: 14, speed: 2.6, dmg: 2, r: 0.55, gold: 12, elite: true, twin: true, intent: true },
  twinIce: { name: 'Ice Twin', hp: 14, speed: 2.2, dmg: 2, r: 0.55, gold: 12, elite: true, twin: true, intent: true },
  mimic: { name: 'Mimic', hp: 19, speed: 3.0, dmg: 3, r: 0.7, gold: 15, elite: true, intent: true },
});

// Keepers: mini bosses. Each stands on one of the magic circles, which works for them while they live. They give a circle.
Object.assign(ENEMIES, {
  keeperTear: { name: 'Keeper of Tearing', rule: 'Your cards tear twice as fast', circle: 'tearcircle', hp: 25, speed: 2.3, dmg: 4, r: 0.85, gold: 20, elite: true, intent: true, barY: 3 },
  keeperTwin: { name: 'Keeper of Twins', rule: 'Splits in two at half health', circle: 'twincircle', hp: 26, speed: 2.1, dmg: 3, r: 0.85, gold: 20, elite: true, intent: true, barY: 3 },
  keeperLine: { name: 'Keeper of One Line', rule: 'Every shot comes twice', circle: 'strokecircle', hp: 22, speed: 2.6, dmg: 2, r: 0.75, gold: 20, elite: true, intent: true, barY: 3 },
});
const bossHp = () => mapRows() > 7 ? 1.8 : 1; // the longer way makes much stronger decks
const KEEPERS = ['keeperTear', 'keeperTwin', 'keeperLine'];
const keeperAlive = type => enemies.some(e => !e.dead && e.type === type);
// A big version of a normal enemy in the colour of its circle, standing on it.
function keeperModel(type, model, scale) {
  const col = new THREE.Color(CIRCLES[ENEMIES[type].circle].color), was = new Map();
  model.g.traverse(o => { if (!o.isMesh || !o.material.color || o.material.transparent || o.material.isMeshBasicMaterial) return; if (!was.has(o.material)) { const m = o.material.clone(); m.color.lerp(col, 0.45); was.set(o.material, m); } o.material = was.get(o.material); });
  model.g.scale.setScalar(scale);
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: circlePic(ENEMIES[type].circle), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.scale.setScalar(1.5); model.g.add(ring);
  model.ring = ring; model.barY = 3;
  return model;
}
let lastKeeper = '';
function keeperWaves(row) {
  const k = lastKeeper = pick(KEEPERS.filter(x => x !== lastKeeper));
  return [[k, ...(depth(row) >= 3 ? ['imp'] : []), ...(depth(row) >= 5 ? ['splitter'] : [])]];
}

// ---------- boss pool: one boss per run, shown on the map from the start ----------
const BOSSES = {
  witch: { name: 'The Abyss Witch', color: '#ff3b26', bar: 'linear-gradient(#ff8977,#a32921)', blurb: 'Guard her Falling Curse, then slash while she is open. Later, stay in the moving light.',
    icon: '<path d="M-12 7h24l-5-3-4-14-6 6z" fill="#332929"/><path d="M-7 3h12" stroke="#ff3b26" stroke-width="2"/>' },
  mirror: { name: 'The Mirror Sorcerer', color: '#80ece0', bar: 'linear-gradient(#d8f3ef,#39bcb0)', blurb: 'Throws your last spell back at you, so mix your spells. Break both shadows to open him.',
    icon: '<ellipse cx="0" cy="-3" rx="8" ry="9" fill="#332929"/><ellipse cx="0" cy="-3" rx="5" ry="6" fill="#d8f3ef"/><path d="M0 6v8" stroke="#332929" stroke-width="4" stroke-linecap="round"/>' },
  colossus: { name: 'The Clockwork Colossus', color: '#f9afa2', bar: 'linear-gradient(#f2a59c,#d36e4b)', blurb: 'Stomp, stomp, slam. Guard the slam, then hit its open core for double damage. Later, gears bounce off the walls.',
    icon: '<g fill="#332929"><circle r="7.5"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="-2.2" y="-11" width="4.4" height="5" transform="rotate(${i * 45})"/>`).join('') + '</g><circle r="3.2" fill="#f9afa2"/>' },
};
const BOSS_IDS = Object.keys(BOSSES);
const bossId = () => (run && BOSSES[run.boss]) ? run.boss : 'witch'; // old saves have no run.boss
Object.assign(ENEMIES, {
  mirror: { name: 'The Mirror Sorcerer', hp: 98, speed: 2.2, dmg: 3, r: 1.0, gold: 0, boss: true },
  colossus: { name: 'The Clockwork Colossus', hp: 90, speed: 0.9, dmg: 4, r: 1.8, gold: 0, boss: true },
  shade: { name: 'Shadow Clone', hp: 1, speed: 3.6, dmg: 2, r: 0.45, gold: 0, minion: true, barY: 0 },
  dummy: { name: 'Practice target', hp: 99, speed: 0, dmg: 0, r: 0.6, gold: 0, barY: 2 },
  shadetotem: { name: 'Shadow Totem', hp: 3, speed: 0, dmg: 2, r: 0.45, gold: 0, minion: true, barY: 2.3 },
});

// =====================================================================
// Run state
// =====================================================================
let run = null;
function newRun(els = ['fire', 'arcane']) {
  // Starter deck (Spire style): 4 Magic Bolts, 2 Guards and 1 basic card per element.
  const deck = ['strike', 'strike', 'strike', 'strike', 'ward', 'ward', ...els.flatMap(e => ELEMS[e].starter)];
  run = { elements: [...els], hp: 16, maxHp: 16, smallNums: true, smallMp: true, mp: 8, maxMp: 10, gold: 30, spells: Object.fromEntries([['slash', 1], ['ward', 1], ...deck.map(c => [c, 1])]), deck, relics: [], runes: {}, links: [], map: genMap(), node: null, floor: 0, phoenixUsed: false, rooms: 0, kills: 0, start: Date.now(), tutorial: true };
  run.boss = pick(BOSS_IDS);
  run.potions = ['heal'];
}
const has = id => run && run.relics.includes(id);

// ---------- potions: up to 3, one tap to drink; they sit outside the drawing pad ----------
const POTIONS = {
  heal: { name: 'Healing Draught', icon: 'heal', color: '#fe624f', w: 3, price: 35, desc: 'Heal 30% of max HP.' },
  mana: { name: 'Mana Surge', icon: 'mana', color: '#d9b8a8', w: 3, price: 40, desc: 'Full MP. Spells are free for 3 s.' },
  stone: { name: 'Stoneskin', icon: 'block', color: '#baa29a', w: 2, price: 45, desc: 'Block 11. Stops the next room-wide attack.' },
  time: { name: 'Time Tonic', icon: 'slow', color: '#b0d3fe', w: 2, price: 45, desc: 'Everything but you at 30% speed for 4 s.' },
  fresh: { name: 'Fresh Hand', icon: 'cards', color: '#5fe8dc', w: 2, price: 35, desc: 'New hand. Clears Hexes.' },
  echo: { name: 'Liquid Echo', icon: 'echo', color: '#3d97f0', w: 2, price: 50, desc: 'Your next spell casts twice.' },
  smoke: { name: 'Smoke Bottle', icon: 'smoke', color: '#b59d95', w: 1.5, price: 40, desc: 'Escape a fight, no rewards. Not for bosses.' },
  fairy: { name: 'Fairy in a Bottle', icon: 'wings', color: '#ffbdb2', w: 0.5, price: 90, desc: 'Revives you once with 30% HP.' },
  storm: { name: 'Bottled Storm', icon: 'chain', color: '#d9fffa', w: 2, price: 45, desc: 'Lightning hits every enemy.' },
  ink: { name: 'Perfect Ink', icon: 'pen', color: '#f2a59c', w: 1.5, price: 50, desc: 'Every drawing is Perfect for 6 s.' },
};
const POTION_SLOTS = 3;
function randomPotion() { const l = Object.entries(POTIONS), tot = l.reduce((a, [, p]) => a + p.w, 0); let r = Math.random() * tot; for (const [id, p] of l) { r -= p.w; if (r <= 0) return id; } return 'heal'; }
// Adds a potion; if the belt is full, asks which one to throw away (or to leave the new one).
function gainPotion(id, then) {
  run.potions ??= [];
  if (run.potions.length < POTION_SLOTS) { run.potions.push(id); potionUi(); return then(); }
  show(`${page('Potion belt full', `Swap one for ${POTIONS[id].name}?`, `<div class="card">${lootRow(potionBottle(id), 'New potion', POTIONS[id].name, POTIONS[id].desc)}</div>`)}
    <div class="deal">${run.potions.map((p, i) => itemCard({ ...potionItem(p), kind: 'Throw away', i })).join('')}</div>
    <button class="btn ghost" id="leavep">Leave the new one</button>`);
  paintCards(scr);
  on('.deal .spellc', el => { const i = +el.dataset.i; pickCard(potionItem(run.potions[i]), 'Throw away', () => { run.potions[i] = id; potionUi(); then(); }); });
  on('#leavep', then);
}
let potionKey = '';
function potionUi() {
  const box = $('potions'); if (!box) return;
  const list = run?.potions || [], key = list.join(',');
  if (key === potionKey) return;
  potionKey = key;
  box.innerHTML = list.map((id, i) => id ? `<button class="potb" data-i="${i}" style="--c:${POTIONS[list[i]].color}" aria-label="${esc(POTIONS[list[i]].name)}">${ico(POTIONS[list[i]].icon)}</button>` : '').join('');
  // A potion is drunk when a tap on it ends, never by a drag, and not while a spell is being drawn.
  box.querySelectorAll('button.potb').forEach(b => {
    let tap = null;
    b.addEventListener('pointerdown', e => { e.preventDefault(); tap = pad.drawing() ? null : [e.clientX, e.clientY]; });
    b.addEventListener('pointerup', e => { const t = tap; tap = null; if (t && !pad.drawing() && Math.hypot(e.clientX - t[0], e.clientY - t[1]) < 16) drinkPotion(+b.dataset.i); });
    b.addEventListener('pointercancel', () => { tap = null; });
  });
}
function drinkPotion(i) {
  if (state !== 'room' || paused) return;
  const id = run.potions[i]; if (!id) return;
  const p = POTIONS[id];
  if (id === 'fairy') { padMsg(p.name, 'It works on its own when you would die', p.color); return; }
  if (id === 'smoke' && room?.kind === 'boss') { padMsg('No escape', 'Smoke does not work on the boss', '#b59d95'); sfx('fail'); return; }
  if (id === 'fresh' && !hand) return;
  run.potions.splice(i, 1); potionUi(); sfx('coin');
  emit(P.x, 1.4, P.z, { n: 24, color: p.color, speed: 3, up: 3, life: 0.6 });
  padMsg(p.name, p.desc, p.color);
  if (id === 'heal') { const h = Math.round(run.maxHp * 0.3); run.hp = Math.min(run.maxHp, run.hp + h); num(P.x, 2, P.z, `+${h}`, '#5fe8dc', true); }
  if (id === 'mana') { run.mp = run.maxMp; P.freeCast = 3; }
  if (id === 'stone') { P.ward = Math.max(P.ward, 30); P.block = Math.max(P.block || 0, 11); P.stoneskin = true; ringFx(P.x, P.z, 2, p.color, 0.5); }
  if (id === 'time') { P.chrono = Math.max(P.chrono, 4); }
  if (id === 'fresh') {
    const old = hand.slots.filter(c => c && c.name !== 'hex' && !c.kept);
    hand.queue = hand.queue.filter(c => c.name !== 'hex');
    hand.queue.push(...old.map(c => ({ ...c, cool: 0, wear: 0 })));
    hand.slots = hand.slots.map(k => { if (k?.kept) return k; const c = hand.queue.shift(); return c ? { ...c, id: ++cardId, cool: 0 } : null; });
    hand.ver++;
  }
  if (id === 'echo') P.echoNext = true;
  if (id === 'smoke') { ringFx(P.x, P.z, 4, p.color, 0.8); setTimeout(() => { if (state === 'room') { banner('You slip away', 'No rewards'); openMap(); } }, 500); }
  if (id === 'storm') { sfx('zap'); shake(0.2, 0.2); for (const e of enemies) if (!e.dead) { boltFx(jagged(new THREE.Vector3(e.x, 12, e.z - 2), new THREE.Vector3(e.x, 0.3, e.z), 9, 0.7), '#d9fffa', 0.1, 0.3); hurtEnemy(e, 5 + Math.round(run.floor * 0.75), '#d9fffa', 0, 0, 'zap!'); } }
  if (id === 'ink') P.inkT = 6;
  hud();
}
function addRelic(id) {
  run.relics.push(id);
  if (id === 'crystal') { run.maxMp += 4; run.mp += 4; }
  if (id === 'heart') { run.maxHp += 5; run.hp = Math.min(run.maxHp, run.hp + 5); }
}
let saved = null; // run as it was when the current node started
const snap = () => { saved = JSON.parse(JSON.stringify(run)); };
window.claude?.hot?.snapshot?.(() => ({ run: saved }));

// =====================================================================
// Map (Slay the Spire style: rows of nodes, branching paths, boss on top)
// =====================================================================
// The way to the boss is long, with three rows where every path chooses between an elite (a relic)
// and a Keeper (a magic circle). depth(): how far along a row is on the old scale of 0 to 6, for the kinds of enemies.
const ROWS = 12, COLS = 4, CHOICE_ROWS = [3, 6, 9];
const mapRows = () => run.map.nodes.find(n => n.type === 'boss').row; // a run saved before the longer way still has 7
const depth = row => Math.round(row * 6 / (mapRows() - 1));
function genMap() {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const edges = new Set();
  const starts = shuffle([0, 1, 2, 3]);
  // the row before a choice row leaves one side empty, so every room in it can lead to two neighbours without crossing lines
  const side = CHOICE_ROWS.map(() => randi(0, 1)), flip = CHOICE_ROWS.map(() => randi(0, 1));
  const forks = (r, c) => { const i = CHOICE_ROWS.indexOf(r + 1); return i < 0 ? null : [c - side[i], c - side[i] + 1]; };
  const walk = (from, c) => {
    for (let r = from; r < ROWS; r++) {
      grid[r][c] = grid[r][c] || { row: r, col: c, next: new Set() };
      if (r < ROWS - 1) {
        const i = CHOICE_ROWS.indexOf(r + 2), lo = i < 0 ? 0 : side[i], hi = i < 0 ? COLS - 1 : COLS - 2 + side[i];
        let nc = forks(r, c)?.[randi(0, 1)] ?? clamp(c + randi(-1, 1), lo, hi);
        if (nc !== c && edges.has(`${r},${nc}>${r + 1},${c}`)) nc = c; // no crossing lines
        edges.add(`${r},${c}>${r + 1},${nc}`);
        grid[r][c].next.add(`${r + 1},${nc}`);
        c = nc;
      }
    }
  };
  for (let p = 0; p < 5; p++) walk(0, p < 4 ? starts[p] : randi(0, COLS - 1));
  for (const row of CHOICE_ROWS) for (const n of [...grid[row - 1]]) if (n) for (const c of forks(row - 1, n.col)) {
    n.next.add(`${row},${c}`); edges.add(`${row - 1},${n.col}>${row},${c}`);
    if (!grid[row][c]) walk(row, c);
  }
  const nodes = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const n = grid[r][c];
    if (!n) continue;
    let type;
    if (r === 0) type = 'fight';
    else if (r === ROWS - 1) type = 'rest';
    else if (CHOICE_ROWS.includes(r)) type = (c + flip[CHOICE_ROWS.indexOf(r)]) % 2 ? 'elite' : 'mini'; // neighbours differ: relic or circle
    else {
      const w = [['fight', 50], ['event', 20], ['merchant', r >= 2 ? 14 : 0], ['rest', CHOICE_ROWS.includes(r + 1) && r > 3 ? 40 : r > 3 ? 8 : 0]];
      let t = Math.random() * w.reduce((s, x) => s + x[1], 0);
      type = w.find(x => (t -= x[1]) < 0)[0];
    }
    nodes.push({ id: `${r},${c}`, row: r, col: c, type, next: [...n.next], jx: rand(-12, 12), jy: rand(-8, 8) });
  }
  if (!nodes.some(n => n.type === 'merchant')) {
    const cand = nodes.filter(n => n.row >= 2 && n.row <= ROWS - 2 && n.type !== 'elite' && !CHOICE_ROWS.includes(n.row));
    if (cand.length) pick(cand).type = 'merchant';
  }
  if (!nodes.some(n => n.type === 'elite')) {
    const cand = nodes.filter(n => n.row >= 3 && n.row <= 5 && n.type === 'fight');
    if (cand.length) pick(cand).type = 'elite';
  }
  const boss = { id: 'boss', row: ROWS, col: 1.5, type: 'boss', next: [], jx: 0, jy: 0 };
  nodes.filter(n => n.row === ROWS - 1).forEach(n => n.next.push('boss'));
  nodes.push(boss);
  return { nodes, visited: [] };
}
const nodeById = id => run.map.nodes.find(n => n.id === id);
function reachable() {
  if (!run.node) return run.map.nodes.filter(n => n.row === 0).map(n => n.id);
  return nodeById(run.node).next;
}

// =====================================================================
// Audio (tiny synthesized effects)
// =====================================================================
let ac = null, muted = false, noiseBuf = null;
function initAudio() {
  if (ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ac = null; }
}
function tone(type, f0, f1, dur, vol = 0.2, when = 0) {
  const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, f0, f1, vol = 0.3, q = 1, when = 0) {
  const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + dur + 0.02);
}
function sfx(k) {
  if (!ac || muted) return;
  if (ac.state === 'suspended') ac.resume();
  switch (k) {
    case 'slash': noise(0.16, 3000, 900, 0.35, 2); break;
    case 'hit': tone('square', 320, 90, 0.08, 0.08); break;
    case 'fire': noise(0.35, 400, 1500, 0.35, 0.8); tone('sawtooth', 120, 60, 0.3, 0.05); break;
    case 'boom': noise(0.6, 600, 60, 0.6, 0.7); tone('sine', 90, 30, 0.5, 0.4); break;
    case 'zap': for (let i = 0; i < 4; i++) tone('sawtooth', rand(600, 1400), rand(100, 300), 0.06, 0.07, i * 0.04); noise(0.25, 5000, 2000, 0.2, 1); break;
    case 'ice': for (let i = 0; i < 5; i++) tone('sine', 1400 + i * 300, 2400 + i * 300, 0.12, 0.05, i * 0.03); break;
    case 'ward': tone('sine', 300, 900, 0.35, 0.12); tone('triangle', 450, 1350, 0.35, 0.06); break;
    case 'block': tone('triangle', 520, 260, 0.14, 0.14); noise(0.08, 2600, 1200, 0.2, 3); break;
    case 'mirror': tone('sine', 1500, 2600, 0.18, 0.09); tone('sine', 2100, 3400, 0.22, 0.05, 0.05); noise(0.12, 4000, 7000, 0.12, 2); break;
    case 'blocksoon': tone('triangle', 880, 660, 0.12, 0.07); tone('triangle', 880, 660, 0.12, 0.07, 0.18); break;
    case 'blockend': tone('sine', 700, 220, 0.3, 0.09); break;
    case 'shatter': noise(0.35, 5000, 1500, 0.28, 1.2); for (let i = 0; i < 4; i++) tone('triangle', rand(1400, 2600), rand(500, 900), 0.12, 0.05, i * 0.05); break;
    case 'wall': noise(0.3, 260, 80, 0.5, 0.8); tone('sine', 130, 55, 0.25, 0.25); break;
    case 'gust': noise(0.45, 300, 2200, 0.4, 0.7); tone('sine', 160, 70, 0.3, 0.2); break;
    case 'cast': tone('triangle', 500, 1200, 0.18, 0.08); break;
    case 'fail': tone('square', 180, 120, 0.18, 0.06); break;
    case 'hurt': tone('square', 200, 60, 0.2, 0.15); noise(0.1, 800, 300, 0.2); break;
    case 'coin': tone('sine', 1300, 1300, 0.07, 0.08); tone('sine', 1900, 1900, 0.12, 0.08, 0.07); break;
    case 'die': tone('triangle', 500, 80, 0.25, 0.08); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.25, 0.1, i * 0.12)); break;
  }
}

// =====================================================================
// Renderer, scene, toon look
// =====================================================================
const canvas = $('gl');
const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 1.5, powerPreference: 'high-performance' });
renderer.setPixelRatio(dpr);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x241b1b);
scene.fog = new THREE.Fog(0x241b1b, 22, 46);
const camera = new THREE.PerspectiveCamera(42, 1, 1, 120);
const sky = new THREE.HemisphereLight(0xeed5cd, 0x463331, 1.25), SKY = 1.25, SUN = 1.9; scene.add(sky); // dimmed in the witch's phase 2
const sun = new THREE.DirectionalLight(0xfeeee9, 1.9);
sun.position.set(6, 12, 5);
scene.add(sun);

const grad = (() => {
  const t = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: grad, ...o });
const outlineMats = {};
function outlineMat(w) {
  return outlineMats[w] ||= new THREE.ShaderMaterial({
    uniforms: { w: { value: w } }, side: THREE.BackSide,
    vertexShader: 'uniform float w; void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position+normal*w,1.0); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.10,0.06,0.06,1.0); }',
  });
}
function M(geo, mat, x = 0, y = 0, z = 0, outline = 0.03) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (outline) m.add(new THREE.Mesh(geo, outlineMat(outline)));
  return m;
}
const G = {
  sph: new THREE.SphereGeometry(1, 20, 14), sphLo: new THREE.SphereGeometry(1, 10, 8),
  cone: new THREE.ConeGeometry(1, 1, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1), circle: new THREE.CircleGeometry(1, 32), ring: new THREE.RingGeometry(0.86, 1, 40),
  oct: new THREE.OctahedronGeometry(1, 0), seg: new THREE.CylinderGeometry(1, 1, 1, 5, 1, true),
};
G.seg.translate(0, 0.5, 0); G.seg.rotateX(Math.PI / 2);
function texCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const blobTex = texCanvas(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
function blob(s) { const m = new THREE.Mesh(G.plane, blobMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.scale.set(s, s, 1); return m; }
const add = (c = 0xffffff, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

// ---------- particles (one draw call) ----------
const PMAX = 900;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pSize = new Float32Array(PMAX), pAlpha = new Float32Array(PMAX);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('pcolor', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
pGeo.setAttribute('alpha', new THREE.BufferAttribute(pAlpha, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 pcolor; attribute float size; attribute float alpha; uniform float uScale; varying vec3 vC; varying float vA;
    void main(){ vC=pcolor; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*uScale/-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard; float a=pow(1.0-d*2.0,1.5)*vA; gl_FragColor=vec4(vC*a,a); }`,
});
const points = new THREE.Points(pGeo, pMat);
points.frustumCulled = false;
scene.add(points);
const parts = [];
const tmpC = new THREE.Color();
function emit(x, y, z, o = {}) {
  const n = o.n ?? 10; tmpC.set(o.color ?? '#fff');
  for (let i = 0; i < n && parts.length < PMAX; i++) {
    const a = Math.random() * Math.PI * 2, s = (o.speed ?? 3) * (0.3 + Math.random() * 0.7), up = o.up ?? 2;
    parts.push({ x: x + rand(-1, 1) * (o.spread ?? 0), y, z: z + rand(-1, 1) * (o.spread ?? 0), vx: Math.cos(a) * s, vy: rand(0.2, 1) * up, vz: Math.sin(a) * s,
      life: (o.life ?? 0.6) * rand(0.6, 1.1), t: 0, size: (o.size ?? 0.35) * rand(0.7, 1.2), r: tmpC.r, g: tmpC.g, b: tmpC.b, grav: o.grav ?? 4, drag: o.drag ?? 2 });
  }
}
function updateParts(dt) {
  let k = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    p.t += dt;
    if (p.t >= p.life) continue;
    const dr = Math.exp(-p.drag * dt);
    p.vx *= dr; p.vz *= dr; p.vy -= p.grav * dt;
    p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
    parts[k++] = p;
    const j = k - 1, f = 1 - p.t / p.life;
    pPos[j * 3] = p.x; pPos[j * 3 + 1] = p.y; pPos[j * 3 + 2] = p.z;
    pCol[j * 3] = p.r; pCol[j * 3 + 1] = p.g; pCol[j * 3 + 2] = p.b;
    pSize[j] = p.size * (0.5 + f * 0.5); pAlpha[j] = f;
  }
  parts.length = k;
  pGeo.setDrawRange(0, k);
  for (const a of ['position', 'pcolor', 'size', 'alpha']) pGeo.attributes[a].needsUpdate = true;
}

// ---------- timed visual effects ----------
const fx = [];
function addFx(obj, life, update) { scene.add(obj); fx.push({ obj, life, t: 0, update }); }
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt;
    const k = f.t / f.life;
    if (k >= 1) { scene.remove(f.obj); fx.splice(i, 1); continue; }
    f.update?.(f.obj, k, dt);
  }
  updateSprites(dt);
}
function ringFx(x, z, r, color, life = 0.45, y = 0.08, from = 0.2) {
  const m = new THREE.Mesh(G.ring, add(color, 0.9));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
  addFx(m, life, (o, k) => { const s = r * (from + (1 - from) * (1 - (1 - k) ** 3)); o.scale.set(s, s, s); o.material.opacity = 0.9 * (1 - k); });
}
function discFx(x, z, r, color, life, opacity = 0.35) {
  const m = new THREE.Mesh(G.circle, add(color, opacity));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z); m.scale.set(r, r, r);
  addFx(m, life, (o, k) => { o.material.opacity = opacity * (k < 0.8 ? 1 : (1 - k) / 0.2); });
  return m;
}
function boltFx(pts, color, width = 0.08, life = 0.28) {
  const g = new THREE.Group(), mat = add(color, 1), core = add(0xffffff, 1);
  if (color === '#d9fffa') width *= 0.55; // the strip below adds the glow
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], len = a.distanceTo(b);
    for (const [mm, w] of [[mat, width * 2.4], [core, width]]) {
      const s = new THREE.Mesh(G.seg, mm);
      s.position.copy(a); s.lookAt(b); s.scale.set(w, w, len);
      g.add(s);
    }
  }
  if (color === '#d9fffa') { // lightning gets a crackling strip along the bolt
    const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len > 0.8 && a.y < 4) sprite('zap', (a.x + b.x) / 2, 1, (a.z + b.z) / 2, len, { h: 1.1, flat: true, rot: Math.atan2(dz, dx), color: FX_LOOK.lightning.tint, life });
  }
  addFx(g, life, (o, k) => { mat.opacity = core.opacity = (1 - k) * (Math.random() < 0.8 ? 1 : 0.3); });
}
function jagged(a, b, n = 7, amp = 0.45) {
  const pts = [a.clone()];
  for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); p.x += rand(-amp, amp); p.y += rand(-amp, amp) * 0.6; p.z += rand(-amp, amp); pts.push(p); }
  pts.push(b.clone());
  return pts;
}
// ---------- spell sprites (one draw call) ----------
// Glowing pictures from fx.js (white on black, tinted here). See FX_CELLS for what is where.
const FX_CELLS = ['star', 'bolt', 'boltHit', 'glow', 'fire', 'fireHit', 'iceCast', 'ice', 'iceHit', 'zapCast', 'zap', 'zapHit', 'arcCast', 'arc', 'arcHit', 'leafCast', 'leaf', 'leafHit'];
const FX_COLS = 5, FX_ROWS = 4, SMAX = 160;
// Each element's pictures: when cast, in flight, on a hit.
const FX_LOOK = {
  neutral: { cast: 'star', fly: 'bolt', hit: 'boltHit', tint: '#ffc9bd' },
  fire: { cast: 'glow', fly: 'fire', hit: 'fireHit', tint: '#ff6e19' },
  ice: { cast: 'iceCast', fly: 'ice', hit: 'iceHit', tint: '#22cfd6' },
  lightning: { cast: 'zapCast', fly: 'zap', hit: 'zapHit', tint: '#96ebe6' },
  arcane: { cast: 'arcCast', fly: 'arc', hit: 'arcHit', tint: '#3d82fa' },
  nature: { cast: 'leafCast', fly: 'leaf', hit: 'leafHit', tint: '#c98a50' },
};
// Soft dots stand in until the pictures have loaded.
const fxTex = texCanvas(FX_COLS * 64, FX_ROWS * 64, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, FX_COLS * 64, FX_ROWS * 64);
  for (let i = 0; i < FX_CELLS.length; i++) {
    const x = (i % FX_COLS) * 64 + 32, y = Math.floor(i / FX_COLS) * 64 + 32, r = g.createRadialGradient(x, y, 0, x, y, 24);
    r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(x - 32, y - 32, 64, 64);
  }
});
fxTex.colorSpace = THREE.NoColorSpace; fxTex.generateMipmaps = false; fxTex.minFilter = THREE.LinearFilter;
const sGeo = new THREE.BufferGeometry();
const sPos = new Float32Array(SMAX * 12), sUv = new Float32Array(SMAX * 8), sCol = new Float32Array(SMAX * 16);
sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage));
sGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2).setUsage(THREE.DynamicDrawUsage));
sGeo.setAttribute('tint', new THREE.BufferAttribute(sCol, 4).setUsage(THREE.DynamicDrawUsage));
sGeo.setIndex(Array.from({ length: SMAX }, (_, i) => [0, 1, 2, 0, 2, 3].map(k => i * 4 + k)).flat());
sGeo.setDrawRange(0, 0);
const sMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: fxTex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'attribute vec4 tint; varying vec2 vU; varying vec4 vT; void main(){ vU=uv; vT=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D map; varying vec2 vU; varying vec4 vT; void main(){ float g=texture2D(map,vU).r; vec3 c=mix(vT.rgb*min(1.0,g*1.7),vec3(1.0),0.85*smoothstep(0.7,1.0,g)); gl_FragColor=vec4(c*vT.a,1.0); }',
});
new THREE.TextureLoader().load(FX_PICS, t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; sMat.uniforms.map.value = t; });
const spriteMesh = new THREE.Mesh(sGeo, sMat);
spriteMesh.frustumCulled = false; scene.add(spriteMesh);
const sprites = [], sRight = new THREE.Vector3(), sUp = new THREE.Vector3(), sFwd = new THREE.Vector3();
// flat: lies along the ground, turned to rot. Otherwise it faces the camera. grow: size at the start, from 0 to 1.
// hold: runs each frame to move the sprite, which stays until hold returns false.
function sprite(tex, x, y, z, w, o = {}) {
  if (sprites.length >= SMAX) return null;
  tmpC.set(o.color ?? '#ffffff').convertLinearToSRGB();
  const sp = { cell: FX_CELLS.indexOf(tex), x, y, z, w, h: o.h ?? w, rot: o.rot ?? 0, spin: o.spin ?? 0, flat: !!o.flat, grow: o.grow ?? 1, alpha: o.alpha ?? 1, life: o.life ?? 0.3, t: 0, hold: o.hold, r: tmpC.r, g: tmpC.g, b: tmpC.b };
  sprites.push(sp);
  return sp;
}
function updateSprites(dt) {
  camera.matrixWorld.extractBasis(sRight, sUp, sFwd);
  let n = 0;
  for (const s of sprites) {
    s.t += dt;
    if (s.hold ? s.hold(s, dt) === false : s.t >= s.life) continue;
    const k = s.hold ? 0 : s.t / s.life, size = s.grow + (1 - s.grow) * (1 - (1 - (s.hold ? 1 : k)) ** 3), a = s.alpha * (1 - k * k);
    s.rot += s.spin * dt;
    const c = Math.cos(s.rot), d = Math.sin(s.rot), hw = s.w * size / 2, hh = s.h * size / 2;
    const u = (s.cell % FX_COLS) / FX_COLS, v = 1 - (Math.floor(s.cell / FX_COLS) + 1) / FX_ROWS;
    for (let q = 0; q < 4; q++) {
      const ex = q === 1 || q === 2 ? hw : -hw, ey = q > 1 ? hh : -hh, px = ex * c - ey * d, py = ex * d + ey * c, i = n * 4 + q;
      if (s.flat) { sPos[i * 3] = s.x + px; sPos[i * 3 + 1] = s.y; sPos[i * 3 + 2] = s.z + py; }
      else { sPos[i * 3] = s.x + sRight.x * px + sUp.x * py; sPos[i * 3 + 1] = s.y + sRight.y * px + sUp.y * py; sPos[i * 3 + 2] = s.z + sRight.z * px + sUp.z * py; }
      sUv[i * 2] = u + (ex > 0 ? 1 : 0) / FX_COLS; sUv[i * 2 + 1] = v + (ey > 0 ? 1 : 0) / FX_ROWS;
      sCol[i * 4] = s.r; sCol[i * 4 + 1] = s.g; sCol[i * 4 + 2] = s.b; sCol[i * 4 + 3] = a;
    }
    sprites[n++] = s;
  }
  sprites.length = n;
  sGeo.setDrawRange(0, n * 6);
  if (n) for (const a of ['position', 'uv', 'tint']) sGeo.attributes[a].needsUpdate = true;
}
const lookOf = el => FX_LOOK[el] || FX_LOOK.neutral;
function castSprite(el, color) {
  const l = lookOf(el), big = l.cast === 'star' || l.cast === 'glow';
  sprite(l.cast, P.x + P.fx * 0.5, big ? 1.2 : 0.12, P.z + P.fz * 0.5, big ? 2 : 3, { color: el === 'fusion' ? color : l.tint, flat: !big, grow: 0.4, life: 0.35, alpha: 0.9, spin: big ? 0 : 2.5 });
}
// Small enough to leave the enemy visible, and gone in a quarter of a second.
function hitSprite(e, el, color, dmg) {
  const l = lookOf(el), w = Math.min(3, (dmg > 1 ? 1.9 : 1.2) + e.r * 0.6);
  // a step toward the camera, so the enemy's body doesn't swallow it
  sprite(l.hit, e.x + sFwd.x * 1.2, 0.8 + sFwd.y * 1.2, e.z + sFwd.z * 1.2, w, { color: el === 'fusion' ? color : l.tint, grow: 0.45, life: 0.25, alpha: 0.85, rot: l.hit === 'boltHit' ? 0 : rand(0, 6.28) });
}
// A shape that rushes along a line whose damage has already landed.
function rushSprite(el, dx, dz, len) {
  const l = lookOf(el), x0 = P.x, z0 = P.z, time = 0.08 + len * 0.014, w = 2.2;
  sprite(l.fly, x0, 1, z0, w, { flat: true, rot: Math.atan2(dz, dx), color: l.tint, hold: s => { const d = Math.min(1, s.t / time) * Math.max(0.1, len - w * 0.3); s.x = x0 + dx * d; s.z = z0 + dz * d; return s.t < time; } });
}
// Homing shots (Magic Bolt, Arcane Missile). The enemy was chosen when the spell was cast, so what the
// fan showed is what gets hit. next() picks another one if that enemy falls first; without it the shot fades.
let flights = [];
function fly(el, e, o) {
  const [fx, fz] = o.seek ? [P.fx, P.fz] : aimDir(e), p = e && !o.seek && aimPoint(e);
  const l = lookOf(el), f = { el, e, off: p ? { x: p.x - e.x, z: p.z - e.z } : null, x: P.x + fx * 0.4, z: P.z + fz * 0.4, vx: fx, vz: fz, bend: 0, t: 0, dead: false, speed: 18, w: 1.8, range: 12, tok: castTok, ...o };
  if (f.bend) { const c = Math.cos(f.bend), d = Math.sin(f.bend); [f.vx, f.vz] = [f.vx * c - f.vz * d, f.vx * d + f.vz * c]; }
  flights.push(f);
  sprite(l.fly, f.x, 1, f.z, f.w, { flat: true, color: l.tint, hold: s => { s.x = f.x; s.z = f.z; s.rot = Math.atan2(f.vz, f.vx); return !f.dead; } });
  sprite('glow', f.x, 1, f.z, f.w * 1.3, { color: l.tint, alpha: 0.3, hold: s => { s.x = f.x; s.z = f.z; return !f.dead; } });
}
function updateFlights(dt) {
  for (const f of [...flights]) {
    f.t += dt;
    if (f.e?.dead) f.e = f.next?.() || null;
    const to = f.e && f.off ? { x: f.e.x + f.off.x, z: f.e.z + f.off.z } : f.e || f.at;
    if (to) {
      const dx = to.x - f.x, dz = to.z - f.z, d = Math.hypot(dx, dz) || 1, turn = f.bend ? Math.min(1, f.t * 5) : 1;
      f.vx += (dx / d - f.vx) * turn; f.vz += (dz / d - f.vz) * turn;
      const v = Math.hypot(f.vx, f.vz) || 1; f.vx /= v; f.vz /= v;
      if (d < f.speed * dt + (f.e ? f.e.r * 0.6 : 0.1) || f.t > 1.6) { f.dead = true; if (f.e) asCast(f.tok, () => f.hit(f.e)); else f.miss?.(); continue; }
    } else if (f.t * f.speed > f.range) { f.dead = true; continue; }
    f.x += f.vx * f.speed * dt; f.z += f.vz * f.speed * dt;
    for (const o of room.obs) {
      const ox = f.x - o.x, oz = f.z - o.z, d = Math.hypot(ox, oz) || 0.01;
      if (d < o.r) { f.dead = true; blockFx(f.x, f.z, lookOf(f.el).tint); break; } // homing shots too: cover is cover
    }
    if (!f.dead && (Math.abs(f.x) > RW / 2 || Math.abs(f.z) > RH / 2)) { f.dead = true; blockFx(clamp(f.x, -RW / 2, RW / 2), clamp(f.z, -RH / 2, RH / 2), lookOf(f.el).tint); }
    if (f.dead) continue;
    emit(f.x, 1, f.z, { n: 1, color: lookOf(f.el).tint, speed: 0.5, up: 0.4, life: 0.25, size: 0.28, grav: 0 });
  }
  flights = flights.filter(f => !f.dead);
}
let shakeT = 0, shakeA = 0;
const shake = (a, t = 0.25) => { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); };

// =====================================================================
// Character models (chibi, cel-shaded, outlined)
// =====================================================================
function eyes(g, y, z, sep, size, color) {
  const iris = new THREE.MeshBasicMaterial({ color }), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const e = M(G.sph, iris, s * sep, y, z, 0); e.scale.set(size * 0.78, size * 1.25, size * 0.45); g.add(e);
    const h = M(G.sphLo, white, s * sep - size * 0.25, y + size * 0.45, z + size * 0.3, 0); h.scale.setScalar(size * 0.3); g.add(h);
  }
}
function makeHero() {
  const g = new THREE.Group();
  const skin = toon(0xfbe2da), hair = toon(0xf6f3f0), robe = toon(0x0073d6), trim = toon(0xf2a59c), cape = toon(0xd60d00, { side: THREE.DoubleSide }), boot = toon(0x3e2c2a);
  const body = M(G.cyl, robe, 0, 0.42, 0); body.scale.set(0.38, 0.64, 0.38); body.geometry = new THREE.CylinderGeometry(0.55, 1, 1, 16);
  body.children[0].geometry = body.geometry; g.add(body);
  const belt = M(new THREE.TorusGeometry(0.25, 0.045, 6, 18), trim, 0, 0.6, 0, 0); belt.rotation.x = Math.PI / 2; g.add(belt);
  const capeM = M(new THREE.CylinderGeometry(0.27, 0.46, 0.66, 14, 1, true, Math.PI * 0.7, Math.PI * 0.6), cape, 0, 0.5, -0.02, 0.02); g.add(capeM);
  for (const s of [-1, 1]) { const f = M(G.sph, boot, s * 0.13, 0.08, 0.05); f.scale.set(0.1, 0.08, 0.14); g.add(f); }
  const head = new THREE.Group(); head.position.y = 1.08; g.add(head);
  const face = M(G.sph, skin, 0, 0, 0, 0.025); face.scale.setScalar(0.4); head.add(face);
  const cap = M(new THREE.SphereGeometry(0.44, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.03, -0.03, 0.025); cap.rotation.x = -0.32; head.add(cap);
  const back = M(G.sph, hair, 0, -0.08, -0.12, 0.025); back.scale.set(0.42, 0.44, 0.36); head.add(back);
  for (let i = 0; i < 6; i++) {
    const a = -0.95 + i * 0.38, b = M(G.cone, hair, Math.sin(a) * 0.33, 0.12, Math.cos(a) * 0.3, 0.015);
    b.scale.set(0.1, 0.3, 0.07); b.rotation.set(Math.PI + 0.35, a, 0); head.add(b);
  }
  const tail = M(G.cone, hair, 0, -0.05, -0.42, 0.02); tail.scale.set(0.14, 0.55, 0.12); tail.rotation.x = -2.3; head.add(tail);
  const bow = M(G.oct, cape, 0, 0.12, -0.42, 0.015); bow.scale.set(0.16, 0.08, 0.06); head.add(bow);
  eyes(head, -0.02, 0.33, 0.14, 0.085, 0x006ecd);
  const blushM = new THREE.MeshBasicMaterial({ color: 0xff9e8e, transparent: true, opacity: 0.6 });
  for (const s of [-1, 1]) { const bl = M(G.sphLo, blushM, s * 0.22, -0.12, 0.31, 0); bl.scale.set(0.06, 0.03, 0.02); head.add(bl); }
  const armR = new THREE.Group(); armR.position.set(0.3, 0.72, 0); g.add(armR);
  const sleeve = M(G.sph, robe, 0, -0.12, 0.02); sleeve.scale.set(0.09, 0.17, 0.09); armR.add(sleeve);
  const hand = M(G.sphLo, skin, 0, -0.28, 0.04, 0.015); hand.scale.setScalar(0.07); armR.add(hand);
  const staff = new THREE.Group(); staff.position.set(0, -0.28, 0.05); armR.add(staff);
  const pole = M(G.cyl, toon(0x81482b), 0, 0.15, 0, 0.015); pole.scale.set(0.03, 1.15, 0.03); staff.add(pole);
  const gem = M(G.oct, new THREE.MeshBasicMaterial({ color: 0x93f8ec }), 0, 0.8, 0, 0.015); gem.scale.set(0.11, 0.15, 0.11); staff.add(gem);
  const halo = M(new THREE.TorusGeometry(0.15, 0.02, 6, 20), trim, 0, 0.8, 0, 0); staff.add(halo);
  const armL = M(G.sph, robe, -0.3, 0.6, 0.02); armL.scale.set(0.09, 0.17, 0.09); g.add(armL);
  g.add(blob(1.1));
  const wardMesh = new THREE.Mesh(G.sph, new THREE.MeshBasicMaterial({ color: 0x3d97f0, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
  wardMesh.scale.setScalar(1.1); wardMesh.position.y = 0.7; wardMesh.visible = false; g.add(wardMesh);
  return { g, head, armR, staff, gem, body, wardMesh, bow };
}

function enemyMats(e, mats) { e.mats = mats; }
function makeSlime(color = 0x00d6c7) {
  const g = new THREE.Group(), mat = toon(color, { transparent: true, opacity: 0.92 });
  const body = new THREE.Group(); g.add(body);
  const b = M(G.sph, mat, 0, 0.42, 0, 0.03); b.scale.set(0.55, 0.45, 0.55); body.add(b);
  const shine = M(G.sphLo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), -0.2, 0.68, 0.25, 0); shine.scale.set(0.1, 0.06, 0.05); body.add(shine);
  eyes(body, 0.5, 0.45, 0.16, 0.08, 0x261514);
  g.add(blob(1.2));
  return { g, body, mats: [mat] };
}
function makeImp() {
  const g = new THREE.Group(), skin = toon(0xa32921), dark = toon(0x76170e), wing = toon(0x3d2b29, { side: THREE.DoubleSide });
  const body = new THREE.Group(); body.position.y = 0.9; g.add(body);
  const b = M(G.sph, skin, 0, 0, 0, 0.03); b.scale.set(0.38, 0.4, 0.36); body.add(b);
  for (const s of [-1, 1]) {
    const h = M(G.cone, dark, s * 0.2, 0.36, 0, 0.015); h.scale.set(0.07, 0.25, 0.07); h.rotation.z = -s * 0.5; body.add(h);
    const w = M(new THREE.CircleGeometry(0.45, 3), wing, s * 0.4, 0.1, -0.15, 0.015); w.rotation.set(0, s * 0.6, s * 0.4); w.userData.side = s; body.add(w);
  }
  const em = new THREE.MeshBasicMaterial({ color: 0xffd6cf });
  for (const s of [-1, 1]) { const e = M(G.sphLo, em, s * 0.13, 0.05, 0.31, 0); e.scale.set(0.07, 0.05, 0.03); body.add(e); }
  const tail = M(G.cone, dark, 0, -0.32, -0.25, 0.015); tail.scale.set(0.05, 0.35, 0.05); tail.rotation.x = -2.2; body.add(tail);
  const orb = M(G.sphLo, new THREE.MeshBasicMaterial({ color: 0xff3b26 }), 0.35, -0.2, 0.2, 0); orb.scale.setScalar(0.1); body.add(orb);
  g.add(blob(0.9));
  return { g, body, mats: [skin], wings: body.children.filter(c => c.userData.side) };
}
function makeKnight(variant) {
  const g = new THREE.Group(), steel = toon(variant ? 0x77a2d5 : 0xb8a098), darkS = toon(variant ? 0x234b79 : 0x645049), red = toon(variant ? 0x0773d4 : 0xd60d00), gold = toon(0xf2a59c);
  const body = new THREE.Group(); g.add(body);
  const torso = M(G.cyl, steel, 0, 0.75, 0); torso.scale.set(0.5, 0.75, 0.42); body.add(torso);
  const skirt = M(new THREE.CylinderGeometry(0.5, 0.62, 0.35, 12), darkS, 0, 0.35, 0); body.add(skirt);
  for (const s of [-1, 1]) { const l = M(G.cyl, darkS, s * 0.2, 0.1, 0); l.scale.set(0.13, 0.3, 0.13); body.add(l); const p = M(G.sph, steel, s * 0.55, 1.05, 0); p.scale.set(0.25, 0.18, 0.25); body.add(p); }
  const helm = M(G.sph, steel, 0, 1.45, 0); helm.scale.set(0.36, 0.4, 0.36); body.add(helm);
  const visor = M(G.box, new THREE.MeshBasicMaterial({ color: 0x1a0a09 }), 0, 1.45, 0.3, 0); visor.scale.set(0.42, 0.07, 0.1); body.add(visor);
  const glow = M(G.box, new THREE.MeshBasicMaterial({ color: 0xff2a14 }), 0, 1.45, 0.34, 0); glow.scale.set(0.3, 0.035, 0.04); body.add(glow);
  const plume = M(G.cone, red, 0, 1.9, -0.1, 0.02); plume.scale.set(0.1, 0.45, 0.25); plume.rotation.x = -0.5; body.add(plume);
  const arm = new THREE.Group(); arm.position.set(0.6, 0.95, 0.1); body.add(arm);
  const blade = M(G.box, toon(0xf4eae7), 0, 0.2, 0.55); blade.scale.set(0.08, 0.06, 1.2); arm.add(blade);
  const guard = M(G.box, gold, 0, 0.2, -0.05); guard.scale.set(0.35, 0.08, 0.08); arm.add(guard);
  const shield = M(G.cyl, red, -0.62, 0.8, 0.25); shield.scale.set(0.35, 0.06, 0.35); shield.rotation.x = Math.PI / 2; shield.rotation.z = 0.2; body.add(shield);
  if (variant) { shield.scale.set(0.62, 0.08, 0.75); shield.position.set(-0.1, 0.85, 0.62); shield.rotation.z = 0; }
  const boss = M(G.sphLo, gold, -0.62, 0.8, 0.3, 0); boss.scale.setScalar(0.1); body.add(boss);
  g.add(blob(1.8));
  if (variant) g.scale.setScalar(0.72);
  return { g, body, arm, mats: [steel, darkS] };
}
function makeWisp() {
  const g = new THREE.Group(), core = toon(0xa2f6ec, { emissive: 0x2290fe, emissiveIntensity: 0.4 });
  const body = new THREE.Group(); body.position.y = 1.9; g.add(body);
  const c = M(G.sph, core, 0, 0, 0, 0.02); c.scale.setScalar(0.32); body.add(c);
  const flame = M(G.cone, core, 0, 0.32, -0.05, 0.02); flame.scale.set(0.24, 0.5, 0.24); body.add(flame);
  const glow = new THREE.Mesh(G.sphLo, add(0x56e0d2, 0.3)); glow.scale.setScalar(0.6); body.add(glow);
  eyes(body, 0.02, 0.27, 0.1, 0.05, 0x2f1e1c);
  g.add(blob(0.7));
  return { g, body, mats: [core] };
}
function makeSummon(kind) {
  const g = new THREE.Group(), parts = {};
  if (kind === 'totem') {
    const wood = toon(0x81482b), dark = toon(0x5b3325);
    for (let i = 0; i < 3; i++) { const t = M(G.cyl, i % 2 ? dark : wood, 0, 0.3 + i * 0.5, 0); t.scale.set(0.32 - i * 0.03, 0.5, 0.32 - i * 0.03); g.add(t); }
    const face = new THREE.MeshBasicMaterial({ color: 0xf2a59c });
    for (const sd of [-1, 1]) { const e = M(G.box, face, sd * 0.11, 1.35, 0.27, 0); e.scale.set(0.09, 0.05, 0.04); g.add(e); }
    const fl = new THREE.Mesh(G.sphLo, add(0xfe794a, 0.8)); fl.position.y = 1.85; fl.scale.setScalar(0.25); g.add(fl); parts.flame = fl;
  } else if (kind === 'sentinel') {
    const ice = toon(0xbef4ed, { transparent: true, opacity: 0.9 });
    const c = M(G.oct, ice, 0, 1.2, 0, 0.025); c.scale.set(0.35, 0.6, 0.35); g.add(c); parts.spin = c;
    for (let i = 0; i < 3; i++) { const sh = M(G.oct, ice, Math.cos(i * 2.1) * 0.6, 1.0, Math.sin(i * 2.1) * 0.6, 0.015); sh.scale.setScalar(0.12); g.add(sh); }
    const base = M(G.cyl, toon(0x6b3d39), 0, 0.1, 0); base.scale.set(0.4, 0.2, 0.4); g.add(base);
  } else if (kind === 'rod') {
    const pole = M(G.cyl, toon(0x826d65), 0, 0.9, 0, 0.02); pole.scale.set(0.06, 1.8, 0.06); g.add(pole);
    const ball = M(G.sph, toon(0xe98766, { emissive: 0xd9fffa, emissiveIntensity: 0.3 }), 0, 1.9, 0, 0.02); ball.scale.setScalar(0.17); g.add(ball);
    const ring = M(new THREE.TorusGeometry(0.22, 0.03, 6, 18), toon(0xf2a59c), 0, 1.6, 0, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
    const base = M(G.cyl, toon(0x645049), 0, 0.08, 0); base.scale.set(0.3, 0.16, 0.3); g.add(base);
  } else if (kind === 'blade') {
    const b = M(G.box, toon(0xf7ede9, { emissive: 0x58a5fd, emissiveIntensity: 0.5 }), 0, 0, 0, 0.015); b.scale.set(0.08, 0.05, 0.7); g.add(b);
    const trail = new THREE.Mesh(G.plane, add(0x98c6fe, 0.35)); trail.rotation.x = -Math.PI / 2; trail.scale.set(0.3, 0.8, 1); g.add(trail);
  }
  if (kind !== 'blade') g.add(blob(1));
  return { g, ...parts };
}
function makeFox() {
  const g = new THREE.Group(), fur = toon(0xffa282, { transparent: true, opacity: 0.95 }), white = toon(0xfef3f0), dark = toon(0x372423);
  const body = new THREE.Group(); body.position.y = 0.5; g.add(body);
  const torso = M(G.sph, fur, 0, 0, 0, 0.025); torso.scale.set(0.24, 0.22, 0.36); body.add(torso);
  const head = M(G.sph, fur, 0, 0.2, 0.32, 0.025); head.scale.set(0.22, 0.2, 0.2); body.add(head);
  const snout = M(G.cone, white, 0, 0.16, 0.52, 0.015); snout.scale.set(0.09, 0.16, 0.09); snout.rotation.x = Math.PI / 2; body.add(snout);
  for (const sd of [-1, 1]) { const ear = M(G.cone, fur, sd * 0.12, 0.42, 0.3, 0.015); ear.scale.set(0.07, 0.18, 0.05); body.add(ear); }
  eyes(body, 0.24, 0.48, 0.08, 0.04, 0x2b1a18);
  const tail = M(G.cone, fur, 0, 0.18, -0.5, 0.02); tail.scale.set(0.16, 0.6, 0.16); tail.rotation.x = -2.2; body.add(tail);
  const tip = M(G.sphLo, white, 0, 0.44, -0.72, 0); tip.scale.setScalar(0.11); body.add(tip);
  const aura = new THREE.Mesh(G.sphLo, add(0xffae93, 0.18)); aura.scale.setScalar(0.65); body.add(aura);
  g.add(blob(0.8));
  return { g, body, tail };
}
function makeWitch() {
  const g = new THREE.Group(), robe = toon(0x3d2b29), dark = toon(0x241412), skin = toon(0xf4dbd3), hair = toon(0x2b1a18), gold = toon(0xf2a59c);
  const body = new THREE.Group(); g.add(body);
  const r = M(new THREE.CylinderGeometry(0.35, 1.0, 1.6, 18), robe, 0, 0.8, 0, 0.04); body.add(r);
  const sash = M(new THREE.TorusGeometry(0.5, 0.06, 6, 20), gold, 0, 1.15, 0, 0); sash.rotation.x = Math.PI / 2; body.add(sash);
  const head = M(G.sph, skin, 0, 1.95, 0, 0.04); head.scale.setScalar(0.5); body.add(head);
  const hairM = M(G.sph, hair, 0, 1.92, -0.12, 0.03); hairM.scale.set(0.56, 0.58, 0.5); body.add(hairM);
  for (const s of [-1, 1]) { const lock = M(G.cone, hair, s * 0.42, 1.55, 0.05, 0.02); lock.scale.set(0.14, 0.8, 0.12); lock.rotation.x = Math.PI; body.add(lock); }
  const brim = M(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 24), dark, 0, 2.3, 0, 0.03); brim.rotation.z = 0.1; body.add(brim);
  const hat = M(G.cone, dark, 0.1, 2.95, -0.1, 0.03); hat.scale.set(0.55, 1.4, 0.55); hat.rotation.set(-0.25, 0, 0.18); body.add(hat);
  const band = M(new THREE.TorusGeometry(0.5, 0.05, 6, 20), toon(0xa32921), 0, 2.4, 0, 0); band.rotation.x = Math.PI / 2; body.add(band);
  const em = new THREE.MeshBasicMaterial({ color: 0xff3b26 });
  for (const s of [-1, 1]) { const e = M(G.sph, em, s * 0.18, 1.93, 0.43, 0); e.scale.set(0.08, 0.11, 0.04); body.add(e); }
  const orbs = new THREE.Group(); orbs.position.y = 1.2; body.add(orbs);
  for (let i = 0; i < 4; i++) { const o = M(G.sphLo, new THREE.MeshBasicMaterial({ color: 0xff3b26 }), Math.cos(i * 1.57) * 1.5, 0, Math.sin(i * 1.57) * 1.5, 0); o.scale.setScalar(0.18); orbs.add(o); }
  g.add(blob(2.6));
  return { g, body, orbs, mats: [robe, skin] };
}

// ---------- roster models (Splitter, Thornback, Fuse Goblin, Shaman, Hexer, Ink Sprite, Mana Leech, Glyph Golem, Twins, Mimic) ----------
function makeSplitter(small) {
  const m = makeSlime(0xf9afa2);
  const seam = M(G.box, new THREE.MeshBasicMaterial({ color: 0x8b381a }), 0, 0.45, 0, 0); seam.scale.set(0.045, 0.78, 1.12); m.body.add(seam);
  const coreM = new THREE.MeshBasicMaterial({ color: 0xd6633b, transparent: true, opacity: 0.55 });
  for (const s of [-1, 1]) { const c = M(G.sphLo, coreM, s * 0.22, 0.32, 0, 0); c.scale.setScalar(0.16); m.body.add(c); }
  if (small) m.g.scale.setScalar(0.62);
  m.barY = small ? 0.85 : 1.2;
  return m;
}
function makeThornback() {
  const g = new THREE.Group(), shellM = toon(0x7e5c46), spikeM = toon(0xf6ddd5), skin = toon(0xc6997d), belly = toon(0xf2cac3);
  const body = new THREE.Group(); body.position.y = 0.55; g.add(body);
  const shell = M(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), shellM, 0, -0.1, 0); shell.scale.set(0.75, 0.6, 0.85); body.add(shell);
  const plate = M(G.cyl, belly, 0, -0.13, 0); plate.scale.set(0.74, 0.08, 0.84); body.add(plate);
  const up = new THREE.Vector3(0, 1, 0);
  for (const [th, n] of [[0.0, 1], [0.55, 6], [1.05, 9]]) for (let i = 0; i < n; i++) {
    const ph = i / n * Math.PI * 2 + th, nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
    const sp = M(G.cone, spikeM, nx * 0.72, -0.1 + ny * 0.58, nz * 0.82, 0.015); sp.scale.set(0.09, 0.32, 0.09);
    sp.quaternion.setFromUnitVectors(up, new THREE.Vector3(nx, ny, nz).normalize()); body.add(sp);
  }
  const head = M(G.sph, skin, 0, -0.02, 0.86); head.scale.set(0.27, 0.24, 0.25); body.add(head);
  eyes(body, 0.04, 1.06, 0.1, 0.045, 0x20100f);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = M(G.sph, skin, sx * 0.5, -0.32, sz * 0.48); l.scale.setScalar(0.15); body.add(l); }
  g.add(blob(1.5));
  return { g, body, mats: [shellM, skin], barY: 1.6 };
}
function makeFuse() {
  const g = new THREE.Group(), skin = toon(0xd69268), cloth = toon(0x91533e), bombMat = toon(0x392625);
  const body = new THREE.Group(); g.add(body);
  const torso = M(G.sph, cloth, 0, 0.45, 0); torso.scale.set(0.3, 0.32, 0.28); body.add(torso);
  const head = M(G.sph, skin, 0, 0.95, 0.05); head.scale.set(0.31, 0.27, 0.27); body.add(head);
  for (const s of [-1, 1]) { const ear = M(G.cone, skin, s * 0.36, 1.0, 0, 0.015); ear.scale.set(0.08, 0.3, 0.06); ear.rotation.z = -s * 1.3; body.add(ear); const f = M(G.sph, cloth, s * 0.13, 0.08, 0.04); f.scale.set(0.1, 0.08, 0.14); body.add(f); }
  eyes(body, 0.98, 0.26, 0.1, 0.06, 0xd62113);
  const grin = M(G.box, new THREE.MeshBasicMaterial({ color: 0x2a100f }), 0, 0.86, 0.29, 0); grin.scale.set(0.18, 0.035, 0.02); body.add(grin);
  const bomb = M(G.sph, bombMat, 0, 0.78, -0.36); bomb.scale.setScalar(0.32); body.add(bomb);
  const cord = M(G.cyl, toon(0xc99e97), 0, 1.15, -0.36, 0.01); cord.scale.set(0.03, 0.2, 0.03); body.add(cord);
  const spark = new THREE.Mesh(G.sphLo, add(0xf2a59c, 1)); spark.position.set(0, 1.27, -0.36); spark.scale.setScalar(0.09); body.add(spark);
  const ring = new THREE.Mesh(G.ring, add(0xff2a14, 0.5)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; ring.scale.setScalar(2.2); ring.visible = false; g.add(ring);
  const disc = new THREE.Mesh(G.circle, add(0xff2a14, 0.12)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; disc.scale.setScalar(2.2); ring.add(disc); disc.rotation.x = 0; disc.position.y = 0; disc.scale.setScalar(1);
  g.add(blob(0.9));
  return { g, body, bomb, spark, ring, bombMat, mats: [skin, cloth], barY: 1.7 };
}
function makeShaman() {
  const g = new THREE.Group(), robe = toon(0x765845), mask = toon(0xf5dcd3), wood = toon(0x81482b);
  const body = new THREE.Group(); g.add(body);
  const r = M(new THREE.CylinderGeometry(0.18, 0.42, 0.85, 14), robe, 0, 0.42, 0); body.add(r);
  const hood = M(G.sph, robe, 0, 0.98, -0.03); hood.scale.set(0.3, 0.3, 0.3); body.add(hood);
  const face = M(G.sph, mask, 0, 0.96, 0.17, 0.02); face.scale.set(0.22, 0.27, 0.13); body.add(face);
  const dark = new THREE.MeshBasicMaterial({ color: 0x231211 });
  for (const s of [-1, 1]) { const e = M(G.box, dark, s * 0.08, 1.0, 0.3, 0); e.scale.set(0.07, 0.04, 0.02); body.add(e); }
  const stripe = M(G.box, new THREE.MeshBasicMaterial({ color: 0xcf8f68 }), 0, 0.9, 0.3, 0); stripe.scale.set(0.03, 0.12, 0.02); body.add(stripe);
  [0xff4a38, 0xf2a59c, 0x56e0d2].forEach((c, i) => { const f = M(G.cone, toon(c), (i - 1) * 0.12, 1.36, -0.08, 0.012); f.scale.set(0.05, 0.3, 0.03); f.rotation.z = (1 - i) * 0.35; body.add(f); });
  const pole = M(G.cyl, wood, 0.38, 0.75, 0.08, 0.015); pole.scale.set(0.035, 1.5, 0.035); body.add(pole);
  const crystal = M(G.oct, new THREE.MeshBasicMaterial({ color: 0x5fe8dc }), 0.38, 1.6, 0.08, 0.015); crystal.scale.set(0.12, 0.18, 0.12); body.add(crystal);
  const glow = new THREE.Mesh(G.sphLo, add(0x5fe8dc, 0.3)); glow.position.set(0.38, 1.6, 0.08); glow.scale.setScalar(0.3); body.add(glow);
  g.add(blob(0.9));
  return { g, body, crystal, glow, mats: [robe], barY: 1.9 };
}
function makeHexer() {
  const g = new THREE.Group(), robe = toon(0x4b3736), dark = toon(0x241312), trim = toon(0xe8d5c8);
  const body = new THREE.Group(); g.add(body);
  const r = M(new THREE.CylinderGeometry(0.16, 0.46, 0.95, 14), robe, 0, 0.47, 0); body.add(r);
  const head = M(G.sph, dark, 0, 1.02, 0.02); head.scale.setScalar(0.28); body.add(head);
  const hood = M(G.cone, robe, 0, 1.32, -0.04); hood.scale.set(0.34, 0.75, 0.34); hood.rotation.x = -0.15; body.add(hood);
  const eye = M(G.sph, new THREE.MeshBasicMaterial({ color: 0xff6955 }), 0, 1.02, 0.24, 0); eye.scale.set(0.1, 0.12, 0.05); body.add(eye);
  const pupil = M(G.sph, new THREE.MeshBasicMaterial({ color: 0x190909 }), 0, 1.02, 0.28, 0); pupil.scale.set(0.035, 0.08, 0.02); body.add(pupil);
  const ring = new THREE.Group(); ring.position.y = 0.6; body.add(ring);
  const tor = M(new THREE.TorusGeometry(0.62, 0.03, 6, 32), trim, 0, 0, 0, 0); tor.rotation.x = Math.PI / 2; ring.add(tor);
  for (let i = 0; i < 4; i++) { const rn = M(G.box, new THREE.MeshBasicMaterial({ color: 0xffc7bd }), Math.cos(i * 1.57) * 0.62, 0, Math.sin(i * 1.57) * 0.62, 0); rn.scale.set(0.12, 0.12, 0.02); rn.rotation.y = -i * 1.57; ring.add(rn); }
  const orb = new THREE.Mesh(G.sphLo, add(0xff3b26, 0.8)); orb.position.set(0, 0.75, 0.45); orb.scale.setScalar(0.12); body.add(orb);
  g.add(blob(0.9));
  return { g, body, ring, orb, mats: [robe], barY: 2.1 };
}
function makeInk() {
  const g = new THREE.Group(), inkM = toon(0x4a3735);
  const body = new THREE.Group(); body.position.y = 1.3; g.add(body);
  const head = M(G.sph, inkM, 0, 0, 0); head.scale.set(0.32, 0.4, 0.32); body.add(head);
  const fin = M(G.cone, inkM, 0, 0.42, -0.04, 0.02); fin.scale.set(0.22, 0.28, 0.12); body.add(fin);
  const tentacles = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, t = M(G.cone, inkM, Math.cos(a) * 0.2, -0.42, Math.sin(a) * 0.2, 0.015); t.scale.set(0.07, 0.45, 0.07); t.rotation.x = Math.PI; t.userData.a = a; body.add(t); tentacles.push(t); }
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) { const w = M(G.sph, white, s * 0.12, 0.05, 0.26, 0); w.scale.set(0.09, 0.11, 0.05); body.add(w); }
  eyes(body, 0.04, 0.3, 0.12, 0.05, 0x211110);
  const drip = M(G.sph, new THREE.MeshBasicMaterial({ color: 0x211110 }), 0, -0.18, 0.28, 0); drip.scale.set(0.06, 0.08, 0.04); body.add(drip);
  g.add(blob(0.8));
  return { g, body, tentacles, mats: [inkM], barY: 2.3 };
}
function makeLeech() {
  const g = new THREE.Group(), skin = toon(0x0065bd), glowM = new THREE.MeshBasicMaterial({ color: 0x75e0d4 });
  const body = new THREE.Group(); g.add(body);
  const segs = [];
  [[0.36, 0.31], [0.04, 0.29], [-0.26, 0.25], [-0.52, 0.19]].forEach(([z, r]) => {
    const s = M(G.sph, skin, 0, r, z); s.scale.set(r, r * 0.9, r * 1.1); body.add(s); segs.push(s);
    const spot = M(G.sphLo, glowM, 0, r * 1.75, z, 0); spot.scale.set(r * 0.35, r * 0.15, r * 0.35); body.add(spot); s.userData.spot = spot;
  });
  const mouth = M(new THREE.TorusGeometry(0.17, 0.05, 6, 16), toon(0x8c1e14), 0, 0.33, 0.62, 0); body.add(mouth);
  const hole = M(G.circle, new THREE.MeshBasicMaterial({ color: 0x180908 }), 0, 0.33, 0.61, 0); hole.scale.setScalar(0.15); body.add(hole);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, t = M(G.cone, toon(0xffffff), Math.cos(a) * 0.13, 0.33 + Math.sin(a) * 0.13, 0.63, 0); t.scale.set(0.03, 0.07, 0.03); t.rotation.z = a + Math.PI / 2; body.add(t); }
  eyes(body, 0.6, 0.46, 0.11, 0.045, 0x1d0d0c);
  g.add(blob(1.1));
  return { g, body, segs, mats: [skin], barY: 1.3 };
}
function makeGolem() {
  const g = new THREE.Group(), stone = toon(0x947d76), dark = toon(0x624e47), moss = toon(0x8b6751);
  const body = new THREE.Group(); g.add(body);
  for (const s of [-1, 1]) { const l = M(G.box, dark, s * 0.38, 0.38, 0); l.scale.set(0.42, 0.76, 0.48); body.add(l); }
  const torso = M(G.box, stone, 0, 1.35, 0, 0.04); torso.scale.set(1.45, 1.2, 0.92); body.add(torso);
  const head = M(G.box, stone, 0, 2.2, 0.05, 0.03); head.scale.set(0.58, 0.46, 0.52); body.add(head);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x93f8ec });
  for (const s of [-1, 1]) { const e = M(G.box, eyeM, s * 0.14, 2.23, 0.32, 0); e.scale.set(0.13, 0.06, 0.03); body.add(e); }
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = M(G.sph, stone, s * 0.9, 1.78, 0); sh.scale.setScalar(0.4); body.add(sh);
    const tuft = M(G.sph, moss, s * 0.95, 2.1, -0.05, 0.02); tuft.scale.set(0.25, 0.1, 0.25); body.add(tuft);
    const arm = new THREE.Group(); arm.position.set(s * 0.95, 1.7, 0); body.add(arm);
    const a = M(G.box, dark, 0, -0.55, 0); a.scale.set(0.4, 1.0, 0.44); arm.add(a);
    const fist = M(G.box, stone, 0, -1.15, 0.05); fist.scale.setScalar(0.55); arm.add(fist);
    arms.push(arm);
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(G.plane, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  plate.position.set(0, 1.4, 0.475); plate.scale.setScalar(1.0); body.add(plate);
  const halo = new THREE.Mesh(G.ring, add(0x93f8ec, 0.6)); halo.position.set(0, 1.4, 0.48); halo.scale.setScalar(0.52); body.add(halo);
  g.add(blob(2.4));
  return { g, body, arms, cv, tex, halo, mats: [stone, dark], barY: 2.9 };
}
function makeTwin(fire) {
  const g = new THREE.Group(), main = toon(fire ? 0xff794a : 0x84e1d6), accent = toon(fire ? 0xf2a59c : 0xfdf2ef);
  const body = new THREE.Group(); body.position.y = 1.0; g.add(body);
  const torso = M(G.sph, main, 0, 0, 0); torso.scale.set(0.4, 0.46, 0.38); body.add(torso);
  const tail = M(G.cone, main, 0, -0.58, -0.05, 0.02); tail.scale.set(0.3, 0.6, 0.3); tail.rotation.x = Math.PI + 0.3; body.add(tail);
  const head = M(G.sph, main, 0, 0.62, 0.02); head.scale.setScalar(0.36); body.add(head);
  eyes(body, 0.62, 0.33, 0.12, 0.07, fire ? 0x3a080a : 0x362422);
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    const c = M(fire ? G.cone : G.oct, accent, Math.sin(a) * 0.26, 0.95, Math.cos(a) * 0.05 - 0.08, 0.015);
    if (fire) { c.scale.set(0.1, 0.38, 0.1); c.rotation.z = -a * 0.6; } else { c.scale.set(0.08, 0.22, 0.08); c.rotation.z = -a * 0.7; }
    body.add(c);
  }
  for (const s of [-1, 1]) { const h = M(G.sph, accent, s * 0.55, 0.05, 0.1); h.scale.setScalar(0.13); body.add(h); }
  const aura = new THREE.Mesh(G.sphLo, add(fire ? 0xfe6a33 : 0x5ddbce, 0.22)); aura.scale.setScalar(0.85); body.add(aura);
  g.add(blob(1.1));
  return { g, body, mats: [main, accent], barY: 2.5 };
}
function makeMimic() {
  const g = new THREE.Group(), wood = toon(0x81482b), wood2 = toon(0xaa583c), gold = toon(0xf2a59c), tooth = toon(0xffffff);
  const body = new THREE.Group(); body.position.y = 0.15; g.add(body);
  const base = M(G.box, wood, 0, 0.35, 0); base.scale.set(1.1, 0.7, 0.75); body.add(base);
  const band = M(G.box, gold, 0, 0.5, 0, 0); band.scale.set(1.14, 0.12, 0.78); body.add(band);
  const maw = M(G.box, new THREE.MeshBasicMaterial({ color: 0x3a0709 }), 0, 0.705, 0, 0); maw.scale.set(1.0, 0.02, 0.66); body.add(maw);
  for (let i = 0; i < 7; i++) { const t = M(G.cone, tooth, -0.45 + i * 0.15, 0.78, 0.33, 0.01); t.scale.set(0.05, 0.15, 0.05); body.add(t); }
  const tongue = M(G.sph, toon(0xfe624f), 0, 0.72, 0.22, 0.015); tongue.scale.set(0.24, 0.06, 0.36); body.add(tongue);
  const lid = new THREE.Group(); lid.position.set(0, 0.7, -0.375); body.add(lid);
  const lm = M(G.cyl, wood2, 0, 0.02, 0.375); lm.scale.set(0.38, 1.1, 0.38); lm.rotation.z = Math.PI / 2; lid.add(lm);
  for (let i = 0; i < 6; i++) { const t = M(G.cone, tooth, -0.375 + i * 0.15, -0.06, 0.7, 0.01); t.scale.set(0.05, 0.15, 0.05); t.rotation.x = Math.PI; lid.add(t); }
  const eyeW = M(G.sph, new THREE.MeshBasicMaterial({ color: 0xfff2ee }), 0, 0.38, 0.3, 0.02); eyeW.scale.set(0.16, 0.12, 0.12); lid.add(eyeW);
  const pupil = M(G.sph, new THREE.MeshBasicMaterial({ color: 0xc01609 }), 0, 0.42, 0.4, 0); pupil.scale.set(0.05, 0.09, 0.04); lid.add(pupil);
  const lock = M(G.box, gold, 0, 0.55, 0.39, 0); lock.scale.set(0.18, 0.22, 0.06); body.add(lock);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = M(G.cyl, wood, sx * 0.45, -0.05, sz * 0.28); l.scale.set(0.09, 0.22, 0.09); body.add(l); }
  g.add(blob(1.6));
  return { g, body, lid, mats: [wood, wood2], barY: 1.7 };
}
const ROSTER_MODELS = {
  keeperTear: () => keeperModel('keeperTear', makeKnight(), 1.35),
  keeperTwin: () => keeperModel('keeperTwin', makeKnight(true), 1.3),
  keeperLine: () => keeperModel('keeperLine', makeImp(), 1.9),
  splitter: () => makeSplitter(false), splitling: () => makeSplitter(true), thornback: makeThornback, fuse: makeFuse, shaman: makeShaman,
  hexer: makeHexer, ink: makeInk, leech: makeLeech, golem: makeGolem, twinFire: () => makeTwin(true), twinIce: () => makeTwin(false), mimic: makeMimic,
};

// =====================================================================
// Room
// =====================================================================
const RW = 14, RH = 22; // room width (x) and depth (z)
let room = null;
const floorTex = texCanvas(256, 256, (g) => {
  g.fillStyle = '#4a2f2d'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const o = (y % 2) * 32, l = 25 + Math.random() * 6;
    g.fillStyle = `hsl(${2 + Math.random() * 10},${20 + Math.random() * 10}%,${l}%)`;
    g.beginPath(); g.roundRect(x * 64 + o + 3 - (o && x === 3 ? 256 : 0), y * 64 + 3, 58, 58, 8); g.fill();
    if (o && x === 3) { g.beginPath(); g.roundRect(o + 3 + 192 - 256 + 64 * 0, y * 64 + 3, 58, 58, 8); }
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x * 64 + o + 8, y * 64 + 8, 30, 6);
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
const grassTex = texCanvas(128, 128, (g) => { g.fillStyle = '#3d2625'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 90; i++) { g.fillStyle = `hsl(${2 + Math.random() * 14},26%,${15 + Math.random() * 7}%)`; g.fillRect(Math.random() * 128, Math.random() * 128, 6, 6); } });
grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(20, 20);

function buildRoom(kind) {
  if (room) scene.remove(room.g);
  const g = new THREE.Group();
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ map: grassTex, depthWrite: false }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.02; g.add(outside);
  outside.renderOrder = -1; // painted first and without depth: it lies so close under the floor that it could show through
  const fl = floorTex.clone(); fl.repeat.set(RW / 4, RH / 4); fl.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), toon(0xffffff, { map: fl }));
  floor.rotation.x = -Math.PI / 2; g.add(floor); // room.floor is tinted by boss phases
  const stone = toon(0x6b3d39), stoneTop = toon(0x96524a);
  const wall = (x, z, w, d) => { const m = M(G.box, stone, x, 0.7, z, 0.03); m.scale.set(w, 1.4, d); g.add(m); const t = M(G.box, stoneTop, x, 1.45, z, 0); t.scale.set(w + 0.15, 0.12, d + 0.15); g.add(t); };
  wall(-RW / 2 - 0.5, 0, 1, RH + 2); wall(RW / 2 + 0.5, 0, 1, RH + 2); wall(0, RH / 2 + 0.5, RW, 1);
  wall(-RW / 4 - 1, -RH / 2 - 0.5, RW / 2 - 2, 1); wall(RW / 4 + 1, -RH / 2 - 0.5, RW / 2 - 2, 1);
  // door arch
  const doorG = new THREE.Group(); doorG.position.set(0, 0, -RH / 2 - 0.5); g.add(doorG);
  for (const s of [-1, 1]) { const p = M(G.cyl, stoneTop, s * 2.1, 1.3, 0); p.scale.set(0.45, 2.6, 0.45); doorG.add(p); }
  const lintel = M(G.box, stone, 0, 2.7, 0); lintel.scale.set(5.2, 0.5, 0.9); doorG.add(lintel);
  const barrier = new THREE.Mesh(G.plane, add(0xd60d00, 0.55)); barrier.scale.set(3.8, 2.4, 1); barrier.position.y = 1.2; doorG.add(barrier);
  // torches
  const torches = [];
  for (const [x, z] of [[-RW / 2 + 0.1, -4], [RW / 2 - 0.1, -4], [-RW / 2 + 0.1, 5], [RW / 2 - 0.1, 5], [-2.1, -RH / 2 + 0.1], [2.1, -RH / 2 + 0.1]]) {
    const t = M(G.cyl, toon(0x513e37), x, 1.5, z, 0.02); t.scale.set(0.08, 0.4, 0.08); g.add(t);
    const glow = new THREE.Mesh(G.sphLo, add(0xff9c7a, 0.5)); glow.position.set(x, 1.85, z); glow.scale.setScalar(0.22); g.add(glow);
    torches.push({ x, z, glow });
  }
  // tufts and flowers
  const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.4, 5), toon(0x81482b), 40), mtx = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) {
    const side = Math.random() < 0.5 ? -1 : 1, onX = Math.random() < 0.6;
    const x = onX ? side * (RW / 2 - rand(0.2, 0.8)) : rand(-RW / 2, RW / 2), z = onX ? rand(-RH / 2, RH / 2) : RH / 2 - rand(0.2, 0.8);
    mtx.makeRotationZ(rand(-0.3, 0.3)); mtx.setPosition(x, 0.18, z); tuft.setMatrixAt(i, mtx);
  }
  g.add(tuft);
  // obstacles
  const obs = [];
  const layout = kind === 'boss' || kind === 'practice' ? 'corners' : pick(['pillars', 'center', 'scatter', 'pillars']);
  const pillar = (x, z) => { const p = M(G.cyl, stone, x, 1.1, z); p.scale.set(0.6, 2.2, 0.6); g.add(p); const c = M(G.box, stoneTop, x, 2.25, z, 0.02); c.scale.set(1.5, 0.25, 1.5); g.add(c); { const sh = blob(2); sh.position.set(x, 0.02, z); g.add(sh); } obs.push({ x, z, r: 0.75 }); };
  const crate = (x, z) => { const c = M(G.box, toon(0xb9725b), x, 0.45, z); c.scale.setScalar(0.9); c.rotation.y = rand(0, 1); g.add(c); obs.push({ x, z, r: 0.6 }); };
  if (layout === 'pillars') [[-3.6, -3], [3.6, -3], [-3.6, 3.5], [3.6, 3.5]].forEach(p => pillar(...p));
  if (layout === 'center') { pillar(0, -1); crate(-4.5, 4); crate(4.6, -5); }
  if (layout === 'scatter') for (let i = 0; i < 5; i++) { const x = rand(-5, 5), z = rand(-8, 5); if (Math.hypot(x, z - 7) > 3 && Math.hypot(x, z) > 1.5) (Math.random() < 0.5 ? crate : pillar)(x, z); }
  if (layout === 'corners') [[-5, -7], [5, -7], [-5, 6], [5, 6]].forEach(p => pillar(...p));
  scene.add(g);
  room = { g, floor, obs, barrier, torches, kind, cleared: false, chest: null, doorOpen: false, waves: [], waveT: 0 };
}

// =====================================================================
// Entities
// =====================================================================
const hero = makeHero();
hero.g.scale.setScalar(1.2);
scene.add(hero.g);
const P = { x: 0, z: 7, fx: 0, fz: -1, speed: 5.4, inv: 0, ward: 0, block: 0, slashT: 0, slashCd: 0, castT: 0, moving: 0, chrono: 0 };
let enemies = [], shots = [], bolts = [], zones = [], allies = [];
// ---------- what your shield looks like ----------
// Every defence card shows its own thing around you, for as long as it works:
// Fortress = four walls, one falls with every quarter of the Block lost; Mirror Ward = turning mirrors;
// Spiked Ward = spikes; Mana Shell = MP crystals. The bubble takes the card's colour (Guard = bone white).
const shell = (() => {
  const g = new THREE.Group(), part = () => { const p = new THREE.Group(); g.add(p); return p; };
  const walls = part(), mirrors = part(), spikes = part(), gems = part(), mats = [];
  const stone = toon(0x4f86cf), rim = new THREE.MeshBasicMaterial({ color: 0xcfe6ff });
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Group(), a = i * Math.PI / 2 + Math.PI / 4; w.position.set(Math.sin(a) * 1.35, 0, Math.cos(a) * 1.35); w.rotation.y = a;
    const slab = M(G.box, stone, 0, 0.45, 0, 0.04); slab.scale.set(1.35, 0.9, 0.2); w.add(slab);
    for (const x of [-0.45, 0.45]) { const c = M(G.box, stone, x, 1, 0, 0.04); c.scale.set(0.4, 0.25, 0.2); w.add(c); }
    const line = new THREE.Mesh(G.box, rim); line.scale.set(1, 0.09, 0.22); line.position.y = 0.6; w.add(line);
    w.userData.up = 0; walls.add(w);
  }
  const glass = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.85, depthWrite: false }), frame = new THREE.MeshBasicMaterial({ color: 0x3d97f0 }), shine = add(0xffffff, 0.9);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Group();
    const f = new THREE.Mesh(G.oct, frame), p = new THREE.Mesh(G.oct, glass), s = new THREE.Mesh(G.box, shine);
    f.scale.set(0.56, 0.9, 0.03); p.scale.set(0.43, 0.72, 0.07); s.scale.set(0.09, 0.6, 0.16); s.rotation.z = -0.45; m.add(f, p, s); mirrors.add(m);
  }
  const spike = toon(0x3d97f0);
  for (let i = 0; i < 9; i++) {
    const o = new THREE.Group(), c = M(G.cone, spike, 0, 0.35, 0.95, 0.03); c.scale.set(0.16, 0.75, 0.16); c.rotation.x = Math.PI / 2 - 0.45; o.rotation.y = i / 9 * Math.PI * 2; o.add(c); spikes.add(o);
  }
  const gem = new THREE.MeshBasicMaterial({ color: 0xf3e2d3 });
  for (let i = 0; i < 4; i++) { const a = i / 2 * Math.PI, o = M(G.oct, gem, Math.sin(a) * 1.25, 0.9, Math.cos(a) * 1.25, 0.05); o.scale.set(0.24, 0.4, 0.24); gems.add(o); }
  // the time left, as a ring on the floor that runs out (not for Fortress, which has no time limit)
  const clock = part(), flat = (r0, r1, mat, y) => { const o = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72, 1, Math.PI / 2, Math.PI * 2), mat); o.rotation.x = -Math.PI / 2; o.position.y = y; clock.add(o); return o; };
  flat(1.12, 1.46, new THREE.MeshBasicMaterial({ color: 0x1f1414, transparent: true, opacity: 0.6, depthWrite: false }), 0.1);
  clock.arc = flat(1.18, 1.4, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0.12); clock.visible = false;
  g.visible = false; scene.add(g);
  return { clock, g, walls, mirrors, spikes, gems, col: '#f0e6e2', flash: 0, turn: 0, angle: 0, stab: 0, rise: 1, shown: '' };
})();
// How much of the Block is left, in time and in amount. Watching the values covers every card, potion and Super that gives Block.
const blockLeft = { up: false, time: 0, full: 1, amount: 0, max: 1, soon: false, thin: false };
function updateBlockLeft() {
  const l = blockLeft, up = P.ward > 0 && P.block > 0;
  if (!up) {
    if (l.up && P.block > 0) { num(P.x, 2.2, P.z, 'Block gone', '#f0e6e2'); ringFx(P.x, P.z, 1.8, shell.col, 0.35); sfx('blockend'); } // time is up; a broken Block has its own effect
    l.up = l.soon = l.thin = false; l.time = l.amount = 0; return;
  }
  if (P.ward > l.time) l.full = P.ward;
  if (P.block > l.amount) l.max = P.block;
  const soon = P.ward < BLOCK_SOON;
  if (soon && !l.soon) sfx('blocksoon');
  l.up = true; l.time = P.ward; l.amount = P.block; l.soon = soon; l.thin = Math.ceil(P.block) <= Math.ceil(l.max * BLOCK_THIN) && P.block < l.max;
}
function updateShell(dt, t) {
  updateBlockLeft();
  const up = P.ward > 0 && P.block > 0, m = P.wardMods, s = shell, b = hero.wardMesh;
  s.flash = Math.max(0, s.flash - dt * 4); s.turn = Math.max(0, s.turn - dt * 2.5); s.stab = Math.max(0, s.stab - dt * 5); s.rise = Math.min(1, s.rise + dt * 5);
  b.visible = up;
  if (up) { b.material.color.set(s.col); b.material.opacity = 0.16 + Math.sin(t * 10) * 0.04 + s.flash * 0.45 + (P.ward < 1 ? Math.sin(t * 30) * 0.1 : 0); b.scale.setScalar(1.1 + s.flash * 0.12); }
  const l = blockLeft, blink = l.soon && Math.sin((BLOCK_SOON - l.time) * 13) > 0; // about 2 blinks a second
  s.clock.visible = up && l.full < Infinity;
  if (s.clock.visible) { s.clock.arc.geometry.setDrawRange(0, 6 * Math.ceil(72 * clamp(l.time / l.full, 0, 1))); s.clock.arc.material.color.set(blink ? '#ff4a38' : s.col); }
  if (up && l.soon) { b.material.color.set(blink ? '#ff4a38' : s.col); b.material.opacity = blink ? 0.3 : 0.1; }
  s.g.visible = true; s.g.position.set(P.x, 0, P.z);
  s.walls.visible = !!P.fort && up;
  if (s.walls.visible) {
    const left = Math.ceil(4 * P.block / (P.fortMax || 1) - 1e-6);
    s.walls.children.forEach((w, i) => {
      const on = i < left;
      if (!on && w.visible && s.shown === 'fort') { emit(P.x + w.position.x, 0.6, P.z + w.position.z, { n: 18, color: '#8fb9ea', speed: 4, up: 4, life: 0.6, size: 0.35 }); sfx('wall'); }
      w.visible = on; w.position.y = -1.1 * (1 - s.rise);
    });
    s.shown = 'fort';
  } else s.shown = '';
  s.mirrors.visible = P.mirrorT > 0 && (P.mirrorT > 1 || Math.sin(t * 30) > -0.3); 
  if (s.mirrors.visible) { // they circle you and always show their face, so they stay readable on a small screen
    s.angle += dt * (1.5 + s.turn * 14);
    s.mirrors.children.forEach((c, i) => { const a = s.angle + i * Math.PI / 2, r = 1.45 + s.turn * 0.3; c.position.set(Math.sin(a) * r, 0.8, Math.cos(a) * r); c.quaternion.copy(camera.quaternion); c.scale.setScalar(1 + s.turn * 0.25); });
  }
  s.spikes.visible = up && !!m?.thorns; s.spikes.rotation.y += dt * 0.6; s.spikes.scale.setScalar(1 + s.stab * 0.7);
  s.gems.visible = up && !!m?.shell; s.gems.rotation.y -= dt * 2.2;
}
// Your Block takes a hit: the side facing the attacker lights up.
function shellHit(soak) {
  const e = attacker(), dx = e ? e.x - P.x : P.fx, dz = e ? e.z - P.z : P.fz, d = Math.hypot(dx, dz) || 1, x = P.x + dx / d * 0.9, z = P.z + dz / d * 0.9;
  shell.flash = 1; sfx('block'); shake(0.1, 0.12);
  sprite('glow', x, 1, z, 2.2, { color: shell.col, grow: 0.4, life: 0.22, alpha: 0.9 });
  emit(x, 0.9, z, { n: 14, color: shell.col, speed: 5, up: 2, life: 0.35, size: 0.28 });
  num(P.x, 2, P.z, `Blocked ${soak}`, shell.col, 22);
}
const shards = (col, speed = 5) => emit(P.x, 0.9, P.z, { n: 34, color: col, speed, up: 4, life: 0.65, size: 0.4, spread: 0.6 });
function domeFx(r, col, life = 0.4) {
  const m = new THREE.Mesh(G.sph, add(col, 0.45)); m.position.set(P.x, 0.3, P.z);
  addFx(m, life, (o, k) => { o.scale.setScalar(r * (0.2 + 0.8 * (1 - (1 - k) ** 3))); o.material.opacity = 0.45 * (1 - k); });
}
function repulseWave(dmg) {
  const [cx, cz] = [P.x, P.z];
  sfx('gust'); shake(0.3, 0.25); domeFx(5, '#3d97f0'); ringFx(cx, cz, 5, '#3d97f0', 0.5); setTimeout(() => { if (state === 'room') ringFx(cx, cz, 5, '#cfe6ff', 0.4); }, 90);
  shots = shots.filter(b => {
    const dx = b.x - cx, dz = b.z - cz, d = Math.hypot(dx, dz) || 1; if (d > 5) return true;
    scene.remove(b.mesh); sprite('arc', b.x + dx / d, 0.8, b.z + dz / d, 1.4, { flat: true, rot: Math.atan2(dz, dx), color: FX_LOOK.arcane.tint, life: 0.3 }); emit(b.x, 0.8, b.z, { n: 6, color: '#ff9989', speed: 4, life: 0.3, size: 0.2 }); return false;
  });
  for (const e of within(cx, cz, 5)) { const dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz) || 1; hurtEnemy(e, dmg, '#3d97f0', dx / d * 26, dz / d * 26); }
}

function spawnEnemy(type, x, z) {
  const def = ENEMIES[type]; ({ x, z } = freeSpot(x, z, def.r)); // never inside a pillar or crate
  const scale = 1 + run.floor * 0.11;
  const model = BOSS_MODELS[type] ? BOSS_MODELS[type]() : ROSTER_MODELS[type] ? ROSTER_MODELS[type]() : type === 'slime' ? makeSlime(run.floor >= 4 ? 0xfe7a68 : 0x00d6c7) : type === 'imp' ? makeImp() : type === 'wisp' ? makeWisp() : type === 'shield' ? makeKnight(true) : type === 'knight' ? makeKnight() : makeWitch();
  model.g.position.set(x, 0, z);
  scene.add(model.g);
  const hp = Math.round(def.hp * (def.boss ? bossHp() : type === 'shade' ? 1 : scale));
  const e = { type, def, model, x, z, vx: 0, vz: 0, hp, maxHp: hp, r: def.r, t: rand(0, 2), cd: rand(1, 2.2), state: 'move', st: 0, frozen: 0, slow: 0, flash: 0, dmg: Math.round(def.dmg * (def.boss ? 1 : 1 + run.floor * 0.04)), barY: { slime: 1.2, imp: 1.6, knight: 2.4, witch: 0, wisp: 2.5, shield: 1.8 }[type], face: 0, slowT: 0, burn: 0, burnTick: 0 };
  if (def.barY != null) e.barY = def.barY;
  if (room?.kind !== 'boss' && TURN_REACH[type] && e.dmg) e.dmg += VOLLEY.dmg; // fewer attacks, so each one hurts more
  if (fierce() && !def.elite) { // normal fights only: bosses, elites and Keepers keep their numbers
    e.hp = e.maxHp = Math.round(hp * fierceNow(FIERCE.hp) + 0.2);
    if (e.dmg) e.dmg += Math.round(fierceNow(FIERCE.dmg));
  }
  rosterInit(e);
  enemies.push(e);
  emit(x, 0.5, z, { n: 18, color: '#d60d00', speed: 4, life: 0.5 });
  return e;
}
function telegraphSpawn(list) {
  list.forEach(type => {
    let x, z, tries = 0;
    do { x = rand(-RW / 2 + 1.5, RW / 2 - 1.5); z = rand(-RH / 2 + 2, 2); tries++; }
    while (tries < 30 && (Math.hypot(x - P.x, z - P.z) < 5 || room.obs.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1)));
    ringFx(x, z, 1, '#d60d00', 0.8, 0.08, 1);
    discFx(x, z, 0.9, '#a32921', 0.8, 0.4);
    pending.push({ t: 0.8, type, x, z });
  });
}
let pending = [];

function encounter(kind, row) {
  if (kind === 'boss') return [[bossId()]];
  if (kind === 'mini') return keeperWaves(row);
  if (kind === 'elite') return rosterElite(depth(row));
  if (row === 0) return run.tutorial ? [['slime', 'slime'], ['slime', 'slime', 'imp']] : [['slime', 'slime', 'slime'], ['slime', 'imp']];
  // the longer way stays brisk: every third fight or so is a quick one, a single bigger wave
  const waves = rosterWaves(depth(row)); if (Math.random() > 0.35 || run.test) return waves;
  return [[...waves[0], waves[1][0]]];
}

// The free spot nearest to (x, z) for something of radius r: not inside a pillar or crate, not in a wall.
// Rings search outward, starting on the side facing the hero, so it stays on the side they can walk to.
function freeSpot(x, z, r) {
  const ok = (px, pz) => Math.abs(px) < RW / 2 - r - 0.3 && Math.abs(pz) < RH / 2 - r - 0.3 && room.obs.every(b => Math.hypot(px - b.x, pz - b.z) > b.r + r + 0.25);
  if (ok(x, z)) return { x, z };
  const a0 = Math.atan2(P.z - z, P.x - x);
  for (let d = 0.5; d < 12; d += 0.5) for (let k = 0; k < 24; k++) {
    const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 12, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (ok(px, pz)) return { x: px, z: pz };
  }
  return { x, z };
}
function collide(o, r) {
  o.x = clamp(o.x, -RW / 2 + r, RW / 2 - r);
  const doorGap = room && room.doorOpen && Math.abs(o.x) < 1.6;
  o.z = clamp(o.z, -RH / 2 + r - (doorGap ? 3 : 0), RH / 2 - r);
  for (const b of room.obs) {
    const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), m = b.r + r;
    if (d < m && d > 0.0001) { o.x = b.x + dx / d * m; o.z = b.z + dz / d * m; }
  }
}

function nearestEnemy(x, z, max = 99, exclude) {
  let best = null, bd = max;
  for (const e of enemies) { if (e.dead || exclude?.has(e)) continue; const d = Math.hypot(e.x - x, e.z - z) - e.r; if (d < bd) { bd = d; best = e; } }
  return best;
}

// ---------- damage ----------
function num(x, y, z, text, color = '#fff', big = false, life = 0.8) { // big: true, or the size in px
  const el = document.createElement('div');
  el.className = 'num'; el.textContent = text; el.style.color = color; if (big) el.style.fontSize = `${big === true ? 26 : big}px`;
  $('nums').appendChild(el);
  floaters.push({ el, p: new THREE.Vector3(x + rand(-0.3, 0.3), y, z), t: 0, life });
}
const floaters = [], vtmp = new THREE.Vector3();
function updateFloaters(dt) {
  const w = innerWidth, h = innerHeight;
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.t += dt; f.p.y += dt * 1.6 * 0.8 / f.life;
    if (f.t > f.life) { f.el.remove(); floaters.splice(i, 1); continue; }
    vtmp.copy(f.p).project(camera);
    f.el.style.transform = `translate(${(vtmp.x * 0.5 + 0.5) * w}px,${(-vtmp.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - f.t) * 3})`;
    f.el.style.left = '0'; f.el.style.top = '0'; f.el.style.opacity = String(1 - Math.max(0, f.t - f.life + 0.3) / 0.3);
  }
}
function hurtEnemy(e, dmg, color = '#fff', kx = 0, kz = 0, tag = '') {
  if (e.dead) return false;
  if (tag === 'melee') {
    if (e.def.noMelee) { num(e.x, 2.4, e.z, 'Out of reach', '#a2f6ec'); return false; }
    if (e.def.shield) {
      const ax = P.x - e.x, az = P.z - e.z, d = Math.hypot(ax, az) || 1;
      if ((Math.sin(e.face) * ax + Math.cos(e.face) * az) / d > 0.3) { num(e.x, 2, e.z, 'Blocked', '#7fb9fd'); emit(e.x + ax / d * 0.6, 0.9, e.z + az / d * 0.6, { n: 8, color: '#ddd3d0', speed: 3, life: 0.25, size: 0.2 }); return false; }
    }
  }
  if (hitTok) { hitAgain(e, dmg, color, tag); jumpOn(e, dmg, tag); }
  const pre = rosterPreHurt(e, dmg, color, tag); if (pre === false) return false; dmg = pre;
  const spellZap = tag === 'zap!'; if (spellZap) tag = 'zap';
  if (tag === 'zap' && linked('chillshock') && (e.frozen > 0 || e.slowT > 0)) dmg *= 2;
  if (tag === 'fire' && linked('kindling') && e.burn > 0) dmg *= 1.5;
  if (e.frozen > 0 && has('frostheart')) dmg *= 2;
  if (e.shock && dmg > 0) { e.shock = false; dmg *= 1.5; }
  if (e.open > 0 && e.type !== 'colossus' && tag !== 'reflect') dmg *= OPEN_DMG;
  if (BOSS_HURT[e.type]) { dmg = BOSS_HURT[e.type](e, dmg, tag); if (dmg <= 0) return true; }
  // Hearts are whole numbers. What rounding adds or drops carries over to this enemy's next hit,
  // so weak or half-power hits still add up to exactly the right total.
  const exact = dmg + (e.carry || 0);
  dmg = Math.max(0, Math.round(exact)); e.carry = exact - dmg;
  if (spellZap && e.bigLeft > 0 && e.type === 'knight') { e.bigLeft = 0; e.bigCd = rand(5, 7); num(e.x, 2.8, e.z, 'Interrupted!', '#d9fffa', true); e.frozen = Math.max(e.frozen, 0.8); }
  e.hp -= dmg; e.flash = 0.1; superGain(Math.min(dmg, e.hp + dmg) * 0.8);
  if (!e.def.boss) { e.vx += kx * (e.def.elite ? 0.3 : 1); e.vz += kz * (e.def.elite ? 0.3 : 1); }
  if (dmg && tag === 'break') { num(e.x, 1.8, e.z, `-${dmg}`, '#a5f7ee', 40, 1.2); badgeHit(e); }
  else if (dmg) { num(e.x, 1.6, e.z, `-${dmg}`, color, tag === 'burn' ? Math.min(36, 20 + heatLv() * 4) : dmg >= 6); badgeHit(e); }
  emit(e.x, 0.6, e.z, { n: 6, color, speed: 3, life: 0.35, size: 0.25 });
  if (tag !== 'melee' && tag !== 'blast' && dmg < 9999) hitSprite(e, hitElement(color), color, dmg);
  if (e.hp <= 0 && e.type === 'dummy') e.hp = e.maxHp; // a practice target fills up again
  if (e.hp <= 0) killEnemy(e);
  if (!e.dead) rosterPostHurt(e, tag);
  return true;
}
function killEnemy(e) {
  e.dead = true; run.kills++;
  scene.remove(e.model.g);
  emit(e.x, 0.5, e.z, { n: 24, color: e.type === 'slime' ? '#5fe8dc' : e.type === 'imp' ? '#fe6f5b' : '#f2a59c', speed: 5, life: 0.6 });
  ringFx(e.x, e.z, 1.6, '#ffffff', 0.35);
  sfx('die');
  const gold = e.def.gold + randi(0, 2);
  if (gold) { run.gold += gold; num(e.x, 2, e.z, `+${gold}g`, '#f2a59c'); }
  if (e.def.boss) { shake(0.6, 0.8); const r = room; setTimeout(() => { if (room === r) victory(); }, 1400); }
  rosterOnKill(e);
}
function hurtPlayer(d, big = false) {
  if (state !== 'room' || (P.inv > 0 && !big)) return false;
  if (P.overT > 0) d = Math.round(d * 1.25);
  if (P.mirrorT > 0) { mirrorBack(d, P.x, P.z, big); P.inv = Math.max(P.inv, 0.75); return false; }
  if (P.ward > 0 && P.block > 0) {
    const soak = Math.min(Math.ceil(P.block), d); P.block = Math.max(0, P.block - soak); d -= soak;
    onBlockHit(soak);
    shellHit(soak);
    if (P.block <= 0) { P.ward = 0; ringFx(P.x, P.z, 2.4, shell.col, 0.4); shards(shell.col); sfx('shatter'); }
    P.inv = Math.max(P.inv, 0.75); // same grace period as an HP hit, so block isn't stripped by hits in a row
    if (d <= 0) { hud(); return false; }
  }
  if (run.test?.safe) { P.inv = 0.75; num(P.x, 1.8, P.z, `(${d})`, '#d0c6c3'); sfx('hurt'); return true; } // test mode: shows the hit, takes nothing
  run.hp -= d; P.inv = 0.75; superGain(d * 3);
  num(P.x, 1.8, P.z, `-${d}`, '#ff4a38', true);
  sfx('hurt'); shake(0.25, 0.25);
  $('hurt').style.opacity = 1; setTimeout(() => $('hurt').style.opacity = 0, 160);
  if (run.hp <= 0) {
    const fi = (run.potions || []).indexOf('fairy');
    if (fi >= 0) {
      run.potions.splice(fi, 1); potionUi(); run.hp = Math.round(run.maxHp * 0.3); P.inv = 2;
      banner('Fairy in a Bottle!', 'You revive with 30% HP'); emit(P.x, 0.5, P.z, { n: 50, color: '#ffbdb2', speed: 6, up: 6, life: 1 }); ringFx(P.x, P.z, 5, '#ffbdb2', 0.6);
    } else if (has('phoenix') && !run.phoenixUsed) {
      run.phoenixUsed = true; run.hp = Math.round(run.maxHp / 2); P.inv = 2;
      banner('Phoenix Feather!', 'You rise again'); emit(P.x, 0.5, P.z, { n: 50, color: '#f9afa2', speed: 6, up: 6, life: 1 }); ringFx(P.x, P.z, 5, '#f9afa2', 0.6);
    } else { run.hp = 0; gameOver(); }
  }
  if (has('hourglass') && !P.hourglass && run.hp > 0 && run.hp < run.maxHp * LOW_HP) {
    P.hourglass = true; P.chrono = Math.max(P.chrono, 4); sfx('ice');
    padMsg('Cracked Hourglass', 'Enemies slow down for 4 s', '#b0d3fe'); ringFx(P.x, P.z, 6, '#b0d3fe', 0.7);
  }
  hud();
  return true;
}
// Heals in whole HP; fractions are saved up. Returns the HP actually added now.
function healPlayer(v) {
  P.healAcc = (P.healAcc || 0) + v;
  const n = Math.floor(P.healAcc + 1e-6); P.healAcc -= n;
  const was = run.hp; run.hp = Math.min(run.maxHp, run.hp + n);
  return run.hp - was;
}
// MP trickles in as fractions, but only whole gems can be spent.
function wholeMp() { return Math.floor(run.mp + 1e-6); }
function gainMp(v) { run.mp = Math.min(run.maxMp, run.mp + v); hud(); }

// =====================================================================
// Spells
// =====================================================================
function doSlash(dx, dz) {
  const s = stats('slash');
  if (P.slashCd > 0) return;
  P.slashCd = s.cd; learned('slash');
  if (has('whetstone') && (P.whet = !P.whet) === false) s.dmg *= 2;
  P.fx = dx; P.fz = dz; P.slashTurn = SLASH_TURN; P.slashT = 1; sfx('slash');
  const ang = Math.atan2(-dz, dx);
  const m = new THREE.Mesh(new THREE.RingGeometry(0.9, s.range, 24, 1, -s.arc / 2, s.arc), add(0xc1f9f1, 0.85));
  m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, ang, 0); m.position.set(P.x, 0.55, P.z);
  addFx(m, 0.22, (o, k) => { o.position.set(P.x, 0.55, P.z); o.material.opacity = 0.85 * (1 - k); o.scale.setScalar(0.85 + k * 0.2); });
  let hits = 0, open = 0;
  for (const e of enemies) {
    if (e.dead) continue;
    const ex = e.x - P.x, ez = e.z - P.z, d = Math.hypot(ex, ez);
    if (d - e.r > s.range) continue;
    const a = Math.acos(clamp((ex * dx + ez * dz) / (d || 1), -1, 1));
    if (a > s.arc / 2 + 0.25 && d > e.r + 0.6) continue;
    if (hurtEnemy(e, s.dmg, '#ffffff', dx * 7, dz * 7, 'melee')) { hits++; if (e.open > 0) open = OPEN_MP; }
  }
  if (linked('conductor')) for (const a of allies) if (a.kind === 'rod') rodZap(a, true);
  if (hits) {
    sfx('hit'); shake(0.08, 0.1);
    if (open) num(P.x, 2.4, P.z, `+${Math.min(hits, 3) + open} MP`, '#7db9f5', true);
    gainMp(Math.min(hits, 3) + open + (has('chalice') && (P.chal = !P.chal) === false ? 1 : 0));
    if (has('fang')) healPlayer(hits / 4);
    emit(P.x + dx * 1.5, 0.6, P.z + dz * 1.5, { n: 10, color: '#ffb3aa', speed: 4, life: 0.4, size: 0.3 });
  }
}

let lastCast = null, lastBlink = null;
function fireMesh(scale) {
  const mesh = new THREE.Group();
  mesh.add(new THREE.Mesh(G.sphLo, new THREE.MeshBasicMaterial({ color: 0xfed9d2 })));
  const outer = new THREE.Mesh(G.sphLo, add(0xfe6a33, 0.6)); outer.scale.setScalar(1.7); mesh.add(outer);
  mesh.scale.setScalar(scale);
  return mesh;
}
function launchFire(dx, dz, s, target, o = {}) {
  const sx = (o.x ?? P.x) + dx * 0.8, sz = (o.z ?? P.z) + dz * 0.8;
  const mesh = fireMesh(o.scale || 0.28); mesh.position.set(sx, 1, sz); mesh.visible = false; scene.add(mesh);
  const b = { kind: 'fire', mesh, x: sx, z: sz, vx: dx * s.speed, vz: dz * s.speed, target, off: target ? (p => p ? { x: p.x - target.x, z: p.z - target.z } : { x: 0, z: 0 })(aimPoint(target, sx - dx * 0.8, sz - dz * 0.8)) : null, life: 2, s, frost: o.frost, bounce: o.bounce || 0, burn: o.burn, tok: o.tok || hitTok, hitSet: o.hitSet || new Set() };
  bolts.push(b);
  const l = lookOf(o.frost ? 'ice' : 'fire');
  sprite(l.fly, sx, 1, sz, 1 + (o.scale || 0.28) * 4, { flat: true, color: l.tint, hold: q => { q.x = b.x; q.z = b.z; q.rot = Math.atan2(b.vz, b.vx); return bolts.includes(b); } });
}
function explodeFire(x, z, s, hit, o = {}) {
  sfx('boom'); shake(0.12, 0.12);
  sprite('fireHit', x, 0.9, z, s.splash * 1.9, { color: o.frost ? FX_LOOK.ice.tint : FX_LOOK.fire.tint, grow: 0.35, life: 0.32, alpha: 0.85, rot: rand(0, 6.28) });
  ringFx(x, z, s.splash, o.frost ? '#00d6c7' : '#f26419', 0.35);
  emit(x, 0.8, z, { n: 30, color: '#f26419', speed: 5, up: 3, life: 0.5, size: 0.4 });
  if (o.frost) emit(x, 0.8, z, { n: 20, color: '#dbf2ef', speed: 5, up: 2, life: 0.5 });
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1;
    if (d < s.splash + e.r && (e === hit || aimPoint(e, x, z))) { // a pillar shields whoever is behind it
      asCast(o.tok, () => hurtEnemy(e, e === hit ? s.dmg : s.dmg * 0.6, '#f26419', dx / d * 6, dz / d * 6, 'fire'));
      if (o.frost) { e.frozen = Math.max(e.frozen, e.def.boss ? 0.6 : 1.5); crack(e); }
      if (o.burn) ignite(e, typeof o.burn === 'number' ? o.burn : 3, o.tok);
    }
  }
}
// Returns how many enemies' ice it made Break.
function novaAt(x, z, radius, dmg, freeze) {
  let broke = 0;
  sfx('ice');
  ringFx(x, z, radius, '#00d6c7', 0.5); discFx(x, z, radius, '#4cdacd', 0.45, 0.3);
  sprite('iceHit', x, 0.15, z, radius * 2, { flat: true, color: FX_LOOK.ice.tint, grow: 0.2, life: 0.45, alpha: 0.28 });
  emit(x, 0.3, z, { n: 40, color: '#dbf2ef', speed: radius * 2.6, up: 1, life: 0.5, grav: 0, drag: 3 });
  for (const e of enemies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < radius + e.r) { hurtEnemy(e, dmg, '#00d6c7'); e.frozen = Math.max(e.frozen, e.def.boss ? freeze * 0.4 : freeze); if (crack(e)) broke++; }
  return broke;
}
function meteorAt(tx, tz, s, delay) {
  const tok = castTok;
  discFx(tx, tz, s.radius, '#fe4d3b', delay / 1000 + 0.05, 0.25); ringFx(tx, tz, s.radius, '#fe4d3b', delay / 1000 + 0.05, 0.08, 1);
  const rock = new THREE.Group();
  const core = M(G.oct, toon(0x5b2826, { emissive: 0xfe3a28, emissiveIntensity: 0.6 }), 0, 0, 0, 0.05); rock.add(core);
  const glowM = new THREE.Mesh(G.sphLo, add(0xfe794a, 0.5)); glowM.scale.setScalar(1.6); rock.add(glowM);
  rock.scale.setScalar(0.9);
  addFx(rock, delay / 1000, (o, k) => { o.position.set(tx + 5 * (1 - k), 16 * (1 - k) + 0.5, tz - 6 * (1 - k)); o.rotation.x += 0.2; emit(o.position.x, o.position.y, o.position.z, { n: 3, color: '#f26419', speed: 1, life: 0.4, size: 0.6, grav: 0 }); });
  castLater(() => {
    sfx('boom'); shake(0.5, 0.45);
    ringFx(tx, tz, s.radius * 1.2, '#ffaf94', 0.6); discFx(tx, tz, s.radius, '#fe6a33', 0.4, 0.5);
    sprite('fireHit', tx, 0.3, tz, s.radius * 2.3, { flat: true, color: FX_LOOK.fire.tint, grow: 0.4, life: 0.5, rot: rand(0, 6.28) });
    emit(tx, 0.5, tz, { n: 80, color: '#f26419', speed: 9, up: 6, life: 0.9, size: 0.5 });
    emit(tx, 0.5, tz, { n: 30, color: '#fed9d2', speed: 5, up: 8, life: 0.7, size: 0.4 });
    for (const e of enemies) if (!e.dead) { const dx = e.x - tx, dz = e.z - tz, d = Math.hypot(dx, dz) || 1; if (d < s.radius + e.r) { hurtEnemy(e, s.dmg, '#ff794a', dx / d * 10, dz / d * 10, 'fire'); ignite(e, 4, tok); } }
  }, delay);
}
function summon(name, s, pk) {
  const mine = allies.filter(a => a.summon);
  if (mine.length >= MAX_SUMMONS) { const old = mine[0]; removeAlly(old); }
  const x = P.x + P.fx * 1.2, z = P.z + P.fz * 1.2;
  let a;
  if (name === 'fox') {
    const model = makeFox(); const big = pk === 'drain>fox';
    if (big) model.g.scale.setScalar(1.5);
    a = { kind: 'fox', model, x: P.x - 1, z: P.z, cd: 0.5, state: 'follow', s: { ...s, dmg: s.dmg * (big ? 2 : 1) } };
  } else if (name === 'blades') {
    const g = new THREE.Group(), list = [];
    for (let i = 0; i < s.n; i++) { const b = makeSummon('blade'); g.add(b.g); list.push(b.g); }
    a = { kind: 'blades', model: { g }, list, x: P.x, z: P.z, s, hitT: new Map() };
  } else {
    const model = makeSummon(name);
    a = { kind: name, model, x, z, cd: 0.4, s };
  }
  Object.assign(a, { summon: true, t: 0, life: s.time });
  a.model.g.position.set(a.x, 0, a.z);
  scene.add(a.model.g); allies.push(a);
  emit(a.x, 0.5, a.z, { n: 26, color: SPELLS[name].color, speed: 3, up: 3, life: 0.6 });
  ringFx(a.x, a.z, 1.2, SPELLS[name].color, 0.4);
}
function removeAlly(a) {
  scene.remove(a.model.g);
  emit(a.x, 0.6, a.z, { n: 16, color: '#ffffff', speed: 2, life: 0.4 });
  allies.splice(allies.indexOf(a), 1);
}
function rodZap(a, free) {
  const foe = nearestSeen(a.x, a.z, a.s.range);
  if (!foe) return;
  const top = new THREE.Vector3(a.x, 1.9, a.z), to = new THREE.Vector3(foe.x, 0.8, foe.z);
  boltFx(jagged(top, to, 5, 0.3), '#d9fffa', 0.06, 0.2);
  hurtEnemy(foe, a.s.dmg, '#d9fffa', 0, 0, 'zap');
  if (rune('rod') === 'arc') { const f2 = nearestEnemy(foe.x, foe.z, 4, new Set([foe])); if (f2) { boltFx(jagged(to, new THREE.Vector3(f2.x, 0.8, f2.z), 4, 0.3), '#d9fffa', 0.05, 0.2); hurtEnemy(f2, a.s.dmg * 0.7, '#d9fffa', 0, 0, 'zap'); } }
  if (!free) sfx('zap');
}
const GRADE_POWER = { rough: 0.5, good: 1, perfect: 1.5 };
// Casts a card once more without MP or a drawing: for circles. pow: share of its normal power.
function castAgain(name, lvl, pow, delay, word) {
  const again = !word.startsWith(SPELLS[name].name); // the same drawing again goes the same way; a torn card aims by itself
  const from = room, x = P.fx, z = P.fz;
  setTimeout(() => {
    if (state !== 'room' || room !== from) return;
    const was = [P.fx, P.fz, P.freeCast, drawMeta, lastCast];
    drawMeta = null; P.freeCast = 1; if (again) [P.fx, P.fz] = [x, z];
    cast(name, 'good', lvl, pow);
    [P.fx, P.fz, P.freeCast, drawMeta, lastCast] = was;
    num(P.x, 2.8, P.z, word, SPELLS[name].color, 26, 1); hud();
  }, delay);
}
// ---------- magic circles ----------
const circleOn = id => P.circles?.find(c => c.id === id);
const oneStroke = name => { const g = SPELLS[name].tier >= 0 && hasGlyph(name) && canonical(name); return !!g && g.length === 1; };
// The picture: two rings with ticks, and the circle's own sign three times between them and once in the middle.
const circleTex = {};
function circlePic(id) {
  if (circleTex[id]) return circleTex[id];
  const cv = document.createElement('canvas'), S = cv.width = cv.height = 512, g = cv.getContext('2d'), c = S / 2;
  g.strokeStyle = g.fillStyle = CIRCLES[id].color; g.lineCap = 'butt'; g.lineJoin = 'miter';
  g.shadowColor = CIRCLES[id].color; g.shadowBlur = 14;
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); };
  ring(238, 9); ring(172, 6);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = i % 2 ? 224 : 214; g.lineWidth = 5; g.beginPath(); g.moveTo(c + Math.cos(a) * 236, c + Math.sin(a) * 236); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); g.stroke(); }
  const sign = canonical(id).at(-1), mid = sign.reduce((m, p) => [m[0] + p[0] / sign.length, m[1] + p[1] / sign.length], [0, 0]), wide = Math.max(...sign.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
  const put = (x, y, size, turn, w) => { g.save(); g.translate(x, y); g.rotate(turn); g.lineWidth = w; g.beginPath(); sign.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - mid[0]) / wide * size, (p[1] - mid[1]) / wide * size)); g.stroke(); g.restore(); };
  put(c, c, id === 'strokecircle' ? 172 : 150, 0, 7);
  for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; g.save(); g.shadowBlur = 0; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(c + Math.cos(a) * 205, c + Math.sin(a) * 205, 30, 0, 7); g.fill(); g.restore(); put(c + Math.cos(a) * 205, c + Math.sin(a) * 205, 24, a + Math.PI / 2, 8); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return circleTex[id] = t;
}
function layCircle(id, s) {
  P.circles ||= [];
  const col = CIRCLES[id].color, old = circleOn(id);
  sfx('ward'); shake(0.35, 0.4); ringFx(P.x, P.z, 7, col, 0.7); discFx(P.x, P.z, 2.6, col, 0.6, 0.5);
  emit(P.x, 0.3, P.z, { n: 50, color: col, speed: 3, up: 7, life: 0.9, size: 0.4 });
  num(P.x, 3.4, P.z, `${CIRCLES[id].name}${old ? ` x${old.n + 1}` : ''}`, col, 32, 1.6);
  if (old) { old.n++; for (const k in s) old.s[k] = id === 'tearcircle' ? Math.max(old.s[k], s[k]) + (old.n > 2 ? 0.25 : 0) : old.s[k] + s[k]; old.t = 0; old.pulse = 1; return; } // a second copy makes the same circle stronger
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: circlePic(id), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 1; scene.add(mesh);
  P.circles.push({ id, n: 1, s: { ...s }, mesh, t: 0, pulse: 1 });
}
function clearCircles() { for (const c of P.circles || []) { scene.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh.material.dispose(); } P.circles = []; }
// They stay under your feet, one inside the other, and flash whenever their rule works.
function tickCircles(dt) {
  (P.circles || []).forEach((c, i) => {
    c.t += dt; c.pulse = Math.max(0, c.pulse - dt * 2);
    const land = 1 - Math.min(1, c.t / 0.35), size = (1.6 + i * 0.85) * (1 + land * 1.2 + c.pulse * 0.16);
    c.mesh.position.set(P.x, 0.07 + i * 0.01, P.z); c.mesh.scale.setScalar(size);
    c.mesh.rotation.z = c.t * (i % 2 ? -0.25 : 0.35) * c.n; c.mesh.material.opacity = (0.6 + c.pulse * 0.4) * (1 - land * 0.6);
  });
}
const circleFlash = c => { c.pulse = 1; };
// ---------- traits of Lightning, Arcane and Nature ----------
// They grow within one fight like Heat and Cracks, but work on the spells of every element.
// Lightning: each Lightning cast gives 1 Charge; every 3, any spell jumps once more to a nearby enemy (or back to a lone one).
// Arcane: every 4th cast is repeated for free; Arcane casts shorten that to every 3rd, then every 2nd.
// Nature: with a Nature card in your deck a sapling walks beside you from the start. It can't attack yet: every 2 Nature casts
// give it 1 attack. Then it attacks by itself with the element you cast last.
const JUMP_POW = 0.5, JUMP_RANGE = 7, BEAT_AT = [4, 9], TREE_STEP = 2, TREE_CD = 3.2;
const elsOf = name => { const sp = SPELLS[name]; return sp.pair ? sp.pair.split('+') : sp.el && sp.el !== 'neutral' ? [sp.el] : []; };
const jumps = () => Math.floor((P.charge || 0) / CHARGE_STEP);
const beatGap = () => 4 - BEAT_AT.filter(n => (P.arc || 0) >= n).length;
const treeDmg = () => Math.floor((P.tree?.n || 0) / TREE_STEP);
function traitCast(name) { // every cast, repeats too
  const els = elsOf(name);
  if (els.includes('lightning')) {
    const was = jumps(); P.charge = (P.charge || 0) + 1;
    emit(P.x, 0.6, P.z, { n: 10, color: '#d9fffa', speed: 4, up: 2, life: 0.35 });
    if (jumps() > was) { num(P.x, 3, P.z, was ? `${jumps()} jumps` : 'Spells jump!', '#d9fffa', 34, 1.4); sfx('zap'); ringFx(P.x, P.z, 2.6, '#d9fffa', 0.5); }
  }
  if (els.includes('nature')) growTree();
  if (P.tree) { const el = els.find(x => x !== 'nature') || els[0]; if (el && P.tree.el !== el) treeElement(el); }
}
// The first hit of a cast on anybody jumps on, half as strong, and takes the cast's Burn or Slow and Crack to the next enemy.
function jumpOn(e, dmg, tag) {
  const tok = hitTok, n = jumps(); if (!n || tok.jumped || !tok.el || !(dmg > 0) || ['melee', 'burn', 'break', 'reflect'].includes(tag)) return;
  tok.jumped = true;
  const hit = Math.max(1, dmg * JUMP_POW), from = room; let at = e;
  for (let i = 1; i <= n; i++) setTimeout(() => {
    if (state !== 'room' || room !== from) return;
    const to = nearestEnemy(at.x, at.z, JUMP_RANGE, new Set([at])) || (at.dead ? null : at); if (!to) return;
    const a = to === at ? new THREE.Vector3(at.x + rand(-1, 1), 3.2, at.z) : new THREE.Vector3(at.x, 0.9, at.z); // a lone enemy is hit again from above
    boltFx(jagged(a, new THREE.Vector3(to.x, 0.8, to.z), 5, 0.35), '#d9fffa', 0.16, 0.42); sfx('zap'); ringFx(to.x, to.z, 1.3 + to.r, '#d9fffa', 0.35);
    if (i === 1) num(to.x, 3, to.z, 'Jump!', '#d9fffa', 28, 1); orbFlash = 1;
    const other = to !== e; at = to;
    hurtEnemy(to, hit, '#d9fffa', 0, 0, 'zap');
    if (!other || to.dead) return;
    if (tok.el.includes('fire')) ignite(to, 2);
    if (tok.el.includes('ice')) { chill(to, 1.5); crack(to); }
  }, 130 * i);
}
// Counts the cards you cast yourself. The one that fills the ring is cast again.
function beatCast(name, lvl, twins) {
  if (elsOf(name).includes('arcane')) {
    const was = P.arc ? beatGap() : 0; P.arc = (P.arc || 0) + 1;
    if (was && beatGap() < was) { num(P.x, 3, P.z, `Every ${beatGap() === 2 ? '2nd' : '3rd'} spell repeats`, '#7db9f5', 30, 1.5); ringFx(P.x, P.z, 2.6, '#3d97f0', 0.5); sfx('ward'); }
  }
  if (!P.arc || NO_TEAR.includes(name)) return;
  P.beat = (P.beat || 0) + 1; if (P.beat < beatGap()) return;
  P.beat = 0; castAgain(name, lvl, 1, 320 * (twins + 1), 'Again!');
}
const TREE_COL = { nature: '#c4855f', fire: '#ff6e19', ice: '#22cfd6', lightning: '#d9fffa', arcane: '#3d97f0' };
// Its leaves are never brown: brown layers with eyes looked like something else. Blossom pink until another element colours them.
const LEAF_COL = { ...TREE_COL, nature: '#ffb3aa' };
const deckHas = el => !!run?.deck.some(c => elsOf(cBase(c)).includes(el));
function plantTree() {
  const g = new THREE.Group(), wood = toon(0x5d372a), leaf = toon(0xffb3aa, { emissive: 0xffb3aa, emissiveIntensity: 0.2 }), crown = new THREE.Group(), sprout = new THREE.Group();
  const limb = (to, x, y, len, w, lean) => { const l = M(G.cyl, wood, x, y, 0, 0.03); l.scale.set(w, len, w); l.rotation.z = lean; to.add(l); };
  limb(g, 0, 0.5, 1, 0.13, 0); limb(crown, -0.27, 1.15, 0.7, 0.08, 0.8); limb(crown, 0.27, 1.15, 0.7, 0.08, -0.8);
  for (const [x, y, z, k] of [[-0.6, 1.6, 0, 0.42], [0.6, 1.6, 0, 0.42], [0, 2, -0.05, 0.56], [0, 1.65, 0.3, 0.4]]) { const l = M(G.sphLo, leaf, x, y, z, 0.04); l.scale.set(k, k * 0.85, k); crown.add(l); } // round clumps on a forked trunk
  for (const sd of [-1, 1]) { const l = M(G.sphLo, leaf, sd * 0.34, 1.2, 0, 0.04); l.scale.set(0.38, 0.12, 0.2); l.rotation.z = sd * 0.55; sprout.add(l); } // two leaves on a stem: not grown yet
  g.add(crown, sprout, blob(0.9)); scene.add(g);
  P.tree = { n: 0, g, crown, sprout, leaf, x: P.x - 2.3, z: P.z - 1.2, cd: 1.2, t: 0, pop: 0, size: 0.7, face: 0, el: '' };
  Object.assign(P.tree, freeSpot(P.tree.x, P.tree.z, 0.4));
}
function growTree() {
  if (!P.tree) plantTree();
  const T = P.tree, was = treeDmg(); T.n++; T.pop = 1;
  emit(T.x, 0.8, T.z, { n: 18, color: LEAF_COL.nature, speed: 3, up: 4, life: 0.6 });
  if (treeDmg() > was) { num(T.x, 2.8, T.z, was ? 'Tree +1' : 'Tree attacks!', '#ffb3aa', 34, 1.4); ringFx(T.x, T.z, 2, LEAF_COL.nature, 0.5); sfx('ward'); if (!was) T.cd = 0.5; }
}
function treeElement(el) {
  const T = P.tree; T.el = el; T.leaf.color.set(LEAF_COL[el]); T.leaf.emissive?.set(LEAF_COL[el]); T.pop = Math.max(T.pop, 0.6);
  emit(T.x, 1.4, T.z, { n: 14, color: LEAF_COL[el], speed: 3, up: 2, life: 0.5 });
}
function tickTree(dt) {
  const T = P.tree; if (!T) return;
  T.t += dt; T.cd -= dt; T.pop = Math.max(0, T.pop - dt * 2.5);
  const side = P.fx > 0.3 ? -1 : P.fx < -0.3 ? 1 : T.x < P.x ? -1 : 1, dx = P.x + side * 2.3 - T.x, dz = P.z - 1.2 - T.z, d = Math.hypot(dx, dz), walk = d > 0.5;
  if (walk) { const v = Math.min(9, d * 3.2); T.x += dx / d * v * dt; T.z += dz / d * v * dt; }
  collide(T, 0.35);
  const foe = nearestSeen(T.x, T.z, 10);
  if (foe) T.face = Math.atan2(foe.x - T.x, foe.z - T.z);
  T.crown.visible = treeDmg() > 0; T.sprout.visible = !T.crown.visible;
  T.size += (0.82 + Math.min(T.n, 15) * 0.045 - T.size) * Math.min(1, dt * 6);
  T.g.position.set(T.x, walk ? Math.abs(Math.sin(T.t * 11)) * 0.16 : 0, T.z); T.g.rotation.y = T.face; T.g.rotation.z = walk ? Math.sin(T.t * 11) * 0.1 : 0;
  T.g.scale.setScalar(T.size * (1 + T.pop * 0.35)); T.crown.rotation.x = T.cd > TREE_CD - 0.25 ? 0.5 : Math.sin(T.t * 2) * 0.05;
  if (T.cd <= 0 && foe && treeDmg() > 0) { T.cd = TREE_CD; treeHit(foe); }
}
function treeHit(e) {
  const T = P.tree, el = T.el || 'nature', col = TREE_COL[el], dmg = treeDmg(), y = 1.35 * T.size;
  const shoot = () => { boltFx([new THREE.Vector3(T.x, y, T.z), new THREE.Vector3(e.x, 0.9, e.z)], col, 0.07, 0.25); if (el === 'lightning') sfx('zap'); else sfx(el === 'fire' ? 'fire' : el === 'ice' ? 'ice' : 'hit'); };
  const hit = d => asCast({ el: [el] }, () => hurtEnemy(e, d, col, 0, 0, el === 'fire' ? 'fire' : el === 'lightning' ? 'zap' : ''));
  emit(T.x, y, T.z, { n: 10, color: col, speed: 3, up: 1, life: 0.4 }); shoot(); hit(dmg);
  if (el === 'arcane') setTimeout(() => { if (state === 'room' && P.tree === T && !e.dead) { shoot(); hit(Math.max(1, dmg / 2)); } }, 220);
  if (el === 'lightning') { const o = nearestEnemy(e.x, e.z, JUMP_RANGE, new Set([e])); if (o) { boltFx(jagged(new THREE.Vector3(e.x, 0.9, e.z), new THREE.Vector3(o.x, 0.8, o.z), 5, 0.3), col, 0.06, 0.22); hurtEnemy(o, dmg, col, 0, 0, 'zap'); } }
  if (e.dead) return;
  if (el === 'fire') ignite(e, 3);
  if (el === 'ice') { chill(e, 1.5); crack(e); }
  if (el === 'nature') root(e, 0.8);
}
// Lightning you hold: one bolt circles you for every jump your spells make. They flash when a spell jumps.
const orbs = [], ORBS = 4; let orbFlash = 0, orbT = 0;
function tickOrbs(dt) {
  const n = state === 'room' ? Math.min(jumps(), ORBS) : 0; orbT += dt; orbFlash = Math.max(0, orbFlash - dt * 3);
  if (n && !orbs.length) {
    const sh = new THREE.Shape([[25, 1], [7, 22], [17, 23], [12, 39], [34, 15], [23, 15]].map(([x, y]) => new THREE.Vector2((x - 20) / 40, (20 - y) / 40)));
    const geo = new THREE.ShapeGeometry(sh), lit = new THREE.MeshBasicMaterial({ color: 0xd9fffa, side: THREE.DoubleSide }), dark = new THREE.MeshBasicMaterial({ color: 0x1f4643, side: THREE.DoubleSide });
    for (let i = 0; i < ORBS; i++) { const g = new THREE.Group(), back = new THREE.Mesh(geo, dark), front = new THREE.Mesh(geo, lit); back.scale.setScalar(1.35); back.position.z = -0.02; g.add(back, front); scene.add(g); orbs.push(g); }
  }
  orbs.forEach((o, i) => {
    o.visible = i < n; if (i >= n) return;
    const a = orbT * 2.4 + i / n * Math.PI * 2; o.position.set(P.x + Math.sin(a) * 1.05, 1.75, P.z + Math.cos(a) * 1.05); o.quaternion.copy(camera.quaternion); o.scale.setScalar(0.85 + orbFlash * 0.5);
    if (Math.random() < 0.12) emit(o.position.x, 1.7, o.position.z, { n: 1, color: '#d9fffa', speed: 1.5, up: 0.5, life: 0.25, size: 0.2 });
  });
}
function clearTraits() { if (P.tree) scene.remove(P.tree.g); P.tree = null; P.arc = P.beat = 0; for (const o of orbs) o.visible = false; orbFlash = 0; }
// Tearing Circle: these cards only make sense when you play them yourself.
const NO_TEAR = [...ONCE, 'hex', 'shuffle', 'quick', 'blink'];
// It counts the cards that tear; the one that fills the ring by the hero is cast. A 2nd copy of the circle makes that
// every 2nd card, more copies add 25% power.
const tearGap = c => Math.max(2, TEAR_EVERY + 1 - c.n);
function tearCasts(worn) {
  const c = circleOn('tearcircle'); if (!c) return;
  let k = 0;
  for (const w of worn) {
    if (NO_TEAR.includes(w.name)) continue;
    c.tears = (c.tears || 0) + 1; if (c.tears < tearGap(c)) continue;
    c.tears = 0; const at = 380 + k++ * 260;
    setTimeout(() => circleFlash(c), at); castAgain(w.name, w.up ? 2 : 1, c.s.pow, at, `${SPELLS[w.name].name}!`);
  }
}
// One-Line Circle: the first hit of a cast on each enemy lands a second time. hitTok: the cast whose damage is landing now.
let hitTok = null;
const asCast = (tok, fn) => { const was = hitTok; hitTok = tok; try { return fn(); } finally { hitTok = was; } };
// A part of a cast that lands later still counts as that cast.
function castLater(fn, ms) {
  const tok = castTok, from = room;
  setTimeout(() => { if (state !== 'room' || room !== from) return; const was = castTok; castTok = tok; try { asCast(tok, fn); } finally { castTok = was; } }, ms);
}
function hitAgain(e, dmg, color, tag) {
  const tok = hitTok; if (!tok?.again || !(dmg > 0) || tok.again.has(e)) return;
  tok.again.add(e); const c = circleOn('strokecircle'); if (!c) return;
  for (let i = 1; i <= c.n; i++) setTimeout(() => { if (state !== 'room' || e.dead) return; circleFlash(c); emit(e.x, 1, e.z, { n: 8, color: CIRCLES.strokecircle.color, speed: 4, life: 0.3 }); hurtEnemy(e, dmg + (c.s.dmg || 0), color, 0, 0, tag); }, 170 * i);
}
function cast(name, grade = 'good', lvl, again = 0) { // again: the power of a repeat by a circle, 0 for a normal cast
  const sp = SPELLS[name];
  const mod = drawMod(name); lastMod = mod;
  let cost = sp.cost && Math.max(1, Math.round(sp.cost * mod.cost));
  if (mod.note && cost !== sp.cost) mod.note += `, ${cost} MP`;
  if (has('echo') && Math.random() < 0.25) { cost = 0; num(P.x, 2.4, P.z, 'Echo!', '#3d97f0'); }
  if (P.freeCast > 0) cost = 0;
  if (wholeMp() < cost) { padMsg('Not enough MP', 'MP refills over time, faster when you slash enemies', '#f3e2d3'); sfx('fail'); return false; }
  run.mp = run.test?.mp ? run.maxMp : Math.max(0, run.mp - cost); P.castT = 1; sfx('cast'); hud();
  castTok = { el: elsOf(name) }; if (circleOn('strokecircle') && oneStroke(name)) castTok.again = new Set();
  const s = { ...stats(name, lvl || 1) };
  const twoColors = has('twocolor') && !again && castTok.el.length > 0 && P.lastEl && castTok.el.some(x => !P.lastEl.includes(x));
  if (!again && castTok.el.length) P.lastEl = castTok.el; // Magic Bolt and Guard have no element and change nothing
  const power = again || (GRADE_POWER[grade] || 1) * mod.pow;
  if (s.dmg) s.dmg *= power;
  shapeStats(s, mod, sp);
  if (sp.el === 'ice') for (const k of ['freeze', 'time', 'root']) if (s[k]) s[k] *= mod.pow;
  if (mod.note) setTimeout(() => num(P.x, 3.2, P.z, mod.note, sp.color), 80);
  if (s.dmg && !sp.support) {
    if (P.empower > 0 && !again) { s.dmg *= 1.6; P.empower--; num(P.x, 2.6, P.z, 'Empowered!', '#ffae93'); }
    if (P.overT > 0) s.dmg *= 2;
    if (!again && twoColors) { s.dmg += 1; num(P.x, 2.9, P.z, 'Two colors +1', '#f2a59c'); }
  }
  if (P.lastDrop && !again && (s.dmg || name === 'slam')) { if (s.dmg) s.dmg *= 2; else s.mul *= 2; num(P.x, 3.3, P.z, 'Last Drop x2', '#ffd9d0', true); }
  if (grade === 'perfect') { shake(0.15, 0.15); emit(P.x, 1.5, P.z, { n: 24, color: '#f2a59c', speed: 5, up: 4, life: 0.6 }); }
  const now = performance.now() / 1000;
  const { prime, pk } = primeNow(name);
  const lastPrimer = lastCast?.name;
  lastCast = { name, t: now };
  if (room?.kind === 'boss' && (name === 'ward' || ECARDS[name]?.base === 'square')) P.guardPay = true;
  if (prime) discoverCombo(PRIMES['gravity>*'] === prime ? 'gravity>*' : `${lastPrimer}>${name}`);
  if (prime) { const recipe = `${SPELLS[lastPrimer].name} + ${sp.name} = ${prime.name}`; setTimeout(() => padMsg(recipe, prime.desc, '#f2a59c'), 30); num(P.x, 2.8, P.z, prime.name, '#f2a59c', true); emit(P.x, 2, P.z, { n: 20, color: '#f2a59c', speed: 3, up: 3, life: 0.6 }); }
  const plan = spellPlan(name, s, mod, pk), target = plan.target, [tdx, tdz] = aimDir(target);
  ringFx(P.x, P.z, 1.6, sp.color, 0.4); castSprite(sp.el || hitElement(sp.color), sp.color);
  emit(P.x, 1.6, P.z, { n: 14, color: sp.color, speed: 2, life: 0.5 });
  const hitWas = hitTok; hitTok = castTok;
  if (name === 'fireball') {
    sfx('fire');
    const r = rune('fireball'), frost = pk === 'frost>fireball';
    const fs = { ...s };
    if (r === 'big') { fs.dmg *= 1.6; fs.splash *= 2; fs.speed = 7; }
    if (pk === 'ward>fireball') {
      const model = { g: fireMesh(0.4) }; scene.add(model.g);
      allies.push({ kind: 'orbfire', model, x: P.x, z: P.z, t: 0, life: 4, s: fs, frost, ang: 0 });
    } else if (r === 'split') {
      for (const off of [-0.35, 0, 0.35]) {
        const a = Math.atan2(tdz, tdx) + off;
        launchFire(Math.cos(a), Math.sin(a), { ...fs, dmg: fs.dmg * 0.6, splash: fs.splash * 0.7 }, off ? null : target, { frost, scale: 0.2 });
      }
    } else launchFire(tdx, tdz, fs, target, { frost, bounce: r === 'bounce' ? 2 : 0, scale: r === 'big' ? 0.55 : 0.28 });
  }
  if (SUMMONS.includes(name)) summon(name, s, pk);
  if (name === 'lightning') {
    sfx('zap');
    let from = new THREE.Vector3(P.x, 1.6, P.z);
    if (!target) missBolt('#d9fffa', 9);
    const r = rune('lightning');
    let dmg = s.dmg * (r === 'fork' ? 0.8 : 1);
    chainFrom(target, s.chains + (r === 'fork' ? 3 : 0), s.range).forEach((cur, i) => {
      const to = new THREE.Vector3(cur.x, 0.8, cur.z);
      boltFx(jagged(from, to), '#d9fffa');
      hurtEnemy(cur, dmg * (i === 0 && r === 'overload' ? 3 : 1), '#d9fffa', 0, 0, 'zap!');
      if (pk === 'fireball>lightning') ignite(cur, 3, castTok);
      emit(cur.x, 0.8, cur.z, { n: 10, color: '#d9fffa', speed: 5, life: 0.3 });
      from = to; dmg *= 0.9;
    });
  }
  if (name === 'frost') {
    sfx('ice');
    ringFx(P.x, P.z, s.radius, '#00d6c7', 0.5); discFx(P.x, P.z, s.radius, '#4cdacd', 0.45, 0.3);
    emit(P.x, 0.3, P.z, { n: 50, color: '#dbf2ef', speed: s.radius * 2.6, up: 1, life: 0.5, grav: 0, drag: 3 });
    const r = rune('frost');
    novaAt(P.x, P.z, s.radius * (r === 'wide' ? 1.6 : 1), s.dmg * (r === 'wide' ? 0.75 : 1), s.freeze + (r === 'deep' ? 1.5 : 0));
    if (pk === 'totem>frost') for (const a of allies) if (a.kind === 'totem') { ringFx(a.x, a.z, s.radius, '#00d6c7', 0.5); novaAt(a.x, a.z, s.radius, s.dmg, s.freeze + (r === 'deep' ? 1.5 : 0)); }
  }
  if (name === 'ward') {
    sfx('ward');
    P.block = Math.max(P.ward > 0 ? P.block : 0, Math.round(s.block * power)); P.ward = Math.max(P.ward, s.time * BLOCK_LAST); // never less than what is already up
    // Perfect Block: Ward drawn in the last moment before a big attack lands.
    const nowT = performance.now() / 1000;
    let ready = false;
    for (const e of enemies) if (!e.dead && e.bigLeft > 0 && e.bigLeft < PERFECT_WINDOW) { e.perfectReady = true; ready = true; }
    if (ready) setTimeout(() => padMsg('Perfect Block ready', '', '#f2a59c'), 30);
    ringFx(P.x, P.z, s.radius, '#3d97f0', 0.4);
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1;
      if (d < s.radius + e.r) hurtEnemy(e, s.dmg * (rune('ward') === 'thorns' ? 3 : 1), '#f0e6e2', dx / d * 12, dz / d * 12);
    }
    const shotsWere = shots.length;
    shots = shots.filter(b => { if (Math.hypot(b.x - P.x, b.z - P.z) < s.radius + 1) { scene.remove(b.mesh); return false; } return true; });
    if (shots.length < shotsWere && !bigIncoming()) guardPays(); // the free Guard against a big attack pays when it lands
  }
  if (name === 'meteor') {
    const { x: tx, z: tz } = plan.spots[0];
    const delay = pk === 'blink>meteor' ? 150 : 700;
    if (pk === 'lightning>meteor') setTimeout(() => {
      if (state !== 'room') return;
      const b2 = leapTarget(tx, tz, s.radius);
      if (b2) meteorAt(b2.x, b2.z, s, 700);
    }, 750);
    meteorAt(tx, tz, s, delay);
  }
  if (name === 'storm') {
    for (let w = 0; w < s.waves; w++) castLater(() => {
      sfx('zap'); shake(0.15, 0.15);
      for (const e of enemies) if (!e.dead) {
        boltFx(jagged(new THREE.Vector3(e.x + rand(-1, 1), 12, e.z - 2), new THREE.Vector3(e.x, 0.3, e.z), 9, 0.7), '#d9fffa', 0.1, 0.25);
        ringFx(e.x, e.z, 1.4, '#d9fffa', 0.3);
        hurtEnemy(e, s.dmg, '#d9fffa', 0, 0, 'zap!');
      }
    }, 250 + w * 380);
  }
  if (name === 'blizzard') {
    sfx('ice');
    zones.push({ kind: 'blizzard', tok: castTok, glacier: pk === 'sentinel>blizzard', x: P.x, z: P.z, r: s.radius, t: 0, life: s.time, tick: 0, dmg: s.dmg, disc: discFx(P.x, P.z, s.radius, '#95e4da', s.time, 0.22) });
    ringFx(P.x, P.z, s.radius, '#cceae5', 0.6);
  }
  if (name === 'blink') {
    const [dx, dz] = moveDir();
    const ox = P.x, oz = P.z;
    for (let i = 0; i < 10; i++) emit(ox + dx * s.dist * i / 10, 0.8, oz + dz * s.dist * i / 10, { n: 3, color: '#5fe8dc', speed: 1, life: 0.4, size: 0.35, grav: 0 });
    P.x += dx * s.dist; P.z += dz * s.dist; collide(P, 0.4);
    hero.g.position.set(P.x, 0, P.z); P.inv = Math.max(P.inv, 0.45);
    ringFx(ox, oz, s.radius, '#5fe8dc', 0.35); ringFx(P.x, P.z, 1.4, '#ffffff', 0.3);
    emit(ox, 0.6, oz, { n: 26, color: '#5fe8dc', speed: 5, life: 0.45 });
    for (const e of enemies) {
      if (e.dead) continue;
      let hitIt = Math.hypot(e.x - ox, e.z - oz) < s.radius + e.r;
      if (!hitIt && rune('blink') === 'trail') { const t = clamp(((e.x - ox) * dx + (e.z - oz) * dz) / s.dist, 0, 1); hitIt = Math.hypot(e.x - (ox + dx * s.dist * t), e.z - (oz + dz * s.dist * t)) < 1 + e.r; }
      if (hitIt) hurtEnemy(e, s.dmg, '#5fe8dc');
    }
    lastBlink = { x: ox, z: oz };
    if (linked('froststep')) { ringFx(P.x, P.z, 2.4, '#00d6c7', 0.4); novaAt(P.x, P.z, 2.4, 1, 1.2); }
  }
  if (sp.support) supportEffect(name, s, grade);
  if (ECARDS[name]) { if (s.block) s.block = Math.round(s.block * power); ECARDS[name].fx(s, target, grade, plan); }
  if (s.block) { shell.col = name === 'ward' ? '#f0e6e2' : sp.el === 'arcane' ? '#3d97f0' : sp.color; shell.flash = 1; }
  hitTok = hitWas;
  if (sp.el === 'arcane' && s.block) placeSigil(P.x, P.z, 1 + (lvl > 1 ? 0.5 : 0)); // around you
  traitCast(name);
  if (name === 'drain') {
    sfx('ward');
    zones.push({ kind: 'drain', tok: castTok, t: 0, life: s.time + (linked('soulbond') ? 2 : 0), tick: 0, s });
  }
  if (name === 'gravity') {
    const { x: gx, z: gz } = plan.spots[0];
    zones.push({ kind: 'gravity', tok: castTok, x: gx, z: gz, r: s.radius, t: 0, life: s.time, tick: 0, s, disc: discFx(gx, gz, s.radius, '#990000', s.time, 0.35) });
    ringFx(gx, gz, s.radius, '#3d97f0', 0.6, 0.08, 1);
  }
  if (name === 'chrono') {
    P.chrono = s.time;
    ringFx(P.x, P.z, 14, '#b0d3fe', 0.8);
    banner('Chrono Stop', '');
  }
  if (pk === 'singularity') {
    const dmg = (s.dmg || 2.5) * 0.6;
    for (const zn of zones) if (zn.kind === 'gravity') {
      ringFx(zn.x, zn.z, zn.r, sp.color, 0.4);
      for (const e of enemies) if (!e.dead && Math.hypot(e.x - zn.x, e.z - zn.z) < zn.r + e.r) { hurtEnemy(e, dmg, sp.color); if (name === 'frost' || name === 'blizzard' || name === 'chrono') e.frozen = 1.5; }
    }
  }
  learned('draw');
  hud();
  return { prime: !!prime };
}

// =====================================================================
// Input: joystick (left) + drawing pad (right) + keyboard
// =====================================================================
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const keys = new Set();
addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key === ' ' && state === 'room') doSlash(P.fx, P.fz); if (/^[1-5]$/.test(e.key) && !e.repeat) keepCard(e.key - 1); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const jz = $('joyzone'), joyEl = $('joy'), knob = $('knob');
jz.addEventListener('pointerdown', e => {
  if (joy.id !== null) return;
  initAudio();
  joyEl.classList.add('held');
  joy.id = e.pointerId; jz.setPointerCapture(e.pointerId);
  const r = jz.getBoundingClientRect();
  joy.ox = e.clientX; joy.oy = e.clientY;
  joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px'; joyEl.style.bottom = 'auto';
});
jz.addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy), m = 50;
  if (d > m) { dx *= m / d; dy *= m / d; }
  joy.x = dx / m; joy.y = dy / m;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
});
const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joyEl.classList.remove('held'); joy.x = joy.y = 0; knob.style.transform = ''; };
jz.addEventListener('pointerup', joyEnd); jz.addEventListener('pointercancel', joyEnd);

class DrawSurface {
  constructor(el, cv, opts) {
    this.el = el; this.cv = cv; this.ctx = cv.getContext('2d'); this.opts = opts;
    this.strokes = []; this.cur = null; this.id = null; this.timer = null; this.fading = [];
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.move(e));
    el.addEventListener('pointerup', e => this.up(e));
    el.addEventListener('pointercancel', e => this.up(e));
    this.resize();
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    this.w = r.width; this.h = r.height; this.cv.width = Math.max(1, r.width * d); this.cv.height = Math.max(1, r.height * d);
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  pt(e) { const r = this.cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  down(e) {
    if (this.id !== null) return;
    initAudio();
    if (this.w !== this.cv.getBoundingClientRect().width) this.resize();
    clearTimeout(this.timer);
    this.id = e.pointerId; this.el.setPointerCapture(e.pointerId);
    if (!this.strokes.length) this.drawMs = 0;
    this.strokeT = performance.now();
    this.cur = [this.pt(e)]; this.strokes.push(this.cur);
    this.fading.push({ ring: this.cur[0], color: '#ffd9d2', t: 0, life: 0.3 }); // every touch answers at once
  }
  move(e) {
    if (e.pointerId !== this.id || this.dropped) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) { const p = this.pt(ev), l = this.cur[this.cur.length - 1]; if (this.opts.mask?.(p)) continue; if (Math.hypot(p.x - l.x, p.y - l.y) > 2.5) this.cur.push(p); }
    if (this.opts.cancelTop) { // pull the finger out through the top edge to drop the whole drawing
      const y = this.pt(e).y;
      this.el.classList.toggle('cnear', y < 22 && y >= -CANCEL_PAST); this.el.classList.toggle('cpast', y < 0);
      if (y < -CANCEL_PAST) { this.drop(); return; }
    }
    const now = performance.now();
    if (this.opts.onDraft && now - (this.draftT || 0) > 110 && this.strokes.reduce((a, st) => a + st.length, 0) > 12) { this.draftT = now; this.draft = this.opts.onDraft(this.strokes); }
  }
  // The drawing so far, described the same way finish() describes the finished one.
  meta() {
    const st = this.strokes, len = st.reduce((a, s) => { for (let i = 1; i < s.length; i++) a += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); return a; }, 0);
    return { bb: bbox(st), w: this.w, h: this.h, ms: Math.max(60, (this.drawMs || 0) + (this.id !== null ? performance.now() - this.strokeT : 0)), len };
  }
  // True while a stroke is down, more strokes may follow, or the last one has just ended.
  drawing() { return this.id !== null || this.strokes.length > 0 || performance.now() - (this.upT || -1e4) < 400; }
  // Drops the stroke in progress (used when a long-press opens a card).
  cancel() { if (this.id !== null) { try { this.el.releasePointerCapture(this.id); } catch { } } this.id = null; this.cur = null; this.strokes = []; this.draft = null; this.slashFirst = false; clearTimeout(this.timer); this.opts.onDraft?.(null); }
  // Swipe-out cancel: the drawing breaks apart upward; no cast, no slash, no MP; the aim lock lets go.
  drop() {
    const strokes = this.strokes.filter(st => st.length > 1);
    if (strokes.length) this.fading.push({ strokes, color: '#ffb3aa', t: 0, life: 0.45, up: true });
    this.dropped = true; this.cur = null; this.strokes = []; this.draft = null; this.slashFirst = false; clearTimeout(this.timer);
    this.el.classList.remove('cnear', 'cpast'); this.opts.onDraft?.(null); this.opts.onCancel?.();
  }
  up(e) {
    if (e.pointerId !== this.id) return;
    if (this.opts.cancelTop) this.el.classList.remove('cnear', 'cpast');
    if (this.dropped) { this.dropped = false; this.id = null; this.upT = performance.now(); return; }
    this.id = null; this.upT = performance.now();
    this.drawMs = (this.drawMs || 0) + (performance.now() - (this.strokeT || performance.now()));
    const strokes = this.strokes;
    if (strokes.length === 1 && this.opts.onSlash) {
      const sl = isSlash(strokes);
      if (sl) {
        this.draft = null; this.opts.onDraft?.(null); this.opts.onSlash(sl);
        // The slash fires right away, but if a cross/plus/arrow spell is in hand the line stays
        // on the pad for the glyph window, so a second stroke can turn it into that spell.
        if (this.opts.canFollow?.()) { this.slashFirst = true; this.timer = setTimeout(() => this.finish(), this.opts.delay() + 650); return; }
        this.fading.push({ strokes, color: '#c1f9f1', t: 0, life: 0.25 }); this.strokes = []; return;
      }
    }
    if (strokes.length === 2 && this.slashFirst) {
      // Two quick slashes in a row that don't clearly make a spell: the second one is a slash too.
      const sl = isSlash([this.cur]), res = sl && recognize(strokes, this.opts.allowed?.());
      if (sl && !(res && res.ok && res.grade !== 'rough')) {
        this.slashFirst = false; this.draft = null; this.opts.onDraft?.(null); this.opts.onSlash(sl);
        this.fading.push({ strokes, color: '#c1f9f1', t: 0, life: 0.25 }); this.strokes = []; return;
      }
    }
    if (this.cur.length < 3 && strokes.length === 1) { this.fading.push({ strokes, color: '#ffb3aa', t: 0, life: 0.45 }); this.strokes = []; return; } // a tap
    if (this.opts.onDraft) this.draft = this.opts.onDraft(strokes); // the preview shows the finished stroke while waiting
    this.timer = setTimeout(() => this.finish(), this.waitFor(strokes));
  }
  // How long to wait for another stroke. If the drawing so far looks like the start of a
  // multi-stroke spell you can cast, wait much longer (a bit less if it is already a spell itself).
  waitFor(strokes) {
    const base = this.opts.delay(), allowed = this.opts.allowed?.();
    if (this.opts.hurry?.() || !awaitsMore(strokes, allowed)) return base;
    const done = recognize(strokes, allowed);
    return base + (done && done.ok ? 420 : 650);
  }
  finish() {
    const strokes = this.strokes, slashFirst = this.slashFirst; this.strokes = []; this.draft = null; this.slashFirst = false; this.opts.onDraft?.(null);
    if (!strokes.length) return;
    // A lone slash that nobody followed up: it already hit, just let the line fade.
    if (slashFirst && strokes.length === 1) { this.fading.push({ strokes, color: '#c1f9f1', t: 0, life: 0.25 }); return; }
    const res = recognize(strokes, this.opts.allowed?.());
    // Slash + a stroke that made no clear spell: probably just fighting, so no fizzle message.
    if (slashFirst && !(res && res.ok && res.grade !== 'rough')) { this.fading.push({ strokes, color: '#c1f9f1', t: 0, life: 0.25 }); return; }
    const bb = bbox(strokes);
    const len = strokes.reduce((a, st) => { let l = 0; for (let i = 1; i < st.length; i++) l += Math.hypot(st[i].x - st[i - 1].x, st[i].y - st[i - 1].y); return a + l; }, 0);
    const out = this.opts.onGlyph(res, strokes, { bb, w: this.w, h: this.h, ms: Math.max(60, this.drawMs || 0), len });
    if (out && out.ok) this.fading.push({ template: canonical(out.name), bb, color: SPELLS[out.name].color, t: 0, life: 0.6 });
    this.fading.push({ strokes, color: out && out.ok ? SPELLS[out.name].color : '#ff4a38', t: 0, life: out && out.ok ? 0.3 : 0.5, shake: !(out && out.ok) });
  }
  draw() {
    const c = this.ctx; c.clearRect(0, 0, this.w, this.h);
    c.lineCap = c.lineJoin = 'round';
    // A stroke that never left its spot has no length, and a line without length paints nothing: draw a round dot instead.
    const dot = s => { const b = bbox([s]); return Math.max(b.w, b.h) < 6; };
    const line = (strokes, color, alpha, ox = 0) => {
      for (const [w, col, a] of [[12, color, 0.25], [5, color, 0.9], [2, '#fff', 1]]) {
        c.strokeStyle = c.fillStyle = col; c.globalAlpha = a * alpha; c.lineWidth = w;
        for (const s of strokes) { c.beginPath(); if (dot(s)) { c.arc(s[0].x + ox, s[0].y, 3 + w * 0.8, 0, 7); c.fill(); continue; } s.forEach((p, i) => i ? c.lineTo(p.x + ox, p.y) : c.moveTo(p.x + ox, p.y)); c.stroke(); }
      }
      c.globalAlpha = 1;
    };
    if (this.strokes.length) line(this.strokes, this.draft ? SPELLS[this.draft].color : '#ffb3aa', 1);
    for (let i = this.fading.length - 1; i >= 0; i--) {
      const f = this.fading[i]; f.t += 1 / 60;
      if (f.t > f.life) { this.fading.splice(i, 1); continue; }
      const k = f.t / f.life;
      if (f.ring) { c.strokeStyle = f.color; c.globalAlpha = 1 - k; c.lineWidth = 3; c.beginPath(); c.arc(f.ring.x, f.ring.y, 10 + k * 22, 0, 7); c.stroke(); c.globalAlpha = 1; }
      else if (f.template) {
        const s = Math.max(f.bb.w, f.bb.h, 80) * (1 + k * 0.25), cx = f.bb.x + f.bb.w / 2, cy = f.bb.y + f.bb.h / 2;
        line(f.template.map(st => st.map(([x, y]) => ({ x: cx + (x - 0.5) * s, y: cy + (y - 0.5) * s }))), f.color, 1 - k);
      } else if (f.up) { // cancelled: the ink breaks into pieces that float up and fade
        const bits = [];
        f.strokes.forEach((st, si) => { for (let i = 0; i < st.length - 1; i += 4) { const j = (i / 4 + si * 3) % 5, dy = -k * (40 + j * 14), dx = (j - 2) * k * 5; bits.push(st.slice(i, i + 5).map(p => ({ x: p.x + dx, y: p.y + dy }))); } });
        line(bits, f.color, (1 - k) * 0.9);
      } else line(f.strokes, f.color, 1 - k, f.shake ? Math.sin(k * 40) * 6 * (1 - k) : 0);
    }
  }
}
function bbox(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function superMatches(strokes, res) {
  if (!run.sigil || (run.superM || 0) < 100 || !strokes) return false;
  const d = sigilDist(strokes, run.sigil);
  return d < 1.6 && (!res || !res.ok || d < res.dist + 0.3);
}
const glyphDelay = () => has('quill') ? 220 : 380;
const CANCEL_PAST = 30; // px above the pad's top edge that cancel a drawing (a tall shape that overshoots a little is kept)
const pad = new DrawSurface($('padzone'), $('pad'), {
  delay: glyphDelay,
  cancelTop: true,
  onCancel: () => padMsg('Cancelled', '', '#ffb3aa'),
  mask: p => inkMask(p), // Ink Sprite smudges swallow stroke points
  // Only spells in your hand (not hexes, not recharging) are candidates.
  allowed: () => { const l0 = hand ? [...new Set(hand.slots.filter(c => c && c.name !== 'hex' && c.cool <= 0).map(c => c.name))] : []; const l = bigIncoming() && run.spells.ward && !l0.includes('ward') ? [...l0, 'ward'] : l0; return l.length ? l : ['__none__']; },
  hurry: () => state === 'room' && enemies.some(e => !e.dead && e.bigLeft > 0 && e.bigLeft < 1.4), // a Guard against a room-wide attack must not wait for a second stroke
  // While drawing: guess the spell, colour the trail and outline where it will land.
  onDraft: strokes => {
    if (!strokes || state !== 'room') { draftSpell = null; return null; }
    const res = recognize(strokes, pad.opts.allowed());
    draftSpell = res && res.ok && res.name !== 'slash' ? res.name : null;
    if (superMatches(strokes, res)) draftSpell = 'super';
    return draftSpell;
  },
  onSlash: sl => { if (lesson && lesson.id !== 'slash') { padMsg('Follow the white line', '', '#fff3ee'); return; } if (state === 'room') { doSlash(sl.dx, sl.dy); } },
  // keep a slash's line on the pad if a hand card can start with a straight line (cross, plus, or a tail/underline mark drawn first)
  canFollow: () => state === 'room' && pad.opts.allowed().some(n => LINE_FIRST.includes(n) || RECIPES[n]?.marks.some(m => ['tail', 'underline', 'through'].includes(m))),
  onGlyph: (res, strokes, meta) => {
    if (state !== 'room') return null;
    drawMeta = meta || null;
    // Your own super sigil, once the gold meter is full.
    if (superMatches(strokes, res)) { castSuper(); return { ok: true, name: 'super' }; }
    if (!res) { padMsg('The glyph fizzled', 'No spell in your hand to cast', '#fe8e7d'); sfx('fail'); return null; }
    if (!res.ok && res.more) { const n = canonical(res.name).length; padMsg(`${res.more} more stroke${res.more > 1 ? 's' : ''}`, `${SPELLS[res.name].name} has ${n} strokes`, '#fe8e7d'); sfx('fail'); return res; }
    if (!res.ok) { padMsg('The glyph fizzled', 'It did not look like any spell in your hand', '#fe8e7d'); sfx('fail'); return res; }
    // A room-wide attack is coming: a drawing that is close enough to a square counts as Ward.
    let r = P.inkT > 0 ? { ...res, grade: 'perfect' } : res;
    // (not in place of another shield you drew in full, such as Fortress)
    if (bigIncoming() && run.spells.ward && r.name !== 'ward' && !(r.ok && strokes.length > 1 && RECIPES[r.name]?.base === 'square')) { const w = r.ranked.find(([n]) => n === 'ward'); if (w && w[1] <= r.dist + 0.6 && w[1] <= 2.9) r = { ...r, name: 'ward', dist: w[1], grade: w[1] <= 1.8 ? 'good' : 'rough' }; }
    if (r.name === 'ward' && bigIncoming()) return { ...r, ok: emergencyWard(r.grade) };
    return { ...r, ok: castFromHand(r.name, r.grade) };
  },
});
// During a room-wide attack Ward is always ready: free, and it doesn't use up a card.
function bigIncoming() { return state === 'room' && enemies.some(e => !e.dead && e.bigLeft > 0); }
function emergencyWard(grade) {
  const mp = run.mp; run.mp = Math.max(run.mp, SPELLS.ward.cost);
  const ok = cast('ward', grade === 'rough' ? 'good' : grade, 1);
  run.mp = mp;
  if (ok && !enemies.some(e => e.perfectReady)) setTimeout(() => padMsg('Guard!', 'Against a room-wide attack Guard is free and needs no card', '#3d97f0'), 60);
  return ok;
}
// A recognized glyph only casts if that spell is a card in your hand.
// ---------- looping effect previews on reward, shop and peek cards ----------
// The defence cards: a red shot comes in, and each card answers in its own way.
const between = (a, b, p) => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
const WARD_FILM = {
  mirror({ k, ph, dot, line, hx, hy, foe, col }) {
    const edge = between([hx, hy], foe, 0.36), a = ph(0.05, 0.4), b = ph(0.42, 0.68), h = ph(0.68, 0.95);
    line([[edge[0] - 0.05, edge[1] - 0.11], [edge[0] + 0.07, edge[1] + 0.11]], b > 0 && b < 0.3 ? '#fff' : col, 0.04);
    if (a < 1) dot(...between(foe, edge, a), 0.03, '#ff4a38'); else if (b < 1) dot(...between(edge, foe, b), 0.05, '#cfe6ff');
    if (h > 0 && h < 1) dot(...foe, 0.05 + 0.1 * h, '#cfe6ff', 1 - h);
  },
  fortress({ k, ph, dot, line, hx, hy, foe, col }) {
    const n = 1 + Math.floor(k * 3) % 3, p = (k * 3) % 1, w = 0.17, c = [[hx - w, hy - w], [hx + w, hy - w], [hx + w, hy + w], [hx - w, hy + w]], edge = between([hx, hy], foe, 0.36);
    c.forEach((q, i) => line([q, c[(i + 1) % 4]], i === 1 && p > 0.6 ? '#fff' : col, 0.05, 1)); if (p < 0.6) dot(...between(foe, edge, p / 0.6), 0.03, '#ff4a38'); else dot(...edge, 0.05 * (1 - p) * 2, '#ff9989', 1 - p);
  },
  spiked({ ph, dot, line, hx, hy, foe, col }) {
    const a = ph(0.05, 0.4), out = ph(0.4, 0.55) * (1 - ph(0.7, 0.9)), edge = between([hx, hy], foe, 0.3);
    for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283, r = 0.21 + out * 0.09; line([[hx + Math.cos(q) * 0.12, hy + Math.sin(q) * 0.12], [hx + Math.cos(q) * r, hy + Math.sin(q) * r]], col, 0.03); }
    if (a < 1) dot(...between(foe, edge, a), 0.03, '#ff4a38'); if (out > 0) line([edge, between(edge, foe, out)], '#cfe6ff', 0.035, out);
  },
  shell({ k, ph, dot, ring, hx, hy, foe, col }) {
    const a = ph(0.05, 0.4), b = ph(0.4, 0.8); ring(hx, hy, 0.16, b > 0 && b < 0.3 ? '#fff' : col, 0.9, 0.035);
    if (a < 1) dot(...between(foe, [hx + 0.14, hy - 0.05], a), 0.03, '#ff4a38'); else if (b < 1) dot(hx + 0.02, hy - 0.16 - b * 0.22, 0.045, '#f3e2d3', 1 - b * 0.7);
    for (let i = 0; i < 3; i++) { const q = k * 6.283 + i * 2.09; dot(hx + Math.cos(q) * 0.16, hy + Math.sin(q) * 0.16, 0.022, '#f3e2d3'); }
  },
  repulse({ ph, ease, dot, ring, hx, hy, foe, col, shift }) {
    const a = ph(0, 0.35), b = ease(ph(0.35, 0.75)), mid = between(foe, [hx, hy], 0.45); ring(hx, hy, 0.1 + b * 0.5, col, b < 1 ? 1 - b : 0, 0.05);
    const at = between(foe, mid, a), far = between(at, [0.9, 0.24], b); shift(far[0] - foe[0], far[1] - foe[1]);
  },
};
// A tiny cartoon of what each spell does: you (blue dot), enemies (red dots).
function drawFx(cv, name, time) {
  const g = cv.getContext('2d'), W = cv.width, col = SPELLS[name].color, T = 1.8, k = (time % T) / T;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(27,11,10,.85)'; g.beginPath(); g.rect(0, 0, W, W); g.fill();
  const X = v => v * W, R = v => v * W;
  const dot = (x, y, r, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(X(x), X(y), R(r), 0, 7); g.fill(); g.globalAlpha = 1; };
  const ring = (x, y, r, c, a = 1, lw = 0.025) => { g.globalAlpha = Math.max(0, a); g.strokeStyle = c; g.lineWidth = R(lw); g.beginPath(); g.arc(X(x), X(y), R(Math.max(0.001, r)), 0, 7); g.stroke(); g.globalAlpha = 1; };
  const line = (pts, c, lw = 0.025, a = 1) => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = R(lw); g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), X(y)) : g.moveTo(X(x), X(y))); g.stroke(); g.globalAlpha = 1; };
  const zig = (a, b, n = 5) => { const p = [a]; for (let i = 1; i < n; i++) { const t = i / n; p.push([a[0] + (b[0] - a[0]) * t + (i % 2 ? 0.04 : -0.04), a[1] + (b[1] - a[1]) * t + (i % 2 ? -0.03 : 0.03)]); } p.push(b); return p; };
  const ease = v => 1 - (1 - v) ** 3, ph = (a, b) => Math.min(1, Math.max(0, (k - a) / (b - a)));
  let hx = 0.25, hy = 0.6;
  const foes = [[0.72, 0.38], [0.8, 0.6], [0.64, 0.72]];
  let foeCol = () => '#ff4a38', foeShift = () => [0, 0], foeA = () => 1;
  const look = ECARDS[name]?.look || name;
  if (WARD_FILM[name]) { foes.length = 1; WARD_FILM[name]({ k, ph, ease, dot, ring, line, hx, hy, col, foe: foes[0], shift: (x, y) => { foeShift = () => [x, y]; } }); }
  else if (SPELLS[name].support || look === 'ward' && name !== 'ward') {
    // Support: pulses around you, with the card's icon.
    for (let i = 0; i < 3; i++) { const q = (k + i / 3) % 1; ring(hx, hy, 0.06 + q * 0.3, col, 1 - q, 0.025); }
    if (name === 'mend' || name === 'focus') for (let i = 0; i < 5; i++) { const q = (k * 1.5 + i / 5) % 1; dot(hx - 0.15 + i * 0.075, hy + 0.15 - q * 0.4, 0.015, col, 1 - q); }
    if (name === 'haste') { hx = 0.15 + 0.7 * k; for (let i = 1; i < 4; i++) dot(hx - i * 0.06, hy, 0.04, col, 0.5 - i * 0.12); }
    const tag = TAGS[name]?.[0];
    if (tag) { g.save(); g.translate(X(0.62), X(0.16)); g.scale(W / 120, W / 120); g.fill(new Path2D(GLYPHS[tag]), 'evenodd'); g.restore(); }
    foes.length = 0;
  } else switch (look) {
    case 'fireball': { const p = ph(0, 0.45), b = ph(0.45, 0.8); if (p < 1) dot(hx + (0.72 - hx) * p, hy + (0.38 - hy) * p, 0.05, col); if (b > 0 && b < 1) { ring(0.72, 0.38, 0.05 + 0.16 * ease(b), col, 1 - b, 0.04); dot(0.72, 0.38, 0.12 * (1 - b), col, 0.6); } foeCol = i => i === 0 && b > 0 && b < 1 ? '#fff' : '#ff4a38'; break; }
    case 'lightning': { const p = ph(0.1, 0.5), a = 1 - ph(0.5, 0.8); const pts = [[hx, hy], ...foes.slice(0, 1 + Math.floor(p * 3)).map(f => f)]; if (k > 0.1 && k < 0.8) line(zig(pts[0], pts[1] || pts[0]), col, 0.025, a), pts.slice(1).forEach((f, i) => pts[i + 2] && line(zig(f, pts[i + 2]), col, 0.025, a)); break; }
    case 'frost': case 'blizzard': { hx = 0.5; hy = 0.55; const r = name === 'frost' ? 0.42 * ease(ph(0.05, 0.5)) : 0.38; ring(hx, hy, r, col, name === 'frost' ? 1 - ph(0.5, 0.9) : 0.6, 0.03); if (name === 'blizzard') for (let i = 0; i < 10; i++) { const a = i * 0.63 + time * 2.5, rr = 0.1 + (i % 4) * 0.08; dot(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr, 0.012, '#fff'); } foeCol = () => (name === 'blizzard' || k > 0.3) ? col : '#ff4a38'; break; }
    case 'ward': { const p = ph(0.1, 0.5); ring(hx, hy, 0.18, col, 0.9, 0.035); g.globalAlpha = 0.2; dot(hx, hy, 0.18, col); foeShift = i => i === 0 ? [-0.22 * (1 - ease(p)) + 0, 0] : [0, 0]; foes[0] = [hx + 0.2, hy - 0.05]; foeShift = i => i === 0 ? [0.16 * ease(p), -0.05 * ease(p)] : [0, 0]; break; }
    case 'meteor': case 'gravity': {
      const c = [0.68, 0.55];
      if (name === 'gravity') { const p = ease(ph(0, 0.6)), b = ph(0.6, 0.9); for (let i = 0; i < 3; i++) { const a = time * 6 + i * 2.1; line([[c[0] + Math.cos(a) * 0.2, c[1] + Math.sin(a) * 0.2], [c[0] + Math.cos(a + 1) * 0.1, c[1] + Math.sin(a + 1) * 0.1]], col, 0.02, 0.7); } foeShift = i => [(c[0] - foes[i][0]) * p * 0.8, (c[1] - foes[i][1]) * p * 0.8]; if (b > 0 && b < 1) ring(c[0], c[1], 0.3 * ease(b), '#fff', 1 - b, 0.04); }
      else { const f = ph(0, 0.5), b = ph(0.5, 0.85); ring(c[0], c[1], 0.22, col, 0.5 * (1 - b), 0.015); if (f < 1) { dot(c[0] - 0.3 * (1 - f), c[1] - 0.5 * (1 - f), 0.07, col); line([[c[0] - 0.3 * (1 - f), c[1] - 0.5 * (1 - f)], [c[0] - 0.3 * (1 - f) - 0.1, c[1] - 0.5 * (1 - f) - 0.16]], col, 0.04, 0.5); } if (b > 0 && b < 1) { dot(c[0], c[1], 0.25 * ease(b), col, 0.6 * (1 - b)); ring(c[0], c[1], 0.3 * ease(b), '#fff', 1 - b, 0.03); } }
      break;
    }
    case 'storm': { for (let w = 0; w < 3; w++) { const p = ph(w * 0.28, w * 0.28 + 0.18); if (p > 0 && p < 1) foes.forEach(f => line(zig([f[0] + 0.03, 0.02], f, 4), col, 0.022, 1 - p)); } break; }
    case 'blink': { const p = ph(0.3, 0.38), b = ph(0.3, 0.75); const x0 = 0.25, x1 = 0.7; hx = p > 0 ? x1 : x0; hy = 0.62; if (b > 0 && b < 1) { ring(x0, 0.62, 0.14 * ease(b), col, 1 - b, 0.03); line([[x0, 0.62], [x1, 0.62]], col, 0.02, 1 - b); } foes.length = 1; foes[0] = [0.32, 0.45]; foeCol = () => b > 0 && b < 0.5 ? '#fff' : '#ff4a38'; break; }
    case 'drain': { const a = 0.5 + Math.sin(time * 8) * 0.3; foes.forEach(f => line([f, [hx, hy]], col, 0.015, a)); for (let i = 0; i < 3; i++) { const t = (k * 2 + i / 3) % 1; const f = foes[i]; dot(f[0] + (hx - f[0]) * t, f[1] + (hy - f[1]) * t, 0.02, col); } ring(hx, hy, 0.08, '#5fe8dc', 0.4 + Math.sin(time * 6) * 0.3, 0.02); break; }
    case 'chrono': { const p = ease(ph(0, 0.3)); ring(0.5, 0.5, 0.45, col, 0.4, 0.015); line([[0.5, 0.5], [0.5 + Math.cos(time * 0.6) * 0.15, 0.5 + Math.sin(time * 0.6) * 0.15]], col, 0.02, 0.8); foeCol = () => p > 0.5 ? col : '#ff4a38'; foeShift = i => [Math.sin(time * (p > 0.5 ? 0.6 : 5) + i) * 0.04, 0]; break; }
    case 'totem': case 'rod': case 'sentinel': case 'fox': case 'blades': {
      const sx = 0.42, sy = 0.62;
      if (name === 'blades') { for (let i = 0; i < 3; i++) { const a = time * 4 + i * 2.09; line([[hx + Math.cos(a) * 0.14, hy + Math.sin(a) * 0.14], [hx + Math.cos(a + 0.5) * 0.14, hy + Math.sin(a + 0.5) * 0.14]], col, 0.03); } foes.length = 1; foes[0] = [hx + 0.2, hy]; foeCol = () => Math.sin(time * 12) > 0.6 ? '#fff' : '#ff4a38'; break; }
      if (name === 'fox') { const p = (k * 1.5) % 1, fx = sx + (0.72 - sx) * ease(p), fy = sy + (0.38 - sy) * ease(p); dot(fx, fy, 0.05, col); dot(fx - 0.03, fy - 0.045, 0.02, col); dot(fx + 0.03, fy - 0.045, 0.02, col); break; }
      g.fillStyle = col; g.fillRect(X(sx - 0.025), X(sy - 0.14), R(0.05), R(0.14)); dot(sx, sy - 0.15, 0.04, col);
      const p = (k * 2) % 1, tgt = foes[0];
      if (name === 'totem') dot(sx + (tgt[0] - sx) * p, sy - 0.15 + (tgt[1] - sy + 0.15) * p, 0.025, col);
      if (name === 'rod' && p < 0.4) line(zig([sx, sy - 0.15], tgt, 4), col, 0.02, 1 - p / 0.4);
      if (name === 'sentinel') { ring(sx, sy - 0.08, 0.32, col, 0.35, 0.015); for (let i = 0; i < 6; i++) { const a = i + time; dot(sx + Math.cos(a) * 0.2 * p, sy - 0.08 + Math.sin(a) * 0.2 * p, 0.012, '#fff', 1 - p); } foeCol = () => col; }
      break;
    }
  }
  foes.forEach((f, i) => { const [dx, dy] = foeShift(i); dot(f[0] + dx, f[1] + dy, 0.045, foeCol(i), foeA(i)); });
  dot(hx, hy, 0.05, '#78b6ff'); ring(hx, hy, 0.05, '#fff', 0.9, 0.012);
}
let fxTok = 0;
function startFx(root) {
  const tok = ++fxTok;
  const step = t => { if (tok !== fxTok || !root.isConnected || root.classList.contains('hidden')) return; root.querySelectorAll('canvas[data-fx]').forEach(c => c.offsetParent && drawFx(c, c.dataset.fx, t / 1000)); requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// Combos you have discovered, kept across runs.
let combosFound = new Set();
try { combosFound = new Set(JSON.parse(localStorage.getItem('spellbound.combos') || '[]')); } catch { }
function discoverCombo(k) {
  if (combosFound.has(k)) return;
  combosFound.add(k);
  try { localStorage.setItem('spellbound.combos', JSON.stringify([...combosFound])); } catch { }
  setTimeout(() => num(P.x, 3.4, P.z, 'New combo!', '#f2a59c', true), 400);
}
// ---------- support card effects ----------
function supportEffect(name, s, grade) {
  const col = SPELLS[name].color, boost = grade === 'perfect' ? 1.25 : 1;
  ringFx(P.x, P.z, 2.2, col, 0.5); emit(P.x, 1.2, P.z, { n: 22, color: col, speed: 3, up: 3, life: 0.6 });
  if (name === 'mend') { const h = Math.round(run.maxHp * s.heal * boost); run.hp = Math.min(run.maxHp, run.hp + h); num(P.x, 2, P.z, `+${h}`, '#5fe8dc', true); }
  if (name === 'focus') { P.focusT = s.time; P.focusRate = s.mp * boost / s.time; }
  if (name === 'shuffle') {
    // after playCard runs, swap the rest of the hand (hexes stay put)
    setTimeout(() => {
      if (!hand) return;
      for (let i = 0; i < hand.slots.length; i++) { const c = hand.slots[i]; if (c && c.name !== 'hex' && !c.kept && hand.queue.length) { hand.queue.push({ ...c, cool: 0, wear: 0 }); hand.slots[i] = hand.queue.shift(); } }
      hand.swept = true; hand.ver++;
    }, 0);
    if (s.mp) gainMp(s.mp);
  }
  if (name === 'empower') P.empower = s.n;
  if (name === 'haste') P.hasteT = s.time * boost;
  if (name === 'overcharge') P.overT = s.time * boost;
  if (name === 'quick' && hand && hand.queue.length) {
    if (hand.slots.length <= HAND) hand.slots.push(hand.queue.shift());
    hand.quick = s.casts + 1; hand.ver++;
  }
  hud();
}

// ---------- how you draw matters (feature item 28) ----------
// Fire: size. Lightning: speed. Ice: calm (slow). Arcane: none yet (Redmofu will choose one).
let drawMeta = null;
const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
function drawMod(name) { const m = drawMeta; drawMeta = null; return modFor(name, m); }
function modFor(name, m) {
  const el = SPELLS[name]?.el, out = { pow: 1, cost: 1, area: 1, chains: 0, note: '' };
  if (!m || !el) return out;
  const pmin = Math.max(80, Math.min(m.w, m.h)), size = Math.hypot(m.bb.w, m.bb.h) / pmin, speed = (m.len / pmin) / (m.ms / 1000);
  if (el === 'fire') { const t = (size - 0.3) / 0.75; out.pow = lerp(0.7, 1.6, t); out.area = lerp(0.75, 1.5, t); out.cost = lerp(0.7, 1.5, t); out.note = out.pow > 1.25 ? `Huge: ${Math.round(out.pow * 100)}%` : out.pow < 0.85 ? `Small: ${Math.round(out.pow * 100)}%` : ''; }
  if (el === 'lightning') { const t = (speed - 1.5) / 4.5; out.pow = lerp(0.75, 1.5, t); out.chains = speed > 5 ? 2 : speed > 3.5 ? 1 : 0; out.note = out.pow > 1.2 ? `Fast! ${Math.round(out.pow * 100)}%${out.chains ? ` +${out.chains} jumps` : ''}` : out.pow < 0.9 ? `Slow: ${Math.round(out.pow * 100)}%` : ''; }
  if (el === 'ice') { const t = (speed - 1) / 4; out.pow = lerp(1.5, 0.75, t); out.note = out.pow > 1.2 ? `Calm: ${Math.round(out.pow * 100)}%` : out.pow < 0.9 ? `Rushed: ${Math.round(out.pow * 100)}%` : ''; }
  return out;
}
// Stat changes that come from how the glyph was drawn, other than damage.
function shapeStats(s, mod, sp) {
  if (mod.area !== 1) for (const k of ['splash', 'radius']) if (s[k]) s[k] *= mod.area;
  if (mod.chains) { if (s.chains) s.chains += mod.chains; if (s.n && sp.el === 'lightning') s.n += mod.chains; }
}
// Arcane Missile homes in on the marked enemy (not where you draw); if it falls, on the enemy nearest to it.
const missileTarget = (at, gone) => (enemies.includes(at) && !at.dead && !gone?.has(at) ? at : null) || nearestEnemy(at.x, at.z, 30, gone) || nearestEnemy(P.x, P.z, 30, gone);
function missileAt(dmg, at) {
  sfx('zap');
  fly('arcane', missileTarget(at), {
    at, seek: true, w: 1.3, speed: 15, bend: rand(-1.1, 1.1), next: () => missileTarget(at),
    hit: e => hurtEnemy(e, dmg, '#3d97f0'), miss: () => ringFx(at.x, at.z, 1, '#3d97f0', 0.3),
  });
}
// Arcane block cards also leave a sigil trap around you.
function placeSigil(x, z, dmg) {
  const m = new THREE.Mesh(G.ring, add('#3d97f0', 0.8)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.09, z); m.scale.setScalar(2); scene.add(m);
  zones.push({ kind: 'sigil', x, z, r: 2, t: 0, life: 5, tick: 0, dmg, meshes: [m] });
}
function updateGrowth(dt) {
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i];
    if (z.kind !== 'sigil') continue;
    z.t += dt;
    z.tick -= dt; z.meshes[0].material.opacity = 0.5 + Math.sin(z.t * 6) * 0.25;
    if (z.tick <= 0) { z.tick = 1; for (const e of within(z.x, z.z, z.r)) { const dx = e.x - z.x, dz = e.z - z.z, d = Math.hypot(dx, dz) || 1; hurtEnemy(e, z.dmg, '#3d97f0', dx / d * 8, dz / d * 8); } }
    if (z.t >= z.life) { z.meshes.forEach(m => scene.remove(m)); zones.splice(i, 1); }
  }
}

// ---------- super: your own sigil ----------
let lastMod = null, superCount = 0;
function castSuper() {
  castTok = {};
  superCount++;
  run.superM = 0; superHud(); sfx('win'); shake(0.5, 0.5);
  const els = run.elements || [];
  banner('SUPER!', els.map(e => ELEMS[e].name).join(' + '));
  const list = () => enemies.filter(e => !e.dead);
  ringFx(P.x, P.z, 14, '#f2a59c', 0.9); emit(P.x, 1, P.z, { n: 80, color: '#f2a59c', speed: 9, up: 5, life: 0.9 });
  if (els.includes('fire')) list().forEach(e => { ringFx(e.x, e.z, 2, '#f26419', 0.5); hurtEnemy(e, 6, '#f26419', 0, 0, 'fire'); ignite(e, 4, castTok); });
  if (els.includes('ice')) list().forEach(e => { e.frozen = Math.max(e.frozen, e.def.boss ? 1 : 2.5); hurtEnemy(e, 2, '#00d6c7'); crack(e); });
  if (els.includes('lightning')) for (let w = 0; w < 3; w++) setTimeout(() => { if (state !== 'room') return; sfx('zap'); list().forEach(e => { boltFx(jagged(new THREE.Vector3(e.x, 12, e.z - 2), new THREE.Vector3(e.x, 0.3, e.z), 8, 0.7), '#d9fffa', 0.1, 0.25); hurtEnemy(e, 3, '#d9fffa', 0, 0, 'zap!'); }); }, 200 + w * 350);
  if (els.includes('arcane')) { addBlock(20, 8); P.mirrorT = 4; }
  if (els.includes('nature')) { list().forEach(e => root(e, 3)); const h = Math.round(run.maxHp * 0.25); run.hp = Math.min(run.maxHp, run.hp + h); num(P.x, 2, P.z, `+${h}`, '#5fe8dc', true); }
  hud();
}
function superHud() {
  const b = $('superbar'); b.classList.toggle('hidden', !run?.sigil);
  if (!run?.sigil) return;
  const v = run.superM || 0; b.querySelector('i').style.transform = `scaleX(${v / 100})`;
  b.querySelector('b').textContent = v >= 100 ? 'SUPER READY: draw your sigil' : 'Super';
  b.classList.toggle('full', v >= 100);
}
function superGain(v) { if (!run?.sigil || state !== 'room') return; const was = run.superM || 0; run.superM = Math.min(100, was + v); if (was < 100 && run.superM >= 100) { padMsg('Super ready!', 'Draw your own sigil', '#f2a59c'); sfx('coin'); } superHud(); }
function sigilScreen(done) {
  const box = $('practice');
  box.innerHTML = `<div class="pcard"><div class="phead"><b>Draw your sigil</b><span>Any shape you like. When the Super bar is full, draw it again to unleash both elements.</span></div>
    <div class="pmain"><div class="ppad"><canvas class="pdraw"></canvas></div><div class="pside"><canvas class="psig" width="150" height="150"></canvas><p class="pmsg">Pick a shape you can repeat in a fight.</p></div></div>
    <div class="row"><button class="btn ghost" id="sredo">Redraw</button><button class="btn gold" id="suse" disabled>Use this sigil</button><button class="btn ghost" id="sskip">Skip</button></div></div>`;
  box.classList.remove('hidden');
  let sig = null;
  const cv = box.querySelector('.pdraw'), msg = box.querySelector('.pmsg');
  const surf = new DrawSurface(cv, cv, {
    delay: () => 700,
    onGlyph: (res, strokes, meta) => {
      const len = meta?.len || 0, size = meta ? Math.hypot(meta.bb.w, meta.bb.h) / Math.min(meta.w, meta.h) : 0;
      if (len < Math.min(meta.w, meta.h) * 1.1 || size < 0.35) { msg.textContent = 'A bit too small or simple. Try something bigger with more to it.'; return { ok: false }; }
      if (res && res.ok && res.grade !== 'rough') { msg.textContent = `That looks too much like ${SPELLS[res.name].name}. Make it more your own.`; return { ok: false }; }
      sig = sigilFrom(strokes); setSigil('super', sig);
      drawGlyph(box.querySelector('.psig'), 'super');
      msg.textContent = 'Nice. Use it, or redraw.'; box.querySelector('#suse').disabled = false;
      return { ok: true, name: 'super' };
    },
    allowed: () => Object.keys(SPELLS).filter(n => hasGlyph(n) && n !== 'super'),
  });
  surfaces.push(surf);
  const close = v => { surfaces = surfaces.filter(x => x !== surf); box.classList.add('hidden'); box.innerHTML = ''; done(v); };
  box.querySelector('#sredo').onclick = () => { sig = null; box.querySelector('#suse').disabled = true; box.querySelector('.psig').getContext('2d').clearRect(0, 0, 150, 150); msg.textContent = 'Pick a shape you can repeat in a fight.'; };
  box.querySelector('#suse').onclick = () => sig && close(sig);
  box.querySelector('#sskip').onclick = () => close(null);
}

// ---------- aiming ----------
// You turn to an enemy by yourself, and the direction locks when you start drawing. From then on it is
// up to you: move so the enemy stays in the fan until the spell goes off. Each card has its own fan:
// half angle in degrees and range in metres. An enemy inside the fan is picked for you; nobody inside = a miss.
// Pillars and crates cut the fan, except for `over` spells: they fall from above, are thrown, or run underground.
const AIM = {
  strike: { half: 24, range: 12, how: 'chain', n: 1 },              // long and narrow: the aiming card
  fireball: { half: 35, range: 11, how: 'fire' }, qfire: { half: 35, range: 11, how: 'fire' }, guardflame: { half: 35, range: 11, how: 'fire' }, kindle: { half: 35, range: 11, how: 'fire' },
  twinflame: { half: 42, range: 11, how: 'fire' }, firering: { half: 42, range: 11, how: 'fire' }, cinders: { half: 42, range: 11, how: 'fire' },
  lance: { half: 24, range: 11, how: 'line', width: 0.7 }, shard: { half: 24, range: 11, how: 'line', width: 0.6, first: true },
  snare: { half: 30, range: 9, how: 'line', width: 0.9, over: true }, wildfire: { half: 30, range: 9, how: 'line', width: 1, spread: 2, over: true },
  lightning: { half: 32, range: 9, how: 'chain' }, spark: { half: 32, range: 9, how: 'chain' }, static: { half: 32, range: 9, how: 'chain', n: 2 }, jolt: { half: 32, range: 9, how: 'chain', n: 1 },
  plasma: { half: 32, range: 9, how: 'chain', n: 4 }, shatterstorm: { half: 32, range: 9, how: 'chain', n: 5 },
  whip: { half: 35, range: 8, how: 'chain', n: 1 }, seed: { half: 38, range: 8, how: 'burst', over: true },
  meteor: { half: 50, range: 12, how: 'crowd', over: true }, gravity: { half: 50, range: 12, how: 'crowd', over: true }, frostfire: { half: 50, range: 12, how: 'crowd', over: true },
};
for (const a of Object.values(AIM)) a.half *= Math.PI / 180;

// How well an enemy fits the fan (lower is better), or null if no part of it is inside.
function fanScore(e, fan) {
  const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz);
  if (d - e.r > fan.range) return null;
  if (d <= e.r + 0.05) return 0;
  const off = Math.abs(Math.atan2(P.fx * dz - P.fz * dx, P.fx * dx + P.fz * dz));
  if (off - Math.asin(e.r / d) > fan.half || (!fan.over && !aimPoint(e))) return null;
  return d * (1 + 1.2 * off / fan.half);
}
const inFan = fan => enemies.filter(e => !e.dead).map(e => [fanScore(e, fan), e]).filter(([v]) => v !== null).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
// Where a fireball flying this way bursts, and on whom (null: a wall, a pillar or nothing).
function fireStop(dx, dz, skip) {
  for (let k = 0.8; k < 28; k += 0.1) {
    const x = P.x + dx * k, z = P.z + dz * k;
    const hit = enemies.find(e => !e.dead && !skip?.has(e) && Math.hypot(e.x - x, e.z - z) < e.r + 0.35);
    if (hit || Math.abs(x) > RW / 2 || Math.abs(z) > RH / 2 || room.obs.some(o => Math.hypot(o.x - x, o.z - z) < o.r)) return hit ? { x, z, hit } : { ...surface(x, z), hit };
  }
  return { x: P.x, z: P.z, hit: null };
}
const fireReaches = e => !!fireStop(...aimDir(e)).hit; // not blocked by a pillar
const twinTarget = t => t && inFan(AIM.twinflame).filter(e => e !== t && fireReaches(e)).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0];
function biggestGroup(list, r) { let best = null, bc = 0; for (const e of list) { const c = within(e.x, e.z, r).length; if (c > bc) { bc = c; best = e; } } return best; }
const leapTarget = (x, z, r) => biggestGroup(enemies.filter(e => !e.dead && Math.hypot(e.x - x, e.z - z) >= r * 1.3), r);
function primeNow(name) {
  const prime = lastCast && performance.now() / 1000 - lastCast.t < PRIME_WINDOW ? primeFor(lastCast.name, name) : null;
  return { prime, pk: prime ? (PRIMES['gravity>*'] === prime ? 'singularity' : `${lastCast.name}>${name}`) : '' };
}
// What a spell will do if it is cast right now. cast() acts on this and the ground preview draws it,
// so what you see is what you hit. s: stats after how-you-draw changes.
// target: enemy it aims at. fan, lane, spots: shapes on the ground. hits: enemies it reaches. maybe: random picks.
function spellPlan(name, s, mod, pk) {
  const a = AIM[name], ec = ECARDS[name], out = { target: null, fan: null, lane: null, spots: [], hits: new Set(), maybe: new Set() };
  const alive = enemies.filter(e => !e.dead), hit = list => list.forEach(e => out.hits.add(e));
  const spot = (x, z, r, hurts = true) => { out.spots.push({ x, z, r }); if (hurts) hit(within(x, z, r)); };
  const ahead = d => ({ x: clamp(P.x + P.fx * d, -RW / 2 + 0.5, RW / 2 - 0.5), z: clamp(P.z + P.fz * d, -RH / 2 + 0.5, RH / 2 - 0.5) });
  if (pk === 'singularity') for (const zn of zones) if (zn.kind === 'gravity') hit(within(zn.x, zn.z, zn.r));
  if (name === 'fireball' && pk === 'ward>fireball') { spot(P.x, P.z, 1.6, false); return out; } // circles you first
  if (a) {
    out.fan = a;
    const list = inFan(a);
    if (a.how === 'chain') {
      out.target = list[0] || null;
      hit(chainFrom(out.target, s.chains ? s.chains + (rune('lightning') === 'fork' ? 3 : 0) : (a.n || s.n) + moreChain(elsOf(name)), 8));
    } else if (a.how === 'line') {
      out.target = list[0] || null;
      const [dx, dz] = aimDir(out.target), on = onLine(dx, dz, a.range, a.width, a.over), got = a.first ? on.slice(0, 1) : on;
      out.lane = { dx, dz, width: a.width, len: a.first && got.length ? got[0][0] : a.over ? a.range : rayStop(P.x, P.z, dx, dz, a.range) };
      hit(got.map(h => h[1]));
      if (a.spread) for (const [, e] of got) hit(within(e.x, e.z, a.spread));
    } else if (a.how === 'fire') {
      out.target = list.find(fireReaches) || null;
      const r = name === 'fireball' ? rune('fireball') : '', splash = s.splash * (r === 'big' ? 2 : r === 'split' ? 0.7 : 1);
      const [dx, dz] = aimDir(out.target), base = Math.atan2(dz, dx);
      const dirs = name === 'twinflame' ? [[dx, dz], aimDir(twinTarget(out.target) || out.target)] : (r === 'split' ? [-0.35, 0, 0.35] : [0]).map(o => [Math.cos(base + o), Math.sin(base + o)]);
      for (const [x, z] of dirs) {
        let b = fireStop(x, z);
        const burst = (x, z) => { const list = burstHits(x, z, splash); if (list.length || b.hit) out.spots.push({ x, z, r: splash }); hit(list); if (b.hit) out.hits.add(b.hit); };
        burst(b.x, b.z);
        if (r === 'bounce') { const seen = new Set(); for (let i = 0; i < 2 && b.hit; i++) { seen.add(b.hit); const n = nearestSeen(b.x, b.z, 8, seen); if (n) { b.hit = n; burst(n.x, n.z); } b = { x: n?.x, z: n?.z, hit: n }; } }
      }
    } else {
      out.target = a.how === 'crowd' ? biggestGroup(list, s.radius || ec.r) : list[0] || null;
      const r = s.radius || ec.r;
      let at = out.target || ahead(5);
      if (pk === 'blink>meteor' && lastBlink) at = lastBlink;
      spot(at.x, at.z, r);
      if (pk === 'lightning>meteor') { const n = leapTarget(at.x, at.z, r); if (n) spot(n.x, n.z, r); }
    }
    return out;
  }
  const at = P;
  switch (name) {
    case 'missile': { // homing on the marked enemy, moving on to the nearest one when it falls
      const hp = new Map(), gone = new Set(), foe = P.foe && !P.foe.dead ? P.foe : nearestEnemy(P.x, P.z, 30);
      if (foe) { const [dx, dz] = aimDir(foe), d = Math.hypot(foe.x - P.x, foe.z - P.z); out.lane = { dx, dz, width: 0.5, len: rayStop(P.x, P.z, dx, dz, d) }; }
      for (let i = 0; foe && i < s.n; i++) {
        const e = missileTarget(foe, gone);
        if (!e) break;
        if (!aimPoint(e)) { out.target ||= e; break; } // they burst on a pillar or crate in the way
        out.target ||= e; out.hits.add(e);
        hp.set(e, (hp.get(e) ?? e.hp) - s.dmg); if (hp.get(e) <= 0) gone.add(e);
      }
      return out;
    }
    case 'icewall': { const c = { x: P.x + P.fx * 2.4, z: P.z + P.fz * 2.4 }, h = s.len / 2; out.lane = { x: c.x + P.fz * h, z: c.z - P.fx * h, dx: -P.fz, dz: P.fx, width: 0.6, len: s.len }; return out; }
    case 'flash': case 'blink': {
      const [dx, dz] = moveDir();
      if (name === 'blink') { hit(within(P.x, P.z, s.radius)); out.spots.push({ x: P.x + dx * s.dist, z: P.z + dz * s.dist, r: 0.9 }); return out; }
      out.lane = { dx, dz, width: 1, len: s.dist };
      hit(alive.filter(e => { const t = clamp((e.x - P.x) * dx + (e.z - P.z) * dz, 0, s.dist); return Math.hypot(e.x - (P.x + dx * t), e.z - (P.z + dz * t)) < 1 + e.r; }));
      return out;
    }
    case 'frost': spot(P.x, P.z, s.radius * (rune('frost') === 'wide' ? 1.6 : 1)); if (pk === 'totem>frost') for (const al of allies) if (al.kind === 'totem') spot(al.x, al.z, s.radius); return out;
    case 'ward': case 'blizzard': spot(P.x, P.z, s.radius); return out;
    case 'coldsnap': case 'insight': case 'shatter': case 'frostbloom': spot(P.x, P.z, ec.r); return out;
    case 'repulse': case 'slam': spot(at.x, at.z, ec.r); return out;
    case 'drain': out.spots.push({ x: P.x, z: P.z, r: s.range }); hit(alive.map(e => [Math.hypot(e.x - P.x, e.z - P.z), e]).filter(([d]) => d < s.range).sort((p, q) => p[0] - q[0]).slice(0, s.targets).map(([, e]) => e)); return out;
    case 'storm': case 'overgrowth': case 'super': case 'icebreak': hit(alive); return out;
    case 'overload': alive.forEach(e => (alive.length === 1 ? out.hits : out.maybe).add(e)); return out; // random strikes
    case 'combust': for (const e of alive) if (e.burn > 0) { out.spots.push({ x: e.x, z: e.z, r: 1.8 }); hit(within(e.x, e.z, 1.8)); } return out;
    case 'totem': case 'rod': case 'sentinel': case 'stormseed': out.spots.push({ x: P.x + P.fx * 1.2, z: P.z + P.fz * 1.2, r: s.range || 1.4 }); return out;
  }
  if (SPELLS[name]?.el === 'arcane' && s.block) spot(at.x, at.z, 2); // arcane wards leave a sigil trap around you
  else out.spots.push({ x: P.x, z: P.z, r: 1.4 });
  return out;
}

// Movement input as [x, z, length]: joystick plus keyboard.
function moveVec() {
  let x = joy.x, z = joy.y;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1; if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) z -= 1; if (keys.has('s') || keys.has('arrowdown')) z += 1;
  const l = Math.hypot(x, z);
  return l > 1 ? [x / l, z / l, 1] : [x, z, l];
}
// The way you are moving, or the way you face when standing still.
function moveDir() { const [x, z, l] = moveVec(); return l > 0.2 ? [x / l, z / l] : [P.fx, P.fz]; }
// Which enemy you turn to: the nearest, leaning toward the way you move so you can choose between them.
// Enemies behind a pillar count as much farther, and the current one is kept unless another is clearly better.
const LEAN = 0.25, KEEP = 0.8, BEHIND_PILLAR = 2.5, SLASH_TURN = 0.25;
function pickFoe() {
  const [mx, mz] = moveVec();
  let best = null, bv = Infinity;
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 0.01;
    const v = Math.max(0.1, d - e.r) * (1 - LEAN * (dx * mx + dz * mz) / d) * (e === P.foe ? KEEP : 1) * (aimPoint(e) ? 1 : BEHIND_PILLAR);
    if (v < bv) { bv = v; best = e; }
  }
  return best;
}
function updateFacing(mx, mz, ml, dt) {
  const drawing = pad.strokes.length > 0, held = drawing && P.locked;
  P.lockT = held ? P.lockT + dt : 0; P.locked = drawing;
  if (held && P.foe && !P.foe.dead) return; // locked; only a fallen target lets you turn to another
  if (P.slashTurn > 0) { P.slashTurn -= dt; if (!drawing) return; } // finish the swing first
  P.foe = pickFoe();
  if (P.foe) [P.fx, P.fz] = aimDir(P.foe);
  else if (!drawing && ml > 0.15) { P.fx = mx / ml; P.fz = mz / ml; }
}

// ---------- ground preview while drawing ----------
let draftSpell = null, aimView = null;
const FAN_N = 120, flatMesh = (verts, index, colors) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3)); g.setIndex(index);
  const mat = add(0xffffff, 1); if (colors) { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3)); mat.vertexColors = true; }
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; scene.add(m); return m;
};
const steps = [...Array(FAN_N).keys()];
// the fan fades in from your feet to its edge; the line around it is one strip: side, arc, side
const fanFill = flatMesh(FAN_N + 2, steps.flatMap(i => [0, i + 1, i + 2]), [0.25, 0.25, 0.25, ...Array((FAN_N + 1) * 3).fill(1)]);
const fanEdge = flatMesh((FAN_N + 3) * 2, [...Array(FAN_N + 2).keys()].flatMap(i => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]));
const laneMesh = flatMesh(4, [0, 1, 2, 1, 3, 2]);
const arrow = flatMesh(6, [0, 1, 2, 1, 3, 2, 0, 2, 4, 2, 5, 4]);
const wallDist = (x, z, dx, dz) => Math.max(0, Math.min(dx ? ((dx > 0 ? RW / 2 : -RW / 2) - x) / dx : 99, dz ? ((dz > 0 ? RH / 2 : -RH / 2) - z) / dz : 99));
const setVerts = (m, pts, y) => { const p = m.geometry.attributes.position; pts.forEach(([x, z], i) => p.setXYZ(i, x, y, z)); p.needsUpdate = true; };
function drawFan(half, range, over) {
  const base = Math.atan2(P.fz, P.fx), out = [], inn = [], edge = sight.fit ? 0.17 : 0.1; // thicker when the camera is far
  for (let i = 0; i <= FAN_N; i++) {
    const a = base - half + 2 * half * i / FAN_N, c = Math.cos(a), d = Math.sin(a), l = Math.min(over ? range : rayStop(P.x, P.z, c, d, range), wallDist(P.x, P.z, c, d));
    out.push([P.x + c * l, P.z + d * l]); const li = Math.max(0, l - edge); inn.push([P.x + c * li, P.z + d * li]);
  }
  setVerts(fanFill, [[P.x, P.z], ...out], 0.06);
  const w = edge, s0 = [P.x - Math.sin(base - half) * w, P.z + Math.cos(base - half) * w], s1 = [P.x + Math.sin(base + half) * w, P.z - Math.cos(base + half) * w];
  setVerts(fanEdge, [[P.x, P.z], s0, ...out.flatMap((o, i) => [o, inn[i]]), [P.x, P.z], s1], 0.07);
}
const spotPool = [], footPool = [], footGeo = new THREE.RingGeometry(0.76, 1, 36);
function poolItem(pool, i, ringGeo, y) {
  while (pool.length <= i) {
    const g = new THREE.Group(), ring = new THREE.Mesh(ringGeo, add(0xffffff, 0.7)), disc = new THREE.Mesh(G.circle, add(0xffffff, 0.12));
    for (const m of [ring, disc]) { m.rotation.x = -Math.PI / 2; g.add(m); } ring.position.y = y + 0.02; disc.position.y = y;
    g.userData = { ring: ring.material, disc: disc.material }; scene.add(g); pool.push(g);
  }
  pool[i].visible = true; return pool[i];
}
function updatePreview(t) {
  const live = state === 'room' && !paused, n = live && P.locked ? draftSpell : null;
  for (const m of [fanFill, fanEdge, laneMesh, arrow, ...spotPool, ...footPool]) m.visible = false;
  aimView = null;
  if (!live) return;
  // A small arrow at your feet always shows which way you face; it lights up while the aim is locked.
  const tipD = 1.15, q = (f, r) => [P.x + P.fx * f - P.fz * r, P.z + P.fz * f + P.fx * r];
  setVerts(arrow, [q(tipD - 0.2, 0), q(tipD - 0.42, 0.34), q(tipD + 0.12, 0), q(tipD - 0.2, 0.42), q(tipD - 0.42, -0.34), q(tipD - 0.2, -0.42)], 0.08);
  arrow.visible = true; arrow.material.opacity = P.locked ? 0.95 : 0.4;
  if (!P.locked) { // which enemy you will aim at if you start drawing now
    if (P.foe && !P.foe.dead) { const g = poolItem(spotPool, 0, G.ring, 0.09), u = g.userData, r = P.foe.r + 0.3; g.position.set(P.foe.x, 0, P.foe.z); g.scale.set(r, 1, r); u.ring.color.set(0xffffff); u.disc.color.set(0xffffff); u.ring.opacity = aimPoint(P.foe) ? 0.55 : 0.18; u.disc.opacity = 0; }
    return;
  }
  if (!n) { // no spell recognized yet: only the direction, no promise of what it hits
    if (P.lockT > 0.15) { drawFan(24 * Math.PI / 180, 3); fanFill.visible = true; fanFill.material.color.set(0xffffff); fanFill.material.opacity = 0.14; }
    return;
  }
  const sp = SPELLS[n], mod = modFor(n, pad.meta()), held = hand?.slots.filter(c => c && c.name === n && c.cool <= 0) || [];
  const s = { ...stats(n, held.some(c => c.up) ? 2 : 1) }; shapeStats(s, mod, sp);
  const v = aimView = spellPlan(n, s, mod, primeNow(n).pk), pulse = Math.sin(t * 8);
  if (v.fan) {
    drawFan(v.fan.half, v.fan.range, v.fan.over); fanFill.visible = fanEdge.visible = true;
    fanFill.material.color.set(sp.color); fanEdge.material.color.set(sp.color);
    fanFill.material.opacity = 0.2; fanEdge.material.opacity = v.hits.size ? 0.7 : 0.35;
  }
  if (v.lane) {
    const { x = P.x, z = P.z, dx, dz, width: w } = v.lane, l = Math.min(v.lane.len, wallDist(x, z, dx, dz));
    setVerts(laneMesh, [[x - dz * w, z + dx * w], [x + dz * w, z - dx * w], [x - dz * w + dx * l, z + dx * w + dz * l], [x + dz * w + dx * l, z - dx * w + dz * l]], 0.075);
    laneMesh.visible = true; laneMesh.material.color.set(sp.color); laneMesh.material.opacity = 0.3 + pulse * 0.06;
  }
  v.spots.forEach((o, i) => { const g = poolItem(spotPool, i, G.ring, 0.07), u = g.userData; g.position.set(o.x, 0, o.z); g.scale.set(o.r, 1, o.r); u.ring.color.set(sp.color); u.disc.color.set(sp.color); u.ring.opacity = 0.45 + pulse * 0.2; u.disc.opacity = 0.12; });
  [...v.hits, ...v.maybe].forEach((e, i) => {
    const sure = v.hits.has(e), g = poolItem(footPool, i, footGeo, 0.1), u = g.userData, r = e.r + 0.35 + (sure ? pulse * 0.05 : 0);
    g.position.set(e.x, 0, e.z); g.scale.set(r, 1, r); u.disc.color.set(sp.color); u.ring.opacity = sure ? 0.95 : 0.35; u.disc.opacity = sure ? 0.5 : 0.15;
  });
}

// ---------- long-press a hand card: slow motion + big card ----------
let peek = null, peekSlow = 1;
function cardInfoHtml(name, up) {
  const sp = SPELLS[name];
  if (name === 'hex') return `<span class="k">Curse</span><span class="t">Hex</span><span class="d">${esc(sp.desc)}</span>`;
  return `<canvas width="150" height="150" data-fx="${name}"></canvas>
    <span class="k">${sp.cost} MP</span><span class="t">${esc(sp.name)}${up ? '+' : ''}</span>
    <span class="d">${kw(statLine(name, up ? 2 : 1))}</span>${kwBox(spellKeys(name))}`;
}
const HOLD = 450, LINGER = 1400; // ms to hold a card before it opens; ms it stays open after the finger lifts
function openPeek(c, slot = -1) {
  const el = $('peek'), can = slot >= 0 && c.name !== 'hex' && !(c.cool > 0);
  el.innerHTML = `${can ? `<button class="keepb${c.kept ? ' on' : ''}">${c.kept ? 'Let go' : 'Keep'}</button>` : ''}<div class="card big">${cardInfoHtml(c.name, c.up)}</div>`;
  el.classList.remove('hidden'); peek = c; peekSlow = 0.2; startFx(el);
}
function closePeek() { if (!peek) return; peek = null; peekSlow = 1; $('peek').classList.add('hidden'); $('peek').innerHTML = ''; }
// Holding a hand card opens it. "Keep" is on the card's side of the panel: slide onto it and lift, or lift and tap it.
// Sideways the hand lies over the pad, so a touch there is always ink first: a tap or a stroke draws, and nothing opens while a drawing is under way.
{
  let holdT = null, holdId = null, sx = 0, sy = 0, slot = -1, lingerT = null;
  const shut = () => { clearTimeout(lingerT); lingerT = null; closePeek(); };
  const onKeep = e => { const r = $('peek').querySelector('.keepb')?.getBoundingClientRect(); return !!r && e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6; };
  const pick = () => { const i = hand ? hand.slots.indexOf(peek) : -1; shut(); if (i >= 0) keepCard(i); };
  window.addEventListener('pointerdown', e => {
    if (!peek || holdId !== null) return;
    if (onKeep(e)) { e.stopPropagation(); e.preventDefault(); pick(); } else shut(); // any other touch closes the card and does its own job
  }, true);
  for (const zone of [$('padzone'), $('joyzone'), $('hand')]) zone.addEventListener('pointerdown', e => {
    if (state !== 'room' || !hand || holdId !== null) return;
    if (zone === $('padzone') && (pad.id !== null || pad.strokes.length)) return;
    const tiles = [...$('hand').querySelectorAll('.hc')];
    const i = tiles.findIndex(t => { const r = t.getBoundingClientRect(); return e.clientX >= r.left - 4 && e.clientX <= r.right + 4 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 4; });
    if (i < 0) return;
    const c = i < hand.slots.length ? hand.slots[i] : hand.queue[i - hand.slots.length];
    if (!c) return;
    holdId = e.pointerId; sx = e.clientX; sy = e.clientY; slot = i < hand.slots.length ? i : -1;
    clearTimeout(holdT); holdT = setTimeout(() => { holdT = null; if (state !== 'room') return; if (zone === $('padzone')) pad.cancel(); openPeek(c, slot); }, HOLD);
  }, true);
  window.addEventListener('pointermove', e => {
    if (e.pointerId !== holdId) return;
    if (holdT && Math.hypot(e.clientX - sx, e.clientY - sy) > 6) { clearTimeout(holdT); holdT = null; }
    if (peek) $('peek').querySelector('.keepb')?.classList.toggle('hot', onKeep(e));
  }, true);
  const end = e => {
    if (e.pointerId !== holdId) return;
    clearTimeout(holdT); holdT = null; holdId = null;
    if (!peek) return;
    if (e.type === 'pointerup' && onKeep(e)) pick(); else { clearTimeout(lingerT); lingerT = setTimeout(shut, LINGER); }
  };
  window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true);
}

// Relics that give MP back for a card cast from the hand.
function castPays(grade) {
  let n = 0;
  if (has('inkpot') && grade === 'perfect') n++;
  if (has('quill') && ++P.quill % 3 === 0) n++;
  if (n) refund(n);
}
function castFromHand(name, grade = 'good') {
  const sp = SPELLS[name];
  if (!run.spells[name]) { padMsg(`${sp.name}?`, "You haven't learned this spell yet", '#f2a59c'); sfx('fail'); return false; }
  const i = hand ? inkPick(name) : -1;
  if (i < 0) {
    const cooling = hand?.slots.find(c => c && c.name === name);
    const q = hand ? hand.queue.findIndex(c => c.name === name) : -1;
    if (cooling) padMsg(`${sp.name} is recharging`, `Back in ${cooling.cool.toFixed(1)} s`, '#f3e2d3');
    else if (q >= 0) padMsg('Not in your hand', `${sp.name} is ${q ? `${q + 1} cards away` : 'the next card'}`, '#f3e2d3');
    else padMsg('Not in your deck', `Add a ${sp.name} card to cast it`, '#f3e2d3');
    sfx('fail'); return false;
  }
  const lvl = hand.slots[i].up ? 2 : 1;
  P.lastDrop = has('lastdrop') && hand.slots[i].wear === 1;
  const ok = cast(name, grade, lvl);
  P.lastDrop = false;
  if (!ok) return false;
  const twin = grade === 'perfect' && !CIRCLES[name] && !['shuffle', 'quick'].includes(name) && circleOn('twincircle');
  if (twin) { for (let k = 1; k <= twin.n; k++) { setTimeout(() => circleFlash(twin), 300 * k); castAgain(name, lvl, 1, 300 * k, k > 1 ? 'Again!' : 'Twice!'); } if (twin.s.mp) refund(twin.s.mp); }
  if (P.echoNext) { P.echoNext = false; const ex = P.fx, ez = P.fz; setTimeout(() => { if (state !== 'room') return; const m = run.mp, [fx, fz] = [P.fx, P.fz]; run.mp = Math.max(m, sp.cost); P.fx = ex; P.fz = ez; cast(name, grade, lvl); P.fx = fx; P.fz = fz; run.mp = m; num(P.x, 2.6, P.z, 'Echo!', '#3d97f0', true); hud(); }, 280); }
  castPays(grade);
  playCard(i, ONCE.includes(name));
  beatCast(name, lvl, twin ? twin.n : 0);
  if (CIRCLES[name]) padMsg(sp.name, CIRCLES[name].sub, CIRCLES[name].color);
  else if (!ok.prime) padMsg(grade === 'perfect' ? `Perfect ${sp.name}!` : sp.name, grade === 'perfect' ? 'Critical: 150% power' : grade === 'rough' ? 'Rough drawing: 50% power' : '', grade === 'perfect' ? '#f2a59c' : sp.color);
  return ok;
}

// ---------- deck and hand (Clash Royale style cycling) ----------
// At room start the deck is shuffled into a queue. You hold 4 cards; a cast
// card goes to the back of the queue and the next one slides into its slot.
// With 4 cards or fewer there is nothing to draw, so cast cards recharge.
const HAND = 4, HEX_MAX = 3, RECHARGE = 1.5, HEX_CASTS = 2;
let hand = null, cardId = 0;
// Deck entries are strings; an upgraded copy ends in '+', e.g. 'fireball+'.
const cBase = c => c.replace(/\+$/, ''), cUp = c => c.endsWith('+');
const cardTitle = c => SPELLS[cBase(c)].name + (cUp(c) ? '+' : '');
const newCard = str => ({ name: cBase(str), up: cUp(str), id: ++cardId, hex: str === 'hex' ? HEX_CASTS : 0, cool: 0 });
function initHand() {
  hand = { slots: Array(HAND).fill(null), queue: shuffle(run.deck.map(newCard)), ver: 0 };
  // Tutorial: make sure a Fireball starts in hand, since the tip asks for a circle.
  if (run.tutorial) { const f = hand.queue.findIndex(c => c.name === 'fireball'); if (f >= HAND) hand.queue.unshift(...hand.queue.splice(f, 1)); }
  const mark = has('bookmark') && run.marked ? hand.queue.findIndex(c => c.name === cBase(run.marked) && c.up === cUp(run.marked)) : -1;
  const extra = mark >= 0 && hand.queue.length > HAND ? hand.queue.splice(mark, 1)[0] : null;
  refillHand();
  if (extra) { extra.kept = true; hand.mark = extra.id; hand.slots.push(extra); }
  run.marked = null;
  if (deckHas('nature')) plantTree();
}
function refillHand() {
  for (let i = 0; i < hand.slots.length; i++) if (!hand.slots[i] && hand.queue.length) hand.slots[i] = hand.queue.shift();
  while (hand.slots.length > HAND && !hand.slots[hand.slots.length - 1]) hand.slots.pop();
  hand.ver++;
}
// The Bookmark's 5th slot goes away with its card. What was drawn into it is next in line again.
function closeMark() {
  if (!hand.mark || hand.slots[HAND]?.id === hand.mark) return;
  hand.mark = 0;
  if (hand.quick > 0) return; // Quick Draw holds the slot open for its own casts
  const [c] = hand.slots.splice(HAND, 1); if (c) hand.queue.unshift(c);
}
function playCard(i, burn = false) {
  const c = hand.slots[i]; hand.cast = c.id; const worn = wearHand(i);
  // only hexes already sitting in the hand count this cast
  const expired = hand.slots.map((h, j) => j !== i && h && h.name === 'hex' && --h.hex <= 0);
  if (burn) { hand.slots[i] = hand.queue.shift() || null; if (!CIRCLES[c.name]) num(P.x, 3, P.z, `${SPELLS[c.name].name} used up`, '#ff9875'); }
  else if (hand.queue.length) { hand.queue.push(c); hand.slots[i] = hand.queue.shift(); }
  else c.cool = RECHARGE;
  // Quick Draw: the 5th slot lasts a few casts, then that card goes back in line.
  if (hand.quick > 0 && --hand.quick <= 0 && hand.slots.length > HAND) { const [x] = hand.slots.splice(hand.slots[HAND]?.kept ? HAND - 1 : HAND, 1); if (x) hand.queue.push(x); }
  hand.slots.forEach((h, j) => {
    if (!expired[j]) return;
    if (hand.queue.length) { h.hex = HEX_CASTS; hand.queue.push(h); hand.slots[j] = hand.queue.shift(); }
    else hand.slots[j] = null; // nothing to swap in: the hex just fades
    emit(P.x, 1.4, P.z, { n: 14, color: '#d8887b', speed: 3, up: 3, life: 0.5 });
  });
  blowAway(worn);
  closeMark();
  refillHand();
  tearCasts(worn);
}
function addHex() {
  if (!hand || state !== 'room') return;
  if ([...hand.slots, ...hand.queue].filter(c => c && c.name === 'hex').length >= HEX_MAX) return;
  const c = newCard('hex'), empty = hand.slots.indexOf(null);
  if (empty >= 0) hand.slots[empty] = c; else hand.queue.unshift(c);
  hand.ver++;
  padMsg('Hexed!', `A curse card is ${empty >= 0 ? 'in your hand' : 'next in line'}. Cast ${HEX_CASTS} spells to shake it off`, '#e8d5c8');
  emit(P.x, 1.2, P.z, { n: 18, color: '#95574d', speed: 3, up: 2, life: 0.6 });
}
function tickHand(dt) {
  if (!hand) return;
  tickInk();
  for (const c of hand.slots) if (c && c.cool > 0) { c.cool -= dt; if (c.cool <= 0) { c.cool = 0; c.id = ++cardId; hand.ver++; } }
}
// ---------- fading ink ----------
// Each cast burns one crystal off every other card in the hand. A card with none left tears and goes to the
// back of the deck and the next one comes. Time and slashes burn nothing. One card can be kept: it does not
// burn until you cast or release it. A card in the queue has none and gets them on arrival.
const SIDES = 4; // casts a card lasts
function tickInk() {
  for (const c of hand.queue) { c.wear = 0; c.kept = false; }
  for (const c of hand.slots) {
    if (!c || c.name === 'hex') continue; // a curse never burns
    if (c.cool > 0) { c.wear = 0; c.kept = false; } else if (!(c.wear > 0)) c.wear = SIDES;
  }
}
// The cards that lose their last crystal when slot i is cast. A card drawn by this very cast has none yet and is spared.
function wearHand(i) {
  const cast = hand.slots[i], burn = keeperAlive('keeperTear') ? 2 : 1; cast.wear = 0; cast.kept = false;
  return hand.slots.filter(c => c && c !== cast && c.name !== 'hex' && !c.kept && c.wear > 0 && (c.wear -= burn) <= 0);
}
function blowAway(worn) {
  hand.blown = new Set(worn.map(c => `${c.id}`));
  for (const c of worn) {
    const j = hand.slots.indexOf(c); if (j < 0) continue;
    if (hand.queue.length) { hand.queue.push(c); hand.slots[j] = hand.queue.shift(); }
    else c.cool = RECHARGE * 2; // a tiny deck has nothing to draw: the same card comes back
  }
}
// With several copies, cast the most burnt one first, and the kept one last.
function inkPick(name) {
  const own = hand.slots.map((c, i) => ({ c, i })).filter(({ c }) => c && c.name === name && c.cool <= 0);
  own.sort((a, b) => !!a.c.kept - !!b.c.kept || !!b.c.up - !!a.c.up || a.c.wear - b.c.wear);
  return own.length ? own[0].i : -1;
}
function keepCard(i, quiet) {
  const c = hand?.slots[i];
  if (!c || c.cool > 0 || state !== 'room' || paused) return;
  if (c.name === 'hex') { padMsg('A Hex cannot be kept', '', '#f3e2d3'); sfx('fail'); return; }
  const on = !c.kept;
  for (const o of hand.slots) if (o) o.kept = false;
  c.kept = on; sfx(on ? 'coin' : 'slash');
  if (!quiet) padMsg(on ? `${SPELLS[c.name].name} kept` : 'Let go', on ? 'It will not tear' : '', '#fff3ee');
  if (on) learned('keep');
}
// The Keep button by the drawing thumb: it keeps the card that tears next. Tap again for the next card, after the last one it lets go.
function keepNext() {
  if (!hand || state !== 'room' || paused) return;
  const left = c => c.wear > 0 ? c.wear : SIDES, list = hand.slots.filter(c => c && c.name !== 'hex' && !(c.cool > 0)).sort((a, b) => left(a) - left(b) || hand.slots.indexOf(a) - hand.slots.indexOf(b));
  const at = list.findIndex(c => c.kept), c = at < 0 ? list[0] : list[at + 1] || list[at]; // past the last one: let go of it
  if (c) keepCard(hand.slots.indexOf(c), true); // the card itself lights up
}
let keepV = '';
function keepUi() {
  const kept = hand?.slots.find(c => c?.kept), soon = !kept && hand?.slots.some(c => c && c.name !== 'hex' && c.wear === 1), v = `${kept?.id || ''}/${soon}`;
  if (v === keepV) return; keepV = v; const b = $('keepbtn');
  b.classList.toggle('on', !!kept); b.classList.toggle('soon', !!soon); b.querySelector('small').textContent = kept ? 'Kept' : 'Keep';
}
$('keepbtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); keepNext(); });
function inkUi(tile, c) {
  const n = c && c.name !== 'hex' && c.wear > 0 ? c.wear : SIDES;
  if (tile.dataset.sides !== `${c?.id}/${n}`) {
    const same = tile.dataset.sides?.split('/')[0] === `${c?.id}`; tile.dataset.sides = `${c?.id}/${n}`;
    tile.classList.toggle('fresh', !same); // a new card starts whole, without the burning animation
    tile.querySelectorAll('.burn .pip').forEach((p, i) => p.classList.toggle('off', i >= n));
  }
  const worn = `${SIDES - n}`;
  if (tile.dataset.worn !== worn) {
    tile.dataset.worn = worn; tile.querySelector('.slot').style.clipPath = WORN_CUT[worn];
    tile.style.setProperty('--flap', c && c.name !== 'hex' ? cardColors(c.name).at(-1) : '');
  }
  tile.classList.toggle('last', n === 1);
  tile.classList.toggle('kept', !!c?.kept);
}
function drawHex(cv) {
  const g = cv.getContext('2d'), w = cv.width;
  g.clearRect(0, 0, w, w);
  g.fillStyle = '#3d2a29'; g.strokeStyle = '#95574d'; g.lineWidth = w / 16;
  g.beginPath(); g.moveTo(w / 2, w * 0.06); g.lineTo(w * 0.9, w * 0.3); g.lineTo(w * 0.8, w * 0.8); g.lineTo(w / 2, w * 0.95); g.lineTo(w * 0.2, w * 0.8); g.lineTo(w * 0.1, w * 0.3); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = '#e8d5c8'; g.lineWidth = w / 26; g.lineCap = g.lineJoin = 'round';
  for (const crack of [[[0.5, 0.12], [0.44, 0.34], [0.56, 0.46], [0.42, 0.62], [0.5, 0.88]], [[0.56, 0.46], [0.74, 0.52], [0.88, 0.46]], [[0.44, 0.34], [0.26, 0.3]], [[0.42, 0.62], [0.22, 0.72]]]) {
    g.beginPath(); crack.forEach(([x, y], j) => j ? g.lineTo(x * w, y * w) : g.moveTo(x * w, y * w)); g.stroke();
  }
}
const BURNERS = ['kindle', 'lance', 'firering', 'cinders', 'meteor', 'plasma'];
const HEATED = ['fireball', 'guardflame', 'twinflame', 'frostfire', ...BURNERS]; // cards with a number that Heat raises
// What a hand card does, at a glance: up to two icons with their number.
function handStat(id, lv) {
  const s = stats(id, lv), n = Math.round(s.dmg), hot = heatLv() > 0;
  const burn = ['flame', `${burnDmg()}`, hot]; // what Burn does a second; hot = raised by Heat, shown brighter
  const own = { mend: [['heal', `${Math.round(s.heal * 100)}%`]], focus: [['mana', `+${s.mp}`]], shuffle: [['cards', 'new']], empower: [['buff', `x${s.n}`]], haste: [['move', `${s.time}s`]], quick: [['cards', '5']], overcharge: [['buff', `${s.time}s`]],
    chrono: [['slow', `${s.time}s`]], coldsnap: [['slow', `${s.time}s`]], icewall: [['block', `${s.time}s`]], frostbloom: [['slow', `${s.time}s`]], wildfire: [['status', `${s.burn}s`]], overgrowth: [['slow', `${s.root}s`], ['heal', '']],
    tearcircle: [['cards', `${TEAR_EVERY}rd`]], twincircle: [['echo', 'x2']], strokecircle: [['target', '+1']],
    wildheat: [['flame', `+${s.heat / HEAT_STEP}`]], icebreak: [['area', `${BREAK_DMG}`]],
    slam: [['area', `${Math.round((s.mul || 0) * 100)}%`], ['block', '']], stormseed: [['summon', '1']], combust: [['area', `${n}+`]], frostfire: [['area', `${n + 2}`], burn], frost: [['area', `${n}`], ['slow', '']], blizzard: [['area', `${n}`], ['slow', '']], sentinel: [['summon', `${n}`], ['slow', '']],
    snare: [['pierce', `${n}`], ['slow', '']], seed: [['area', `${n}`], ['slow', '']], insight: [['area', `${n}`], ['cards', '']], drain: [['heal', ''], ['chain', `${n}`]], blink: [['move', ''], ['area', `${n}`]], flash: [['move', ''], ['pierce', `${n}`]],
    missile: [['target', `${n}x${s.n}`]], twinflame: [['target', `${n}x2`], burn], storm: [['chain', `${n}x${s.waves}`]], overload: [['chain', `${n}x${s.n}`]], blades: [['summon', `${n}`]], ward: [['block', `${s.block}`]], repulse: [['block', `${s.block}`], ['pierce', '']] }[id];
  if (own) return own;
  const kind = SUMMONS.includes(id) ? 'summon' : ['lightning', 'spark', 'static', 'plasma', 'shatterstorm'].includes(id) ? 'chain' : id === 'lance' ? 'pierce' : ['fireball', 'meteor', 'firering', 'cinders', 'shatter', 'gravity'].includes(id) ? 'area' : 'target';
  const extra = { jolt: 'status', shard: 'slow', qfire: 'cards', wardinsight: 'cards', static: 'mana', shell: 'mana', spiked: 'pierce', glacier: 'slow', frostarmor: 'slow', livingward: 'heal', capacitor: 'chain', ember: 'target', mirror: 'echo' }[id];
  return [...(s.dmg ? [[kind, `${n}`, hot && id === 'fireball']] : []), ...(s.block ? [['block', `${s.block}`, hot && id === 'guardflame']] : []), ...(BURNERS.includes(id) ? [burn] : []), ...(extra ? [[extra, '']] : [])].slice(0, 2);
}
// The outline of every card: straight sides between four thorns. i = inset, h = height at width 100, t = how far the thorns stick out.
const thornPts = (i, h, t) => [[i, i], [i + 13, i + t], [87 - i, i + t], [100 - i, i], [100 - i - t, i + 13], [100 - i - t, h - i - 13], [100 - i, h - i], [87 - i, h - i - t], [i + 13, h - i - t], [i, h - i], [i + t, h - i - 13], [i + t, i + 13]];
const INK = '#2a1412'; // shapes on a card are drawn in this
const thornPath = pts => `M${pts.map(p => p.join(' ')).join('L')}Z`;
// A card in the element's own colour (paper if it has none); a fusion card is split between its two.
function cardColors(id) { const sp = SPELLS[id], k = cardKind(id); return k === 'fusion' ? sp.pair.split('+').map(e => ELEMS[e].color) : k === 'neutral' ? ['#f3e2d3', '#f3e2d3'] : [ELEMS[k].color, ELEMS[k].color]; }
// A hand card is the same card as in your deck (spellCard), without the text.
function cardFace(el, c) {
  el.dataset.id = c ? c.id : '';
  const hex = !!c && c.name === 'hex';
  el.classList.toggle('empty', !c); el.classList.toggle('hexc', hex);
  el.querySelector('.slot').innerHTML = !c ? '' : spellCard(c.name, { hand: true, still: true, lv: c.up ? 2 : 1, title: cardTitle(c.up ? `${c.name}+` : c.name), gem: hex ? c.hex : null });
  if (!c) return;
  if (hex) drawHex(el.querySelector('.gl')); else drawGlyph(el.querySelector('.gl'), c.name, false, INK, !el.classList.contains('next')); // the two next cards are too small for stroke numbers
  fitCards(el);
}
let handVer = -1;
// What a card has left: small crystals just below it, one per cast. A used one is split by a crack and dull.
// The card itself tears along: with every used crystal its edge rips further, and before the last one a corner hangs loose.
// Points on the 100 x 140 card, clockwise. The tears stay clear of the shape, the name, the MP cost and the effect strip.
const TEARS = {
  top: [[56, 3], [60, 9], [57, 15], [64, 8], [66, 3]],
  corner: [[66, 4], [74, 9], [79, 17], [87, 20], [90, 30], [97, 33]],
  right: [[97, 52], [88, 56], [92, 60], [83, 64], [93, 66], [97, 69]],
  left: [[3, 84], [9, 80], [6, 76], [17, 73], [8, 69], [3, 66]],
  gash: [[3, 85], [10, 81], [7, 77], [20, 72], [9, 68], [3, 63]],
};
const tearCut = (top, right, left) => { // the outline that is left of the card, 15 wider all round for its thorns and cost
  const out = (pts, edge) => pts.length ? [edge(pts[0]), ...pts, edge(pts.at(-1))] : [], T = TEARS;
  const up = ([x]) => [x, -15], rt = ([, y]) => [115, y], lf = ([, y]) => [-15, y];
  const head = top === 'corner' ? [up(T.corner[0]), ...T.corner, rt(T.corner.at(-1))] : [...out(top ? T.top : [], up), [115, -15]];
  return `polygon(${[[-15, -15], ...head, ...out(right ? T.right : [], rt), [115, 165], [-15, 165], ...out(left ? T[left] : [], lf)].map(([x, y]) => `${x}% ${(y / 1.4).toFixed(1)}%`).join(',')})`;
};
const WORN_CUT = ['', tearCut('', true, ''), tearCut('top', true, 'left'), tearCut('corner', true, 'gash')];
const tearRim = (name, cls) => `<path class="rim ${cls}" d="M${TEARS[name].map(p => p.join(' ')).join('L')}"/>`;
const BURN = `<svg class="burn" viewBox="0 0 100 140" aria-hidden="true">${tearRim('right', 'w1 w2 w3')}${tearRim('top', 'w2')}${tearRim('left', 'w2')}${tearRim('corner', 'w3')}${tearRim('gash', 'w3')}<path class="flap w3" d="M66 4L87 4 100 0 96 13V33L90 30 87 20 79 17 74 9Z"/>${[0, 1, 2, 3].map(k => `<g class="pip" transform="translate(${20 + k * 20} 149.500)"><path class="whole" d="M0-8L7 0 0 8-7 0Z"/><path class="split" d="M-1.500-8L-8.500 0-2.500 7-3.500 2.500-.5 0-3-3.500ZM2.500-7L8.500 0 1.500 8 0 3.500 3 .5 .5-3Z"/></g>`).join('')}</svg>`;
const NEXTS = 2; // how many coming cards are shown
// Rebuilds changed tiles when the hand changes; dims cards you can't afford each frame.
// ---- Seeing the cards move: where each card was before a change, and how it gets to its new place ----
const handBoxes = () => [...$('hand').querySelectorAll('.hc')].filter(t => t.dataset.id && !t.classList.contains('hidden')).map(t => ({ id: t.dataset.id, q: t.getBoundingClientRect(), el: t }));
function ghostOf(t) {
  const g = t.cloneNode(true), from = t.querySelectorAll('canvas');
  g.querySelectorAll('canvas').forEach((c, i) => { if (from[i].width) c.getContext('2d').drawImage(from[i], 0, 0); });
  g.querySelectorAll('.nx, u, i').forEach(x => x.remove());
  g.className = 'hc ghost';
  return g;
}
// A card with no crystal left breaks: cracks run across it, it bursts into four sharp pieces, they fall.
// Pieces are the same picture cut along the cracks (in % of the card, wide enough for its thorns).
const RIP_LINES = 'M62-6L48 18 60 36 42 55 56 74 40 106M60 36L78 50 106 44M42 55L22 58-6 68';
const RIP_PIECES = [ // outline, then where it flies: x, y in card sizes, turn in degrees
  ['-20% -20%,62% -20%,62% -6%,48% 18%,60% 36%,42% 55%,22% 58%,-20% 68%', -0.45, 0.9, -50],
  ['62% -20%,120% -20%,120% 44%,78% 50%,60% 36%,48% 18%,62% -6%', 0.5, 0.75, 65],
  ['-20% 68%,22% 58%,42% 55%,56% 74%,40% 106%,40% 120%,-20% 120%', -0.3, 1.25, 35],
  ['60% 36%,78% 50%,120% 44%,120% 120%,40% 120%,40% 106%,56% 74%,42% 55%', 0.35, 1.2, -40],
];
const RIP_HOLD = 520; // ms until the new card comes in, so the break is seen first
function tearCard(ghost, q) {
  ghost.querySelector('.burn')?.remove();
  const whole = RIP_PIECES.map((_, i) => i ? ghostOf(ghost) : ghost); // copied before anything is changed
  whole.forEach((g, i) => {
    const [cut, x, y, turn] = RIP_PIECES[i], w = q.width, h = q.height, still = calm.matches;
    g.classList.add('torn'); g.style.cssText = `left:${q.left}px;top:${q.top}px;width:${w}px;height:${h}px;clip-path:polygon(${cut})`;
    g.insertAdjacentHTML('beforeend', `<svg class="rip" viewBox="0 0 100 100" preserveAspectRatio="none"><path pathLength="1" d="${RIP_LINES}"/><path pathLength="1" d="${RIP_LINES}"/></svg>`);
    $('app').append(g);
    const at = (px, py, r, k = 1) => still ? 'none' : `translate(${px * w}px,${py * h}px) rotate(${r}deg) scale(${k})`;
    g.animate([
      { transform: at(0, 0, 0), filter: 'brightness(1)', opacity: 1 },
      { transform: at(0.03, 0, 2), offset: 0.08 }, { transform: at(-0.03, 0, -2), offset: 0.15 },
      { transform: at(0, 0, 0, 1.06), filter: 'brightness(2.2)', offset: 0.22 },
      { transform: at(x * 0.4, y * 0.12 - 0.22, turn * 0.25, 1.06), filter: 'brightness(1)', opacity: 1, offset: 0.42, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: at(x, y, turn), filter: 'brightness(.7)', opacity: 0 },
    ], { duration: 1000, fill: 'both' }).onfinish = () => g.remove();
  });
}
// The cast card flies to the hero, a worn-out card tears. A swept or returned card goes back to the deck, at the right.
// New cards come from Next one by one; the slot of a torn card stays empty for a moment first.
function moveCards(before) {
  const now = handBoxes(); if (!now.length || !now[0].q.width) return;
  const deck = now.at(-1).q, shown = new Set(now.map(c => c.id)), swept = hand.swept, torn = hand.blown || new Set(), tornAt = [], still = calm.matches; hand.swept = false;
  let gone = 0, dealt = 0;
  for (const b of before) {
    if (!b.q.width) continue;
    if (torn.has(b.id)) { tornAt.push(b.q.left); tearCard(b.ghost, b.q); continue; }
    if (shown.has(b.id) || still) continue;
    const g = b.ghost; g.style.cssText = `left:${b.q.left}px;top:${b.q.top}px;width:${b.q.width}px;height:${b.q.height}px`;
    $('app').append(g);
    let to, time = 300, delay = 0;
    if (b.id === `${hand.cast}`) {
      vtmp.set(P.x, 0.8, P.z).project(camera);
      to = `translate(${(vtmp.x * 0.5 + 0.5) * innerWidth - b.q.left - b.q.width / 2}px,${(-vtmp.y * 0.5 + 0.5) * innerHeight - b.q.top - b.q.height / 2}px) scale(.15) rotate(-20deg)`;
    } else { to = `translate(${innerWidth - b.q.left}px,${deck.top - b.q.top}px) scale(.7) rotate(14deg)`; time = 420; delay = swept ? gone++ * 45 : 0; }
    g.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: to, opacity: 0 }], { duration: time, delay, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' }).onfinish = () => g.remove();
  }
  hand.cast = null; hand.blown = null;
  for (const c of now) {
    const was = before.find(b => b.id === c.id), next = c.el.classList.contains('next'), q = c.q;
    if (was && Math.abs(was.q.left - q.left) < 2 && Math.abs(was.q.width - q.width) < 2 && Math.abs(was.q.top - q.top) < 20) continue;
    const from = was ? was.q : { left: innerWidth, top: deck.top, width: deck.width }, fresh = !was || (!next && was.next);
    const wait = tornAt.length && (next || tornAt.some(x => Math.abs(x - q.left) < 4)) ? RIP_HOLD : 0;
    const delay = wait + (was ? 0 : (swept ? 200 : 60) + dealt++ * 70), k = from.width / q.width, dx = from.left - q.left, dy = from.top - q.top;
    if (still) { if (fresh) c.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay, fill: 'backwards' }); continue; }
    // a dealt card grows out of Next, lifts a little on the way, flashes and settles
    c.el.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${k})`, filter: 'brightness(1)', zIndex: 2, easing: 'cubic-bezier(.3,0,.3,1)' },
      { transform: fresh && !next ? `translate(${dx * 0.35}px,${dy * 0.35 - 16}px) scale(${1 + (k - 1) * 0.3})` : `translate(${dx * 0.35}px,${dy * 0.35}px) scale(${1 + (k - 1) * 0.35})`, filter: 'brightness(1)', offset: 0.45 },
      { transform: 'none', filter: fresh ? 'brightness(1.9)' : 'brightness(1)', offset: 0.75 },
      { transform: 'none', filter: 'brightness(1)', zIndex: 2 },
    ], { duration: fresh && !next ? 560 : 340, delay, fill: 'backwards' });
  }
}
const calm = matchMedia('(prefers-reduced-motion:reduce)');
function handUi() {
  const box = $('hand');
  if (!hand || !run) { box.innerHTML = ''; handVer = -1; return; }
  const NS = hand.slots.length, moved = handVer !== hand.ver && state === 'room';
  const before = moved ? handBoxes().map((b, i, all) => ({ ...b, next: b.el.classList.contains('next'), ghost: ghostOf(b.el) })) : null;
  if (box.children.length !== NS + 1) {
    box.innerHTML = Array.from({ length: NS }, (_, i) => `<div class="hc${i >= HAND ? ' extra' : ''}" data-slot="${i}"><div class="slot"></div>${BURN}<i></i><u></u>${i >= HAND ? '<span class="nx"></span>' : ''}</div>`).join('') + `<div class="nexts"><span class="nx">Next</span>${'<div class="hc next"><div class="slot"></div><i></i><u></u></div>'.repeat(NEXTS)}</div>`;
    handVer = -1;
  }
  const tiles = box.querySelectorAll('.hc');
  if (hand.stale) { hand.stale = false; [...hand.slots, ...hand.queue.slice(0, NEXTS)].forEach((c, i) => { if (c && HEATED.includes(c.name) && tiles[i]?.dataset.id === String(c.id)) { cardFace(tiles[i], c); popHot(tiles[i]); } }); }
  if (handVer !== hand.ver) {
    handVer = hand.ver;
    hand.slots.forEach((c, i) => { if (tiles[i].dataset.id !== String(c ? c.id : '')) cardFace(tiles[i], c); else if (c && c.name === 'hex') tiles[i].querySelector('.gem').innerHTML = figures(c.hex); });
    for (let k = 0; k < NEXTS; k++) {
      const nx = hand.queue[k] || null, nt = tiles[NS + k];
      if (nt.dataset.id !== String(nx ? nx.id : '')) cardFace(nt, nx);
      nt.classList.toggle('hidden', !nx);
    }
    box.querySelector('.nexts .nx').classList.toggle('hidden', !hand.queue.length);
    const ex = box.querySelector('.extra .nx'); if (ex) ex.textContent = hand.mark ? 'Bookmark' : hand.quick > 1 ? `${hand.quick} casts` : 'Last cast';
    if (moved) moveCards(before);
  }
  // Primes: cards the last spell would change glow gold and name the combo.
  const nowT = performance.now() / 1000, primer = lastCast && nowT - lastCast.t < PRIME_WINDOW ? lastCast.name : null;
  [...hand.slots, hand.queue[0] || null].forEach((c, i) => {
    const t = tiles[i], p = primer && c && c.name !== 'hex' ? primeFor(primer, c.name) : null;
    t.classList.toggle('primed', !!p);
    const u = t.querySelector(':scope > u'), txt = p ? p.name : '';
    if (u.textContent !== txt) u.textContent = txt;
  });
  hand.slots.forEach((c, i) => {
    const t = tiles[i], cool = !!c && c.cool > 0;
    t.classList.toggle('low', !!c && c.name !== 'hex' && wholeMp() < SPELLS[c.name].cost);
    t.classList.toggle('cool', cool);
    inkUi(t, c);
    const txt = cool ? c.cool.toFixed(1) : '';
    const ie = t.querySelector('i'); if (ie.textContent !== txt) ie.textContent = txt;
  });
}
let padMsgT = null;
function padMsg(t, sub, color) {
  const el = $('padmsg'); el.innerHTML = `${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}`; el.style.color = color; el.style.opacity = 1;
  clearTimeout(padMsgT); padMsgT = setTimeout(() => el.style.opacity = 0, sub ? 1500 : 700);
}
let surfaces = [pad];

// =====================================================================
// HUD and overlays
// =====================================================================
// One gem per MP, with a wider gap after every fifth; the next gem fills up while MP refills.
function mpGems() {
  const el = $('mpgems'), row = el.querySelector('div'), n = wholeMp();
  if (row.children.length !== run.maxMp) row.innerHTML = '<span><i></i></span>'.repeat(run.maxMp);
  const b = el.querySelector('b'); if (b.dataset.n !== `${n}`) { b.dataset.n = n; b.innerHTML = figures(n); }
  [...row.children].forEach((g, i) => {
    g.classList.toggle('on', i < n);
    g.firstChild.style.transform = `scaleY(${i < n ? 1 : i === n ? clamp(run.mp - n, 0, 1).toFixed(2) : 0})`;
  });
}
function hud() {
  if (!run) return;
  $('app').classList.toggle('teach', !!run.tutorial);
  mpGems();
  superHud();
  $('gold').textContent = run.test ? '' : `${run.gold} gold`;
  $('floor').textContent = run.test ? 'Test mode' : run.node === 'boss' ? 'Boss' : `Floor ${run.floor + 1}`;
  handUi(); potionUi();
  const pe = $('prime'), nowT = performance.now() / 1000;
  const list = state === 'room' && lastCast && nowT - lastCast.t < PRIME_WINDOW ? primesFrom(lastCast.name) : [];
  if (list.length) {
    const key = lastCast.name + lastCast.t;
    if (pe.dataset.k !== key) { pe.dataset.k = key; pe.innerHTML = `<b>Primed: ${esc(SPELLS[lastCast.name].name)}</b> ${list.slice(0, 2).map(([n, p]) => `${esc(SPELLS[n].name)} becomes ${esc(p.name)}`).join(' · ')}<i></i>`; }
    pe.classList.remove('hidden'); pe.querySelector('i').style.transform = `scaleX(${1 - (nowT - lastCast.t) / PRIME_WINDOW})`;
  } else pe.classList.add('hidden');
}
// Stroke numbers of a hand card, for cards with 3 strokes or more: each stands on its own stroke, as in the deck list.
// The place is the one that covers other strokes least, keeps the numbers apart and stays clear of the MP cost at the
// upper left. In shares of the canvas; worked out once per card.
const NUM_R = 0.1, numSpots = {};
function strokeNumbers(name, strokes, at) {
  if (numSpots[name]) return numSpots[name];
  const line = strokes.map(st => st.flatMap(([x, y], j) => { // points close together along the stroke
    const [a, b] = st[j - 1] || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / 0.03));
    return Array.from({ length: n }, (_, k) => [at(a + (x - a) * (k + 1) / n), at(b + (y - b) * (k + 1) / n)]);
  })), out = [];
  const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  line.map((l, i) => [l.length, i]).sort((a, b) => a[0] - b[0]).forEach(([, i]) => { // the shortest stroke has the least choice
    let best = null, low = Infinity;
    // on the stroke, or touching it where the number would hide too much of a small one
    const spots = line[i].flatMap(p => [p, ...Array.from({ length: 8 }, (_, k) => [p[0] + Math.cos(k * Math.PI / 4) * NUM_R * 1.1, p[1] + Math.sin(k * Math.PI / 4) * NUM_R * 1.1])]);
    for (const p of spots) {
      if (Math.min(...p) < NUM_R || Math.max(...p) > 1 - NUM_R) continue;
      const over = line.reduce((n, l, j) => { const c = l.filter(q => far(p, q) < NUM_R * 1.15).length; return n + (j === i ? 25 * c / l.length : c); }, 0) + 6 * Math.min(...line[i].map(q => far(p, q))) / NUM_R;
      const cost = over + far(p, line[i][0]) * 2 + out.reduce((n, o) => n + (o ? 60 * Math.max(0, NUM_R * 2.15 - far(p, o)) : 0), 0) + 40 * Math.max(0, 0.36 - far(p, [0, 0]));
      if (cost < low) { low = cost; best = p; }
    }
    out[i] = best || line[i][0];
  });
  return numSpots[name] = out;
}
function drawGlyph(cv, name, guides = true, ink = null, numbers = false) {
  const g = cv.getContext('2d'), w = cv.width, h = cv.height, pad = w * 0.14, s = w - pad * 2;
  g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
  const col = ink || SPELLS[name].color;
  const strokes = name === 'slash' ? [[[0.15, 0.85], [0.85, 0.15]]] : canonical(name);
  // Multi-stroke cards: every stroke after the first is drawn in a second tone (bone white; on
  // the solid ink cards white with a dark edge), so the separate parts stand out even on the
  // small hand cards. A dot is one solid spot in the ink colour and a small loop a thin
  // ring with an open middle: a white dot with a dark edge looked like a little circle.
  const multi = strokes.length > 1 && name !== 'slash', second = '#fff3ee';
  strokes.forEach((st, i) => {
    const tap = Math.hypot(st.at(-1)[0] - st[0][0], st.at(-1)[1] - st[0][1]) < 0.02 && st.length === 2, spot = tap && ink;
    const loop = i && st.length > 9 && Math.max(...st.map(p => p[0])) - Math.min(...st.map(p => p[0])) < 0.36 && Math.hypot(st.at(-1)[0] - st[0][0], st.at(-1)[1] - st[0][1]) < 0.02;
    const lw = Math.max(2, w / (ink ? 13 : 22)) * (spot ? 2.3 : tap ? 1.4 : loop ? 0.58 : 1); // a dot is drawn bigger, or it gets lost
    if (i && multi && ink && !spot) { // dark edge under the white stroke
      g.strokeStyle = ink; g.lineWidth = lw * 1.9; g.shadowBlur = 0;
      g.beginPath(); st.forEach(([x, y], j) => j ? g.lineTo(pad + x * s, pad + y * s) : g.moveTo(pad + x * s, pad + y * s)); g.stroke();
    }
    const c = i && multi && !spot ? second : col;
    g.strokeStyle = c; g.lineWidth = lw; g.shadowColor = c; g.shadowBlur = guides ? 8 : 0;
    g.beginPath(); st.forEach(([x, y], j) => j ? g.lineTo(pad + x * s, pad + y * s) : g.moveTo(pad + x * s, pad + y * s)); g.stroke();
    if (guides) {
      g.shadowBlur = 0; const [x, y] = st[0];
      g.fillStyle = '#fff'; g.beginPath(); g.arc(pad + x * s, pad + y * s, w / 18, 0, 7); g.fill();
      if (strokes.length > 1) { g.fillStyle = '#332929'; g.font = `${w / 11}px "Metal Mania", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, pad + x * s, pad + y * s + 1); }
    }
  });
  if (numbers && strokes.length > 2) {
    g.shadowBlur = 0; g.font = `${w * NUM_R * 2}px "Metal Mania", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    strokeNumbers(name, strokes, v => (pad + v * s) / w).forEach(([x, y], i) => {
      g.fillStyle = ink; g.beginPath(); g.arc(x * w, y * w, w * NUM_R, 0, 7); g.fill();
      g.fillStyle = '#fff3ee'; g.fillText(i + 1, x * w, y * w + w * 0.012);
    });
  }
}
let bannerT = null;
function banner(t, sub = '') {
  const el = $('banner'); el.innerHTML = `${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}`; el.style.opacity = 1;
  clearTimeout(bannerT); bannerT = setTimeout(() => el.style.opacity = 0, 1600);
}
function tip(text) { const t = $('tip'); if (!text) return t.classList.add('hidden'); t.textContent = text; t.classList.remove('hidden'); }
// ---------- lessons: the first-fight tips ----------
// The fight stands still while a lesson shows. Everything but the place to press is dimmed, an arrow points at it and a white
// line shows the movement. Doing it (or "Got it") goes on, with time speeding up over a second so that nothing hits at once.
// Each lesson shows once. Doing the thing unasked counts as learned. None starts during a drawing or before a room-wide hit.
let lesson = null, lessonGap = 0, easeT = 0;
const EASE = 1.1; // seconds until time runs at full speed again
const tipsSeen = new Set();
try { for (const id of JSON.parse(localStorage.getItem('spellbound.tips') || '[]')) tipsSeen.add(id); } catch { }
function saveTips() { try { localStorage.setItem('spellbound.tips', JSON.stringify([...tipsSeen])); } catch { } }
function sawTip(id) { if (!tipsSeen.has(id)) { tipsSeen.add(id); saveTips(); } }
function tipOnce(id, text) { tip(tipsSeen.has(id) ? '' : text); sawTip(id); }
const handTile = c => $('hand').querySelectorAll('.hc')[hand.slots.indexOf(c)];
// The part of the drawing pad that no card covers.
function padFree() {
  const r = $('padzone').getBoundingClientRect(), h = $('handbox').getBoundingClientRect();
  return { left: r.left + 4, top: r.top + 4, right: r.right - 6, bottom: (h.top > r.top + 60 ? h.top : r.bottom) - 6 };
}
// due(): the thing to teach with, or null. spots(): where to press, the first one first. line(): the movement to copy.
const LESSONS = {
  move: {
    zones: ['joyzone'], text: () => canHover.matches ? 'Drag here to move, or use WASD.' : 'Hold here and drag to move.',
    due: () => ({}), spots: () => [$('joy').getBoundingClientRect()],
    line: ([r]) => { const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; return [[x, y], [x + 34, y - 34]]; },
  },
  draw: {
    zones: ['padzone'], text: () => 'Draw this shape here to cast the card.',
    due: () => {
      if (!tipsSeen.has('move') || !enemies.some(e => !e.dead && Math.hypot(e.x - P.x, e.z - P.z) < 10)) return null;
      const c = hand.slots.filter(c => c && c.name !== 'hex' && c.cool <= 0 && c.name !== 'ward' && canonical(c.name).length === 1 && stats(c.name).dmg > 0 && wholeMp() >= SPELLS[c.name].cost);
      return c.find(x => x.name === 'fireball') || c[0] || null;
    },
    spots: c => [padFree(), handTile(c).getBoundingClientRect()],
    line: ([r], c) => {
      const w = r.right - r.left, h = r.bottom - r.top, s = Math.min(w * 0.8, h * 0.8, 260), x = r.left + (w - s) / 2, y = r.top + (h - s) / 2;
      return canonical(c.name)[0].map(([a, b]) => [x + a * s, y + b * s]);
    },
  },
  slash: {
    zones: ['padzone'], text: () => 'Swipe here to slash. Each hit gives you MP.',
    due: () => P.slashCd <= 0 && enemies.find(e => !e.dead && !e.def.noMelee && Math.hypot(e.x - P.x, e.z - P.z) - e.r < stats('slash').range - 0.2) || null,
    spots: () => [padFree()],
    // toward the enemy, as the slash goes the way you swipe
    line: ([r], e) => {
      const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1, l = Math.min(r.right - r.left, r.bottom - r.top) * 0.36;
      return [[x - dx / d * l, y - dz / d * l], [x + dx / d * l, y + dz / d * l]];
    },
  },
  keep: {
    zones: ['keepbtn'], text: () => 'This card tears on your next cast. Tap Keep to save it.',
    due: () => hand.slots.some(c => c?.kept) ? null : hand.slots.find(c => c && c.name !== 'hex' && c.cool <= 0 && c.wear === 1) || null,
    spots: c => [$('keepbtn').getBoundingClientRect(), handTile(c).getBoundingClientRect()],
  },
};
function tickLessons(dt) {
  if (run.test || room.cleared || lesson) return;
  lessonGap -= dt;
  if (lessonGap > 0 || pad.drawing() || peek || hitStop > 0 || bigIncoming()) return;
  for (const id of Object.keys(LESSONS)) {
    if (tipsSeen.has(id)) continue;
    const what = LESSONS[id].due(); if (!what) continue;
    lesson = { id, what, at: performance.now(), key: '' };
    tip(''); $('banner').style.opacity = 0;
    $('lesson').innerHTML = `<svg></svg><div class="say"><p>${LESSONS[id].text()}</p><button class="btn">Got it</button></div>`;
    $('lesson').classList.remove('hidden'); lessonFrame();
    return;
  }
}
// The player did it, asked or not.
function learned(id) {
  if (run?.test) return;
  sawTip(id);
  if (lesson?.id === id) goOn();
}
function goOn() { sawTip(lesson.id); endLesson(); easeT = enemies.some(e => !e.dead) ? EASE : 0; lessonGap = 1.5; }
function endLesson() { if (!lesson) return; lesson = null; $('lesson').classList.add('hidden'); $('lesson').innerHTML = ''; }
function easeIn(raw) { if (easeT <= 0 || lesson || paused) return 1; easeT -= raw; return 1 - 0.8 * clamp(easeT / EASE, 0, 1); }
function lessonFrame() {
  hud(); keepUi();
  if (moveVec()[2] > 0.15 && lesson.id === 'move') return learned('move');
  const L = LESSONS[lesson.id], spots = L.spots(lesson.what), key = `${innerWidth},${innerHeight},${spots.map(r => `${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`)}`;
  if (key === lesson.key) return;
  // a trembling card moves by a pixel or two: only a real change is drawn again
  const near = lesson.spots && lesson.size === `${innerWidth},${innerHeight}` && spots.every((r, i) => ['left', 'top', 'right', 'bottom'].every(k => Math.abs(r[k] - lesson.spots[i][k]) < 5));
  if (near) return;
  Object.assign(lesson, { key, spots, size: `${innerWidth},${innerHeight}` });
  const pts = L.line?.(spots, lesson.what), say = $('lesson').querySelector('.say'), W = innerWidth, H = innerHeight;
  const holes = spots.map(r => ({ left: r.left - 5, top: r.top - 5, right: r.right + 5, bottom: r.bottom + 5 }));
  const box = placeSay(holes, say.offsetWidth, say.offsetHeight);
  say.style.left = `${box.left}px`; say.style.top = `${box.top}px`;
  const cut = r => { const c = 9; return `M${r.left + c} ${r.top}H${r.right}V${r.bottom - c}L${r.right - c} ${r.bottom}H${r.left}V${r.top + c}Z`; };
  const path = pts && `M${pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}`;
  $('lesson').querySelector('svg').innerHTML = `<path class="dim" d="M0 0H${W}V${H}H0Z${holes.map(cut).join('')}"/>${holes.map(r => `<path class="rim" d="${cut(r)}"/>`).join('')}
    ${path ? `<path class="way" d="${path}"/><path class="go" pathLength="1" d="${path}"/><circle class="dot" cx="${pts[0][0]}" cy="${pts[0][1]}" r="7"/>` : ''}${holes.map(r => arrowTo(box, r)).join('')}`;
}
// The shortest way between two boxes, as [x1, y1, x2, y2].
function gapLine(a, b) {
  const one = (a0, a1, b0, b1) => a1 < b0 ? [a1, b0] : b1 < a0 ? [a0, b1] : Array(2).fill((Math.max(a0, b0) + Math.min(a1, b1)) / 2);
  const [x1, x2] = one(a.left, a.right, b.left, b.right), [y1, y2] = one(a.top, a.bottom, b.top, b.bottom);
  return [x1, y1, x2, y2];
}
// Where the text goes: never over a place to press, with room for the arrows, and off the hero if it can.
function placeSay(holes, w, h) {
  const css = getComputedStyle($('lesson')), [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(css[`padding${k}`]) + 8);
  vtmp.set(P.x, 0.8, P.z).project(camera); const hx = (vtmp.x * 0.5 + 0.5) * innerWidth, hy = (-vtmp.y * 0.5 + 0.5) * innerHeight;
  let best = null, low = Infinity;
  for (let y = top; y <= innerHeight - bottom - h; y += 6) for (let x = left; x <= innerWidth - right - w; x += 6) {
    const b = { left: x, top: y, right: x + w, bottom: y + h };
    let cost = Math.hypot(Math.max(0, x - hx, hx - b.right), Math.max(0, y - hy, hy - b.bottom)) < 34 ? 40 : 0;
    holes.forEach((r, i) => { const [x1, y1, x2, y2] = gapLine(b, r), d = Math.hypot(x2 - x1, y2 - y1); cost += d < 1 ? 5000 : (d < 46 ? (46 - d) * 6 : d - 46) * (i ? 0.6 : 1); });
    if (holes[1]) { const [x1, y1, x2, y2] = gapLine(b, holes[0]); for (let k = 0.1; k < 1; k += 0.2) { const x = x1 + (x2 - x1) * k, y = y1 + (y2 - y1) * k, r = holes[1]; if (x > r.left && x < r.right && y > r.top && y < r.bottom) cost += 60; } }
    if (cost < low) { low = cost; best = b; }
  }
  return best || { left, top, right: left + w, bottom: top + h };
}
function arrowTo(box, r) {
  const [x1, y1, x2, y2] = gapLine(box, r), d = Math.hypot(x2 - x1, y2 - y1); if (d < 16) return '';
  const l = d - 8, head = Math.min(24, l * 0.6), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return `<g transform="translate(${x1} ${y1}) rotate(${a})"><path class="arr" d="M2 -3L${l - head} -5L${l - head - 5} -15L${l} 0L${l - head - 5} 15L${l - head} 5L2 3Z"/></g>`;
}
// While a lesson shows, only its own place, the stick and "Got it" answer.
{
  const block = e => { e.stopImmediatePropagation(); e.preventDefault(); };
  const mine = e => [...LESSONS[lesson.id].zones, 'joyzone'].some(id => $(id).contains(e.target));
  for (const t of ['pointerdown', 'click']) addEventListener(t, e => {
    if (!lesson) return;
    if (e.target.closest?.('#lesson button')) { if (t === 'click') { block(e); if (performance.now() - lesson.at > 350) goOn(); } return; } // a tap meant for the fight must not close it
    if (mine(e)) return;
    block(e); const say = $('lesson').querySelector('.say'); say.classList.remove('nudge'); void say.offsetWidth; say.classList.add('nudge');
  }, true);
  addEventListener('keydown', e => {
    if (!lesson) return;
    if (e.key === 'Enter') { block(e); if (!e.repeat && performance.now() - lesson.at > 350) goOn(); return; }
    if (e.key === ' ' && lesson.id !== 'slash' || /^[1-5]$/.test(e.key) && lesson.id !== 'keep') block(e);
  }, true);
}
// A small arrow over the chest or the open door, so the text is needed only once.
function markGoal() {
  const el = $('goal'), to = state === 'room' && !paused && room ? room.chest ? [room.chest.position.x, 1.5, room.chest.position.z] : room.doorOpen ? [0, 1, -RH / 2] : null : null;
  el.classList.toggle('hidden', !to); if (!to) return;
  vtmp.set(...to).project(camera);
  el.style.transform = `translate(${clamp((vtmp.x * 0.5 + 0.5) * innerWidth, 24, innerWidth - 24)}px,${clamp((-vtmp.y * 0.5 + 0.5) * innerHeight, innerHeight > innerWidth ? handBox?.bottom + 44 || 44 : 44, innerHeight - 20)}px)`;
}
function relicIcon(r, size = 32) {
  return `<svg class="icon" style="width:${size}px;height:${size}px" viewBox="0 0 40 40"><path d="M20 1.500L33 7 38.500 20 33 33 20 38.500 7 33 1.500 20 7 7Z" fill="#332929" stroke="${r.color}" stroke-width="2.5"/><path d="M20 7l9 9-9 17-9-17z" fill="${r.color}" opacity=".9"/><path d="M11 16h18M20 7l-4 9 4 17 4-17z" stroke="#332929" stroke-width="1.4" fill="none" opacity=".55"/></svg>`;
}

// =====================================================================
// Game flow
// =====================================================================
let state = 'title', paused = false;
const scr = $('screen');
// Every menu is a frame: the heading and the buttons stay, only what is between them scrolls.
// The title, the map and the reward screen bring their own layout.
let frameTitle = '';
// Long lists move like a game board: they follow the finger (or mouse) and stop when it lifts, with no momentum, bounce or
// scroll bar. Arrows show that there is more and turn a page.
{
  const boxes = '.body, #mapwrap, #screen, #zoom, #practice .pcard', room = el => el.scrollHeight - el.clientHeight;
  const mover = t => { for (let el = t.closest?.(boxes); el; el = el.parentElement?.closest(boxes)) if (room(el) > 3) return el; return null; };
  let drag = null, moved = false;
  addEventListener('pointerdown', e => {
    moved = false; drag = null;
    if (e.button || e.target.closest?.('.ppad, .puzzle')) return;
    const el = mover(e.target); if (el) drag = { el, id: e.pointerId, y: e.clientY, top: el.scrollTop };
  }, true);
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = e.clientY - drag.y;
    if (!moved && Math.abs(d) > 8) { moved = true; drag.y += Math.sign(d) * 8; }
    if (moved) drag.el.scrollTop = drag.top - (e.clientY - drag.y);
  }, true);
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { drag = null; }, true);
  // The click that ends a drag must not pick a card.
  addEventListener('click', e => { if (moved && e.detail) { e.stopPropagation(); e.preventDefault(); } moved = false; }, true);
  addEventListener('wheel', e => { const el = mover(e.target); if (el) el.scrollTop += e.deltaY * (e.deltaMode ? 30 : 1); }, { passive: true });
  const up = $('pgup'), down = $('pgdn');
  const page = dir => {
    const el = $('deck').classList.contains('hidden') ? scr.querySelector('.body, #mapwrap') : $('deck').querySelector('.body'); if (!el) return;
    const base = el.getBoundingClientRect().top - el.scrollTop, h = el.clientHeight, at = el.scrollTop;
    const rows = [...el.querySelectorAll('.spellc, .page, .card')].map(c => { const q = c.getBoundingClientRect(); return [q.top - base, q.bottom - base]; });
    // down: the first row that is cut off comes to the top; up: the same, one page back
    let to = dir > 0 ? rows.find(q => q[1] > at + h + 2)?.[0] : rows.find(q => q[0] >= at - h)?.[0];
    if (to === undefined || (to - 24 - at) * dir < 30) to = at + dir * h * 0.8 + 24;
    to -= 24; const t0 = performance.now();
    const go = t => { const k = clamp((t - t0) / 180, 0, 1); el.scrollTop = at + (to - at) * k * (2 - k); if (k < 1) requestAnimationFrame(go); };
    requestAnimationFrame(go);
  };
  up.addEventListener('click', () => page(-1)); down.addEventListener('click', () => page(1));
  setInterval(() => {
    const el = $('deck').classList.contains('hidden') ? (scr.classList.contains('hidden') ? null : scr.querySelector('.body, #mapwrap')) : $('deck').querySelector('.body');
    const more = el ? room(el) : 0;
    up.classList.toggle('hidden', !(more > 3 && el.scrollTop > 3)); down.classList.toggle('hidden', !(more > 3 && el.scrollTop < more - 3));
    // on a low screen the arrows stand between the buttons, clear of the cards
    if (more > 3) { const q = el.getBoundingClientRect(), map = el.id === 'mapwrap', low = lowScreen() && !map, x = `${q.left + (map ? 34 : q.width * (low ? 0.66 : 0.5))}px`; /* on the map: beside the rooms */ up.style.left = down.style.left = x; up.style.top = `${low ? q.bottom + 8 : q.top}px`; down.style.top = `${low ? q.bottom + 46 : q.bottom}px`; up.style.marginLeft = low ? '-34px' : ''; down.style.marginLeft = low ? '34px' : ''; }
  }, 120);
}
function frameMenu(wrap) {
  if (wrap.querySelector(':scope > .logo, :scope > .mapscr, :scope > .rw')) { frameTitle = ''; return; }
  const kids = [...wrap.children], box = (name, list) => { const d = document.createElement('div'); d.className = name; d.append(...list); return d; };
  let a = 0, z = kids.length;
  while (a < z && kids[a].matches('h1, h2, p, .page')) a++;
  while (z > a && kids[z - 1].matches('.row, .btn')) z--;
  wrap.classList.add('framed');
  wrap.append(...[['head', kids.slice(0, a)], ['body', kids.slice(a, z)], ['foot', kids.slice(z)]].filter(x => x[1].length).map(x => box(...x)));
}
function show(html, clear = false) {
  const at = scr.querySelector('.body')?.scrollTop || 0, was = frameTitle;
  scr.innerHTML = `<div class="wrap">${html}</div>`;
  frameMenu(scr.firstChild);
  const body = scr.querySelector('.body'); frameTitle = body ? scr.querySelector('.head')?.querySelector('h2')?.textContent || '' : '';
  if (body && was && was === frameTitle) body.scrollTop = at; // the same screen again, after buying something
  scr.classList.remove('hidden'); scr.classList.toggle('clear', clear); scr.scrollTop = 0; kwTip(null); deckButton();
}
function hideScreen() { frameTitle = ''; scr.classList.add('hidden'); scr.innerHTML = ''; kwTip(null); deckButton(); }
function controls(on) { for (const id of ['hud', 'joyzone', 'padzone', 'inkzone', 'handbox', 'potions', 'keepbtn']) $(id).classList.toggle('hidden', !on); if (on) { pad.resize(); } }
function on(sel, fn) { scr.querySelectorAll(sel).forEach(el => el.addEventListener('click', e => { initAudio(); fn(el, e); })); }

function titleScreen() {
  state = 'title'; controls(false); clearRoom(); buildRoom('fight'); P.x = 0; P.z = 4;
  show(`<h1 class="logo">Spellbound</h1>
    <p class="lead">Draw magic with your fingertip. Fight through the dungeon, build your spell deck, and defeat the boss that rules it.</p>
    <div class="row"><button class="btn gold" id="start">Start a run</button><button class="btn ghost" id="how">How to play</button><button class="btn ghost" id="test">Test mode</button></div>
    <button id="cred">Credits</button>`, true);
  on('#start', () => elementPicker(els => { const first = !localStorage.getItem('spellbound.played'); newRun(els); run.tutorial = first; try { localStorage.setItem('spellbound.played', '1'); } catch { } openMap(); }));
  on('#how', howTo);
  on('#cred', credits);
  on('#test', () => { saved = null; run = null; testMenu(); });
}
function credits() {
  const lines = `Characters and effects are made in code with <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a> (MIT).|Glyph recognition uses the $P point-cloud recognizer (Vatavu, Anthony and Wobbrock, 2012).|Font: Metal Mania by Open Window (OFL).`.split('|');
  show(`${page('Credits', lines[0], lines.slice(1).map(l => `<p>${l}</p>`).join(''))}<button class="btn gold" id="back">Back</button>`);
  on('#back', titleScreen);
}
// Pick 2 of the 5 elements before a run.
function elementPicker(after) {
  state = 'screen'; controls(false);
  const sel = [];
  const render = () => {
    show(`${page('Choose two elements', 'Your cards come from these two, plus 4 Magic Bolts and 2 Guards.')}
      <div class="deal">${ELEM_IDS.map((id, i) => { const E = ELEMS[id], on = sel.includes(id); return itemCard({ i, face: id, title: E.name, kind: on ? 'Chosen' : 'Element', desc: `${E.theme}.`, color: E.color, glyph: E.starter[0], on }); }).join('')}</div>
      <div class="row">${sel.length === 2 ? `<p class="fuse">Fusion cards for this pair: ${Object.values(ECARDS).filter(c => c.pair === pairKey(sel)).map(c => c.name).join(', ')}.</p>` : ''}<button class="btn gold" id="go" ${sel.length === 2 ? '' : 'disabled'}>${sel.length === 2 ? 'Start the run' : `Pick ${2 - sel.length} more`}</button><button class="btn ghost" id="rnd">Random pair</button></div>`);
    paintCards(scr);
    on('.deal .spellc', el => { const id = ELEM_IDS[+el.dataset.i], i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else { if (sel.length >= 2) sel.shift(); sel.push(id); } render(); });
    on('#rnd', () => { sel.length = 0; sel.push(...shuffle([...ELEM_IDS]).slice(0, 2)); render(); });
    on('#go', () => { if (sel.length === 2) { const els = [...sel]; sigilScreen(sig => { after(els); run.sigil = sig; run.superM = 0; if (sig) setSigil('super', sig); hud(); }); } });
  };
  render();
}
function howTo() {
  const list = ['slash', 'strike', 'ward', ...ELEM_IDS.map(e => ELEMS[e].starter[0])];
  const part = (title, lines) => `<div class="page"><h3>${title}</h3><ul>${lines.map(l => `<li>${l}</li>`).join('')}</ul></div>`;
  show(`<h2>How to play</h2><div class="cards">
    ${part('Controls', ['Hold the left side to move.', 'Swipe on the right side to <b>slash</b>.', 'Draw a card\'s shape on the right side to cast it. The white dot is the start; numbers show the stroke order.', 'Hold a card to slow time and read it. A tap over the cards only draws.', 'Messed up? Pull your finger out through the top of the drawing area to cancel.'])}
    ${part('Aiming', ['You turn to a nearby enemy by yourself. A thin ring marks which one.', 'Move toward another enemy to switch.', 'Your aim locks when you start drawing, so keep the enemy inside the fan.', 'White rings mark who gets hit.'])}
    ${part('Pillars and crates', ['They stop straight shots: yours and theirs.', 'Hide behind one, or step aside for a clear shot.', 'Meteors, seeds and vines get past them. Arcane Missiles burst on them.', 'They never stop an attack on the whole room.'])}
    ${part('Drawing', ['Cards with a second line colour need every stroke.', 'Rough drawing: 50% power.', 'Clean: 100%.', 'Near-perfect: 150%.'])}
    ${part('MP', ['White crystals, 10 at most. Cards cost 1 to 6.', '1 comes back every 2 seconds.', 'A slash gives 1 for each enemy hit (up to 3).'])}
    ${part('Cards', ['You hold 4 cards and see the next 2.', 'Each cast burns one crystal off your other cards (white, below the card). With none left a card tears and the next one comes.', 'Waiting and slashing burn nothing.', 'Tap <b>Keep</b> to save the card that tears next, or hold a card and slide onto Keep: it will not tear. You can keep one at a time.', 'A cast card goes to the back of your deck.', 'After a fight, pick 1 of 3 new cards.', 'Hex cards clog your hand. Cast 2 other spells to clear one.'])}
    ${part('Icons', [['target', 'one enemy'], ['area', 'area'], ['chain', 'several enemies'], ['block', 'Block'], ['heal', 'heal'], ['slow', 'slow or stop'], ['summon', 'summon'], ['move', 'move'], ['cards', 'cards'], ['mana', 'MP'], ['buff', 'stronger']].map(([k, t]) => `${ico(k)} ${t}`))}
    ${part('Extra marks', ['Small loop: draw a card.', 'Line underneath: block.', 'Check mark: MP back.', 'Line sticking out: pierce or push.', 'Dot: burn, slow or another status.', 'Circle around it: bigger area.'])}
    ${part('Elements', ['<b>Fire:</b> draw big for a bigger blast that costs more MP.', '<b>Lightning:</b> draw fast to hit harder.', '<b>Ice:</b> draw slowly to freeze longer.', 'Fire builds <b>Heat</b> and Ice builds <b>Cracks</b>: the longer the fight, the stronger they get.', '<b>Arcane:</b> missiles find the marked enemy and burst on cover. Wards leave a sigil trap around you.', '<b>Nature:</b> a tree walks beside you. Nature cards make it grow, and it attacks with the element you cast last.', 'Lightning builds <b>Charge</b>: every 3, all your spells jump once more.', 'Arcane repeats every 4th spell for free, and more often the more you use it.'])}
    ${part('Super and potions', ['You draw your own sigil at the start of a run.', 'When the Super bar is full, draw it to unleash both elements.', 'Tap a potion to drink it. You carry up to 3.'])}
    ${part('Keywords', KW_KEYS.map(k => `<b>${KEYWORDS[k][0]}:</b> ${KEYWORDS[k][2]}`))}
    ${part('Magic circles', ['Draw one and it lies under you until the fight ends, changing a rule.', 'Keepers (yellow on the map) give them. Elites give relics.', 'No limit, and the same circle again makes it stronger. But each one fills a place in your deck.'])}
    ${part('Big enemies', ['Red skull: an attack on the whole room. Draw Guard when the ring turns gold.', 'After it, a boss is open: slash for 2 extra MP a hit. A Perfect Block keeps it open longer.', 'A boss changes at the two marks on its bar.', `Against bosses, a Guard that stops an attack gives ${GUARD_MP} MP back.`, 'Wisps float too high to slash. Shield Knights block slashes from the front. Use spells.', 'Lightning interrupts the Hollow Knight\'s Shockwave.'])}
    </div><h2>First shapes</h2>
    <div class="deal">${list.map(s => s === 'slash' ? itemCard({ ...slashItem(), still: true }) : spellCard(s, { still: true })).join('')}</div>
    <div class="row"><button class="btn" id="back">Back</button><button class="btn ghost" id="tipsagain">Show the fight tips again</button></div>`);
  paintCards(scr);
  on('#tipsagain', el => { tipsSeen.clear(); saveTips(); el.textContent = 'Tips will show in your next fight'; el.disabled = true; });
  on('#back', () => (run && state !== 'title') ? resumeFromBook() : titleScreen());
}

// ---------- map screen ----------
const NODE_COL = { fight: '#b8a098', elite: '#a32921', mini: '#ffb35c', merchant: '#f2a59c', event: '#f3e6e2', rest: '#e0564a', boss: '#d60d00' };
const NODE_NAME = { fight: 'Enemies', elite: 'Elite', mini: 'Keeper', merchant: 'Merchant', event: 'Unknown', rest: 'Rest site', boss: 'Boss' };
const NODE_ICON = { fight: 'swords', elite: 'summon', merchant: 'coins', event: 'unknown', rest: 'flame' };
// Icons centred on 0,0. The frame says the kind too: enemies a diamond, elites a spiked star, the rest a crystal.
const nodeIcon = t => t === 'mini' ? '<path d="M0-13A13 13 0 1 0 0 13 13 13 0 1 0 0-13ZM0-10.500A10.500 10.500 0 1 1 0 10.500 10.500 10.500 0 1 1 0-10.500ZM0-9L8 5H-8Z" fill="#2a1412" fill-rule="evenodd"/>' : t === 'boss' ? '<path d="M-12 7L-14-9-6-2 0-12 6-2 14-9 12 7Z" fill="#2a1412"/>' : `<path transform="scale(.78) translate(-12 -12)" d="${GLYPHS[NODE_ICON[t]]}" fill="#2a1412" fill-rule="evenodd"/>`;
const starPts = (n, r, q) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r * q : r; return `${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`; }).join('L');
const nodeShape = (t, r) => `M${t === 'boss' ? starPts(8, r * 1.3, 0.74) : t === 'elite' ? starPts(6, r * 1.32, 0.72) : t === 'mini' ? starPts(4, r * 1.42, 0.8) : t === 'fight' ? starPts(2, r * 1.3, 0.92) : starPts(3, r * 1.18, 0.98)}Z`;
const nodePulse = (t, r) => `<path d="${nodeShape(t, r + 5)}" fill="none" stroke="#fff" stroke-width="2.5" opacity=".9"><animateTransform attributeName="transform" type="scale" values="1;1.2;1" dur="1.4s" repeatCount="indefinite"/></path>`;
// The path runs from the bottom to the boss at the top. It keeps a comfortable size, so #mapwrap scrolls; the rest stays.
function drawMap() {
  const nodes = run.map.nodes, can = reachable();
  const W = 400, rowH = 78, H = (mapRows() + 1) * rowH + 64;
  const pos = n => [40 + (n.col + 0.5) * ((W - 80) / COLS) + n.jx, H - 40 - n.row * rowH + n.jy + (n.type === 'boss' ? 10 : 0)];
  let lines = '';
  for (const n of nodes) for (const id of n.next) {
    const m = nodeById(id), [x1, y1] = pos(n), [x2, y2] = pos(m);
    const walked = run.map.visited.includes(n.id) && run.map.visited.includes(id);
    lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${walked ? '#f2a59c' : 'rgba(255,255,255,.3)'}" stroke-width="${walked ? 4 : 2.5}" stroke-dasharray="${walked ? '' : '7 6'}"/>`;
  }
  const circles = nodes.map(n => {
    const [x, y] = pos(n), ok = can.includes(n.id), vis = run.map.visited.includes(n.id), r = n.type === 'boss' ? 26 : 17;
    if (n.type === 'boss') return bossNode(n, x, y, ok, vis, r);
    return `<g class="node ${ok ? 'can' : ''}" data-id="${n.id}" transform="translate(${x} ${y})" ${ok ? 'tabindex="0" role="button"' : ''} aria-label="${NODE_NAME[n.type]}">
      ${ok ? nodePulse(n.type, r) : ''}
      <path d="${nodeShape(n.type, r)}" fill="${vis ? '#f2a59c' : NODE_COL[n.type]}" stroke="#332929" stroke-width="3" opacity="${ok || vis ? 1 : 0.55}"/>
      <g transform="scale(${n.type === 'boss' ? 1.4 : 1})">${nodeIcon(n.type)}</g></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}">${lines}${circles}</svg>`;
}
function openMap() {
  state = 'map'; controls(false); clearRoom(); tip('');
  $('bossbar').classList.add('hidden');
  snap();
  show(`<div class="mapscr"><div class="mapside"><div class="row maphead"><h2>Act 1: The Dungeon</h2>
     <div class="row"><button class="btn ghost" id="book">Spellbook</button></div></div>
    ${bossLine()}
    <div class="stats"><span>HP <b>${run.hp}/${run.maxHp}</b></span><span>MP <b>${wholeMp()}/${run.maxMp}</b></span><span>Gold <b>${run.gold}</b></span></div>
    ${run.relics.length ? `<div class="relics">${run.relics.map(id => { const r = relicById(id); return `<button class="relic" data-id="${id}" aria-label="${esc(r.name)}">${relicIcon(r, 26)}</button>`; }).join('')}</div>` : ''}
    <p>${run.node ? 'Pick your next room.' : 'Pick your first room.'}</p></div>
    <div id="mapwrap"></div>
    <div class="legend">${Object.keys(NODE_COL).map(t => `<span><svg viewBox="-24 -24 48 48" aria-hidden="true"><path d="${nodeShape(t, 17)}" fill="${NODE_COL[t]}"/>${nodeIcon(t)}</svg>${NODE_NAME[t]}</span>`).join('')}</div></div>`);
  const box = $('mapwrap'); box.innerHTML = drawMap();
  // Start at the rooms you can pick now, a little below the middle, so the way ahead shows.
  const next = scr.querySelector('.node.can');
  if (next) { const q = next.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop += q.top + q.height / 2 - b.top - b.height * 0.62; }
  const go = el => enterNode(el.dataset.id);
  scr.querySelectorAll('.node.can').forEach(el => { el.addEventListener('click', () => { initAudio(); go(el); }); el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(el); }); });
  on('#book', spellbook);
  on('.bossline', el => el.setAttribute('aria-expanded', el.classList.toggle('open')));
  on('.relic', el => zoomCard(relicItem(relicById(el.dataset.id))));
}
function enterNode(id) {
  const n = nodeById(id);
  run.node = id; run.map.visited.push(id); run.floor = n.row;
  if (n.type === 'fight' || n.type === 'elite' || n.type === 'mini' || n.type === 'boss') startRoom(n.type, n.row);
  else if (n.type === 'merchant') merchant();
  else if (n.type === 'rest') rest();
  else if (n.type === 'event') event();
}

// ---------- rooms ----------
function clearRoom() {
  endLesson(); easeT = 0; lessonGap = 0.25;
  if (hand && room?.cleared && run && has('bookmark')) { const c = hand.slots.find(c => c?.kept); run.marked = c ? c.name + (c.up ? '+' : '') : null; }
  sky.intensity = SKY; sun.intensity = SUN;
  for (const e of enemies) { e.badge?.el.remove(); e.badge?.side?.remove(); }
  for (const e of enemies) { scene.remove(e.model.g); }
  for (const b of [...shots, ...bolts]) scene.remove(b.mesh);
  for (const f of fx) scene.remove(f.obj);
  for (const a of allies) scene.remove(a.model.g);
  for (const zn of zones) (zn.meshes || []).forEach(m => scene.remove(m));
  clearCircles(); clearTraits(); hitTok = null;
  P.quill = 0; P.lastEl = null; P.lastDrop = false; P.hourglass = false;
  P.charge = 0; P.heat = 0; burnShown = 1; P.burnSpread = P.breakSpread = false; castTok = null; P.guardPay = false; P.wardMods = null; P.mirrorT = 0; P.fort = false; P.fortMax = 0; P.ward = 0; P.block = 0; shell.g.visible = false; acting = null; wardWas = 0;
  enemies = []; shots = []; bolts = []; zones = []; allies = []; pending = []; lastCast = null; lastBlink = null; hand = null; fx.length = 0; parts.length = 0; sprites.length = 0; flights = []; P.chrono = 0; P.freeCast = 0; P.inkT = 0; P.echoNext = false; P.stoneskin = false; P.empower = 0; P.overT = 0; P.hasteT = 0; P.focusT = 0;
  if (room?.chest) scene.remove(room.chest);
  $('nums').innerHTML = ''; floaters.length = 0;
  clearInk();
  for (const e of enemies) e.intentEl = null;
}
// ---------- test mode ----------
// For Redmofu, not for players: pick a deck and an opponent and fight right away. The title and
// the Spellbook have the buttons. A run in progress is kept and comes back.
const TEST_START = ['strike', 'strike', 'strike', 'strike', 'ward', 'ward', 'fireball', 'frost'];
const TEST_DECKS = {
  both: { name: 'Fire + Ice', els: ['fire', 'ice'], deck: ['strike', 'strike', 'ward', 'ward', 'fireball', 'frost', 'kindle', 'kindle', 'lance', 'qfire', 'shard', 'shard', 'coldsnap', 'insight'], tip: 'Burning adds Heat to your flame. Ice cards add Cracks, and the 3rd Breaks.' },
  fire: { name: 'Fire', els: ['fire', 'ice'], deck: ['strike', 'strike', 'ward', 'ward', 'fireball', 'fireball', 'kindle', 'cinders', 'cinders', 'lance', 'guardflame', 'qfire', 'combust', 'wildheat'], tip: 'Kindle, Cinders and Fire Lance add Heat, even when they kill. Every 3 Heat, Burn and Fireball hit harder.' },
  ice: { name: 'Ice', els: ['fire', 'ice'], deck: ['strike', 'strike', 'ward', 'ward', 'frost', 'shard', 'shard', 'coldsnap', 'insight', 'frostarmor', 'shatter', 'icebreak'], tip: 'Each Ice card adds a Crack. The 3rd Breaks, harder every time.' },
  arcane: { name: 'Arcane shields', els: ['arcane', 'fire'], deck: ['strike', 'strike', 'ward', 'ward', 'missile', 'missile', 'spiked', 'shell', 'repulse', 'fortress', 'mirror', 'slam'], tip: 'Each shield looks different. Let them hit you.' },
  circles: { name: 'Magic circles', els: ['fire', 'ice'], deck: ['strike', 'strike', 'strike', 'ward', 'ward', 'fireball', 'fireball', 'frost', 'kindle', 'shard', 'tearcircle', 'twincircle', 'strokecircle'], tip: 'Draw a magic circle. It stays under you and changes a rule for the whole fight.' },
  jump: { name: 'Lightning + Arcane', els: ['lightning', 'arcane'], deck: ['strike', 'strike', 'ward', 'ward', 'spark', 'spark', 'jolt', 'static', 'missile', 'missile', 'wardinsight', 'spiked'], tip: 'Lightning cards fill the bolt: every 3, all spells jump. When the ring glows, your next spell repeats.' },
  tree: { name: 'Nature + Ice', els: ['nature', 'ice'], deck: ['strike', 'strike', 'ward', 'ward', 'snare', 'snare', 'whip', 'seed', 'frost', 'shard', 'shard', 'coldsnap'], tip: 'Every 2 Nature cards give your tree 1 attack. It attacks with the last element you cast.' },
  starter: { name: 'Starter', els: ['fire', 'ice'], deck: TEST_START, tip: '' },
};
const TEST_FIGHTS = {
  practice: { name: 'Practice targets', text: "They don't attack or die", kind: 'practice', row: 0, waves: [] },
  sparring: { name: 'Sparring', text: 'New attackers keep coming', kind: 'practice', row: 0, waves: Array.from({ length: 99 }, () => ['slime', 'slime', 'imp']) },
  early: { name: 'Early fight', text: 'Floor 1', kind: 'fight', row: 0 }, late: { name: 'Late fight', text: `Floor ${ROWS - 1}`, kind: 'fight', row: ROWS - 2 },
  knight: { name: 'Hollow Knight', text: 'Elite', kind: 'elite', row: 4, waves: [['knight']] }, golem: { name: 'Glyph Golem', text: 'Elite', kind: 'elite', row: 4, waves: [['golem']] }, twins: { name: 'Fire & Ice Twins', text: 'Elite', kind: 'elite', row: 4, waves: [['twinFire', 'twinIce']] },
  ...Object.fromEntries(KEEPERS.map(id => [id, { name: ENEMIES[id].name, text: 'Keeper', kind: 'mini', row: 3, waves: [[id]] }])),
  ...Object.fromEntries(Object.entries(BOSSES).map(([id, b]) => [id, { name: b.name.replace(/^The /, ''), text: 'Boss', kind: 'boss', row: ROWS, waves: [[id]] }])),
};
const TEST_MAX = 30;
let testCfg = { els: ['fire', 'ice'], deck: [...TEST_DECKS.both.deck], safe: true, mp: false, relics: [] };
try {
  const t = JSON.parse(localStorage.getItem('spellbound.test') || 'null');
  if (t && Array.isArray(t.deck) && Array.isArray(t.els)) testCfg = { els: t.els.length === 2 && t.els.every(e => ELEMS[e]) ? t.els : testCfg.els, deck: t.deck.filter(c => SPELLS[cBase(c)] && SPELLS[cBase(c)].tier >= 0), safe: !!t.safe, mp: !!t.mp, relics: (t.relics || []).filter(relicById) };
} catch { }
let testKept = null; // the real run, as it was on the map
const testSave = () => { if (run?.test) run.test = testCfg; try { localStorage.setItem('spellbound.test', JSON.stringify(testCfg)); } catch { } };
const testPreset = () => Object.values(TEST_DECKS).find(d => [...d.deck].sort().join() === [...testCfg.deck].sort().join());
// resume: set when opened from a paused test fight. note: what happened in the last one.
function testMenu(resume, note = '') {
  if (!run?.test) testKept = saved ? JSON.parse(JSON.stringify(saved)) : null;
  if (!resume) { controls(false); $('bossbar').classList.add('hidden'); tip(''); state = 'test'; }
  const chip = (attr, id, name, text, on) => `<button class="tchip${on ? ' on' : ''}" ${attr}="${id}"${attr === 'data-opt' ? ` aria-pressed="${!!on}"` : ''}><b>${esc(name)}</b>${text ? `<small>${esc(text)}</small>` : ''}</button>`;
  const now = testPreset();
  show(`<h2>Test mode</h2><p>${esc(note || 'Tap an opponent to start. Your real run is not touched.')}</p>
    <div class="testm">
      <h3>Deck: ${testCfg.deck.length} cards</h3><div class="tchips">${Object.entries(TEST_DECKS).map(([id, d]) => chip('data-deck', id, d.name, '', d === now)).join('')}<button class="tchip edit" id="tedit"><b>${now ? 'Change cards' : 'My deck: change cards'}</b></button></div>
      <h3>Fight</h3><div class="tchips">${Object.entries(TEST_FIGHTS).map(([id, f]) => chip('data-fight', id, f.name, f.text)).join('')}</div>
      <h3>Help</h3><div class="tchips">${chip('data-opt', 'safe', `No damage: ${testCfg.safe ? 'on' : 'off'}`, '', testCfg.safe)}${chip('data-opt', 'mp', `Endless MP: ${testCfg.mp ? 'on' : 'off'}`, '', testCfg.mp)}</div>
      <h3>Relics, from the next fight</h3><div class="tchips">${RELICS.map(r => chip('data-relic', r.id, r.name, r.desc, testCfg.relics.includes(r.id))).join('')}</div>
    </div>
    <div class="row">${resume ? '<button class="btn gold" id="tresume">Back to the fight</button>' : ''}<button class="btn ghost" id="tleave">${testKept ? 'Back to my run' : 'Title'}</button></div>`);
  on('[data-deck]', el => { const d = TEST_DECKS[el.dataset.deck]; testCfg.els = [...d.els]; testCfg.deck = [...d.deck]; testSave(); testMenu(resume, note); });
  on('[data-opt]', el => { testCfg[el.dataset.opt] = !testCfg[el.dataset.opt]; testSave(); testMenu(resume, note); });
  on('[data-relic]', el => {
    const id = el.dataset.relic, top = scr.querySelector('.body')?.scrollTop || 0;
    testCfg.relics = testCfg.relics.includes(id) ? testCfg.relics.filter(x => x !== id) : [...testCfg.relics, id];
    testSave(); testMenu(resume, note); const body = scr.querySelector('.body'); if (body) body.scrollTop = top;
  });
  on('[data-fight]', el => testFight(el.dataset.fight));
  on('#tedit', () => testCards(() => testMenu(resume, note)));
  on('#tresume', () => resume());
  on('#tleave', () => { paused = false; const back = testKept; testKept = null; run = back; if (run) openMap(); else titleScreen(); });
}
// Every card of the game with a minus and a plus, one element at a time. Tap a name to read the card.
let testTab = 'fire';
function testCards(back) {
  const tabs = [...ELEM_IDS, 'fusion', 'neutral', 'magic circles'], ofTab = id => { const sp = SPELLS[id]; return CIRCLES[id] ? 'magic circles' : sp.pair ? 'fusion' : ELEMS[sp.el] ? sp.el : 'neutral'; };
  const list = Object.keys(SPELLS).filter(id => SPELLS[id].tier > 0 && ofTab(id) === testTab).sort((a, b) => SPELLS[a].cost - SPELLS[b].cost);
  const count = id => testCfg.deck.filter(c => cBase(c) === id).length;
  show(`<h2>Test deck</h2><p>${testCfg.deck.length} cards${testCfg.deck.length >= TEST_MAX ? ', the most it can hold' : ''}. Tap a name to read the card.</p>
    <div class="testm"><div class="tchips tabs">${tabs.map(t => `<button class="tchip${t === testTab ? ' on' : ''}" data-tab="${t}"><b>${ELEMS[t]?.name || t[0].toUpperCase() + t.slice(1)}</b></button>`).join('')}</div>
    <div class="tcards">${list.map(id => `<div class="tcard${count(id) ? ' in' : ''}" style="--c:${cardColors(id)[0]}"><button class="tname" data-see="${id}">${esc(SPELLS[id].name)}</button><button class="tstep" data-less="${id}" aria-label="Remove ${esc(SPELLS[id].name)}" ${count(id) ? '' : 'disabled'}>-</button><b>${count(id)}</b><button class="tstep" data-more="${id}" aria-label="Add ${esc(SPELLS[id].name)}" ${testCfg.deck.length >= TEST_MAX ? 'disabled' : ''}>+</button></div>`).join('')}</div></div>
    <div class="row"><button class="btn gold" id="tdone">Done</button><button class="btn ghost" id="tclear">Remove all</button></div>`);
  const again = () => { testSave(); testCards(back); };
  on('[data-tab]', el => { testTab = el.dataset.tab; testCards(back); scr.querySelector('.body').scrollTop = 0; });
  on('[data-see]', el => zoomCard({ learn: el.dataset.see, title: SPELLS[el.dataset.see].name }));
  on('[data-more]', el => { testCfg.deck.push(el.dataset.more); again(); });
  on('[data-less]', el => { testCfg.deck.splice(testCfg.deck.findLastIndex(c => cBase(c) === el.dataset.less), 1); again(); });
  on('#tclear', () => { testCfg.deck = []; again(); });
  on('#tdone', () => {
    if (!testCfg.deck.length) testCfg.deck = [...TEST_START];
    // the two elements used most: they decide the Golem's weakness
    const n = el => testCfg.deck.filter(c => { const sp = SPELLS[cBase(c)]; return sp.el === el || sp.pair?.split('+').includes(el); }).length;
    testCfg.els = [...ELEM_IDS].sort((a, b) => n(b) - n(a)).slice(0, 2); testSave(); back();
  });
}
function testFight(id) {
  const f = TEST_FIGHTS[id];
  newRun(testCfg.els);
  Object.assign(run, { test: testCfg, deck: [...testCfg.deck], tutorial: false, potions: [], floor: f.row, gold: 0 });
  for (const c of run.deck) run.spells[cBase(c)] = 1;
  testCfg.relics.forEach(addRelic);
  if (f.kind === 'boss') { run.boss = id; run.node = 'boss'; }
  if (f.kind === 'elite') eliteName = f.name;
  run.mp = run.maxMp;
  startRoom(f.kind, f.row, { waves: f.waves?.map(w => [...w]) });
  if (f.kind !== 'practice') return;
  if (!f.waves.length) for (const [x, z] of [[0, -1], [-1.9, -2.4], [1.9, -2.4]]) spawnEnemy('dummy', x, z);
  const hint = testPreset()?.tip, r = room;
  if (hint) { tip(hint); setTimeout(() => { if (room === r) tip(''); }, 9000); }
}
function testOver(text) {
  const r = room, secs = Math.round(r.time || 0);
  setTimeout(() => { if (room === r && run?.test && state !== 'test') { paused = false; testMenu(null, `${text} after ${secs} s.`); } }, 1300);
}

// Relics that give an element's trait a head start.
function startRelics() {
  if (has('hotcoal')) { P.heat = HEAT_STEP; burnShown = burnDmg(); if (hand) hand.stale = true; }
  if (has('stormjar')) P.charge = CHARGE_STEP;
  if (has('oldroot')) { if (!P.tree) plantTree(); P.tree.n = TREE_STEP; }
}
function startRoom(kind, row, opts = {}) {
  clearRoom(); hideScreen();
  state = 'room'; paused = false;
  buildRoom(kind);
  P.x = 0; P.z = RH / 2 - 3; P.fx = 0; P.fz = -1; P.foe = null; P.slashTurn = 0; P.locked = false; P.inv = 0; P.ward = 0; P.block = 0;
  run.mp = Math.max(run.mp, Math.round(run.maxMp * 0.6));
  room.waves = opts.waves || encounter(kind, row);
  room.bonusGold = opts.bonusGold || 0;
  room.waveT = 0.8;
  initHand(); startRelics(); controls(true); hud();
  if (kind === 'boss') setupBossBar();
  else if (kind === 'elite') banner('Elite', eliteName || 'Hollow Knight');
  else if (kind === 'mini') { const k = ENEMIES[room.waves[0][0]]; banner(k.name, k.rule); }
  else if (room.waves.length === 1 && kind === 'fight') banner('Quick fight');
  else banner(kind === 'practice' ? 'Practice' : `Floor ${row + 1}`);
  calmT = VOLLEY.first;
}
function roomCleared() {
  room.cleared = true;
  if (has('bandage')) { const n = healPlayer(BANDAGE); if (n) num(P.x, 2.4, P.z, `+${n}`, '#5fe8dc', true); }
  if (run.test) { banner('Cleared!'); sfx('win'); testOver('Won'); return; }
  run.rooms++;
  banner('Room cleared!');
  sfx('win');
  if (run.tutorial) { run.tutorial = false; tip(''); }
  if (room.kind === 'elite' && !room.mimicBonus && Math.random() < MIMIC_CHANCE) room.mimic = true;
  if (room.bonusGold) { run.gold += room.bonusGold; num(P.x, 2, P.z, `+${room.bonusGold}g`, '#f2a59c', true); }
  // reward chest in the room centre
  const c = new THREE.Group();
  const base = M(G.box, toon(0x81482b), 0, 0.35, 0); base.scale.set(1.1, 0.7, 0.75); c.add(base);
  const lid = M(G.cyl, toon(0xaa583c), 0, 0.72, 0); lid.scale.set(0.38, 1.1, 0.38); lid.rotation.z = Math.PI / 2; c.add(lid);
  const band = M(G.box, toon(0xf2a59c), 0, 0.5, 0, 0); band.scale.set(1.14, 0.12, 0.78); c.add(band);
  const lock = M(G.box, toon(0xf2a59c), 0, 0.55, 0.39, 0); lock.scale.set(0.18, 0.22, 0.06); c.add(lock);
  const glow = new THREE.Mesh(G.ring, add(0xf2a59c, 0.7)); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; glow.scale.setScalar(1.3); c.add(glow);
  const at = freeSpot(0, -1, 0.8); c.position.set(at.x, 0, at.z); // the room centre, or the nearest free spot
  scene.add(c); room.chest = c;
  emit(at.x, 1, at.z, { n: 40, color: '#f2a59c', speed: 4, up: 5, life: 0.9 });
  tipOnce('chest', 'Walk to the chest to claim your reward.');
}
function openChest() {
  if (room.mimic) return springMimic();
  scene.remove(room.chest); room.chest = null; tip('');
  sfx('coin');
  const gold = room.kind === 'elite' || room.kind === 'mini' ? randi(35, 50) : randi(14, 24);
  run.gold += gold;
  rewardScreen(room.kind, gold);
}
function exitRoom() { room.doorOpen = true; tipOnce('door', 'The door is open. Walk through it to continue.'); }

// ---------- rewards ----------
function spellOption(name) {
  const sp = SPELLS[name], n = copies(name);
  return { kind: `${CIRCLES[name] ? 'Magic circle' : sp.pair ? 'Fusion' : sp.support ? 'Neutral' : ELEMS[sp.el] ? ELEMS[sp.el].name : 'Card'}${sp.rar && !sp.support ? ` ${sp.rar}` : ''} · ${sp.cost} MP${n ? ` · you have ${n}` : ''}`, title: sp.name, learn: name };
}
// Three different cards to pick from: new spells more likely than copies.
const RAR_W = { starter: 1.5, common: 6, uncommon: 3, rare: 1 };
// The cards that build an element's growth. While the deck has none for an element of the run, every
// choice of 3 includes one, so luck cannot keep Heat or Cracks out of a run.
const BUILDERS = { fire: ['kindle', 'lance', 'twinflame', 'firering', 'cinders'], ice: ['shard', 'coldsnap', 'insight', 'frostarmor'] };
const missingGrowth = () => (run.elements || []).filter(el => BUILDERS[el] && !run.deck.some(c => BUILDERS[el].includes(cBase(c))));
function cardChoices(n) {
  const pool = poolFor().map(id => {
    const sp = SPELLS[id];
    let w = sp.support ? (sp.tier === 2 ? 0.5 : 0.8) : sp.pair ? 1.4 : RAR_W[sp.rar] || 1;
    if (sp.rar === 'rare' && run.floor < 1) w *= 0.4;
    return [id, w];
  });
  const out = [];
  const draw = ok => {
    const left = pool.filter(([id, w]) => w > 0 && !out.includes(id) && ok(id));
    if (!left.length) return false;
    let t = Math.random() * left.reduce((a, x) => a + x[1], 0);
    out.push(left.find(x => (t -= x[1]) < 0)[0]); return true;
  };
  if (n >= 3) for (const el of missingGrowth()) draw(id => BUILDERS[el].includes(id));
  while (out.length < n && draw(() => true));
  return shuffle(out);
}
const cardPrice = id => { const sp = SPELLS[id]; return sp.pair || sp.rar === 'rare' ? randi(110, 130) : sp.rar === 'uncommon' ? randi(70, 85) : randi(45, 58); };
const runeItem = (spell, r) => ({ face: 'rune', title: r.name, kind: SPELLS[spell].name, desc: r.desc, color: SPELLS[spell].color, glyph: spell });
const linkItem = l => ({ face: 'combo', title: l.name, kind: 'Auto-combo', desc: l.desc, color: '#a32921', art: ico('link') });
const relicItem = r => ({ face: 'relic', title: r.name, kind: 'Relic', desc: r.desc, color: r.color, art: relicIcon(r) });
const potionItem = id => ({ face: 'potion', title: POTIONS[id].name, kind: 'Potion', desc: POTIONS[id].desc, color: POTIONS[id].color, art: ico(POTIONS[id].icon) });
const slashItem = () => ({ face: 'slash', title: 'Slash', kind: 'Always ready', desc: statLine('slash', run?.spells.slash || 1), color: '#70312d', glyph: 'slash' });
function runeOption(spell, r) { const old = rune(spell); return { ...runeItem(spell, r), desc: r.desc + (old ? ` Replaces ${RUNES[spell].find(x => x.id === old).name}.` : ''), apply: () => { run.runes[spell] = r.id; } }; }
function linkOption(l) { return { ...linkItem(l), apply: () => run.links.push(l.id) }; }
const copies = name => run.deck.filter(s => cBase(s) === name).length;
const deckSpells = () => [...new Set(run.deck.map(cBase))];
// Deck list grouped by card, e.g. "Fireball x2, Fireball+ x1".
const deckList = () => [...new Set(run.deck)].sort().map(c => `${cardTitle(c)} x${run.deck.filter(x => x === c).length}`).join(', ');
function upgradeCard(c) { const i = run.deck.indexOf(c); if (i >= 0 && !cUp(c)) run.deck[i] = c + '+'; }
function upgradeRandomCard() { const list = run.deck.filter(c => !cUp(c)); if (!list.length) return null; const c = pick(list); upgradeCard(c); return SPELLS[c].name; }
// Picker to upgrade one card copy (Slay the Spire style: one copy, once).
function upgradeCardScreen(title, text, onPick, onBack) {
  const list = [...new Set(run.deck.filter(c => !cUp(c)))];
  const card = (c, i) => ({ i, learn: c, title: `${SPELLS[c].name}+`, lv: 2, up: true });
  show(`<h2>${esc(title)}</h2><p>${esc(text)}</p>
    ${list.length ? `<div class="deal">${list.map((c, i) => spellCard(c, card(c, i))).join('')}</div>` : '<p>Every card is already upgraded.</p>'}
    <button class="btn ghost" id="back">Back</button>`);
  paintCards(scr);
  on('.deal .spellc', el => { const c = list[+el.dataset.i]; pickCard(card(c), 'Upgrade', () => { upgradeCard(c); sfx('ward'); onPick(); }); });
  on('#back', onBack);
}
function runeChoices() { return shuffle(Object.keys(RUNES).filter(inDeck).flatMap(s => RUNES[s].filter(r => rune(s) !== r.id).map(r => [s, r]))); }
// Runs an option. Learning a spell adds a card to the deck.
function applyOption(o, done) {
  if (o.learn) addCard(o.learn); else o.apply();
  done();
}
function addCard(name) {
  if (!run.spells[name]) run.spells[name] = 1;
  run.deck.push(name);
}
// Picker to remove one card from the deck (never below 1 card).
function removeCardScreen(title, text, onPick, onBack) {
  const list = [...new Set(run.deck)].sort();
  const card = (s, i) => ({ i, learn: cBase(s), title: cardTitle(s), count: run.deck.filter(x => x === s).length, lv: cUp(s) ? 2 : 1, cant: run.deck.length <= 1 });
  show(`<h2>${esc(title)}</h2><p>${esc(text)} Your deck: <b>${run.deck.length} cards</b>.</p>
    <div class="deal">${list.map((s, i) => spellCard(cBase(s), card(s, i))).join('')}</div>
    <button class="btn ghost" id="back">Back</button>`);
  paintCards(scr);
  on('.deal .spellc', el => { const s = list[+el.dataset.i]; pickCard(card(s), 'Remove', () => { run.deck.splice(run.deck.indexOf(s), 1); sfx('coin'); onPick(); }); });
  on('#back', onBack);
}
function relicOption(r) { return { ...relicItem(r), relic: r, apply: () => addRelic(r.id) }; }
const unknown = list => list.filter(s => !run.spells[s]);
const freeRelics = () => shuffle(RELICS.filter(r => !has(r.id) && (!r.el || run.elements.includes(r.el))));
function rewardOptions(kind) {
  // Slay the Spire style: a fight gives gold and a pick of one card. Relics come from elites;
  // runes, auto-combos and upgrades come from shops, events and rest sites.
  return cardChoices(has('satchel') ? 4 : 3, kind === 'elite' ? 2.5 : 1).map(spellOption);
}
// Rarity frame colours: common silver, uncommon blue, rare gold, fusion prismatic.
function rarOf(id) { const sp = SPELLS[id]; if (!sp || id === 'slash' || id === 'hex') return ''; if (sp.pair) return 'fusion'; if (sp.rar === 'rare') return 'rare'; if (sp.rar === 'uncommon' || (sp.support && sp.tier === 2)) return 'uncommon'; return 'common'; }
const rarClass = id => rarOf(id) ? ` r-${rarOf(id)}` : '';
const hasGlyph = n => { try { return !!canonical(n); } catch { return false; } };
const tryBtn = id => id && id !== 'slash' && SPELLS[id] && hasGlyph(id) ? `<span class="try" data-try="${id}" role="button">${ico('pen')} Try it</span>` : '';
function wireTry(root = scr) { root.querySelectorAll('.try').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); practice(b.dataset.try); }, true)); }
// Practice pad: draw the card as often as you like; each try is graded and played on a dummy.
let practiceSurf = null;
function practice(id) {
  const box = $('practice'), sp = SPELLS[id];
  box.innerHTML = `<div class="pcard${rarClass(id)}"><div class="phead"><b>${esc(sp.name)}</b><span>${esc(sp.how)}</span></div>
    <div class="pmain"><div class="ppad"><canvas class="pguide" width="300" height="300"></canvas><canvas class="pdraw"></canvas></div>
    <div class="pside"><canvas class="pfx" width="150" height="150" data-fx="${id}"></canvas><p class="pmsg">Trace the faint shape. Lift your finger to try.</p><p class="pstat">Tries 0 · best: none</p></div></div>
    <div class="row"><button class="btn ghost" id="pguidebtn">Hide guide</button><button class="btn gold" id="pclose">Done</button></div></div>`;
  box.classList.remove('hidden');
  drawGlyph(box.querySelector('.pguide'), id);
  const fxc = box.querySelector('.pfx'); let playT = -1, tries = 0, best = null;
  const order = ['rough', 'good', 'perfect'];
  const loop = t => { if (box.classList.contains('hidden')) return; if (playT >= 0) { drawFx(fxc, id, (t - playT) / 1000); if (t - playT > 1800) playT = -1; } requestAnimationFrame(loop); };
  drawFx(fxc, id, 0.01); requestAnimationFrame(loop);
  const cv = box.querySelector('.pdraw');
  practiceSurf = new DrawSurface(cv, cv, {
    delay: glyphDelay,
    onGlyph: res => {
      tries++;
      const got = res && res.ok && res.name === id ? res : null;
      const msg = box.querySelector('.pmsg');
      if (got) {
        const pw = { rough: 50, good: 100, perfect: 150 }[got.grade];
        msg.innerHTML = `<b style="color:${got.grade === 'perfect' ? '#d60d00' : got.grade === 'good' ? '#00756c' : '#95574d'}">${got.grade[0].toUpperCase() + got.grade.slice(1)}!</b> ${pw}% power${got.grade === 'rough' ? '. Closer to the guide hits harder.' : ''}`;
        if (!best || order.indexOf(got.grade) > order.indexOf(best)) best = got.grade;
        playT = performance.now(); sfx('cast');
      } else {
        const other = res && res.ok && res.name !== id && SPELLS[res.name] ? SPELLS[res.name].name : null;
        msg.innerHTML = other ? `That looked like <b>${esc(other)}</b>. Check the marks: ${esc(sp.how.toLowerCase())}.` : 'Not recognized yet. Follow the numbers on the guide for stroke order.';
        sfx('fail');
      }
      box.querySelector('.pstat').textContent = `Tries ${tries} · best: ${best || 'none'}`;
      return got || { ...(res || {}), ok: false };
    },
    allowed: () => [...new Set([...poolFor(), ...Object.keys(run?.spells || {}), id])].filter(n => SPELLS[n] && hasGlyph(n)),
  });
  surfaces.push(practiceSurf);
  let guide = true;
  box.querySelector('#pguidebtn').onclick = () => { guide = !guide; box.querySelector('.pguide').style.opacity = guide ? 0.35 : 0; box.querySelector('#pguidebtn').textContent = guide ? 'Hide guide' : 'Show guide'; };
  box.querySelector('#pclose').onclick = () => { surfaces = surfaces.filter(x => x !== practiceSurf); practiceSurf = null; box.classList.add('hidden'); box.innerHTML = ''; };
}
const potionBottle = id => `<span class="bottle" style="--c:${POTIONS[id].color}"><svg viewBox="0 0 40 52" aria-hidden="true"><path d="M15 6h10v10l11 17-5 15H9L4 33l11-17z" fill="rgba(255,255,255,.55)"/><path d="M7 31h26l1.500 2.500L30 46.500H10L5.500 33.500z" fill="var(--c)"/><path d="M15 6h10v10l11 17-5 15H9L4 33l11-17z" fill="none" stroke="#2a1412" stroke-width="2"/><rect x="13.5" y="1.5" width="13" height="6" fill="#a5644e" stroke="#5d372a"/></svg><i>${ico(POTIONS[id].icon)}</i></span>`;
// ---------- keywords ----------
// One word for one effect, on every card, potion, relic and rune. kw() highlights them in a text;
// kwBox() explains them (beside an enlarged card, or next to the mouse on a PC). Keep the numbers in step with the rules.
const KEYWORDS = {
  perfectblock: ['Perfect Block', 'perfect block', 'Guard right before a big attack: no damage, hits back, full MP.'],
  perfect: ['Perfect', 'perfect', 'Neat drawing: 150% power.'],
  burn: ['Burn', 'burn(?:s|ing|ed)?', '1 damage a second, +1 for every 3 Heat.'],
  heat: ['Heat', 'heat', `Every 3 make Burn hit 1 harder, all fight. +1 when a card Burns an enemy, or kills it with the hit.`],
  crack: ['Crack', 'crack(?:s|ed)?', 'Ice cards that Slow or Freeze add 1. The 3rd Breaks.'],
  break: ['Break', 'breaks?', `Deals ${BREAK_DMG}, and ${BREAK_UP} more each time on that enemy.`],
  freeze: ['Freeze', 'freez(?:e|es|ing)|frozen', "Can't move or attack."],
  slow: ['Slow', 'slow(?:s|ed|ing)?', 'Half speed.'],
  root: ['Root', 'root(?:s|ed|ing)?', "Can't move, but can attack."],
  shock: ['Shock', 'shock', 'Next hit: +50% damage.'],
  block: ['Block', 'block', 'Soaks damage until used up or the ring at your feet runs out.'],
  charge: ['Charge', 'charge', '+1 per Lightning card. Every 3, all your spells jump once more, at 50%.'],
  again: ['Again', 'again!', 'Every 4th spell is cast again for free. Arcane cards make it every 3rd, then every 2nd.'], tree: ['Tree', 'tree', 'Starts without an attack. Every 2 Nature cards: +1. Hits with the element you cast last.'],
  chain: ['Chain', 'chains?', 'Jumps to nearby enemies. The number is how many it hits.'],
  pierce: ['Pierce', 'pierces?', 'Hits everyone in line.'],
  draw: ['Draw a card', 'draws? (?:a|1) card', '1 extra card in hand. It goes back after 2 casts.'],
  summon: ['Summon', 'summons?', 'Fights for you. Up to 3.'],
  circle: ['Magic circle', 'magic circles?', 'Draw it once. It works until the fight ends. More of the same add up.'],
  hex: ['Hex', 'hex(?:es)?', 'Clogs your hand. Cast 2 other spells to clear it.'],
};
// What each kind of item is; shown with its card.
const KINDS = {
  relic: ['Relic', 'Always works.'], rune: ['Rune', 'Changes one spell.'],
  combo: ['Auto-combo', 'Works on its own.'], potion: ['Potion', 'Tap in a fight. One use.'],
};
const KW_KEYS = Object.keys(KEYWORDS), KW_RE = new RegExp(`\\b(?:${KW_KEYS.map(k => `(${KEYWORDS[k][1]})`).join('|')})\\b`, 'gi');
const kw = text => esc(text).replace(KW_RE, m => `<em class="kw">${m[0].toUpperCase()}${m.slice(1)}</em>`);
function kwKeys(text, kind) {
  const found = new Set(KINDS[kind] ? [kind] : []);
  for (const m of String(text).matchAll(KW_RE)) found.add(KW_KEYS[m.slice(1).findIndex(x => x !== undefined)]);
  return [...found];
}
// A spell's keywords, plus the growth its Burn, Slow or Freeze feeds even if the card does not name it.
function spellKeys(id, lv = 1) {
  const keys = kwKeys(statLine(id, lv)), el = SPELLS[id].pair || SPELLS[id].el || '', put = (k, when) => { if (when && !keys.includes(k)) keys.push(k); };
  put('heat', keys.includes('burn') && el.includes('fire'));
  put('crack', el.includes('ice') && (keys.includes('slow') || keys.includes('freeze')));
  put('break', keys.includes('crack'));
  put('charge', el.includes('lightning')); put('again', el.includes('arcane')); put('tree', el.includes('nature'));
  if (CIRCLES[id]) keys.unshift('circle');
  return keys;
}
const kwBox = keys => keys.length ? `<div class="kws">${keys.map(k => { const [word, text] = KINDS[k] || [KEYWORDS[k][0], KEYWORDS[k][2]]; return `<div><b>${word}</b> ${text}</div>`; }).join('')}</div>` : '';
const cardKeys = o => o.learn ? spellKeys(o.learn, o.lv || 1) : kwKeys(o.desc, o.face);
// PC: point at a card (or reach it with Tab) and the box opens beside it.
const canHover = matchMedia('(hover:hover)');
function kwTip(el) {
  const tip = $('kwtip'), keys = el?.dataset.kw && canHover.matches && !smallCards.matches ? el.dataset.kw.split(' ') : [];
  tip.classList.toggle('hidden', !keys.length); if (!keys.length) return;
  tip.innerHTML = kwBox(keys);
  const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${r.right + 10 + w < innerWidth ? r.right + 10 : Math.max(6, r.left - 10 - w)}px`;
  tip.style.top = `${Math.max(6, Math.min(r.top, innerHeight - h - 6))}px`;
}
for (const id of ['screen', 'deck']) {
  $(id).addEventListener('mouseover', e => kwTip(e.target.closest('[data-kw]')));
  $(id).addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) kwTip(e.target.closest('[data-kw]')); });
  for (const ev of ['mouseleave', 'focusout', 'scroll', 'click']) $(id).addEventListener(ev, () => kwTip(null));
}
// ---------- upright spell cards ----------
// Every card (spell, potion, relic, rune, choice) is one 5:7 face with fixed zones, so a hand-drawn picture fits at any size.
// Hand cards are made by the same function, so they pick the same art up.
// To use drawn art, put the PNG next to this file and name it here:
//   CARD_FACES: whole card, 1000 x 1400 px. Key = a card id, an element id, 'neutral', 'fusion',
//               'potion', 'relic', 'rune', 'combo', 'choice', 'slash' or 'all'.
//   CARD_PICS:  only the picture behind the shape, 860 x 532 px. Key = a card id, or a title such as 'Ember Charm'.
const CARD_FACES = {}; // e.g. { fire: 'cards/fire.png' }
const CARD_PICS = {};  // e.g. { fireball: 'cards/fireball.png' }
const smallCards = matchMedia('(max-width:699px),(max-height:519px)');
const cardKind = id => { const sp = SPELLS[id]; return sp.pair ? 'fusion' : !sp.support && ELEMS[sp.el] ? sp.el : 'neutral'; };
// c: cls, color, faces (CARD_FACES keys, best first), gem, title, art, kind, text, price (text on the tag), i (index), cant, still (not a button)
function cardHtml(c) {
  const tag = c.still ? 'div' : 'button', face = [...c.faces, 'all'].map(k => CARD_FACES[k]).find(Boolean);
  return `<${tag} class="spellc${c.cls || ''}${c.cant ? ' cant' : ''}" style="--c:${c.color}${c.color2 ? `;--c2:${c.color2}` : ''}" data-i="${c.i ?? ''}"${c.keys?.length ? ` data-kw="${c.keys.join(' ')}"` : ''}><span class="in">
    <span class="face${face ? ' drawn' : ''}"${face ? ` style="background-image:url('${face}')"` : ''}>${face ? '' : `<svg viewBox="0 0 100 140" aria-hidden="true">${SHAPES[c.face] || (c.strip != null ? CARD_FRAME : ITEM_FRAME)}</svg>`}</span>
    ${c.gem ?? ''}<span class="name" data-fit>${esc(c.title)}</span>
    <span class="art">${c.art}</span>${c.strip ? `<span class="strip">${c.strip}</span>` : ''}<span class="tline">${c.kind}</span>
    <span class="txt" data-fit><span>${c.text}</span></span>
    ${c.price ? `<span class="price">${esc(c.price)}</span>` : ''}${c.count > 1 ? `<span class="count">x${c.count}</span>` : ''}</span></${tag}>`;
}
// Items have their own outline, so the kind is clear without reading: a potion is a flask, a relic a medallion
// on a plaque, a rune a stone tablet, an auto-combo a scroll. Drawn on the same 100 x 140 (5:7) face.
const CARD_FRAME = `<path class="rim" d="${thornPath(thornPts(0, 140, 4))}"/><path class="fill" d="${thornPath(thornPts(2.5, 140, 4))}"/><path class="half" d="${thornPath(thornPts(2.5, 140, 4).slice(3, 10))}"/><path class="paper" d="M7 86H93V132H7Z"/>`;
const ITEM_FRAME = `<path class="rim" d="${thornPath(thornPts(0, 140, 3))}"/><path class="fill" d="${thornPath(thornPts(1.5, 140, 3))}"/><path class="paper" d="${thornPath(thornPts(5, 140, 2.5))}"/>`;
const SHAPES = {
  potion: '<path class="edge" d="M39 9V18L5 47V125L16 137H84L95 125V47L61 18V9Z"/><path class="tint" d="M8.500 55L29 50 50 55 71 50 91.500 55V123.500L82.500 133.500H17.500L8.500 123.500Z"/><path class="cork" d="M34 2H66L63 11H37Z"/>',
  relic: '<path class="edge" d="M14 58H86L95 67V128L86 137H14L5 128V67Z"/><path class="edge" d="M50 2L74 12 84 36 74 60 50 70 26 60 16 36 26 12Z"/>',
  rune: '<path class="edge" d="M5 137V46L20 19 50 2 80 19 95 46V137Z"/><path class="crack" d="M12 126l7-6 2-8M90 60l-6 4-2 7M80 132l3-7"/>',
  combo: '<path class="edge" d="M9 9H91V131H9Z"/><path class="roll" d="M0 8.500L6 3H94L100 8.500 94 14H6ZM0 131.500L6 126H94L100 131.500 94 137H6Z"/>',
};
const cardPic = key => CARD_PICS[key] ? `<img src="${CARD_PICS[key]}" alt="">` : '';
// One effect per line, and a number stays beside its unit.
const effectLines = html => html.replace(/\.(<\/b>)? /g, '.$1\n').replace(/(\d(?:<\/b>)?) s\b/g, '$1\u00a0s');
// What an upgrade changes is marked: the words that differ from level 1.
const upText = id => { const was = statLine(id, 1).split(' '); return kw(statLine(id, 2).split(' ').map((w, i) => w === was[i] ? w : `\u0001${w}\u0002`).join(' ')).replace(/\u0001/g, '<b class="up">').replace(/\u0002/g, '</b>'); };
// o: title, lv (2 = upgraded), up (mark what the upgrade changes), note (after the rarity), i, price, cant, still
function spellCard(id, o = {}) {
  const sp = SPELLS[id], kind = cardKind(id), el = CIRCLES[id] ? 'Magic circle' : kind === 'fusion' ? 'Fusion' : kind === 'neutral' ? 'Neutral' : ELEMS[kind].name, [color, color2] = id === 'hex' ? ['#95574d'] : cardColors(id);
  return cardHtml({ ...o, keys: cardKeys({ ...o, learn: id }), cls: ` spell${rarClass(id)}${o.hand ? ' inhand' : ''}`, color, color2, faces: [id, kind], title: o.title || sp.name,
    gem: `<span class="gem${o.lv === 2 ? ' up' : ''}" title="MP cost">${figures(o.gem ?? sp.cost)}</span>`,
    art: `${cardPic(id)}<canvas class="gl" width="200" height="200"${o.hand ? '' : ` data-g="${id}" data-ink="1"`}></canvas>${o.hand ? '' : `<canvas class="fx" width="150" height="150" data-fx="${id}"></canvas>${tryBtn(id)}`}`,
    strip: id === 'hex' ? '' : handStat(id, o.lv || 1).map(([k, n, hot]) => `<span${hot ? ' class="hot"' : ''}>${ico(k)}${n ? `<b>${figures(n)}</b>` : ''}</span>`).join(''),
    kind: `${el}${sp.rar && !sp.support ? `<span class="rar"> · ${sp.rar}</span>` : ''}${o.note ? ` · ${esc(o.note)}` : ''}`,
    text: o.hand ? '' : effectLines(o.up ? upText(id) : kw(statLine(id, o.lv || 1))) });
}
// Everything that is not a spell. o: face (CARD_FACES key), title, kind, desc, color, art (html or an icon) or glyph (spell id), on (selected), i, price, cant, still
function itemCard(o) {
  return cardHtml({ ...o, keys: kwKeys(o.desc, o.face), cls: ` item${SHAPES[o.face] ? ` shaped s-${o.face}` : ''}${o.on ? ' on' : ''}${o.glyph ? ' dark' : ''}`, faces: [o.face || 'choice'], color: o.color || '#a32921', kind: esc(o.kind || ''),
    art: cardPic(o.title) || (o.glyph ? `<canvas class="big" width="144" height="144" data-g="${o.glyph}"></canvas>` : `<span class="pic">${o.art}</span>`), text: kw(o.desc) });
}
const shopCard = o => o.learn ? spellCard(o.learn, o) : itemCard(o);
// One line of loot on a paper strip.
const lootRow = (art, kind, title, text) => `${art}<span class="k">${esc(kind)}</span><span class="t">${esc(title)}</span><span class="d">${kw(text)}</span>`;
// A sheet of paper with a heading and a short text.
const page = (title, text, more = '') => `<div class="page"><h2>${esc(title)}</h2>${text ? `<p>${kw(text)}</p>` : ''}${more}</div>`;
// Shrinks card text until it fits its zone.
function fitCards(root) {
  root.querySelectorAll('[data-fit]').forEach(el => {
    el.style.fontSize = '';
    let px = parseFloat(getComputedStyle(el).fontSize);
    while (px > (el.closest('.inhand') ? 8 : 9) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) el.style.fontSize = `${px -= 0.5}px`;
  });
}
function paintCards(root) {
  root.querySelectorAll('canvas[data-g]').forEach(c => drawGlyph(c, c.dataset.g, true, c.dataset.ink ? INK : null));
  fitCards(root); startFx(root); wireTry(root);
}
const refitCards = () => { fitCards(scr); fitCards($('zoom')); fitCards($('deck')); };
addEventListener('resize', refitCards);
document.fonts?.addEventListener('loadingdone', refitCards);
// On a phone a tap first enlarges the card, so its text can be read before choosing.
function pickCard(o, label, act) {
  if (smallCards.matches || !canHover.matches) return zoomCard(o, label, act);
  if (!o.cant) act();
}
function closeZoom() { const z = $('zoom'); if (z.classList.contains('hidden')) return; z.classList.add('hidden'); z.innerHTML = ''; startFx(deckOpen() ? $('deck') : scr); }
// o is a card as shopCard takes it.
function zoomCard(o, label, act) {
  const z = $('zoom'), keys = cardKeys(o); kwTip(null);
  z.innerHTML = `<div class="zin" style="--kw:${keys.length}" role="dialog" aria-label="${esc(o.title)}">${shopCard({ ...o, still: true })}
    <div class="zside">${o.extra ? `<p class="zextra">${o.extra}</p>` : ''}${kwBox(keys)}
    <div class="row">${label ? `<button class="btn gold" id="ztake" ${o.cant ? 'disabled' : ''}>${esc(label)}</button>` : ''}<button class="btn ghost" id="zback">Back</button></div></div></div>`;
  z.classList.remove('hidden'); paintCards(z);
  z.onclick = e => { if (e.target === z) closeZoom(); };
  $('zback').onclick = closeZoom;
  if (label) $('ztake').onclick = () => { closeZoom(); act(); };
  $(label && !o.cant ? 'ztake' : 'zback').focus({ preventScroll: true });
}
addEventListener('keydown', e => { if (e.key !== 'Escape' || !$('practice').classList.contains('hidden')) return; if (!$('zoom').classList.contains('hidden')) closeZoom(); else if (deckOpen()) $('deckclose').click(); });
// A reward or shop option as a card, with its price tag.
const optionCard = (o, i) => ({ ...o, i, price: o.price ? `${o.price}g` : '', note: o.learn && copies(o.learn) ? `have ${copies(o.learn)}` : '', cant: (!!o.price && run.gold < o.price) || (!!o.remove && run.deck.length <= 1) });
function rewardScreen(kind, gold) {
  state = 'screen'; controls(false);
  const opts = kind === 'mini' ? Object.keys(CIRCLES).map(spellOption) : rewardOptions(kind);
  const relics = [];
  if (kind === 'elite') { const r = freeRelics()[0]; if (r) { addRelic(r.id); relics.push(r); } }
  if (room?.mimicBonus) { const r = freeRelics()[0]; if (r) { addRelic(r.id); relics.push(r); } }
  const potion = Math.random() < (kind === 'elite' ? 0.6 : 0.4) ? randomPotion() : null;
  show(`<div class="rw"><div class="rwside"><h2>${kind === 'elite' ? 'Elite defeated!' : kind === 'mini' ? 'Keeper defeated!' : 'Victory!'}</h2><p>You found <b style="color:var(--gold)">${gold} gold</b>.</p>
    ${relics.map(r => `<button class="card found" data-kw="${kwKeys(r.desc, 'relic').join(' ')}">${lootRow(relicIcon(r, 44), 'Relic', r.name, r.desc)}</button>`).join('')}
    ${potion ? `<button class="card found" data-kw="${kwKeys(POTIONS[potion].desc, 'potion').join(' ')}">${lootRow(potionBottle(potion), 'Potion', POTIONS[potion].name, POTIONS[potion].desc)}</button>` : ''}
    <p>${kind === 'mini' ? 'Pick a magic circle for your deck.' : 'Pick a card for your deck.'}</p></div>
    <div class="deal"${opts.length > 3 ? ' style="--third:calc((var(--row) - 245px)/4)"' : ''}>${opts.map((o, i) => shopCard(optionCard(o, i))).join('')}</div><button class="btn ghost" id="skip">Skip</button></div>`, true);
  paintCards(scr);
  const loot = [...relics.map(relicItem), ...(potion ? [potionItem(potion)] : [])];
  scr.querySelectorAll('.found').forEach((el, i) => el.addEventListener('click', () => zoomCard(loot[i])));
  const fin = () => { hideScreen(); state = 'room'; controls(true); hud(); exitRoom(); };
  const done = () => potion ? gainPotion(potion, fin) : fin();
  on('.deal .spellc', el => { const o = opts[+el.dataset.i]; pickCard(optionCard(o), 'Take this card', () => { sfx('coin'); applyOption(o, done); }); });
  on('#skip', done);
}

// ---------- merchant ----------
function merchant() {
  state = 'screen'; controls(false); clearRoom();
  const stock = [];
  for (const s of cardChoices(3)) stock.push({ ...spellOption(s), price: cardPrice(s) });
  freeRelics().slice(0, 2).forEach(r => stock.push({ ...relicOption(r), price: r.price + randi(-5, 10) }));
  const rc = runeChoices()[0];
  if (rc) stock.push({ ...runeOption(...rc), price: randi(60, 75) });
  const lk = shuffle(LINKS.filter(linkReady))[0];
  if (lk) stock.push({ ...linkOption(lk), price: randi(85, 100) });
  for (const id of [...new Set([randomPotion(), randomPotion(), randomPotion()])]) stock.push({ ...potionItem(id), potion: id, price: POTIONS[id].price + randi(-5, 5) });
  const removal = { title: 'Remove a card', desc: 'Your best cards come up more often.', price: 75, remove: true };
  stock.push(removal);
  const shelf = (name, want) => { const cards = stock.map((o, i) => !want(o) ? '' : o.sold ? '<div class="spellc gone"><span class="in">Sold</span></div>' : shopCard(optionCard(o, i))).join(''); return cards && `<section><h3 class="shelf">${name}</h3><div class="deal">${cards}</div></section>`; };
  const render = () => {
    show(`<h2>Merchant</h2><p>You have <b style="color:var(--ink)">${run.gold} gold</b> and ${run.hp}/${run.maxHp} HP.</p>
     <div class="shelves">${shelf('Cards', o => o.learn)}${shelf('Relics', o => o.face === 'relic')}${shelf(rc && lk ? 'Runes, combos' : rc ? 'Runes' : 'Combos', o => o.face === 'rune' || o.face === 'combo')}${shelf('Potions', o => o.potion)}</div>
     <button class="card found svc" data-i="${stock.indexOf(removal)}" ${removal.sold || optionCard(removal).cant ? 'disabled' : ''}>${lootRow(`<span class="flame">${ico('flame')}</span>`, removal.sold ? 'Sold' : 'Service · {cost}', removal.title, removal.desc).replace('{cost}', `<span class="cost${run.gold < removal.price ? ' no' : ''}">${removal.price}g</span>`)}</button>
     <div class="row"><button class="btn gold" id="leave">Leave</button><button class="btn ghost" id="book">Spellbook</button></div>`);
    paintCards(scr);
    on('.deal button.spellc, .svc', el => {
      const o = stock[+el.dataset.i], sold = () => { o.sold = true; render(); };
      pickCard(optionCard(o), `Buy for ${o.price}g`, () => {
        if (o.remove) return removeCardScreen('Remove a card', `Costs ${o.price} gold.`, () => { run.gold -= o.price; sold(); }, render);
        run.gold -= o.price; sfx('coin');
        if (o.potion) { o.sold = true; return gainPotion(o.potion, render); }
        applyOption(o, sold);
      });
    });
    on('#leave', openMap);
    on('#book', () => spellbook(render));
  };
  render();
}

// ---------- rest ----------
function rest() {
  state = 'screen'; controls(false); clearRoom();
  const heal = Math.round(run.maxHp * 0.35), up = run.deck.filter(c => !cUp(c));
  const choices = [
    { title: 'Rest', kind: 'Campfire', desc: `Heal ${heal} HP and fill your MP. You have ${run.hp}/${run.maxHp} HP.`, art: ico('flame'), run: () => { run.hp = Math.min(run.maxHp, run.hp + heal); run.mp = run.maxMp; sfx('ward'); openMap(); } },
    ...(up.length ? [{ title: 'Upgrade', kind: 'Smith', desc: 'Make one card stronger.', art: ico('hammer'), run: () => upgradeCardScreen('Smith', 'Pick one card to upgrade.', openMap, rest) }] : []),
    { title: 'Remove', kind: 'Meditate', desc: `Take one card out of your deck (${run.deck.length} cards).`, art: ico('moon'), cant: run.deck.length <= 1, run: () => removeCardScreen('Meditate', 'Pick one card to remove.', openMap, rest) },
  ];
  show(`${page('Rest site', 'Choose one.')}<div class="deal">${choices.map((o, i) => itemCard({ ...o, i })).join('')}</div>`);
  paintCards(scr);
  on('.deal .spellc:not(.cant)', el => choices[+el.dataset.i].run());
}

// ---------- events ----------
// Choices are cards: title, kind (small line), desc, cost (tag), art or glyph, can(), run() -> result text, or null when it moves on by itself.
// learn: a spell card. leave: also show a Leave button.
const upgradeChoice = title => ({ title, kind: 'Upgrade', desc: 'Upgrade a random card.', art: ico('book'), run: () => { const u = upgradeRandomCard(); return u ? `${u} is now ${u}+.` : 'All your cards are upgraded already.'; } });
const EVENTS = [
  () => ({
    title: 'Whispering Shrine', text: 'The shrine wants a little of your life.', leave: true,
    options: [
      { title: 'Give blood', kind: 'Relic', desc: 'Get a random relic.', cost: '3 HP', art: ico('mana'), can: () => run.hp > 3, run: () => { run.hp -= 3; const r = freeRelics()[0]; if (!r) return 'The shrine has nothing left to give.'; addRelic(r.id); return `You got ${r.name}. ${r.desc}`; } },
    ],
  }),
  () => {
    const s = cardChoices(1)[0];
    return {
      title: 'Wandering Archmage', text: 'An old mage offers you a lesson.', leave: true,
      options: [
        s ? { ...spellOption(s), cost: '40g', can: () => run.gold >= 40, run: () => { run.gold -= 40; addCard(s); return `${SPELLS[s].name} joins your deck.`; } } : upgradeChoice('Ask for advice'),
        { title: 'Train slash', kind: 'Free', desc: 'Slash deals +1 damage.', color: '#70312d', glyph: 'slash', can: () => run.spells.slash < 4, run: () => { run.spells.slash++; return `Slash is now level ${run.spells.slash}.`; } },
      ],
    };
  },
  () => ({
    title: 'Moonlit Spring', text: 'The water glows. What will you do?',
    options: [
      { title: 'Drink', kind: 'Heal', desc: 'Heal 50% of max HP.', art: ico('heal'), run: () => { run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp / 2)); return `You have ${run.hp}/${run.maxHp} HP now.`; } },
      { title: 'Dip your staff', kind: 'MP', desc: '+2 max MP.', color: '#d9b8a8', art: ico('mana'), run: () => { run.maxMp += 2; run.mp += 2; return `Your max MP is now ${run.maxMp}.`; } },
    ],
  }),
  () => ({
    title: 'Ambush!', text: 'Slimes and imps bar your way, but they guard gold.',
    options: [{ title: 'Fight', kind: 'Battle', desc: 'A normal fight, plus 30 gold.', art: ico('swords'), run: () => { startRoom('fight', run.floor, { bonusGold: 30 }); return null; } }],
  }),
  () => {
    const target = pick(Object.keys(run.spells).filter(s => s !== 'slash').concat(['frost', 'ward', 'lightning']));
    return { title: 'Sealed Vault', text: `Draw ${SPELLS[target].name} to open the door. Inside: 50 gold and an upgraded card. You have 3 tries.`, puzzle: target };
  },
  () => ({
    title: 'Rune Carver', text: 'A dwarf can carve a rune into one of your spells.', leave: true,
    options: runeChoices().slice(0, 2).map(([sp, r]) => ({ ...runeOption(sp, r), cost: '2 HP', can: () => run.hp > 2, run: () => { run.hp -= 2; run.runes[sp] = r.id; return `${SPELLS[sp].name} now has the ${r.name}.`; } })),
  }),
  () => ({
    title: 'Ancient Library', text: 'Pick one book to study.',
    options: [...shuffle(LINKS.filter(linkReady)).slice(0, 2).map(l => ({ ...linkOption(l), run: () => { run.links.push(l.id); return `You learned ${l.name}. It works on its own.`; } })), upgradeChoice('Technique')],
  }),
  () => {
    const a = randomPotion(); let b = randomPotion(); while (b === a) b = randomPotion();
    const one = id => ({ ...potionItem(id), run: () => { gainPotion(id, () => eventResult('Alchemy Lab', `You took ${POTIONS[id].name}.`)); return null; } });
    return {
      title: 'Alchemy Lab', text: 'Take one of the flasks, or both for 2 HP.', leave: true,
      options: [
        one(a), one(b),
        { title: 'Take both', kind: 'Potions', desc: 'You get both, but one cuts you.', cost: '2 HP', art: potionBottle(a) + potionBottle(b), can: () => run.hp > 2, run: () => { run.hp -= 2; gainPotion(a, () => gainPotion(b, () => eventResult('Alchemy Lab', 'You took both potions and lost 2 HP.'))); return null; } },
      ],
    };
  },
  () => ({
    title: 'Goblin Gambler', text: 'A goblin flips a coin. Care to bet?', leave: true,
    options: [
      { title: 'Bet', kind: '50 : 50', desc: 'Win 20 gold or lose 20 gold.', art: ico('coins'), can: () => run.gold >= 20, run: () => { if (Math.random() < 0.5) { run.gold += 20; sfx('coin'); return 'You won 20 gold!'; } run.gold -= 20; return 'You lost 20 gold.'; } },
    ],
  }),
];
function eventResult(title, text) { show(`${page(title, text)}<button class="btn gold" id="ok">Continue</button>`); on('#ok', openMap); }
function event(ev = pick(EVENTS)()) {
  state = 'screen'; controls(false); clearRoom();
  if (ev.puzzle) return puzzle(ev);
  const cards = ev.options.map((o, i) => ({ ...o, i, price: o.cost, cant: !!o.can && !o.can() }));
  show(`${page(ev.title, ev.text)}<div class="deal">${cards.map(shopCard).join('')}</div>${ev.leave ? '<button class="btn ghost" id="leave">Leave</button>' : ''}`);
  paintCards(scr);
  on('.deal .spellc', el => {
    const o = cards[+el.dataset.i], go = () => { const res = o.run(); if (res !== null) eventResult(ev.title, res); };
    if (o.learn || cardKeys(o).length) pickCard(o, o.cost ? `Take for ${o.cost}` : 'Take', go); else if (!o.cant) go();
  });
  on('#leave', openMap);
}
function puzzle(ev) {
  let tries = 3;
  show(`${page(ev.title, ev.text, `<div class="row"><canvas class="carving" width="160" height="160" data-g="${ev.puzzle}"></canvas>
    <div><canvas class="puzzle" id="pz"></canvas><p id="pzmsg">Draw here. Tries left: 3</p></div></div>`)}
    <button class="btn ghost" id="give">Give up</button>`);
  drawGlyph(scr.querySelector('canvas[data-g]'), ev.puzzle);
  const cv = $('pz');
  const surf = new DrawSurface(cv, cv, {
    delay: glyphDelay,
    onGlyph: res => {
      const ok = res && res.ok && res.name === ev.puzzle;
      if (ok) {
        sfx('win'); surfaces = surfaces.filter(s => s !== surf);
        const gold = 50; run.gold += gold; const u0 = upgradeRandomCard();
        setTimeout(() => eventResult('The vault opens!', `You got ${gold} gold.${u0 ? ` ${u0} is now ${u0}+.` : ''}`), 500);
        return res;
      }
      tries--; sfx('fail');
      $('pzmsg').textContent = tries > 0 ? `Not quite. Tries left: ${tries}` : 'The door stays shut.';
      if (tries <= 0) { surfaces = surfaces.filter(s => s !== surf); setTimeout(() => eventResult(ev.title, 'The door stays shut.'), 600); }
      return { ...(res || {}), ok: false };
    },
  });
  surfaces.push(surf);
  on('#give', () => { surfaces = surfaces.filter(s => s !== surf); openMap(); });
}

// ---------- spellbook / pause ----------
let bookReturn = null;
function spellbook(back) {
  const prev = state; paused = true; controls(false);
  bookReturn = back || (prev === 'room' ? () => { state = 'room'; paused = false; hideScreen(); controls(true); } : openMap);
  if (prev === 'room') state = 'room';
  const known = Object.keys(run.spells);
  const others = poolFor().filter(s => !run.spells[s]);
  const myPrimes = Object.entries(PRIMES).filter(([k]) => { const [a, b] = k.split('>'); return run.spells[a] && (b === '*' || run.spells[b]); });
  const mine = [...run.relics.map(id => relicItem(relicById(id))), ...Object.entries(run.runes).map(([sp, id]) => runeItem(sp, RUNES[sp].find(x => x.id === id))), ...run.links.map(id => linkItem(LINKS.find(x => x.id === id)))];
  const bookCard = s => { const u = run.deck.filter(c => cBase(c) === s && cUp(c)).length; return { learn: s, title: SPELLS[s].name, count: copies(s), note: u ? `${u} upgraded` : '', extra: moreAbout(s, 1) }; };
  const small = 'style="font-size:22px"', hinted = [...new Set(myPrimes.filter(([k]) => !combosFound.has(k)).map(([k]) => SPELLS[k.split('>')[0]].name))];
  show(`${page('Spellbook', `Your deck has ${run.deck.length} cards. You hold 4 in a fight.`, hand && hand.slots.some(c => c && c.name === 'hex') ? '<p>A Hex is clogging your hand. Cast 2 other spells to clear it.</p>' : '')}
    <div class="deal">${itemCard({ ...slashItem(), kind: `Level ${run.spells.slash}`, still: true })}${known.filter(s => s !== 'slash').map(s => spellCard(s, bookCard(s))).join('')}</div>
    ${others.length ? `<p style="opacity:.8">Not learned yet: ${others.length} cards.</p>` : ''}
    ${page(`Combos: ${combosFound.size} of ${Object.keys(PRIMES).length} found`, `Cast two spells within ${PRIME_WINDOW} seconds, and the first changes the second.${hinted.length ? ` Try starting with ${hinted.join(' or ')}.` : ''}`)}
    <div class="cards">${Object.entries(PRIMES).filter(([k]) => combosFound.has(k)).map(([k, p]) => { const [a, b] = k.split('>'); return `<div class="card"><span class="k">${SPELLS[a].name} + ${b === '*' ? 'any spell' : SPELLS[b].name}</span><span class="t">${esc(p.name)}</span><span class="d">${kw(p.desc)}</span></div>`; }).join('')}</div>
    ${mine.length ? `<h2 ${small}>Relics, runes and auto-combos</h2><div class="deal">${mine.map(o => itemCard({ ...o, still: true })).join('')}</div>` : ''}
    <div class="row"><button class="btn gold" id="close">Close</button><button class="btn ghost" id="snd">${muted ? 'Sound: off' : 'Sound: on'}</button>${prev === 'room' ? '<button class="btn ghost" id="quit">Abandon run</button>' : ''}<button class="btn ghost" id="test">Test mode</button></div>`);
  on('#test', () => { bookReturn = null; paused = false; clearRoom(); testMenu(); });
  paintCards(scr);
  on('.deal button.spellc:not(.item)', el => zoomCard(bookCard(known.filter(x => x !== 'slash')[[...el.parentNode.children].indexOf(el) - 1])));
  on('#snd', el => { muted = !muted; el.textContent = muted ? 'Sound: off' : 'Sound: on'; });
  on('#close', resumeFromBook);
  on('#quit', () => { saved = null; titleScreen(); });
}
// Under an enlarged card of your own: what an upgrade would make of it, and its rune.
const moreAbout = (id, lv) => { const r = rune(id) && RUNES[id].find(x => x.id === rune(id)); return [lv === 1 ? `<b>Upgraded:</b> ${upText(id)}` : '', id === 'tearcircle' ? '<b>2nd copy:</b> every 2nd card. More copies: +25% power.' : '', r ? `<b>${esc(r.name)}:</b> ${kw(r.desc)}` : ''].filter(Boolean).join('<br>'); };
// ---------- your deck: every card you own now, from any screen or mid-fight (pauses) ----------
const deckOpen = () => !$('deck').classList.contains('hidden');
function deckButton() {
  const on = !!run && (state === 'map' || state === 'screen') && !scr.classList.contains('hidden');
  $('deckbtn').classList.toggle('hidden', !on);
  if (on) $('deckbtn').querySelector('b').textContent = run.deck.length;
}
function openDeck() {
  if (!run || deckOpen() || (state === 'room' && paused)) return;
  const d = $('deck'), fight = state === 'room';
  if (fight) { paused = true; pad.cancel(); controls(false); }
  // magic circles stand first, under their own heading
  const isCircle = c => !!CIRCLES[cBase(c)];
  const list = [...new Set(run.deck)].sort((a, b) => isCircle(b) - isCircle(a) || SPELLS[cBase(a)].cost - SPELLS[cBase(b)].cost || a.localeCompare(b));
  const cards = list.map((c, i) => { const id = cBase(c), lv = cUp(c) ? 2 : 1, n = run.deck.filter(x => x === c).length;
    return { i, learn: id, title: cardTitle(c), count: n, lv, extra: moreAbout(id, lv) }; });
  const rings = list.filter(isCircle).length, deal = part => `<div class="deal">${part.map(shopCard).join('')}</div>`;
  kwTip(null);
  d.innerHTML = `<div class="wrap"><div class="row deckhead"><h2>Your deck: ${run.deck.length} cards</h2><button class="btn gold" id="deckclose">Close</button></div><div class="body">${rings ? `<h3 class="decksec">Magic circles</h3>${deal(cards.slice(0, rings))}<h3 class="decksec">Spells</h3>` : ''}${deal(cards.slice(rings))}</div></div>`;
  d.classList.remove('hidden'); paintCards(d);
  d.querySelectorAll('.deal .spellc').forEach((el, i) => el.addEventListener('click', () => zoomCard(cards[i])));
  $('deckclose').onclick = () => { kwTip(null); d.classList.add('hidden'); d.innerHTML = ''; if (fight) { paused = false; controls(true); } else startFx(scr); };
}
$('deckbtn').addEventListener('click', openDeck);
function resumeFromBook() { const f = bookReturn; bookReturn = null; paused = false; f ? f() : openMap(); }

function gameOver() {
  if (run.test) { state = 'dead'; controls(false); testOver('You fell'); return; }
  state = 'dead'; saved = null;
  setTimeout(() => {
    controls(false);
    show(`<div class="page"><h2>Your run has ended</h2><p>You fell on floor ${run.floor + 1}.</p>
      <div class="stats"><span>Rooms cleared <b>${run.rooms}</b></span><span>Enemies defeated <b>${run.kills}</b></span><span>Spells <b>${Object.keys(run.spells).length}</b></span><span>Relics <b>${run.relics.length}</b></span></div></div>
      <div class="row"><button class="btn gold" id="again">New run</button><button class="btn ghost" id="title">Title</button></div>`);
    on('#again', () => elementPicker(els => { newRun(els); run.tutorial = false; openMap(); }));
    on('#title', titleScreen);
  }, 900);
}
function victory() {
  if (state !== 'room') return;
  if (run.test) { testOver('Won'); return; }
  state = 'won'; saved = null; controls(false); sfx('win');
  const mins = Math.round((Date.now() - run.start) / 60000);
  show(`<h1>Victory!</h1><div class="page"><p>You defeated ${esc(BOSSES[bossId()].name)}.</p>
    <div class="stats"><span>Time <b>${mins} min</b></span><span>Rooms cleared <b>${run.rooms}</b></span><span>Enemies defeated <b>${run.kills}</b></span><span>Gold <b>${run.gold}</b></span><span>Spells <b>${Object.keys(run.spells).length}</b></span><span>Relics <b>${run.relics.length}</b></span></div></div>
    <div class="row"><button class="btn gold" id="again">New run</button></div>`, true);
  on('#again', () => elementPicker(els => { newRun(els); run.tutorial = false; openMap(); }));
}

$('deckhud').addEventListener('click', openDeck);
$('menubtn').addEventListener('click', () => { if (state !== 'room') return; if (run.test) { paused = true; controls(false); testMenu(() => { paused = false; hideScreen(); controls(true); if (room.kind === 'boss') $('bossbar').classList.remove('hidden'); }); } else spellbook(); });

// =====================================================================
// Update
// =====================================================================
// Shooters hold fire while a pillar hides you, and walk around it: flank() is the side to strafe to (0 = clear view).
const seesYou = e => clearLine(e.x, e.z, P.x, P.z);
function flank(e) {
  if (seesYou(e)) { e.flankT = 0; return 0; }
  if (!(e.flankT > 0)) { // choose the shorter way round, then stick to it for a while
    const o = room.obs.find(o => segDist(o.x, o.z, { ax: e.x, az: e.z, bx: P.x, bz: P.z }) < o.r), dx = P.x - e.x, dz = P.z - e.z;
    e.flankSide = o && (o.x - e.x) * -dz + (o.z - e.z) * dx > 0 ? -1 : 1; e.flankT = 2.5;
  }
  return e.flankSide;
}
// Walking straight into a pillar slides you around it instead of getting stuck.
function slideRound(e, dt) {
  const f = flank(e); if (e.flankT > 0) e.flankT -= dt; else return;
  const o = room.obs.find(o => Math.hypot(o.x - e.x, o.z - e.z) < o.r + e.r + 0.15); if (!o || e.state === 'dash') return;
  const ox = o.x - e.x, oz = o.z - e.z, d = Math.hypot(ox, oz) || 1, dx = P.x - e.x, dz = P.z - e.z; if (ox * dx + oz * dz < 0) return;
  const v = Math.min(3, Math.hypot(e.vx, e.vz)) * 0.8 * dt; e.x += -oz / d * f * v; e.z += ox / d * f * v;
}
const upd = {
  dummy(e) { e.vx = e.vz = 0; },
  slime(e, dt, dx, dz, d) {
    e.t += dt;
    if (e.state === 'move') {
      const hop = (e.t % 1.0);
      if (hop < 0.55) { const sp = e.def.speed * 1.8; e.vx += (dx / d * sp - e.vx) * 6 * dt; e.vz += (dz / d * sp - e.vz) * 6 * dt; }
      else { e.vx *= 0.85; e.vz *= 0.85; }
      e.model.body.position.y = hop < 0.55 ? Math.sin(hop / 0.55 * Math.PI) * 0.5 : 0;
      const sq = hop < 0.55 ? 1 : 1 - Math.sin((hop - 0.55) / 0.45 * Math.PI) * 0.25;
      e.model.body.scale.set(1 + (1 - sq) * 0.7, sq, 1 + (1 - sq) * 0.7);
    }
    if (d < e.r + 0.45 && e.model.body.position.y < 0.35) hurtPlayer(e.dmg);
  },
  imp(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    const fl = flank(e), want = d > 7 || (fl && d > 3) ? 1 : d < 4.5 ? -1 : 0, side = fl * 1.6 || (Math.sin(e.t * 0.8 + e.x) > 0 ? 1 : -1);
    const tx = dx / d * want * e.def.speed + (-dz / d) * side * e.def.speed * 0.6, tz = dz / d * want * e.def.speed + (dx / d) * side * e.def.speed * 0.6;
    e.vx += (tx - e.vx) * 3 * dt; e.vz += (tz - e.vz) * 3 * dt;
    e.model.body.position.y = 0.9 + Math.sin(e.t * 4) * 0.12;
    e.model.wings.forEach(w => w.rotation.y = w.userData.side * (0.6 + Math.sin(e.t * 18) * 0.5));
    if (e.cd <= 0 && d < 12 && !fl) {
      e.cd = rand(1.8, 2.6) - Math.min(0.6, run.floor * 0.08);
      const [lx, lz] = leadDir(e, 6.5); enemyShot(e.x, e.z, lx, lz, 6.5, e.dmg, 0xff3b26);
      if (fierce() && depth(run.floor) >= 5) later(0.35, () => { const x = P.x - e.x, z = P.z - e.z, l = Math.hypot(x, z) || 1; enemyShot(e.x, e.z, x / l, z / l, 6.5, e.dmg, 0xff3b26); }, e); // and one where you stand
    }
  },
  wisp(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    const fl = flank(e), want = d > 6 || (fl && d > 3) ? 1 : d < 3 ? -1 : 0, side = fl || (Math.sin(e.t * 0.6 + e.z) > 0 ? 1 : -1);
    const tx = dx / d * want * e.def.speed + (-dz / d) * side * e.def.speed, tz = dz / d * want * e.def.speed + (dx / d) * side * e.def.speed;
    e.vx += (tx - e.vx) * 2 * dt; e.vz += (tz - e.vz) * 2 * dt;
    e.model.body.position.y = 1.9 + Math.sin(e.t * 3) * 0.2;
    if (Math.random() < 0.3) emit(e.x, e.model.body.position.y + 0.3, e.z, { n: 1, color: '#a2f6ec', speed: 0.3, up: 1, life: 0.5, size: 0.3, grav: -1 });
    if (e.cd <= 0 && d < 11 && !fl) { e.cd = rand(2.2, 3); const [lx, lz] = leadDir(e, 5); enemyShot(e.x, e.z, lx, lz, 5, e.dmg, 0x56e0d2).hex = true; }
  },
  shield(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    // turns slowly, so you can blink or walk behind it
    const want = Math.atan2(dx, dz); let df = want - e.face; df = Math.atan2(Math.sin(df), Math.cos(df));
    e.face += clamp(df, -1.5 * dt, 1.5 * dt);
    e.model.g.rotation.y = e.face;
    if (d > 1.4) { e.vx += (Math.sin(e.face) * e.def.speed - e.vx) * 3 * dt; e.vz += (Math.cos(e.face) * e.def.speed - e.vz) * 3 * dt; }
    e.model.arm.rotation.x = e.cd > 1 ? -1 + (1.4 - e.cd) * 4 : Math.sin(e.t * 5) * 0.15;
    if (d < 1.8 && e.cd <= 0) { e.cd = 1.4; ringFx(e.x + Math.sin(e.face), e.z + Math.cos(e.face), 1.1, '#7fb9fd', 0.25); if (d < 1.9) hurtPlayer(e.dmg); }
  },
  knight(e, dt, dx, dz, d) {
    e.cd -= dt; e.st -= dt;
    const m = e.model;
    e.bigCd = (e.bigCd ?? 7) - dt;
    if (e.bigLeft > 0) {
      e.vx *= 0.8; e.vz *= 0.8; m.arm.rotation.x = -2.6; m.body.position.y = Math.sin(e.t * 30) * 0.03; e.t += dt;
      e.bigLeft -= dt;
      if (e.bigLeft <= 0) { landBig(e, Math.round(e.dmg * 1.8)); e.bigCd = rand(9, 12); m.arm.rotation.x = 0; }
      return;
    }
    if (e.state === 'move' && e.bigCd <= 0) { startBig(e, 2.6, 'Shockwave'); return; }
    if (e.state === 'move') {
      e.vx += (dx / d * e.def.speed - e.vx) * 4 * dt; e.vz += (dz / d * e.def.speed - e.vz) * 4 * dt;
      m.arm.rotation.x = Math.sin(e.t * 6) * 0.2; e.t += dt;
      if (d < 2.2 && e.cd <= 0.8) { e.state = 'swing'; e.st = 0.5; }
      else if (e.cd <= 0 && d > 3) {
        e.state = 'wind'; e.st = 0.8; e.dir = [dx / d, dz / d];
        const line = new THREE.Mesh(G.plane, add(0xff2a14, 0.35)); line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(dx, dz) + Math.PI; line.scale.set(1.4, 9, 1);
        line.position.set(e.x + dx / d * 4.5, 0.07, e.z + dz / d * 4.5); line.geometry = G.plane;
        addFx(line, 0.8, (o, k) => o.material.opacity = 0.2 + 0.3 * Math.abs(Math.sin(k * 12)));
      }
    } else if (e.state === 'wind') {
      e.vx *= 0.8; e.vz *= 0.8; m.body.rotation.x = -0.2;
      if (e.st <= 0) { e.state = 'dash'; e.st = 0.6; e.vx = e.dir[0] * 13; e.vz = e.dir[1] * 13; m.body.rotation.x = 0.25; }
    } else if (e.state === 'dash') {
      emit(e.x, 0.3, e.z, { n: 2, color: '#ddd3d0', speed: 1, life: 0.4, up: 0.5 });
      if (d < e.r + 0.5) hurtPlayer(e.dmg);
      if (e.st <= 0) { e.state = 'move'; e.cd = rand(3, 4.5); m.body.rotation.x = 0; }
    } else if (e.state === 'swing') {
      e.vx *= 0.8; e.vz *= 0.8;
      m.arm.rotation.y = -1.2 + (1 - e.st / 0.5) * 2.4;
      if (e.st < 0.25 && !e.swung) { e.swung = true; if (d < 2.6) hurtPlayer(Math.round(e.dmg * 0.7)); ringFx(e.x + dx / d, e.z + dz / d, 1.4, '#ff2a14', 0.25); }
      if (e.st <= 0) { e.state = 'move'; e.swung = false; e.cd = Math.max(e.cd, 1.2); m.arm.rotation.y = 0; }
    }
    if (e.state !== 'dash') { e.model.g.rotation.y = Math.atan2(dx, dz); }
  },
  witch(e, dt, dx, dz, d) {
    e.t += dt;
    const m = e.model;
    m.orbs.rotation.y += dt * [1.5, 3, 6][bossPhase(e) - 1];
    if (bossTick(e, dt)) return;
    e.cd -= dt; const ph = e.ph;
    m.body.position.y = 0.3 + Math.sin(e.t * 2) * 0.15;
    const fl = flank(e); // -1 or 1 while a pillar hides you: she circles to find you
    if (ph === 3) { // last stand: she holds the middle of the room
      e.vx += (-e.x - e.vx) * 2 * dt; e.vz += (-3 - e.z - e.vz) * 2 * dt;
    } else {
      const want = d > 8 || (fl && d > 4) ? 1 : d < 5 ? -1 : 0, side = fl * 2 || 1;
      e.vx += (dx / d * want * e.def.speed + (-dz / d) * side * e.def.speed * 0.5 - e.vx) * 2 * dt;
      e.vz += (dz / d * want * e.def.speed + (dx / d) * side * e.def.speed * 0.5 - e.vz) * 2 * dt;
    }
    e.bigCd = (e.bigCd ?? 9) - dt;
    if (e.bigLeft > 0) {
      m.orbs.rotation.y += dt * 8; e.vx *= 0.9; e.vz *= 0.9;
      if (Math.random() < 0.5) emit(e.x + rand(-1, 1), 3, e.z + rand(-1, 1), { n: 1, color: '#ff3b26', speed: 1, up: 2, life: 0.6, size: 0.5, grav: -2 });
      e.bigLeft -= dt;
      if (e.bigLeft <= 0) { landBig(e, ph > 1 ? 8 : 6); e.bigCd = ph === 3 ? 5 : rand(10, 12); e.cd = 1.2; }
      return;
    }
    if (e.bigCd <= 0 && e.cd > 0.5) { startBig(e, ph === 3 ? 2.4 : 3, 'Falling Curse'); return; }
    if (ph === 2) safeLight(e, dt);
    if (e.cd <= 0) {
      let mv = fl ? pick(['rain', 'rain', 'summon']) : ph === 3 ? 'spiral' : pick(ph === 2 ? ['aimed', 'summon', 'ring'] : ['ring', 'aimed', 'summon', 'ring']); // no point shooting at a pillar: curses fall from above
      if (mv === 'summon' && enemies.filter(o => !o.dead && !o.def.boss).length >= 3) mv = 'ring';
      e.cd = ph === 3 ? 2.2 : ph === 2 ? rand(2.2, 3) : rand(2.6, 3.4);
      if (mv === 'ring') { const n = 12, off = rand(0, 1); for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 5, e.dmg, 0xff3b26); } }
      if (mv === 'aimed') { for (let i = -2; i <= 2; i++) { const a = Math.atan2(dz, dx) + i * 0.18; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 7, e.dmg, 0xff3b26); } }
      if (mv === 'spiral') { const a0 = rand(0, 6.28), turn = Math.random() < 0.5 ? 0.55 : -0.55; for (let i = 0; i < 24; i++) later(i * 0.06, () => { const a = a0 + i * turn; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 5.5, e.dmg, 0xff3b26); }, e); }
      if (mv === 'summon') telegraphSpawn(['slime', Math.random() < 0.5 ? 'imp' : 'slime']);
      if (mv === 'rain') for (let i = 0; i < 4; i++) fallingCurse(e, clamp(P.x + (i ? rand(-2.5, 2.5) : 0), -RW / 2 + 1, RW / 2 - 1), clamp(P.z + (i ? rand(-2.5, 2.5) : 0), -RH / 2 + 1, RH / 2 - 1));
    }
  },
};
function updateAlly(a, dt, t) {
  const m = a.model;
  if (a.life - a.t < 2 && a.kind !== 'orbfire') m.g.visible = Math.sin(a.t * 30) > -0.3;
  if (a.kind === 'totem') {
    m.flame.scale.setScalar(0.25 + Math.sin(t * 14) * 0.04);
    if (Math.random() < 0.3) emit(a.x, 1.9, a.z, { n: 1, color: '#f26419', speed: 0.3, up: 1.5, life: 0.5, size: 0.3, grav: -1 });
    if (a.cd <= 0) {
      const foe = nearestSeen(a.x, a.z, 11);
      if (foe) {
        a.cd = a.s.rate;
        const shots = rune('totem') === 'twin' ? [-0.2, 0.2] : [0];
        for (const off of shots) {
          const ang = Math.atan2(foe.z - a.z, foe.x - a.x) + off;
          launchFire(Math.cos(ang), Math.sin(ang), { dmg: a.s.dmg, splash: 1, speed: 11 }, off ? null : foe, { x: a.x, z: a.z, scale: 0.18, burn: linked('kindling') });
        }
      }
    }
  } else if (a.kind === 'sentinel') {
    m.spin.rotation.y += dt * 2; m.spin.position.y = 1.2 + Math.sin(t * 3) * 0.1;
    if (a.cd <= 0) {
      a.cd = a.s.rate;
      const near = enemies.filter(e => !e.dead && Math.hypot(e.x - a.x, e.z - a.z) < a.s.range + e.r);
      for (const e of near) {
        hurtEnemy(e, a.s.dmg, '#9eede3'); e.slowT = a.s.rate + 0.7; if (!a.hit?.has(e)) { (a.hit ||= new Set()).add(e); crack(e); }
        const dx = e.x - a.x, dz = e.z - a.z;
        for (let k = 0; k < 4; k++) emit(a.x + dx * k / 4, 1, a.z + dz * k / 4, { n: 1, color: '#dbf2ef', speed: 0.8, up: 0.3, life: 0.35, size: 0.3, grav: 0 });
      }
    }
  } else if (a.kind === 'rod') {
    if (Math.random() < 0.15) emit(a.x, 1.95, a.z, { n: 1, color: '#d9fffa', speed: 1.5, up: 1, life: 0.25, size: 0.2, grav: 0 });
    if (a.cd <= 0) { a.cd = a.s.rate; rodZap(a); }
  } else if (a.kind === 'blades') {
    a.x = P.x; a.z = P.z; m.g.position.set(P.x, 0, P.z);
    const R = 1.7;
    a.list.forEach((b, k) => {
      const ang = t * 4 + k / a.list.length * Math.PI * 2;
      b.position.set(Math.cos(ang) * R, 0.7, Math.sin(ang) * R); b.rotation.y = -ang;
      const bx = P.x + Math.cos(ang) * R, bz = P.z + Math.sin(ang) * R;
      for (const e of enemies) {
        if (e.dead || Math.hypot(e.x - bx, e.z - bz) > e.r + 0.45) continue;
        const last = a.hitT.get(e) || 0;
        if (t - last < a.s.hitCd) continue;
        a.hitT.set(e, t);
        if (hurtEnemy(e, a.s.dmg, '#f6ddd5')) {
          if (linked('soulbond')) healPlayer(1 / 4);
          if (linked('stormblades') && Math.random() < 0.25) { const f2 = nearestEnemy(e.x, e.z, 5, new Set([e])); if (f2) { boltFx(jagged(new THREE.Vector3(e.x, 0.8, e.z), new THREE.Vector3(f2.x, 0.8, f2.z), 4, 0.3), '#d9fffa', 0.05, 0.2); hurtEnemy(f2, a.s.dmg, '#d9fffa', 0, 0, 'zap'); } }
        }
      }
    });
  } else if (a.kind === 'orbfire') {
    a.ang += dt * 5; a.x = P.x + Math.cos(a.ang) * 1.6; a.z = P.z + Math.sin(a.ang) * 1.6;
    m.g.position.set(a.x, 1, a.z);
    emit(a.x, 1, a.z, { n: 1, color: '#f26419', speed: 0.3, life: 0.3, size: 0.35, grav: 0 });
    const hit = enemies.find(e => !e.dead && Math.hypot(e.x - a.x, e.z - a.z) < e.r + 0.4);
    if (hit) { explodeFire(a.x, a.z, a.s, hit, { frost: a.frost }); a.t = a.life + 1; a.kind = 'spent'; }
    // enemy shots that touch the orbiting flame are burned away
    shots = shots.filter(b => { if (Math.hypot(b.x - a.x, b.z - a.z) < 0.6) { scene.remove(b.mesh); return false; } return true; });
  }
}
// Big attacks: telegraphed, room-wide, can't be dodged. Block them, Perfect Block them, or (on the knight) interrupt with lightning.
// Playtest: room-wide attacks were too quick to read, so windups are 1.5x longer,
// a closing ring shows the timing, and the Perfect Block window is 1 s wide.
const BIG_SLOW = 1.5, PERFECT_WINDOW = 1.0;
let hitStop = 0;
function startBig(e, windup, name) {
  windup *= BIG_SLOW;
  e.bigLeft = windup; e.bigLen = windup; e.bigName = name; e.perfectReady = false;
  banner(name, 'Get ready to draw Guard');
  discFx(e.x, e.z, 2.5, '#ff2a19', windup, 0.25);
  // A big red ring closes in on the enemy; it turns gold when it's time to Ward.
  const m = new THREE.Mesh(G.ring, add('#ff2a14', 0.8));
  m.rotation.x = -Math.PI / 2; m.position.set(e.x, 0.1, e.z);
  let told = false;
  addFx(m, windup * 4, o => {
    if (e.dead || !(e.bigLeft > 0)) { o.visible = false; return; }
    const k = 1 - e.bigLeft / e.bigLen; // follows the enemy's clock, so Chrono Stop slows it too
    o.position.set(e.x, 0.1, e.z);
    const r = 2.5 + 16 * (1 - k); o.scale.set(r, r, r);
    const now = e.bigLeft < PERFECT_WINDOW;
    o.material.color.set(now ? '#f2a59c' : '#ff2a14'); o.material.opacity = now ? 0.95 : 0.55 + 0.25 * Math.sin(k * 40);
    if (now && !told) { told = true; banner('Guard now!', 'Perfect Block window'); sfx('cast'); }
  });
}
function landBig(e, dmg) {
  e.bigLeft = 0; hitStop = 0.45;
  shake(0.6, 0.5); sfx('boom');
  ringFx(e.x, e.z, 22, '#ff2a14', 1.2); discFx(e.x, e.z, 22, '#ff2a19', 0.5, 0.25); emit(e.x, 0.5, e.z, { n: 60, color: '#ff4a38', speed: 12, up: 2, life: 0.7 });
  if (e.def.boss) openBoss(e, e.perfectReady ? OPEN_PERFECT : OPEN_TIME);
  if (e.perfectReady) {
    e.perfectReady = false;
    banner('Perfect Block!', e.def.boss ? 'It stays open longer' : 'Reflected');
    boltFx(jagged(new THREE.Vector3(P.x, 1.2, P.z), new THREE.Vector3(e.x, 1.2, e.z), 8, 0.4), '#f2a59c', 0.12, 0.4);
    // On a boss a Perfect Block buys time to attack; the reflected hit alone must not win the fight.
    hurtEnemy(e, e.def.boss ? REFLECT_BOSS : dmg * 1.4, '#f2a59c', 0, 0, 'reflect');
    run.mp = run.maxMp; hud();
    emit(P.x, 1, P.z, { n: 40, color: '#f2a59c', speed: 6, up: 4, life: 0.7 });
    return;
  }
  if (P.stoneskin) { P.stoneskin = false; banner('Stoneskin!', 'The attack shatters on your shield'); ringFx(P.x, P.z, 2.5, '#baa29a', 0.6); return; }
  hurtPlayer(dmg, true);
}
// ---------- boss rhythm: openings and phases ----------
// After its big attack a boss is open: it stands still, takes more damage, and slashes give extra MP.
// A Perfect Block keeps it open longer. bossTick() runs openings and phase changes for every boss;
// while it returns true, the boss does nothing else.
const OPEN_TIME = 3, OPEN_PERFECT = 4.5, OPEN_MP = 2, OPEN_DMG = 1.25, REFLECT_BOSS = 4;
const PHASE_AT = [0.6, 0.25], PHASE_BREAK = 2;
const PHASE_LOOK = [null, { glow: 0x4a0f08, floor: 0xffb3a6, aura: 0.16 }, { glow: 0x8f1c0a, floor: 0xff7a66, aura: 0.3 }];
const PHASES = {
  witch: [['Darkness falls!', 'Stay in the moving light'], ['Last stand!', 'She casts Falling Curse again and again']],
  mirror: [['Your shadows step out!', 'Break both to open him'], ['The mirror breaks!', 'He stops copying your spells']],
  colossus: [['Overclocked!', 'Gears bounce off the walls'], ['Its armor falls off!', 'Hit it any time']],
};
const bossPhase = e => e.ph || 1;
// Attacks already on their way are dropped, so an opening or a phase change is a real pause.
function calmBoss(e) {
  for (const b of shots) { scene.remove(b.mesh); emit(b.x, 0.8, b.z, { n: 3, color: '#ff9989', speed: 2, life: 0.3, size: 0.2 }); }
  shots = []; bossTimers = bossTimers.filter(b => b.e !== e);
}
function openBoss(e, t) {
  if (e.dead) return;
  calmBoss(e);
  e.open = e.openLen = t; e.shield = 0; e.vx = e.vz = 0;
  sfx('ward');
  banner(e.type === 'colossus' ? 'Core exposed!' : 'Wide open!', 'Slash for extra MP');
  // the gold ring is how close you must be to slash; it runs out with the time left
  const R = e.r + 2.2, disc = new THREE.Mesh(G.circle, add('#f2a59c', 0.22)), ring = new THREE.Mesh(G.ring, add('#f2a59c', 0.95));
  for (const m of [disc, ring]) { m.rotation.x = -Math.PI / 2; addFx(m, t * 4 + 8, o => {
    if (e.dead || !(e.open > 0)) { o.visible = false; return; }
    o.position.set(e.x, o === disc ? 0.07 : 0.1, e.z); o.scale.setScalar(o === disc ? Math.max(0.01, R * e.open / e.openLen) : R);
  }); }
}
function bossTick(e, dt) {
  const m = e.model;
  e.ph ||= 1; bossBarFill(e);
  if (e.type !== 'colossus') m.body.rotation.x += ((e.open > 0 ? 0.5 : 0) - m.body.rotation.x) * Math.min(1, dt * 8);
  if (e.open > 0) {
    e.open -= dt; e.vx *= 0.8; e.vz *= 0.8;
    if (e.type !== 'colossus') m.body.position.y *= 0.9;
    if (Math.random() < 0.4) emit(e.x + rand(-0.5, 0.5), 2.4, e.z, { n: 1, color: '#f2a59c', speed: 2, up: 2, life: 0.4, size: 0.3 });
    if (e.open <= 0) { e.open = 0; e.cd = Math.max(e.cd, 1); ringFx(e.x, e.z, 3, '#ff4a38', 0.4); }
    return true;
  }
  if (e.breakT > 0) {
    e.breakT -= dt; e.vx *= 0.8; e.vz *= 0.8;
    if (Math.random() < 0.7) { const a = rand(0, 6.28); emit(e.x + Math.cos(a) * 2, 0.3, e.z + Math.sin(a) * 2, { n: 1, color: '#ff4a38', speed: 0.5, up: 5, life: 0.7, size: 0.5, grav: -1 }); }
    return true;
  }
  const ph = e.hp <= e.maxHp * PHASE_AT[1] ? 3 : e.hp <= e.maxHp * PHASE_AT[0] ? 2 : 1;
  if (ph > e.ph && !(e.bigLeft > 0)) { startPhase(e, ph); return true; }
  return false;
}
function startPhase(e, ph) {
  const m = e.model, look = PHASE_LOOK[ph - 1];
  e.ph = ph; e.breakT = PHASE_BREAK; calmBoss(e);
  banner(...PHASES[e.type][ph - 2]); shake(0.5, 0.6); sfx('boom');
  ringFx(e.x, e.z, 12, '#ff2a14', 0.9); emit(e.x, 1.5, e.z, { n: 60, color: '#ff4a38', speed: 8, up: 4, life: 0.8 });
  if (!e.aura) { e.aura = new THREE.Mesh(G.circle, add('#d60d00', 0)); e.aura.rotation.x = -Math.PI / 2; e.aura.position.y = 0.05; m.g.add(e.aura); }
  e.aura.material.opacity = look.aura; e.aura.scale.setScalar(e.r + 0.8 + ph * 0.5);
  e.glow = look.glow; room.floor.material.color.setHex(look.floor);
  $('bossbar').dataset.ph = ph;
  BOSS_PHASE[e.type](e, ph);
}
const BOSS_PHASE = {
  witch(e, ph) { e.cd = 1; e.bigCd = ph === 3 ? 3 : 8; if (ph === 2) addHex(); },
  mirror(e, ph) {
    e.copy = null; e.cd = 1; e.bigCd = ph === 3 ? 4 : 11; e.model.glass.color.setHex(0xc0f6ef);
    if (ph === 2) spawnShadows(e);
    else { e.model.mirror.visible = false; e.shadows = false; pending = pending.filter(p => p.type !== 'shade'); for (const o of enemies) if (!o.dead && o.type === 'shade') despawnBoss(o); emit(e.x, 2, e.z, { n: 50, color: '#c0f6ef', speed: 8, up: 3, life: 0.8, size: 0.4 }); }
  },
  colossus(e, ph) {
    const m = e.model; e.wind = null; e.beat = 0; e.beatT = 1.2;
    m.legL.rotation.x = m.legR.rotation.x = m.armR.rotation.x = m.armR.rotation.z = m.body.rotation.z = 0;
    if (ph === 3) { for (const p of m.plates) p.visible = false; emit(e.x, 2.4, e.z, { n: 60, color: '#d3948a', speed: 9, up: 5, life: 0.9, size: 0.6 }); }
  },
};
// The witch's curse rain: a spot is marked on the floor, then the curse falls.
function fallingCurse(e, tx, tz) {
  discFx(tx, tz, 1.5, '#ff3321', 1.0, 0.35); ringFx(tx, tz, 1.5, '#ff3321', 1.0, 0.08, 1);
  later(1, () => { emit(tx, 0.4, tz, { n: 26, color: '#ff3b26', speed: 5, up: 5, life: 0.6 }); sfx('boom'); if (Math.hypot(P.x - tx, P.z - tz) < 1.6) hurtPlayer(e.dmg + 1); }, e);
}
// Phase 2 of the witch: the room goes dark and one circle of light drifts around. Outside it the dark
// bites once every DARK_BITE seconds, after a warning. It is out while she is open or casts Falling Curse.
const LIGHT_R = 3.4, LIGHT_SPEED = 1.1, DARK_BITE = 2;
function safeLight(e, dt) {
  let L = e.light;
  if (!L) {
    const disc = new THREE.Mesh(G.circle, add('#ffe2b8', 0.34)), ring = new THREE.Mesh(G.ring, add('#ffe2b8', 0.9)), g = new THREE.Group();
    for (const m of [disc, ring]) { m.rotation.x = -Math.PI / 2; m.scale.setScalar(LIGHT_R); g.add(m); }
    ring.position.y = 0.03; g.position.y = 0.06;
    L = e.light = { g, x: P.x, z: P.z, tx: P.x, tz: P.z, out: 0, seen: 0 };
    addFx(g, 999, o => { o.visible = e.light === L && e.t - L.seen < 0.15; if (e.dead || e.light !== L) o.visible = false; });
  }
  if (e.t - L.seen > 0.5) { L.x = L.tx = P.x; L.z = L.tz = P.z; L.out = 0; } // it always comes back where you stand
  L.seen = e.t;
  const dx = L.tx - L.x, dz = L.tz - L.z, d = Math.hypot(dx, dz);
  if (d < 0.2) { L.tx = rand(-RW / 2 + 2.5, RW / 2 - 2.5); L.tz = rand(-4, RH / 2 - 3); }
  else { L.x += dx / d * LIGHT_SPEED * dt; L.z += dz / d * LIGHT_SPEED * dt; }
  L.g.position.x = L.x; L.g.position.z = L.z;
  if (Math.hypot(P.x - L.x, P.z - L.z) < LIGHT_R + 0.2) { L.out = Math.max(0, L.out - dt * 2); return; }
  if (L.out === 0) padMsg('Back to the light!', '', '#ffe2b8');
  L.out += dt;
  if (Math.random() < 0.5) emit(P.x + rand(-0.6, 0.6), 0.3, P.z + rand(-0.6, 0.6), { n: 1, color: '#a32921', speed: 0.4, up: 2.5, life: 0.6, size: 0.45, grav: -1 });
  if (L.out >= DARK_BITE) { L.out = 0.01; hurtPlayer(2); }
}
// Phase 2 of the mirror: two shadows at a time. Breaking both opens the Sorcerer.
function spawnShadows(e) { telegraphSpawn(['shade', 'shade']); e.shadows = true; }
const shadowsLeft = () => enemies.some(o => !o.dead && o.type === 'shade') || pending.some(p => p.type === 'shade');
// ---------- attack and heart badges at each enemy's feet ----------
const HEART = 'M20 35C9 27 3 21 3 13.5 3 8 7 4.5 11.5 4.5c3.600 0 6.700 2 8.500 5.200 1.800-3.200 4.900-5.200 8.500-5.200C33 4.500 37 8 37 13.500 37 21 31 27 20 35z';
const SPARK = 'M20 2l5.500 10.500L37 10l-5 10 5 10-11.500-2.500L20 38l-5.500-10.500L3 30l5-10-5-10 11.500 2.500z';
let badgeId = 0;
function makeBadge(e) {
  const el = document.createElement('div'), id = `hc${++badgeId}`;
  el.className = `badge${e.def.boss ? ' boss' : ''}`;
  el.innerHTML = `<span class="atk"><svg viewBox="0 0 40 40"><path d="${SPARK}"/></svg><b></b></span><span class="hp"><svg viewBox="0 0 40 40"><clipPath id="${id}"><path d="${HEART}"/></clipPath><path class="empty" d="${HEART}"/><g clip-path="url(#${id})"><rect width="40" height="40"/></g><path class="edge" d="${HEART}"/></svg><b></b></span>`;
  $(e.def.boss ? 'bossbar' : 'nums').appendChild(el); // a boss wears its badges at the two ends of its bar
  e.badge = { el, atk: el.querySelector('.atk b'), hp: el.querySelector('.hp b'), heart: el.querySelector('.hp'), fill: el.querySelector('rect'), v: '' };
}
// The Golem's weakness, shown on its badge at all times: the element's symbol in its colour,
// with a ring that runs down until the weakness changes.
function weakChip(e) {
  const b = e.badge;
  if (!b.weak) { b.weak = document.createElement('span'); b.weak.className = 'weak'; b.el.prepend(b.weak); }
  if (b.weakEl !== e.weakEl) {
    b.weakEl = e.weakEl; const E = ELEMS[e.weakEl];
    b.weak.style.setProperty('--c', E.color);
    b.weak.innerHTML = `<canvas width="64" height="64"></canvas><small>${E.name}</small>`;
    drawGlyph(b.weak.querySelector('canvas'), elSymbol(e.weakEl), false);
  }
  b.weak.style.setProperty('--t', String(clamp(e.glyphT / 6, 0, 1)));
}
// The hero wears the same heart, and a shield with the Block that is left.
const SHIELD = 'M20 3L36 8v12c0 8-7 13-16 17C11 33 4 28 4 20V8z';
// Growth. The hero's flame fills up in thirds and says how much harder Burn hits ("+1"); a burning enemy's flame says what Burn deals a second.
const FLAME_PATH = 'M21 2L29 13L34 9L36 25L30 35L20 39L10 35L4 25L8 14L14 19Z';
// An enemy's ice: three spikes. The 1st and 2nd Crack snap a side spike off, the 3rd bursts it all.
const ICE = { left: 'M13 39L1 25L3 9L13 21Z', mid: 'M12 39L11 14L20 0L29 14L28 39Z', right: 'M27 39L27 21L38 12L39 27Z' };
let growId = 0;
const LEAF = 'M20 1L34 15L32 28L20 37L8 28L6 15Z';
const BOLT = 'M25 1L7 22L17 23L12 39L34 15L23 15Z';
function flameChip(cls, FLAME = FLAME_PATH) {
  const el = document.createElement('span'), id = `gc${++growId}`; el.className = cls;
  el.innerHTML = `<svg viewBox="0 0 40 40"><clipPath id="${id}"><path d="${FLAME}"/></clipPath><path class="empty" d="${FLAME}"/><g clip-path="url(#${id})"><rect width="40" height="40"/><path class="notch" d="M0 14.500H40M0 27H40"/></g><path class="edge" d="${FLAME}"/></svg><b></b>`;
  return el;
}
const chipText = (el, v) => { const b = el.querySelector('b'); if (b.textContent !== `${v}`) b.textContent = v; };
const grow = lv => 1 + Math.min(lv, 4) * 0.12; // flames get bigger with every step, up to a point
// The Burn a burning enemy takes each second. It changes when the sparks of a new step arrive (heatFlight).
let burnShown = 1;
// A boss wears its heart on the bar at the top, but its flame and ice at its feet, where the eyes are and nothing covers them.
function chipHome(e) {
  const b = e.badge; if (!e.def.boss) return b.el;
  if (!b.side) { b.side = document.createElement('div'); b.side.className = 'badge side'; $('nums').appendChild(b.side); }
  return b.side;
}
function placeBadge(el, e, w, h) {
  vtmp.set(e.x, 0, e.z + e.r).project(camera);
  el.style.transform = `translate(${(vtmp.x * 0.5 + 0.5) * w}px,${(-vtmp.y * 0.5 + 0.5) * h}px) translate(-50%,-30%)`;
  el.style.zIndex = Math.round((1 - vtmp.y) * 500); // nearer enemies' badges on top
}
function burnChip(e) {
  const b = e.badge, on = e.burn > 0;
  if (!b.brn) { if (!on) return; b.brn = flameChip('brn'); chipHome(e).insertBefore(b.brn, e.def.boss ? b.crk || null : b.heart); b.burning = false; }
  if (b.burning !== on) { b.burning = on; b.brn.classList.toggle('hidden', !on); if (on) popBadge(b.brn, 1.5, 320); }
  if (on && b.brnV !== burnShown) { b.brnV = burnShown; chipText(b.brn, burnShown); b.brn.style.setProperty('--k', grow(burnShown - 1)); }
}
function crackChip(e) {
  const b = e.badge;
  if (!b.crk) {
    b.crk = document.createElement('span'); b.crk.className = 'crk';
    b.crk.innerHTML = `<svg viewBox="0 0 40 40"><g class="left"><path d="${ICE.left}"/></g><g class="right"><path d="${ICE.right}"/></g><g class="mid"><path d="${ICE.mid}"/><path class="lit" d="M20 2L13 15L14 38L19 38Z"/><path class="split s1" d="M11 15L17 11L16 17L22 13"/><path class="split s2" d="M29 17L23 20L26 23L19 27"/></g></svg><b></b>`;
    chipHome(e).insertBefore(b.crk, e.def.boss ? null : b.heart); popBadge(b.crk, 1.5, 320);
  }
  const gone = e.cracks ? e.cracks + CRACKS - cracksNeeded() : 0; // spikes snapped off: always one left before the Break
  if (b.crk.dataset.n !== `${gone}`) b.crk.dataset.n = gone;
  chipText(b.crk, gone === CRACKS - 1 ? `-${breakDmg(e)}` : ''); // only when the next Crack Breaks, and below the ice: the build-up must stay visible
}
// The third Crack: the pieces fly off the badge, then the ice grows back whole with the next, higher number.
function iceBurst(e) {
  const c = e.badge?.crk; if (!c || calm.matches) return;
  const q = c.getBoundingClientRect(); if (!q.width) return;
  [[ICE.left, -34, -14, -120], [ICE.mid, -6, -42, 80], [ICE.right, 34, -16, 130], ['M12 39L11 26L20 20Z', -26, 24, 160], ['M28 39L20 22L29 24Z', 26, 26, -160]].forEach(([d, x, y, turn]) => {
    const g = document.createElement('div'); g.className = 'chipbit ice'; g.style.cssText = `left:${q.left}px;top:${q.top}px;width:${q.width}px;height:${q.height}px`;
    g.innerHTML = `<svg viewBox="0 0 40 40"><path d="${d}"/></svg>`; $('nums').append(g);
    g.animate([{ transform: 'scale(1.3)', filter: 'brightness(2)' }, { transform: `translate(${x * 1.5}px,${y * 1.5}px) rotate(${turn}deg) scale(1.5)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x * 1.8}px,${y * 1.5 + 30}px) rotate(${turn * 1.4}deg) scale(1)`, opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = () => g.remove();
  });
  c.getAnimations().forEach(a => a instanceof CSSAnimation || a.cancel());
  c.animate([{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.55 }, { transform: 'scale(1.9)', filter: 'brightness(2)', offset: 0.72 }, { transform: 'none' }], { duration: 800, easing: 'ease-out' });
}
// A new step of Heat: sparks fly from the hero's flame to everything that just got stronger, and the numbers there go up as they land.
// The flame of an enemy that died before it could burn flies to the hero.
function heatFrom(e) {
  if (calm.matches) return;
  const at = (x, y, z) => { vtmp.set(x, y, z).project(camera); return [(vtmp.x * 0.5 + 0.5) * innerWidth, (-vtmp.y * 0.5 + 0.5) * innerHeight]; };
  const [x0, y0] = at(e.x, 1, e.z), [x1, y1] = at(P.x, 1, P.z), dx = x1 - x0, dy = y1 - y0;
  const g = document.createElement('div'); g.className = 'chipbit fire'; g.style.cssText = `left:${x0 - 18}px;top:${y0 - 18}px;width:36px;height:36px`;
  g.innerHTML = `<svg viewBox="0 0 40 40"><path d="${FLAME_PATH}"/></svg>`; $('app').append(g);
  g.animate([{ transform: 'scale(.6)' }, { transform: `translate(${dx * 0.35}px,${dy * 0.35 - 30}px) scale(1.25)`, offset: 0.45 }, { transform: `translate(${dx}px,${dy}px) scale(.7)` }], { duration: 480, easing: 'ease-in' }).onfinish = () => g.remove();
}
function heatFlight() {
  const land = () => { burnShown = burnDmg(); if (hand) hand.stale = true; };
  const from = heroB?.heat.getBoundingClientRect();
  if (calm.matches || !from?.width) { land(); return; }
  const to = enemies.filter(e => !e.dead && e.burn > 0 && e.badge).map(e => e.badge.brn || e.badge.heart);
  $('hand').querySelectorAll('.hc:not(.next)').forEach((t, i) => { if (HEATED.includes(hand?.slots[i]?.name)) to.push(t.querySelector('.strip') || t); });
  for (const t of to) {
    const q = t.getBoundingClientRect(); if (!q.width) continue;
    const x = q.left + q.width / 2 - from.left - from.width / 2, y = q.top + q.height / 2 - from.top - from.height / 2;
    const g = document.createElement('div'); g.className = 'chipbit fire'; g.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    g.innerHTML = `<svg viewBox="0 0 40 40"><path d="${FLAME_PATH}"/></svg>`; $('app').append(g);
    g.animate([{ transform: 'scale(1.2)' }, { transform: `translate(${x * 0.4}px,${y * 0.4 - 26}px) scale(.95)`, offset: 0.5 }, { transform: `translate(${x}px,${y}px) scale(.6)` }], { duration: 460, easing: 'ease-in' }).onfinish = () => g.remove();
  }
  setTimeout(land, 440);
}
function popHot(tile) {
  if (state !== 'room') return;
  tile.querySelectorAll('.hot').forEach(h => h.animate([{ transform: 'scale(2.1)', filter: 'brightness(1.6)' }, { transform: 'scale(1.5)', offset: 0.5 }, { transform: 'none' }], { duration: 700, easing: 'ease-out' }));
}
let heroB = null;
function makeHeroBadge() {
  const el = document.createElement('div');
  el.className = 'badge hero';
  el.innerHTML = `<span class="blk hidden"><svg viewBox="0 0 40 40"><clipPath id="scblk"><path d="${SHIELD}"/></clipPath><path class="empty" d="${SHIELD}"/><g clip-path="url(#scblk)"><rect width="40" height="40"/><path class="split" d="M25 0L18 10L25 16L15 25L21 30L18 40"/></g><path class="edge" d="${SHIELD}"/></svg><b></b></span><span class="hp"><svg viewBox="0 0 40 40"><clipPath id="hchero"><path d="${HEART}"/></clipPath><path class="empty" d="${HEART}"/><g clip-path="url(#hchero)"><rect class="lost" width="40" height="40"/><rect class="left" width="40" height="40"/><path class="level" d="M0 0H40"/></g><path class="edge" d="${HEART}"/></svg><b></b></span>`;
  $('nums').appendChild(el);
  const heat = flameChip('heat hidden'); el.prepend(heat);
  heroB = { el, heat, heatV: 0, blk: el.querySelector('.blk'), heart: el.querySelector('.hp'), fill: el.querySelectorAll('.hp rect,.hp .level'), hp: null, max: 0, block: 0 };
}
function updateHeroBadge(w, h) {
  if (!run || state !== 'room') { heroB?.el.classList.add('hidden'); heroB?.tree?.remove(); if (heroB) heroB.tree = null; $('danger').className = ''; return; }
  if (!heroB?.el.isConnected) makeHeroBadge();
  const b = heroB, hp = Math.ceil(run.hp), block = P.ward > 0 ? Math.ceil(P.block) : 0;
  b.el.classList.remove('hidden');
  if (b.hp !== hp || b.max !== run.maxHp) {
    const was = b.hp; b.hp = hp; b.max = run.maxHp;
    b.heart.querySelector('b').textContent = hp;
    for (const f of b.fill) f.style.transform = `translateY(${4 + 31 * (1 - clamp(run.hp / run.maxHp, 0, 1))}px)`;
    const low = hp <= run.maxHp * LOW_HP, dire = hp <= run.maxHp * DIRE_HP;
    b.el.classList.toggle('low', low); b.el.classList.toggle('dire', dire);
    $('danger').className = dire ? 'low dire' : low ? 'low' : '';
    if (was !== null && hp < was) popBadge(b.heart, 2.1, 480);
    else if (was !== null && hp > was) popBadge(b.heart, 1.4, 320);
  }
  if (b.block !== block) {
    b.blk.classList.toggle('hidden', !block); b.blk.querySelector('b').textContent = block;
    popBadge(b.blk, 1.5, 320); b.block = block;
  }
  if (block) {
    b.blk.querySelector('rect').style.transform = `translateY(${3 + 34 * (1 - clamp(P.block / blockLeft.max, 0, 1))}px)`;
    b.blk.classList.toggle('thin', blockLeft.thin); b.blk.classList.toggle('soon', blockLeft.soon);
  }
  const heat = P.heat || 0;
  if (b.heatV !== heat) {
    b.heat.classList.toggle('hidden', !heat); 
    const lv = heatLv(), part = heat % HEAT_STEP / HEAT_STEP || (heat ? 1 : 0); // full right after a step, then it fills up again
    chipText(b.heat, lv ? `+${lv}` : ''); b.heat.querySelector('rect').style.transform = `translateY(${2 + 37 * (1 - part)}px)`; b.heat.style.setProperty('--k', grow(lv));
    if (heat) popBadge(b.heat, Math.floor(heat / HEAT_STEP) > Math.floor(b.heatV / HEAT_STEP) ? 2.1 : 1.5, 380);
    b.heatV = heat;
  }
  traitChips(b, w, h);
  vtmp.set(P.x, 0, P.z + 0.55).project(camera);
  b.el.style.transform = `translate(${(vtmp.x * 0.5 + 0.5) * w}px,${(-vtmp.y * 0.5 + 0.5) * h}px) translate(-50%,-20%)`;
}
// Lightning's bolt fills in thirds like the flame; below it, how often spells jump. Arcane's ring has one piece per cast
// until a spell repeats; it glows when the next one will. The tree wears its attack at its foot, and one leaf
// for each Nature cast it needs for the next +1.
// A ring in `gap` pieces, `n` of them lit, with a sign in the middle.
function ringSvg(n, gap, sign = '') {
  const at = a => `${(20 + Math.sin(a) * 14).toFixed(1)} ${(20 - Math.cos(a) * 14).toFixed(1)}`, turn = Math.PI * 2 / gap;
  return `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19"/>${Array.from({ length: gap }, (_, i) => `<path class="${i < n ? 'on' : ''}" d="M${at(i * turn + 0.17)}A14 14 0 0 1 ${at((i + 1) * turn - 0.17)}"/>`).join('')}${sign}</svg>`;
}
function traitChips(b, w, h) {
  const ch = P.charge || 0;
  const bolt = ch > 0 || deckHas('lightning'); // there from the start, empty, so you see that it fills
  if (b.chargeV !== ch || b.boltOn !== bolt) {
    b.boltOn = bolt; if (!b.charge) b.el.prepend(b.charge = flameChip('charge', BOLT));
    const lv = jumps(), part = ch % CHARGE_STEP / CHARGE_STEP || (ch ? 1 : 0); b.charge.classList.toggle('hidden', !bolt);
    chipText(b.charge, lv ? `Jump ${lv}` : ''); b.charge.querySelector('rect').style.transform = `translateY(${2 + 37 * (1 - part)}px)`; b.charge.style.setProperty('--k', grow(lv));
    if (ch) popBadge(b.charge, ch % CHARGE_STEP ? 1.5 : 2.1, 380); b.chargeV = ch;
  }
  const beat = P.arc ? `${P.beat || 0}/${beatGap()}` : '';
  if ((b.beatV || '') !== beat) {
    if (!b.beat) { b.beat = document.createElement('span'); b.el.prepend(b.beat); }
    const n = P.beat || 0, gap = beatGap(), ready = n === gap - 1; b.beat.className = `beat${beat ? '' : ' hidden'}${ready ? ' ready' : ''}`;
    b.beat.innerHTML = `${ringSvg(n, gap)}<b>${ready ? 'x2' : ''}</b>`;
    if (beat) popBadge(b.beat, n ? 1.35 : 1.8, 320); b.beatV = beat;
  }
  const tc = circleOn('tearcircle'), tear = tc ? `${tc.tears || 0}/${tearGap(tc)}` : '';
  if ((b.tearV || '') !== tear) {
    if (!b.tear) { b.tear = document.createElement('span'); b.el.prepend(b.tear); }
    const n = tc?.tears || 0, gap = tc ? tearGap(tc) : 1, ready = tc && n >= gap - 1; b.tear.className = `beat tear${tear ? '' : ' hidden'}${ready ? ' ready' : ''}`;
    b.tear.innerHTML = `${ringSvg(n, gap, '<path class="card" d="M15 12H25V28L22.500 25.500L20 28L17.500 25.500L15 28Z"/>')}<b>${ready ? 'Next!' : ''}</b>`;
    if (tear) popBadge(b.tear, n ? 1.35 : 1.8, 320); b.tearV = tear;
  }
  const T = P.tree;
  if (!T) { b.tree?.remove(); b.tree = null; return; }
  if (!b.tree) { b.tree = document.createElement('div'); b.tree.className = 'badge treeb'; b.tree.innerHTML = `<span class="atk"><svg viewBox="0 0 40 40"><path d="${SPARK}"/></svg><b></b></span>${`<span class="lf"><svg viewBox="0 0 40 40"><path d="${LEAF}"/></svg></span>`.repeat(TREE_STEP)}`; $('nums').appendChild(b.tree); b.treeV = b.leafV = null; }
  const dmg = treeDmg(); if (b.treeV !== dmg) { b.treeV = dmg; b.tree.querySelector('b').textContent = dmg; popBadge(b.tree.firstChild, 1.8, 380); }
  b.tree.classList.toggle('young', !dmg);
  if (b.leafV !== T.n) { // one leaf lights up per Nature cast; with all of them the attack goes up and they start again
    const first = b.leafV == null, lit = T.n % TREE_STEP, all = [...b.tree.querySelectorAll('.lf')]; b.leafV = T.n;
    if (first || lit) all.forEach((l, i) => l.classList.toggle('on', i < lit)); else { all.forEach(l => l.classList.add('on')); setTimeout(() => all.forEach((l, i) => l.classList.toggle('on', i < (P.tree?.n || 0) % TREE_STEP)), 700); }
    if (!first) popBadge(all[(lit || TREE_STEP) - 1], 1.9, 380);
  }
  b.tree.style.setProperty('--c', LEAF_COL[T.el || 'nature']);
  vtmp.set(T.x, 0, T.z + 0.4).project(camera);
  b.tree.style.transform = `translate(${(vtmp.x * 0.5 + 0.5) * w}px,${(-vtmp.y * 0.5 + 0.5) * h}px) translate(-50%,-30%)`;
}
function updateBadges() {
  const w = innerWidth, h = innerHeight;
  updateHeroBadge(w, h);
  for (const e of enemies) {
    if (e.dead) continue;
    if (!e.badge) makeBadge(e);
    const b = e.badge, v = `${e.dmg}/${e.hp}/${e.maxHp}`;
    if (e.type === 'golem' && e.weakEl) weakChip(e);
    burnChip(e);
    if (e.cracks || e.breaks) crackChip(e);
    if (b.v !== v) {
      if (e.type === 'dummy') b.el.querySelector('.atk').classList.add('hidden');
      b.v = v; b.atk.textContent = e.dmg; b.hp.textContent = Math.max(0, e.hp);
      b.fill.style.transform = `translateY(${4 + 31 * (1 - clamp(e.hp / e.maxHp, 0, 1))}px)`; // the red drains out of the heart
    }
    if (!e.def.boss) placeBadge(b.el, e, w, h); else if (b.side) placeBadge(b.side, e, w, h);
  }
}
function badgeHit(e) { if (e.badge) popBadge(e.badge.heart, 1.55, 320); }
function popBadge(el, size, duration) {
  el.getAnimations().forEach(a => a instanceof CSSAnimation || a.cancel());
  el.animate([{ transform: `scale(${size}) rotate(-8deg)`, filter: 'brightness(2.2)' }, { transform: 'scale(.88) rotate(5deg)', filter: 'none', offset: 0.45 }, { transform: 'none' }], { duration, easing: 'ease-out' });
}
// The last heart pops where the enemy stood.
function removeBadge(e) {
  const b = e.badge; if (!b) return;
  e.badge = null; b.side?.remove(); b.hp.textContent = 0; b.fill.style.transform = 'translateY(40px)';
  b.heart.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: 300, fill: 'forwards' });
  setTimeout(() => b.el.remove(), 280);
}
function intentHtml(kind) {
  return rosterIcon(kind) || (kind === 'big' ? '<svg viewBox="0 0 24 24"><path d="M12 3c-5 0-8 3-8 7 0 3 2 4 2 6h12c0-2 2-3 2-6 0-4-3-7-8-7z" fill="#ff4a38"/><circle cx="9" cy="10" r="2" fill="#332929"/><circle cx="15" cy="10" r="2" fill="#332929"/><path d="M9 17v3M12 17v3M15 17v3" stroke="#ff4a38" stroke-width="2"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M5 19L17 7l2-4-4 2L3 17zM4 15l5 5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>');
}
function updateIntents() {
  const w = innerWidth, h = innerHeight, nowT = performance.now() / 1000;
  for (const e of enemies) {
    if (!(e.def.elite || e.def.boss || e.def.shield || e.def.intent || e.turn != null || e.intentEl)) continue;
    let kind = null, fill = 0;
    if (e.turn != null) { kind = { hexer: 'hex', ink: 'ink', leech: 'drain' }[e.type] || 'atk'; fill = 1 - Math.max(0, e.turn) / e.turnLen; }
    else if (e.bigLeft > 0) { kind = 'big'; fill = 1 - e.bigLeft / e.bigLen; }
    else if (BOSS_INTENT[e.type]) ({ kind = null, fill = 0 } = BOSS_INTENT[e.type](e) || {});
    else if (['knight', 'keeperTear', 'keeperTwin'].includes(e.type) && e.state === 'wind') { kind = 'atk'; fill = 1 - e.st / 0.8; }
    else if (e.type === 'shield' && e.cd < 1 && Math.hypot(P.x - e.x, P.z - e.z) < 3) { kind = 'atk'; fill = 1 - Math.max(0, e.cd); }
    else if (e.def.intent) { const ri = rosterIntent(e); if (ri) [kind, fill] = ri; }
    if (!e.intentEl) { e.intentEl = document.createElement('div'); e.intentEl.className = 'intent'; $('nums').appendChild(e.intentEl); }
    const el = e.intentEl;
    if (!kind || e.dead) { el.style.display = 'none'; continue; }
    if (el.dataset.k !== kind) { el.dataset.k = kind; el.innerHTML = BOSS_INTENT_SVG[kind] || (kind.startsWith('glyph:') ? '<canvas width="64" height="64"></canvas>' : intentHtml(kind)); if (kind.startsWith('glyph:')) drawGlyph(el.querySelector('canvas'), kind.slice(6), false); }
    vtmp.set(e.x, (e.barY || 3.4) + 0.6, e.z).project(camera);
    el.style.display = 'grid';
    el.style.transform = `translate(${(vtmp.x * 0.5 + 0.5) * w}px,${(-vtmp.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
    el.style.setProperty('--f', `${clamp(fill, 0, 1) * 360}deg`);
    el.classList.toggle('big', kind === 'big' || kind.startsWith('bomb'));
    el.classList.toggle('glyph', kind.startsWith('glyph:')); el.classList.toggle('core', kind === 'core');
  }
}
function enemyShot(x, z, dx, dz, speed, dmg, color) {
  const mesh = new THREE.Group();
  mesh.add(new THREE.Mesh(G.sphLo, new THREE.MeshBasicMaterial({ color: 0xffffff })));
  const o = new THREE.Mesh(G.sphLo, add(color, 0.7)); o.scale.setScalar(1.8); mesh.add(o);
  mesh.scale.setScalar(0.17); mesh.position.set(x, 0.8, z); scene.add(mesh);
  const b = { mesh, x, z, vx: dx * speed, vz: dz * speed, dmg, life: 5, color };
  b.from = acting; shots.push(b);
  return b;
}

// =====================================================================
// Enemy roster: Splitter Slime, Thornback, Fuse Goblin, Shaman, Hexer,
// Ink Sprite, Mana Leech; elites Glyph Golem, Fire & Ice Twins, Mimic.
// =====================================================================
const MIMIC_CHANCE = 0.35;
let eliteName = '';
function rosterPickTypes(pool, k) {
  const out = [], p = pool.filter(x => x[1] > 0);
  while (out.length < k && p.length) {
    let t = Math.random() * p.reduce((a, x) => a + x[1], 0);
    const i = p.findIndex(x => (t -= x[1]) < 0);
    out.push(p[i][0]); p.splice(i, 1);
  }
  return out;
}
// Normal fights: each wave mixes 2-3 different enemy types, unlocked by row.
function rosterWaves(row) {
  const n = 2 + Math.floor(row / 2);
  const pool = [['slime', 30], ['imp', 22], ['splitter', 22]];
  if (row >= 2) pool.push(['thornback', 16], ['fuse', 14], ['wisp', 12], ['hexer', 13], ['leech', 13]);
  if (row >= 4) pool.push(['shaman', 12], ['ink', 13], ['shield', 12]);
  const wave = () => {
    const types = rosterPickTypes(pool, n >= 3 && Math.random() < 0.6 ? 3 : 2);
    const list = types.slice(0, n);
    const caps = { shaman: 1, fuse: 2, ink: 1 };
    let guard = 0;
    while (list.length < n && guard++ < 40) { const t = pick(types); if (list.filter(x => x === t).length < (caps[t] || 9)) list.push(t); }
    return shuffle(list);
  };
  return row >= 3 ? [wave(), wave(), wave().slice(0, 2)] : [wave(), wave()];
}
function rosterElite(row) {
  const k = pick(['knight', 'golem', 'twins']);
  eliteName = { knight: 'Hollow Knight', golem: 'Glyph Golem', twins: 'Fire & Ice Twins' }[k];
  if (k === 'golem') return row >= 5 ? [['golem', 'hexer']] : [['golem', 'slime']];
  if (k === 'twins') return [['twinFire', 'twinIce']];
  return row >= 5 ? [['knight', 'shield', 'wisp']] : [['knight', 'slime', 'wisp']];
}
function rosterInit(e) {
  if (e.model.barY) e.barY = e.model.barY;
  if (e.type === 'golem') { e.glyphT = 6; setGolemWeak(e, pick(golemEls())); }
  if (e.type === 'mimic') { e.state = 'wake'; e.st = 0.9; e.lungeCd = 3; }
  if (e.type === 'shaman') e.castT = rand(2, 3);
  if (e.type === 'hexer') e.cd = rand(1.5, 2.5);
  if (e.type === 'ink') e.cd = rand(2, 3.5);
  if (e.type === 'fuse') e.fuseT = 0;
}
function despawn(e) {
  e.dead = true; scene.remove(e.model.g);
  if (e.intentEl) { e.intentEl.remove(); e.intentEl = null; }
}
// ---------- Glyph Golem ----------
// The Golem is weak to one ELEMENT at a time, always one of the run's two elements, so you
// can always hit it. Right element: full damage. The other element: immune. Neutral cards
// (Magic Bolt, Guard, support, potions): half damage. Slash: a scratch.
const NO_DMG_SPELLS = ['slash', 'hex', 'chrono'];
const golemEls = () => (run.elements || []).filter(el => ELEMS[el]).length ? run.elements.filter(el => ELEMS[el]) : ['fire', 'ice'];
// Which element a hit belongs to, judged by its colour (element cards hit in their element colour).
const EL_BY_COLOR = { '#f26419': 'fire', '#ff794a': 'fire', '#00d6c7': 'ice', '#cceae5': 'ice', '#9eede3': 'ice', '#d9fffa': 'lightning', '#d9fffa': 'lightning',
  '#3d97f0': 'arcane', '#3d97f0': 'arcane', '#febbaf': 'arcane', '#f6ddd5': 'arcane', '#c4855f': 'nature', '#ff5b47': 'nature', '#ffae93': 'nature', '#feb9ad': 'fusion' };
const hitElement = color => EL_BY_COLOR[String(color).toLowerCase()] || 'neutral';
// The element's symbol is its basic card's glyph (circle, triangle, zigzag, ^, wave).
const elSymbol = el => ELEMS[el].starter[0];
function setGolemWeak(e, el) {
  e.weakEl = el;
  const col = ELEMS[el].color, cv = e.model.cv, g = cv.getContext('2d'), w = cv.width;
  g.clearRect(0, 0, w, w);
  g.fillStyle = '#332929'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.47, 0, 7); g.fill();
  g.strokeStyle = col; g.lineWidth = w / 24; g.stroke();
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = w; drawGlyph(tmp, elSymbol(el), false);
  g.drawImage(tmp, w * 0.08, w * 0.08, w * 0.84, w * 0.84);
  e.model.tex.needsUpdate = true;
  e.model.halo.material.color.set(col);
}
// ---------- damage hooks ----------
function rosterPreHurt(e, dmg, color, tag) {
  if (dmg >= 99999) return dmg;
  if (e.bubble) {
    e.bubble = false; if (e.bubbleMesh) e.model.g.remove(e.bubbleMesh);
    num(e.x, 2, e.z, 'Bubble popped', '#5fe8dc'); ringFx(e.x, e.z, 1.4, '#5fe8dc', 0.3);
    emit(e.x, 1, e.z, { n: 14, color: '#5fe8dc', speed: 4, life: 0.4 });
    return false;
  }
  if (e.type === 'golem') {
    if (tag === 'melee') return 1 / 8;
    const el = color === '#f2a59c' ? 'reflect' : hitElement(color), weak = ELEMS[e.weakEl], now = performance.now();
    if (el === 'reflect' || el === e.weakEl || el === 'fusion') { if (el !== 'reflect') emit(e.x, 1.4, e.z, { n: 10, color: weak.color, speed: 4, life: 0.4 }); return dmg; }
    if (el === 'neutral') {
      if (!(e.immT > now)) { e.immT = now + 900; num(e.x, 2.6, e.z, `Half damage: weak to ${weak.name}`, '#d0c6c3'); }
      return dmg * 0.5;
    }
    if (!(e.immT > now)) { e.immT = now + 500; num(e.x, 2.6, e.z, `Immune to ${ELEMS[el].name}: use ${weak.name}`, '#d0c6c3'); }
    emit(e.x, 1.4, e.z, { n: 4, color: '#d0c6c3', speed: 3, life: 0.25, size: 0.2 });
    return false;
  }
  if (e.type === 'thornback') {
    if (e.frozen > 0) return dmg * 2;
    if (tag === 'melee') { if (hurtPlayer(1)) num(P.x, 2.5, P.z, 'Thorns!', '#f0d7cf'); emit(e.x, 0.8, e.z, { n: 8, color: '#f6ddd5', speed: 4, life: 0.3, size: 0.2 }); }
  }
  if (e.type === 'splitling' && tag === 'melee' && e.grace > 0) return false;
  return dmg;
}
function rosterPostHurt(e, tag) {
  if (e.type === 'splitter' && tag === 'melee') splitSlime(e);
}
function splitSlime(e) {
  const hp = Math.ceil(e.hp / 2), max = Math.ceil(e.maxHp / 2);
  const ax = P.x - e.x, az = P.z - e.z, d = Math.hypot(ax, az) || 1, px = -az / d, pz = ax / d;
  despawn(e);
  num(e.x, 2, e.z, 'Split!', '#f9afa2'); sfx('hit');
  emit(e.x, 0.5, e.z, { n: 20, color: '#f9afa2', speed: 4, life: 0.5 });
  for (const s of [-1, 1]) {
    const c = spawnEnemy('splitling', e.x + px * s * 0.6, e.z + pz * s * 0.6);
    c.hp = hp; c.maxHp = max; c.grace = 0.3; c.vx = px * s * 5; c.vz = pz * s * 5; c.t = s > 0 ? 0.5 : 0;
  }
}
function rosterOnKill(e) {
  if (e.intentEl) { e.intentEl.remove(); e.intentEl = null; }
  if (e.type === 'fuse' && !e.exploded) { num(e.x, 2.2, e.z, 'Fizzle', '#d0c6c3'); emit(e.x, 1, e.z, { n: 16, color: '#b8a098', speed: 2, up: 3, life: 0.6 }); }
  if (e.def.twin) {
    const mate = enemies.find(o => !o.dead && o.def.twin && o !== e);
    if (mate) { mate.revive = { type: e.type, x: e.x, z: e.z, t: 5 }; banner(`${mate.def.name} will revive its twin`, 'Kill it within 5 seconds'); }
  }
}
// ---------- per-frame hooks ----------
function enemyAlways(e, dt) {
  const m = e.model;
  if (e.type === 'thornback') {
    const flip = e.frozen > 0;
    m.body.rotation.z += ((flip ? Math.PI : 0) - m.body.rotation.z) * Math.min(1, dt * 12);
    if (flip && !e.wasFlipped) num(e.x, 2, e.z, 'Flipped! x2', '#00d6c7');
    e.wasFlipped = flip;
  }
  if (e.type === 'splitling' && e.grace > 0) e.grace -= dt;
  if (e.revive) {
    const r = e.revive; r.t -= dt;
    if (Math.random() < 0.6) { const k = Math.random(); emit(e.x + (r.x - e.x) * k, 1.2, e.z + (r.z - e.z) * k, { n: 1, color: '#f2a59c', speed: 0.3, up: 0.5, life: 0.4, size: 0.3, grav: 0 }); }
    if (Math.random() < 0.3) emit(r.x, 0.3, r.z, { n: 2, color: r.type === 'twinFire' ? '#f26419' : '#00d6c7', speed: 1, up: 3, life: 0.6 });
    if (r.t <= 0) {
      e.revive = null;
      const c = spawnEnemy(r.type, r.x, r.z); c.hp = Math.round(c.maxHp * 0.5);
      boltFx(jagged(new THREE.Vector3(e.x, 1.2, e.z), new THREE.Vector3(r.x, 1.2, r.z), 6, 0.3), '#f2a59c', 0.1, 0.5);
      ringFx(r.x, r.z, 2, '#f2a59c', 0.5); banner('Twin revived!', 'Kill both within 5 seconds'); sfx('ward');
    }
  }
}
let inks = [];
function rosterFrame(dt) {
  for (let i = inks.length - 1; i >= 0; i--) {
    const k = inks[i]; k.t += dt;
    if (k.t >= 4) { k.el.remove(); inks.splice(i, 1); continue; }
    k.el.style.opacity = String(k.t > 3.3 ? (4 - k.t) / 0.7 : 1);
  }
  // a mimic chest twitches now and then: a tell for sharp eyes
  if (room.mimic && room.chest) { const ph = (performance.now() / 1000) % 3.2; room.chest.rotation.z = ph < 0.35 ? Math.sin(ph * 60) * 0.07 : 0; }
}
// ---------- Ink Sprite: smudges on the drawing pad ----------
function inkPad() {
  const pz = $('padzone'), W = pz.clientWidth, H = pz.clientHeight;
  if (W < 20 || H < 20) return;
  clearInk();
  const D = Math.min(W, H, 2 * Math.sqrt(0.27 * W * H / Math.PI)); // at most ~27-30% of the pad
  const cx = W > D ? rand(D / 2, W - D / 2) : W / 2, cy = H > D ? rand(D / 2, H - D / 2) : H / 2;
  const el = document.createElement('div'); el.className = 'inkblot';
  el.style.cssText = `left:${cx - D / 2}px;top:${cy - D / 2}px;width:${D}px;height:${D}px;transform:rotate(${randi(0, 359)}deg)`;
  pz.appendChild(el);
  inks.push({ el, x: cx, y: cy, r: D / 2 * 0.95, t: 0 });
  padMsg('Inked!', 'Strokes through the ink are lost for a few seconds', '#70b1fe');
}
function inkMask(p) { return inks.some(k => Math.hypot(p.x - k.x, p.y - k.y) < k.r); }
function clearInk() { for (const k of inks) k.el.remove(); inks = []; }
function throwInk(e) {
  const sx = e.x, sz = e.z, tx = P.x, tz = P.z;
  const blobM = new THREE.Mesh(G.sphLo, new THREE.MeshBasicMaterial({ color: 0x2a1917 })); blobM.scale.setScalar(0.25);
  addFx(blobM, 0.9, (o, k) => {
    o.position.set(sx + (tx - sx) * k, 1.3 + Math.sin(k * Math.PI) * 3 - k * 1.1, sz + (tz - sz) * k);
    if (k > 0.88 && !o.userData.done) { o.userData.done = true; inkLand(tx, tz); }
  });
}
function inkLand(x, z) {
  if (state !== 'room') return;
  const s = new THREE.Mesh(G.circle, new THREE.MeshBasicMaterial({ color: 0x211110, transparent: true, opacity: 0.75, depthWrite: false }));
  s.rotation.x = -Math.PI / 2; s.position.set(x, 0.05, z); s.scale.setScalar(1.6);
  addFx(s, 2, (o, k) => { o.material.opacity = 0.75 * (1 - k); });
  emit(x, 0.4, z, { n: 14, color: '#bf3b2c', speed: 3, up: 2, life: 0.5 });
  if (Math.hypot(P.x - x, P.z - z) < 1.8) {
    if (P.ward > 0 && P.block > 0) { num(P.x, 2, P.z, 'Ink blocked', '#3d97f0'); return; }
    inkPad();
  }
}
// ---------- Shaman ----------
function shamanCast(e) {
  const others = enemies.filter(o => !o.dead && o !== e && !o.def.boss);
  const list = others.length ? others : [e];
  const t = list.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a));
  const from = new THREE.Vector3(e.x, 1.6, e.z), to = new THREE.Vector3(t.x, 1, t.z);
  boltFx(jagged(from, to, 6, 0.15), '#5fe8dc', 0.08, 0.6); sfx('ward');
  if (t.hp < t.maxHp * 0.85 || t.bubble) {
    const h = Math.max(1, Math.round(t.maxHp * 0.25)); t.hp = Math.min(t.maxHp, t.hp + h);
    num(t.x, 2, t.z, `+${h}`, '#5fe8dc'); emit(t.x, 1, t.z, { n: 16, color: '#5fe8dc', speed: 2, up: 3, life: 0.6 });
  } else {
    t.bubble = true;
    const b = new THREE.Mesh(G.sph, add(0x5fe8dc, 0.22)); b.scale.setScalar(t.r * 2.1 / (t.model.g.scale.x || 1));
    b.position.y = clamp((t.barY || 1.5) * 0.55, 0.6, 1.6) / (t.model.g.scale.x || 1); t.model.g.add(b); t.bubbleMesh = b;
    num(t.x, 2, t.z, 'Shielded', '#5fe8dc');
  }
}
// ---------- Fuse Goblin ----------
function fuseBoom(e) {
  e.exploded = true; const R = 2.2;
  sfx('boom'); shake(0.4, 0.35);
  ringFx(e.x, e.z, R, '#f9afa2', 0.45); discFx(e.x, e.z, R, '#ff5845', 0.3, 0.5);
  emit(e.x, 0.6, e.z, { n: 50, color: '#f26419', speed: 8, up: 5, life: 0.6, size: 0.45 });
  if (Math.hypot(P.x - e.x, P.z - e.z) < R + 0.3) hurtPlayer(e.dmg);
  for (const o of enemies) {
    if (o === e || o.dead) continue;
    const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz) || 1;
    if (d < R + o.r) hurtEnemy(o, e.dmg * 0.7, '#f9afa2', dx / d * 8, dz / d * 8, 'blast');
  }
  killEnemy(e);
}
function steerShot(b, dt) {
  const hx = P.x - b.x, hz = P.z - b.z, hd = Math.hypot(hx, hz) || 1, sp = Math.hypot(b.vx, b.vz);
  b.vx += (hx / hd * sp - b.vx) * b.home * dt; b.vz += (hz / hd * sp - b.vz) * b.home * dt;
  const s2 = Math.hypot(b.vx, b.vz) || 1; b.vx *= sp / s2; b.vz *= sp / s2;
  b.mesh.rotation.y += dt * 6;
}
// ---------- Mimic ----------
function springMimic() {
  const c = room.chest; scene.remove(c); room.chest = null; room.mimic = false; room.mimicBonus = true;
  room.cleared = false; run.rooms--; tip('');
  banner('Mimic!', 'The chest was alive. Beat it for a bonus relic');
  shake(0.3, 0.3); sfx('hurt');
  const dx = P.x - c.position.x, dz = P.z - c.position.z, d = Math.hypot(dx, dz) || 1;
  P.x += dx / d * 1.5; P.z += dz / d * 1.5; collide(P, 0.4);
  spawnEnemy('mimic', c.position.x, c.position.z);
}
function mimicBonusOption(opts) {
  const r = freeRelics().find(x => !opts.some(o => o.relic === x));
  if (r) opts.push({ ...relicOption(r), kind: 'Mimic hoard (relic)' });
}
// ---------- intents ----------
const ROSTER_ICONS = {
  split: '<svg viewBox="0 0 24 24"><circle cx="7" cy="15" r="5" fill="#f9afa2"/><circle cx="17" cy="15" r="5" fill="#f9afa2"/><path d="M12 2v9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
  thorns: '<svg viewBox="0 0 24 24"><path d="M12 1l2.6 6.2L21 5l-2.2 6.4L23 14l-6.2 1.4L18 22l-6-3.5L6 22l1.2-6.6L1 14l4.2-2.6L3 5l6.4 2.2z" fill="#f6ddd5"/><circle cx="12" cy="13" r="3.5" fill="#7e5c46"/></svg>',
  weak: '<svg viewBox="0 0 24 24"><text x="12" y="17" text-anchor="middle" font-size="13" font-weight="900" fill="#00d6c7">x2</text></svg>',
  heal: '<svg viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#5fe8dc"/></svg>',
  hex: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#95574d"/><path d="M12 6c4 0 5 4 2 5.5S8 15 13 18" stroke="#f8dfd6" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  ink: '<svg viewBox="0 0 24 24"><path d="M12 3c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" fill="#064989" stroke="#b1d4ff" stroke-width="1.5"/></svg>',
  drain: '<svg viewBox="0 0 24 24"><path d="M12 3c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" fill="#f3e2d3"/><path d="M8.5 15h7" stroke="#332929" stroke-width="2.4" stroke-linecap="round"/></svg>',
  revive: '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.2-5.1" stroke="#f2a59c" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M18 2.5v5h-5" stroke="#f2a59c" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const glyphIcons = {};
function rosterIcon(kind) {
  if (ROSTER_ICONS[kind]) return ROSTER_ICONS[kind];
  if (kind.startsWith('bomb')) return `<svg viewBox="0 0 24 24"><circle cx="11" cy="14" r="8" fill="#392625" stroke="#ff4a38" stroke-width="1.5"/><path d="M16 7l3-3" stroke="#f2a59c" stroke-width="2.2"/><text x="11" y="18.5" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">${kind.slice(4)}</text></svg>`;
  if (kind.startsWith('g_')) {
    const n = kind.slice(2);
    if (!glyphIcons[n]) { const c = document.createElement('canvas'); c.width = c.height = 64; drawGlyph(c, n, false); glyphIcons[n] = c.toDataURL(); }
    return `<img alt="${esc(SPELLS[n].name)}" src="${glyphIcons[n]}" style="width:30px;height:30px;background:#332929;border-radius:50%;border:2px solid ${SPELLS[n].color}">`;
  }
  return null;
}
// [icon kind, ring fill 0-1] for roster enemies, or null.
function rosterIntent(e) {
  const d = Math.hypot(P.x - e.x, P.z - e.z);
  switch (e.type) {
    case 'splitter': return d < 3.2 ? ['split', 0] : null;
    case 'thornback': return e.frozen > 0 ? ['weak', 1] : d < 3.4 ? ['thorns', 0] : null;
    case 'fuse': return e.fuseT > 0 ? ['bomb' + Math.ceil(e.fuseT), 1 - e.fuseT / 3] : null;
    case 'shaman': return e.castT < 1.2 ? ['heal', 1 - Math.max(0, e.castT) / 1.2] : null;
    case 'hexer': return e.cd < 1 ? ['hex', 1 - Math.max(0, e.cd)] : null;
    case 'ink': return e.cd < 1 ? ['ink', 1 - Math.max(0, e.cd)] : null;
    case 'leech': return d < 2.8 && e.cd < 0.8 ? ['drain', 1 - Math.max(0, e.cd) / 0.8] : null;
    case 'golem': return e.state === 'slam' ? ['atk', 1 - e.st / 0.9] : ['g_' + elSymbol(e.weakEl), 1 - e.glyphT / 6];
    case 'twinFire': case 'twinIce':
      if (e.revive) return ['revive', 1 - e.revive.t / 5];
      return e.state === 'wind' ? ['atk', 1 - e.st / e.windLen] : null;
    case 'keeperLine': return e.state === 'aim' ? ['atk', 1 - e.st / e.windLen] : null;
    case 'mimic': return e.state === 'wind' ? ['atk', 1 - e.st / 0.6] : e.state === 'bite' ? ['atk', 1 - e.st / 0.5] : null;
  }
  return null;
}
// ---------- attacks come in volleys ----------
// Outside boss fights the normal enemies attack together: a calm, a warning, one hit after another, a calm again.
// e.turn = seconds until this enemy attacks, null = not its turn. The old AI still does the attack itself:
// its own timer e.cd is held back until the turn comes.
const VOLLEY = { calm: 3.2, first: 2.2, warn: 1.2, step: 0.85, max: 3, dmg: 1 };
const TURN_REACH = { slime: 5, splitter: 5, splitling: 5, thornback: 3.2, shield: 3.2, leech: 3.2, imp: 11, wisp: 10, hexer: 12, ink: 11 };
let calmT = VOLLEY.first, turnNo = 0;
// Normal fights bite harder than the enemies that come along with elites and bosses. Pairs: on the first floor, on the last.
const FIERCE = { hp: [1.25, 1], dmg: [0, 1], calm: 2.4, step: 0.75, lead: 0.75, rush: 4.6 };
const fierce = () => room?.kind === 'fight' && !run.tutorial;
const fierceNow = ([a, b]) => lerp(a, b, depth(run.floor) / 6);
const calmLen = () => fierce() ? FIERCE.calm : VOLLEY.calm;
// Where you will be in s seconds if you keep walking, so walking in one direction is no longer always safe.
function leadSpot(s) {
  const k = fierce() ? s * FIERCE.lead : 0;
  return [clamp(P.x + (P.vx || 0) * k, -RW / 2 + 0.4, RW / 2 - 0.4), clamp(P.z + (P.vz || 0) * k, -RH / 2 + 0.4, RH / 2 - 0.4)];
}
function leadDir(e, speed) {
  const [x, z] = leadSpot(Math.hypot(P.x - e.x, P.z - e.z) / speed), dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d];
}
function tickVolley(dt) {
  if (room.kind === 'boss' || room.cleared) return;
  const foes = enemies.filter(e => !e.dead && TURN_REACH[e.type]);
  if (!foes.length) { calmT = VOLLEY.first; return; }
  if (foes.some(e => e.turn != null)) { calmT = calmLen(); return; }
  if ((calmT -= dt) > 0) return;
  const far = e => Math.hypot(P.x - e.x, P.z - e.z);
  const ready = foes.filter(e => !(e.frozen > 0) && far(e) < TURN_REACH[e.type] && (TURN_REACH[e.type] < 6 || seesYou(e)));
  ready.sort((a, b) => (a.turnNo || 0) - (b.turnNo || 0) || far(a) - far(b)); // whoever has waited longest
  const step = fierce() ? FIERCE.step : VOLLEY.step;
  ready.slice(0, VOLLEY.max).forEach((e, i) => { e.turn = e.turnLen = VOLLEY.warn + i * step; e.turnNo = ++turnNo; warnRing(e); });
  if (ready.length) sfx('cast');
}
// A red ring closes in on the enemy; when it arrives, the attack comes.
function warnRing(e) {
  const m = new THREE.Mesh(G.ring, add('#ff2a14', 0.8)), no = e.turnNo;
  m.rotation.x = -Math.PI / 2; m.visible = false;
  addFx(m, 9, o => {
    if (e.dead || e.turn == null || e.turnNo !== no || e.turn <= 0 || e.turn > VOLLEY.warn) { o.visible = false; return; }
    const r = e.r + 0.2 + e.turn / VOLLEY.warn * 1.6; o.visible = true;
    o.position.set(e.x, 0.1, e.z); o.scale.set(r, r, r); o.material.opacity = 0.95 - e.turn / VOLLEY.warn * 0.5;
  });
}
function takeTurns() {
  for (const type in TURN_REACH) {
    const base = upd[type], jumps = ['slime', 'splitter', 'splitling'].includes(type);
    upd[type] = (e, dt, dx, dz, d) => {
      if (room.kind === 'boss') return base(e, dt, dx, dz, d);
      if (jumps) return pounce(e, dt, dx, dz, d);
      if (e.turn == null) { e.cd = 1.3; return base(e, dt, dx, dz, d); }
      e.turn -= dt;
      e.cd = e.turn > 0 ? Math.min(e.turn, 1.3) + dt : 0;
      base(e, dt, dx, dz, d);
      if (fierce() && ['thornback', 'leech'].includes(type) && e.turn < 0.6 && d > e.r + 0.5) { e.vx = dx / d * FIERCE.rush; e.vz = dz / d * FIERCE.rush; } // slow walkers rush you when they attack
      if (e.turn <= 0 && (e.cd > 0.2 || e.turn < -1.6)) e.turn = null; // it attacked, or never got the chance
    };
  }
}
// Slimes no longer hurt by touch: they wait near you, squash down, then leap at the marked spot.
function pounce(e, dt, dx, dz, d) {
  e.t += dt; const b = e.model.body, LEAP = 0.42;
  if (e.state === 'dash') {
    e.st -= dt; const k = clamp(1 - e.st / LEAP, 0, 1);
    b.position.y = Math.sin(k * Math.PI) * 1.1; b.scale.set(0.9, 1.15, 0.9);
    if (!e.bit && d < e.r + 0.45 && k > 0.35) { e.bit = true; hurtPlayer(e.dmg); }
    if (e.st <= 0) { e.state = 'move'; e.turn = e.aim = null; e.vx = e.vz = 0; ringFx(e.x, e.z, 0.9, '#ff2a14', 0.25); }
    return;
  }
  if (e.turn != null) {
    e.turn -= dt;
    const near = d > 3.2 && e.turn > 0.4 ? 1.6 : 0, sq = clamp(1 - e.turn / 0.8, 0, 1);
    e.vx += (dx / d * near * e.def.speed - e.vx) * 6 * dt; e.vz += (dz / d * near * e.def.speed - e.vz) * 6 * dt;
    b.position.y = 0; b.scale.set(1 + sq * 0.35, 1 - sq * 0.45, 1 + sq * 0.35);
    if (e.turn < 0.35 && !e.aim) {
      const [px, pz] = leadSpot(0.35 + LEAP), ax = px - e.x, az = pz - e.z, ad = Math.hypot(ax, az) || 1, l = Math.min(ad, 4); e.aim = [e.x + ax / ad * l, e.z + az / ad * l];
      discFx(...e.aim, e.r + 0.45, '#ff2a14', 0.35 + LEAP, 0.45);
    }
    if (e.turn <= 0) { e.state = 'dash'; e.st = LEAP; e.bit = false; e.vx = (e.aim[0] - e.x) / LEAP; e.vz = (e.aim[1] - e.z) / LEAP; }
    return;
  }
  const hop = e.t % 1, want = d > 2.9 ? 1 : d < 2.1 ? -0.8 : 0, sp = hop < 0.55 ? e.def.speed * 1.8 * want : 0;
  e.vx += (dx / d * sp - e.vx) * 6 * dt; e.vz += (dz / d * sp - e.vz) * 6 * dt;
  b.position.y = hop < 0.55 ? Math.sin(hop / 0.55 * Math.PI) * 0.5 : 0;
  const sq = hop < 0.55 ? 1 : 1 - Math.sin((hop - 0.55) / 0.45 * Math.PI) * 0.25;
  b.scale.set(1 + (1 - sq) * 0.7, sq, 1 + (1 - sq) * 0.7);
}
// ---------- AI ----------
function keepRange(e, dt, dx, dz, d, near, far, sp, side, k = 2.5) {
  const want = d > far ? 1 : d < near ? -1 : 0;
  const tx = dx / d * want * sp + (-dz / d) * side * sp * 0.6, tz = dz / d * want * sp + (dx / d) * side * sp * 0.6;
  e.vx += (tx - e.vx) * k * dt; e.vz += (tz - e.vz) * k * dt;
}
Object.assign(upd, {
  keeperTear(e, dt, dx, dz, d) { e.model.ring.rotation.z += dt * 0.5; upd.knight(e, dt, dx, dz, d); },
  // Charges like a knight; at half health a second one steps out of it, and they share what is left.
  keeperTwin(e, dt, dx, dz, d) {
    e.model.ring.rotation.z += dt * 0.5;
    if (!e.split && e.hp <= e.maxHp / 2 && e.hp > 1) {
      const px = -dz / d, pz = dx / d, hp = Math.ceil(e.hp / 2) + 2, c = spawnEnemy('keeperTwin', e.x - px * 1.4, e.z - pz * 1.4);
      for (const o of [e, c]) { o.split = true; o.hp = hp; o.maxHp = hp; o.model.g.scale.setScalar(1); o.r = 0.65; o.bigCd = 99; }
      e.vx = px * 8; e.vz = pz * 8; c.cd = 2.6; e.cd = 1.2; e.bigLeft = 0; e.state = 'move';
      banner('Two of them!', ''); sfx('ward'); ringFx(e.x, e.z, 4, CIRCLES.twincircle.color, 0.6);
    }
    upd.knight(e, dt, dx, dz, d);
  },
  // Keeps its distance and fires along a line it shows first. The same line is fired a second time.
  keeperLine(e, dt, dx, dz, d) {
    const m = e.model; e.t += dt; e.cd -= dt; m.ring.rotation.z += dt * 0.5;
    m.body.position.y = 0.9 + Math.sin(e.t * 3) * 0.1; m.wings.forEach(w => { w.rotation.y = w.userData.side * (0.6 + Math.sin(e.t * 14) * 0.5); });
    if (e.state === 'move') {
      const fl = flank(e); keepRange(e, dt, dx, dz, d, fl ? 3 : 4.5, fl ? 4 : 8, e.def.speed, fl * 1.6 || (Math.sin(e.t * 0.5) > 0 ? 1 : -1));
      if (e.cd > 0 || fl) return;
      const base = Math.atan2(dz, dx), wide = e.hp < e.maxHp / 2;
      e.dirs = (wide ? [-0.42, 0, 0.42] : [0]).map(o => [Math.cos(base + o), Math.sin(base + o)]);
      e.state = 'aim'; e.st = e.windLen = 1; e.volley = 0;
      for (const [x, z] of e.dirs) {
        const line = new THREE.Mesh(G.plane, add(0xff2a14, 0.35)); line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(x, z) + Math.PI; line.scale.set(0.9, 14, 1); line.position.set(e.x + x * 7, 0.07, e.z + z * 7);
        addFx(line, 2.1, (o, k) => { o.material.opacity = e.dead ? 0 : 0.2 + 0.3 * Math.abs(Math.sin(k * 20)); });
      }
      return;
    }
    e.vx *= 0.8; e.vz *= 0.8; e.st -= dt;
    if (e.st > 0) return;
    for (const [x, z] of e.dirs) for (let i = 0; i < 3; i++) enemyShot(e.x - x * i * 0.7, e.z - z * i * 0.7, x, z, 9, e.dmg, 0x8fd0ff);
    sfx('zap'); m.ring.material.opacity = 1;
    if (++e.volley < 2) e.st = e.windLen = 0.9; else { e.state = 'move'; e.cd = rand(2, 2.8); }
  },
  splitter(e, dt, dx, dz, d) { upd.slime(e, dt, dx, dz, d); },
  splitling(e, dt, dx, dz, d) { upd.slime(e, dt, dx, dz, d); },
  thornback(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    if (d > e.r + 0.6) { e.vx += (dx / d * e.def.speed - e.vx) * 3 * dt; e.vz += (dz / d * e.def.speed - e.vz) * 3 * dt; }
    e.model.body.position.y = 0.55 + Math.abs(Math.sin(e.t * 7)) * 0.05;
    if (d < e.r + 0.75 && e.cd <= 0) { e.cd = 1.4; ringFx(e.x + dx / d * 0.6, e.z + dz / d * 0.6, 1, '#f6ddd5', 0.25); hurtPlayer(e.dmg); }
  },
  fuse(e, dt, dx, dz, d) {
    e.t += dt; const m = e.model;
    if (!e.fuseT) {
      const sp = e.def.speed; e.vx += (dx / d * sp - e.vx) * 5 * dt; e.vz += (dz / d * sp - e.vz) * 5 * dt;
      m.body.position.y = Math.abs(Math.sin(e.t * 12)) * 0.12;
      if (Math.random() < 0.3) emit(e.x, 1.3, e.z, { n: 1, color: '#f2a59c', speed: 1, up: 1, life: 0.25, size: 0.15 });
      if (d < 2) { e.fuseT = 3; m.ring.visible = true; sfx('cast'); num(e.x, 2.2, e.z, 'Hsss!', '#f2a59c'); }
    } else {
      e.fuseT -= dt;
      const sp = e.def.speed * 0.4; e.vx += (dx / d * sp - e.vx) * 4 * dt; e.vz += (dz / d * sp - e.vz) * 4 * dt;
      const k = 1 - e.fuseT / 3, on = Math.sin(e.t * (8 + k * 34)) > 0;
      m.bombMat.emissive.setHex(on ? 0xff2c1b : 0x000000); m.bombMat.emissiveIntensity = 0.9;
      m.ring.material.opacity = on ? 0.75 : 0.3; m.body.scale.setScalar(1 + k * 0.18);
      emit(e.x, 1.4, e.z, { n: 1, color: '#f2a59c', speed: 2, up: 2, life: 0.3, size: 0.2 });
      if (e.fuseT <= 0) fuseBoom(e);
    }
  },
  shaman(e, dt, dx, dz, d) {
    e.t += dt; e.castT -= dt;
    keepRange(e, dt, dx, dz, d, 8, 11, e.def.speed, Math.sin(e.t * 0.5 + e.x) > 0 ? 1 : -1);
    e.model.body.position.y = Math.abs(Math.sin(e.t * 3)) * 0.05;
    const charge = e.castT < 1.2; e.model.glow.scale.setScalar(charge ? 0.3 + (1.2 - e.castT) * 0.35 : 0.3);
    if (charge && Math.random() < 0.4) emit(e.x, 1.6, e.z, { n: 1, color: '#5fe8dc', speed: 1, up: 1, life: 0.4, size: 0.25 });
    if (e.castT <= 0) { e.castT = rand(3.6, 4.4); shamanCast(e); }
  },
  hexer(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    const fl = flank(e); keepRange(e, dt, dx, dz, d, fl ? 3 : 5.5, fl ? 3 : 9, e.def.speed, fl * 1.6 || (Math.sin(e.t * 0.7 + e.z) > 0 ? 1 : -1));
    e.model.ring.rotation.y += dt * (e.cd < 1 ? 6 : 1.5);
    e.model.orb.scale.setScalar(e.cd < 1 ? 0.12 + (1 - e.cd) * 0.15 : 0.12);
    if (e.cd <= 0 && d < 13 && !fl) {
      e.cd = rand(4.2, 5);
      const b = enemyShot(e.x, e.z, dx / d, dz / d, 3.2, e.dmg, 0xff3b26);
      b.hex = true; b.home = 1.3; b.life = 6.5; b.mesh.scale.setScalar(0.27);
      sfx('cast');
    }
  },
  ink(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    keepRange(e, dt, dx, dz, d, 5, 8, e.def.speed, Math.sin(e.t * 0.6 + e.x) > 0 ? 1 : -1);
    const m = e.model; m.body.position.y = 1.3 + Math.sin(e.t * 3) * 0.15;
    m.tentacles.forEach((t, i) => { t.rotation.z = Math.sin(e.t * 6 + i) * 0.3; });
    if (e.cd <= 0 && d < 12) { e.cd = rand(5.5, 6.5); throwInk(e); }
  },
  leech(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt;
    const sp = e.def.speed * (0.6 + Math.max(0, Math.sin(e.t * 4)) * 0.9);
    if (d > e.r + 0.4) { e.vx += (dx / d * sp - e.vx) * 4 * dt; e.vz += (dz / d * sp - e.vz) * 4 * dt; }
    e.model.segs.forEach((s, i) => { s.position.y = s.scale.y + Math.max(0, Math.sin(e.t * 8 - i * 0.9)) * 0.08; s.userData.spot.position.y = s.position.y + s.scale.y * 0.95; });
    if (d < e.r + 0.65 && e.cd <= 0) {
      e.cd = 1.3;
      if (P.ward > 0 && P.block > 0) { hurtPlayer(4); return; }
      if (P.inv > 0) return;
      // drains up to 2 MP; with no MP left it bites HP instead
      const take = Math.min(wholeMp(), 2);
      if (take) {
        run.mp -= take; P.inv = 0.4; hud();
        num(P.x, 2, P.z, `-${take} MP`, '#76b5fe', true); sfx('hurt');
        for (let i = 0; i < 6; i++) emit(P.x + (e.x - P.x) * i / 6, 1, P.z + (e.z - P.z) * i / 6, { n: 2, color: '#2f8ce6', speed: 1, up: 1, life: 0.5 });
        e.hp = Math.min(e.maxHp, e.hp + 1);
      } else hurtPlayer(e.dmg);
    }
  },
  golem(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt; const m = e.model;
    e.glyphT -= dt;
    if (e.glyphT <= 0) {
      e.glyphT = 6; const opts = golemEls().filter(el => el !== e.weakEl);
      setGolemWeak(e, pick(opts.length ? opts : golemEls()));
      const col = ELEMS[e.weakEl].color;
      ringFx(e.x, e.z, 2, col, 0.4); emit(e.x, 1.4, e.z, { n: 20, color: col, speed: 4, life: 0.5 });
      num(e.x, 3.2, e.z, `Weak to ${ELEMS[e.weakEl].name}`, col);
    }
    m.halo.scale.setScalar(0.52 + Math.sin(e.t * 4) * 0.03);
    e.bigCd = (e.bigCd ?? 10) - dt;
    if (e.bigLeft > 0) {
      e.vx *= 0.8; e.vz *= 0.8; m.arms.forEach(a => a.rotation.x = -2.8); m.body.position.y = Math.sin(e.t * 30) * 0.03;
      e.bigLeft -= dt;
      if (e.bigLeft <= 0) { landBig(e, Math.round(e.dmg * 1.6)); e.bigCd = rand(11, 14); m.arms.forEach(a => a.rotation.x = 0); }
      return;
    }
    if (e.state === 'slam') {
      e.st -= dt; e.vx *= 0.8; e.vz *= 0.8;
      m.arms.forEach(a => a.rotation.x = -2.6 * Math.min(1, (0.9 - e.st) * 3));
      if (e.st <= 0) {
        e.state = 'move'; e.cd = 1.6; m.arms.forEach(a => a.rotation.x = 0);
        const sx = e.x + dx / d * 1.2, sz = e.z + dz / d * 1.2;
        ringFx(sx, sz, 2.4, '#d0c6c3', 0.35); shake(0.25, 0.2); sfx('boom');
        emit(sx, 0.3, sz, { n: 24, color: '#d0c6c3', speed: 5, up: 2, life: 0.5 });
        if (Math.hypot(P.x - sx, P.z - sz) < 2.4) hurtPlayer(e.dmg);
      }
      return;
    }
    if (e.bigCd <= 0) { startBig(e, 2.8, 'Rune Quake'); return; }
    e.vx += (dx / d * e.def.speed - e.vx) * 3 * dt; e.vz += (dz / d * e.def.speed - e.vz) * 3 * dt;
    m.arms.forEach((a, i) => a.rotation.x = Math.sin(e.t * 3 + i * Math.PI) * 0.3);
    if (d < 2.6 && e.cd <= 0) { e.state = 'slam'; e.st = 0.9; ringFx(e.x + dx / d * 1.2, e.z + dz / d * 1.2, 2.4, '#ff2a14', 0.9, 0.08, 1); }
  },
  twinFire(e, dt, dx, dz, d) { twinAi(e, dt, dx, dz, d, true); },
  twinIce(e, dt, dx, dz, d) { twinAi(e, dt, dx, dz, d, false); },
  mimic(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt; const m = e.model;
    if (e.state === 'wake') {
      e.st -= dt; m.body.position.y = 0.15 + Math.abs(Math.sin(e.st * 10)) * 0.4; m.lid.rotation.x = -0.4 - Math.abs(Math.sin(e.st * 12)) * 0.6;
      if (e.st <= 0) { e.state = 'move'; e.cd = 0.8; }
      return;
    }
    e.lungeCd -= dt;
    if (e.state === 'move') {
      const hop = e.t % 0.6;
      if (hop < 0.35) { e.vx += (dx / d * e.def.speed * 1.4 - e.vx) * 6 * dt; e.vz += (dz / d * e.def.speed * 1.4 - e.vz) * 6 * dt; } else { e.vx *= 0.85; e.vz *= 0.85; }
      m.body.position.y = 0.15 + (hop < 0.35 ? Math.sin(hop / 0.35 * Math.PI) * 0.3 : 0);
      m.lid.rotation.x = -0.25 - Math.max(0, Math.sin(e.t * 9)) * 0.35;
      if (d < 1.9 && e.cd <= 0) { e.state = 'bite'; e.st = 0.5; }
      else if (e.lungeCd <= 0 && d < 8 && d > 2.5) { e.state = 'wind'; e.st = 0.6; e.dir = [dx / d, dz / d]; }
    } else if (e.state === 'bite') {
      e.st -= dt; e.vx *= 0.8; e.vz *= 0.8; m.lid.rotation.x = -1.3 * Math.min(1, (0.5 - e.st) * 4);
      if (e.st <= 0) { m.lid.rotation.x = 0; ringFx(e.x + dx / d * 0.8, e.z + dz / d * 0.8, 1.2, '#ff2a14', 0.25); sfx('hit'); if (d < 2.1) hurtPlayer(e.dmg); e.state = 'move'; e.cd = 1.2; }
    } else if (e.state === 'wind') {
      e.st -= dt; e.vx *= 0.8; e.vz *= 0.8; m.body.position.y = 0.05; m.lid.rotation.x = -1.1;
      if (e.st <= 0) { e.state = 'dash'; e.st = 0.45; e.vx = e.dir[0] * 12; e.vz = e.dir[1] * 12; e.bit = false; }
    } else if (e.state === 'dash') {
      e.st -= dt; m.lid.rotation.x = -1.2;
      emit(e.x, 0.3, e.z, { n: 2, color: '#d8ab9c', speed: 1, life: 0.3, up: 0.5 });
      if (!e.bit && d < e.r + 0.5) { e.bit = true; m.lid.rotation.x = 0; hurtPlayer(Math.round(e.dmg * 1.3)); }
      if (e.st <= 0) { e.state = 'move'; e.lungeCd = rand(3.5, 5); e.cd = 0.6; }
    }
  },
});
takeTurns();
function twinAi(e, dt, dx, dz, d, fire) {
  e.t += dt; e.cd -= dt;
  const m = e.model; m.body.position.y = 1.0 + Math.sin(e.t * 2.5 + (fire ? 0 : 1.5)) * 0.15;
  if (Math.random() < 0.35) emit(e.x, m.body.position.y + 0.9, e.z, { n: 1, color: fire ? '#f26419' : '#dbf2ef', speed: 0.4, up: fire ? 1.5 : -0.5, life: 0.5, size: 0.3, grav: fire ? -1 : 1 });
  if (e.state === 'wind') {
    e.st -= dt; e.vx *= 0.85; e.vz *= 0.85;
    if (e.st <= 0) {
      e.state = 'move';
      if (fire) { e.cd = rand(2.2, 2.8); for (let i = -2; i <= 2; i++) { const a = Math.atan2(dz, dx) + i * 0.2; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 6.5, e.dmg, 0xfe6a33); } sfx('fire'); }
      else { e.cd = rand(3, 3.6); const off = rand(0, 1); for (let i = 0; i < 10; i++) { const a = (i + off) / 10 * Math.PI * 2; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 4.2, e.dmg, 0x00d6c7); } enemyShot(e.x, e.z, dx / d, dz / d, 5.5, e.dmg, 0xdbf2ef); sfx('ice'); }
    }
    return;
  }
  const fl = flank(e);
  keepRange(e, dt, dx, dz, d, fl ? 3 : fire ? 3.5 : 6, fl ? 3 : fire ? 6 : 9, e.def.speed, fl * 1.6 || (Math.sin(e.t * 0.6 + (fire ? 0 : 3)) > 0 ? 1 : -1));
  if (e.cd <= 0 && d < 12 && !fl) { e.state = 'wind'; e.windLen = e.st = fire ? 0.6 : 0.75; }
}

// =====================================================================
// Boss pool: models, AI, intents and UI for the Mirror Sorcerer and the
// Clockwork Colossus (the Abyss Witch lives above with the other enemies).
// =====================================================================
function makeGear(r, mat) {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const hub = M(G.cyl, mat, 0, 0, 0, 0.02); hub.scale.set(r, r * 0.35, r); spin.add(hub);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, t = M(G.box, mat, Math.cos(a) * r * 1.05, 0, Math.sin(a) * r * 1.05, 0.015);
    t.scale.set(r * 0.38, r * 0.3, r * 0.38); t.rotation.y = -a; spin.add(t);
  }
  const axle = M(G.cyl, toon(0x3f2c2b), 0, 0, 0, 0); axle.scale.set(r * 0.35, r * 0.42, r * 0.35); spin.add(axle);
  g.userData.spin = spin;
  return g;
}
function makeMirrorSorcerer() {
  const g = new THREE.Group(), robe = toon(0x19968c), silver = toon(0xfce3da), dark = toon(0x332120), skin = toon(0xfdf3ef), gold = toon(0xf2a59c);
  const body = new THREE.Group(); g.add(body);
  body.add(M(new THREE.CylinderGeometry(0.3, 0.95, 1.7, 18), robe, 0, 0.85, 0, 0.04));
  const hem = M(new THREE.TorusGeometry(0.88, 0.06, 6, 24), silver, 0, 0.1, 0, 0); hem.rotation.x = Math.PI / 2; body.add(hem);
  const collar = M(new THREE.TorusGeometry(0.42, 0.09, 6, 20), silver, 0, 1.62, 0, 0.02); collar.rotation.x = Math.PI / 2; body.add(collar);
  for (const s of [-1, 1]) { const sp = M(G.cone, silver, s * 0.5, 1.7, 0, 0.02); sp.scale.set(0.14, 0.5, 0.14); sp.rotation.z = -s * 0.7; body.add(sp); }
  const hood = M(G.sph, dark, 0, 2.02, -0.08, 0.035); hood.scale.set(0.5, 0.55, 0.5); body.add(hood);
  const mask = M(G.sph, skin, 0, 2.0, 0.08, 0.03); mask.scale.set(0.4, 0.46, 0.36); body.add(mask);
  const glowEye = new THREE.MeshBasicMaterial({ color: 0x80ece0 });
  for (const s of [-1, 1]) { const e = M(G.box, glowEye, s * 0.14, 2.03, 0.42, 0); e.scale.set(0.14, 0.05, 0.04); e.rotation.z = s * 0.2; body.add(e); }
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x80ece0 });
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45, c = M(G.oct, i === 2 ? gemMat : silver, Math.sin(a) * 0.36, 2.42 + (i === 2 ? 0.12 : 0), Math.cos(a) * 0.2 - 0.05, 0.015); c.scale.set(0.08, i === 2 ? 0.26 : 0.18, 0.08); c.rotation.z = -a * 0.5; body.add(c); }
  // the hand mirror
  const mirror = new THREE.Group(); mirror.position.set(0.95, 1.35, 0.35); body.add(mirror);
  const frame = M(new THREE.TorusGeometry(0.42, 0.07, 8, 24), gold, 0, 0.3, 0, 0.02); mirror.add(frame);
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xc0f6ef, side: THREE.DoubleSide });
  const glass = new THREE.Mesh(G.circle, glassMat); glass.scale.setScalar(0.4); glass.position.y = 0.3; mirror.add(glass);
  const handle = M(G.cyl, gold, 0, -0.25, 0, 0.02); handle.scale.set(0.06, 0.5, 0.06); mirror.add(handle);
  const shards = new THREE.Group(); shards.position.y = 1.3; body.add(shards);
  for (let i = 0; i < 6; i++) { const s = M(G.oct, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xc0f6ef : 0x80ece0 }), Math.cos(i * 1.047) * 1.45, Math.sin(i * 2) * 0.2, Math.sin(i * 1.047) * 1.45, 0.015); s.scale.set(0.12, 0.24, 0.12); shards.add(s); }
  const bubble = new THREE.Mesh(G.sph, add(0xa1f3e9, 0.22)); bubble.scale.setScalar(1.7); bubble.position.y = 1.3; bubble.visible = false; g.add(bubble);
  g.add(blob(2.3));
  return { g, body, mirror, glass: glassMat, shards, bubble, mats: [robe, silver, skin] };
}
function makeColossus() {
  const g = new THREE.Group(), brass = toon(0xd3948a), iron = toon(0x735e57), dark = toon(0x3f2c2b), copper = toon(0xba6243);
  const body = new THREE.Group(); g.add(body);
  const pelvis = M(G.box, iron, 0, 1.3, 0, 0.04); pelvis.scale.set(1.5, 0.5, 0.95); body.add(pelvis);
  const leg = s => {
    const l = new THREE.Group(); l.position.set(s * 0.58, 1.3, 0); body.add(l);
    const th = M(G.cyl, iron, 0, -0.35, 0, 0.03); th.scale.set(0.3, 0.7, 0.3); l.add(th);
    const sh = M(G.cyl, brass, 0, -0.85, 0, 0.03); sh.scale.set(0.36, 0.55, 0.36); l.add(sh);
    const ft = M(G.box, dark, 0, -1.15, 0.12, 0.03); ft.scale.set(0.72, 0.3, 1.0); l.add(ft);
    return l;
  };
  const legL = leg(-1), legR = leg(1);
  const torso = M(G.box, brass, 0, 2.3, 0, 0.05); torso.scale.set(2.0, 1.5, 1.3); body.add(torso);
  const belly = M(G.cyl, copper, 0, 1.62, 0, 0.03); belly.scale.set(0.85, 0.25, 0.6); body.add(belly);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xff9672 });
  const core = M(G.sph, coreMat, 0, 2.35, 0.58, 0.02); core.scale.setScalar(0.34); body.add(core);
  const coreGlow = new THREE.Mesh(G.sphLo, add(0xf9afa2, 0.0)); coreGlow.position.set(0, 2.35, 0.7); coreGlow.scale.setScalar(0.75); body.add(coreGlow);
  const plates = [-1, 1].map(s => { const p = M(G.box, copper, s * 0.27, 2.35, 0.7, 0.025); p.scale.set(0.54, 0.95, 0.14); p.userData.s = s; body.add(p); return p; });
  for (const [x, y] of [[-0.85, 2.9], [0.85, 2.9], [-0.85, 1.75], [0.85, 1.75]]) { const r = M(G.sphLo, dark, x, y, 0.66, 0); r.scale.setScalar(0.07); body.add(r); }
  const head = M(G.box, iron, 0, 3.32, 0.05, 0.04); head.scale.set(0.8, 0.6, 0.72); body.add(head);
  const visor = M(G.box, new THREE.MeshBasicMaterial({ color: 0xfeb8ac }), 0, 3.34, 0.42, 0); visor.scale.set(0.6, 0.11, 0.05); body.add(visor);
  const chimney = M(G.cyl, dark, 0.55, 3.45, -0.45, 0.03); chimney.scale.set(0.16, 0.9, 0.16); body.add(chimney);
  const gears = [];
  for (const s of [-1, 1]) { const gr = makeGear(0.42, brass); gr.position.set(s * 1.15, 2.85, -0.1); gr.rotation.z = Math.PI / 2; body.add(gr); gears.push(gr.userData.spin); }
  const arm = s => {
    const a = new THREE.Group(); a.position.set(s * 1.3, 2.75, 0); body.add(a);
    const up = M(G.cyl, iron, 0, -0.45, 0, 0.03); up.scale.set(0.26, 0.9, 0.26); a.add(up);
    const fist = M(G.box, brass, 0, -1.1, 0, 0.04); fist.scale.set(0.66, 0.66, 0.66); a.add(fist);
    return a;
  };
  const armL = arm(-1), armR = arm(1);
  g.add(blob(4.2));
  return { g, body, legL, legR, armL, armR, plates, core, coreMat, coreGlow, gears, mats: [brass, iron, copper] };
}
// Dark copy of the hero: the shadows of the Mirror Sorcerer's phase 2.
function makeShade() {
  const h = makeHero(), mats = new Set(), shadow = new THREE.Color(0x291817);
  h.wardMesh.visible = false;
  h.g.traverse(o => {
    if (!o.isMesh || o === h.wardMesh) return;
    const m = o.material;
    if (m.isMeshToonMaterial) { if (!mats.has(m)) { m.color.lerp(shadow, 0.78); mats.add(m); } }
    else if (m.isMeshBasicMaterial && m.blending !== THREE.AdditiveBlending) { if (m.color.getHex() === 0xffffff) return; if (m.transparent) o.visible = false; else m.color.setHex(0xff4835); }
  });
  const aura = new THREE.Mesh(G.sphLo, add(0xa32921, 0.16)); aura.scale.set(0.6, 0.85, 0.6); aura.position.y = 0.75; h.g.add(aura);
  h.g.scale.setScalar(1.15);
  return { ...h, mats: [...mats] };
}
function makeDummy() { // test mode: a post with a crossbar and a red plate
  const g = new THREE.Group(), wood = toon(0xb9725b), red = toon(0xa32921), add1 = (mat, x, y, z, sx, sy, sz) => { const m = M(G.box, mat, x, y, z, 0.03); m.scale.set(sx, sy, sz); g.add(m); return m; };
  add1(wood, 0, 0.7, 0, 0.24, 1.4, 0.24); add1(wood, 0, 1.05, 0, 1.2, 0.2, 0.2);
  add1(red, 0, 1.05, 0.16, 0.55, 0.55, 0.1).rotation.z = Math.PI / 4;
  add1(wood, 0, 1.55, 0, 0.4, 0.4, 0.4).rotation.y = Math.PI / 4;
  g.add(blob(1.6));
  return { g, body: g, mats: [wood, red] };
}
function makeShadeTotem() {
  const m = makeSummon('totem'), mats = [];
  m.g.traverse(o => { if (o.isMesh && o.material.isMeshToonMaterial && !mats.includes(o.material)) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0x2e1d1b), 0.7); mats.push(o.material); } });
  m.flame.material = add(0xff3b26, 0.85);
  return { ...m, mats };
}
const BOSS_MODELS = { mirror: makeMirrorSorcerer, colossus: makeColossus, shade: makeShade, shadetotem: makeShadeTotem, dummy: makeDummy };
ENEMIES.mirror.barY = 3.0; ENEMIES.colossus.barY = 4.1;

// Delayed boss effects. Ticked by the room loop, so they pause with the game
// and are dropped when the room changes or their caster dies.
let bossTimers = [];
function later(t, fn, e) { bossTimers.push({ t, fn, e, room }); }
function tickBossTimers(dt, edt) {
  if (P.slowT > 0) { P.slowT -= dt; if (Math.random() < 0.4) emit(P.x, 0.3, P.z, { n: 1, color: '#cceae5', speed: 1, up: 1, life: 0.4, size: 0.3 }); }
  for (let i = bossTimers.length - 1; i >= 0; i--) {
    const b = bossTimers[i];
    if (b.room !== room || b.e?.dead) { bossTimers.splice(i, 1); continue; }
    b.t -= dt;
    if (b.t <= 0) { bossTimers.splice(i, 1); acting = b.e || null; b.fn(); acting = null; }
  }
  for (const s of shots) if (s.gear) s.mesh.userData.spin.rotation.y += edt * 9;
}
const hexColor = c => parseInt(c.slice(1), 16);
function shotMesh(b, mesh) { scene.remove(b.mesh); b.mesh = mesh; mesh.position.set(b.x, 0.8, b.z); scene.add(mesh); return b; }
function despawnBoss(e) { e.dead = true; scene.remove(e.model.g); emit(e.x, 0.8, e.z, { n: 16, color: '#ff3b26', speed: 3, life: 0.5 }); }
function bossBarFill(e) { $('bossbar').querySelector('.bar i').style.transform = `scaleX(${Math.max(0, e.hp) / e.maxHp})`; }
function setupBossBar() {
  const b = BOSSES[bossId()];
  P.slowT = 0; bossTimers = [];
  banner(b.name, 'Boss');
  $('bossbar').classList.remove('hidden'); $('bossname').textContent = b.name;
  $('bossbar').querySelector('.bar i').style.background = b.bar;
  $('bossbar').querySelector('.bar i').style.transform = ''; $('bossbar').dataset.ph = 1;
  let r = $('bossrhythm');
  if (!r) { r = document.createElement('div'); r.id = 'bossrhythm'; $('bossbar').appendChild(r); }
  r.innerHTML = ''; r.dataset.k = '';
}
// ---------- map ----------
function bossLine() {
  const b = BOSSES[bossId()];
  return `<button class="bossline" aria-expanded="false" style="--bc:${b.color}"><svg viewBox="-19 -19 38 38"><path d="${nodeShape('boss', 14)}" fill="${b.color}" stroke="#332929" stroke-width="2"/>${b.icon}</svg><span><b>Boss: ${esc(b.name)}</b><small>${esc(b.blurb)}</small></span></button>`;
}
function bossNode(n, x, y, ok, vis, r) {
  const b = BOSSES[bossId()];
  return `<g class="node ${ok ? 'can' : ''}" data-id="${n.id}" transform="translate(${x} ${y})" ${ok ? 'tabindex="0" role="button"' : ''} aria-label="Boss: ${esc(b.name)}">
    ${ok ? nodePulse(n.type, r) : ''}
    <path d="${nodeShape('boss', r)}" fill="${vis ? '#f2a59c' : b.color}" stroke="#332929" stroke-width="3"/>
    <g transform="scale(1.4)">${b.icon}</g>
    <text y="${-r - 14}" text-anchor="middle" font-size="15" font-weight="800" fill="${b.color}" stroke="#332929" stroke-width="4" paint-order="stroke">${esc(b.name)}</text></g>`;
}

// ---------- Mirror Sorcerer: hostile copies of your spells ----------
const MIRROR_CHARGE = 1.1;
function hostileMeteor(e, tx, tz, dmg, R = 2.4, delay = 1.2) {
  discFx(tx, tz, R, '#ff2a19', delay + 0.05, 0.3); ringFx(tx, tz, R, '#fe4d3b', delay + 0.05, 0.08, 1);
  const rock = new THREE.Group();
  rock.add(M(G.oct, toon(0x352322, { emissive: 0xfe3423, emissiveIntensity: 0.6 }), 0, 0, 0, 0.05));
  const gl = new THREE.Mesh(G.sphLo, add(0xfe4230, 0.5)); gl.scale.setScalar(1.6); rock.add(gl);
  rock.scale.setScalar(0.8);
  addFx(rock, delay, (o, k) => { o.position.set(tx - 4 * (1 - k), 15 * (1 - k) + 0.5, tz - 6 * (1 - k)); o.rotation.x += 0.2; emit(o.position.x, o.position.y, o.position.z, { n: 2, color: '#ff5441', speed: 1, life: 0.4, size: 0.5, grav: 0 }); });
  later(delay, () => {
    sfx('boom'); shake(0.4, 0.35);
    ringFx(tx, tz, R * 1.2, '#ff6c59', 0.5); emit(tx, 0.5, tz, { n: 50, color: '#ff4f3d', speed: 8, up: 5, life: 0.8, size: 0.5 });
    if (Math.hypot(P.x - tx, P.z - tz) < R + 0.3) hurtPlayer(dmg);
  }, e);
}
function mirrorCast(e, name, emp) {
  const m = emp ? 1.5 : 1, sp = SPELLS[name], col = sp.color;
  num(e.x, 3.8, e.z, `${emp ? 'Empowered ' : ''}Mirror ${sp.name}`, col, emp);
  sfx('cast'); ringFx(e.x, e.z, 2, col, 0.4); emit(e.x, 1.6, e.z, { n: 20, color: col, speed: 3, life: 0.5 });
  const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1, ang = Math.atan2(dz, dx);
  if (name === 'meteor') {
    hostileMeteor(e, P.x, P.z, Math.round(6 * m));
    if (emp) hostileMeteor(e, clamp(P.x + rand(-3, 3), -RW / 2 + 1, RW / 2 - 1), clamp(P.z + rand(-3, 3), -RH / 2 + 1, RH / 2 - 1), Math.round(6 * m), 2.4, 1.6);
  } else if (name === 'fireball') {
    sfx('fire');
    for (const off of emp ? [-0.25, 0, 0.25] : [0]) shotMesh(enemyShot(e.x, e.z, Math.cos(ang + off), Math.sin(ang + off), 8.5, Math.round(4 * m), 0xf26419), fireMesh(0.3));
  } else if (name === 'lightning' || name === 'storm') {
    for (const off of emp ? [-0.3, 0.3] : [0]) {
      const a = ang + off, ux = Math.cos(a), uz = Math.sin(a), len = rayStop(e.x, e.z, ux, uz, 16); // hide behind a pillar
      const line = new THREE.Mesh(G.plane, add(0xd9fffa, 0.35)); line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(ux, uz) + Math.PI; line.scale.set(1.3, len, 1);
      line.position.set(e.x + ux * len / 2, 0.07, e.z + uz * len / 2);
      addFx(line, 0.65, (o, k) => o.material.opacity = 0.15 + 0.35 * Math.abs(Math.sin(k * 14)));
      const ox = e.x, oz = e.z;
      later(0.65, () => {
        sfx('zap'); shake(0.12, 0.12);
        boltFx(jagged(new THREE.Vector3(ox, 1.4, oz), new THREE.Vector3(ox + ux * len, 0.6, oz + uz * len), 12, 0.5), '#d9fffa', 0.1, 0.3);
        const t = clamp((P.x - ox) * ux + (P.z - oz) * uz, 0, len);
        if (Math.hypot(P.x - (ox + ux * t), P.z - (oz + uz * t)) < 0.9) { boltFx(jagged(new THREE.Vector3(ox + ux * t, 0.8, oz + uz * t), new THREE.Vector3(P.x, 1, P.z), 4, 0.3), '#d9fffa', 0.06, 0.25); hurtPlayer(Math.round(4 * m)); }
      }, e);
    }
  } else if (name === 'frost' || name === 'blizzard') {
    const tx = P.x, tz = P.z, R = name === 'blizzard' ? 4 : 3.2;
    discFx(tx, tz, R, '#4cdacd', 0.8, 0.25); ringFx(tx, tz, R, '#00d6c7', 0.8, 0.08, 1);
    later(0.8, () => {
      sfx('ice'); ringFx(tx, tz, R, '#dbf2ef', 0.5);
      emit(tx, 0.3, tz, { n: 40, color: '#dbf2ef', speed: R * 2.6, up: 1, life: 0.5, grav: 0, drag: 3 });
      if (Math.hypot(P.x - tx, P.z - tz) < R + 0.3 && hurtPlayer(Math.round(3 * m))) { P.slowT = 2.5 * m; num(P.x, 2.6, P.z, 'Slowed', '#00d6c7'); }
    }, e);
  } else if (name === 'ward') {
    sfx('ward'); e.shield = Math.round(4 * m); e.model.bubble.visible = true; ringFx(e.x, e.z, 2.2, '#a1f3e9', 0.5);
  } else if (SUMMONS.includes(name)) {
    const have = enemies.filter(o => !o.dead && o.type === 'shadetotem').length + pending.filter(p => p.type === 'shadetotem').length;
    const n = Math.min(emp ? 2 : 1, 2 - have);
    if (n > 0) telegraphSpawn(Array(n).fill('shadetotem'));
    else for (let i = -1; i <= 1; i++) enemyShot(e.x, e.z, Math.cos(ang + i * 0.25), Math.sin(ang + i * 0.25), 7, e.dmg, 0xff3b26);
  } else {
    const n = emp ? 5 : 3;
    for (let i = 0; i < n; i++) { const a = ang + (i - (n - 1) / 2) * 0.22; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 7.5, Math.round(3 * m), hexColor(col)); }
  }
}
function mirrorBlink(e) {
  const ox = e.x, oz = e.z; let x, z, n = 0;
  do { x = rand(-RW / 2 + 2, RW / 2 - 2); z = rand(-RH / 2 + 2, 3); n++; } while (n < 60 && (Math.hypot(x - P.x, z - P.z) < 5.5 || !clearLine(x, z, P.x, P.z) || room.obs.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1.5)));
  emit(ox, 1.2, oz, { n: 26, color: '#c0f6ef', speed: 4, up: 3, life: 0.5 }); ringFx(ox, oz, 2, '#80ece0', 0.35);
  e.x = x; e.z = z; e.vx = e.vz = 0;
  ringFx(x, z, 2.4, '#80ece0', 0.5, 0.08, 1);
  later(0.35, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 5, e.dmg, 0xa1f3e9); } }, e);
}

const COLOSSUS_CYCLE = [['stomp', 'stomp', 'slam'], ['gears', 'stomp', 'gears', 'slam'], ['stomp', 'slam']];
const colossusCycle = e => COLOSSUS_CYCLE[bossPhase(e) - 1];
const colossusGap = e => [2.2, 1.8, 1.3][bossPhase(e) - 1];
function colossusBeat(e, w) {
  sfx('boom'); shake(0.35, 0.3);
  if (w.mv === 'stomp') {
    const R = 6.5, r0 = e.r * 0.6, ox = e.x, oz = e.z;
    emit(ox, 0.3, oz, { n: 30, color: '#d9bcb7', speed: 6, up: 2, life: 0.6, size: 0.5 });
    const ring = new THREE.Mesh(G.ring, add(0xff9c7a, 0.9)); ring.rotation.x = -Math.PI / 2; ring.position.set(ox, 0.1, oz);
    let hit = false;
    addFx(ring, (R - r0) / 9, (o, k) => {
      const r = r0 + (R - r0) * k; o.scale.setScalar(r); o.material.opacity = 0.9 * (1 - k * 0.6);
      if (Math.random() < 0.8) { const a = rand(0, 6.3); emit(ox + Math.cos(a) * r, 0.2, oz + Math.sin(a) * r, { n: 1, color: '#e5b8b0', speed: 1, up: 1.5, life: 0.4, size: 0.4 }); }
      if (!hit && !e.dead && Math.abs(Math.hypot(P.x - ox, P.z - oz) - r) < 0.7) { hit = true; hurtPlayer(e.dmg); }
    });
  }
  if (w.mv === 'gears') {
    const n = 6, ang = Math.atan2(P.z - e.z, P.x - e.x);
    for (let i = 0; i < n; i++) {
      const a = ang + (i - (n - 1) / 2) * 0.28;
      const b = shotMesh(enemyShot(e.x + Math.cos(a) * 1.4, e.z + Math.sin(a) * 1.4, Math.cos(a), Math.sin(a), 6.5, Math.round(e.dmg * 0.7), 0xf9afa2), makeGear(0.32, toon(0xd3948a)));
      b.gear = true; b.bounce = 1;
    }
  }
}

Object.assign(upd, {
  mirror(e, dt, dx, dz, d) {
    e.t += dt;
    const m = e.model;
    m.shards.rotation.y += dt * (e.copy ? 6 : [1.2, 2.5, 7][bossPhase(e) - 1]);
    m.bubble.visible = e.shield > 0;
    if (e.shield > 0) m.bubble.material.opacity = 0.18 + Math.sin(e.t * 8) * 0.05;
    if (bossTick(e, dt)) { e.seen = lastCast?.t; return; } // casts made now are not copied
    e.cd -= dt; const ph = e.ph;
    m.body.position.y = 0.25 + Math.sin(e.t * 2.2) * 0.15;
    m.mirror.rotation.y = Math.sin(e.t * 1.5) * 0.4;
    const fl = flank(e), want = d > 9 || (fl && d > 4.5) ? 1 : d < 5.5 ? -1 : 0, side = fl * 2 || (Math.sin(e.t * 0.5) > 0 ? 1 : -1);
    e.vx += (dx / d * want * e.def.speed + (-dz / d) * side * e.def.speed * 0.5 - e.vx) * 2 * dt;
    e.vz += (dz / d * want * e.def.speed + (dx / d) * side * e.def.speed * 0.5 - e.vz) * 2 * dt;
    if (e.shadows && !shadowsLeft()) { e.shadows = false; e.cloneT = 9; openBoss(e, OPEN_TIME); if (e.bigLeft > 0) { e.bigLeft = 0; e.bigCd = 8; } return; }
    if (ph === 2 && !e.shadows && (e.cloneT -= dt) <= 0) spawnShadows(e);
    e.bigCd = (e.bigCd ?? 10) - dt;
    if (e.bigLeft > 0) {
      e.seen = lastCast?.t; e.vx *= 0.9; e.vz *= 0.9; m.shards.rotation.y += dt * 10;
      if (Math.random() < 0.5) emit(e.x + rand(-1.5, 1.5), 1, e.z + rand(-1.5, 1.5), { n: 1, color: '#80ece0', speed: 1, up: 3, life: 0.6, size: 0.4, grav: -2 });
      e.bigLeft -= dt;
      if (e.bigLeft <= 0) { landBig(e, ph > 1 ? 8 : 6); e.bigCd = ph === 3 ? 5 : rand(10, 12); e.cd = 1.2; }
      return;
    }
    if (e.bigCd <= 0 && !e.copy) { startBig(e, ph === 3 ? 2.4 : 3, 'Blinding Mirror'); return; }
    // watch the player's casts: copy the newest one, until the mirror breaks
    if (ph < 3 && lastCast && e.seen !== lastCast.t) {
      e.seen = lastCast.t;
      if (!e.copy) {
        e.copy = { name: lastCast.name, left: MIRROR_CHARGE, len: MIRROR_CHARGE, emp: lastCast.name === e.lastCopied };
        m.glass.color.set(SPELLS[lastCast.name].color);
        e.cd = Math.max(e.cd, MIRROR_CHARGE + 0.8);
      }
    }
    if (e.copy) {
      e.copy.left -= dt; e.vx *= 0.9; e.vz *= 0.9;
      if (Math.random() < 0.5) emit(e.x + 0.9, 1.7, e.z, { n: 1, color: SPELLS[e.copy.name].color, speed: 1, up: 1, life: 0.4, size: 0.35, grav: 0 });
      if (e.copy.left <= 0) { const c = e.copy; e.copy = null; e.lastCopied = c.name; m.glass.color.setHex(0xc0f6ef); mirrorCast(e, c.name, c.emp); }
    } else if (e.cd <= 0) {
      e.cd = ph === 3 ? 1.6 : ph === 2 ? rand(2.2, 3) : rand(2.8, 3.6);
      const mv = fl ? pick(['comet', 'comet', 'blink']) : ph === 3 ? ((e.flip = !e.flip) ? 'blink' : 'shards') : pick(['shards', 'ring', 'blink']);
      if (mv === 'shards') for (let i = -2; i <= 2; i++) { const a = Math.atan2(dz, dx) + i * 0.16; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 7, e.dmg, 0xa1f3e9); }
      if (mv === 'ring') { const n = 10, off = rand(0, 1); for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2; enemyShot(e.x, e.z, Math.cos(a), Math.sin(a), 5, e.dmg, 0x80ece0); } }
      if (mv === 'blink') mirrorBlink(e);
      if (mv === 'comet') { sfx('cast'); hostileMeteor(e, P.x, P.z, e.dmg + 1); } // hiding behind a pillar doesn't help against this
    }
  },
  shade(e, dt, dx, dz, d) {
    e.t += dt; e.cd -= dt; e.st -= dt;
    const m = e.model;
    if (Math.random() < 0.3) emit(e.x, 0.6, e.z, { n: 1, color: '#a32921', speed: 0.4, up: 1, life: 0.4, size: 0.3, grav: -1 });
    if (e.state === 'wind') {
      e.vx *= 0.8; e.vz *= 0.8; m.armR.rotation.x = -2.4;
      if (e.st <= 0) {
        e.state = 'move'; e.cd = 1.3; m.armR.rotation.x = 0.8; sfx('slash');
        const a = Math.atan2(-dz, dx), arc = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.9, 18, 1, -0.9, 1.8), add(0xd60d00, 0.85));
        arc.rotation.order = 'YXZ'; arc.rotation.set(-Math.PI / 2, a, 0); arc.position.set(e.x, 0.55, e.z);
        addFx(arc, 0.22, (o, k) => o.material.opacity = 0.85 * (1 - k));
        if (d < 2) hurtPlayer(e.dmg);
      }
      return;
    }
    const sp = e.def.speed;
    e.vx += (dx / d * sp - e.vx) * 5 * dt; e.vz += (dz / d * sp - e.vz) * 5 * dt;
    m.head.position.y = 1.08 + Math.abs(Math.sin(e.t * 12)) * 0.05;
    m.armR.rotation.x = Math.max(-0.4, m.armR.rotation.x - dt * 3) + Math.sin(e.t * 12) * 0.03;
    if (d < 1.6 && e.cd <= 0) { e.state = 'wind'; e.st = 0.45; ringFx(e.x + dx / d, e.z + dz / d, 1.2, '#ff4835', 0.45, 0.08, 1); }
  },
  shadetotem(e, dt, dx, dz, d) {
    e.vx = e.vz = 0; e.t += dt; e.cd -= dt; e.life = (e.life ?? 12) - dt;
    e.model.flame.scale.setScalar(0.25 + Math.sin(e.t * 14) * 0.04);
    if (Math.random() < 0.3) emit(e.x, 1.9, e.z, { n: 1, color: '#ff3b26', speed: 0.3, up: 1.5, life: 0.5, size: 0.3, grav: -1 });
    if (e.cd <= 0 && d < 13 && seesYou(e)) { e.cd = 1.6; enemyShot(e.x, e.z, dx / d, dz / d, 6, e.dmg, 0xff3b26); }
    if (e.life <= 0) despawnBoss(e);
  },
  colossus(e, dt, dx, dz, d) {
    const m = e.model, ph = bossPhase(e);
    e.t += dt;
    if (e.beat == null) { e.beat = 0; e.beatT = 2.4; e.open = 0; e.face = Math.atan2(dx, dz); }
    colossusRhythmUi(e);
    // turns slowly; the room loop points the root at the player, the body counter-rotates
    const wantF = Math.atan2(dx, dz); let df = wantF - e.face; df = Math.atan2(Math.sin(df), Math.cos(df));
    e.face += clamp(df, -0.9 * dt, 0.9 * dt); m.body.rotation.y = e.face - wantF;
    if (d < e.r + 0.45) { const o = e.r + 0.45 - d; P.x += dx / d * o; P.z += dz / d * o; }
    for (const gr of m.gears) gr.rotation.y += dt * [2, 5, 9][ph - 1];
    if (Math.random() < 0.15) emit(e.x, 4.3, e.z, { n: 1, color: '#d1c7c4', speed: 0.4, up: 1.5, life: 0.9, size: 0.6, grav: -1 });
    const open = e.open > 0;
    for (const p of m.plates) p.position.x += ((open ? 0.72 : 0.27) * p.userData.s - p.position.x) * Math.min(1, dt * 8);
    m.coreGlow.material.opacity = open || ph === 3 ? 0.45 + Math.sin(e.t * 12) * 0.15 : 0;
    m.coreMat.color.setHex(open ? 0xfee9e5 : 0xff9672);
    if (bossTick(e, dt)) {
      if (open) {
        m.body.rotation.x = 0.12; m.armL.rotation.x = m.armR.rotation.x = 0.35;
        if (!(e.open > 0)) { m.body.rotation.x = 0; e.beat = 0; e.beatT = [1.8, 1.4, 1][ph - 1]; if (ph < 3) num(e.x, 3.6, e.z, 'Core sealed', '#cdaea9'); }
      }
      return;
    }
    if (e.bigLeft > 0) {
      const k = Math.min(1, (1 - e.bigLeft / e.bigLen) * 1.6);
      m.armL.rotation.x = m.armR.rotation.x = -2.9 * k; m.body.rotation.x = -0.15 * k;
      e.vx *= 0.8; e.vz *= 0.8;
      if (Math.random() < 0.5) emit(e.x + rand(-1, 1), 4, e.z, { n: 1, color: '#ff6854', speed: 1, up: 2, life: 0.6, size: 0.5, grav: -2 });
      e.bigLeft -= dt;
      if (e.bigLeft <= 0) {
        m.armL.rotation.x = m.armR.rotation.x = 0.4; m.body.rotation.x = 0.12;
        landBig(e, ph > 1 ? 9 : 7);
        emit(e.x, 0.3, e.z, { n: 40, color: '#d9bcb7', speed: 9, up: 3, life: 0.8, size: 0.6 });
      }
      return;
    }
    m.body.rotation.x *= 0.9;
    if (e.wind) {
      const w = e.wind, k = 1 - w.left / w.len;
      w.left -= dt; e.vx *= 0.8; e.vz *= 0.8;
      if (w.mv === 'stomp') { m[w.leg].rotation.x = -1.0 * Math.sin(Math.min(1, k * 1.2) * Math.PI / 2); m.body.rotation.z = (w.leg === 'legL' ? 0.08 : -0.08) * k; }
      else { m.armR.rotation.x = -2.2 * k; m.armR.rotation.z = 0.5 * k; }
      if (w.left <= 0) { m.legL.rotation.x = m.legR.rotation.x = 0; m.body.rotation.z = 0; m.armR.rotation.z = 0; m.armR.rotation.x = 0.5; colossusBeat(e, w); e.wind = null; e.beat++; e.beatT = colossusGap(e); }
      return;
    }
    for (const a of [m.armL, m.armR]) a.rotation.x *= 0.92;
    if (d > 3.2) {
      const sp = e.def.speed * (ph === 3 ? 2.2 : 1); // lighter without its armor
      e.vx += (dx / d * sp - e.vx) * 2 * dt; e.vz += (dz / d * sp - e.vz) * 2 * dt;
      m.legL.rotation.x = Math.sin(e.t * 3) * 0.3; m.legR.rotation.x = -Math.sin(e.t * 3) * 0.3; m.body.position.y = Math.abs(Math.sin(e.t * 3)) * 0.06;
    }
    e.beatT -= dt;
    if (e.beatT <= 0) {
      const mv = colossusCycle(e)[e.beat % colossusCycle(e).length];
      if (mv === 'slam') { e.beat++; startBig(e, ph === 3 ? 2.2 : 2.6, 'Giant Slam'); return; }
      const len = 1.0;
      e.wind = { mv, left: len, len, leg: e.beat % 2 ? 'legL' : 'legR' };
      if (mv === 'stomp') { const R = 6.5; ringFx(e.x, e.z, R, '#fe9673', len, 0.07, 1); discFx(e.x, e.z, R, '#fe794a', len, 0.1); }
      else emit(e.x + 1.3, 2.6, e.z, { n: 20, color: '#f9afa2', speed: 2, up: 2, life: 0.5 });
    }
  },
});
const BOSS_HURT = {
  colossus(e, dmg, tag) {
    if (tag === 'reflect') return dmg;
    if (e.open > 0) { emit(e.x, 2.4, e.z, { n: 10, color: '#f2a59c', speed: 4, up: 2, life: 0.4 }); return dmg * 2; }
    if (e.ph === 3) return dmg; // its armor is gone
    const now = performance.now();
    if (!(e.armorT > now)) { e.armorT = now + 1500; num(e.x, 3.4, e.z, 'Armored', '#cdaea9'); }
    emit(e.x, 1.8, e.z, { n: 3, color: '#e8deda', speed: 3, life: 0.2, size: 0.2 });
    return dmg * 0.5;
  },
  mirror(e, dmg) {
    if (!(e.shield > 0)) return dmg;
    const soak = Math.min(e.shield, Math.max(1, Math.round(dmg))); e.shield -= soak;
    num(e.x, 2.6, e.z, `Shield ${soak}`, '#a1f3e9');
    if (e.shield <= 0) { ringFx(e.x, e.z, 2, '#a1f3e9', 0.3); emit(e.x, 1.3, e.z, { n: 20, color: '#c0f6ef', speed: 5, life: 0.4 }); }
    return Math.max(0, dmg - soak);
  },
};
const BOSS_INTENT = {
  witch: e => e.open > 0 ? { kind: 'core', fill: e.open / e.openLen } : e.cd < 1 ? { kind: 'atk', fill: 1 - Math.max(0, e.cd) } : null,
  mirror: e => e.open > 0 ? { kind: 'core', fill: e.open / e.openLen } : e.copy ? { kind: 'glyph:' + e.copy.name, fill: 1 - e.copy.left / e.copy.len } : e.cd < 1 ? { kind: 'atk', fill: 1 - Math.max(0, e.cd) } : null,
  colossus: e => {
    if (e.open > 0) return { kind: 'core', fill: e.open / e.openLen };
    if (e.wind) return { kind: e.wind.mv, fill: 1 - e.wind.left / e.wind.len };
    if (e.beat == null) return null;
    const mv = colossusCycle(e)[e.beat % colossusCycle(e).length];
    return { kind: mv === 'slam' ? 'slamsoon' : mv, fill: 1 - Math.max(0, e.beatT) / colossusGap(e) };
  },
};
const BOSS_INTENT_SVG = {
  stomp: '<svg viewBox="0 0 24 24"><path d="M7 3h6v9l5 3v3H6z" fill="#f9afa2"/><path d="M2 21h20M4 18l-2-2M20 18l2-2" stroke="#f9afa2" stroke-width="2" stroke-linecap="round"/></svg>',
  gears: `<svg viewBox="-12 -12 24 24"><g fill="#f9afa2"><circle r="6"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="-1.8" y="-10" width="3.6" height="5" transform="rotate(${i * 60})"/>`).join('')}</g><circle r="2.4" fill="#332929"/></svg>`,
  slamsoon: '<svg viewBox="0 0 24 24"><path d="M12 3c-5 0-8 3-8 7 0 3 2 4 2 6h12c0-2 2-3 2-6 0-4-3-7-8-7z" fill="#ff8a62"/><circle cx="9" cy="10" r="2" fill="#332929"/><circle cx="15" cy="10" r="2" fill="#332929"/><path d="M9 17v3M12 17v3M15 17v3" stroke="#ff8a62" stroke-width="2"/></svg>',
  core: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#fee9e5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" stroke="#f9afa2" stroke-width="2" stroke-linecap="round"/></svg>',
};
// The beat strip under the boss bar: which move comes next in the cycle.
function colossusRhythmUi(e) {
  const r = $('bossrhythm'); if (!r) return;
  const cyc = colossusCycle(e), cur = e.bigLeft > 0 ? cyc.length - 1 : e.beat % cyc.length, key = `${bossPhase(e)}:${e.open > 0 ? 'c' : cur}`;
  if (r.dataset.k === key) return;
  r.dataset.k = key;
  r.innerHTML = cyc.map((mv, i) => `<span class="${!(e.open > 0) && i === cur ? 'on' : ''}">${BOSS_INTENT_SVG[mv === 'slam' ? 'slamsoon' : mv]}</span>`).join('<em>›</em>') + `<em>›</em><span class="${e.open > 0 ? 'on core' : 'core'}">${BOSS_INTENT_SVG.core}</span>`;
}

// ---------- frost and snow on the screen while an Ice drawing slows time ----------
// The frost picture is drawn once per screen size and only its opacity changes; the snow is a few
// dozen small sprites. Both are display:none the rest of the time, so they cost nothing then.
const frostCv = $('frost'), snowCv = $('snow'), snowCtx = snowCv.getContext('2d');
const calmScreen = matchMedia('(prefers-reduced-motion:reduce)');
const flakeImg = document.createElement('canvas');
{
  flakeImg.width = flakeImg.height = 32;
  const c = flakeImg.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, 'rgba(236,252,255,.9)'); g.addColorStop(1, 'rgba(190,240,248,0)');
  c.fillStyle = g; c.fillRect(0, 0, 32, 32);
}
let chillK = 0, chillGust = 0, flakes = [], padBox = null;
// Danger: red thorns grow in from the screen edges. CSS makes them pulse, faster when you are nearly dead.
function drawDanger() {
  const cv = $('danger'), w = cv.width = innerWidth, h = cv.height = innerHeight, c = cv.getContext('2d'), m = Math.min(w, h), deep = m * 0.17;
  for (const [x0, y0, x1, y1] of [[0, 0, deep, 0], [w, 0, w - deep, 0], [0, 0, 0, deep], [0, h, 0, h - deep]]) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(255,38,20,.85)'); g.addColorStop(0.35, 'rgba(230,24,8,.4)'); g.addColorStop(1, 'rgba(214,13,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  c.fillStyle = 'rgba(214,13,0,.8)';
  const edge = (len, at) => { for (let d = 0, i = 0; d < len; i++) { const wide = m * rand(0.05, 0.09), tall = m * (i % 2 ? rand(0.025, 0.045) : rand(0.06, 0.11)); c.beginPath(); c.moveTo(...at(d, 0)); c.lineTo(...at(d + wide * rand(0.3, 0.7), tall)); c.lineTo(...at(d + wide, 0)); c.fill(); d += wide; } };
  edge(w, (d, i) => [d, i]); edge(w, (d, i) => [d, h - i]); edge(h, (d, i) => [i, d]); edge(h, (d, i) => [w - i, d]);
}
function drawFrost() {
  const w = frostCv.width = snowCv.width = innerWidth, h = frostCv.height = snowCv.height = innerHeight, c = frostCv.getContext('2d');
  const m = Math.min(w, h), deep = m * 0.2;
  for (const [x0, y0, x1, y1] of [[0, 0, deep, 0], [w, 0, w - deep, 0], [0, 0, 0, deep], [0, h, 0, h - deep]]) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(190,240,250,.55)'); g.addColorStop(0.4, 'rgba(160,228,242,.2)'); g.addColorStop(1, 'rgba(160,228,242,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  // ice ferns growing in from the edges, longest at the corners
  c.lineCap = 'round';
  const fern = (x, y, a, len, wide) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    c.lineWidth = wide; c.strokeStyle = 'rgba(232,251,255,.42)';
    c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
    if (len < 9) return;
    for (let t = 0.25; t < 0.95; t += 0.17) for (const s of [-1, 1]) fern(x + (ex - x) * t, y + (ey - y) * t, a + s * 1.05, len * 0.36 * (1.1 - t), wide * 0.6);
  };
  const step = m * 0.05;
  const edge = (len, at) => { for (let d = 0; d <= len; d += step * rand(0.7, 1.3)) { const mid = Math.abs(d / len - 0.5) * 2; fern(...at(d), m * rand(0.03, 0.1) * (0.7 + mid * mid * 1.3), rand(0.8, 1.7)); } };
  edge(w, d => [d, 0, Math.PI / 2 + rand(-0.75, 0.75)]);
  edge(w, d => [d, h, -Math.PI / 2 + rand(-0.75, 0.75)]);
  edge(h, d => [0, d, rand(-0.75, 0.75)]);
  edge(h, d => [w, d, Math.PI + rand(-0.75, 0.75)]);
  flakes = Array.from({ length: Math.round(clamp(w * h / 3300, 60, 120)) }, () => ({ x: Math.random() * w, y: Math.random() * h, s: rand(3, 10), p: rand(0, 6.3) }));
}
function updateChill(on, raw) {
  if (on && chillK === 0) {
    chillGust = 1; frostCv.style.display = snowCv.style.display = 'block';
    const r = $('padzone').getBoundingClientRect(); padBox = { x: r.left, y: r.top };
  }
  if (!on && chillK === 0) return;
  // in fast, because a quick triangle is only on the pad for about half a second
  chillK = clamp(chillK + (on ? raw / 0.12 : -raw / 0.4), 0, 1);
  if (chillK === 0) { frostCv.style.display = snowCv.style.display = 'none'; return; }
  frostCv.style.opacity = chillK;
  const w = snowCv.width, h = snowCv.height, c = snowCtx;
  c.clearRect(0, 0, w, h);
  if (calmScreen.matches) return;
  // one gust as the cold hits, then the snow hangs in the air: time is slow
  chillGust = Math.max(0, chillGust - raw / 0.45);
  const v = 28 + 620 * chillGust * chillGust, t = performance.now() / 1000;
  for (const f of flakes) {
    const near = f.s / 10;
    f.x -= v * near * raw; f.y += (v * 0.45 + 16) * near * raw + Math.sin(t + f.p) * 0.1;
    if (f.x < -12) f.x += w + 24; if (f.y > h + 12) f.y -= h + 24;
    // clear in the middle, faint behind the drawing pad
    const mid = Math.max(Math.abs(f.x / w - 0.5), Math.abs(f.y / h - 0.5)) * 2;
    const a = (0.3 + 0.65 * mid * mid) * (f.x > padBox.x && f.y > padBox.y ? 0.4 : 1);
    c.globalAlpha = clamp(a, 0, 1) * chillK;
    const len = f.s * (2 + 7 * chillGust); // streaks during the gust
    c.drawImage(flakeImg, f.x - f.s, f.y - f.s, len, f.s * 2);
  }
}

const camTarget = new THREE.Vector3(), camPos = new THREE.Vector3();
let last = performance.now(), titleSpin = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.05, (now - last) / 1000); last = now;
  if (hitStop > 0) hitStop -= raw; // brief slow motion as a room-wide hit lands
  const iceDraw = state === 'room' && pad.strokes.length && draftSpell && SPELLS[draftSpell]?.el === 'ice';
  const dt = raw * (state === 'room' ? peekSlow * (hitStop > 0 ? 0.3 : 1) * (iceDraw ? 0.45 : 1) * easeIn(raw) : 1);
  updatePreview(now / 1000);
  const live = state === 'room' && !paused && !lesson;
  if (lesson) lessonFrame();
  updateChill(live && !!iceDraw, raw);
  if (live) update(dt);
  else if (state === 'title' || state === 'map' || state === 'screen' || state === 'won' || state === 'test') idle(dt);
  updateParts(live || state !== 'room' ? dt : 0);
  if (live || state !== 'room') updateFx(dt);
  updateFloaters(live ? dt : 0);
  for (const s of surfaces) s.draw();
  // camera
  const portrait = innerHeight > innerWidth;
  const height = sight.k * (portrait ? 16.5 : 13) + (sight.fit ? 0 : room?.kind === 'boss' ? 4 : 0), back = sight.k * (portrait ? 10.5 : 7.5);
  // Keep the hero left of centre in landscape, so the drawing pad doesn't cover them.
  const ahead = room?.kind === 'boss' ? 1.5 : 0;
  camTarget.set(P.x + (portrait ? 0 : 2.2), 0, P.z + (portrait ? 2 - ahead : -3.2 - ahead));
  if (state === 'title') { titleSpin += dt * 0.15; camPos.set(P.x + Math.sin(titleSpin) * 6, 4.5, P.z + Math.cos(titleSpin) * 6); camTarget.set(P.x, 1, P.z); }
  else camPos.set(camTarget.x, height, camTarget.z + back);
  camera.position.lerp(camPos, state === 'title' ? 1 : Math.min(1, dt * 8));
  if (shakeT > 0) { shakeT -= dt; camera.position.x += rand(-1, 1) * shakeA; camera.position.y += rand(-1, 1) * shakeA * 0.5; if (shakeT <= 0) shakeA = 0; }
  camera.lookAt(camTarget);
  placeView(dt);
  renderer.render(scene, camera);
  markGoal();
}
function idle(dt) {
  const t = performance.now() / 1000;
  hero.g.position.set(P.x, 0, P.z); hero.g.rotation.y = state === 'title' ? 0.3 : 0;
  hero.head.position.y = 1.08 + Math.sin(t * 2) * 0.03;
  hero.armR.rotation.x = -0.2 + Math.sin(t * 2) * 0.05;
  hero.gem.rotation.y += dt * 2;
  if (room) for (const tc of room.torches) if (Math.random() < 0.3) emit(tc.x, 1.85, tc.z, { n: 1, color: '#ff9c7a', speed: 0.3, up: 1.5, life: 0.6, size: 0.3, grav: -1 });
}
function update(dt) {
  const t = performance.now() / 1000;
  room.time = (room.time || 0) + dt;
  // player movement
  const [mx, mz, ml] = moveVec();
  const sp = P.speed * (has('boots') ? 1.18 : 1) * (P.slowT > 0 ? 0.5 : 1) * (P.hasteT > 0 ? 1.4 : 1);
  P.x += mx * sp * dt; P.z += mz * sp * dt;
  collide(P, 0.4);
  { const k = Math.min(1, dt * 8); P.vx = (P.vx || 0) + (mx * sp - (P.vx || 0)) * k; P.vz = (P.vz || 0) + (mz * sp - (P.vz || 0)) * k; } // how you are walking, for enemies that aim ahead
  P.moving += (ml - P.moving) * Math.min(1, dt * 10);
  updateFacing(mx, mz, ml, dt);
  if (ml > 0.15) learned('move');
  tickLessons(dt);
  if (lesson) return;
  tickHand(dt); tickCircles(dt); tickTree(dt); tickOrbs(dt); keepUi();
  rosterFrame(dt);
  updateElements(dt); updateGrowth(dt);
  P.inv -= dt; P.ward -= dt;  P.slashCd -= dt; P.chrono -= dt; if (P.freeCast > 0) P.freeCast -= dt; if (P.inkT > 0) P.inkT -= dt; if (P.overT > 0) P.overT -= dt; if (P.hasteT > 0) P.hasteT -= dt; if (P.focusT > 0) { P.focusT -= dt; gainMp(P.focusRate * dt); } P.slashT = Math.max(0, P.slashT - dt * 4); P.castT = Math.max(0, P.castT - dt * 3);
  gainMp(0.5 * (has('bead') ? 2 : 1) * (P.hasteT > 0 ? 2 : 1) * dt); // base MP regen; slash hits give bonus MP
  if (has('phantom')) {
    P.phantomT = (P.phantomT ?? 2) - dt;
    const f = P.phantomT <= 0 && nearestEnemy(P.x, P.z, 99, new Set(enemies.filter(e => e.def.noMelee)));
    if (f) {
      P.phantomT = 2;
      const ss = stats('slash'), ang = rand(0, 6.28);
      const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.6, 18, 1, -1, 2), add(0xc1f9f1, 0.8));
      m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, ang, 0); m.position.set(f.x, 0.7, f.z);
      addFx(m, 0.25, (o, k) => { o.material.opacity = 0.8 * (1 - k); o.rotation.y += 0.15; });
      if (hurtEnemy(f, ss.dmg * 0.8, '#c1f9f1')) gainMp(0.3);
      sfx('slash');
    }
  }
  // hero animation
  const h = hero;
  h.g.position.set(P.x, Math.abs(Math.sin(t * 12)) * 0.08 * P.moving, P.z);
  const targetRot = Math.atan2(P.fx, P.fz);
  let dr = targetRot - h.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
  h.g.rotation.y += dr * Math.min(1, dt * 14);
  h.body.rotation.x = 0.12 * (mx * P.fx + mz * P.fz); // leans back when backing away
  h.armR.rotation.x = P.slashT > 0 ? -1.6 + (1 - P.slashT) * 2.6 : P.castT > 0 ? -2.4 * P.castT : -0.2 + Math.sin(t * 12) * 0.25 * P.moving;
  h.armR.rotation.z = P.slashT > 0 ? -0.8 * P.slashT : 0;
  h.gem.rotation.y += dt * 3;
  h.bow.rotation.z = Math.sin(t * 8) * 0.15 * P.moving;
  updateShell(dt, t);
  h.g.visible = !(P.inv > 0 && Math.sin(t * 40) > 0.3 && P.ward <= 0);
  if (Math.random() < 0.25) emit(P.x + h.g.position.x * 0 + Math.sin(h.g.rotation.y + 0.7) * 0.45, 1.65, P.z + Math.cos(h.g.rotation.y + 0.7) * 0.45, { n: 1, color: '#93f8ec', speed: 0.2, up: 0.4, life: 0.5, size: 0.18, grav: -0.5 });
  // waves
  if (!room.cleared) {
    for (let i = pending.length - 1; i >= 0; i--) { pending[i].t -= dt; if (pending[i].t <= 0) { const p = pending[i]; pending.splice(i, 1); spawnEnemy(p.type, p.x, p.z); } }
    const alive = enemies.some(e => !e.dead);
    if (!alive && !pending.length) {
      if (room.waves.length) { room.waveT -= dt; if (room.waveT <= 0) { const w = room.waves.shift(); if (room.kind === 'boss') { pending.push({ t: 0.01, type: w[0], x: 0, z: -5 }); ringFx(0, -5, 3, '#ff3b26', 0.8); } else telegraphSpawn(w); room.waveT = 0.9; } }
      else if (room.kind !== 'boss') roomCleared();
    }
  } else if (room.chest && Math.hypot(P.x - room.chest.position.x, P.z - room.chest.position.z) < 1.4) openChest();
  if (room.doorOpen) {
    room.barrier.material.opacity = Math.max(0, room.barrier.material.opacity - dt);
    if (Math.random() < 0.3) emit(rand(-1.5, 1.5), 0.2, -RH / 2 + 0.3, { n: 1, color: '#f2a59c', speed: 0.2, up: 2, life: 0.8, grav: -1 });
    if (P.z < -RH / 2 - 0.5) { openMap(); return; }
  } else room.barrier.material.opacity = 0.45 + Math.sin(t * 3) * 0.1;
  // torches
  for (const tc of room.torches) { tc.glow.scale.setScalar(0.22 + Math.sin(t * 13 + tc.x) * 0.03); if (Math.random() < 0.3) emit(tc.x, 1.85, tc.z, { n: 1, color: '#ff9c7a', speed: 0.3, up: 1.5, life: 0.6, size: 0.3, grav: -1 }); }
  // enemies (Chrono Stop slows their clock)
  const edt = P.chrono > 0 ? dt * 0.3 : dt;
  tickBossTimers(dt, edt);
  tickVolley(edt);
  { const dark = enemies.some(e => !e.dead && e.type === 'witch' && e.ph === 2) ? 0.38 : 1, k = Math.min(1, dt * 3); sky.intensity += (SKY * dark - sky.intensity) * k; sun.intensity += (SUN * dark - sun.intensity) * k; }
  scene.background.setHex(P.chrono > 0 ? 0x3b2928 : 0x241b1b);
  for (const e of enemies) {
    if (e.dead) continue;
    const dt = edt;
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 0.01;
    e.flash -= dt;
    if (e.burn > 0) { e.burn -= dt; e.burnTick -= dt; if (e.burnTick <= 0) burnTick(e); const hot = Math.min(heatLv(), 4); if (Math.random() < 0.3 + hot * 0.12) emit(e.x, 1, e.z, { n: 1, color: hot > 1 && Math.random() < 0.4 ? '#ffb35c' : '#f26419', speed: 0.5 + hot * 0.2, up: 1.5 + hot * 0.4, life: 0.4 + hot * 0.05, size: 0.3 + hot * 0.08, grav: -1 }); if (e.dead) continue; }
    const rx0 = e.x, rz0 = e.z;
    if (e.frozen > 0) { e.frozen -= dt; e.vx *= 0.8; e.vz *= 0.8; }
    else { acting = e; upd[e.type](e, dt, dx, dz, d); acting = null; if (!['knight', 'shield', 'keeperTear', 'keeperTwin'].includes(e.type)) e.model.g.rotation.y = Math.atan2(dx, dz); }
    let slow = e.slowT > 0 ? 0.5 : 1; e.slowT -= dt;
    for (const zn of zones) if (zn.kind === 'blizzard' && Math.hypot(e.x - zn.x, e.z - zn.z) < zn.r) { slow = 0.4; if (!zn.hit?.has(e)) { (zn.hit ||= new Set()).add(e); crack(e); if (e.dead) break; } e.slowT = Math.max(e.slowT, 0.2); if (zn.glacier && !e.def.boss) e.frozen = Math.max(e.frozen, 0.3); }
    e.x += e.vx * dt * slow; e.z += e.vz * dt * slow;
    if (e.rootT > 0) { e.rootT -= dt; e.x = rx0; e.z = rz0; e.vx = e.vz = 0; if (Math.random() < 0.15) emit(e.x, 0.2, e.z, { n: 1, color: '#c4855f', speed: 0.5, up: 1, life: 0.4, size: 0.25 }); }
    if (e.state !== 'dash') { e.vx *= Math.exp(-dt * 1.5); e.vz *= Math.exp(-dt * 1.5); }
    for (const o of enemies) { if (o === e || o.dead) continue; const ox = e.x - o.x, oz = e.z - o.z, od = Math.hypot(ox, oz), m = e.r + o.r; if (od < m && od > 0.001) { e.x += ox / od * (m - od) * 0.5; e.z += oz / od * (m - od) * 0.5; } }
    if (e.def.speed && !(e.frozen > 0) && !(e.rootT > 0)) slideRound(e, dt * slow);
    collide(e, e.r);
    e.model.g.position.set(e.x, 0, e.z);
    enemyAlways(e, dt);
    const em = e.flash > 0 ? 0xffffff : e.frozen > 0 ? 0x55a4ff : e.burn > 0 ? 0x803011 : e.slowT > 0 ? 0x244872 : e.glow ? e.glow : (e.type === 'wisp' ? 0x2290fe : 0x000000);
    for (const mt of e.model.mats) { mt.emissive.setHex(em); mt.emissiveIntensity = e.flash > 0 ? 0.8 : 0.5; }
  }
  for (const e of enemies) if (e.dead) { e.intentEl?.remove(); removeBadge(e); }
  enemies = enemies.filter(e => !e.dead);
  updateIntents(); updateBadges();
  // enemy shots
  for (let i = shots.length - 1; i >= 0; i--) {
    const b = shots[i]; b.life -= edt;
    b.x += b.vx * edt; b.z += b.vz * edt; b.mesh.position.set(b.x, 0.8, b.z);
    if (b.home) steerShot(b, edt);
    if (b.bounce > 0) { // Colossus gears come back off the walls once
      if (Math.abs(b.x) > RW / 2) { b.vx *= -1; b.x = Math.sign(b.x) * RW / 2; b.bounce--; } else if (Math.abs(b.z) > RH / 2) { b.vz *= -1; b.z = Math.sign(b.z) * RH / 2; b.bounce--; }
    }
    let dead = b.life <= 0 || Math.abs(b.x) > RW / 2 || Math.abs(b.z) > RH / 2 || room.obs.some(o => Math.hypot(o.x - b.x, o.z - b.z) < o.r);
    if (!dead && hitsWall(b.x, b.z)) dead = true;
    if (!dead && ((P.ward > 0 && rune('ward') === 'thorns') || P.mirrorT > 0) && Math.hypot(P.x - b.x, P.z - b.z) < (P.mirrorT > 0 ? 1.8 : 1.3)) {
      scene.remove(b.mesh); shots.splice(i, 1);
      if (P.mirrorT > 0) { acting = b.from; mirrorBack(b.dmg, b.x, b.z); acting = null; continue; }
      const f = nearestEnemy(b.x, b.z, 20);
      if (f) { const dx = f.x - b.x, dz = f.z - b.z, dd = Math.hypot(dx, dz) || 1; launchFire(dx / dd, dz / dd, { dmg: b.dmg, splash: 0.8, speed: 12 }, f, { x: b.x, z: b.z, scale: 0.15 }); }
      continue;
    }
    if (!dead && Math.hypot(P.x - b.x, P.z - b.z) < 0.55) { acting = b.from; if (hurtPlayer(b.dmg) && b.hex) addHex(); acting = null; dead = true; }
    if (dead) { scene.remove(b.mesh); shots.splice(i, 1); emit(b.x, 0.8, b.z, { n: 5, color: '#ff9989', speed: 2, life: 0.3, size: 0.2 }); }
  }
  updateFlights(dt);
  // player projectiles
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.life -= dt;
    if (b.target && !b.target.dead) {
      const dx = b.target.x + b.off.x - b.x, dz = b.target.z + b.off.z - b.z, d = Math.hypot(dx, dz) || 1, sp = b.s.speed;
      b.vx += (dx / d * sp - b.vx) * 6 * dt; b.vz += (dz / d * sp - b.vz) * 6 * dt;
    }
    b.x += b.vx * dt; b.z += b.vz * dt; b.mesh.position.set(b.x, 1, b.z);
    b.mesh.children[1].scale.setScalar(1.6 + Math.sin(t * 30) * 0.2);
    emit(b.x, 1, b.z, { n: 2, color: Math.random() < 0.5 ? '#f26419' : '#f2a59c', speed: 0.6, up: 0.6, life: 0.35, size: 0.4, grav: 0 });
    let hit = null;
    for (const e of enemies) if (!e.dead && !b.hitSet.has(e) && Math.hypot(e.x - b.x, e.z - b.z) < e.r + 0.35) { hit = e; break; }
    const wall = Math.abs(b.x) > RW / 2 || Math.abs(b.z) > RH / 2 || room.obs.some(o => Math.hypot(o.x - b.x, o.z - b.z) < o.r);
    if (hit && b.hitSet.has(hit)) hit = null;
    if (hit || wall || b.life <= 0) {
      scene.remove(b.mesh); bolts.splice(i, 1);
      if (!hit) Object.assign(b, surface(b.x, b.z));
      explodeFire(b.x, b.z, b.s, hit, b);
      if (hit && b.bounce > 0) {
        b.hitSet.add(hit);
        const nx = nearestSeen(b.x, b.z, 8, b.hitSet);
        if (nx) { const dx = nx.x - b.x, dz = nx.z - b.z, d = Math.hypot(dx, dz) || 1; launchFire(dx / d, dz / d, { ...b.s, dmg: b.s.dmg * 0.7 }, nx, { x: b.x - dx / d * 0.8, z: b.z - dz / d * 0.8, frost: b.frost, bounce: b.bounce - 1, burn: b.burn, tok: b.tok, hitSet: b.hitSet, scale: 0.22 }); }
      }
    }
  }
  // summons and allies
  for (let i = allies.length - 1; i >= 0; i--) {
    const a = allies[i]; a.t += dt; a.cd -= dt;
    if (a.kind !== 'fox') { updateAlly(a, dt, t); if (a.t >= a.life) { if (a.kind === 'orbfire') { const f = nearestEnemy(P.x, P.z, 20); scene.remove(a.model.g); allies.splice(i, 1); if (f) { const dx = f.x - a.x, dz = f.z - a.z, d = Math.hypot(dx, dz) || 1; launchFire(dx / d, dz / d, a.s, f, { x: a.x, z: a.z, frost: a.frost }); } } else removeAlly(a); } continue; }
    let tx = P.x - P.fx * 1.2 + 0.8, tz = P.z - P.fz * 1.2;
    const foe = nearestEnemy(a.x, a.z, 9);
    if (a.state === 'dash') { a.x += a.vx * dt; a.z += a.vz * dt; a.dashT -= dt; emit(a.x, 0.5, a.z, { n: 2, color: '#ffae93', speed: 0.5, life: 0.3, size: 0.3, grav: 0 });
      if (a.target && !a.target.dead && Math.hypot(a.target.x - a.x, a.target.z - a.z) < a.target.r + 0.5 && !a.bit) { a.bit = true; if (hurtEnemy(a.target, a.s.dmg, '#ffae93', a.vx * 0.3, a.vz * 0.3) && linked('soulbond')) healPlayer(1 / 4); }
      if (a.dashT <= 0) a.state = 'follow';
    } else {
      if (foe && a.cd <= 0) { const dx = foe.x - a.x, dz = foe.z - a.z, d = Math.hypot(dx, dz) || 1; a.state = 'dash'; a.dashT = Math.min(0.5, d / 14 + 0.08); a.vx = dx / d * 14; a.vz = dz / d * 14; a.target = foe; a.bit = false; a.cd = 1.05; }
      else { const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz); if (d > 0.3) { const sp = Math.min(8, d * 4); a.x += dx / d * sp * dt; a.z += dz / d * sp * dt; } }
    }
    collide(a, 0.3);
    const m = a.model; m.g.position.set(a.x, 0, a.z);
    const fdx = a.state === 'dash' ? a.vx : (foe ? foe.x - a.x : P.fx), fdz = a.state === 'dash' ? a.vz : (foe ? foe.z - a.z : P.fz);
    m.g.rotation.y = Math.atan2(fdx, fdz);
    m.body.position.y = 0.5 + Math.abs(Math.sin(a.t * 10)) * 0.12; m.tail.rotation.z = Math.sin(a.t * 6) * 0.4;
    if (a.life - a.t < 2) m.g.visible = Math.sin(a.t * 30) > -0.3;
    if (a.t >= a.life) removeAlly(a);
  }
  // zones
  for (let i = zones.length - 1; i >= 0; i--) {
    const zn = zones[i]; if (zn.kind === 'icewall' || zn.kind === 'bloom' || zn.kind === 'sigil') continue; // handled in updateElements
    zn.t += dt; zn.tick -= dt; hitTok = zn.tok || null;
    if (zn.kind === 'drain') {
      if (zn.tick <= 0) {
        zn.tick = DRAIN_TICK;
        const near = enemies.filter(e => !e.dead && Math.hypot(e.x - P.x, e.z - P.z) < zn.s.range).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, zn.s.targets);
        let healed = 0;
        for (const e of near) {
          boltFx(jagged(new THREE.Vector3(e.x, 0.9, e.z), new THREE.Vector3(P.x, 1.1, P.z), 6, 0.25), '#ff5b47', 0.06, 0.45);
          hurtEnemy(e, zn.s.dmg, '#ff5b47');
          healed += healPlayer(zn.s.dmg * (rune('drain') === 'leech' ? 2 : 0.8));
        }
        if (near.length) { if (healed) num(P.x, 2.2, P.z, `+${healed}`, '#5fe8dc'); emit(P.x, 1, P.z, { n: 6, color: '#ff5b47', speed: 1.5, life: 0.4 }); }
      }
      if (zn.t >= zn.life) zones.splice(i, 1);
      continue;
    }
    if (zn.kind === 'gravity') {
      for (const e of enemies) {
        if (e.dead) continue;
        const dx = zn.x - e.x, dz = zn.z - e.z, d = Math.hypot(dx, dz) || 1;
        if (d < zn.r + 1.5 && d > 0.3) { const pull = e.def.boss ? 1 : e.def.elite ? 3 : 7; e.x += dx / d * pull * dt; e.z += dz / d * pull * dt; }
      }
      for (let k = 0; k < 5; k++) { const a = zn.t * 4 + k * 1.26, r = zn.r * (1 - ((zn.t * 0.8 + k * 0.2) % 1)); emit(zn.x + Math.cos(a) * r, 0.4, zn.z + Math.sin(a) * r, { n: 1, color: '#3d97f0', speed: 0.1, up: 0.2, life: 0.35, size: 0.3, grav: 0 }); }
      if (zn.tick <= 0) { zn.tick = 0.8; for (const e of enemies) if (!e.dead && Math.hypot(e.x - zn.x, e.z - zn.z) < zn.r) hurtEnemy(e, 1, '#3d97f0'); }
      if (zn.t >= zn.life) {
        zones.splice(i, 1); sfx('boom'); shake(0.35, 0.3);
        ringFx(zn.x, zn.z, zn.r, '#febbaf', 0.5); emit(zn.x, 0.5, zn.z, { n: 60, color: '#3d97f0', speed: 8, up: 4, life: 0.7, size: 0.45 });
        for (const e of enemies) if (!e.dead) { const dx = e.x - zn.x, dz = e.z - zn.z, d = Math.hypot(dx, dz) || 1; if (d < zn.r * 0.7 + e.r) hurtEnemy(e, zn.s.dmg, '#febbaf', dx / d * 8, dz / d * 8); }
      }
      continue;
    }
    zn.x = P.x; zn.z = P.z; zn.disc.position.set(P.x, 0.06, P.z);
    for (let k = 0; k < 4; k++) { const a = rand(0, 6.3), r = rand(0, zn.r); emit(zn.x + Math.cos(a) * r, rand(1.5, 3), zn.z + Math.sin(a) * r, { n: 1, color: '#fdf2ef', speed: 1.5, up: -2, life: 0.7, size: 0.25, grav: 2 }); }
    if (zn.tick <= 0) { zn.tick = 0.5; for (const e of enemies) if (!e.dead && Math.hypot(e.x - zn.x, e.z - zn.z) < zn.r + e.r) hurtEnemy(e, zn.dmg, '#cceae5'); }
    if (zn.t >= zn.life) zones.splice(i, 1);
  }
  hitTok = null;
  hud();
}

// Slide the picture so the hero stands in the open: upright between the hand at the top and the controls. Sideways the hero is beside the cards and may stand
// lower, so that more of the room ahead is in view, and a boss is never pushed off the top.
// When an enemy near the hero gets behind the cards or under the edge, slide a bit further, but never while drawing.
// On a low sideways screen the hero also moves a little to the left, away from the cards.
let viewKey = '', viewY = 0, handBox = null;
// On a phone the camera backs off until the part of the screen that no control covers shows as much of the room ahead of
// the hero and behind as a computer does (measured at 1200x800: 9 units ahead and 3 behind, a bit more against a boss).
// k = camera distance, line = where the hero's feet stand on the screen, fit = false on a computer.
const sight = { k: 1, line: 0, fit: false, key: '' }, sightCam = new THREE.PerspectiveCamera();
const splitY = h => h * (parseFloat(getComputedStyle($('app')).getPropertyValue('--split')) || 60) / 100;
// Upright the hand and MP stand at the top: the fight has the strip from there down to the controls.
const strip = h => [handBox.bottom + 4, splitY(h)];
function fitSight(w, h) {
  const up = h > w, boss = room?.kind === 'boss', key = `${w},${h},${boss},${handBox.top}`;
  if (key === sight.key) return;
  sight.key = key; sight.k = 1; sight.fit = up || lowScreen();
  if (sight.fit) {
    const ahead = boss ? (up ? 15 : 10) : 9, behind = up ? (boss ? 1.5 : 3) : boss ? 4 : 3.5, [top, bottom] = up ? strip(h) : [52, h - 14];
    const y = z => (-vtmp.set(0, 0, z).project(sightCam).y * 0.5 + 0.5) * h;
    const look = k => {
      const tx = up ? 0 : 2.2, tz = up ? 2 : -3.2;
      sightCam.fov = camera.fov; sightCam.aspect = w / h; sightCam.near = 1; sightCam.far = 120; sightCam.updateProjectionMatrix();
      sightCam.position.set(tx, k * (up ? 16.5 : 13), tz + k * (up ? 10.5 : 7.5)); sightCam.lookAt(tx, 0, tz); sightCam.updateMatrixWorld();
      // Upright the width is short as well: the whole room (14 wide) should fit beside the hero.
      return y(behind) - y(-ahead) <= bottom - top && (!up || vtmp.set(7.2, 0, 0).project(sightCam).x <= 1);
    };
    let lo = 1, hi = up ? 1.8 : 2.2;
    if (!look(lo)) { for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (look(mid)) hi = mid; else lo = mid; } } else hi = lo;
    sight.k = hi; look(hi); sight.line = bottom - (y(behind) - y(0.55));
  }
  const far = (sight.k - 1) * 15; scene.fog.near = 22 + far; scene.fog.far = 46 + far;
}
const lowScreen = () => innerHeight <= 430 && innerWidth > innerHeight;
function placeView(dt) {
  const w = innerWidth, h = innerHeight, key = `${w},${h}`, fresh = key !== viewKey;
  viewKey = key;
  if (fresh || !handBox) { const r = $('handbox').getBoundingClientRect(); handBox = r.height ? r : null; }
  if (state === 'title') { camera.setViewOffset(w, h, 0, viewY = 0, w, h); return; }
  if (handBox) fitSight(w, h);
  if (state === 'room' && handBox && !pad.cur) {
    camera.updateMatrixWorld();
    const y = (x, z) => (-vtmp.set(x, 0, z).project(camera).y * 0.5 + 0.5) * h + viewY; // as if nothing had been slid
    const hero = y(P.x, P.z + 0.55) - (sight.fit ? sight.line : Math.max(handBox.top - 34, h * 0.6));
    let foe = -Infinity, top = Infinity, far = Infinity;
    for (const e of enemies) {
      if (e.dead) continue;
      if (e.def.boss && w > h) top = y(e.x, e.z) - h * 0.27;
      if (h > w && (e.def.boss || P.z - e.z < 16)) far = Math.min(far, y(e.x, e.z) - (e.def.boss ? 50 : 34) - strip(h)[0]);
      if (Math.hypot(e.x - P.x, e.z - P.z) > 11) continue;
      const foot = y(e.x, e.z + e.r), sx = (vtmp.x * 0.5 + 0.5) * w;
      foe = Math.max(foe, foot - (h > w ? splitY(h) + 40 : sx > handBox.left - 30 ? handBox.top - 24 : h - 40));
    }
    let least = 0;
    if (h > w) { const [a, b] = strip(h); least = y(P.x, -RH / 2 - 0.5) - a - (b - a) * 0.22; } // at the far wall the picture slides down, out from under the cards
    let goal = Math.max(least, Math.min(top, Math.max(hero, Math.min(foe, Math.max(least, hero) + h * 0.2))));
    // An enemy far ahead would be behind the cards: the hero may stand as low as the controls to show it, unless one is below.
    if (far < goal) goal = Math.max(far, Math.min(goal, foe), goal - Math.max(0, splitY(h) - 16 - sight.line));
    viewY = fresh ? goal : viewY + (goal - viewY) * Math.min(1, dt * 3);
  }
  $('padzone').classList.toggle('on', pad.drawing());
  camera.setViewOffset(w, h, lowScreen() ? w * 0.05 : 0, viewY, w, h);
}
// Chrome on a sideways iPhone keeps the page clear of the notch and still reports the notch's width.
function safeSides() {
  const st = document.documentElement.style, sides = ['left', 'right'];
  for (const k of sides) st.removeProperty(`--safe-${k}`);
  const p = document.createElement('div');
  p.style.cssText = 'position:absolute;visibility:hidden;padding:0 var(--safe-right) 0 var(--safe-left)';
  document.body.append(p);
  const c = getComputedStyle(p), inset = parseFloat(c.paddingLeft) + parseFloat(c.paddingRight); p.remove();
  if (inset && innerWidth > innerHeight && innerWidth + inset <= Math.max(screen.width, screen.height) + 1) for (const k of sides) st.setProperty(`--safe-${k}`, '0px');
}
function resize() {
  safeSides();
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = h > w ? 52 : 42;
  camera.updateProjectionMatrix();
  pMat.uniforms.uScale.value = (h * dpr) / (2 * Math.tan(camera.fov * Math.PI / 360));
  viewKey = '';
  for (const s of surfaces) s.resize();
  drawFrost(); drawDanger();
  $('rot').classList.toggle('hidden', !(h > w && state === 'room'));
}
addEventListener('resize', resize);
addEventListener('resize', () => { if (state === 'map' && scr.querySelector('.mapscr')) openMap(); });
resize();

// Test hook (used by automated checks; harmless for players).
window.__spellbound = { get run() { return run; }, get state() { return state; }, get enemies() { return enemies; }, P,
  get hand() { return hand && { slots: hand.slots.map(c => c && c.name), cool: hand.slots.map(c => c ? +c.cool.toFixed(2) : 0), hex: hand.slots.map(c => c ? c.hex : 0), next: hand.queue[0]?.name || null, queue: hand.queue.map(c => c.name) }; },
  castFromHand, addHex,
  killAll() { enemies.forEach(e => hurtEnemy(e, 99999)); room.waves = []; pending = []; }, enterNode, openMap, startRoom };

// boot: resume a run from before a reload, if there is one
// Roster test helpers.
Object.assign(window.__spellbound, { spawn: (type, x, z) => spawnEnemy(type, x, z), spellbook, howTo, EVENTS, SPELLS, spellCard, statLine, KEYWORDS, kwKeys, RELICS, POTIONS, RUNES, LINKS, itemCard, relicItem, potionItem, runeItem, linkItem, show, paintCards, practice, gameOver, sigilScreen, upgradeCardScreen, removeCardScreen, hurt: (e, d, c, tag) => hurtEnemy(e, d, c, 0, 0, tag), inkPad, inkMask, waves: rosterWaves, elite: rosterElite });
Object.assign(window.__spellbound, { ECARDS, poolFor, cardChoices, elementPicker, newRun, drinkPotion, gainPotion, rest, merchant, rewardScreen, event, openPeek, closePeek, cast, combos: () => [...combosFound] });
for (const [k, f] of Object.entries({ draft: () => draftSpell, previewOn: () => !!aimView, aimView: () => aimView, locked: () => P.locked, foe: () => P.foe, peekSlow: () => peekSlow })) Object.defineProperty(window.__spellbound, k, { get: f });
Object.assign(window.__spellbound, { aimPoint: (e, x, z) => aimPoint(e, x, z), seesYou, get shots() { return shots; } });
Object.defineProperty(window.__spellbound, 'lastMod', { get: () => lastMod });
Object.defineProperty(window.__spellbound, 'supers', { get: () => superCount });
Object.defineProperty(window.__spellbound, 'zones', { get: () => zones });
window.__spellbound.planFor = (n, lv = 1) => { const st = { ...stats(n, lv) }; return spellPlan(n, st, modFor(n, null), primeNow(n).pk); };
Object.assign(window.__spellbound, { crack, breakIce, gainHeat, stats });
window.__spellbound.shell = shell; window.__spellbound.testFight = testFight; window.__spellbound.testCfg = testCfg; window.__spellbound.keepCard = keepCard; window.__spellbound.castFromHand = castFromHand; window.__spellbound.hurtPlayer = hurtPlayer; window.__spellbound.testMenu = testMenu; window.__spellbound.P = P; window.__spellbound.crack = crack; window.__spellbound.rawHand = () => hand; window.__spellbound.padStrokes = () => pad.strokes.length; window.__spellbound.padDraw = () => pad.draw(); window.__spellbound.step = dt => update(dt);
Object.defineProperty(window.__spellbound, 'lesson', { get: () => lesson });
window.__spellbound.setHand = (n, i = 0) => { if (hand) { hand.slots[i] = newCard(n); run.spells[n] ||= 1; hand.ver++; } };
Object.defineProperty(window.__spellbound, 'inks', { get: () => inks.length });
Object.defineProperty(window.__spellbound, 'room', { get: () => room });
// A run saved before HP went from 60 to 16.
function shrinkOldRun(r) {
  if (!r.smallMp) { // and before max MP went from 100 to 10
    r.maxMp = 10 + Math.max(0, Math.round((r.maxMp - 100) / 7)); r.mp = clamp(Math.round(r.mp / 7), 0, r.maxMp); r.smallMp = true;
  }
  if (r.smallNums) return;
  r.maxHp = Math.max(1, Math.round(r.maxHp / 3.75)); r.hp = clamp(Math.round(r.hp / 3.75), 1, r.maxHp); r.smallNums = true;
}
const boot = data => {
  if (data?.run) { run = data.run; shrinkOldRun(run); run.runes ??= {}; run.links ??= []; run.potions ??= []; run.elements ??= ['fire', 'ice', 'lightning', 'arcane']; run.deck ||= Object.keys(run.spells).filter(s => s !== 'slash'); openMap(); }
  else titleScreen();
  requestAnimationFrame(frame);
};
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(boot); else boot(hot?.data ?? {});
}
