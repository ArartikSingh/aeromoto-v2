// The places of the green world where you get off and walk: villages, overgrown blocks of an earlier world, lands without colour.
// Pure data, no three.js: riding, walking, fighting (terrain.js, wilds.js) and drawing (places.js) use the very same plans.
// u: to the right, v: the way the place looks (its yaw), y: up from its own flat ground. a: which way a thing faces, 0 = towards +v, turning towards +u.
const PI = Math.PI, TAU = PI * 2;
const dice = s => () => { s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5 | 0; let t = Math.imul(s ^ (s >>> 13), 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
// a rectangle that is turned: how far a point lies outside of it (below zero: inside)
export const outBox = (b, u, v, o = null) => { const c = Math.cos(b.a), s = Math.sin(b.a), x = u - b.u, y = v - b.v, p = x * c - y * s, q = x * s + y * c, e = Math.abs(p) - b.w / 2, f = Math.abs(q) - b.d / 2; if (o) { o.p = p; o.q = q; o.e = e; o.f = f; o.c = c; o.s = s; } return e > 0 && f > 0 ? Math.hypot(e, f) : Math.max(e, f); };
const near = (L, u, v) => { let d = 1e9; for (let i = 0; i < L.pts.length - 1; i++) { const [a, b] = L.pts[i], [c, e] = L.pts[i + 1], x = c - a, y = e - b, t = Math.max(0, Math.min(1, ((u - a) * x + (v - b) * y) / (x * x + y * y))); d = Math.min(d, Math.hypot(u - a - x * t, v - b - y * t)); } return d - L.w / 2; };

class Plan {
  constructor(o) { Object.assign(this, { streets: [], squares: [], things: [], solid: [], decks: [], nests: [], folk: [], hordes: [], R: 120, seed: 1 }, o); this.r = dice(this.seed); }
  street(w, ...pts) { this.streets.push({ w, pts }); return this; }
  square(u, v, r) { this.squares.push({ u, v, r }); return this; }
  // anything that is drawn. solid: it is in your way (a box w by d, or round when it only has r), up to the height h
  put(t, u, v, o = {}) { const q = { t, u, v, a: 0, s: this.r(), ...o }; this.things.push(q); if (q.r || q.w) { if (!q.soft) this.solid.push({ u, v, a: q.a, w: q.w || 0, d: q.d || 0, r: q.r || 0, y0: q.y || 0, y1: (q.y || 0) + (q.h || 3), of: q }); } return q; }
  // something to ride up. it rises along its own a from h0 to h1
  ramp(u, v, a, w, d, h0, h1, o = {}) { const q = { t: 'ramp', u, v, a, w, d, h0, h1, p: 1.5, boost: h1 > h0 + 1 ? 1 : 0, s: this.r(), ...o }; this.things.push(q); this.decks.push(q); return this; }
  way(u, v) { let d = 1e9; for (const L of this.streets) d = Math.min(d, near(L, u, v)); for (const q of this.squares) d = Math.min(d, Math.hypot(u - q.u, v - q.v) - q.r); return d; }          // metres to the nearest street or square, below zero on it
  free(b, gap) { const c = Math.cos(b.a), s = Math.sin(b.a), L = Math.hypot(b.w, b.d) / 2; for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const p = i * b.w / 2, q = j * b.d / 2, u = b.u + p * c + q * s, v = b.v - p * s + q * c; if (this.way(u, v) < gap || Math.hypot(u, v) > this.R - 4) return false; } for (const o of this.solid) { if (Math.hypot(o.u - b.u, o.v - b.v) > L + (o.r || Math.hypot(o.w, o.d) / 2) + 3) continue; if (o.r) { if (outBox(b, o.u, o.v) < o.r + 2) return false; } else for (const [A, B] of [[o, b], [b, o]]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const cc = Math.cos(B.a), ss = Math.sin(B.a), p = i * B.w / 4, q = j * B.d / 4; if (outBox(A, B.u + p * cc + q * ss, B.v - p * ss + q * cc) < 1.6) return false; } } return true; }
  // houses on both sides of every street, their doors towards it
  line(kinds, from = 0) {
    const r = this.r; for (const L of this.streets.slice(from)) for (let i = 0; i < L.pts.length - 1; i++) { const [a, b] = L.pts[i], [c, e] = L.pts[i + 1], n = Math.hypot(c - a, e - b), x = (c - a) / n, y = (e - b) / n;
      for (const side of [-1, 1]) for (let t = 5; t < n - 3;) { const k = kinds[r() * kinds.length | 0], w = k.w[0] + (k.w[1] - k.w[0]) * r(), d = k.d[0] + (k.d[1] - k.d[0]) * r(), h = k.h[0] + (k.h[1] - k.h[0]) * r(), off = L.w / 2 + 1.7 + r() * 2.6 + d / 2, U = a + x * t + y * side * off, V = b + y * t - x * side * off, face = Math.atan2(-y * side, x * side) + (r() - .5) * .16, B = { u: U, v: V, a: face, w, d }; if (this.free(B, .9)) { this.put(k.t, U, V, { a: face, w, d, h }); t += w + 1.8 + r() * 5; } else t += 3; } } return this;
  }
  // small things scattered beside the streets
  litter(list, n, lo, hi) { const r = this.r; for (let i = 0, k = 0; i < n && k < n * 30; k++) { const q = r() * TAU, d = Math.sqrt(r()) * (this.R - 8), u = Math.sin(q) * d, v = Math.cos(q) * d, w = this.way(u, v); if (w < lo || w > hi) continue; const [t, o] = list[r() * list.length | 0], b = { u, v, a: r() * TAU, w: o.w || (o.r || .5) * 2, d: o.d || (o.r || .5) * 2 }; if (!this.free(b, lo)) continue; this.put(t, u, v, { a: b.a, ...o }); i++; } return this; }
  // where the dead stand about, and where the people come back to. n: how many
  horde(u, v, r, n) { this.hordes.push({ u, v, r, n }); return this; }
  // the nearest place to (u, v) where nothing stands
  room(u, v, r) { for (let i = 0; i < 400; i++) { const a = i * 2.39996, d = .45 * Math.sqrt(i) * 1.6, x = u + Math.sin(a) * d, y = v + Math.cos(a) * d; if (this.solid.every(o => o.r ? Math.hypot(o.u - x, o.v - y) > o.r + r : outBox(o, x, y) > r)) return [x, y]; } return [u, v]; }
  nest(u, v) { [u, v] = this.room(u, v, 3); this.nests.push({ u, v }); this.solid.push({ u, v, a: 0, w: 0, d: 0, r: 1.7, y0: 0, y1: 4, nest: this.nests.length - 1 }); return this; }
  man(role, u, v, a) { [u, v] = this.room(u, v, .8); this.folk.push({ role, u, v, a }); return this; }
}
const HOME = { t: 'cottage', w: [7.5, 10.5], d: [7, 9], h: [3.4, 4.4] }, TALL = { t: 'townhouse', w: [6.5, 9], d: [8, 10.5], h: [7.2, 10.5] }, LONG = { t: 'longhouse', w: [12, 16], d: [7.5, 9.5], h: [3.8, 5.2] };
const YARD = [['barrel', { r: .5, h: 1.2 }], ['crate', { w: 1.2, d: 1.2, h: 1.2 }], ['cart', { w: 2, d: 3.6, h: 1.7 }], ['haystack', { r: 1.7, h: 2.6 }], ['woodpile', { w: 3, d: 1.1, h: 1.4 }], ['bench', { w: 2, d: .7, h: .9 }], ['pumpkins', { r: .9, h: .8 }], ['laundry', { w: 5, d: .4, h: 2.4, soft: 1 }], ['beds', { w: 4, d: 2.4, h: .4, soft: 1 }]];
const GREEN = [['tree', { r: .55, h: 8 }], ['tree', { r: .55, h: 10 }], ['bush', { r: 1.1, h: 1.6, soft: 1 }], ['fence', { w: 6, d: .3, h: 1.2 }], ['hive', { r: .5, h: 1.5 }], ['beds', { w: 5, d: 3, h: .4, soft: 1 }]];
const lamps = (P, L, step) => { for (let i = 0; i < L.pts.length - 1; i++) { const [a, b] = L.pts[i], [c, e] = L.pts[i + 1], n = Math.hypot(c - a, e - b), x = (c - a) / n, y = (e - b) / n; for (let t = step * .5, k = 0; t < n; t += step, k++) { const s = k & 1 ? 1 : -1, u = a + x * t + y * s * (L.w / 2 + .4), v = b + y * t - x * s * (L.w / 2 + .4); if (P.solid.every(o => o.r ? Math.hypot(o.u - u, o.v - v) > o.r + 1 : outBox(o, u, v) > .7)) P.put('lamp', u, v, { r: .16, h: 3.4, a: Math.atan2(-y * s, x * s) }); } } };

// 1: a long market street, a round square with a well under a great tree, a bell tower at the far end
const market = () => {
  const P = new Plan({ id: 'market', kind: 'village', style: 0, R: 122, seed: 11 }).street(11, [0, -120], [0, 120]).street(6.5, [-96, -22], [-40, -6], [0, 0]).street(6.5, [0, 0], [46, 10], [98, 34]).street(5.5, [0, 62], [-44, 74], [-78, 58]).street(5.5, [0, -58], [40, -72], [74, -62]).square(0, 0, 25);
  P.put('greattree', -13, 9, { r: 1.7, h: 22 }); P.put('well', 9, -8, { r: 1.8, h: 4 }); P.put('belltower', 24, 88, { w: 11, d: 11, h: 38, a: -PI / 2 }); P.put('inn', -29, -29, { w: 19, d: 12, h: 9.5, a: PI / 4 }); P.put('smithy', 30, -30, { w: 13, d: 10, h: 5, a: -PI / 4 }); P.put('mill', -72, 22, { r: 5.6, h: 21, a: .5 });
  for (const v of [-116, 116]) for (const s of [-1, 1]) P.put('gatepost', s * 8.4, v, { r: 1.5, h: 9 }); P.put('gatebeam', 0, -116, { a: 0, w: 17, d: 1.6, y: 8, h: 2.6 }); P.put('gatebeam', 0, 116, { a: PI, w: 17, d: 1.6, y: 8, h: 2.6 });
  for (let i = 0; i < 7; i++) { const a = .35 + i * .8976; if (Math.abs(Math.sin(a)) < .42) continue; P.put('stall', Math.sin(a) * 19.5, Math.cos(a) * 19.5, { w: 4, d: 2.4, h: 2.7, a: a + PI }); }
  P.line([HOME, HOME, TALL, LONG]).litter(YARD, 46, 1.2, 9).litter(GREEN, 42, 5, 60); for (const L of P.streets) lamps(P, L, 24); P.ramp(0, -86, 0, 6, 11, 0, 3.4);
  P.nest(-8, -16).nest(-58, -4).nest(6, 74); P.horde(0, 0, 20, 14).horde(0, 60, 14, 9).horde(-58, -9, 14, 8).horde(50, 14, 14, 8).horde(0, -62, 14, 8); P.man('elder', 4, -12, PI).man('smith', 24, -23, -2.4).man('baker', -20, -20, .8).man('child', 5, 8, 2).man('girl', -4, 15, 1).man('farmer', -38, -4, .4).man('guard', 7, -104, PI).man('woman', 40, 11, -1.2).man('man', -2, 52, 3).man('woman', 9, 30, 2.6).man('man', -9, -42, 1.4).man('child', -6, -36, -1.6); return P;
};
// 2: houses in rings round a pond, with a chapel, little bridges and orchards
const pond = () => {
  const P = new Plan({ id: 'pond', kind: 'village', style: 1, R: 112, seed: 29 }), ring = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.sin(a) * r, Math.cos(a) * r]; });
  P.street(7, ...ring(34, 0, TAU, 20)).street(9, [0, -110], [0, -34]).street(9, [0, 34], [0, 110]).street(5.5, [34, 0], [72, -8], [104, 6]).street(5.5, [-34, 0], [-70, 10], [-104, -4]).street(5, ...ring(76, .35, 1.35, 7)).street(5, ...ring(76, 3.5, 4.5, 7));
  P.put('pond', 0, 0, { r: 24, h: .5 }); P.put('chapel', -44, 50, { w: 12, d: 22, h: 9, a: 2.44 }); P.put('inn', 46, -46, { w: 17, d: 11, h: 8.5, a: -.785 }); P.put('mill', 66, 34, { r: 5.2, h: 19, a: -1.2 }); P.put('greattree', -27, -22, { r: 1.5, h: 18 });
  for (const v of [-107, 107]) for (const s of [-1, 1]) P.put('gatepost', s * 7, v, { r: 1.2, h: 7 }); P.put('gatebeam', 0, -107, { a: 0, w: 14, d: 1.4, y: 6.2, h: 2.2 }); P.put('gatebeam', 0, 107, { a: PI, w: 14, d: 1.4, y: 6.2, h: 2.2 });
  for (const a of [.55, 2.2, 4, 5.4]) P.put('stall', Math.sin(a) * 28, Math.cos(a) * 28, { w: 4, d: 2.4, h: 2.7, a: a + PI }); P.line([HOME, HOME, HOME, LONG, TALL]).litter(YARD, 34, 1.2, 9).litter(GREEN, 48, 4, 60); for (const L of P.streets.slice(0, 5)) lamps(P, L, 22); P.ramp(0, -78, 0, 5.5, 10, 0, 3);
  P.nest(-20, -38).nest(38, 6).nest(-8, 42); P.horde(0, -34, 14, 9).horde(34, 4, 13, 9).horde(-34, 6, 13, 8).horde(2, 40, 14, 9).horde(0, -76, 13, 7); P.man('elder', 5, -40, PI).man('priest', -34, 39, 2.4).man('baker', 38, -37, -.8).man('child', -3, -31, 0).man('farmer', -56, 11, .3).man('guard', 6, -98, PI).man('woman', 31, 15, -1.4).man('man', -28, 24, 2).man('girl', 6, 32, 3).man('woman', 0, 62, 3).man('man', 60, -4, 1.5); return P;
};
// 3: a village on stilts and terraces of stone, narrow lanes, towers with flags
const stone = () => {
  const P = new Plan({ id: 'stone', kind: 'village', style: 2, R: 118, seed: 53 }).street(10, [0, -116], [-6, -60], [8, -20], [0, 30], [0, 116]).street(6, [8, -20], [52, -34], [100, -26]).street(6, [0, 30], [-48, 34], [-102, 14]).street(5, [52, -34], [60, 14], [40, 58], [0, 74]).street(5, [-48, 34], [-52, -20], [-6, -60]).square(4, 6, 22).square(-48, 34, 9);
  P.put('statue', 4, 8, { r: 2.2, h: 8.5 }); P.put('keep', 32, 20, { w: 15, d: 15, h: 26, a: -1.9 }); P.put('chapel', -27, 62, { w: 11, d: 20, h: 9, a: 1.9 }); P.put('inn', -29, -2, { w: 17, d: 11, h: 9, a: 1.57 }); P.put('smithy', 30, -14, { w: 12, d: 9, h: 5, a: -1.2 });
  for (const [u, v] of [[-9, -113], [9, -113], [-9, 113], [9, 113], [98, -34], [98, -18], [-99, 6], [-101, 22]]) P.put('watchtower', u, v, { r: 2.1, h: 13 }); for (const a of [.2, 1.25, 2.5, 3.6, 5.2]) P.put('stall', 4 + Math.sin(a) * 16.5, 6 + Math.cos(a) * 16.5, { w: 4, d: 2.4, h: 2.7, a: a + PI });
  P.line([TALL, TALL, HOME, LONG]).litter(YARD, 42, 1.2, 9).litter(GREEN, 34, 4, 60); for (const L of P.streets) lamps(P, L, 23); P.ramp(-3, -86, -.1, 6, 11, 0, 3.4);
  P.nest(14, -6).nest(-46, 26).nest(48, 34); P.horde(4, 4, 18, 14).horde(-4, -56, 13, 9).horde(-50, 30, 13, 8).horde(54, -30, 13, 8).horde(2, 74, 14, 9); P.man('elder', -6, -4, PI * .8).man('smith', 22, -9, -1.6).man('guard', 5, -102, PI).man('guard', -5, -102, PI).man('priest', -19, 54, 2).man('child', 0, 18, 1).man('girl', 9, 20, -2).man('baker', -18, -1, 1.6).man('woman', 46, -30, -.6).man('man', -44, 29, 1.2).man('farmer', 2, 60, 3).man('woman', -5, -48, .2); return P;
};
// 4: a small one, eight roofs round a green
const hamlet = () => {
  const P = new Plan({ id: 'hamlet', kind: 'village', style: 0, R: 72, seed: 71 }).street(7.5, [0, -70], [4, -24], [0, 0], [-4, 26], [0, 70]).street(5, [0, 0], [34, 10], [62, 4]).square(0, 0, 15); P.put('well', 5, 5, { r: 1.7, h: 4 }); P.put('greattree', -20, 6, { r: 1.4, h: 16 }); P.put('mill', 34, 30, { r: 5, h: 18, a: -2 }); P.put('longhouse', -26, -20, { w: 18, d: 9, h: 5, a: .9 });
  P.line([HOME, HOME, LONG]).litter(YARD, 22, 1.2, 9).litter(GREEN, 26, 4, 60); for (const L of P.streets) lamps(P, L, 24); P.nest(-7, -9).nest(6, 34); P.horde(0, 0, 13, 9).horde(-2, 30, 12, 7).horde(2, -38, 12, 7); P.man('elder', -3, -9, PI).man('farmer', 12, 9, -2).man('woman', -8, 12, 2).man('child', 3, 12, 3).man('man', 3, -34, 0).man('girl', 9, -4, -1.4); return P;
};

