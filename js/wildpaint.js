// The picture of a plan of the green world: how far every point is from a street, a wall and water. The ground takes its colours and its grass
// from it. That is seconds of arithmetic, so a worker does it, beside the game: done in between two pictures it made phones stutter.
import { WILD, outBox } from './wildmap.js';
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
export const N0 = 256;          // dots across
// gives the picture back at the end; stops every few rows, for whoever has to do it in small pieces
export function* paint(k) {
  const P = WILD[k], o = new Uint8Array(N0 * N0 * 4), R = P.R + 8, f = m => cl((.5 - m / 12) * 255, 0, 255), at = i => ((i + .5) / N0 - .5) * 2 * R, line = (ax, ay, bx, by, w) => ({ ax, ay, x: bx - ax, y: by - ay, w, u: (ax + bx) / 2, v: (ay + by) / 2, m: Math.hypot(bx - ax, by - ay) / 2 + w });
  const ways = P.streets.flatMap(L => L.pts.slice(1).map((q, i) => line(...L.pts[i], ...q, L.w / 2))), wet = P.stream ? P.stream.slice(1).map((q, i) => line(...P.stream[i], ...q, 6)) : [];
  const S = P.solid.filter(s => s.nest === undefined && !(s.y0 > 2)).map(s => ({ ...s, m: s.r || Math.hypot(s.w, s.d) / 2 }));
  const off = (L, u, v) => { const t = Math.max(0, Math.min(1, ((u - L.ax) * L.x + (v - L.ay) * L.y) / (L.x * L.x + L.y * L.y))); return [Math.hypot(u - L.ax - L.x * t, v - L.ay - L.y * t), t]; };
  // nothing further away than 6 metres shows. So the picture is made in tiles, and each looks only at what comes near it
  const B = 16, half = B / N0 * R * 1.42; for (let J = 0; J < N0; J += B) { for (let I = 0; I < N0; I += B) { const cu = (at(I) + at(I + B - 1)) / 2, cv = (at(J) + at(J + B - 1)) / 2, by = q => Math.hypot(q.u - cu, q.v - cv) - q.m < half + 9.5, W1 = ways.filter(by), S1 = S.filter(by), A1 = wet.filter(by);
    for (let j = J; j < J + B; j++) { const V = at(j); for (let i = I; i < I + B; i++) { const u = at(i), n = (j * N0 + i) * 4; let d = 9, w = 9, a = 9; for (const L of W1) d = Math.min(d, off(L, u, V)[0] - L.w); for (const q of P.squares) d = Math.min(d, Math.hypot(u - q.u, V - q.v) - q.r);
      for (const s of S1) { const e = Math.hypot(u - s.u, V - s.v) - s.m; if (e > w) continue; w = Math.min(w, s.r ? e : outBox(s, u, V)); }
      for (const L of A1) { const [e, t] = off(L, u, V); a = Math.min(a, e - 4.6 - 1.4 * Math.sin((L.ax + L.x * t) * .13)); } if (P.id === 'pond') a = Math.min(a, Math.hypot(u, V) - 24);
      o[n] = f(d); o[n + 1] = f(w); o[n + 2] = f(a); o[n + 3] = 255; } } } yield; }
  return o;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => { for (const k of e.data) { const it = paint(k); let r; do r = it.next(); while (!r.done); postMessage({ k, o: r.value }, [r.value.buffer]); } };
