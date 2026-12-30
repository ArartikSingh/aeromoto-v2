// The last fight. King Scroll has lost the race and got off his throne. They fight on his own giant phone, on foot, and every time his battery
// drops far enough he swipes the world away: the hill in a storm, the earthquake, the underworld, space, the sea, the night city, the desert,
// everything at once, the green world, a flat 8 bit picture, and back. The phone and the two of them never leave the screen (arena.js).
// Everything he does is announced on the glass first. Whoever goes down gets up again; the king uses the time to charge.
import { kb, gp } from './keys.js';
import * as T from '../vendor/three.module.min.js';
import { U, LITE } from './shared.js';
import { Arena, HALF } from './arena.js';
import { KingCel } from './kingcel.js';
import { PhoneArena } from './phonearena.js';
import { Pings } from './camp.js';
import { Mixed } from './mixed.js';
import { Walk } from './trip.js';
import { wide, letter } from './talk.js';
import { looks, act, tick } from './folk.js';
import { surf } from './terrain.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, hyp = Math.hypot, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R1 = Math.random, ease = (r, dt) => 1 - Math.exp(-r * dt), pick = L => L[R1() * L.length | 0], UP = v(0, 1, 0);
const KING = 'KING SCROLL', GOLD = [0xffc21a, 0xff6a10, 0xc3223f, 0x732243, 0xd0df73];
// to: battery at which he swipes on. acts: what he does, in this order. haz: what the world itself throws at you, and how often (seconds)
export const PHASES = [
  { look: 'hill', page: 1, to: 91, acts: ['throw', 'leap', 'throw', 'wave'], haz: ['bolt', 3.6], weather: 'tornado', song: 'clash' },
  { look: 'quake', page: 5, to: 82, acts: ['leap', 'throw', 'leap', 'beam'], haz: ['lava', 2.6], say: ['SHAKE TO UNDO! SHAKE TO UNDO!'], song: 'clash' },
  { look: 'under', page: 5, to: 73, acts: ['wave', 'leap', 'throw'], haz: ['lava', 1.9], say: ['WELCOME TO THE COMMENT SECTION. IT IS ALWAYS BURNING.'], song: 'clash' },
  { look: 'space', page: 6, to: 63, acts: ['throw', 'beam', 'leap', 'throw'], haz: ['meteor', 2.2], say: ['NO AIR! NO RULES! AIRPLANE MODE!'], song: 'space' },
  { look: 'sea', page: 3, to: 53, acts: ['wave', 'throw', 'leap'], haz: ['arm', 5.4], weather: 'storm', say: ['I NEVER READ THE DEPTHS. BUT SOMETHING LIVES THERE.'], song: 'clash' },
  { look: 'night', page: 4, to: 43, acts: ['beam', 'throw', 'wave'], haz: ['car', 3.2], say: ['DARK MODE! LOOK LEFT AND RIGHT, LITTLE MAN.'], song: 'night' },
  { look: 'dune', page: 2, to: 35, acts: ['leap', 'throw', 'beam'], haz: ['sand', 2.4], weather: 'sandstorm', say: ['NOTHING HERE! JUST LIKE MY FEED!'], song: 'clash' },
  { look: 'mix', page: 9, to: 21, acts: ['throw', 'leap', 'wave', 'beam'], haz: ['any', 1.7], say: ['WHAT HAPPENS WHEN I OPEN ALL TABS AT ONCE?!'], song: 'clash' },
  { look: 'green', page: 7, to: 12, acts: ['horde', 'throw', 'leap', 'wave'], haz: null, weather: 'sunny', say: ['WHY ARE THEY ALL LOOKING UP? LOOK AT ME! AT ME!'], song: 'bliss' },
  { look: 'flat', page: 8, to: 3, acts: ['throw', 'leap', 'throw'], haz: null, say: ['8 BITS! NOBODY EVER BEAT ME IN 8 BITS!'], song: 'clash' },
  { look: 'last', page: 9, to: 0, acts: ['tired'], haz: null, say: ['one... percent... wait... let us talk... follow me?'], song: 'bliss' },
];
const TIRED = 2.0, LEAP = [.62, 1.30], BEAM = [1.35, 2.1], QUICK = { walk: 6, fast: 13, go: 10, stop: 12, turn: 1.7 }, SURE = 1.25, NEEDS = { sea: 'sea', dune: 'dune', green: 'green', flat: 'green', last: 'green' };

const LANE = 10.5;          // half the length of the flat stage
export class Boss {
  constructor(A, near) {
    this.A = A; this.near = near; const ar = this.ar = new Arena(A); ar.play = (dt, p) => this.play(dt, p); ar.moved = d => this.moved(d); this.cel = new KingCel(near); this.phone = new PhoneArena(near); this.pings = new Pings(near); this.mixed = new Mixed(near, A); ar.mixed = this.mixed;
    this.K = { x: 0, y: 0, z: -22, yaw: Math.PI, mood: 'idle', t: 0, hit: 0, vx: 0, vz: 0 }; this.body = { hp: 1e9, x: 0, y: 0, z: 0, r: 1.9, tall: 3.4, kind: 'brute', vx: 0, vz: 0, king: true };
    const me = this, site = this.site = { c: { x: 0, z: 0, R: 60, id: 'arena', name: 'King Scroll', kind: 'arena', st: { clean: false, nests: [] } }, d: 0, dead: [this.body], P: { nests: [] }, hurt: (...a) => me.hurt(...a) }; this.sites = new Map([['arena', site]]);
    this.shots = []; this.marks = []; this.waves = []; this.crossing = []; this.fans = []; this.batt = 100; this.dom();
  }
  get on() { return this.ar.on; }
  get film() { return this.A.film; }
  get h() { return this.ar.h; }
  get fight() { return this.A.saga().fight; }
  // everything drawn once behind the scenes, so that nothing has to be made ready in the middle of the fight
  *parts() { const p = this.phone.g, k = this.cel.g; yield* this.mixed.parts(); const L = []; p.traverse(o => o.isMesh && L.push(o)); for (const o of [...L, k, this.pings.mesh, ...this.mixed.m]) yield o; }

