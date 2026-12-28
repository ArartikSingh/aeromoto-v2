// Blade and bow, on foot. The moves themselves are lists of poses (stance.js); here is when they start, whom they hit, how he steps
// into them, the white arc a blade leaves, the arrows, and the five hearts.
import * as T from '../vendor/three.module.min.js';
import { patch, keepAlpha, LITE } from './shared.js';
import { height } from './terrain.js';
import { MOVES, moment } from './stance.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R1 = Math.random, D2 = Math.PI / 180, UP = v(0, 1, 0), pick = L => L[R1() * L.length | 0];
const HP = 5, SPEED = 64, DROP = 5.5, NA = 24, ARC = 44;
export class Fight {
  constructor(near, h) {
    this.h = h; this.hp = HP; this.t = 0; this.m = null; this.q = null; this.arms = { k: 0, key: null, two: 0, sword: 0, bow: 0, draw: 0, pull: 0, aim: v(0, 0, -1), s: 1 }; this.key = new Array(9).fill(0); this.idle = 99; this.held = false; this.drawn = 0; this.aimK = 0; this.safe = 0; this.combo = 0; this.comboT = 0; this.fell = 0; this.arrows = []; this.seg = []; this.mv = { x: 0, z: 0, yaw: 0, sp: 0, k: 20 };
    // the arc of the blade: a white crescent, thick where it is new
    { const g = new T.BufferGeometry(), I = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(ARC * 6), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aE', new T.BufferAttribute(new Float32Array(ARC * 4), 2).setUsage(T.DynamicDrawUsage)); for (let i = 0; i < ARC - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I);
      this.arc = new T.Mesh(g, new T.ShaderMaterial({ ...keepAlpha, side: T.DoubleSide, depthWrite: false, uniforms: { uK: { value: v(1, 1, 1) } }, vertexShader: 'attribute vec2 aE; varying vec2 e; void main(){ e=aE; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 e; uniform vec3 uK; void main(){ float a=clamp(e.x,0.,1.),in_=mix(.18,1.,pow(a,.55)),w=fwidth(e.y)*1.2+.01; float k=smoothstep(in_-w,in_+w,e.y); vec3 c=mix(uK*.80,vec3(1.35),smoothstep(in_,1.,e.y)); float hot=smoothstep(.0,.35,a); gl_FragColor=vec4(c,k*(1.-a*a)*mix(.96,.7,hot)); if(gl_FragColor.a<.01) discard; }' })); this.arc.frustumCulled = false; this.arc.visible = false; this.arc.renderOrder = 6; this.arc.layers.set(1); near.add(this.arc); }
    this.bow(near);
  }
  bow(near) {
    const P = [], C = [], I = [], N = 34, S = 7, wood = [.34, .13, .05], gold = [.95, .60, .13], red = [.62, .04, .05], curve = t => { const s = Math.abs(t); return v(0, t * .70, .045 - .235 * s * s + .17 * s ** 6); }; for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1, s = Math.abs(t), p = curve(t), r = s < .09 ? .021 : .0185 * (1 - s ** 3 * .62), col = s < .10 ? red : s > .94 || Math.abs(s - .12) < .03 || Math.abs(s - .60) < .035 ? gold : wood; for (let k = 0; k < S; k++) { const a = k / S * 6.2832; P.push(p.x + Math.cos(a) * r * (s < .09 ? 1 : 1.25), p.y, p.z + Math.sin(a) * r); C.push(...col, s); } } for (let i = 0; i < N; i++) for (let k = 0; k < S; k++) { const a = i * S + k, b = i * S + (k + 1) % S; I.push(a, a + S, b, b, a + S, b + S); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); this.u = { uDr: { value: 0 } };
    this.bowM = new T.Mesh(g, patch(new T.MeshStandardMaterial({ roughness: .42, side: T.DoubleSide }), { key: 'bow', mask: true, uniforms: this.u, vhead: 'attribute vec4 aC; varying vec4 vC; uniform float uDr;', begin: 'vec3 transformed=position; vC=aC; transformed.z-=uDr*.19*aC.a*aC.a; transformed.y*=1.-uDr*.07*aC.a;', fhead: 'varying vec4 vC;', color: 'diffuseColor.rgb=vC.rgb;', light: 'outgoingLight+=vC.rgb*.10;' })); this.bowM.frustumCulled = false; this.bowM.castShadow = true; this.bowM.visible = false; near.add(this.bowM);
    const sm = patch(new T.MeshLambertMaterial(), { key: 'string', mask: true, color: 'diffuseColor.rgb=vec3(.92,.88,.76);', light: 'outgoingLight+=vec3(.25);' }); this.str = [0, 1].map(() => { const m = new T.Mesh(new T.CylinderGeometry(.0032, .0032, 1, 4).translate(0, .5, 0), sm); m.frustumCulled = false; m.visible = false; near.add(m); return m; });
    // an arrow: shaft, head, three feathers. It lies along z, its point at the origin
    { const P = [], C = [], I = [], tube = (z0, z1, r0, r1, c, n = 6) => { const b = P.length / 3; for (const [z, r] of [[z0, r0], [z1, r1]]) for (let k = 0; k < n; k++) { const a = k / n * 6.2832; P.push(Math.cos(a) * r, Math.sin(a) * r, z); C.push(...c); } for (let k = 0; k < n; k++) { const a = b + k, d = b + (k + 1) % n; I.push(a, d, a + n, d, d + n, a + n); } }; tube(.10, .82, .0085, .0085, [.55, .34, .14]); tube(0, .11, .001, .024, [.80, .86, .95]); tube(.80, .83, .012, .012, [.62, .04, .05]); for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .5, x = Math.cos(a), y = Math.sin(a), b = P.length / 3; for (const [r, z] of [[.008, .62], [.050, .69], [.050, .81], [.008, .79]]) { P.push(x * r, y * r, z); C.push(...(i ? [.95, .95, .97] : [.85, .06, .07])); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const o = { vhead: 'attribute vec3 aC; varying vec3 vC;', begin: 'vec3 transformed=position; vC=aC;', fhead: 'varying vec3 vC;', color: 'diffuseColor.rgb=vC;', light: 'outgoingLight+=vC*.18;' };
      this.nock = new T.Mesh(g, patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'nock', mask: true, ...o })); this.nock.frustumCulled = false; this.nock.visible = false; near.add(this.nock); this.fly = new T.InstancedMesh(g, patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'arrow', ...o }), NA); this.fly.frustumCulled = false; this.fly.count = 0; this.fly.layers.set(1); near.add(this.fly); }
    // the white line an arrow draws through the air
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 1, 0, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 3, 4, 5]); this.line = new T.InstancedMesh(g, new T.ShaderMaterial({ ...keepAlpha, side: T.DoubleSide, depthWrite: false, vertexShader: 'varying float z; void main(){ z=position.z; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float z; void main(){ gl_FragColor=vec4(vec3(1.25),(1.-z)*(1.-z)*.85); }' }), NA); this.line.frustumCulled = false; this.line.count = 0; this.line.renderOrder = 6; this.line.layers.set(1); near.add(this.line); }
  }
  *parts() { yield this.bowM; yield this.str[0]; yield this.nock; yield this.fly; yield this.arc; yield this.line; }

  // ---- what the buttons say ----
  press(k) { if (!this.w || this.quiet) return false; this.q = k; this.qt = .34; return true; }
  hold(on) { if (on && (!this.w || this.quiet)) return false; this.held = on; return true; }
  get on() { return !!this.w; }
  start(n, yaw) {
    const M = MOVES[n], b = this.h.bike, w = this.w, W = this.h.wilds(); this.m = { ...M, n, t: 0, i: 0, yaw, dir: yaw, len: M.step, was: { ...this.arms }, k0: this.arms.k }; this.from = this.key.slice(); this.idle = 0; this.stop = 0;
    if (M.hit && M.step) { const f = W?.aim?.(b.p, yaw, M.far ? 9 : 4.6, n === 'spin' ? 3.2 : 1.7, 1.3); if (f) { this.m.yaw = this.m.dir = Math.atan2(-(f.x - b.p.x), -(f.z - b.p.z)); this.m.len = cl(f.d - (f.e.nest === undefined ? 1.15 : 2.1), M.far ? 1.2 : -.1, M.step * (M.far ? 1.6 : 1.7)); } }
    if (M.snd) this.h.snd.play(M.snd[0], M.snd[1], M.snd[2], Math.max(0, (M.cut[0] ?? .1) - .13)); if (n === 'draw' || M.out && !this.arms.sword) this.h.snd.play('unsheath', .45, 1.35); this.seg.length = 0; w.arms = this.arms;
  }
  next() {
    const w = this.w, I = this.h.bike.input, q = this.q, air = w.jump && w.airK > .3, sx = I.fx || 0, sy = I.fy || 0, on = Math.hypot(sx, sy) > .3, want = w.fp ? w.yaw : on ? w.cy - Math.atan2(sx, sy) : this.w.lt < 1.2 ? w.cy : w.yaw; this.q = null; if (this.comboT <= 0) this.chain = 0;
    if (q === 'duck') { const d = w.fp ? w.yaw - Math.atan2(sx, sy) : on ? want : w.yaw + Math.PI; this.start('duck', w.yaw); this.m.dir = d; if (Math.abs(wrap(d - w.yaw)) < 2) this.m.yaw = d; this.safe = .40; this.h.snd.play('cloth', .5, 1.25); return; }
    if (air) return this.start('fall', want); const out = this.arms.sword > .5;
    if (q === 'light') { if (w.sp > 4.6) { this.chain = 1; return this.start('dash', w.yaw); } const L = out ? ['l1', 'l2', 'l3'] : ['draw', 'l2', 'l3']; let i = (this.chain || 0) % 3; this.start(i === 0 && out && this.chain ? 'l1' : L[i], want); this.chain = (this.chain || 0) + 1; }
    else { const c = this.chain || 0; this.start(c === 2 || c === 1 && this.last === 'dash' ? 'lift' : 'spin', want); this.chain = 0; }
    this.last = this.m.n; this.comboT = 1.1;
  }
  // before the body moves
  step(dt) {
    const h = this.h, b = h.bike, w = b.free?.kind === 'foot' ? b.free : null, A = this.arms; this.t += dt; if (w !== this.w) { this.w = w; this.m = null; this.q = null; this.held = false; this.aimK = this.drawn = 0; Object.assign(A, { k: 0, two: 0, sword: 0, bow: 0, pull: 0, draw: 0 }); if (w) { w.arms = A; w.tw = w.tp = w.low = 0; } }
    this.hurtT = Math.max(0, (this.hurtT || 0) - dt); this.safe = Math.max(0, this.safe - dt); if (this.comboT > 0) this.comboT -= dt; if (this.hp < HP && this.hurtT <= 0) this.hp = Math.min(HP, this.hp + dt / 4.5); if (!w) { this.hp = HP; return; }
    this.idle += dt; if (this.q && (this.qt -= dt) < 0) this.q = null; const m = this.m, st = this.stop > 0 ? .06 : 1; this.stop = Math.max(0, (this.stop || 0) - dt); const V = this.mv; w.mv = null; A.s = 1.06;
    // ready for the next one?
    if (this.q && !this.held && (!m || m.t > m.cancel && !(m.n === 'knee'))) this.next();
    const M = this.m; if (M) {
      const t0 = M.t; M.t += dt * st; const t = M.t; if (M.n === 'fall') { if (!w.jump || M.t > 3.5) { this.start('slam', w.yaw); return this.step(0); } if (w.vy < 1) w.vy -= 26 * dt; } else if (w.jump && M.n === 'slam') M.t = Math.max(M.t, .3);
      moment(M.k, t, this.key); if (w.fp && !M.soft) { this.key[2] += .17; this.key[1] += .07; } const inn = M.soft ? 0 : ss(0, M.n === 'draw' ? .07 : .09, t), end = M.n === 'fall' ? 1 : 1 - ss(M.T - .22, M.T, t); A.key = this.key; A.k = M.soft ? A.k * Math.exp(-dt * 14) : Math.max(M.k0 * (1 - inn), inn) * (this.q ? 1 : end); if (M.k0 > .3 && t < .10) for (let j = 0; j < 9; j++) this.key[j] = lerp(this.from[j], this.key[j], ss(0, .10, t));
      A.two += ((M.two ? 1 : 0) - A.two) * (1 - Math.exp(-dt * 22)); if (M.hand) A.sword = 0; else if (M.back) { if (t > M.back) A.sword = 0; } else if (!M.soft && t >= (M.out ?? 0)) A.sword = 1; const fade = Math.min(1, end * 1.2), kin = ss(0, .08, t); w.tw = lerp(w.tw || 0, this.key[6] * D2 * fade, Math.max(kin, .3)); w.tp = lerp(w.tp || 0, this.key[7] * D2 * fade, Math.max(kin, .3)); w.low = lerp(w.low || 0, this.key[8] * fade, Math.max(kin, .3)); w.whirl = M.whirl ? 6.28318 * ss(M.whirl[0], M.whirl[1], t) : 0;
      // the step into it
      const [g0, g1] = M.go, sp = g1 > g0 && t > g0 && t < g1 ? M.len / (g1 - g0) * 1.5 * (1 - ((t - g0) / (g1 - g0) * 2 - 1) ** 2) : 0, free = !(t > M.cancel) || M.n === 'fall'; if (M.n === 'fall') w.mv = null; else if (free) { V.x = -Math.sin(M.dir) * sp; V.z = -Math.cos(M.dir) * sp; V.yaw = M.yaw; V.sp = Math.abs(sp) > .2 ? cl(sp * .55 * Math.cos(M.dir - M.yaw), -1.6, 4.4) : 0; V.k = 22; w.mv = V; }
      while (M.i < M.cut.length && t >= M.cut[M.i]) { this.bite(M); M.i++; } if (t0 < .02 && M.n === 'slam') this.quake();
      if (t >= M.T && this.m === M) { this.m = null; A.k = 0; w.whirl = 0; if (M.back) A.sword = 0; }
    } else { A.k *= Math.exp(-dt * 12); A.two *= Math.exp(-dt * 14); const e = 1 - Math.exp(-dt * 10); w.tw = lerp(w.tw || 0, 0, e); w.tp = lerp(w.tp || 0, 0, e); w.low = lerp(w.low || 0, 0, e); w.whirl = 0; if (A.sword > .5 && this.idle > 5 && !this.near(16) && w.sp < 3) { this.start('sheath', w.yaw); this.h.snd.play('unsheath', .25, 1.7); } }
    this.archer(dt, w, b, A);
  }
  near(d) { const W = this.h.wilds(); if (!W) return false; const p = this.h.bike.p; for (const s of W.sites.values()) if (s.d < s.c.R + 80) for (const z of s.dead) if (z.hp > 0 && Math.hypot(z.x - p.x, z.z - p.z) < d) return true; return false; }
  // the blade meets something
  bite(M) {
    const h = this.h, b = h.bike, W = h.wilds(), [reach, arc, pow, push] = M.hit, p = v(b.p.x, b.p.y - .55, b.p.z), L = W ? W.strike(p, M.yaw, reach, arc, pow, { push }) : []; if (!L.length) return; this.combo += L.length; this.comboT = Math.max(this.comboT, 1.2);
    const root = L.some(o => o.nest); h.snd.play('blade', root ? .4 : .75, pow > 2 ? .82 : 1); h.snd.play(root ? 'wood' : 'thud', pow > 1 ? .95 : .65, pow > 2 ? .72 : .95); this.stop = pow > 2 ? .085 : pow > 1 ? .065 : .040; h.shake(pow > 2 ? .55 : pow > 1 ? .35 : .16); h.kick(.05 * pow);
  }
  quake() { const h = this.h, b = h.bike, W = h.wilds(), p = v(b.p.x, b.p.y - .55, b.p.z), L = W ? W.strike(p, this.w.yaw, 4.2, 3.2, 3, { push: 9 }) : []; h.snd.play('land', .9, .8); h.snd.play('stone', .5, .7); if (L.length) h.snd.play('blade', .7, .8); h.shake(.8); h.dust(p); this.safe = Math.max(this.safe, .3); h.word(pick(['Slam!', 'Whomp!']), p); }

  // ---- the bow ----
  archer(dt, w, b, A) {
    const h = this.h, want = this.held && !w.jump && !(this.m && this.m.t < this.m.cancel && !this.m.soft) && !(this.m?.n === 'knee'); if (want && this.m) { this.m = null; A.k = 0; } if (want) { if (A.sword > .5) { A.sword = 0; } if (!this.was) { h.snd.play('draw', .8, 1); this.was = true; this.drawn = 0; } this.drawn = Math.min(1, this.drawn + dt / .62); this.shotT = .9; this.idle = 0; } else if (this.was) { this.was = false; if (this.drawn > .22 && this.aimK > .35) this.loose(w, b, A); this.drawn = 0; }
    this.shotT = Math.max(0, (this.shotT || 0) - dt); const on = this.shotT > 0 && !this.m; this.aimK = cl(this.aimK + (on ? dt / .16 : -dt / .28)); A.bow = ss(0, 1, this.aimK); A.pull = want ? Math.min(1, this.aimK * 1.2) : Math.max(0, (A.pull || 0) - dt / .16); A.draw = want ? 1 - (1 - this.drawn) ** 2 : 0; if (!on && this.aimK <= 0) return;
    if (this.aimK > .02) { const d = this.sight(w, b); A.aim.copy(d); const yaw = Math.atan2(-d.x, -d.z), I = b.input, fx = I.fx || 0, fy = I.fy || 0, m = Math.min(1, Math.hypot(fx, fy)), a = (w.fp ? w.yaw : w.cy) - Math.atan2(fx, fy), V = this.mv, sp = m > .1 ? 1.45 * m : 0, k = 1 - Math.exp(-dt * 9); if (on) { this.vx = lerp(this.vx || 0, -Math.sin(a) * sp, k); this.vz = lerp(this.vz || 0, -Math.cos(a) * sp, k); V.x = this.vx; V.z = this.vz; V.yaw = yaw; V.sp = -(V.x * Math.sin(yaw) + V.z * Math.cos(yaw)); if (sp > .3 && Math.abs(V.sp) < .5) V.sp = .7; V.k = 16; if (w.fp) { w.cy = w.yaw -= fx * 1.9 * dt; V.yaw = w.yaw; V.x = -Math.sin(w.yaw) * fy * 1.4; V.z = -Math.cos(w.yaw) * fy * 1.4; V.sp = fy * 1.4; } w.mv = V; }
      const e = ss(0, 1, this.aimK); w.tw = lerp(w.tw || 0, -66 * D2 * e, .5); w.tp = lerp(w.tp || 0, 0, .3); }
  }
  // where he aims: what lies in the middle of the picture, and a little help towards the nearest of the dead
  sight(w, b) {
    const h = this.h, C = h.cam(), W = h.wilds(), d = C.getWorldDirection(v()), eye = v().copy(C.position).add(h.org()), yaw = w.fp ? w.yaw : w.cy, soft = h.soft() ? .30 : .13, from = v(b.p.x, b.p.y + .85, b.p.z); if (!w.fp) d.set(-Math.sin(w.cy) * Math.cos(w.cp), Math.sin(w.cp), -Math.cos(w.cy) * Math.cos(w.cp)); const f = W?.aim?.(from, yaw, 75, soft); this.lock = null;
    let to = eye.clone().addScaledVector(d, 62); if (f) { const q = v(f.x, f.y, f.z), a = v().subVectors(q, eye).normalize(), up = Math.abs(Math.asin(cl(a.y, -1, 1)) - Math.asin(cl(d.y, -1, 1))); if (up < soft * 1.5) { to = q; this.lock = f; } }
    this.far = to.distanceTo(from); return to.sub(from).normalize();
  }
  loose(w, b, A) {
    const h = this.h, d = this.sight(w, b), full = this.drawn > .92, a = A.bowAt, o = h.org(), p = a ? v().copy(a.p).add(o).addScaledVector(d, .25) : v(b.p.x, b.p.y + .8, b.p.z).addScaledVector(d, .7), to = v(b.p.x, b.p.y + .85, b.p.z).addScaledVector(d, this.far || 40), dir = to.clone().sub(p), L = dir.length(), sp = SPEED * (.62 + .38 * this.drawn); dir.divideScalar(L); dir.y += DROP * .5 * L / (sp * sp); this.arrows.push({ p, d: dir.clone().normalize(), v: dir.multiplyScalar(sp), t: 0, pow: full ? 2 : 1, through: full ? 3 : 1, skip: new Set(), len: 0 }); if (this.arrows.length > NA) this.arrows.shift(); h.snd.play('twang', .8, full ? 1 : 1.2); h.snd.play('slash1', .4, 1.5); h.kick(.05); this.shotT = .8;
  }
  arrowStep(dt) {
    const h = this.h, W = h.wilds(); for (let i = this.arrows.length - 1; i >= 0; i--) { const a = this.arrows[i]; a.t += dt; if (a.stuck) { if (a.t > a.stuck) this.arrows.splice(i, 1); continue; } if (a.t > 3.2) { this.arrows.splice(i, 1); continue; } a.v.y -= DROP * dt; let left = dt; const p = a.p.clone();
      for (let g = 0; g < 4 && left > 1e-4; g++) { const q = v().copy(a.p).addScaledVector(a.v, left), s = W?.sites.size ? W.shot(a.p, q, a.skip) : null; if (!s) { a.p.copy(q); break; } const d = a.v.clone().normalize(); a.p.addScaledVector(a.v, left * s.t); left *= 1 - s.t;
        if (s.z) { a.skip.add(s.z); const pow = a.pow * (s.head ? 2 : 1); s.s.hurt(s.z, pow, d.x, d.z, 4.5); h.snd.play('thud', .7, 1.1); if (s.head && s.z.hp <= 0) h.add(150, 3, 'Headshot'); if (--a.through <= 0) { this.arrows.splice(i, 1); break; } }
        else if (s.nest !== undefined) { s.s.chop(s.nest, a.pow); h.snd.play('wood', .7, .9); a.stuck = a.t + 1.2; break; } else { h.snd.play('wood', .5, 1.35); a.stuck = a.t + 7; break; } }
      if (!a.stuck) { const g = height(a.p.x, a.p.z); if (a.p.y < g + .02) { a.p.y = g + .02; a.stuck = a.t + 7; h.dirt?.(a.p); } } a.len = Math.min(5, a.len + a.p.distanceTo(p) * .5); }
  }

  // ---- hurt ----
  bitten(z, n) {
    if (!this.w || this.safe > 0 || this.quiet || this.m?.n === 'knee') return; const h = this.h, b = h.bike, heavy = this.m && ['spin', 'lift', 'slam', 'fall'].includes(this.m.n); this.hp -= n; this.hurtT = 6; this.safe = .9; h.snd.play('ouch', .7, .95); h.snd.play('thud', .6, .8); h.shake(.6); h.red(); const yaw = Math.atan2(-(z.x - b.p.x), -(z.z - b.p.z));
    if (this.hp <= .01) { this.hp = HP; this.held = false; this.start('knee', this.w.yaw); this.safe = 3.4; h.second(); const W = h.wilds(); for (const s of W.sites.values()) for (const q of s.dead) { const dx = q.x - b.p.x, dz = q.z - b.p.z, d = Math.hypot(dx, dz) || 1; if (q.hp > 0 && d < 11) { q.vx += dx / d * 13; q.vz += dz / d * 13; q.stun = 3; } } return; }
    if (!heavy) { this.start('ouch', this.w.yaw); this.m.dir = yaw; }
  }

  // ---- after the body has moved ----
  draw(dt, org) {
    const r = this.h.rider(), A = this.arms, w = this.w, M = this.m; if (dt) this.arrowStep(dt);
    // the arc: tip and guard of the blade, a smooth curve laid through them
    if (w && M?.trail && r?.blade && M.t > M.trail[0] && M.t < M.trail[1] + .02) this.seg.push({ a: r.blade.a.clone(), b: r.blade.b.clone(), t: 0 }); let n = 0; for (const s of this.seg) s.t += dt; while (this.seg.length && this.seg[0].t > .19) this.seg.shift(); const S = this.seg; this.arc.visible = S.length > 2;
    if (this.arc.visible) { const P = this.arc.geometry.attributes.position, E = this.arc.geometry.attributes.aE, m = S.length - 1, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < ARC; i++) { const x = i / (ARC - 1) * m, j = Math.min(m - 1, x | 0), t = x - j, q = [S[Math.max(0, j - 1)], S[j], S[j + 1], S[Math.min(m, j + 2)]], g = k => ax => cr(q[0][k][ax], q[1][k][ax], q[2][k][ax], q[3][k][ax], t), a = g('a'), c = g('b'); P.setXYZ(i * 2, a('x') - org.x, a('y') - org.y, a('z') - org.z); P.setXYZ(i * 2 + 1, c('x') - org.x, c('y') - org.y, c('z') - org.z); const age = lerp(q[1].t, q[2].t, t) / .19, thin = Math.max(age, 1 - Math.min(1, (ARC - 1 - i) / 3 + .4)); E.setXY(i * 2, thin, 0); E.setXY(i * 2 + 1, thin, 1); } P.needsUpdate = E.needsUpdate = true; }
    // bow, string and the arrow on it
    const q = A.bowAt, on = !!(w && q && A.bow > .04); this.bowM.visible = this.str[0].visible = this.str[1].visible = on; this.nock.visible = on && A.pull > .3 && this.held; if (on) { const k = ss(0, .6, A.bow), dr = this.u.uDr.value = A.draw * A.pull, m = new T.Matrix4().makeBasis(q.side, q.up, q.a), B = this.bowM; B.quaternion.setFromRotationMatrix(m); B.position.copy(q.p).addScaledVector(q.a, .01); B.scale.setScalar(Math.max(.01, k)); const hand = v().lerpVectors(v().copy(q.p).addScaledVector(q.a, -.02 * k), q.st, A.pull > .05 && this.held ? 1 : 0), tip = s => v().copy(B.position).addScaledVector(q.up, s * .70 * (1 - .07 * dr) * k).addScaledVector(q.a, (.045 - .235 + .17 - .19 * dr) * k), mid = this.held && A.pull > .05 ? hand : v().copy(B.position).addScaledVector(q.a, -.02 * k); [1, -1].forEach((s, i) => { const a = tip(s), d = v().subVectors(mid, a), L = d.length(); this.str[i].position.copy(a); this.str[i].quaternion.setFromUnitVectors(UP, d.divideScalar(L)); this.str[i].scale.set(1, L, 1); });
      if (this.nock.visible) { const d = v().subVectors(q.p, mid).addScaledVector(q.up, .015).normalize(); this.nock.position.copy(mid).addScaledVector(d, .815); this.nock.quaternion.setFromUnitVectors(v(0, 0, -1), d); } }
    // arrows on their way
    const F = this.fly, Ln = this.line, o = new T.Object3D(); let c = 0, l = 0; for (const a of this.arrows) { if (!a.stuck) a.d = a.v.clone().normalize(); o.position.copy(a.p).sub(org).addScaledVector(a.d, a.stuck ? .10 : 0); o.quaternion.setFromUnitVectors(v(0, 0, -1), a.d); o.scale.setScalar(1.15); o.updateMatrix(); F.setMatrixAt(c++, o.matrix); if (!a.stuck && a.len > .4) { o.position.addScaledVector(a.d, -.8); o.scale.set(.018, .018, a.len); o.updateMatrix(); Ln.setMatrixAt(l++, o.matrix); } } F.count = c; Ln.count = l; if (c) F.instanceMatrix.needsUpdate = true; if (l) Ln.instanceMatrix.needsUpdate = true;
  }
}
