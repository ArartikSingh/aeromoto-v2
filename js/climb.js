// The road up the giant: where it lies, and what it does for the bike. Its look is in skyroad.js.
// The line comes from assets/climb.json (tools/make_climb.py): a point every ten metres, seen from the foot of the tower.
const CELL = 80, ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const ride = { on: null };          // the way the wheels are on right now, if any
// A way: a line of points with a flat deck across it. The road up the giant, the tunnel in the sea and the night hill are all ways.
export class Way {
  constructor(W, STEP, FAST, push = 60) { Object.assign(this, { W, STEP, FAST, push, help: 1, on: false, riding: false, s: -1, n: 0, x: 0, y: 0, z: 0, q: { i: 0, t: 0, lat: 0, h: 0 }, a: { i: 0, t: 0, lat: 0, h: 0 }, last: 0, best: 0, flew: false, hit: 0 }); }
  // what the physics asks of a place that has only this way in it
  height(x, z, y = 1e9) { return this.find(x, z, y + 1.8, this.a, .4) ? this.y + this.a.h : -1e5; }
  normal(x, z, e, o) { return this.find(x, z, 1e9, this.a, 3) ? this.slope(this.a, o) : o.set(0, 1, 0); }
  boost() { return 0; }
  dirt() { return 0; }
  spot(x, z) { return { x, z }; }
  turn() { return 0; }
  load(d) { this.src = Float32Array.from(d.p, k => k / 10); this.n = this.src.length / 3; this.lip = d.lip; this.air = d.air; this.wall = d.wall; }
  // lays the first stretch on the grass of this place, then works out which way every point leads and how it bends
  place(x, y, z, ground) {
    if (!this.src) return; const n = this.n, P = this.P = this.src.slice(), G = new Float32Array(270); Object.assign(this, { x, y, z, on: true, riding: false, s: -1, last: 0, best: 0, flew: false });
    for (let i = 0; i < 270; i++) { G[i] = ground(x + P[3 * i], z + P[3 * i + 2]) - y + .22; P[3 * i + 1] += Math.max(G[i], -40) * (1 - ss(110, 250, i)); }
    for (let k = 0; k < 24; k++) { for (let i = 0; i < 270; i++) P[3 * i + 1] = Math.max(P[3 * i + 1], G[i]); let a = P[1]; for (let i = 1; i < 300; i++) { const b = P[3 * i + 1]; P[3 * i + 1] = (a + 2 * b + P[3 * i + 4]) / 4; a = b; } } P[1] = G[0] - .1; this.set(P);
  }
  // which way every point leads and how it bends
  set(P) {
    const n = this.n = P.length / 3, { STEP } = this; this.P = P; this.lip ??= n - 1; this.air ??= n; const D = this.D = new Float32Array(3 * n), K = this.K = new Float32Array(n), V = this.V = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = P[3 * b] - P[3 * a], dy = P[3 * b + 1] - P[3 * a + 1], dz = P[3 * b + 2] - P[3 * a + 2], l = Math.hypot(dx, dz); D[3 * i] = dx / l; D[3 * i + 1] = dy / l; D[3 * i + 2] = dz / l; }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), l = (b - a) * STEP; K[i] = (D[3 * a] * -D[3 * b + 2] + D[3 * a + 2] * D[3 * b]) / l; V[i] = (Math.atan(D[3 * b + 1]) - Math.atan(D[3 * a + 1])) / l; }
    this.cells = new Map(); for (let i = 0; i < n - 1; i++) { const x0 = Math.min(P[3 * i], P[3 * i + 3]) - 30, x1 = Math.max(P[3 * i], P[3 * i + 3]) + 30, z0 = Math.min(P[3 * i + 2], P[3 * i + 5]) - 30, z1 = Math.max(P[3 * i + 2], P[3 * i + 5]) + 30; for (let u = Math.floor(x0 / CELL); u <= Math.floor(x1 / CELL); u++) for (let w = Math.floor(z0 / CELL); w <= Math.floor(z1 / CELL); w++) { const k = u * 4096 + w; (this.cells.get(k) || this.cells.set(k, []).get(k)).push(i); } }
  }
  off() { this.on = this.riding = false; this.s = -1; if (ride.on === this) ride.on = null; }
  // is this place on stretch i? Cross lines are shared between neighbours, so there are no steps at the joints
  seg(i, x, z, o) {
    if (i < 0 || i >= this.n - 1) return false; const P = this.P, D = this.D, a = 3 * i, b = a + 3, d0 = (x - P[a]) * D[a] + (z - P[a + 2]) * D[a + 2]; if (d0 < 0) return false; const d1 = (P[b] - x) * D[b] + (P[b + 2] - z) * D[b + 2]; if (d1 < 0) return false;
    const t = d0 / (d0 + d1 || 1), dx = D[a] + (D[b] - D[a]) * t, dz = D[a + 2] + (D[b + 2] - D[a + 2]) * t; o.lat = -(x - P[a] - (P[b] - P[a]) * t) * dz + (z - P[a + 2] - (P[b + 2] - P[a + 2]) * t) * dx; o.i = i; o.t = t; o.h = P[a + 1] + (P[b + 1] - P[a + 1]) * t; return true;
  }
  // the highest stretch under this place that is not above y; wide: how far past the edge still counts
  find(X, Z, Y, o, wide = 0) {
    const { W } = this, x = X - this.x, z = Z - this.z, y = Y - this.y; if (x * x + z * z > 2e7) return false; for (const k of [0, 1, -1, 2, -2]) if (this.seg(this.last + k, x, z, o) && Math.abs(o.lat) <= W + wide && o.h <= y && (y > 1e8 || y - o.h < 300)) { this.last = o.i; return true; }
    const c = this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (!c) return false; let h = -1e9, i = -1; for (const k of c) if (this.seg(k, x, z, o) && Math.abs(o.lat) <= W + wide && o.h <= y && o.h > h) { h = o.h; i = k; } if (i < 0) return false; this.last = i; return this.seg(i, x, z, o);
  }
  top(x, z, y) { return this.find(x, z, y + 1.8, this.a) ? this.y + this.a.h : -1e9; }
  // is this place under the first stretch, or close beside it? Houses and trees keep away from there
  under(X, Z, r = 27) { if (!this.on) return false; const x = X - this.x, z = Z - this.z, c = this.cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (!c) return false; const P = this.P; for (const k of c) if (k < 230 && Math.hypot(P[3 * k] - x, P[3 * k + 2] - z) < r) return true; return false; }
  slope(o, out) { const a = 3 * o.i, D = this.D, s = D[a + 1] + (D[a + 4] - D[a + 1]) * o.t, l = Math.hypot(1, s); out.x = -D[a] * s / l; out.y = 1 / l; out.z = -D[a + 2] * s / l; return out; }
  // After every step of the ride: the whole ride is turned with the road, so a bend feels like a straight and the bike never
  // has to lean into 200 metres a second; the walls at the edge hold you, and the lit arrows push.
  hold(b, dt, turn) {
    // the first stretch lies a little above the grass in places: coming from the side the wheels hop onto it
    if (this.leads && !this.riding && !b.suit && !b.free && !b.crashed && this.find(b.p.x, b.p.z, b.p.y + 4.5, this.q, 3) && this.q.i < 70) { const up = this.y + this.q.h + .62 - b.p.y; if (up > .5) for (const p of [b, b.hip, b.chest]) { p.p.y += up; const w = p.v || p.vel; if (w.y < 1) w.y = 1; } }
    const { W, FAST } = this, o = this.q, on = !b.suit && !b.free && this.find(b.p.x, b.p.z, b.p.y + 1.2, o, 1.5), up = on ? b.p.y - this.y - o.h : 1e9; this.hit = Math.max(0, this.hit - dt);
    if (!on || up > (this.riding ? 60 : 5)) { if (this.riding && this.s > this.lip - 12) { this.flew = true; this.s = -1; if (this.leads) { const c = Math.hypot(b.vel.x, b.vel.z) || 1; for (const w of [b.vel, b.hip.v, b.chest.v]) { w.x += b.vel.x / c * 24; w.z += b.vel.z / c * 24; w.y += 52; } } } this.riding = false; if (ride.on === this) ride.on = null; if (b.grounded && !on) this.s = -1; return this.leads && this.lead(b, dt, turn, this.help === 1); }
    { const a = 3 * o.i; if (!this.riding && (Math.abs(o.lat) > W - 1.3 || b.vel.x * this.D[a] + b.vel.z * this.D[a + 2] < .5 * Math.hypot(b.vel.x, b.vel.z) - 1)) return; }        // only crossing it
    this.riding = true; ride.on = this; this.s = o.i + o.t; this.best = Math.max(this.best, this.s); if (b.crashed) return; const a = 3 * o.i, D = this.D, lx = D[a] + (D[a + 3] - D[a]) * o.t, ly = D[a + 1] + (D[a + 4] - D[a + 1]) * o.t, lz = D[a + 2] + (D[a + 5] - D[a + 2]) * o.t, along = b.vel.x * lx + b.vel.z * lz, near = b.grounded || b.air < .3, c = Math.hypot(b.vel.x, b.vel.z);
    // K is the bend to the left. With no steering the bike also settles back along the road, away from the edges
    let y = this.K[o.i] * along; if (along > 8) { const e = Math.atan2(b.vel.x * lz - b.vel.z * lx, along), I = Math.abs(b.input.steer || 0), room = clamp((Math.abs(o.lat) - W * .55) / (W * .36), 0, 1), aim = Math.sign(o.lat) * room * Math.min(.16, 14 / c); y -= clamp(e - aim, -.5, .5) * (I < .1 ? 2.6 : room * 2.2 * (Math.sign(b.input.steer) === Math.sign(o.lat) ? 1 : 0)); }
    turn(0, 1, 0, y * this.help * dt); if (near && o.i < this.lip - 1) { const k = 1 / Math.hypot(lx, lz); turn(-lz * k, 0, lx * k, this.V[o.i] * along * dt); }
    const V = [b.vel, b.hip.v, b.chest.v], over = Math.abs(o.lat) - (W - 1.3); if (over > 0 && up < 5) { const sx = -lz * Math.sign(o.lat), sz = lx * Math.sign(o.lat), out = b.vel.x * sx + b.vel.z * sz; for (const p of [b.p, b.hip.p, b.chest.p]) { p.x -= sx * over; p.z -= sz * over; } if (out > 0) { for (const w of V) { w.x -= sx * out * 1.25; w.z -= sz * out * 1.25; } if (out > 5 && !this.hit) { this.hit = .35; b.events.push({ t: 'rub', k: Math.min(1, out / 30) }); } } }
    if (near && b.input.gas > .1) { const v3 = along * Math.hypot(1, ly), strip = this.strip && this.s > this.strip, want = strip ? 235 : b.boosting ? FAST + 35 : FAST, f = clamp((want - v3) * 2, 0, strip ? 110 : this.push) * dt / Math.hypot(1, ly); for (const w of V) { w.x += lx * f; w.y += ly * f; w.z += lz * f; } }
  }
  // out on the grass, all the way while the game rides itself, else only the last stretch and softly: riding roughly at the first gate, the way there straightens itself
  lead(b, dt, turn, all) {
    if (!b.grounded || b.suit || b.free || Math.abs(b.input.steer || 0) > .1) return; const x = this.x + this.P[0] - b.p.x, z = this.z + this.P[2] - b.p.z, d = Math.hypot(x, z), c = Math.hypot(b.vel.x, b.vel.z); if (d > (all ? 3200 : 900) || d < 12 || c < 8) return; const along = (b.vel.x * x + b.vel.z * z) / (c * d), dir = x * this.D[0] + z * this.D[2]; if (along < (all ? .9 : .82) || dir < 0) return;
    const e = Math.atan2(b.vel.x * z - b.vel.z * x, b.vel.x * x + b.vel.z * z); turn(0, 1, 0, -clamp(e, -.4, .4) * (all ? 1.3 : .6) * dt);
  }
  // where to stand up again after a fall
  back() { const i = clamp(Math.floor(this.s) - 3, 1, this.air - 2), a = 3 * i, P = this.P; return { x: this.x + P[a], y: this.y + P[a + 1] + 1, z: this.z + P[a + 2], yaw: Math.atan2(-this.D[a], -this.D[a + 2]) }; }
}
export const climb = Object.assign(new Way(11, 10, 205), { leads: true });
