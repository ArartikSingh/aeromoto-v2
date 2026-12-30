// The world generator. Pure functions of position and seed: the physics, the drawing and the far view all ask
// the same questions here, so anything you can see is really there. Metres. -Z is downhill. No three.js, no DOM.
import { climb } from './climb.js';
import { RULES, cityName, peakName } from './worlds.js';
import { PLANS, byId, castleTop, top as castlePad, castleName, yard } from './castlemap.js';
import { WILD, wildId, wildTop, wtop, wildName, outBox } from './wildmap.js';
import { RELIC } from './relicmap.js';
import { coast, setCoast, shoreS, shoreP, shoreM, shoreWet, shoreSand, afloat, OPEN, isleAt, pierTop, pierSlope, pierUp } from './shore.js';
export { coast };
export function layCoast(x, z, yaw) { setCoast(x, z, yaw); lastDK = NaN; }
// a town or a tower keeps this far from the bending land behind the beach
export const inland = (x, z, r = 0) => !coast.on || shoreS(x, z) < -(coast.w + 80 + r);
export const GRADE = .19, TILE = 8192, FH = 16, RH = 9, RR = 12;   // hillside slope; map tile; floor height; floor ramp and roof ramp rise
export const [CX, CZ] = RULES.cityEvery, BAY = 640;
const imul = Math.imul; let SEED = 1, MIX = 0;
export function hash(ix, iz, s) {     // 0..1
  let h = imul(ix | 0, 374761393) ^ imul(iz | 0, 668265263) ^ imul((s | 0) + MIX | 0, 1274126177);
  h = imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; h = imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296;
}
const GX = new Float64Array(64), GZ = new Float64Array(64); for (let i = 0; i < 64; i++) { GX[i] = Math.cos(i / 64 * Math.PI * 2); GZ[i] = Math.sin(i / 64 * Math.PI * 2); }
function g(ix, iz, s, dx, dz) { const k = (hash(ix, iz, s) * 64) | 0; return GX[k] * dx + GZ[k] * dz; }
export function noise(x, z, s, P = 0) {      // gradient noise, about -1..1; P: repeat after P cells
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  let i0 = ix, i1 = ix + 1, j0 = iz, j1 = iz + 1; if (P) { i0 = ((i0 % P) + P) % P; i1 = ((i1 % P) + P) % P; j0 = ((j0 % P) + P) % P; j1 = ((j1 % P) + P) % P; }
  const a = g(i0, j0, s, fx, fz), b = g(i1, j0, s, fx - 1, fz), c = g(i0, j1, s, fx, fz - 1), d = g(i1, j1, s, fx - 1, fz - 1); return 1.5 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
}
const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t; export { sm as smoothstep };

// ---- other worlds ----
// realm.on: another surface answers instead of the hill (the road in space). wave: how far the hill has grown back around a
// point after the green world. Inside it everything stands, outside it there is only grass. The drawing uses the same formula.
// keep: the cities that stand there all the same (a Set); dream: the green world also has cities of its own, which sink away as the hill returns.
export const realm = { on: null }, wave = { r: 1e9, x: 0, z: 0, keep: null, dream: false, start: null, spire: null };
// the green world begins on a bare hill (wave.start); from about a mile on its woods, lakes, lanes and villages stand. The same formula as lush() in the drawing
export const lushAt = (x, z) => { if (!wave.start) return 0; const l = sm(1100, 2100, Math.hypot(x - wave.start.x, z - wave.start.z)); if (l <= 0) return 0; const c = wildHere(x, z, 70); if (c) return l * sm(c.R + 10, c.R + 60, WQ.d); const g = giantHere(x, z, 70); return !g ? l : giantWay(g, x, z, 5) ? 0 : l * sm(g.R * .62, g.R * .95, Math.hypot(x - g.x, z - g.z)); };
const apart = c => (!wave.start || Math.hypot(c.x - wave.start.x, c.z - wave.start.z) > 4300 + c.hw) && (!wave.spire || Math.hypot(c.x - wave.spire.x, c.z - wave.spire.z) > 2700 + Math.max(c.hw, c.hl)) && inland(c.x, c.z, Math.max(c.hw, c.hl)) && (c.cu > 100 || !wildsNear(c.x, c.z, 700).some(w => Math.abs(w.x - c.x) < c.hw + w.R + 90 && Math.abs(w.z - c.z) < c.hl + w.R + 90));
export function grown(x, z) { if (wave.r > 1e6) return 1; const d = Math.hypot(x - wave.x, z - wave.z); let k = (wave.r - d) / (40 + d * .22); k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); }

// the finished hill, asked for while parts of it are still under the grass: maps are always drawn from this
export function raw(f) { const r = wave.r, o = realm.on; wave.r = 1e9; realm.on = null; try { return f(); } finally { wave.r = r; realm.on = o; } }

// ---- a new world: throw away everything remembered and draw a fresh map tile ----
export const CN = 512, map = { forest: new Float32Array(CN * CN), town: new Float32Array(CN * CN), roads: [] };
export function setWorld(seed) {
  SEED = seed | 0; MIX = imul(SEED, 40503) & 0xffffff; chunks.clear(); cells.clear(); cities.clear(); plans.clear(); peaks.clear(); dreams.clear(); castles.clear(); wilds.clear(); giants.clear(); lastGK = lastWK = NaN; lastAK = NaN; lastDK = NaN; hill = null; coast.on = false; layout(); lastJ = lastC = null; lastK = lastCK = NaN;
  for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const x = i / CN, z = j / CN, k = j * CN + i; map.forest[k] = sm(.10, .30, noise(x * 9, z * 9, 401, 9) * .75 + noise(x * 23, z * 23, 402, 23) * .38 + noise(x * 70, z * 70, 403, 70) * .16); map.town[k] = 0; }
  for (let t = 0; t < 12; t++) { const cx = hash(t, 1, 410) * CN, cz = hash(t, 2, 410) * CN, R = 15 + 18 * hash(t, 3, 410); for (let j = Math.floor(cz - R); j <= cz + R; j++) for (let i = Math.floor(cx - R); i <= cx + R; i++) { const d = Math.hypot(i - cx, j - cz) / R; if (d > 1) continue; const k = ((j % CN + CN) % CN) * CN + (i % CN + CN) % CN, w = 1 - sm(.55, 1, d + .3 * noise(i / 7, j / 7, 411)); if (w > map.town[k]) map.town[k] = w; } }
  for (let k = 0; k < CN * CN; k++) map.forest[k] *= 1 - map.town[k];
  map.roads = Array.from({ length: 7 }, (_, r) => { const o = (r % 4 + .5 + .5 * (hash(r, 1, 420) - .5)) / 4 * TILE, L = new Float32Array(1025), vert = r < 4; for (let k = 0; k <= 1024; k++) { let w = 0; for (let h = 1; h < 6; h++) w += 430 / h / h * Math.sin(k / 1024 * 6.283185307 * h + 6.283 * hash(r, h, 421)); L[k] = o + w; } return { vert, L, w: r % 4 < 2 ? 7 : 4.5 }; });
}
function tile(A, x, z) { x = x / TILE * CN; z = z / TILE * CN; const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, m = CN - 1, a = (j & m) * CN, b = ((j + 1) & m) * CN, i0 = i & m, i1 = (i + 1) & m; return (A[a + i0] * (1 - u) + A[a + i1] * u) * (1 - v) + (A[b + i0] * (1 - u) + A[b + i1] * u) * v; }
export const forestAt = (x, z) => tile(map.forest, x, z), townAt = (x, z) => tile(map.town, x, z);
// The summit road follows the existing drop to the first launch ramp.
export const summitX = z => 5 + 11*(1-Math.cos(z*.009))*sm(115,355,-z) - 27*sm(700,1100,-z) + 21*sm(1200,1600,-z);
export function roadAt(x, z) {        // 1 on a road, 0 off it
  if (z<160 && z>-2010 && Math.abs(x)<65 && Math.abs(x-summitX(z))<5.3) return 1;
  let b = 0; for (const R of map.roads) { const t = R.vert ? z : x, o = R.vert ? x : z; let k = t / TILE; k = (k - Math.floor(k)) * 1024; const i = k | 0, c = R.L[i] + (R.L[i + 1] - R.L[i]) * (k - i); let d = (o - c) / TILE; d = Math.abs(d - Math.round(d)) * TILE; const w = 1 - sm(R.w * .8, R.w * 1.2, d); if (w > b) b = w; } return b;
}

