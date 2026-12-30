// Through the sea and into the night: a tunnel mouth on the hill, the glass tunnel under water, the launch out of the sea,
// and the drift down the night hill to the tunnel home. Claude's half: riding, driving, camera and changes of place.
// What it all looks like is Astra's: seatube.js, nighthill.js, driftcar.js. The lines come from tools/make_night.py.
import { kb, gp } from './keys.js';
import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';
import { Way, ride } from './climb.js';
import { CRUISE } from './bike.js';
import { realm, hash, height, raw, laneX, lane, summitX, towerAt, seaAt, cityMask, peakAt, wallZ, wallBefore, wallsPassed, biome } from './terrain.js';
import { SeaTube } from './seatube.js';
import { NightHill } from './nighthill.js';
import { DriftCar } from './driftcar.js';
import { DUSK } from './dusk.js';
import { Mouth } from './mouth.js';
import { Drift, Skids, Clips, Rival, FLY, LAND } from './drift.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = (r, g, b) => new T.Color(r, g, b), UP = v(0, 1, 0), q1 = new T.Quaternion(), E = new T.Euler(), t1 = v(), t2 = v();
export const LIGHT = {
  tube: { sun: v(.12, .97, .20).normalize(), c: C(.42, 1.35, 1.60), amb: C(.05, .27, .38), gnd: C(.01, .08, .13), zen: C(.004, .09, .15), mid: C(.002, .07, .13), hor: C(.004, .11, .18), night: .55, glow: 0, exp: 1.02, sat: 1.14, bloom: .24 },
  night: { sun: v(.055, .20, -.97).normalize(), c: C(1.55, .42, .40), amb: C(.095, .040, .165), gnd: C(.030, .010, .060), zen: C(.010, .006, .050), mid: C(.090, .018, .150), hor: C(.62, .11, .24), night: .75, glow: 0, exp: 1.06, sat: 1.12, bloom: .36 } };
const EYE = v(-8, 11.5, 18), PITCH = -9.4 * Math.PI / 180, FOV = 46;       // the user's own picture of the hill: where it is seen from
const BURST = 60, STRIP = 185;       // points of the tunnel: where the glass breaks behind you, and where the boosters begin

// The way home. The last tunnel runs on under the mountain, swings once to the left and falls with our own hill, so that the
// land lies in its end like a picture, and throws you out over it. BOW: points behind its mouth where the new stretch begins, HOME: where it comes out
const BOW = 18, HOME = 76;
function longer(P, out) {
  const Q = Array.from(P.slice(0, 3 * (out + BOW + 1))), n = HOME - BOW, S = 4; let [x, y, z] = Q.slice(-3);
  for (let k = 1; k <= n; k++) { const u = k - .5, w = clamp((u - 1) / 38, 0, 1), a = .24 * Math.sin(Math.PI * w) ** 2, g = lerp(-.006, -.15, ss(4, 28, u)) + .07 * ss(n - 4, n - .5, u); x -= Math.sin(a) * S; z -= Math.cos(a) * S; y += g * S; Q.push(x, y, z); } return Float32Array.from(Q);
}