  // ---- beginning: the picture of the finish line breaks away, and he stands on the glass ----
  start(o) {
    const b = this.h.bike; Object.assign(this, { done: o.done, over: false, i: -1, batt: 100, t: 0, poise: 0, step: 0, lost: 0, cut: null, bye: false }); this.shots.length = this.marks.length = this.waves.length = this.crossing.length = this.fans.length = 0; this.site.dead.length = 1; Object.assign(this.K, { x: 0, y: 0, z: -22, yaw: Math.PI, mood: 'idle', t: 0, hit: 0, vx: 0, vz: 0 });
    this.A.saga().arena = this; this.ar.begin(b.p, () => this.land()); this.h.snd.play('smash', .5, .7); this.h.snd.play('whoosh', 1, .6);
  }
  land() {
    const h = this.h, b = h.bike, c = this.ar.c, R = h.rider(); this.ar.trip.unpark(); this.ar.trip.stop = 0; this.ar.trip.ask(); b.suit = null; b.crashed = false; b.reset(c.x, c.z + 13, 0, 0); b.free = new Walk(b, c.x, c.z + 13, 0); b.p.y = c.y + .55; b.vel.set(0, 0, 0); R.mo = null; R.now.mode = 'foot'; R.now.p.copy(b.p); h.wander(true); h.settle(); this.set(0); this.scene('intro');
  }
  // ---- phases ----
  get P() { return PHASES[Math.max(0, this.i)]; }
  set(i) {
    this.i = i; const P = this.P, h = this.h; this.pt = 0; this.from = i ? PHASES[i - 1].to : 100; this.batt = this.from; this.step = 0; this.hazT = P.haz ? P.haz[1] * 1.2 : 0; this.ar.song = P.song; this.told = false; this.K.wait = .9; this.poise = 0; this.swT = 0; this.page = P.page; document.body.classList.toggle('flat8', P.look === 'flat');
    this.A.weather.locked = true; this.A.story().h.hud.still = true; if (P.weather) this.A.weather.mood(P.weather, i > 0); else if (P.look !== 'quake') this.A.weather.calm(); if (P.look === 'green') this.crowdIn(); else if (P.look !== 'flat' && P.look !== 'last') this.fans.length = 0; else this.site.dead.length = 1; this.prepare();
  }
  // what comes later is made ready while a world without the hill is around us
  prepare() {
    const a = this.ar, L = this.P.look, t = a.trip, next = PHASES.slice(this.i + 1).map(p => NEEDS[p.look]).find(Boolean); if (L === 'hill') a.scout(); if (!['under', 'space', 'night', 'mix'].includes(L) || !next || this.ready === next) return;
    this.ready = next; this.set3 = false; if (next === 'green') { t.from = { x: a.spots.hill.x, z: a.spots.hill.z }; this.look4 = true; } else a.fill(a.spots[next]);
  }
  get can() { const n = NEEDS[PHASES[this.i + 1]?.look]; return !n || n === 'green' && ['green', 'flat', 'last'].includes(this.P.look) || (n === 'green' ? !this.look4 && !!this.ar.trip.spot && !this.ar.trip.stopFill : this.ar.filled === this.ar.spots[n]); }
  // at least we know where it is: then its ground may finish while he is already there
  get flat() { return this.P.look === 'flat'; }
  get known() { const n = NEEDS[PHASES[this.i + 1]?.look]; return !n || (n === 'green' ? !!this.ar.trip.spot : !!this.ar.spots[n]); }
  // his finger goes across the glass and the world follows it
  shift() {
    if (this.K.mood === 'shift' || this.over) return; const n = PHASES[this.i + 1]; if (!n) return this.end(); this.marks.length = 0; this.shots.forEach(q => q.dead = true); this.waves.length = 0; this.batt = Math.max(this.batt, this.P.to); this.mood('shift'); this.gone = false; this.h.snd.play('groan', .8, 1.1);
  }
  mood(m) { const K = this.K; K.mood = m; K.t = 0; K.did = 0; }

  // ---- once a frame ----
  before(dt) {
    const I = this.h.bike.input, w = this.h.bike.free, f = this.fight; if (!this.on || !w) return; w.pace = QUICK; f.quick = SURE; this.edge = Math.max(0, (this.edge || 0) - dt); this.dodT = Math.max(0, (this.dodT || 0) - dt); f.quiet = !!this.cut || this.i < 0; if (this.cut) { if (I.preload && this.cut.t > .7 && this.cut.skip !== false && !this.was) this.cut.t = Math.max(this.cut.t, this.cut.T); this.was = I.preload; I.fx = I.fy = 0; I.boost = false; I.preload = false; }
    if (this.P.look === 'flat' && !this.cut) { I.fy = 0; w.cy = f.held ? 0 : Math.PI / 2; w.lt = 0; }
  }
  play(dt, playing) {
    const h = this.h, b = h.bike, K = this.K, a = this.ar, c = a.c; this.t += dt; if (this.look4) { if (a.trip.seek(LITE ? 1.6 : 1.4)) { this.look4 = false; a.trip.choose(); } }
    if (!playing || a.next && !a.look || this.i < 0) return this.draw(dt); this.site.c.x = c.x; this.site.c.z = c.z; this.pt += dt; if (this.swT < 1) this.swT += dt / .55; const P = this.P, p = this.me = { x: b.p.x - c.x, y: b.p.y - .55 - c.y, z: b.p.z - c.z };
    if (this.cut) this.act2(dt); else if (!this.over) { this.think(dt, p); this.world(dt, P, p); if (!this.told && this.pt > 1.0) { this.told = true; if (P.say) this.say(P.say); } if (this.pt > 46 && K.mood === 'idle' && P.look !== 'last') this.batt = P.to; if (this.batt <= P.to && !/shift|leap/.test(K.mood) && this.pt > (P.min || 8) && (this.can || this.pt > 60 && this.known)) this.shift(); }
    this.fly(dt, p); this.strikes(dt, p); this.horde(dt, p); this.view(dt, p); this.mixed.step(dt, a, a.look === 'mix', this.A.film?.pull ?? 1); a.wide = 1.9 * ss(13, 4, hyp(K.x - p.x, K.z - p.z)) * (P.look === 'last' ? .5 : 1); this.draw(dt); this.hud(); this.typed(dt);
  }
  say(L, who = KING) { if (this.cut || !L.length) { this.line = null; return this.A.story().voice(L, who); } this.A.story().hush(); this.line = { L: this.wrap(L.join(' ')), t: 0, n: -1 }; }
  wrap(s, w = 178) { const out = ['']; for (const q of s.split(' ')) { const l = out[out.length - 1], a = l ? l + ' ' + q : q; if (wide(a) > w) out.push(q); else out[out.length - 1] = a; } return out; }
  typed(dt) {
    const l = this.line, c = this.cv; if (!l) { if (c.width > 1) c.width = 1; return; } l.t += dt; const all = l.L.join('').length, n = Math.min(all, l.t * 30 | 0); if (l.t > all / 30 + 2.4) { this.line = null; return; } if (n === l.n) return; if (n % 3 === 0 && n < all) this.h.snd.play('tick', .16, .7); l.n = n; const h = l.L.length * 10 + 5; if (c.height !== h || c.width !== 186) { c.width = 186; c.height = h; c.style.width = '372px'; } const x = c.getContext('2d'); x.clearRect(0, 0, 186, h); x.fillStyle = 'rgba(18,6,31,.80)'; x.fillRect(0, 0, 186, h); let k = n; l.L.forEach((s, j) => { let X = Math.round((186 - wide(s)) / 2); for (const ch of s) { if (k-- <= 0) return; letter(x, ch, X, 3 + j * 10, '#ffd42a'); X += wide(ch) + 1; } });
  }