// ---- cities: a street grid of glass towers, with a row of mega ramps on the uphill side ----
const cities = new Map(), CU = 128, CW = 300, plans = new Map();
// where a city stands and how big it is. Can be asked while the city itself is still being built.
function plan(i, j) {
  const key = i * 100003 + j; let p = plans.get(key); if (p !== undefined) return p; const first = i === 0 && j === -1, h = n => hash(i, j, n), sand = !first && biome(i * CX, (j + .5) * CZ).sand > .5; p = null;
  if (first || !peakCell(i, j) && !(i === 0 && j === 0) && (sand ? (j & 1) && !(i & 1) : h(81) < RULES.cityChance)) {       // a desert holds one city, at its far end
    const C = first ? 9 : sand ? 11 : 7 + 2 * (h(82) * 3 | 0), R = first || sand ? 6 : 4 + (h(83) * 3 | 0); p = { C, R, x: i * CX + (first ? 0 : (h(84) - .5) * (sand ? 700 : 1700)), z: (j + .5) * CZ + (first ? -500 : (h(85) - .5) * 500), tall: first ? 1 : .82 + .36 * h(86), sand };
  }
  if (plans.size > 4000) plans.clear(); plans.set(key, p); return p;
}
export function cityCell(i, j) {
  const key = i * 100003 + j; let c = cities.get(key); if (c !== undefined) return c; const pl = plan(i, j);
  if (!pl) c = null;
  else {
    const h = n => hash(i, j, n), { C, R, x, z, tall, sand } = pl;
    c = { i, j, x, z, C, R, tall, sand, name: cityName(h(87), h(88), sand), hw: C * CU / 2, hl: R * CW / 2, style: h(89), id: key, T: [], X: [], ramps: [], kind: 'city' }; const cq = (C - 1) / 2;
    for (let r = 0; r < R; r++) for (let q = 0; q < C; q++) {
      const s = q + r * 31, mid = Math.abs(q - cq) / cq, e = n => hash(i * 977 + s, j * 991 + s * 7, n), mark = !sand ? '' : r === 2 && q === cq ? 'needle' : r === 1 && q === 1 ? 'sail' : r === 1 && (q === C - 3 || q === C - 2) ? 'twin' : ''; if (!mark && (mid > .3 && e(90) < .13 || sand && (r === 2 && Math.abs(q - cq) === 1 || r === 1 && q === 2 || e(90) < .16))) { c.T.push(null); continue; }
      const p = (r + .5) / R, big = mark === 'needle' ? [112, 156, 912] : mark === 'sail' ? [116, 104, 400] : mark === 'twin' ? [84, 116, 448] : null, W = big ? big[0] : 66 + 20 * e(91), D = big ? big[1] : 126 + 34 * e(92), tx = x + (q - cq) * CU + (big ? 0 : (e(93) - .5) * 8), tz = z + (R - 1) / 2 * CW - r * CW;
      const H = big ? big[2] : sand ? (120 + 210 * e(94) ** 1.6 + 150 * (1 - mid) * e(96)) * tall : (175 + 330 * Math.sin(Math.PI * Math.min(1, p * 1.12 + .10)) ** 1.1) * tall * (1 - .42 * mid ** 1.6) * (.90 + .2 * e(94)), g = level(tx, tz), base = Math.min(level(tx, tz - D / 2), level(tx, tz + D / 2)) - 14, k = e(95) * .999 + (sand ? 1 : 0);
      const t = { x: tx, z: tz, W, D, H, q, r, k, city: c, roof: g + H, base, up: null }; t.top = t.roof; c.T.push(t); if (!sand) continue;
      // stepped towers: each step is a tower of its own standing on the last, with floors that line up
      const n = mark === 'needle' ? 7 : mark === 'sail' ? 7 : mark === 'twin' ? 5 : e(97) < .45 ? 2 : 1; if (n === 1) continue; let low = t, frac = mark === 'needle' ? .34 : mark ? .42 : .66 + .2 * e(98); const N0 = Math.round(H / FH), step = m => mark === 'needle' ? [.34, .50, .64, .76, .86, .94, 1][m] : mark === 'sail' ? [.42, .56, .68, .78, .87, .94, 1][m] : mark === 'twin' ? [.42, .60, .76, .89, 1][m] : [frac, 1][m];
      t.roof = g + Math.round(N0 * step(0)) * FH; t.H = t.roof - g; for (let m = 1; m < n; m++) { const f = m / n, W1 = mark === 'needle' ? low.W * .76 : mark === 'sail' ? W * Math.sqrt(1 - f * f * .92) : mark === 'twin' ? W * (1 - f * .72) : W * .66, D1 = mark === 'sail' || mark === 'twin' ? low.D * .84 : low.D * .75, u = { ...t, W: W1, D: D1, up: null, x: mark === 'needle' ? tx + (m % 2 ? 1 : -1) * (low.W - W1) * .22 : mark === 'sail' ? tx - (W - W1) / 2 : mark === 'twin' ? tx + (q === C - 3 ? -1 : 1) * (W - W1) / 2 : tx, z: low.z + low.D / 2 - D1 / 2, base: low.roof - 2, roof: g + Math.round(N0 * step(m)) * FH }; u.H = u.roof - g; u.k = t.k; low.up = u; c.X.push(u); low = u; } t.top = low.roof;
    }
    const zr = z + c.hl - CW / 2 + 70 + 300; for (let q = 0; q < C; q += 2) { const t = c.T[q] || c.T[q + 1] || c.T[q - 1]; c.ramps.push(mk(x + (q - cq) * CU, zr, 46, 98, 17, 0, true)); }
  }
  if (cities.size > 1500) cities.clear(); cities.set(key, c); return c;
}
let lastC = null, lastCK = NaN; const cityNear = (x, z) => { const i = Math.round(x / CX), j = Math.floor(z / CZ), k = i * 100003 + j; if (k === lastCK) return lastC; lastC = cityCell(i, j); lastCK = k; return lastC; };
export function cityMask(x, z) {
  const p = plan(Math.round(x / CX), Math.floor(z / CZ)); if (!p) return 0; const dx = Math.max(0, Math.abs(x - p.x) - p.C * CU / 2 - 40), dz = z > p.z ? Math.max(0, z - p.z - p.R * CW / 2 - 330) : Math.max(0, p.z - z - p.R * CW / 2 - 60); return dx > 420 || dz > 420 ? 0 : 1 - sm(0, 420, Math.hypot(dx, dz));
}
export function citiesNear(x, z, r) { const o = wave.dream ? dreamsNear(x, z, r) : []; for (let i = Math.floor((x - r) / CX); i <= Math.ceil((x + r) / CX); i++) for (let j = Math.floor((z - r) / CZ) - 1; j <= Math.floor((z + r) / CZ); j++) { const c = cityCell(i, j); if (c && Math.hypot(c.x - x, c.z - z) < r) o.push(c); } return o; }
// ---- the cities of the green world: towns of a few low towers, and giants whose spires reach a kilometre up ----
const BIG = [CX, CZ, .5, 1], TOWN = [2600, 2800, .5, .5], dreams = new Map(); export const dreamsClear = () => dreams.clear();
function dreamCell(L, i, j) {
  const [GX, GZ, ox, oz] = L, town = L === TOWN, key = (i * 100003 + j) * 2 + (town ? 1 : 0); let c = dreams.get(key); if (c !== undefined) return c; c = null; const h = n => hash(i * 3 + (town ? 7001 : 0), j * 3 + 11, n);
  if (h(501) < (town ? .46 : .74)) {
    const huge = !town && h(502) < .62, C = town ? 2 + (h(503) * 3 | 0) : huge ? 9 + 2 * (h(503) * 3 | 0) : 3 + (h(503) * 2 | 0), R = town ? 1 + (h(504) * 3 | 0) : huge ? 6 + (h(504) * 3 | 0) : 2 + (h(504) * 2 | 0), cu = town ? 82 : 132, cw = town ? 150 : 300, x = (i + ox - .5 + (town ? .5 : 0) + (h(505) - .5) * .34) * GX, z = (j + oz + (h(506) - .5) * .30) * GZ;
    const free = town ? cityMask(x, z) < .001 && !dreamsNear(x, z, 2200, BIG).some(d => Math.abs(d.x - x) < d.hw + 420 && Math.abs(d.z - z) < d.hl + 420) : cityMask(x, z) < .001 && cityMask(x - C * cu / 2, z) < .001 && cityMask(x + C * cu / 2, z) < .001 && cityMask(x, z + R * cw / 2) < .001 && cityMask(x, z - R * cw / 2) < .001;
    if (free && peakAt(x, z).h < 260) {
      c = { dream: true, i, j, x, z, C, R, cu, cw, tall: 1, sand: false, name: cityName(h(507), h(508), false), hw: C * cu / 2, hl: R * cw / 2, style: h(509), id: 'g' + key, T: [], X: [], ramps: [], kind: 'city' }; const cq = Math.max(.5, (C - 1) / 2), cr = Math.max(.5, (R - 1) / 2);
      for (let r = 0; r < R; r++) for (let q = 0; q < C; q++) {
        const e = n => hash(i * 977 + q + r * 31, j * 991 + (q + r * 31) * 7 + (town ? 5 : 3), n), mid = Math.min(1, Math.hypot((q - (C - 1) / 2) / cq, (r - (R - 1) / 2) / cr) / 1.25); if (e(510) < (town ? .18 : .10 + .22 * mid)) { c.T.push(null); continue; }
        const W = town ? 38 + 16 * e(511) : 68 + 26 * e(511), D = town ? 62 + 26 * e(512) : 126 + 40 * e(512), tx = x + (q - (C - 1) / 2) * cu + (e(513) - .5) * (town ? 14 : 8), tz = z + ((R - 1) / 2 - r) * cw + (e(518) - .5) * (town ? 30 : 10), H = Math.round((town ? 30 + 95 * e(514) ** 2 : huge ? (150 + 880 * (1 - mid) ** 1.9) * (.82 + .36 * e(514)) : 190 + 330 * e(514)) / FH) * FH, g = level(tx, tz), base = Math.min(g, level(tx - W / 2, tz - D / 2), level(tx + W / 2, tz - D / 2), level(tx - W / 2, tz + D / 2), level(tx + W / 2, tz + D / 2)) - 10;
        const t = { x: tx, z: tz, W, D, H, q, r, k: e(515) * .999, city: c, roof: g + H, base, up: null }; t.top = t.roof; c.T.push(t);
      }
    }
  }
  if (dreams.size > 900) dreams.clear(); dreams.set(key, c); return c;
}
export function dreamsNear(x, z, r, only = null) { const o = []; for (const L of only ? [only] : [BIG, TOWN]) for (let i = Math.floor((x - r) / L[0]) - 1; i <= Math.ceil((x + r) / L[0]) + 1; i++) for (let j = Math.floor((z - r) / L[1]) - 1; j <= Math.ceil((z + r) / L[1]) + 1; j++) { const c = dreamCell(L, i, j); if (c && Math.hypot(c.x - x, c.z - z) < r && (only || apart(c))) o.push(c); } return o; }
let lastD = [], lastDK = NaN; function dreamTower(x, z) {       // which of them holds this place
  const k = Math.round(x / 400) * 100003 + Math.round(z / 400); if (k !== lastDK) { lastDK = k; lastD = dreamsNear(x, z, 3200).filter(c => Math.abs(c.x - x) < c.hw + 520 && Math.abs(c.z - z) < c.hl + 520); }
  for (const c of lastD) { const q = Math.round((x - c.x) / c.cu + (c.C - 1) / 2), r = Math.round((c.z - z) / c.cw + (c.R - 1) / 2); if (q < 0 || r < 0 || q >= c.C || r >= c.R) continue; const t = c.T[r * c.C + q]; if (t && inT(t, x, z)) return t; } return null;
}
const inT = (t, x, z) => Math.abs(x - t.x) < t.W / 2 && Math.abs(z - t.z) < t.D / 2;
export function towerAt(x, z, y = -1e9) {       // y picks the right step of a stepped tower
  if (realm.on) return null; if (wave.dream) { const d = dreamTower(x, z); if (d && grown(d.x, d.z) < .5) return d; } const t = tower(x, z, y); return t && wave.r < 1e6 && !wave.keep?.has(t.city) && grown(t.x, t.z) < .9 ? null : t;
}
function tower(x, z, y) {
  const c = cityNear(x, z); if (!c) return null; const q = Math.round((x - c.x) / CU + (c.C - 1) / 2), r = Math.round((c.z - z) / CW + (c.R - 1) / 2); if (q < 0 || r < 0 || q >= c.C || r >= c.R) return null;
  let t = c.T[r * c.C + q]; if (!t || !inT(t, x, z)) return null; while (t.up && y > t.roof - .5 && inT(t.up, x, z)) t = t.up; return t;
}
export function towerAhead(x, z, dx, dz, far) { if (realm.on) return null; for (let s = 12; s < far; s += 14) { const t = towerAt(x + dx * s, z + dz * s); if (t) { let lo = s - 14, hi = s; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (towerAt(x + dx * m, z + dz * m) === t) hi = m; else lo = m; } return { t, s: hi }; } } return null; }
// ---- floors: flat, then the last quarter sweeps up into a ramp that points downhill ----
const rise = (t, z) => { const RL = .25 * t.D, u = (t.z - t.D / 2 + RL - z) / RL; return u > 0 ? u * u : 0; };
export function floorOf(t, y) { return Math.max(0, Math.ceil((t.roof - y) / FH)); }       // 0 is the roof
export function plat(x, z, y) { if (realm.on) return -1e9;
  let t = towerAt(x, z), best = -1e9; while (t) { const u = rise(t, z), r = t.roof + RR * u; if (r > y + 1.8) return Math.max(best, t.roof - Math.max(1, Math.ceil((t.roof + RH * u - y - 1.8) / FH)) * FH + RH * u); best = r; t = t.up && inT(t.up, x, z) ? t.up : null; } return best;
}
const sleeps = (x, z) => coast.on && wave.r < 1e6 && grown(x, z) < .5, pierAt = (x, z, y) => sleeps(x, z) ? pierTop(x, z, y) : -1e9;
// roofs you can ride on: js/holes.js fills this in. x, z, y: height, or -1e9
export const roofs = { on: null };
// a stage hangs in the air and is carried from world to world (js/arena.js): while it is there, it is the only floor. y: the height of its top
export const stage = { on: null };
export function surf(x, z, y) { if (stage.on) return stage.on.y; if (realm.on) return realm.on.height(x, z, y); const h = height(x, z), p = plat(x, z, y); let s = p > h ? p : h; if (coast.on) { const c = pierAt(x, z, y); if (c > s) s = c; } if (climb.on) { const c = climb.top(x, z, y); if (c > s) s = c; } { const c = stoneTop(x, z, y); if (c > s) s = c; } if (wave.r < 1e6) { let c = woodTop(x, z, y); if (c > s) s = c; c = ironTop(x, z, y); if (c > s) s = c; } else if (roofs.on) { const c = roofs.on(x, z, y); if (c > s) s = c; } if (!deck.on) return s; const d = deckTop(x, z, y); return d > s ? d : s; }

