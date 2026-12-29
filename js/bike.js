// Bike and rider physics. The chassis is a rigid body on two sprung wheels. The rider is NOT part of it:
// hips and chest are separate masses held on by leg, arm and spine forces, and every one of those forces
// pushes back on the bike. Leaning, standing, soaking up a landing and being thrown all come from that.
import { Vector3 as V3, Quaternion as Q4, Matrix4 } from '../vendor/three.module.min.js';
import { U as seaClock } from './shared.js';
import { swell } from './swell.js';
import { climb, ride } from './climb.js';
import { realm, surf, surfNormal, height, dirt, smoothstep, seaAt, boostAt, towerAhead, towerAt, plat, FH, deck, deckTop, deckPad, sandAt, floorRamp } from './terrain.js';
import { lev } from './shore.js';
import { sail } from './boat.js';

export const G = 21;                 // metres per second squared; the springs below scale with it
const GS = G / 15;
const ROOF = 46;                       // how fast you may ride along the airliner, on top of its own speed
const DT = 1 / 240, D2R = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const COM = new V3(0, .55, 0);                 // chassis centre of mass in model space
const MB = 106, MH = 46, MC = 32, M = MB + MH + MC;   // bike, hips, chest
const INV_I = new V3(1 / 21, 1 / 19, 1 / 7.5);        // pitch, yaw, roll
const L = 1.48, SAG = .10, TRAVEL = .31, IW = .55;
const v = (x = 0, y = 0, z = 0) => new V3(x, y, z);
const FORK = v(0, .891, .454), REAR = v(0, .985, -.17);
const WHEELS = [
  { c: v(0, .348, -.78).sub(COM), a: FORK, r: .348, k: 14900, cc: 1300, cr: 1700, front: true },
  { c: v(0, .335, .70).sub(COM), a: REAR, r: .335, k: 17700, cc: 1450, cr: 2000, front: false },
];
// rider targets in model space
export const PEG = v(.215, .40, .14), GRIP = v(.35, 1.106, -.308), SEAT_Y = 1.035;
const SIT = { h: v(0, 1.045, .27), lean: 36 }, STAND = { h: v(0, 1.20, .34), lean: 54 };
export const SPINE = .42;
const HULL = [v(.40, 1.12, -.30), v(-.40, 1.12, -.30), v(0, 1.0, .86), v(0, 1.06, -.50), v(.2, .4, .14), v(-.2, .4, .14)].map(p => p.sub(COM));
const BELLY = [v(0, .22, -.24).sub(COM), v(0, .22, .10).sub(COM)];

// What you can ride. Same rigid body and the same rider masses, on other feet: aqua is the bike with its water kit (aqua.js),
// carried by ski and floats, the buggy stands on four sprung wheels and does not lean.
const BW = (x, z, front) => ({ c: v(x, front ? .40 : .43, z).sub(COM), a: v(0, 1, 0), r: front ? .40 : .43, k: 8000, cc: 760, cr: 980, front, share: .5 });
export const KITS = {
  bike: { wheels: WHEELS, inv: INV_I, L, sit: SIT, stand: STAND, seat: SEAT_Y, hull: HULL, belly: BELLY, body: 1, mu: 1, g: [1, 1, 1] },
  aqua: { wheels: WHEELS, inv: INV_I, L, sit: SIT, stand: STAND, seat: SEAT_Y, hull: [], belly: [v(0, .02, -.9).sub(COM), v(0, .02, .8).sub(COM)], body: 1, mu: 1.22, g: [1, 1, 1] },
  boat: { wheels: WHEELS, inv: INV_I, L, sit: { h: v(0, 1.17, .62), lean: 17 }, stand: { h: v(0, 1.17, .62), lean: 17 }, seat: .30, hull: [], belly: [], body: 0, mu: 1, g: [1, 1, 1] },
  buggy: { wheels: [BW(-.80, -1.12, true), BW(-.84, 1.02, false), BW(.80, -1.12, true), BW(.84, 1.02, false)], inv: new V3(1 / 36, 1 / 42, 1 / 24), L: 2.14, sit: { h: v(0, .64, .26), lean: -13 }, stand: { h: v(0, .64, .26), lean: -13 }, seat: .62, hull: [v(.52, 1.62, .1), v(-.52, 1.62, .1), v(0, .62, -1.55), v(.45, .95, 1.3), v(-.45, .95, 1.3)].map(p => p.sub(COM)), belly: [v(0, .24, -.7).sub(COM), v(0, .24, .7).sub(COM)], body: 0, mu: 1.04, g: [1.7, 2.2, 3.2] },
};

const t1 = v(), t2 = v(), t3 = v(), t4 = v(), t5 = v(), f_ = v(), r_ = v(), u_ = v(), n_ = v(), q1 = new Q4(), qi = new Q4(), MX = new Matrix4();

const TAIL = .66, BACK = 8.5;          // how far the tail steps out in a drift (radians), how fast it rolls backwards (metres a second)
export const CRUISE = 115;           // metres a second without boost: how fast every road and hill is ridden. 111 is 400 km/h, and that is what level ground gives
const TRACK = 92;                     // the same on the roads through space, the tunnels and the crater, which are built for it
export class Bike {
  // tank: how long the nitro lasts. may: what the story has not unlocked yet (endless mode: everything is allowed)
  tank = 1; may = () => true;
  constructor() {
    this.p = v(); this.q = new Q4(); this.vel = v(); this.w = v();
    this.hip = { p: v(), v: v() }; this.chest = { p: v(), v: v() };
    this.F = v(); this.T = v();
    this.kind = ''; this.sand = 0; this.fit('bike');
    this.input = { gas: 0, brake: 0, steer: 0, lean: 0, side: 0, preload: false, boost: false, trick: null };
    this.top = CRUISE; this.assist = true; this.kicks = 0; this.events = []; this.eta = 9; this.landN = v(0, 1, 0); this.gn = v(0, 1, 0); this.acc = 0; this.boost = 1;
    this.reset(0, 0);
  }
  fit(kind) { if (kind === this.kind) return; const sp = this.wheels ? this.wheels[1].spin * this.wheels[1].d.r : 0; this.kind = kind; this.K = KITS[kind]; this.hull = null; this.wheels = this.K.wheels.map(d => ({ d, x: SAG, spin: sp / d.r, ang: 0, N: 0, on: false, contact: v(), n: v(0, 1, 0), slip: 0, dirt: 0, vx: 0 })); }
  // change what you ride while moving: place, speed and spin carry over, the rider settles into the new seat
  swap(kind) {
    if (kind === this.kind || this.crashed || this.suit) return false; const from = this.kind, up = this.K.belly === BELLY && kind === 'buggy' ? .12 : 0; this.fit(kind); this.p.y += up; const K = this.K, la = K.sit.lean * D2R; this.world(t1.copy(K.sit.h).sub(COM), this.hip.p); this.world(t1.set(0, K.sit.h.y + SPINE * Math.cos(la), K.sit.h.z - SPINE * Math.sin(la)).sub(COM), this.chest.p);
    this.hip.v.copy(this.vel); this.chest.v.copy(this.vel); this.trick = null; this.trickT = 0; if (kind === 'buggy') { this.w.multiplyScalar(.3); } this.events.push({ t: 'kit', kind, from }); return true;
  }
  // the sand buggy is your choice, and only out in the sand
  canBuggy() { return this.may('buggy') && !this.crashed && !this.suit && !this.aboard && !this.inside && this.wet < .3 && this.sand > .5; }
  // the speedboat too: on any water, for as long as you like
  canBoat() { return this.may('boat') && !this.crashed && !this.suit && !this.aboard && !ride.on && !realm.on && this.kind === 'aqua' && this.wet > .6 && (this.grounded || this.air < .5); }
  ship() { if (this.kind === 'boat') { this.sea = ''; return this.swap('aqua'); } if (!this.canBoat()) return false; this.sea = 'boat'; return this.swap('boat'); }
  buggy() { return this.kind === 'buggy' ? this.swap('bike') : this.canBuggy() && this.swap('buggy'); }
  suits() {                             // the water kit comes and goes by itself with the water; the buggy stays in the desert
    if (this.crashed || this.aboard) { if (this.aboard && this.kind !== 'bike') this.swap('bike'); return; } const near = this.grounded || this.eta < .45, wet = this.grounded ? this.wet : this.landWet ?? this.wet;
    if (this.kind === 'aqua' && this.sea === 'boat' && lev.k > .5 && this.grounded && this.wet > .6 && !this.inside) { this.swap('boat'); return; } if (this.kind !== 'aqua' && this.kind !== 'boat') { if (near && wet > .6 && !this.inside) this.swap(this.sea === 'boat' && lev.k > .5 ? 'boat' : 'aqua'); else if (this.kind === 'buggy' && this.grounded && this.sand < .3) this.swap('bike'); } else if (near && (wet < .3 || this.inside)) this.swap('bike');
  }
  // the rider sits on the seat and moves along with the bike
  seat() { const q = this.K.sit, la = q.lean * D2R; this.world(t1.copy(q.h).sub(COM), this.hip.p); this.world(t1.set(0, q.h.y + SPINE * Math.cos(la), q.h.z - SPINE * Math.sin(la)).sub(COM), this.chest.p); this.hip.v.copy(this.vel); this.chest.v.copy(this.vel); }
  reset(x, z, yaw = 0, speed = 0, y = -1e9) {
    { const air = y > -1e8 && (deck.on && deckTop(x, z, y) > -1e8 || climb.on && climb.top(x, z, y) > -1e8), wet = air ? 0 : seaAt(x, z, y > -1e8 ? y : undefined); this.sand = air ? 0 : sandAt(x, z); this.hull = null; this.fit(wet > .6 && !towerAt(x, z) ? this.sea === 'boat' && lev.k > .5 ? 'boat' : 'aqua' : this.kind === 'buggy' && this.sand > .5 && !air ? 'buggy' : 'bike'); }
    const Y = surf(x, z, y); surfNormal(x, z, Y, .8, n_); this.q.setFromAxisAngle(t1.set(0, 1, 0), yaw);
    f_.set(0, 0, -1).applyQuaternion(this.q); r_.crossVectors(f_, n_).normalize(); f_.crossVectors(n_, r_);
    this.q.setFromRotationMatrix(new Matrix4().makeBasis(r_, n_, t1.copy(f_).negate()));
    this.p.set(x, Y, z).addScaledVector(n_, COM.y + .03); this.vel.copy(f_).multiplyScalar(speed); this.w.set(0, 0, 0);
    this.seat();
    for (const w of this.wheels) { w.x = SAG; w.vx = 0; w.spin = speed / w.d.r; w.on = true; w.N = 900; }
    Object.assign(this, { free: null, boosting: false, wanted: false, burst: 0, plunge: false, eased: null, suit: null, aim: null, pad: 0, wet: 0, steer: 0, steerIn: 0, slide: 0, slideT: 0, sliding: false, turn: 0, hold: 1, stand: 0, pre: 0, pop: 0, air: 0, airTime: 0, grounded: true, crashed: false, support: 1, rough: 0, spinX: 0, spinY: 0, leanF: 0, leanS: 0, rpm: .1, gear: 1, load: 1, shake: 0, trickT: 0, trick: null, takeoffY: 0, takeoffS: 0, safe: { x, z, yaw }, lastHit: 0, blow: 0, roll: 0, handsOff: 0 });
  }
  // turns the whole ride, bike and rider with all their speed, about its own middle
  whirl(x, y, z, a) { if (Math.abs(a) < 1e-7) return; q1.setFromAxisAngle(t1.set(x, y, z), a); for (const o of [this.vel, this.hip.v, this.chest.v]) o.applyQuaternion(q1); this.q.premultiply(q1).normalize(); this.w.applyQuaternion(q1); for (const o of [this.hip, this.chest]) o.p.sub(this.p).applyQuaternion(q1).add(this.p); }
  world(l, out) { return out.copy(l).applyQuaternion(this.q).add(this.p); }
  local(p, out) { return out.copy(p).sub(this.p).applyQuaternion(qi.copy(this.q).invert()); }
  velAt(p, out) { return out.copy(p).sub(this.p).cross(t5.copy(this.w)).negate().add(this.vel); }
  force(F, at) { this.F.add(F); this.T.add(t5.copy(at).sub(this.p).cross(F)); }

