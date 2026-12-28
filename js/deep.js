// The underworld: you fall through the crater, land on a slope under it, ride a long valley between rivers of lava, jump them on
// ramps of rock, and at the end a volcano shoots you back out onto the hill. Its look is Astra's (under.js), the line is in underway.js.
import * as T from '../vendor/three.module.min.js';
import { U, LITE } from './shared.js';
import { Way, ride } from './climb.js';
import { CRUISE } from './bike.js';
import { realm, height, solid, raw, wallsPassed } from './terrain.js';
import { line, rock, river, W, STEP, N, LAND, THROAT, RIVERS, ROCKS } from './underway.js';
import { Under } from './under.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = (r, g, b) => new T.Color(r, g, b), UP = v(0, 1, 0), t1 = v(), t2 = v();
export const GLOW = { sun: v(-.25, .62, -.74).normalize(), c: C(1.75, .74, .38), amb: C(.30, .15, .23), gnd: C(.62, .17, .035), zen: C(.030, .010, .050), mid: C(.11, .028, .055), hor: C(.42, .095, .030), night: .5, glow: 0, exp: 1.10, sat: 1.14, bloom: .30 };

class Valley extends Way {
  constructor() { super(W, STEP, 90, 54); this.help = .30; }
  // asking about a place far away must not move the mark of where the ride is
  look(x, z, y, wide) { const l = this.last, ok = this.find(x, z, y, this.a, wide); if (Math.abs(this.last - l) > 9) this.last = l; return ok; }
  height(x, z, y = 1e9) { if (!this.look(x, z, y + 1.8, .4)) return -1e5; const s = this.a.i + this.a.t; return river(s) ? -1e5 : this.y + this.a.h + rock(s, this.a.lat); }
  normal(x, z, e, o) {
    if (!this.look(x, z, 1e9, 3)) return o.set(0, 1, 0); const s = this.a.i + this.a.t, l = this.a.lat, a = 3 * this.a.i, dx = this.D[a], dz = this.D[a + 2]; this.slope(this.a, o); const q = .08, gs = (rock(s + q, l) - rock(s - q, l)) / (2 * q * STEP), gl = (rock(s, l + .5) - rock(s, l - .5)); if (!gs && !gl) return o;
    if (Math.abs(gs) > 1.4) return o; const X = o.x / o.y - gs * dx + gl * dz, Z = o.z / o.y - gs * dz - gl * dx, k = 1 / Math.hypot(X, 1, Z); o.x = X * k; o.y = k; o.z = Z * k; return o;
  }
  // the rock ramps and the edges of the rivers throw you, like every ramp
  boost(x, z) { if (!this.look(x, z, 1e9, .4)) return 0; const s = this.a.i + this.a.t; return rock(s, this.a.lat) > .4 ? 1 : RIVERS.some(([a]) => s > a - 7 && s <= a) ? 2 : 0; }
}