// ---- the airliner's roof and wings: a surface that moves. p is its middle, f the way it flies, v its speed ----
const vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, copy(q) { return this.set(q.x, q.y, q.z); }, addScaledVector(q, k) { this.x += q.x * k; this.y += q.y * k; this.z += q.z * k; return this; } });
export const deck = { on: false, yaw: 0, p: vec(), f: vec().set(0, 0, -1), v: vec() };
const sm01 = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const DK = {                      // metres, seen from the middle of the jet; the nose is at -z
  nose: 190, front: 150, tail: 188, span: 175, land: 62, rampW: 9, r0: 92, r1: 148, rampH: 18,
  wide: z => z < -150 ? Math.sqrt(Math.max(.03, 1 - ((-150 - z) / 40) ** 2 * .97)) : z > 110 ? 1 - .62 * sm01(110, 188, z) : 1,
  roof: (x, z) => -9 * sm01(11, 30, Math.abs(x)) - (z < -150 ? 27 * ((-150 - z) / 40) ** 2 : 0),
  ramp: z => 18 * Math.min(1, Math.max(0, (-92 - z) / 56)) ** 2,
  wf: x => -58 + (x - 21) / 154 * 112, wb: x => 34 + (x - 21) / 154 * 52, wing: x => -9 * sm01(11, 30, x) + 9 * Math.max(0, (x - 30) / 145),
};
const loc = { x: 0, z: 0 };
export function deckLocal(x, z) { const dx = x - deck.p.x, dz = z - deck.p.z, f = deck.f; loc.z = -(dx * f.x + dz * f.z); loc.x = -dx * f.z + dz * f.x; return loc; }
export function deckRaw(lx, lz, y) {     // height above the deck's zero line, or nothing
  const a = Math.abs(lx); if (a > DK.span || lz < -DK.nose || lz > DK.tail) return -1e9; if (a <= 24 * DK.wide(lz)) { const r = DK.roof(lx, lz); if (a < DK.rampW && lz < -DK.r0 && lz > -DK.r1) { const k = DK.ramp(lz); if (k <= y + 1.8) return Math.max(k, r); } return r; } return a > 20 && lz > DK.wf(a) && lz < DK.wb(a) ? DK.wing(a) : -1e9;
}
export function deckTop(x, z, y) { if (Math.abs(x - deck.p.x) > 270 || Math.abs(z - deck.p.z) > 270) return -1e9; const L = deckLocal(x, z), r = deckRaw(L.x, L.z, y - deck.p.y); return r > -1e8 && deck.p.y + r <= y + 1.8 ? deck.p.y + r : -1e9; }
export const deckPad = (x, z) => { const L = deckLocal(x, z); return Math.abs(L.x) < DK.rampW && L.z < -DK.r0 + 14 && L.z > -DK.r1 ? 1 : 0; };
export function surfNormal(x, z, y, e, out) {
  if (stage.on) { out.x = out.z = 0; out.y = 1; return out; } if (realm.on) return realm.on.normal(x, z, e, out); if (climb.on) { const c = climb.top(x, z, y + .5); if (c > -1e8 && c > height(x, z)) return climb.slope(climb.a, out); } if (coast.on) { const c = pierAt(x, z, y + .5); if (c > -1e8 && c > height(x, z)) return pierSlope(x, z, out); }
  if (roofs.on && wave.r > 1e6) { const c = roofs.on(x, z, y + .5); if (c > height(x, z) && c >= plat(x, z, y)) { const q = .5, g = (a, b) => { const k = roofs.on(x + a, z + b, y + 1.2); return k > -1e8 && Math.abs(k - c) < .8 ? k : c; }, dx = (g(-q, 0) - g(q, 0)) / (2 * q), dz = (g(0, -q) - g(0, q)) / (2 * q), l = Math.hypot(dx, 1, dz); out.x = dx / l; out.y = 1 / l; out.z = dz / l; return out; } }
  if (deck.on) { const d = deckTop(x, z, y); if (d > -1e8 && d > height(x, z) && d >= plat(x, z, y)) { const q = .5, g = (a, b) => { const k = deckTop(x + a, z + b, y + .5); return k > -1e8 ? k : d; }, dx = (g(-q, 0) - g(q, 0)) / (2 * q), dz = (g(0, -q) - g(0, q)) / (2 * q), k = Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6 ? 0 : 1, l = Math.hypot(dx * k, 1, dz * k); out.x = dx * k / l; out.y = 1 / l; out.z = dz * k / l; return out; } }
  { const c = stoneTop(x, z, y + .5); if (c > height(x, z)) { const q = .5, g = (a, b) => { const k = stoneTop(x + a, z + b, y + 1.2); return k > -1e8 && Math.abs(k - c) < .8 ? k : c; }, dx = (g(-q, 0) - g(q, 0)) / (2 * q), dz = (g(0, -q) - g(0, q)) / (2 * q), l = Math.hypot(dx, 1, dz); out.x = dx / l; out.y = 1 / l; out.z = dz / l; return out; } }
  if (wave.r < 1e6) {
    const c = giantHere(x, z, 40); if (c && giantTop(c, x, z, y + .5) > height(x, z)) return giantFeel(c, x, z, e, out);
    const w = woodTop(x, z, y + .5); if (w > height(x, z)) { const q = .4, g = (a, b) => { const k = woodTop(x + a, z + b, y + 1.2); return k > -1e8 && Math.abs(k - w) < .8 ? k : w; }, dx = (g(-q, 0) - g(q, 0)) / (2 * q), dz = (g(0, -q) - g(0, q)) / (2 * q), l = Math.hypot(dx, 1, dz); out.x = dx / l; out.y = 1 / l; out.z = dz / l; return out; }
  }
  const t = towerAt(x, z, y + 1.8); if (t && plat(x, z, y) > height(x, z)) { const RL = .25 * t.D, u = Math.sqrt(rise(t, z)), s = 2 * (y > t.roof - 2 ? RR : RH) * u / RL, l = Math.hypot(1, s); out.x = 0; out.y = 1 / l; out.z = s / l; return out; } return normal(x, z, e, out);
}

// ---- arch walls: one between every two rows of cities. Riding through takes you to the next universe ----
export const wallZ = (x, n) => -n * CZ + 230 * Math.sin(x / 1900 + n * 2.1) + 90 * Math.sin(x / 730 + n);
export const wallBefore = z => Math.floor(-z / CZ + .5);      // number of the nearest wall
export const wallsPassed = (x, z) => { const n = wallBefore(z); return z < wallZ(x, n) ? n : n - 1; };      // which universe this is

// ---- country: meadow, desert, sea, forest and snow, in patches about ten kilometres across. Neighbours always differ ----
export const KINDS = ['meadow', 'desert', 'sea', 'forest', 'snow']; const RX = 2 * CX, RZ = 2 * CZ, W5 = new Float64Array(5), BIO = { sand: 0, snow: 0, wood: 0, sea: 0 }; let RA = 2, PERM = [0, 1, 2, 3, 4];
function layout() { RA = SEED === 1 || hash(3, 1, 440) < .5 ? 2 : 3; PERM = [0, 1, 2, 3, 4]; if (SEED !== 1) for (let k = 4; k > 1; k--) { const q = 1 + (hash(k, 2, 440) * k | 0); [PERM[k], PERM[q]] = [PERM[q], PERM[k]]; } }
const kindAt = (i, m) => PERM[(((i * RA + m) % 5) + 5) % 5];
export function biome(x, z) {           // how much of each kind is here; they add up to one
  const h = 1 - Math.exp(-(x * x + z * z) / 5.5e7), u = (x + h * (2900 * noise(x / 6100 + 5.1, z / 6100, 91) + 620 * noise(x / 1700, z / 1700 + 3.3, 92))) / RX + .5, v = (CZ - z + h * (2500 * noise(x / 6100, z / 6100 + 7.7, 93) + 620 * noise(x / 1700 + 8.8, z / 1700, 94))) / RZ, a = Math.round(u), b = Math.round(v), s = sm(-.034, .034, u - a), t = sm(-.034, .034, v - b);
  W5.fill(0); W5[kindAt(a - 1, b - 1)] += (1 - s) * (1 - t); W5[kindAt(a, b - 1)] += s * (1 - t); W5[kindAt(a - 1, b)] += (1 - s) * t; W5[kindAt(a, b)] += s * t; BIO.sand = W5[1]; BIO.sea = W5[2]; BIO.wood = W5[3]; BIO.snow = W5[4]; return BIO;
}
export const sandAt = (x, z) => realm.on ? 0 : wave.r < 1e6 && grown(x, z) < .5 ? coast.on ? (s => s > 700 ? (isleAt(x, z, s) > .4 ? 1 : 0) : shoreSand(s))(shoreS(x, z)) : 0 : biome(x, z).sand, wallOn = (x, n) => biome(x, wallZ(x, n)).sand < .35;      // no arch walls out in the sand

