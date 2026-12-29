// The opening film of the story, first as a flat 8 bit picture (film8.js), then as the game itself: he sleeps, the room wobbles, he falls through his own dream, a voice tells him what is wrong, everybody he
// ever dreamt of sends him a piece of armour, he lands like a hero and rides off. One clock, one list per scene; the player can skip it.
import * as T from '../vendor/three.module.min.js';
import { Tumble, pose } from './dreamfall.js';
import { Talk } from './talk.js';
import { U } from './shared.js';
import { Film8 } from './film8.js';
import { Walk } from './trip.js';
import { Landing, REST } from './landing.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, S = Math.sin, ease = x => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); };
const tint = new T.Color();
const VOICE = 'A voice from above', PHONE = 'P.H.O.N.E.', YOU = 'You';
// beats: what his body does (dreamfall.js). say: second, who, what; without words the box goes away
const SCENES = {
  bed: { len: 9.4, song: '', say: [[1.2, YOU, 'Zzzzzzz...'], [3.9, YOU, 'Zzz... one more video... zzz...'], [7.0]] },
  void: { len: 28.4, song: 'space', beats: [[0, 'asleep'], [2.4, 'jolt'], [3.3, 'flail'], [6.6, 'grab'], [9.8, 'watch'], [11.6, 'hear'], [15.2, 'me'], [18.6, 'shrug'], [20.4, 'watch'], [25.0, 'hear']],
    say: [[3.4, YOU, 'WAAAAAAH!'], [6.7, YOU, 'My hill! My city! Come back!'], [9.6], [11.5, VOICE, 'Up here. No. The other up.'], [15.1, VOICE, 'Yes, you. Who else falls asleep with a phone in his hand?'], [20.2, VOICE, 'These are your dreams. Every hill, every city, every silly idea you ever had.'], [25.6, VOICE, 'And something is eating them.']] },
  phone: { len: 24.6, song: 'space', beats: [[0, 'watch'], [4.3, 'flinch'], [9.3, 'grab'], [12.2, 'watch'], [14.3, 'flinch'], [17.2, 'hear'], [18.8, 'steel']],
    say: [[.5, VOICE, 'It is called the P.H.O.N.E. Perfectly Harmless Object. Nothing Evil.'], [5.6, PHONE, 'YOU HAVE 9,999 NEW NOTIFICATIONS!'], [8.9, VOICE, 'It had your creativity for breakfast. Your attention span was the snack.'], [13.9, VOICE, 'Its king is the devil of all zombies. His name is Scroll. He has never once reached the bottom.'], [20.0, VOICE, 'Save everybody who lives in here. Then beat him.']] },
  sky: { len: 3.75, song: 'space', beats: [[0, 'wind']], say: [[.5, VOICE, 'But nobody saves a world in his pyjamas.']] },
  armour: { len: 17.6, song: 'space', beats: [[0, 'wind'], [3.4, 'gifts'], [11.6, 'hands'], [14.9, 'dive']],
    say: [[1.3], [4.2, VOICE, 'So here. From everybody who still believes in you.'], [9.6, VOICE, 'And a helmet. Your mother insisted.'], [13.3]] },
};
const spot = () => innerWidth < innerHeight ? [2.0, -6.6, .55] : [3.2, -8.0, .55];           // where the bike will stand, seen from him: right, ahead, and how it is turned
const ORDER = ['bed', 'void', 'phone', 'sky', 'armour'], FLAT = { bed: 1, void: 1, phone: 1, sky: 1 }, GIFTS = [[3.9, 0, .4, -1], [5.1, 1, 0, -.3], [6.2, -1, 0, -.3], [7.3, .3, -.6, .5], [8.4, -.3, .3, .8], [10.1, 0, 1, -.6]], GIFT0 = 3.7, GIFT1 = 10.6;
// the clouds open on the real world seen flat from the side and in the same big dots. Then the dots melt away while the camera comes round (seconds of the armour scene)
const MELT0 = 1.05, MELT1 = 3.75, LONG = 12;

