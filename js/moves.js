// Standing, walking and running from real motion capture (assets/moves.json, made by tools/make_moves.py). Six loops that
// all start with the left foot in front are mixed by speed; the length of a stride comes from the recording, so feet do not slide.
import * as T from '../vendor/three.module.min.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), Q = new T.Quaternion(), Q2 = new T.Quaternion();
export class Moves {
  constructor(d) {
    const raw = atob(d.q), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); const q = new Int16Array(b.buffer), B = d.bones.length; this.bones = d.bones; this.fingers = d.fingers; let o = 0;
    this.c = d.clips.map(c => { const r = { ...c, at: o, speed: { idle: 0, walk: 1.2, stride: 2.05, jog: 2.9, run: 3.7, sprint: 5.84 }[c.n] }; o += c.N * B * 4; return r; }); this.q = q; this.ease = d.fingers.map((_, i) => new T.Quaternion(...[0, 1, 2, 3].map(k => q[o + i * 4 + k] / 32767)).normalize());
    this.leg = 1; /* how much longer his legs are than those of the man who was recorded */ this.out = d.bones.map(() => new T.Quaternion()); this.pos = new T.Vector3(); this.p2 = new T.Vector3();
  }
  // which two loops lie on either side of this speed, and how far between them
  mix(v) { const C = this.c; v = Math.abs(v); let i = 0; while (i < C.length - 2 && v > C[i + 1].speed) i++; const a = C[i], b = C[i + 1]; return [a, b, clamp((v - a.speed) / (b.speed - a.speed), 0, 1)]; }
  // metres in one full stride, left foot to left foot
  stride(v) { const [a, b, k] = this.mix(v); return this.leg * (.93 - .09 * clamp((Math.abs(v) - 3.7) / 3.3, 0, 1)) * (a.len ? (a.len + (b.len - a.len) * k) * Math.max(1, 1 + (Math.abs(v) / b.speed - 1) * .5 * (k >= 1 ? 1 : 0) + Math.max(0, Math.abs(v) - 12) * .052) : b.len * Math.max(.35, Math.sqrt(k))); }
  sample(c, u, out, pos, w) { const B = this.bones.length, x = ((u % 1) + 1) % 1 * c.N, i = Math.floor(x), j = (i + 1) % c.N, f = x - i, q = this.q; for (let n = 0; n < B; n++) { const a = c.at + (i * B + n) * 4, b = c.at + (j * B + n) * 4; Q.set(q[a], q[a + 1], q[a + 2], q[a + 3]).normalize(); Q2.set(q[b], q[b + 1], q[b + 2], q[b + 3]).normalize(); Q.slerp(Q2, f); if (w >= 1) out[n].copy(Q); else out[n].slerp(Q, w); } const a = c.pos[i], b = c.pos[j], p = this.p2.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f); if (w >= 1) pos.copy(p); else pos.lerp(p, w); }
  // u: how far through the stride. t: time, for breathing while you stand. air: 0 on the ground, 1 in a jump
  pose(v, u, t, air) { const [a, b, k] = this.mix(v), C = this.c, L = C[C.length - 1]; this.sample(a, a.len ? u : t / a.time, this.out, this.pos, 1); if (k > 0) this.sample(b, u, this.out, this.pos, k); if (air > .01) this.sample(L, L.air, this.out, this.pos, air); return this.out; }
}
