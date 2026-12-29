// The journey out of this world: through a portal, down the road in space, between two worlds, out into the dark, through
// a black hole, and down out of the sky of a green world. Every place runs on into the next: nothing is ever cut.
import * as T from '../vendor/three.module.min.js';
import { SIZE } from './rider.js';
import { Swing, SPOT, sit, lean, press } from './mounting.js';
import { U, LITE, sendCoast } from './shared.js';
import { stage, realm, wave, grown, height, surf, solid, seaAt, boostAt, citiesNear, cityMask, raw, setHill, knoll, peakAt, biome, towerAt, dreamsNear, layCoast, inland, townAhead, giantsAhead } from './terrain.js';
import { noCoast, coast, shoreS } from './shore.js';
import { fireNoise } from './boom.js';
import { CRUISE } from './bike.js';
import { Spire, SIZE as TOWER, REACH } from './spire.js';
import { Giant } from './giant.js';
import { Slam } from './slam.js';
import { climb } from './climb.js';
import { SkyRoad } from './skyroad.js';
import { Night, LIGHT } from './night.js';
import { Deep, GLOW } from './deep.js';
import { SpaceSky, BlackHole, Tesseract, BluePlanet, Worlds, Clash, Blast, HIT, BLOW } from './cosmos.js';
import { WASH } from './nova.js';
import { Blaze } from './blaze.js';
import { SpaceRoad, Traffic, Meteors, road, PER, HOLE as MISSING } from './space.js';
import { Crush } from './crush.js';
import { setPath } from './path.js';
import { Warp } from './warp.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, pick = a => a[Math.random() * a.length | 0], ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const C = (r, g, b) => new T.Color().setRGB(r, g, b);
const AIR = { space: { sun: v(-.60, .60, .52).normalize(), c: C(2.6, 2.3, 1.9), amb: C(.26, .40, .52), gnd: C(.08, .22, .28), zen: C(.0012, .0012, .003), mid: C(.002, .010, .016), hor: C(.004, .042, .050), night: .12, gold: 0, glow: .25, exp: 1.05, sat: 1.14, bloom: .24 },
  tess: { sun: v(.25, .55, .80).normalize(), c: C(2.3, 1.45, .62), amb: C(.44, .31, .17), gnd: C(.08, .17, .38), zen: C(.10, .05, .02), mid: C(.45, .24, .07), hor: C(.05, .22, .62), night: .12, glow: .2, exp: 1.0, sat: 1.10, bloom: .26 },
  bliss: { sun: v(-.46, .64, .30).normalize(), c: C(2.75, 2.5, 2.0), amb: C(.30, .50, .82), gnd: C(.12, .34, .04), zen: C(.0015, .035, .36), mid: C(.006, .19, .95), hor: C(.30, .72, 1.12), night: 0, glow: .5, exp: .98, sat: 1.20, bloom: .13 } };
const HEAT = { c: C(4.6, 1.5, .42), amb: C(.62, .24, .12), gnd: C(.70, .20, .04) }, DIM = { c: C(1.15, 1.25, 1.5), amb: C(.10, .13, .19), gnd: C(.03, .04, .06) };       // between the worlds, and out in the dark
// nothing to stand on
Object.assign(AIR, LIGHT, { under: GLOW });
const VOID = { height: () => -1e5, normal: (x, z, e, o) => o.set(0, 1, 0), boost: () => 0, dirt: () => 0, spot: (x, z) => ({ x, z }), turn: () => 0, hold() { } };
const UP = v(0, 1, 0), EX = v(1, 0, 0), AHEAD = v(0, 0, -1), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), E1 = new T.Euler(), ease = (r, dt) => 1 - Math.exp(-r * dt), turnY = a => new T.Quaternion().setFromAxisAngle(UP, a), turnX = a => new T.Quaternion().setFromAxisAngle(EX, a);
// when things happen. SQUEEZE: seconds between the two worlds. After the blast: when the black hole starts, and how long it pulls. SHAFT: seconds in the tesseract before its far end opens
const GATE_Z = -40, SQUEEZE = 30, END = BLOW + 15.5, HOLE = END + 4.5, PULL = 11, SHAFT = 11.5, EXIT = 3.4, HIGH = 1050;
const CLOUD = [[1500, 700, 900, 1700], [2500, 650, 1200, 2100], [3600, 560, 1500, 2000], [4700, 480, 1700, 1700], [1900, 1500, 1500, 2100], [2900, 1450, 1700, 2300], [3900, 1150, 2000, 1900], [1600, 2350, 1900, 1900], [2500, 2450, 2100, 2200], [3300, 2050, 2200, 1800], [1700, 3200, 2300, 1700], [2400, 3350, 2500, 1500], [1100, 300, -300, 900], [2100, 300, 100, 1200]];      // metres to the left of the tower, up, behind it, and how wide
const DROP = 14;                                                                     // so many metres before the spot you still fall forward
const FRONT = 2.0;                                                                   // the landing is seen from the front, a little to the side: this far round from the opening picture
const VIEW = { x: -3.1, y: 2.95, z: 6.6, pitch: -.085, fov: 50, tall: [-.78, 1.3, 6.6] };                     // the camera of the opening picture of the green world
const HUES = [[.30, .75, 1.6], [1.6, .42, .16], [1.35, 1.0, .55], [.35, 1.3, 1.25], [1.1, .40, 1.6], [1.6, .70, .30]];
const still = b => { b.grounded = true; b.air = 0; b.roll = 0; b.steer = 0; b.boosting = false; b.hip.p.copy(b.p); b.chest.p.copy(b.p).add(UP); b.hip.v.copy(b.vel); b.chest.v.copy(b.vel); };

// ---- the free eye: with no bike to follow, the camera hangs behind the rider at an attitude of its own ----
export class Eye {
  constructor() { this.k = 0; this.q = new T.Quaternion(); this.off = v(); this.rest = v(0, .75, 4.4); this.fov = 66; this.out = 0; }
  // take over from wherever the camera is at this moment, so nothing jumps
  grab(cam, org, p) { this.q.copy(cam.quaternion); this.off.copy(cam.position).add(org).sub(p).applyQuaternion(q1.copy(this.q).invert()); this.fov = cam.fov; this.k = 1; this.out = 0; this.wide = 0; this.rest.set(0, .75, 4.4); }
  step(dt, tall) { if (!this.k) return; this.off.lerp(this.rest, ease(.8, dt)); this.fov = lerp(this.fov, this.wide || (tall ? 86 : 68), ease(.7, dt)); if (this.out) this.k = Math.max(0, this.k - dt / this.out); }
}