// ---- summits: hills so high that you look down on cities, seas and clouds. Long climb on one side, long fall on the other ----
const peaks = new Map(), PK = { h: 0, k: 0 };
export function peakCell(i, j) {
  const key = i * 100003 + j; let p = peaks.get(key); if (p !== undefined) return p; const home = i === 0 && j === 0; p = null;
  if (home || ((2 * i + j) & 3) === 0) { const h = n => hash(i, j, n); p = home ? { x: 0, z: 115, H: 1040, up: 2600, dn: 2170 } : { x: i * CX + (h(431) - .5) * 1000, z: (j + .5) * CZ - 200 + 200 * h(432), H: 760 + 210 * h(433), up: 2450, dn: 2100 }; Object.assign(p, { id: 'p' + key, home, kind: 'peak', name: peakName(h(434), h(435)), ramps: [], y: 0 }); const zr = home ? -600 : p.z - 40, i0 = Math.round(p.x / LANE); for (let k = -4; k <= 4; k += 2) p.ramps.push(mk(laneX(i0 + k, zr), zr, 44, 98, 18, 0, true)); for (let k = -3; k <= 3; k += 2) p.ramps.push(mk(laneX(i0 + k, zr - 190), zr - 190, 27, 68, 14, 0, false)); }
  if (peaks.size > 4000) peaks.clear(); peaks.set(key, p); return p;
}
const slide = (t, a, b) => { const s = 1 / (1 - (a + b) / 2); return t >= 1 ? 0 : t < a ? 1 - s * t * t / (2 * a) : t < 1 - b ? 1 - s * (t - a / 2) : s * (1 - t) * (1 - t) / (2 * b); };      // rounded top, even slope, rounded foot
// ---- castles: each on a hill of its own, flat on top. Only in riding country, never in the green world ----
const castles = new Map(), AX = 3100, AZ = 3300, FORT = { k: 0, d: 0 }; let bare = false, lastA = null, lastAK = NaN;
export function castleCell(i, j) {
  const key = i * 100003 + j; let c = castles.get(key); if (c !== undefined) return c; const h = n => hash(i * 5 + 2, j * 5 + 1, n), was = bare; bare = true; c = null; const first = i === -1 && j === -1;
  if (first || h(601) < .78) for (let k = 0; k < 4 && !c; k++) {
    const x = first ? -1690 : (i + .5 + (h(602 + k) - .5) * .46) * AX, z = first ? -1640 : (j + .5 + (h(612 + k) - .5) * .46) * AZ, R = 480; if (Math.abs(z - wallZ(x, wallBefore(z))) < 700) continue; let bad = 0; for (const [a, b] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R], [350, 350], [-350, 350], [350, -350], [-350, -350]]) if (cityMask(x + a, z + b) > 0 || summit(x + a, z + b).h > (first ? 240 : 60)) bad = 1; if (bad) continue;
    const B = biome(x, z), id = first ? 'fairy' : B.sand > .45 ? 'sun' : B.snow > .45 ? 'ice' : B.wood > .5 ? (h(621) < .5 ? 'ruin' : h(621) < .8 ? 'fort' : 'fairy') : ['fairy', 'fort', 'ruin', 'east'][h(621) * 4 | 0], P = PLANS[byId[id]], up = node(x, z + 440)[0] + GRADE * (z + 440), y = Math.max(GRADE * z + node(x, z)[0] + P.H, up + 8), yaw = first ? .34 : (h(622) - .5) * .5;
    c = { kind: 'castle', id: 'k' + key, i, j, x, z, y, k: byId[id], R: P.R + 14, W: 330, yaw, c: Math.cos(yaw), s: Math.sin(yaw), tall: P.tall, name: castleName(h(623), h(624)), ramps: [] };
    for (const u of [-64, 64]) { const v = -470, X = x + u * c.c - v * c.s, Z = z - u * c.s - v * c.c; c.ramps.push(mk(X, Z, 30, 78, 14, -yaw, true)); }
  }
  bare = was; if (castles.size > 3000) castles.clear(); castles.set(key, c); return c;
}
// the castle whose hill this place is on. FORT.k: 1 on the flat top, falling to 0 at the foot of the hill
export function castleAt(x, z) {
  if (bare) { FORT.k = 0; return null; } const i = Math.floor(x / AX), j = Math.floor(z / AZ), k = i * 100003 + j; if (k !== lastAK) { lastA = castleCell(i, j); lastAK = k; } const c = lastA; FORT.k = 0; if (!c) return null; const d = FORT.d = Math.hypot(x - c.x, z - c.z); if (d >= c.R + c.W) return null; FORT.k = 1 - sm(c.R, c.R + c.W, d); return c;
}
// ---- villages, ruins and colourless lands of the green world (wildmap.js). They sleep under the hill all the time: their flat ground is part of what rampPart() gives, so maps never have to be drawn again ----
const wilds = new Map(), WX = 1500, WZ = 1600, WW = 230, WQ = { k: 0, d: 0 }; let lastW = null, lastWK = NaN, seeking = false;
export function wildCell(i, j) {
  const key = i * 100003 + j; let c = wilds.get(key); if (c !== undefined) return c; const h = n => hash(i * 7 + 3, j * 7 + 2, n); c = null; seeking = true;
  if (h(701) < .94) for (let t = 0; t < 7 && !c; t++) {
    const x = (i + .5 + (h(710 + t) - .5) * .43) * WX, z = (j + .5 + (h(720 + t) - .5) * .46) * WZ; let bad = cityMask(x, z) > 0 || Math.abs(z - wallZ(x, wallBefore(z))) < 260, lo = 1e9, hi = -1e9, sum = 0;
    for (let n = 0; n < 9 && !bad; n++) { const a = n * .7854, r = n < 8 ? 175 : 0, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, N = node(X, Z), e = N[0]; if (cityMask(X, Z) > 0 || summit(X, Z).h > 40 || castleAt(X, Z)) bad = true; lo = Math.min(lo, e); hi = Math.max(hi, e); sum += e; } if (bad || hi - lo > 38) continue;          // a lake is fine: then it stands on an island
    const f = h(702), g = h(703), id = f < .54 ? ['market', 'pond', 'stone', 'hamlet'][g * 4 | 0] : f < .78 ? ['blocks', 'halls'][g * 2 | 0] : 'grey', P = WILD[wildId[id]], yaw = (h(704) - .5) * 1.5;
    c = { id: 'w' + key, i, j, x, z, y: GRADE * z + Math.max(sum / 9, lo + (hi - lo) * .4) + 2, k: wildId[id], kind: P.kind, R: P.R + 8, yaw, c: Math.cos(yaw), s: Math.sin(yaw), seed: h(705), far: P.far || 0, name: wildName(P.kind, h(706), h(707)) };
  }
  seeking = false; if (wilds.size > 3000) wilds.clear(); wilds.set(key, c); return c;
}
// the one whose ground this is: WQ.k is 1 on the flat, falling to 0 where the hill goes on. pad: that much further out still counts
function wildLand(x, z, pad = WW) { if (seeking) return null; const i = Math.floor(x / WX), j = Math.floor(z / WZ), k = i * 100003 + j; if (k !== lastWK) { lastW = wildCell(i, j); lastWK = k; } const c = lastW; if (!c || hill && Math.hypot(c.x - hill.x, c.z - hill.z) < 1400 + c.R + WW) return null; const d = WQ.d = Math.hypot(x - c.x, z - c.z); if (d >= c.R + pad) return null; WQ.k = 1 - sm(c.R, c.R + WW, d); return c; }
// is it there right now? Only while the green world lies over the hill, away from its start, the shore, the giant and the great cities
// the road up the giant begins on the grass: its first 1.4 km stay clear of villages and ruins
const byRoad = (c, s) => { const P = climb.src; if (!P) return false; for (let i = 0; i <= 140; i += 4) if (Math.hypot(c.x - s.x - P[3 * i], c.z - s.z - P[3 * i + 2]) < c.R + 60) return true; return false; };
const offRoad = c => { const s = wave.spire; if (!s || !climb.src) return true; if (c.sp !== s) { c.sp = s; c.road = byRoad(c, s); } return !c.road; };
const awake = c => wave.r < 1e6 && wave.start && grown(c.x, c.z) < .5 && Math.hypot(c.x - wave.start.x, c.z - wave.start.z) > 330 + c.R && !(hill && Math.hypot(c.x - hill.x, c.z - hill.z) < 1400 + c.R + WW) && (!wave.spire || Math.hypot(c.x - wave.spire.x, c.z - wave.spire.z) > 2350 + c.R) && offRoad(c) && inland(c.x, c.z, c.R + 60);
// has the ground round c come to rest, out to R metres? Only then may anything be planted there: short bumps and ramps sink away while the green world opens
export function restful(c, R) { if (realm.on || quake.k > 0 || grown(c.x, c.z) > .0005) return false; for (let i = 0; i < 8; i++) if (grown(c.x + Math.sin(i * .7854) * R, c.z + Math.cos(i * .7854) * R) > .0005) return false; return true; }
export function wildHere(x, z, pad = 0) { if (wave.r > 1e6 || realm.on) return null; const c = wildLand(x, z, pad); return c && awake(c) ? c : null; }
export function wildsNear(x, z, r) { const o = []; if (wave.r > 1e6) return o; for (let i = Math.floor((x - r) / WX); i <= Math.floor((x + r) / WX); i++) for (let j = Math.floor((z - r) / WZ); j <= Math.floor((z + r) / WZ); j++) { const c = wildCell(i, j); if (c && Math.hypot(c.x - x, c.z - z) < r && awake(c)) { if (c.big === undefined) { c.big = false; for (const b of dreamsNear(c.x, c.z, 3000, BIG)) if (Math.abs(b.x - c.x) < b.hw + c.R + 60 && Math.abs(b.z - c.z) < b.hl + c.R + 60) c.big = b; } if (!c.big || Math.hypot(c.big.x - wave.start.x, c.big.z - wave.start.z) <= 4300 + c.big.hw) o.push(c); } } return o; }
const woodTop = (x, z, y) => { const c = wildHere(x, z); return c ? wildTop(c, x, z, y) : -1e9; };
// ---- the giant machines and bones of an earlier age, half sunk into the green world (relicmap.js says how each is built, relics.js draws them) ----
const giants = new Map(), OX = 880, OZ = 860, g4 = {}, NAMES = ['The Split Halo', 'The Open Hand', 'The Deaf Ear', 'The Long Spine', 'The Last Drill', 'The Kneeling Walker', 'The Listening Mast', 'The Iron Seeds', 'The Giant Skull', 'The Broken Dam', 'The Old Whale']; // how often each is tried first
const FIRST = [8, 10, 1, 5, 8, 0, 3, 2, 9, 10, 4, 1, 6, 8, 5, 7]; let lastG = null, lastGK = NaN; const MELT = 1.3;          // metres over which the foot of such a road and the grass run into each other
export const gtop = { k: 1, pad: 0, d: null, kerb: 0 };
const still = (x, z) => solid(x, z) - rampPart();                // the green world's own ground, whatever lies over it now
export function giantCell(i, j) {
  const key = i * 100003 + j; let c = giants.get(key); if (c !== undefined) return c; const h = n => hash(i * 5 + 1, j * 11 + 4, n), was = { ...ramp }, wasSoft = soft; c = null;
  if (h(801) < .90) for (let t = 0; t < 22 && !c; t++) {
    const k = FIRST[(h(802) * FIRST.length + t * 5 | 0) % FIRST.length], P = RELIC[k], a = h(803), m = Math.min(405 / P.R, (t > 15 ? .52 : t > 8 ? .72 : 1) * (P.id === 'mast' ? 1.7 + .5 * a : P.id === 'pods' ? 1.9 + 1.2 * a : 2.0 + 1.1 * a)), R = P.R * m, x = (i + .5) * OX + (h(810 + t) - .5) * (OX - 2 * R - 40), z = (j + .5) * OZ + (h(820 + t) - .5) * (OZ - 2 * R - 40), yaw = ((h(804) + t * .37) % 1 - .5) * 1.9, C = Math.cos(yaw), S = Math.sin(yaw);
    let bad = false; for (let a = Math.floor((x - 700) / WX); a <= Math.floor((x + 700) / WX) && !bad; a++) for (let b = Math.floor((z - 700) / WZ); b <= Math.floor((z + 700) / WZ); b++) { const w = wildCell(a, b); if (w && Math.hypot(w.x - x, w.z - z) < w.R + R + 70) { bad = true; break; } } if (bad) continue;
    const at = (u, v) => [x + (u * C - v * S) * m, z - (u * S + v * C) * m]; let lo = 1e9; for (let n = 0; n < 7 && !bad; n++) { const a = n * 1.0472, r = n < 6 ? R * .62 : 0, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, N = node(X, Z); if (N[1] > .03) { bad = true; break; } const g = still(X, Z) - GRADE * Z; lo = Math.min(lo, g); } if (bad) continue;
    let y = 1e9; for (const d of P.decks) if (d.h0 === 0) { const u = d.u - Math.sin(d.a) * d.d / 2, v = d.v - Math.cos(d.a) * d.d / 2, [X, Z] = at(u, v); if (node(X, Z)[1] > .03) { bad = true; break; } y = Math.min(y, still(X, Z) - GRADE * (Z - z)); } y -= .2;
    // and no cliff right in front of the way up: its foot has to come out of the grass, not hang in the air
    for (const d of P.decks) if (d.h0 === 0 && !bad) for (const e of [7, 14]) { const [X, Z] = at(d.u - Math.sin(d.a) * (d.d / 2 + e), d.v - Math.cos(d.a) * (d.d / 2 + e)); if (still(X, Z) - GRADE * (Z - z) < y - e * .17 * m - .6) bad = true; }
    if (bad || y - GRADE * z > lo + 11 * m) continue;
    // the hill may swallow a part of it, but never the way up or its end
    let under = 0; for (const d of P.decks) { const [X, Z] = at(d.u + Math.sin(d.a) * d.d / 2, d.v + Math.cos(d.a) * d.d / 2), o = y + GRADE * (Z - z) + d.h1 * m - still(X, Z); if (o < 0) under++; if (d.boost && o < 5 * m) bad = true; } if (bad || under > P.decks.length * .34) continue;
    c = { id: 'g' + key, i, j, x, z, y, k, kind: P.id, R, m, yaw, c: C, s: S, seed: h(805), tall: P.tall * m, name: NAMES[k], old: null };
  }
  Object.assign(ramp, was); soft = wasSoft; if (giants.size > 3000) giants.clear(); giants.set(key, c); return c;
}
const roused = c => wave.r < 1e6 && wave.start && grown(c.x, c.z) < .5 && Math.hypot(c.x - wave.start.x, c.z - wave.start.z) > 420 + c.R && (!wave.spire || Math.hypot(c.x - wave.spire.x, c.z - wave.spire.z) > 2450 + c.R) && offRoad(c) && inland(c.x, c.z, c.R + 40) && free(c) && !kept(c);
// a city of the hill that still stands far out in the green world: nothing else may stand on its ground
const kept = c => { if (!wave.keep?.size) return false; if (!c.old) c.old = citiesNear(c.x, c.z, 3600).filter(q => !q.dream && Math.abs(q.x - c.x) < q.hw + c.R + 50 && Math.abs(q.z - c.z) < q.hl + c.R + 50); return c.old.some(q => wave.keep.has(q)); };
const free = c => { if (c.free === undefined) { c.free = true; for (const L of [BIG, TOWN]) for (const b of dreamsNear(c.x, c.z, 3000, L)) if (Math.abs(b.x - c.x) < b.hw + c.R + 60 && Math.abs(b.z - c.z) < b.hl + c.R + 60) c.free = false; } return c.free; };
export function giantHere(x, z, pad = 0) { if (wave.r > 1e6 || realm.on) return null; const i = Math.floor(x / OX), j = Math.floor(z / OZ), k = i * 100003 + j; if (k !== lastGK) { lastG = giantCell(i, j); lastGK = k; } const c = lastG; return c && Math.hypot(x - c.x, z - c.z) < c.R + pad && roused(c) ? c : null; }
export function giantsNear(x, z, r) { const o = []; if (wave.r > 1e6) return o; for (let i = Math.floor((x - r) / OX); i <= Math.floor((x + r) / OX); i++) for (let j = Math.floor((z - r) / OZ); j <= Math.floor((z + r) / OZ); j++) { const c = giantCell(i, j); if (c && Math.hypot(c.x - x, c.z - z) < r && roused(c)) o.push(c); } return o; }
const plot = (c, x, z) => { const dx = (x - c.x) / c.m, dz = (z - c.z) / c.m; return [dx * c.c - dz * c.s, -dx * c.s - dz * c.c]; }, baseOf = (c, z) => c.y + GRADE * (z - c.z);
export function giantTop(c, x, z, y) { const [u, v] = plot(c, x, z), b = baseOf(c, z); let best = -1e9; gtop.pad = 0; gtop.d = null; const R = RELIC[c.k]; for (const d of R.way) { const X = u - d.u, Y = v - d.v; if (Math.abs(X) + Math.abs(Y) > d.d + d.w) continue; const p = X * d.c - Y * d.s, e = Math.abs(p) - d.w / 2; if (e > 0) continue; const t = (X * d.s + Y * d.c + d.d / 2 + p * d.m0) / (d.d - p * (d.m1 - d.m0)); if (t < -1e-6 || t > 1.000001) continue; let h = b + c.m * (d.h0 + (d.h1 - d.h0) * t), k = 1; if (d.foot) { const g = height(x, z), q = h - g; if (q < -MELT) continue; if (q < MELT) { k = (q + MELT) / (2 * MELT); h = Math.max(h, g) + (MELT - Math.abs(q)) ** 2 / (4 * MELT) + .001; } } if (h > y + 1.8 || h <= best) continue; best = h; gtop.k = k; gtop.pad = d.boost ? 2 : 0; gtop.d = d; gtop.kerb = -e * c.m; gtop.side = Math.sign(p); gtop.a = d.a; }
  if (best < -1e8) for (const d of R.caps) { gtop.k = 1; if (Math.abs(d.u - u) + Math.abs(d.v - v) > d.d + d.w || outBox(d, u, v, g4) > 0) continue; const h = b + c.m * d.h0; if (h > y + 1.8 || h <= best) continue; best = h; gtop.d = d; gtop.kerb = -g4.e * c.m; gtop.side = Math.sign(g4.p); gtop.a = d.a; } return best; }
