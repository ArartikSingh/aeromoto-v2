import {slungBow} from './arms.js';
import {cel} from './anime.js';
// Everything the rider wears over the suit: helmet, goggles, armour, gloves, boots. Each plate is measured against the
// body itself (rays from the bones outward), so it sits on the rider, and all of it is one mesh on the rider's own skeleton.
import * as T from '../vendor/three.module.min.js';
import { bakeShade } from './figure.js';
import { dreamFinish } from './hero.js';
import { LITE, patch } from './shared.js';
import { drifterLid, drifterRig, drifterSword } from './drifter.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, bell = (x, w) => Math.exp(-((x / w) ** 2));
export const HELMETS = ['Motocross', 'Race', 'Retro', 'Drifter', 'No helmet'], ARMOUR = ['Full', 'Light', 'None', 'Drifter'];
// what a piece is made of; the shader below reads the same numbers
export const M = { suit: 0, trim: 1, lid: 2, bike: 3, glove: 4, boot: 5, frame: 6, lens: 7, dark: 8, white: 9, metal: 10, rubber: 11, plate: 12, chin: 13, strap: 14, visor: 15, peak: 16, cloth: 17, leather: 18, scarf: 19, steel: 20, wrap: 21, grip: 22, blade: 23, iron: 24, silver: 25, brass: 26, fire: 27, glass: 28 };
export const HC = v(0, 1.668, .028);   // middle of the helmet, in the resting body

class Body {
  constructor(mesh) {
    const g = mesh.geometry, P = g.attributes.position, I = g.index.array, S = g.attributes.skinIndex, W = g.attributes.skinWeight, names = mesh.skeleton.bones.map(b => b.name), top = [];
    for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const q = W.getComponent(i, k); if (q > w) { w = q; b = S.getComponent(i, k); } } top.push(names[b]); }
    this.t = []; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]]; this.t.push({ a: v().fromBufferAttribute(P, a), b: v().fromBufferAttribute(P, b), c: v().fromBufferAttribute(P, c), n: top[a], i: a }); }
    this.names = names; this.ray = new T.Ray(); this.S = S; this.W = W; this.hit = -1;
  }
  // the skin furthest out along a line that starts inside the body
  out(set, o, d, max = .22, none = .05) { const r = this.ray; r.origin.copy(o); r.direction.copy(d); let best = 0; this.hit = -1; const q = v(); for (const t of set) if (r.intersectTriangle(t.a, t.b, t.c, false, q)) { const l = q.distanceTo(o); if (l < max && l > best) { best = l; this.hit = t.i; } } return best || none; }
  // how the skin at one of its points follows the bones: strips of cloth and leather copy it and bend along
  skin(i) { return i < 0 ? null : [0, 1, 2, 3].map(k => [this.S.getComponent(i, k), this.W.getComponent(i, k)]); }
  of(re) { return this.t.filter(t => re.test(t.n)); }
}
const EDGE = n => { if (LITE) n = Math.ceil(n * .55); const a = [-1, -.93, -.80]; for (let i = 1; i < n; i++) a.push(-.80 + 1.6 * i / n); return [...a, .80, .93, 1]; };
export class Maker {
  constructor(names) { this.names = names; this.p = []; this.s = []; this.b = []; this.w = []; this.i = []; }
  bake(g, sword = false) { bakeShade(g, sword); }
  bone(n) { const i = this.names.indexOf(n); if (i < 0) throw new Error('no bone ' + n); return i; }
  // a sheet of points; pt(u,v,i,j) gives the place. loop joins the sides
  sheet(us, vs, bone, slot, pt, flip = false, W = null) { const o = this.p.length / 3, B = this.bone(bone); vs.forEach((y, j) => us.forEach((x, i) => { const q = pt(x, y, i, j); this.p.push(q.x, q.y, q.z); this.s.push(slot, x, y); this.b.push(B); this.w.push(W && (typeof W === 'function' ? W(i, j) : W)); })); const n = us.length; for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = o + j * n + i, b = a + 1, c = a + n, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } }
  box(bone, slot, c, x, y, z, sx, sy, sz, W = null) { const o = this.p.length / 3, B = this.bone(bone), g = new T.BoxGeometry(sx, sy, sz), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = c.clone().addScaledVector(x, P.getX(i)).addScaledVector(y, P.getY(i)).addScaledVector(z, P.getZ(i)); this.p.push(q.x, q.y, q.z); this.s.push(slot, 0, 0); this.b.push(B); this.w.push(W); } for (const i of g.index.array) this.i.push(o + i); }
  // the same again on the other side of the body
  mirror(from, fromI) { const o = this.p.length / 3 - from, n = this.p.length / 3; for (let i = from; i < n; i++) { this.p.push(-this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); this.s.push(this.s[i * 3], -this.s[i * 3 + 1], this.s[i * 3 + 2]); const other = b => this.names.indexOf(this.names[b].replace(/^L_/, 'R_')); this.b.push(other(this.b[i])); this.w.push(this.w[i] && this.w[i].map(([b, w]) => [other(b), w])); } const m = this.i.length; for (let i = fromI; i < m; i += 3) this.i.push(this.i[i] + o, this.i[i + 2] + o, this.i[i + 1] + o); }
}
// a moulded plate over the body. at(u,v) gives a start inside the body and a direction outward
export function plate(K, set, body, bone, slot, at, o = {}) {
  const { thick = .012, gap = .003, sink = .012, round = .55, nu = 6, nv = 6, relief = null, max = .22, none = .05, loop = false } = o, us = loop ? Array.from({ length: (LITE ? 14 : 24) + 1 }, (_, i) => i / (LITE ? 12 : 24) * 2 - 1).filter(x => x < 1.001) : EDGE(nu), vs = EDGE(nv), R = [], D = [], O = [], H = bone === 'skin' ? [] : null; if (H) bone = 'Spine2';
  for (const y of vs) for (const x of us) { const a = at(x * Math.sqrt(1 - y * y * round * .5), y * Math.sqrt(1 - x * x * round * .5)); O.push(a.o); D.push(a.d); R.push(body.out(set, a.o, a.d, max, none)); H?.push(body.skin(body.hit)); }
  const n = us.length, m = vs.length; for (let k = 0; k < 3; k++) { const C = R.slice(); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= n || y >= m) continue; s += C[y * n + x]; c++; } R[j * n + i] = Math.max(R[j * n + i], s / c); } }
  K.sheet(us, vs, bone, slot, (x, y, i, j) => { const q = j * n + i, e = loop ? Math.abs(y) : Math.max(Math.abs(x), Math.abs(y)), h = e > .99 ? -sink : e > .9 ? thick * .72 : thick * (1 + .35 * (1 - x * x) * (1 - y * y)) + (relief ? relief(x, y) : 0); return O[q].clone().addScaledVector(D[q], R[q] + gap + h); }, false, H && ((i, j) => H[j * n + i]));
}
export const around = (A, B, zero) => { const ax = v().subVectors(B, A), L = ax.length(); ax.divideScalar(L); const z = zero.clone().addScaledVector(ax, -zero.dot(ax)).normalize(), x = v().crossVectors(ax, z); return { A, ax, L, z, x, at: (th, t) => ({ o: A.clone().addScaledVector(ax, t * L), d: z.clone().multiplyScalar(Math.cos(th)).addScaledVector(x, Math.sin(th)) }) }; };
export const cup = (C, dir, up) => { const z = dir.clone().normalize(), y = up.clone().addScaledVector(z, -up.dot(z)).normalize(), x = v().crossVectors(y, z); return (a, b) => ({ o: C, d: z.clone().multiplyScalar(Math.cos(a) * Math.cos(b)).addScaledVector(x, Math.sin(a) * Math.cos(b)).addScaledVector(y, Math.sin(b)) }); };

