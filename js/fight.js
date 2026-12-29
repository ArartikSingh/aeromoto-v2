// Blade and bow, on foot. The moves themselves are lists of poses (stance.js); here is when they start, whom they hit, how he steps
// into them, the white arc a blade leaves, the arrows, and the five hearts.
import * as T from '../vendor/three.module.min.js';
import { U, patch, keepAlpha, LITE } from './shared.js';
import { Surge } from './surge.js';
import { height as ground, stage } from './terrain.js';
const height = (x, z) => stage.on ? stage.on.y : ground(x, z);
import { MOVES, moment } from './stance.js';
import { blend } from './deeds.js';
import { Arms, SIZE } from './arms.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R1 = Math.random, D2 = Math.PI / 180, UP = v(0, 1, 0), pick = L => L[R1() * L.length | 0];
const HP = 5, SPEED = 78, DROP = 5.5, NA = 40, ARC = 44, FIRE = [0xfff2a0, 0xffc21a, 0xff6a10, 0xd42a08, 0x3a1430];
const SUPER = 55;           // metres a second in the super sprint: half of what the bike does
export class Fight {
  constructor(near, h) {
    this.h = h; this.hp = HP; this.t = 0; this.m = null; this.q = null; this.arms = { k: 0, key: null, two: 0, sword: 0, bow: 0, draw: 0, pull: 0, after: 0, hip: 0, aim: v(0, 0, -1), s: 1, bl: 0, bt: 0 }; this.key = new Array(9).fill(0); this.idle = 99; this.held = false; this.drawn = 0; this.aimK = 0; this.safe = 0; this.combo = 0; this.comboT = 0; this.fell = 0; this.arrows = []; this.seg = []; this.pose = new Float32Array(57); this.calm = new Float32Array(57); this.way = 0; this.heat = 0; this.sky = []; this.mv = { x: 0, z: 0, yaw: 0, sp: 0, k: 20 };
    this.surged = new Surge(near); this.foot = v(); this.way1 = v(); this.fast = 0;
    // the arc of the blade: a white crescent, thick where it is new
    { const g = new T.BufferGeometry(), I = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(ARC * 6), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aE', new T.BufferAttribute(new Float32Array(ARC * 4), 2).setUsage(T.DynamicDrawUsage)); for (let i = 0; i < ARC - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I);
      this.arc = new T.Mesh(g, new T.ShaderMaterial({ ...keepAlpha, side: T.DoubleSide, depthWrite: false, uniforms: { uK: { value: v(1, 1, 1) } }, vertexShader: 'attribute vec2 aE; varying vec2 e; void main(){ e=aE; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 e; uniform vec3 uK; void main(){ float a=clamp(e.x,0.,1.),in_=mix(.18,1.,pow(a,.55)),w=fwidth(e.y)*1.2+.01; float k=smoothstep(in_-w,in_+w,e.y); vec3 c=mix(uK*.80,vec3(1.35),smoothstep(in_,1.,e.y)); float hot=smoothstep(.0,.35,a); gl_FragColor=vec4(c,k*(1.-a*a)*mix(.96,.7,hot)); if(gl_FragColor.a<.01) discard; }' })); this.arc.frustumCulled = false; this.arc.visible = false; this.arc.renderOrder = 6; this.arc.layers.set(1); near.add(this.arc); }
    this.gun = new Arms(near);
  }
  *parts() { yield* this.gun.parts(); yield this.arc; }
  get deeds() { return this.h.rider()?.deeds; }

