// The drift car, driven by you. It goes where you point it and nothing in here knows which way the road bends:
// miss the corner and you meet the rail. Space or the brake while you steer throws the tail out, steering in opens the angle,
// letting go closes it slowly, steering against it catches the car, and holding on longer throws it over to the other side.
import * as T from '../vendor/three.module.min.js';
import { LITE, keepAlpha } from './shared.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), E = new T.Euler(), t1 = v(), t2 = v();
export const FLY = 5, LAND = 6, TOP = 80, WIDE = 1.10;       // seconds in the air, point of the road where the car comes down, top speed (m/s), the widest angle (radians)

const swing = u => clamp(u / 33, 1.45, 2.45);        // how fast the road turns under a car that hangs out sideways (radians a second at a right angle)
export class Drift {
  constructor(N) { this.kind = 'drift'; this.N = N; Object.assign(this, { t: 0, t2: 0, fly: true, yaw: 0, psi: 0, beta: 0, rb: 0, str: 0, sp: 43, slide: 0, D: 1, wait: 0, side: 0, dx: 0, hop: 0, vh: 0, roll: 0, pitch: 0, wheel: 0, spin: 0, build: 0, pts: 0, mult: 1, run: 0, calm: 0, rpm: .4, load: 0, air: true, hit: 0, tap: 0, s: 0, lat: 0, fold: 0, cry: 0, smoke: 0, boost: false, wrong: 0 }); }
  aim() { const P = this.N.hill.P, i = 3 * LAND; return v(P[i] + 1.6, P[i + 1], P[i + 2]); }
  get slip() { return clamp(this.beta / WIDE, -1, 1); }
  move(dt, b) {
    this.t += dt; const W = this.N.hill, I = b.input, st = -clamp(I.steer || 0, -1, 1); this.hit = Math.max(0, this.hit - dt); this.tap = Math.max(0, this.tap - dt); this.str = lerp(this.str, st, ease(Math.abs(st) > Math.abs(this.str) ? 10 : 14, dt));       // st, psi, beta: plus is left
    if (this.fly) {
      // through the air: left and right choose where on the road you come down
      const L = this.aim(), u = clamp(this.t / FLY, 0, 1), z0 = 150, y0 = 34, g = 13, vy = (L.y - y0 + .5 * g * FLY * FLY) / FLY, k = this.t; this.dx = clamp(this.dx - this.str * 7 * dt, -7.5, 4.5); b.p.set(W.x + lerp(-3, L.x, ss(0, 1, u)) + this.dx, W.y + y0 + vy * k - .5 * g * k * k + .55, W.z + lerp(z0, L.z, u)); b.vel.set(0, vy - g * k, (L.z - z0) / FLY);
      this.build = clamp((this.t - .75) / 1.7, 0, 1); this.pitch = clamp(b.vel.y / 90, -.30, .26) * (1 - .6 * ss(FLY - .5, FLY, this.t)); this.roll = lerp(this.roll, this.str * .34 + Math.sin(this.t * 1.5) * .06 * (1 - u), ease(5, dt)); this.spin += 90 * dt; this.rpm = .95; this.load = 1; this.air = true;
      if (u >= 1) { this.fly = false; this.cry = .6; this.sp = 62; this.vh = -8; this.t2 = 0; this.roll *= .3; b.events.push({ t: 'thud', v: 30 }); }
      b.q.setFromEuler(E.set(this.pitch, 0, this.roll, 'YXZ')); return;
    }
    const q = W.q; this.t2 += dt; if (!W.find(b.p.x, b.p.z, b.p.y + 6, q, 6)) { W.last = clamp(Math.floor(this.s), 0, W.n - 2); return this.back(b); } const i = q.i; this.s = i + q.t; this.lat = q.lat;
    const a = 3 * i, D = W.D, lx = lerp(D[a], D[a + 3], q.t), ly = lerp(D[a + 1], D[a + 4], q.t), lz = lerp(D[a + 2], D[a + 5], q.t), road = Math.atan2(-lx, -lz), tunnel = this.s > W.out - 6;
    const hand = I.preload ? 1 : 0, br = I.brake || 0, gas = I.gas || 0, u = this.sp, S = this.str; const bo = this.boost = !!I.boost && b.boost > .01; if (bo) b.boost = Math.max(0, b.boost - dt * .27);
    if (this.fold) { this.build = Math.max(0, this.build - dt / 1.5); this.slide = 0; }       // on the way home the car folds itself away; you steer on
    let turn = 0, ang = Math.abs(this.beta); const sl0 = this.slide;
    if (!this.slide) {
      // the tyres hold: the faster, the wider the corner
      turn = S * Math.min(1.9 * clamp(Math.abs(u) / 12, 0, 1), 48 / Math.max(Math.abs(u), 8)) * Math.sign(u || 1); this.beta = lerp(this.beta, S * .07, ease(8, dt)); this.rb = 0;
      if (u > 12 && !this.fold && (hand && Math.abs(S) > .2 || br > .2 && Math.abs(S) > .45)) { this.slide = 1; this.D = Math.sign(S); this.rb = this.D * (hand ? 2.2 : 1.5); this.wait = 0; b.events.push({ t: 'kick' }); }
    } else {
      const C = this.D, into = S * C; let r = into > .1 ? C * 2.3 * into * (1 - ang / WIDE) : into < -.1 ? C * 2.7 * into - this.beta * .5 : -this.beta * (gas ? .7 : 1.9); if (hand && into > -.1) r += C * 1.3 * (1 - ang / WIDE); if (br > .2 && into <= .1) r -= this.beta * .8;
      this.rb = lerp(this.rb, r, ease(9, dt)); this.beta += this.rb * dt;
      if (this.beta * C <= .025) {        // back in the middle: caught, or over to the other side
        this.wait += dt; if (into < -.5 && (hand || br > .2 || this.wait > .32)) { this.D = -C; this.rb = -C * 2; this.beta = -C * .03; this.wait = 0; if (this.run > .5) { this.mult = Math.min(5, this.mult + 1); b.events.push({ t: 'link', n: this.mult }); } } else if (this.wait > (into < -.5 ? .34 : .13)) { this.slide = 0; this.rb = 0; } else { this.beta = .02 * C; this.rb = 0; }
      } else this.wait = 0;
      if (u < 9) this.slide = 0; ang = Math.abs(this.beta); turn = swing(u) * Math.sin(this.beta) + S * (this.wait ? .60 : .22);      // the angle sets how tight the corner is, whatever the speed
    }
    // close to the edge and still heading outwards, the road leans you back in. It never takes a corner for you, it only makes the last metres forgiving
    { const sg = Math.sign(this.lat) || 1, out = (-Math.sin(this.psi) * -lz + -Math.cos(this.psi) * lx) * sg, k = clamp((Math.abs(this.lat) - 2.6) / 4.6, 0, 1); if (out > 0 && u > 12) this.psi += (Math.cos(wrap(this.psi - road)) < 0 ? -1 : 1) * sg * Math.min(out, .5) * k * (sl0 ? 2.6 : 4.2) * dt; }
    if (!sl0 && !st && Math.abs(W.K[i]) < .004 && Math.abs(wrap(this.psi - road)) < .16) this.psi += wrap(road - this.psi) * ease(1.1, dt);        // hands off on a straight: it settles along the road
    this.psi = wrap(this.psi + turn * dt);
    // speed. Sideways the engine has to hold the angle too; the brake also goes backwards, slowly
    const home = this.s > W.out - 26, top = home ? 56 : TOP + (bo ? 36 : 0), sl = this.slide, pull = gas * clamp((top - u) / 14, 0, 1) * (bo ? 52 : 25) * (sl ? .70 : 1); let f = pull + 1.6 * -ly * 8 - u * Math.sin(ang) * (sl ? .30 : .1) - (gas ? 0 : 1.5 + Math.abs(u) * .06) * Math.sign(u) - (u > top ? home ? 46 : 14 : 0) - hand * (u > 0 ? 7 : 0);
    if (br > .05) f -= u > .5 ? br * 46 : u > -7 ? br * 9 : 0; if (!gas && !br && Math.abs(u) < 1) f = -u * 3; this.sp = clamp(u + f * dt, -8, 128);
    const fx = -Math.sin(this.psi), fz = -Math.cos(this.psi), way = Math.cos(wrap(this.psi - road)) < 0 ? -1 : 1; b.p.x += fx * this.sp * dt; b.p.z += fz * this.sp * dt; this.wrong = way < 0 && this.sp > 4 ? this.wrong + dt : 0;
    // the rails. Along them you scrape and lose speed, into them you lose the drift; the tail alone may kiss them
    if (W.find(b.p.x, b.p.z, b.p.y + 6, q, 8)) {
      const lim = W.W - 1, sg = Math.sign(q.lat) || 1, ox = -lz * sg, oz = lx * sg, over = Math.abs(q.lat) - lim, nose = this.psi + this.beta, tail = Math.abs(q.lat) + 2.1 * (Math.sin(nose) * ox + Math.cos(nose) * oz);
      if (over > 0) {
        b.p.x -= ox * over; b.p.z -= oz * over; const out = (fx * ox + fz * oz) * Math.sign(this.sp || 1); if (out > 0) {
          const hard = out * Math.abs(this.sp), along = way > 0 ? road : road + Math.PI; this.psi = wrap(along + sg * (way * Math.sign(this.sp || 1) > 0 ? .035 : -.035)); this.sp *= 1 - clamp((out - .05) * .62, 0, .5); this.sp -= Math.min(this.sp, 7 * dt);
          if (hard > 21) { this.slide = 0; this.beta *= .35; this.rb = 0; if (this.pts > 100) b.events.push({ t: 'lost' }); this.pts = this.run = 0; this.mult = 1; } if (!this.hit && hard > 1.2) { this.hit = .3; b.events.push({ t: 'scrape', k: clamp(hard / 24, .12, 1), side: sg }); }
        }
      } else if (sl && ang > .35 && tail > W.W - .25 && !this.tap && this.sp > 20) { this.tap = 1.2; this.rb -= Math.sign(this.beta) * .5; b.events.push({ t: 'tap', side: sg }); }
    }
    // height, bounce, and how the body leans on its springs
    const g = W.y + q.h; this.vh += (-160 * this.hop - 15 * this.vh) * dt; this.hop += this.vh * dt; b.p.y = g + .55 + Math.max(-.10, this.hop); const lat = turn * u; this.roll = lerp(this.roll, clamp(-lat * .0021, -.095, .095), ease(7, dt)); this.pitch = lerp(this.pitch, Math.atan(ly) * way + clamp(f * .0019, -.06, .04) + this.hop * .12, ease(9, dt));
    this.yaw = this.psi + this.beta * .26 + S * .07; b.vel.set(fx * this.sp, ly * this.sp * way, fz * this.sp); b.q.setFromEuler(E.set(this.pitch, this.psi + this.beta, this.roll, 'YXZ')); b.grounded = true;
    this.wheel = lerp(this.wheel, clamp(sl ? -this.beta * .85 + S * .28 : S * .5 * (1 - .5 * clamp(u / 50, 0, 1)), -.62, .62), ease(14, dt)); this.spin += (this.sp + ang * sl * gas * 24) / .32 * dt; this.air = false; this.load = Math.max(gas, bo ? 1 : 0); const gear = clamp(Math.floor(Math.abs(u) / 18.5), 0, 4); this.rpm = clamp(.34 + .56 * ((Math.abs(u) - gear * 18.5) / 18.5) + .22 * ang * gas, .2, 1.1);
    // a drift counts while the tail is out, and is yours once you have caught the car again
    const on = sl && ang > .20 && u > 13 && !tunnel; if (on) { this.run += dt; this.calm = 0; this.pts += u * (.25 + ang) * dt * 30 * this.mult; } else if (this.run && (this.calm += dt) > .8) { if (this.run > .5) b.events.push({ t: 'drift', pts: Math.round(this.pts / 10) * 10, time: this.run, n: this.mult }); this.run = this.pts = 0; this.mult = 1; }
    this.cry = Math.max(sl ? clamp((ang - .06) / .75, .12, 1) : 0, br > .3 ? .45 * br : 0, hand * .5) * clamp((u - 5) / 14, 0, 1); this.smoke = (sl ? clamp((ang - .12) / .3, 0, 1) : 0) * clamp(u / 16, 0, 1);
  }
  back(b) { const W = this.N.hill, i = 3 * W.last; b.p.set(W.x + W.P[i], W.y + W.P[i + 1] + .55, W.z + W.P[i + 2]); this.psi = Math.atan2(-W.D[i], -W.D[i + 2]); this.beta = this.rb = this.slide = this.pts = this.run = 0; this.mult = 1; this.sp = 16; }
  // the demo drives itself (key Z), and so do the tests: the same pedals and the same wheel you have
  pilot(I, b, skill = 1) {
    const W = this.N.hill, u = Math.max(this.sp, 8), at = k => { const i = clamp(Math.floor(this.s + k), 0, W.n - 1), e = clamp(W.K[Math.min(i + 6, W.n - 1)] * -170, -4, 4); return [W.P[3 * i] - W.D[3 * i + 2] * e, W.P[3 * i + 2] + W.D[3 * i] * e]; }; Object.assign(I, { steer: 0, gas: 1, brake: 0, lean: 0, side: 0, boost: false, preload: false, trick: null }); if (this.fly) return I;
    const [x, z] = at(u * .62 / W.STEP + 2), e = wrap(Math.atan2(-(x + W.x - b.p.x), -(z + W.z - b.p.z)) - this.psi), need = e * 1.9 / (.62 + 8 / u); let K = 0; for (let k = 2; k < 24; k++) K = Math.max(K, Math.abs(W.K[Math.min(Math.floor(this.s) + k, W.n - 1)])); const fast = Math.sqrt(74 / Math.max(K, .004)) * skill; if (u > fast + 4) { I.gas = 0; I.brake = clamp((u - fast) / 14, .2, 1); }
    if (this.slide) { const want = Math.asin(clamp((need - .1 * Math.sign(need)) / swing(u), -.8, .8)); I.steer = -clamp((want - this.beta) * 4 - this.rb * .5, -1, 1); if (this.beta * need < 0 && Math.abs(need) > .4) I.steer = -Math.sign(need); } else { I.steer = -clamp(need / Math.min(1.9, 48 / u), -1, 1); I.preload = Math.abs(need) * u > 38 && u > 16; } return I;
  }
}

