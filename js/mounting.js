import * as T from '../vendor/three.module.min.js';
import { PEG, GRIP } from './bike.js';
// Getting off the bike and on again. One movement, told by u: 0 he sits in the saddle, 1 he stands beside the bike.
// Getting off runs from 0 to 1, getting on back from 1 to 0. k: the side he stands on, -1 left, 1 right.
// The foot on that side goes to the ground and carries him, the hands hold bar and tank, the other leg swings round behind the saddle.
// Both ends are real poses: the saddle as it was when he got off, and the walk as it is this very moment, so nothing jumps.
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion(), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, UP = v(0, 1, 0);
export const OFF = 1.0, ON = .92, SPOT = .82, DOWN = .66;          // seconds it takes, how far beside the bike he stands, from when on both feet are on the ground
// a smooth way through points at their moments. It stands still at the first and at the last one
function way(K, u) {
  const n = K.length - 1; if (u <= K[0][0]) return K[0][1].clone(); if (u >= K[n][0]) return K[n][1].clone(); let i = 0; while (u > K[i + 1][0]) i++;
  const [ta, a] = K[i], [tb, b] = K[i + 1], h = tb - ta, x = (u - ta) / h, x2 = x * x, x3 = x2 * x, m = j => j <= 0 || j >= n ? v() : v().subVectors(K[j + 1][1], K[j - 1][1]).multiplyScalar(h / (K[j + 1][0] - K[j - 1][0]));
  return a.clone().multiplyScalar(2 * x3 - 3 * x2 + 1).addScaledVector(m(i), x3 - 2 * x2 + x).addScaledVector(b, 3 * x2 - 2 * x3).addScaledVector(m(i + 1), x3 - x2);
}
const bump = (a, m, b, u) => ss(a, m, u) * (1 - ss(m, b, u));
// how he sits right now, kept in the bike's own frame. P: the parked bike { p: its zero point, q: how it stands }
export function sit(r, P) {
  const qi = P.q.clone().invert(), O = r.O0, at = n => r.wp[n].clone().add(O).sub(P.p).applyQuaternion(qi), s = { bone: {}, hip: at('Pelvis'), hq: qi.clone().multiply(r.wq.Pelvis) }; for (const n in r.wq) s.bone[n] = r.B[n].quaternion.clone(); for (const n of ['L_Foot', 'R_Foot', 'L_Hand', 'R_Hand']) s[n] = at(n); return s;
}
// how far the bike leans on its stand, and how deep its springs are pressed
export const lean = u => ss(.40, .80, u), press = u => .035 * bump(.02, .16, .42, u);
// r: the rider, in his walking pose already. a: { u, k, P, seat }. ground(x, z): height there, in the picture. size: the bike's
export function swing(r, w, O, a, ground, size) {
  const { u, k, P, seat } = a, B = r.B, q = P.lean || P.q, F = v(0, 0, -1).applyQuaternion(P.q), R = v(1, 0, 0).applyQuaternion(P.q); F.y = 0; F.normalize(); R.set(-F.z, 0, F.x); const N = v().copy(R).multiplyScalar(k), W = (x, y, z) => v(x, y, z).multiplyScalar(size).applyQuaternion(q).add(P.p).sub(O), inBike = p => p.clone().applyQuaternion(q).add(P.p).sub(O);
  const n = k < 0 ? 'L' : 'R', f = k < 0 ? 'R' : 'L', LL = r.len[n][2] + r.len[n][3], ank = r.build.ankle, handOf = s => { const h = r.wq[s + '_Hand'].clone().multiply(r.S[s + '_Hand'].clone().invert()); return [v(0, 1, 0).applyQuaternion(h), v(0, 0, 1).applyQuaternion(h)]; };
  // the walk, as it would be now
  const walk = { hip: r.wp.Pelvis.clone(), hq: r.wq.Pelvis.clone(), bone: {}, L: handOf('L'), R: handOf('R') }; for (const m in r.wq) walk.bone[m] = B[m].quaternion.clone(); for (const m of ['L_Foot', 'R_Foot', 'L_Hand', 'R_Hand']) walk[m] = r.wp[m].clone();
  const floor = p => ground(p.x, p.z) + ank, put = p => { p.y = floor(p); return p; }, plant = put(W(k * .30, 0, .06)), low = plant.y - ank;
  // hips: up out of the saddle, over the foot that carries him, and down beside the bike
  const hip = way([[0, inBike(seat.hip)], [.17, W(k * .10, 0, .16).setY(low + LL + ank + .035)], [.36, W(k * .27, 0, .02).setY(low + LL + ank + .03)], [.54, W(k * .36, 0, .05).setY(low + LL + ank - .01)], [.72, v().lerpVectors(W(k * .46, 0, .04), walk.hip, .55).setY(walk.hip.y - .045)], [1, walk.hip]], u);
  // back and hips: he bends over the bars while the leg goes round, and opens towards the bike
  const bend = .60 * bump(.05, .38, .80, u) + .10 * bump(.55, .72, 1, u), turn = .85 * bump(.14, .50, .92, u), front = v().copy(F).multiplyScalar(Math.cos(turn)).addScaledVector(N, -Math.sin(turn)), over = v().copy(F).multiplyScalar(.75).addScaledVector(front, .25).normalize(), T1 = v().copy(UP).multiplyScalar(Math.cos(bend)).addScaledVector(over, Math.sin(bend)).addScaledVector(N, .16 * bump(.10, .36, .66, u)).normalize(), ref = v().copy(front).addScaledVector(T1, -front.dot(T1)).normalize();
  const peek = bump(0, .16, .40, u), hf = v().copy(F).addScaledVector(N, .45 * peek + .15 * bump(.45, .62, .85, u)).addScaledVector(UP, -.42 * peek - .28 * bump(.40, .60, .85, u)).normalize(), hu = v().copy(UP).addScaledVector(T1, .35).addScaledVector(hf, .15).normalize();
  // feet
  const an = {}, dir = {}, pole = {}, flat = (s, d) => v().subVectors(r.rp[s + '_Toe0'], r.rp[s + '_Foot']).applyQuaternion(Q().setFromAxisAngle(UP, Math.atan2(-d.x, -d.z) + Math.PI)).normalize();
  { const s0 = inBike(seat[n + '_Foot']), step = ss(.74, .95, u); an[n] = u < .5 ? way([[0, s0], [.09, v().lerpVectors(s0, plant, .5).addScaledVector(N, .07)], [.18, plant]], u) : v().lerpVectors(plant, walk[n + '_Foot'], step); if (u >= .5) an[n].y = Math.max(an[n].y, floor(an[n])) + .09 * Math.sin(Math.PI * step); const heel = .32 * bump(.20, .38, .56, u); dir[n] = flat(n, v().copy(F).addScaledVector(N, .22)).lerp(v().copy(UP).negate(), heel).normalize(); an[n].y += .10 * heel; pole[n] = v().copy(F).addScaledVector(N, .30); }
  { const s0 = inBike(seat[f + '_Foot']), end = put(walk[f + '_Foot'].clone()); an[f] = way([[.13, s0], [.25, W(-k * .27, .78, .50)], [.37, W(-k * .16, 1.20, .74)], [.46, W(k * .10, 1.20, .84)], [.56, W(k * .42, .62, .62)], [DOWN, end]], u); if (u > .5) an[f].y = Math.max(an[f].y, floor(an[f])); const up1 = bump(.13, .40, .64, u), fl = flat(f, front); dir[f] = fl.lerp(v().copy(UP).multiplyScalar(-.62).addScaledVector(front, .30).addScaledVector(F, -.45), up1 * .9).normalize(); pole[f] = v().copy(front).addScaledVector(N, -1.1 * bump(.13, .36, .60, u)).addScaledVector(UP, -.25 * up1); }
  // the leg that carries him is never pulled longer than it is
  for (let i = 0; i < 2; i++) { r.torso(hip, v().lerpVectors(UP, T1, .55).normalize(), T1, ref, hu, hf); const d = v().subVectors(an[n], r.wp[n + '_Thigh']), far = d.length() - LL * .985; if (far <= 0 || u < .10) break; hip.addScaledVector(d.normalize(), far); }
  for (const s of [n, f]) r.leg(s, an[s], pole[s].normalize(), dir[s], v().copy(UP).addScaledVector(front, .25));
  // hands
  const hand0 = v().copy(F).multiplyScalar(.82).addScaledVector(UP, -.42).normalize(), grip = i => W(i * GRIP.x, GRIP.y, GRIP.z).addScaledVector(hand0, -.088).addScaledVector(UP, .022);
  for (const s of [n, f]) {
    const i = s === 'L' ? -1 : 1, me = s === n, own = walk[s], hw = walk[s + '_Hand'], g = grip(i), tank = W(k * .05, 1.08, -.02), go = me ? ss(.72, .94, u) : ss(.56, .84, u), to = me ? 0 : ss(.20, .33, u), wr = v().lerpVectors(g, tank, to).addScaledVector(UP, .10 * bump(.18, .27, .36, u) * (me ? 0 : 1)), hd = v().copy(hand0).lerp(v().copy(N).multiplyScalar(-.35).addScaledVector(F, .75).addScaledVector(UP, -.45), to), kn = v().copy(R).multiplyScalar(-i); if (to > 0) kn.lerp(v().copy(R).multiplyScalar(-i).addScaledVector(F, .35), to);
    wr.lerp(hw, go).addScaledVector(N, .07 * Math.sin(Math.PI * go)); hd.normalize().lerp(own[0], go).normalize(); kn.normalize().lerp(own[1], go).normalize(); r.arm(s, wr, v().copy(R).multiplyScalar(i * .8).addScaledVector(UP, -.15 - .5 * go).addScaledVector(F, -.45), hd, kn);
  }
  // into the saddle and into the walk: every joint turns over
  const ws = 1 - ss(0, .15, u), we = Math.max(ss(.74, 1, u), a.leave || 0); mix(r, seat.bone, inBike(seat.hip), q.clone().multiply(seat.hq), ws); mix(r, walk.bone, walk.hip, walk.hq, we);
  a.grip = { [n]: 1 - ss(.70, .82, u), [f]: Math.max(1 - ss(.18, .26, u), 0) };
}
function mix(r, bone, hip, hq, k) {
  if (k < .001) return; const B = r.B, P = B.Pelvis, up = P.parent, pos = r.wp.Pelvis.clone().lerp(hip, k), q = r.wq.Pelvis.clone().slerp(hq, k); up.updateWorldMatrix(true, false); for (const n in r.wq) if (n !== 'Pelvis' && bone[n]) B[n].quaternion.slerp(bone[n], k); P.position.copy(up.worldToLocal(pos)); P.quaternion.copy(up.getWorldQuaternion(Q()).invert().multiply(q)); r.hold.updateMatrixWorld(true);
  for (const n in r.wp) r.wp[n] = B[n].getWorldPosition(v()); for (const n in r.wq) r.wq[n] = B[n].getWorldQuaternion(Q()); for (const s of ['L', 'R']) { r.J['el' + s] = r.wp[s + '_Forearm']; r.J['ha' + s] = r.wp[s + '_Hand']; r.J['kn' + s] = r.wp[s + '_Calf']; r.J['an' + s] = r.wp[s + '_Foot']; }
}
// ---- the walker's part: he goes to the bike, swings, and is off again ----
// on: getting on. done: what happens when he sits
export class Swing {
  constructor(P, k, on, w, b, done) {
    Object.assign(this, { P, k, on, done, t: 0, u: on ? 1 : 0, leave: 0, seat: P.seat, pre: 0 }); if (on) { const s = this.spot(), d = Math.hypot(s.x - b.p.x, s.z - b.p.z); this.pre = d < .12 ? 0 : cl(d / 4.6, .12, .85); this.from = { x: b.p.x, z: b.p.z, yaw: w.yaw }; }
  }
  spot() { const P = this.P; return { x: P.at.x + Math.cos(P.yaw) * this.k * SPOT, z: P.at.z - Math.sin(P.yaw) * this.k * SPOT }; }
  // gives back true as long as it leads him
  step(dt, w, b, I, floor) {
    this.t += dt; const P = this.P, s = this.spot(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); w.jump = false; w.mv = null;
    if (this.on) {
      if (this.pre > 0 && this.t < this.pre) { const x = this.t / this.pre, e = x * (1.5 - .5 * x * x), f = this.from, dx = s.x - f.x, dz = s.z - f.z, d = Math.hypot(dx, dz); b.p.x = f.x + dx * e; b.p.z = f.z + dz * e; w.sp = d / this.pre * 1.5 * (1 - x * x); const to = d > .8 && x < .62 ? Math.atan2(-dx, -dz) : P.yaw; w.yaw += wrap(to - w.yaw) * (1 - Math.exp(-dt * 13)); }
      else { const x = cl((this.t - this.pre) / ON); w.sp = 0; w.yaw += wrap(P.yaw - w.yaw) * (1 - Math.exp(-dt * 14)); b.p.x = s.x; b.p.z = s.z; this.u = 1 - (x < 1 ? x * (.72 + .28 * x * (3 - 2 * x)) : 1); if (x >= 1) { this.done(); return true; } }
    } else {
      const free = Math.hypot(I.fx || 0, I.fy || 0) > .15 && this.u >= DOWN, x = this.t / OFF; this.u = Math.min(1, Math.max(this.u, x * (1.12 - .12 * x)) + (free ? dt * 1.3 : 0)); if (free) { this.leave = Math.min(1, this.leave + dt / .16); if (this.leave >= 1) this.u = 1; } if (this.u >= 1) { w.act = null; return false; } if (free) return false; b.p.x = s.x; b.p.z = s.z; w.sp = 0; w.yaw = P.yaw;
    }
    b.p.y = lerp(b.p.y, floor(b.p.x, b.p.z), 1 - Math.exp(-dt * 24)); return true;
  }
}