  // ---- what the buttons say ----
  press(k) { if (!this.w || this.quiet) return false; if (this.held && this.aimK > .5 && k !== 'duck') { this[k === 'light' ? 'fan' : 'rain'](); return true; } this.q = k; this.qt = .34; return true; }
  hold(on) { if (on && (!this.w || this.quiet)) return false; this.held = on; return true; }
  get on() { return !!this.w; }
  start(n, yaw) {
    const M = MOVES[n], b = this.h.bike, w = this.w, W = this.h.wilds(); this.m = { ...M, n, t: 0, i: 0, yaw, dir: yaw, len: M.step, was: { ...this.arms }, k0: this.arms.k }; this.from = this.key.slice(); this.old = this.pose.slice(); this.way = 0; this.idle = 0; this.stop = 0; if (M.clip && this.deeds) { this.m.lead = Math.max(0, this.deeds.play(M.clip, M.go[1], this.calm)[1] * this.leg); this.m.all = M.step; }
    if (M.hit && M.step) { const f = W?.aim?.(b.p, yaw, (M.far ? 9 : 4.6) * (this.quick ? 1.6 : 1), n === 'spin' ? 3.2 : 1.7, 1.3); if (f) { this.m.yaw = this.m.dir = Math.atan2(-(f.x - b.p.x), -(f.z - b.p.z)); this.m.len = cl(f.d - (f.e.nest === undefined ? 1.15 : 2.1), M.far ? 1.2 : -.1, M.step * (M.far ? 1.6 : 1.7) * (this.quick ? 2.4 : 1)); } }
    if (M.snd) this.h.snd.play(M.snd[0], M.snd[1], M.snd[2], Math.max(0, (M.cut[0] ?? .1) - .13)); if (n === 'draw' || M.out && !this.arms.sword) this.h.snd.play('unsheath', .45, 1.35); this.seg.length = 0; w.arms = this.arms;
  }
  get leg() { const L = this.h.rider()?.len?.L; return L ? L[2] + L[3] : .9; }
  next() {
    const w = this.w, I = this.h.bike.input, q = this.q, air = w.jump && w.airK > .3, sx = I.fx || 0, sy = I.fy || 0, on = Math.hypot(sx, sy) > .3, want = w.fp ? w.yaw : on ? w.cy - Math.atan2(sx, sy) : this.w.lt < 1.2 ? w.cy : w.yaw; this.q = null; if (this.comboT <= 0) this.chain = 0;
    if (q === 'duck') { const d = w.fp ? w.yaw - Math.atan2(sx, sy) : on ? want : w.yaw + Math.PI, roll = !w.fp && on; this.start(roll ? 'duck' : 'hop', w.yaw); this.m.dir = d; if (roll || Math.abs(wrap(d - w.yaw)) < 2) this.m.yaw = d; this.safe = roll ? .52 : .40; this.held = false; this.h.snd.play('cloth', .5, 1.25); return; }
    if (air) return this.start('fall', want); const out = this.arms.sword > .5;
    if (q === 'light') { if (w.sp > (this.quick ? 7.5 : 4.6)) { this.chain = 1; return this.start('dash', w.yaw); } const L = out ? ['l1', 'l2', 'l3'] : ['draw', 'l2', 'l3']; let i = (this.chain || 0) % 3; this.start(i === 0 && out && this.chain ? 'l1' : L[i], want); this.chain = (this.chain || 0) + 1; }
    else { const c = this.chain || 0; this.start(c >= 1 ? 'lift' : 'spin', want); this.chain = 0; }
    this.last = this.m.n; this.comboT = 1.1;
  }
  // the sprint button. Held he sprints. Two quick taps are a dash; keep the second one down: super sprint, out in the open. The jump button held with it: one great leap after the other
  surge(w, b, dt) {
    const I = b.input, go = !!I.boost, h = this.h, H = h.wilds()?.here, top = H && H.d < H.c.R ? 26 : SUPER; if (go && !this.go0) { const twice = this.t - (this.tapT ?? -9) < .42; this.tapT = twice ? -9 : this.t; this.arm = twice ? .19 : 0; if (twice) this.zip(w, b); } this.go0 = go; if (!go) this.arm = 0; else if (this.arm > 0 && (this.arm -= dt) <= 0 && !this.quick && !this.quiet && !w.act) this.sup = true;
    // on the phone the thumb has to leave the sprint button for the jump button: there he keeps going for as long as the stick is pushed
    const C = document.body.classList, thumb = !go && this.sup && C.contains('touch') && !C.contains('pad') && Math.hypot(I.fx || 0, I.fy || 0) > .3; if (thumb) I.boost = true;
    if (!go && !thumb || this.quick || this.quiet || this.held || w.act || this.m && !this.m.zip) this.sup = false; const on = this.sup && Math.hypot(I.fx || 0, I.fy || 0) > .3, was = w.super; w.super = on ? top : 0;
    if (on && !was) { h.snd.play('whoosh', .9, .8); h.snd.play('jet', .35, 1.5); h.kick(.8); h.shake(.25); h.impact?.(.6); }
    if (w.jump !== this.up0) { this.up0 = w.jump; if (w.big) { if (w.jump && w.jt < .1) { this.foot.copy(b.p); this.foot.y -= .5; this.surged.crown(this.foot, 1.15); h.snd.play('whoosh', .8, 1.2); h.kick(.45); } else if (!w.jump) { this.foot.copy(b.p); this.foot.y -= .5; this.surged.crown(this.foot, Math.min(1.7, .8 + (w.lp?.fell || 0) * .02)); h.snd.play('land', .5, 1.15); h.shake(.22); } } }
    if (w.kicked) { this.foot.copy(b.p); this.foot.y -= .5; this.surged.crown(this.foot, .9 + .5 * w.kicked); h.snd.play('jet', .4, 1.3); h.snd.play('whoosh', .9, .9); h.kick(.8); w.kicked = 0; }          // a ramp has thrown him
    this.fast = w.super && !w.jump ? ss(13, 24, Math.abs(w.sp)) : 0;
  }
  zip(w, b) {
    if (this.zipT > 0 || this.quiet || w.act || this.m?.n === 'knee' || w.jump && this.flew) return; const I = b.input, sx = I.fx || 0, sy = I.fy || 0, on = Math.hypot(sx, sy) > .3, d = w.fp ? w.yaw - Math.atan2(sx, sy) : on ? w.cy - Math.atan2(sx, sy) : w.yaw, h = this.h, p = v(b.p.x, b.p.y - .5, b.p.z);
    this.start('zip', w.yaw); this.m.dir = d; if (!w.fp) this.m.yaw = d; this.safe = Math.max(this.safe, .32); this.zipT = .55; this.flew = !!w.jump; this.q = null; h.snd.play('cloth', .6, 1.4); h.kick(.22);
  }
  // before the body moves
  step(dt) {
    const h = this.h, b = h.bike, w = b.free?.kind === 'foot' ? b.free : null, A = this.arms; this.t += dt; if (w !== this.w) { this.w = w; this.m = null; this.q = null; this.held = false; this.aimK = this.drawn = 0; Object.assign(A, { k: 0, two: 0, sword: 0, bow: 0, pull: 0, draw: 0, after: 0, hip: 0, bl: 0, bt: 0 }); this.heat = 0; if (w) { w.arms = A; w.tw = w.tp = w.low = 0; } }
    this.hurtT = Math.max(0, (this.hurtT || 0) - dt); this.safe = Math.max(0, this.safe - dt); if (this.comboT > 0) this.comboT -= dt; if (this.hp < HP && this.hurtT <= 0) this.hp = Math.min(HP, this.hp + dt / 4.5); if (!w) { this.hp = HP; return; }
    // sprint, freshly pressed: a dash. Kept pressed he runs on out of it
    this.zipT = Math.max(0, (this.zipT || 0) - dt); if (!w.jump) this.flew = false; this.surge(w, b, dt);
    this.idle += dt; if (this.q && (this.qt -= dt) < 0) this.q = null; const m = this.m, st = this.stop > 0 ? .06 : 1; this.stop = Math.max(0, (this.stop || 0) - dt); const V = this.mv; w.mv = null; A.s = 1.06;
    // ready for the next one?
    if (this.q && !this.held && (!m || m.t > m.cancel && !(m.n === 'knee'))) this.next();
    const M = this.m; if (M) {
      const qk = this.quick || 1, t0 = M.t; M.t += dt * st * (M.zip ? 1 : qk); const t = M.t; if (M.zip && w.jump && t < .22) w.vy = Math.max(w.vy, .2); if (M.n === 'fall') { if (!w.jump || M.t > 3.5) { this.start('slam', w.yaw); return this.step(0); } if (w.vy < 1) w.vy -= 26 * dt; } else if (w.jump && M.n === 'slam') M.t = Math.max(M.t, .3);
      const D = this.deeds, air = M.zip ? 1 : 1 - (M.n === 'fall' ? 1 : w.airK || 0); if (M.clip && D) {
        // the whole body follows the recording; it also says how far he gets with it, the rest is made up by a push
        D.play(M.clip, t, this.pose); const way = this.pose[1] * this.leg, vs = dt > 0 ? cl((way - this.way) / dt, -14, 16) : 0, back = M.step < 0, k = back ? 0 : M.lead > .05 ? cl(M.len / M.lead) : 0, [g0, g1] = M.go, more = back ? M.len : M.len - M.lead * k, push = t > g0 && t < g1 ? more / (g1 - g0) * 1.5 * (1 - ((t - g0) / (g1 - g0) * 2 - 1) ** 2) : 0; this.way = way;
        const e = ss(M.T - .24, M.T, t), out = A.sword > .5, up = ss(0, .07, t); if (M.was.bt > .15) blend(this.old, this.pose, ss(0, M.roll ? .07 : .06, t), this.pose); if (e > 0 && out) blend(this.pose, D.at('guard', this.t, this.calm, true), e, this.pose); A.body = this.pose; const fade = out ? 1 : 1 - e; A.bl = Math.max(M.was.bl * (1 - up), up) * fade * air; A.bt = Math.max(M.was.bt * (1 - up), up) * fade; A.k *= Math.exp(-dt * 26); A.two *= Math.exp(-dt * 20); if (!M.roll && M.n !== 'ouch') A.sword = 1;
        const q = 1 - Math.exp(-dt * 20); w.tw = lerp(w.tw || 0, 0, q); w.tp = lerp(w.tp || 0, 0, q); w.low = lerp(w.low || 0, 0, q); w.whirl = M.whirl ? 6.28318 * ss(M.whirl[0], M.whirl[1], t) : 0;
        if (!(t > M.cancel) || !this.wants(w, b)) { const sp = vs * (back ? 0 : t < g1 ? k : 1) + push * (M.zip ? 1 : qk); V.x = -Math.sin(M.dir) * sp; V.z = -Math.cos(M.dir) * sp; V.yaw = M.yaw; V.sp = M.zip && this.wants(w, b) ? (w.pace?.fast || 9.5) * .9 : 0; V.k = M.zip ? 45 : M.roll ? 30 : 24; w.mv = V; } else if (t > M.cancel + .02) { this.m = null; w.whirl = 0; }
      } else {
      A.bl = Math.max(0, A.bl - dt * 7) ; A.bt = Math.max(0, A.bt - dt * 14); if (/draw|sheath/.test(M.n) && D && w.sp < 1.5) { blend(this.pose, D.at('guard', this.t, this.calm, true), 1 - Math.exp(-dt * 14), this.pose); A.body = this.pose; A.bl = Math.min(1, A.bl + dt * (M.n === 'draw' ? 16 : 7)) * air * (M.n === 'sheath' ? 1 - ss(.35, .6, t) : 1); }
      moment(M.k, t, this.key); if (w.fp && !M.soft) { this.key[2] += .17; this.key[1] += .07; } const inn = M.soft ? 0 : ss(0, M.n === 'draw' ? .07 : .09, t), end = M.n === 'fall' ? 1 : 1 - ss(M.T - .22, M.T, t); A.key = this.key; A.k = M.soft ? A.k * Math.exp(-dt * 14) : Math.max(M.k0 * (1 - inn), inn) * (this.q ? 1 : end); if (M.k0 > .3 && t < .10) for (let j = 0; j < 9; j++) this.key[j] = lerp(this.from[j], this.key[j], ss(0, .10, t));
      A.two += ((M.two ? 1 : 0) - A.two) * (1 - Math.exp(-dt * 22)); if (M.hand) A.sword = 0; else if (M.back) { if (t > M.back) A.sword = 0; } else if (!M.soft && t >= (M.out ?? 0)) A.sword = 1; const fade = Math.min(1, end * 1.2), kin = ss(0, .08, t); w.tw = lerp(w.tw || 0, this.key[6] * D2 * fade, Math.max(kin, .3)); w.tp = lerp(w.tp || 0, this.key[7] * D2 * fade, Math.max(kin, .3)); w.low = lerp(w.low || 0, this.key[8] * fade, Math.max(kin, .3)); w.whirl = M.whirl ? 6.28318 * ss(M.whirl[0], M.whirl[1], t) : 0;
      // the step into it
      const [g0, g1] = M.go, sp = g1 > g0 && t > g0 && t < g1 ? M.len / (g1 - g0) * 1.5 * (1 - ((t - g0) / (g1 - g0) * 2 - 1) ** 2) : 0, free = !(t > M.cancel) || M.n === 'fall'; if (M.n === 'fall') w.mv = null; else if (free) { V.x = -Math.sin(M.dir) * sp; V.z = -Math.cos(M.dir) * sp; V.yaw = M.yaw; V.sp = Math.abs(sp) > .2 ? cl(sp * .55 * Math.cos(M.dir - M.yaw), -1.6, 4.4) : 0; V.k = 22; w.mv = V; }
      }
      while (M.i < M.cut.length && t >= M.cut[M.i]) { this.bite(M); M.i++; } if (t0 < .02 && M.n === 'slam') this.slam();
      if (t >= M.T && this.m === M) { this.m = null; A.k = 0; w.whirl = 0; if (M.back) A.sword = 0; }
    } else { A.k *= Math.exp(-dt * 12); A.two *= Math.exp(-dt * 14); const e = 1 - Math.exp(-dt * 10); w.tw = lerp(w.tw || 0, 0, e); w.tp = lerp(w.tp || 0, 0, e); w.low = lerp(w.low || 0, 0, e); w.whirl = 0; this.restT = Math.abs(w.sp) < .6 ? (this.restT || 0) + dt : 0; if (A.sword > .5 && this.idle > 5 && this.restT > 2.2 && !this.near(16)) { this.start('sheath', w.yaw); this.h.snd.play('unsheath', .25, 1.7); } }
    this.archer(dt, w, b, A); if (!this.m) this.ready(dt, w, A); this.rainStep(dt);
  }
  wants(w, b) { const I = b.input; return Math.hypot(I.fx || 0, I.fy || 0) > .3; }
  // between the blows: feet apart, knees bent, blade in front of him. The faster he walks, the less of it is left; with the bow he stands sideways
  ready(dt, w, A) {
    const D = this.deeds; if (!D) return; const sp = Math.abs(w.sp), air = 1 - (w.airK || 0), aim = this.aimK, g = A.sword > .5 ? 1 : 0, bl = (aim > .02 ? aim : g) * (1 - ss(.25, 1.25, sp)) * air, bt = Math.max(aim, g * (1 - aim) * (1 - ss(2.4, 4.4, sp))) * air, e = 1 - Math.exp(-dt * (aim > .02 ? 20 : 11)); if (bl + bt + A.bl + A.bt < .004) { A.bl = A.bt = 0; return; }
    A.hip = aim * .62; if (aim > .02) D.archer(Math.max(A.draw, A.after), Math.asin(cl(A.aim.y, -1, 1)), this.t, this.calm); else D.at('guard', this.t, this.calm, true); if (A.bl + A.bt < .02) this.pose.set(this.calm); else blend(this.pose, this.calm, e, this.pose); A.body = this.pose; A.bl += (bl - A.bl) * e; A.bt += (bt - A.bt) * (1 - Math.exp(-dt * (aim > .02 ? 18 : 11)));
  }
  near(d) { const W = this.h.wilds(); if (!W) return false; const p = this.h.bike.p; for (const s of W.sites.values()) if (s.d < s.c.R + 80) for (const z of s.dead) if (z.hp > 0 && Math.hypot(z.x - p.x, z.z - p.z) < d) return true; return false; }
  // the blade meets something
  bite(M) {
    const h = this.h, b = h.bike, W = h.wilds(), [reach, arc, pw, push] = M.hit, pow = M.pows?.[M.i] ?? pw, p = v(b.p.x, b.p.y - .55, b.p.z), last = M.i === M.cut.length - 1; if (M.quake && last) this.quake(p, M.yaw, M.quake); const L = W ? W.strike(p, M.yaw, reach, arc, pow, { push }) : []; h.hack?.(p, M.yaw, reach); if (!L.length) return; { const o = h.org(), f = v(-Math.sin(M.yaw), 0, -Math.cos(M.yaw)); for (const q of L.slice(0, 4)) this.gun.hit(v(q.x - o.x, q.y + 1.2 - o.y, q.z - o.z), f, q.nest ? 'root' : pow > 2 ? 'heavy' : 'blade'); } this.combo += L.length; this.comboT = Math.max(this.comboT, 1.2);
    const root = L.some(o => o.nest); h.snd.play('blade', root ? .4 : .75, pow > 2 ? .82 : 1); h.snd.play(root ? 'wood' : 'thud', pow > 1 ? .95 : .65, pow > 2 ? .72 : .95); this.stop = pow > 2 ? .085 : pow > 1 ? .065 : .040; h.shake(pow > 2 ? .55 : pow > 1 ? .35 : .16); h.kick(.05 * pow);
  }
  // the end of a big one: the ground jumps, and what stands in front is thrown back
  quake(p, yaw, k) { const h = this.h, o = h.org(), at = v(p.x - Math.sin(yaw) * 1.7, p.y + .05, p.z - Math.cos(yaw) * 1.7); h.snd.play('land', .6 + .15 * k, .85); h.snd.play('stone', .35 + .2 * k, .75); h.shake(.35 + .25 * k); h.dust(at); this.gun.hit(v(at.x - o.x, at.y - o.y, at.z - o.z), v(0, 1, 0), 'stone'); h.wilds()?.strike(at, yaw, 2.2 + 1.3 * k, 3.2, k, { push: 6 + 3 * k }); h.pop?.(at, at.y, k); if (k > 1) h.word(pick(['Crack!', 'Whomp!', 'Slam!']), at); }
  slam() { const h = this.h, b = h.bike, W = h.wilds(), p = v(b.p.x, b.p.y - .55, b.p.z), L = W ? W.strike(p, this.w.yaw, 4.2, 3.2, 3, { push: 9 }) : []; h.snd.play('land', .9, .8); h.snd.play('stone', .5, .7); if (L.length) h.snd.play('blade', .7, .8); h.shake(.8); h.dust(p); h.pop?.(p, p.y, 2); h.hack?.(p, this.w.yaw, 4, true); this.safe = Math.max(this.safe, .3); h.word(pick(['Slam!', 'Whomp!']), p); }