// is this place on the way up one of them, pad metres beside it counted in, or right in front of its foot? Where the road runs high overhead it does not matter
export function giantWay(c, x, z, pad) { const [u, v] = plot(c, x, z), W = RELIC[c.k].way, e = pad / c.m; for (let i = 0; i < W.length; i++) { const d = W[i]; if (d.h0 * c.m > 24) continue; const X = u - d.u, Y = v - d.v, p = X * d.c - Y * d.s, q = X * d.s + Y * d.c; if (Math.abs(p) < d.w / 2 + e && q < d.d / 2 + e && q > -d.d / 2 - (d.foot ? 34 / c.m : e)) return true; } return false; }
// the way the wheels feel it: the slope of the road itself, not of the grass far below
function giantSlope(c, out) { const d = gtop.d, s = (d.h1 - d.h0) / d.d, S = Math.sin(d.a), C = Math.cos(d.a), gx = s * (S * c.c - C * c.s), gz = GRADE - s * (S * c.s + C * c.c), l = Math.hypot(gx, 1, gz); out.x = -gx / l; out.y = 1 / l; out.z = -gz / l; return out; }
function giantFeel(c, x, z, e, out) { const k = gtop.k; giantSlope(c, out); if (k >= 1) return out; const a = out.x, b = out.y, q = out.z; normal(x, z, e, out); out.x = out.x * (1 - k) + a * k; out.y = out.y * (1 - k) + b * k; out.z = out.z * (1 - k) + q * k; const l = Math.hypot(out.x, out.y, out.z); out.x /= l; out.y /= l; out.z /= l; return out; }
// something r wide with its feet at p, tall high, is pushed out of the walls of a machine. n: which way out
export function giantPush(c, p, r, tall, n = null) {
  let [u, v] = plot(c, p.x, p.z), hit = null, nu = 0, nv = 0; const m = c.m, y = (p.y - baseOf(c, p.z)) / m, R = r / m, H = tall / m; for (const s of RELIC[c.k].solid) { if (y > s.y1 - 1.3 / m || y + H < s.y0 && s.y0 > 0) continue; if (s.r) { const a = u - s.u, b = v - s.v, d = Math.hypot(a, b) || 1; if (d >= s.r + R) continue; nu = a / d; nv = b / d; u = s.u + nu * (s.r + R); v = s.v + nv * (s.r + R); hit = s; continue; }
    const o = outBox(s, u, v, g4); if (o >= R) continue; let a = 0, b = 0; if (g4.e > 0 && g4.f > 0) { a = g4.e / o * Math.sign(g4.p); b = g4.f / o * Math.sign(g4.q); } else if (g4.e > g4.f) a = Math.sign(g4.p) || 1; else b = Math.sign(g4.q) || 1; nu = a * g4.c + b * g4.s; nv = -a * g4.s + b * g4.c; u += nu * (R - o); v += nv * (R - o); hit = s; }
  if (hit) { p.x = c.x + (u * c.c - v * c.s) * m; p.z = c.z - (u * c.s + v * c.c) * m; if (n) { n.x = nu * c.c - nv * c.s; n.z = -nu * c.s - nv * c.c; } } return hit;
}
const ironTop = (x, z, y) => { const c = giantHere(x, z, 40); return c ? giantTop(c, x, z, y) : -1e9; };
// is there a village about 2 km down the way from (x, z), left of the road, where the first ride of the green world leads? 1 when it lies well in view, 0 when there is none
export function townAhead(x, z, a = .50, D = 2050) { const tw = { x: x - Math.sin(.235) * 6900, z: z - Math.cos(.235) * 6900 }; const X = x - Math.sin(a) * D, Z = z - Math.cos(a) * D, r = 900; let n = 0; for (let i = Math.floor((X - r) / WX); i <= Math.floor((X + r) / WX); i++) for (let j = Math.floor((Z - r) / WZ); j <= Math.floor((Z + r) / WZ); j++) { const c = wildCell(i, j); if (!c || c.kind !== 'village' || Math.hypot(c.x - x, c.z - z) < 1400 + c.R + WW + 30 || byRoad(c, tw)) continue; const d = Math.hypot(c.x - X, c.z - Z); if (d >= r || dreamsNear(c.x, c.z, 3000, BIG).some(b => Math.abs(b.x - c.x) < b.hw + c.R + 60 && Math.abs(b.z - c.z) < b.hl + c.R + 60)) continue; n = Math.max(n, 1 - .5 * d / r); } return n; }
// and how many of the giant machines would stand in view of somebody who arrives at (x, z) and looks towards the tower? 0 to 2.4
export function giantsAhead(x, z) {
  const tw = { x: x - Math.sin(.235) * 6900, z: z - Math.cos(.235) * 6900 }, look = (X, Z, m) => { const d = Math.hypot(X - x, Z - z), a = Math.atan2(x - X, z - Z); return d > 720 - m && d < 2500 + m && a > -.30 - m / d && a < .88 + m / d ? d : 0; }; let n = 0;
  for (let i = Math.floor((x - 2400) / OX); i <= Math.floor((x + 1300) / OX); i++) for (let j = Math.floor((z - 2900) / OZ); j <= Math.floor(z / OZ); j++) { if (!look((i + .5) * OX, (j + .5) * OZ, 430)) continue; const c = giantCell(i, j); if (!c) continue; const d = look(c.x, c.z, 0); if (!d || d < 520 + c.R || Math.hypot(c.x - tw.x, c.z - tw.z) < 2450 + c.R || byRoad(c, tw) || !free(c)) continue; n += (1 - .35 * Math.abs(d - 1250) / 1250) * Math.min(1.2, c.tall / 170); }
  return Math.min(n, 2.4);
}
export const standing = c => wave.r > 1e6 || grown(c.x, c.z) > .5;
const stoneTop = (x, z, y) => { const c = castleAt(x, z); return c && FORT.d < c.R + 6 && standing(c) ? castleTop(c, x, z, y) : -1e9; };
export function castlesNear(x, z, r) { const o = []; for (let i = Math.floor((x - r) / AX); i <= Math.floor((x + r) / AX); i++) for (let j = Math.floor((z - r) / AZ); j <= Math.floor((z + r) / AZ); j++) { const c = castleCell(i, j); if (c && Math.hypot(c.x - x, c.z - z) < r) o.push(c); } return o; }
// for everyone looking for open ground: a castle's hill counts as a summit
export function peakAt(x, z) { const c = castleAt(x, z), p = summit(x, z); if (c && p.h < 400) p.h = 400; return p; }
function summit(x, z) {
  PK.h = PK.k = 0; const i = Math.round(x / CX), c = Math.floor(z / CZ); for (let j = c; j <= c + 1; j++) { const p = peakCell(i, j); if (!p) continue; const dz = z - p.z, t = dz > 0 ? dz / p.up : -dz / p.dn; if (t >= 1) continue; const ax = Math.abs(x - p.x + (460 * noise(z / 1500, i * 3.7 + j, 98) + 170 * noise(z / 460, i * 3.7 + j, 101)) * sm(0, .35, t)), k = (1 - sm(520 - 160 * t, 2350 - 700 * t * t, ax)) * slide(t, p.home && dz<0 ? .061 : .2, .31); if (k > PK.k) { PK.k = k; PK.h = k * p.H * (1 + .07 * noise(x / 620, z / 620, 99)); } } return PK;
}
export function peaksNear(x, z, r) { const o = []; for (let i = Math.floor((x - r) / CX); i <= Math.ceil((x + r) / CX); i++) for (let j = Math.floor((z - r) / CZ) - 1; j <= Math.floor((z + r) / CZ) + 1; j++) { const p = peakCell(i, j); if (p && Math.hypot(p.x - x, p.z - z) < r) o.push(p); } return o; }