// the red light the tail lamps leave behind in the wet air
class Streak {
  constructor(scene, N = 26) {
    this.N = N; this.l = [[], []]; const g = new T.BufferGeometry(), ix = []; this.P = new T.BufferAttribute(new Float32Array(N * 12), 3).setUsage(T.DynamicDrawUsage); this.A = new T.BufferAttribute(new Float32Array(N * 8), 2).setUsage(T.DynamicDrawUsage); for (let r = 0; r < 2; r++) for (let i = 0; i < N - 1; i++) { const a = (r * N + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setAttribute('position', this.P); g.setAttribute('aA', this.A); g.setIndex(ix);
    this.u = { uK: { value: 0 } }; this.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, ...keepAlpha, blendDst: T.OneFactor, depthWrite: false, vertexShader: 'attribute vec2 aA; varying vec2 q; void main(){ q=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float uK; varying vec2 q; void main(){ float d=abs(q.y),c=exp(-d*d*9.)*(1.-d),h=exp(-d*d*60.); float a=(1.-q.x)*(1.-q.x)*smoothstep(0.,.05,q.x); gl_FragColor=vec4((vec3(1.35,.03,.10)*c*.75+vec3(1.1,.20,.30)*h*.45)*a*uK,1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.visible = false; scene.add(this.m);
  }
  step(dt, on, at, org, cam, k) {
    this.u.uK.value += ((on ? k : 0) - this.u.uK.value) * ease(5, dt); this.m.visible = this.u.uK.value > .02; if (!this.m.visible) { this.l[0].length = this.l[1].length = 0; return; } const N = this.N, P = this.P.array, A = this.A.array;
    for (let r = 0; r < 2; r++) { const L = this.l[r]; for (const p of L) p.t += dt; if (L[0] && L[0].p.distanceTo(at[r]) > 40) L.length = 0; L.unshift({ p: at[r].clone(), t: 0 }); while (L.length > N || L.length > 2 && L[L.length - 1].t > .42) L.pop();
      for (let i = 0; i < N; i++) { const j = Math.min(i, L.length - 1), p = L[j], n = L[Math.min(j + 1, L.length - 1)], m = L[Math.max(0, j - 1)]; t1.copy(m.p).sub(n.p); t2.copy(p.p).sub(org); const c = t2.clone().sub(cam); c.cross(t1); if (c.lengthSq() < 1e-8) c.set(0, 1, 0); c.normalize().multiplyScalar(.13); for (const s of [0, 1]) { const o = ((r * N + i) * 2 + s), g = s ? 1 : -1; P[o * 3] = t2.x + c.x * g; P[o * 3 + 1] = t2.y + c.y * g; P[o * 3 + 2] = t2.z + c.z * g; A[o * 2] = Math.min(1, p.t / .42); A[o * 2 + 1] = g; } } }
    this.P.needsUpdate = this.A.needsUpdate = true;
  }
}

export class Night {
  constructor(h) { this.h = h; this.ready = false; this.where = ''; this.uO = { value: v() }; this.o = v(); this.t = 0; }
  // built piece by piece while you ride on the hill
  *parts(d) {
    const h = this.h, F = (a, k) => Float32Array.from(a, x => x / k); this.tube = new Way(8, 10, 102, 50); this.tube.set(F(d.tube.p, 10)); this.tube.in = d.tube.in; this.tube.burst = d.tube.burst; this.tube.strip = STRIP; this.tube.help = .12; this.hill = new Way(d.hill.W, d.hill.step, 50); this.info = { city: d.hill.city, plain: d.hill.plain }; this.hill.set(longer(F(d.hill.p, 100), d.hill.out)); this.hill.out = d.hill.out; this.hill.help = .12; this.info.tail = d.hill.out + BOW; yield;
    this.sea = new SeaTube(h.near, this.uO); this.sea.build(this.tube.P, this.tube.n, 8, d.tube.in, d.tube.burst); this.sea.visible = false; yield; this.land = new NightHill(h.near, this.uO); this.land.build(this.hill.P, this.hill.n, d.hill.W, d.hill.out, d.land, this.info); this.land.visible = false; yield; this.car = new DriftCar(h.near); this.car.build?.(d.car); this.car.visible = false; yield; this.car2 = new DriftCar(h.near, 1); this.car2.build?.(d.car); this.car2.visible = false; this.other = new Rival(this); this.skids = new Skids(h.near, this.uO); this.clips = new Clips(h.near, this.uO); this.clips.build(this.hill); if (d.Flood) { this.water = new d.Flood(h.near, this.uO); this.water.build(this.tube.P, this.tube.n, 8); this.water.visible = false; } this.jets = this.leaks(); yield; this.door(); this.red = new Streak(h.near); this.gO = { value: v() }; this.gate = new Mouth(h.near, this.gO); this.gate.build(); this.ends(); yield;
    h.ready([...(this.sea.m || []), ...(this.land.m || []), ...(this.car.m || []), ...(this.water?.m || []), ...this.shut2, this.gleam, this.skids.m, this.clips.m, this.red.m], true); h.ready(this.gate.m || []); const roofed = (W, top) => Object.assign(Object.create(W), { hold(b, dt, turn) { W.hold(b, dt, turn); const up = b.p.y - W.y - W.q.h; if (W.riding && up > top) for (const w of [b.vel, b.hip.v, b.chest.v]) w.y = Math.min(w.y, W.D[3 * W.q.i + 1] * Math.hypot(w.x, w.z)); } }); this.place = roofed(this.tube, 7.6); this.under = roofed(this.hill, 4.6); this.ready = true;
  }
  // The way into the night: the striped sun stands in the end of the tunnel. When it fills the picture you are through, and it is the sun of the other world
  door() {
    const W = this.tube, i = 3 * (W.burst + 1), P = W.P, D = W.D, u = this.uD = { uO: this.uO, sunN: this.land.u.sunN, hz: { value: 1 }, clockN: this.land.u.clockN, at: { value: v(P[i], P[i + 1], P[i + 2]) }, uK: { value: 1 } }, m = this.gleam = new T.Mesh(new T.PlaneGeometry(24, 24), new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: 'uniform vec3 uO,at; varying vec2 q; void main(){ q=position.xy/9.1; gl_Position=projectionMatrix*viewMatrix*vec4(mat3(modelMatrix)*position+at+uO,1.); }', fragmentShader: DUSK + 'uniform float uK; varying vec2 q; void main(){ vec4 s=disc(q); float l=length(q); vec3 c=mix(vec3(.62,.05,.30),vec3(.10,.012,.16),smoothstep(.9,1.35,l)); gl_FragColor=vec4(mix(c,s.rgb,s.a)*uK,1.); }' }));
    const d = v(D[i], D[i + 1], D[i + 2]).normalize(); m.quaternion.setFromUnitVectors(v(0, 0, 1), d.clone().negate()); m.updateMatrixWorld(); u.at.value.addScaledVector(v(0, 1, 0).addScaledVector(d, -d.y).normalize(), 3.4); m.frustumCulled = false; m.visible = false; this.h.near.add(m); for (const c of [this.car, this.car2]) { c.u.sunN = this.land.u.sunN; for (const x of c.m) x.material.uniforms.sunN = this.land.u.sunN; }
  }
  get on() { return this.where === 'tube' || this.where === 'night'; }
  // the demo rides itself (key Z): down the middle of the tunnel and round the jets, then the car
  pilot(I) { const b = this.h.bike, f = b.free; if (f?.kind === 'drift') return f.pilot(I, b); const W = this.where === 'tube' ? this.tube : this.hill, j = this.where === 'tube' && this.jets.find(j => j.i > W.s - .5 && j.i < W.s + 16), e = (j && this.front !== null ? -j.side * 3.6 : 0) - W.q.lat, o = 3 * W.q.i, c = b.vel.length() || 1, off = W.riding ? (b.vel.x * -W.D[o + 2] + b.vel.z * W.D[o]) / c : 0; return Object.assign(I, { steer: clamp(e * .10 - off * 3.2, -1, 1), gas: 1, brake: 0, lean: 0, side: 0, boost: this.near > .6, preload: false, trick: null }); }
  // the push of the arrows, for the camera and the flames
  get calm() { return this.where === 'tube' && !this.rush; }           // the sea is for looking: no speed lines in there
  get rush() { return this.where === 'tube' && this.tube.s > this.tube.strip ? 1 : 0; }

