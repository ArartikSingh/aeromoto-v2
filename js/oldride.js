// Riding the giant machines and bones: walls you slide along, wheels that stay down over every crest until a boost ramp lets go,
// and on the winding ways a road that bends the ride with it, so that nobody drops off a corner he could not see.
// Where they stand and what they are made of: terrain.js and relicmap.js.
import { Vector3 as V3 } from '../vendor/three.module.min.js';
import { surf, giantHere, giantsNear, giantTop, giantPush, gtop } from './terrain.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, q = new V3(), n = { x: 0, z: 0 };
const WIND = { mast: 46, dish: 34 };           // metres a second without boost on the ways that wind
export class OldRide {
  constructor() { this.was = null; this.on = null; this.air = 0; this.hop = 0; this.nt = 0; this.near = []; }
  // before the bike moves: how fast this one wants to be ridden, or 0
  pace(b, dt) {
    if ((this.nt -= dt) < 0) { this.nt = .4; this.near = giantsNear(b.p.x, b.p.z, 900).filter(c => WIND[c.kind]); } if (b.free || b.suit) return 0; let cap = 0; for (const c of this.near) { const dx = c.x - b.p.x, dz = c.z - b.p.z, d = Math.hypot(dx, dz), s = Math.hypot(b.vel.x, b.vel.z), R = c.R * .82, max = WIND[c.kind] * Math.sqrt(c.m); let k = 0; if (d < R) k = 1; else if (s > 4) { const t = (dx * b.vel.x + dz * b.vel.z) / s, off = Math.sqrt(Math.max(0, d * d - t * t)); if (t > 0) k = ss(R * .5, R * .22, off) * ss(R + 260, R + 20, d); } if (k > .01) cap = Math.min(cap || 1e9, 115 + (max - 115) * k); } return cap;
  }
  // after it has moved. Says what it ran into: {k: how hard} or null
  ride(b, dt) {
    const p = b.p; if (b.pop > 0 || b.pad) this.hop = .8; else this.hop = Math.max(0, this.hop - dt); if (b.free || b.crashed) { this.was = this.on = null; return null; } const c = giantHere(p.x, p.z, 12); if (!c || p.y > c.y + c.tall + 90) { this.was = this.on = null; return null; }
    const a = this.was ||= p.clone(), m = cl(Math.ceil(a.distanceTo(p) / .55), 1, 24); let hit = null; if (a.distanceTo(p) > 40) a.copy(p); for (let i = 1; i <= m; i++) { q.lerpVectors(a, p, i / m); q.y -= .55; if (!giantPush(c, q, b.suit ? .8 : .5, 1.5, n)) continue; const left = 1 - i / m, into = -(b.vel.x * n.x + b.vel.z * n.z), mx = (p.x - a.x) * left, mz = (p.z - a.z) * left, mi = Math.min(0, mx * n.x + mz * n.z), nx = q.x + mx - n.x * mi - p.x, nz = q.z + mz - n.z * mi - p.z; for (const r of [b.p, b.hip.p, b.chest.p]) { r.x += nx; r.z += nz; } if (into > 0) for (const r of [b.vel, b.hip.v, b.chest.v]) { r.x += n.x * into * 1.06; r.z += n.z * into * 1.06; } if (into > 6) hit = { k: Math.min(1, into / 40) }; break; }
    this.hold(c, b, dt); a.copy(p); return hit;
  }
  hold(c, b, dt) {
    const p = b.p, V = b.vel, top = giantTop(c, p.x, p.z, p.y - .3), d = gtop.d, kerb = gtop.kerb, g = surf(p.x, p.z, p.y); if (b.grounded) { this.on = top > -1e8 && top > g - .3 && !d.boost ? d : null; this.air = 0; } else { this.air += dt; if (this.air > .7) this.on = null; } if (!this.on || this.hop > 0 || b.suit) return;
    const s = Math.hypot(V.x, V.z);
    // the way bends: the ride bends with it, as little as it takes to stay on
    if (WIND[c.kind] && s > 6) { const L = Math.max(5, s * .20), on = a => { const x = (V.x * Math.cos(a) + V.z * Math.sin(a)) / s, z = (V.z * Math.cos(a) - V.x * Math.sin(a)) / s, t = giantTop(c, p.x + x * L, p.z + z * L, p.y + L * .55); return t > p.y - 4 - L * .45 ? Math.min(1.6, gtop.kerb) : -1; }; if (kerb < 2 || on(0) < 1.5) { let best = 0, most = -2; for (const a of [0, .12, -.12, .26, -.26, .42, -.42, .6, -.6, .8, -.8, 1.05, -1.05, 1.35, -1.35]) { const k = on(a) - Math.abs(a) * .55; if (k > most) { most = k; best = a; } } if (best) { const w = cl(best, -1, 1) * (1 - Math.exp(-dt * 20)); b.whirl(0, 1, 0, w); } } }
    if (b.grounded) return; const up = p.y - .55 - top; if (top < -1e8 || up > 2.4) { if (up < 1e6 && up > 2.4) this.on = null; return; }
    const y1 = surf(p.x + V.x * .05, p.z + V.z * .05, p.y + .4), y0 = surf(p.x, p.z, p.y + .4), want = cl((y1 - y0) / .05, -34, 30) - Math.max(0, up) * 7; if (V.y > want) { const e = (want - V.y) * (1 - Math.exp(-dt * 16)); for (const r of [b.vel, b.hip.v, b.chest.v]) r.y += e; }
  }
}