// ---- the lie of the land ----
export const REL = { sand: 0, snow: 0, wood: 0, peak: 0, fort: 0 };           // what relief() found out along the way
export function relief(x, z) {        // metres above the endless slope: farmland, sea below zero, mountains, summits
  const cs = castleAt(x, z), fk = cs ? FORT.k : 0, { sand, snow, wood, sea } = biome(x, z), a = noise(x / 15000 + 3.3, z / 15000 + 1.7, 71), b = noise(x / 5200, z / 5200, 72), c = noise(x / 1900, z / 1900, 73); let e = (a * .75 + b * .62 + c * .20 + .06) * 420 + 95 - 300 * sea + 130 * sand, r = 0;
  if (e > 0) { const m = sm(.02, .45, noise(x / 17000 + 8.1, z / 17000, 74) + .30 * b + .22 * snow), q = 1 - Math.abs(noise(x / 5400, z / 5400, 75)); r = m * q * q * RULES.mountains * sm(20, 230, e) * (1 - .92 * sand); e *= .22; } else e = Math.max(e * 1.4, -400);
  const home = Math.exp(-((x / 1500) ** 2) - (((z + 500) / 2100) ** 2)), dx = (x - 1600) / 5350, dz = (z + 7380) / 3130, bay = 1 - dx * dx - dz * dz + .26 * noise(x / 1100, z / 1100, 76) + .09 * noise(x / 460, z / 510, 77); const pk = summit(x, z), ph = pk.h, near = sm(0, .10, pk.k); e = lerp(e + r * (1 - near), 40, home); if (sand > 0 && e < 16) e = lerp(e, 16, sm(.3, .7, sand)); if (bay > 0) e = lerp(e, -170, sm(0, .5, bay));
  // Broad low headlands flank the starting bay. Both mesh resolutions
  // sample this contour, including the surf transition on its far edge.
  if (z < -1450 && z > -4660 && Math.abs(x)<2950) {
    const coast = 1-sm(1780,2850,Math.abs(x)+335*noise(x/810,z/610,84));
    const land = coast*sm(-4660,-3760,z)*(1-sm(-2100,-1450,z));
    e=lerp(e,32+20*noise(x/450,z/400,87),land);
  }
  const cm = cityMask(x, z); if (cm > 0) e = lerp(e, 30, cm); if (ph > 0) e = (e < 34 ? lerp(e, 34, near) : e) + ph * (1 - cm); if (cs) e = lerp(Math.max(e, -60 * (1 - fk)), cs.y - GRADE * z, fk); REL.fort = fk; REL.sand = sand * sm(-35, 1, e); REL.snow = snow; REL.wood = wood; REL.peak = ph; return e;
}
// Downhill is -Z. The second harmonic shortens the lee without a cusp.
function dunes(x, z) {
  const swell = noise(x / 1800, z / 2100, 95);
  const bend = 92 * noise(x / 780, z / 1700, 96);
  const phase = (bend - z + .18 * x) * (2 * Math.PI / 720);
  const ridge = Math.cos(phase) + .14 * Math.sin(2 * phase);
  const shoulder = Math.cos((-.43 * x - z + 65 * swell) * (2 * Math.PI / 465));
  return (30 + 5 * swell) * ridge + 6 * shoulder + 6 * swell - 3;
}
const TERRACE = 1500, POOL = 700, out = new Float64Array(3);
function node(x, z) {                 // everything smooth: height above the plain slope, sea amount, city amount
  const cm = cityMask(x, z), e = relief(x, z), { sand, peak } = REL, sea = 1 - sm(-46, 0, e), wild = (1 - .85 * cm) * (1 - REL.fort);
  const big = 24 * noise(x / 800, z / 860, 1) + 11 * noise(x / 330 + 9.1, z / 360, 2), w = z + 200 * noise(x / 900, z / 1500, 3), t = w / TERRACE, k = Math.floor(t), f = t - k, tall = 74 * (.3 + .9 * hash(k, 0, 5)), step = tall * (sm(.42, .56, f) - f);
  let roll = big + step * (1 - .8 * sm(20, 160, peak)); if (sand > .02) roll = lerp(roll, dunes(x, z), sm(.15, .75, sand)); let H = Math.max(e, 0) + roll * wild; if (sea > 0) { const p = z / POOL, q = p - Math.floor(p); H = lerp(H, GRADE * POOL * (sm(.34, .66, q) - q), sea); }     // the sea steps down the hill: flat pools joined by long water slides
  out[0] = H; out[1] = sea; out[2] = cm; return out;
}
const NS = 20, NC = 16, chunks = new Map(); export const chunksOut = { on: null };          // a worker passes on what it has worked out (js/hillwork.js)
const trim = () => { if (chunks.size > 260) for (const q of [...chunks.keys()].slice(0, 90)) chunks.delete(q); }; export const giveChunk = (k, c) => { if (chunks.has(k)) return; trim(); chunks.set(k, c); };
function chunk(ci, cj) { const k = ci * 1000003 + cj; let c = chunks.get(k); if (c) return c; const n = NC + 3; c = new Float32Array(n * n * 3); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { node((ci * NC + i - 1) * NS, (cj * NC + j - 1) * NS); c.set(out, (j * n + i) * 3); } trim(); chunks.set(k, c); lastK = NaN; chunksOut.on?.(k, c); return c; }
let lastK = NaN, lastB = null; const M = { h: 0, sea: 0, city: 0 };
function macro(x, z) {                // smooth cubic blend of the nodes
  const X = x / NS, Z = z / NS, ix = Math.floor(X), iz = Math.floor(Z), ci = ix >> 4, cj = iz >> 4, k = ci * 1000003 + cj; if (k !== lastK) { lastB = chunk(ci, cj); lastK = k; } const c = lastB, n = NC + 3, u = X - ix, v = Z - iz, i0 = ix - ci * NC, j0 = iz - cj * NC;
  const u1 = 1 - u, a0 = u1 * u1 * u1 / 6, a1 = (3 * u * u * u - 6 * u * u + 4) / 6, a2 = (-3 * u * u * u + 3 * u * u + 3 * u + 1) / 6, a3 = u * u * u / 6, v1 = 1 - v; let h = 0, s = 0, t = 0;
  for (let j = 0; j < 4; j++) { const w = j === 0 ? v1 * v1 * v1 / 6 : j === 1 ? (3 * v * v * v - 6 * v * v + 4) / 6 : j === 2 ? (-3 * v * v * v + 3 * v * v + 3 * v + 1) / 6 : v * v * v / 6, o = ((j0 + j) * n + i0) * 3; h += w * (c[o] * a0 + c[o + 3] * a1 + c[o + 6] * a2 + c[o + 9] * a3); s += w * (c[o + 1] * a0 + c[o + 4] * a1 + c[o + 7] * a2 + c[o + 10] * a3); t += w * (c[o + 2] * a0 + c[o + 5] * a1 + c[o + 8] * a2 + c[o + 11] * a3); }
  M.h = h; M.sea = s; M.city = t; return M;
}
const level = (x, z) => GRADE * z + node(x, z)[0]; export { level };

// ---- faint riding lines ----
const LANE = RULES.laneGap, JZ = RULES.jumpGap;
export const laneX = (i, z) => i * LANE + 58 * noise(z / 640, i * 7.31, 11) + 14 * noise(z / 230, i * 3.7, 12);
export function lane(x, z) { const i0 = Math.round(x / LANE); let bi = i0, bd = 1e9; for (let i = i0 - 1; i <= i0 + 1; i++) { const d = x - laneX(i, z); if (Math.abs(d) < Math.abs(bd)) { bd = d; bi = i; } } return { i: bi, d: bd }; }