// what an earlier world left behind: towers of stacked concrete blocks, swallowed by moss, roots and hanging green
const blocks = () => {
  const P = new Plan({ id: 'blocks', kind: 'ruin', style: 0, R: 150, seed: 97 }), r = P.r; P.stream = [[-150, -44], [-96, -60], [-52, -46], [-18, -62], [14, -48], [40, -70], [84, -84], [140, -70]]; P.street(8, [0, -148], [4, -100], [0, -52], [0, 0], [6, 52], [0, 148]).square(0, 0, 24);
  const pile = (u, v, w, n, top) => { let y = -3; for (let i = 0; i < n; i++) { const k = 1 - .42 * i / n, W = w * k * (.82 + .3 * r()), D = w * k * (.82 + .3 * r()), h = 9 + 8 * r(), j = i ? w * .16 : 0, q = P.put('block', u + (r() - .5) * j * 2, v + (r() - .5) * j * 2, { w: W, d: D, y, h, a: (r() - .5) * (i ? .5 : .16), lv: i, n, pile: top }); P.decks.push({ ...q, h0: y + h, h1: y + h, p: 1, boost: 0 }); y += h; } };
  pile(-46, 34, 38, 10, 1); pile(48, 28, 34, 8, 1); pile(-54, -8, 28, 5, 0); pile(52, -18, 26, 4, 0); pile(26, 74, 32, 7, 1); pile(-28, 86, 26, 5, 0); pile(-92, 60, 30, 6, 1); pile(96, 58, 28, 6, 1); pile(-96, -6, 22, 3, 0); pile(92, -8, 22, 3, 0); pile(70, 104, 24, 4, 0); pile(-74, 112, 24, 4, 0);
  P.put('bridge', 0, 38, { w: 72, d: 7, y: 26, h: 3, a: -.09 }); P.put('altar', 0, 6, { r: 1.2, h: 1.05 }); P.put('orangetree', 13, -20, { r: .8, h: 12 }); for (let i = 0; i < 9; i++) { const a = i * 2.4 + .6, d = 66 + 60 * r(), u = Math.sin(a) * d, v = -Math.abs(Math.cos(a) * d); if (P.free({ u, v, a: 0, w: 5, d: 5 }, 2)) P.put('fallen', u, v, { w: 5 + 6 * r(), d: 4 + 4 * r(), h: 2 + 3 * r(), a: r() * TAU }); }
  for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 30 + 112 * r(), u = Math.sin(a) * d, v = Math.cos(a) * d; if (P.free({ u, v, a: 0, w: 3, d: 3 }, 1.5)) P.put(i % 3 ? 'jungletree' : 'arch', u, v, { r: i % 3 ? .7 : 1.6, h: i % 3 ? 9 + 8 * r() : 7, a: r() * TAU }); } for (let i = 0; i < 16; i++) { const k = P.stream[i % 8], u = k[0] + (r() - .5) * 26, v = k[1] + (r() - .5) * 20; P.put('rock', u, v, { r: 1 + 1.6 * r(), h: 1 + 1.4 * r(), soft: 1 }); }
  P.ramp(-19, 10, -.6, 7, 20, 0, 8.5).ramp(24, -34, .7, 7, 18, 0, 6.5); P.nest(-16, -12).nest(16, 22); P.horde(0, 0, 22, 14).horde(4, 54, 16, 9).horde(0, -78, 16, 9).horde(-20, 60, 12, 6); P.relic = { u: 0, v: 6, y: 1.3 }; return P;
};
const halls = () => {
  const P = new Plan({ id: 'halls', kind: 'ruin', style: 1, R: 138, seed: 131 }), r = P.r; P.stream = [[138, 30], [80, 22], [40, 38], [12, 22], [-20, 40], [-70, 30], [-138, 52]]; P.street(8, [0, -136], [0, -40], [0, 60]).square(0, 66, 26);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const v = -96 + i * 25, n = i === 2 && s > 0 || i === 4 && s < 0 ? 1 : 3 + (r() * 4 | 0); let y = -3; for (let k = 0; k < n; k++) { const W = (20 - k * 1.5) * (.85 + .25 * r()), D = (19 - k * 1.2) * (.85 + .25 * r()), h = 9 + 5 * r(), q = P.put('block', s * (26 + 5 * r()) + (r() - .5) * k * 2, v + (r() - .5) * k * 2, { w: W, d: D, y, h, a: (r() - .5) * (k ? .34 : .1), lv: k, n, pile: n > 4 ? 1 : 0 }); P.decks.push({ ...q, h0: y + h, h1: y + h, p: 1, boost: 0 }); y += h; } }
  P.put('dome', 0, 72, { r: 0, h: 34, w: 0, soft: 1, R: 30 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .31, u = Math.sin(a) * 29, v = 72 + Math.cos(a) * 29; if (Math.abs(u) > 7 || v > 72) P.put('column', u, v, { r: 1.5, h: 19 }); }
  P.put('altar', 0, 72, { r: 1.2, h: 1.05 }); P.put('orangetree', -15, 50, { r: .8, h: 11 }); P.put('bridge', 0, -34, { w: 46, d: 6, y: 22, h: 3, a: .06 }); for (let i = 0; i < 24; i++) { const a = r() * TAU, d = 48 + 84 * r(), u = Math.sin(a) * d, v = Math.cos(a) * d; if (P.free({ u, v, a: 0, w: 3, d: 3 }, 1.5)) P.put(i % 4 ? 'jungletree' : 'fallen', u, v, i % 4 ? { r: .7, h: 9 + 7 * r() } : { w: 5 + 5 * r(), d: 4 + 3 * r(), h: 2 + 2 * r(), a: r() * TAU }); } for (let i = 0; i < 14; i++) { const k = P.stream[i % 7]; P.put('rock', k[0] + (r() - .5) * 24, k[1] + (r() - .5) * 18, { r: 1 + 1.4 * r(), h: 1 + r(), soft: 1 }); }
  P.ramp(0, -76, 0, 7, 16, 0, 5); P.nest(-9, -14).nest(10, 56); P.horde(0, -60, 15, 9).horde(0, -10, 14, 9).horde(0, 64, 20, 13); P.relic = { u: 0, v: 72, y: 1.3 }; return P;
};

