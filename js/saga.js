// The story on foot: brings together the living places (wilds.js), their people (folk.js), the fighting (fight.js), the talking
// (talk.js) and the errands (quests.js), so that main.js only needs one line for all of it.
import { rest } from './calm.js';
import { Bathers } from './bathers.js';
import * as T from '../vendor/three.module.min.js';
import { LITE } from './shared.js';
import { Crowd, tick } from './folk.js';
import { Wilds } from './wilds.js';
import { Fight } from './fight.js';
import { Walk } from './trip.js';
import { height, castleAt } from './terrain.js';
import { Places } from './places.js';
import { castlePush } from './castlemap.js';
import { Talk } from './talk.js';
import { Town } from './town.js';
import { Quests } from './quests.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), nap = rest, $ = id => document.getElementById(id), R1 = Math.random, pick = L => L[R1() * L.length | 0], cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), NIL = v();
const GIANT = { ring: 'It opened once', hand: 'Still waiting to be held', dish: 'It listened to the stars', spine: 'Something walked here', drill: 'It dug until it slept', walker: 'It knelt and never rose', mast: 'Wind all the way up', pods: 'They never woke', skull: 'Nobody remembers its name', block: 'It held back a sea', skeleton: 'It came from the ocean' };
export class Saga {
  // h: bike, store, snd, fx(), cam(), org(), rider(), seed(), trip(), shake(k), kick(k), word(text, p), add(points, style, label), slam(...), note(...), flash(k), soft() (aiming help), dust(p), playing()
  constructor(near, h) {
    this.h = h; this.near = near; this.ready = false; this.hud = new Vitals(); const F = (k, p, u, s, l, n, sp) => h.fx()?.add(k, p, u, s, l, n, sp), S = h.snd;
    const calls = {
      hit: (p, u, dead, pow) => { this.wilds.px8.burst(p.x, p.y - .3, p.z, p.y - 1.3, [0xffffff, 0xffe838, 0xff9a1a], 4 + 2 * pow, { size: .07, tall: .5, wide: .5, vx: u.x * .5, vz: u.z * .5, up: 5, out: 5, end: .25 }); },
      felled: (z, p, run) => { const n = this.fight.fell = (this.fellT > 0 ? this.fight.fell : 0) + 1; this.fellT = 2.6; h.add(run ? 150 : 100, 3, n > 1 && n % 5 === 0 ? `${n} in a row` : run && n === 1 ? 'Out of the way' : null); if (run) { S.play('thud', .8, .8); if (n % 3 === 1) h.word(pick(['Bonk!', 'Whack!', 'Bash!']), p); } if (this.lastSnarl !== this.fight.t) S.play('moan2', .35, 1.15); },
      gone: z => { const t = performance.now(); if (t - (this.brk || 0) > 70) { this.brk = t; S.play('stone', z.kind === 'brute' ? .55 : .26, z.kind === 'brute' ? .9 : 1.5 + .4 * R1()); } },
      root: (p, broken, left, all, s) => { F(0, p, v(0, 4, 0), .13, 1, broken ? 16 : 5, 7); F(8, p, v(0, 3, 0), .13, 1.6, broken ? 34 : 7, 8); if (!broken) { h.shake(.16); return; } F(10, p, v(0, 1.4, 0), 1.2, 1.3, 8, 5); F(6, p, v(0, 4, 0), .2, .7, 12, 11); S.play('tree', .7, .7); S.play('crash', .35, .7); S.play('magic', .8, .8 + .12 * (all - left)); S.play('chime', .6, .75 + .15 * (all - left)); S.play('whoosh', .8, .6); h.flash(.28); h.kick(.8); h.shake(.9); this.wilds.px8.burst(p.x, p.y - .8, p.z, p.y - 1.1, [0x1fe05a, 0x7a30e0, 0xe0208a, 0x20c0f0, 0x120620, 0xf2ead0], LITE ? 90 : 220, { size: .16, tall: 4.6, wide: 2.4, up: 9, out: 8, end: 1.6 }); h.add(1000, 14, 'Tear closed'); if (left) h.slam('Tear closed', `${s.gone > 1 ? `Its ${s.gone} blockheads fall apart. ` : ''}${left === 1 ? 'One left' : `${left} left`}`, 'hot', 2300); },
      freed: s => { this.quests?.freed(s); this.h.story?.()?.freed(s.c); S.play('chime', .8); S.play('cheer', .8, 1, 1.4); S.play('magic', .7); h.flash(.35); h.add(8000, 40, 'Village freed'); h.slam(s.c.name + ' is free', 'Its people are coming back', 'hot', 3400); const c = s.c; for (let i = 0; i < 26; i++) { const a = R1() * 6.28, d = R1() * c.R * .7; F(8, v(c.x + Math.sin(a) * d, c.y + 1 + R1() * 5, c.z + Math.cos(a) * d), v(0, 2, 0), .13, 2.6, 3, 4); } },
      bitten: (z, n) => this.fight.bitten(z, n), moan: (z, d) => { S.play(pick(['moan1', 'moan2', 'moan3']), cl(.55 * (1 - d / 46)), z.kind === 'brute' ? .72 : .85 + .3 * R1()); }, back: m => { F(6, v(m.x, m.y + 1, m.z), v(0, 1.5, 0), .12, .5, 4, 4); },
      talking: () => this.talk?.who || null, saying: () => !!this.talk?.typing,
    };
    this.talk = new Talk(h); this.wilds = new Wilds(near, Object.assign(Object.create(h), calls));
    this.fight = new Fight(near, Object.assign(Object.create(h), { wilds: () => this.arena?.on ? this.arena : this.wilds.crowd ? this.wilds : null, red: () => this.hud.red(), second: () => { if (this.arena?.on) return this.arena.second(); h.slam('Second wind', 'The blockheads are thrown back', 'hot', 1700); S.play('chime', .5, .7); S.play('whoosh', .8, .7); F(10, v(h.bike.p.x, h.bike.p.y, h.bike.p.z), v(0, 1, 0), .9, .9, 10, 12); }, dirt: p => F(0, p, v(0, 1.4, 0), .05, .5, 5, 2), hack: (p, yaw, r, all) => this.town?.hack(p, yaw, r, all), pop: (p, y, k, cols) => this.wilds.px8?.burst(p.x, y + .1, p.z, y, cols || [0x8a7a62, 0x5c5044, 0xb8a888, 0x3a3430], (LITE ? 12 : 26) * k, { size: .075 + .02 * k, tall: .5, wide: 1.2 * k, up: 4 + 1.6 * k, out: 3 + 2 * k, end: .7 }), fire: p => { F(11, p, v(0, 3, 0), .16, .45, 7, 8); F(11, p, v(0, 1.2, 0), .46, .34, 4, 5); F(10, p, v(0, 1.4, 0), .5, .8, 4, 3); } }));
    this.quests = new Quests(h, this); this.town = new Town(h, this.wilds);
    // what he cannot walk through
    Walk.walls = (p, r, tall) => { if (this.arena?.on) return this.arena.wall(p, r); let hit = this.wilds.crowd ? this.wilds.push(p, r, tall) : null; const c = castleAt(p.x, p.z); if (c) hit = castlePush(c, p, r, tall) || hit; return this.solid?.(p, r, tall) || hit; };
  }
  // made quietly while the hill is being ridden
  async open(moves, ready) {
    if (this.opening) return this.opening; return this.opening = (async () => {
      const c = this.crowd = new Crowd(this.near, moves), W = this.wilds, drawn = W.paint(4, () => nap(LITE ? 24 : 12)); for (const _ of c.parts()) await nap(LITE ? 40 : 24); await drawn;
      try { W.places = new Places(this.near); } catch (e) { console.warn('places', e); } try { W.blight = new (await import('./blight.js')).Blight(this.near); } catch (e) { console.warn('blight', e); }
      try { const R = new (await import('./relics.js')).Relics(this.near); for (const _ of R.parts()) await nap(LITE ? 24 : 6); W.old = R; } catch (e) { console.warn('relics', e); }
      for (const o of [c.sheet.card, W.roots[0], W.things[0]]) { const s = o.visible; o.visible = true; await ready(o, this.near); o.visible = s; } W.crowd = c; this.ready = true;
    })();
  }
  // how much of the way from a to b is free of house and castle walls (0..1): so that the camera never stands inside one. Thin posts do not count
  sight(a, b) { if (this.arena?.on) return 1;
    const L = a.distanceTo(b), n = Math.min(18, Math.ceil(L / .24)), p = this.pr ||= v(), c = castleAt(a.x, a.z), W = this.wilds.crowd ? this.wilds : null; for (let i = 1; i <= n; i++) { p.lerpVectors(a, b, i / n); p.y -= .34; const x = p.x, z = p.z, h = W?.push(p, .24, .54); p.y += .34; if (h && h.nest === undefined && !(h.r && h.r < .7) && !(!h.r && h.w < .9 && h.d < .9)) return (i - 1) / n; p.x = x; p.z = z; if (c && castlePush(c, p, .1, .2)) return (i - 1) / n; } return 1;
  }
  // the blade can be drawn as soon as he has feet
  async arm(ready) { for (const o of this.fight.parts()) { const s = o.visible, n = o.count; o.visible = true; if (o.isInstancedMesh) o.count = 1; await ready(o, this.near); o.visible = s; if (o.isInstancedMesh) o.count = n; } }
  // ---- keys (a controller and the touch buttons speak the same words) ----
  get busy() { return !!this.talk?.open; }
  press(c) {
    if (this.talk?.open) return this.talk.press(c); const f = this.fight; if (!f.on) return false;
    if (c === 'KeyF') return !!this.quests?.touch(); if (c === 'KeyJ') return f.press('light'); if (c === 'KeyK') return f.press('heavy'); if (c === 'KeyI') return f.press('duck'); if (c === 'KeyL') return f.hold(true); return false;
  }
  release(c) { if (c === 'KeyL') this.fight.hold(false); }
  // true: the jump button has been used for talking
  pad(b, raw = b) {        // b: the buttons as the player has put them, raw: as they stand on the controller, for answers and lists
    const W = this.was ||= {}, down = (i, k = .5) => { const on = b(i) > k, r = on && !W[i]; W[i] = on; return r; }, A = down(0), B = down(1), X = down(2), Y = down(3), up = down(12), dn = down(13), T0 = b(6) > .3 || b(7) > .3; if (this.talk?.open) { const w = this.wasRaw ||= {}, dr = i => { const on = raw(i) > .5, r = on && !w[i]; w[i] = on; return r; }, a = dr(0), z = dr(1), u = dr(12), v = dr(13); if (this.fresh) { this.fresh = false; this.ate = true; return true; } if (a) this.talk.press('Enter'); if (z) this.talk.press('Escape'); if (u) this.talk.press('ArrowUp'); if (v) this.talk.press('ArrowDown'); this.ate = true; return true; } this.fresh = true;
    if (this.ate) { if (b(0) > .5) return true; this.ate = false; } if (!this.fight.on) { W.t = T0; return false; } if (A && this.quests?.touch()) { this.ate = true; return true; } if (B) this.fight.press('duck'); if (X) this.fight.press('light'); if (Y) this.fight.press('heavy'); if (T0 !== !!W.t) { W.t = T0; this.fight.hold(T0); } return false;
  }
  before(dt) {
    this.arena?.before(dt); this.town.pace(dt); this.fight.step(dt); this.fellT = Math.max(0, (this.fellT || 0) - dt); const w = this.h.bike.free, m = this.talk.open && this.talk.who; if (m && w?.kind === 'foot') { const p = this.h.bike.p, yaw = Math.atan2(-(m.x - p.x), -(m.z - p.z)), e = 1 - Math.exp(-dt * 4.5), wr = a => Math.atan2(Math.sin(a), Math.cos(a)); w.cy += wr(yaw + .40 - w.cy) * e; w.cp += (-.05 - w.cp) * e; w.lt = 0; const V = this.face ||= { x: 0, z: 0, yaw: 0, sp: 0, k: 10 }; V.yaw = yaw; w.mv = V; }
  }
  update(dt, org, cam, dir, on, home) {
    if (this.ready) { this.wilds.update(dt, org, cam, dir, on, home); this.arrive(dt); (this.bathers ||= new Bathers(this.h)).update(dt, this.crowd, on); this.h.story?.()?.people(dt, this.crowd, this.wilds); if (this.demo) for (const e of this.demo) { tick(e, dt); this.crowd.draw(e, e.d ?? 5); } this.crowd.end(); }
    this.quests.update(dt); { const G0 = this.quests.goal(), g = !!G0 && !G0.spot, f = this.danger && this.fight.on; if (g !== this.gl) { this.gl = g; document.body.classList.toggle('errand', g); } if (f !== this.fg) { this.fg = f; document.body.classList.toggle('fight', f); } } this.talk.update(dt); if (this.talk.open !== this.tk) { this.tk = this.talk.open; document.body.classList.toggle('talking', this.tk); } this.hud.show(this, dt);
  }
  // after the body has its pose
  after(dt, org) { this.fight.draw(dt, org); }
  // a title when he comes to a place
  arrive() { this.passBy(); const s = this.wilds.here, c = s?.c, seen = this.seen ||= {}, now = performance.now(); if (!c || !this.h.playing() || now - (seen[c.id] ?? -1e9) < 9e4) { if (c) seen[c.id] = now; return; } seen[c.id] = now; const k = c.kind === 'grey' ? c.st.life > .5 ? 'home' : 'grey' : c.kind === 'ruin' ? 'old' : c.st.clean ? 'home' : 'haunt'; this.h.place(k, c.name, { home: 'Welcome to', haunt: 'Eaten by the bit rot', old: 'The world before', grey: 'Without colour' }[k]); }
  // the name of a giant, the first time he comes to one of its kind
  passBy() { const g = this.wilds.giant; if (!g || g === this.lastG || !this.h.playing()) return; this.lastG = g; const seen = this.seenG ||= {}, now = performance.now(); if (now - (seen[g.kind] ?? -1e9) < 24e4) return; seen[g.kind] = now; this.h.place('old', g.name, GIANT[g.kind]); }
  // is anybody dangerous about?
  get danger() { if (this.arena?.on) return !this.arena.cut; const s = this.wilds.here; return !!s && !s.c.st.clean && s.c.kind !== 'grey'; }
}