// ---- black lines on the wet road, where the rear tyres have been ----
export class Skids {
  constructor(scene, uO) {
    const N = this.N = LITE ? 160 : 420, g = new T.BufferGeometry(), ix = []; this.P = new T.BufferAttribute(new Float32Array(N * 24), 3).setUsage(T.DynamicDrawUsage); this.A = new T.BufferAttribute(new Float32Array(N * 16), 2).setUsage(T.DynamicDrawUsage); for (let i = 0; i < N * 2; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', this.P); g.setAttribute('aA', this.A); g.setIndex(ix);
    this.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uO }, ...keepAlpha, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, vertexShader: 'uniform vec3 uO; attribute vec2 aA; varying vec2 q; void main(){ q=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position+uO,1.); }', fragmentShader: 'varying vec2 q; void main(){ float e=1.-smoothstep(.72,1.,abs(q.y)); gl_FragColor=vec4(vec3(.004,.006,.009),e*q.x*.78); }' })); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; scene.add(this.m); this.clear();
  }
  clear() { this.i = 0; this.was = null; this.A.array.fill(0); this.A.needsUpdate = true; this.k = 0; }
  // at: the two tyres in the metres of the place, k how hard they slide
  lay(at, k) {
    if (k < .05) { this.was = null; return; } if (!this.was) { this.was = at.map(p => p.clone()); this.k = 0; return; } if (this.was[0].distanceTo(at[0]) < .55) return; const P = this.P.array, A = this.A.array; const now = Math.min(1, k * 1.3);
    for (let r = 0; r < 2; r++) { t1.copy(at[r]).sub(this.was[r]); t2.set(-t1.z, 0, t1.x).normalize().multiplyScalar(.13); const o = (this.i * 2 + r) * 4; [[this.was[r], -1, this.k], [this.was[r], 1, this.k], [at[r], -1, now], [at[r], 1, now]].forEach(([p, s, w], j) => { const n = (o + j) * 3; P[n] = p.x + t2.x * s; P[n + 1] = p.y + .035; P[n + 2] = p.z + t2.z * s; A[(o + j) * 2] = w; A[(o + j) * 2 + 1] = s; }); this.was[r].copy(at[r]); }
    this.k = now; this.i = (this.i + 1) % this.N; this.P.needsUpdate = this.A.needsUpdate = true; this.m.visible = true;
  }
}

