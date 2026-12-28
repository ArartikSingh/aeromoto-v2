// Castles: the ground plans. Pure data, no three.js, so that riding (terrain.js) and drawing (castle.js) use the very same walls.
// u: to the right, v: the way downhill, y: up from the castle's own flat hilltop. One plan is a list of parts and what they do when you ride into them.
const PI = Math.PI;
class Plan {
  constructor(o) { Object.assign(this, { parts: [], walls: [], rounds: [], decks: [], R: 128, H: 74, tall: 100 }, o); }
  add(t, o) { this.parts.push({ t, ...o }); return this; }
  // a wall from one point to another. gates: [middle along the wall, width, height, glass?]
  wall(u0, v0, u1, v1, h, o = {}) { const w = { u0, v0, u1, v1, h, y: 0, th: 4, gates: [], mer: 1, ...o }; this.add('wall', w); this.walls.push({ u0, v0, u1, v1, y: w.y, h, gates: w.gates, L: Math.hypot(u1 - u0, v1 - v0) }); return this; }
  tower(u, v, r, h, o = {}) { const w = { u, v, r, h, y: 0, roof: 'cone', rh: r * 2.6, ...o }; this.add('tower', w); this.rounds.push({ u, v, r, y: w.y, h: h - w.y }); if (w.roof === 'flat') this.decks.push({ u0: u - r * .72, u1: u + r * .72, v0: v - r * .72, v1: v + r * .72, h0: h, h1: h, p: 1, boost: 0 }); return this; }
  // something to ride on. p: how it bends upwards
  deck(u0, u1, v0, v1, h0, h1 = h0, o = {}) { const w = { u0, u1, v0, v1, h0, h1, p: 1.7, boost: h1 > h0 + 1 ? 1 : 0, thick: 0, ...o }; this.add('deck', w); this.decks.push(w); return this; }
  // four walls with openings in front and behind, and a roof
  hall(u0, u1, v0, v1, h, o = {}) {
    const m = (u1 - u0) / 2, w = { y: 0, door: [26, 24], back: [26, 25], th: 3, roof: 'gable', rh: 24, ...o }; this.add('house', { u0, u1, v0, v1, h, ...w });
    this.wall(u0, v0, u1, v0, h, { y: w.y, th: w.th, mer: w.roof === 'flat', gates: w.door ? [[m, ...w.door]] : [], inner: 1, kind: w.kind, c: w.c }).wall(u0, v1, u1, v1, h, { y: w.y, th: w.th, mer: w.roof === 'flat', gates: w.back ? [[m, ...w.back, 1]] : [], inner: 1, kind: w.kind, c: w.c });
    for (const u of [u0, u1]) this.wall(u, v0, u, v1, h, { y: w.y, th: w.th, mer: w.roof === 'flat', inner: 1, win: 1, kind: w.kind, c: w.c }); if (w.roof === 'flat') this.decks.push({ u0, u1, v0, v1, h0: w.y + h, h1: w.y + h, p: 1, boost: 0 }); return this;
  }
  ring(pts, h, o = {}, gates = {}) { this.pts = pts; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); this.wall(a[0], a[1], b[0], b[1], h, { ...o, gates: (gates[i] || []).map(g => [L / 2 + g[0], ...g.slice(1)]) }); } return this; }
}
const both = f => { f(-1); f(1); };

