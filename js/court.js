// The people of a castle: the king and queen by the way in, guards at the gate, the market, the well. Where each of them stands is
// looked for once per castle plan: free ground inside the walls, off the road that runs through the middle.
import { PLANS, yard } from './castlemap.js';
import { loose } from './castle.js';
const PI = Math.PI, made = new Map();
const LIST = [['king', 9, -34, .25], ['queen', 12, -31, .35], ['guard', -10, -86, -.5], ['guard', 10, -86, .5], ['guard', 14.5, -36, .2], ['guard', 6, -29, .2], ['elder', -12, -40, -.6], ['priest', -14, -22, -.8], ['baker', 29, -78, PI / 2], ['farmer', -29, -68, -PI / 2], ['woman', 28, -59, 1.2], ['smith', -29, -49, -PI / 2], ['girl', 21, -52, .6], ['child', -20, -56, -.4], ['man', -38, -80, 1], ['woman', -22, -74, .2]];
export function court(c) {
  c.seed ??= Math.abs(Math.sin(c.i * 12.9898 + c.j * 78.233) * 43758.5453) % 1; let P = made.get(c.k); if (P) return P; const W = PLANS[c.k], L = loose(W), had = [];
  const free = (u, v) => {
    if (!yard(c, u, v)) return false; for (const d of W.decks) if (u > d.u0 - 1 && u < d.u1 + 1 && v > d.v0 - 1 && v < d.v1 + 1 && Math.max(d.h0, d.h1) > .5) return false;
    for (const w of W.walls) { if (w.y > 2.5) continue; const x = w.u1 - w.u0, y = w.v1 - w.v0, t = Math.min(1, Math.max(0, ((u - w.u0) * x + (v - w.v0) * y) / (x * x + y * y))); if (Math.hypot(u - w.u0 - x * t, v - w.v0 - y * t) < 2.2) return false; }
    for (const r of W.rounds) if (r.y < 2.5 && Math.hypot(u - r.u, v - r.v) < r.r + 1.6) return false; for (const l of L) if (Math.hypot(u - l.u, v - l.v) < l.r + 1.1) return false; for (const h of had) if (Math.hypot(u - h[0], v - h[1]) < 2.4) return false; return Math.abs(u) > 5.5;
  };
  const folk = []; for (const [role, u, v, a] of LIST) { let at = null; for (let r = 0; r < 46 && !at; r += 1.5) for (let i = 0; i < (r ? 12 : 1); i++) { const q = i / 12 * PI * 2, x = u + Math.sin(q) * r, y = v + Math.cos(q) * r; if (x * u > 0 && free(x, y)) { at = [x, y]; break; } } if (!at) continue; had.push(at); folk.push({ role, u: at[0], v: at[1], a }); }
  P = { id: 'court', kind: 'castle', style: 0, R: W.R, folk, hordes: [], nests: [], solid: [], decks: [] }; made.set(c.k, P); return P;
}
