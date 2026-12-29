// The bit rot: it eats the detail out of people. What is left is big, blocky and has about sixteen colours. The bodies are carved
// out of small cubes here, hang on the same bones as everybody else (folk.js) and fall apart into their cubes when they are beaten.
import * as T from '../vendor/three.module.min.js';
import { LITE, patch } from './shared.js';
export const PX = .066;                  // how big one of their pixels is before they are scaled up, in metres
// colours 0 to 3 are their own (skin, hair, cloth, cloth), the rest is the same for all of them
// all of them dusty: ash, moss, plum and old wood, as in the haunted villages they stand in. Only the eyes glow, like the lanterns
const PALETTE = ['', '', '', '', '#17121d', '#cfc4ab', '#ffe838', '#6e333b', '#a27a83', '#57453b', '#9c875a', '#6d5642', '#7c5744', '#59603f', '#7d7f8d', '#5d4c69'];
const DARK = 4, BONE = 5, EYE = 6, RED = 7, PINK = 8, HIDE = 9, STRAW = 10, WOOD = 11, PUMP = 12, STEM = 13, IRON = 14, PLUM = 15, S0 = 0, H1 = 1, C2 = 2, C3 = 3;
const lin = h => { const c = new T.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
export const pal = i => new T.Color(PALETTE[i]);
// l: light, n: normal, d: dark shade of a colour
const l = c => c + .8, n = c => c + .5, d = c => c + .2;
class Vox {
  constructor(poses, step) { this.R = poses.rest; this.at = poses.at; this.P = []; this.N = []; this.B = []; this.I = []; this.step = step; }
  // a block of w by h by d cubes that hangs on a bone. Its middle (x, z) and its lower edge (y) are given in cubes from that bone's joint; f says what each cube is
  part(bone, x, y, z, w, h, e, f) {
    const s = this.step, W = Math.ceil(w / s), H = Math.ceil(h / s), D = Math.ceil(e / s), g = new Float32Array(W * H * D), o = this.R[bone].p, px = PX, b = this.at[bone], x0 = o.x / px + x - w / 2, y0 = o.y / px + y, z0 = o.z / px + z - e / 2;
    for (let k = 0; k < D; k++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { if (s === 1) { g[(k * H + j) * W + i] = f(i, j, k) || 0; continue; } const c = {}; let best = 0, m = 0, no = 0; for (let a = 0; a < 8; a++) { const I = i * s + (a & 1), J = j * s + (a >> 1 & 1), K = k * s + (a >> 2); if (I >= w || J >= h || K >= e) continue; const q = f(I, J, K) || 0; if (!q) { no++; continue; } const key = q; c[key] = (c[key] || 0) + (Math.floor(q) === EYE ? 5 : 1); if (c[key] > m) { m = c[key]; best = q; } } g[(k * H + j) * W + i] = no > 4 ? 0 : best; }
    const at = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= W || j >= H || k >= D ? 0 : g[(k * H + j) * W + i], dims = [W, H, D], base = [x0, y0, z0];
    // every side of every cube that can be seen, with equal neighbours joined into one plate
    for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3, nU = dims[u], nV = dims[v]; for (const sg of [1, -1]) for (let q = 0; q < dims[ax]; q++) { const M = new Float32Array(nU * nV), c = [0, 0, 0]; let any = false; for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { c[ax] = q; c[u] = i; c[v] = j; const me = at(...c); if (!me) continue; c[ax] = q + sg; if (at(...c)) continue; M[j * nU + i] = me; any = true; } if (!any) continue;
        for (let j = 0; j < nV; j++) for (let i = 0; i < nU; i++) { const m = M[j * nU + i]; if (!m) continue; let w1 = 1, h1 = 1; while (i + w1 < nU && M[j * nU + i + w1] === m) w1++; grow: for (; j + h1 < nV; h1++) for (let t = 0; t < w1; t++) if (M[(j + h1) * nU + i + t] !== m) break grow; for (let a = 0; a < h1; a++) for (let t = 0; t < w1; t++) M[(j + a) * nU + i + t] = 0;
          const p = this.P.length / 3; for (const [a, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const r = [0, 0, 0]; r[ax] = q + (sg > 0 ? 1 : 0); r[u] = i + a * w1; r[v] = j + t * h1; for (let z = 0; z < 3; z++) this.P.push((base[z] + r[z] * s) * px); for (let z = 0; z < 3; z++) this.N.push(z === ax ? sg : 0); this.B.push(b, b, 0, m); } if (sg > 0) this.I.push(p, p + 1, p + 2, p, p + 2, p + 3); else this.I.push(p, p + 2, p + 1, p, p + 3, p + 2); } } }
    return this;
  }
  done(name) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('aB', new T.Float32BufferAttribute(this.B, 4)); g.setIndex(this.I); g.name = name; g.boundingSphere = new T.Sphere(new T.Vector3(), 9); return g; }
}
const h3 = (i, j, k, s = 0) => { const x = Math.sin(i * 12.9 + j * 78.2 + k * 37.7 + s * 5.1) * 43758.5; return x - Math.floor(x); };
// ---- heads ----
const FACE = { // seen from the front, top row first. o: eye, x: dark, t: tooth, r: red, w: white of the eye, .: skin, -: darker skin
  dead: ['.........', '.........', '.oo...ww.', '.ox..wxw.', '-...-.ww-', '....-....', '.xxxxxxx.', '.xtxxtrx.', '-.xxxxr--'],
  deadw: ['.........', '.........', '..oo.oo..', '..xo.ox..', '....-....', '...--....', '..xxxxx..', '..xtxtx..', '--.....--'],
  gaunt: ['.......', '.oo.oo.', '.xo.ox.', '...-...', '.xxxxx.', '.xtxtx.', '.xxxxx.', '.xtxtx.', '-xxxxx-'],
  husk: ['...........', '..x.....x..', '.xxx...xxx.', '.xox...xox.', '.....x.....', '...........', '.xx.xxx.xx.', '.xxxxxxxxx.', '..xoxoxox..', '...........'],
  brute: ['.........', '.---.---.', '.oox.xoo.', '.oo-.-oo.', '....-....', 'xxxxxxxxx', 'xtxxtxxtx', 'txxxxxxxt', '-xxxxxxx-'],
  crawl: ['.........', '.........', '.ww...oo.', '.xw...ox.', '....-....', '.xxxxxxx.', '.xtxtxtx.', '.xrrrrrx.', '--xxxxx--'],
};
const MARK = { o: n(EYE), x: n(DARK), t: n(BONE), r: n(RED), w: n(BONE), '-': d(S0), '.': 0 };
const face = (kind, w, h, e, skin) => { const F = FACE[kind]; return (i, j, k) => { const edge = (i === 0 || i === w - 1) + (k === 0 || k === e - 1) + (j === 0 || j === h - 1); if (edge === 3) return 0; if (k === e - 1) { const m = MARK[F[h - 1 - j]?.[i] ?? '.']; if (m) return m; } return skin(i, j, k); }; };
const flesh = (w, h) => (i, j, k) => j >= h - 2 ? l(S0) : j <= 1 ? d(S0) : h3(i >> 1, j >> 1, k >> 1, 3) > .86 ? d(S0) : n(S0);
// the clothes: torn at the lower edge, with a patch and a seam
const cloth = (c, h, torn = 2, seed = 0) => (i, j, k) => j < torn && h3(i, 0, k, seed) > .28 + .30 * j ? 0 : j >= h - 1 ? l(c) : j <= torn ? d(c) : h3(i >> 1, j >> 1, k >> 1, seed + 9) > .90 ? d(c) : n(c);
// the riders of the P.H.O.N.E.: the same blockheads, on motorbikes. The bike hangs on the hips, so it goes wherever he sits. SADDLE: how high that is, in metres
export const SADDLE = .98, RIDES = { goon: 'dead', goonp: 'husk', goong: 'gaunt' };
function motorbike(V) {
  const B = (x, y, z, w, h, e, f) => V.part('Pelvis', x, y, z, w, h, e, f), g = -SADDLE / PX, wheel = (i, j, k) => { const r = Math.hypot(j - 5, k - 5); return r > 5.5 ? 0 : r > 3.7 ? (i !== 1 && (j + k) % 3 === 0 ? 0 : d(DARK)) : r > 3 ? n(IRON) : r < 1.3 ? l(IRON) : i === 1 && (j === 5 || k === 5 || j === k) ? n(IRON) : 0; };
  B(0, g, 11.5, 3, 11, 11, wheel); B(0, g, -10.5, 3, 11, 11, wheel);
  B(0, g + 4.6, .5, 5, 6, 7, (i, j, k) => (i === 0 || i === 4) && (j === 0 || j === 5) ? 0 : j % 2 ? d(IRON) : n(DARK)); B(0, g + 4.4, -5, 3, 2, 9, () => n(IRON));
  B(0, -4.6, 1, 3, 2, 15, () => d(C2)); B(0, -3, 3.6, 5, 4, 7, (i, j, k) => (i === 0 || i === 4) && j === 3 ? 0 : k === 3 && j > 0 ? n(EYE) : j === 3 ? l(C2) : n(C2)); B(0, -2.4, -4.6, 5, 2, 9, (i, j) => j ? l(DARK) : d(DARK));
  B(0, -1.8, -11.6, 3, 2, 7, (i, j, k) => j === 1 && k > 4 ? 0 : k === 0 ? n(RED) : l(C2)); B(0, g + 11.2, 12.4, 3, 1, 8, () => l(C2));
  for (const s of [-1, 1]) for (let q = 0; q < 4; q++) B(s * 2.4, g + 5 + q * 3.4, 11.4 - q * 1.1, 1, 4, 2, () => l(IRON));
  B(0, 3.0, 7.6, 13, 1, 2, (i) => i < 3 || i > 9 ? n(DARK) : n(IRON)); B(0, -1.2, 11.2, 5, 6, 1, (i, j) => (i === 0 || i === 4) && (j === 0 || j === 5) ? 0 : i === 2 || i === 1 && j === 4 ? l(BONE) : n(RED)); B(0, -3.4, 11.6, 3, 2, 2, () => n(EYE));
  B(3, g + 5.6, -8, 2, 2, 11, (i, j, k) => k === 0 ? d(DARK) : l(IRON));
  // the reason why he rides so fast: a phone on a stick, always just out of reach
  V.part('Head', 0, 9.6, 6.5, 1, 1, 13, () => n(WOOD)).part('Head', 0, 6.8, 12.4, 1, 3, 1, () => n(BONE)).part('Head', 0, .4, 12.4, 5, 7, 2, (i, j, k) => (i === 0 || i === 4) && (j === 0 || j === 6) ? 0 : i === 0 || i === 4 || j === 0 || j === 6 ? n(DARK) : i === 3 && j === 5 ? l(RED) : (j === 2 || j === 4) ? l(BONE) : n(BONE));
  return V;
}
export function pixelBody(poses, kind, low) {
  if (RIDES[kind]) return motorbike(pixelBody(poses, RIDES[kind], low));
  const V = new Vox(poses, low ? 2 : 1), big = kind === 'brute', thin = kind === 'gaunt', girl = kind === 'deadw', half = kind === 'crawl', husk = kind === 'husk', bw = big ? 13 : thin ? 7 : 9, bd = big ? 8 : thin ? 4 : 5, sh = big ? 2.4 : thin ? -.4 : .5;
  // ---- the trunk ----
  const ribs = (w, h, e, base) => (i, j, k) => { const b = base(i, j, k); if (k >= e - 1 && i >= w - 5 && i <= w - 2 && j >= 1 && j <= h - 3) return (j & 1) ? n(BONE) : k === e - 1 ? n(RED) - .3 + .0 : b; return (i === 0 || i === w - 1) && (k === 0 || k === e - 1) ? 0 : b; };
  const overall = (w, h, e) => (i, j, k) => { if ((i === 0 || i === w - 1) && (k === 0 || k === e - 1)) return 0; const strap = i === 2 || i === w - 3; if (k === e - 1 && j === h - 4 && strap) return n(STRAW); if (strap || j < h - 4 && i > 1 && i < w - 2) return j < 2 ? d(C3) : n(C3); return j >= h - 1 ? l(C2) : (j % 3 === 0) ? d(C2) : n(C2); };
  const chest = kind === 'dead' ? overall(bw, 8, bd) : big ? ribs(bw, 9, bd, (i, j, k) => j >= 7 ? l(S0) : j < 3 ? cloth(C2, 9, 0)(i, j, k) : flesh(bw, 9)(i, j, k)) : ribs(bw, 8, bd, cloth(C2, 8, 0, 4));
  V.part('Spine1', 0, -.6, .2, bw, big ? 9 : 8, bd, chest); V.part('Spine', 0, -1.6, .15, bw - (thin ? 1 : 2), 5, bd - 1, (i, j, k) => big ? d(S0) : j < 1 ? d(C2) : n(C2)); if (!half) V.part('Pelvis', 0, -2.2, .1, bw - 1, 4.0, bd, (i, j, k) => j === 3 ? (k === bd - 1 && i === (bw - 1 >> 1) ? n(STRAW) : n(HIDE)) : girl ? n(C2) : n(C3)); else V.part('Pelvis', 0, -1.6, .1, 7, 4, 4, (i, j, k) => j === 0 ? h3(i, j, k) > .5 ? n(RED) : 0 : j === 1 ? (h3(i, 1, k) > .4 ? n(BONE) : n(RED)) : d(C2));
  if (half) for (let q = 0; q < 4; q++) V.part('Pelvis', 0, -2.6 - q * 1.6, -.6 - q * .5, 3 - (q > 2 ? 2 : 0), 1, 3 - (q > 2 ? 2 : 0), () => n(BONE));          // what is left of a spine drags along
  if (girl) V.part('Pelvis', 0, -9, 0, 10, 9, 8, (i, j, k) => { const m = (8 - j) * .22, e = Math.min(i, 9 - i) + (3.4 - m) * 0, a = Math.max(Math.abs(i - 4.5) - (2.8 + m), Math.abs(k - 3.5) - (1.8 + m)); if (a > .5 || a < -1.6 && j < 8) return 0; if (j < 3 && h3(i >> 1, 0, k >> 1, 6) > .25 + j * .26) return 0; void e; return j === 5 ? l(C3) : i % 3 === 0 ? d(C2) : n(C2); });
  // ---- arms and legs ----
  for (const [s, t] of [['L_', 1], ['R_', -1]]) {
    const aw = big ? 5 : thin ? 2 : 3, bare = t > 0, fw = big ? 6 : thin ? 2 : 3, hw = big ? 7 : thin ? 3 : 4;
    V.part(s + 'UpperArm', t * sh, -4, 0, aw, 5, aw, (i, j, k) => big && j === 4 && (i === 0 || i === aw - 1) ? 0 : (bare ? j >= 3 : j >= 1) && !big ? (j === (bare ? 3 : 1) && h3(i, 1, k, t) > .5 ? 0 : j > 3 ? l(C2) : n(C2)) : j < 2 ? d(S0) : n(S0));
    V.part(s + 'Forearm', t * sh, -4, 0, fw, 5, fw, (i, j, k) => big && (j === 2) ? n(IRON) : j === 0 ? d(S0) : h3(i, j, k, 11 + t) > .93 ? n(PLUM) : n(S0));
    if (!bare && !big && !thin) V.part(s + 'Forearm', t * sh, -2.2, 0, 1, 3, 1, () => n(BONE));
    V.part(s + 'Hand', t * sh, -3, .2, hw, 4, hw, (i, j, k) => { if (j === 0) return (i % 2 === 0 && k >= hw - 2) ? n(thin || big ? BONE : S0) : 0; if (j === 1 && i % 2 === 1 && k >= hw - 2) return 0; return (i === 0 || i === hw - 1) && (k === 0) ? 0 : j === 3 ? n(S0) : d(S0) + (k > 1 ? .3 : 0); });
    if (half) continue; const lw = big ? 5 : thin ? 2 : 4, cw = big ? 5 : thin ? 2 : 3, ragged = t < 0;
    V.part(s + 'Thigh', t * (big ? 1.2 : 0), -6, 0, lw, 7, lw, (i, j, k) => girl ? n(S0) : j === 0 ? d(C3) : n(C3)); V.part(s + 'Calf', t * (big ? 1.2 : 0), -5, 0, cw, 6, cw, (i, j, k) => girl ? (j < 2 ? n(S0) : h3(i, j, k, 2) > .9 ? n(PLUM) : n(S0)) : ragged ? (j > 2 + (h3(i, 0, k, 7) > .5 ? 1 : 0) ? n(C3) : j === 1 ? n(BONE) : n(S0)) : n(C3));
    V.part(s + 'Foot', t * (big ? 1.2 : 0), -1.5, 1.2, big ? 6 : thin ? 3 : 4, 2, big ? 9 : 6, (i, j, k) => j === 1 && k > (big ? 5 : 3) ? 0 : ragged && !big ? (k > 4 && i % 2 ? 0 : n(S0)) : j === 0 ? n(DARK) : n(HIDE));
  }
  // ---- the head, much too big for the rest ----
  V.part('Neck', 0, -.4, .2, big ? 5 : 3, 3, 3, () => d(S0));
  if (husk) { // somebody has grown into a pumpkin
    V.part('Head', 0, -.4, .6, 11, 10, 11, face('husk', 11, 10, 11, (i, j, k) => { const a = Math.abs(i - 5), b = Math.abs(k - 5); if (a + b > 8 || (j === 0 || j === 9) && a + b > 6) return 0; return (i % 3 === 1 && b > 3 || k % 3 === 1 && a > 3) ? d(PUMP) : j > 7 ? l(PUMP) : n(PUMP); })).part('Head', .5, 9.6, .4, 2, 3, 2, (i, j) => j === 2 && i === 0 ? 0 : n(STEM)).part('Head', 2.6, 9.4, .4, 4, 1, 3, (i, j, k) => (i + k) % 4 === 3 ? 0 : l(STEM));
  } else if (big) {
    V.part('Head', 0, -.6, 1.2, 9, 9, 8, face('brute', 9, 9, 8, flesh(9, 9))).part('Head', 0, 7.0, 1.0, 11, 1, 10, () => d(IRON)).part('Head', 0, 7.8, 1.0, 9, 4, 8, (i, j, k) => (i === 0 || i === 8) && (k === 0 || k === 7) ? 0 : j === 3 && (i < 1 || i > 7 || k < 1 || k > 6) ? 0 : i === 4 ? l(IRON) : n(IRON)).part('Head', -5.6, 8, 1, 2, 3, 2, (i, j) => j === 0 || i === 0 ? n(BONE) : 0).part('Head', 5.6, 8, 1, 2, 3, 2, (i, j) => j === 0 || i === 1 ? n(BONE) : 0);
    // a door for a shield on the back, an arrow nobody pulled out
    V.part('Spine2', 0, -7, -5.6, 11, 15, 2, (i, j, k) => (j === 3 || j === 11) ? n(IRON) : i % 4 === 0 ? d(WOOD) : (i === 9 && j === 7) ? n(STRAW) : n(WOOD)).part('Spine2', 4, 1.5, 5.4, 1, 1, 5, (i, j, k) => k > 3 ? n(RED) : n(WOOD));
  } else if (thin) {
    V.part('Head', 0, -.4, .4, 7, 9, 6, face('gaunt', 7, 9, 6, flesh(7, 9))).part('Head', 0, 7.8, .2, 11, 1, 10, (i, j, k) => (i === 0 || i === 10) && (k === 0 || k === 9) ? 0 : n(DARK)).part('Head', .3, 8.6, .2, 7, 8, 6, (i, j, k) => j === 7 && h3(i, 0, k) > .7 ? 0 : j === 1 ? n(RED) : j > 5 ? l(DARK) : n(DARK));          // a very tall man in a very tall hat
  } else {
    V.part('Head', 0, -.4, .6, 9, 9, 8, face(kind, 9, 9, 8, (i, j, k) => { if (kind !== 'dead' && j > 5 && i > 5 && k < 5) return j === 8 ? 0 : n(PINK) - (h3(i, j, k, 5) > .5 ? .3 : 0); const hair = kind === 'deadw' ? j > 6 || k < 3 : j > 7 || k < 2 && j > 3; return hair ? (h3(i, j, k, 1) > .7 ? d(H1) : n(H1)) : flesh(9, 9)(i, j, k); })).part('Head', -5, 3, .2, 1, 2, 2, () => d(S0)).part('Head', 5, 3, .2, 1, 2, 2, () => d(S0)).part('Head', 0, 3.6, 4.9, 1, 1, 1, () => l(S0));
    if (kind === 'dead') V.part('Head', 0, 7.0, .4, 15, 1, 14, (i, j, k) => { const a = Math.hypot(i - 7, k - 6.5); return a > 7.4 || a > 5.6 && h3(i, 1, k, 8) > .72 ? 0 : (i + k) % 3 ? n(STRAW) : d(STRAW); }).part('Head', 0, 7.8, .4, 9, 3, 8, (i, j, k) => (i === 0 || i === 8) && (k === 0 || k === 7) || j === 2 && (i < 1 || i > 7) ? 0 : j === 0 ? n(RED) : l(STRAW));
    if (kind === 'deadw') for (const q of [-1, 1]) V.part('Head', q * 4.4, -4.4, -.6, 2, 6, 4, (i, j, k) => j < 2 && h3(i, j, k, 3) > .45 ? 0 : (k & 1) ? d(H1) : n(H1)); if (kind === 'deadw') V.part('Head', -2.6, 7.6, 2, 4, 2, 2, (i, j) => (i === 1 || i === 2) === (j === 0) ? 0 : n(RED));
    if (half) V.part('Head', 1, 7.8, -.2, 5, 2, 5, (i, j, k) => (i + k + j) % 3 === 0 ? 0 : n(H1)).part('Spine2', 2, 3, -4, 1, 6, 1, (i, j) => j > 4 ? n(RED) : n(WOOD));
  }
  return V;
}
// what they look like: always the same for the same dice throw. Faded moss, ash and plum
const SKIN = ['7c8768', '8a8f74', '717d6a', '94907a', '7d8480', '8a7f8c', '86866a'], WIG = ['2c2430', '46342c', '363640', '6e4636', 'a59c8a'], RAG = ['544a58', '4b4f5c', '665247', '555c55', '62484c', '69666b', '6f644c', '454250'], hex = s => parseInt(s, 16);
export function pixelLooks(kind, r) { if (RIDES[kind]) return { ...pixelLooks(RIDES[kind], r), tall: 1.22, wide: 1.22 }; const f = n => { const x = Math.sin(r * 917.3 + n * 78.233) * 43758.5453; return x - Math.floor(x); }, p = (L, n) => hex(L[Math.floor(f(n) * L.length) % L.length]); const a = p(RAG, 3); let b = p(RAG, 4); if (a === b) b = hex('3f3c4a'); return { col: [p(SKIN, 1), p(WIG, 2), a, b], tall: { dead: 1.28, deadw: 1.24, husk: 1.22, gaunt: 1.72, brute: 2.05, crawl: 1.25 }[kind] * (.96 + .1 * f(5)), wide: { dead: 1.28, deadw: 1.24, husk: 1.3, gaunt: 1.45, brute: 2.0, crawl: 1.28 }[kind] * (.97 + .06 * f(6)), dead: true, pix: true }; }
// the colours, for the material in folk.js
export const PIXGLSL = `vec3 pixC(float s,vec3 a,vec3 b,vec3 c,vec3 d){ if(s<.5) return a; if(s<1.5) return b; if(s<2.5) return c; if(s<3.5) return d; ${PALETTE.map((h, i) => h ? `if(s<${i + .5}) return ${lin(h)};` : '').join(' ')} return vec3(1.); }`;

// ---- loose pixels: flat squares that always face you. They fly, bounce, lie about and blink away. Everything the bit rot has made ends
// like this. The same squares draw the "!" over a head and the little bar that shows how much a big one has left ----
const C4 = new T.Color(), INK = [.012, .007, .025];
export class Pixels {
  constructor(near, max = LITE ? 520 : 1500) { this.L = []; this.S = []; this.max = max; this.cap = max - (LITE ? 120 : 240); const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = {}; for (const k of ['sP', 'sC']) { this.A[k] = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, this.A[k]); } g.instanceCount = 0;
    const m = this.m = new T.Mesh(g, patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'pixels', vivid: true, vhead: 'attribute vec4 sP,sC; varying vec2 vQ; varying vec4 vC;', normal: 'vec3 objectNormal=normalize(normalize(uSun)*.75+vec3(0.,.6,0.));', begin: 'vQ=position.xy; vC=sC; float hh=abs(sC.w); vec3 toC=uCam-(modelMatrix*vec4(sP.xyz,1.)).xyz; vec3 dd=normalize(toC),rr=normalize(vec3(toC.z,0.,-toC.x)+1e-5),uu=cross(dd,rr); vec3 transformed=sP.xyz+rr*position.x*sP.w+uu*position.y*hh+(sC.w<0.?dd*.05:vec3(0.));', fhead: 'varying vec2 vQ; varying vec4 vC;', color: 'diffuseColor.rgb=vC.rgb; if(vC.w>0.&&max(abs(vQ.x),abs(vQ.y))>.36) diffuseColor.rgb*=.34;', light: 'outgoingLight=outgoingLight*.86+diffuseColor.rgb*(uAmb*.42+uNight*.12+.03); if(vC.w<0.) outgoingLight=vC.rgb;' })); m.frustumCulled = false; m.layers.set(1); m.visible = false; near.add(m); }
  // o: size, up, out (how wide they fly), vx vz: the push they get, tall: how high the body was
  burst(x, y, z, floor, cols, k, o = {}) { const R = Math.random, s = o.size || .12, C = cols.map(c => { C4.set(c); return [C4.r, C4.g, C4.b]; }); for (let i = 0; i < k; i++) { if (this.L.length >= this.cap) this.L.shift(); const a = R() * 6.283, w = (o.out || 3) * (.25 + .9 * R()); this.L.push({ x: x + (R() - .5) * (o.wide || .8), y: y + R() * (o.tall || 1.6), z: z + (R() - .5) * (o.wide || .8), vx: Math.cos(a) * w + (o.vx || 0), vy: (o.up || 4.2) * (.3 + R()), vz: Math.sin(a) * w + (o.vz || 0), s: s * (R() < .22 ? 2 : R() < .45 ? 1.4 : 1), t: 0, end: (o.end || 1) + 1.2 * R(), f: floor, c: C[R() * C.length | 0] }); } }
  // for this picture only: a glowing square, w wide and h high
  dot(x, y, z, w, h, c) { if (this.S.length < this.max - this.cap) this.S.push([x, y, z, w, h, c]); }
  mark(x, y, z, k = 1, c = [2.2, 1.5, .1]) { this.dot(x, y + .30 * k, z, .30 * k, .56 * k, INK); this.dot(x, y - .14 * k, z, .30 * k, .28 * k, INK); this.dot(x, y + .30 * k, z, .17 * k, .43 * k, c); this.dot(x, y - .14 * k, z, .17 * k, .15 * k, c); }
  bar(x, y, z, w, part) { this.dot(x, y, z, w + .10, .24, INK); this.dot(x, y, z, Math.max(.06, w * part), .13, part > .5 ? [.3, 1.5, .15] : part > .25 ? [1.9, 1.1, .05] : [1.9, .12, .1]); }
  // stray pixels that rise out of haunted ground and wink out
  motes(dt, x, y, z, k) { this.mt = (this.mt || 0) + dt * k * (LITE ? 9 : 26); while (this.mt > 1) { this.mt--; if (this.L.length > this.cap * .5) continue; const R = Math.random, a = R() * 6.283, d = 4 + 34 * Math.sqrt(R()), c = [[.34, .42, .20], [.46, .24, .44], [.80, .50, .18], [.30, .27, .42]][R() * 4 | 0]; this.L.push({ x: x + Math.sin(a) * d, y: y - .4 + 2 * R(), z: z + Math.cos(a) * d, vx: 0, vy: .5 + 1.2 * R(), vz: 0, s: .05 + .07 * R(), t: 0, end: 1.6 + 2.4 * R(), f: -1e9, c, up: 1 }); } }
  update(dt, org) {
    const P = this.A.sP.array, C = this.A.sC.array; let n = 0; for (let i = this.L.length - 1; i >= 0; i--) { const e = this.L[i]; e.t += dt; if (e.t > e.end) { this.L.splice(i, 1); continue; } if (!e.up) e.vy -= 17 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; const g = e.f + e.s * .5; if (e.y < g) { e.y = g; e.vy = e.vy < -1.6 ? -e.vy * .42 : 0; e.vx *= .55; e.vz *= .55; } }
    for (const e of this.L) { if (e.end - e.t < .55 && (e.t * 14 | 0) & 1) continue; const i = n++ * 4; P[i] = e.x - org.x; P[i + 1] = e.y - org.y; P[i + 2] = e.z - org.z; P[i + 3] = e.s; C[i] = e.c[0]; C[i + 1] = e.c[1]; C[i + 2] = e.c[2]; C[i + 3] = e.up ? -e.s : e.s; }
    for (const q of this.S) { const i = n++ * 4; P[i] = q[0] - org.x; P[i + 1] = q[1] - org.y; P[i + 2] = q[2] - org.z; P[i + 3] = q[3]; C[i] = q[5][0]; C[i + 1] = q[5][1]; C[i + 2] = q[5][2]; C[i + 3] = -q[4]; } this.S.length = 0;
    this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const k in this.A) { this.A[k].clearUpdateRanges(); this.A[k].addUpdateRange(0, n * 4); this.A[k].needsUpdate = true; }
  }
}
export const pixelCols = e => [e.col[0], e.col[0], e.col[1], e.col[2], e.col[3], 0x17121d, 0xcfc4ab, 0x5c343a];