// white walls, a forest of slender towers under blue-green cones
const fairy = () => {
  const P = new Plan({ id: 'fairy', stone: [.62, .60, .60], roof: [.018, .16, .25], cloth: [.62, .03, .16], H: 88, tall: 168 }), ring = [[-66, -104], [66, -104], [106, 0], [66, 106], [-66, 106], [-106, 0]];
  P.ring(ring, 19, {}, { 0: [[0, 26, 23]], 3: [[0, 44, 26]] }); both(s => P.tower(s * 20, -104, 8.5, 48, { rh: 25 })); ring.forEach(([u, v], i) => P.tower(u, v, i % 3 === 2 ? 13 : 10, i % 3 === 2 ? 40 : 34, { rh: 27 }));
  P.hall(-23, 23, -8, 70, 33, { rh: 27 }).deck(-11, 11, 28, 70, 0, 12); both(s => { P.tower(s * 34, 6, 10, 76, { rh: 40 }).tower(s * 31, 62, 8, 98, { rh: 46 }).tower(s * 45, 34, 6, 55, { rh: 26 }).tower(s * 22, 24, 4.5, 74, { y: 42, rh: 24 }); P.deck(s * 66 - 8, s * 66 + 8, -62, -14, 0, 15); });
  P.tower(0, 20, 9.5, 112, { y: 55, rh: 54 }).add('bridge', { u0: -31, v0: 62, u1: 31, v1: 62, y: 66 }); return P;
};
// honey-coloured and heavy: drum towers, thick walls you can ride on top of
const fort = () => {
  const P = new Plan({ id: 'fort', stone: [.66, .39, .17], roof: [.42, .085, .030], cloth: [.05, .10, .42], H: 72, tall: 92, R: 132 }), a = 94;
  P.ring([[-a, -a], [a, -a], [a, a], [-a, a]], 23, { th: 9 }, { 0: [[0, 28, 21]], 2: [[0, 46, 23]] }); for (const [s, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.tower(s * a, w * a, 19, 42, { roof: 'flat' });
  both(s => { P.tower(s * 23, -a, 11, 40, { roof: 'flat' }); P.deck(s * 78 - 8, s * 78 + 8, -66, -6, 0, 23, { p: 1.4 }).deck(s * 82 - 12, s * 82 + 12, -6, 58, 23, 23, { boost: 0, thick: 3 }).deck(s * 82 - 12, s * 82 + 12, 58, 92, 23, 34, { thick: 3 }); });
  P.hall(-31, 31, -12, 62, 54, { roof: 'flat', door: [28, 25], back: [28, 26], th: 5 }).deck(-12, 12, 22, 62, 0, 12); for (const s of [-1, 1]) for (const v of [-12, 62]) P.tower(s * 31, v, 8, 70, { rh: 15, wide: 1 }); P.tower(0, 26, 11, 82, { y: 54, rh: 18, wide: 1 }); return P;
};
// what is left of one: a row of pointed arches without a roof, broken walls, half a tower, a bridge with a gap to jump
const ruin = () => {
  const P = new Plan({ id: 'ruin', stone: [.30, .315, .27], roof: [.10, .12, .10], cloth: [.36, .30, .12], broken: 1, H: 66, tall: 84 }), ring = [[-88, -92], [88, -92], [98, 40], [40, 108], [-60, 104], [-102, 10]];
  P.ring(ring, 17, { jag: 1 }, { 0: [[0, 30, 40]], 3: [[-10, 50, 40]] }); for (let i = 0; i < 6; i++) P.add('arch', { v: -72 + i * 30, w: 30, h: 37 + 5 * Math.sin(i * 2.1), half: i === 2 ? 1 : i === 4 ? -1 : 0 }); both(s => { for (let i = 0; i < 6; i++) P.rounds.push({ u: s * 18.5, v: -72 + i * 30, r: 2.6, y: 0, h: 26 }); });
  P.tower(-62, 58, 17, 68, { roof: 'broken' }).tower(88, -92, 12, 36, { roof: 'broken' }).tower(-88, -92, 12, 24, { roof: 'broken' }).tower(98, 40, 13, 47, { roof: 'broken' });
  P.deck(46, 64, -70, 0, 0, 25, { p: 1.35, thick: 3 }).deck(46, 64, 0, 14, 25, 25, { thick: 3, boost: 1 }).deck(46, 64, 62, 112, 20, 28, { thick: 3 }).deck(-12, 12, 92, 126, 0, 10); for (const v of [-34, -6, 10, 66, 88, 108]) P.add('pier', { u: 55, v, w: 15, d: 5, h: v < -20 ? 9 : v < 0 ? 20 : 24 }); return P;
};
// pale blue and pointed like a crown of ice, with crystals breaking out of the hill
const ice = () => {
  const P = new Plan({ id: 'ice', stone: [.36, .47, .66], roof: [.11, .15, .40], cloth: [.42, .75, .92], snow: 1, H: 96, tall: 176 }), ring = [[-58, -108], [58, -108], [100, -36], [82, 78], [0, 114], [-82, 78], [-100, -36]];
  P.ring(ring, 18, { point: 1 }, { 0: [[0, 26, 25]], 3: [[0, 50, 26]], 4: [[0, 50, 26]] }); ring.forEach(([u, v], i) => i !== 4 && P.tower(u, v, 9, 42 + 8 * (i % 3), { roof: 'spike', rh: 42 })); both(s => P.tower(s * 20, -108, 7, 52, { roof: 'spike', rh: 48 }));
  P.hall(-20, 20, -34, 66, 42, { rh: 40, door: [25, 32], back: [26, 32] }).deck(-11, 11, 22, 66, 0, 13); both(s => { for (let i = 0; i < 5; i++) P.add('buttress', { u: s * 20, v: -24 + i * 20, s, h: 34 }); P.tower(s * 25, -34, 7.5, 92, { roof: 'spike', rh: 58 }).tower(s * 26, 66, 6, 72, { roof: 'spike', rh: 44 }); P.deck(s * 58 - 8, s * 58 + 8, -52, -2, 0, 16); });
  P.tower(0, 16, 10, 100, { y: 72, roof: 'spike', rh: 76 }); for (let i = 0; i < 13; i++) { const a = i * 2.39996 + .5, r = 104 + 14 * (i % 3); P.add('crystal', { u: Math.cos(a) * r, v: Math.sin(a) * r, h: 15 + 22 * ((i * 7 % 5) / 4), r: 3.4 + (i % 4), lean: a }); } return P;
};
// out in the sand: a golden palace of domes with turquoise tiles
const sun = () => {
  const P = new Plan({ id: 'sun', stone: [.86, .52, .20], roof: [.012, .27, .30], cloth: [.62, .10, .05], H: 64, tall: 104, R: 132 }), a = 92;
  P.ring([[-a, -a], [a, -a], [a, a], [-a, a]], 18, { th: 6, point: 2 }, { 0: [[0, 32, 25]], 2: [[0, 54, 26]] }); for (const [s, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.tower(s * a, w * a, 8, 74, { roof: 'dome', rh: 15, bands: 1 });
  P.wall(-26, -a - 2, 26, -a - 2, 38, { th: 8, point: 2, gates: [[26, 30, 27]] }); both(s => { P.tower(s * 28, -a - 2, 6, 44, { roof: 'dome', rh: 10 }).tower(s * 58, 34, 19, 26, { roof: 'dome', rh: 23 }).tower(s * 40, 74, 7, 58, { roof: 'dome', rh: 13, bands: 1 }).tower(s * 40, -6, 7, 58, { roof: 'dome', rh: 13, bands: 1 }); P.deck(s * 62 - 8, s * 62 + 8, -70, -20, 0, 15).add('pool', { u: s * 24, v: -50, w: 11, d: 46 }); });
  P.hall(-36, 36, -6, 74, 38, { roof: 'flat', door: [30, 28], back: [30, 29], th: 5, point: 2 }).deck(-13, 13, 32, 74, 0, 12).tower(0, 34, 27, 50, { y: 38, roof: 'dome', rh: 48 }); return P;
};
// white walls on a great stone foot, one curved roof above the other
const east = () => {
  const P = new Plan({ id: 'east', stone: [.27, .26, .26], roof: [.034, .055, .085], cloth: [.60, .05, .04], H: 80, tall: 112 }), a = 90;
  P.ring([[-a, -96], [a, -96], [a, 98], [-a, 98]], 10, { th: 3, plaster: 1, mer: 0, cap: 1 }, { 0: [[0, 30, 40]], 2: [[0, 60, 40]] }); P.add('gateroof', { u: 0, v: -96, w: 22, d: 9, y: 21, rise: 11 }); both(s => { P.rounds.push({ u: s * 16, v: -96, r: 2, y: 0, h: 21 }); P.add('post', { u: s * 16, v: -96, r: 2, h: 23 }); });
  P.add('foot', { u0: -52, u1: 52, v0: -18, v1: 78, h: 14 }).deck(-16, 16, -74, -18, 0, 14, { p: 1.25 }).deck(-52, 52, -18, 78, 14, 14, { boost: 0, plain: 1 }).deck(-12, 12, 38, 78, 14, 26);
  const T4 = [[31, 33, 14, 21], [25, 27, 42, 16], [19, 21, 63, 14], [13, 15, 82, 12]]; T4.forEach(([w, d, y, h], i) => { P.add('tier', { u: 0, v: 28, w, d, y, h, rise: 8 - i * .6, over: 8 - i, top: i === 3, open: i === 0 }); P.walls.push({ u0: -w, v0: 28 - d, u1: w, v1: 28 - d, y, h, gates: i ? [] : [[w, 26, 19]], L: 2 * w }, { u0: -w, v0: 28 + d, u1: w, v1: 28 + d, y, h, gates: i ? [] : [[w, 26, 40]], L: 2 * w }, { u0: -w, v0: 28 - d, u1: -w, v1: 28 + d, y, h, gates: [], L: 2 * d }, { u0: w, v0: 28 - d, u1: w, v1: 28 + d, y, h, gates: [], L: 2 * d }); });
  for (const [u, v] of [[-a, -96], [a, -96], [a, 98], [-a, 98]]) for (const [i, w] of [[0, 11], [1, 8]]) P.add('tier', { u, v, w, d: w, y: i ? 25 : 0, h: i ? 9 : 19, rise: 6, over: 5, top: i === 1 }); both(s => P.deck(s * 68 - 7, s * 68 + 7, -58, -14, 0, 14)); P.add('cherry', { u: -66, v: 52, s: 1.5 }).add('cherry', { u: 64, v: 30, s: 1.25 }).add('cherry', { u: 38, v: -62, s: 1.1 }).add('cherry', { u: -40, v: -70, s: 1.2 }); return P;
};
export const PLANS = [fairy(), fort(), ruin(), ice(), sun(), east()], byId = Object.fromEntries(PLANS.map((p, i) => [p.id, i]));
// a place in the world seen from the castle, and back
export const inCastle = (c, x, z, o) => { const dx = x - c.x, dz = z - c.z; o.u = dx * c.c - dz * c.s; o.v = -dx * c.s - dz * c.c; return o; };
export const outCastle = (c, u, v) => ({ x: c.x + u * c.c - v * c.s, z: c.z - u * c.s - v * c.c });
// inside the outer wall?
export function yard(c, u, v) { const P = PLANS[c.k].pts; let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > v !== P[j][1] > v && u < (P[j][0] - P[i][0]) * (v - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; }
const q = { u: 0, v: 0 };
// the highest thing to stand on that is not above y, or nothing. pad: whether it throws you
export const top = { pad: 0 };
export function castleTop(c, x, z, y) {
  inCastle(c, x, z, q); let best = -1e9; top.pad = 0; for (const d of PLANS[c.k].decks) { if (q.u < d.u0 || q.u > d.u1 || q.v < d.v0 || q.v > d.v1) continue; const t = (q.v - d.v0) / (d.v1 - d.v0), h = c.y + d.h0 + (d.h1 - d.h0) * (d.p === 1 ? t : t ** d.p); if (h > y + 1.8 && h - y > 1.8 + (d.h1 - d.h0) * .05 || h <= best) continue; best = h; top.pad = d.boost; } return best;
}
// what lies between two places: walls (stone or a gate) and round towers. Calls back with (kind, u, v, y)
const a = { u: 0, v: 0 }, b = { u: 0, v: 0 };
export function castleHit(c, p, o, f) {
  inCastle(c, o.x, o.z, a); inCastle(c, p.x, p.z, b); const P = PLANS[c.k], y0 = o.y - c.y, y1 = p.y - c.y; if (Math.hypot(b.u, b.v) > P.R + 40) return;
  for (const w of P.walls) { const ex = w.u1 - w.u0, ey = w.v1 - w.v0, nx = -ey / w.L, ny = ex / w.L, da = (a.u - w.u0) * nx + (a.v - w.v0) * ny, db = (b.u - w.u0) * nx + (b.v - w.v0) * ny; if (da * db > 0 || da === db) continue; const t = da / (da - db), u = a.u + (b.u - a.u) * t, v = a.v + (b.v - a.v) * t, s = ((u - w.u0) * ex + (v - w.v0) * ey) / w.L, y = y0 + (y1 - y0) * t; if (s < 0 || s > w.L || y < w.y - 1 || y > w.y + w.h) continue; const g = w.gates.find(g => Math.abs(s - g[0]) < g[1] / 2 && y - w.y < g[2]); f(g ? g[3] ? 'glass' : 'gate' : 'wall', u, v, y + c.y); }
  for (const r of P.rounds) { const A = Math.hypot(a.u - r.u, a.v - r.v) < r.r, B = Math.hypot(b.u - r.u, b.v - r.v) < r.r; if (A !== B && y1 > r.y - 1 && y1 < r.y + r.h) f('wall', b.u, b.v, p.y); }
}
// the same walls for somebody on foot: p is moved out of them. Open gates let him through
export function castlePush(c, p, r, tall) {
  inCastle(c, p.x, p.z, a); const P = PLANS[c.k]; if (Math.hypot(a.u, a.v) > P.R + 30) return false; const y = p.y - c.y; let u = a.u, v = a.v, hit = false;
  for (const w of P.walls) { if (y > w.y + w.h - .4 || y + tall < w.y + .2) continue; const ex = (w.u1 - w.u0) / w.L, ey = (w.v1 - w.v0) / w.L, s = (u - w.u0) * ex + (v - w.v0) * ey, d = -(u - w.u0) * ey + (v - w.v0) * ex, m = r + .75; if (Math.abs(d) >= m || s < -m || s > w.L + m || w.gates.some(g => Math.abs(s - g[0]) < g[1] / 2 - .3 && y - w.y < g[2])) continue; const k = (m - Math.abs(d)) * (d < 0 ? -1 : 1); u -= ey * k; v += ex * k; hit = true; }
  for (const o of P.rounds) { if (y > o.y + o.h - .4 || y + tall < o.y) continue; const du = u - o.u, dv = v - o.v, d = Math.hypot(du, dv), m = o.r + r; if (d >= m || d < .01) continue; u = o.u + du / d * m; v = o.v + dv / d * m; hit = true; }
  if (hit) { const w = outCastle(c, u, v); p.x = w.x; p.z = w.z; } return hit;
}
const PRE = ['Raven', 'Golden', 'Thorn', 'Silver', 'Storm', 'Briar', 'Lark', 'Ember', 'Frost', 'Hollow', 'Sun', 'Wolf', 'Star', 'Iron', 'Willow', 'Fal'], SUF = ['mere', 'crest', 'wick', 'hallow', 'crown', 'spire', 'watch', 'mantle', 'gard', 'moor', 'reach', 'hold'];
export const castleName = (a, b) => PRE[a * PRE.length | 0] + SUF[b * SUF.length | 0];
