// At 400 km/h more than a thousand new points of the hill come into the maps with every picture. Worked out in the middle of making that picture they were
// the largest piece of the game's own work on a phone. So a worker does it, about a second ahead of where you are going, in blocks of 16 by 16 points.
// What has not arrived in time is still worked out on the spot: the hill is always the same, with the worker or without it.
import { world, giveChunk } from './terrain.js';
const R = 128, TIME = 1.1, FAR = 176, id = (i, j) => (i + 1048576) * 2097152 + j + 1048576;
export class Ahead {
  constructor(levels) { this.lv = levels; this.L = levels.map(q => ({ s: q.s, has: new Map(), key: '' })); this.e = 0; this.seed = this.hill = undefined; this.extra = null; this.v = [0, 0]; this.p = null; try { this.w = new Worker(new URL('./hillwork.js', import.meta.url), { type: 'module' }); this.w.onmessage = m => this.take(m.data); this.w.onerror = () => this.stop(); } catch { this.w = null; } }
  stop() { this.w?.terminate(); this.w = null; for (const q of this.L) q.has.clear(); }
  take(d) { if (d.e !== this.e) return; for (const [k, c] of d.c) giveChunk(k, c); const H = this.L[d.l].has; for (let b = 0; b < d.at.length / 2; b++) { const k = id(d.at[b * 2], d.at[b * 2 + 1]); if (H.has(k)) H.set(k, d.a.subarray(b * 1024, b * 1024 + 1024)); } }
  // one block of the map, if it is already here
  get(l, i, j) { return this.w && this.L[l].has.get(id(i, j)); }
  // you are about to be set down there
  expect(x, z) { this.extra = { x, z, t: 3 }; }
  look(x, z, dt) {
    if (!this.w) return; if (world.seed !== this.seed || world.hill !== this.hill) { this.w.postMessage({ seed: world.seed, was: this.seed, hill: world.hill && { x: world.hill.x, z: world.hill.z } }); this.seed = world.seed; this.hill = world.hill; this.e++; for (const q of this.L) { q.has.clear(); q.key = ''; } }
    const V = this.v; if (this.p && dt > 1e-4) { const a = (x - this.p[0]) / dt, b = (z - this.p[1]) / dt; if (Math.abs(a) + Math.abs(b) < 900) { V[0] += (a - V[0]) * .3; V[1] += (b - V[1]) * .3; } else V[0] = V[1] = 0; } (this.p ||= [0, 0])[0] = x; this.p[1] = z; const X = this.extra; if (X && (X.t -= dt) < 0) this.extra = null;
    for (let l = 0; l < this.L.length; l++) {
      const q = this.L[l], s = q.s, cx = Math.floor(x / s), cz = Math.floor(z / s), lim = v => Math.max(-FAR, Math.min(FAR, Math.round(v * TIME / s))), nx = cx + lim(V[0]), nz = cz + lim(V[1]), E = this.extra, ex = E ? Math.floor(E.x / s) : 0, ez = E ? Math.floor(E.z / s) : 0;
      const a = Math.min(cx, nx) - R >> 4, b = Math.max(cx, nx) + R - 1 >> 4, c = Math.min(cz, nz) - R >> 4, d = Math.max(cz, nz) + R - 1 >> 4, key = `${a} ${b} ${c} ${d} ${E ? (ex >> 4) + ' ' + (ez >> 4) : ''}`; if (key === q.key) continue; q.key = key;
      // what the map already holds: where it stands now, not where it is about to be moved to in this very picture - the blocks for that move are still needed
      const M = this.lv[l], ox = M.cx ?? 1e9, oz = M.cz ?? 1e9, H = q.has, inside = (i, j) => i * 16 >= ox - R && i * 16 + 16 <= ox + R && j * 16 >= oz - R && j * 16 + 16 <= oz + R, A = ex - R >> 4, B = ex + R - 1 >> 4, C = ez - R >> 4, D = ez + R - 1 >> 4; let at = [];
      const send = () => { if (at.length) this.w.postMessage({ e: this.e, l, s, at }); at = []; }, ask = (i, j) => { if (inside(i, j)) return; const k = id(i, j); if (H.has(k)) return; H.set(k, null); at.push(i, j); if (at.length > 32) send(); };
      for (const k of H.keys()) { const i = Math.floor(k / 2097152) - 1048576, j = k % 2097152 - 1048576; if (inside(i, j) || !(i >= a && i <= b && j >= c && j <= d || E && i >= A && i <= B && j >= C && j <= D)) H.delete(k); }
      for (let j = V[1] < 0 ? d : c; V[1] < 0 ? j >= c : j <= d; j += V[1] < 0 ? -1 : 1) for (let i = a; i <= b; i++) ask(i, j); if (E) for (let j = C; j <= D; j++) for (let i = A; i <= B; i++) ask(i, j); send();
    }
  }
}