export class Deep {
  constructor(h) { this.h = h; this.ready = false; this.where = ''; this.uO = { value: v() }; this.t = 0; }
  *parts() {
    if (this.ready) return; const h = this.h; this.way = new Valley(); this.way.set(line()); this.way.strip = THROAT; yield; this.land = new Under(h.near, this.uO); this.land.build(this.way.P); this.land.visible = false; yield; h.ready(this.land.meshes, true); this.ready = true;
  }
  get on() { return this.where === 'under'; }
  get meshes() { return this.land?.meshes || []; }
  get rush() { return this.on && this.way.s > this.way.strip ? 1 : 0; }
  // in through the hole in the roof. from: where on the hill, out: where the volcano stands
  dive(from, out) {
    const h = this.h, b = h.bike, W = this.way, s = clamp(b.vel.length(), 30, 60); this.from = from; this.out = out; this.where = 'under'; this.t = 0; this.drop = true; this.told = this.fast = this.gone = false; this.tick = 7; this.shock = 0; this.warm = h.warm(out.x, out.z); Object.assign(W, { x: 0, y: 0, z: 0, on: true, riding: false, s: -1, last: 1, flew: false }); realm.on = W; b.free = b.suit = null; b.reset(0, -20, 0, 20, 1e8); b.top = 74; b.boost = 1; this.land.visible = true;
    this.lift(b, 226 + W.P[7] - b.p.y, 0, -58, -26); b.crashed = false; h.arrive(false, 0); h.settle(); h.snd.play('whoosh', 1, .5); h.snd.play('boom', .6, .5); h.snd.hush(.75, 1, .8); h.shake(.9);
  }
  lift(b, dy, vx, vy, vz) { for (const o of [b.p, b.hip.p, b.chest.p]) o.y += dy; for (const o of [b.vel, b.hip.v, b.chest.v]) o.set(vx, vy, vz); for (const w of b.wheels) w.on = false; b.grounded = false; b.air = .6; b.takeP = b.p.clone(); b.takeoffY = b.airTop = b.p.y; b.spinX = b.spinY = 0; }
  prepare(all) { if (!this.warm) return; const t = performance.now(), lim = LITE ? 2.4 : 2.0; do if (this.warm.next().done) { this.warm = null; return; } while (all || performance.now() - t < lim); }
  ride(dt, playing) {
    const h = this.h, b = h.bike, W = this.way, Q = this.trip.quake; this.t += dt; if (this.t > 1.2) this.prepare(); this.shock *= Math.exp(-dt * 1.3); Q.cover = this.gone ? Q.cover : 0; if (!playing) return; const all = f => [b.vel, b.hip.v, b.chest.v].forEach(f);
    if (this.drop) {        // the fall: the slope under the hole catches you like the landing of a ski jump
      W.find(b.p.x, b.p.z, 1e9, W.a, 60); const i = 3 * W.a.i, g = W.y + W.a.h, up = b.p.y - g, sl = W.D[i + 1], near = ss(95, 12, up), S = 92 / Math.hypot(1, sl), x = clamp(b.input.steer || 0, -1, 1) * 11 - clamp(b.p.x * .5, -12, 12), f = ease(1.2 + 5 * near, dt); all(o => { o.x += (x - o.x) * f; o.y += (lerp(-88, S * sl - 4, near) - o.y) * f; o.z += (lerp(-30, -S, near) - o.z) * f; }); if (b.grounded) { this.drop = false; h.shake(.8); h.kick(.6); h.snd.play('land', 1, .7); b.refill(1); }
    }
    if (!this.told && this.t > 1.5) { this.told = true; h.place('lava', 'The Underworld', 'Down into'); }
    // the ground never quite rests down here
    if (!this.rush && (this.tick -= dt) < 0) { this.tick = 5 + 5 * Math.random(); this.shock = 1; h.shake(.55); h.snd.play('boom', .35, .38 + .1 * Math.random()); }
    if (this.jumped !== undefined && b.grounded && W.riding) { if (W.s > this.jumped + 1) { h.add(1500, 10, 'Over the lava'); b.refill(.5); } this.jumped = undefined; } if (!b.grounded && river(W.last + 1)) this.jumped = RIVERS.find(([a, c]) => W.last >= a - 2 && W.last <= c)?.[1];
    const under = W.look(b.p.x, b.p.z, 1e9, 90);
    // in the air the valley bends away under you: the ride turns with it, and your steering counts on top
    if (under && !this.drop && !b.grounded && b.air > .12 && !b.crashed) { const i = 3 * Math.min(W.a.i + 5, N - 1), S = clamp(b.input.steer || 0, -1, 1), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), e = wrap(Math.atan2(-W.D[i], -W.D[i + 2]) - Math.atan2(-b.vel.x, -b.vel.z)) + clamp((W.a.lat - S * 15) * .016, -.4, .4); b.whirl(0, 1, 0, clamp(e * 2.4, -1.1, 1.1) * dt); }
    const low = W.y + (under ? W.a.h : W.P[3 * W.last + 1]); if (!this.drop && (b.p.y < low - 17 || !W.riding && b.p.y < low - 8 && b.vel.y < -20)) return this.burn();
    if (this.rush) { if (!this.fast) { this.fast = true; h.add(5000, 30, 'Into the volcano'); b.refill(1); h.snd.play('ignite', 1, .7); h.snd.play('jet', .8, .8); h.snd.play('crash', .7, .5); h.kick(1); h.shake(1.2); this.shock = 1; } if ((this.beat = (this.beat || 0) - dt) < 0) { this.beat = .22; h.kick(.5); h.snd.play('whoosh', .4, 1 + .012 * (W.s - THROAT)); h.shake(.35); } }
    if (this.fast) { const s = Math.max(W.s, W.last); Q.white = 1; Q.cover = this.gone = ss(N - 17, N - 5, s); if (s > N - 4.5 || W.flew || b.p.y > W.y + W.P[3 * N - 2] - 4) this.erupt(); }
  }
  burn() { const h = this.h, b = h.bike, at = t1.copy(b.p); at.y = Math.max(at.y, this.way.y + this.way.P[3 * this.way.last + 1] - 14); h.snd.play('splash', .8, .45); h.snd.play('hiss', .8, .6); h.snd.play('ignite', .7, .6); h.flash(.35); h.shake(1); h.slam('Too hot!', 'Boost off the edge', 'bad'); this.again(); }
  again() {
    const h = this.h, b = h.bike, W = this.way, s = Math.max(0, W.s, W.last), r = RIVERS.find(([a, c]) => s > a - 3 && s < c + 2), i = clamp(Math.floor(r ? r[0] - 17 : s - 2), 2, THROAT - 4), a = 3 * i, n = b.boost; this.drop = false; this.jumped = undefined; W.last = i; W.s = i; W.riding = false; b.reset(W.x + W.P[a], W.z + W.P[a + 2], Math.atan2(-W.D[a], -W.D[a + 2]), 88, W.y + W.P[a + 1] + 1); b.boost = Math.max(n, .7); h.settle(); h.dim(1, .5);
  }
  // out of the top of the volcano, high over the hill
  erupt() {
    const t = this.trip, h = this.h, b = h.bike, o = this.out, Q = t.quake; this.prepare(true); this.where = ''; t.where = 'earth'; t.fresh = 9; realm.on = null; this.way.off(); ride.on = null; this.land.visible = false; b.top = CRUISE; Q.vent(o); b.reset(o.x, o.z, 0, 40, -1e9); const y = Q.y + 92; this.lift(b, y - b.p.y, 0, 96, -118); b.crashed = false; b.boost = 1; b.burst = 1.6; h.enter(o.x, o.z); h.arrive(false, .9); h.settle(); Q.cover = undefined; Q.uV.value = 1; Q.white = 1;
    h.snd.hush(1, 1, .4); h.snd.play('crash', 1, .55); h.snd.play('boom', 1, .6); h.snd.play('jet', .9, .9); h.snd.play('whoosh', 1, .7); h.shake(1.8); h.kick(1); h.impact(1); h.add(15000, 60, 'Out of the volcano'); h.word('Kaboom!', b.p); h.out(); for (const [r, l, w] of [[40, .9, 0], [26, .6, 2]]) h.ring(t2.copy(b.p), UP, r, l, w); this.told = false;
  }
  end() { this.where = ''; this.warm = null; if (this.way) this.way.off(); if (this.land) this.land.visible = false; ride.on = null; }
  pilot(I) { const b = this.h.bike, W = this.way, o = 3 * W.q.i, c = b.vel.length() || 1, off = W.riding ? (b.vel.x * -W.D[o + 2] + b.vel.z * W.D[o]) / c : 0; return Object.assign(I, { steer: this.drop ? 0 : clamp(-W.q.lat * .08 - off * 3, -1, 1), gas: 1, brake: 0, lean: 0, side: 0, boost: RIVERS.some(([a]) => W.s > a - 14 && W.s < a + 1), preload: false, trick: null }); }
  draw(dt, org, cam) { if (!this.on) return; this.uO.value.set(this.way.x - org.x, this.way.y - org.y, this.way.z - org.z); this.land.step(dt, Math.max(0, this.way.s, this.way.last), cam, { quake: this.shock * .8, blast: this.gone || 0 }); }
}
