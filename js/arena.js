// The place of the last fight: the king's giant phone, lying flat in the air. It never moves on the screen; the worlds change around it.
// A look is one world with everything that is needed to see it from the phone. Changing is seamless: swap.js keeps the last picture on top and
// pushes it away, while hero, king, camera, arrows and sparks are all carried to the same places in the other world within one frame.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, sendCoast } from './shared.js';
import { stage, realm, wave, height, seaAt, towerAt, cityMask, peakAt, sandAt, raw, layCoast, inland, citiesNear } from './terrain.js';
import { road } from './space.js';
import { REACH } from './spire.js';
import { noCoast } from './shore.js';
import { Swap } from './swap.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const HALF = { x: 21, z: 38, r: 6 };          // half the width and half the length of the glass, and how round its corners are
const NONE = { height: () => -1e5, normal: (x, z, e, o) => o.set(0, 1, 0), boost: () => 0, dirt: () => 0, spot: (x, z) => ({ x, z }), turn: () => 0, hold() { } };
const ONE = new T.Quaternion();
// where each look keeps the middle of the phone, in the numbers of that world
const LAVA = 96, NIGHT = v(-6, 15, -34), ROAD = -1500;

export class Arena {
  // A: the game's hooks (window.aero)
  constructor(A) { this.A = A; this.trip = A.trip; this.h = A.trip.h; this.swap = new Swap(); this.c = v(); this.look = ''; this.t = 0; this.spots = {}; this.bits = 0; this.song = ''; }
  get on() { return this.trip.arena === this; }
  // the phone is put down over open land near this point
  open(p) {
    const at = this.free(p.x, p.z, (x, z) => seaAt(x, z) < .02 && cityMask(x, z) < .01 && peakAt(x, z).h < 60); this.spots.hill = at; this.trip.arena = this; this.t = 0; this.look = 'hill'; this.home = { ...at }; this.set(v(at.x, this.over(at.x, at.z), at.z)); this.away = [];
  }
  // from the ride onto the glass: the picture of the ride is the one that is pushed away
  begin(p, f) { this.trip.arena = this; this.t = 0; this.look = ''; this.c.copy(p); this.first = f; this.filled = null; this.spots = {}; this.swap.ask({ x: .5, y: .55 }, { T: .8, calm: this.h.calm() }); this.next = 'hill'; }
  close() { this.stopFill?.(); this.leave(); this.trip.arena = null; stage.on = null; this.swap.k = 1; this.bits = 0; this.song = ''; }
  // the height at which it hangs free of the slope: a little above the highest grass under it
  over(x, z, up = 2.2) { return raw(() => { let y = -1e9; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) y = Math.max(y, height(x + i * HALF.x / 3, z + j * HALF.z / 3)); return y + up; }); }
  // the nearest place that will do, looked for in growing circles
  free(x, z, ok, far = 5200) { return raw(() => { const good = (a, b) => { for (const [i, j] of [[0, 0], [40, 0], [-40, 0], [0, 60], [0, -60], [0, -150]]) if (!ok(a + i, b + j) || towerAt(a + i, b + j)) return false; return true; }; for (let r = 0; r <= far; r += r < 600 ? 60 : 150) for (let k = 0, n = Math.max(1, Math.round(r / 90)); k < n; k++) { const w = k / n * 6.2832 + r, a = x + Math.sin(w) * r, b = z - Math.cos(w) * r; if (good(a, b)) return { x: a, z: b }; } return { x, z }; }); }
  set(c) { this.c.copy(c); stage.on = { x: c.x, y: c.y, z: c.z }; }

  // ---- changing ----
  // look: which world. at: the place of the blow, in the world we are in now. o: swipe, dir, T (seconds)
  to(look, at, o = {}) {
    const cam = this.h.cam(), q = at ? at.clone().sub(this.h.org()).project(cam) : null, c = q && q.z < 1 ? { x: cl(q.x * .5 + .5, -.2, 1.2), y: cl(q.y * .5 + .5, -.2, 1.2) } : null; this.swap.ask(c, { ...o, calm: this.h.calm() }); this.next = look; this.then = o.then;
  }
  turn() {
    if (this.first) { const f = this.first; this.first = null; this.next = null; this.open(this.c.clone()); f(); this.h.arrive(true); this.trip.show(); this.swap.go(); return; }
    const look = this.next, from = this.c.clone(), L = LOOK[look]; this.next = null; const same = L.same?.(this); if (!same) { this.leave(); this.trip.where = L.where; realm.on = L.where === 'earth' || L.where === 'bliss' ? null : NONE; } this.look = look; this.lt = 0; L.enter(this); const d = this.c.clone().sub(from); if (!same) { this.h.arrive(true); this.h.rider().mo = null; }
    if (d.lengthSq() > 1e-6) { const b = this.h.bike, map = p => p.clone().add(d); for (const o of [b.p, b.hip.p, b.chest.p]) o.add(d); this.h.carry({ Q: ONE, map }); this.moved?.(d); } this.trip.show(); this.h.view?.(); this.swap.go(); this.then?.(); this.then = null;
  }
  leave() {
    const t = this.trip, L = LOOK[this.look]; L?.leave?.(this); if (t.where === 'under') { t.deep.where = ''; t.deep.way.off(); t.deep.land.visible = false; } if (t.where === 'night') t.dusk.end(); if (t.where === 'space') { t.staged = false; t.sq = t.bang = null; t.giants = false; t.warp.clear(); t.met.clear(); }
    if (t.where === 'bliss') { wave.r = 1e9; wave.keep = wave.start = wave.spire = null; U.uGW.value.z = 0; t.h.earth().ground.homes = null; wave.dream = false; noCoast(); sendCoast(); } t.quake?.stop(); if (t.quake) { t.quake.cover = undefined; t.quake.white = t.quake.uV.value = 0; } t.where = 'earth'; realm.on = null; t.sync();
  }
  // while a world without the hill is around us, the maps of the hill's next place are drawn in small slices
  fill(p, ms = LITE ? 6 : 4) {
    this.stopFill?.(); const E = this.h.earth(), S = this.trip, inn = () => { this.keep3 = [wave.r, realm.on, wave.dream, stage.on]; wave.r = 1e9; realm.on = null; wave.dream = false; stage.on = null; this.T1 = performance.now(); }, out = () => { [wave.r, realm.on, wave.dream, stage.on] = this.keep3; }; let stop = false; const rest = async () => { await new Promise(ok => S.wake = ok); S.wake = null; if (stop) throw 0; }, tick = async () => { if (performance.now() - this.T1 < ms) return; out(); await rest(); inn(); }; this.stopFill = () => { stop = true; S.wake?.(); this.stopFill = null; }; this.filled = null; const T0 = performance.now();
    (async () => { try { await rest(); inn(); E.ground.chunks.clear(); for (const L of E.ground.levels) { L.cx = null; await L.fill(p.x, p.z, tick); } E.far.mc = null; await E.far.fill(p.x, p.z, tick); out(); this.stopFill = null; this.filled = p; this.fillT = performance.now() - T0; } catch (e) { if (e) { out(); console.error(e); } } })();
  }

  // ---- once a frame, instead of the world's own rules ----
  step(dt, playing) {
    this.t += dt; this.lt = (this.lt || 0) + dt; if (this.next && this.swap.have) this.turn(); LOOK[this.look]?.step?.(this, dt); this.play?.(dt, playing);
  }
  after(R, raw) { this.swap.after(R, raw); }
}

