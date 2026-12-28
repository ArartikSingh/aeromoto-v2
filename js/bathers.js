// The people on the beach of the green world. They stroll, sit in the sand, wave and play; when he comes past fast they jump up and
// cheer, and whoever is in his way dives over sideways, gets up again and laughs about it: nobody can ever be hit.
import { coast, shoreS, shorePoint, alongShore, shoreRnd as rnd } from './shore.js';
import { height, wave } from './terrain.js';
import { looks, act, tick } from './folk.js';
import { LITE } from './shared.js';
const CU = 13, SEE = LITE ? 110 : 165, MOST = LITE ? 60 : 150, KIN = ['man', 'woman', 'girl', 'child', 'farmer', 'woman', 'man', 'girl'], BASE = ['idle', 'talk', 'sit', 'wave', 'sit', 'tell', 'walk', 'walk', 'cheer'], TAU = Math.PI * 2, hyp = Math.hypot;
const YELL = ['Whoa!', 'Eep!', 'Yikes!', 'Woohoo!', 'Again!'], turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export class Bathers {
  constructor(h) { this.h = h; this.cells = new Map(); this.key = NaN; this.t = 0; this.loud = 0; this.L = []; this.nt = 0; }
  cell(c) {
    let o = this.cells.get(c); if (o) return o; o = []; const quiet = rnd(Math.floor(c / 9), 5, 201), n = Math.floor((quiet < .16 ? 1.6 : quiet < .5 ? 4.6 : 7.4) * (.45 + .9 * rnd(c, 1, 202))), g = [0, 1, 2].map(k => [rnd(c, k, 206), -18 - 62 * rnd(c, k, 207)]); for (let i = 0; i < n; i++) {
      const f = k => rnd(c * 7 + i, k, 203), at = f(1), base = BASE[f(2) * BASE.length | 0], s = base === 'walk' ? -11 - 9 * f(3) : i % 4 === 3 ? -14 - 84 * f(3) * f(3) : g[i % 3][1] + 5.5 * (f(3) - .5), u = i % 4 === 3 || base === 'walk' ? (c + at) * CU : (c + g[i % 3][0] * .6 + .2) * CU + 5 * (at - .5), kind = KIN[f(5) * KIN.length | 0], L = looks(kind, f(6)), p = shorePoint(u, s); L.tall *= 1.2; L.wide *= 1.2; o.push({ kind, ...L, dim: .26, u, s, x: p.x, z: p.z, y: height(p.x, p.z), yaw: f(7) * TAU, face: f(7) * TAU, base, dir: f(8) < .5 ? 1 : -1, clip: base, t: f(9) * 5, r: .4, fk: 1, fade: 0, flash: 0, st: 0, w: 0, hot: 0, lag: .1 + .5 * f(4) });
    } this.cells.set(c, o); return o;
  }
  update(dt, crowd, on) {
    if (!on || !coast.on || wave.r > 1e6) { if (this.cells.size) this.cells.clear(); return; } const h = this.h, b = h.bike, p = b.p, s0 = shoreS(p.x, p.z); if (s0 < -520 || s0 > 330) return; const key = coast.x + coast.z; if (key !== this.key) { this.key = key; this.cells.clear(); this.nt = 0; } this.t += dt; this.loud -= dt;
    if ((this.nt -= dt) < 0) { this.nt = .25; const u = alongShore(p.x, p.z), a = Math.floor((u - SEE) / CU), z = Math.floor((u + SEE) / CU); this.L.length = 0; for (let c = a; c <= z; c++) for (const e of this.cell(c)) { e.d = hyp(e.x - p.x, e.z - p.z); if (e.d < SEE) this.L.push(e); } this.L.sort((q, r) => q.d - r.d); if (this.L.length > MOST) this.L.length = MOST; if (this.cells.size > 160) for (const c of [...this.cells.keys()]) if (Math.abs((c + .5) * CU - u) > SEE + 300) this.cells.delete(c); }
    const V = b.vel, sp = hyp(V.x, V.z), foot = !!b.free, low = p.y - height(p.x, p.z) < 9, vx = sp > 1 ? V.x / sp : 0, vz = sp > 1 ? V.z / sp : 0; let glad = 0, over = 0;
    for (const e of this.L) {
      const dx = e.x - p.x, dz = e.z - p.z, d = e.d = hyp(dx, dz); let rate = 1;
      // is he coming this way? Then off to the side, in good time, however fast that has to be
      if (e.st < 2 && low && !foot && sp > 3) { const run = dx * vx + dz * vz, off = -dx * vz + dz * vx, wide = b.kind === 'boat' || b.kind === 'buggy' ? 4.2 : 3.1, tc = run / sp; if (run > -1.5 && (tc < .62 || run < 7) && Math.abs(off) < wide) { const k = off >= 0 ? 1 : -1, need = wide + 1.6 - Math.abs(off), t = Math.max(.12, tc * .8); e.st = 2; e.lx = -vz * k; e.lz = vx * k; e.D = need + 1.4; e.lv = Math.min(40, Math.max(8, need / t)); e.go = 0; e.yaw = Math.atan2(-e.lx, -e.lz); act(e, 'leap', .05); over++; } }
      if (e.st === 2) { rate = e.go < e.D ? Math.max(1, .50 / (e.D / e.lv)) : 1; if (e.go < e.D) { const m = Math.min(e.D - e.go, e.lv * dt); e.go += m; e.x += e.lx * m; e.z += e.lz * m; e.y = height(e.x, e.z); } if (e.t > 1.28) { e.st = 1; e.hot = 2.2 + 2 * e.lag; act(e, e.lag > .3 ? 'cheer' : 'wave', .15); } }
      else {
        const near = d < 26 + sp * .75, fast = sp > 19 && !foot && near && d < 120; if (fast) { e.w += dt; if (e.w > e.lag) e.hot = Math.max(e.hot, 1.4 + 2 * e.lag); } else e.w = 0; if (foot && d < 6 && e.hot <= 0) e.hot = .6; if (e.hot > 0) { e.hot -= dt; glad += d < 70 ? 1 : 0; e.st = 1; act(e, foot ? 'wave' : 'cheer', .15); e.yaw = turn(e.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9)); }
        else { if (e.st) { e.st = 0; act(e, e.base, .3); } if (e.base === 'walk') { const v = 1.15 * dt * e.dir; e.u += v; const q = shorePoint(e.u, shoreS(e.x, e.z)); e.yaw = turn(e.yaw, Math.atan2(-(q.x - e.x) * 1, -(q.z - e.z) * 1), 1 - Math.exp(-dt * 6)); if (hyp(q.x - e.x, q.z - e.z) < 3) { e.x = q.x; e.z = q.z; } e.y = height(e.x, e.z); if (Math.abs(e.u - e.u0 || (e.u0 ??= e.u, 0)) > 40) { e.dir = -e.dir; e.u0 = e.u; } } else e.yaw = turn(e.yaw, e.face, 1 - Math.exp(-dt * 4)); }
      }
      tick(e, dt, rate); crowd.draw(e);
    }
    if (over && h.word && Math.random() < .5) { const e = this.L.find(e => e.st === 2); if (e) h.word(YELL[Math.random() * YELL.length | 0], p.clone().set(e.x, e.y + 2, e.z)); }
    if (over) { h.add?.(60 * over, 2, null); this.dived = (this.dived || 0) + over; } if (glad > 4 && this.loud < 0 && sp > 19) { this.loud = 5.5; h.snd.play('cheer', Math.min(.55, .16 + glad * .022), .95 + .12 * Math.random()); h.add?.(250, 4, 'Beach favourite'); }
  }
}