  update(dt) { if (this.free) { this.acc = 0; this.free.move(dt, this); if (this.free?.kind === 'drift') this.seat(); const e = this.events; this.events = []; return e; } /* as many small steps as fit this picture, all the same length, so that he is always exactly where this moment has him: leftovers would show as jitter at speed */ const n = Math.max(1, Math.ceil(Math.min(dt, .1) / DT - .15)), h = Math.min(dt, .1) / n; for (let i = 0; i < n; i++) { this.move(h); if (realm.on) realm.on.hold(this, h, (x, y, z, a) => this.whirl(x, y, z, a)); if (climb.on) climb.hold(this, h, (x, y, z, a) => this.whirl(x, y, z, a)); } const e = this.events; this.events = []; return e; }      // also carries what happened between frames, such as ejecting
  // On the airliner everything is worked out as seen from its roof, so standing still means flying along with it.
  move(dt) {
    if (!deck.on) { this.aboard = false; return this.step(dt); } deck.p.addScaledVector(deck.v, dt); const d = this.suit ? -1e9 : deckTop(this.p.x, this.p.z, this.p.y), a = d > -1e8 && this.p.y - d < (this.aboard ? 9 : 5); this.aboard = a; if (!a) return this.step(dt);
    const V = deck.v, B = [this.vel, this.hip.v, this.chest.v]; for (const o of [this, this.hip, this.chest]) o.p.addScaledVector(V, dt); for (const o of B) o.addScaledVector(V, -1);
    if (this.grounded && !this.crashed && this.input.gas < .1 && !this.boosting) { const k = Math.exp(-dt * (this.input.brake > .1 ? 2.4 : .8)); for (const o of B) { o.x *= k; o.z *= k; } } this.step(dt); for (const o of B) o.addScaledVector(V, 1);
  }

  // Arcade steering (riding help on): what you press is what you get. The whole ride, bike and rider together, is
  // turned about the ground it stands on, so nothing has to lean over first, nothing slips and no speed is lost.
  // Everything else, the springs, the rider's weight and the jumps, stays real physics inside that turn.
  arcade(dt) {
    const I = this.input, s = this.vel.length(), a = this.steerIn || 0, w = clamp(I.steer, -1, 1), more = w * a >= 0 && Math.abs(w) > Math.abs(a), d = dt * (more ? 6.5 : 13); this.steerIn = a + clamp(w - a, -d, d);
    const near = this.grounded || this.air < .22;                                      // small hops do not switch the steering off
    // Space and steer: the tail steps out and the bike carves tighter; let go and it snaps back straight
    const go = near && I.drift && Math.abs(this.steerIn) > (this.sliding ? .10 : .25) && s > (this.sliding ? 5 : 8) && !this.aboard;
    if (go) { if (!this.sliding) this.slideT = 0; this.slideT += dt; } else if (this.sliding && this.slideT > .7) this.events.push({ t: 'slide', time: this.slideT }); this.sliding = go;
    this.slide = lerp(this.slide || 0, go ? 1 : 0, 1 - Math.exp(-dt * (go ? 9 : 7))); this.hold = lerp(this.hold ?? 1, near ? 1 : .36, 1 - Math.exp(-dt * 14));
    const turn = this.turn = this.steerIn * 54 / (s + 12) * clamp(s / 7, 0, 1) * this.hold * (this.kind === 'aqua' ? 1.08 : 1) * (1 + .62 * this.slide) * (this.rev ? -.8 : 1) * (1 + .6 * clamp((s - 58) / (this.top > 90 ? 60 : 90), 0, 1)) + (realm.on ? realm.on.turn(this) : 0); if (near) this.straight(dt, s); if (Math.abs(turn) < 1e-4) return;
    q1.setFromAxisAngle(near ? this.gn : t1.set(0, 1, 0), -turn * dt); for (const o of [this.vel, this.hip.v, this.chest.v]) o.applyQuaternion(q1); if (!near) return;
    this.q.premultiply(q1).normalize(); this.w.applyQuaternion(q1); for (const o of [this.hip, this.chest]) o.p.sub(this.p).applyQuaternion(q1).add(this.p);
  }

  // At very high speed leaning tyres twist the bike round faster than its springs can hold it. So the faster it goes,
  // the more firmly the nose is held on the way it is travelling (or on the drift you asked for).
  straight(dt, s) {
    const k = clamp((s - 62) / 45, 0, 1); if (!k || this.crashed) return; const g = this.gn, f = f_.set(0, 0, -1).applyQuaternion(this.q), a = t1.copy(this.vel); f.addScaledVector(g, -f.dot(g)); a.addScaledVector(g, -a.dot(g)); if (f.lengthSq() < .05 || a.lengthSq() < 1) return;
    const e = Math.atan2(t2.crossVectors(f, a).dot(g), f.dot(a)) - this.steerIn * TAIL * this.slide, h = 1 - Math.exp(-dt * 16 * k); this.w.addScaledVector(g, -this.w.dot(g) * h); q1.setFromAxisAngle(g, clamp(e, -1, 1) * h); this.q.premultiply(q1).normalize(); for (const o of [this.hip, this.chest]) o.p.sub(this.p).applyQuaternion(q1).add(this.p);
  }