// ---- the helmets ----
export const lidR = (d, style) => { const A = style === 3 ? [.130, .148, .163] : style === 2 ? [.131, .146, .158] : [.134, .151, .168]; let r = 1 / Math.hypot(d.x / A[0], d.y / A[1], d.z / A[2]); const x = Math.abs(d.x * r); if (style < 2) { r += .019 * ss(.15, .9, -d.z) * ss(.4, -.25, d.y); r += (style ? .004 : .008) * bell(x - .052 - .012 * d.z, .013) * ss(.15, .7, d.y - d.z * .35); r -= .004 * bell(x-.077,.018) * ss(.3,.62,d.y) * ss(.6,-.2,d.z); r += .005 * bell(d.y - .02 + d.z * .30, .07) * ss(.15, .6, x / .134) * ss(.6, -.1, d.z); } else if (style === 3) { r += .009*bell(d.y-.27,.38)*ss(.32,.87,Math.abs(d.x))-.009*ss(.79,1,d.y)+.006*bell(d.y-.57,.16)*ss(.26,.92,-d.z)+.013 * ss(.2, .9, -d.z) * ss(.35, -.2, d.y) + .004 * bell(x - .060, .014) * ss(.2, .7, d.y); } else r += .004 * bell(d.y + .42, .10); return r; };
function helmet(K, style) {
  if (style === 3) return drifterLid(K);
  const O = HC.clone().add(v(0, .012, -.012)), dir = (a, b) => v(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), rng = (a, b, n) => { if (LITE && n > 6) n = Math.max(6, Math.round(n * .6)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); }, on = (a, b, h) => { const d = dir(a, b); return O.clone().addScaledVector(d, lidR(d, style) + h); };
  const low = a => { const f = Math.cos(a); return style === 2 ? -.62 + .10 * f : -.86 + .10 * f; };
  K.sheet(rng(-Math.PI, Math.PI, 44), rng(0, 1, 24), 'Head', M.lid, (a, y) => on(a, lerp(low(a), Math.PI / 2, y), 0));
  K.sheet(rng(-Math.PI, Math.PI, 40), rng(0, 1, 3), 'Head', M.rubber, (a, y) => on(a, low(a), [0, .005, .004, -.02][Math.round(y * 3)]).add(v(0, [.012, .006, -.006, -.004][Math.round(y * 3)], 0)));
  const loop = (n, f) => K.sheet(rng(0, 2 * Math.PI, n), rng(0, 2 * Math.PI, 6), 'Head', M.frame, f), wrap = (x, y, r) => { const a = x / .118; return HC.clone().add(v(Math.sin(a) * .118, y, .034 + Math.cos(a) * (.118 + r))); };
  if (style !== 1) {
    // goggles: a soft frame, a mirrored lens and the strap round the back
    const W = .094, H = .041, sq = (t, k) => { const c = Math.cos(t), s = Math.sin(t), e = .62; return [Math.sign(c) * Math.abs(c) ** e * W * k, Math.sign(s) * Math.abs(s) ** e * H * k + (Math.abs(c) < .5 && s < 0 ? .012 * bell(c, .28) : 0) + .004]; };
    loop(44, (t, q) => { const [x, y] = sq(t, 1 + .16 * Math.cos(q)); return wrap(x, y, -.004 + .015 * Math.sin(q)); });
    K.sheet(rng(-1, 1, 12), rng(-1, 1, 6), 'Head', M.lens, (x, y) => { const t = Math.atan2(y, x), k = Math.max(Math.abs(x), Math.abs(y)), [X, Y] = sq(t, k * .97); return wrap(X, Y, .003 + .010 * (1 - k * k)); });
    K.sheet(rng(.86, 2 * Math.PI - .86, 36), rng(-1, 1, 4), 'Head', M.strap, (a, y) => on(a, .015 + y * .125 + .05 * Math.cos(a), Math.abs(y) > .99 ? -.004 : .0045));
  }
  // A soft liner closes the gap where the shell meets the neck.
  K.sheet(rng(-Math.PI,Math.PI,20),[0,.34,.7,1],'Head',M.rubber,(a,t)=>{
    const r=.067+.037*t;
    return HC.clone().add(v(Math.sin(a)*r,-.163+.121*t,Math.cos(a)*r*1.12-.019));
  });
  // The lower foam seal and breath guard sit behind the bar and lens.
  if (style < 2) {
    K.sheet(rng(-1.23,1.23,18),rng(0,1,4),'Head',M.rubber,(a,u)=>{
      const f=Math.cos(a);
      return HC.clone().add(v(.108*Math.sin(a),-.111+u*(.083+.015*bell(a,.30)),.016+f*(.142-.034*u)));
    });
    for(const side of [-1,1]){
      K.sheet(rng(-1,1,5),rng(0,1,4),'Head',M.dark,(x,y)=>
        on(side*(2.65+.13*x+.13*y),.24+y*.32,.002+.003*(1.-x*x)*y));
    }
  }
  if (style < 2) {
    // the chin bar, swept forward
    const mx = style === 0; K.sheet(rng(-1, 1, 30), rng(-1, 1, 14), 'Head', M.chin, (u, w) => { const a = u * 1.46, c = Math.cos(a), b = w * Math.PI, e = .7, cs = Math.sign(Math.cos(b)) * Math.abs(Math.cos(b)) ** e, sn = Math.sign(Math.sin(b)) * Math.abs(Math.sin(b)) ** e; const F = mx ? .181 + .017 * bell(a, .42) : .166 + .006 * bell(a, .5), P = v(.129 * Math.sin(a), (mx ? -.077 : -.076) - .010 * c, .004 + F * Math.max(0, c) ** .82), n = v(Math.sin(a) * .9, 0, Math.cos(a)).normalize(); return HC.clone().add(P).addScaledVector(n, cs * (.015 + (mx ? .006 * bell(a, .4) : 0))).add(v(0, sn * (.034 + .010 * (1 - c) + (mx ? .004 * bell(a, .3) : .006)), 0)); }, true);
  }
  if (style === 0) {
    // the long peak with its two side arms, and the vents on the crown
    const top = (u, w) => { const z = lerp(.078, .271, w), W = lerp(.112, .080, ss(0, .75, w)) * (1 - .16 * ss(.7, 1, w)), x = u * W, y = .118 + .062 * w - .030 * w * w - x * x * (4.2 - 1.2 * w) + .006 * bell(Math.abs(u) - .45, .12) * ss(0, .2, w) - .020 * ss(.72, 1, Math.abs(u)) * (1 - w); return HC.clone().add(v(x, y, z)); };
    const u1 = rng(-1, 1, 16), w1 = rng(0, 1, 9); K.sheet(u1, w1, 'Head', M.peak, (u, w) => top(u, w), true); K.sheet(u1, w1, 'Head', M.dark, (u, w) => top(u * .985, w * .99).add(v(0, -.006, 0)));
    for (const k of [-1, 1]) K.sheet(rng(0, 1, 6), rng(-1, 1, 3), 'Head', M.peak, (u, w) => { const a = v(k * .112, .088, .082), b = v(k * .139, .046, .012), q = a.lerp(b, u); return HC.clone().add(q).add(v(k * (.004 + .004 * (1 - w * w)), w * lerp(.018, .011, u), w * .006)); }, k > 0);
    for(const k of [-1,1]){
      const screw=(t,r,z)=>HC.clone().add(v(k*(.145+z),.046+r*Math.sin(t),.012+r*Math.cos(t)));
      K.sheet(rng(0,Math.PI*2,10),[0,1,2,3],'Head',M.metal,(t,j)=>
        screw(t,[.010,.009,.004,.003][j],[0,.004,.004,.001][j]),k<0);
      K.sheet(rng(0,Math.PI*2,6),[0,1],'Head',M.rubber,(t,j)=>screw(t,j*.0037,.002));
    }
  }
  if (style === 1) {
    // a one-piece tinted shield and a small fin at the back
    K.sheet(rng(-1.02, 1.02, 20), rng(-1, 1, 8), 'Head', M.visor, (a, y) => on(a, .015 + y * .37 * Math.sqrt(1 - .42 * (a / 1.02) ** 4), .004));
    for (const k of [-1, 1]) K.box('Head', M.dark, on(k * 1.10, .02, .004), v(1, 0, 0), v(0, 1, 0), v(0, 0, 1), .012, .030, .030);
    K.sheet(rng(-1, 1, 12), rng(0, 1, 4), 'Head', M.chin, (u, w) => HC.clone().add(v(u * .098, .088 - u * u * .028 + .030 * w, -.125 - .062 * w + u * u * .045)));
  }
  if (style === 2) {
    // short peak, and a cloth over nose and mouth
    K.sheet(rng(-1, 1, 14), rng(0, 1, 5), 'Head', M.peak, (u, w) => { const x = u * lerp(.108, .088, w); return HC.clone().add(v(x, .080 - x * x * 3.4 + .004 * w, .112 + .072 * w - x * x * 3)); }, true);
    K.sheet(rng(-1.25, 1.25, 20), rng(0, 1, 9), 'Head', M.cloth, (a, w) => { const y = lerp(-.030, -.150, w), r = lerp(.112, .070, w * w), f = .020 * bell(a, .30) * bell(w - .18, .30); return HC.clone().add(v(Math.sin(a) * r * .88, y - .02 * bell(a, .5) * w, -.004 + Math.cos(a) * (r + .018 + f))); }, true);
  }
}