// a land without colour: a few houses, people standing like statues, a dead giant of a tree and a stone bowl before it
const grey = () => {
  const P = new Plan({ id: 'grey', kind: 'grey', style: 1, R: 92, far: 330, seed: 167 }).street(8, [0, -90], [0, -20]).street(5.5, [0, -30], [-36, -22], [-70, -36]).street(5.5, [0, -30], [38, -20], [72, -30]).square(0, 0, 27); P.put('worldtree', 0, 14, { r: 5.4, h: 58 }); P.put('bowl', 0, -8, { r: 1.35, h: 1 }); P.put('chapel', -44, 22, { w: 11, d: 19, h: 9, a: 1.3 }); P.put('mill', 48, 20, { r: 5, h: 18, a: -1.6 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .35; if (Math.cos(a) < -.85) continue; P.put('stele', Math.sin(a) * 24, Math.cos(a) * 24, { w: 1.6, d: .8, h: 4.6, a }); } P.line([HOME, HOME, TALL]).litter(YARD, 20, 1.2, 9).litter(GREEN, 30, 5, 60); for (const L of P.streets) lamps(P, L, 22);
  P.man('elder', 5, -15, PI).man('child', -6, -14, .4).man('woman', 10, -24, -.6).man('man', -11, -22, .8).man('farmer', -30, -20, 1).man('girl', 7, -3, 3.6).man('baker', 26, -20, -1).man('guard', 5, -62, PI).man('woman', -4, -50, 0).man('priest', -9, 2, 1.2); P.relic = { u: 0, v: -8, y: 1.6 }; return P;
};
export const WILD = [market(), pond(), stone(), hamlet(), blocks(), halls(), grey()], wildId = Object.fromEntries(WILD.map((p, i) => [p.id, i]));

// ---- being there ----
export const inWild = (c, x, z, o) => { const dx = x - c.x, dz = z - c.z; o.u = dx * c.c - dz * c.s; o.v = -dx * c.s - dz * c.c; return o; };
export const outWild = (c, u, v) => ({ x: c.x + u * c.c - v * c.s, z: c.z - u * c.s - v * c.c });
export const wildYaw = (c, a) => c.yaw - a;                 // a direction of the plan as a yaw of the world
const q = { u: 0, v: 0 }, k = {}; export const wtop = { pad: 0 };
// the highest thing to stand on that is not above y, or nothing
export function wildTop(c, x, z, y) { inWild(c, x, z, q); let best = -1e9; wtop.pad = 0; for (const d of WILD[c.k].decks) { if (Math.abs(q.u - d.u) + Math.abs(q.v - d.v) > d.w + d.d || outBox(d, q.u, q.v, k) > 0) continue; const t = k.q / d.d + .5, h = c.y + d.h0 + (d.h1 - d.h0) * (d.p === 1 ? t : t ** d.p); if (h > y + 1.8 || h <= best) continue; best = h; wtop.pad = d.boost; } return best; }
// something r wide that stands at p (x, y, z of its feet), tall high: pushed out of what is in its way. Gives back what it ran into, or null. n: which way out, in the world
export function wildPush(c, p, r, tall, n = null) {
  inWild(c, p.x, p.z, q); if (Math.hypot(q.u, q.v) > WILD[c.k].R + 12) return null; const y = p.y - c.y; let hit = null, U = q.u, V = q.v, nu = 0, nv = 0;
  for (const s of WILD[c.k].solid) { if (y > s.y1 - .35 || y + tall < s.y0 || s.nest !== undefined && c.nests?.[s.nest] === 0) continue; const du = U - s.u, dv = V - s.v; if (s.r) { const d = Math.hypot(du, dv), m = s.r + r; if (d >= m) continue; const e = d || 1; nu = du / e; nv = dv / e; U = s.u + nu * m; V = s.v + nv * m; hit = s; continue; }
    if (Math.abs(du) + Math.abs(dv) > s.w + s.d + r * 2) continue; const o = outBox(s, U, V, k); if (o >= r) continue; let a = 0, b = 0; if (k.e > 0 && k.f > 0) { a = k.e / o * Math.sign(k.p); b = k.f / o * Math.sign(k.q); } else if (k.e > k.f) a = Math.sign(k.p) || 1; else b = Math.sign(k.q) || 1; const m = r - o; nu = a * k.c + b * k.s; nv = -a * k.s + b * k.c; U += nu * m; V += nv * m; hit = s; }
  if (tall > 1) for (const d of WILD[c.k].decks) { if (d.h0 > .6 || d.h1 < 1 || Math.abs(U - d.u) + Math.abs(V - d.v) > d.w + d.d) continue; const o = outBox(d, U, V, k); if (o >= r) continue; const t = Math.min(1, Math.max(0, k.q / d.d + .5)), top = d.h0 + (d.h1 - d.h0) * t ** d.p; if (y > top - .75) continue; let a = 0, b = 0; if (k.e > 0 && k.f > 0) { a = k.e / o * Math.sign(k.p); b = k.f / o * Math.sign(k.q); } else if (k.e > k.f) a = Math.sign(k.p) || 1; else b = Math.sign(k.q) || 1; const m = r - o; nu = a * k.c + b * k.s; nv = -a * k.s + b * k.c; U += nu * m; V += nv * m; hit = d; }
  if (hit) { const w = outWild(c, U, V); p.x = w.x; p.z = w.z; if (n) { n.x = nu * c.c - nv * c.s; n.z = -nu * c.s - nv * c.c; } } return hit;
}
// how much of a street is here: 1 on it, 0 off it
export const wayAt = (P, u, v) => { const d = P.way(u, v); return d < -.6 ? 1 : d > .6 ? 0 : .5 - d / 1.2; };
const A1 = ['Mill', 'Ash', 'Honey', 'Fern', 'Apple', 'Moss', 'Lantern', 'Clover', 'Thistle', 'Robin', 'Birch', 'Plum', 'Otter', 'Barley', 'Copper', 'Heather'], B1 = ['ford', 'bury', 'dale', 'stead', 'brook', 'field', 'ham', 'combe', 'ley', 'croft', 'hollow', 'wick'], R1 = ['Old', 'Silent', 'Sunken', 'Mossy', 'Hollow', 'Forgotten', 'Leaning', 'Quiet', 'Rooted'], R2 = ['Quarter', 'Blocks', 'Terraces', 'Halls', 'Storeys', 'Stacks', 'Arcades', 'Heights'], G1 = ['Pale', 'Ashen', 'Hushed', 'Faded', 'Dusty', 'Still', 'Blank', 'Chalk'], G2 = ['Fields', 'Green', 'Vale', 'Hollow', 'Garden', 'Meadow', 'Dell', 'Acre'];
export const wildName = (kind, a, b) => kind === 'village' ? A1[a * A1.length | 0] + B1[b * B1.length | 0] : 'The ' + (kind === 'ruin' ? R1[a * R1.length | 0] + ' ' + R2[b * R2.length | 0] : G1[a * G1.length | 0] + ' ' + G2[b * G2.length | 0]);