export class Opening extends Landing {
  // A: the game's own hooks (main.js), near: the scene, Te: the land (terrain.js)
  constructor(A, near, Te) {
    super(A, Te); this.flat = new Film8(); this.on = false; this.bits = 0; this.song = ''; const Q = A.rider(); Q.dream ||= function (b, O, dt) { pose(this, b, O, dt); };
    this.dark = new T.Mesh(new T.SphereGeometry(90, 16, 10), new T.MeshBasicMaterial({ color: 0x05040c, side: T.BackSide, fog: false, depthWrite: false })); this.dark.renderOrder = -99; this.dark.frustumCulled = false; this.dark.visible = false; near.add(this.dark);
    const c = document.createElement('canvas'); c.id = 'filmtalk'; const st = document.createElement('style'); st.textContent = `#filmtalk{position:fixed;left:50%;bottom:max(18px,calc(env(safe-area-inset-bottom) + 6px));transform:translateX(-50%);image-rendering:pixelated;visibility:hidden;opacity:0;z-index:58;pointer-events:none;transition:opacity .12s}#filmtalk.on{visibility:visible;opacity:1}#filmtalk.top{bottom:auto;top:calc(max(18px,env(safe-area-inset-top)) + 14px)}`;
    this.stage(); const skip = this.btn; document.body.append(st, c);
    this.talk = new Talk({ snd: A.snd }); this.talk.e = c; this.talk.x = c.getContext('2d');
    for (const n of ['keydown', 'keyup']) addEventListener(n, e => { if (!this.on || this.k === 'ride' || this.k === 'walk') return; if (n === 'keydown' && e.code === 'Escape') this.skip(); else if (n === 'keydown' && /^(Enter|Space|KeyF)$/.test(e.code) && this.talk.typing && document.activeElement !== skip) this.talk.press('Enter'); if (document.activeElement !== skip || e.code !== 'Enter' && e.code !== 'Space') e.stopImmediatePropagation(); }, true);
  }
  // an open piece of the hill, should the top not do
  place() { const Te = this.Te; for (let z = -260; z > -1500; z -= 24) for (const x of [0, 26, -26, 60, -60]) if (Te.openGround(x, z, 16, 34) && !Te.jumpsNear(x, z, 70).length && Te.seaAt(x, z) < .01) return [x, z]; return [0, -900]; }
  play() {
    const A = this.A, B = A.bike; return new Promise(ok => {
      this.end = ok; this.on = true; this.clock = 0; document.body.classList.add('film'); this.btn.hidden = false; const [x, z] = this.at = this.top(); A.startAt(x, z); A.sky.i = 0; A.sky.t = 0; for (const k in A.K) A.K[k] = false; B.suit = B.free = null; A.rider().wear(0); A.film = this; this.bite = this.warm = this.mark = 0; this.body = this.bike = null; const K0 = this.k0 = spot(); B.reset(x + K0[0], z + K0[1], K0[2], 0); this.go('bed');
    });
  }
  go(k) { if (this.on && arguments[0] !== 'bed' && !this.bike) this.ready(9);
    const A = this.A, B = A.bike, [x, z] = this.at, h = this.Te.height(x, z); this.k = k; this.s = 0; this.bi = this.si = this.gi = 0; this.song = SCENES[k]?.song ?? 'hill'; const old = this.body;
    this.flat.show(!!FLAT[k] || k === 'armour'); if (k === 'armour' && old?.kind === 'dream') return;                                  // he is already on his way down behind the clouds
    if (k === 'sky' || k === 'armour') { A.rider().wear(0); this.P = v(x, h + 1010 + (k === 'sky' ? 46 * SCENES.sky.len : 0), z); this.body = B.free = new Tumble(this.P.clone(), 0); this.body.calm = true; this.body.do('wind'); this.body.old = null; return; }
    if (old) return; this.P = v(x, Math.round((h + 900) / 64) * 64 + 32, z); if (this.bike) this.float();
  }
  say(q) { const [, who, text] = q; if (!text) { if (this.talk.open) this.talk.end(-1); return; } this.talk.say(null, who, [text]); this.talk.voice = who === VOICE ? .56 : who === PHONE ? 1.9 : 1.0; if (who === VOICE && !this.heard) { this.heard = true; this.A.snd.play('chime', .5, .5); } }
  // called once a frame, after the sky and before the camera
  update(dt) {
    if (!this.on) return; dt = Math.min(dt, .1); const A = this.A, B = A.bike, k = this.k, C = SCENES[k]; if (k === 'bed' && !this.bike) this.ready(dt); this.clock += dt; const s = this.s += dt; this.talk.update(dt); if (!C) return this.landing(dt);
    if (this.gone) { this.gone += dt; this.shade('#05040c', ss(0, .35, this.gone)); if (this.gone > .4) return this.arrive(); }
    while (this.si < C.say.length && s >= C.say[this.si][0]) this.say(C.say[this.si++]); if (C.beats) { while (this.bi + 1 < C.beats.length && s >= C.beats[this.bi + 1][0]) { this.bi++; this.body.do?.(C.beats[this.bi][1]); if (C.beats[this.bi][1] === 'jolt') A.snd.play('whoosh', .7, .7); if (C.beats[this.bi][1] === 'flinch') A.snd.play('snarl', .5, .6); } }
    if (FLAT[k]) { const b = C.beats?.[this.bi]; this.flat.draw(k, s, b?.[1], b ? s - b[0] : 0); }
    this[k](dt, s, C.len - s); if (this.on && this.k === k && s >= C.len) { const n = ORDER[ORDER.indexOf(k) + 1]; if (n) this.go(n); else this.fall(); if (n) this.update(0); }
  }
  // the light that falls on him here: from the side of the camera, so that his face is never in the dark
  lamp(az, el, sun, amb, gnd, blend = 1) { const d = v(S(az) * Math.cos(el), S(el), Math.cos(az) * Math.cos(el)); U.uSun.value.lerp(d, blend).normalize(); for (const [u, c] of [[U.uSunC, sun], [U.uAmb, amb], [U.uGnd, gnd]]) u.value.lerp(tint.setRGB(...c), blend); U.uNight.value *= 1 - blend; }
  cover(world) { const L = this.A.cam().layers; world ? L.enable(1) : L.disable(1); }
  // the flat scenes: the picture is drawn by film8.js, here are only the sounds and the dark in the beginning
  still() { this.cover(false); this.bits = 0; this.dark.visible = true; this.dark.position.copy(this.A.cam().position); this.A.spy = { at: this.P.clone(), off: [0, 0, 6], fov: 40, roll: 0 }; }
  bed(dt, s, left) { const A = this.A; this.still(); if (s > 5.6 && !this.hum) { this.hum = true; A.snd.play('whoosh', .8, .42); A.snd.play('magic', .5, .6); } if (!this.gone) this.shade('#0b0616', Math.round(5 * (1 - ss(.1, 1.3, s))) / 5); if (s > 8.4 && !this.off) { this.off = true; A.snd.play('boom', .35, .6); }
    // the picture is black for a moment: draw the world and the armour once behind it, so that nothing has to be got ready later
    if (s > 9.17 && this.warm < 4) { this.cover(true); this.dark.visible = false; A.rider().wear([.3, .6, .9, 0][this.warm++]); this.bits = 1; this.aim(0); } }
  void() { this.still(); if (!this.gone) this.shade('#0b0616', 0); }
  phone(dt, s) { const A = this.A; this.still(); if (s > 4.2 && !this.buzz) { this.buzz = true; A.snd.play('groan', .6, .55); A.snd.play('wreck', .22, .6); } for (let i = 0; i < 5; i++) if (s > 10.3 + i * .85 && this.bite === i) { this.bite++; A.snd.play('planks', .3, .8 + .1 * i); } if (s > 14.5 && !this.crown) { this.crown = true; A.snd.play('moan2', .5, .7); A.snd.play('thud', .5, .7); } }
  // out of the black into the blue. Behind the picture the real fall has already begun
  sky(dt, s) { const A = this.A; if (!this.wind) { this.wind = true; A.snd.play('whoosh', .9, .8); } if (s > 3.05 && !this.puff) { this.puff = true; A.snd.play('whoosh', .7, 1.3); } this.down(dt); this.bits = 1; this.aim(0); }
  down() { const A = this.A, b = this.body; this.cover(true); this.dark.visible = false; b.v.y = -46; this.P.copy(b.p); b.eye = A.cam().position.clone().sub(this.rel(this.P)).add(v(0, 1.5, 0)); }
  // s: seconds of the armour scene. At first exactly from the side through a very long lens, as flat as the picture before; then the lens opens and the camera rises, shows the land and goes round him
  aim(s) {
    const b = this.body, F = this.flat, m = ease((s - MELT0) / (MELT1 - MELT0)), c = ss(9.4, 10.6, s) * (1 - ss(12.8, 14, s)), tall = innerWidth < innerHeight, fov1 = Math.min(118, tall ? 52 * 1.32 : 52), d1 = 4.5 - .8 * ss(3.4, 5.4, s) - 1.1 * c + 1.6 * ss(14.8, 17, s), tan = a => Math.tan(a * Math.PI / 360), high0 = .035 * F.H, high1 = 2 * d1 * tan(fov1);
    const az = mix(Math.PI / 2, .4 + s * .42 + .5 * ss(3, 9, s), m), el = mix(0, mix(.80, .10, ss(3.0, 5.6, s)), ss(MELT0, 2.9, s)) + (.10 * S(s * .5) + .35 * ss(14.6, 16.4, s)) * m, fov = mix(LONG, fov1, m), high = mix(high0, high1, m), up = mix(-(.5 - F.cy / F.H) * high0, .10 + .28 * c, m), C = Math.cos(el), dist = high / (2 * tan(fov));
    this.az = az; this.A.spy = { at: this.P.clone().add(v(0, up, 0)), off: [S(az) * C * dist, S(el) * dist, Math.cos(az) * C * dist], fov, roll: 0 }; b.front = v(S(az), 0, Math.cos(az)); b.quarter = mix(Math.PI / 2, .42, m); this.A.rider().big = mix(1.7, 1, m); this.lamp(az + .5, .7, [1.15, 1.08, .98], [.62, .68, .82], [.34, .40, .34], .45);
  }
  armour(dt, s, left) {
    const A = this.A, b = this.body; if (s < 2.4) this.flat.draw('part', s); else this.flat.show(false);
    // a few times a second the dots get a little smaller; the last bit is smooth. His poses come faster and faster at the same time, and soon he simply moves
    { const k = q => 1 - cl((q - MELT0) / (MELT1 - MELT0)), x = k(Math.floor(s * 12) / 12); this.bits = x > .3 ? x : Math.min(.3, k(s)); } { const x = this.bits; b.step = x > .96 ? 1 / 8 : x > .86 ? 1 / 12 : x > .74 ? 1 / 20 : 0; } if (s > MELT0 && !this.melt) { this.melt = true; A.snd.play('whoosh', .8, 1.05); A.snd.play('magic', .35, 1.2); }
    this.down(dt); A.rider().wear(cl((s - GIFT0) / (GIFT1 - GIFT0))); while (this.gi < GIFTS.length && s >= GIFTS[this.gi][0]) { b.knock(...GIFTS[this.gi].slice(1)); A.snd.play(['cloth', 'clang', 'clang', 'plates', 'unsheath', 'plates'][this.gi++], .5, 1.05); }
    this.aim(s); if (!this.gone) this.shade('#ffffff', 0);
  }
  // head first, now under the game's own rules: it brings the landing with it
  fall() {
    const A = this.A, B = A.bike; this.bits = 0; this.flat.show(false); A.rider().big = 1; A.rider().wear(1); this.talk.open && this.talk.end(-1); B.free = null; this.body = null; const yaw = 0, pitch = -1.36, sp = 58, d = v(0, S(pitch), -Math.cos(pitch)); B.crashed = B.grounded = false; B.air = 2; B.suit = { t: 1, yaw, pitch, bank: 0, sp, air0: 2, from: B.p.clone(), dive: true, dk: 1 }; for (const o of [B.vel, B.hip.v, B.chest.v]) o.copy(d).multiplyScalar(sp); A.spy = null; this.cover(true); this.k = 'land'; this.s = 0; this.sun = 1; this.shade('#ffffff', 0); A.snd.play('whoosh', .9, .6); this.weed();
  }
  landing(dt) {
    const A = this.A, B = A.bike, f = B.free, k = this.k, [x, z] = this.at; if (this.gone) { this.gone += dt; this.shade('#05040c', ss(0, .35, this.gone)); if (this.gone > .4) return this.arrive(); }
    if (this.sun > 0) { this.sun = Math.max(0, this.sun - dt / 1.4); this.lamp(this.az + .5, .7, [1.15, 1.08, .98], [.62, .68, .82], [.34, .40, .34], .45 * this.sun); }
    if (k === 'land') {
      if (f?.kind === 'down') { this.song = 'hill'; if (!this.hit) { this.hit = f.t + .001; this.weed(); for (const r of A.trails().r) r.pts.length = 0; } this.shot(f.t); if (f.t > 1.0 && !this.told) { this.told = true; this.talk.e.classList.toggle('top', innerWidth < innerHeight); this.say([0, VOICE, 'Nice landing. And look at that. It is all in your head, by the way.']); } return; }
      if (f?.kind === 'foot') { this.k = 'stand'; this.s = 0; this.shot(REST); return; }
      if (B.suit) { const t = (B.p.y - this.Te.height(x, z)) / Math.max(20, -B.vel.y), q = Math.min(1, dt / Math.max(t, dt)), dx = (x - B.p.x) * q, dz = (z - B.p.z) * q; for (const o of [B, B.hip, B.chest]) { o.p.x += dx; o.p.z += dz; } }          // he comes down exactly on the top
      this.meet(); if (!B.suit && !f || B.crashed || this.s > 22) this.arrive(); return;
    }
    // he stands in the sun. A few steps ahead his bike comes out of thin air
    if (k === 'stand') { this.shot(REST + this.s); if (this.s > .7 && !this.come) this.bring(); if (this.s > 2.7) { this.k = 'walk'; this.s = 0; A.spy = null; this.btn.hidden = true; document.body.classList.remove('film'); A.G.score = 0; A.G.style = 0; this.say([0, VOICE, this.wake ? 'Good morning. Or still good night? Nobody can tell any more.' : 'And there is your bike. Go on, it does not bite.']); } return; }
    if (k === 'walk') { if (!document.body.classList.contains('play')) return this.close(); if (this.s > 6 && this.talk.open) this.talk.end(-1); if (!f && !B.crashed) { this.k = 'ride'; this.s = 0; this.say([0, VOICE, this.wake ? 'Then ride!' : 'Now go!!!']); A.snd.play('cheer', .35); } return; }
    if (this.s > 2.4) this.close();
  }
  // after "Skip", or if anything got in the way: he stands on the hill, dressed, and the bike is there
  arrive() {
    if (!this.bike) this.ready(9);
    const A = this.A, B = A.bike, P = this.bike, [x, z] = this.at; this.bits = this.sun = 0; this.flat.show(false); A.rider().big = 1; B.free = B.suit = null; this.body = null; A.rider().wear(1); A.startAt(x, z); this.shade('#05040c', 0); this.dark.visible = false; this.cover(true); this.gone = 0; this.btn.hidden = true; this.song = 'hill'; this.talk.e.classList.toggle('top', !this.wake || innerWidth < innerHeight); if (this.talk.open) this.talk.end(-1);
    if (P) { B.reset(x, z, 0, 0); B.free = new Walk(B, x, z, 0); const R = A.rider(); R.mo = null; R.now.mode = 'foot'; R.now.p.copy(B.p); A.trip.h.wander(true); this.weed(); this.k = 'stand'; this.s = .5; this.shot(REST + .5); } else { this.say([0, VOICE, 'Now go!!!']); this.k = 'ride'; this.s = 0; A.spy = null; document.body.classList.remove('film'); }
  }
  skip() { if (this.on && !this.gone && this.k !== 'ride' && this.k !== 'walk') { this.gone = .001; this.btn.hidden = true; } }
  close() { const A = this.A; this.bits = 0; if (this.talk.open) this.talk.end(-1); this.on = false; A.film = null; A.spy = null; this.flat.show(false); A.rider().big = 1; this.dark.visible = false; this.cover(true); this.shade('#000', 0); this.btn.hidden = true; document.body.classList.remove('film'); this.talk.e.classList.remove('top'); this.heard = this.hum = this.off = this.buzz = this.crown = this.wind = this.puff = this.melt = this.told = this.come = this.hit = false; const e = this.end; this.end = null; e?.(); }
}