// ---- hands and feet, always worn ----
function glovesBoots(K, body, S) {
  const s0 = K.p.length / 3, i0 = K.i.length, arm = body.of(/^L_(UpperArm|Forearm|Hand|Finger)/), hand = body.of(/^L_(Hand|Finger)/), leg = body.of(/^L_(Thigh|Calf|Foot|Toe)/), calf = body.of(/^L_(Calf|Foot)/), foot = body.of(/^L_(Foot|Toe|Calf)/);
  const { elbow, wrist, fing, back, knee, ankle } = S, F = around(elbow, wrist, back), H = around(wrist, fing, back), C = around(knee, ankle, v(0, 0, 1));
  const ring = (set, A, bone, slot, t0, t1, thick, o = {}) => plate(K, set, body, bone, slot, (u, y) => A.at(u * Math.PI, lerp(t0, t1, .5 + y / 2)), { thick, round: 0, loop: true, nv: 1, max: .10, ...o });
  // Gauntlet tapers into the palm. Individual padded knuckles leave the
  // original articulated fingers free to curl around the bars.
  ring(arm,F,'L_Forearm',M.glove,.867,1.035,.005,{nv:3,relief:(x,y)=>.002*Math.cos(y*6+x*3)});
  ring(arm,F,'L_Forearm',M.dark,.91,.967,.008);
  plate(K,hand,body,'L_Hand',M.glove,(u,y)=>H.at(u*1.02,.47+y*.39),
    {thick:.003,max:.065,none:.018,nu:5,nv:4,round:.54,sink:.004,
     relief:(x,y)=>.0024*Math.cos(11*x+1.4*y)*(1-y*y)});
  for(let j=0;j<4;j++){
    const t=(j-1.5)*.45;
    plate(K,hand,body,'L_Hand',M.dark,(u,y)=>H.at(t+u*.19,.905-.084*t*t+y*.145),
      {thick:.004,max:.064,none:.017,nu:2,nv:2,round:.82,sink:.003});
  }
  // One fitted, gathered shaft with a raised tongue and rolled top.
  const seg=LITE?14:22,angles=Array.from({length:seg+1},(_,i)=>2*i/seg-1);
  const rows=[.282,.298,.32,.372,.416,.49,.548,.602,.648,.712,.753,.807,.86,.902,.954,1.01];
  const shaft=(u,t,extra=0)=>{
    const a=u*Math.PI,th=t+.012*Math.sin(3*a+12*t);
    const {o,d}=C.at(a,th);
    const r=body.out(calf,o,d,.115,.053);
    const crease=.007*Math.cos(67*t+2*Math.cos(a)+.6*Math.sin(3*a))*ss(.51,.85,t);
    const cuff=.007*bell(t-.31,.028);
    return o.addScaledVector(d,r+.007+crease+cuff+extra);
  };
  K.sheet(angles,rows,'L_Calf',M.boot,(u,t)=>shaft(u,t));
  K.sheet([-.32,-.29,-.14,0,.14,.29,.32],rows,'L_Calf',M.boot,
    (u,t)=>shaft(u,t,.006*(1-Math.abs(u))-.009*ss(.28,.32,Math.abs(u))));
  ring(calf,C,'L_Calf',M.rubber,.275,.327,.014);
  for(const t of [.405,.66,.852]){
    const band=u=>t+.034*Math.sin(u*Math.PI+.42);
    K.sheet(angles,[-1,-.8,.8,1],'L_Calf',M.leather,(u,y)=>shaft(u,band(u)+.036*y,Math.abs(y)>.9?.001:.011));
    const u=.48,a=C.at(u*Math.PI,band(u)),z=v().crossVectors(a.d,C.ax).normalize();
    const centre=shaft(u,band(u),.015);
    for(const sign of [-1,1]){
      K.box('L_Calf',M.steel,centre.clone().addScaledVector(z,.022*sign),a.d,C.ax,z,.006,.035,.005);
      K.box('L_Calf',M.steel,centre.clone().addScaledVector(C.ax,.016*sign),a.d,C.ax,z,.006,.005,.046);
    }
    K.box('L_Calf',M.steel,centre,a.d,C.ax,z,.009,.004,.036);
  }
  const fd = v(.052, 0, .288).normalize(), sd = v(fd.z, 0, -fd.x), mid = v(.134, .040, .055), oval = (t, k, y) => { const c = Math.cos(t), s = Math.sin(t), l = c > 0 ? .162 : .146, w = lerp(.044, .054, ss(-.6, .5, c)) * (1 - .10 * ss(.8, 1, c)); return v(mid.x, y, mid.z).addScaledVector(fd, Math.sign(c) * Math.abs(c) ** .74 * l * k).addScaledVector(sd, Math.sign(s) * Math.abs(s) ** .74 * w * k); };
  const T0 = Array.from({ length: 29 }, (_, i) => i / 28 * 2 * Math.PI), lv = [[0,0],[.95,0],[1.05,.006],[1.05,.021],[1.02,.027],[.8,.028]]; K.sheet(T0, [0, 1, 2, 3, 4, 5], 'L_Foot', M.rubber, (t, j) => oval(t, lv[j][0], lv[j][1] + .006 * ss(.5, 1, Math.cos(t)) * (j < 3 ? 1 : 0)));
  // Welt, swept toe box, flex grooves over the instep and a separate heel.
  K.sheet(T0,[-1,-.65,.62,1],'L_Foot',M.boot,(t,y)=>oval(t,1.043+.022*(1-y*y),.026+.005*y));
  const profile=[[-.151,.028,.029],[-.136,.049,.105],[-.096,.054,.133],[-.045,.061,.149],
    [.003,.061,.142],[.027,.058,.122],[.045,.059,.128],[.061,.058,.103],[.073,.061,.108],
    [.09,.06,.089],[.112,.058,.086],[.143,.05,.077],[.161,.034,.062],[.166,.009,.039]];
  K.sheet(angles,profile.map((_,i)=>i),'L_Foot',M.boot,(u,j)=>{
    const [l,w,h]=profile[j],q=u*Math.PI*.5;
    return v(mid.x,.022+(h-.022)*Math.pow(Math.max(0,Math.cos(q)),.68),mid.z)
      .addScaledVector(fd,l).addScaledVector(sd,w*Math.sin(q));
  });
  K.sheet(angles,[-1,-.8,.6,1],'L_Foot',M.rubber,(u,y)=>{
    const q=u*1.84+Math.PI;
    return v(.116,.065+.043*y,-.033).addScaledVector(sd,.054*Math.sin(q))
      .addScaledVector(fd,(.061+.004*(1-y*y))*Math.cos(q));
  });
  for(const l of [-.118,-.084,.026,.061,.096,.13]){
    K.box('L_Foot',M.rubber,mid.clone().addScaledVector(fd,l).setY(.005),sd,v(0,1,0),fd,
      l<0?.088:.098,.01,.021);
  }
  K.mirror(s0, i0);
}
// ---- the armour ----
function armour(K, body, S, kind) {
  if (kind === 3) return drifterRig(K, body, S); const full = kind === 0;
  const torso = body.of(/^(Pelvis|Spine|Neck|[LR]_Clavicle)/), up = (th, y) => ({ o: v(0, y, 0), d: v(Math.sin(th), 0, Math.cos(th)) }), P = Math.PI;
  if (full) {
    plate(K, torso, body, 'Spine2', M.plate, (u, y) => up(P - u * lerp(.60, .92, ss(-1, .5, y)), 1.295 + y * .15 - .020 * u * u * y), { thick: .013, nu: 10, nv: 10, relief: (x, y) => .010 * bell(x, .13) * (.6 + .4 * Math.cos(y * 16)) - .006 * bell(Math.abs(x) - .40, .06) * ss(.8, .5, Math.abs(y)) });
    plate(K, torso, body, 'Spine1', M.dark, (u, y) => up(P - u * .52, 1.110 + y * .038), { thick: .013, nu: 5, nv: 2 }); plate(K, torso, body, 'Spine', M.dark, (u, y) => up(P - u * .44, 1.030 + y * .034), { thick: .012, nu: 5, nv: 2 });
    plate(K, torso, body, 'Spine2', M.plate, (u, y) => up(u * lerp(.62, .84, ss(-1, .6, y)), 1.315 + y * .115 - .022 * (1 - Math.abs(u)) * ss(0, 1, y)), { thick: .015, nu: 10, nv: 8, relief: (x, y) => -.009 * bell(x, .05) + .005 * bell(Math.abs(x) - .46, .26) * (1 - y * y) });
    for (const [b, y0, w] of [['Spine1', 1.158, .52], ['Spine1', 1.092, .46]]) plate(K, torso, body, b, M.dark, (u, y) => up(u * w, y0 + y * .028), { thick: .012, nu: 6, nv: 2, relief: x => -.007 * bell(x, .07) });
    // the brace that catches the helmet
    const rg = Array.from({ length: 33 }, (_, i) => i / 32 * 2 * P), tb = Array.from({ length: 9 }, (_, i) => i / 8 * 2 * P); K.sheet(rg, tb, 'Spine2', M.rubber, (a, q) => { const n = v(Math.sin(a), 0, Math.cos(a)), w = .017 + .010 * ss(.3, 1, -Math.cos(a)); return v(0, 1.520 - .020 * Math.cos(a), -.012).add(v(n.x * .112, 0, n.z * .110)).addScaledVector(n, Math.cos(q) * w).add(v(0, Math.sin(q) * .013, 0)); }, true);
    K.sheet(rg, [-1, 0, 1], 'Spine2', M.trim, (a, q) => { const n = v(Math.sin(a), 0, Math.cos(a)); return v(0, 1.5335 - .020 * Math.cos(a) + .002 * (1 - q * q), -.012).add(v(n.x * (.114 + q * .008), 0, n.z * (.112 + q * .008))); });
    plate(K, torso, body, 'Spine2', M.dark, (u, y) => up(P - u * .16, 1.455 + y * .055), { thick: .020, nu: 2, nv: 3 });
  }
  const s0 = K.p.length / 3, i0 = K.i.length, { sh, elbow, wrist, back, knee, hip, ankle } = S, sho = body.of(/^(L_Clavicle|L_UpperArm|Spine2)/), arm = body.of(/^L_(UpperArm|Forearm|Hand)/), leg = body.of(/^L_(Thigh|Calf)/), outd = v(.69, .72, 0).normalize();
  if (full) { const c = cup(sh.clone().add(v(-.004, -.004, 0)), v(.80, .60, .02), v(-.6, .8, 0)); plate(K, sho, body, 'L_UpperArm', M.plate, (u, y) => c(u * 1.12, y * .94 - .18), { thick: .010, max: .13, none: .07, nu: 7, nv: 7, relief: (x, y) => .003 * bell(y + .15, .18) }); const U = around(sh, elbow, outd); plate(K, arm, body, 'L_UpperArm', M.dark, (u, y) => U.at(u * 1.05, .47 - y * .13), { thick: .012, max: .10, nu: 5, nv: 3 }); }
  const e = cup(elbow, back.clone().multiplyScalar(.9).add(outd.clone().multiplyScalar(.55)), v().subVectors(sh, elbow)); plate(K, arm, body, 'L_Forearm', M.plate, (u, y) => e(u * .92, y * .62 - .22), { thick: .013, max: .072, none: .052, nu: 5, nv: 5, relief: (x, y) => .005 * bell(Math.hypot(x, y), .4) });
  const A = around(elbow, wrist, back.clone().multiplyScalar(.7).add(outd.clone().multiplyScalar(.7))); plate(K, arm, body, 'L_Forearm', M.plate, (u, y) => A.at(u * .92, .52 - y * .30), { thick: .011, max: .09, nu: 5, nv: 6, relief: x => .005 * bell(x, .18) });
  const k = cup(knee.clone().add(v(0, .008, 0)), v(.05, .02, 1), v(0, 1, 0)); plate(K, leg, body, 'L_Calf', M.plate, (u, y) => k(u * .98, y * .80), { thick: .016, max: .13, none: .075, nu: 7, nv: 6, relief: (x, y) => .007 * bell(Math.hypot(x, y), .45) });
  const Th = around(hip, knee, v(.10, 0, 1)); plate(K, leg, body, 'L_Thigh', M.dark, (u, y) => Th.at(u * .82, .76 - y * .085), { thick: .012, max: .14, nu: 6, nv: 3 }); const Sh = around(knee, ankle, v(0, 0, 1)); plate(K, leg, body, 'L_Calf', M.dark, (u, y) => Sh.at(u * .84, .245 - y * .075), { thick: .012, max: .12, nu: 6, nv: 3 });
  K.mirror(s0, i0);
  // the belt
  plate(K, body.of(/^(Pelvis|Spine$|Spine1|[LR]_Thigh)/), body, 'Pelvis', M.dark, (u, y) => up(u * P, .985 + y * .021), { thick: .008, round: 0, loop: true, nv: 1 }); { const a = up(0, .985), r = body.out(torso, a.o, a.d); K.box('Pelvis', M.metal, a.o.clone().addScaledVector(a.d, r + .014), v(1, 0, 0), v(0, 1, 0), v(0, 0, 1), .052, .034, .010); }
}
export class Gear {
  // body: the rider's own mesh. rest: where each joint is when standing still
  constructor(body, rest, mat) {
    // The suit already has its own colour and cloth patch. Extend only
    // this material, leaving the shared world lighting unchanged.
    const suit = body.material, compile = suit.onBeforeCompile;
    suit.onBeforeCompile = function(shader, renderer) {
      compile.call(this, shader, renderer);
      shader.vertexShader = 'attribute float aAO; varying float vSuitAO;\n' +
        shader.vertexShader.replace('vP0=aP0;', 'vP0=aP0; vSuitAO=aAO;');
      shader.fragmentShader = 'varying float vSuitAO;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight*=.24+.76*vSuitAO;\n#include <opaque_fragment>');
    };
    this.body = new Body(body); const m = this.m = new T.SkinnedMesh(new T.BufferGeometry(), mat); m.name = 'gear'; m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale); body.parent.add(m); m.bind(body.skeleton, body.bindMatrix); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.kept = {};
    const j = n => rest['L_' + n].clone(), w = j('Hand'), f = j('Finger2'), hd = v().subVectors(f, w).normalize(), kn = v().subVectors(rest.L_Finger4, rest.L_Finger1).normalize(); this.S = { sh: j('UpperArm'), elbow: j('Forearm'), wrist: w, fing: f, back: v().crossVectors(kn, hd).normalize(), knee: j('Calf'), ankle: j('Foot'), hip: j('Thigh') };
    this.spine = body.skeleton.bones.find(b => b.name === 'Spine2'); this.spine.updateWorldMatrix(true, false); this.home = this.spine.matrixWorld.clone().invert();
  }
  // Temporary story costume. Split the plates by their attachment bones.
  dressDream(r,k){
    this.wake=k;this.showBow();
    const m=this.m,blade=this.sword,cape=r.cape;
    let d=this.dream;
    if(k>=1){
      if(!d)return;
      r.skin.material=d.skin;m.material=d.gear;m.visible=true;m.castShadow=d.shadow;
      if(blade){blade.material=d.sword;blade.visible=this.armed;}
      cape.cut=d.cut;cape.k=1;cape.g.setDrawRange(0,Infinity);cape.last=null;
      m.geometry.dispose();m.geometry=d.original;
      for(const mesh of [d.fire,...d.feet]){
        mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();mesh.dispose?.();
      }
      for(const mat of d.variants)mat.dispose();

      this.dream=null;return;
    }
    if(!d){
      const wake={value:0},skin=r.skin.material,gear=m.material,sword=blade?.material;
      const variants=[dreamFinish(skin,wake,'cotton'),dreamFinish(gear,wake,'shell')];
      if(blade)variants.push(dreamFinish(sword,wake,'blade'));
      r.skin.material=variants[0];m.material=variants[1];if(blade)blade.material=variants[2];
      const original=m.geometry,g=m.geometry=original.clone(),I=g.attributes.skinIndex,arrival=new Float32Array(I.count*4);
      // Indexed islands travel as rigid plates. Keep every shared vertex together.
      const parent=new Int32Array(I.count);
      for(let i=0;i<I.count;i++)parent[i]=i;
      const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
      const ids=g.index.array;
      for(let i=0;i<ids.length;i+=3){
        const a=find(ids[i]);parent[find(ids[i+1])]=a;parent[find(ids[i+2])]=a;
      }
      for(let i=0;i<I.count;i++){
        const j=find(i),bone=this.body.names[I.getX(j)],side=bone[0]==='L'?-1:1;
        const time=bone==='Head'?.97:/Foot/.test(bone)?.17:/Thigh|Calf/.test(bone)?.285:
          /Clavicle|UpperArm/.test(bone)?.51:/Forearm|Hand/.test(bone)?.627:.398;
        const a=j*2.39996;
        arrival.set([time+.024*Math.sin(a),side*.85+Math.cos(a)*.76,time<.3?-1:time>.9?1:.6*Math.cos(a),1.4*Math.sin(a)],4*i);
      }
      g.setAttribute('aArrival',new T.BufferAttribute(arrival,4));
      const dummy=new T.Object3D(),u=v(0,1,0),p=v();
      const feet=[];
      for(const side of ['L','R']){
        const sign=side==='L'?1:-1,name=side+'_Foot';
        const toes=new T.InstancedMesh(new T.SphereGeometry(1,8,5),patch(new T.MeshLambertMaterial({color:0xd59771}),{key:'toes',mask:true}),5);
        for(let i=0;i<5;i++){
          dummy.position.set(sign*(.132+.02*i),.022,.205+.009*Math.sin(i)-.004*i);
          dummy.position.sub(r.rp[name]).multiplyScalar(100);
          dummy.scale.set(1.51-.129*i,1.77-.14*i,3.12-.22*i);
          dummy.rotation.set(0,sign*.19,0);dummy.updateMatrix();toes.setMatrixAt(i,dummy.matrix);
        }
        toes.quaternion.copy(r.rq[name]).invert();toes.frustumCulled=false;
        r.B[name].add(toes);feet.push(toes);
      }
      const fire=new T.InstancedMesh(new T.OctahedronGeometry(1),patch(new T.MeshBasicMaterial({color:0xffdfa1}),{key:'gifts',mask:true,light:'outgoingLight*=3.2;'}),112);
      fire.frustumCulled=false;fire.instanceMatrix.setUsage(T.DynamicDrawUsage);cape.m.parent.add(fire);
      d=this.dream={feet,original,wake,skin,gear,sword,variants,fire,p,u,dummy,cut:cape.cut,shadow:m.castShadow};
    }
    d.wake.value=k;m.visible=k>.001;m.castShadow=k>.99;
    if(blade)blade.visible=this.armed&&k>.66;

    for(const foot of d.feet)foot.visible=k<.158;

    const sweep=ss(.58,.79,k);
    cape.cut=sweep>.01?d.cut:3;cape.k=sweep;
    cape.g.setDrawRange(0,6*Math.floor(cape.g.index.count*sweep/6));
    if(!sweep){cape.m.visible=false;for(const pin of cape.pins)pin.visible=false;}
    const {fire,p,u,dummy}=d;
    fire.count=0;
    for(let i=0;i<112;i++){
      const band=i%8,f=1-(giftTimes[band]+.034*Math.sin(5*i)-k)/.154;
      if(!k||f<=0||f>=1)continue;
      const target=r.wp[giftBones[band+8*(i%3===0?1:0)]]||r.wp.Pelvis;
      if(!target)continue;
      const a=i*2.4+f*1.27,radius=4.5*(1-f)**2;
      p.set(Math.cos(a),Math.sin(i*19)*1.16,Math.sin(a)).normalize();
      dummy.position.copy(target).addScaledVector(p,radius);
      dummy.quaternion.setFromUnitVectors(u,p);dummy.scale.set(.019,.035+.36*Math.sin(f*Math.PI),.019);
      dummy.updateMatrix();fire.setMatrixAt(fire.count++,dummy.matrix);
    }
    fire.visible=fire.count>0;if(fire.visible)fire.instanceMatrix.needsUpdate=true;
  }
  // the body has its new build: everything made from here on follows it
  fit(build) { this.build = build; this.spine.updateWorldMatrix(true, false); this.home.copy(this.spine.matrixWorld).invert();
    this.backBow=slungBow(build);
    this.backBow.matrix.copy(this.home);
    this.spine.add(this.backBow);
  }
  showBow(){
    this.backBow.visible=!this.packed&&!this.aiming&&!this.firstPerson&&(this.wake??1)>.78;
  }
  wear(style, arm) {
    const id = style + '/' + arm; if (this.id === id) return; this.id = id; if (!this.kept[id]) {
      const K = new Maker(this.body.names), part = (k, f) => { const q = this.kept[k] ||= (() => { const m = new Maker(this.body.names); f(m); return m; })(), o = K.p.length / 3; for (const x of q.p) K.p.push(x); for (const x of q.s) K.s.push(x); for (const x of q.b) K.b.push(x); for (const x of q.w) K.w.push(x); for (const x of q.i) K.i.push(x + o); };
      if(style!==4)part('h' + style, m => helmet(m, style)); part('g', m => glovesBoots(m, this.body, this.S)); if (arm !== 2) part('a' + arm, m => armour(m, this.body, this.S, arm));
      const n = K.p.length / 3, g = new T.BufferGeometry(), I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const w = K.w[i]; if (w) w.forEach(([b, x], k) => { I[i * 4 + k] = b; W[i * 4 + k] = x; }); else { I[i * 4] = K.b[i]; W[i * 4] = 1; } }
      g.setAttribute('position', new T.Float32BufferAttribute(K.p, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(K.s, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4)); g.setIndex(K.i); g.computeVertexNormals(); this.weld(g); K.bake(g); this.build.shape(g, this.body.names); this.kept[id] = g;
    } this.m.geometry = this.kept[id]; this.arm(arm === 3);
  }
  // the sword is a stiff thing of its own, fixed to the upper back
  arm(on) {
    this.armed = on; if (on && !this.sword) { const { K, tip, hilt } = drifterSword(this.body, this.body.names), g = new T.BufferGeometry(), n = K.p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(K.p, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(K.s, 3)); g.setIndex(K.i); g.computeVertexNormals(); this.weld(g); K.bake(g, true); this.build.shape(g, null, 'Spine2');
      const s = this.sword = new T.Mesh(g, this.m.material); s.name = 'sword'; s.castShadow = s.receiveShadow = true; s.frustumCulled = false; s.userData.noGhost = true; s.matrixAutoUpdate = false; s.matrix.copy(this.home); this.spine.add(s); s.matrixWorldNeedsUpdate = true; this.ends = [tip, hilt].map(p => this.build.to('Spine2', p)); }
    if (this.sword) this.sword.visible = on;
  }
  // closed loops start and end on the same points: give both the same normal, so no seam shows
  weld(g) { const P = g.attributes.position, N = g.attributes.normal, S = g.attributes.aS, at = new Map(); for (let i = 0; i < P.count; i++) { const k = S.getX(i) + ':' + [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x * 5e3)).join(); (at.get(k) || at.set(k, []).get(k)).push(i); } const n = v(), q = v(); for (const L of at.values()) { if (L.length < 2) continue; n.set(0, 0, 0); for (const i of L) n.add(q.fromBufferAttribute(N, i)); if (n.lengthSq() < 1e-6) continue; n.normalize(); for (const i of L) N.setXYZ(i, n.x, n.y, n.z); } }
}

