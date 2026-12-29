// Joints that bend the way a body bends. A pose only says where a wrist or an ankle wants to be. From that come the elbow and the knee,
// the shoulder that travels with its arm, a hand that carries on from its forearm and hangs a little behind when it moves, and a foot
// that hangs from its shin. Used wherever nobody holds on to anything: falling, floating, diving.
import * as T from '../vendor/three.module.min.js';
const v = () => new T.Vector3(), cl = (x, a, b) => Math.min(b, Math.max(a, x)), C = Math.cos, S = Math.sin;
const U = v(), F = v(), R = v(), D = v(), P = v(), E = v(), M = v(), H = v(), K = v(), Q = v(), W = v();
// the frame the limbs hang in: up along the spine, forward out of the chest
export function frame(up, front) { U.copy(up).normalize(); F.copy(front).addScaledVector(U, -front.dot(U)).normalize(); R.crossVectors(F, U); }
// a joint never flips over: the side it points to turns round slowly (mem keeps it, seen from the body)
function ease(o) { const m = o.mem; if (!m) return; P.normalize(); const x = P.dot(R), y = P.dot(U), z = P.dot(F), k = m.x === undefined ? 1 : 1 - Math.exp(-(o.dt || .016) * 7); m.x = (m.x || 0) + (x - (m.x || 0)) * k; m.y = (m.y || 0) + (y - (m.y || 0)) * k; m.z = (m.z || 0) + (z - (m.z || 0)) * k; P.copy(R).multiplyScalar(m.x).addScaledVector(U, m.y).addScaledVector(F, m.z); if (P.lengthSq() < .01) P.copy(R).multiplyScalar(x).addScaledVector(U, y).addScaledVector(F, z); }
// wrist: where it wants to be. o: turn (0 = thumb leads, 1 = palm down, -1 = palm up), bend (wrist towards the palm, in radians), out (elbow further out), vel (how the wrist moves)
export function arm(r, s, wrist, o = {}) {
  const k = s === 'L' ? -1 : 1, B = r.wp, [a, b] = r.len[s], c = B[s + '_Clavicle']; let sh = B[s + '_UpperArm']; D.subVectors(wrist, sh); const n0 = D.length() || 1e-4, y0 = D.dot(U) / n0, z0 = D.dot(F) / n0, x0 = k * D.dot(R) / n0;
  // the collar bone lifts with a raised arm, comes forward with a reaching one and in with one that crosses the chest
  if (c) { P.copy(R).multiplyScalar(k).addScaledVector(U, -.05 + .46 * Math.max(0, y0) + .10 * Math.max(0, x0)).addScaledVector(F, .02 + .34 * Math.max(0, z0) + .20 * Math.max(0, -x0) - .22 * Math.max(0, -z0)); r.set(s + '_Clavicle', P.clone(), U.clone()); sh = r.at(s + '_UpperArm'); }
  D.subVectors(wrist, sh); const n = D.length() || 1e-4, reach = cl(n, .24, (a + b) * .968); D.multiplyScalar(1 / n); const x = k * D.dot(R), y = D.dot(U), z = D.dot(F), to = v().copy(sh).addScaledVector(D, reach), side = Math.max(0, x);
  // where the elbow goes: behind a hanging arm, below a reaching one, outside and in front of a raised one
  P.copy(R).multiplyScalar(k * (.30 + .55 * Math.max(0, y) + .55 * Math.max(0, -x) + (o.out || 0))).addScaledVector(U, -1.0 * z - .80 * side * (1 - .6 * Math.max(0, y))).addScaledVector(F, y - .42 * side); ease(o);
  const mid = bend(sh, to, a, b), f = W.subVectors(to, mid).normalize().clone();
  r.set(s + '_UpperArm', v().subVectors(mid, sh), P.clone()); B[s + '_Forearm'] = mid;
  E.copy(P).addScaledVector(f, -P.dot(f)).normalize(); M.crossVectors(f, E).multiplyScalar(k); const turn = cl(o.turn ?? .35, -1, 1) * 1.35;
  r.set(s + '_Forearm', f.clone(), E.clone().multiplyScalar(C(turn * .55)).addScaledVector(M, -S(turn * .55)));
  K.copy(E).multiplyScalar(-C(turn)).addScaledVector(M, S(turn)); H.crossVectors(f, K).multiplyScalar(-k); let w = o.bend ?? .16; if (o.vel) w -= cl(o.vel.dot(H) * .085, -.60, .50); w = cl(w, -.75, .85);
  B[s + '_Hand'] = to; r.set(s + '_Hand', f.clone().multiplyScalar(C(w)).addScaledVector(H, S(w)).addScaledVector(K, -.07), K.clone()); r.J['el' + s] = mid; r.J['ha' + s] = to;
}
// o: point (0 = foot square to the shin as in standing, 1 = toes stretched), out (knees apart), vel
export function leg(r, s, ankle, o = {}) {
  const k = s === 'L' ? -1 : 1, B = r.wp, [, , a, b] = r.len[s], hip = B[s + '_Thigh']; D.subVectors(ankle, hip); const n = D.length() || 1e-4, reach = cl(n, .34, (a + b) * .978); D.multiplyScalar(1 / n); const y = D.dot(U), z = D.dot(F), to = v().copy(hip).addScaledVector(D, reach);
  P.copy(F).multiplyScalar(-y).addScaledVector(U, z).addScaledVector(R, k * (.14 + (o.out || 0))); ease(o);
  const mid = bend(hip, to, a, b), c = W.subVectors(to, mid).normalize().clone(); r.set(s + '_Thigh', v().subVectors(mid, hip), P.clone()); B[s + '_Calf'] = mid; r.set(s + '_Calf', c.clone(), P.clone());
  Q.copy(P).addScaledVector(c, -P.dot(c)).normalize(); let t = 1.03 - .72 * (o.point ?? .62); if (o.vel) t += cl(o.vel.dot(Q) * -.05, -.28, .22); t = cl(t, .22, 1.2);
  B[s + '_Foot'] = to; r.set(s + '_Foot', c.clone().multiplyScalar(C(t)).addScaledVector(Q, S(t)).addScaledVector(R, k * .10), Q.clone().multiplyScalar(C(t)).addScaledVector(c, -S(t))); r.J['kn' + s] = mid; r.J['an' + s] = to;
}
// two bones between two points; P: the side the joint points to, afterwards square to the line
function bend(A, B, l1, l2) { const d = D.subVectors(B, A).length(); D.multiplyScalar(1 / d); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); P.addScaledVector(D, -P.dot(D)); if (P.lengthSq() < 1e-6) P.copy(U).addScaledVector(D, -U.dot(D)); P.normalize(); return v().copy(A).addScaledVector(D, a).addScaledVector(P, h); }