// ---- without the bike. b.free takes over from the wheels: falling, getting up, or walking ----
// mode: 'loose' thrown away by the blast, then drifting. 'deep' down the shaft. 'sky' out of the sky of the green world
class Fall {
  constructor(trip) { this.kind = 'fall'; this.trip = trip; this.mode = 'loose'; this.t = 0; this.wild = 1; this.x = this.y = this.vx = this.vy = 0; this.w = v(3.0, .8, 1.5); this.look = v(0, 0, -1); this.bank = 0; this.grip = 1; this.dk = 0; this.dive = 0; this.box = 0; this.fresh = false; }
  to(mode) { this.mode = mode; this.t = 0; this.x = this.y = 0; }
  move(dt, b) {
    this.t += dt; this.dk = lerp(this.dk, this.dive, ease(this.dive > this.dk ? 1.8 : 5, dt)); const I = b.input, eye = this.trip.eye, fx = clamp(I.fx || 0, -1, 1), fy = clamp(I.fy || 0, -1, 1), t = this.t;
    if (this.mode === 'loose') {
      // the tumbling dies down to a slow turn; steering turns your head and body, with nothing to stop you but yourself
      this.wild = lerp(this.wild, .12, ease(.4, dt)); const l = this.w.length(); this.w.multiplyScalar(Math.max(.15, l * Math.exp(-.62 * dt)) / l); b.q.premultiply(q1.setFromAxisAngle(q3v.copy(this.w).normalize(), this.w.length() * dt));
      const k = ss(1.6, 4.2, t) * this.grip; this.vx = lerp(this.vx, -fx * 1.25 * k, ease(1.7, dt)); this.vy = lerp(this.vy, fy * .95 * k, ease(1.7, dt)); const e = eye.q, y = this.vx * dt, x = this.vy * dt; q2.setFromAxisAngle(q3v.set(0, 1, 0).applyQuaternion(e), y); q3.setFromAxisAngle(q3v.set(1, 0, 0).applyQuaternion(e), x); q2.multiply(q3); e.premultiply(q2).normalize(); b.q.premultiply(q3.identity().slerp(q2, .8)).normalize();
      b.vel.multiplyScalar(Math.exp(-.55 * dt)); b.p.addScaledVector(b.vel, dt);
    } else if (this.mode === 'deep') {
      this.dive = 1; this.wild = lerp(this.wild, 0, ease(.8, dt)); const Q = this.trip.turn; this.vx += (fx * 26 - this.x * 5 - this.vx * 2.2) * dt; this.vy += (fy * 20 - this.y * 5 - this.vy * 2.2) * dt; const dx = this.vx * dt, dy = this.vy * dt; this.x += dx; this.y += dy; b.vel.set(this.vx, this.vy, -55).applyQuaternion(Q); b.p.addScaledVector(b.vel, dt);
      this.bank = lerp(this.bank, -this.vx * .05 + Math.sin(t * .42) * .12, ease(1.8, dt)); q1.setFromEuler(E1.set(-1.30 + this.vy * .022, 0, 0, 'YXZ')).multiply(q2.setFromAxisAngle(UP, -this.bank)).premultiply(q3.setFromAxisAngle(UP, this.vx * -.022)).premultiply(Q); b.q.slerp(q1, ease(2.2, dt));      /* head first down the shaft, body straight */
    } else {
      // flat on the air towards the green. Pushing forward tips him over, head first with his arms back, and letting go levels him out. Close to the grass he swings his feet down
      const g = height(b.p.x, b.p.z), up = b.p.y - g, near = ss(420, 60, up), feet = ss(100, 26, up), low = ss(125, 60, up); if (fy < .25) this.fresh = true; const dart = this.fresh && fy > (this.dive ? .25 : .5) && low < .5; if (dart && !this.dive) this.trip.h.snd.play('whoosh', .7, .8); this.dive = dart ? 1 : 0; this.box = lerp(this.box, 1 - low, ease(2, dt)); const hk = this.dk, vy = lerp(lerp(74, 80, near), lerp(150, 165, near), hk), vz = lerp(40, 46, hk); this.wild = lerp(this.wild, .15, ease(1, dt)); this.vx = lerp(this.vx, fx * 34, ease(1.4, dt)); b.vel.lerp(q3v.set(this.vx, -vy, -vz - Math.min(0, fy) * 16), ease(t < 2 ? .9 : 1.5, dt)); b.p.addScaledVector(b.vel, dt); this.bank = lerp(this.bank, -this.vx * .026, ease(2.5, dt));
      q1.setFromEuler(E1.set(lerp(-1.46 + .22 * Math.max(0, -fy), -2.28 + .16 * near, hk), this.vx * -.010, 0, 'YXZ')).multiply(q2.setFromAxisAngle(UP, -this.bank)); b.q.slerp(q1, ease(1.5, dt)); if (feet > 0) { this.wild *= 1 - feet; b.q.slerp(q2.setFromAxisAngle(q3v.set(1, 0, 0), -.45), ease(16 * feet, dt)); } this.up = up; if (up < 1.2) { b.p.y = g + .55; this.trip.touchdown(); }
    }
    this.look.copy(AHEAD).applyQuaternion(eye.q).setY(0); if (this.look.lengthSq() < .01) this.look.copy(AHEAD); this.look.normalize(); still(b);
  }
}
const GROWN = 8.5;                  // seconds until the hill stands again, as far as the eye can see
const q3v = v(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// down out of the sky at full speed: one knee, one foot and a fist in the ground. Holds it, looks up, and stands
const HOLD = 1.78, RISE = 1.62;
class Down {
  constructor(b, yaw) {
    this.kind = 'down'; this.yaw = yaw; this.T1 = HOLD;
    this.t = this.sp = this.up = this.gaze = this.sink = 0;
  }
  move(dt, b) {
    const t = this.t += dt;
    // The incoming fall blends into this pose. Peak compression lands
    // just as the blend finishes, then there is one small recoil.
    this.sink = ss(0,.18,t) - 1.09*ss(.18,.43,t) + .09*ss(.43,.65,t);
    this.gaze = ss(.69,1.67,t);
    this.up = clamp((t-HOLD)/RISE,0,1);
    b.p.y = surf(b.p.x,b.p.z,b.p.y+1)+.55;
    b.vel.set(0,0,0); b.q.setFromAxisAngle(UP,this.yaw); still(b);
    if(this.up >= 1){
      b.free = new Walk(b,b.p.x,b.p.z,this.yaw);
      b.events.push({t:'up'});
    }
  }
}
// metres a second on foot: the stick alone, with sprint; how quickly he gets going, stops and turns. The last fight has its own (boss.js)
const PACE = { walk: 1.85, jog: 3.5, fast: 9.5, go: 5.2, stop: 6.5, turn: 1 };          // super sprint (fight.js: two taps, the second one held) has its own top speed: w.super
export class Walk {
  // while he gets on or off the bike the movement leads him (mounting.js)
  static walls = null; static at = v();          // what he cannot walk through: set by the story (saga.js)
  constructor(b, x, z, yaw) { this.kind = 'foot'; Object.assign(this, { yaw, sp: 0, ph: 0, turn: 0, push: 0, vy: 0, airK: 0, jump: false, was: 0, t: 0, cy: yaw, cp: -.13, lt: 9, seen: false, fp: false, look: v(-Math.sin(yaw), 0, -Math.cos(yaw)) }); b.p.set(x, surf(x, z, b.p.y) + .55, z); b.vel.set(0, 0, 0); b.q.setFromAxisAngle(UP, yaw); still(b); }
  // the sword away: he walks. The sword in his hand: he jogs
  get easy() { const P = this.pace || PACE; return P.jog && this.arms?.sword > .5 ? P.jog : P.walk; }
  // he gets going and stops within reason, however fast the super sprint is
  gain(want, k, dt) { const s = this.sp, n = lerp(want < 0 ? s : Math.max(0, s), want, k); return !this.pace && Math.max(s, want) > 12 ? clamp(n, s - 62 * dt, s + 58 * dt) : n; }
  move(dt, b) {
    this.t += dt; const I = b.input; if (this.act) { const p0 = this.ph; if (this.act.step(dt, this, b, I, (x, z) => surf(x, z, b.p.y) + .55)) { if (b.free !== this) return; this.look.set(-Math.sin(this.cy), 0, -Math.cos(this.cy)); this.push = this.turn = this.airK = 0; const a = this.sp; this.ph += dt * (a > .05 ? 6.28318 * a / b.moves.stride(a) : 0); if (Math.floor(this.ph / Math.PI) !== Math.floor(p0 / Math.PI)) b.events.push({ t: 'step', k: .4 + a * .08 }); b.vel.set(0, 0, 0); b.q.setFromAxisAngle(UP, this.yaw); b.wet = b.sand = 0; b.inside = 0; still(b); this.was = I.preload; return; } } const fy = clamp(I.fy || 0, -1, 1), fx = clamp(I.fx || 0, -1, 1), run = I.boost ? 1 : 0, s0 = this.sp;
    const V = this.mv; if (V) {          // a blow, a duck or an aimed bow leads his feet (fight.js)
      this.yaw += wrap(V.yaw - this.yaw) * ease(V.k || 20, dt); this.sp = lerp(this.sp, V.sp, ease(16, dt)); this.turn = lerp(this.turn, 0, ease(8, dt)); this.spin = 0; this.lt = 0; if (this.fp) this.cy = this.yaw;
    } else if (this.fp) {          // through his own eyes: forward is where he faces, left and right turn him
      const want = fy > 0 ? fy * (run ? this.super || (this.pace || PACE).fast : this.easy) : fy * 1.1; this.sp = this.jump && this.big ? clamp(this.sp + (fy > .1 ? 10 : fy < -.1 ? -34 : -1.5) * dt, 0, Math.max(this.super || 30, this.sp)) : this.gain(want, ease(want > this.sp ? 3.2 : 6, dt), dt); this.turn = lerp(this.turn, fx, ease(7, dt)); this.yaw -= this.turn * Math.max(1.3, 2.5 - .10 * Math.abs(this.sp)) * dt; this.cy = this.yaw;
    } else {                // seen from behind: he goes where the stick points, as seen on the screen. The stick alone is always a walk, however far you push it; only nitro makes him sprint
      const m = Math.min(1, Math.hypot(fx, fy)), on = m > .08, P = this.pace || PACE, d = on ? wrap(this.cy - Math.atan2(fx, fy) - this.yaw) : 0, a = Math.abs(d), face = 1 - .8 * ss(.7, 2.2, a), air = this.jump && this.big, back = air && on && a > 2.1, want = air ? 0 : !on ? 0 : (run && m > .4 ? this.super || P.fast : Math.min(1, m / .8) * this.easy) * face;
      if (air) this.sp = clamp(this.sp + (back ? -38 * m : on ? 10 * m * Math.cos(a) : -1.5) * dt, 0, Math.max(this.super || 30, this.sp)); else this.sp = this.gain(want, ease(want > this.sp ? (this.sp < 1.2 ? P.go : P.go * .75) : on ? 4.5 : P.stop, dt), dt); if (!on && this.sp < .04) this.sp = 0; const top = lerp(lerp(8.5, 3.6, ss(1.5, 7, this.sp)), 2.3, ss(11, 26, this.sp)) * (1 - .35 * ss(26, 55, this.sp)) * P.turn, w = back ? 0 : clamp(d * (this.jump ? 5 : 8), -top, top); this.spin = lerp(this.spin || 0, w, ease(16, dt)); this.yaw += this.spin * dt; this.turn = lerp(this.turn, clamp(-this.spin / 2.6, -1, 1), ease(8, dt));
      // the view swings round behind him by itself, slowly, once you leave it alone
      this.lt += dt; if (this.lt > 1.1 && this.sp > .6) { const e = wrap(this.yaw - this.cy); if (Math.abs(e) < 2.3) this.cy += clamp(e * .8, -.40, .40) * clamp(this.lt - 1.1, 0, 1) * (1 - ss(1.5, 2.3, Math.abs(e))) * dt; this.cp = lerp(this.cp, -.13, ease(.6 * clamp(this.lt - 2, 0, 1), dt)); }
    }
    this.look.set(-Math.sin(this.cy), 0, -Math.cos(this.cy)); this.push = lerp(this.push, clamp((this.sp - s0) / Math.max(dt, .001) * .08, -.8, 1), ease(9, dt));
    this.bank = lerp(this.bank || 0, this.jump ? clamp((this.fp ? this.turn : -(this.spin || 0) / 1.5), -1, 1) : 0, ease(7, dt));
    const fX = -Math.sin(this.yaw), fZ = -Math.cos(this.yaw); let nx = b.p.x + (V ? V.x : fX * this.sp) * dt, nz = b.p.z + (V ? V.z : fZ * this.sp) * dt; if (Walk.walls) { const q = Walk.at, n = Math.min(9, Math.ceil(Math.hypot(nx - b.p.x, nz - b.p.z) / .3)) || 1, ex = (nx - b.p.x) / n, ez = (nz - b.p.z) / n; nx = b.p.x; nz = b.p.z; for (let i = 0; i < n; i++) { nx += ex; nz += ez; q.set(nx, b.p.y - .55, nz); if (Walk.walls(q, .36, 1.75)) { nx = q.x; nz = q.z; } } } const wall = (x, z) => { const T1 = towerAt(x + fX * .5 * Math.sign(this.sp), z + fZ * .5 * Math.sign(this.sp), b.p.y); return T1 && b.p.y < T1.roof || wave.spire && wave.r < 0 && !(climb.on && climb.top(x, z, b.p.y) > -1e8) && Math.hypot(x - wave.spire.x, z - wave.spire.z) < REACH - 200 || seaAt(x + fX * 1.2 * Math.sign(this.sp), z + fZ * 1.2 * Math.sign(this.sp)) > .3; }; if (!stage.on && wall(nx, nz)) { if (!wall(nx, b.p.z)) nz = b.p.z; else if (!wall(b.p.x, nz)) nx = b.p.x; else { nx = b.p.x; nz = b.p.z; this.sp *= .5; } }
    const run0 = Math.hypot(nx - b.p.x, nz - b.p.z); b.p.x = nx; b.p.z = nz; const g = surf(nx, nz, b.p.y) + .55; const lp = this.lp ||= { t: 9, up: false, v: 0, run: 0, high: 0, hit: 9, fell: 0 }; lp.t += dt; lp.hit += dt; const far = !!this.super && this.sp > 13; this.coil ??= -1; if (this.jump) this.coil = -1; else if (this.coil >= 0) this.coil += dt / .22;          // for a big leap he bends down first, on the ground
    if (I.preload && !this.jump && far && this.coil < 0) this.coil = 0; else if (this.coil >= 1 || I.preload && !this.jump && !this.was && !far && this.coil < 0) { const o = this.coil >= 1; this.coil = -1; this.jump = true; this.big = this.own = o; this.jt = 0; this.vy = o ? 16.5 + clamp(this.rise || 0, 0, 14) : 6.4; b.events.push({ t: 'hop' }); lp.t = 0; lp.up = true; lp.run = this.sp; } else if (!this.jump) {          // off the end of a ramp, a roof or a cliff he flies on the way he was going
      const up = (g - this.g0) / Math.max(dt, .004), pad = this.super ? boostAt(nx, nz, b.p.y) : 0, r0 = this.rise || 0; if (pad) { this.sp = Math.min(74, this.sp + 46 * dt); this.padT = .25; } else this.padT = Math.max(0, (this.padT || 0) - dt);
      if (this.g0 - g > 1.1 + 1.6 * run0 || this.sp > 13 && r0 - up > 9 && r0 > -this.sp * .12) { const k = this.padT > 0 ? 1 : 0, far1 = this.sp > 13; this.jump = true; this.big = far1; this.own = false; this.jt = far1 && r0 > 2 ? .42 : 9; this.vy = clamp(r0 * (1 + .15 * k), 0, 44) + (far1 && r0 > 2 ? 4 + 11 * k : 0); if (far1 && r0 > 2) { this.kicked = k || .01; lp.t = 0; } else lp.t = .3; lp.up = true; lp.run = this.sp; this.rise = 0; }
      else if (up < 60) this.rise = lerp(r0, up, ease(16, dt));
    }
    // a crest or a ramp was quicker than his jump: it still counts
    if (this.jump && this.big && !this.own && I.preload && (!this.was || this.coil >= 0)) { this.coil = -1; this.own = true; this.jt = 0; this.vy = 15 + clamp(this.vy, 0, 20); lp.t = 0; lp.run = this.sp; }
    this.was = I.preload; this.g0 = g;
    if (this.jump) { this.jt = (this.jt || 0) + dt; this.vy = Math.max(-95, this.vy - (this.big && this.vy < 0 ? 19 : 13) * dt); { const e0 = Math.min(this.eta || 0, 3), h1 = Math.max(0, b.p.y - .55 - surf(nx + fX * this.sp * e0, nz + fZ * this.sp * e0, b.p.y)); this.eta = lerp(this.eta || 0, (this.vy + Math.sqrt(this.vy * this.vy + 38 * h1)) / 19, ease(20, dt)); } if (this.big && I.preload && this.jt < .42) this.vy += 27 * dt; b.p.y += this.vy * dt; lp.v = this.vy; if (b.p.y <= g) { b.p.y = g; this.jump = false; lp.up = false; lp.hit = 0; lp.fell = -this.vy; this.rise = this.eta = 0; this.g0 = g; b.events.push({ t: 'step', k: 1.6 }); } lp.high = b.p.y - g; } else b.p.y = lerp(b.p.y, g, ease(26 + 3 * run0 / Math.max(dt, .004), dt)); this.airK = lerp(this.airK, this.jump ? 1 : 0, ease(10, dt));
    const p0 = this.ph, a = Math.abs(this.sp); this.ph += dt * (a > .05 ? 6.28318 * a / b.moves.stride(a) : 0) * Math.sign(this.sp || 1); if (!this.jump && Math.floor(this.ph / Math.PI) !== Math.floor(p0 / Math.PI)) b.events.push({ t: 'step', k: Math.min(1.5, .4 + a * .08) });
    b.vel.set(fX * this.sp, this.jump ? this.vy : 0, fZ * this.sp); b.q.setFromAxisAngle(UP, this.yaw); b.wet = b.sand = 0; b.inside = 0; still(b);
  }
}

export class Trip {
  // h: what the game lends us: bike, near, flash, shake, add, word, slam, note, snd, fx, ring and so on
  constructor(h) { this.h = h; this.dusk = new Night(h); this.dusk.trip = this; this.deep = new Deep(h); this.deep.trip = this; this.quake = null; this.where = 'earth'; this.t = 0; this.built = false; this.mix = 1; this.eye = new Eye(); this.turn = new T.Quaternion(); this.sq = this.bang = null; this.exit = 1; this.stop = 0; this.park = null; this.fresh = 9; this.asks = ['', '']; }
  // away: the hill is not there at all. green: the hill is there but everything on it is still asleep under the grass
  get AIR() { return AIR; }
  get on() { return this.where === 'space' || this.where === 'tess' || this.dusk.on || this.where === 'under'; }
  get green() { return this.where === 'bliss'; }
  get walking() { return this.h.bike.free?.kind === 'foot'; }
  // how much of the sun still flares into the camera
  get glare() { return this.where === 'tess' || this.where === 'under' ? 0 : this.where !== 'space' ? 1 : this.bang !== null ? 0 : .5 * (1 - ss(1, 6, this.sq || 0)); }
  get mute() { return this.bang !== null; }               // out in the dark: no words, no numbers, no sound
  get booms() { return [this.boom, ...this.cl.map(c => c.o)].map(o => o.boom); }
  build() { for (const _ of this.parts()); }
  // built piece by piece, so that it can be spread over many pictures
  *parts() {
    if (this.built) return; const h = this.h; this.farX = new T.Scene(); this.sky = new SpaceSky(this.farX); this.sky.visible = false; yield* fireNoise(); yield; this.worlds = new Worlds(this.farX, 8); yield; this.cl = [0, 1, 2].map(() => ({ o: new Clash(this.farX), axis: v(1, 0, 0), pos: v() })); this.near8 = [...Array(8)].map(() => ({ pos: v() })); yield; this.boom = new Blast(this.farX); this.boom.visible = false; yield; this.hole = new BlackHole(this.farX); this.warp = new Warp(this.farX); yield; this.tess = new Tesseract(h.near); this.shaft(); this.blue = new BluePlanet(h.farS); this.none = new T.Scene(); yield; this.title = new Giant(h.near); yield; h.ready(this.title.m, true); this.slam = new Slam(h.near); h.ready(this.slam.m, true); h.tower().then(d => { if (d) { this.spire = new Spire(h.near, h.farS, d); h.ready(this.spire.m); if (d.road) { climb.load(d.road); this.way = new SkyRoad(h.near, h.farS, this.spire.u.uCO); h.ready(this.way.m); } this.setTower(); this.show(); } }); this.gold = new T.Scene(); this.gold.add(new T.Mesh(new T.SphereGeometry(5e3, 16, 10), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 n=normalize(d); float b=step(.6,fract(n.y*5.+n.x*3.)); gl_FragColor=vec4(mix(vec3(.10,.32,.95),vec3(.95,.55,.18)*(.5+b),smoothstep(-.9,-.2,n.z)),1.); }' }))); yield; this.crush = new Crush(h.near); this.crush.visible = false; yield; this.road = new SpaceRoad(h.near); this.road.visible = false; yield; this.cars = new Traffic(h.near); this.cars.visible = false; yield; this.met = new Meteors(h.near); this.blaze = new Blaze(h.near); this.built = true; this.show();
  }
  // the shaft can point anywhere (it starts the way you were looking in the black hole, and ends pointing down at the green
  // world), and its back wall stands 720 m away, in front of the land below, so only the open end shows that land
  shaft() {
    const uTurn = this.uTurn = { value: new T.Matrix3() }; this.tess.mesh.renderOrder = 30; this.tess.lattice.renderOrder = 31; for (const m of [this.tess.mesh, this.tess.lattice]) { const s = m.material; s.uniforms.uTurn = uTurn; if (m === this.tess.mesh) s.vertexShader = 'uniform mat3 uTurn;' + s.vertexShader.replace('*mat3(viewMatrix);', '*mat3(viewMatrix)*uTurn;').replace('gl_Position=vec4(position.xy,.9999998,1.);', 'vec4 bk=projectionMatrix*vec4(0.,0.,-720.,1.); gl_Position=vec4(position.xy,bk.z/bk.w,1.);'); else s.vertexShader = 'uniform mat3 uTurn;' + s.vertexShader.replace('mat3(viewMatrix)*eye', 'mat3(viewMatrix)*(uTurn*eye)'); if (!/uTurn;[^]*uTurn/.test(s.vertexShader)) console.error('the shaft cannot turn'); }
  }
  show() { const s = this.where === 'space', road = s && !this.lost; if (!this.built) return; this.hole.visible = s && this.bang !== null && this.bang > HOLE; this.boom.visible = s && this.bang !== null && this.bang < END; this.tess.visible = this.where === 'tess' || this.where === 'bliss' && this.exit < 1; this.blue.visible = false; if (this.spire) this.spire.visible = this.where === 'bliss' || this.where === 'grow'; if (this.way) this.way.visible = this.where === 'bliss' || this.where === 'grow'; this.sky.visible = s; this.worlds.visible = s; for (const c of this.cl) c.o.visible = s && !!c.on; this.road.visible = this.cars.visible = road; this.met.visible = s || this.hot > 0; this.crush.visible = s && this.sq !== null && this.sq > .34; }
  // the light of the place we are in, written over the light of the hill
  light() { const A = AIR[this.where === 'grow' ? 'bliss' : this.where]; if (!A) return null; const k = this.where === 'grow' ? 1 - this.mix : 1; if (k < 1) { U.uSun.value.lerp(A.sun, k).normalize(); U.uSunC.value.lerp(A.c, k); for (const [u, q] of [['uAmb', 'amb'], ['uGnd', 'gnd'], ['uZen', 'zen'], ['uMid', 'mid'], ['uHor', 'hor']]) U[u].value.lerp(A[q], k); for (const u of ['uNight', 'uGold']) U[u].value *= 1 - k; U.uGlow.value = lerp(U.uGlow.value, A.glow, k); return A; }
    U.uSun.value.copy(A.sun); U.uSunC.value.copy(A.c); for (const [u, k] of [['uAmb', 'amb'], ['uGnd', 'gnd'], ['uZen', 'zen'], ['uMid', 'mid'], ['uHor', 'hor']]) U[u].value.copy(A[k]); U.uNight.value = A.night; U.uGold.value = 0; U.uGlow.value = A.glow;
    if (this.where === 'tess') { const d = 1 - ss(1, 5, this.t); for (const [u, k] of [['uSunC', 'c'], ['uAmb', 'amb'], ['uGnd', 'gnd']]) U[u].value.lerp(DIM[k], d); return A; }
    if (this.where === 'space') { const s = this.bang, h = s === null ? this.sq === null ? 0 : ss(14, 30, this.sq) * .42 : Math.exp(-s * .42), d = s === null ? 0 : ss(2, 9, s); for (const [u, k] of [['uSunC', 'c'], ['uAmb', 'amb'], ['uGnd', 'gnd']]) U[u].value.lerp(DIM[k], d).lerp(HEAT[k], h); A.bloom = lerp(.24, .10, Math.max(d, this.sq === null ? 0 : ss(12, 30, this.sq) * .6)); } return A; }

  // ---- through the portal ----
  // everything out there is laid out before you arrive, so it can already be seen through the window of the portal
  stage() { this.build(); if (this.staged) return; this.staged = true; road.end = -1e9; this.lay(GATE_Z); this.cars.start(GATE_Z); this.met.clear(); this.warp.clear(); this.road.u.uEat.value = 0; this.sq = this.bang = null; this.lost = false; for (const c of this.cl) { c.on = false; c.o.visible = false; } }
  // how a place on the hill side of a portal matches one on the space side. side: +1 when coming from uphill
  door(g, side) { const Q = turnY(road.yaw(GATE_Z) + (side < 0 ? Math.PI : 0)), from = v(g.x, g.y - 7.2, g.z), to = v(road.at(10.8, GATE_Z).x, road.y(GATE_Z) + road.bank(GATE_Z) * 10.8, GATE_Z); return { Q, from, to, map: p => p.clone().sub(from).applyQuaternion(Q).add(to) }; }
  // the bike is past the ring and still on the hill's grass, but what we see it on is already the road
  settleDoor(D, k) { const b = this.h.bike, p = D.map(b.p), g = road.height(p.x, p.z); if (g > -9e4) D.to.y += (g + (b.p.y - surf(b.p.x, b.p.z, b.p.y)) - p.y) * k; }
  // what can be seen through the window of a portal, by a camera and from a middle point of its own
  peek(D, cam, org, dt, draw) {
    const b = this.h.bike, was = this.where; this.where = 'space'; this.ov = { org, cam }; this.show(); const e = { p: D.map(b.p), vel: b.vel.clone().applyQuaternion(D.Q), q: D.Q.clone().multiply(b.q), grounded: b.grounded, crashed: true };
    setPath(e.p.z); this.road.update(e, org, v(0, 0, -1).applyQuaternion(e.q)); this.cars.update(dt, e, org, null); this.met.update(dt, org); draw(this.light()); this.where = was; this.ov = null; this.show();
  }
  toSpace(gate = null, side = 1, D = gate && this.door(gate, side)) {
    const h = this.h, b = h.bike; this.stage(); this.staged = false; h.leave(); this.ask(); this.unpark(); this.from = { x: b.p.x, z: b.p.z }; const good = D && !b.free && !b.suit && !b.crashed && b.kind === 'bike' && !b.aboard; this.where = 'space'; this.t = 0; this.fresh = 0; this.next = 7; this.inc = [[12, 1, 1], [25, 2, -1], [38, 3, 1]]; this.finAt = 48; this.spot = this.hunt = null; this.loose = null; this.stop = 0; wave.r = 1e9; wave.dream = false; b.top = 110; realm.on = road;
    if (good) { for (const o of [b, b.hip, b.chest]) o.p.copy(D.map(o.p)); for (const o of [b.vel, b.hip.v, b.chest.v, b.w, b.gn]) o.applyQuaternion(D.Q); b.q.premultiply(D.Q).normalize(); const e = road.e(b.p.x, b.p.z), x = clamp(e, 2.2, 19.4) - e; if (x) for (const o of [b, b.hip, b.chest]) o.p.x += x; Object.assign(b, { wet: 0, sand: 0, inside: 0, pad: 0, ground: road.height(b.p.x, b.p.z) }); h.arrive(true); h.carry(D); }
    else { const s = clamp(b.vel.length(), 50, 100); b.free = null; b.suit = null; this.place(GATE_Z, s); h.arrive(false); }
    this.show(); h.place('space', 'Space road', 'Dodge the traffic, or smash through it'); h.snd.play('jet', .5, .8);
  }
  // the planets of this stretch. Each teleports in at its own moment, then stands still: the road comes towards it, passes low over some, and leaves it behind
  lay(z0) {
    const at = (when, type, dz, side, gap, r, dy, spin = 1) => { const z = z0 + dz, x = road.cx(z) + side * (r * Math.sqrt(Math.max(0, 1 - dy * dy)) + gap); return { when, type, r, spin, w: v(x, road.y(z) + dy * r, z), on: false, gone: false }; };
    this.list = [at(.9, 0, -1750, 1, 420, 3000, -.34), at(4.6, 1, -3050, -1, 170, 1050, -.10, 1.5), at(2.1, 2, -23000, -1, 5600, 5600, .55, .6), at(3.4, 3, -14500, 1, 6200, 1250, 2.4), at(6.4, 4, -3650, 1, 260, 620, .45, 1.2), at(5.5, 5, -2300, -1, 2300, 460, 1.9, 2)]; this.z0 = z0;
  }
  seen(w) { return v().copy(w).sub(this.ov?.org || this.h.org()).sub((this.ov?.cam || this.h.cam()).position); }
  // one world comes in out of nothing
  beam(w, r, type, done, loud = 1) { const h = this.h, at = typeof w === 'function' ? w : () => this.seen(w), big = clamp(r / Math.max(1, at().length()) * 1.6, .15, 1) * loud; this.warp.fire(at, r, HUES[type % 6], () => { done(); h.flash(.42 * big); h.kick(.5 * big); h.shake(.5 * big); h.snd.play('wreck', .5 * big, .55); }); h.snd.play('ignite', .55 * big, .6); h.snd.play('whoosh', .5 * big, .55); }
  place(z, speed, e = 10.8) { const b = this.h.bike, p = road.at(e, z); b.reset(p.x, z, road.yaw(z), speed); this.h.settle(); }
  respawn() { if (this.deep.on) return this.deep.again(); if (this.dusk.where) return this.dusk.again(); const b = this.h.bike, z = road.safe(b.p.z + 6), n = b.boost; this.place(z, 64); b.boost = Math.max(.6, n); for (const c of this.cars.cars) if (!c.hit && Math.abs(c.z - z) < 70 && c.dir > 0) this.cars.put(c, z - 500 - Math.random() * 300); }
  // through the crater into the underworld, and out of the volcano further down the hill
  toUnder() {
    const b = this.h.bike, q = this.quake; if (!this.deep.ready || this.where !== 'earth') return; const at = q.at || { x: b.p.x, z: b.p.z }, out = q.find({ x: at.x, z: at.z - 285 }, 0, 200, 900) || at; this.h.leave(); this.ask(); this.unpark(); this.stop = 0; const k = q.uV.value; q.stop(); this.where = 'under'; this.fresh = 0; this.deep.dive({ x: b.p.x, z: b.p.z }, out); q.uV.value = Math.max(k, 1); this.show();
  }
  under(dt, playing) { this.deep.ride(dt, playing); }
  // down into the sea and out into the night
  toTube() { const b = this.h.bike; if (!this.dusk.ready || this.where !== 'earth') return; this.h.leave(); this.ask(); this.unpark(); this.stop = 0; this.dusk.from = { x: b.p.x, z: b.p.z }; this.where = 'tube'; this.fresh = 0; this.dusk.dive(); this.show(); }
  tube(dt, playing) { this.dusk.sail(dt, playing); if (this.dusk.where === 'night') { this.where = 'night'; this.fresh = 0; } }
  night(dt, playing) { this.dusk.drive(dt, playing); }
  back(dt, playing) { this.dusk.t += dt; this.dusk.run(playing); }
  home() {
    climb.off(); this.flying = null; if (this.dusk.where || this.dusk.tail) this.dusk.end(); if (this.deep.on) this.deep.end(); if (this.quake) { this.quake.stop(); this.quake.cover = undefined; this.quake.white = this.quake.uV.value = 0; }
    this.unpark(); this.stop = 0; this.staged = false; if (this.where === 'earth') { if (this.h.bike.free) { this.h.bike.free = null; this.h.wander(false); this.ask(); } return; } this.where = 'earth'; realm.on = null; wave.r = 1e9; wave.keep = wave.start = wave.spire = null; U.uGW.value.z = 0; this.h.earth().ground.homes = null; wave.dream = false; noCoast(); sendCoast(); this.sync(); this.stopFill?.(); this.h.bike.top = CRUISE; this.h.bike.free = null; this.loose = null; this.sq = this.bang = null; this.lost = false; this.exit = 1; this.eye.k = 0; this.warp.clear(); this.h.snd.cut(); this.h.snd.hush(1, 1, .3); this.h.dark(false); this.show(); this.ask(); this.h.wander(false); this.h.arrive(); }
  // a machine without its rider has come down: the great ball, then it burns on with a column of smoke
  fire(p, s, wet, sky) {
    if (!this.built) return false; const R = Math.random; if (!(this.hot > 0)) this.met.clear(); this.hot = Math.max(this.hot || 0, 7); this.met.visible = true; const e = 3, H = (x, z) => height(p.x + x, p.z + z); this.blaze.fire(p, s, sky ? 99 : wet ? 0 : (H(e, 0) - H(-e, 0)) / (2 * e), wet ? 0 : (H(0, e) - H(0, -e)) / (2 * e)); this.met.blast(p, s);
    const at = (w, y) => p.clone().add(v((R() - .5) * s * w, s * y, (R() - .5) * s * w)); for (let i = 0; i < (LITE ? 4 : 9); i++) this.met.fire(at(1.0, .35 + .6 * R()), s * (.55 + .35 * R()), 2.6 + 1.2 * R(), v((R() - .5) * s * .5, s * (.30 + .3 * R()), (R() - .5) * s * .5), .22 + .10 * i, .62 + .35 * R());   /* the ball turns into dark smoke with embers in it */
    if (!sky) for (let i = 0; i < (LITE ? 4 : 7); i++) this.met.fire(at(.4, .25), s * (.38 + .2 * R()), 2.4, v(s * .12, s * .55, 0), 1.2 + i * .5, .75 + .3 * R()); return true;
  }
  flame(p, vel, k) { if (!this.built) return false; if (!(this.hot > 0)) this.met.clear(); this.hot = Math.max(this.hot || 0, 1.2); this.met.visible = true; this.met.fire(p, .8 + .9 * k, .42 + .2 * k, vel.clone().multiplyScalar(.55)); return true; }
  sync() { this.h.earth().far.bankK = this.where === 'bliss' ? 1 : this.where === 'grow' ? 1 - this.mix : 0; U.uWave.value = wave.r; U.uWC.value.set(wave.x, wave.z); }
  ask(a = '', b = '') { [a, b].forEach((x, i) => { if (this.asks[i] !== x) { this.asks[i] = x; this.h.prompt(x || null, i); } }); }
  // rides itself: keeps a lane, goes round what is in the way
  auto(I) {
    if (this.deep.on) return this.deep.pilot(I); if (this.dusk.where) return this.dusk.pilot(I);
    if (this.h.bike.free) { const w = this.walking, s = this.bang; return Object.assign(I, { steer: 0, gas: 0, brake: 0, lean: 0, side: 0, boost: false, preload: false, trick: null, fy: w && this.h.bike.free.t > 2 ? 1 : s > 9 ? Math.sin(s * .31) * .25 : 0, fx: w ? Math.sin(this.t * .3) * .12 : s > 9 ? Math.sin(s * .42) * .55 : 0 }); }
    const b = this.h.bike, z = b.p.z, e = road.e(b.p.x, z), s = b.vel.length(); if (this.lane === undefined || (this.think = (this.think || 0) - 1) < 0) { this.think = 24; const m0 = ((-z % PER) + PER) % PER, tight = m0 > 40 && m0 < MISSING[1], L3 = tight ? [-6.2, 0, 6.2] : [4.2, 10.8, 17.4], free = L3.map(l => { let g = 400; for (const c of this.cars.cars) if (!c.hit && Math.abs(c.e - l) < 3 && c.z < z && z - c.z < g) g = z - c.z; return g - Math.abs(l - e) * 6; }); this.lane = L3[free.indexOf(Math.max(...free))]; }
    const la = Math.max(20, s * .8), p = road.at(this.lane, z - la), f = v(0, 0, -1).applyQuaternion(b.q); let a = Math.atan2(p.x - b.p.x, la) - Math.atan2(f.x, -f.z); a = Math.atan2(Math.sin(a), Math.cos(a)); Object.assign(I, { steer: clamp(a * 2.2, -1, 1), gas: s < 70 ? 1 : .2, brake: 0, boost: false, preload: false, side: 0, lean: 0, trick: null });
  }
  update(dt, playing) {
    this.wake?.(); if (this.where !== 'bliss' && this.slam?.step) this.slam.step(dt, this.h.org()); this.quake?.step(dt, this.h.bike, playing, this.where === 'earth'); this.fresh += dt; this.eye.step(dt, this.h.cam().aspect < 1); this.warp?.step(dt); if (this.arena) { this.sync(); return this.arena.step(dt, playing); } if (this.posed) this.pose(dt); if (this.where === 'earth') return playing && this.afoot(dt); this.sync(); if (this.where !== 'space') return this[this.where === 'tess' ? 'inside' : this.where](dt, playing);
    const h = this.h, b = h.bike, p = b.p; this.t += dt; const t = this.t; if (this.bang !== null) return this.drift(dt); for (const q of this.list) if (!q.on && !q.gone && t > q.when) { q.on = 1; this.beam(q.w, q.r, q.type, () => q.on = 2); }
    if (playing && (this.sq !== null || t > this.finAt && p.z < this.z0 - 4450 || t > 76)) { this.squeeze(dt); if (this.bang !== null) return; }
    if (p.y < road.y(p.z) - 48 && !b.crashed) { h.flash(.8); h.slam('Lost in space', 'Back on the road', 'bad'); h.snd.play('whoosh', .6, .7); return this.respawn(); }
    if (!playing) return;
    // meteors: some hit the road just ahead, most cross the sky
    if (this.sq === null && (this.next -= dt) < 0) { this.next = lerp(3.6, 2.2, clamp(t / 60, 0, 1)) * (.6 + .8 * Math.random()); if (Math.random() < .24) { const w = 1.9 + Math.random() * .5, sd = road.e(p.x, p.z) < 0 ? -1 : 1; this.met.aim(clamp(sd * (4 + 14 * Math.random()), -18, 18), p.z + Math.min(b.vel.z, -30) * (w + .05 + Math.random() * .5), w, 1.4 + Math.random() * 1.1); } for (let i = 0; i < 1 + Math.random() * 3; i++) this.met.pass(b); }
    // worlds run into each other: first one pair far off, then two at once, then three
    while (this.inc.length && t > this.inc[0][0]) { const [, n, side] = this.inc.shift(); for (let i = 0; i < n; i++) this.collide(i, side); h.note('Look up', n > 1 ? `${['', '', 'Two', 'Three'][n]} collisions at once` : 'Two worlds are about to collide'); }
    for (const c of this.cl) if (c.on) { if (!c.ready) continue; c.k += dt / c.T; if (c.k > .6 && !c.boomed) { c.boomed = true; const w = c.first ? 1 : .55; h.flash(.6 * w); h.shake(1.2 * w); h.kick(w); h.impact(c.first ? 2 : 1); h.snd.play('crash', .45 + .55 * w); if (c.first) { h.slow(.7, .4); h.slam('Worlds collide', '', 'hot', 1500); this.cars.toss(13); if (b.grounded && !b.crashed) for (const o of [b.vel, b.hip.v, b.chest.v]) o.y += 13; } h.add(3000, 14, 'Planet crash'); for (let i = 0; i < 12; i++) this.met.pass(b, 1.5); this.met.aim((Math.random() - .5) * 34, p.z + b.vel.z * 2.2, 2.1, 2 + Math.random()); } if (c.k >= 1) { c.on = false; c.o.visible = false; } }
  }
  // one pair of worlds, somewhere ahead of us in the sky. Both teleport in, one just after the other
  collide(i, side = 1) {
    const b = this.h.bike, c = this.cl[i]; if (!c) return; const D = 9000 + Math.random() * 6000, a = (i === 2 ? -side : side) * (.30 + .42 * Math.random() + (i === 1 ? .35 : 0)), e = .20 + .16 * Math.random() + i * .05, r = D * (.10 + .05 * Math.random()), n = 6; let A = Math.random() * n | 0, B = (A + 1 + (Math.random() * (n - 1) | 0)) % n; if (A === 2) A = 1; if (B === A) B = 3;
    Object.assign(c, { on: true, ready: false, gap: 0, k: .001, T: 15 + i * 2, boomed: false, first: i === 0, r, a: A, b: B, w: b.p.clone().add(v(Math.sin(a) * D, Math.tan(e) * D, -Math.cos(a) * D)) }); c.axis.set(Math.cos(a), (Math.random() - .5) * .9, Math.sin(a) + .2).normalize(); c.o.visible = false; const far = r * 1.6; for (const s of [-1, 1]) this.beam(() => this.seen(c.w).addScaledVector(c.axis, s * far), r, s < 0 ? A : B, () => c.ready = true, .55);
  }

  // ---- the finale: two worlds appear on either side of the road and close in, ground against ground, for half a minute ----
  squeeze(dt) {
    const h = this.h, b = h.bike, p = b.p; if (this.sq === null) {
      this.sq = 0; this.run0 = p.z; this.inc.length = 0; this.gust = 1; this.rain = 6; this.said1 = false; this.giants = false; for (const q of this.list) if (q.on && !q.gone && this.seen(q.w).length() < 9000) { this.beam(q.w, q.r, q.type, () => q.gone = true, .3); } for (const c of this.cl) if (c.on && c.k < .6) { c.on = false; c.o.visible = false; }
      for (const s of [-1, 1]) this.beam(() => this.giant(s), 2500, s < 0 ? 1 : 0, () => { this.giants = true; this.show(); }); h.snd.play('jet', .8, .45); h.note('Hold on', 'You are between two worlds');
    }
    this.sq += dt; if (this.sq > 2) this.seek(LITE ? 2.5 : 1.5); const s = this.sq, k = clamp(s / SQUEEZE, 0, 1); h.shake(.04 + .42 * k * k); if ((this.gust -= dt) < 0) { this.gust = lerp(2.2, .55, k); h.snd.play('whoosh', .25 + .5 * k, .85 - .35 * k); if (s > 12) h.snd.play('wreck', .15 + .45 * k, .45 + .2 * Math.random()); if (s > 17) h.snd.play('smash', .10 + .3 * k, .5 + .2 * Math.random(), .2); }
    if (s > 3 && !this.said1) { this.said1 = true; h.slam('Ride!', 'They are closing in', 'hot', 1700); } if (s > 20 && this.said1 !== 2) { this.said1 = 2; h.slam('Faster!', 'The ground is touching', 'bad', 1500); }
    if ((this.rain -= dt) < 0) { this.rain = lerp(3.4, 1.5, k); const sd = Math.random() < .5 ? -1 : 1; this.met.aim(clamp(road.e(p.x, p.z) + sd * (11 + 12 * Math.random()), -19, 19), p.z + Math.min(b.vel.z, -40) * (1.9 + Math.random()), 1.5, 1 + Math.random() * (1 + k)); this.met.pass(b, 1.3); }
    if (s > 19) for (const q of this.cars.cars) if (!q.hit && Math.random() < dt * .8 * k) this.cars.blow(q, v((Math.random() - .5) * 10, 16 + 8 * Math.random(), -30), 5); if (s > SQUEEZE - .9) h.flash(ss(SQUEEZE - .9, SQUEEZE, s) * .85); if (s >= SQUEEZE) this.blast();
  }
  // how wild the traffic on the road gets while they close in, for the sound: 0 calm .. 1
  get madness() { return this.sq === null || this.sq === undefined ? 0 : ss(.4, 4, this.sq) * (.55 + .45 * clamp(this.sq / SQUEEZE, 0, 1)); }
  // where the round body of one of the two stands, seen from the camera: right behind the ground that is closing in
  giant(side) { const z = this.h.bike.p.z, u = clamp((this.sq || 0) / SQUEEZE, 0, 1), g = 900 - 970 * u * (.79 + .21 * u); return this.seen(v(road.mx(z), road.my(z), z)).add(v(side * (g + 2600), 420, -900)); }

  // ---- the blast: ground meets ground, and you are thrown off the bike and out into the dark ----
  blast() {
    const h = this.h, b = h.bike; this.bang = 0; this.hdir = null; this.pull = 0; this.hk = 0; this.sq = null; this.giants = false; for (const c of this.cl) { c.on = false; c.o.visible = false; } for (const q of this.list) q.gone = true; b.crashed = false; b.suit = null; h.word('Kabooom!', b.p); this.ask(); h.wander(true); h.dark(true);
    this.eye.grab(h.cam(), h.org(), b.p); const F = v(0, 0, -1).applyQuaternion(this.eye.q); this.dir = F.setY(F.y * .4 + .05).normalize(); this.seam = v().crossVectors(this.dir, UP).normalize().addScaledVector(UP, -.30).addScaledVector(this.dir, -.10).normalize(); this.loose = { p: b.p.clone(), q: b.q.clone(), v: v(13, 24, 30), w: v(2.6, 1.4, 3.1) }; b.free = new Fall(this); b.vel.set(-6, 26, 34); road.end = b.p.z + 40; this.road.u.uHole.value.copy(this.dir).negate(); this.cars.toss(34, 9);
    h.flash(1); h.shake(1.8); h.kick(1); h.impact(2); h.slow(1.2, .30); h.snd.play('crash', 1, .7); this.grind = .8; h.add(10000, 30); for (let i = 0; i < 26; i++) this.met.pass(b, 2); for (let i = 0; i < 5; i++) this.met.blast(b.p.clone().add(v((Math.random() - .5) * 60, (Math.random() - .3) * 20, -20 - Math.random() * 70)), 9 + Math.random() * 9); this.show(); this.choose();
  }
  // how far off the two worlds are, in planet radii: we fly backwards until we see both, and the last wave throws us much further
  away(s) { const q = Math.max(0, s - BLOW - .45); return .23 + 3.3 * (1 - Math.exp(-((Math.max(0, s - .30) * .72) ** 1.5))) + .07 * s + 3.6 * (1 - Math.exp(-q * .55)) + .26 * q; }
  // Drifting. First the whole explosion, seen from further and further away; then nothing but far stars and silence, for
  // you to look around in; then, somewhere in front of you, the dark begins to bend
  drift(dt) {
    const h = this.h, b = h.bike, f = b.free, e = this.eye; this.bang += dt; const s = this.bang; this.road.u.uEat.value = clamp((s - .10) / 2, 0, 1); if (s > .9) road.end = b.p.z + 400; if (s > 3.2 && !this.lost) { this.lost = true; this.show(); } if (s > 7 && this.loose) { this.loose = null; this.met.clear(); } this.boom.visible = s < END;
    // the two of them, seen whole: they hit, and grind into each other, and then the last explosion takes everything
    if (s < 2) h.shake(.5 * Math.exp(-s)); const at = x => s >= x && s - dt < x;
    if (at(HIT)) { h.flash(.5); h.shake(1.5); h.impact(1); h.kick(1); h.snd.play('crash', 1, .82); h.snd.play('wreck', .7, .5); } if (s > HIT && s < BLOW) { h.shake(.05 + .20 * ss(HIT, BLOW, s)); if ((this.grind -= dt) < 0) { this.grind = lerp(1.25, .5, ss(HIT, BLOW, s)); h.snd.play('wreck', .22 + .3 * Math.random(), .40 + .25 * Math.random()); if (Math.random() < .5) h.snd.play('smash', .3, .45); } }
    if (at(BLOW - .5)) { h.slow(.9, .35); h.snd.play('whoosh', .8, .5); }
    if (at(BLOW)) { h.flash(.85); h.shake(1.4); h.impact(2); h.kick(1); h.snd.play('boom'); h.snd.hush(null, 0, .5, .25); h.snd.decay(); } if (at(BLOW + WASH)) { h.flash(.35); h.shake(2.2); h.kick(1); e.fov = Math.min(128, e.fov + 46); f.w.add(v(2.4, -1.2, 2.8)); f.wild = 1; b.vel.addScaledVector(this.dir, -46); } if (s > BLOW && s < BLOW + 4) h.shake(.7 * Math.exp(-(s - BLOW)));
    if (s > HOLE) {
      this.hole.visible = true; if (!this.hdir) { this.hdir = v(.16, .10, -1).normalize().applyQuaternion(e.q); } const x = clamp((s - HOLE) / PULL, 0, 1); this.hk = Math.min(1, x ** 1.12 * 1.004); f.grip = lerp(1, .12, ss(.10, .55, x)); /* it draws your eyes, then all of you */
      const now = v(0, 0, -1).applyQuaternion(e.q), a = now.angleTo(this.hdir); if (a > 1e-4) { q1.setFromUnitVectors(now, this.hdir); q2.identity().slerp(q1, ease(lerp(.15, 2.2, x * x), dt)); e.q.premultiply(q2).normalize(); } e.rest.z = 5.2 + 5 * ss(.35, 1, x); e.rest.y = lerp(.75, .15, x); b.vel.addScaledVector(this.hdir, 9 * x * dt); f.dive = ss(.10, .42, x); q1.copy(e.q).multiply(turnX(-1.30)); b.q.slerp(q1, ease(3.2 * ss(.06, .5, x), dt)); f.w.multiplyScalar(Math.exp(-3 * ss(.06, .4, x) * dt)); h.shake(.05 * ss(.5, 1, x)); if (x >= 1) this.toTess();
    }
  }

  // ---- the place between: out of the pure black, a shaft of golden rooms draws itself ----
  toTess() {
    const h = this.h, b = h.bike, f = b.free; this.where = 'tess'; this.t = 0; this.fresh = 0; realm.on = VOID; this.bang = null; this.turn.copy(this.eye.q); b.p.set(0, 0, 0); f.to('deep'); f.grip = 1; this.eye.rest.set(0, .75, 5.2); this.travel = 0; this.exit = 1; this.loose = null; this.cars.cars = []; this.met.clear(); this.show(); h.arrive(true); h.snd.hush(0, 1, .8, 0); this.next = 5; this.readied = false; b.top = CRUISE;
  }
  // no music in there, only wind that climbs all the way to the light
  get riser() { return this.where === 'tess' ? clamp(this.t / SHAFT, .001, 1) : 0; }
  speed() { return lerp(26, 120, clamp(this.t / 10, 0, 1) ** 2); }
  inside(dt) {
    const h = this.h; this.t += dt; const t = this.t; this.tk = clamp(t / 14, 0, 1); this.travel += dt * this.speed(); if (t > 1.6 && !this.readied) { this.readied = true; h.dark(false); h.place('tess', 'The Tesseract', 'Outside of time'); const s = this.spot || (this.choose(), this.spot); h.enter(s.x, s.z); }
    if (!this.loose && t > 2.2 && t < 3) this.loose = { shaft: v(1.9, -.7, 9), q: h.bike.q.clone(), w: v(.5, .9, .35), v: v() }; if (t >= SHAFT) this.toBliss();
  }
  // where the green world begins: the shoulder of a hill, open country with woods and water far below, and room for the tower
  // looked for in small steps while the two worlds grind together
  seek(ms) {
    if (!this.hunt) { setHill(null); this.hunt = { i: 0, best: null }; } const H = this.hunt, f = this.from || { x: 0, z: -20 }, T1 = performance.now(); return raw(() => { let best = H.best; for (; H.i < 260 && performance.now() - T1 < ms; H.i++) { const i = H.i; const a = i * 2.39996, d = 900 + 38 * i, x = f.x + Math.sin(a) * d, z = f.z - 5200 + Math.cos(a) * d * .8, B = biome(x, z); if (z > f.z + 2000 || seaAt(x, z) > .02 || cityMask(x, z) > .001 || B.sand > .1 || B.snow > .1 || peakAt(x, z).h > 30) continue;
      const h = (X, Z) => solid(x + X, z + Z) - .19 * Z - solid(x, z) + knoll(X, -Z) - knoll(0, 0); let s = 0; s += clamp(h(38, -6), 0, 9) * .5 - clamp(Math.abs(h(38, -6) - 5) - 3, 0, 20) * .4; s -= Math.max(0, h(-14, -40) + 1) * .7 + Math.max(0, h(6, -110) + 3) * .35 + Math.max(0, h(-50, -260) + 6) * .16; s -= Math.max(0, Math.abs(h(-8, 14)) - 2) * .5; let crest = -9; for (const d of [30, 60, 100, 160, 260, 400, 620, 900, 1300]) for (const e of [-.42, -.24, 0]) crest = Math.max(crest, (h(d * e, -d) - .19 * d - 3) / d); s -= Math.max(0, crest + .17) * 60; { const X = x - Math.sin(.235) * 6900, Z = z - Math.cos(.235) * 6900; let wet = 0; for (let k = 0; k < 13; k++) { const q = k * 2.39996, r = k ? 700 + 125 * k : 0; wet += seaAt(X + Math.sin(q) * r, Z + Math.cos(q) * r) > .05; } s -= wet * .7 + peakAt(X, Z).h / 60; }      // rising gently to the right, falling away in front
      if (s < (best?.s ?? -1e9) - 9) continue; let sea = 0, wood = 0, n = 0; for (let k = 2; k < 8; k++) for (let j = -3; j <= 3; j++) { const X = x + j * 700 - 160 * k, Z = z - k * 850, q = biome(X, Z); sea += seaAt(X, Z) > .3; wood += q.wood > .4; s -= (q.sand > .4 || q.snow > .4) * .12; n++; } s += 2.2 * Math.min(1, sea / n / .14) - 7 * Math.max(0, sea / n - .30) + 1.8 * Math.min(1, wood / n / .20) + 11 * townAhead(x, z) - Math.hypot(x - f.x, z - f.z) / 9000; if (best && s + 5.6 <= best.s) continue; s += 3.5 * Math.min(1.6, giantsAhead(x, z)); if (!best || s > best.s) best = { s, x, z, c: null, yaw: 0 }; } H.best = best; return H.i >= 260; });
  }
  choose() {
    while (!this.seek(1e9)); const f = this.from || { x: 0, z: -20 }, S = this.spot = this.hunt.best || { x: f.x, z: f.z - 200, c: null, yaw: 0 }; this.hunt = null; setHill({ x: S.x, z: S.z }); const a = .235, D = 6900; S.tower = { x: S.x - Math.sin(a) * D, z: S.z - Math.cos(a) * D }; { let q = 5; const R = () => (q = q * 16807 % 2147483647) / 2147483647; this.h.earth().far.foot = S.tower; this.h.earth().far.bank = CLOUD.map(([l, u, b, w]) => ({ x: S.tower.x - l * Math.cos(a) - b * Math.sin(a), z: S.tower.z + l * Math.sin(a) - b * Math.cos(a), y: u, w, t: [1, 3, 5, 7][R() * 4 | 0], f: R() < .5 ? -1 : 1 })); }
    // draw the maps of that place in small slices while we fall, so arriving costs nothing. Between two slices the world is always put back as it was
    const x = this.spot.x, z = this.spot.z + 455 + DROP, E = this.h.earth(); let stop = false, T1 = 0, keep = null; const inn = () => { keep = [wave.r, realm.on, wave.dream]; wave.r = 1e9; realm.on = null; wave.dream = false; T1 = performance.now(); }, out = () => { [wave.r, realm.on, wave.dream] = keep; }, rest = async () => { await new Promise(ok => this.wake = ok); this.wake = null; if (stop) throw 0; }, tick = async () => { if (performance.now() - T1 < (this.where !== 'tess' ? 2 : LITE ? 8 : 5)) return; out(); await rest(); inn(); }; this.stopFill = () => { stop = true; this.wake?.(); this.stopFill = null; };
    (async () => { try { await rest(); inn(); E.ground.chunks.clear(); for (const L of E.ground.levels) { L.cx = null; await L.fill(x, z, tick); } E.far.mc = null; await E.far.fill(x, z, tick); out(); this.stopFill = null; } catch (e) { if (e) { out(); console.error(e); } } })();
  }

  // ---- the green world: our own hill, asleep under the grass, and its cities. The far end of the shaft opens on it, high up ----
  toBliss() {
    const h = this.h, b = h.bike, s = this.spot || (this.choose(), this.spot), f = b.free?.kind === 'fall' ? b.free : (b.free = new Fall(this)); this.stopFill?.(); this.where = 'bliss'; this.know(); this.heroic = false; this.t = 0; this.fresh = 0; realm.on = null; this.loose = null; this.sq = this.bang = null; this.lost = false; wave.r = -1; wave.x = s.x; wave.z = s.z; wave.dream = true; wave.start = { x: s.x, z: s.z }; wave.spire = s.tower; U.uGW.value.set(s.x, s.z, 1); layCoast(s.x, s.z, 0); sendCoast(); this.kept = null; wave.keep = new Set(citiesNear(s.x, s.z, 13000).filter(c => !c.dream && Math.hypot(c.x - s.x, c.z - s.z) > 4600 + c.hw && Math.hypot(c.x - s.tower.x, c.z - s.tower.z) > REACH + 300 + Math.max(c.hw, c.hl) && inland(c.x, c.z, Math.max(c.hw, c.hl)))); this.setTower(); this.sync(); h.earth().city.anchor.x = 1e9; h.enter(s.x, s.z); h.dark(false); h.snd.hush(1, 1, 5, 1.5);
    // turn the shaft, the eye and the rider together until down the shaft is down to the ground: from inside, nothing moves
    if (!this.eye.k) { this.eye.grab(h.cam(), h.org(), b.p); this.turn.copy(this.eye.q); } const Q = turnX(-1.05), R = Q.clone().multiply(q1.copy(this.turn).invert()); this.turn.copy(Q); this.eye.q.premultiply(R).normalize(); b.q.premultiply(R).normalize(); f.to('sky'); b.p.set(s.x, height(s.x, s.z) + HIGH, s.z + 455 + DROP); b.vel.set(0, -84, -46); f.vx = 0; b.top = CRUISE; this.exit = 0; this.show(); h.arrive(true); h.wander(true); this.front = !h.calm() && !h.eyes(); this.said = this.fast = this.titled = false; this.title.hide(); this.slam.hide(); this.rode = 0; this.going = false; this.flying = null; this.next = 1; still(b);
  }
  touchdown() {
    const h = this.h, b = h.bike, e = this.eye; const cape = h.rider().cape; cape.last = null; cape.gust = v(0, -46, -10); b.free = new Down(b, 0); wave.start = { x: b.p.x, z: b.p.z - 9.4 }; U.uGW.value.set(b.p.x, b.p.z - 9.4, 1); this.landed = this.t; const g = b.p.clone(); g.y = height(g.x, g.z);
    h.snd.play('land', 1, .72); h.snd.play('crash', .55, 1.35); h.snd.play('wood', .35, .5, .03); h.shake(1.9); h.kick(1); h.flash(.22); h.impact(2); h.word('Slam!', g); h.dust(g); this.slam.hit(v(b.p.x + .15, g.y, b.p.z - .5), height);
  }
  // out of a skydive: the same landing on anything that holds him: grass, slopes, roads, roofs. Only on water does the bike with its floats catch him, and on the airliner and inside houses the bike
  hero(speed) {
    const h = this.h, b = h.bike, S = b.suit; if (!S || this.on || this.where === 'back' || b.aboard) return false; const y0 = b.p.y + 1.5, far = Math.hypot(b.vel.x, b.vel.z) || 1, dx = b.vel.x / far, dz = b.vel.z / far; let x = b.p.x, z = b.p.z, g = 0, best = 1e9;
    // the flattest place within a few steps ahead
    for (const k of [0, 2, 4, 7, 10, 14]) for (const w of k ? [0, 4, -4] : [0]) { const X = b.p.x + dx * k - dz * w, Z = b.p.z + dz * k + dx * w, G = surf(X, Z, y0 + k), T1 = towerAt(X, Z); if (seaAt(X, Z) > .05 && G - height(X, Z) < .5 || T1 && G < T1.roof - 1 || Math.abs(G - b.p.y) > 5 + k) continue; let m = 0; for (const [a, c] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) m = Math.max(m, Math.abs(surf(X + a, Z + c, G + 1.5) - G)); if (m > 1.6) continue; m = Math.max(0, m - .5) * 3 + k * .1; if (m < best) { best = m; x = X; z = Z; g = G; } }
    if (best > 1e8) return false; const mx = x - b.p.x, mz = z - b.p.z; for (const o of [b, b.hip, b.chest]) { o.p.x += mx; o.p.z += mz; } b.p.y = g + .55;
    const yaw = S.yaw, cape = h.rider().cape; b.suit = null; b.kicks = 0; b.wet = b.sand = 0; b.grounded = true; b.air = 0; cape.last = null; cape.gust = v(0, -46, -10); b.free = new Down(b, yaw); this.heroic = true; if (!h.eyes()) { this.eye.grab(h.cam(), h.org(), b.p); this.posed = true; } this.unpark(); h.wander(true); const p = v(x, g, z), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    h.snd.play('land', 1, .72); h.snd.play('crash', .5, 1.35); h.snd.play('wood', .3, .5, .03); h.shake(1.7); h.kick(1); h.flash(.18); h.impact(1); h.word('Slam!', p); h.dust(p); h.add(1500 + speed * 20, 20, 'Hero landing'); this.slam?.hit(v(x + fx * .5 - fz * .15, g, z + fz * .5 + fx * .15), (a, c) => surf(a, c, g + 1.5)); return true;
  }
  // the camera of that landing: low at his side while he holds the pose, then round behind him as he stands up
  pose(dt) {
    const e = this.eye, f = this.h.bike.free; if (f?.kind !== 'down') { this.posed = false; if (e.k && !e.out) e.out = .6; return; }
    const w = ss(1.2, 2.7, f.t), tall = this.h.cam().aspect < 1; e.rest.set(0, lerp(.34, .75, w), lerp(3.2, 4.4, w)); e.wide = lerp(tall ? 74 : 54, tall ? 86 : 68, w); e.fov = lerp(e.fov, e.wide, ease(6, dt)); e.off.lerp(e.rest, ease(8, dt));
    e.q.slerp(turnY(f.yaw - (this.h.calm() ? .42 : FRONT + .10 * Math.min(f.t, 2)) * (1 - w)).multiply(turnX(lerp(.13, -.10, w))), ease(8, dt)); if (f.t > 2.5 && !e.out) e.out = 1;
  }
  // straight to the green world, for looking at the landing: a short stretch of the golden rooms first, while its land is drawn
  drop() { const h = this.h, b = h.bike; if (this.spot && !this.stopFill && this.green) { b.free = new Fall(this); this.toBliss(); return; } this.from = { x: b.p.x, z: b.p.z }; b.free = new Fall(this); this.eye.grab(h.cam(), h.org(), b.p); this.choose(); this.toTess(); this.t = 5; }
  bliss(dt, playing) {
    if (this.h.bike.free?.beast) this.ask();          // nothing to choose while the kraken has him
    this.slam.step(dt, this.h.org());
    this.title.step(dt, this.h.org(), (k, l) => { if (k === 'up') { this.h.snd.play('bounce', .42, .62 + l.x * .05); this.h.shake(.06); } else if (l.big) this.h.snd.play('whoosh', .16, 1.1 + l.x * .06); });
    this.spire?.sow?.(LITE ? 4 : 2.5);
    const h = this.h, b = h.bike, f = b.free, e = this.eye; this.t += dt; const t = this.t; if (this.exit < 1) { this.travel += dt * 120; this.exit = clamp(t / EXIT, 0, 1); if (this.exit >= 1) this.show(); }
    if (f?.beast) return;          /* the kraken has him */
    if (f?.kind === 'fall') { const n = ss(900, 40, f.up ?? 999), s = this.front ? ss(190, 24, f.up ?? 999) : 0, want = turnY(-f.vx * .006 * (1 - s) - FRONT * s).multiply(turnX(lerp(lerp(lerp(-1.05, -.72, ss(1, 5, t)), -.20, n), .10, s))); if (s > 0) { e.rest.set(0, lerp(1, .34, s), lerp(4.9, 3.1, s)); e.wide = lerp(68, 54, s); e.off.lerp(e.rest, ease(9 * s, dt)); } e.q.slerp(want, ease(1.1 + 13 * s, dt)); if ((this.next -= dt) < 0) { this.next = .9; h.snd.play('whoosh', .22, .9); } return; }
    if (f?.kind === 'down' && !this.heroic && f.t > 1.95 && !this.titled) { this.titled = true; const tall = h.cam().aspect < 1, q = turnX(VIEW.pitch), r = v(...(tall ? VIEW.tall : [VIEW.x, VIEW.y, VIEW.z])); this.title.rise(r.applyQuaternion(q).add(b.p), q, tall ? 84 : VIEW.fov, h.cam().aspect); h.snd.play('whoosh', .5, .7); }
    if (f?.kind === 'down' && !this.heroic) { const w = ss(1.05, 3.25, f.t); this.vista(w); e.off.lerp(e.rest, ease(5, dt)); e.q.slerp(turnY(f.yaw - (this.front ? FRONT + .10 * Math.min(f.t, 2) : -.42) * (1 - w)).multiply(turnX(lerp(this.front ? .13 : -.16, VIEW.pitch, w))), ease(11, dt)); return; }
    // the whole view, with you small in it, until you take the first steps
    if (e.k && !e.out && !this.posed) { this.vista(1); e.q.slerp(turnX(VIEW.pitch), ease(1.6, dt)); if (!this.walking || f.t > 1 && Math.abs(f.sp) > .5 || Math.abs(f.turn) > .4 || f.seen) e.out = 2.2; } if (!playing) return; if (h.zen() && this.walking && f.t > 14) this.act(0); if (e.out && this.titled && !this.said) { this.said = true; this.title.leave(); } this.afoot(dt);
    this.ascent(dt); this.roam(dt); if (!b.free) { b.boost = 1; if (b.vel.length() > 95 && !this.fast) { this.fast = true; h.slam('Flat out', 'Nothing in the way', 'hot', 1500); } this.rode += dt; this.guard(b, dt); if (this.waking && ((this.hold -= dt) < 0 || this.clear())) return this.wakeUp(); }
  }

  setTower() {
    const s = this.spot; if (!this.spire || !s?.tower || this.where !== 'bliss' && !(this.where === 'grow' && this.rev)) return; const { x, z } = s.tower, y = raw(() => solid(x, z)), land = (a, c) => { const r = wave.r; wave.r = -1; const g = height(a, c); wave.r = r; return g; };          // the land as it lies asleep, also while the hill still stands: else its ramps lift the start of the road off the grass
    if (this.way) { climb.off(); climb.place(x, y, z, land); this.way.build(climb.P, climb.n, climb.W, climb.air, climb.lip, climb.wall); }
    this.spire.place(x, y, z, land, (a, b) => climb.under(a, b) || coast.on && shoreS(a, b) > -260 || raw(() => seaAt(a, b)) > .02, s); this.h.earth().ground.homes = this.spire.homes;
  }
  // on the road up the tower: a word at the first gate, one at the top, and the world wakes far below while you fly off it
  ascent(dt) {
    const h = this.h, b = h.bike; if (!climb.on) return; this.way?.step(dt, climb.riding ? climb.s : -1); if (climb.riding) { this.offT = 0; if (!this.going && climb.s > 14) { this.going = true; h.place('city', 'The road up', '7.3 km to the top'); h.snd.play('whoosh', .8, .7); h.kick(.8); } } else if (climb.s >= 0 && (this.offT = (this.offT || 0) + dt) > 4) climb.s = -1;
    if (climb.flew) { climb.flew = false; this.flying = 0; b.plunge = true; h.place('peak', 'The Green Giant', 'On top of'); h.add(12000, 60, 'Climbed the giant'); h.snd.play('cheer', .6); h.snd.play('jet', .6, .8); h.kick(1); h.impact(1); h.shake(.6); }
    if (this.flying !== null && this.flying !== undefined && (this.flying += dt) > 3.4) { this.flying = null; this.rode = 0; }          // you stay in this world for as long as you like: only your own button brings the other one back
  }
  // the walls of the giant: you slide along them, on wheels and on wings
  guard(b, dt) {
    const S = this.spire; if (!S || !wave.spire || wave.r >= 0 || climb.riding || b.free || b.crashed) return; const dx = b.p.x - S.p.x, dz = b.p.z - S.p.z, r = Math.hypot(dx, dz); if (r > 3100 || r < 1) return; const pen = S.rim(dx, dz, b.p.y - S.p.y) + 3 - r; if (pen <= 0 || pen > 45 || climb.on && climb.top(b.p.x, b.p.z, b.p.y) > -1e8) return;
    const nx = dx / r, nz = dz / r; for (const p of [b.p, b.hip.p, b.chest.p]) { p.x += nx * pen; p.z += nz * pen; } const into = -(b.vel.x * nx + b.vel.z * nz); if (into <= 0) return; for (const w of [b.vel, b.hip.v, b.chest.v]) { w.x += nx * into * 1.04; w.z += nz * into * 1.04; }
    const c = Math.hypot(b.vel.x, b.vel.z); if (c > 3) { const yaw = Math.atan2(-b.vel.x, -b.vel.z); if (b.suit) b.suit.yaw += wrap(yaw - b.suit.yaw) * ease(9, dt); else { const F = v(0, 0, -1).applyQuaternion(b.q); b.q.premultiply(q1.setFromAxisAngle(UP, clamp(wrap(yaw - Math.atan2(-F.x, -F.z)), -.5, .5) * ease(7, dt))); } } if (into > 6 && !((this.rubT = (this.rubT || 0) - dt) > 0)) { this.rubT = .35; b.events.push({ t: 'rub', k: Math.min(1, into / 40) }); }
  }
  // the green world has no end: new cities stand far ahead before you can see them
  roam(dt) {
    if ((this.roamT = (this.roamT ?? 0) - dt) > 0) return; this.roamT = 1.5; const p = this.h.bike.p, k = this.kept ||= { x: wave.start?.x ?? p.x, z: wave.start?.z ?? p.z }; if (!wave.keep || Math.hypot(p.x - k.x, p.z - k.z) < 1500) return; this.kept = { x: p.x, z: p.z }; const T1 = wave.spire;
    for (const c of citiesNear(p.x, p.z, 16000)) if (!c.dream && !wave.keep.has(c) && Math.hypot(c.x - p.x, c.z - p.z) > 9500 + c.hw && Math.hypot(c.x - T1.x, c.z - T1.z) > REACH + 300 + Math.max(c.hw, c.hl) && inland(c.x, c.z, Math.max(c.hw, c.hl))) wave.keep.add(c);
  }
  // the opening picture: low behind you, you on the right, the tower on the left
  vista(w) { const e = this.eye, tall = this.h.cam().aspect < 1; const f = this.front; const V = tall ? VIEW.tall : [VIEW.x, VIEW.y, VIEW.z]; const n = f && !tall ? ss(.04, 1.2, this.h.bike.free?.t || 0) : 0;      /* low and close for the hit, creeping in on him while he kneels */
    e.rest.set(lerp(0, V[0], w), lerp(f ? tall ? .40 : lerp(.30, .22, n) : 1.0, V[1], w), lerp(f ? tall ? 3.1 : lerp(2.55, 2.15, n) : 4.4, V[2], w)); e.wide = lerp(f ? 54 : 68, tall ? 84 : VIEW.fov, w); }

  // ---- on and off the bike, anywhere ----
  // E: get on, or stop and get off. Q: bring the world back
  // wait: his bike stands there and he has to walk to it (the opening of the story)
  get far0() { const P = this.park, b = this.h.bike; return !!this.wait && !!P && Math.hypot(P.at.x - b.p.x, P.at.z - b.p.z) > 3.9; }
  act(n = 0) {
    const b = this.h.bike, g = this.where === 'bliss', G = this.where === 'grow'; if (this.arena || this.on || this.where === 'back') return false;
    if (n) { if (G) { this.turnRound(); return true; } if (!g) return this.sleep(); if (b.free?.kind !== 'down' && !(b.free?.kind === 'fall') && !this.waking && (this.rode > .5 || b.free)) { this.waking = true; this.hold = 2.5; this.ask(); if (b.free) this.wakeUp(); } return g; }
    if (b.free?.kind === 'down') { if (this.heroic && b.free.t > .55) this.mount(); return true; } if (!b.free && !b.crashed && !b.aboard && !b.inside && !climb.riding && !b.grounded && b.high() > 4) return false;      /* in the air this button is for the wings */
    if (this.walking && this.far0) return true; if (this.walking) { if (b.free.jump) this.saddle(); else if (b.free.t > .5 && !b.free.act) this.mount(); return true; } if (b.free) return true; if (b.suit || b.crashed || b.aboard || b.inside || b.kind !== 'bike') return g; if (!g && (!b.grounded || b.vel.length() > 15)) return false; this.stop = this.stop ? 0 : 6; return true;
  }
  afoot(dt) {
    const b = this.h.bike, g = this.where === 'bliss'; if (this.stop) { if (b.grounded) this.stop -= dt; for (const o of [b.vel, b.hip.v, b.chest.v]) { const k = Math.exp(-dt * (b.grounded ? b.vel.length() < 9 ? 3.6 : 1.7 : .7)); o.x *= k; o.z *= k; } if (b.crashed || b.suit) this.stop = 0; else if (b.vel.length() < 1.7 && b.grounded) this.getOff(); else if (this.stop <= 0) this.stop = 0; }
    if (this.walking || this.heroic && b.free?.kind === 'down') this.ask(b.free.t > .7 && !b.free.act && !this.far0 ? 'Ride' : '', this.walking && g && b.free.t > 4 ? 'Bring the world back' : ''); else if (g && !b.free && !this.waking) this.ask(this.rode > 2.5 && !this.stop && !b.suit && !climb.riding && b.air < 1.2 && b.kind === 'bike' ? 'Get off' : '', this.rode > 4 ? 'Bring the world back' : ''); else if (g && b.free) this.ask(); else if (!g) { this.idle = b.grounded && !b.free && !b.crashed && b.kind === 'bike' && !b.inside && !b.aboard && b.vel.length() < 7 && !this.h.zen() && !this.h.racing() ? (this.idle || 0) + dt : 0; if (this.tell > 0 && !b.free && !b.aboard) this.tell -= dt; this.ask(this.idle > 1 && !this.stop ? 'Get off' : '', this.tell > 0 && this.tell < 6 ? 'Green world' : ''); }
  }
  getOff() {
    const h = this.h, b = h.bike, R = h.rider(), F = v(0, 0, -1).applyQuaternion(b.q), yaw = Math.atan2(-F.x, -F.z), P = { p: R.base(b), at: b.p.clone(), q: b.q.clone(), yaw, t: 0, on: false, v: b.vel.clone(), seat: null }; this.stop = 0; this.park = P; R.keep = 1; P.seat = sit(R, P);
    // to the left, as one does; to the right when a wall, a pond or a drop is there
    const y = b.p.y, room = k => { const x = P.at.x + Math.cos(yaw) * k * SPOT, z = P.at.z - Math.sin(yaw) * k * SPOT, q = Walk.at.set(x, y - .55, z); return Math.abs(surf(x, z, y) + .55 - y) < .6 && seaAt(x, z) < .3 && !(Walk.walls && Walk.walls(q, .3, 1.75) && Math.hypot(q.x - x, q.z - z) > .05); }, k = !room(-1) && room(1) ? 1 : -1, x = P.at.x + Math.cos(yaw) * k * SPOT, z = P.at.z - Math.sin(yaw) * k * SPOT; b.free = new Walk(b, x, z, yaw); b.free.act = new Swing(P, k, false, b.free, b); R.mo = null; R.now.mode = 'foot'; R.now.p.copy(b.p); h.wander(true); h.snd.play('land', .16, 1.5); this.ask();
  }
  // ---- from his own feet, in the middle of any jump: the bike comes out under him, or the wings open ----
  saddle() {
    const h = this.h, b = h.bike, w = b.free; if (w.act || w.jt < .12 && w.lp.t < .12) return false; this.heroic = this.wait = false; this.unpark(); b.leap(w.yaw); h.wander(false); b.mount(false);
    if (this.where === 'bliss') { b.top = 150; b.boost = 1; this.rode = 0; } this.ask(); h.snd.play('rev', .7); return true;
  }
  wings(low) {
    const h = this.h, b = h.bike, w = b.free; if (!this.walking || !w.jump || w.act || this.arena || this.on || this.where === 'back' || w.lp.t < .16 || this.far0) return false; const high = w.lp.high; if (w.big && !w.own) return false; if (high < 5 ? !low : w.vy < 0 && w.eta < .45) return false;
    const yaw = w.yaw; b.leap(yaw); h.wander(false); b.spread(yaw); this.ask(); return true;
  }
  // down again with open wings, and it was his own feet he started from: he runs on
  feet(v0) { const h = this.h, b = h.bike, S = b.suit, yaw = S.yaw, s = Math.hypot(b.vel.x, b.vel.z), y = surf(b.p.x, b.p.z, b.p.y + 1); if (seaAt(b.p.x, b.p.z, y + .5) > .3) return false; b.suit = null; b.kicks = 0; b.wet = b.sand = 0; b.grounded = true; b.air = 0; const w = b.free = new Walk(b, b.p.x, b.p.z, yaw); w.sp = Math.min(s * .8, 46); w.big = true; w.lp = { t: 1, up: false, v: 0, run: w.sp, high: 0, hit: 0, fell: clamp(v0, 8, 40) }; w.was = true; h.wander(true); h.snd.play('land', .6, 1.05); h.shake(.35); h.kick(.4); h.dust(v(b.p.x, y, b.p.z)); return true; }
  unpark() { this.park = null; const R = this.h.rider?.(); if (R) R.keep = 0; }
  mount() {
    this.heroic = this.wait = false; const h = this.h, b = h.bike, P = this.park, near = P && Math.hypot(P.at.x - b.p.x, P.at.z - b.p.z) < 4.5, y = near ? P.yaw : b.free.yaw, s = near ? 1 : Math.max(6, b.free.sp); if (near && P.seat && this.walking && !b.free.act) { const dx = b.p.x - P.at.x, dz = b.p.z - P.at.z, w = b.free; w.act = new Swing(P, dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw) > 0 ? 1 : -1, true, w, b, () => this.mount()); this.ask(); return; } const sat = near && b.free.act; b.free = null; if (near) { b.reset(P.at.x, P.at.z, y, s); if (sat) h.rider().seated(P); P.on = true; P.t = 0; } else { this.unpark(); b.reset(b.p.x, b.p.z, y, s, surf(b.p.x, b.p.z, b.p.y + 1) + 1); h.kick(.8); h.word('Vroom!', b.p); h.ring(b.p.clone().addScaledVector(UP, -.4), UP, 10, .5, 1); h.snd.play('whoosh', .5); }
    if (this.where === 'bliss') { b.top = 150; b.boost = 1; this.rode = 0; } h.wander(false); this.ask(); h.snd.play('rev', .7); if (!this.rides && this.where === 'bliss') { this.rides = true; h.slam('Ride', 'As fast as you like', 'hot', 1400); } if (!near) h.refresh(true);
  }
  // no ramp may shoot up right under the wheels: wait for a clear stretch
  clear() { const b = this.h.bike, p = b.p; for (let i = 0; i < 9; i++) { const x = p.x + b.vel.x * i * .16, z = p.z + b.vel.z * i * .16; if (Math.abs(raw(() => height(x, z)) - height(x, z)) > 2.8) return false; } return true; }
  wakeUp() { const h = this.h, b = h.bike; climb.off(); this.where = 'grow'; this.rev = false; this.know(); this.waking = false; this.t = 0; this.stop = 0; wave.r = 0; wave.x = b.p.x; wave.z = b.p.z; this.mix = 0; this.ask(); h.snd.play('cheer', .5); h.snd.play('whoosh', .9, .6); h.snd.play('jet', .4, .7); h.flash(.35); h.kick(1); h.impact(1); h.slow(.7, .45, 'mount'); h.ring(b.p.clone().addScaledVector(UP, -.4), UP, 30, .8, 1); h.slam('The world wakes up', '', 'hot', 2200); h.add(8000, 25, 'World restored'); h.refresh(); }
  // ---- and back again, whenever you like: once you have been there, the hill goes to sleep under the grass on your word ----
  get known() { return this.been ||= !!this.h.store?.get('green', false) || (this.h.store?.get('score', 0) || 0) > 1e5; }          // a big score from before this was written down counts too
  know() { if (!this.known) { this.been = true; this.h.store?.set('green', true); } }
  // can the green world be called right now?
  get callable() { const b = this.h.bike; return this.known && this.built && this.where === 'earth' && !b.aboard && !b.crashed && !(b.free && b.free.kind !== 'foot') && !this.quake?.busy; }
  sleep() {
    if (!this.callable || !this.spire) return false; const h = this.h, b = h.bike; h.leave(); this.ask(); this.stop = 0; const V = b.vel, s = Math.hypot(V.x, V.z), F = s > 3 ? Math.atan2(-V.x, -V.z) : Math.atan2(-this.look0().x, -this.look0().z), x = b.p.x + V.x * 3.2, z = b.p.z + V.z * 3.2;
    // the giant stands up ahead of you, a little to the left, where the ground is dry and low
    let best = null; raw(() => { for (const da of [.235, .12, .36, -.12, -.30, .55]) for (const D of [6900, 6200, 7700]) { const X = x - Math.sin(F + da) * D, Z = z - Math.cos(F + da) * D; let c = Math.abs(da - .235) * 2 + Math.abs(D - 6900) / 1500 + peakAt(X, Z).h / 50; for (let k = 0; k < 13; k++) { const q = k * 2.39996, r = k ? 700 + 125 * k : 0; c += (seaAt(X + Math.sin(q) * r, Z + Math.cos(q) * r) > .05) * .7; } if (!best || c < best.c) best = { c, x: X, z: Z }; } });
    this.spot = { x, z, c: null, yaw: 0, tower: { x: best.x, z: best.z } }; const A = Math.atan2(x - best.x, z - best.z); { let q = 5; const R = () => (q = q * 16807 % 2147483647) / 2147483647; h.earth().far.foot = this.spot.tower; h.earth().far.bank = CLOUD.map(([l, u, k, w]) => ({ x: best.x - l * Math.cos(A) - k * Math.sin(A), z: best.z + l * Math.sin(A) - k * Math.cos(A), y: u, w, t: [1, 3, 5, 7][R() * 4 | 0], f: R() < .5 ? -1 : 1 })); }
    this.where = 'grow'; this.rev = true; this.t = GROWN; this.fresh = 0; this.waking = false; wave.x = x; wave.z = z; wave.dream = true; wave.start = { x, z }; wave.spire = best; U.uGW.value.set(x, z, 1); layCoast(x, z, F); sendCoast(); this.tide();
    this.kept = null; wave.keep = new Set(citiesNear(x, z, 13000).filter(c => !c.dream && Math.hypot(c.x - x, c.z - z) > 4600 + c.hw && Math.hypot(c.x - best.x, c.z - best.z) > REACH + 300 + Math.max(c.hw, c.hl) && inland(c.x, c.z, Math.max(c.hw, c.hl)))); this.setTower(); this.exit = 1; this.mix = 1; this.flying = null; this.going = false; climb.flew = false; this.said = this.titled = true; this.title.hide(); this.sync(); this.show(); h.earth().city.anchor.x = 1e9; h.refresh(true);
    h.snd.play('whoosh', .9, .5); h.snd.play('jet', .35, .6); h.kick(.7); h.slam('Aero-World', 'The hill goes to sleep', 'hot', 2200); return true;
  }
  look0() { return this.h.bike.free?.look || v(0, 0, -1).applyQuaternion(this.h.bike.q); }
  // changed your mind halfway: the tide simply turns
  turnRound() { if (this.t < .4 || this.t > GROWN - .2) return; this.rev = !this.rev; if (this.rev) climb.on = !!climb.P; else climb.off(); const h = this.h; h.snd.play('whoosh', .8, this.rev ? .5 : .7); h.kick(.5); }
  tide() { const t = this.t; wave.r = 380 * t + 190 * t * t; this.mix = clamp((t - .5) / 5, 0, 1); this.mix *= this.mix * (3 - 2 * this.mix); this.h.bike.top = lerp(150, CRUISE, clamp(t / 7, 0, 1)); }
  grow(dt) {
    const h = this.h, b = h.bike; if (this.rev) { this.t = Math.max(0, this.t - dt * 1.7); this.tide(); if (this.t < 5 && (this.next = (this.next || 0) - dt) < 0) { this.next = .2; h.snd.play('bounce', .13, .5 + Math.random() * .5); } this.sync(); this.afoot(dt);
      if (this.t <= 0) { this.rev = false; this.where = 'bliss'; this.t = 99; wave.r = -1; this.mix = 0; b.top = 150; b.boost = 1; this.rode = 0; this.fast = this.waking = false; this.rides = true; this.eye.k = 0; this.sync(); this.show(); h.refresh(true); h.kick(.6); } return; }
    this.t += dt; this.tide(); if (this.t < 4 && (this.next = (this.next || 0) - dt) < 0) { this.next = .16; h.snd.play('bounce', .16, .8 + Math.random() * .9); } this.sync(); this.afoot(dt); if (wave.r > 17000) { wave.r = 1e9; wave.keep = wave.start = wave.spire = null; noCoast(); sendCoast(); h.earth().ground.homes = null; U.uGW.value.z = 0; wave.dream = false; this.where = 'earth'; this.staged = false; b.top = CRUISE; this.tell = 8; this.sync(); this.show(); h.earth().city.anchor.x = 1e9; h.refresh(true); } }

  // everything that moves out there, and what it does to the rider
  scene(dt, org, playing) {
    this.dusk.draw(dt, org, this.h.mouths()); this.deep.draw(dt, org, this.h.cam()); this.quake?.draw(org, this.h.cam(), this.where === 'earth', dt);
    const R = this.h.rider(), h = this.h, b = h.bike; if (this.park) this.parked(dt, org, R); if (this.loose) { const L = this.loose; L.p?.addScaledVector(L.v, dt); if (this.where === 'space') L.v.lerp(v(20, 40, 60), ease(.5, dt)); const w = L.w.length(); L.q.premultiply(q2.setFromAxisAngle(L.w.clone().divideScalar(w), w * dt)); let p = L.p; if (L.shaft) { L.shaft.z -= dt * (1.6 + Math.max(0, this.t - 8) ** 2 * 6); L.shaft.x -= dt * .10; p = L.shaft.clone().applyQuaternion(this.turn).add(b.p); } R.bike.visible = true; R.folds.bike.uMf.value = 1; R.bike.scale.setScalar(1); R.bike.quaternion.copy(L.q); R.bike.position.copy(p).sub(org); }
    if (this.hot > 0 && this.where !== 'space') { this.hot -= dt; this.met.visible = this.hot > 0; this.met.update(dt, org); } this.blaze?.update(dt, org);
    if (this.where !== 'space') return; const F = v(0, 0, -1).applyQuaternion(b.q); setPath(b.p.z); this.road.update(b, org, F); this.crush.visible = this.sq !== null && this.giants;
    if (!this.lost) for (const e of this.cars.update(dt, b, org, this.bang !== null && this.bang > 1.2 ? b.p.clone().addScaledVector(this.dir, -1400) : null)) { if (!playing) continue; const c = e.p.clone(); c.y += 1.2;
      if (e.t === 'near') { h.add(300, 5, 'Near miss'); b.refill(.07); h.snd.play('whoosh', .5, 1.3); h.kick(.3); }
      else if (e.t === 'hop') { for (const o of [b.vel, b.hip.v, b.chest.v]) o.y = 14 + Math.min(8, Math.abs(b.vel.y) * .4); h.add(1000, 10, 'Car hop'); h.word(pick(['Boing!', 'Hop!', 'Bonk!']), c); h.snd.play('bounce', .8); h.ring(c, v(0, 1, 0), 9, .4, 1); h.kick(.7); b.refill(.15); }
      else { const head = e.t === 'head', k = b.boosting ? .97 : head ? .72 : .88; for (const o of [b.vel, b.hip.v, b.chest.v]) o.multiplyScalar(k); this.met.blast(c, 4.2); h.word(pick(['Kapow!', 'Crunch!', 'Blam!', 'Kaboom!']), c); h.snd.play('wreck', .8, 1.05); h.snd.play('smash', .5, 1.1, .03); h.shake(head ? 1 : .7); h.kick(1); h.slow(.28, .4, 'ram'); h.add(head ? 2000 : 1200, head ? 18 : 12, head ? 'Head-on' : 'Road rage'); b.refill(.1); }
    }
    for (const m of this.met.update(dt, org)) { this.met.blast(m.to, 11); const d = m.to.distanceTo(b.p); h.shake(clamp(1.1 - d / 120, 0, 1)); if (!playing || b.free) continue; h.ring(m.to.clone().addScaledVector(m.n, .2), m.n, 17, .55, 0); for (const c of this.cars.cars) if (!c.hit && Math.abs(c.z - m.z) < 15 && Math.abs(c.e - m.e) < 9) this.cars.blow(c, v((c.e - m.e) * 1.2, 18, -c.v * c.dir), 9);
      if (d < 17 && !b.crashed && !b.suit) { for (const o of [b.vel, b.hip.v, b.chest.v]) o.y = Math.max(o.y, 17 + 8 * (1 - d / 17)); h.word('Kaboom!', m.to); h.add(1500, 14, 'Blast off'); h.kick(1); h.impact(1); b.refill(.25); } }
  }
  // the bike stands where you left it, on its side stand
  parked(dt, org, R) { const P = this.park; P.t += dt; const A = this.h.bike.free?.act, k = A?.P === P ? lean(A.u) : P.on ? P.seat ? 0 : 1 - ss(0, .42, P.t) : P.seat ? 1 : ss(.1, .6, P.t); if (P.v) { const d = v().copy(P.v).multiplyScalar(dt); P.p.add(d); P.at.add(d); P.v.multiplyScalar(Math.exp(-dt * 9)); } if (P.on && P.t > .7) return this.unpark(); if (P.on && (P.seat || P.t > .42)) return;          /* he sits: from here on the bike is drawn where it really is */ R.bike.visible = true; R.folds.bike.uMf.value = P.born ? ss(0, 1.1, P.t) : 1; R.bike.scale.setScalar(SIZE); q1.setFromAxisAngle(q3v.set(Math.sin(P.yaw), 0, Math.cos(P.yaw)), .19 * k); (P.lean ||= P.q.clone()).copy(P.q).premultiply(q1); R.bike.quaternion.copy(P.lean); R.bike.position.copy(P.p).sub(org); if (A?.P === P) R.bike.position.y -= press(A.u); }
  // the sky of the place, drawn first
  far(t, cam, env) {
    if (this.built && this.tess.visible) { this.uTurn.value.setFromMatrix4(m4.makeRotationFromQuaternion(this.turn)); this.tess.update(this.tk || 0, t, cam, this.travel || 0, this.where === 'tess' ? clamp(this.t / 3.4, 0, 1) : 1, this.where === 'tess' ? 0 : this.exit); } if (this.where === 'tess' || this.where === 'under') return env ? this.gold : this.none; if (this.dusk.on) return this.none; if (this.spire) this.spire.update(this.ov?.org || this.h.org()); if (this.blue?.visible) this.blue.update(this.where === 'bliss' ? 1 : 1 - this.mix, t, cam); if (this.where !== 'space') return null; const o = this.ov?.org || this.h.org(), s = this.bang, rel = (w, q) => q.copy(w).sub(o).sub(cam.position);
    this.sky.update(t, cam, s === null ? 0 : ss(BLOW + .3, BLOW + 5, s)); if (this.hole.visible) this.hole.update(this.hk || 0, t, cam, this.hdir); this.warp.draw(!env); if (env) { this.worlds.visible = this.boom.visible = false; for (const c of this.cl) c.o.visible = false; return this.farX; }
    this.worlds.visible = true; this.list.forEach((p, i) => { const q = this.near8[i]; rel(p.w, q.pos); q.type = p.type; q.r = p.r; q.spin = p.spin; q.crack = 0; if (p.on !== 2 || p.gone || q.pos.z > p.r * 1.3) this.worlds.hide(i); else this.worlds.set(i, q); });
    for (const [i, sd] of [[6, -1], [7, 1]]) { if (!this.giants || this.sq > 15) { this.worlds.hide(i); continue; } const q = this.near8[i]; q.pos.copy(this.giant(sd)); q.type = sd < 0 ? 1 : 0; q.r = 2440; q.spin = .3; q.crack = ss(4, 15, this.sq); this.worlds.set(i, q); } this.worlds.update(t, cam);
    for (const c of this.cl) { c.o.visible = !!c.on && c.ready; if (c.o.visible) { rel(c.w, c.pos); c.o.update(c.k, t, cam, c); } }
    if (s !== null && s < END) { this.boom.visible = true; this.boom.update(s, t, cam, { pos: v().copy(this.dir).multiplyScalar(2600 * this.away(s)), r: 2600, a: 1, b: 0, axis: this.seam }); } if (this.crush.visible) { const z = this.h.bike.p.z; this.crush.update(this.sq, t, cam, { p: v(road.mx(z), road.my(z), z).sub(o), run: this.run0 - z }); } return this.farX;
  }
}
const m4 = new T.Matrix4();
