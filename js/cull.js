// What the camera cannot see is not worked out at all: grass in cells, the hill in wedges, trees one by one.
// Everything here errs on the side of drawing: a cell only goes when all of it lies outside one side of the view.
import * as T from '../vendor/three.module.min.js';
import { dropY } from './shared.js';
const M = new T.Matrix4();
// the four sides of the view and the plane of the lens, in the picture's own coordinates (the world minus org)
export class View {
  constructor() { this.p = new Float32Array(20); this.x = this.y = this.z = 0; this.on = !/nocull/.test(globalThis.location?.hash || ''); }
  read(cam) {
    cam.updateMatrixWorld(); const e = M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, p = this.p; this.x = cam.position.x; this.y = cam.position.y; this.z = cam.position.z;
    for (let k = 0; k < 4; k++) { const a = k >> 1, s = k & 1 ? -1 : 1; for (let i = 0; i < 4; i++) p[k * 4 + i] = e[i * 4 + 3] + s * e[i * 4 + a]; }
    for (let i = 0; i < 4; i++) p[16 + i] = e[i * 4 + 3];
    for (let k = 0; k < 5; k++) { const l = 1 / Math.hypot(p[k * 4], p[k * 4 + 1], p[k * 4 + 2]); for (let i = 0; i < 4; i++) p[k * 4 + i] *= l; } return this;
  }
  box(x0, x1, y0, y1, z0, z1) {
    const p = this.p; for (let k = 0; k < 20; k += 4) { const a = p[k], b = p[k + 1], c = p[k + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + p[k + 3] < 0) return false; } return true;
  }
  ball(x, y, z, r) { const p = this.p; for (let k = 0; k < 20; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < -r) return false; return true; }
}
export const view = new View();          // the camera of this picture, read once just before it is drawn
// ---- grass: the blades of one square lie sorted in 16 x 16 cells. A blade finds itself by its number: which cell of the list, which blade in it ----
export const CELLS = 16; const CC = CELLS * CELLS, SEEDW = 512;
export const seeds = count => { const per = Math.floor(count / CC), r = new Float32Array(per * CC * 4); for (let c = 0, i = 0; c < CC; c++) for (let j = 0; j < per; j++) { r[i++] = (c % CELLS + Math.random()) / CELLS; r[i++] = ((c / CELLS | 0) + Math.random()) / CELLS; r[i++] = Math.random(); r[i++] = Math.random(); } return { r, per, n: per * CC }; };
export const FINDV = 'uniform highp sampler2D uSeed,uList; uniform ivec2 uPk; uniform int uFrom; vec4 seedOf(int k){ int c=k/uPk.x,id=int(texelFetch(uList,ivec2(c,0),0).r+.5)*uPk.y+k-c*uPk.x; return texelFetch(uSeed,ivec2(id%512,id/512),0); }';
export class Cells {
  constructor(count) {
    const s = seeds(count), rows = Math.ceil(s.n / SEEDW), d = new Float32Array(SEEDW * rows * 4); d.set(s.r); this.n = s.n; this.per = s.per; this.r = s.r;
    const t = new T.DataTexture(d, SEEDW, rows, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true;
    this.l = new Float32Array(CC); for (let i = 0; i < CC; i++) this.l[i] = i; const l = this.t = new T.DataTexture(this.l, CC, 1, T.RedFormat, T.FloatType); l.minFilter = l.magFilter = T.NearestFilter; l.needsUpdate = true;
    this.u = { uSeed: { value: t }, uList: { value: l }, uPk: { value: new T.Vector2(s.per, s.per) }, uFrom: { value: 0 } }; this.k = new Int32Array(CC); this.use = s.per;
  }
  // tile: size of the square, off and ct as in the shader, near and far: between which distances a blade can stand at all, band: how low and high the ground is around a cell.
  // Cells nearer than split come first in the list: those blades are drawn finely, all others coarsely
  pick(V, tile, ox, oz, cx, cz, near, far, band, split) {
    const w = tile / CELLS, L = this.l, K = this.k; let n = 0, same = true, a0 = 0;
    for (let c = 0; c < CC; c++) {
      let x0 = c % CELLS / CELLS - ox, z0 = (c / CELLS | 0) / CELLS - oz; x0 = (x0 - Math.floor(x0) - .5) * tile + cx; z0 = (z0 - Math.floor(z0) - .5) * tile + cz;
      let on = !V.on, close = 1e9; const a = x0 + w > cx + tile / 2 ? 2 : 1, b = z0 + w > cz + tile / 2 ? 2 : 1;          // a cell on the seam lies half at one end of the square and half at the other
      for (let i = 0; i < a && !on; i++) for (let j = 0; j < b && !on; j++) {
        const X0 = x0 - i * tile, Z0 = z0 - j * tile, X1 = X0 + w, Z1 = Z0 + w, nx = Math.max(X0, -X1, 0), nz = Math.max(Z0, -Z1, 0); const dd = nx * nx + nz * nz; if (dd < close) close = dd; if (dd > far * far) continue;
        if (near > 0) { const fx = Math.max(-X0, X1), fz = Math.max(-Z0, Z1); if (fx * fx + fz * fz < near * near) continue; }
        const h = band(X0, X1, Z0, Z1); if (V.box(V.x + X0 - .7, V.x + X1 + .7, h[0], h[1], V.z + Z0 - .7, V.z + Z1 + .7)) on = true;
      }
      if (on) { n++; if (close < split * split) { a0++; K[c] = 1; } else K[c] = 2; } else K[c] = 0;
    }
    for (let c = 0, i = 0, j = a0; c < CC; c++) if (K[c]) { const at = K[c] === 1 ? i++ : j++; if (L[at] !== c) { L[at] = c; same = false; } } this.a = a0;
    if (!same) this.t.needsUpdate = true; return n;
  }
}
// ---- a square of ground around you, cut into wedges like a cake. What is in view is always one piece of the cake, so it stays one single draw ----
export const WEDGES = 32;
// the corners of the tightest line around all these points. All of them: with one missing, a piece right under the lens goes unseen
const rim = (L, px, pz) => {
  const P = [...new Set(L)].map(i => [px(i), pz(i)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P.length < 3) return P; const side = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && side(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return half(P).concat(half(P.reverse()));
};
export function cake(tris, px, pz) {
  const B = Array.from({ length: WEDGES }, () => []), H = [], start = [0];
  for (let i = 0; i < tris.length; i += 3) { const a = tris[i], b = tris[i + 1], c = tris[i + 2], x = px(a) + px(b) + px(c), z = pz(a) + pz(b) + pz(c); B[Math.min(WEDGES - 1, Math.floor((Math.atan2(z, x) / (2 * Math.PI) + .5) * WEDGES))].push(a, b, c); }
  for (const L of B) { H.push(rim(L, px, pz)); start.push(start[start.length - 1] + L.length); }
  const one = B.flat(); return { index: one.concat(one), start, H, n: one.length };
}
// which piece of it is seen. x, z: where its middle stands in the picture, s: metres for each step of the grid, y(x, z): about how high it is there, lo, hi: how far it can be off that
export function piece(V, K, g, x, z, s, y, lo, hi) {
  if (!V.on) return g.setDrawRange(0, K.n), true; const p = V.p, seen = []; for (const h of K.H) for (const q of h) { q[2] = x + q[0] * s; q[4] = z + q[1] * s; q[3] = y(q[2], q[4]); }
  for (let w = 0; w < WEDGES; w++) {
    const h = K.H[w]; let on = h.length > 0; if (on) for (let k = 0; k < 20 && on; k += 4) { const a = p[k], b = p[k + 1], c = p[k + 2], d = p[k + 3]; let out = true; const e = d + b * (b > 0 ? hi : lo); for (const q of h) if (a * q[2] + b * q[3] + c * q[4] + e >= 0) { out = false; break; } if (out) on = false; } seen.push(on);
  }
  let best = 0, at = 0; for (let i = 0; i < WEDGES; i++) { if (seen[i]) continue; let n = 0; while (n < WEDGES && !seen[(i + n) % WEDGES]) n++; if (n > best) { best = n; at = i; } }
  if (best >= WEDGES) return g.setDrawRange(0, 0), false; if (!best) return g.setDrawRange(0, K.n), true;
  const a = (at + best) % WEDGES, n = WEDGES - best, from = K.start[a], to = a + n <= WEDGES ? K.start[a + n] : K.n + K.start[a + n - WEDGES]; g.setDrawRange(from, to - from); return true;
}
// ---- many of the same thing: only those in view are handed to the graphics chip ----
export class Pick {
  // low: the same thing with fewer corners, for everything farther away than cut. keep: nearer than that it always stays, because its shadow may be seen while it is not
  constructor(mesh, r, up = 0, { low, cut = 1e9, keep = 0 } = {}) { this.m = mesh; this.a = new Float32Array(mesh.instanceMatrix.array.length); this.n = 0; this.r = r; this.up = up; this.sum = -1; this.low = low; this.cut = cut; this.keep = keep; }
  set(i, m) { m.toArray(this.a, i * 16); }
  step(V, force) {
    const A = this.a, D = this.m.instanceMatrix.array, E = this.low?.instanceMatrix.array, N = this.n; let n = 0, f = 0, sum = N; for (let i = 0; i < N; i++) { const o = i * 16, s = Math.hypot(A[o], A[o + 1], A[o + 2]), d = Math.hypot(A[o + 12] - V.x, A[o + 13] - V.y, A[o + 14] - V.z); if (V.on && d > this.keep && !V.ball(A[o + 12], A[o + 13] + this.up * s + dropY(A[o + 12] - V.x, A[o + 14] - V.z), A[o + 14], this.r * s + 3 + d * .02)) continue; if (E && d > this.cut) { sum = (sum * 33 + i + 3) | 0; for (let j = 0; j < 16; j++) E[f * 16 + j] = A[o + j]; f++; } else { sum = (sum * 31 + i + 7) | 0; for (let j = 0; j < 16; j++) D[n * 16 + j] = A[o + j]; n++; } }
    this.m.count = n; if (E) this.low.count = f; if (sum === this.sum && !force) return; this.sum = sum; for (const [m, k] of [[this.m, n], [this.low, f]]) if (m) { const q = m.instanceMatrix; q.clearUpdateRanges(); q.addUpdateRange(0, Math.max(1, k) * 16); q.needsUpdate = true; }
  }
}