// ---- the clipping points: a lit patch on the inside of every corner. Take the nose across it with the tail out ----
export class Clips {
  constructor(scene, uO) { this.uO = uO; this.scene = scene; this.list = []; }
  build(W) {
    const { n, K, P, D } = W, L = this.list; let a = -1; for (let i = 20; i < W.out - 10; i++) { const c = Math.abs(K[i]) > .0085; if (c && a < 0) a = i; if (a >= 0 && (!c || K[i] * K[a] < 0)) { if (i - a > 9) { const m = (a + i) >> 1; L.push({ i: m, side: -Math.sign(K[m]), hit: 0, on: 0 }); } a = c ? i : -1; } }
    const g = new T.BufferGeometry(), Q = [], A = [], ix = []; L.forEach((c, k) => { for (let j = 0; j <= 6; j++) { const i = c.i - 3 + j, o = 3 * i, x = -D[o + 2], z = D[o]; for (const [r, e] of [[W.W - 4.6, -1], [W.W - .45, 1]]) { Q.push(P[o] + x * c.side * r, P[o + 1] + .05, P[o + 2] + z * c.side * r); A.push(e, j / 6, k); } if (j < 6) { const b = k * 14 + j * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } });
    g.setAttribute('position', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('aA', new T.Float32BufferAttribute(A, 3)); g.setIndex(ix); this.u = { uO: this.uO, uT: { value: 0 }, uC: { value: L.map(() => new T.Vector2()) } };
    this.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, ...keepAlpha, blendDst: T.OneFactor, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16, vertexShader: `uniform vec3 uO; uniform vec2 uC[${L.length}]; attribute vec3 aA; varying vec3 q; varying vec2 c; void main(){ q=aA; c=uC[int(aA.z+.5)]; gl_Position=projectionMatrix*viewMatrix*vec4(position+uO,1.); }`, fragmentShader: 'uniform float uT; varying vec3 q; varying vec2 c; void main(){ float x=abs(q.x),e=smoothstep(.80,.93,x)*(1.-smoothstep(.97,1.,x)); float y=q.y*6.-uT*2.2+abs(q.x)*.8,ch=smoothstep(.30,.36,abs(fract(y)-.5))*(1.-smoothstep(.75,.85,x)); float f=smoothstep(0.,.10,q.y)*smoothstep(1.,.90,q.y); vec3 col=mix(vec3(1.5,.52,.05),vec3(.25,1.7,1.3),c.x); gl_FragColor=vec4(col*(e*.9+ch*.42+c.x*.35*c.y)*f*c.y,1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 4; this.m.visible = false; this.scene.add(this.m);
  }
  clear() { for (const c of this.list) c.hit = c.on = 0; }
  // returns true at the moment a clip is taken
  step(dt, s, lat, slip) { let got = false; this.u.uT.value += dt; this.list.forEach((c, k) => { const near = c.i - s; c.on = lerp(c.on, near < 42 && near > -7 ? 1 : 0, ease(4, dt)); if (!c.hit && Math.abs(near) < 2.6 && slip > .16 && lat * c.side > 8.5 - 5.4) { c.hit = 1; got = true; } this.u.uC.value[k].set(c.hit, c.on * (1 - .0 * c.hit)); }); return got; }
}

// ---- the other one: a car that waits below the shop and wants to be down first. It knows the road, and it is not perfect ----
export class Rival {
  constructor(N) { this.N = N; this.reset(); }
  reset() { Object.assign(this, { s: LAND + 13, sp: 0, lat: -2.6, beta: 0, spin: 0, roll: 0, ahead: true, said: 0, bump: 0, p: v(), q: new T.Quaternion(), wheel: 0, brake: 0, off: 0, go: false, aside: 0 }); }
  step(dt, f, b) {
    const W = this.N.hill, i = clamp(Math.floor(this.s), 1, W.n - 9); this.bump = Math.max(0, this.bump - dt); if (!f.fly) this.go = true; const gap = (this.s - f.s) * W.STEP, bend = W.K[Math.min(i + 5, W.n - 1)]; let want = this.go ? 68 - Math.min(15, Math.abs(bend) * 620) + clamp((16 - gap) * .28, -18, 16) : 0; if (this.s > W.out - 2) { this.aside ||= f.lat > 0 ? -1 : 1; want = this.s > W.out + 13 ? 0 : 14; } this.brake = want < this.sp - 1.5 ? 1 : 0; this.sp += clamp(want - this.sp, (this.aside ? -58 : -27) * dt, 24 * dt);       /* home: it pulls over and lets you by */ this.s = Math.min(this.s + this.sp * dt / W.STEP, W.n - 3);
    this.off = lerp(this.off, 0, ease(1.4, dt)); this.lat = lerp(this.lat, this.aside ? this.aside * 6.3 : clamp(-W.K[Math.min(i + 7, W.n - 1)] * 190, -4.8, 4.8) + 1.1 * Math.sin(this.s * .05), ease(1.6, dt)) + this.off * dt; this.lat = clamp(this.lat, -W.W + 1.1, W.W - 1.1);
    const o = 3 * i, t = this.s - i, P = W.P, D = W.D, L = k => lerp(P[o + k], P[o + 3 + k], t), dx = lerp(D[o], D[o + 3], t), dz = lerp(D[o + 2], D[o + 5], t), dy = D[o + 1], w = bend * this.sp; this.beta = lerp(this.beta, Math.abs(w) > .34 ? clamp(w * .72, -.8, .8) : 0, ease(3.4, dt)); this.p.set(L(0) - dz * this.lat, L(1), L(2) + dx * this.lat); this.roll = lerp(this.roll, clamp(-w * this.sp * .0021, -.09, .09), ease(6, dt)); this.q.setFromEuler(E.set(Math.atan(dy), Math.atan2(-dx, -dz) + this.beta, this.roll, 'YXZ')); this.spin += this.sp / .32 * dt; this.wheel = clamp(-this.beta * .8 + bend * 3, -.6, .6);
    // door to door
    if (f.fly || !b) return null; const ds = (this.s - f.s) * W.STEP, dl = this.lat - f.lat; if (Math.abs(ds) < 4.3 && Math.abs(dl) < 2.0) { const k = Math.sign(dl || 1), push = 2.0 - Math.abs(dl), c = Math.floor(f.s) * 3; b.p.x += D[c + 2] * k * push * .5; b.p.z -= D[c] * k * push * .5; this.lat += k * push * .5; this.off += k * 3; if (ds > 1.5) { f.sp *= .985; this.sp += 1.2; } if (!this.bump) { this.bump = .7; return 'bump'; } }
    if (this.ahead && ds < -3.5) { this.ahead = false; return 'past'; } if (!this.ahead && ds > 5) { this.ahead = true; return 'behind'; } return null;
  }
}