  // ---- the bow ----
  archer(dt, w, b, A) {
    const h=this.h,want=this.held&&!w.jump&&!(this.m&&this.m.t<this.m.cancel&&!this.m.soft)&&this.m?.n!=='knee';
    if(want&&this.m){this.m=null;A.k=0;}
    if(want){
      A.sword=0;
      if(!this.was){h.snd.play('draw',.8,1);this.was=true;this.drawn=0;}
      this.drawn=Math.min(1,this.drawn+dt*2);
      this.shotT=.9;this.idle=0;
      const oldHeat=this.heat;
      this.heat=this.drawn<1?0:Math.min(1,this.heat+dt/.70);
      if(oldHeat<1&&this.heat>=1){h.snd.play('ignite',.32,1.5);h.kick(.06);}
    }else if(this.was){
      this.was=false;
      if(this.drawn>=.38&&this.aimK>.35){
        this.loose(w,b,A);A.after=1;A.power=A.draw;
      }
      this.drawn=this.heat=0;
    }
    this.shotT=Math.max(0,(this.shotT||0)-dt);
    const on=this.shotT>0&&!this.m;
    this.aimK=cl(this.aimK+(on?dt/.16:-dt/.28));
    A.bow=ss(0,1,this.aimK);
    A.after=Math.max(0,A.after-dt/(want?.085:.43));
    A.step=dt;
    A.pick=want?1-ss(.135,.366,this.drawn):0;
    A.fetch=want?ss(.012,.154,this.drawn):0;
    A.pull=want?Math.min(1,this.aimK*1.8):A.after>.5?1:Math.max(0,A.pull-dt/.205);
    const stroke=cl((this.drawn-.34)/.66);
    A.draw=want?1-(1-stroke)**2:0;
    A.pulse=A.draw**5*(.0017*Math.sin(this.t*33)+.001*Math.sin(this.t*48));
    if(!on&&this.aimK<=0)return;
    if (this.aimK > .02) { const d = this.sight(w, b); (this.lean ||= v()).lerp((this.deltaAim ||= v()).subVectors(d, this.ahead), 1 - Math.exp(-dt * 10)); A.aim.copy(this.ahead).addScaledVector(this.lean, .22).normalize(); const yaw = Math.atan2(-A.aim.x, -A.aim.z), I = b.input, fx = I.fx || 0, fy = I.fy || 0, m = Math.min(1, Math.hypot(fx, fy)), a = (w.fp ? w.yaw : w.cy) - Math.atan2(fx, fy), V = this.mv, sp = m > .1 ? 1.45 * m : 0, k = 1 - Math.exp(-dt * 9); if (on) { this.vx = lerp(this.vx || 0, -Math.sin(a) * sp, k); this.vz = lerp(this.vz || 0, -Math.cos(a) * sp, k); V.x = this.vx; V.z = this.vz; V.yaw = yaw; V.sp = -(V.x * Math.sin(yaw) + V.z * Math.cos(yaw)); if (sp > .3 && Math.abs(V.sp) < .5) V.sp = .7; V.k = 16; if (w.fp) { w.cy = w.yaw -= fx * 1.9 * dt; V.yaw = w.yaw; V.x = -Math.sin(w.yaw) * fy * 1.4; V.z = -Math.cos(w.yaw) * fy * 1.4; V.sp = fy * 1.4; } w.mv = V; }
      const e = ss(0, 1, this.aimK); w.tw = lerp(w.tw || 0, -64 * D2 * e, 1-Math.exp(-dt*24)); w.tp = lerp(w.tp || 0, 0, .3); }
  }
  // where he aims: what lies in the middle of the picture, and a little help towards the nearest of the dead
  sight(w, b) {
    const h=this.h,C=h.cam(),W=h.wilds(),yaw=w.fp?w.yaw:w.cy,soft=h.soft()?.17:.10;
    const {d,eye,from,to,unit}=this.ray ||= {d:v(),eye:v(),from:v(),to:v(),unit:v()};
    eye.copy(C.position).add(h.org());from.copy(b.p);from.y+=.85;
    if(w.fp)C.getWorldDirection(d);
    else d.set(-Math.sin(yaw)*Math.cos(w.cp),Math.sin(w.cp),-Math.cos(yaw)*Math.cos(w.cp));
    to.copy(eye).addScaledVector(d,62);
    (this.ahead ||= v()).subVectors(to,from).normalize();
    const f=W?.aim?.(from,yaw,75,soft);
    this.lock=null;
    if(f){
      unit.set(f.x,f.y,f.z).sub(eye).normalize();
      if(unit.dot(d)>Math.cos(soft*1.46)){to.set(f.x,f.y,f.z);this.lock=f;}
    }
    this.far=to.distanceTo(from);
    return unit.subVectors(to,from).normalize();
  }
  // away with it. n arrows side by side, `wide` radians apart
  loose(w, b, A, n = 1, wide = 0) {
    const h=this.h,d=this.sight(w,b),full=this.drawn>.92,hot=this.heat>=1&&n===1,a=A.bowAt;
    // Begin at the visible broadhead and compensate gravity to the sight plane.
    const p=a?a.p.clone().addScaledVector(a.up,.048).addScaledVector(a.side,-.025).sub(a.st).normalize().multiplyScalar(.925).add(a.st).add(h.org())
      :v(b.p.x,b.p.y+.8,b.p.z).addScaledVector(d,.7);
    const dir=v().subVectors(this.ray.to,p),L=dir.length(),sp=SPEED*(.60+.40*this.drawn)*(hot?1.2:1);
    if(L<.01||dir.dot(d)<0)dir.copy(d);else dir.divideScalar(L);
    dir.y+=DROP*.5*L/(sp*sp);
    dir.normalize();
    for (let i = 0; i < n; i++) this.shoot(p.clone(), dir.clone().applyAxisAngle(UP, (i - (n - 1) / 2) * wide).multiplyScalar(sp), { pow: hot ? 3 : full ? 2 : 1, through: hot ? 5 : full ? 3 : 1, heat: hot ? 1 : full ? .45 : 0, hot });
    h.snd.play('twang', .8, hot ? .82 : full ? 1 : 1.2); h.snd.play('slash1', .4, 1.5); if (hot) h.snd.play('whoosh', .5, 1.4); h.kick(hot ? .22 : .06); h.shake(hot ? .22 : .05); this.shotT = .8;
  }
  shoot(p, vel, o) { this.arrows.push({ p, d: vel.clone().normalize(), v: vel, t: 0, skip: new Set(), len: 0, view: { p: v(), d: v(0, 0, 1), speed: 0, age: 0, charge: 0, stuck: false }, ...o }); if (this.arrows.length > NA) this.arrows.shift(); }
  // blow button while the bow is drawn: five at once. Heavy one: a whole cloud of them comes down where he looks
  fan() { if (this.fanT > 0 || this.drawn < .3) return; this.fanT = .45; this.loose(this.w, this.h.bike, this.arms, 5, .085); this.drawn = this.heat = 0; }
  rain() {
    if (this.rainT > 0 || this.drawn < .3) return; const h = this.h, b = h.bike, d = this.sight(this.w, b), p = v(b.p.x, b.p.y + .85, b.p.z), q = v(); this.rainT = 3.6; if (this.lock) q.set(this.lock.x, this.lock.y, this.lock.z); else for (let s = 4; s < 60; s += 2) { q.copy(p).addScaledVector(d, s); if (q.y < height(q.x, q.z) + .4) break; } const flat = v(q.x - p.x, 0, q.z - p.z).normalize();
    this.loose(this.w, b, this.arms, 1); const up = this.arrows[this.arrows.length - 1]; up.v.set(flat.x * 14, 74, flat.z * 14); up.t = 2.2; this.drawn = this.heat = 0; for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 4.6 * Math.sqrt((i + .3) / 18); this.sky.push({ t: .55 + i * .045 + .05 * R1(), x: q.x + Math.cos(a) * r, y: q.y, z: q.z + Math.sin(a) * r, d: flat }); } h.snd.play('jet', .22, 1.7, .35);
  }
  rainStep(dt) { this.fanT = Math.max(0, (this.fanT || 0) - dt); this.rainT = Math.max(0, (this.rainT || 0) - dt); for (let i = this.sky.length - 1; i >= 0; i--) { const s = this.sky[i]; if ((s.t -= dt) > 0) continue; this.sky.splice(i, 1); this.shoot(v(s.x - s.d.x * 7, s.y + 26, s.z - s.d.z * 7), v(s.d.x * 17, -64, s.d.z * 17), { pow: 2, through: 2, heat: .6, hot: false, sky: true }); } }
  // a burning arrow ends in a ball of fire
  blast(p, y) { const h = this.h, o = h.org(), g = v(p.x, y, p.z), c = h.cam().position, near = Math.min(1, Math.max(.22, (Math.hypot(p.x - o.x - c.x, p.y - o.y - c.y, p.z - o.z - c.z) - 1) / 8)); /* right in front of the camera the fire stays small, otherwise the picture is only white */ h.wilds()?.strike(g, 0, 3.9, 3.2, 3, { push: 9 }); h.pop?.(p, y, 2.4 * near, FIRE); this.gun.hit(v(p.x - o.x, p.y - o.y, p.z - o.z), v(0, 1, 0), 'heavy'); h.snd.play('boom', .34, 1.5); h.snd.play('ignite', .3, 1.1); h.shake(.4); h.kick(.12); h.hack?.(g, 0, 3.4, true); h.fire?.(p); }
  arrowStep(dt) {
    const h = this.h, W = h.wilds(); for (let i = this.arrows.length - 1; i >= 0; i--) { const a = this.arrows[i]; a.t += dt; if (a.stuck) { if (a.t > a.stuck) this.arrows.splice(i, 1); continue; } if (a.t > 3.2) { this.arrows.splice(i, 1); continue; } let gone=false;
      const O=h.org(),p=(this.previous ||= v()).copy(a.p),q=this.nextArrow ||= v();
      const mark=this.markArrow ||= (a,O,k)=>this.gun.hit((this.strikePoint ||= v()).subVectors(a.p,O),a.v,k);
      a.v.y-=DROP*dt*.5;
      a.d.copy(a.v).normalize();
      let left=dt;
      for (let g = 0; g < 4 && left > 1e-4; g++) { q.copy(a.p).addScaledVector(a.v,left); const s = W?.sites.size ? W.shot(a.p, q, a.skip) : null; if (!s) { a.p.copy(q); break; } const d = a.d; a.p.addScaledVector(a.v, left * s.t); left *= 1 - s.t;
        if (s.z) { a.skip.add(s.z); const pow = a.pow * (s.head ? 2 : 1); s.s.hurt(s.z, pow, d.x, d.z, a.hot ? 8 : 4.5); mark(a,O,'arrow'); if (a.hot) { this.blast(a.p, s.z.y); this.arrows.splice(i, 1); gone = true; break; } h.snd.play('thud', a.sky ? .4 : .7, 1.1); if (s.head && s.z.hp <= 0) h.add(150, 3, 'Headshot'); if (--a.through <= 0) { this.arrows.splice(i, 1); gone = true; break; } }
        else if (s.nest !== undefined) { s.s.chop(s.nest, a.pow); mark(a,O,'root'); h.snd.play('wood', .7, .9); a.stuck = a.t + 1.2; } else { mark(a,O,'stone'); h.snd.play('wood', a.sky ? .2 : .5, 1.35); a.stuck = a.t + 7; } if (a.hot) { this.blast(a.p, a.p.y - .4); this.arrows.splice(i, 1); gone = true; } break; } if (gone) continue;
      if (!a.stuck) { const g = height(a.p.x, a.p.z); if (a.p.y < g + .02) { a.p.y = g + .02; if (a.hot) { this.blast(a.p, g); this.arrows.splice(i, 1); continue; } mark(a,O,'stone'); a.stuck = a.t + (a.sky ? 3 : 7); h.dirt?.(a.p); } } if(!a.stuck)a.v.y-=DROP*dt*.5; a.len=Math.min(8,a.len+a.p.distanceTo(p)); }
  }

  // ---- hurt ----
  bitten(z, n) {
    if (!this.w || this.safe > 0 || this.quiet || this.m?.n === 'knee') return; const h = this.h, b = h.bike, heavy = this.m && ['spin', 'lift', 'slam', 'fall'].includes(this.m.n); this.hp -= n; this.hurtT = 6; this.safe = .9; h.snd.play('ouch', .7, .95); h.snd.play('thud', .6, .8); h.shake(.6); h.red(); const yaw = Math.atan2(-(z.x - b.p.x), -(z.z - b.p.z));
    if (this.hp <= .01) { this.hp = HP; this.held = false; this.start('knee', this.w.yaw); this.safe = 3.4; h.second(); const W = h.wilds(); for (const s of W.sites.values()) for (const q of s.dead) { const dx = q.x - b.p.x, dz = q.z - b.p.z, d = Math.hypot(dx, dz) || 1; if (q.hp > 0 && d < 11) { q.vx += dx / d * 13; q.vz += dz / d * 13; q.stun = 3; } } return; }
    if (!heavy) { this.start('ouch', this.w.yaw); this.m.dir = yaw; }
  }

  // ---- after the body has moved ----
  draw(dt, org) {
    const r = this.h.rider(), A = this.arms, w = this.w, M = this.m; if (dt) this.arrowStep(dt); { const S1 = this.surged, B1 = this.h.bike, go = w ? (w.jump && w.big ? 0 : this.fast || 0) : 0, up = w?.jump && w.big ? 1 : 0; this.way1.set(w ? -Math.sin(w.yaw) : 0, 0, w ? -Math.cos(w.yaw) : 1); S1.update(dt, org, this.h.cam?.().position || U.uCam.value, B1.p, this.way1, go, up); }
    // the arc: tip and guard of the blade, a smooth curve laid through them
    if (w && M?.trail && r?.blade && M.t > M.trail[0] && M.t < M.trail[1] + .02) this.seg.push({ a: r.blade.a.clone(), b: r.blade.b.clone(), t: 0 }); if (w && M?.zip && M.t < .25) { const p = this.h.bike.p; this.seg.push({ a: v(p.x, p.y + .02, p.z), b: v(p.x, p.y + .36, p.z), t: 0 }); } let n = 0; for (const s of this.seg) s.t += dt; while (this.seg.length && this.seg[0].t > .19) this.seg.shift(); const S = this.seg; this.arc.visible = S.length > 2;
    if (this.arc.visible) { const P = this.arc.geometry.attributes.position, E = this.arc.geometry.attributes.aE, m = S.length - 1, cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); for (let i = 0; i < ARC; i++) { const x = i / (ARC - 1) * m, j = Math.min(m - 1, x | 0), t = x - j, q = [S[Math.max(0, j - 1)], S[j], S[j + 1], S[Math.min(m, j + 2)]], g = k => ax => cr(q[0][k][ax], q[1][k][ax], q[2][k][ax], q[3][k][ax], t), a = g('a'), c = g('b'); P.setXYZ(i * 2, a('x') - org.x, a('y') - org.y, a('z') - org.z); P.setXYZ(i * 2 + 1, c('x') - org.x, c('y') - org.y, c('z') - org.z); const age = lerp(q[1].t, q[2].t, t) / .19, thin = Math.max(age, 1 - Math.min(1, (ARC - 1 - i) / 3 + .4), this.zipT > 0 ? 1 - i / (ARC - 1) : 0); E.setXY(i * 2, thin, 0); E.setXY(i * 2 + 1, thin, 1); } P.needsUpdate = E.needsUpdate = true; }
    // the bow, the arrow on it, and those on their way
    const q=A.bowAt,gun=this.gun;
    if(w&&q&&A.bow>.04){
      const k=ss(0,.6,A.bow),dr=A.draw*A.pull,held=this.held&&A.pull>.05;
      const age=(1-A.after)*.43,snap=Math.exp(-age*26)*Math.cos(age*134);
      const o=this.bowView ||= {at:v(),string:v(),aim:v(),up:v(),side:v()};
      o.at.copy(q.p);o.up.copy(q.up);o.aim.copy(q.bowAim);o.side.copy(q.side);
      o.draw=cl(.40+.60*dr+.17*snap*(A.power||0));o.charge=held?.25*dr+.75*this.heat:0;
      o.string.copy(o.at).addScaledVector(o.aim,-.17-.055*snap).addScaledVector(o.up,.048);
      if(held)o.string.lerp(q.st,1-q.pick);
      o.nocking=held?q.pick:0;o.hand=q.handNock;o.quiver=q.quiver;o.fp=q.fp;
      gun.bow(o);
      gun.frame.scale.setScalar(Math.max(.01,k*SIZE));gun.nock.visible=held&&q.fetch>.46;
      for(let i=0;i<2;i++)gun.strings[i].visible=gun.serving[i].visible=k>.9;
    }else gun.bow(null);
    const L = this.arrowViews ||= []; L.length=0; for (const a of this.arrows) { if (!a.stuck) a.d.copy(a.v).normalize(); const V = a.view; V.p.copy(a.p).sub(org).addScaledVector(a.d, a.stuck ? .10 : 0); V.d.copy(a.d); V.speed = a.v.length(); V.age = a.t; V.len = a.len; V.charge = a.heat; V.stuck = !!a.stuck; L.push(V); } gun.arrows(L, dt); gun.update(dt);
  }
}
