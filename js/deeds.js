// Sword moves, a roll and the ready stance, taken from animation packs by Quaternius (CC0), see tools/make_strikes.py. Stored is
// where hips, feet, hands and blade are, in lengths of a leg or an arm; perform() makes the rider's own body do the same.
import * as T from '../vendor/three.module.min.js';
import { height, surf } from './terrain.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, UP = v(0, 1, 0), Q = () => new T.Quaternion();
const AX = v(1, 0, 0), AY = v(0, 1, 0), AZ = v(0, 0, 1), q1 = Q(), q2 = Q(), HIP = 0, PEL = 3, CHE = 7, HEAD = 11, ANK = [15, 18], KNE = [21, 24], TOE = [27, 30], HAND = { R: 33, L: 45 };
export class Deeds {
  constructor(d) {
    const raw = atob(d.d), b = new Uint8Array(raw.length); for (let i = 0; i < b.length; i++) b[i] = raw.charCodeAt(i); const q = new Int16Array(b.buffer), W = this.w = d.w; let o = 0; this.c = {}; for (const c of d.clips) { const f = new Float32Array(c.N * W); for (let i = 0; i < f.length; i++) f[i] = q[o++] / 8192; this.c[c.n] = { T: c.T, N: c.N, f }; }
    // the archer stands sideways to what he aims at, feet apart
    const g = this.c.guard.f.slice(0, W), a = Math.sin(-.46), c = Math.cos(-.46); g.set([0, 0, .925], HIP); g.set([0, 0, a, c], PEL); g.set([0, 0, a, c], CHE); g.set([-.12, .36, 0, .12, -.36, 0], ANK[0]); g.set([.35, .93, .1, .85, .52, .1], KNE[0]); g.set([.50, .72, -.48, .86, .16, -.48], TOE[0]); this.c.archer = { T: 1, N: 1, f: g };
  }
  // k: how far the string is drawn, up: how steeply he aims. Hips and chest open to the side while he draws, the head stays on the target
  archer(k, up, t, out) {
    this.at('archer',0,out);
    const breath=Math.sin(1.84*t),open=ss(.04,1,k);
    out[2]=.947+.002*breath;
    q1.setFromAxisAngle(AX,up*.12).multiply(q2.setFromAxisAngle(AZ,lerp(-.69,-1.01,open))).toArray(out,PEL);
    q1.setFromAxisAngle(AX,up*.89+.006*breath-.023).multiply(q2.setFromAxisAngle(AZ,lerp(-.67,-1.14,open))).toArray(out,CHE);
    q1.setFromAxisAngle(AX,up*.96-.046).multiply(q2.setFromAxisAngle(AY,.103*open))
      .multiply(q2.setFromAxisAngle(AZ,-.057*open)).toArray(out,HEAD);
    out[15]=-.085;out[16]=.315;out[17]=0;out[18]=.085;out[19]=-.315;out[20]=0;
    return out;
  }
  at(n, t, out, loop = false) { const c = this.c[n], W = this.w, x = (loop ? ((t / c.T) % 1 + 1) % 1 : cl(t / c.T)) * (c.N - 1), i = Math.min(Math.floor(x), Math.max(0, c.N - 2)), k = c.N > 1 ? x - i : 0, a = i * W, b = a + (c.N > 1 ? W : 0); for (let j = 0; j < W; j++) out[j] = c.f[a + j] + (c.f[b + j] - c.f[a + j]) * k; return out; }
  // a move is a chain of pieces: [clip, from, to, how fast]. t: time in the move. The way walked so far is added up over the pieces
  play(L, t, out) { let way = 0; for (let i = 0; i < L.length; i++) { const [n, a, b, r] = L[i], T1 = (b - a) / r, last = i === L.length - 1; if (t < T1 || last) { this.at(n, a + Math.min(t, T1) * r, out); out[1] += way - this.f(n, a); return out; } way += this.f(n, b) - this.f(n, a); t -= T1; } return out; }
  f(n, t) { const c = this.c[n], x = cl(t / c.T) * (c.N - 1), i = Math.min(Math.floor(x), c.N - 2), k = x - i; return c.f[i * this.w + 1] * (1 - k) + c.f[(i + 1) * this.w + 1] * k; }
}
// two poses into one; the four numbers of a turn may be written with either sign
export function blend(a, b, k, out) { for (const o of [PEL, CHE, HEAD]) { let d = 0; for (let i = 0; i < 4; i++) d += a[o + i] * b[o + i]; if (d < 0) for (let i = 0; i < 4; i++) a[o + i] *= -1; } for (let i = 0; i < b.length; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; }

const palm = (h, k, s) => v().crossVectors(h, k).multiplyScalar(s === 'L' ? 1 : -1);
// r: the rider, d: the pose, kl: how much of hips and legs, kt: of back, head and arms. The rest stays with the walk that was drawn before
export function perform(r, w, b, O, d, kl, kt, kp = kl) {
  const B = r.B, yaw = w.yaw + (w.whirl || 0), F = v(-Math.sin(yaw), 0, -Math.cos(yaw)), R = v(-F.z, 0, F.x), turn = Q().setFromAxisAngle(UP, yaw + Math.PI), G = v().copy(b.p).sub(O).addScaledVector(UP, -.55), leg = (r.len.L[2] + r.len.L[3] + r.len.R[2] + r.len.R[3]) / 2 * 1.0, arm = r.len.R[0] + r.len.R[1], ankle = r.build.ankle, air = w.airK || 0;
  const dir = i => v().addScaledVector(R, d[i]).addScaledVector(F, d[i + 1]).addScaledVector(UP, d[i + 2]), turnAt = i => { const a = dir(i); return new T.Quaternion(a.x, a.y, a.z, d[i + 3]).normalize(); }, gy = p => cl(surf(p.x + O.x, p.z + O.z, b.p.y) - O.y - G.y, -.45, .45) * (1 - air);
  const put = (n, q, k) => { const c = r.wq[n]; let W = c; if (q && k > 0) { W = q.clone().multiply(turn).multiply(r.rq[n]); if (k < 1) W = c.clone().slerp(W, k); } r.wq[n] = W.clone(); B[n].quaternion.copy(r.wq[B[n].parent.name].clone().invert().multiply(W)); };
  // hips
  const qp = turnAt(PEL), qc = turnAt(CHE), qh = turnAt(HEAD), feet = [0, 1].map(i => { const a = v().copy(G).addScaledVector(R, d[ANK[i]] * leg).addScaledVector(F, d[ANK[i] + 1] * leg); a.g = gy(a); return a; }), lo = Math.min(feet[0].g, feet[1].g), hi = Math.max(feet[0].g, feet[1].g), was = [0, 1].map(i => { const s = i ? 'R' : 'L'; return { an: r.wp[s + '_Foot'].clone(), pole: v().subVectors(r.wp[s + '_Calf'], v().lerpVectors(r.wp[s + '_Thigh'], r.wp[s + '_Foot'], .5)).normalize(), q: r.wq[s + '_Foot'].clone(), toe: r.wq[s + '_Toe0']?.clone() }; });
  const off = v().addVectors(r.rp.L_Thigh, r.rp.R_Thigh).multiplyScalar(.5).sub(r.rp.Pelvis).applyQuaternion(turn).applyQuaternion(qp), hip = v().copy(G).addScaledVector(UP, ankle + d[2] * leg + lerp(lo, hi, .25)).sub(off), pel = r.wp.Pelvis.clone().lerp(hip, kl);
  r.wp.Pelvis = pel; { const P = B.Pelvis, W = r.wq.Pelvis.clone().slerp(qp.clone().multiply(turn).multiply(r.rq.Pelvis), Math.max(kl, kp)); P.position.copy(P.parent.worldToLocal(pel.clone())); P.quaternion.copy(P.parent.getWorldQuaternion(Q()).invert().multiply(W)); r.wq.Pelvis = W; }
  // back, neck and head
  for (const [n, k] of [['Spine', .34], ['Spine1', .68], ['Spine2', 1]]) { r.at(n); put(n, Q().slerpQuaternions(qp, qc, k), kt); } r.at('Neck'); put('Neck', Q().slerpQuaternions(qc, qh, .5), kt); r.at('Head'); put('Head', qh, kt);
  // legs
  const pr = r.pitch0 ??= (() => { const a = v().subVectors(r.rp.L_Toe0, r.rp.L_Foot).normalize(); return Math.asin(a.y); })();
  for (const i of [0, 1]) {
    const s = i ? 'R' : 'L', o = was[i]; r.at(s + '_Thigh'); const up = d[ANK[i] + 2] * leg, on = (1 - ss(.05, .20, up)) * (1 - air), an = feet[i]; an.y += an.g + ankle + Math.max(up, -.02); const t = dir(TOE[i]), h = v(t.x, 0, t.z); if (h.lengthSq() < .01) h.copy(F); h.normalize(); const p = Math.asin(cl(t.y, -1, 1)) + .54 + pr, tilt = Q(); if (on > .01) { const e = .12, g = (x, z) => surf(an.x + x + O.x, an.z + z + O.z, b.p.y); tilt.slerp(Q().setFromUnitVectors(UP, v(g(-e, 0) - g(e, 0), 2 * e, g(0, -e) - g(0, e)).normalize()), on); }
    const fd = v().copy(h).multiplyScalar(Math.cos(p)).addScaledVector(UP, Math.sin(p)).applyQuaternion(tilt), pole = o.pole.lerp(dir(KNE[i]).normalize(), kl).normalize(); r.leg(s, o.an.lerp(an, kl), pole, fd, v().copy(UP).addScaledVector(h, .2));
    if (kl < 1) { r.wq[s + '_Foot'] = o.q.slerp(r.wq[s + '_Foot'], kl); B[s + '_Foot'].quaternion.copy(r.wq[s + '_Calf'].clone().invert().multiply(r.wq[s + '_Foot'])); }
    if (o.toe) { r.at(s + '_Toe0'); const flat = tilt.multiply(Q().setFromAxisAngle(UP, Math.atan2(h.x, h.z))).multiply(r.rq[s + '_Toe0']), stiff = r.wq[s + '_Foot'].clone().multiply(r.rq[s + '_Foot'].clone().invert()).multiply(r.rq[s + '_Toe0']), W = o.toe.slerp(stiff.slerp(flat, on), kl); r.wq[s + '_Toe0'] = W; B[s + '_Toe0'].quaternion.copy(r.wq[s + '_Foot'].clone().invert().multiply(W)); }
  }
  // arms
  let right = null; for (const s of ['L', 'R']) {
    r.at(s + '_Clavicle'); put(s + '_Clavicle', qc, kt); for (const n of ['_UpperArm', '_Forearm', '_Hand']) { r.at(s + n); put(s + n, null, 0); } if (kt < .002) continue; const i = HAND[s], sh = r.wp[s + '_UpperArm'], at = r.wp[s + '_Hand'], el = v().subVectors(r.wp[s + '_Forearm'], v().lerpVectors(sh, at, .5)).normalize(), hq = r.wq[s + '_Hand'].clone().multiply(r.S[s + '_Hand'].clone().invert()), h0 = v(0, 1, 0).applyQuaternion(hq), k0 = v(0, 0, 1).applyQuaternion(hq);
    const wrist = v().copy(sh).addScaledVector(dir(i), arm * .985), pole = dir(i + 3).normalize(), kn = dir(i + 6).normalize(), h = dir(i + 9).normalize(); r.arm(s, v().copy(at).lerp(wrist, kt), el.lerp(pole, kt).normalize(), h0.lerp(h, kt).normalize(), k0.lerp(kn, kt).normalize());
    if (s === 'R') { const D = v().copy(kn).addScaledVector(h, .20).normalize(), k = v().copy(kn).addScaledVector(h, -kn.dot(h)).normalize(); right = { g: v().copy(r.wp.R_Hand).addScaledVector(h, .088).addScaledVector(palm(h, k, 'R'), .022), h, kn: k, D }; }
  }
  return right;
}
const lerp = (a, b, k) => a + (b - a) * k;