// ---- ramps ----
const mk = (x, z, H, L, W, a = 0, mega = false, D = 0) => ({ x, z, H, L, W, B: H * .8, D, s: Math.sin(a), c: Math.cos(a), mega, big: H > 20 ? 2 : H > 9 ? 1 : 0, key: Math.round(x) * 7 + Math.round(z) });
function laneJump(i, j) {
  const r = hash(i, j, 31), R = RULES.ramps; if (r < R.none || (Math.abs(i) < 2 && j > -2)) return null; const z = (j + .3 + .4 * hash(i, j, 34)) * JZ, q = hash(i, j, 35), off = hash(i, j, 33) < .3, x = laneX(i, z) + (off ? (hash(i, j, 37) - .5) * 80 : 0);
  if (cityMask(x, z) > .01 || Math.abs(z - wallZ(x, Math.max(1, wallBefore(z)))) < 520 && z < -CZ / 2) return null; for (const b of [0, 700]) { const c = castleCell(Math.floor(x / AX), Math.floor((z - b) / AZ)); if (c && Math.abs(x - c.x) < 520 && z - c.z < 1150 && z - c.z > -560) return null; } for (const b of [0, 1]) { const p = peakCell(Math.round(x / CX), Math.floor(z / CZ) + b); if (p && Math.abs(x - p.x) < 900 && Math.abs(z - p.ramps[0].z) < 600) return null; } const a = Math.atan2(laneX(i, z - 20) - laneX(i, z + 20), 40) * (off ? .4 : 1);
  return r < R.small ? mk(x, z, 4.5 + 3 * q, (4.5 + 3 * q) * 3.6, 7.5, a) : r < R.medium ? mk(x, z, 11 + 6 * q, (11 + 6 * q) * 2.75, 11, a, false, 12) : r < R.big ? mk(x, z, 24 + 10 * q, (24 + 10 * q) * 2.45, 15, a, false, 26) : mk(x, z, 46 + 8 * q, (46 + 8 * q) * 2.15, 18, a, true, 34);
}
const cells = new Map(); let lastJ = null, lastJK = NaN;
function rampsIn(x, z) {              // all ramps that can touch this patch
  const i = Math.round(x / LANE), j = Math.floor(z / JZ), k = i * 100003 + j; if (k === lastJK && lastJ) return lastJ; let L = cells.get(k);
  if (!L) {
    L = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 2; b++) { const J = laneJump(a, b); if (J) L.push(J); } const xa = (i - .5) * LANE - 100, xb = (i + .5) * LANE + 100, za = j * JZ - 190, zb = (j + 1) * JZ + 190, add = J => { if (J.x > xa && J.x < xb && J.z > za && J.z < zb) L.push(J); };
    for (const a of [Math.floor(za / CZ), Math.floor(zb / CZ)]) { const c = cityCell(Math.round(x / CX), a); if (c) c.ramps.forEach(add); for (const b of [0, 1]) peakCell(Math.round(x / CX), a + b)?.ramps.forEach(add); } for (const a of new Set([Math.floor(xa / AX), Math.floor(xb / AX)])) for (let b = Math.floor((za - 700) / AZ); b <= Math.floor(zb / AZ); b++) castleCell(a, b)?.ramps.forEach(add); const n = wallBefore(z); if (RULES.arches && n > 0) for (let b = Math.floor(xa / BAY); b <= Math.floor(xb / BAY); b++) { const X = (b + .5) * BAY; if (wallOn(X, n)) add(mk(X, wallZ(X, n) + 300, 44, 98, 18, 0, true)); }
    L = [...new Set(L)]; if (cells.size > 5000) cells.clear(); cells.set(k, L);
  }
  lastJ = L; lastJK = k; return L;
}
export function jumpsNear(x, z, r) { const o = new Map(); for (let a = x - r; a <= x + r; a += LANE) for (let b = z - r; b <= z + r; b += JZ) for (const J of rampsIn(a, b)) if (Math.hypot(J.x - x, J.z - z) < r) o.set(J.key, J); return [...o.values()]; }
const ramp = { h: 0, mat: 0, edge: 0, pad: 0, flat: 0, bowl: 0, mega: false };
function rampAt(x, z) {
  ramp.h = ramp.mat = ramp.edge = ramp.flat = ramp.bowl = 0; ramp.mega = false;
  for (const J of rampsIn(x, z)) {
    const dx = x - J.x, dz = z - J.z, v = dx * J.c + dz * J.s, u = dx * J.s - dz * J.c, av = v < 0 ? -v : v; if (u < -J.L - 40 || u > 780 || av > J.W + J.H * 1.1 + 90) continue;   // u runs downhill from the lip
    let p = 0; if (u <= 0) { const t = 1 + u / J.L; if (t > 0) p = t < .8 ? J.H * t * t * .625 / .6 : J.H * (.4 + (t - .8)) / .6; } else p = J.H * (1 - sm(0, J.B, u));
    const side = 1 - sm(J.W, J.W + J.H * 1.1 + 3, av), h = p * side; if (h > ramp.h) ramp.h = h;
    const f = Math.max(sm(-J.L - 38, -J.L + 4, u) * (1 - sm(-2, 8, u)), sm(J.B, J.B + 30, u) * (1 - sm(420, 620, u))) * (1 - sm(J.W + 8, J.W + 44, av)); if (f > ramp.flat) ramp.flat = f;
    if (J.D && u > 12) ramp.bowl -= J.D * sm(12, 330, u) * (1 - sm(330, 780, u)) * (1 - sm(J.W + 20, J.W + 90, av));     // a long bowl that falls away the way you do
    if (u <= .8 && u > -J.L) { const e = 2.5 + .45 * v / J.W; if (!ramp.mat && av < J.W * 1.8 && av < J.W + ramp.pad) ramp.edge = e; } if (u <= .8 && u > -J.L && av < J.W) { ramp.mat = 2.5 + .45 * v / J.W; ramp.mega = J.mega; ramp.J = J; }
  }
  return ramp;
}
export function boostAt(x, z, y) { if (realm.on) return realm.on.boost(x, z); if (y !== undefined) { const t = stoneTop(x, z, y); if (t > height(x, z)) return castlePad.pad; if (wave.r < 1e6) { const w = woodTop(x, z, y); if (w > height(x, z)) return wtop.pad ? 2 : 0; if (ironTop(x, z, y) > height(x, z)) return gtop.pad; } } if (sleeps(x, z)) { const s = shoreS(x, z); return s > 100 && (pierUp(x, z) || s > 200 && afloat(x, z, s) > .5 && !(isleAt(x, z, s) > 0)) ? 2 : 0; } if (slabAt(x, z)) return 2; rampAt(x, z); return ramp.mat && grown(x, z) > .5 ? (ramp.mega ? 2 : 1) : 0; }
// the end of a floor or a roof, where it sweeps up
export function floorRamp(x, z, y) { let t = towerAt(x, z); if (!t) return 0; while (t.up && inT(t.up, x, z) && y > t.roof) t = t.up; return rise(t, z) > .02 ? 3 : 0; }
export function rampUnder(x, z) { if (realm.on || grown(x, z) < .5) return null; rampAt(x, z); return ramp.mat ? ramp.J : null; }

// ---- the earthquake: a hole with a raised lip, and plates of rock pushed up in front of it. js/shared.js draws the same shape ----
// k: how far it has opened, R: how wide, H: how high the lip, D: how deep, w: how broad the lip is outside, v: how broad the wall inside
export const quake = { k: 0, x: 0, z: 0, R: 1, H: 0, D: 0, w: 1, v: 1, far: 0, slabs: [] };
const ragged = a => 1 + .07 * Math.sin(3 * a + 1.3) + .05 * Math.sin(7 * a + 2.1) + .025 * Math.sin(13 * a + .7);
export function torn(x, z) {
  const q = quake; if (q.k <= 0) return 0; const dx = x - q.x, dz = z - q.z, r = Math.hypot(dx, dz); if (r > q.far) return 0; const R = q.R * q.k * ragged(Math.atan2(dz, dx + 1e-4)); let h;
  if (r > R) { const t = Math.max(0, 1 - (r - R) / q.w); h = q.H * q.k * t * t; } else { const t = Math.min(1, (R - r) / q.v); h = q.H * q.k - q.D * q.k * t * t * (3 - 2 * t); }
  for (const s of q.slabs) { const H = s.H * s.up; if (H < .05) continue; const a = x - s.x, b = z - s.z, v = Math.abs(a * s.c + b * s.s), u = a * s.s - b * s.c; if (u < -s.L || u > s.H * .5 || v > s.W + 3 + s.H * .25) continue; let p; if (u <= 0) { const t = 1 + u / s.L; p = t < .8 ? t * t * .625 / .6 : (t - .4) / .6; } else p = 1 - sm(0, s.H * .5, u); p *= H * (1 - sm(s.W, s.W + 3 + s.H * .25, v)); if (p > h) h = p; }
  return h;
}
export function hole(x, z) { const q = quake; if (q.k <= 0) return 0; const dx = x - q.x, dz = z - q.z, R = q.R * q.k * ragged(Math.atan2(dz, dx + 1e-4)); return (R - Math.hypot(dx, dz)) / R; }        // above 0: over the hole; 1 is its middle
const slabAt = (x, z) => quake.k > 0 && quake.slabs.some(s => { const a = x - s.x, b = z - s.z, u = a * s.s - b * s.c; return s.up > .5 && u <= .8 && u > -s.L && Math.abs(a * s.c + b * s.s) < s.W; });
// nothing can stand here any more
export const swallowed = (x, z) => quake.k > 0 && (Math.hypot(x - quake.x, z - quake.z) < quake.R * 1.10 || quake.slabs.some(s => { const a = x - s.x, b = z - s.z, u = a * s.s - b * s.c; return u < s.H && u > -s.L - 6 && Math.abs(a * s.c + b * s.s) < s.W + 6; }));