  // ---- the king ----
  think(dt, p) {
    const K = this.K, h = this.h, P = this.P, dx = p.x - K.x, dz = p.z - K.z, d = hyp(dx, dz) || 1, to = Math.atan2(-dx, -dz), S = h.snd, flat = P.look === 'flat'; K.t += dt; const t = K.t, at = x => t >= x && t - dt < x; K.vx *= Math.exp(-dt * 7); K.vz *= Math.exp(-dt * 7); if (K.mood !== 'leap') { K.x += K.vx * dt; K.z += K.vz * dt; } if (!/swipe|leap|dizzy|throw/.test(K.mood) || t < .3) K.yaw += wrap(to - K.yaw) * ease(5, dt); if (flat) K.x = lerp(K.x, 0, ease(6, dt));
    const rest = (n = TIRED) => { this.mood('tired'); K.wait = n * (this.i > 6 ? .9 : 1) * (1 + .12 * Math.min(3, this.lost)); };
    switch (K.mood) {
      case 'walk': case 'idle': {
        K.wait -= dt; const far = d > (flat ? 9 : 15), near = d < 4.2; if (P.look === 'last') { K.wait = 9; return; } if (far || K.mood === 'walk' && d > 9) { if (K.mood !== 'walk') { K.mood = 'walk'; } K.x += dx / d * 5.2 * dt; K.z += dz / d * 5.2 * dt; if ((this.stepT = (this.stepT || 0) - dt) < 0) { this.stepT = .42; S.play('thud', .3, .6); h.shake(.06); } } else K.mood = 'idle';
        if (K.wait <= 0 && !(near && t < .25)) { let n = P.acts[this.step++ % P.acts.length]; if (n === 'beam' && p.z < K.z + 4) n = 'leap'; if (n === 'wave' && d < 5) n = 'leap'; this.mood(n); if (n === 'leap') { this.jump = { x: K.x, z: K.z, X: p.x, Z: p.z }; const m = this.mark(0, p.x, p.z, 4.5, LEAP[1], () => { }); m.follow = LEAP[0]; S.play('snarl', .6, .7); } if (n === 'horde') this.raise(4); } break;
      }
      case 'tired': if (t > K.wait) { this.mood('idle'); K.wait = .35 + .4 * R1(); } break;
      case 'throw': if (at(.05)) S.play('cloth', .6, .8); if (t > .36) { const n = this.i > 5 ? 4 : 3; if (K.did < n && t > .36 + K.did * .24) { this.toss(p, d, K.did, n); K.did++; } if (t > .5 + n * .24) rest(); } break;
      case 'wave': if (at(.1)) S.play('groan', .5, 1.4); if (at(.52)) { S.play('whoosh', 1, .7); h.shake(.3); const dir = dz >= 0 ? 1 : -1; this.waves.push({ z: K.z + dir * 2, dir, v: 14 + this.i * .6, hit: false }); } if (t > 1.15) rest(); break;
      case 'beam': if (at(.02)) { this.cone = this.mark(2, K.x, K.z + 1.5, 34, BEAM[0], null); S.play('ignite', .5, .5); } if (this.cone) { this.cone.x = K.x; this.cone.z = K.z + 1.5; } if (t > BEAM[0] && t < BEAM[1]) { if (this.cone) this.cone.t = this.cone.T - .001; if (at(BEAM[0])) { S.play('jet', .7, 1.3); h.flash(.12); } const q = p.z - K.z - 1.5; if (q > 0 && q < 34 && Math.abs(p.x - K.x) < q * .58) this.bite(K, 1); if (R1() < dt * 40) { const r = 3 + 28 * R1(); this.spark(K.x + (R1() - .5) * r, .5 + 2 * R1(), K.z + r, 6, .10, v(0, 2, 12)); } } if (t > BEAM[1]) { if (this.cone) this.cone.end = true; this.cone = null; rest(); } break;
      case 'leap': { const J = this.jump ||= { x: K.x, z: K.z, X: p.x, Z: p.z }; if (t < LEAP[0]) { J.X = lerp(J.X, p.x, ease(9, dt)); J.Z = lerp(J.Z, p.z, ease(9, dt)); } else if (t < LEAP[1]) { const k = (t - LEAP[0]) / (LEAP[1] - LEAP[0]), l = hyp(J.X - J.x, J.Z - J.z) || 1, stop = Math.max(0, l - 1.2) / l; K.x = lerp(J.x, J.x + (J.X - J.x) * stop, k); K.z = lerp(J.z, J.z + (J.Z - J.z) * stop, k); K.y = 11 * 4 * k * (1 - k); }
        if (at(LEAP[1])) { K.y = 0; S.play('land', 1, .55); S.play('stone', .8, .6); S.play('crash', .35, .6); h.shake(1.1); h.kick(.5); this.crack = cl((this.crack || 0) + .05); h.word(pick(['Slam!', 'Whomp!', 'Boom!']), this.w(K.x, 3, K.z)); this.burst(K.x, 0, K.z, 14, .7); h.ring(this.w(K.x, .3, K.z), UP, 16, .5, 1); if (hyp(p.x - K.x, p.z - K.z) < 4.5 && p.y < 1.6) this.bite(K, 1); } if (t > LEAP[1] + .5) rest(1.9); break; }
      case 'horde': if (t > 1.1) rest(1.2); break;
      case 'hurt': if (t > .34) { this.mood('idle'); K.wait = Math.max(K.wait || 0, .3); } break;
      case 'dizzy': if (t > 2.5) { this.mood('idle'); K.wait = .4; } break;
      case 'shift': if (t > .5 && !this.gone && (this.can || t > 14 && this.known)) { this.gone = true; K.st = t; const n = PHASES[this.i + 1], dir = this.i % 2 ? 1 : -1; S.play('whoosh', 1, .8); S.play('magic', .5, .8); h.shake(.7); h.kick(.8); this.slow = .001; this.ar.to(n.look, this.w(K.x, 4, K.z), { swipe: n.look !== 'last' && this.i % 3 !== 2, dir, T: .7, then: () => { this.dir = dir; this.set(this.i + 1); this.mood('idle'); K.wait = 1.1; h.flash(.12); h.shake(.8); S.play(n.look === 'under' || n.look === 'mix' ? 'boom' : 'blow', .6, .7); if (n.look === 'last') this.scene('melt'); if (n.look === 'flat') this.scene('flatten'); } }); } break;
    }
    K.x = cl(K.x, -HALF.x + 2.5, HALF.x - 2.5); { const l = flat ? LANE : HALF.z - 3; K.z = flat && Math.abs(K.z) > l ? lerp(K.z, Math.sign(K.z) * l, ease(5, dt)) : cl(K.z, -l, l); } Object.assign(this.body, { x: this.ar.c.x + K.x, y: this.ar.c.y + K.y, z: this.ar.c.z + K.z });
  }
  // badges fly at him in a flat arc. A blade sends them back
  toss(p, d, i, n) {
    const K = this.K, s = 12.5 + this.i * .4, a = (i - (n - 1) / 2) * (this.P.look === 'flat' ? 0 : .13), dx = p.x - K.x, dz = p.z - K.z, T1 = d / s, vx = dx / d, vz = dz / d, c = Math.cos(a), q = Math.sin(a); this.h.snd.play('blow', .5, 1.2 + .1 * i); this.shots.push({ x: K.x + vx * 1.6, y: 5.2, z: K.z + vz * 1.6, vx: (vx * c - vz * q) * s, vz: (vz * c + vx * q) * s, vy: (1.0 - 5.2) / T1 + 4.5 * T1, t: 0, n: [9, 47, 99, 999][Math.min(3, this.i >> 1)], spin: 0, r: .85 });
  }
  fly(dt, p) {
    const h = this.h, K = this.K; for (const s of this.shots) { s.t += dt; s.vy -= 9 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.spin += dt * 9; if (s.y < .55 && !s.back) { s.y = .55; s.vy = Math.abs(s.vy) * .45; s.b = (s.b || 0) + 1; h.snd.play('bounce', .3, 1.1); }
      if (s.back) { if (hyp(s.x - K.x, s.z - K.z) < 2.6) { s.dead = true; this.hurt(this.body, 3, s.vx / 40, s.vz / 40, 5); this.poise += 4; h.word('Return to sender!', this.w(K.x, 6, K.z)); h.add(800, 8, 'Sent back'); this.burst(K.x, 3, K.z, 20, 1.2); } } else if (hyp(s.x - p.x, s.z - p.z) < s.r + .45 && s.y < p.y + 2.2 && s.y > p.y - .3) { this.bite(s, 1); s.dead = true; this.burst(s.x, s.y - .4, s.z, 10, .7); } if (s.t > 5 || Math.abs(s.x) > HALF.x + 30 || Math.abs(s.z) > HALF.z + 30) s.dead = true; } this.shots = this.shots.filter(s => !s.dead);
    for (const w of this.waves) { const z0 = w.z; w.z += w.dir * w.v * dt; if (!w.hit && (z0 - p.z) * (w.z - p.z) <= 0) { w.hit = true; if (p.y < .55) this.bite({ x: p.x, z: p.z - w.dir }, 1); else { h.add(300, 5, 'Jumped it'); h.snd.play('whoosh', .5, 1.4); } } if (R1() < dt * 60) this.spark((R1() * 2 - 1) * HALF.x, .3, w.z, 10, .09, v(0, 4, 0)); if (Math.abs(w.z) > HALF.z) w.dead = true; } this.waves = this.waves.filter(w => !w.dead);
  }
  bite(from, n) { const c = this.ar.c; if (this.cut || this.over) return; if (this.fight.m?.zip && this.fight.safe > 0) return this.missed(); this.fight.bitten({ x: c.x + from.x, z: c.z + from.z }, n); }
  // dashed right through it: the next blows count for more
  missed() { this.edge = 1.8; if (this.dodT > 0) return; this.dodT = .8; const h = this.h, p = this.me; h.word('Dodged!', this.w(p.x, 2.4, p.z)); h.add(300, 4, 'Dodged'); h.snd.play('whoosh', .5, 1.8); }
  // he goes down on one knee. It costs him nothing but time, and he hits harder afterwards
  second() { const h = this.h; this.lost++; h.slam('Get up!', 'You are stronger now', 'hot', 1500); h.snd.play('chime', .5, .7); this.shots.length = this.waves.length = 0; this.marks.length = 0; this.cone = null; if (!/shift/.test(this.K.mood)) { this.mood('tired'); this.K.wait = 2.6; } }

