// Falling through his own dream: he wakes up in mid air and reacts to what happens round him. Every beat below only says where hands, feet,
// chest and eyes want to be; springs carry them there, so limbs start late, swing past and settle, and trail behind when the body turns.
import * as T from '../vendor/three.module.min.js';
import * as limb from './limbs.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), S = Math.sin, C = Math.cos;
class Spring {
  constructor(n, x) { this.x = Float64Array.from(x || new Array(n).fill(0)); this.d = new Float64Array(n); }
  // f: how quick (per second), z: how damped. Below 1 it swings past
  to(g, dt, f, z) { const w = 6.2832 * f, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < this.x.length; i++) for (let j = 0; j < n; j++) { this.d[i] += (w * w * (g[i] - this.x[i]) - 2 * z * w * this.d[i]) * h; this.x[i] += this.d[i] * h; } return this.x; }
  kick(k) { k.forEach((a, i) => this.d[i] += a); }
}
const DOWN = v(0, -1, 0), SKY = v(0, 1, 0), E = new T.Euler(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), a1 = v(), a2 = v(), F = v(), R = v(), U = v();
// hands from the shoulder and feet from the hip: [outwards, towards the head, to the front], in metres
const FLAT = { l: [.36, .24, .02], r: [.37, .20, .04], al: [.20, -.70, -.34], ar: [.24, -.64, -.40], tl: .8, tr: .8, point: .85 };
const BEATS = {
  // on his back, still asleep: everything loose is blown upwards
  asleep(t, D, P) { P.l = [.20 + .03 * S(t * 1.3), .10, .42]; P.r = [.24, -.04 + .04 * S(t * 1.1 + 1), .40]; P.al = [.13, -.66, .34 + .04 * S(t * 1.5)]; P.ar = [.17, -.58, .44 + .04 * S(t * 1.2 + 2)]; P.bend = [.10, -.30]; P.body = [1.32 + .08 * S(t * .8), .2 * S(t * .5), .14 * S(t * .7)]; P.blink = 1; P.f = 1.1; P.see = null; P.tilt = [.35, -.25]; },
  // eyes open: one sharp breath, everything pulled in, and then thrown wide
  jolt(t, D, P) { const o = sm(.34, .50, t); P.l = mix([.02, .04, .34], [.46, .26, .10], o); P.r = mix([.04, .12, .32], [.42, .34, .16], o); P.al = mix([.10, -.46, .34], [.34, -.72, .10], o); P.ar = mix([.12, -.40, .30], [.30, -.76, -.14], o); P.bend = [0, .34 - .55 * o]; P.wide = 1; P.f = 5; P.z = .55; P.see = t < .55 ? null : DOWN; P.tilt = [0, .5]; },
  // no ground anywhere: arms like windmills, legs running on nothing, head whipping round for something to hold
  flail(t, D, P) { const a = t * 11.5, b = t * 9.2; P.l = [.24 + .10 * S(a * .5), .42 * S(a), .10 + .36 * C(a)]; P.r = [.24 + .10 * C(a * .47), .42 * S(a + 3.4), .10 + .36 * C(a + 3.4)]; P.al = [.16, -.60 + .16 * C(b), .30 * S(b)]; P.ar = [.16, -.60 - .16 * C(b), -.30 * S(b)]; P.bend = [.16 * S(b), .10 + .14 * S(b * .5)]; P.twist = .30 * S(a * .5); P.spin = [2.0, .5, -.9]; P.wide = 1; P.f = 5.5; P.z = .6; const n = Math.floor(t / .62) % 4; P.see = n === 0 ? DOWN : D.way([[.9, .1, -.3], [-.8, .5, .2], [.2, .9, .4]][n - 1]); },
  // something he knows drifts past: he throws himself at it, his hand shuts on nothing, and he looks at the empty hand
  grab(t, D, P) { const m = D.mark(), at = D.inside(m), go = sm(.12, .42, t), own = sm(1.15, 1.5, t) * (1 - sm(2.5, 2.9, t)), r = Math.max(at.z, .15), n = .54 / Math.hypot(at.x, at.y, r); P.r = mix(mix([.30, .10, .10], [at.x * n, at.y * n, r * n], go * (1 - own)), [-.10, .14, .33], own); P.l = mix([.40, -.12, -.14], [.30, -.16, .08], own); P.al = [.18, -.72, -.28]; P.ar = [.22, -.80, -.06]; P.bend = [-.16 * go * (1 - own), .12 * go]; P.twist = .42 * go * (1 - own); P.gr = t > .74 && t < 1.7 ? 1 : 0; P.wide = t < 1.2 ? 1 : .3; P.face = m; P.f = 3.2; P.z = .62; P.see = own > .5 ? 'hand' : m; },
  // carried along, watching it go
  watch(t, D, P) { const w = S(t * 1.1) * .04; P.l = [.40, .13 + w, .10]; P.r = [.33, .22 - w, .20]; P.al = [.15, -.78, -.20 + w]; P.ar = [.20, -.60, .18 - w]; P.tl = .55; P.tr = .35; P.bend = [.05 * S(t * .7), -.06]; P.face = D.mark(); P.wide = .35; P.f = 1.5; P.z = .75; P.see = D.mark(); },
  // a voice out of nowhere: left, right, and then up
  hear(t, D, P) { { const w = S(t * 1.3) * .03; P.l = [.36, .12 + w, .16]; P.r = [.40, .05 - w, .12]; P.al = [.14, -.80, -.16 - w]; P.ar = [.19, -.62, .22 + w]; P.tl = .45; P.tr = .5; } P.bend = [0, -.10 * sm(1.3, 1.9, t)]; P.body = [-.30 + .35 * sm(1.3, 2, t), .2 * S(t * .4), .05 * S(t * .9)]; P.wide = 1 - .5 * sm(1.5, 2.6, t); P.f = 2.6; P.z = .7; P.see = t < .55 ? D.way([-1, .25, -.2]) : t < 1.15 ? D.way([1, .25, -.1]) : SKY; },
  // who, me?
  me(t, D, P) { BEATS.hear(9, D, P); const k = sm(.1, .35, t); P.r = mix(P.r, [-.10, -.17, .20 + .03 * S(t * 14) * (t < 1.1 ? 1 : 0)], k); P.tr = mix([P.tr], [.75], k)[0]; P.l = mix(P.l, [.40, .02, .12], k); P.bend = [.05, .10]; P.wide = .8; P.tilt = [.18, 0]; },
  // both hands up: how should I know
  shrug(t, D, P) { BEATS.hear(9, D, P); const k = sm(.05, .3, t) * (1 - sm(1.3, 1.7, t)); P.l = mix(P.l, [.33, -.10, .27], k); P.r = mix(P.r, [.33, -.07, .27], k); P.palm = k; P.bend = [0, .06]; P.tilt = [.24 * k, 0]; P.wide = .5; },
  // that thing wakes up: he shrinks back behind his arms, peeps out, and hides again
  flinch(t, D, P) { const peep = sm(1.5, 1.75, t) * (1 - sm(2.5, 2.62, t)), k = sm(0, .16, t); P.l = mix([.30, .05, .20], mix([-.07, .26, .27], [.02, .02, .33], peep), k); P.r = mix([.30, .05, .20], [-.10, .20, .30], k); P.al = mix([.17, -.70, 0], [.10, -.44, .28], k); P.ar = mix([.17, -.70, 0], [.13, -.52, .16], k); P.bend = [.05, .36 * k]; P.face = D.mark(); P.back = .45 * k; P.wide = 1; P.f = 4.6; P.z = .55; P.shake = .018; P.see = peep > .4 ? D.mark() : null; P.tilt = [.25, -.55]; P.gl = P.gr = .7; },
  // enough of that: chin up, fists shut
  steel(t, D, P) { const k = sm(0, .5, t); P.l = [.21, -.40, .14]; P.r = [.22, -.38, .16]; P.tl = P.tr = .1; P.al = [.17, -.83, -.05]; P.ar = [.20, -.74, .16]; P.bend = [0, -.10 * k]; P.face = D.mark(); P.back = .1 - .32 * k; P.gl = P.gr = k; P.f = 2.4; P.z = .7; P.see = D.mark(); },
  // real air at last: he lies on the wind and balances. When he rolls to one side the arm there gives way and the other one reaches out, his legs paddle slowly against it
  wind(t, D, P) { const r = S(t * .8), q = S(t * 1.25 + .7); P.l = [.36 - .05 * r, .24 + .05 * S(t * .9 + 1), .02 + .09 * r]; P.r = [.37 + .05 * r, .20 + .05 * S(t * 1.05), .04 - .09 * r]; P.al = [.20 + .02 * r, -.70 - .03 * q, -.34 + .10 * q]; P.ar = [.24 + .02 * r, -.66 + .03 * q, -.38 - .10 * q]; P.tl = .8 - .15 * r; P.tr = .8 + .15 * r; P.point = .85; P.bend = [-.07 * r, -.24 + .04 * S(t * 1.6)]; P.twist = .10 * r; P.body = [-1.34 + .05 * S(t * .7 + 1), .16 * S(t * .5), .15 * S(t * .8 - .35)]; P.wide = 1 - .6 * sm(1.5, 3, t); P.gust = 1; P.f = 1.5; P.z = .84; P.see = D.quarter > .7 ? D.way([0, -.22, -1]) : t < 1.6 ? DOWN : D.way([.2 * S(t), -.8, -.6]); },
  // the gifts arrive: arms open, chest up. Each piece hits him and he rocks with it (knock)
  gifts(t, D, P) { const w = S(t * 1.15), q = S(t * .95 + .8); P.l = [.42 + .015 * q, .13 + .045 * w, .11 + .03 * q]; P.r = [.42 - .015 * q, .09 - .045 * S(t * 1.15 - .5), .13 - .03 * q]; P.tl = P.tr = -.35; P.al = [.15, -.79 + .02 * q, -.18 + .06 * q]; P.ar = [.20, -.66 - .03 * q, .12 - .07 * q]; P.bend = [.05 * S(t * .9), -.21 + .03 * S(t * 1.5)]; P.twist = .06 * S(t * .95 - .4); P.body = [-.42 + .07 * S(t * .7), .22 * S(t * .35), .07 * S(t * .8)]; P.gust = .6; P.wide = .7; P.f = 1.45; P.z = .78; P.see = D.eye || SKY; },
  // he looks at the new gloves, one after the other, and closes them
  hands(t, D, P) { BEATS.gifts(t + 8.2, D, P); P.f = 1.8; P.z = .86; const a = sm(0, .55, t) * (1 - sm(1.0, 1.55, t)), b = sm(.95, 1.5, t) * (1 - sm(2.1, 2.8, t)); P.r = mix(P.r, [.03, .02, .36], a); P.l = mix(P.l, [.03, .02, .36], b); P.tr = mix([P.tr], [-.55], a)[0]; P.tl = mix([P.tl], [-.55], b)[0]; P.gr = t > .62 ? 1 : 0; P.gl = t > 1.72 ? 1 : 0; P.bend = [0, -.02]; P.wide = .3; P.see = t < 1.1 ? 'hand' : t < 2.3 ? 'left' : SKY; },
  // ready: straight as an arrow, head first
  dive(t, D, P) { P.l = P.r = [.16, -.50, -.10]; P.tl = P.tr = .25; P.point = 1; P.al = [.07, -.88, -.06]; P.ar = [.08, -.84, -.12]; P.bend = [0, -.10]; P.body = [-2.2, 0, .03 * S(t)]; P.gust = .5; P.gl = P.gr = 1; P.f = 1.5; P.z = .88; P.see = DOWN; },
};
export class Tumble {
  constructor(at, vel = 0) {
    this.kind = 'dream'; this.mode = 'story'; this.p = at; this.v = v(0, -vel, 0); this.t = this.bt = 0; this.beat = 'asleep'; this.look = v(0, 0, -1); this.q = new T.Quaternion().setFromEuler(E.set(1.32, 0, 0)); this.w = v(); this.target = v(0, 0, -6); this.eye = null; this.front = null; this.fast = 1;
    this.L = new Spring(3, [.2, .1, .42]); this.H = new Spring(3, [.24, 0, .40]); this.A = new Spring(3, [.13, -.66, .34]); this.B = new Spring(3, [.17, -.58, .44]); this.N = new Spring(4); this.Y = new Spring(2); this.gl = this.gr = this.palm = this.wide = 0; this.blink = 1; this.gust = 0; this.P = {}; this.turn = [.35, .35]; this.point = .62; this.old = null; this.push = v(); this.bump = [0, 0, 0, 0, 0, 0]; this.pole = { L: {}, R: {}, l: {}, r: {} }; this.dt = 1 / 60;
  }
  // calm: one movement grows out of the one before instead of starting afresh
  do(beat, spin) { this.old = this.calm ? { beat: this.beat, t: this.bt, k: 0 } : null; this.beat = beat; this.bt = 0; if (beat === 'jolt') this.w.add(a1.set(-3.4, .7, 1.6).applyQuaternion(this.q)); if (beat === 'flinch') { this.w.add(a1.set(1.7, 0, .5).applyQuaternion(this.q)); this.N.kick([0, 5, 0, 0]); } if (spin) this.w.add(spin); return this; }
  // a blow from outside, given in his own directions: right, head, front
  knock(x, y, z) { if (this.calm) { this.push.add(a1.set(-z * 1.1, x * .7, -x * .95)); [x * 1.7, -z * 1.8, x * 1.0, .45 * Math.abs(x), .8 * y, -1.1 * z].forEach((q, i) => this.bump[i] += q); return; } this.w.add(a1.set(-z * 1.5, x * .8, -x * 1.2).applyQuaternion(this.q)); this.N.kick([x * 2.4, -z * 2.6, x * 1.5, 0]); for (const s of [this.L, this.H, this.A, this.B]) s.kick([.6 * Math.abs(x), 1.2 * y, -1.6 * z]); }
  mark() { return this.target; }                    // from him to what he looks at
  way(d) { return v(...d).normalize(); }
  inside(d) { const n = d.length() || 1; axes(this.q); return v(d.dot(R) / n, d.dot(U) / n, d.dot(F) / n); }
  move(dt, b) {
    // as a drawn figure (step) he changes his pose only so many times a second, while the fall itself goes on smoothly
    if (this.step) { this.p.addScaledVector(this.v, dt); b.p.copy(this.p); for (const o of [b.hip, b.chest]) o.p.copy(b.p); this.held = (this.held || 0) + dt; if (this.held < this.step) return; dt = Math.min(this.held, .12); this.held = 0; }
    this.t += dt; this.bt += dt * this.fast; const P = this.P = { bend: [0, 0], twist: 0, tilt: [0, 0], back: 0, wide: 0, blink: 0, gl: 0, gr: 0, palm: 0, gust: 0, shake: 0, f: 2, z: .7, tl: .35, tr: .35, point: .62 }; BEATS[this.beat](this.bt, this, P); this.dt = dt;
    // the beat before fades out under the new one
    let O2 = null, ok = 1; if (this.old) { const o = this.old; o.t += dt; o.k += dt / .95; if (o.k >= 1) this.old = null; else { ok = o.k * o.k * (3 - 2 * o.k); O2 = { bend: [0, 0], twist: 0, tilt: [0, 0], back: 0, wide: 0, blink: 0, gl: 0, gr: 0, palm: 0, gust: 0, shake: 0, f: 2, z: .7, tl: .35, tr: .35, point: .62 }; BEATS[o.beat](o.t, this, O2); for (const n of ['l', 'r', 'al', 'ar', 'bend', 'tilt', 'body']) if (P[n] && O2[n]) P[n] = mix(O2[n], P[n], ok); for (const n of ['twist', 'back', 'wide', 'palm', 'gust', 'f', 'z', 'tl', 'tr', 'point']) P[n] = O2[n] + (P[n] - O2[n]) * ok; } }
    // a blow is taken up within a tenth of a second, not all at once
    if (this.calm) { const k = 1 - Math.exp(-dt * 13), B = this.bump, q = B.map(x => x * k); this.w.add(a1.copy(this.push).multiplyScalar(k).applyQuaternion(this.q)); this.push.multiplyScalar(1 - k); B.forEach((x, i) => B[i] -= q[i]); this.N.kick([q[0], q[1], q[2], 0]); for (const s of [this.L, this.H, this.A, this.B]) s.kick([q[3], q[4], q[5]]); }
    // the body turns freely in the air; each beat pulls it round to where he wants to face
    // Whoever watches (front: the direction from him to the camera) should see his face, so he never turns his back on it completely
    { const c = this.front, y0 = c ? Math.atan2(-c.x, -c.z) : 0; if (P.face) { const d = P.face; let y = Math.atan2(-d.x, -d.z); if (c) { y = Math.atan2(S(y - y0), C(y - y0)); if (Math.abs(y) > 2.6) y = Math.abs(y) * (this.side ||= Math.sign(y) || 1); else this.side = Math.sign(y); y = y0 + cl(y, -1.12, 1.12); } q1.setFromEuler(E.set(P.back - .10, y, 0, 'YXZ')); } else if (P.body) q1.setFromEuler(E.set(P.body[0], P.body[1] + (c ? y0 + (this.quarter ?? .42) : 0), P.body[2], 'YXZ')); }
    if (P.spin) { a1.set(...P.spin).applyQuaternion(this.q); this.w.lerp(a1, 1 - Math.exp(-2.2 * dt)); } else { q2.copy(this.q).invert().premultiply(q1); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); a1.set(q2.x, q2.y, q2.z); const n = a1.length(), a = 2 * Math.atan2(n, q2.w); if (n > 1e-5) this.w.addScaledVector(a1, a / n * (this.calm ? 9.5 : 13) * dt); this.w.multiplyScalar(Math.exp(-(this.calm ? 5.1 : 4.4) * dt)); }
    const s = this.w.length(); if (s > 9) this.w.multiplyScalar(9 / s); if (s > 1e-5) this.q.premultiply(q2.setFromAxisAngle(a1.copy(this.w).normalize(), Math.min(s, 9) * dt)).normalize();
    if (!this.step) this.p.addScaledVector(this.v, dt); b.q.copy(this.q); b.p.copy(this.p); b.vel.copy(this.v); b.grounded = false; b.air = 1; for (const o of [b.hip, b.chest]) { o.p.copy(b.p); o.v.copy(b.vel); }
    axes(this.q); const e = r => 1 - Math.exp(-dt * r), t = this.t;
    // turning throws the limbs outwards and leaves them behind
    const lag = (g, k) => { a2.set(0, 0, 0).addScaledVector(R, k * g[0]).addScaledVector(U, g[1]).addScaledVector(F, g[2]); a1.crossVectors(this.w, a2).multiplyScalar(-.075).clampLength(0, .22); return [g[0] + k * a1.dot(R), g[1] + a1.dot(U), g[2] + a1.dot(F)]; };
    const n = P.shake || .004, j = this.calm ? i => P.gust * (.020 * S(t * 2.3 + i * 1.7) + .013 * S(t * 4.1 + i * 2.9) + .0035 * S(t * 11 + i * 1.3)) : i => n * S(t * 31 + i * 2.1) + P.gust * .022 * (S(t * 23 + i * 1.7) + .6 * S(t * 37 + i)), g = (x, i, k) => { const y = lag(x, k); return [y[0] + j(i), y[1] + j(i + 5), y[2] + j(i + 9)]; };
    this.L.to(g(P.l, 0, -1), dt, P.f, P.z); this.H.to(g(P.r, 1, 1), dt, P.f * 1.06, P.z); this.A.to(g(P.al, 2, -1), dt, P.f * .82, P.z); this.B.to(g(P.ar, 3, 1), dt, P.f * .88, P.z); this.N.to([P.bend[0], P.bend[1], P.twist, 0], dt, P.f * .75, P.z + .1);
    let yaw = P.tilt[0], up = P.tilt[1]; if (P.see === 'hand' || P.see === 'left') { yaw = P.see === 'hand' ? .22 : -.22; up = -.22; } else if (P.see) { const d = this.inside(P.see); yaw = Math.atan2(d.x, d.z); up = Math.asin(cl(d.y, -1, 1)); if (Math.abs(yaw) > 2.4) yaw = this.Y.x[0] < 0 ? -1.2 : 1.2; }
    this.Y.to([cl(yaw, -1.2, 1.2), cl(up, -.85, .75)], dt, this.calm ? 1.25 : 2.7, this.calm ? .92 : .72); if (this.calm) { const m = this.turn; m[0] += (P.tl - m[0]) * (e(4) - e(8)); m[1] += (P.tr - m[1]) * (e(4) - e(8)); } this.gl += (P.gl - this.gl) * e(16); this.gr += (P.gr - this.gr) * e(16); this.palm += (P.palm - this.palm) * e(9); this.wide += (P.wide - this.wide) * e(18); this.blink = P.blink; this.turn[0] += (P.tl - this.turn[0]) * e(8); this.turn[1] += (P.tr - this.turn[1]) * e(8); this.point += (P.point - this.point) * e(6);
    this.look.copy(F).setY(0); if (this.look.lengthSq() < .01) this.look.set(0, 0, -1); this.look.normalize();
  }
}
function axes(q) { F.set(0, 0, -1).applyQuaternion(q); R.set(1, 0, 0).applyQuaternion(q); U.set(0, 1, 0).applyQuaternion(q); }
// puts the rider's bones where the springs are. Set on the rider as rider.dream (his poses are looked up by the name of what he is doing)
export function pose(r, b, O) {
  const D = b.free; axes(b.q); const [bx, bz, tw] = D.N.x, f = v().copy(F), u = v().copy(U), s = v().copy(R), hip = b.p.clone().sub(O).addScaledVector(u, -.12);
  const Td = u.clone().addScaledVector(s, bx).addScaledVector(f, bz).normalize(), yaw = D.Y.x[0], up = D.Y.x[1], turn = tw + yaw * .22, ref = f.clone().multiplyScalar(C(turn)).addScaledVector(s, S(turn)); ref.addScaledVector(Td, -ref.dot(Td)).normalize();
  const hf = f.clone().multiplyScalar(C(yaw) * C(up)).addScaledVector(s, S(yaw) * C(up)).addScaledVector(u, S(up)).normalize(), hu = u.clone().addScaledVector(Td, .4).addScaledVector(f, -S(up) * .8).addScaledVector(s, -.18 * yaw + bx * .5); hu.addScaledVector(hf, -hu.dot(hf)).normalize();
  r.torso(hip, u.clone().addScaledVector(f, -.4 * bz).addScaledVector(s, -.3 * bx).normalize(), Td, ref, hu, hf); r.hands?.(1, D.gr, D.gl);
  const at = (o, x, k) => o.clone().addScaledVector(s, k * x[0]).addScaledVector(u, x[1]).addScaledVector(f, x[2]);
  limb.frame(Td, ref); const vel = d => v().addScaledVector(s, d[0]).addScaledVector(u, d[1]).addScaledVector(f, d[2]);
  for (const n of ['L', 'R']) { const k = n === 'L' ? -1 : 1, A = k < 0 ? D.L : D.H, d = vel([k * A.d[0], A.d[1], A.d[2]]), grip = k < 0 ? D.gl : D.gr, turn = D.turn[k < 0 ? 0 : 1]; limb.arm(r, n, at(r.wp[n + '_UpperArm'], A.x, k), { turn: turn - 1.5 * D.palm, bend: (.18 - .55 * D.palm) * (1 - .8 * grip), vel: d.multiplyScalar(1 - .7 * grip), mem: D.calm && D.pole[n], dt: D.dt }); }
  limb.frame(u.clone().addScaledVector(f, -.4 * bz), f); for (const n of ['L', 'R']) { const k = n === 'L' ? -1 : 1, A = k < 0 ? D.A : D.B; limb.leg(r, n, at(hip, A.x, k), { point: D.point, vel: vel([k * A.d[0], A.d[1], A.d[2]]), mem: D.calm && D.pole[k < 0 ? 'l' : 'r'], dt: D.dt }); }
  const x = r.portrait?.userData?.expression; if (x) { if (x.alert) x.alert.value = D.wide; if (x.blink) x.blink.value = D.blink || (S(D.t * 1.7) > .995 ? 1 : 0); }
}
