// Riding in the villages: walls you slide along, things that fly apart, roofs the bike holds on to, and a speed at which streets
// and rooftops are a pleasure. What stands where: wildmap.js. The bike itself: bike.js.
import * as T from '../vendor/three.module.min.js';
import { LITE } from './shared.js';
import { CRUISE } from './bike.js';
import { OldRide } from './oldride.js';
import { surf, wildHere, wildsNear } from './terrain.js';
import { WILD, wildPush, wildTop, wtop, inWild, outWild, outBox } from './wildmap.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, UP = v(0, 1, 0), pick = L => L[Math.random() * L.length | 0], Q = new T.Quaternion(), n = { x: 0, z: 0 }, o = { u: 0, v: 0 }, NIL = v();
export const EASY = 47, RUIN = 78;            // metres a second without boost in a village (170 km/h) and in a ruin
// what flies when it breaks: kind of bits, their size, how many, the sound and how high it is
const BITS = { barrel: [9, .30, 14, 'planks', 1.25], crate: [9, .32, 14, 'planks', 1.1], cart: [9, .42, 26, 'planks', .85], handcart: [9, .34, 16, 'planks', 1.05], haystack: [8, .34, 34, 'cloth', .9], bench: [9, .3, 10, 'chair', 1], table: [9, .34, 16, 'plates', 1], coop: [9, .3, 20, 'planks', 1.15], sacks: [0, .3, 14, 'cloth', .8], pumpkins: [8, .28, 18, 'thud', 1.2], fence: [9, .3, 14, 'planks', 1.3], doghouse: [9, .3, 14, 'planks', 1.2], hive: [9, .24, 10, 'chair', 1.2], stall: [9, .4, 28, 'cloth', 1], barricade: [9, .5, 34, 'planks', .72], scarecrow: [8, .3, 18, 'cloth', 1.1], grave: [0, .3, 12, 'stone', 1.15], wagon: [9, .5, 30, 'planks', .75] };
const WORDS = ['Krunch!', 'Thwack!', 'Crash!', 'Splinter!', 'Bonk!'];
export class Town {
  constructor(h, wilds) { this.h = h; this.W = wilds; this.was = null; this.nt = 0; this.near = []; this.hop = 0; this.rub = 0; this.hit = 0; this.on = null; this.old = new OldRide(); }
  // before the bike moves: how fast this place wants to be ridden
  pace(dt) {
    const b = this.h.bike, p = b.p; if ((this.nt -= dt) < 0) { this.nt = .4; this.near = b.free ? [] : wildsNear(p.x, p.z, 640).filter(c => c.kind !== 'grey'); } let cap = 0; if (!b.free && !b.suit) for (const c of this.near) {
      const R = c.R + 14, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), s = Math.hypot(b.vel.x, b.vel.z), k0 = c.kind === 'ruin' ? RUIN : EASY; let k = 0; if (d < R) k = 1; else if (s > 4) { const t = (dx * b.vel.x + dz * b.vel.z) / s, off = Math.sqrt(Math.max(0, d * d - t * t)); if (t > 0) k = ss(R * 1.02, R * .8, off) * ss(R + 330, R + 40, d); } if (k > .01) cap = Math.min(cap || 1e9, CRUISE + (k0 - CRUISE) * k); }
    const g = this.old.pace(b, dt); if (g) cap = Math.min(cap || 1e9, g);
    b.cap = cap < 1e8 ? cap : 0;
  }
  // after the bike has moved
  ride(dt) {
    const h = this.h, b = h.bike, p = b.p; this.rub -= dt; this.hit -= dt; { const r = this.old.ride(b, dt); if (r && this.rub < 0) { this.rub = .3; b.events.push({ t: 'rub', k: r.k }); } } if (b.pop > 0 || b.pad) this.hop = .8; else this.hop = Math.max(0, this.hop - dt); if (b.free || b.crashed || !this.W.crowd) { this.was = null; this.on = null; return; } const c = wildHere(p.x, p.z, 10); if (!c || p.y > c.y + 60) { this.was = null; this.on = null; this.woods(b, dt); return; } this.wa = null;
    const a = this.was ||= p.clone(), m = Math.min(24, Math.max(1, Math.ceil(a.distanceTo(p) / .55))), q = v(), P = WILD[c.k], s = Math.hypot(b.vel.x, b.vel.z); if (a.distanceTo(p) > 40) a.copy(p);
    for (let i = 1; i <= m; i++) { q.lerpVectors(a, p, i / m); q.y -= .55; this.bump(c, P, q, s); const w = wildPush(c, q, b.suit ? .8 : .46, 1.5, n, s => s.brk); if (!w) continue; if (w.nest !== undefined) { if (this.hit < 0 && s > 6) { this.hit = .45; const S = this.W.sites.get(c.id); S?.chop(w.nest, s > 25 ? 3 : 2); h.shake?.(.25); } }
      const ox = q.x - (a.x + (p.x - a.x) * i / m), oz = q.z - (a.z + (p.z - a.z) * i / m), left = 1 - i / m, into = -(b.vel.x * n.x + b.vel.z * n.z), mx = (p.x - a.x) * left, mz = (p.z - a.z) * left, mi = Math.min(0, mx * n.x + mz * n.z), nx = q.x + mx - n.x * mi - p.x, nz = q.z + mz - n.z * mi - p.z; void ox; void oz;
      for (const r of [b.p, b.hip.p, b.chest.p]) { r.x += nx; r.z += nz; } if (into > 0) for (const r of [b.vel, b.hip.v, b.chest.v]) { r.x += n.x * into * 1.06; r.z += n.z * into * 1.06; }
      const e = Math.hypot(b.vel.x, b.vel.z); if (e > 2) { const yaw = Math.atan2(-b.vel.x, -b.vel.z), F = v(0, 0, -1).applyQuaternion(b.q), t = Math.atan2(Math.sin(yaw - Math.atan2(-F.x, -F.z)), Math.cos(yaw - Math.atan2(-F.x, -F.z))); if (b.suit) b.suit.yaw += t * Math.min(1, dt * 9); else b.q.premultiply(Q.setFromAxisAngle(UP, cl(t, -.5, .5) * Math.min(1, dt * 8))); } if (into > 6 && this.rub < 0) { this.rub = .3; b.events.push({ t: 'rub', k: Math.min(1, into / 40) }); } break; }
    this.hold(c, b, dt); a.copy(p);
  }
  // among the dead trees round a village: a trunk turns him aside, it never stops him
  woods(b, dt) {
    const p = b.p, a = this.wa; if (!a) { this.wa = p.clone(); return; } const D = a.distanceTo(p), s = Math.hypot(b.vel.x, b.vel.z); if (D > 40 || D < .001) { a.copy(p); return; } const m = Math.min(16, Math.max(1, Math.ceil(D / .5))), q = v();
    for (let i = 1; i <= m; i++) { q.lerpVectors(a, p, i / m); q.y -= .55; const w = this.W.wood(q, b.suit ? .8 : .42, 1.5, n); if (!w) continue; const f = i / m, nx = q.x - (a.x + (p.x - a.x) * f), nz = q.z - (a.z + (p.z - a.z) * f); for (const r of [b.p, b.hip.p, b.chest.p]) { r.x += nx; r.z += nz; } const into = -(b.vel.x * n.x + b.vel.z * n.z);
      if (into > 0) { for (const r of [b.vel, b.hip.v, b.chest.v]) { r.x += n.x * into * 1.04; r.z += n.z * into * 1.04; } const e = Math.hypot(b.vel.x, b.vel.z), keep = s * (.96 - .14 * into / Math.max(s, 1)); let tx = -n.z, tz = n.x; if (e > .5) { tx = b.vel.x / e; tz = b.vel.z / e; } else { const F = v(0, 0, -1).applyQuaternion(b.q); if (F.x * tx + F.z * tz < 0) { tx = -tx; tz = -tz; } }
        const g = keep - e; if (g > 0 && s > 3) for (const r of [b.vel, b.hip.v, b.chest.v]) { r.x += tx * g; r.z += tz * g; } if (into > 5 && this.rub < 0) { this.rub = .3; b.events.push({ t: 'rub', k: Math.min(1, into / 40) }); if (into > 14) this.h.snd.play('wood', .3, 1.1); } } break; }
    a.copy(p);
  }
  // barrels, fences, carts: they are in nobody's way for long
  bump(c, P, q, s) {
    if (s < 5) return; inWild(c, q.x, q.z, o); const y = q.y - c.y; for (const w of P.brk ||= P.solid.filter(w => w.brk)) { if (Math.abs(w.u - o.u) + Math.abs(w.v - o.v) > 9 || y > w.y1 + .2 || c.gone?.has(w.i)) continue; if ((w.r ? Math.hypot(w.u - o.u, w.v - o.v) - w.r : outBox(w, o.u, o.v)) > .75) continue; this.smash(c, w, v(q.x, c.y + w.y1 * .5, q.z)); }
  }
  // a blade goes through barrels, fences and carts as well
  hack(p, yaw, reach, all = false) { const c = wildHere(p.x, p.z, 10), P = c && WILD[c.k]; if (!P) return 0; inWild(c, p.x, p.z, o); const u = o.u, y = p.y - c.y; let n = 0; for (const w of P.brk ||= P.solid.filter(w => w.brk)) { if (Math.abs(w.u - u) + Math.abs(w.v - o.v) > reach + 6 || y > w.y1 + .8 || y < w.y1 - 6 || c.gone?.has(w.i)) continue; const d = w.r ? Math.hypot(w.u - u, w.v - o.v) - w.r : outBox(w, u, o.v); if (d > reach - .7) continue; const q = outWild(c, w.u, w.v); if (!all && d > .4 && Math.cos(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - yaw) < .05) continue; this.smash(c, w, v(q.x, c.y + w.y1 * .5, q.z), n ? .5 : 1); if (++n > 3) break; } return n; }
  smash(c, w, at, gain = 1) {
    (c.gone ||= new Set()).add(w.i); c.goneN = (c.goneN || 0) + 1; const h = this.h, t = BITS[w.of?.t] || BITS.crate, u = h.bike.vel.clone().multiplyScalar(h.bike.free ? .1 : .5); u.y += 3; const fx = h.fx?.(); fx?.add(t[0], at, u, t[1], 1.4, LITE ? t[2] >> 1 : t[2], 12 + t[2] * .3); fx?.add(1, at, u.multiplyScalar(.5), .2, .9, 5, 6); h.snd.play(t[3], .62 * gain, t[4] * (.94 + .12 * Math.random())); if (t[2] > 22) { h.snd.play('wood', .35, .8); h.shake?.(.3); if (Math.random() < .6) h.word?.(pick(WORDS), at); } h.add?.(120, 3, t[2] > 24 ? 'Clearing the way' : null);
  }
  // On roofs and planks the wheels stay down, so that a row of houses rides like a road. A jump, a boost ramp or a high edge lets go
  hold(c, b, dt) {
    const p = b.p, top = wildTop(c, p.x, p.z, p.y - .3), d = wtop.d, up = p.y - .55 - Math.max(top, c.y); if (b.grounded) { this.on = top > c.y + .4 && d && !d.boost ? d : null; this.air = 0; return; } this.air = (this.air || 0) + dt; if (!this.on || this.hop > 0 || b.suit || this.air > .7) { if (this.air > .7) this.on = null; return; } if (top < c.y || up > 2.4) { this.on = up > 2.4 ? null : this.on; return; }
    const V = b.vel, y1 = surf(p.x + V.x * .05, p.z + V.z * .05, p.y + .4), y0 = surf(p.x, p.z, p.y + .4), want = cl((y1 - y0) / .05, -18, 16) - Math.max(0, up) * 7, k = 1 - Math.exp(-dt * 16); if (V.y > want) { const e = (want - V.y) * k; for (const r of [b.vel, b.hip.v, b.chest.v]) r.y += e; }
  }
}