  // where the sea shoots in through the walls: on one side of the road, so there is always a way past
  leaks() { const L = []; let i = BURST + 14, k = 0; while (i < STRIP - 6) { const h = hash(k, 7, 91); L.push({ i, side: k && h < .3 ? L[k - 1].side : k % 2 ? 1 : -1, on: 0, hit: 0 }); i += (k < 4 ? 13 : 10) + Math.floor(3 * h); k++; } return L; }
  dive() {
    const h = this.h, b = h.bike, W = this.tube; this.where = 'tube'; this.t = 0; this.land.visible = this.car.visible = this.car2.visible = false; this.sea.visible = true; this.o.set(0, 0, 0); Object.assign(W, { x: 0, y: 0, z: 0, on: true, riding: false, s: -1, last: 1, flew: false }); realm.on = this.place; b.top = 84; b.free = b.suit = null; this.dry();
    const s = clamp(b.vel.length(), 45, 80); b.reset(W.P[6], W.P[8], 0, s, W.P[7]); h.arrive(false, 0); h.settle(); h.dim(1, 1.1); this.told = this.fast = false; h.snd.play('whoosh', .8, .55); h.snd.hush(.55, 1, 1.2);
  }
  dry() { this.front = null; this.crack = 0; this.near = 0; this.cut = 0; for (const j of this.jets) j.on = j.hit = 0; if (this.water) this.water.visible = false; this.h.live(null); this.tube.help = .12; }
  sail(dt, playing) {
    const h = this.h, b = h.bike, W = this.tube; this.t += dt; if (!playing) return; if (!this.told && this.t > 1.3) { this.told = true; h.place('water', 'The Sea Tunnel', 'Ride under'); }
    if (this.rush) { if (!this.fast) { this.fast = true; h.live(null); if (this.front !== null) { h.add(5000, 30, 'Outran the sea'); b.refill(1); } h.snd.play('ignite', .8, .8); h.snd.play('jet', .7, .9); h.kick(1); h.word('Go!', b.p); } if ((this.beat = (this.beat || 0) - dt) < 0) { this.beat = .26; h.kick(.45); h.snd.play('whoosh', .32, 1 + .012 * (W.s - STRIP)); h.shake(.10); } }
    this.flood(dt); if (b.p.y < -140 || !W.riding && this.t > 2 && !b.crashed && b.p.y - W.y < W.P[3 * W.last + 1] - 20) return this.again(); if (W.s > W.burst - .6 || W.flew || b.p.y > 4) this.leap();
  }
  // The glass gives way behind you and the sea comes after you. front: the point the water has reached
  flood(dt) {
    const h = this.h, b = h.bike, W = this.tube, s = W.s, e = this.trip.eye; if (s < 0 && this.front === null) return;
    if (this.front === null) {
      if (s > BURST - 13 && this.crack < 3 && s > BURST - 13 + this.crack * 4.4) { h.snd.play('smash', .22 + .16 * this.crack, .55 - .06 * this.crack, 0); h.shake(.25 + .15 * this.crack); this.crack++; if (this.crack === 1) h.note('The glass is breaking', 'Hold on'); } if (s < BURST) return;
      // one look back, from in front of the bike, while the tunnel fills behind it
      this.front = s - 4.6; this.cut = 1.35; W.help = 1; h.snd.play('smash', .9, .7); h.snd.play('crash', .8, .8); h.snd.play('splash', .9, .6); h.shake(1.2); h.kick(.25); if (this.water) this.water.visible = true;
    }
    if (this.cut > 0) { this.cut -= dt; const i = 3 * W.q.i, yaw = Math.atan2(-W.D[i], -W.D[i + 2]); e.k = 1; e.out = 0; e.q.setFromEuler(E.set(-.06, yaw + Math.PI + .16, 0, 'YXZ')); e.off.set(.9, 1.0, 5.4 + (1.35 - this.cut) * .8); e.rest.copy(e.off); e.fov = e.wide = 74; if (this.cut <= 0) { e.k = 0; W.help = .12; h.note('The water is coming', 'Ride for it'); } }
    // the water keeps its distance to a rider who rides well, and closes in on one who does not
    const gap = Math.max(s, W.last) - this.front, near = this.near = clamp(1 - (gap - 1.5) / 9, 0, 1); this.front += (this.cut > 0 ? 100 : this.rush ? 113 : clamp(102 + (gap - 5.4) * 3.6, 86, 132)) * dt / 10; h.shake(.05 + .22 * near * near); if ((this.roar = (this.roar || 0) - dt) < 0) { this.roar = lerp(.9, .42, near); h.snd.play('splash', .16 + .5 * near, .42 + .25 * Math.random()); }
    if (!this.rush && this.cut <= 0 && W.riding && Math.abs(W.q.lat) > 6 && b.grounded) for (const w of [b.vel, b.hip.v, b.chest.v]) w.multiplyScalar(1 - 1.1 * dt);       // along the wall stands water: it holds you back
    if (!this.rush) h.live('Water', Math.max(0, Math.round(gap * 10)) + ' m', near > .75 ? 2 : near > .5 ? 1 : 0);
    for (const j of this.jets) { const d = j.i - s; j.on = lerp(j.on, d < 24 && d > -12 ? 1 : 0, ease(d < 24 ? 5 : 9, dt)); if (d < 20 && !j.said) { j.said = 1; h.snd.play('hiss', .28, .7); } if (!j.hit && Math.abs(d) < .8 && W.riding && b.p.y - W.y - W.q.h < 5) { if (W.q.lat * j.side > -.4) { j.hit = 1; const o = 3 * W.q.i, x = -W.D[o + 2], z = W.D[o]; for (const w of [b.vel, b.hip.v, b.chest.v]) { w.multiplyScalar(.70); w.x -= x * j.side * 13; w.z -= z * j.side * 13; } h.shake(.9); h.flash(.22); h.snd.play('splash', .9, .8); h.fx().add(7, b.p, t2.copy(b.vel).multiplyScalar(.5), .10, .9, LITE ? 18 : 46, 16); } else if (W.q.lat * j.side < -.4 && W.q.lat * j.side > -3.4) { j.hit = 2; h.add(400, 6, 'Dodged'); } } }
    if (gap < .35 && !this.rush) { h.live(null); h.flash(.5); h.snd.play('splash', 1, .5); h.slam('Swept away', 'Ride for the light', 'bad'); this.again(); }
  }
  again() {
    if (this.where !== 'tube') { const b = this.h.bike, r = this.hill.back(); b.reset(r.x, r.z, r.yaw, 45, r.y); b.boost = Math.max(b.boost, .6); this.h.settle(); this.h.dim(1, .5); return; }
    const b = this.h.bike, W = this.tube; if (this.front !== null && !this.rush) { W.s = Math.max(W.s, W.last); W.s = Math.max(BURST + 4, W.s - 14); this.front = W.s - 14; for (const j of this.jets) if (j.i > W.s) j.hit = 0; } const r = W.s >= 0 ? W.back() : { x: W.P[6], z: W.P[8], yaw: 0, y: W.P[7] }; b.reset(r.x, r.z, r.yaw, 86, r.y); b.boost = Math.max(b.boost, .6); this.h.settle(); this.h.dim(1, .5); }
  // out of the water, into the night
  leap() {
    const h = this.h, b = h.bike, W = this.hill; this.where = 'night'; this.t = 0; this.tube.off(); this.dry(); this.sea.visible = false; this.land.visible = this.car.visible = this.car2.visible = true; this.other.reset(); this.skids.clear(); this.clips.clear(); this.clips.m.visible = true; this.settle(); Object.assign(W, { on: true, riding: false, flew: false, last: 0, s: 0 }); realm.on = W; b.top = CRUISE; b.boost = 1; b.suit = null; b.crashed = false; const f = b.free = new Drift(this); f.move(0, b); this.told = this.turned = this.shut = this.over = this.apart = false; this.hint = 0;
    h.arrive(false, 0); h.settle(); h.wander(true); this.land.arrive(0); h.snd.play('splash', 1, .7); h.snd.play('crash', .35, .6); h.snd.play('whoosh', .9, .7); h.snd.hush(1, 1, 1.5); h.shake(1); h.kick(1); const e = this.trip.eye; e.k = 1; e.out = 0; e.q.setFromEuler(E.set(.05, 0, 0)); e.off.set(0, 1.5, 7.5); e.fov = 74; e.wide = 0; this.cam(0);
    for (let i = 0; i < 3; i++) h.fx().add(7, t1.copy(b.p).add(v(0, -3, -6)), v(0, 18, -40), .085, 1.5, LITE ? 40 : 120, 30);
  }
  // First behind the rider, then round the machine while it turns into a car, then the picture of the hill with the car dropping
  // into it. By the time the wheels touch, the camera is on its way behind the car: from there on you drive
  cam(dt) {
    const b = this.h.bike, f = b.free, e = this.trip.eye; if (!f || !e.k) return; const t = this.t, tall = this.h.cam().aspect < 1, near = ss(.35, 1.1, t) * (1 - ss(2.6, 3.6, t)), a = -.66 * ss(1.0, 2.7, t) + .05 * Math.sin(t), R = lerp(8.4, tall ? 8.2 : 6.3, near), w = ss(2.75, 3.95, t), P = v(Math.sin(a) * R, lerp(2.2, 1.25, near), Math.cos(a) * R).add(b.p), Eye = v(this.hill.x + EYE.x, this.hill.y + EYE.y, this.hill.z + EYE.z); if (tall) Eye.x -= 1.5; P.lerp(Eye, w);
    const q = q1.setFromEuler(E.set(lerp(-.10 - .07 * near, PITCH, w), lerp(a, tall ? .12 : 0, w), .05 * near, 'YXZ')); e.q.copy(q); e.off.copy(P).sub(b.p).applyQuaternion(q1.copy(q).invert()); e.rest.copy(e.off); e.fov = lerp(lerp(76, tall ? 74 : 58, near), tall ? 78 : FOV, w); e.wide = e.fov; if (t > FLY - .45 && !e.out) e.out = .85;
  }
  drive(dt, playing) {
    const h = this.h, b = h.bike, f = b.free; this.t += dt; if (this.t < 7.5 && this.where === 'night') this.land.arrive(this.t); if (f?.kind !== 'drift') return this.run(playing); if (!f.fly && f.s > 40) this.prepare(); this.cam(dt);
    if (!this.turned && f.build > .35) { this.turned = true; h.snd.play('wreck', .22, 1.7); h.snd.play('rev', .8, .8); h.kick(.5); } if (!this.shut && f.build >= 1) { this.shut = true; h.snd.play('land', .7, 1.4); h.snd.play('ignite', .6, 1.1); h.shake(.4); } if (!this.told && this.t > 3.4) { this.told = true; h.place('neon', 'Midnight Hill', 'First one down wins'); }
    if (f.fly) return; if (f.t2 > 1.6 && !this.hint) { this.hint = 1; h.note(`Steer and tap ${document.body.classList.contains('pad') ? gp(0) : document.body.classList.contains('touch') ? 'Drift' : kb('Space')}`, 'Kick the tail out'); } if (this.hint === 1 && f.t2 > 7) { this.hint = 2; h.note('Steer against it', 'Catch the car'); } if (f.wrong > 1.6) { f.wrong = -3; h.note('Wrong way', document.body.classList.contains('pad') || document.body.classList.contains('touch') ? 'Turn round' : kb('KeyR') + ' puts you back'); }
    // rubber, smoke, clipping points, the other car
    const at = [-1, 1].map(s => v(s * .78, 0, 1.31).applyQuaternion(b.q).add(b.p)); for (const p of at) { p.y = b.p.y - .55; p.x -= this.hill.x; p.y -= this.hill.y; p.z -= this.hill.z; } this.skids.lay(at, Math.max(f.smoke, b.input.brake > .5 && f.sp > 12 ? .5 : 0));
    if (f.smoke > .1 && (this.puff = (this.puff || 0) - dt) < 0) { this.puff = .020; for (const s of [-1, 1]) h.fx().add(10, t1.set(s * .74, -.38, 1.35).applyQuaternion(b.q).add(b.p), t2.copy(b.vel).multiplyScalar(.16).add(v(0, .7, 0)), .30 + .42 * f.smoke, 1.25, 1, 2.0); }
    if (this.clips.step(dt, f.s, f.lat, f.slide ? Math.abs(f.beta) : 0)) { const k = 1000 * f.mult; f.pts += k; b.refill(.25); h.add(k, 10, 'Clip'); h.snd.play('cheer', .22, 1.1); h.kick(.3); }
    const r = this.other.step(dt, f, b); if (this.over && r !== 'bump') { } else if (r === 'past') { h.add(2500, 18, 'Overtake'); b.refill(.4); h.snd.play('whoosh', .5, .8); h.note('You are', 'In front'); } else if (r === 'behind') h.note('You are', 'Second'); else if (r === 'bump') { h.snd.play('wreck', .25, 1.4); h.shake(.35); }
    if (f.run > .25) h.live('Drift' + (f.mult > 1 ? ' ×' + f.mult : ''), (Math.round(f.pts / 10) * 10).toLocaleString('en-US'), Math.abs(f.beta) > .75 ? 2 : Math.abs(f.beta) > .45 ? 1 : 0); else h.live(null);
    if (playing && f.s > this.hill.out) this.finish(f);
  }
  event(e) {
    const h = this.h, b = h.bike; if (e.t === 'thud') { h.snd.play('land', 1, .8); h.snd.play('wreck', .2, 1.3); h.shake(.9); h.kick(.7); h.impact(1); h.ring(t1.copy(b.p).setY(b.p.y - .5), UP, 14, .6, 1); }
    else if (e.t === 'scrape') { h.snd.play('wreck', .12 + .3 * e.k, 1.5); h.shake(.35 * e.k); h.fx().add(11, t1.set(e.side * .95, -.1, -.9).applyQuaternion(b.q).add(b.p), t2.copy(b.vel).multiplyScalar(.6), .07, .5, 14, 11); }
    else if (e.t === 'tap') { h.add(500 * b.free.mult, 8, 'Rail kiss'); h.snd.play('wreck', .12, 1.8); h.fx().add(11, t1.set(e.side * .8, -.1, 2.1).applyQuaternion(b.q).add(b.p), t2.copy(b.vel).multiplyScalar(.6), .07, .5, 12, 10); }
    else if (e.t === 'link') { h.word('×' + e.n, b.p); b.refill(.12); h.kick(.25); }
    else if (e.t === 'lost') { h.live(null); h.note('Hit the rail', 'Drift lost'); }
    else if (e.t === 'drift') { h.add(e.pts, Math.min(34, 6 + e.pts / 200), e.time > 6 ? 'Monster drift' : e.time > 3 ? 'Long drift' : 'Drift'); b.refill(Math.min(.6, .12 + e.time * .08)); if (e.time > 3) h.snd.play('cheer', .35); }
  }
  // ---- home ----
  // Where on our hill the last tunnel comes out: further down from where you went in, on open green land, with a free flight and a wide view
  outlet() {
    const f = this.from, n0 = wallsPassed(f.x, f.z), sun = 58, L = []; let best = null, top = -1e9;
    raw(() => {
      for (let k = 0; k < 24; k++) for (const o of [0, 70, -70, 140, -140, 230, -230, 340, -340, 470, -470]) {
        const z = f.z - 180 - 38 * k, x = f.x + o, B = biome(x, z - 60), wild = B.sand + B.snow + B.sea + .7 * B.wood; if (wallsPassed(x, z - 260) !== n0 || Math.abs(z - wallZ(x, wallBefore(z))) < 330 || towerAt(x, z) || seaAt(x, z - 60) > .02 || seaAt(x, z - 160) > .02 || cityMask(x, z) > .05 || cityMask(x, z - 300) > .05) continue;
        let y = -1e9; for (const a of [-9, 0, 9]) for (const c of [0, -5, -12]) y = Math.max(y, height(x + a, z + c)); y += 2.6; const drop = y - height(x, z - 4); let t = 0, low = 1e9; while (t < 4.5) { t += .15; const Z = z - sun * t, Y = y - 5 * t - 10.5 * t * t; let g = -1e9; for (const a of [-7, 0, 7]) g = Math.max(g, height(x + a, Z)); if (Y < g) break; if (t < 1) low = Math.min(low, Y - g); } if (t < 1) continue;
        let view = 0; for (const d of [140, 220, 330, 470, 640, 850]) if (height(x, z - d) < y - .05 * d) view++; const s = view * 1.3 + 3 * Math.min(t, 2.4) - 6 * wild - .35 * Math.max(0, drop - 4) - .0014 * Math.abs(o) - .0008 * (f.z - z); if (s > top) { top = s; best = { x, y, z }; }
      }
      best ||= { x: f.x, y: height(f.x, f.z - 300) + 6, z: f.z - 300 };
    }); return best;
  }
  // Puts the whole night hill where its last tunnel ends at that place. So nothing has to jump when the worlds change: they already fit
  settle() {
    const W = this.hill, e = 3 * (W.n - 1), at = this.outlet(); W.x = at.x - W.P[e]; W.y = at.y - W.P[e + 1]; W.z = at.z - W.P[e + 2]; this.edge = at.z; const m = 3 * (W.out + 34); this.warm = this.h.warm(W.x + W.P[m], W.z + W.P[m + 2]); this.tail = true; this.shine(this.h.day());
    this.land.u.dayAt.value = 4 * (W.n - 1); this.land.u.exitP.value.set(W.P[e], W.P[e + 1], W.P[e + 2]);
  }
  // the daylight outside, for the walls of the tunnel and the glare at its end
  shine(A) { const u = this.land.u, k = 1 - .93 * A.night; u.dayS.value.copy(A.sun); u.dayC.value.copy(A.c); u.dayA.value.copy(A.amb).lerp(A.hor, .5).multiplyScalar(.9 + .3 * k); this.uV.uTop.value.copy(A.mid).lerp(A.hor, .72).multiplyScalar(1.25); this.uV.uMidC.value.setRGB(1.75, 1.72, 1.55).multiplyScalar(k + .05); this.uV.uLow.value.setRGB(.42, .72, .20).multiplyScalar(k + .04); }
  // a little of the hill is made ready with every picture while you drive down the city
  prepare() { if (!this.warm) return; const t = performance.now(), lim = LITE ? 2.2 : 1.8; do if (this.warm.next().done) { this.warm = null; return; } while (performance.now() - t < lim); }
  // the glare at the end of the tunnel, the dark behind you, and the roof that keeps the sun off you until you are out
  ends() {
    const W = this.hill, n = W.n - 1, P = W.P, arch = (r, h) => { const s = new T.Shape(); s.moveTo(r, -.35); for (let i = 1; i <= 28; i++) s.lineTo(r * Math.cos(i * Math.PI / 28), h * Math.sin(i * Math.PI / 28) - .35); return new T.ShapeGeometry(s, 1); }, vs = 'uniform vec3 uO,at; varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(position+at+uO,1.); }';
    this.uV = { uO: this.uO, at: { value: v(P[3 * n], P[3 * n + 1], P[3 * n + 2] - .4) }, uK: { value: 1 }, uTop: { value: C(1, 1, 1) }, uMidC: { value: C(1, 1, 1) }, uLow: { value: C(1, 1, 1) } };
    this.veil = new T.Mesh(arch(9.4, 8.2), new T.ShaderMaterial({ uniforms: this.uV, ...keepAlpha, side: T.DoubleSide, depthWrite: false, vertexShader: vs, fragmentShader: 'uniform float uK; uniform vec3 uTop,uMidC,uLow; varying vec2 q; void main(){ float y=q.y; vec3 c=mix(uLow,uMidC,smoothstep(.4,2.9,y)); c=mix(c,uTop,smoothstep(3.2,7.6,y)); gl_FragColor=vec4(c,uK); }' })); this.veil.renderOrder = -1;
    const c = 3 * (W.out + BOW); this.cap = new T.Mesh(arch(9.4, 8.2), new T.ShaderMaterial({ uniforms: { uO: this.uO, at: { value: v(P[c], P[c + 1], P[c + 2] - .1) } }, side: T.DoubleSide, vertexShader: vs, fragmentShader: 'varying vec2 q; void main(){ gl_FragColor=vec4(vec3(.012,.020,.024)+vec3(.03,.012,.002)*exp(-q.y*.4),.75); }' }));
    this.roof = new T.Mesh(new T.BoxGeometry(80, .6, 190), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); this.roof.castShadow = true; this.roof.rotation.x = -Math.atan(.15); this.shut2 = [this.veil, this.cap, this.roof]; for (const m of this.shut2) { m.frustumCulled = false; m.visible = false; this.h.near.add(m); }
  }
  // The race is over at the mouth of the last tunnel. You steer on, the car folds itself away, and you sit on your bike again
  finish(f) {
    const h = this.h, W = this.hill;
    if (!this.over) { this.over = true; const won = !this.other.ahead; h.live(null); this.shine(h.day()); h.add(won ? 15000 : 6000, 40, won ? 'First one down' : 'Down the hill'); if (won) h.snd.play('cheer', .6); h.note(won ? 'You won the race' : 'Second, this time', 'Midnight Hill'); h.snd.play('whoosh', .5, .6); h.snd.hush(.62, 1, 1); }
    if (!f.fold && f.s > W.out + 4) { f.fold = 1; h.snd.play('ignite', .5, 1.1); h.snd.play('rev', .8, 1.1); h.kick(.4); } if (f.fold && !this.apart && f.build < .45) { this.apart = true; h.snd.play('wreck', .2, 1.7); h.kick(.5); } if (f.fold && f.build <= 0) this.unfold(f);
  }
  unfold(f) {
    const h = this.h, b = h.bike, W = this.hill, i = 3 * clamp(Math.floor(f.s), 0, W.n - 2), road = Math.atan2(-W.D[i], -W.D[i + 2]), off = Math.atan2(Math.sin(f.psi - road), Math.cos(f.psi - road)); W.last = i / 3; W.s = f.s; W.FAST = 60; realm.on = this.under; b.free = null; b.reset(b.p.x, b.p.z, Math.abs(off) < .7 ? f.psi : road, Math.max(26, f.sp), b.p.y + .6); b.boost = 1; b.top = 64;
    this.car.visible = this.red.m.visible = this.skids.m.visible = this.clips.m.visible = false; h.wander(false); h.snd.play('land', .5, 1.4); h.shake(.25); h.kick(.6);
  }
  // on the bike, through the last bend and up towards the light
  run(playing) {
    const b = this.h.bike, W = this.hill; if (!playing || b.crashed) return; if (b.p.z < this.edge) { if (this.where === 'night') this.cross(); return this.leave(); } if (b.p.y < W.y + W.P[3 * W.last + 1] - 9) return this.again(); if (this.where === 'night' && W.s > W.out + BOW + 5) this.cross();
  }
  // From here on the hill lies at the end of the tunnel instead of the night. The glare still covers all of the opening, so nobody sees it happen
  cross() { const t = this.trip, h = this.h, b = h.bike; this.where = t.where = 'back'; t.fresh = 0; while (this.warm) this.prepare(); this.land.alone(true); this.car.visible = this.car2.visible = this.red.m.visible = this.skids.m.visible = this.clips.m.visible = false; this.veil.visible = this.cap.visible = this.roof.visible = true; h.enter(b.p.x, this.edge - 5); h.arrive(true); h.fx().still = true; }
  // over the edge: from here on it is our own hill that you come down on
  leave() {
    const t = this.trip, h = this.h, b = h.bike, W = this.hill; realm.on = null; if (ride.on === W) ride.on = null; W.on = W.riding = false; W.FAST = 50; this.where = ''; t.where = 'earth'; t.exit = 1; b.top = CRUISE; b.refill(1); h.live(null); h.fx().still = false; h.snd.hush(1, 1, .5); h.snd.play('whoosh', .9, .75); h.snd.play('wing', .5); h.kick(.8); h.place('grass', 'The Green Hills', 'Back on the');
  }
  // does the sun reach this place through the way out?
  lit(p, d) { if (d.z > -.03) return 0; const W = this.hill, e = 3 * (W.n - 1), t = (this.edge - p.z) / d.z, x = p.x + d.x * t - W.x - W.P[e], y = p.y + d.y * t - W.y - W.P[e + 1] + .35; return y > 0 && Math.hypot(x / 9.22, y / 7.99) < .96 ? 1 - this.uV.uK.value : 0; }
  end() { this.where = ''; this.tail = false; this.warm = null; U.uSink.value.set(0, 0); if (this.tube) { this.tube.off(); this.hill.off(); this.hill.FAST = 50; } ride.on = null; this.h.live(null); if (this.sea) { this.sea.visible = this.land.visible = this.car.visible = this.car2.visible = this.red.m.visible = this.skids.m.visible = this.clips.m.visible = this.gleam.visible = this.veil.visible = this.cap.visible = this.roof.visible = false; if (this.water) this.water.visible = false; } this.trip.eye.k = 0; }
  // the tunnel home belongs to both worlds. Once you are out and look ahead, the hill closes over it
  stub(org) {
    const W = this.hill, cam = this.h.cam(), z = cam.position.z + org.z - this.edge; if (this.where === '' && z < -.6 && (cam.getWorldDirection(t1).z < -.85 || z < -150)) { this.tail = false; U.uSink.value.set(0, 0); this.land.visible = this.veil.visible = this.cap.visible = this.roof.visible = false; return; }
    const far = this.where === 'night'; if (far) this.veil.visible = this.hill.s > W.out - 30 || (this.h.bike.free?.s || 0) > W.out - 30; this.uV.uK.value = far ? 1 : ss(34, 128, z); this.veil.material.depthWrite = far; if (this.where === 'back') this.veil.visible = z > 34; const cut = !far && this.where !== 'tube'; U.uSink.value.set(this.edge - org.z, cut ? 1 : 0); if (cut) this.roof.position.set(W.x + W.P[3 * W.n - 3] + 8 - org.x, W.y + W.P[3 * W.n - 2] + 9.0 + 14.2 - org.y, this.edge + 95 - org.z);
  }
  draw(dt, org, list) {
    if (this.gate) { this.gO.value.set(-org.x, -org.y, -org.z); if (list !== this.list) { this.list = list; this.gate.place(list || []); } if (list?.length) this.gate.step(dt); }
    const W = this.hill, T1 = this.where === 'tube'; if (!this.on && !this.tail) return; this.gleam.visible = T1 && this.tube.s > this.tube.burst - 34; if (T1) this.uO.value.set(-org.x, -org.y, -org.z); else { this.uO.value.set(W.x - org.x, W.y - org.y, W.z - org.z); this.stub(org); if (!this.on) return; } const b = this.h.bike, f = b.free; if (this.where === 'tube') { if (this.gleam.visible) { this.land.u.sunN.value.w = 1.18; this.land.u.clockN.value += dt; } this.sea.step(dt, this.tube.s); if (this.water?.visible !== false && this.front !== null) this.water?.step(dt, { front: this.front, s: this.tube.s, k: this.cut > 0 ? this.near : .32 + .68 * this.near, jets: this.jets }); return; } this.land.step(dt, f?.s ?? W.s, t1.copy(this.h.cam().position).add(org)); if (this.trip.arena) return;
    { const o = this.other, k = this.car2.g; k.position.copy(o.p).add(t1.set(this.hill.x, this.hill.y, this.hill.z)).sub(org); k.quaternion.copy(o.q); this.car2.pose(dt, { steer: o.wheel, spin: o.spin, brake: o.brake, lights: 1, build: 1, roll: 0, pitch: 0, shake: .4, s: o.s * 4, slip: o.beta, boost: 0 }); }
    if (f?.kind !== 'drift') return;
    const g = this.car.g; g.position.copy(b.p).sub(org); g.quaternion.copy(b.q); g.position.add(t1.set(0, -.55, 0).applyQuaternion(b.q)); this.car.pose(dt, { steer: f.wheel, spin: f.spin, brake: f.fly ? 0 : Math.max(b.input.brake || 0, b.input.preload ? .6 : 0), lights: 1, build: f.build, roll: 0, pitch: 0, shake: f.load * f.rpm, s: f.s * 4, slip: f.slip, boost: f.boost ? 1 : 0 });
    this.red.step(dt, !f.fly && f.sp > 12, [-1, 1].map(s => v(s * .56, .22, 2.28).applyQuaternion(b.q).add(b.p)), org, this.h.cam().position, .55 + .45 * Math.min(1, Math.abs(f.beta) + (f.boost ? 1 : 0)));
  }
}

