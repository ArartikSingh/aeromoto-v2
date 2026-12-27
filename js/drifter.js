// The Drifter: a worn leather rig, scarf, shoulder cloth, wrapped arms, a sword on the back and a scarred steel helmet.
// Made with the same tools as the rest of the gear, measured against the body, so it bends with the rider.
import * as T from '../vendor/three.module.min.js';
import { LITE } from './shared.js';
import { M, HC, plate, around, cup, lidR, Maker } from './gear.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), P = Math.PI;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, bell = (x, w) => Math.exp(-((x / w) ** 2));
const rng = (a, b, n) => { if (LITE && n > 6) n = Math.max(6, Math.round(n * .6)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };
const pw = (x, e) => Math.sign(x) * Math.abs(x) ** e;
// a soft-cornered block: pouches, sheaths, rivets. x, y, z: its own directions; a, b, c: half sizes; e: 1 is a ball, .3 a box
const lump = (K, bone, slot, o, x, y, z, a, b, c, e = .34, W = null, n = 12) => K.sheet(rng(-P, P, n), rng(-P / 2, P / 2, Math.max(4, n >> 1)), bone, slot, (h, t) => o.clone().addScaledVector(x, a * pw(Math.cos(t), e) * pw(Math.cos(h), e)).addScaledVector(z, c * pw(Math.cos(t), e) * pw(Math.sin(h), e)).addScaledVector(y, b * pw(Math.sin(t), e)), true, W);
const rivet = (K, bone, o, n, r, W = null) => { const x = v().crossVectors(n, Math.abs(n.y) < .8 ? v(0, 1, 0) : v(1, 0, 0)).normalize(), y = v().crossVectors(n, x); lump(K, bone, M.steel, o, x, n, y, r, r * .6, r, 1, W, 6); };
// a square buckle with its pin: x runs along the strap, y across, n out of it
function buckle(K, bone, o, x, y, n, w, h, W = null) { const t = .0048, d = .007; for (const k of [-1, 1]) { K.box(bone, M.steel, o.clone().addScaledVector(y, k * h), x, y, n, w * 2 + t * 2, t * 2, d, W); K.box(bone, M.steel, o.clone().addScaledVector(x, k * w), x, y, n, t * 2, h * 2, d, W); } K.box(bone, M.steel, o.clone().addScaledVector(n, .003), x, y, n, w * 2, t * 1.4, d * .8, W); }

// ---- the helmet: a narrow dark slit under a hard brow, a pointed jaw and steel blades swept back over the crown ----
export function drifterLid(K) {
  const O = HC.clone().add(v(0, .012, -.012)), dir = (a, b) => v(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), on = (a, b, h) => { const d = dir(a, b); return O.clone().addScaledVector(d, lidR(d, 3) + h); }, low = a => -.80 + .13 * Math.cos(a);
  K.sheet(rng(-P, P, 48), rng(0, 1, 26), 'Head', M.lid, (a, y) => on(a, lerp(low(a), P / 2, y), 0));
  K.sheet(rng(-P, P, 40), rng(0, 1, 3), 'Head', M.rubber, (a, y) => on(a, low(a), [0, .005, .004, -.02][Math.round(y * 3)]).add(v(0, [.012, .006, -.006, -.004][Math.round(y * 3)], 0)));
  K.sheet(rng(-P, P, 20), [0, .34, .7, 1], 'Head', M.rubber, (a, t) => { const r = .067 + .037 * t; return HC.clone().add(v(Math.sin(a) * r, -.163 + .121 * t, Math.cos(a) * r * 1.12 - .019)); });
  // the glass sits deep behind the slit
  K.sheet(rng(-1.12, 1.12, 22), rng(-1, 1, 7), 'Head', M.visor, (a, y) => on(a, .05 + y * .34, -.011));
  // brow: a hard edge that dips to the middle
  const brow = a => .155 + .23 * Math.abs(a / 1.1) - .07 * bell(a, .16);
  K.sheet(rng(-1.16, 1.16, 30), rng(-1, 1, 5), 'Head', M.blade, (a, w) => { const e = 1 - ss(.82, 1.16, Math.abs(a)); return on(a, brow(a) + w * .070, (Math.abs(w) > .9 ? -.004 : .004 + .011 * (1 - w * w)) * (.35 + .65 * e)); });
  // jaw: pointed in the middle, with a ridge
  K.sheet(rng(-1, 1, 32), rng(-1, 1, 12), 'Head', M.chin, (u, w) => { const a = u * 1.42, c = Math.max(0, Math.cos(a)), F = .160 + .024 * bell(a, .20) + .010 * bell(a, .60), y = lerp(-.142 + .030 * (1 - c), -.030 - .020 * bell(a, .30) + .010 * Math.abs(u), .5 + w / 2), belly = 1 - w * w; return HC.clone().add(v(.128 * Math.sin(a) * (.94 + .06 * belly), y, .004 + F * c ** .80 + .012 * belly * c - .020 * ss(0, -1, w) * c)); }, true);
  K.sheet(rng(-1.23, 1.23, 18), rng(0, 1, 3), 'Head', M.rubber, (a, u) => { const f = Math.cos(a); return HC.clone().add(v(.106 * Math.sin(a), -.118 + u * .10, .012 + f * (.138 - .030 * u))); });
  for (const k of [-1, 1]) {
    // cheek plate with two rivets
    K.sheet(rng(-1, 1, 8), rng(-1, 1, 6), 'Head', M.blade, (x, y) => on(k * (1.62 + x * .40 - y * .16), -.24 + y * .24, Math.max(Math.abs(x), Math.abs(y)) > .97 ? -.003 : .007), k > 0);
    for (const [x, y] of [[-.27, -.10], [.26, -.36]]) { const a = k * (1.62 + x), n = dir(a, y); rivet(K, 'Head', on(a, y, .008), n, .0075); }
  }
  // the crest: five flat steel plates laid back over the crown, close to the shell, their points standing free behind
  for (const [x0, end, w] of [[0, 1, .031], [.045, .95, .026], [-.045, .95, .026], [.083, .86, .021], [-.083, .86, .021]]) {
    const at = t => { const b = lerp(.70 + Math.abs(x0) * 1.5, P * .5 + 1.62 * end, t), d = v(x0 * 7 * (1 - .18 * t), Math.sin(b), Math.cos(b)).normalize(); return O.clone().addScaledVector(d, lidR(d, 3) + .0045 + .004 * ss(0, .3, t) + .026 * ss(.62, 1, t) ** 1.5); };
    K.sheet([-1, -.94, -.5, 0, .5, .94, 1, 1.01, 0, -1.01], rng(0, 1, 18), 'Head', M.blade, (q, t, i) => { const p = at(t), f = v().subVectors(at(Math.min(1, t + .02)), at(Math.max(0, t - .02))).normalize(), n = v().subVectors(p, O).normalize(), s = v().crossVectors(f, n).normalize(); n.crossVectors(s, f); const g = Math.max(.03, Math.sin(P * Math.min(1, .06 + .94 * t ** .62)) ** .75), under = i > 6, c = Math.min(1, Math.abs(q)); return p.addScaledVector(s, w * g * clamp(q, -1, 1)).addScaledVector(n, under ? -.003 * (1 - c) - .004 : (.0062 * (1 - c * c) + (c > .93 ? -.003 : .0015)) * (.35 + .65 * g)); }, x0 > -9);
  }
}

// ---- what is worn over the suit ----
export function drifterRig(K, body, S) {
  const torso = body.of(/^(Pelvis|Spine|Neck|[LR]_Clavicle)/), hips = body.of(/^(Pelvis|Spine$|Spine1|[LR]_Thigh)/), dirY = th => v(Math.sin(th), 0, Math.cos(th));
  // one wide strap over the right shoulder and round under the left arm
  const sy = th => { const d = Math.atan2(Math.sin(th + 1.35), Math.cos(th + 1.35)); return 1.115 + .362 * Math.cos(d / 2) ** 2; }, strap = th => { const o = v(0, sy(th), 0), d = dirY(th), r = body.out(torso, o, d), W = body.skin(body.hit); return { p: o.addScaledVector(d, r + .026), n: d, W }; };
  plate(K, torso, body, 'skin', M.leather, (u, y) => ({ o: v(0, sy(u * P) + y * .023, 0), d: dirY(u * P) }), { thick: .009, gap: .011, sink: .004, round: 0, loop: true, nv: 1 });
  for (const th of [-.72, -.50, -.28, .30, .52]) { const a = strap(th); rivet(K, 'Spine2', a.p, a.n, .0088, a.W); }
  { const a = strap(.02), b = strap(-.08), c = strap(.12), x = v().subVectors(c.p, b.p).normalize(), y = v().crossVectors(a.n, x).normalize(); buckle(K, 'Spine2', a.p.clone().addScaledVector(a.n, .003), x, y, a.n, .024, .030, a.W); }
  // a tag that hangs from the left of the chest
  { const o = v(.105, 1.375, 0), d = v(.30, 0, .95).normalize(), r = body.out(torso, o, d), W = body.skin(body.hit), c = o.addScaledVector(d, r + .020), x = v(d.z, 0, -d.x); lump(K, 'Spine2', M.steel, c, x, v(0, 1, 0), d, .015, .019, .006, .4, W, 8); K.box('Spine2', M.steel, c.clone().add(v(0, .027, 0)), x, v(0, 1, 0), d, .017, .004, .004, W); for (const k of [-1, 1]) K.box('Spine2', M.steel, c.clone().add(v(0, .021, 0)).addScaledVector(x, k * .008), x, v(0, 1, 0), d, .004, .014, .004, W); }
  // scarf: two thick, creased turns round the neck and a loose end down the back
  const rg = rng(0, 2 * P, 44), tb = rng(0, 2 * P, 12);
  for (const [R, r, y0, tilt, z0, s] of [[.142, .038, 1.482, .030, -.004, 0], [.121, .033, 1.532, -.016, -.006, 2.1]]) K.sheet(rg, tb, 'Spine2', M.scarf, (a, q) => { const n = v(Math.sin(a), 0, Math.cos(a)), f = 1 + .16 * Math.sin(q * 3 + a * 2 + s) + .12 * Math.sin(q * 2 - a * 5 + s * 2) + .06 * Math.sin(a * 11 + q), w = r * f; return v(0, y0 - tilt * Math.cos(a) - .010 * bell(Math.sin(a / 2 + s * .3), .5), z0).add(v(n.x * R * 1.06, 0, n.z * R * .96)).addScaledVector(n, Math.cos(q) * w * .92).add(v(0, Math.sin(q) * w, 0)); }, true);
  // shoulder cloth: hangs off the collar, ragged at the hem
  plate(K, torso, body, 'skin', M.scarf, (u, y) => ({ o: v(0, 1.418 + y * .058 - .030 * Math.cos(u * P) * (1 - y) * .5, 0), d: dirY(u * P) }), { thick: .012, gap: .006, sink: .002, round: 0, loop: true, nv: 5, relief: (x, y) => .005 * Math.sin(x * 17 + y * 2) * (1 - y) });
  const s0 = K.p.length / 3, i0 = K.i.length, { sh, elbow, wrist, back, knee, hip, ankle } = S, outd = v(.69, .72, 0).normalize(), sho = body.of(/^(L_Clavicle|L_UpperArm|Spine2)/), arm = body.of(/^L_(UpperArm|Forearm|Hand)/), leg = body.of(/^L_(Thigh|Calf)/);
  { const c = cup(sh.clone().add(v(-.010, -.004, 0)), v(.76, .64, .02), v(-.6, .8, 0)); plate(K, sho, body, 'L_UpperArm', M.scarf, (u, y) => c(u * 1.36, y * 1.10 - .30), { thick: .014, max: .14, none: .075, nu: 12, nv: 9, round: .25, sink: .001, relief: (x, y) => .014 * ss(.1, -1, y) + .006 * Math.sin(x * 10 + 1) * ss(.6, -.8, y) }); rivet(K, 'L_UpperArm', c(.92, .30).o.clone().addScaledVector(c(.92, .30).d, body.out(sho, c(.92, .30).o, c(.92, .30).d, .14, .08) + .026), c(.92, .30).d, .013); }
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
  const K = new Maker(names), torso = body.of(/^(Pelvis|Spine|Neck|[LR]_Clavicle)/), z = -(body.out(torso, v(0, 1.30, 0), v(0, 0, -1)) + .058), tip = v(-.235, .735, z + .012), hilt = v(.232, 1.700, z - .012), y = v().subVectors(hilt, tip), L = y.length(); y.divideScalar(L); const n = v(0, 0, -1).addScaledVector(y, y.z).normalize(), x = v().crossVectors(y, n), at = (s, a, b) => tip.clone().addScaledVector(y, s * L).addScaledVector(x, a).addScaledVector(n, b), g = .775;
  // blade: two bevels and a groove down the middle
  const X = [-1, -.62, -.22, 0, .22, .62, 1]; for (const f of [1, -1]) K.sheet(X, [0, .05, .10, .17, .5, .9, 1], 'Spine2', M.blade, (a, t) => { const w = .036 * (t < .17 ? (t / .17) ** .62 : 1) * lerp(.90, 1.04, t); return at(t * g, a * w, f * (Math.abs(a) > .9 ? 0 : Math.abs(a) > .5 ? .0052 : Math.abs(a) > .1 ? .0058 : .0030) * Math.min(1, t * 8)); }, f < 0);
  // guard: a bar with two horns turned to the blade
  K.sheet(rng(0, 2 * P, 8), rng(-1, 1, 14), 'Spine2', M.steel, (q, t) => { const a = Math.abs(t), r = .0125 * (1 - .55 * a * a) * (a > .99 ? .2 : 1); return at(g + .012 - .045 * a * a / L, t * .108, 0).addScaledVector(y, Math.cos(q) * r * 1.1).addScaledVector(n, Math.sin(q) * r); }); lump(K, 'Spine2', M.steel, at(g + .012, 0, 0), x, y, n, .024, .020, .016, .6);
  K.sheet(rng(0, 2 * P, 10), rng(0, 1, 18), 'Spine2', M.grip, (q, t) => { const r = .0135 * (1 + .10 * Math.sin(t * P) + .05 * Math.sin(t * 60)); return at(lerp(g + .022, .965, t), Math.cos(q) * r * 1.15, Math.sin(q) * r); }); lump(K, 'Spine2', M.steel, at(.980, 0, 0), x, y, n, .021, .019, .017, .75); rivet(K, 'Spine2', at(.980, 0, .015), n, .010);
  // the leather loops it hangs in
  for (const s of [.40, .66]) K.sheet(rng(0, 2 * P, 16), [-1, -.8, .8, 1], 'Spine2', M.leather, (q, t) => at(s + t * .020, pw(Math.cos(q), .5) * .043, pw(Math.sin(q), .5) * (Math.abs(t) > .9 ? .009 : .012)));
  return { K, tip, hilt };
}