// ---- the worlds, as seen from the phone ----
const LOOK = {
  // our own hill, where the race ended
  hill: { where: 'earth', same: a => a.trip.where === 'earth' && a.look !== 'sea' && a.look !== 'dune', enter(a) { const s = a.spots.hill; a.set(v(s.x, a.over(s.x, s.z), s.z)); } },
  // the same place while the ground breaks open in front of it
  quake: { where: 'earth', same: a => a.trip.where === 'earth' && a.look !== 'sea' && a.look !== 'dune', enter(a) { LOOK.hill.enter(a); a.A.weather.mood('earthquake'); a.trip.quake.start(a.h.bike, v(0, 0, -1)); } },
  under: { where: 'under', enter(a) { const d = a.trip.deep, W = d.way, i = 3 * LAVA; Object.assign(W, { x: 0, y: 0, z: 0, on: true, riding: false, s: LAVA, last: LAVA, flew: false }); d.where = 'under'; d.t = 9; d.drop = false; d.gone = d.shock = 0; d.land.visible = true; realm.on = NONE; a.set(v(W.P[i], W.P[i + 1] + 13, W.P[i + 2])); }, step(a, dt) { a.trip.deep.shock *= Math.exp(-dt * 1.3); } },
  space: { where: 'space', enter(a) { const t = a.trip; t.stage(); t.t = 30; t.met.clear(); a.set(v(road.mx(ROAD) + 0, road.my(ROAD) + 15, ROAD)); t.cars.start(ROAD + 300); for (const q of t.list) { q.on = q.r > 1000 ? 2 : false; } t.show(); }, step(a, dt) { const t = a.trip; t.t += dt; if (t.sq !== null) t.sq += dt; t.cars.update(dt, a.dummy(), a.h.org(), null); t.met.update(dt, a.h.org()); } },
  night: { where: 'night', enter(a) { const t = a.trip.dusk, W = t.hill; t.where = 'night'; t.t = 60; t.o.set(0, 0, 0); Object.assign(W, { x: 0, y: 0, z: 0, on: true, riding: false, flew: false, last: 0, s: 0 }); t.land.visible = true; t.sea.visible = false; t.car.visible = t.car2.visible = false; t.land.arrive(0); realm.on = NONE; a.set(NIGHT.clone()); } },
  // all of it at once, in pieces, out in space
  mix: { where: 'space', enter(a) { LOOK.space.enter(a); const K = a.A.kraken(); if (K) { K.clear(); K.stand = { x: a.c.x, z: a.c.z, y: a.c.y - 4.2, k: 0 }; } a.trip.road.visible = a.trip.cars.visible = false; for (const q of a.trip.list) q.on = q.type === 0 || q.type === 3 ? false : q.on; }, step(a, dt) { const t = a.trip; t.t += dt; t.road.visible = t.cars.visible = false; t.met.update(dt, a.h.org()); }, leave(a) { a.A.kraken()?.clear?.(); } },
  // open water, flat and wide, with something big in it
  sea: { where: 'earth', enter(a) { const s = a.spots.sea; a.set(v(s.x, a.over(s.x, s.z, 1.6), s.z)); const K = a.A.kraken(), H0 = z => raw(() => height(s.x, z)); if (K) { K.clear(); K.stand = { x: s.x, z: s.z, y: H0(s.z), k: (H0(s.z + 60) - H0(s.z - 60)) / 120 }; K.raise(K.arms[1], s.x - 74, s.z - 150, 'sway', 90, 1); } }, leave(a) { a.A.kraken()?.clear?.(); } },
  dune: { where: 'earth', enter(a) { const s = a.spots.dune; a.set(v(s.x, a.over(s.x, s.z), s.z)); } },
  // the green world: the hill asleep under the grass, its tower and its sea
  green: { where: 'bliss', enter(a) {
    const t = a.trip, h = a.h, s = t.spot; t.know(); wave.r = -1; wave.x = s.x; wave.z = s.z; wave.dream = true; wave.start = { x: s.x, z: s.z }; wave.spire = s.tower; U.uGW.value.set(s.x, s.z, 1); layCoast(s.x, s.z, 0); sendCoast(); wave.keep = new Set(citiesNear(s.x, s.z, 13000).filter(c => !c.dream && Math.hypot(c.x - s.x, c.z - s.z) > 4600 + c.hw && Math.hypot(c.x - s.tower.x, c.z - s.tower.z) > REACH + 300 + Math.max(c.hw, c.hl) && inland(c.x, c.z, Math.max(c.hw, c.hl)))); t.setTower(); t.exit = 1; t.t = 60; t.sync(); h.earth().city.anchor.x = 1e9; h.enter(s.x, s.z); const y = Math.max(...[-36, -18, 0, 18, 36].flatMap(z => [-20, 0, 20].map(x => height(s.x + x, s.z + z)))); a.set(v(s.x, y + 2.2, s.z)); } },
  // flat as an old game, and out of it again: the same green world
  flat: { where: 'bliss', same: a => a.trip.where === 'bliss', enter(a) { a.set(a.c.clone()); } },
  last: { where: 'bliss', same: a => a.trip.where === 'bliss', enter(a) { a.set(a.c.clone()); } },
};
export const LOOKS = Object.keys(LOOK);
Arena.prototype.dummy = function () { const p = this.c; return this.ghost ||= { p, vel: v(0, 0, -1), grounded: false, crashed: false, free: true, suit: null }; };
// looks for the sea and for the desert once, near where we are
Arena.prototype.scout = function () { const { x, z } = this.spots.hill; this.spots.sea ||= this.free(x, z - 900, (a, b) => seaAt(a, b) > .95, 9000); this.spots.dune ||= this.free(x, z - 900, (a, b) => sandAt(a, b) > .8 && seaAt(a, b) < .02, 9000); };
