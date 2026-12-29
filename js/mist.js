// Through a cloud: up close the big billow falls into pieces that hang where they are, they part around him and curl in behind,
// and he pulls a tail of cloud out into the clear air. Everything is drawn with the clouds of far.js.
import { GRADE } from './terrain.js';
import { LITE } from './shared.js';

const MAX = LITE ? 90 : 150, rnd = Math.random, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export class Mist {
  constructor() { this.L = []; this.big = []; this.k = 0; this.pull = 0; this.way = 0; this.run = 0; }
  // how deep a point is in a cloud: 0 outside .. 1 in the middle. big: the billows around the camera as [x, y of the middle, z, w]
  depth(p) { let k = 0; for (const b of this.big) { const x = (p.x - b[0]) / (b[3] * .46), y = (p.y - b[1]) / (b[3] * .27), z = (p.z - b[2]) / (b[3] * .46), r = x * x + y * y + z * z; if (r < 1) k = Math.max(k, 1 - Math.sqrt(r)); } return k; }
  put(x, y, z, vx, vy, vz, s0, s1, l, a, own) { if (this.L.length >= MAX) this.L.shift(); this.L.push({ x, y, z, vx, vy, vz, s0, s1, l, a, own, t: 0, k: [0, 2, 4, 6][rnd() * 4 | 0], f: rnd() < .5 ? -1 : 1 }); }
  step(dt, p, v) {
    const s = Math.hypot(v.x, v.y, v.z), k = this.k = this.depth(p), ux = v.x / (s || 1), uy = v.y / (s || 1), uz = v.z / (s || 1), h = Math.hypot(ux, uz) || .01, rx = -uz / h, rz = ux / h, bx = -uy * ux / h, by = h, bz = -uy * uz / h;       // r: to his right, b: up as he flies
    this.pull = k > .04 ? Math.min(1, this.pull + dt * 5) : Math.max(0, this.pull - dt / 2.1);
    // pieces ahead, off his line, waiting to be passed
    if (k > .04) { this.way += dt * (9 + s * .42) * (LITE ? .6 : 1); while (this.way > 1) { this.way--; const a = rnd() * 6.283, d = 3.4 + 11 * rnd(), f = 10 + 34 * rnd(), c = Math.cos(a) * d, e = Math.sin(a) * d * .8; this.put(p.x + ux * f + rx * c + bx * e, p.y + uy * f + by * e, p.z + uz * f + rz * c + bz * e, 0, 0, 0, 2.2 + 3.4 * rnd(), 5 + 5 * rnd(), 1.5 + rnd(), .55 + .35 * k, 0); } }
    // the tail: torn off left and right of him, spinning
    if (this.pull > 0 && s > 6) { this.run += Math.min(4, s * dt / (LITE ? 1.9 : 1.15)); while (this.run > 1) { this.run--; const q = rnd() * Math.min(4, s * dt), side = (this.sd = -(this.sd || 1)), o = .5 + .7 * rnd(), w = side * (1.2 + 1.6 * rnd()), lift = 1.5 * rnd() - .3, g = .10 + .14 * rnd(); this.put(p.x - ux * (q + 1.2) + rx * side * o, p.y - uy * (q + 1.2) + .1 + .7 * rnd(), p.z - uz * (q + 1.2) + rz * side * o, v.x * g + rx * w, v.y * g + lift, v.z * g + rz * w, .55 + .5 * rnd(), 2.4 + 2.6 * rnd(), 1.1 + .9 * rnd(), .80 * this.pull, 1); } }
    // and the part of it that clings to him: it is carried along, slips back past the camera and lets go
    if (this.pull > 0 && s > 6) { this.hug = (this.hug || 0) + dt * (LITE ? 30 : 48) * this.pull; while (this.hug > 1) { this.hug--; const a = rnd() * 6.283, d = .55 + .75 * rnd(), c = Math.cos(a) * d, e = Math.sin(a) * d, b = 1.0 * rnd() - .2, g = .90 + .07 * rnd(); this.put(p.x - ux * b + rx * c + bx * e, p.y - uy * b + by * e + .15, p.z - uz * b + rz * c + bz * e, v.x * g + rx * c * 1.6, v.y * g + by * e * 1.6, v.z * g + rz * c * 1.6, .14 + .14 * rnd(), .5 + .6 * rnd(), .55 + .45 * rnd(), .95 * this.pull, 2); } }
    this.L = this.L.filter(q => (q.t += dt) < q.l); for (const q of this.L) {
      // he goes by: they are shoved aside and dragged along a little, then curl back into the gap
      if (!q.own) { const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, al = dx * ux + dy * uy + dz * uz; if (al < 5 && al > -7) { let ox = dx - ux * al, oy = dy - uy * al, oz = dz - uz * al; const d = Math.hypot(ox, oy, oz) || .1; if (d < 9) { const f = (1 - d / 9) * Math.min(1, s / 30) * dt * (al > -1.5 ? 46 : -26); q.vx += ox / d * f + ux * Math.abs(f) * .5; q.vy += oy / d * f + uy * Math.abs(f) * .5; q.vz += oz / d * f + uz * Math.abs(f) * .5; } } }
      const e = Math.exp(-dt * (q.own === 2 ? .30 + 1.3 * q.t : q.own ? 1.5 : 1.1)); q.vx *= e; q.vy *= e; q.vz *= e; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
    return k;
  }
  // hand the pieces to the clouds: [distance, x, height over the slope, z, half width, picture, mirrored, strength, small]
  draw(P, wx, wy, wz) { for (const q of this.L) { const u = q.t / q.l, w = q.s0 + (q.s1 - q.s0) * (1 - (1 - u) * (1 - u)), x = q.x - wx, y = q.y - wy, z = q.z - wz, d = Math.hypot(x, y, z), a = q.a * cl(u * (q.own ? 9 : 4)) * cl((1 - u) * 1.6) * cl((d - w * .55) / (w * .8)); if (a > .01) P.push([d, x, q.y - GRADE * q.z - .39 * w, z, w, q.k, q.f, a, 1]); } }
  // a billow up close: its big picture (strength o) hands over to a dozen smaller ones standing in the same place
  crumble(P, X, y, Z, w, o, seed, dy) { const n = LITE ? 9 : 15, m = 1 - o; for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed * 40, r = Math.sqrt((i + .5) / n) * w * .56, h = (((i * .618 + seed * 7) % 1) - .42) * w * .34 * (1 - .55 * (i + .5) / n), v = w * (.17 + .15 * ((i * .377 + seed * 3) % 1)), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, d = Math.hypot(x, dy + h, z), f = m * cl((d - v * .5) / (v * .9)); if (f > .01) P.push([d, x, y + .39 * w + h - .39 * v, z, v, (i * 2) % 8, i & 1 ? 1 : -1, f, .5]); } }
}
