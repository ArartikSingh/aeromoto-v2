// The picture of a plan of the green world: how far every point is from a street, a wall and water. The ground takes its colours and its grass
// from it. That is seconds of arithmetic, so a worker does it, beside the game: done in between two pictures it made phones stutter.
import { WILD, outBox } from './wildmap.js';
const cl = (x, a, b) => Math.min(b, Math.max(a, x));
export const N0 = 256;          // dots across
// gives the picture back at the end; stops every few rows, for whoever has to do it in small pieces
export function* paint(k) {
  const P = WILD[k], o = new Uint8Array(N0 * N0 * 4), R = P.R + 8, S = P.solid.filter(s => s.nest === undefined && !(s.y0 > 2)).map(s => ({ ...s, m: s.r || Math.hypot(s.w, s.d) / 2 })), wet = [], f = m => cl((.5 - m / 12) * 255, 0, 255);
  if (P.stream) for (let i = 0; i < P.stream.length - 1; i++) wet.push([...P.stream[i], ...P.stream[i + 1]]);
  for (let j = 0; j < N0; j++) { const V = ((j + .5) / N0 - .5) * 2 * R; for (let i = 0; i < N0; i++) { const u = ((i + .5) / N0 - .5) * 2 * R, n = (j * N0 + i) * 4; let w = 9, a = 9; for (const s of S) { const d = Math.hypot(u - s.u, V - s.v) - s.m; if (d > w) continue; w = Math.min(w, s.r ? d : outBox(s, u, V)); }
      for (const [x0, y0, x1, y1] of wet) { const x = x1 - x0, y = y1 - y0, t = cl(((u - x0) * x + (V - y0) * y) / (x * x + y * y), 0, 1); a = Math.min(a, Math.hypot(u - x0 - x * t, V - y0 - y * t) - 4.6 - 1.4 * Math.sin((x0 + x * t) * .13)); } if (P.id === 'pond') a = Math.min(a, Math.hypot(u, V) - 24);
      o[n] = f(P.way(u, V)); o[n + 1] = f(w); o[n + 2] = f(a); o[n + 3] = 255; } if (j % 4 === 3) yield; }
  return o;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = e => { for (const k of e.data) { const it = paint(k); let r; do r = it.next(); while (!r.done); postMessage({ k, o: r.value }, [r.value.buffer]); } };
