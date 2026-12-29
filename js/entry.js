// How Endless begins: out of a cloud high above the hill, already in full armour, seen from far away. The camera comes in while he falls, he lands like a hero
// on the very top (landing.js), his bike comes out of thin air beside him, and from then on everything is up to the player. "Skip" puts him straight on the road.
import * as T from '../vendor/three.module.min.js';
import * as Te from './terrain.js';
import { Landing, REST } from './landing.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, S = Math.sin, C = Math.cos;
const HIGH = 430, FAST = 62;           // how far above the hill he comes out of the cloud, and how fast
export class Entry extends Landing {
  constructor(A) {
    super(A, Te); this.stage(); this.held = new Set();
    for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (!this.on) return; if (n === 'keydown') this.held.add(e.code); else this.held.delete(e.code); if (this.k === 'walk') return; if (n === 'keydown' && !e.repeat && /^(Escape|Enter|Space|KeyE)$/.test(e.code) && this.s > .1) { e.preventDefault(); this.skip(); } e.stopImmediatePropagation(); }, true);
  }
  // ride: called when he sits on his bike; again: puts him on the road at once
  play(ride, again) {
    const A = this.A, B = A.bike, [x, z] = this.at = this.top(); this.ride = ride; this.again = again; this.on = true; this.k = 'ready'; this.s = this.gone = this.mark = 0; this.bike = this.from = null; this.come = this.hit = false; this.song = 'hill'; this.held.clear(); document.body.classList.add('film'); this.btn.hidden = false;
    A.startAt(x, z); A.sky.i = 0; A.sky.t = 0; for (const k in A.K) A.K[k] = false; B.suit = B.free = null; A.rider().wear(1); A.film = this; const K = this.k0 = innerWidth < innerHeight ? [1.5, -2.9, .45] : [2.1, -2.7, .5]; B.reset(x + K[0], z + K[1], K[2], 0); this.shade('#ffffff', 1); this.sky();
  }
  // where the camera is while his bike is made ready behind the white: already up there
  sky() { const [x, z] = this.at, y = this.Te.height(x, z) + HIGH; this.view(v(x, y, z), 0); }
  // s: seconds of the fall. It starts far away and a little above him, with the whole world under him, and comes in round him
  view(p, s) { const k = ss(0, 3.6, s), az = mix(2.35, .75, k), el = mix(.34, .52, k), d = mix(innerWidth < innerHeight ? 62 : 46, 13, k * k * (2 - k)), c = C(el); this.A.spy = { at: p.clone().add(v(0, mix(-9, 0, k), 0)), off: [S(az) * c * d, S(el) * d, C(az) * c * d], fov: mix(54, 62, k), roll: 0 }; }
  float() {
    const A = this.A, B = A.bike, [x, z] = this.at, y = this.Te.height(x, z) + HIGH, pitch = -1.36, d = v(0, S(pitch), -C(pitch)), P = v(x, y, z - 0); this.k = 'land'; this.s = 0; B.free = null; B.crashed = B.grounded = false; B.air = 2;
    for (const o of [B, B.hip, B.chest]) o.p.copy(P); B.q.identity(); for (const o of [B.vel, B.hip.v, B.chest.v]) o.copy(d).multiplyScalar(FAST); B.suit = { t: 1, yaw: 0, pitch, bank: 0, sp: FAST, air0: 2, from: P.clone(), dive: true, dk: 1 }; for (const r of A.trails().r) r.pts.length = 0; this.view(P, 0); A.snd.play('whoosh', .9, .6); this.weed();
  }
  update(dt) {
    if (!this.on) return; dt = Math.min(dt, .1); const A = this.A, B = A.bike, k = this.k; this.s += dt; const s = this.s;
    if (this.gone) { this.gone += dt; this.shade('#05040c', ss(0, .22, this.gone)); if (this.gone > .26) { const f = this.again; this.close(); f(); } return; }
    if (k === 'ready') { this.shade('#ffffff', 1); this.sky(); this.ready(dt); if (this.k === 'ready' && this.s > 3) this.skip(); return; }
    if (this.hit && !B.free && k !== 'walk') { const f = this.ride; this.close(); f(); return; }          // he is already on his bike
    if (k === 'land') {
      const f = B.free, [x, z] = this.at; this.shade('#ffffff', 1 - ss(0, .7, s));
      if (f?.kind === 'down') { if (!this.hit) { this.hit = true; this.weed(); for (const r of A.trails().r) r.pts.length = 0; } this.shot(f.t); if (f.t > 1.5 && !this.come) this.bring(); return; }
      if (f?.kind === 'foot') { this.k = 'stand'; this.s = 0; this.shot(REST); if (!this.come) this.bring(); return; }
      if (B.suit) { const t = (B.p.y - this.Te.height(x, z)) / Math.max(20, -B.vel.y), q = Math.min(1, dt / Math.max(t, dt)), dx = (x - B.p.x) * q, dz = (z - B.p.z) * q; for (const o of [B, B.hip, B.chest]) { o.p.x += dx; o.p.z += dz; } }          // he comes down exactly on the top
      this.view(B.p, s); const far = A.spy; this.meet(); if (A.spy === far) this.from = null; if (!B.suit && !f || B.crashed || s > 14) this.skip(); return;
    }
    if (k === 'stand') { this.shot(REST + s); if (s > .35) this.free(); return; }
    if (k === 'walk' && !B.free && !B.crashed) { const f = this.ride; this.close(); f(); }
  }
  // from here on it is the player's
  free() { const A = this.A; this.k = 'walk'; this.s = 0; A.spy = null; this.btn.hidden = true; document.body.classList.remove('film'); for (const c of this.held) A.K[c] = true; }
  // up in the air: straight onto the road. Already down: straight onto the bike
  skip() { if (!this.on || this.gone || this.k === 'walk') return; const b = this.A.bike; if (this.hit && !b.free) return; if (b.free && (b.free.kind !== 'down' || b.free.t > .55) && this.k !== 'ready') { this.free(); this.A.trip.heroic = true; this.A.trip.wait = false; this.A.trip.mount(); return; } this.gone = .001; this.btn.hidden = true; }
  close() { const A = this.A; this.on = false; if (A.film === this) A.film = null; A.spy = null; this.shade('#000', 0); this.btn.hidden = true; document.body.classList.remove('film'); }
  // the player goes back to the menu, or somewhere else, in the middle of it
  leave() { if (!this.on) return; const B = this.A.bike; this.close(); B.free = B.suit = null; }
}