// ---- how it all looks ----
// the jersey's drawing, shared by the cloth and by the plates that lie on it
export const JERSEY = `
float digits(vec2 q){ return uNumOn>.5&&abs(q.x)<.5&&abs(q.y)<.5?texture2D(uNumT,q+.5).r:0.; }
// worn black leather and heavy trousers: scuffed on the high spots, a zip down the front, seams, dust below the knee
vec3 leather(vec3 p,float arm,float al){
  float ax=abs(p.x);
  vec3 b=mix(uR1,vec3(.022,.037,.077),.46);
  if(arm<.5&&p.y>.99){
    float flap=abs(ax-.059+.018*(p.y-1.21));
    if(p.z>0.){
      if(abs(ax-.127+.11*(p.y-1.22))<.004)b=uR2; b*=.65+.35*smoothstep(.055,.063,ax);
      b*=1.-.46*(1.-smoothstep(.001,.004,flap));
      float zip=(1.-smoothstep(.001,.0038,ax))*(.32+.26*smoothstep(.17,.46,fract(p.y*174.)));
      b=mix(b,vec3(.24,.194,.137),zip);
    }
  }else if(arm<.5)b=mix(uR1,vec3(.051,.049,.073),.51);
  else if(al>.53)b=uR5*.76;
  return b;
}
vec3 jersey(vec3 p,float arm,float al){
  if(uPat>8.5) return leather(p,arm,al);
  float ax=abs(p.x),ch=p.y-ax*.75,q=0.; vec3 k1=vec3(.035,.03,.07),wh=vec3(.90),s=uR1,w2=uR2;
  if(uPat<.5){ s=mix(s,wh,step(1.24,ch)*step(ch,1.285)); s=mix(s,uR3,step(1.285,ch)*step(ch,1.36)); if(arm>.5){ s=uR1; s=mix(s,wh,step(.20,al)*step(al,.225)); s=mix(s,uR2,step(.225,al)*step(al,.36)); } }
  else if(uPat<5.5){
    if(uPat<1.5) q=step(.5,fract((arm>.5?al:p.y)*8.5));
    else if(uPat<2.5) q=abs(step(.5,fract(p.x*7.5+.25))-step(.5,fract(p.y*7.5)));
    else if(uPat<3.5){ float rw=floor(p.y*11.); q=step(length(fract(vec2(p.x*11.+.5*mod(rw,2.),p.y*11.))-.5),.31); }
    else if(uPat<4.5){ float z=(abs(fract(p.y*3.1+.1)-.5)*2.-.5)*.15; q=arm>.5?step(.5,fract(al*5.)):step(abs(p.x-z),.042); }
    else { q=arm>.5?step(abs(p.y-1.43+al*.55),.020):max(step(ax,.020),step(.030,ax)*step(ax,.145)*step(.52,fract((p.y-ax*.35)*15.))*step(1.07,p.y)); w2=wh; }
    s=mix(uR1,w2,q); }
  else if(uPat<6.5){ vec2 w=vec2(p.x+p.z*.7,p.y+p.z*.3); float n=texture2D(uNoise,w*1.15).r*.65+texture2D(uNoise,w*3.4).g*.35,m=texture2D(uNoise,w*1.3+.43).r*.7+texture2D(uNoise,w*3.9+.2).g*.3; s=mix(uR1,uR1*.38,step(.52,n)); s=mix(s,uR2*.62,step(.56,m)); s=mix(s,k1,step(.64,n)); }
  else if(uPat<7.5){ float f=arm>.5?1.-al/.55:(p.y-1.)/.5; f+=.10*(texture2D(uNoise,p.xy*9.).a-.5); s=mix(uR2,uR1,smoothstep(.10,.85,f)); }
  else { float f=(arm>.5?.56-al:p.y-1.02)*2.1,n=texture2D(uNoise,vec2(p.x*2.6+p.z*2.,p.y*.55)).g; float y=f-n*.95+.25; s=mix(uR3,uR2,smoothstep(.0,.03,y)); s=mix(s,uR1,smoothstep(.16,.19,y)); s=mix(s,wh,step(y,-.12)); }
  if(arm<.5&&uNumOn>.5&&p.z<0.){ vec2 m=vec2(-p.x,p.y-1.285)/vec2(.225,.158); float d=digits(m),o=0.; for(int i=0;i<8;i++){ float g=float(i)*.7854; o=max(o,digits(m+vec2(cos(g)*.05,sin(g)*.065))); } s=mix(s,vec3(.02,.015,.05),smoothstep(.35,.65,o)); s=mix(s,wh,smoothstep(.35,.65,d)); }
  return s; }

`;
export const GEAR = {
  vhead: 'attribute float aAO; varying float vGearAO; attribute vec3 aS,aP0; varying vec3 vP0,vS; varying float vHeld;', begin: 'vec3 transformed=position; vP0=aP0; vS=aS; vGearAO=aAO;\n#ifdef USE_SKINNING\nvHeld=0.;\n#else\nvHeld=1.;\n#endif\n',
  fhead: 'varying float vGearAO,vHeld; varying vec3 vP0,vS; float gR=.35,gM=0.,gG=1.,gE=0.;' + JERSEY,
  color: `
  if(uMe>.5&&vHeld<.5&&(length((vP0-vec3(0.,1.66,.02))*vec3(1.,.9,1.))<.26||(vP0.y>(uMe>1.5?-1.:1.02)&&abs(vP0.x)<(uMe>1.5?.30:.42)))) discard;
  float sl=floor(vS.x+.5); vec2 q=vS.yz; vec3 p=vP0,h=p-vec3(0.,1.668,.028),k1=vec3(.028,.027,.040),wh=vec3(.88),c=k1; float a=abs(h.x),e=max(abs(q.x),abs(q.y));
  if(sl>23.5){
    float ridge=step(.82,abs(q.x))*step(abs(q.x),1.);
    c=mix(vec3(.016,.026,.064),uR1,.30);gG=.45;gM=.5;
    if(sl==25.){c=mix(vec3(.56,.59,.69),uR3,.41);gG=.73;}
    if(sl==26.){c=vec3(1.,.49,.064);gG=.94;}
    c+=vec3(.17,.21,.26)*ridge;
    if(sl==27.){ c=.25*uR7;gE=2.65;gM=0.;gG=.08; }
    if(sl==28.){ c=vec3(.006,.009,.016)+uR7*.028;gM=.47;gG=.26;gR=.105; }
  }else if(sl>17.5){                                                      /* leather, cloth, iron: the Drifter's things */
    float n=.55,g=.43,f=.55;
    if(sl<18.5){c=mix(vec3(.195,.072,.038),uR6,.32)*mix(1.,.51,step(.84,abs(q.y)));gG=.19;}
    else if(sl<19.5){c=uR8*.44;gG=0.;}
    else if(sl<20.5){ c=mix(vec3(.36,.35,.34),vec3(.16,.15,.15),smoothstep(.35,.75,n)); c=mix(c,vec3(.27,.12,.05),smoothstep(.58,.80,g)*.6); gR=.40; gM=.75; gG=.7; }
    else if(sl<21.5){ c=vec3(.40,.35,.28)*(.55+.65*n); c*=.80+.20*step(.4,fract((p.y+p.x*.6)*160.)); c=mix(c,vec3(.12,.09,.07),smoothstep(.5,.8,g)*.6); gR=.95; gG=0.; }
    else if(sl<22.5){ vec2 w=vec2(q.x*.64,q.y*8.); float d=step(.34,abs(fract(w.x+w.y)-.5))+step(.34,abs(fract(w.x-w.y)-.5)); c=mix(vec3(.085,.07,.065),vec3(.012),min(1.,d)); gR=.7; gG=.15; }
    else { bool lid=length(h)<.24; float line=step(abs(q.x),.16); c=lid?mix(uR3*.20,vec3(.10,.10,.11),.45)*(1.+.9*step(.90,abs(q.x))*step(abs(q.x),1.005)):mix(vec3(.62,.64,.67),vec3(.30,.31,.33),line); c*=.72+.5*n; c=mix(c,vec3(.75),smoothstep(.66,.8,f)*.35); if(!lid&&abs(q.x)>.86) c=vec3(.85); gR=lid?.34:.22; gM=lid?.55:.85; gG=lid?.8:1.; } }
  else if(sl<.5){
    c=leather(p,0.,0.)*(1.-.36*step(.84,abs(q.y)));
    gR=.78;gG=.07;
  } else if(sl<1.5) c=uR2;
  else if(sl<2.5||(sl>12.5&&sl<13.5)||(sl>15.5&&sl<16.5)){          /* painted shell, chin bar and peak */
    bool chin=sl>12.5&&sl<13.5,peak=sl>15.5; float mz=abs(h.z);
    if(sl<2.5&&uLid>2.5){ vec3 hd=normalize(h-vec3(0.,.012,-.012)); float ang=asin(hd.y),az=abs(atan(hd.x,hd.z)); if(az<1.02&&ang<.155+.21*az&&ang>-.055+.17*az-.09*(1.-smoothstep(0.,.26,az))) discard; }
    if(sl<2.5&&h.z>.0&&uLid<2.5){ vec2 b=abs(vec2(h.x,h.y-(uLid<1.5?.004:-.045)))-(uLid<.5?vec2(.100,.046):uLid<1.5?vec2(.104,.046):vec2(.102,.092)); float sd=length(max(b,0.))+min(max(b.x,b.y),0.)-.012; if(sd<0.) discard; if(sd<.007){ gR=.8; gG=.05; c=k1; } }
    c=uR3; float swoop=h.y+h.z*.42-a*.12,back=h.y*.55-h.z*.36;
    c=mix(c,uR1,step(swoop,-.012)); c=mix(c,wh,step(abs(swoop+.012),.0055)); c=mix(c,uR2,step(swoop,-.060)); c=mix(c,k1,step(abs(swoop+.060),.004));
    c=mix(c,wh,step(a,.036)*step(.03,h.y)); c=mix(c,uR1,step(a,.024)*step(.03,h.y)); c=mix(c,k1,step(abs(a-.058-h.z*.05),.0045)*step(.055,h.y)*step(h.z,.06));
    c=mix(c,uR2,step(.088,a)*step(.010,back-h.z*.2)*step(abs(back-.040),.009));
    if(chin){ c=uR3; c=mix(c,uR1,step(.30,abs(q.x))); c=mix(c,wh,step(abs(abs(q.x)-.30),.018)); if(uLid<.5){ float vent=step(abs(q.x),.135)*step(abs(q.y),.24)+step(abs(abs(q.x)-.46+q.y*.12),.07)*step(abs(q.y),.16); if(vent>.5){ c=k1*(.4+.9*step(.45,fract(q.y*13.))); gR=.8; gG=.1; } } else if(abs(q.y)<.10&&abs(q.x)<.22){ c=k1*.5; gG=.1; } }
    if(peak){ c=uR3; float u=abs(q.x); c=mix(c,uR1,step(.62,u)); c=mix(c,wh,step(abs(u-.62),.035)); c=mix(c,uR2,step(.86,q.y)*step(u,.62)); if(uLid<.5&&abs(u-.40)<.10&&abs(q.y-.38)<.16-.4*abs(u-.40)){ c=k1*.6; gG=.1; gR=.7; } }
    if(sl<2.5&&uLid<.5){ float v1=step(abs(a-.036-.052),.010)*step(abs(h.z-.055),.026)*step(.06,h.y)+step(a,.013)*step(abs(h.z-.085),.020)*step(.07,h.y)+step(abs(a-.045),.014)*step(abs(h.y-.035),.012)*step(h.z,-.1); if(v1>.5){ c=k1*.5; gG=.08; gR=.8; } }
    if(!chin&&!peak&&h.z<-.06&&uLid<1.5){
      float vent=abs(a-.052-.3*(h.y-.074));
      if(vent<.013&&abs(h.y-.069)<.024){
        c=k1*(.22+.56*step(.7,fract(h.y*185.))); gR=.83; gG=.025;
      }
    }
    if(uLid>2.5){                                                   /* bone-white steel, scarred, dark in the joints */
      vec2 w=vec2(h.x+h.z*.5,h.y-h.z*.35); float n=texture2D(uNoise,w*vec2(3.,4.)).r,s1=texture2D(uNoise,vec2(w.x*2.+w.y*7.,w.y*1.1-w.x*.6)).g,s2=texture2D(uNoise,vec2(w.x*9.-w.y*2.,w.x*.7+w.y*1.7)+.4).g; c=uR3*(.40+.34*n);
      if(!chin&&back<.055&&h.y<.075&&a>.1) c=mix(c,uR2*(.6+.5*n),step(abs(h.y-.012+h.z*.22),.011)*step(h.z,.02));
      if(chin){ c=mix(uR3*.86,uR3*.24,step(abs(abs(q.x)-.42+q.y*.10),.115)*step(abs(q.y),.52)*step(.34,fract(q.x*19.))); c=mix(c,k1,step(abs(q.x),.012)); }
      c=mix(c,vec3(.10,.09,.09),smoothstep(.70,.84,s1)*.85); c=mix(c,vec3(.17,.10,.06),smoothstep(.66,.86,s2)*.6); gR=.39; gG=.43; gM=.39; }
    if(uLid<2.5)gR=min(gR,.29)+step(.5,gR)*.48; }
  else if(sl<3.5) c=uR4;
  else if(sl<4.5){ c=uR5*(.87-.29*smoothstep(.81,1.,e));gR=.78;gG=.06; }
  else if(sl<5.5){
    c=uR6;
    gR=.81;gG=.06;
  }
  else if(sl<6.5){ c=mix(k1,uR7*.55,.35); gR=.55; gG=.25; }
  else if(sl<7.5||(sl>14.5&&sl<15.5)){ float g=clamp(h.y*7.+.45+h.x*1.6,0.,1.); vec3 m=uR7; c=mix(m*.10,m*.42,g); c=mix(c,m.gbr*.30+m*.25,smoothstep(.55,1.,g)*.6); gR=.105; gG=1.62; gM=.54; c*=.72; if(uLid>2.5){ float az=atan(h.x,h.z),ln=abs(asin(clamp((h.y-.012)/length(h-vec3(0.,.012,-.012)),-1.,1.))-.045-.19*abs(az)); c=vec3(.010,.009,.012); gG=.55; gM=0.; gE=(exp(-ln*ln*2600.)*1.5+exp(-ln*ln*160.)*.16)*(1.-smoothstep(.75,1.0,abs(az))); } }
  else if(sl<8.5){ c=k1*1.5; gR=.5; gG=.35; c*=.79+.36*texture2D(uNoise,p.xy*9.).g; c=mix(c,uR2,step(abs(e-.74),.045)); }
  else if(sl<9.5) c=wh; else if(sl<10.5){ c=vec3(.62,.64,.70); gR=.24; gM=.9; }
  else if(sl<11.5){ c=vec3(.030,.030,.036); gR=.82; gG=.06; c*=.7+.6*step(.5,fract(p.z*62.))*step(p.y,.03); }
  else if(sl<12.5){ float ax=abs(p.x),arm=step(.215,ax)*step(.95,p.y),al=length(p.xy-vec2(sign(p.x)*.21,1.43)); c=p.y>.96?jersey(p,arm,al):uR2; if(p.y<.96) c=mix(c,wh,step(abs(q.y-.05-abs(q.x)*.5),.07)); float slot=step(abs(abs(q.x)-.70+.10*q.y),.040)*step(abs(q.y-.05),.42)*step(.42,fract(q.y*5.2))*step(1.1,p.y)*(1.-arm); if(slot>.5){ c=k1*.7; gG=.1; } c=mix(c,k1,step(.885,e)); c*=1.-.35*smoothstep(.80,.885,e)*step(e,.885); gR=.495; gG=.22; }
  else if(sl<14.5){ c=uR7; gR=.8; gG=.05; c=mix(c,k1,step(.62,abs(q.y))); c=mix(c,wh,step(abs(q.y),.16)*step(.5,fract(q.x*3.2+.25))); }
  else { c=mix(uR2,k1,texture2D(uNoise,p.xy*4.).b); gR=.95; gG=0.; }
  diffuseColor.rgb=c*mix(.54,1.,smoothstep(.54,.63,vGearAO));`,
  frag: s => s.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;'),
  light: `
        float gloss=gG;
        ${cel}
        outgoingLight+=uR7*vec3(1.,.57,1.)*gE;`
};

const giftTimes=[.17,.285,.398,.51,.627,.741,.84,.97];
const giftBones=['L_Foot','L_Calf','Spine1','L_UpperArm','L_Hand','Neck','Spine2','Head',
  'R_Foot','R_Calf','Spine2','R_UpperArm','R_Hand','Neck','Spine2','Head'];
