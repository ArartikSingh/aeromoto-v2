// The end of the story. In 3D: the king falls to pieces on his own phone, and without him every world runs away under our hero's feet. In 2D: a bedroom at
// dawn, a phone that buzzes and is turned face down, and a window. Through the window and back into 3D: morning on the hill, the bike in the sun, and he
// rides on. The first part plays on the arena (boss.js), the second is Astra's flat picture (end8.js), the third is the landing of the opening film.
import * as T from '../vendor/three.module.min.js';
import { Landing, REST } from './landing.js';
import { KingEnd } from './kingend.js';
import { end8 } from './end8.js';
import { LITE } from './shared.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, ease = x => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); };
const VOICE = 'A voice from above', KING = 'King Scroll', YOU = 'You';
// second: which world comes next. All of them can be reached without drawing the hill anew
const RUN = [[6.2, 'night'], [7.1, 'space'], [7.9, 'under'], [8.7, 'mix'], [11.2, '']], FLAT = 11.9, DAWN = 6.3, MELT = 3.4;

export class Finale extends Landing {
  // boss: the fight that has just been won. opening: the film of the beginning, whose flat screen, voice and hill are used once more
  constructor(boss, opening) { super(boss.A, opening.Te); this.b = boss; this.o = opening; this.stage(); this.last = new KingEnd(boss.near); addEventListener('keydown', e => { if (this.on && this.k !== 'hand' && e.code === 'Escape') { this.skip(); e.stopImmediatePropagation(); } }, true); }
  parts() { const L = []; for (const g of [this.last.king.g, this.last.bits, this.last.phone]) g.traverse(o => o.isMesh && L.push(o)); return L; }
  play(done) {
    const A = this.A, b = this.b; this.on = true; this.done = done; this.k = 'fall'; this.s = this.t = this.i = 0; this.gone = 0; this.bits = 0; this.song = 'bliss'; this.said = {}; A.film = this; document.body.classList.add('film'); this.btn.hidden = false; for (const k in A.K) A.K[k] = false; const K = b.K, p = b.me; this.p0 = v(K.x, 0, K.z); this.yaw = K.yaw; b.hideKing = true;
    const O = A.cam().position.clone().add(A.ground().org).sub(b.ar.c); this.eye0 = O; this.fov0 = A.cam().fov; this.a0 = Math.atan2(O.x - K.x, O.z - K.z); { const w = A.bike.free; if (w) { w.yaw = Math.atan2(-(K.x - p.x), -(K.z - p.z)); w.cy = w.yaw; } } A.saga().fight.held = false;
  }
  say(id, who, text) { if (this.said[id]) return; this.said[id] = 1; const t = this.o.talk; if (!text) { if (t.open) t.end(-1); return; } t.say(null, who, [text]); t.voice = who === VOICE ? .56 : who === YOU ? 1 : 1.5; }
  once(id, f) { if (!this.said[id]) { this.said[id] = 1; f(); } }
  // called once a frame, after the sky and before the camera
  update(dt) {
    if (!this.on) return; dt = Math.min(dt, .1); this.s += dt; this.o.talk.update(dt); if (this.gone) { this.gone += dt; this.shade('#05040c', ss(0, .3, this.gone)); if (this.gone > .34) { this.gone = 0; return this.jump(); } } this[this.k](dt, this.s);
  }
  // ---- 3D: he breaks to pieces, the worlds run away ----
  fall(dt, s) {
    const A = this.A, b = this.b, ar = b.ar, c = ar.c, S = A.snd, P = b.me || v(), B = A.bike, h = b.h; for (const k in B.input) if (typeof B.input[k] === 'number') B.input[k] = 0;
    if (s > .25) this.say('k1', KING, 'No... no signal... one percent... tell my followers...'); if (s > .5) this.once('c1', () => { S.play('pane', .7, .7); S.play('snarl', .5, 1.5); }); if (s > 1.0) this.once('c2', () => { S.play('smash', .8, .6); S.play('magic', .6, .8); A.trip.h.shake(.7); }); if (s > 3.05) this.once('c3', () => S.play('thud', .8, 1.5)); if (s > 3.4) this.once('c4', () => S.play('tick', .7, .8)); if (s > 3.9) this.say('v1', VOICE, 'He is off. Do you hear that? That is what quiet sounds like.');
    if (s > 5.8) this.once('q', () => { S.play('groan', .7, .5); A.trip.h.shake(.5); });
    const n = RUN[this.i]; if (n && s >= n[0]) { this.i++; if (n[1]) { ar.to(n[1], b.w(P.x, 1, P.z), { T: .55, then: () => { b.i = 0; b.page = { night: 4, space: 6, under: 5, mix: 9 }[n[1]]; S.play(n[1] === 'under' ? 'boom' : 'whoosh', .7, .8 + .1 * this.i); S.play('blow', .4, .8); A.trip.h.shake(.6); A.trip.h.kick?.(.4); } }); } else { S.play('crash', .8, .6); S.play('pane', .7, .8); A.trip.h.shake(1.2); } }
    b.crack = Math.max(b.crack || 0, ss(6, 10, s)); if (s > 6.2) this.say('v2', VOICE, 'Oh. This was his dream too. Hold on to something.'); if (s > 9.6) this.say('v3', YOU, 'WAAAAAAH! Not again!');
    this.last.draw(dt, s < 8.6 ? { p: b.w(this.p0.x, 0, this.p0.z).sub(A.ground().org), yaw: this.yaw, t: s } : null); this.pull = s > 9.6 ? 1 - ss(9.6, 12.4, s) : 1;
    // the camera: first round the king, then on him, and higher and higher while the worlds go by. In the end from the side and flat, in big dots
    const m = ss(4.0, 6.0, s), f = ease((s - 10.2) / 1.5), a1 = this.a0 + .9 * ss(0, 4.6, s), a2 = .62 - .27 * (s - 6), a = mix(a1, a2 + Math.round((a1 - a2) / 6.2832) * 6.2832, m), d = mix(mix(7.6, 1.5, ss(1.9, 3.2, s)), 4.4 + 3.4 * ss(6.4, 10, s), m), y = mix(mix(.2, .62, ss(1.9, 3.2, s)), -.55 + 1.9 * ss(8.6, 10.4, s), m), at = v(mix(this.p0.x, P.x, m), mix(mix(1.9, .12, ss(1.9, 3.1, s)), 1.9, m) + P.y, mix(this.p0.z, P.z, m)), az = mix(a, Math.round((a - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI + Math.PI / 2, f), fov = mix(mix(46, 58, m), 14, f), dist = mix(d, 9 / (2 * Math.tan(7 * Math.PI / 180)), f), off = v(Math.sin(az) * dist, mix(y, dist * .03, f), Math.cos(az) * dist), k0 = 1 - ss(0, 1.0, s); if (k0 > 0) { off.add(at).lerp(this.eye0, k0).sub(at); }
    A.spy = { at: b.w(at.x, at.y, at.z), off: [off.x, off.y, off.z], fov: mix(fov, this.fov0, k0), roll: .10 * Math.sin(s * 1.7) * m * (1 - f) }; this.bits = s > 10.3 ? cl(Math.floor((s - 10.3) * 9) / 9) : 0; ar.bits = 0; A.rider().big = 1 + .5 * f; if (s > FLAT - .22) this.shade('#ffffff', ss(FLAT - .22, FLAT, s)); if (s >= FLAT) this.bed0();
  }
  // ---- 2D: the bedroom at dawn. Behind the picture the hill is made ready ----
  bed0() {
    const A = this.A, o = this.o, S = A.snd; this.k = 'bed'; this.s = 0; this.bits = 0; this.song = ''; this.say('x1'); this.last.hide(); this.tidy(); o.flat.end = (g, s) => end8(o.flat, g, s); o.flat.last = ''; o.flat.show(true); o.flat.draw('end', 0); S.play('thud', .8, .7); S.play('cloth', .6, .8); this.hill();
  }
  tidy() { const b = this.b, A = this.A; b.hideKing = false; b.close(); A.trip.home(); A.rider().big = 1; A.weather.calm(); }
  hill() { const A = this.A, B = A.bike, o = this.o; o.on = false; const [x, z] = o.at = o.top(), K0 = o.k0 = innerWidth < innerHeight ? [2.0, -6.6, .55] : [3.2, -8.0, .55]; A.startAt(x, z); A.sky.i = 0; A.sky.t = 0; B.suit = B.free = null; o.bike = o.body = null; o.mark = 0; o.come = false; o.P = v(x, Math.round((this.Te.height(x, z) + 900) / 64) * 64 + 32, z); B.reset(x + K0[0], z + K0[1], K0[2], 0); }
  bed(dt, s) {
    const A = this.A, o = this.o, S = A.snd; this.shade('#ffffff', .999 - ss(0, .5, s) * .999); o.flat.draw('end', Math.min(s, 6)); if (!o.bike) o.ready(dt); A.spy = { at: A.bike.p.clone(), off: [0, 3, 8], fov: 50, roll: 0 };
    if (s > .5) this.say('z', YOU, 'Zzz... one... percent... zzz...'); for (const [i, q] of [.7, 1.15, 1.6].entries()) if (s > q) this.once('b' + i, () => { S.play('rev', .10, 2.4); S.play('tick', .5, 1.4); }); if (s > 2.1) this.say('x2'); if (s > 2.6) this.once('turn', () => S.play('cloth', .5, 1.2)); if (s > 3.1) this.once('down', () => S.play('wood', .6, 1.3)); if (s > 3.6) this.once('bird', () => S.play('bird', .5, 1)); if (s > 4.0) this.say('y', YOU, 'Huh. It is morning.'); if (s > 5.2) this.once('sky', () => { S.play('whoosh', .6, 1.2); S.play('magic', .4, 1.1); });
    if (s > DAWN - .35) this.say('x3'); if (s >= DAWN) this.wake0();
  }
  // ---- back to 3D: the clouds of the flat picture open on the real hill, still flat and in the same dots, and it all melts into the game ----
  wake0() { const o = this.o, A = this.A; if (!o.bike) o.ready(9); o.on = true; o.wake = true; A.film = o; o.arrive(); A.film = this; this.btn.hidden = false; this.k = 'wake'; this.s = 0; this.song = 'hill'; o.flat.last = ''; o.flat.show(true); o.flat.draw('part', 0); this.shade('#ffffff', 0); this.bits = 1; A.snd.play('whoosh', .8, 1.05); A.snd.play('cheer', .3); }
  wake(dt, s) {
    const A = this.A, o = this.o, p = A.bike.p; if (s < 2.4) o.flat.draw('part', s); else o.flat.show(false); { const k = q => 1 - cl((q - 1.05) / (MELT - 1.05)), x = k(Math.floor(s * 12) / 12); this.bits = x > .3 ? x : Math.min(.3, k(s)); }
    // from exactly the side through a very long lens to his shoulder, against the morning sun
    const E = o.frame(REST + .5, p), tan = a => Math.tan(a * Math.PI / 360), d = E.eye.clone().sub(E.at), l = d.length(), az1 = Math.atan2(d.x, d.z), el1 = Math.asin(d.y / l), m = ease((s - 1.05) / (MELT - 1.05)), fov = mix(12, E.fov, m), high = mix(6, 2 * l * tan(E.fov), m), dist = high / (2 * tan(fov)), az = mix(Math.PI / 2, az1, m), at = p.clone().add(v(0, 1.4, 0)).lerp(E.at, m), el = Math.max(mix(.02, el1, m), this.over(at, az, dist)), C = Math.cos(el); A.spy = { at, off: [Math.sin(az) * C * dist, Math.sin(el) * dist, Math.cos(az) * C * dist], fov, roll: 0 }; A.rider().big = mix(1.5, 1, m);
    if (s > MELT) { this.bits = 0; A.rider().big = 1; o.flat.show(false); this.hand(); }
  }
  // how steeply the camera has to look down so that neither hill nor grass is in its way
  over(at, az, dist) { let e = -1; for (let i = 1; i <= 10; i++) { const d = dist * i / 10, y = this.Te.height(at.x + Math.sin(az) * d, at.z + Math.cos(az) * d) + (d < 4 ? .5 : 1.5); e = Math.max(e, Math.atan2(y - at.y, d)); } return e; }
  // from here on the film of the beginning goes on by itself: the bike comes, he walks to it, and the player has him back
  hand() { const A = this.A, o = this.o; this.k = 'hand'; this.on = false; this.btn.hidden = true; A.film = o; o.k = 'stand'; o.s = .5; o.end = () => { o.wake = false; }; const f = this.done; this.done = null; f?.(); }
  skip() { if (this.on && !this.gone && this.k !== 'hand') { this.gone = .001; this.btn.hidden = true; } }
  // "Skip": straight to the morning on the hill
  jump() { const A = this.A, o = this.o; if (o.talk.open) o.talk.end(-1); this.last.hide(); if (this.k === 'fall') { this.tidy(); this.hill(); } o.flat.show(false); this.bits = 0; if (this.k !== 'wake') { o.on = true; o.wake = true; A.film = o; o.arrive(); } this.shade('#05040c', 0); A.rider().big = 1; this.hand(); }
}
