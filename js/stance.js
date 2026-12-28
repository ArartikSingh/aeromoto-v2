// How he holds and swings a blade, draws a bow and ducks away, laid over the recorded walk. Every move is a short list of moments:
// time | where the grip is: right, forward, up from the neck | where the blade points: right, forward, up | chest turned to the left and bent forward (degrees), body lower (metres)
import * as T from '../vendor/three.module.min.js';
import { perform } from './deeds.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// cut: when it bites, go: [from, to] when he steps in, cancel: from when the next move may follow, two: both hands on the hilt
export const MOVES = {
  // out of the sheath on his back and straight down across
  draw: { T: .50, cut: [.225], cancel: .31, go: [.12, .27], step: 1.0, hit: [2.6, 1.35, 1, 3.4], trail: [.13, .34], snd: ['slash2', .8, 1], out: .075, k: [
    [0, .24, -.12, .20, -.46, -.10, -.88, -14, -4, .02], [.075, .27, -.14, .27, -.40, -.25, -.88, -30, -8, .04], [.14, .33, -.02, .36, .10, -.75, .65, -38, -8, .05], [.185, .27, .28, .28, .30, .25, .92, -14, 4, .08], [.225, .10, .50, .02, .02, 1, .12, 14, 14, .11], [.27, -.20, .38, -.30, -.72, .55, -.42, 36, 18, .13], [.50, -.27, .22, -.36, -.86, -.10, -.50, 38, 10, .06]] },
  // flat, from the right to the left
  // the ones with `clip` are done by the whole body, after a recording (deeds.js): [which, from, to, how fast]
  l1: { T: .90, clip: [['a', .05, .4333, 1], ['a2', 0, .9667, 1.86]], cut: [.195], cancel: .30, go: [0, .22], step: 1.0, hit: [2.7, 1.5, 1, 3.2], trail: [.11, .31], snd: ['slash1', .9, 1.05] },
  l1_: { T: .44, cut: [.20], cancel: .29, go: [.09, .24], step: 1.0, hit: [2.6, 1.45, 1, 3.2], trail: [.10, .32], snd: ['slash1', .9, 1.05], k: [
    [0, .36, .06, -.12, .55, .30, .60, -18, 0, .02], [.09, .45, -.06, .06, .78, -.55, .30, -44, -4, .06], [.155, .32, .34, .0, .80, .62, .06, -8, 4, .09], [.20, .02, .51, -.05, -.05, 1, .0, 18, 8, .10], [.25, -.27, .34, -.10, -.92, .36, -.04, 42, 8, .09], [.44, -.33, .16, -.14, -.80, -.42, .16, 42, 3, .04]] },
  // back again, rising
  l2: { T: .98, clip: [['b', .05, .5333, 1], ['b2', 0, 1.0333, 2.05]], cut: [.215], cancel: .34, go: [.04, .24], step: 1.0, hit: [2.8, 1.6, 1, 3.6], trail: [.13, .33], snd: ['slash1', .9, 1.2] },
  l2_: { T: .44, cut: [.20], cancel: .29, go: [.08, .24], step: 1.0, hit: [2.6, 1.45, 1, 3.2], trail: [.09, .32], snd: ['slash1', .9, 1.2], k: [
    [0, -.32, .16, -.16, -.80, -.42, .10, 42, 4, .04], [.08, -.36, .08, -.20, -.66, -.70, -.24, 50, 8, .09], [.15, -.18, .40, -.12, -.86, .50, -.16, 24, 6, .10], [.20, .12, .51, .02, .02, 1, .10, -4, 0, .08], [.25, .42, .28, .14, .90, .32, .34, -36, -5, .06], [.44, .45, .04, .12, .60, -.50, .60, -36, -4, .03]] },
  // both hands, from above
  l3: { T: 1.46, clip: [['c', .02, 1.0, 1.32], ['c', 1.0, 2.0, 1.38]], cut: [.11, .485], pows: [1, 3], cancel: .74, go: [0, .50], step: 1.9, hit: [2.9, 1.5, 3, 7], trail: [.04, .60], quake: 1, snd: ['slash2', .95, .95] },
  l3_: { T: .64, cut: [.28], cancel: .44, go: [.12, .32], step: 1.25, hit: [2.8, .95, 2, 5], trail: [.17, .40], two: true, snd: ['slash2', .95, .82], k: [
    [0, .40, .06, .12, .50, -.46, .66, -26, 0, .03], [.14, .13, -.02, .43, .04, -.76, .52, -10, -14, .0], [.215, .10, .27, .42, .02, .36, .92, 0, -4, .04], [.28, .05, .52, .02, .0, 1, -.08, 4, 16, .12], [.34, .02, .44, -.32, .0, .82, -.58, 6, 27, .18], [.64, .12, .30, -.32, .16, .74, -.66, 0, 12, .07]] },
  // once all the way round
  spin: { T: 1.10, clip: [['b', .05, .25, 1], ['b', .25, .36, .26], ['b2', 0, 1.0333, 2.15]], cut: [.22, .34, .48], cancel: .66, go: [.10, .56], step: 1.7, hit: [3.1, 3.2, 2, 8], trail: [.12, .64], whirl: [.14, .58], snd: ['slash3', .9, 1.1] },
  spin_: { T: .78, cut: [.27, .42], cancel: .62, go: [.16, .50], step: 1.5, hit: [3.0, 3.2, 3, 8], trail: [.18, .58], whirl: [.16, .52], snd: ['slash3', .9, 1.1], out: .06, k: [
    [0, .34, .06, -.10, .50, .30, .66, -10, 0, .02], [.16, .42, -.12, -.12, .55, -.82, .06, -52, 6, .13], [.25, .46, .26, -.16, .84, .54, -.02, -14, 8, .16], [.45, .42, .34, -.16, .78, .62, .0, 6, 8, .14], [.55, -.06, .50, -.12, -.46, .88, .0, 36, 8, .12], [.78, -.30, .20, -.14, -.82, -.36, .10, 40, 2, .04]] },
  // from the ground up: throws them into the air
  lift: { T: 1.12, clip: [['chop', .08, .60, 1.25], ['chop', .60, 1.4333, 1.18]], cut: [.285], cancel: .56, go: [.08, .34], step: 1.5, hit: [3.1, 1.7, 4, 10], trail: [.14, .42], quake: 2, snd: ['slash3', .9, .92] },
  lift_: { T: .66, cut: [.26], cancel: .48, go: [.12, .30], step: 1.1, hit: [2.8, 1.2, 3, 9], trail: [.15, .40], two: true, snd: ['slash3', .9, 1.25], k: [
    [0, .30, .08, -.28, .34, -.30, -.86, -20, 6, .06], [.14, .37, -.12, -.40, .36, -.76, -.52, -44, 18, .22], [.215, .20, .36, -.34, .22, .84, -.50, -12, 14, .20], [.26, .06, .52, .02, .0, .80, .60, 8, 0, .08], [.33, -.04, .26, .46, -.10, -.06, 1, 22, -14, .0], [.66, -.02, .06, .46, -.16, -.60, .78, 20, -8, .0]] },
  // out of the sprint
  dash: { T: 1.0, clip: [['dash', .07, .60, 1.2], ['dash', .85, 1.5667, 1.3]], cut: [.10, .19, .27], cancel: .44, go: [0, .30], step: 3.9, far: true, hit: [2.7, 1.2, 1, 5], trail: [.12, .36], snd: ['slash2', .9, 1.2] },
  dash_: { T: .54, cut: [.15, .23, .31], cancel: .42, go: [.08, .32], step: 4.2, far: true, hit: [2.5, .75, 1, 4], trail: [.10, .36], snd: ['slash2', .9, 1.2], out: .06, k: [
    [0, .36, .0, -.10, .22, .70, .34, -20, 8, .06], [.10, .36, -.20, -.10, .02, 1, .06, -50, 12, .14], [.19, .12, .54, -.04, .0, 1, .0, 32, 16, .16], [.36, .12, .54, -.06, .02, 1, .0, 32, 14, .14], [.54, .30, .20, -.22, .24, .90, -.24, -6, 4, .04]] },
  // jump, then down with it. Held until he lands
  fall: { T: 9, cut: [], cancel: 9, go: [0, 0], step: 0, two: true, out: .02, snd: ['slash1', .7, .8], trail: [9, 9], k: [
    [0, .30, .10, .20, .30, -.30, .80, -10, -8, 0], [.14, .06, .14, .42, .0, .10, -1, 0, -10, 0], [9, .06, .14, .42, .0, .10, -1, 0, -10, 0]] },
  slam: { T: .60, cut: [.02], cancel: .40, go: [0, 0], step: 0, two: true, hit: [3.9, 3.2, 3, 9], trail: [9, 9], k: [
    [0, .05, .30, -.10, .0, .22, -1, 0, 20, .20], [.06, .04, .36, -.52, .0, .16, -1, 0, 38, .42], [.24, .04, .36, -.52, .0, .16, -1, 0, 36, .40], [.60, .20, .28, -.30, .20, .60, -.60, -6, 10, .06]] },
  // back into the sheath
  sheath: { T: .62, cut: [], cancel: 0, go: [0, 0], step: 0, trail: [9, 9], back: .40, k: [
    [0, .34, .10, -.40, .20, .80, -.50, 0, 0, 0], [.20, .36, .12, .18, .30, -.20, .90, -16, -4, .02], [.32, .27, -.12, .32, -.30, -.50, -.60, -28, -8, .03], [.40, .24, -.12, .20, -.46, -.10, -.88, -18, -4, .02], [.62, .34, -.02, -.30, .10, .50, -.80, 0, 0, 0]] },
  // out of the way
  duck: { T: .62, clip: [['roll', .04, 1.12, 1.75]], roll: true, cut: [], cancel: .50, go: [0, .46], step: 3.7, trail: [9, 9] },
  hop: { T: .46, cut: [], cancel: .30, go: [0, .32], step: 3.3, trail: [9, 9], soft: true, k: [[0, .3, .1, -.3, .2, .8, -.4, 0, 0, .02], [.10, .3, .1, -.3, .2, .8, -.4, 0, 26, .30], [.26, .3, .1, -.3, .2, .8, -.4, 0, 24, .28], [.46, .3, .1, -.3, .2, .8, -.4, 0, 0, .02]] },
  // bitten
  ouch: { T: .42, clip: [['hurt', 0, .3333, .8]], cut: [], cancel: .24, go: [0, .18], step: -.7, trail: [9, 9] },
  ouch_: { T: .40, cut: [], cancel: .26, go: [0, .18], step: -.7, trail: [9, 9], soft: true, k: [[0, .3, .1, -.3, .2, .8, -.4, 0, 0, 0], [.07, .3, .1, -.3, .2, .8, -.4, 22, -20, .08], [.40, .3, .1, -.3, .2, .8, -.4, 0, 0, 0]] },
  // down on one knee, and up again
  knee: { T: 1.5, cut: [], cancel: 1.2, go: [0, 0], step: 0, trail: [9, 9], soft: true, k: [[0, .3, .1, -.3, .2, .8, -.4, 0, 0, 0], [.22, .3, .1, -.3, .2, .8, -.4, 6, 34, .50], [.85, .3, .1, -.3, .2, .8, -.4, 6, 32, .50], [1.5, .3, .1, -.3, .2, .8, -.4, 0, 0, 0]] },
  // reach out to take or to give something
  give: { T: 1.1, cut: [], cancel: .8, go: [0, 0], step: 0, trail: [9, 9], hand: true, k: [[0, .22, .10, -.42, .1, .3, .9, 0, 0, 0], [.35, .10, .50, -.16, .1, .2, 1, 8, 8, .02], [.70, .10, .50, -.16, .1, .2, 1, 8, 8, .02], [1.1, .22, .10, -.42, .1, .3, .9, 0, 0, 0]] },
};
// smooth through all the moments
export function moment(K, t, o) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], x = cl((t - a[0]) / h, 0, 1), p = K[i - 1], q = K[i + 2], x2 = x * x, x3 = x2 * x;
  for (let j = 1; j < 10; j++) { const m0 = p ? (b[j] - p[j]) / (b[0] - p[0]) * h : (b[j] - a[j]) * .5, m1 = q ? (q[j] - a[j]) / (q[0] - a[0]) * h : 0; o[j - 1] = (2 * x3 - 3 * x2 + 1) * a[j] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * b[j] + (x3 - x2) * m1; } return o;
}
// how much of the turn and the bend each part of the back takes; neck and head give it back, so he keeps looking ahead
export const TWIST = { Spine: [.30, .34], Spine1: [.35, .36], Spine2: [.35, .30], Neck: [-.42, -.36], Head: [-.46, -.40] };

