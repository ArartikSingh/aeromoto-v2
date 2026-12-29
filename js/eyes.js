// First person: the view from where the rider's eyes really are. The place comes from the posed skeleton, measured on the
// machine, so it stays glued to it at any speed; the direction is the machine's own, steadied so that the horizon is easy to read.
import * as T from '../vendor/three.module.min.js';
import { surf } from './terrain.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const LIFT = { bike: .47, buggy: .10, aqua: .47, boat: .06 }, SEAT = { bike: [0, .07, .31], buggy: [0, .04, .10], aqua: [0, .07, .31], boat: [0, .08, .10] };
const UP = v(0, 1, 0), EYE = v(0, 1.705, .10), BACK = new T.Quaternion().setFromAxisAngle(UP, Math.PI), m4 = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), X = v(), Z = v(), F = v(), U = v(), D = v();
// looking along f, with u as near to upright as that allows
const facing = (f, u, q) => { Z.copy(f).negate().normalize(); X.crossVectors(u, Z); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); D.crossVectors(Z, X); return q.setFromRotationMatrix(m4.makeBasis(X, D, Z)); };

export class Eyes {
  constructor(on) { this.on = on; this.k = 0; this.q = new T.Quaternion(); this.head = new T.Quaternion(); this.l = v(0, .75, .1); this.lean = v(); this.base = v(); this.to = v(0, .75, .1); this.at = v(); this.fov = 66; this.seen = 70; this.fw = 0; this.fresh = true; }
  // how much of the view is first person right now, eased at both ends
  get mix() { return this.k * this.k * (3 - 2 * this.k); }
  // after the body has been posed: where the eyes are, seen from the machine
  read(rider, b, org) {
    if (!this.on && !this.k) return; const B = rider.B.Head; B.updateWorldMatrix(true, false); this.off ||= rider.build.to('Head', EYE.clone()).sub(rider.rp.Head).applyQuaternion(rider.rq.Head.clone().invert()); B.matrixWorld.decompose(X, q1, Z); this.head.copy(q1).multiply(this.qi ||= rider.rq.Head.clone().invert()); this.to.copy(this.off).applyQuaternion(q1).add(X).add(org).sub(b.p).applyQuaternion(q1.copy(b.q).invert()).clampLength(0, 2.2);
  }
  // how far the machine is turned up into view: least in the buggy and the boat, where you look down on more of it anyway
  lift(rider, b, org) { const m = this.mix, a = b.free || b.crashed ? 0 : b.suit ? .10 : LIFT[b.kind] ?? .30; this.a = lerp(this.a ?? a, a, .12); if (m > .55 && this.a > .004) rider.tilt(q1.setFromAxisAngle(X.set(1, 0, 0).applyQuaternion(b.q), this.a), this.at.x - org.x, this.at.y - org.y, this.at.z - org.z); }
  // the world was turned round the rider: going through a portal
  carry(Q) { this.q.premultiply(Q); }
  step(dt, raw, b, o) {
    const want = this.on && o.live && !b.crashed; if (this.k === 0) this.fresh = true; this.k = clamp(this.k + (want ? raw / .34 : -raw / .30), 0, 1); if (!this.k) return; const free = b.free?.kind, s = b.vel.length();
    // on a machine you sit a little further back than the drawn head, so that hands and handlebars stay in view
    this.lean.set(...(free || b.suit ? [0, 0, 0] : SEAT[b.kind] || SEAT.bike)).add(this.to); /* a landing or a ramp may push the head about, but only by a hand's breadth round where it usually is */ if (this.fresh || free || b.suit) this.base.copy(this.lean); else { this.base.lerp(this.lean, ease(2.4, dt)); this.lean.sub(this.base).clampLength(0, .075).add(this.base); } this.l.lerp(this.lean, this.fresh ? 1 : ease(free === 'down' ? 13 : 18, dt)); /* the wider the view, the further forward he sits: otherwise the picture would reach back to where his sleeves end */ { const w = free || b.suit ? 0 : (SEAT[b.kind] || SEAT.bike)[2] * .70 * ss(62, 116, this.seen); this.fw = this.fresh ? w : lerp(this.fw, w, ease(9, dt)); } this.at.copy(this.l); this.at.z -= this.fw; this.at.applyQuaternion(b.q).add(b.p); if (free === 'fall') this.at.set(0, .68, .02).applyQuaternion(o.eye).add(b.p);
    let r = 16; if (free === 'fall') { q1.copy(o.eye); r = 30; } else if (free === 'down') { if (o.calm) facing(F.set(0, -.25, -1).applyQuaternion(b.q), UP, q1); else { facing(F.set(0, -.06 - 1.05 * (1 - b.free.gaze) - .16 * Math.sin(Math.PI * b.free.up), -1).applyQuaternion(b.q), UP, q1); r = b.free.t < .5 ? 14 : 6; } } else {
      F.set(0, 0, -1).applyQuaternion(b.q); U.set(0, 1, 0).applyQuaternion(b.q); const level = ss(.05, .72, U.y);
      if (b.suit && !o.calm) { const S = b.suit; q1.setFromAxisAngle(UP, S.yaw).multiply(q2.setFromAxisAngle(X.set(1, 0, 0), S.pitch * .85 - .02)); F.set(0, 0, -1).applyQuaternion(q1); U.set(0, 1, 0).applyQuaternion(q1.multiply(q2.setFromAxisAngle(X.set(0, 0, 1), -S.bank * .40))); r = 14; }
      else if (free) { F.y -= .05; r = 14; const A = b.free.act; if (A) { /* getting on or off the bike: a glance down at the bars and the leg that swings over */ const g = ss(0, .22, A.u) * (1 - ss(.62, .98, A.u)); D.set(-F.z, 0, F.x); F.addScaledVector(D, -A.k * .42 * g); F.y -= .62 * g; r = 11; } } else if (o.calm) { if (s > 3) F.copy(b.vel); F.y = clamp(F.y / Math.max(1, F.length()), -.5, .4); }
      else { if (s > 6) F.lerp(D.copy(b.vel).divideScalar(s), .30 * level); F.addScaledVector(U, -.13); r = b.grounded ? 15 : lerp(80, 24, level); }
      U.lerp(UP, o.calm || free ? 1 : b.suit ? 0 : .74 * level); facing(F, U, q1); }
    if (this.fresh) this.q.copy(q1); else this.q.slerp(q1, ease(r, dt)); this.fresh = false;
    if (!o.space) this.at.y = Math.max(this.at.y, surf(this.at.x, this.at.z, this.at.y) + (free === 'down' ? .34 : .16)); this.fov = lerp(this.fov, o.fov, ease(b.boosting ? 9 : 4, dt));
  }
}