  // ---- what the world throws ----
  mark(kind, x, z, r, T1, f, o = {}) { const m = { kind, x, z, r, t: 0, T: T1, f, k: 0, ...o }; if (this.marks.length > 7) this.marks.shift(); this.marks.push(m); return m; }
  world(dt, P, p) {
    if (!P.haz || this.K.mood === 'shift' || (this.hazT -= dt) > 0) return; let [n, every] = P.haz; this.hazT = every * (1.05 + .5 * R1()) * (1 + .15 * Math.min(3, this.lost)); const h = this.h, S = h.snd; if (n === 'any') n = pick(['bolt', 'lava', 'meteor', 'car', 'arm', 'sand']); const near = (r = 7) => { const a = R1() * 6.28, q = r * Math.sqrt(R1()); return [cl(p.x + Math.sin(a) * q, -19, 19), cl(p.z + Math.cos(a) * q, -35, 35)]; }, L = R1() < .5 ? near(1.5) : near(9), [x, z] = L, c = this.ar.c;
    const hit = (r, f) => () => { f(); const q = this.me; if (hyp(q.x - x, q.z - z) < r && q.y < 2.4) this.bite({ x, z: z + .01 }, 1); };
    if (n === 'bolt') this.mark(0, x, z, 3.4, 1.5, hit(3.4, () => { const W = this.w(x, 0, z); this.A.weather.strike(h.bike.p, 40, v(0, 0, -1), true, W); h.flash(.25); h.shake(.7); this.burst(x, 0, z, 16, 1.2); S.play('crash', .6, .8); }));
    else if (n === 'lava') this.mark(0, x, z, 3.1, 1.6, hit(3.1, () => { S.play('ignite', .8, .6); S.play('blow', .7, .5); h.shake(.5); this.crack = cl((this.crack || 0) + .02); this.pillar = [...(this.pillar || []), { x, z, t: 0 }]; }));
    else if (n === 'meteor') { const T1 = 1.9, m = this.ar.trip.met, to = this.w(x, 0, z), d = v(.35, -1, .45).normalize(); m.m.push({ p: to.clone().addScaledVector(d, -90 * T1), v: d.multiplyScalar(90), s: 1.9, t: T1, T: T1, to: null }); this.mark(0, x, z, 3.6, T1, hit(3.6, () => { m.blast(to, 4.5); S.play('crash', .8, .75); h.shake(.9); h.kick(.3); this.crack = cl((this.crack || 0) + .02); })); }
    else if (n === 'sand') this.mark(0, x, z, 3.4, 1.45, hit(3.4, () => { S.play('whoosh', .9, .5); const W = this.w(x, 0, z), F = h.fx(); F.add(1, W, v(0, 16, 0), .5, 1.1, LITE ? 12 : 26, 9); F.add(0, W, v(0, 9, 0), .4, 1.2, LITE ? 8 : 18, 7); h.shake(.35); }));
    else if (n === 'car') { const s = R1() < .5 ? 1 : -1, z1 = cl(p.z + (R1() - .5) * 3, -34, 34); if (this.crossing.length > 1) return; const free = [0, 1].find(i => !this.crossing.some(c => c.i === i)); S.play('squeal', .6, 1); S.play('rev', .6, 1.1); this.mark(1, 0, z1, 2.1, 1.75, null); this.crossing.push({ i: free, s, z: z1, x: -s * 113, t: 0, spin: 0 }); }
    else if (n === 'arm') { const k = this.A.kraken(), s = R1() < .5 ? 1 : -1, z1 = cl(p.z, -30, 30), a = k?.arms.find((a, i) => i && !a.on); if (!a) return; k.raise(a, c.x + s * 66, c.z + z1, 'slam', 6.5, .72); a.at = 2.0; a.hit = 1; a.yaw = s > 0 ? -Math.PI / 2 : Math.PI / 2; a.aim = { x: c.x, z: c.z + z1 }; S.play('groan', .7, .6); this.mark(1, 0, z1, 3.4, 2.38, () => { S.play('splash', 1, .5); S.play('land', 1, .5); h.shake(1.3); h.kick(.4); this.crack = cl((this.crack || 0) + .04); for (let i = -2; i <= 2; i++) h.fx().add(7, this.w(i * 9, .4, z1), v(0, 13, 0), .14, 1.1, LITE ? 8 : 18, 9); const q = this.me; if (Math.abs(q.z - z1) < 3.5) this.bite({ x: q.x + s, z: q.z }, 1); }); }
  }
  strikes(dt, p) {
    const h = this.h; for (const m of this.marks) { m.t += dt; m.k = cl(m.t / m.T); if (m.follow && m.t < m.follow) { m.x = this.jump.X; m.z = this.jump.Z; } if (m.t >= m.T && !m.done) { m.done = true; m.f?.(); m.end ??= m.kind !== 2; } } this.marks = this.marks.filter(m => !m.end && m.t < m.T + 1.2);
    for (const q of this.pillar || []) { q.t += dt; if (q.t < .7 && (q.n = (q.n || 0) - dt) < 0) { q.n = .03; const W = this.w(q.x + (R1() - .5) * 2, 0, q.z + (R1() - .5) * 2), F = h.fx(); F.add(11, W, v(0, 17 + 6 * R1(), 0), .5, .55, LITE ? 2 : 4, 3); F.add(10, W, v(0, 9, 0), .8, .9, 1, 3); } } if (this.pillar) this.pillar = this.pillar.filter(q => q.t < .8);
    // cars from the night drift right across the glass
    const D = this.ar.trip.dusk; for (const c of this.crossing) { const x0 = c.x; c.t += dt; c.x += c.s * 64 * dt; const car = c.i ? D.car2 : D.car; if (!car) { c.dead = true; continue; } const over = Math.max(0, Math.abs(c.x) - HALF.x), y = over ? -over * .16 + (c.x * c.s < 0 ? over * .30 : 0) : 0, W = this.w(c.x, y, c.z).sub(h.org()); car.visible = true; car.g.position.copy(W); car.g.rotation.set(0, -c.s * Math.PI / 2 + c.s * .42 * Math.sin(cl(c.t / 2.7) * 3.14), 0); c.spin += dt * 30; car.pose(dt, { steer: -c.s * .4, spin: c.spin, brake: 0, lights: 1, build: 1, roll: 0, pitch: 0, shake: .4, s: c.t * 60, slip: .5, boost: 1 }); if ((x0 - p.x) * (c.x - p.x) <= 0 && Math.abs(p.z - c.z) < 2.0 && p.y < 1.3) { this.bite({ x: p.x - c.s, z: p.z }, 1); h.word('Beep beep!', this.w(p.x, 2, p.z)); } if (R1() < dt * 50 && Math.abs(c.x) < HALF.x) h.fx().add(0, this.w(c.x - c.s * 2, .2, c.z), v(-c.s * 6, 2, 0), .3, .7, 1, 3); if (c.x * c.s > 95) { c.dead = true; car.visible = false; } } this.crossing = this.crossing.filter(c => !c.dead);
  }
  // his followers climb over the edge
  raise(n) { for (let i = 0; i < n; i++) { const kind = pick(['dead', 'deadw', 'dead', 'husk']), s = i % 2 ? 1 : -1; this.site.dead.push({ kind, ...looks(kind, R1()), rx: s * (HALF.x - 3 - 3 * R1()), rz: cl(this.me.z + (R1() - .5) * 26, -30, 30), x: 0, y: 0, z: 0, yaw: R1() * 6, r: .5, hp: 1, clip: 'rise', t: 0, fk: 1, vx: 0, vz: 0, rise: 1.7, sp: 1.5 + .5 * R1(), rate: 1, go: R1() < .5 ? 'dead1' : 'dead2', cool: R1(), out: 0, flash: 0 }); } this.h.snd.play('moan1', .6); this.h.snd.play('stone', .5, .7); }
  horde(dt, p) {
    const c = this.ar.c, L = this.site.dead; for (let i = L.length - 1; i > 0; i--) { const z = L[i], dx = p.x - z.rx, dz = p.z - z.rz, d = hyp(dx, dz) || 1; tick(z, dt, z.clip === z.go ? z.sp * 1.2 : 1); z.vx *= Math.exp(-dt * 5); z.vz *= Math.exp(-dt * 5); z.rx += z.vx * dt; z.rz += z.vz * dt; if (z.hp <= 0) { z.out += dt; if (z.out > .32) { this.pix(z.rx, .1, z.rz, 12, .9, [0x8a9a5a, 0x5a6a3a, 0x3a2a44]); L.splice(i, 1); continue; } } else if (z.rise > 0) { if ((z.rise -= dt) <= 0) act(z, z.go, .2); } else if (z.clip === 'grab') { if (!z.bit && z.t > .52) { z.bit = true; if (d < 1.7) this.bite({ x: z.rx, z: z.rz }, 1); } if (z.t > .95) { act(z, z.go, .2); z.cool = 1.5; } } else { z.cool -= dt; z.yaw += wrap(Math.atan2(-dx, -dz) - z.yaw) * ease(4, dt); if (d > 1.1) { z.rx += dx / d * z.sp * dt; z.rz += dz / d * z.sp * dt; } else if (z.cool <= 0) { act(z, 'grab', .1); z.t = 0; z.bit = false; } } z.x = c.x + z.rx; z.y = c.y; z.z = c.z + z.rz; }
  }
  // ---- everybody he has freed comes to watch ----
  crowdIn() { const n = LITE ? 14 : 26; this.fans = Array.from({ length: n }, (_, i) => { const kind = pick(['man', 'woman', 'farmer', 'child', 'girl', 'granny', 'elder']), s = i % 2 ? 1 : -1, back = i % 5 === 0; return { kind, ...looks(kind, (i * .381 + .13) % 1), rx: back ? (R1() * 2 - 1) * 16 : s * (HALF.x - .8), rz: back ? HALF.z - .9 : lerp(-30, 34, i / n), x: 0, y: 0, z: 0, yaw: back ? 0 : s * Math.PI / 2, r: .38, clip: 'cheer', t: R1() * 3, fk: 1, rate: .9 + .3 * R1() }; }); this.h.snd.play('cheer', .8); }
  people(dt, crowd) { if (!this.on) return; const c = this.ar.c; for (const e of this.fans) { e.x = c.x + e.rx; e.y = c.y; e.z = c.z + e.rz; tick(e, dt, e.rate); crowd.draw(e, 9); } for (let i = 1; i < this.site.dead.length; i++) crowd.draw(this.site.dead[i], 9); }