const CANT = .32, REST = .013;           // how far the bow is tipped to the right, how high the arrow lies over the grip
const X = v(), Y = v(), Z = v(), UP = v(0, 1, 0), M0 = new T.Matrix4(), M1 = new T.Matrix4(), M2 = new T.Matrix4(), P1 = v(), P2 = v(), Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), S1 = v();
const handOf = (r, s) => { const q = r.wq[s + '_Hand'].clone().multiply(r.S[s + '_Hand'].clone().invert()); return { h: v(0, 1, 0).applyQuaternion(q), k: v(0, 0, 1).applyQuaternion(q) }; };
const palm = (h, k, s) => v().crossVectors(h, k).multiplyScalar(s === 'L' ? 1 : -1);
// a hand put to a grip that lies along `along`. w: how much of it, the rest stays with the walk
function hold(r, s, grip, along, pole, w, tilt = .78, to = null) {
  const now = handOf(r, s), at = r.wp[s + '_Hand'], sh = r.wp[s + '_UpperArm'], h = to ? v().copy(to) : v().subVectors(grip, sh).normalize(); h.addScaledVector(along, -h.dot(along) * tilt).normalize(); const kn = along.clone().addScaledVector(h, -along.dot(h)).normalize(); let pm = palm(h, kn, s);
  const wrist = v().copy(grip).addScaledVector(h, -.088).addScaledVector(pm, -.022); if (w < 1) { const el = v().subVectors(r.wp[s + '_Forearm'], v().lerpVectors(sh, at, .5)).normalize(); wrist.lerpVectors(at, wrist, w); h.lerpVectors(now.h, h, w).normalize(); kn.lerpVectors(now.k, kn, w).normalize(); pole.lerpVectors(el, pole.normalize(), w); }
  r.arm(s, wrist, pole, h, kn); const g = v().copy(r.wp[s + '_Hand']).addScaledVector(h, .088).addScaledVector(palm(h, v().copy(kn).addScaledVector(h, -kn.dot(h)).normalize(), s), .022); return { g, h, kn };
}
// where the elbow has to point so that it comes to lie at height h (along u): of the two such places the one that lies more along `to`
function level(sh, wr, [ua, fa], u, to, h) {
  const n = v().subVectors(wr, sh), L = Math.min(n.length(), ua + fa - .002); n.normalize(); const x = (ua * ua - fa * fa + L * L) / (2 * L), rr = Math.sqrt(Math.max(1e-4, ua * ua - x * x)), e1 = v().copy(u).addScaledVector(n, -u.dot(n)), m = Math.max(.05, e1.length()); e1.normalize(); const e2 = v().crossVectors(n, e1), c = cl((h - sh.dot(u) - x * n.dot(u)) / (rr * m), -1, 1), s = Math.sqrt(1 - c * c); return e1.multiplyScalar(c).addScaledVector(e2, e2.dot(to) > 0 ? s : -s).normalize();
}
// ---- after the legs and the back are done ----
export function stance(r, w, b, O) {
  const A = w.arms, gear = r.gear, sword = gear.sword; gear.out = false; if (!A) return; const F = v(-Math.sin(w.yaw + (w.whirl || 0)), 0, -Math.cos(w.yaw + (w.whirl || 0))), R = v(-F.z, 0, F.x), N = r.wp.Neck, D = v(), g = v(); let right = null; if (A.body && (A.bl > .002 || A.bt > .002)) { right = perform(r, w, b, O, A.body, A.bl, A.bt, (A.hip || 0) * A.bt); if (right) D.copy(right.D); }
  if (A.k > .002 && A.key) { const q = A.key; g.copy(N).addScaledVector(R, q[0] * A.s).addScaledVector(F, q[1] * A.s).addScaledVector(UP, q[2] * A.s); D.set(0, 0, 0).addScaledVector(R, q[3]).addScaledVector(F, q[4]).addScaledVector(UP, q[5]).normalize(); right = hold(r, 'R', g, D, v().copy(R).multiplyScalar(.85).addScaledVector(UP, -.55).addScaledVector(F, -.35), A.k);
    if (A.two > .01) hold(r, 'L', v().copy(right.g).addScaledVector(D, -.12), D, v().copy(R).multiplyScalar(-.85).addScaledVector(UP, -.6).addScaledVector(F, -.2), A.two * A.k); }
  // the bow. Elbow, hand, arrow and bow hand lie in one straight line with what he aims at; the string comes to his chin, the bow arm is
  // stretched. While he draws he pushes the bow away and pulls the string back; after the shot the hand goes on past his ear
  A.bowAt = null; if (A.bow > .002) {
    const a = v().copy(A.aim).normalize(), sd = v().crossVectors(a, UP).normalize(), u0 = v().crossVectors(sd, a), up = v().copy(u0).multiplyScalar(Math.cos(CANT)).addScaledVector(sd, Math.sin(CANT)), side = v().crossVectors(a, up), dr = A.draw, fl = A.after || 0, chin = v().copy(r.wp.Head).addScaledVector(sd, .096).addScaledVector(u0, -.072);
    // how deep he draws follows from his own arm: so far that the forearm lies level behind the arrow, the elbow a finger above it
    { const sh = r.wp.R_UpperArm, [ua, fa] = r.len.R, up1 = .030, q = v().subVectors(chin, sh), x = q.dot(sd) + .022, y = q.dot(u0) + up1, back = Math.sqrt(Math.max(.02, ua * ua - x * x - y * y)), deep = sh.dot(a) - back + Math.sqrt(fa * fa - up1 * up1) + .114 - r.wp.Head.dot(a); chin.addScaledVector(a, cl(deep, -.085, .05)); }
    const w0 = v().copy(chin).addScaledVector(up, -REST).addScaledVector(a, -.088).addScaledVector(side, -.022).sub(r.wp.L_UpperArm), full = (r.len.L[0] + r.len.L[1]) * .988, wa = w0.dot(a), D = -wa + Math.sqrt(Math.max(.01, wa * wa - w0.lengthSq() + full * full)), far = lerp(Math.min(.47, D), D, Math.max(dr, fl));
    const L = hold(r, 'L', v().copy(chin).addScaledVector(up, -REST).addScaledVector(a, far), up, v().copy(sd).multiplyScalar(-.75).addScaledVector(UP, -.6), A.bow, 1, a), nock = v().copy(L.g).addScaledVector(up, REST).addScaledVector(a, -.17), st = nock.lerp(chin, dr);
    if (A.pull > .002) { const k = Math.max(dr, fl), hp = v().copy(st).lerp(chin, fl).addScaledVector(a, -.026 - .17 * fl).addScaledVector(u0, .035 * fl).addScaledVector(sd, .05 * fl), wr = v().copy(hp).addScaledVector(a, -.088), sh = r.wp.R_UpperArm, pole = level(sh, wr, r.len.R, u0, v().copy(sd).multiplyScalar(.5).addScaledVector(a, -.87), wr.dot(u0) + .030), to = v().subVectors(hp, sh).normalize().lerp(a, ss(0, .7, k)).normalize(); hold(r, 'R', hp, up, pole, A.pull * A.bow, 1, to); }
    A.bowAt = { p: L.g, a, up, side, st };
  }
  // the sword: on his back, or in his fist
  if (sword && gear.armed) {
    if (A.sword <= .001) { sword.matrix.copy(gear.home); r.blade = null; } else {
      gear.out = true; if (!right) { const n = handOf(r, 'R'); right = { h: n.h, kn: n.k, g: v().copy(r.wp.R_Hand).addScaledVector(n.h, .088).addScaledVector(palm(n.h, n.k, 'R'), .022) }; }
      // carried at his side the blade hangs a little; in a stroke it points where the move says
      const c = v().copy(right.kn).addScaledVector(UP, -.42).normalize(), d = A.key || A.bt ? c.lerp(D, Math.max(ss(0, 1, A.k), ss(0, 1, A.bt || 0))).normalize() : c, [tip, hilt] = gear.ends; Y.subVectors(tip, hilt); const L = Y.length(); Y.divideScalar(L); Z.set(0, 0, -1).addScaledVector(Y, Y.z).normalize(); X.crossVectors(Y, Z); M0.makeBasis(X, Y, Z).setPosition(P1.copy(hilt).addScaledVector(Y, .115));
      const e = v().copy(right.h).addScaledVector(d, -right.h.dot(d)).normalize(), n = v().crossVectors(e, d); M1.makeBasis(e, d, n).setPosition(right.g); M1.multiply(M0.invert()); const B = r.B.Spine2; B.updateWorldMatrix(true, false); M2.copy(B.matrixWorld).invert().multiply(M1); sword.matrix.copy(M2);
      r.blade = { a: v().copy(right.g).addScaledVector(d, .10).add(O), b: v().copy(right.g).addScaledVector(d, L - .13).add(O), d };
    } sword.matrixWorldNeedsUpdate = true; if (A.sword > .001) sword.updateMatrixWorld(true);
  }
}
