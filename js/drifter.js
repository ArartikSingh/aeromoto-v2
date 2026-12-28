// The Drifter: a worn leather rig, scarf, shoulder cloth, wrapped arms, a sword on the back and a scarred steel helmet.
// Made with the same tools as the rest of the gear, measured against the body, so it bends with the rider.
import * as T from '../vendor/three.module.min.js';
import { LITE } from './shared.js';
import { M, plate, around, cup, Maker } from './gear.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), P = Math.PI;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, bell = (x, w) => Math.exp(-((x / w) ** 2));
const rng = (a, b, n) => { if (LITE && n > 6) n = Math.max(6, Math.round(n * .6)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };
const pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
// a soft-cornered block: pouches, sheaths, rivets. x, y, z: its own directions; a, b, c: half sizes; e: 1 is a ball, .3 a box
const lump = (K, bone, slot, o, x, y, z, a, b, c, e = .34, W = null, n = 12) => K.sheet(rng(-P, P, n), rng(-P / 2, P / 2, Math.max(4, n >> 1)), bone, slot, (h, t) => o.clone().addScaledVector(x, a * pw(Math.cos(t), e) * pw(Math.cos(h), e)).addScaledVector(z, c * pw(Math.cos(t), e) * pw(Math.sin(h), e)).addScaledVector(y, b * pw(Math.sin(t), e)), true, W);
const rivet = (K, bone, o, n, r, W = null) => { const x = v().crossVectors(n, Math.abs(n.y) < .8 ? v(0, 1, 0) : v(1, 0, 0)).normalize(), y = v().crossVectors(n, x); lump(K, bone, M.steel, o, x, n, y, r, r * .6, r, 1, W, 6); };
// a square buckle with its pin: x runs along the strap, y across, n out of it
function buckle(K, bone, o, x, y, n, w, h, W = null) { const t = .0048, d = .007; for (const k of [-1, 1]) { K.box(bone, M.steel, o.clone().addScaledVector(y, k * h), x, y, n, w * 2 + t * 2, t * 2, d, W); K.box(bone, M.steel, o.clone().addScaledVector(x, k * w), x, y, n, t * 2, h * 2, d, W); } K.box(bone, M.steel, o.clone().addScaledVector(n, .003), x, y, n, w * 2, t * 1.4, d * .8, W); }

import { mantle, greaves, sunblade } from './hero.js';
export { kestrelHelmet as drifterLid } from './hero.js';

// ---- what is worn over the suit ----
export function drifterRig(K, body, S) {
  const torso = body.of(/^(Pelvis|Spine|Neck|[LR]_Clavicle)/), hips = body.of(/^(Pelvis|Spine$|Spine1|[LR]_Thigh)/), dirY = th => v(Math.sin(th), 0, Math.cos(th));
  // A short, lined jacket. Sample the skin again at every fold so the
  // overlaps inherit the local spine weights, even when leaning over the tank.
  const jacket=(u,y)=>{
    const t=u*P;
    return {o:v(0,1.215+.194*y-.014*Math.cos(t)+.006*Math.sin(t*3+y),0),d:dirY(t)};
  };
  plate(K,torso,body,'skin',M.suit,jacket,{loop:true,round:0,nv:13,thick:.006,gap:.002,
    relief:(u,y)=>.006*Math.sin(13*y+4*u+.8*Math.cos(7*u))*bell(y+.58,.46)});
  plate(K,torso,body,'skin',M.suit,(u,y)=>jacket(u,-.935+.104*y),
    {loop:true,round:0,nv:2,thick:.011,gap:.004,sink:.003});
  for(const side of [-1,1]){
    plate(K,torso,body,'skin',M.suit,(u,y)=>{
      const th=side*(.24+.25*y+.13*u);
      return {o:v(0,1.271+.156*y,0),d:dirY(th)};
    },{thick:.009,gap:.009,nu:3,nv:7,round:.12,sink:.005,relief:(u,y)=>.004*(1-u*u)});
  }
  // Turned collar, visible through the scarf when the helmet rotates.
  K.sheet(rng(-P,P,30),[-1,-.6,0,.65,1],'Spine2',M.suit,(a,t)=>{
    const r=.104+.011*t+.009*(1-t*t);
    return v(Math.sin(a)*r,1.485+.064*t-.039*Math.cos(a),Math.cos(a)*r-.012);
  });
  mantle(K,S,body,torso);greaves(K,S);
  // one wide strap over the right shoulder and round under the left arm
  const sy = th => { const d = Math.atan2(Math.sin(th + 1.35), Math.cos(th + 1.35)); return 1.102 + .375 * Math.cos(d / 2) ** 2 - .027 * Math.sin(d) ** 2; }, strap = th => { const o = v(0, sy(th), 0), d = dirY(th), r = body.out(torso, o, d), W = body.skin(body.hit); return { p: o.addScaledVector(d, r + .058), n: d, W }; };
  plate(K, torso, body, 'skin', M.leather, (u, y) => ({ o: v(0, sy(u * P) + y * .023, 0), d: dirY(u * P) }), { thick: .009, gap: .039, sink: .006, round: 0, loop: true, nv: 2 });
  for (const th of [-.72, -.50, -.28, .30, .52]) { const a = strap(th); rivet(K, 'Spine2', a.p, a.n, .0088, a.W); }
  { const a = strap(.02), b = strap(-.08), c = strap(.12), x = v().subVectors(c.p, b.p).normalize(), y = v().crossVectors(a.n, x).normalize(); buckle(K, 'Spine2', a.p.clone().addScaledVector(a.n, .003), x, y, a.n, .024, .030, a.W); }
  // a tag that hangs from the left of the chest
  { const o = v(.105, 1.375, 0), d = v(.30, 0, .95).normalize(), r = body.out(torso, o, d), W = body.skin(body.hit), c = o.addScaledVector(d, r + .020), x = v(d.z, 0, -d.x); lump(K, 'Spine2', M.steel, c, x, v(0, 1, 0), d, .015, .019, .006, .4, W, 8); K.box('Spine2', M.steel, c.clone().add(v(0, .027, 0)), x, v(0, 1, 0), d, .017, .004, .004, W); for (const k of [-1, 1]) K.box('Spine2', M.steel, c.clone().add(v(0, .021, 0)).addScaledVector(x, k * .008), x, v(0, 1, 0), d, .004, .014, .004, W); }
  // scarf: two thick, creased turns round the neck and a loose end down the back
  const rg = rng(0, 2 * P, 44), tb = rng(0, 2 * P, 12);
  for (const [R, r, y0, tilt, z0, s] of [[.146,.034,1.470,.044,-.013,0],[.130,.033,1.498,.032,-.012,2.1],[.117,.027,1.522,.029,-.008,3.7]]) K.sheet(rg, tb, 'Spine2', M.scarf, (a, q) => { const n = v(Math.sin(a), 0, Math.cos(a)), f = 1 + .16 * Math.sin(q * 3 + a * 2 + s) + .12 * Math.sin(q * 2 - a * 5 + s * 2) + .06 * Math.sin(a * 11 + q), w = r * f; return v(0, y0 - tilt * Math.cos(a) - .010 * bell(Math.sin(a / 2 + s * .3), .5), z0).add(v(n.x * R * 1.06, 0, n.z * R * .96)).addScaledVector(n, Math.cos(q) * w * .92).add(v(0, Math.sin(q) * w + .011*Math.sin(2*a+s), 0)); }, true);
  // shoulder cloth: hangs off the collar, ragged at the hem
  plate(K, torso, body, 'skin', M.scarf, (u, y) => ({ o: v(0, 1.435 + y * .052 - .012 * Math.cos(u * P) * (1 - y) * .5, 0), d: dirY(u * P) }), { thick: .008, gap: .008, sink: .003, round: 0, loop: true, nv: 5, relief: (x, y) => .005 * Math.sin(x * 17 + y * 2) * (1 - y) });
  const s0 = K.p.length / 3, i0 = K.i.length, { sh, elbow, wrist, back, knee, hip, ankle } = S, outd = v(.69, .72, 0).normalize(), sho = body.of(/^(L_Clavicle|L_UpperArm|Spine2)/), arm = body.of(/^L_(UpperArm|Forearm|Hand)/), leg = body.of(/^L_(Thigh|Calf)/);
  { const c = cup(sh.clone().add(v(-.010, -.004, 0)), v(.76, .64, .02), v(-.6, .8, 0)); plate(K, sho, body, 'L_UpperArm', M.scarf, (u, y) => c(u * 1.36, y * 1.17 - .39), { thick: .009, max: .14, none: .075, nu: 12, nv: 9, round: .25, sink: .001, relief: (x, y) => .008 * ss(.1, -1, y) + .006 * Math.sin(x * 10 + 1) * ss(.6, -.8, y) }); rivet(K, 'L_UpperArm', c(.92, .30).o.clone().addScaledVector(c(.92, .30).d, body.out(sho, c(.92, .30).o, c(.92, .30).d, .14, .08) + .026), c(.92, .30).d, .013); }
  const A = around(elbow, wrist, back), U = around(sh, elbow, outd), Th = around(hip, knee, v(0, 0, 1)), ring = (set, X, bone, slot, t0, t1, thick, lean = 0, o = {}) => plate(K, set, body, bone, slot, (u, y) => X.at(u * P, lerp(t0, t1, .5 + y / 2) + lean * Math.cos(u * P + 1)), { thick, round: 0, loop: true, nv: 1, max: .11, ...o });
  ring(arm, U, 'L_UpperArm', M.leather, .66, .74, .010, .02); ring(arm, A, 'L_Forearm', M.scarf, .10, .25, .017, .015, { nv: 3, relief: (x, y) => .003 * Math.sin(x * 14 + y * 3) }); ring(arm, A, 'L_Forearm', M.wrap, .30, .44, .007, .02); ring(arm, A, 'L_Forearm', M.wrap, .42, .56, .009, -.025); ring(arm, A, 'L_Forearm', M.wrap, .55, .69, .007, .02); ring(arm, A, 'L_Forearm', M.leather, .70, .84, .011, 0);
  { const a = A.at(.3, .77), r = body.out(arm, a.o, a.d, .11); buckle(K, 'L_Forearm', a.o.clone().addScaledVector(a.d, r + .017), v().crossVectors(A.ax, a.d), A.ax, a.d, .012, .014); }
  for (const [t0, t1, l] of [[.36, .44, .012], [.56, .635, -.012]]) { ring(leg, Th, 'L_Thigh', M.leather, t0, t1, .010, l, { max: .14 }); const a = Th.at(.55, (t0 + t1) / 2 + l * Math.cos(1.55)), r = body.out(leg, a.o, a.d, .14); buckle(K, 'L_Thigh', a.o.clone().addScaledVector(a.d, r + .017), v().crossVectors(Th.ax, a.d), Th.ax, a.d, .015, .019); }
  const k = cup(knee.clone().add(v(0, .008, 0)), v(.05, .02, 1), v(0, 1, 0)); plate(K, leg, body, 'L_Calf', M.leather, (u, y) => k(u * .98, y * .82), { thick: .015, max: .13, none: .075, nu: 7, nv: 6, relief: (x, y) => .006 * bell(Math.hypot(x, y), .5) - .004 * bell(y, .07) });
  K.mirror(s0, i0);
  // two belts, pouches behind the hips, a sheath on the right leg
  const belt = (y0, h, lean, thick) => plate(K, hips, body, 'Pelvis', M.leather, (u, y) => ({ o: v(0, y0 + lean * Math.cos(u * P - 1.1) + y * h, 0), d: dirY(u * P) }), { thick, sink: .004, round: 0, loop: true, nv: 1 }); belt(1.000, .024, 0, .010); belt(.956, .017, .022, .016);
  for (const [y0, th, w, h, g] of [[1.000, 0, .024, .029, .018], [.956 + .022 * Math.cos(1.4), -.3, .017, .021, .025]]) { const o = v(0, y0, 0), d = dirY(th), r = body.out(hips, o, d); buckle(K, 'Pelvis', o.addScaledVector(d, r + g), v(d.z, 0, -d.x), v(0, 1, 0), d, w, h); }
  for (const [th, w, h, y] of [[1.72, .036, .046, .945], [2.45, .030, .038, .955], [-1.85, .042, .050, .945], [-2.60, .028, .036, .958]]) { const o = v(0, y, 0), d = dirY(th), r = body.out(hips, o, d), x = v(d.z, 0, -d.x), c = o.addScaledVector(d, r + .030), up = v(0, 1, 0); lump(K, 'Pelvis', M.leather, c, x, up, d, w, h, .022, .30); lump(K, 'Pelvis', M.leather, c.clone().add(v(0, h * .55, 0)).addScaledVector(d, .004), x, up, d, w * 1.08, h * .52, .024, .30); rivet(K, 'Pelvis', c.clone().add(v(0, h * .16, 0)).addScaledVector(d, .029), d, .007); }
  { const a = Th.at(1.35, .50), f = p => v(-p.x, p.y, p.z), r = body.out(leg, a.o, a.d, .14), o = f(a.o.clone().addScaledVector(a.d, r + .026)), y = f(Th.ax).negate(), n = f(a.d), x = v().crossVectors(y, n); lump(K, 'R_Thigh', M.leather, o, x, y, n, .027, .092, .013, .40); lump(K, 'R_Thigh', M.grip, o.clone().addScaledVector(y, .125), x, y, n, .013, .048, .011, .7, null, 8); K.box('R_Thigh', M.steel, o.clone().addScaledVector(y, .086), x, y, n, .056, .009, .020); }
}

// ---- the sword: hangs across the back from the left shoulder to the right hip. Its own mesh, fixed to the spine ----
export function drifterSword(body, names) {
  const K = new Maker(names), torso = body.of(/^(Pelvis|Spine|Neck|[LR]_Clavicle)/), z = -(body.out(torso, v(0, 1.30, 0), v(0, 0, -1)) + .097), tip = v(-.305, .59, z + .012), hilt = v(.315, 1.80, z - .012), y = v().subVectors(hilt, tip), L = y.length(); y.divideScalar(L); const n = v(0, 0, -1).addScaledVector(y, y.z).normalize(), x = v().crossVectors(y, n), at = (s, a, b) => tip.clone().addScaledVector(y, s * L).addScaledVector(x, a).addScaledVector(n, b);
  sunblade(K, at, n);
  return { K, tip, hilt };
}