  step(dt) {
    if (this.suit) return this.fly(dt); if (this.kind === 'boat' && !this.crashed) return sail(this, dt); if (this.assist && !this.crashed) this.arcade(dt); else this.slide = this.turn = 0; const I = this.input, q = this.q, K0 = this.K, car = this.kind === 'buggy', INV = K0.inv, gk = K0.g;
    f_.set(0, 0, -1).applyQuaternion(q); r_.set(1, 0, 0).applyQuaternion(q); u_.set(0, 1, 0).applyQuaternion(q);
    const fx = f_.x, fy = f_.y, fz = f_.z, rx = r_.x, ry = r_.y, rz = r_.z, ux = u_.x, uy = u_.y, uz = u_.z;
    const F0 = v(fx, fy, fz), R0 = v(rx, ry, rz), U0 = v(ux, uy, uz);
    this.F.set(0, -MB * G, 0); this.T.set(0, 0, 0);
    const speed = this.vel.dot(F0), v2 = this.vel.length();
    // ---- steering: lean first, the turn follows the lean ----
    this.roll = Math.atan2(-R0.y, Math.max(.05, Math.hypot(U0.y, 1e-3)));       // + leans right
    if (U0.y < 0) this.roll = Math.PI * Math.sign(this.roll || 1) - this.roll;
    const vv = Math.max(Math.abs(speed), 1.2), aMax = Math.min(car ? 19 : this.assist ? 20 : 15, vv * vv / 3.4);
    const easy = this.assist && !this.crashed, sl = this.slide; if (!easy) this.steerIn = lerp(this.steerIn || 0, this.crashed ? 0 : I.steer, 1 - Math.exp(-dt * 9));
    const leanT = easy ? this.steerIn * clamp(vv / 16, .1, 1) * (.68 - .16 * sl) : Math.atan(this.steerIn * aMax / G), kTurn = easy ? 0 : lerp(this.steerIn * aMax, G * Math.tan(clamp(this.roll, -1, 1)), car ? 0 : clamp((vv - 3) / 5, 0, 1)) / (vv * vv);
    this.steer = lerp(this.steer, easy ? clamp(this.steerIn * (.05 + 1.6 / (vv + 4)), -.5, .5) - this.steerIn * .55 * sl : clamp(Math.atan(K0.L * kTurn), -.62, .62), 1 - Math.exp(-dt * 22));
    // ---- wheels ----
    let on = 0, drive = 0; const NG = car ? v() : null;
    const gas = this.crashed ? 0 : I.gas * (this.aboard && !this.pad ? clamp((ROOF - speed) / 6, 0, 1) : 1), rev = this.rev = easy && !!I.back && I.brake > .1 && I.gas < .05 && this.grounded && !ride.on && speed < (this.rev ? 2.5 : .7), brk = this.crashed ? .15 : rev ? 0 : I.brake * (1 - .85 * sl), nitro = this.wantBoost(I) && !this.crashed, gift = !nitro && this.burst > 0 && !this.crashed, boosting = nitro || gift; this.burst = Math.max(0, this.burst - dt); if (this.grounded) { this.plunge = false; this.kicks = 0; }
    if (nitro) this.boost = Math.max(0, this.boost - dt / (1.25 * this.tank)); else if (this.grounded) { this.boost = Math.min(1, this.boost + dt * .10 + (this.bank || 0)); this.bank = 0; } this.nitroT = Math.max(0, (this.nitroT || 0) - dt); if (nitro && !this.wasOn && !this.nitroT && this.vel.length() < this.top + 80) { this.nitroT = 1.1; F0.set(0, 0, -1).applyQuaternion(this.q); if (!this.grounded) F0.setY(0).normalize(); for (const o of [this.vel, this.hip.v, this.chest.v]) o.addScaledVector(F0, (this.grounded ? 30 : 12) * Math.min(1, .35 + this.boost)); F0.set(fx, fy, fz); this.events.push({ t: 'nitro' }); } this.wasOn = nitro; this.clear();
    const afloat=this.kind==='aqua'&&!this.aboard&&!ride.on;
    const waterTime=seaClock.uT.value-this.acc;
    const water=afloat?seaAt(this.p.x,this.p.z,this.p.y):0;
    for (const W of this.wheels) {
      const d = W.d; t1.copy(d.a).applyQuaternion(q); const ax = v(t1.x, t1.y, t1.z);
      const C0 = this.world(t2.copy(d.c).addScaledVector(d.a, -SAG), v());       // wheel centre, fully extended
      let hd = F0; if (d.front && !easy) { hd = F0.clone().applyAxisAngle(ax, -this.steer); }
      const side = v().crossVectors(hd, U0).normalize(), down = v().crossVectors(hd, side).normalize(); if (down.y > 0 && U0.y > 0) down.negate();
      const waveY=afloat?swell(C0.x,C0.z,waterTime,water,t4):0;
      let pen = -1, pk = 0;
      for (let k = -3; k <= 3; k++) {
        const a = k * 20 * D2R, c = Math.cos(a) * d.r, s = Math.sin(a) * d.r;
        const px = C0.x + down.x * c + hd.x * s, py = C0.y + down.y * c + hd.y * s, pz = C0.z + down.z * c + hd.z * s, pp = surf(px, pz, py) + waveY - py;
        if (pp > pen) { pen = pp; pk = a; } if (!k) { W.gx = px; W.gz = pz; W.gy = pp + py; }
      }
      const prev = W.x; W.on = pen > 0 && ax.y > .15;
      if (!W.on) { W.vx = 0; W.x = Math.max(0, W.x - dt * 2.6); W.N = 0; W.slip = 0; this.spinFree(W, dt, gas, brk, boosting); continue; }
      if (!this.crashed && this.air > .18) this.cushion(C0, U0, R0);
      let x = pen / Math.max(ax.y, .35), hard = 0; if (x > TRAVEL) { hard = x - TRAVEL; x = TRAVEL; }
      const c = Math.cos(pk) * d.r, s = Math.sin(pk) * d.r;
      const P = W.contact.copy(C0).addScaledVector(ax, x).addScaledVector(down, c).addScaledVector(hd, s);
      surfNormal(P.x, P.z, P.y, .16, W.n); const n = W.n, vc = this.velAt(P, v());
      if(afloat){
        n.x-=t4.x*n.y;n.z-=t4.z*n.y;n.normalize();
        vc.y-=t4.y;
        if(!d.front){
          const face=-(F0.x*t4.x+F0.z*t4.z);
          this.F.addScaledVector(F0,MB*face*39);
          // A fast lip unloads the tail, leaving takeoff to the suspension.
          if(waveY>.22&&face>0&&speed>32)this.F.y+=MB*clamp((waveY-.22)*38,0,5);
        }
      }
      const vn = vc.dot(n), an = Math.max(ax.dot(n), .45), vx = clamp(-vn / an, -9, 9); W.vx = vx; W.x = x;
      let N = d.k * GS * x + (vx > 0 ? d.cc : d.cr) * Math.sqrt(GS) * vx; if (x > .20) N += 140000 * (x - .20) ** 2; if (hard) N += 90000 * hard + 3400 * Math.max(vx, 0);
      N = clamp(N, 0, 40000) / an; W.N = N; on++;
      if (vx > 3.2 && prev < .06) { this.lastHit = vx; this.events.push({ t: 'land', v: vx, front: d.front, air: this.air }); }
      // tyre
      const lon = hd.clone().addScaledVector(n, -hd.dot(n)).normalize(), lat = v().crossVectors(lon, n);
      const vl = vc.dot(lon), vs = vc.dot(lat); W.dirt = this.tick & 7 ? W.dirt : dirt(P.x, P.z, P.y);
      if (NG) NG.add(n); const sh = d.share || 1; const mu = (d.front ? 1.62 : 1.56) * (this.wet > .5 ? .8 : 1) * K0.mu * (this.kind === 'aqua' && !d.front ? .93 : 1), cap = mu * N, side1 = 1 - .9 * sl;
      let Tq = 0;
      if (!d.front) { const e = this.engine(W.spin * d.r, gas) * sh; drive = e; Tq += e * d.r; Tq -= sh * brk * 520 * Math.sign(W.spin) * Math.min(1, Math.abs(W.spin) / 4); }
      else Tq -= sh * brk * 640 * Math.sign(W.spin) * Math.min(1, Math.abs(W.spin) / 4);
      // anti-lock and anti-flip assist: keeps full brake and full gas usable
      if (!d.front && this.wheels[0].x < .012) { const up = Math.asin(clamp(F0.dot(n), -1, 1)), lim = this.assist ? .10 : .75; Tq *= clamp(1 - (up - lim) * 5 - Math.max(0, this.w.dot(R0)) * .55, this.assist ? -.15 : 0, 1); }
      const sp = W.spin * d.r - vl, s0 = .9 + .035 * Math.abs(vl), sa = vs / (.35 + .075 * Math.abs(vl)), mag = Math.hypot(sp / s0, sa), sat = mag < 1e-4 ? 1 : Math.tanh(mag) / mag;
      const K = cap * sat / s0, w0 = W.spin;
      W.spin = (W.spin + dt / IW * (Tq + d.r * K * vl)) / (1 + dt / IW * d.r * d.r * K);
      const Fl = K * (W.spin * d.r - vl), Fs = -cap * sat * sa * side1; W.slip = Math.hypot(W.spin * d.r - vl, vs);
      this.T.addScaledVector(R0, IW * (W.spin - w0) / dt);
      this.force(t3.copy(n).multiplyScalar(N).addScaledVector(lon, Fl - 14 * sh * Math.sign(vl) * Math.min(1, Math.abs(vl))), P); this.force(t3.copy(lat).multiplyScalar(Fs), this.assist ? v().copy(P).addScaledVector(U0, .42) : P);
      if (brk > .1 && Math.abs(vl) < .35 && gas < .1) this.vel.multiplyScalar(1 - 6 * dt);
    }
    this.tick = (this.tick | 0) + 1;
    // ---- air, belly and hull contact ----
    const dive = this.plunge && !this.grounded && this.vel.y < 0; if (dive) this.plummet(dt);
    this.force((dive ? t3.copy(this.vel).setY(0) : t3.copy(this.vel)).multiplyScalar((ride.on ? -.07 : this.grounded ? -.25 : -.09) * v2 * (this.crouch ? .85 : 1)), this.p);
    // rocket boost pushes in the air too; ramps with painted arrows throw you up to launch speed
    if (!(this.tick % 12)) { this.pad = on ? boostAt(this.p.x, this.p.z, this.p.y) : 0; this.wet = seaAt(this.p.x, this.p.z, this.p.y); this.sand = sandAt(this.p.x, this.p.z); this.ground = height(this.p.x, this.p.z); this.inside = towerAt(this.p.x, this.p.z) && plat(this.p.x, this.p.z, this.p.y) > this.ground ? 1 : 0; if (ride.on) { this.pad = on ? ride.on.boost(this.p.x, this.p.z) : 0; this.wet = this.sand = this.inside = 0; this.ground = ride.on.y + ride.on.q.h; } if (this.aboard) { this.pad = on ? deckPad(this.p.x, this.p.z) : 0; this.wet = this.inside = this.sand = 0; } if (on && this.inside && !this.pad) this.pad = floorRamp(this.p.x, this.p.z, this.p.y); if (this.pad) this.lift(speed, fx, fy, fz); else this.padWas = 0; if (!(this.tick % 24)) this.suits(); }
    if (on) { const g = this.gn; g.set(0, 0, 0); for (const W of this.wheels) if (W.on) g.add(W.n); g.normalize(); }
    if (!this.crashed) { const top = ride.on ? Math.min(this.top, TRACK) : this.cap ? Math.min(this.top, this.cap) : this.top, slow = this.cap && !ride.on ? 4600 : 2600; let push = gift ? (on || realm.on ? 0 : speed < this.most() + 10 ? 2600 : 0) : boosting ? (ride.on ? 14500 : this.cap && speed > top + 32 ? 0 : on ? 20000 : 5200) : on && !this.pad && !this.inside && !ride.on && speed > top ? -slow * Math.min(1, (speed - top) / 18) : 0; if (this.aboard && on && !this.pad) push = speed > ROOF ? -3000 * Math.min(1, (speed - ROOF) / 6) : gas > .1 ? 4300 * gas * Math.min(1, (ROOF - speed) / 8) : 0; else if (on && gas > .1 && speed < top - 3) push += (easy ? 3000 * Math.min(1, (top - 3 - speed) / 5) : 1500) * gas * (1 + Math.max(0, top - 58) / 28); if (easy && on && brk > .1 && speed > .2) push -= M * (I.back ? 27 : 14) * brk * Math.min(1, speed / 4); if (this.pad && speed > 4 && speed < this.most()) push += this.pad === 2 ? 9000 : 7000; if (this.inside && on && gas > .1 && speed < 108) push += 4200; if (rev && on) push = clamp(-(speed + BACK) * 5, -24, 24) * M * I.brake;          /* S from a standstill: slowly backwards */ if (push) { const D0 = on ? F0 : t2.set(fx, 0, fz).normalize(); for (const o of [this.vel, this.hip.v, this.chest.v]) o.addScaledVector(D0, push / M * dt); } }
    for (const b of this.K.belly) { const P = this.world(b, v()), h = surf(P.x, P.z, P.y) + (afloat?swell(P.x,P.z,waterTime,water):0) - P.y; if (h > 0) { const vc = this.velAt(P, v()); surfNormal(P.x, P.z, P.y, .3, n_); const N = clamp(38000 * h - 900 * vc.dot(n_), 0, 16000); this.force(t3.copy(n_).multiplyScalar(N).addScaledVector(vc, -.25 * N / (vc.length() + 1)), P); } }
    for (const b of this.K.hull) {
      const P = this.world(b, v()), h = surf(P.x, P.z, P.y) - P.y; if (h <= 0) continue;
      const vc = this.velAt(P, v()); surfNormal(P.x, P.z, P.y, .3, n_); if (!this.crashed && (h > .05 || vc.dot(n_) < -4)) this.crash('hull');
      const N = clamp(26000 * h - 700 * vc.dot(n_), 0, 9000); this.force(t3.copy(n_).multiplyScalar(N).addScaledVector(vc, -.75 * N / (vc.length() + .5)), P);
    }
    // ---- grounded / airborne bookkeeping ----
    const was = this.grounded; this.grounded = on > 0;
    if (on) { if (this.air > .35) this.landed(); this.air = 0; } else { if (this.air === 0) { this.takeoffY = this.p.y; this.takeP = this.p.clone(); this.spinX = this.spinY = 0; this.airTop = this.p.y; } this.air += dt; this.airTop = Math.max(this.airTop, this.p.y); }
    if (was && !on) this.events.push({ t: 'off' });
    this.support = lerp(this.support, on ? 1 : 0, 1 - Math.exp(-dt * (on ? 30 : 12)));
    // ---- balance on the ground, body english in the air ----
    if (!this.crashed) {
      const wr = this.w.dot(F0), wp = this.w.dot(R0), wy = this.w.dot(U0);
      if (on) {
        if (car) { NG.normalize(); const rel = -Math.asin(clamp(R0.dot(NG), -1, 1)); this.relRoll = rel; this.T.addScaledVector(F0, -(rel - this.steerIn * -.05) * (this.assist ? 5200 : 1500) - wr * 420); }
        else if (easy) {                 // the lean is measured from the ground, not from the sky, so a side slope can never add up to a fall
          const g = this.gn, rel = Math.atan2(-R0.dot(g), U0.dot(g)), slope = this.roll - rel, k = this.leanK = .60 * Math.tanh((leanT * (slope * leanT < 0 ? 1 - .75 * Math.min(1, Math.abs(slope)) : 1) - .42 * clamp(slope, -.7, .7)) / .60), over = Math.abs(rel) - .82; this.relRoll = rel;
          this.T.addScaledVector(F0, (k - rel) * 17500 - wr * 1850 - (over > 0 ? Math.sign(rel) * Math.min(over, .6) * 26000 : 0));
        } else this.T.addScaledVector(F0, (leanT - this.roll) * 6600 - wr * 1250);
        if (easy) { if (vv > 3 && speed > 0) { const c = Math.atan2(-this.vel.x, -this.vel.z) - Math.atan2(-F0.x, -F0.z), dy = Math.atan2(Math.sin(c), Math.cos(c)); this.T.addScaledVector(U0, 19 * gk[1] * (clamp(dy - this.steerIn * TAIL * sl, -.8, .8) * 190 - wy * 24)); } else this.T.addScaledVector(U0, -wy * 60 * gk[1]); }        // the nose follows the way you are going, or points into the slide
        else if (vv > 2) this.T.addScaledVector(U0, (-kTurn * speed * Math.cos(this.roll) - wy) * 55 * gk[1] * Math.min(on, 1.5));
        if (this.kind === 'aqua' && vv > 6 && !easy) { const c = Math.atan2(-this.vel.x, -this.vel.z) - Math.atan2(-F0.x, -F0.z), d = Math.atan2(Math.sin(c), Math.cos(c)), o = Math.abs(d) - .22; if (o > 0) this.T.addScaledVector(U0, Math.sign(d) * Math.min(o, .8) * 1500 - wy * 60); }        // the floats' fins: the tail slides a little, then holds
        if (this.assist) this.T.addScaledVector(R0, -wp * 26 - (car ? 0 : I.lean > 0 ? I.lean * 60 : I.lean * 170));
        if (easy) this.level(F0, I, speed, gk[0]);
      } else {
        this.spinX += wp * dt; this.spinY += wy * dt;
        const yin = I.steer; if (!(this.tick % 12)) { this.spot(); this.look(); } const pin = easy && this.eta < .34 && U0.dot(this.landN) > .3 ? 0 : I.lean, fast = easy ? 5.4 : 3.7;        // just before the ground the bike straightens itself
        if (this.assist) { const A = this.aim, c = Math.hypot(this.vel.x, this.vel.z) + .1, sx = -this.vel.z / c, sz = this.vel.x / c, a = Math.abs(yin) <= .1 && A ? A.side : 0, up = A ? A.up : 0; for (const o of [this.vel, this.hip.v, this.chest.v]) { o.x += sx * a * dt; o.z += sz * a * dt; o.y += up * dt; } }
        const near = 1 - smoothstep(.35, 1.5, this.eta), S = this.landN, fhx = this.vel.x / (Math.hypot(this.vel.x, this.vel.z) + .01), fhz = this.vel.z / (Math.hypot(this.vel.x, this.vel.z) + .01);
        const slopeP = Math.atan2(-(S.x * fhx + S.z * fhz), S.y), slopeR = Math.atan2(-S.x * fhz + S.z * fhx, S.y) * near;
        if (Math.abs(pin) > .08) this.T.addScaledVector(R0, 46 * gk[0] * 5.2 * (-pin * fast - wp));
        else if (this.assist) {  // settles the nose onto the line of flight
          const vh = Math.hypot(this.vel.x, this.vel.z) + .1, want = lerp(clamp(Math.atan2(this.vel.y, vh) * .5 + .06, -.4, .5), clamp(slopeP + .05, -1, .6), near), have = Math.asin(clamp(F0.y, -1, 1));
          if (U0.y > 0) this.T.addScaledVector(R0, 46 * gk[0] * ((want - have) * 7.5 - wp * 4.6)); else this.T.addScaledVector(R0, 46 * gk[0] * (Math.sign(wp || 1) * clamp((Math.acos(clamp(U0.dot(S), -1, 1)) - .5) / Math.max(this.eta - .12, .1), 4.4, 9.5) - wp) * (this.eta < .6 ? 9 : 3.4));        // finishes the flip, quicker when the ground is close
        }
        // riding help lines the bike up with the ground it is about to meet, unless you are still spinning or upside down
        if (this.assist && Math.abs(pin) < .08 && this.eta < 1.3 && U0.dot(S) > .05) { const f = v(this.vel.x, 0, this.vel.z).normalize(); f.addScaledVector(S, -f.dot(S)).normalize(); if (Math.abs(yin) > .1) f.applyAxisAngle(S, -yin * .30); const x = v().crossVectors(f, S).normalize(); q1.setFromRotationMatrix(new Matrix4().makeBasis(x, S, f.negate())); q.slerp(q1, 1 - Math.exp(-dt * 2.6 / (this.eta + .22))); this.w.multiplyScalar(1 - 3 * dt); }
        const whip = Math.abs(yin) > .1;
        if (easy && this.air < .3 && this.eta < .3 && U0.dot(this.gn) > .1) {          // a hop between two bumps: stay balanced as if the wheels were down
          const g = this.gn, rel = Math.atan2(-R0.dot(g), U0.dot(g)), slope = this.roll - rel, k = clamp(leanT - .5 * clamp(slope, -.7, .7), -.6, .6); this.T.addScaledVector(F0, 24 * gk[2] * ((k - rel) * 60 - wr * 11));
        } else this.T.addScaledVector(F0, 24 * gk[2] * (((whip ? yin * .62 * (1 - near * .8) : 0) + slopeR - (Math.abs(this.roll) < 2 ? this.roll : 0)) * (this.assist || whip ? 11 : 0) - wr * 5.2));
        const course = Math.atan2(-this.vel.x, -this.vel.z), head = Math.atan2(-F0.x, -F0.z); let dy = course - head; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        if (U0.y > .2) this.T.addScaledVector(U0, 38 * gk[1] * ((whip ? dy - yin * .62 : dy) * (this.assist || whip ? 6.5 : 0) - wy * 4.2));
      }
      if (on >= 2 && Math.abs(car || easy ? this.relRoll || 0 : this.roll) > (easy ? 1.4 : 1.22)) this.crash('lowside');
    }
    this.riderForces(dt, F0, R0, U0, on, speed);
    // ---- integrate the chassis ----
    this.vel.addScaledVector(this.F, dt / MB); if (lev.k && on) for (const o of [this.vel, this.hip.v, this.chest.v]) { o.z += lev.k * G * .1834 * dt; }          // at the sea the ground looks level, so it must not pull downhill either
    this.p.addScaledVector(this.vel, dt);
    const lw = t1.copy(this.w).applyQuaternion(qi.copy(q).invert()), lt = t2.copy(this.T).applyQuaternion(qi);
    lt.x -= lw.y * lw.z / INV.z - lw.z * lw.y / INV.y; lt.y -= lw.z * lw.x / INV.x - lw.x * lw.z / INV.z; lt.z -= lw.x * lw.y / INV.y - lw.y * lw.x / INV.x;
    lw.x += lt.x * INV.x * dt; lw.y += lt.y * INV.y * dt; lw.z += lt.z * INV.z * dt; const m = lw.length(); if (m > 16) lw.multiplyScalar(16 / m);
    this.w.copy(lw).applyQuaternion(q); q1.set(this.w.x * dt * .5, this.w.y * dt * .5, this.w.z * dt * .5, 0).multiply(q); q.set(q.x + q1.x, q.y + q1.y, q.z + q1.z, q.w + q1.w).normalize();
    if (easy && !this.crashed && this.kind !== 'boat') this.settle(dt, I);
    for (const W of this.wheels) W.ang += W.spin * dt;
    // ---- engine note ----
    const ws = Math.abs(this.wheels[1].spin) * .335, tops = [0, 17, 30, 45, 62, 98]; let gr = this.gear; if (ws > tops[gr] * .97 && gr < 5) gr++; else if (gr > 1 && ws < tops[gr - 1] * .72) gr--; if (gr !== this.gear) { if (gr > this.gear) this.events.push({ t: 'shift' }); this.gear = gr; }
    this.rpm = lerp(this.rpm, clamp(.13 + .87 * ws / tops[gr] + (on ? 0 : gas * .12), .12, 1.1), 1 - Math.exp(-dt * 14)); this.load = lerp(this.load, gas, 1 - Math.exp(-dt * 12)); this.boosting = boosting;
    const acc = Math.abs(this.wheels[0].vx) + Math.abs(this.wheels[1].vx); this.rough = lerp(this.rough, acc, 1 - Math.exp(-dt * 3.5));
    if (on >= 2 && !this.crashed && U0.y > .8 && v2 > 3 && !(this.tick % 240)) this.safe = { x: this.p.x, z: this.p.z, yaw: Math.atan2(-F0.x, -F0.z) };
  }
  engine(v, gas) { const a = Math.abs(v); let f = Math.min(3400, 74000 / Math.max(a, 1)) * gas; if (gas < .05) f = -clamp(v, -1, 1) * (40 + 3.2 * a); return f; }
  spinFree(W, dt, gas, brk) {          // a wheel in the air: gas lifts the nose, brake drops it
    const w0 = W.spin; if (!W.d.front) { const lim = 95 / W.d.r; if (gas > .05 && W.spin < lim) W.spin = Math.min(lim, W.spin + gas * 190 / IW * dt * .30); else W.spin *= 1 - .22 * dt; }
    else W.spin *= 1 - .10 * dt;
    if (brk > .05) W.spin *= Math.exp(-brk * 7 * dt);
    this.T.addScaledVector(r_.set(1, 0, 0).applyQuaternion(this.q), IW * (W.spin - w0) / dt);
  }