// ---- hearts, how much is left to do here, and the point he aims at ----
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
class Vitals {
  constructor() { this.e = $('vit'); this.cv = $('hearts'); this.x = this.cv?.getContext('2d'); this.last = ''; this.k = 0; }
  red() { const e = $('hurt'); if (!e) return; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  show(s, dt) {
    if (!this.e) return; const f = s.fight, on = f.on && !s.talk?.open && s.h.playing() && (s.danger || f.hp < 5 || f.near?.(0)); if (on !== this.on) { this.on = on; this.e.classList.toggle('on', on); } const aim = f.on && f.aimK > .5 && f.held && s.h.playing(); if (aim !== this.aim) { this.aim = aim; $('cross').classList.toggle('on', aim); } if (aim) { const L = !!f.lock; if (L !== this.lk) { this.lk = L; $('cross').classList.toggle('lock', L); } $('cross').style.setProperty('--d', (1 - f.drawn).toFixed(2)); $('cross').style.setProperty('--h', f.heat.toFixed(2)); }
    const foot = f.on; if (foot !== this.foot) { this.foot = foot; document.body.classList.toggle('onfeet', foot); $('tboost').textContent = foot ? 'Dash' : 'Nitro'; $('tjump').textContent = foot ? 'Jump' : 'Pop'; } if (!on) return; const n = Math.round(f.hp * 4) / 4, site = s.wilds.here, t = s.danger && site ? site.c.st.nests.filter(q => q > 0).length : 0, key = n + ':' + t + ':' + (site?.c.id || ''); if (key === this.last) return; this.last = key;
    const X = this.x, S = 1; X.clearRect(0, 0, 45, 7); for (let i = 0; i < 5; i++) { const q = cl(n - i); HEART.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') { X.fillStyle = x / 7 < q ? y === 1 && x === 1 ? '#fff' : y > 3 ? '#c4102e' : '#ff2f4e' : 'rgba(18,6,31,.62)'; X.fillRect(i * 9 + x, y + .5 | 0, S, S); } })); } $('vitt').textContent = s.danger && site ? t ? `${site.c.name}: ${t === 1 ? 'close the last tear' : `close ${t} tears`}` : `${site.c.name}: it is over` : '';
  }
}