// ---- the mouths of the sea tunnel on our hill: one between every two portals to space, on the same line (js/portal.js), the first one not far from the start ----
const CX = 2600, CZ = 4100;
export class Mouths {
  constructor() { this.at = new Map(); this.show = []; this.near = 1e9; }
  clear() { this.at.clear(); this.show = []; this.px = undefined; this.job = null; this.todo = []; }
  cell(i, j) { const p = this.at.get(i * 100003 + j); if (p !== undefined) return p; const g = this.find(i, j); let q; while (!(q = g.next()).done); return q.value; }
  // looks for a good place, row by row, so the search can be spread over many pictures
  *find(i, j) {
    const key = i * 100003 + j; let p = null; const first = i === 0 && j === -1, z0 = first ? -1480 : (j + .7 + .6 * hash(i, j, 302)) * CZ;
    for (let k = 0, z = z0; k < (first ? 50 : 26) && !p; k++, z -= 42) { raw(() => { for (const o of first ? [130, -130, 200, -200, 300, -300, 420, -420] : [0, 160, -160, 320, -320, 640, -640]) {     // the first one stands beside the way to the first city, not in it
      const x = (first ? summitX(z) : (i + (hash(i, j, 301) - .5) * .7) * CX) + o, L = lane(x, z).i, X = laneX(L, z); if (Math.abs(z - wallZ(X, wallBefore(z))) < 260 || towerAt(X, z) || seaAt(X, z - 30) > .02 || cityMask(X, z) > .06 || peakAt(X, z).h > (first ? 260 : 60)) continue;
      const y = height(X, z), s = Math.max(Math.abs(height(X - 11, z) - y), Math.abs(height(X + 11, z) - y)), a = height(X, z + 26) - y, d = height(X, z - 14) - y; if (s > (first ? 6 : 4.5) || a > (first ? 20 : 14) || a < -4 || d > 1.5 || d < (first ? -10 : -8)) continue; const dx = laneX(L, z - 12) - laneX(L, z + 12); p = { x: X, y, z, yaw: Math.atan2(-dx, 24), slope: d / 14 }; break; } }); if (!p) yield; } if (this.at.size > 400) this.at.clear(); this.at.set(key, p); return p;
  }
  pickOut(b) { const L = []; for (const [i, j] of this.want) { const p = this.at.get(i * 100003 + j); if (p) L.push(p); } const far = q => Math.hypot(q.x - b.p.x, (q.z - b.p.z) * (q.z > b.p.z + 60 ? 3 : 1)), was = this.show; this.show = L.sort((a, c) => far(a) - far(c)).slice(0, 3); if (this.show.length !== was.length || this.show.some((p, i) => p !== was[i])) this.fresh = true; }
  // returns the mouth the rider has just gone into
  update(b, on) {
    this.near = 1e9; if (!on) { if (this.show.length) this.show = []; this.px = undefined; return null; } if (this.px === undefined || Math.hypot(b.p.x - this.px, b.p.z - this.pz) > 150) { this.px = b.p.x; this.pz = b.p.z; this.want = []; for (let i = Math.floor(b.p.x / CX) - 1; i <= Math.floor(b.p.x / CX) + 2; i++) for (let j = Math.floor(b.p.z / CZ) - 3; j <= Math.floor(b.p.z / CZ) + 1; j++) this.want.push([i, j]); const D = ([i, j]) => Math.hypot((i + .5) * CX - b.p.x, (j + .5) * CZ - b.p.z); this.todo = this.want.filter(([i, j]) => this.at.get(i * 100003 + j) === undefined).sort((a, c) => D(a) - D(c)); this.job = null; this.pickOut(b); }
    // about a millisecond of searching in one picture: they are needed long before he gets there
    if (this.job || this.todo?.length) { const t = performance.now(); do { this.job ||= this.find(...this.todo.shift()); if (this.job.next().done) { this.job = null; this.pickOut(b); } } while ((this.job || this.todo.length) && performance.now() - t < .8); }
    for (const p of this.show) { const dx = b.p.x - p.x, dz = b.p.z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw), X = dx * c - dz * s, Z = dx * s + dz * c, d = Math.hypot(dx, dz); if (Z > 0 && d < this.near && -(b.vel.x * dx + b.vel.z * dz) > .86 * d * b.vel.length()) this.near = d; const was = p.last; p.last = Z; if (was !== undefined && was > -4 && was - Z < 40 && Z <= -4 && Math.abs(X) < 7.5 && b.p.y - p.y < 9 && b.p.y - p.y > -4) return p; } return null;
  }
}