  riderForces(dt, F0, R0, U0, on, speed) {
    const I = this.input, H = this.hip, C = this.chest, KT = this.K, by = KT.body;
    if (this.crashed) return;
    // when to stand: rough ground, in the air, on the brakes for a jump, or when the player asks
    const wantUp = clamp((this.rough - 1.0) * .8, 0, 1), up = Math.max(wantUp, on ? 0 : 1, Math.abs(I.lean) > .3 ? 1 : 0, this.pop > 0 ? 1 : 0);
    this.stand = lerp(this.stand, up, 1 - Math.exp(-dt * (up > this.stand ? 8 : 2.6)));
    const wasPre = this.pre; this.pre = I.preload && on ? Math.min(1, this.pre + dt * 3.4) : 0; this.crouch = this.pre > .3;
    if (wasPre > .15 && !this.pre && on && !I.preload) { this.pop = .20; this.popK = wasPre; this.events.push({ t: 'pop', k: wasPre }); }
    if (this.pop > 0) { this.pop -= dt; if (on) { const hop = (this.assist ? 26 : 15) * this.popK * dt; for (const o of [this.vel, H.v, C.v]) o.addScaledVector(U0, hop); } }
    this.leanF = lerp(this.leanF, I.lean, 1 - Math.exp(-dt * 7)); this.leanS = lerp(this.leanS, I.side || 0, 1 - Math.exp(-dt * 7));
    const tr = !on && I.trick && !(this.assist && this.eta < .36) ? this.kind === 'buggy' ? 'nohand' : I.trick : null; if (tr) { this.trick = tr; this.trickT = Math.min(1, this.trickT + dt * 3.6); } else { this.trickT = Math.max(0, this.trickT - dt * 4.2); if (!this.trickT) this.trick = null; }
    const s = this.stand, lf = clamp(this.leanF + (this.boosting && on ? .55 : 0), -1, 1), tk = this.trickT * this.trickT * (3 - 2 * this.trickT);
    const h = t1.copy(KT.sit.h).lerp(KT.stand.h, s); h.y -= (this.pre * .13 + Math.max(lf, 0) * .02 + Math.max(-lf, 0) * .10 * s) * by; h.y += this.pop > 0 ? .10 * by : 0;
    h.z += (lf > 0 ? -lf * .20 : -lf * .27) * by; h.x += this.leanS * .13 * by;
    let lean = lerp(KT.sit.lean, KT.stand.lean, s) + by * (lf * (lf > 0 ? 6 : 13) + this.pre * 12 - (I.gas > .5 && on ? -3 : 0));
    if (this.trick === 'superman') { h.y += .40 * tk; h.z += .72 * tk; lean += 34 * tk; } else if (this.trick === 'nohand') { h.y += .03 * tk * by; lean -= 42 * tk * by; } else if (this.trick === 'cancan') { h.x -= .14 * tk; h.y += .06 * tk; } else if (this.trick === 'heel') { h.y += .20 * tk; lean += 8 * tk; }
    // the body stays more upright than the bike in a turn; leans in when asked
    const cr = ((on ? -.42 : -.25) * clamp(this.roll, -1.1, 1.1) + this.leanS * .28) * by, la = lean * D2R;
    const tors = t2.set(Math.sin(cr) * Math.cos(la), Math.cos(cr) * Math.cos(la), -Math.sin(la)).multiplyScalar(SPINE), ct = t3.copy(h).add(tors).sub(COM);
    const HT = this.world(h.sub(COM), v()), CT = this.world(ct, v());
    // legs and knee grip on the hips
    const hv = this.velAt(H.p, v()), Fh = v().copy(HT).sub(H.p), off = Fh.length();
    const ku = 13500, cu = 1000; Fh.multiplyScalar(ku).addScaledVector(t4.copy(H.v).sub(hv), -cu); Fh.y += MH * G * this.support + MC * G * .55 * this.support;
    let push = Fh.dot(U0); const lim = push > 0 ? 9500 : 4200; const fl = Fh.length(); if (fl > lim) Fh.multiplyScalar(lim / fl);
    // seat: only ever pushes up
    const lh = this.local(H.p, t4), under = KT.seat - COM.y - lh.y; if (under > 0 && Math.abs(lh.x) < .3) { const rv = v().copy(H.v).sub(hv).dot(U0); Fh.addScaledVector(U0, clamp(36000 * under - 700 * rv, 0, 15000)); }
    // arms on the chest
    const cv = this.velAt(C.p, v()), grip = this.trick === 'nohand' ? 1 - tk : 1, Fc = v().copy(CT).sub(C.p); Fc.multiplyScalar(4700 * lerp(.55, 1, grip)).addScaledVector(t4.copy(C.v).sub(cv), -420); Fc.y += MC * G * .45 * this.support; const cl = Fc.length(); if (cl > 4200) Fc.multiplyScalar(4200 / cl);
    // spine between them
    const S = v().copy(C.p).sub(H.p), sl = S.length() || 1; S.multiplyScalar(1 / sl); const sv = t4.copy(C.v).sub(H.v).dot(S), sf = clamp((SPINE - sl) * 36000 - sv * 740, -9000, 9000);
    this.force(t4.copy(Fh).negate(), H.p); this.force(t4.copy(Fc).negate(), C.p);
    H.v.addScaledVector(Fh, dt / MH).addScaledVector(S, -sf * dt / MH); C.v.addScaledVector(Fc, dt / MC).addScaledVector(S, sf * dt / MC); H.v.y -= G * dt; C.v.y -= G * dt;
    const dr = this.plunge && !on && this.vel.y < 0 ? 0 : .0016 * speed; H.v.multiplyScalar(1 - dr * dt); C.v.multiplyScalar(1 - dr * dt);
    H.p.addScaledVector(H.v, dt); C.p.addScaledVector(C.v, dt);
    // thrown off: arms or legs stretched past what they can hold, or the body hits the ground
    const slack = this.trick === 'superman' ? .85 : .60, soft = this.assist && U0.y > .2; if (off > slack) { if (soft || this.assist && !on) { const k = 1 - slack / off, d = v().copy(HT).sub(H.p).multiplyScalar(k); H.p.add(d); C.p.add(d); H.v.lerp(hv, .5); C.v.lerp(hv, .5); } else this.crash('thrown'); }
    // What is drawn: however hard a ramp or a landing presses, arms and legs give way only this far, so the rider stays on the seat and behind the bars.
    // The ride itself goes on with the real, heavier movement
    { const E = this.eased ||= { h: v(), c: v(), n: 0 }, give = (x, m) => m * Math.tanh(x / m), near = (o, to, out, up, side) => { const a = this.local(o.p, t4), b = this.local(to, t5), d = v(b.x + give(a.x - b.x, side), b.y + give(a.y - b.y, up), b.z + give(a.z - b.z, side)); if (E.n) out.lerp(d, 1 - Math.exp(-dt * 45)); else out.copy(d); }; near(H, HT, E.h, .12, .05); near(C, CT, E.c, .10, .05); E.n = 1; }
    const cg = surf(C.p.x, C.p.z, C.p.y - .6) - C.p.y + .16; if (cg > 0) { if (soft) { C.p.y += cg; C.v.y = Math.max(C.v.y, this.vel.y); } else this.crash('body'); }
  }
  // Look ahead along the flight path for where the wheels will come down.
  spot() {
    const p = t4.copy(this.p), w = t3.copy(this.vel), far = deck.on && !this.aboard; let t = 0; for (; t < 9; t += .06) { p.addScaledVector(w, .06); w.y -= G * .06; w.multiplyScalar(1 - .0006 * w.length() * .06); if (surf(p.x, p.z, p.y) > p.y - .5) break;
      if (far) { const k = t + .06, d = deckTop(p.x - deck.v.x * k, p.z - deck.v.z * k, p.y - deck.v.y * k + 2); if (d > -1e8 && d > p.y - deck.v.y * k - .5) { this.eta = t; this.landN.set(0, 1, 0); return; } } }
    this.eta = t; this.landWet = t < 1.2 && !towerAt(p.x, p.z) && !ride.on ? seaAt(p.x, p.z, p.y) : undefined; surfNormal(p.x, p.z, p.y, 1.6, this.landN);
  }
  // If the flight path meets a tower, bend it a touch so the bike goes through the glass between two floors.
  look() {
    this.aim = null; const V = this.vel, c = Math.hypot(V.x, V.z); if (c < 24 || this.crashed) return; const dx = V.x / c, dz = V.z / c; let hit = null, off = 0; for (const o of [0, 20, -20]) { hit = towerAhead(this.p.x - dz * o, this.p.z + dx * o, dx, dz, c * 5); if (hit) { off = o; break; } } if (!hit) return;
    const T = hit.s / c, t = hit.t, y = this.p.y + V.y * T - .5 * G * T * T * .96, gx = this.p.x + V.x * T, gz = this.p.z + V.z * T; if (T < .06 || y < height(gx, gz) + 2) return; let up = 0;
    if (y < t.roof + 2.5) { const a = (((y - t.roof) % FH) + FH) % FH, want = a > 12.6 ? FH + 2.6 : clamp(a, 2.6, 8.5); up = clamp(2 * (want - a) / (T * T), -24, 24); } const lat = -(t.x - gx) * dz + (t.z - gz) * dx * 0, room = t.W / 2 - 13, need = Math.abs(lat) > room ? lat - Math.sign(lat) * room : 0; this.aim = { t, T, y, up, side: clamp(2 * need / (T * T), -4, 4) };
  }
  // a floor edge caught just too low lifts the bike onto the floor
  clear() { const y = this.p.y - COM.y, f = plat(this.p.x, this.p.z, y); if (f > y + .12 && f > height(this.p.x, this.p.z)) { const d = f - y; for (const o of [this, this.hip, this.chest]) o.p.y += d; for (const o of [this.vel, this.hip.v, this.chest.v]) if (o.y < 0) o.y = 0; } }
  // where to draw hips and chest
  body(h, c) { const E = this.eased; if (!E?.n || this.crashed || this.suit || this.free) { h.copy(this.hip.p); c.copy(this.chest.p); } else { this.world(E.h, h); this.world(E.c, c); } }
  // off the top of the giant: nothing holds you back, it only gets faster, and the last metres take the worst out of it
  plummet(dt) {
    const a = G * 1.9 * clamp(this.air * .45, 0, 1) * dt, B = [this.vel, this.hip.v, this.chest.v]; for (const o of B) o.y -= a; const V = -this.vel.y; if (V < 90 || this.p.y - surf(this.p.x, this.p.z, this.p.y) > V * dt * 3 + 2.5) return;
    for (const o of B) o.y += V - 62; this.plunge = false; this.events.push({ t: 'plunge', v: V });
  }
  // Every ramp throws you: a kick the moment the wheels are on it, and a push that lasts until you are well off its end
  most() { if (ride.on) return this.pad === 2 ? 108 : 102; if (this.cap && this.cap < 100) return this.cap + 14; return this.pad === 2 ? Math.max(96, this.top + 16) : Math.max(84, this.top + 10); }
  lift(speed, x, y, z) {
    if (!this.padWas && speed > 8 && !this.crashed) { const small = this.cap && this.cap < 100, k = small ? clamp(this.most() - speed, 1, 5) : clamp(this.most() + 4 - speed, 3, realm.on ? 9 : 11); if (small) y *= .35; for (const o of [this.vel, this.hip.v, this.chest.v]) { o.x += x * k; o.y += y * k; o.z += z * k; } this.events.push({ t: 'nitro', ramp: true }); }
    this.padWas = 1; if (speed > 8) this.burst = this.cap && this.cap < 100 ? .12 : .55;
  }
  // Matching the slope is what saves a big landing: line up and the hit is soaked up, miss it and it is not.
  cushion(at, U0, R0) {
    surfNormal(at.x, at.z, at.y, 1.2, n_); const vn = -this.vel.dot(n_), free = this.assist ? 7 : 9; if (vn <= free) return;
    const off = Math.acos(clamp(U0.dot(n_), -1, 1)), ok = this.wet > .5 && U0.y > .3 ? 1 : 1 - smoothstep(this.assist ? 1.0 : .45, this.assist ? 1.6 : .8, off), most = this.assist ? 140 : 40;
    const cut = (Math.min(vn, most) - free) * ok * .94; this.lastVn = vn; this.lastOff = off;
    for (const o of [this.vel, this.hip.v, this.chest.v]) o.addScaledVector(n_, cut);
    this.events.push({ t: 'slam', v: vn, ok }); if (ok < .3 && !this.gentle) this.crash('landing'); this.w.multiplyScalar(1 - .5 * ok);
  }
  landed() {
    const flips = Math.round(this.spinX / (Math.PI * 2)), hit = Math.max(this.wheels[0].vx, this.wheels[1].vx), dist = Math.hypot(this.p.x - this.takeP.x, this.p.z - this.takeP.z), off = Math.acos(clamp(t1.set(0, 1, 0).applyQuaternion(this.q).dot(this.landN), -1, 1));
    this.events.push({ t: 'touch', air: this.air, dist, flips, hit, drop: this.airTop - this.p.y, off, yaw: this.slipYaw(), trick: this.trickT > .45 }); if (this.trickT > .62) this.crash('trick');
  }
  // at speed the bike lies along the ground under its two wheels: gas, brakes and bumps can no longer lift the nose or the tail.
  // Leaning back still picks the front up a little. Past the edge of a ramp it keeps the line of the wheel that is still on it
  level(F, I, speed, g) {
    const k = smoothstep(9, 34, Math.abs(speed)); if (k <= 0) return; const c = Math.hypot(F.x, F.z); if (c < .2) return;
    let fx = 0, fy = 0, fz = 0, fn = 0, fo = null, rx = 0, ry = 0, rz = 0, rn = 0, ro = null;
    for (const W of this.wheels) if (W.d.front) { fx += W.gx; fy += W.gy; fz += W.gz; fn++; if (W.on) fo = W.n; } else { rx += W.gx; ry += W.gy; rz += W.gz; rn++; if (W.on) ro = W.n; }
    if (!fn || !rn) return; fx = fx / fn - rx / rn; fz = fz / fn - rz / rn; fy = fy / fn - ry / rn; const L = Math.max(.6, Math.hypot(fx, fz)); let s = fy / L;
    if (!fo || !ro) { const n = fo || ro; if (!n) return; const own = clamp(-(n.x * F.x + n.z * F.z) / (c * Math.max(.2, n.y)), -2.2, 2.2); if (fo ? s > own + .28 : s < own - .28) s = own; }
    const want = Math.atan(clamp(s, -2.4, 2.4)) - (I.lean > 0 ? I.lean * .07 : I.lean * .24), have = Math.asin(clamp(F.y, -1, 1)), x = -F.z / c, z = F.x / c, w = this.w.x * x + this.w.z * z, t = k * g * (clamp(want - have, -.7, .7) * 21000 - w * 1500);
    this.T.x += x * t; this.T.z += z * t;
  }
  // The faster it goes, the more firmly the bike lies along the ground it is on and about to be on, whichever way that tilts: up, down
  // or sideways, in the middle of a turn too. Springs alone answer too late at four hundred, and the bike would lean into a rising slope
  settle(dt, I) {
    const V = this.vel, s = V.length(), k = smoothstep(13, 42, s); if (k <= 0) return; const p = this.p, near = this.grounded || this.air < .14 && this.eta < .16; if (!near) { this.sn = null; return; }
    const F = f_.set(0, 0, -1).applyQuaternion(this.q), c = Math.hypot(F.x, F.z); if (c < .25) return; const fx = F.x / c, fz = F.z / c, T = .028, x = p.x + V.x * T, z = p.z + V.z * T, y = p.y + Math.max(0, V.y * T) + .2, e = clamp(.75 + s * .009, .75, 2.1), w = .55 + s * .003, g = this.gn, own = clamp(-(g.x * fx + g.z * fz) / Math.max(.25, g.y), -2.2, 2.2), side = clamp(-(-g.x * fz + g.z * fx) / Math.max(.25, g.y), -2, 2);
    const h0 = surf(p.x, p.z, p.y), hF = surf(x + fx * e, z + fz * e, y + own * e), hB = surf(x - fx * e, z - fz * e, y), hR = surf(x - fz * w, z + fx * w, y), hL = surf(x + fz * w, z - fx * w, y); let up = (hF - hB) / (2 * e), lat = (hR - hL) / (2 * w); if (up < own - .30 || up > own + 1.3) up = own; if (Math.abs(lat - side) > .8) lat = side;          // past the edge of a ramp or a roof the line of the ground under the wheels counts
    const n = t1.set(-fx * up + fz * lat, 1, -fz * up - fx * lat).normalize(), sn = this.sn; if (sn) n.lerpVectors(sn, n, 1 - Math.exp(-dt * 34)).normalize(); (this.sn ||= v()).copy(n);
    const f = t2.copy(F).addScaledVector(n, -F.dot(n)).normalize(), r = t3.crossVectors(f, n), a = I.lean > 0 ? -I.lean * .07 : -I.lean * .24, rel = this.kind === 'buggy' ? 0 : this.leanK || 0; f.multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a)); const U = t4.crossVectors(r, f).multiplyScalar(Math.cos(rel)).addScaledVector(r, Math.sin(rel)), R = r.crossVectors(f, U).normalize();
    q1.setFromRotationMatrix(MX.makeBasis(R, U, f.negate())); const h = 1 - Math.exp(-dt * k * (10 + 12 * k)); qi.copy(this.q); this.q.slerp(q1, h); q1.copy(this.q).multiply(qi.invert()); for (const o of [this.hip, this.chest]) o.p.sub(p).applyQuaternion(q1).add(p); { const spin = this.w.dot(n); this.w.addScaledVector(n, -spin).multiplyScalar(1 - .75 * h).addScaledVector(n, spin); }
    // never into the ground: what pushes down into it goes along it instead
    const gap = (p.y - h0) * n.y, low = .43 - gap; if (low > 0 && low < 3) { const B = [V, this.hip.v, this.chest.v], vn = V.dot(n), up1 = low * (1 - Math.exp(-dt * 30 * (1 + low * 6))) / Math.max(.4, n.y); for (const o of [p, this.hip.p, this.chest.p]) o.y += up1; if (vn < 0) { const d = -vn * (1 - Math.exp(-dt * (22 + 90 * low))); for (const o of B) o.addScaledVector(n, d); const s1 = V.length(); if (s1 > 1) { const m = 1 + (Math.min(s, 400) / s1 - 1) * .9; for (const o of B) o.multiplyScalar(m); } } }
  }
  crash(why) { if (this.crashed) return; const up = 1 - 2 * (this.q.x * this.q.x + this.q.z * this.q.z), lie = this.grounded ? t1.set(0, 1, 0).applyQuaternion(this.q).dot(this.gn) : up; if (this.gentle && up > .2) return; if (this.assist && (why === 'hull' || why === 'lowside') && Math.max(up, lie) > .22) return; this.crashed = true; this.events.push({ t: 'crash', why, v: this.vel.length() }); }
  slipYaw() { f_.set(0, 0, -1).applyQuaternion(this.q); const a = Math.atan2(f_.x, -f_.z) - Math.atan2(this.vel.x, -this.vel.z); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }

  // ---- wingsuit: in the air the bike folds into your wings; touch the ground and it unfolds under you again ----
  high() { return this.p.y - surf(this.p.x, this.p.z, this.p.y); }
  eject() {
    if (this.suit || this.crashed || this.grounded || this.high() < 4) return false; const V = this.vel, s = Math.max(V.length(), 26), left = { t: 'eject', kind: this.kind, p: this.p.clone(), q: this.q.clone(), v: V.clone(), w: this.w.clone() }; this.suit = { t: 0, yaw: Math.atan2(-V.x, -V.z), pitch: Math.asin(clamp(V.y / s, -.9, .9)), bank: 0, sp: s, air0: this.air, from: this.p.clone() };
    this.vel.y += 9 * .4 ** this.kicks++; this.p.y += .5; this.trick = null; this.trickT = 0; this.aim = null; this.boosting = false; this.events.push(left); return true;      /* pushing off lifts him, but only once per jump: nobody climbs by changing over and over */
  }
  // wings away: a plain free fall, flat on the air. Pushing forward tips him over into a dive, head first; letting go levels him out again
  // out of his own jump, on foot: everything a flight needs to know, as if he had just left the ground here
  leap(yaw) { const V = this.vel, p = this.p; this.free = null; this.grounded = this.crashed = false; for (const o of [this.hip, this.chest]) { o.p.copy(p); o.v.copy(V); } this.q.setFromAxisAngle(t1.set(0, 1, 0), yaw); this.w.set(0, 0, 0); this.air = 0; this.kicks = 0; this.takeP = p.clone(); this.airTop = this.takeoffY = p.y; this.suit = { t: 0, yaw, from: p.clone() }; }
  spread(yaw) { const V = this.vel; V.y = Math.max(V.y, -30) + 9; const s = Math.max(V.length(), 26); this.p.y += .3; this.trick = this.aim = null; this.trickT = 0; this.boosting = false; this.suit = { t: 0, yaw, pitch: Math.asin(clamp(V.y / s, -.9, .9)), bank: 0, sp: s, air0: 0, from: this.p.clone(), foot: true }; this.kicks = 1; this.events.push({ t: 'spread' }); }
  dive(on = !this.suit?.dive) { const S = this.suit; if (!S || S.t < .15 || !!S.dive === on) return false; S.dive = on; S.head = S.fresh = false; this.events.push({ t: on ? 'dive' : 'wings' }); return true; }
  fly(dt) {
    const S = this.suit, I = this.input; if (S.done) return; S.t += dt; const dk = S.dk = (S.dk || 0) + ((S.dive ? 1 : 0) - (S.dk || 0)) * (1 - Math.exp(-dt * (S.dive ? 5 : 4))); this.tick = (this.tick | 0) + 1; this.air += dt; this.grounded = false; this.pre = 0;
    // The fixed physics clock also drives the joint springs. A bank
    // changes the heading first, then the flight path catches up.
    const turn=clamp(I.steer,-1,1),lean=clamp(I.lean,-1,1);
    // only a push that began in free fall counts: whoever still holds the gas from riding does not dive by accident
    if(!S.dive) S.head=S.fresh=false; else { if(lean<.25) S.fresh=true; const h=S.fresh&&lean>(S.head?.25:.5); if(h&&!S.head) this.events.push({t:'dart'}); S.head=h; }
    const hk=S.hk=(S.hk||0)+((S.head?1:0)-(S.hk||0))*(1-Math.exp(-dt*(S.head?4.2:2.8))),flat=S.dive&&!S.head;
    const lift=clamp((S.sp-19)/19,0,1),fast=clamp((S.sp-38)/63,0,1);
    const bankGoal=turn*(1.09-.11*fast);
    const glideTo=-.15-1.03*Math.max(0,lean)+Math.max(0,-lean)*.99*lift-.31*(1-lift)-.105*S.bank*S.bank,pitchGoal=glideTo+(-1.27-glideTo)*dk;
    const steps=Math.ceil(dt*120)||1,h=dt/steps;
    if(!S.pose){
      S.pose=new Float32Array(32);
      S.vBank=S.vPitch=S.burn=0;
    }
    this.boosting=this.wantBoost(I);
    this.boost=clamp(this.boost+(this.boosting?-.8:.09)*dt,0,1);
    S.burn+=((this.boosting?1:0)-S.burn)*(1-Math.exp(-8*dt));
    const P=S.pose;
    for(let m=0;m<steps;m++){
      S.vBank+=((bankGoal-S.bank)*69-12.6*S.vBank)*h;
      S.bank=clamp(S.bank+h*S.vBank,-1.17,1.17);
      S.vPitch+=((pitchGoal-S.pitch)*30-9.3*S.vPitch)*h;
      S.pitch=clamp(S.pitch+h*S.vPitch,-1.29,1.21);
      for(let j=0;j<16;j++){
        // Eight independent stations from gaze to toes, for yaw and flare.
        const i=j&7,rate=25/(1+.265*i),damp=.82-.026*i;
        const goal=j<8?turn:(.54*lean-.46*S.pitch);
        const follow=i===0?goal:.46*goal+.54*P[j-1];
        P[j+16]+=h*(rate*rate*(follow-P[j])-2*damp*rate*P[j+16]);
        P[j]+=h*P[j+16];
      }
    }
    if(flat){
      // flat on the air: gravity against the wind on chest and legs. He slows to an even fall, drifts a little and turns with his arms
      const V=this.vel,sp=Math.max(1,V.length()),a=S.yaw,up=Math.max(0,-lean),most=sp>110?60+1.5*(sp-110):60,kv=Math.min((.0052+.0050*up)*sp,most/sp),kh=Math.min(.0021*sp,.7*most/sp);
      S.yaw-=1.25*turn*dt; const fx=-Math.sin(a),fz=-Math.cos(a),go=(9+34*S.burn)*(1-up),sd=24*turn;
      V.x+=(fx*go-fz*sd-kh*V.x)*dt; V.z+=(fz*go+fx*sd-kh*V.z)*dt; V.y+=(-25.8-kv*V.y)*dt; S.sp=clamp(V.length(),18,330); S.pitch=clamp(Math.asin(clamp(V.y/Math.max(1,V.length()),-1,1)),-1.29,1.21); S.vPitch=0;
    }
    const curve=flat?0:clamp(26*Math.tan(S.bank)/Math.max(22,S.sp),-1.55,1.55);
    S.yaw-=curve*(1+1.5*dk)*dt;
    const drag=(.00152-.00130*dk)*S.sp*S.sp+1.9*S.bank*S.bank*(1-dk);
    if(!flat) S.sp=clamp(S.sp+(-(25.8+7*dk)*Math.sin(S.pitch)-drag+36*S.burn)*dt,18,S.dive?330:Math.max(125,S.sp-95*dt));
    q1.setFromAxisAngle(t1.set(0, 1, 0), S.yaw); this.q.copy(q1).multiply(qi.setFromAxisAngle(t1.set(1, 0, 0), S.pitch)).multiply(qi.setFromAxisAngle(t1.set(0, 0, 1), -S.bank)); f_.set(0, 0, -1).applyQuaternion(this.q); u_.set(0, 1, 0).applyQuaternion(this.q);
    if(!flat) { t2.copy(f_).multiplyScalar(S.sp); t2.y -= 1.2 + 2.7*S.bank*S.bank + 2*(1-lift); this.vel.lerp(t2, 1 - Math.exp(-dt * (6.1-2.2*fast))); }
    const lie=dk*(1-hk); if(lie>.001) { this.q.copy(q1).multiply(qi.setFromAxisAngle(t1.set(1, 0, 0), S.pitch+(-.10+.30*Math.max(0,-lean)-S.pitch)*lie)).multiply(qi.setFromAxisAngle(t1.set(0, 0, 1), -S.bank*(1-.62*lie))); f_.set(0, 0, -1).applyQuaternion(this.q); u_.set(0, 1, 0).applyQuaternion(this.q); } /* it carries you for as long as you like */ this.p.addScaledVector(this.vel, dt); this.w.set(0, 0, 0); this.roll = S.bank; this.hip.p.copy(this.p); this.hip.v.copy(this.vel); this.chest.p.copy(this.p).addScaledVector(f_, SPINE * .97).addScaledVector(u_, SPINE * .16); this.chest.v.copy(this.vel); this.airTop = Math.max(this.airTop, this.p.y);
    if (!(this.tick % 12)) { this.wet = seaAt(this.p.x, this.p.z, this.p.y); this.spot(); }
    /* he falls several metres between two pictures, so what lies between the last place and this one counts too: no roof is fallen through */
    const top = surf(this.p.x, this.p.z, Math.max(this.p.y, Math.min(S.py ?? -1e9, this.p.y + 14))); S.py = this.p.y; if (this.p.y - top < 1.5 + Math.max(0, -this.vel.y) * .012) { const up = top + .4 - this.p.y; if (up > 0) for (const p of [this.p, this.hip.p, this.chest.p]) p.y += up; if (S.dive && S.dk > .2 && S.t > .35) { S.done = true; this.events.push({ t: 'hero', v: this.vel.length() }); } else if (S.foot && !S.done && S.t > .2) { S.done = true; this.events.push({ t: 'feet', v: Math.max(0, -this.vel.y) }); } else if (!S.done) this.mount(true); }
  }
  mount(ground) {                       // back on the bike, on the ground or in mid air
    const S = this.suit; if (!S) return; if (ground) this.kicks = 0; const keep = { boost: this.boost, air: this.air, takeP: this.takeP, airTop: this.airTop, takeoffY: this.takeoffY }, V = this.vel.clone(), P = this.p.clone(), dist = Math.hypot(P.x - S.from.x, P.z - S.from.z);
    const J = ground && deck.on && deckTop(P.x, P.z, P.y) > -1e8; if (J) V.addScaledVector(deck.v, -1); if (ground) { surfNormal(P.x, P.z, P.y, 1.2, n_); const vn = -V.dot(n_), sp = V.addScaledVector(n_, vn).length(); this.reset(P.x, P.z, Math.atan2(-V.x, -V.z), clamp(sp * .96 + 4, J ? 4 : 20, 110), P.y + 1); if (J) for (const o of [this.vel, this.hip.v, this.chest.v]) o.addScaledVector(deck.v, 1); this.boost = keep.boost; this.events.push({ t: 'mount', v: vn, time: S.t, dist, drop: keep.airTop - P.y }); }
    else { this.reset(P.x, P.z, S.yaw, 0); const d = P.sub(this.p); this.p.add(d); this.hip.p.add(d); this.chest.p.add(d); q1.setFromAxisAngle(t1.set(0, 1, 0), S.yaw); this.q.copy(q1); for (const o of [this.vel, this.hip.v, this.chest.v]) o.copy(V); this.world(t1.copy(this.K.stand.h).sub(COM), this.hip.p); this.world(t1.set(0, this.K.stand.h.y + .34, 0).sub(COM), this.chest.p); Object.assign(this, keep); this.grounded = false; this.support = 0; for (const w of this.wheels) { w.on = false; w.N = 0; w.x = 0; w.spin = V.length() / w.d.r; } this.events.push({ t: 'remount', time: S.t, dist }); }
  }
  // nitro won in the air is kept back until the wheels are down, so nobody can fly on boost alone
  wantBoost(I) { const go = I.boost && (this.wanted ? this.boost > .01 : !this.held && this.boost > .3); this.wanted = go; if (go) this.held = true; else if (!I.boost) this.held = false; return go; }
  refill(k) { if (this.grounded && !this.suit) this.boost = Math.min(1, this.boost + k); else this.bank = Math.min(1, (this.bank || 0) + k); }
  state() { return { v: this.vel.length(), y: this.p.y, air: this.air }; }
}
