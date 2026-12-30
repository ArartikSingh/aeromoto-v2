// The hill in front of you, worked out beside the game (js/ahead.js asks for it). Same sums as in the game itself, on another core of the processor.
import { setWorld, setHill, solid, farHeight, rampPart, dirtPaint, chunksOut } from './terrain.js';
let made = []; chunksOut.on = (k, c) => made.push([k, c.slice()]);
onmessage = ({ data: d }) => {
  if (d.seed !== undefined) { if (d.seed !== d.was) setWorld(d.seed); setHill(d.hill); made = []; return; }
  const n = d.at.length / 2, a = new Float32Array(n * 1024), near = d.l < 4, s = d.s;
  for (let b = 0, k = 0; b < n; b++) { const i0 = d.at[b * 2] * 16, j0 = d.at[b * 2 + 1] * 16; for (let j = j0; j < j0 + 16; j++) for (let i = i0; i < i0 + 16; i++, k += 4) { const x = i * s, z = j * s; a[k] = near ? solid(x, z) : farHeight(x, z); a[k + 2] = rampPart(); a[k + 1] = dirtPaint(x, z, !near, s * 2.2); } }
  const c = made; made = []; postMessage({ e: d.e, l: d.l, at: d.at, a, c }, [a.buffer, ...c.map(q => q[1].buffer)]);
};