// ---- height ----
export function height(x, z) {
  if (realm.on) return realm.on.height(x, z); const A = wave.r > 1e6 ? 0 : 1 - grown(x, z); let s = -1e9;
  if (A > 0 && coast.on) { s = shoreS(x, z); if (A === 1 && s > OPEN) { ramp.h = ramp.bowl = soft = 0; return GRADE * z + afloat(x, z, s); } }        // the open sea costs nothing
  const h = quake.k > 0 ? solid(x, z) + torn(x, z) : solid(x, z); if (!A) return h; const y = h - (ramp.h + ramp.bowl + soft) * A; return s > -coast.w ? lerp(y, GRADE * z + shoreP(s) + (s > 0 ? afloat(x, z, s) : 0), shoreM(s) * A) : y;
}
let soft = 0; export const rampPart = () => ramp.h + ramp.bowl + soft;          // how much of the height just asked for sleeps in the green world: ramps, and most of the short bumps
// the hill the green world begins on: a brow that rises to the right and falls away ahead, down to the plain. It stays when the rest grows back
let hill = null; export const setHill = h => { hill = h; giants.clear(); lastGK = NaN; };
export function knoll(X, u) {              // X: to the right of its top, u: ahead of it
  if (X < -1500 || X > 1500 || u < -1500 || u > 1500) return 0; const f = u > 4 ? u - 4 : 0, b = u < -60 ? -60 - u : 0, w = X > 230 ? X - 230 : X < -230 ? -230 - X : 0;
  const a = 140 + 9 * Math.tanh(X / 150) - .235 * (Math.sqrt(f * f + 700) - 26.5) - .12 * (Math.sqrt(b * b + 3600) - 60) - .13 * (Math.sqrt(w * w + 8100) - 90);
  return .5 * (a + Math.sqrt(a * a + 900)) * (1 - sm(1050, 1480, Math.hypot(X, u)));
}
const mound = (x, z) => hill ? knoll(x - hill.x, hill.z - z) : 0;
export function solid(x, z) {             // the finished hill, whatever has grown back so far
  castleAt(x, z); const fk = FORT.k, m = macro(x, z), h = m.h, wild = (1 - m.sea) * (1 - .92 * m.city) * (1 - fk), J = rampAt(x, z), q = (1 - .9 * J.flat) * wild;
  let s = 0; if (q > .02) { const rough = .35 + .9 * sm(-.1, .5, noise(x / 700, z / 700, 8)); s = (1.7 * noise(x / 118, z / 126, 4) * rough + .12 * noise(x / 15, z / 15, 6) + .025 * noise(x / 4.2, z / 4.2, 7)) * q; }
  soft = .86 * s; const wl = wildLand(x, z); if (wl) soft += (GRADE * z + h + s + mound(x, z) - soft - wl.y) * WQ.k; if (m.sea > .02) s += m.sea * .10 * noise(x / 13, z / 9, 9); return GRADE * z + h + s + J.h + J.bowl + mound(x, z);
}
export function farHeight(x, z) { const o = node(x, z), h = o[0], w = (1 - o[1]) * (1 - .92 * o[2]), J = rampAt(x, z), s = 1.2 * noise(x / 118, z / 126, 4) * w * (1 - .9 * J.flat); soft = .86 * s; const wl = wildLand(x, z); if (wl) soft += (GRADE * z + h + s + mound(x, z) - soft - wl.y) * WQ.k; return GRADE * z + h + s + J.h + J.bowl + mound(x, z); }
// y: how high you are there, if it matters: on a pier you are not in the water
export const seaAt = (x, z, y) => { if (realm.on) return 0; if (wave.r < 1e6 && grown(x, z) < .5) { const s = shoreS(x, z); if (s > -170) return s > 700 && isleAt(x, z, s) > .4 || y !== undefined && pierTop(x, z, y) > -1e8 ? 0 : shoreWet(s); if (y !== undefined && ironTop(x, z, y) > height(x, z) + .3) return 0; if (lushAt(x, z) < .5) return 0; } return macro(x, z).sea; };
export const cityAmt = (x, z) => macro(x, z).city;
export function normal(x, z, e, o) { const hx = height(x + e, z) - height(x - e, z), hz = height(x, z + e) - height(x, z - e), l = Math.hypot(hx, 2 * e, hz); o.x = -hx / l; o.y = 2 * e / l; o.z = -hz / l; return o; }
// what the ground is made of: -1..0 water, 0..1 worn dirt, about 1.5 road, 2..3 ramp paint (the fraction says how far across)
export function dirt(x, z, y) { if (coast.on && y !== undefined && wave.r < 1e6 && (pierTop(x, z, y + .6) > -1e8 || isleAt(x, z, shoreS(x, z)) > .4)) return 0; return realm.on ? realm.on.dirt(x, z) : wave.r < 1e6 && grown(x, z) < .5 ? coast.on ? -shoreWet(shoreS(x, z)) : 0 : paint(x, z); }
let drawing = false;                 // the way up to a castle is drawn sharp by the ground itself: here it only leaves worn earth beside it
function paint(x, z, far = false) {
  rampAt(x, z); if (ramp.mat) return ramp.mat; { const c = castleAt(x, z); if (c && (FORT.k === 1 || FORT.d < 480)) { const dx = x - c.x, dz = z - c.z, u = dx * c.c - dz * c.s, v = -dx * c.s - dz * c.c; if (Math.abs(u) < 8 && v < 0 && FORT.d < 480 || FORT.d < c.R && yard(c, u, v)) return drawing ? .62 : 1.5; } } const sea = far ? out[1] : macro(x, z).sea; if (sea > .02) return -sea; const r = roadAt(x, z), c = far ? out[2] : M.city; if (c > .6 && far === false) { const st = street(x, z); if (st) return 1.5; } if (r > .3) return 1.5 * r; if (far) return 0;
  const L = lane(x, z), wear = .5 + .5 * noise(x / 23, z / 31, 21), keep = sm(-.02, .42, noise(L.i * 5.1, z / 190, 22)); return (1 - sm(.24, .9 + .35 * wear, Math.abs(L.d + .35 * noise(z / 9, L.i, 23)))) * keep * (.45 + .45 * wear) * (1 - c);
}
// the same for drawing: ramp paint reaches a little past the edge (pad), so its border can be cut cleanly for every pixel. +4 means there is water underneath
export function dirtPaint(x, z, far, pad) {
  ramp.pad = pad; drawing = true; const d = paint(x, z, far), e = ramp.mat || ramp.edge; ramp.pad = 0; drawing = false; if (!e) return d; return e + ((far ? out[1] : macro(x, z).sea) > .3 ? 4 : 0);
}
function street(x, z) { const c = cityNear(x, z); if (!c || Math.abs(x - c.x) > c.hw + 30 || Math.abs(z - c.z) > c.hl + 40) return 0; let a = (x - c.x) / CU + (c.C - 1) / 2 + .5, b = (c.z - z) / CW + (c.R - 1) / 2 + .5; a = Math.abs(a - Math.round(a)) * CU; b = Math.abs(b - Math.round(b)) * CW; return a < 13 || b < 20 ? 1 : 0; }
// a clear spot on a riding line, going downhill from here
export function clearSpot(x, z) {
  if (realm.on) return realm.on.spot(x, z);
  // on a steep mountain there may be none for a long way: then the gentlest one close by
  let best = null, B = 15; for (let k = 0; k < 60; k++) { if (k > 18 && best) return best; z -= 8; const X = cityMask(x, z) > .3 ? x : laneX(lane(x, z).i, z); if (towerAt(X, z) || towerAt(X, z - 30)) { x += 9; continue; } rampAt(X, z); if (ramp.h > .01) continue; const a = height(X, z - 45) - height(X, z), b = height(X, z - 8) - height(X, z + 8); rampAt(X, z - 45); if (ramp.h < .3 && a < 8 && Math.abs(b) < B) { B = Math.abs(b); best = { x: X, z }; } if (ramp.h < .3 && a < 8 && Math.abs(b) < (Math.abs(X)<64 && z>-420 && z<0 ? 14 : 9)) return { x: X, z }; }
  return best || { x, z };
}

// ---- things that stand on the hill: trees where the map shows forest, houses where it shows towns ----
export const TREE_CELL = 17, HOUSE = 32;
export function treeAt(ix, iz) {
  const r = hash(ix, iz, 51); if (r > .94) return null; const x = (ix + .1 + .8 * hash(ix, iz, 52)) * TREE_CELL, z = (iz + .1 + .8 * hash(ix, iz, 53)) * TREE_CELL, B = biome(x, z), { sand, snow, wood } = B, f = Math.max(forestAt(x, z), wood * .92), deep = wood > .5 ? sm(.5, .75, wood) * sm(-.46, -.28, noise(x / 230, z / 230, 59)) : 0; let k = (hash(ix, iz, 57) * 3) | 0;
  const verge = Math.abs(x)<89 && z<160 && z>-1880 && Math.abs(x-summitX(z))>8.5;
  if (verge && r < .53) k=hash(ix,iz,58)<.22?5:k;
  else if (sand > .3) { const c = cityMask(x, z); if (r > .009 + .10 * c + .05 * sm(.55, .8, noise(x / 900, z / 900, 58))) return null; k = c > .02 || r > .009 || hash(ix, iz, 57) < .5 ? 3 : 4; } else if (r > Math.max(Math.min(.43, .006 + .42 * f * f), .94 * deep)) return null; else if (snow > .4 || wood > .5 && hash(ix, iz, 57) < .74) k = 5; if (Math.abs(lane(x, z).d) < 9) return null;
  { const c = castleAt(x, z); if (c && (FORT.d < c.R + 46 || Math.abs((x - c.x) * c.c - (z - c.z) * c.s) < 22 && z > c.z)) return null; } const m = macro(x, z); if (m.sea > .05 || m.city > .35 || roadAt(x, z) > 0) return null; rampAt(x, z); if (ramp.flat > .02 + .7 * deep || ramp.h > .05) return null; return { x, z, w: deep > .5, s: (.8 + .8 * hash(ix, iz, 55)) * (1 + .35 * deep), r: hash(ix, iz, 56) * 6.283, k };
}
// room for something wide: no water, tower, road, dune or ramp under it (the far end of a landing strip is fine)
export function openGround(x, z, a, b) { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const X = x + i * a, Z = z + j * b; if (roadAt(X, Z) > .05 || towerAt(x + i * (a + 9), z + j * (b + 9))) return false; } for (const J of rampsIn(x, z)) { const dx = x - J.x, dz = z - J.z, r = Math.hypot(a, b), u = dx * J.s - dz * J.c; if (Math.abs(dx * J.c + dz * J.s) < J.W + J.H * 1.1 + r && u > -J.L - 60 - r && u < J.B + 110 + r) return false; } const m = macro(x, z); return m.sea < .05 && peakAt(x, z).h < 30 && sandAt(x, z) < .3; }
export function houseAt(ix, iz) {     // same grid as the painted map, which repeats every TILE
  const n = TILE / HOUSE, mx = ((ix % n) + n) % n, mz = ((iz % n) + n) % n, d = map.town[(mz * 2 + 1) * CN + mx * 2 + 1]; if (hash(mx, mz, 58) > d * .62) return null; const x = (ix + .5) * HOUSE, z = (iz + .5) * HOUSE, m = macro(x, z); if (m.sea > .05 || m.city > .2 || roadAt(x, z) > 0 || peakAt(x, z).h > 30 || sandAt(x, z) > .3) return null; rampAt(x, z); if (ramp.flat > .02 || ramp.h > .05) return null;
  return { x, z, w: 11 + 6 * hash(mx, mz, 59), d: 10 + 5 * hash(mx, mz, 60), h: 5 + 6 * hash(mx, mz, 61), c: hash(mx, mz, 62) };
}
export function balloonAt(i, j) { const S = RULES.balloonEvery; if (hash(i, j, 91) > RULES.balloonChance) return null; const x = (i + .15 + .7 * hash(i, j, 92)) * S, z = (j + .15 + .7 * hash(i, j, 93)) * S; if (cityMask(x, z) > .1) return null; return { x, z, y: GRADE * z + node(x, z)[0] + 60 + 190 * hash(i, j, 94), c: hash(i, j, 95), id: i * 100003 + j }; }
// ---- where to go next ----
export function placesAhead(x, z, n = 2) { const o = []; for (const c of citiesNear(x, z, 9000)) if (c.z - c.hl < z - 40) o.push({ kind: 'city', name: c.name, x: c.x, z: c.z + c.hl, id: c.id, d: Math.hypot(Math.max(0, Math.abs(c.x - x) - c.hw), Math.max(0, z - c.z - c.hl)), c }); for (const p of peaksNear(x, z, 9000)) if (p.z < z - 40) o.push({ kind: 'peak', name: p.name, x: p.x, z: p.z, id: p.id, d: Math.hypot(Math.max(0, Math.abs(p.x - x) - 600), z - p.z), p }); for (const c of castlesNear(x, z, 7000)) if (c.z < z - 60) o.push({ kind: 'castle', name: c.name, x: c.x, z: c.z, id: c.id, d: Math.hypot(c.x - x, c.z - z), c }); o.sort((a, b) => a.d - b.d); return o.slice(0, n); }
export const world = { get seed() { return SEED; }, get hill() { return hill; } }; setWorld(1);