  // ---- what blade and bow ask (the same words as in wilds.js) ----
  wall(p, r) { const c = this.ar.c, x0 = p.x, z0 = p.z, K = this.K; p.x = c.x + cl(p.x - c.x, -HALF.x + r + .3, HALF.x - r - .3); p.z = c.z + cl(p.z - c.z, -HALF.z + r + .3, HALF.z - r - .3); if (this.flat) { p.x = c.x + (p.x - c.x) * .8; p.z = c.z + cl(p.z - c.z, -LANE, LANE); } const dx = p.x - c.x - K.x, dz = p.z - c.z - K.z, d = hyp(dx, dz); if (K.y < 2 && d < 1.5 + r && d > .01) { p.x += dx / d * (1.5 + r - d); p.z += dz / d * (1.5 + r - d); } return p.x !== x0 || p.z !== z0 ? {} : null; }
  aim(p, yaw, far = 60, wide = .5, ka = 26) { let best = null, m = 1e9; const f = (x, y, z, e, r = 0) => { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz) - r; if (d > far || d < .1) return; const a = Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)); if (a > wide) return; const s = a * ka + d; if (s < m) { m = s; best = { x, y, z, d: Math.max(.3, d + (r ? .4 : 0)), e }; } }, B = this.body; f(B.x, B.y + 4.6, B.z, B, 1.2); for (const z of this.site.dead) if (z !== B && z.hp > 0 && !(z.rise > .4)) f(z.x, z.y + 1.1, z.z, z); return best; }
  strike(p, yaw, reach, arc, pow, o = {}) {
    const out = [], fx = -Math.sin(yaw), fz = -Math.cos(yaw), c = this.ar.c, S = this.site, test = (x, z, r) => { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz) || .01; return d < reach + r && (d < r + .5 || Math.acos(cl((dx * fx + dz * fz) / d, -1, 1)) < arc) ? [dx / d, dz / d, d] : null; };
    for (const s of this.shots) { const q = !s.back && test(c.x + s.x, c.z + s.z, 1.5); if (q && s.y < 3.4) { const K = this.K, dx = K.x - s.x, dz = K.z - s.z, d = hyp(dx, dz) || 1; Object.assign(s, { back: true, t: 0, vx: dx / d * 42, vz: dz / d * 42, vy: (3.5 - s.y) / (d / 42) + 4.5 * d / 42 }); this.h.snd.play('clang', .9, 1.1); this.h.snd.play('twang', .5, 1.3); this.h.shake(.35); this.h.kick(.25); out.push({ x: c.x + s.x, y: c.y + s.y - 1.2, z: c.z + s.z }); } }
    { const B = this.body, q = this.K.y < 2.5 && test(B.x, B.z, 1.9); if (q) { S.hurt(B, pow, q[0], q[1], o.push ?? 3); out.push({ x: p.x + q[0] * Math.min(q[2], 1.6), y: p.y, z: p.z + q[1] * Math.min(q[2], 1.6) }); } }
    for (const z of S.dead) if (z !== this.body && z.hp > 0 && !(z.rise > .6)) { const q = test(z.x, z.z, z.r); if (q) { S.hurt(z, pow, q[0], q[1], o.push ?? 3); out.push(z); } } return out;
  }
  shot(a, b, skip) {
    let best = null; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dz * dz || 1; for (const z of this.site.dead) { if (z.hp <= 0 || skip?.has(z)) continue; const X = z.x - a.x, Z = z.z - a.z, t = cl((X * dx + Z * dz) / L), y = a.y + dy * t - z.y, k = z === this.body; if (hyp(X - dx * t, Z - dz * t) < (k ? 2.3 : z.r + .16) && y > -.1 && y < (k ? 8.4 : 2) && (!best || t < best.t)) best = { t, z, s: this.quill ||= { ...this.site, hurt: (...a) => this.hurt(...a, true) }, head: y > (k ? 5.6 : 1.35) }; } return best;
  }
  hurt(z, pow, dx, dz, push, arrow) {
    const h = this.h, K = this.K; if (z !== this.body) { z.hp -= pow; z.vx += dx * push * 1.4; z.vz += dz * push * 1.4; z.flash = 1; if (z.hp <= 0) { act(z, 'spin', .08); z.t = 0; h.add(100, 2); } return; } if (this.cut || this.over || K.mood === 'shift') return;
    const P = this.P, open = (K.mood === 'dizzy' ? 1.1 : K.mood === 'tired' || K.mood === 'hurt' ? .8 : .36) * (this.edge > 0 ? 1.5 : 1) * (1 + .15 * Math.min(3, this.lost)), fresh = lerp(.4, 1, ss(1, 9, this.pt));          // each world gets its time; after a blow of his own he is open; otherwise his coat takes most of it
    if (P.look === 'last') { this.batt = 0; K.hit = 1; return this.end(dx, dz); } this.batt = Math.max(P.to, this.batt - pow * (arrow ? Math.max(.95, open) : open * fresh)); K.hit = 1; K.vx += dx * push * .5; K.vz += dz * push * .5; this.poise += pow; this.pix(K.x - dx * 1.2, 1.6, K.z - dz * 1.2, LITE ? 5 : 9, .8, GOLD); h.snd.play('thud', .5, .7); if (R1() < .3) h.snd.play('snarl', .5, 1.2);
    if (this.poise > 11 && /idle|walk|tired|hurt/.test(K.mood)) { this.poise = 0; this.mood('dizzy'); h.word('Dizzy!', this.w(K.x, 8, K.z)); h.snd.play('groan', .8, 1.3); } else if (pow >= 2 && /idle|walk|tired/.test(K.mood)) this.mood('hurt');
  }
  end(dx = 0, dz = -1) { if (this.over) return; this.over = true; const h = this.h; h.slow(1.6, .18); h.flash(.8); h.shake(1.6); h.kick(1); h.impact?.(2); h.snd.play('crash', 1, .6); h.snd.play('boom', 1, .7); h.word('Swiped!', this.w(this.K.x, 5, this.K.z)); this.mood('beaten'); this.say([]); this.done?.(this); }

  // ---- small helpers ----
  w(x, y, z) { const c = this.ar.c; return v(c.x + x, c.y + y, c.z + z); }
  spark(x, y, z, k, s, V) { this.h.fx().add(k, this.w(x, y, z), V, s, .5, 1, 4); }
  // dust in a ring along the ground, so that nobody disappears behind it
  burst(x, y, z, n, k) { const F = this.h.fx(); n = LITE ? n >> 1 : n; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R1() * .3, s = Math.sin(a), c = Math.cos(a); F.add(i % 3 ? 0 : 6, this.w(x + s * 1.6 * k, y + .15, z + c * 1.6 * k), v(s * 13 * k, 2.2, c * 13 * k), (i % 3 ? .22 : .15) * Math.min(1, k + .2), .6, 1, 1.5); } }
  pix(x, y, z, n, k, cols) { const c = this.ar.c; this.A.saga().wilds.px8?.burst(c.x + x, c.y + y, c.z + z, c.y, cols, n, { size: .16 * k, tall: 1.6 * k, wide: 1.4 * k, up: 5, out: 5, end: .9 }); }
  // everything that lives in the numbers of the old world comes along
  moved(d) { for (const a of this.fight.arrows) { a.p.add(d); } for (const e of this.A.saga().wilds.px8?.L || []) { e.x += d.x; e.y += d.y; e.z += d.z; if (e.floor !== undefined) e.floor += d.y; if (e.f !== undefined) e.f += d.y; } const m = this.ar.trip.met; m && (m.m.length = 0); }
  view(dt, p) {
    const w = this.h.bike.free, K = this.K, A = this.A; if (!w || this.cut) return; if (this.P.look === 'flat') return this.side(1);
    if (this.i >= 0) A.spy = null; if (w.kind !== 'foot') return; if (w.lt < (this.lt0 ?? 0)) this.free = 0; this.lt0 = w.lt; this.free = (this.free ?? 9) + dt; w.lt = Math.min(w.lt, .9); this.lt0 = w.lt;
    const to = Math.atan2(-(K.x - p.x), -(K.z - p.z)), d = hyp(K.x - p.x, K.z - p.z); if (this.free > 1.1 && !this.fight.held && d > 2.5) { w.cy += wrap(to - w.cy) * ease(2.6 * ss(1.1, 2, this.free), dt); w.cp += (lerp(.17, -.03, ss(4, 16, d)) - w.cp) * ease(1.6, dt); }
  }
  // from the side, with a very long lens: the flat picture of the old machines
  side(k, m = 0) {
    const p = this.me, asp = innerWidth / innerHeight, mid = this.mid = lerp(this.mid ?? 0, asp < 1 ? cl(p.z * .8, -8, 8) : 0, .08), high = this.high = Math.max(12.5, asp < 1 ? 24 : 26 / asp), fov = lerp(11, 54, m), dist = high / (2 * Math.tan(fov * Math.PI / 360)), az = lerp(Math.PI / 2, .35, m); this.A.spy = { at: this.w(lerp(0, p.x, m), high * lerp(.36, .16, m), lerp(mid, p.z - 2, m)), off: [Math.sin(az) * dist, dist * lerp(.02, .16, m), Math.cos(az) * dist], fov, exact: true, roll: 0 }; h8(this, k);
  }
  // ---- short films in between ----
  scene(n) { this.cut = { n, t: 0, ...FILMS[n] }; this.fight.held = false; document.body.classList.toggle('cut8', !!FILMS[n].bars); }
  act2(dt) { const C = this.cut, t0 = C.t; C.t += dt; C.step?.(this, C.t, t0, dt); if (C.t >= C.T) { this.cut = null; document.body.classList.remove('cut8'); C.out?.(this); } }

  // ---- drawing ----
  draw(dt) {
    const h = this.h, O = h.org(), c = this.ar.c, K = this.K; if (!this.ar.look || this.ar.look === 'bye') { this.cel.draw(dt, null); this.phone.draw(dt, null); this.pings.update(dt, O, []); return; } K.hit *= Math.exp(-dt * 9);
    const m = { shift: K.t < 1.2 || this.gone ? 'swipe' : 'rage', tired: this.i > 8 ? 'dizzy' : 'idle', wave: 'swipe', horde: 'rage' }[K.mood] || (K.mood === 'idle' && this.i > 6 ? 'rage' : K.mood), last = this.P.look === 'last' && !this.over; this.cel.draw(dt, this.hideKing ? null : { p: v(c.x + K.x, c.y + K.y, c.z + K.z).sub(O), yaw: K.yaw, t: m === 'swipe' && K.mood === 'shift' ? Math.min(K.t, this.gone ? .5 + K.t - (K.st || 0) : .45) : K.t, mood: last ? 'dizzy' : m, hit: K.hit, size: last ? .8 : 1 });
    const L = this.marks.slice(0, 6).map(q => ({ x: q.x, z: q.z, r: q.r, k: q.k, kind: q.kind })); for (const w of this.waves) if (L.length < 8) L.push({ x: 0, z: w.z, r: 1.0, k: 1, kind: 1 }); this.phone.draw(dt, { at: c.clone().sub(O), t: this.t, crack: this.crack || 0, swipe: this.swT < 1 ? this.swT : -1, dir: this.dir || 1, page: this.page ?? 0, marks: L }); this.pings.update(dt, O, this.shots.map(s => ({ x: c.x + s.x, y: c.y + s.y, z: c.z + s.z, n: s.n, spin: s.spin })));
  }
  dom() {
    const s = document.createElement('style'); s.textContent = `#boss{position:absolute;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);display:grid;justify-items:center;gap:5px;opacity:0;transition:opacity .4s;pointer-events:none}#boss.on{opacity:1}#boss b{font:400 17px/1 var(--slab);letter-spacing:.05em;color:var(--paper);text-shadow:0 2px 0 var(--k)}#boss i{position:relative;display:block;width:min(340px,44vw);height:16px;border:3px solid var(--paper);background:rgba(18,6,31,.72);box-shadow:0 0 0 2px var(--k)}#boss i:after{content:"";position:absolute;right:-9px;top:1px;width:5px;height:8px;background:var(--paper);box-shadow:0 0 0 2px var(--k)}#boss canvas{image-rendering:pixelated;max-width:80vw;margin-top:6px}#boss u{position:absolute;inset:2px auto 2px 2px;width:calc((100% - 4px)*var(--k1,1));background:#6fe05a}#boss.mid u{background:#ffc21a}#boss.low u{background:#ff2f4e}.arena #task,.arena #next,.arena #combo,.arena #pos,.arena #mark,.arena #spd,.arena #ask{visibility:hidden}.cut8 #hud{opacity:0}`; document.head.append(s); const e = this.e = document.createElement('div'); e.id = 'boss'; e.innerHTML = '<b></b><i><u></u></i><canvas width="1" height="1"></canvas>'; this.cv = e.lastChild; (document.getElementById('hud') || document.body).append(e);
  }
  hud() { const on = this.on && !this.over && !this.cut && this.i >= 0, k = Math.ceil(this.batt), id = on + ':' + k; document.body.classList.toggle('arena', this.on); if (id === this.id) return; this.id = id; this.e.classList.toggle('on', on); this.e.firstChild.textContent = `King Scroll ${k}%`; this.e.style.setProperty('--k1', (Math.max(0, Math.round(k / 4) * 4) / 100).toFixed(2)); this.e.className = (on ? 'on ' : '') + (k <= 20 ? 'low' : k <= 50 ? 'mid' : ''); }
  // everything is put away
  close() { this.ar.close(); this.A.saga().arena = null; this.A.spy = null; this.cut = null; this.mixed.hide(); this.cel.draw(0, null); this.phone.draw(0, null); this.pings.update(0, this.h.org(), []); this.fans.length = 0; this.site.dead.length = 1; this.fight.quiet = false; this.fight.quick = 0; const w = this.h.bike.free; if (w) w.pace = null; this.fight.hp = 5; this.h.slow(0, 1); this.A.weather.locked = false; this.A.story().h.hud.still = false; this.A.weather.calm(); this.line = null; document.body.classList.remove('arena', 'cut8', 'flat8'); this.e.classList.remove('on'); this.id = ''; const D = this.ar.trip.dusk; if (D.car) D.car.visible = D.car2.visible = false; this.A.rider().big = 1; this.ready = null; this.look4 = false; }
}
const h8 = (b, k) => { b.ar.bits = k; const R = b.A.rider(); R.big = lerp(1, 1.5, k); };
// the films. T: seconds. bars: without the instruments
const FILMS = {
  intro: { T: 9.4, bars: 1, step(b, t, t0) {
    const at = x => t >= x && t0 < x, h = b.h, K = b.K, S = h.snd; if (at(.2)) { K.y = 60; b.crack = 0; } const fall = ss(1.0, 1.7, t); K.y = t < 1.7 ? 60 * (1 - (cl((t - .9) / .8)) ** 2) : 0; b.K.yaw = Math.PI; K.t = t; K.mood = t < 1.7 ? 'leap' : t < 2.6 ? 'rage' : t < 7.6 ? 'idle' : 'rage'; if (t < 1.7) K.t = .7; if (at(1.7)) { S.play('land', 1, .5); S.play('stone', 1, .6); S.play('crash', .7, .6); h.shake(1.8); h.kick(.8); b.crack = .12; b.burst(K.x, 0, K.z, 18, 1.0); h.ring(b.w(K.x, .3, K.z), UP, 34, .8, 1); }
    if (at(2.5)) b.say(['YOU WON A RACE. CUTE. NOBODY WINS AGAINST MY FEED.', 'THIS IS MY PHONE. MY RULES. I SWIPE, AND YOUR WHOLE WORLD IS GONE.']); if (at(7.6)) { S.play('snarl', .9, .6); h.shake(.6); }
    const p = b.me, A = b.A; if (t < 2.3) { const k = ss(0, 2.3, t); A.spy = { at: b.w(0, 3, -8), off: [lerp(17, 9, k), lerp(26, 6, k), lerp(46, 34, k)], fov: 52 }; } else { const k = ss(2.3, 8.6, t), a = lerp(-.62, .1, k); A.spy = { at: b.w(lerp(0, 0, k), lerp(5.4, 1.6, ss(6.6, 9.2, t)), lerp(-20, 6, ss(6.6, 9.2, t))), off: [Math.sin(a) * lerp(15, 11, k), lerp(-2.6, 1.6, ss(6, 9.2, t)), Math.cos(a) * lerp(15, 11, k)], fov: lerp(44, 56, k) }; }
  }, out(b) { b.A.spy = null; b.A.story().hush(); b.mood('idle'); b.K.y = 0; b.K.wait = .8; b.free = 9; const w = b.h.bike.free; w.cy = w.yaw = 0; w.cp = -.03; b.h.slam('Fight!', b.A.saga().h ? document.body.classList.contains('pad') ? gp(5) + ' twice to dash. Jump the waves' : document.body.classList.contains('touch') ? 'Dash twice: through his blows. Jump the waves' : kb('ShiftLeft') + ' twice to dash. Jump the waves' : '', 'hot', 1900); b.h.snd.play('ignite', .9, .7); b.h.kick(.6); b.pt = 0; } },
  // the picture goes flat: the camera runs round to the side while the dots grow
  flatten: { T: 1.5, step(b, t) { const k = ss(0, 1.3, t); if (t < .1) { b.site.dead.length = 1; b.K.y = 0; for (const e of b.fans) e.rx = -Math.abs(e.rx); } const q = b.me; if (q) { const B = b.h.bike, w = cl(q.z, -LANE, LANE); B.p.z += (w - q.z) * .12; b.K.z = lerp(b.K.z, Math.abs(b.K.z - w) < 7 ? w + (w > 0 ? -10 : 10) : cl(b.K.z, -LANE, LANE), .10); } b.me && b.side(cl(Math.floor(k * 9) / 8), 1 - k); const c = b.ar.c, B = b.h.bike; B.p.x = lerp(B.p.x, c.x, .12); b.K.x *= .9; }, out(b) { b.h.slam('8 bit', 'Left and right', '', 1300); } },
  // and out of it again
  melt: { T: 2.1, step(b, t) { const k = ss(.1, 1.9, t); b.side(cl(1 - Math.floor(k * 12) / 12 - (k > .95 ? 1 : 0)), k); }, out(b) { h8(b, 0); b.A.spy = null; b.free = 9; const w = b.h.bike.free; w.cy = w.yaw = Math.atan2(-(b.K.x - b.me.x), -(b.K.z - b.me.z)); w.cp = -.04; b.h.slam('Now!', 'One last blow', 'hot', 1600); } },
};
