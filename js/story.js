// Story mode. It starts with the opening film and then with next to nothing: the hill, the bike and him. Everything else is earned from the people
// of his dream, one errand after the other. The endless mode knows nothing of all this: there "can" always says yes.
import { kb, gp } from './keys.js';
import { rest } from './calm.js';
import * as T from '../vendor/three.module.min.js';
import { height, surf, seaAt, jumpsNear, roadAt, towerAt, houseAt, HOUSE, summitX, world, sandAt, cityMask, peakAt, wildsNear } from './terrain.js';
import { Camps, Ideas } from './camp.js';
import { looks, act, tick } from './folk.js';
import { Rally } from './goons.js';
import { Race } from './race.js';
import { WHO, STEPS, SAY, CHAT } from './missions.js';
import { Opening } from './opening.js';
import { LITE } from './shared.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), hyp = Math.hypot, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), nap = ms => new Promise(ok => setTimeout(ok, ms)), near = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const VOICE = 'A voice from above', JUMPS = 3, AIR = 2.2, FLY = 5, TANK = .7;
// what is still locked, and what to tell him when he tries it
const LOCKED = { wings: ['No wings yet', 'Somebody by the fire can sew'], boat: ['No boat yet', 'That is a dream for later'], buggy: ['No buggy yet', 'That is a dream for later'], time: ['Time runs by itself', 'You cannot turn it yet'], gates: ['No portals yet', 'That is a dream for later'], green: ['Not yet', 'The green world is still asleep'], jet: ['', ''] };
const LATE = ['No', 'One', 'Two', 'Three'], IDEAS = 8, HOURS = 7, BUMPS = 3, LAST = 17;
// what stands where in a camp, seen from its middle: right, ahead of it, how thick. The bike and the walker go round these
const POST = { all: [[-3.4, 1, .5]], hill: [[3.75, .2, 1.3], [-1.1, 4.65, 1.6], [1.1, 4.65, 1.6], [0, 6, 1.6]], shore: [[4, .2, 1.2], [4, 1.8, 1.2], [4, -1.65, 1.0]], dune: [[-2.63, 3, .3], [2.63, 3, .3], [-2.63, 6.56, .3], [2.63, 6.56, .3], [-1.4, 4.9, 1.0], [0, 5, 1.0], [1.4, 4.9, 1.0]], clock: [[-2, 5, 1.9], [0, 5, 1.9], [2, 5, 1.9]], star: [[4, 1, 1.2], [-1, 4, .95], [1, 4, .95]], race: [[-5, 0, 1.1], [5, 0, 1.1]] };

// open water that is flat for 45 metres on all sides
const calm = (x, z) => { if (seaAt(x, z) < .97) return false; const y = surf(x, z); for (const [a, b] of [[45, 0], [-45, 0], [0, 45], [0, -45], [0, 22], [0, -22]]) if (Math.abs(surf(x + a, z + b) - y) > 3 || seaAt(x + a, z + b) < .9) return false; return true; };
export class Story {
  // h: what main.js lends it: bike, trip(), saga(), ground(), store, snd, hud, fx(), startAt, begin, rebuild, playing(), zen(), add
  constructor(near, h) { this.near = near; this.h = h; this.on = false; this.t = 0; this.cT = this.gT = this.no = 0; this.mark = null; this.things = []; this.lost = {}; this.own = this.read(); }
  read() { const o = this.h.store.get('story', null); return o && typeof o === 'object' ? { step: 0, n: 0, has: {}, ...o } : { step: 0, n: 0, has: {} }; }
  keep() { this.h.store.set('story', this.own); }
  get begun() { return this.own.step > 0; }
  get where() { return STEPS[this.own.step]?.title || 'Ride on'; }
  can(k) { return !this.on || !!this.own.has[k]; }
  // says no, and why, but not ten times in a row
  no_(k) { if (this.can(k)) return false; if (this.t - (this.saidNo ?? -9) > 2.5) { this.saidNo = this.t; this.h.hud.note(...LOCKED[k]); this.h.snd.play('tick', .4, .7); } return true; }
  key() { const c = document.body.classList; return c.contains('pad') ? 'press ' + gp(4) : c.contains('touch') ? 'tap Eject' : 'press ' + kb('KeyE'); }

  // ---- beginning and leaving ----
  // everything the story needs, made quietly beforehand
  async make(ready) {
    if (this.making) return this.making; return this.making = (async () => { this.film = new Opening(window.aero, this.near, await import('./terrain.js')); const C = new Camps(this.near); for (const _ of C.parts()) await rest(LITE ? 30 : 8); this.ideas = new Ideas(this.near); this.rally = new Rally(this.near, { house: (x, z) => this.house(x, z), snd: this.h.snd }); this.king = new Race(this.near);
      const warm = async m => { if (!ready) return; const s = m.visible, n = m.count; m.visible = true; if (m.isInstancedMesh) m.count = 1; await ready(m, this.near); m.visible = s; if (m.isInstancedMesh) m.count = n; }; for (const k in C.groups) await warm(C.groups[k][0].m); await warm(this.ideas.mesh); this.ideas.mesh.count = 0; await warm(this.rally.rings.m[0].m); this.rally.hide(); this.camps = C; })();
  }
  async play(fresh = false) {
    if (this.busy) return; this.busy = true; try { await this.make(this.h.ready); } finally { this.busy = false; } const h = this.h; if (h.playing()) return;
    if (fresh) this.own = { step: 0, n: 0, has: {} }; const O = this.own; if (O.seed === undefined) O.seed = world.seed; else if (O.seed !== world.seed) h.rebuild(O.seed);
    this.on = true; this.starting = true; h.begin(); this.starting = false; document.body.classList.add('story'); this.locks(); this.man = null; this.mark = null; this.gT = this.saveT = 0; this.airT = 0;
    if (!O.step) { await this.film.play(); if (this.on && !O.step) this.go(1); return; }
    if (O.at) h.startAt(O.at[0], O.at[1]); else h.startAt(summitX(60), 60); h.hud.slam('Welcome back', 'You are still asleep', 'hot', 1700); if (O.step === 5 && O.ck !== 'race') this.go(5); else this.site(); this.scatter();
  }
  leave() { if (!this.on) return; if (this.h.bike.p && this.own.step) this.spot(); this.keep(); this.on = false; this.man = null; this.calm(); this.things = []; this.ideas?.update(0, this.h.org(), []); if (this.film?.on) { this.film.close(); window.aero.rider().wear(1); this.h.bike.free = this.h.bike.suit = null; } if (this.film?.talk.open) this.hush(); this.camps?.update(0, this.h.org(), null, []); this.h.bike.tank = 1; document.body.classList.remove('story', 'lkwings', 'lktime', 'lkgates', 'lkgreen'); }
  locks() { for (const k of ['wings', 'time', 'gates', 'green']) document.body.classList.toggle('lk' + k, !this.can(k)); this.h.bike.tank = !this.on ? 1 : this.own.has.long2 ? 2.4 : this.own.has.long ? 1.4 : TANK; }
  spot() { const b = this.h.bike, p = b.p; if (b.grounded && !b.crashed && seaAt(p.x, p.z) < .01 && this.h.trip().where === 'earth') this.own.at = [Math.round(p.x), Math.round(p.z)]; }
  // on to the next mission. Where it waits is chosen now, from where he is
  go(step) {
    const O = this.own, S = STEPS[step], b = this.h.bike, p = b.p, V = b.vel, s = hyp(V.x, V.z) || 1; O.step = step; O.n = 0; O.pts = null; this.gT = 0; this.mark = null; this.calm(); this.things = [];
    const ahead = d => [p.x + (s > 8 && V.z < 0 ? V.x / s * d * .5 : 0), p.z - d]; if (step === 1) { const [x, z] = this.film.at || [summitX(92), 92]; this.camp(x, z - 330); } else if (S?.at === 'shore' && step === 6) this.shore(p.x, p.z); else if (S?.at === 'dune' && step === 8) this.desert(p.x, p.z); else if (step === 10) this.camp(...ahead(760), q => sandAt(q[0], q[1]) > .6); else if (step === 5 || step === 11 || step === 13 || step === 16) this.camp(...ahead(step === 16 ? 1200 : 850));
    if (S?.at) O.ck = S.at; if (step === 7) this.sea(); if (step === 12) this.air(); this.site(); this.keep();
  }

  // ---- where they are ----
  // an open, even piece of grass from here on down the hill: no road, no ramp in front of it, no house and no water
  open(x, z) { if (cityMask(x, z) > .02 || peakAt(x, z).h > 90) return false; for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) if (seaAt(x + a, z + b) > .01 || roadAt(x + a, z + b) > .05 || towerAt(x + 3 * a, z + 3 * b)) return false; for (const J of jumpsNear(x, z, 260)) { const dx = x - J.x, dz = z - J.z, u = dx * J.s - dz * J.c; if (Math.abs(dx * J.c + dz * J.s) < J.W + J.H * 1.1 + 12 && u > -J.L - 50 && u < J.B + 80) return false; } for (const a of [-13, 0, 13]) for (const b of [-13, 0, 13]) if (this.house(x + a, z + b)) return false; return Math.abs(height(x + 7, z) - height(x - 7, z)) < 3.4 && Math.abs(height(x, z + 7) - height(x, z - 7) - 2.7) < 4; }
  house(x, z) { const i = Math.round(x / HOUSE - .5), j = Math.round(z / HOUSE - .5); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const q = houseAt(i + a, j + b); if (q && Math.abs(q.x - x) < q.w / 2 + 4 && Math.abs(q.z - z) < q.d / 2 + 4) return q; } for (const q of this.h.blocks()) if (Math.abs(q.x - x) < q.w / 2 + 8 && Math.abs(q.z - z) < q.d / 2 + 8) return q; return null; }
  // a dry, open spot for a camp near x0, z0: first the wish (good), then any
  camp(x0, z0, good = null) { const O = this.own; O.yaw = Math.PI; const ok = (x, z) => this.open(x, z), w = (ok(x0, z0) && (!good || good([x0, z0])) ? [x0, z0] : null) || good && this.seek(x0, z0, 2600, 34, (x, z) => good([x, z]) && ok(x, z)) || this.seek(x0, z0, 6000, 34, ok); O.camp = (w || [x0, z0]).map(Math.round); return !!w; }
  // the nearest spot, in wider and wider circles and first of all down the hill, where test says yes
  seek(x, z, far, step, test) { for (let r = step; r < far; r += step) { const n = Math.max(8, Math.ceil(r * 5.2 / (step * 1.6))); for (let i = 0; i < n; i++) { const a = (i & 1 ? 1 : -1) * Math.ceil(i / 2) / n * 5.2, X = x + Math.sin(a) * r, Z = z - Math.cos(a) * r; if (test(X, Z)) return [X, Z]; } } return null; }
  // the nearest beach: dry, fairly flat ground with open water right in front of it
  shore(x, z) {
    const O = this.own, wet = (X, Z) => seaAt(X, Z) > .9, big = (X, Z) => wet(X, Z) && [[260, 0], [-260, 0], [0, 260], [0, -260], [180, 180], [-180, 180]].filter(([a, b]) => wet(X + a, Z + b)).length > 4 && [[0, 0], [130, 0], [-130, 0], [0, 130], [0, -130], [130, 130], [-130, 130], [130, -130], [-130, -130], [260, 0], [-260, 0], [0, 260], [0, -260]].filter(([a, b]) => calm(X + a, Z + b)).length > 7, w = this.seek(x, z, 15000, 260, big); if (!w) return this.camp(x, z - 900);
    let best = null; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a); let was = true; for (let r = 40; r < 1500; r += 20) { const X = w[0] + dx * r, Z = w[1] + dz * r; if (seaAt(X, Z) > .02) { was = true; continue; } if (!was) break; was = false; const cx = X + dx * 5, cz = Z + dz * 5, tilt = Math.abs(height(cx + 5, cz) - height(cx - 5, cz)) + Math.abs(height(cx, cz + 5) - height(cx, cz - 5)), k = tilt * 60 + r * .1 + hyp(cx - x, cz - z) * .05 + (towerAt(cx, cz) || this.house(cx, cz) || roadAt(cx, cz) > .05 ? 900 : 0) + (seaAt(cx - dx * 14, cz - dz * 14) > .5 ? 0 : 300); if (!best || k < best.k) best = { k, x: cx, z: cz, yaw: Math.atan2(-dx, -dz) }; break; } }
    if (!best) return this.camp(x, z - 900); O.camp = [Math.round(best.x * 10) / 10, Math.round(best.z * 10) / 10]; O.yaw = best.yaw; return true;
  }
  desert(x, z) { const w = this.seek(x, z, 16000, 400, (X, Z) => sandAt(X, Z) > .92 && seaAt(X, Z) < .01 && sandAt(X, Z - 1500) > .8 && this.open(X, Z)) || [x, z - 900]; return this.camp(w[0], w[1], q => sandAt(q[0], q[1]) > .85); }
  // eight ideas over the water, in one big bow that leads out and back
  sea() {
    const O = this.own, [x, z] = O.camp, a = O.yaw, L = [];           // from the shore outwards, first straight ahead; only where the water lies flat for a good way around, not on its steps
    for (let r = 120; r < 1500 && L.length < IDEAS; r += 46) for (let k = 0, n = Math.max(6, Math.round(r * 3.6 / 95)); k < n && L.length < IDEAS; k++) { const f = a + (k & 1 ? 1 : -1) * Math.ceil(k / 2) / n * 6.283, X = x + Math.sin(f) * r, Z = z + Math.cos(f) * r; if (calm(X, Z) && !L.some(m => hyp(m[0] - X, m[2] - Z) < 90)) L.push([X, surf(X, Z) + 2.1, Z]); }
    for (let i = L.length; i < IDEAS; i++) { const X = x + (i - 3.5) * 60, Z = z - 120 - (i & 1) * 90; L.push([X, surf(X, Z) + 2.1, Z]); } for (const q of L) for (let i = 0; i < 3; i++) q[i] = Math.round(q[i]);
    O.pts = L; O.n = 0; this.scatter();
  }
  // seven hours in the air, each a good way behind another ramp down the hill
  air() {
    const O = this.own, L = []; let [x, z] = O.camp; z -= 60; for (let i = 0; i < HOURS; i++) { const J = this.ramp(x, z, 9, 120) || this.ramp(x, z, 0, 120); if (!J) { const X = x, Z = z - 380; L.push([X, height(X, Z) + 16, Z].map(Math.round)); z = Z; continue; } const g = 95 + J.H * 3.2, X = J.x + J.s * g, Z = J.z - J.c * g; L.push([X, Math.max(height(J.x, J.z) + 8 + J.H * .25, height(X, Z) + 12), Z].map(Math.round)); x = X; z = Z - 60; } O.pts = L; O.n = 0; this.scatter();
  }
  scatter() { const L = this.own.pts; this.things = (L || []).map(q => q && { x: q[0], y: q[1], z: q[2], got: 0, i: 0 }).map((q, i) => q && { ...q, i }).filter(Boolean); }
  // puts the camp and the one who waits there into the world
  site() {
    const O = this.own, S = STEPS[O.step]; if (S?.at && !(O.camp?.length === 2 && O.camp.every(Number.isFinite))) { const p = this.h.bike.p; this.camp(p.x, p.z - 700); }          /* a saved game without its camp: there is always somewhere to go */ const c = O.camp; this.list = null; this.man = null; this.fire = null; if (!c || !S?.at && O.step !== 15) return; const [x, z] = c, k = O.ck || 'hill', yaw = O.yaw ?? Math.PI, y = height(x, z); if (O.step === 15) return; this.list = [{ x, y, z, yaw, k }]; if (k === 'hill') { const f = this.spotAt(3.75, .2); this.fire = v(f[0], y, f[1]); }
    const W = WHO[S.who]; if (!W) return; const L = looks(W.kind, W.r), [px, pz] = this.spotAt(1.2, k === 'race' ? -3.6 : -1.7); this.man = { kind: W.kind, ...L, id: S.who, name: W.name, x: px, z: pz, hx: px, hz: pz, y: height(px, pz), yaw: Math.PI, base: 'idle', clip: 'idle', t: 0, r: .4, fk: 1, fade: 0, flash: 0, st: 0, pop: 1 };
  }
  // a point of the camp in the world: right, ahead
  spotAt(a, b) { const [x, z] = this.own.camp, q = this.own.yaw ?? Math.PI, c = Math.cos(q), s = Math.sin(q); return [x + c * a + s * b, z + c * b - s * a]; }
  // no trees in the middle of the camp
  weed(r = 12) { const G = this.h.ground(), [x, z] = this.own.camp; for (const q of [...G.near]) if (!q.house && hyp(q.x - x, q.z - z) < r) G.smash(q); }

  // the best ramp from here on down the hill: near, high, and first of all straight ahead. Nothing under water, nothing lower than min
  ramp(x, z, min = 0, from = 70) {
    for (const side of [[0], [-760, 760], [-1500, 1500]]) for (let i = 0; i < 8; i++) { let best = null, k0 = 1e9; for (const a of side) for (const J of jumpsNear(x + a, z - 340 - i * 400, 420)) { const dz = z - J.z, dx = Math.abs(J.x - x); if (dz < from || J.H < min || dx > 260 + dz * 1.5 || seaAt(J.x, J.z) > .05) continue; const k = dz + dx * 1.6 - 6 * J.H; if (k < k0) { k0 = k; best = J; } } if (best) return best; } return null;
  }

  // ---- what there is to do ----
  // where to. There is always one place, in every world of the story
  goal() {
    const O = this.own, p = this.h.bike.p, T1 = this.h.trip(), w = T1.where; if (!this.on) return null; const S = STEPS[O.step], m = this.man, to = (x, z, y, name, id) => ({ x, z, y, name, id, kind: 'errand' });
    if (this.film?.on && this.film.k !== 'ride') { const P = T1.park; return this.film.k === 'walk' && P ? to(P.at.x, P.at.z, P.at.y, 'Your bike', 'bike') : null; }          // he may well walk off the wrong way
    if (w === 'bliss') return O.step === 15 ? this.village(p) : null; if (w !== 'earth' || !S) return null; const R = this.rally, K = this.king;
    if (R?.on && R.state !== 'done') { if (R.o.flee) { const e = R.g[0]; return to(e.x, e.z, e.y, 'Popup', 'thief'); } const q = R.next; return q && to(q.x, q.z, q.y + 6, q.last ? 'Finish' : `Ring ${R.i}`, 'ring' + R.i); } if (K?.active && K.next && (K.state === 'race' || K.state === 'count')) return to(K.next.x, K.next.z, K.next.y, K.index === K.path.length - 1 ? 'The lock screen' : `Gate ${K.index}`, 'king' + K.index);
    if (this.things.length && (O.step === 7 || O.step === 12)) { let best = null, k0 = 1e9; for (const q of this.things) { if (q.got) continue; const k = hyp(q.x - p.x, q.z - p.z) + (O.step === 12 ? (q.z > p.z + 20 ? 2500 : 0) : 0) - (this.near0 === q.i ? 25 : 0); if (k < k0) { k0 = k; best = q; } } if (best) { this.near0 = best.i; return to(best.x, best.z, best.y - 2, O.step === 7 ? 'An idea' : 'A stolen hour', 'thing' + best.i); } }
    if (O.step === 2 || O.step === 4) { if (this.t > this.gT) { this.gT = this.t + .5; const q = this.mark; if (!q || q.z > p.z - 6 || hyp(q.x - p.x, q.z - p.z) > 3300) { const best = this.ramp(p.x, p.z, 12) || this.ramp(p.x, p.z); if (!best) this.gT = this.t + 3; this.mark = best && to(best.x, best.z, height(best.x, best.z), 'Ramp', 'ramp' + Math.round(best.x) + ',' + Math.round(best.z)); } } return this.mark; }
    if (O.step === 14) { if (this.t > this.gT) { this.gT = this.t + .6; const q = this.portal(p); this.mark = q && to(q.x, q.z, q.y, 'Portal', 'portal' + Math.round(q.x)); } return this.mark; }
    return m && to(m.x, m.z, m.y, O.step === 1 ? 'A fire down the hill' : S.mark || m.name, 'st' + O.step);
  }
  // the nearest portal that still lies down the hill
  portal(p) { const G = this.h.gates(); let best = null, k0 = 1e9; const i0 = Math.round(p.x / 2600), j0 = Math.floor(p.z / 4100), at = new Set(); for (const q of G.show) if (q && !q.own) at.add(q); for (let i = i0 - 1; i <= i0 + 1; i++) for (const j of [j0, j0 - 1, j0 - 2]) { const q = G.cell(i, j); if (q) at.add(q); } for (const q of at) { const k = hyp(q.x - p.x, q.z - p.z) + (q.z > p.z - 60 ? 4000 : 0); if (k < k0) { k0 = k; best = q; } } return best; }
  // the nearest village that is still eaten by the bit rot
  village(p) {
    const W = this.h.saga().wilds, H = W.here; if (H && H.c.kind === 'village' && !H.c.st.clean) { const N = H.c.st.nests.map((n, i) => n > 0 ? H.nestAt(i) : null).filter(Boolean).sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z))[0]; this.at15 = H.c; if (N) return { x: N.x, z: N.z, y: height(N.x, N.z), name: 'Close the tear', id: 'n' + (N.x | 0), kind: 'errand' }; }
    if (this.t > this.gT) { this.gT = this.t + 1; let k0 = 1e9; this.at15 = null; for (const c of wildsNear(p.x, p.z, 9000)) { if (c.kind !== 'village' || W.state(c).clean) continue; const k = hyp(c.x - p.x, c.z - p.z); if (k < k0) { k0 = k; this.at15 = c; } } } const c = this.at15; return c && { x: c.x, z: c.z, y: c.y, name: c.name, id: 'v' + c.id, kind: 'errand' };
  }
  // the card at the top right (hud.js): what, how, how far along, which digits he already has
  quest() {
    const O = this.own, b = this.h.bike, S = STEPS[O.step], w = this.h.trip().where, c = document.body.classList, pad = c.contains('pad'), touch = c.contains('touch') && !pad; if (!this.on) return null;
    if (this.film?.on && this.film.k !== 'ride') return this.film.k === 'walk' ? { label: 'Main objective', title: 'Get on your bike', sub: this.h.trip().far0 ? 'Walk up to it' : touch ? 'Tap Ride' : `Ride (${pad ? gp(4) : kb('KeyE')})`, code: 0 } : null; if (!S) return null;
    const off = pad ? gp(4) : touch ? 'Get off' : kb('KeyE'), R = this.rally, K = this.king, q = { label: 'Main objective', title: S.title, sub: S.why || '', code: O.code || 0 };
    if (R?.on && R.state !== 'done') { if (R.o.flee) { q.sub = `${R.g[0].hits} of ${BUMPS}. Ride into him`; q.prog = R.g[0].hits / BUMPS; } else { q.title = R.o.top > 1 ? `Finish in the top ${R.o.top}` : 'Finish first'; q.sub = R.state === 'count' ? 'Get ready' : `Ring ${Math.min(R.i, R.o.n)} of ${R.o.n}`; q.prog = (R.i - 1) / R.o.n; q.pos = R.state === 'run' ? [R.rank, R.of] : null; } return q; }
    if (K?.active && (K.state === 'race' || K.state === 'count')) { q.title = 'Beat King Scroll'; q.sub = K.state === 'count' ? 'Get ready' : K.lead > 2 ? `You lead by ${Math.round(K.lead)} m` : `He leads by ${Math.round(-K.lead)} m`; q.prog = K.k; q.pos = K.state === 'race' ? [K.lead > 0 ? 1 : 2, 2] : null; return q; }
    if (w !== 'earth' && w !== 'bliss' && w !== 'grow') { q.title = O.step === 14 ? 'Through space to the green world' : 'Find the way out'; q.sub = w === 'space' ? 'Stay on the road' : w === 'hole' || w === 'tess' ? 'Fall' : ''; return q; }
    if (w === 'bliss' || w === 'grow') { if (O.step > 15) { q.sub = touch ? 'First ride back to the old hill' : `First back to the old hill (${pad ? gp(13) : kb('KeyQ')})`; } else if (O.step === 15) { const H = this.h.saga().wilds.here, V = this.at15; if (V) q.title = `Free ${V.name}`; if (H && H.c === V && !V.st.clean) { const n = V.st.nests.filter(x => x > 0).length; q.sub = n === 1 ? 'Close the last tear' : `Close ${n} tears`; q.prog = 1 - n / V.st.nests.length; } } return q; }
    if (O.step === 15) { q.title = 'Back to the green world'; q.sub = touch ? 'Pause, then Green world' : `Press ${pad ? gp(13) : kb('KeyQ')}`; return q; }
    if (O.step === 2) { q.sub = `${O.n} of ${JUMPS}`; q.prog = O.n / JUMPS; return q; } if (O.step === 4) { q.sub = O.n >= FLY ? 'You can fly! Now land' : b.suit ? 'Stay up there' : `Jump off a ramp and ${this.key()}`; q.prog = cl(O.n / FLY); return q; }
    if ((O.step === 7 || O.step === 12) && this.things.length) { const n = O.step === 7 ? IDEAS : HOURS, left = this.things.filter(t => !t.got).length; q.sub = `${n - left} of ${n}`; q.prog = 1 - left / n; return q; } if (O.step === 7) { q.title = 'Back to the fisherman'; q.sub = 'He is waiting on the beach'; }
    const m = this.man; if (m && O.step !== 14) { const d = hyp(m.x - b.p.x, m.z - b.p.z); if (b.free?.kind === 'foot') { if (d < 40) q.sub = d < 3 ? `Talk${touch ? '' : ` (${pad ? 'A' : 'F'})`}` : `Walk up to ${O.step === 1 ? 'the fire' : m.name.split(',')[0]}`; } else if (d < 80) q.sub = touch ? 'Stop and get off' : `Stop and get off (${off})`; } return q;
  }
  line() { return null; }
  // the bike tells what happened to it
  event(e) { if (!this.on || this.own.step !== 2 || this.h.trip().where !== 'earth' || e.t !== 'touch' || this.h.bike.crashed || e.air < AIR) return; this.landed = { t: .45, air: e.air }; }
  jump() { const O = this.own, h = this.h; O.n++; this.mark = null; this.gT = 0; h.snd.play('chime', .55, .9 + .12 * O.n); h.hud.slam(O.n < JUMPS ? `${O.n} of ${JUMPS}` : 'Three of three', O.n < JUMPS ? 'Big jump' : 'The knees still work', 'hot', 1500); h.add(1000, 8); if (O.n >= JUMPS) { const p = h.bike.p; this.own.step = 3; O.n = 0; O.ck = 'hill'; const V = h.bike.vel, s = hyp(V.x, V.z) || 1; const J = this.ramp(p.x, p.z, 14, 620); if (J) this.camp(J.x + (p.x - J.x) * .12, J.z + 330); else this.camp(p.x + V.x / s * 200, p.z - 520); this.site(); } this.keep(); }

  // ---- talking ----
  // what the walker finds within reach (asked by quests.js)
  find(p) { const m = this.man; if (!this.on || !m || m.st || this.busy2 || hyp(m.x - p.x, m.z - p.z) > 2.9 || Math.abs(m.y - (p.y - .55)) > 2) return null; return { text: `Talk to ${m.name.split(',')[0]}`, talk: () => this.meet(m) }; }
  say(pages, ch) { const m = this.man; return this.h.saga().talk.say(m, m?.name || '', pages, ch, 'village'); }
  async meet(m) {
    const O = this.own, h = this.h, S = SAY, k = O.step, id = m.id, ok = () => this.on && O.step === k, ask = async (L, yes, no, bad = 'Not now') => { const r = await this.say(L, [yes, bad]); if (r === 1 && ok()) await this.say(no); return r === 0 && ok(); };
    if (k === 1) { const r = await this.say(S.ask, ['Watch this', 'What is a knee?', 'Not now']); if (!ok()) return; if (r === 2) { await this.say(S.later); return; } if (r < 0) return; O.step = 2; O.n = 0; this.mark = null; this.gT = 0; this.keep(); h.snd.play('pickup', .5); await this.say(r ? S.knee : S.go); return; }
    if (k === 2) { const n = JUMPS - O.n; await this.say([`${LATE[n] || n} to go, dear. Try the big things that point at the sky.`]); return; }
    if (k === 3) { const r = await this.say(S.sew); if (r < 0 || !ok()) return; this.sew(); await this.say([`There. Wings. Jump off something high and ${this.key()}.`, 'And do land on your feet. It is only held together with hope and a zip.']); return; }
    if (id === 'swipe' && k === 5) { if (await ask(S.swipe, 'Race!', S.swipeNo)) this.trial(); return; } if (id === 'buffer' && k === 10) { if (await ask(S.buffer, 'Race!', S.bufferNo)) this.trial(); return; }
    if (id === 'net' && k === 6) { if (await ask(S.net, 'Watch it swim', S.netNo)) { this.go(7); h.snd.play('pickup', .5); this.off(); } return; }
    if (id === 'net' && k === 7) { const n = this.things.filter(t => !t.got).length; if (n) { await this.say(S.netWait(n)); return; } if (await this.say(S.netDone) < 0 && !ok()) return; if (ok()) { this.gain({ boat: 1 }, 3, 'The 3rd digit: 3', 'And a speedboat'); this.go(8); } return; }
    if (id === 'dune' && (k === 8 || k === 9)) { if (await ask(S.dune, 'Where did he go?', S.duneNo)) { if (k === 8) { O.step = 9; this.keep(); } this.trial(); } return; }
    if (id === 'tock' && k === 11) { if (await ask(S.tock, 'I have time', S.tockNo)) { this.go(12); h.snd.play('tick', .6, .6); this.off(); } return; } if (id === 'tock' && k === 12) { await this.say(S.tockWait(this.things.filter(t => !t.got).length)); return; }
    if (id === 'nova' && k === 13) { if (await ask(S.nova, 'I will not lick anything', S.novaNo)) { O.has.gates = 1; this.locks(); this.go(14); h.snd.play('magic', .7); h.hud.slam('Portals are open', 'Ride down the hill until you see one', 'hot', 2600); } return; } if (id === 'nova') { await this.say(S.novaWait); return; }
    if (id === 'gate' && k === 16) { const r = await this.say(S.gate, ['The motorbike', 'The traffic light']); if (!ok() || r < 0) return; if (r) { await this.say(S.gateNo); return; } if (await this.say(S.gateYes) < 0 && !ok()) return; if (ok()) this.type(); return; }
    const L = CHAT[id] || CHAT.any; this.c = (this.c ?? -1) + 1; await this.say(L[this.c % L.length]);
  }
  // back into the saddle after a talk, if the bike stands near by: he need not walk round it
  off() { const T1 = this.h.trip(); if (this.h.bike.free?.kind === 'foot' && T1.park && hyp(T1.park.at.x - this.h.bike.p.x, T1.park.at.z - this.h.bike.p.z) > 4.5) T1.unpark(); }
  // something is his from now on. digit: how many of the code he has
  gain(has, digit, title, sub) {
    const O = this.own, h = this.h, b = h.bike, F = h.fx(); Object.assign(O.has, has); if (digit) O.code = Math.max(O.code || 0, digit); this.locks(); this.keep(); h.snd.play('magic', .7); h.snd.play('chime', .6, .8); h.snd.play('cheer', .45); h.flash(.25); h.hud.slam(title, sub, 'hot', 3400); h.add(8000, 25); for (let i = 0; i < 18; i++) { const a = i * .7; F.add(6, b.p.clone().add(v(Math.sin(a) * .8, -.5 + i * .11, Math.cos(a) * .8)), v(0, 2, 0), .11, 1.2, 1, 2); } if (this.man) { act(this.man, 'cheer', .2); this.man.glad = 2.4; }
  }
  sew() { this.own.step = 4; this.own.n = 0; this.mark = null; this.gT = 0; this.h.snd.play('cloth', .8, .9); this.gain({ wings: 1 }, 0, 'Wingsuit', 'Sewn from your own pyjamas'); }

  // ---- races ----
  // the race, the chase or the last ride, whichever this mission is. He is put onto the start on his bike
  trial() {
    const O = this.own, h = this.h, k = O.step, L = { 5: ['swipe', { n: 8, gap: 400, side: 110, seed: 2, hard: .1, top: 3 }], 9: ['popup', { n: 21, gap: 420, side: 170, seed: 5, flee: BUMPS }], 10: ['buffer', { n: 11, gap: 430, side: 170, seed: 7, hard: .4, top: 2 }] }[k]; if (!L && k !== 16) return; const [x, z] = k === 9 ? this.spotAt(-15, 5) : k === 16 ? this.spotAt(0, 6) : this.spotAt(0, 4);
    h.grid(x, z); this.weed(30); const p = h.bike.p; this.hold = true; this.over = 0; if (L) { this.rally.start(L[0], p.x, p.z, L[1]); } else { if (!this.king.ready) for (const _ of this.king.parts()) { /* made at once */ } if (!this.king.start(h.bike, 7)) { this.hold = false; return; } } h.snd.play('rev', .8);
  }
  calm() { this.rally?.hide(); if (this.king?.active) this.king.stop(); this.hold = false; this.over = 0; this.after = null; this.bikeK(1); }
  bikeK() { /* room for the slowing of a badge */ }
  // the code is typed in, digit by digit; then the king himself answers
  type() { const h = this.h; for (let i = 1; i <= 6; i++) setTimeout(() => this.on && h.snd.play('tick', .7, .8 + i * .12), i * 260); setTimeout(async () => { if (!this.on || this.own.step !== 16) return; h.snd.play('blow', .5, .6); h.shake(.6); h.hud.slam('1 2 3 4 5 6', 'The lock screen opens', 'hot', 2200); await nap(1500); if (!this.on || this.own.step !== 16) return; await this.h.saga().talk.say(null, 'King Scroll', SAY.king); if (this.on && this.own.step === 16) this.trial(); }, 1900); }
  // it is lost: back to the start, and does he want to try again?
  async again(L, who) {
    const h = this.h, k = this.own.step, [x, z] = this.spotAt(0, k === 9 ? 0 : 5); this.calm(); h.grid(...(k === 9 ? this.spotAt(-12, 0) : [x, z])); this.hold = true; const n = this.lost[k] = (this.lost[k] || 0) + 1, m = who ? null : this.man; this.busy2 = true; const r = await h.saga().talk.say(m, who || m?.name || '', L[(n - 1) % L.length], ['Again!', 'Later'], 'village'); this.busy2 = false; if (!this.on || this.own.step !== k) return; this.hold = false; if (r === 0) this.trial();
  }
  // what the races report
  race(dt) {
    const h = this.h, b = h.bike, O = this.own, S = h.snd, R = this.rally, K = this.king; if (this.hold) for (const o of [b.vel, b.hip.v, b.chest.v]) { o.x = o.z = 0; if (o.y > 0) o.y = 0; }
    if (this.after && (this.after.t -= dt) < 0) { const f = this.after.f; this.after = null; f(); } const later = (t, f) => this.after = { t, f }, say = (t, s2, k = 'hot', ms = 1200) => h.hud.slam(t, s2, k, ms);
    if (R?.on) for (const e of R.update(dt, b)) {
      if (e.t === 'count') { say(String(e.n), '', '', 700); S.play('tick', .8, .8); } else if (e.t === 'go') { this.hold = false; say('Go!', R.o.flee ? 'Get him' : `Top ${R.o.top} wins`, 'hot', 900); S.play('ignite', .8); S.play('cheer', .4); S.play('rev', .9); h.kick(.8); for (const o of [b.vel, b.hip.v, b.chest.v]) o.z -= 22; }
      else if (e.t === 'ring') { S.play('chime', .5, .9 + .05 * (e.i % 6)); b.refill(.16); h.kick(.45); h.add(500, 6, `Ring ${e.i} of ${e.of}`); } else if (e.t === 'missed') { S.play('blow', .4, .7); h.hud.note('Ring missed', '130 metres back'); }
      else if (e.t === 'pass') { S.play('whoosh', .5, 1.1); h.add(400, 6, `Passed ${e.e.name}`); } else if (e.t === 'passed') { S.play('whoosh', .4, .8); h.hud.note(e.e.name, e.say || ''); } else if (e.t === 'bump' || e.t === 'smash') { S.play(e.t === 'smash' ? 'crash' : 'thud', e.t === 'smash' ? .5 : .6, 1.2); h.shake(e.t === 'smash' ? .6 : .25); h.word(['Bonk!', 'Whack!', 'Boing!'][Math.random() * 3 | 0], v(e.e.x, e.e.y + 2, e.e.z)); h.fx()?.add(6, v(e.e.x, e.e.y + 1, e.e.z), b.vel.clone().multiplyScalar(.6), .16, .5, 8, 9); if (e.t === 'smash') h.add(800, 10, R.o.flee ? `${Math.min(e.e.hits, BUMPS)} of ${BUMPS}` : `${e.e.name} takes a break`); }
      else if (e.t === 'caught') { say('Got him!', 'He drops everything', 'hot', 2200); S.play('cheer', .6); S.play('smash', .5); later(2.4, () => { this.gain({ buggy: 1 }, 0, 'Sand buggy', 'Madam Bargain says: keep it'); this.talkOn(SAY.duneWon, WHO.dune.name); this.go(10); }); }
      else if (e.t === 'finish') { const nth = ['', '1st', '2nd', '3rd'][e.rank] || e.rank + 'th'; say(nth, e.won ? 'That is enough!' : `Of ${e.of}. Not enough`, e.won ? 'hot' : '', 2200); S.play(e.won ? 'cheer' : 'groan', .7); if (e.won) h.add(6000, 30, 'Race won'); const k = O.step; later(e.won ? 2.5 : 2.2, () => { if (O.step !== k) return; if (!e.won) return this.again(k === 5 ? SAY.swipeLost : SAY.bufferLost); if (k === 5) { this.gain({ long: 1 }, 2, 'The 2nd digit: 2', 'And a longer boost'); this.talkOn(SAY.swipeWon, 'Swipe'); this.go(6); } else { this.gain({ long2: 1 }, 4, 'The 4th digit: 4', 'And the big tank'); this.talkOn(SAY.bufferWon, 'Buffer'); this.go(11); } }); }
    }
    // the thief is gone when he is too far ahead or at the end of his road
    if (R?.on && R.o.flee && R.state === 'run' && !this.after) { const e = R.g[0], d = hyp(e.x - b.p.x, e.z - b.p.z); this.over = d > 700 || e.d >= R.D ? this.over + dt : 0; if (this.over > 1.2) { this.over = 0; say('He got away', '', '', 1600); S.play('groan', .6); this.after = { t: 1.4, f: () => this.again(SAY.duneLost) }; } }
    if (K?.active) { for (const e of K.update(dt, h.org(), null, b)) {
      if (e.t === 'count') { if (e.n) { say(String(e.n), '', '', 700); S.play('tick', .8, .7); } else { this.hold = false; say('Go!', 'To the lock screen', 'hot', 1000); S.play('ignite', .8); S.play('rev', .9); S.play('cheer', .4); h.kick(.8); for (const o of [b.vel, b.hip.v, b.chest.v]) o.z -= 24; } }
      else if (e.t === 'gate') { S.play('chime', .5, .9 + .05 * (e.n % 6)); b.refill(.16); h.kick(.4); h.add(700, 6, 'Gate'); } else if (e.t === 'missed') { S.play('blow', .4, .7); h.hud.note('Gate missed', 'He gets faster'); } else if (e.t === 'throw') { S.play('blow', .5, 1.3); h.hud.note('King Scroll', ['1 new message', '9 new messages', '47 new messages', '999 new messages'][Math.min(3, K.pattern - 1 >> 1)]); }
      else if (e.t === 'ping') { S.play('chime', .7, 1.9); S.play('ouch', .4); h.shake(.5); h.word('Ping!', e.p); for (const o of [b.vel, b.hip.v, b.chest.v]) o.multiplyScalar(.74); b.boosting = false; } else if (e.t === 'smash') { S.play('pane', .5, 1.2); h.word('Deleted!', e.p); h.add(900, 10, 'Message returned'); }
      else if (e.t === 'pass') { S.play('whoosh', .5, e.who === 'you' ? 1.1 : .7); if (e.who === 'you') h.add(600, 8, 'Passed the king'); else h.hud.note('King Scroll', 'Scroll on, little man!'); } else if (e.t === 'jump') S.play('whoosh', .3, .6);
      else if (e.t === 'finish') { say(e.won ? 'Swiped away!' : 'He was faster', e.won ? 'King Scroll is beaten' : 'One more?', e.won ? 'hot' : '', 3000); S.play(e.won ? 'smash' : 'groan', .8); if (e.won) { S.play('boom', .8, .8); S.play('cheer', .8); h.flash(.5); h.shake(1); h.add(50000, 60, 'King Scroll beaten'); later(1.5, () => this.duel()); } else later(2.2, () => this.again(SAY.kingLost, 'King Scroll')); }
    } }
  }
  // he has lost the race, and now he wants a fight: on top of his own phone (boss.js), and after that the end of the dream (finale.js)
  async duel() {
    const h = this.h, W = window.aero, B = await this.lastFight(); if (B.on || !this.on || this.own.step !== 16) return; if (this.king?.active) this.king.stop(); this.hold = false; B.start({ done: () => this.finale(B) });
  }
  // made ready piece by piece while he is on his way to the last race, so that the fight begins the moment the race is won
  lastFight() {
    return this.prep ||= (async () => {
      const W = window.aero, [{ Boss }, { Finale }] = await Promise.all([import('./boss.js'), import('./finale.js')]); await W.openSpace(); const t0 = performance.now(), B = this.boss = new Boss(W, this.near); await rest(60); this.last = new Finale(B, this.film); this.made = Math.round(performance.now() - t0); const seen = new Set();
      const all = function* (F) { yield* B.parts(); yield* F.parts(); }; for (const o of all(this.last)) { if (!o?.material) { await rest(16); continue; } const k = (o.material?.uuid || '') + !!o.isInstancedMesh; if (seen.has(k)) continue; seen.add(k); await W.warm(o, this.near); } return B;
    })();
  }
  finale() { this.last.play(() => this.win()); }
  win() { this.gain({ wings: 1, boat: 1, buggy: 1, long: 1, long2: 1, time: 1, gates: 1, green: 1, jet: 1 }, 6, 'The dream is free', 'Everybody looks up again'); this.go(LAST); this.won = true; }
  // a village is free (saga.js)
  freed(c) { if (!this.on || this.own.step !== 15) return; setTimeout(() => { if (!this.on || this.own.step !== 15) return; this.gain({}, 6, 'The 6th digit: 6', '1 2 3 4 5 6. Really?'); this.talkOn(SAY.freed, `The people of ${c.name}`); this.own.step = 16; this.own.camp = null; this.own.n = 0; this.site(); this.keep(); }, 4200); }
  // somebody talks to him while he rides: the text types itself and goes on by itself
  voice(L, who = VOICE, then = null) { this.film.talk.e.classList.toggle('top', innerWidth < innerHeight); this.who = who; this.then = then; this.lines = [...L]; this.next(); }
  talkOn(L, who, then) { setTimeout(() => this.on && this.voice(L, who, then), 900); }
  next() { const s = this.lines?.shift(), t = this.film.talk; if (!s) { const f = this.then; this.then = null; this.hush(); f?.(); return; } t.say(null, this.who || VOICE, [s]); t.voice = this.who === VOICE ? .56 : 1; this.vT = 2.2 + s.length * .055; }
  hush() { this.lines = null; if (this.film.talk.open) this.film.talk.end(-1); }

  // ---- once a frame ----
  update(dt) {
    this.t += dt; if (!this.on) return; const h = this.h, O = this.own, b = h.bike, p = b.p, F = this.film, away = F.on && F.k !== 'ride' && F.k !== 'walk'; if (h.trip().where === 'earth') h.trip().tell = 0;
    if (!F.on && F.talk.open) { F.talk.update(dt); if ((this.vT -= dt) < 0) this.next(); }
    if (this.camps) this.camps.update(dt, h.org(), null, this.list && !away && O.step && h.trip().where === 'earth' && hyp(this.list[0].x - p.x, this.list[0].z - p.z) < 1500 ? this.list : []); if (away) return; if ((this.saveT = (this.saveT || 0) + dt) > 6) { this.saveT = 0; if (O.step) { this.spot(); this.keep(); } }
    if (this.boss?.on || this.last?.on) { this.mark = null; return; }
    if (this.won && !F.on && !b.free && b.grounded) { this.won = false; this.talkOn(SAY.won, VOICE); }
    const w = h.trip().where; if (w !== this.w0) { this.w0 = w; if (w !== 'earth' && w !== 'bliss') this.calm(); if (w === 'bliss' && O.step === 14) { O.has.green = 1; this.locks(); this.go(15); setTimeout(() => this.on && O.step === 15 && this.voice(SAY.green), 9000); } if (w === 'earth' && O.step === 16 && !O.camp) this.go(16); } if (O.step === 16 && !this.prep) this.lastFight(); if (O.step === 16 && !O.camp && w === 'earth' && !b.free && b.grounded) this.go(16);
    this.race(dt); this.collect(dt, p);
    if (this.landed) { if (b.crashed) this.landed = null; else if ((this.landed.t -= dt) < 0) { this.landed = null; this.jump(); } }
    if (O.step === 4) { if (b.suit) { O.n += dt; this.flew = true; } else if (O.n >= FLY && b.grounded && !b.crashed) { this.gain({}, 1, 'The 1st digit: 1', 'And you can fly'); this.go(5); this.talkOn(SAY.flown, 'Granny Pim'); } }
    const c = O.camp; if (c && this.list && hyp(c[0] - p.x, c[1] - p.z) < 90 && (this.cT -= dt) < 0) { this.cT = .4; if (w === 'earth') this.weed(); }
    // smoke over the fire, to be seen from far away
    if (this.fire && w === 'earth' && (this.sT = (this.sT || 0) - dt) < 0 && hyp(this.fire.x - p.x, this.fire.z - p.z) < 900) { this.sT = LITE ? .5 : .28; h.fx()?.add(10, this.fire.clone().add(v(0, 1.6, 0)), v(.5, 3.4, .3), .9, 3.2, 1, .4); }
    if (!b.free && !b.crashed && w === 'earth') this.bump(b, dt);
  }
  // the ideas over the sea and the hours over the hill: whoever comes near one has it
  collect(dt, p) {
    const O = this.own, L = this.things, h = this.h; if (!this.ideas) return; if (!L.length || h.trip().where !== 'earth') { this.ideas.update(dt, h.org(), []); return; } const air = O.step === 12, r = air ? 17 : 10; let left = 0;
    for (const q of L) { if (q.got) { q.got = Math.min(1, q.got + dt * 2.2); continue; } const dx = q.x - p.x, dz = q.z - p.z, dy = q.y - p.y; if (h.playing() && !h.bike.crashed && dx * dx + dz * dz < r * r && Math.abs(dy) < (air ? 15 : 12)) { q.got = .01; if (O.pts) O.pts[q.i] = null; const n = L.filter(t => t.got).length; h.snd.play('pickup', .6, .9 + .06 * n); h.snd.play(air ? 'tick' : 'magic', .5, air ? .6 : 1.2); h.kick(.3); h.add(700, 7, air ? 'An hour back' : 'An idea'); this.keep(); } else left++; }
    this.ideas.update(dt, h.org(), L); if (left || L.some(q => q.got < 1)) return; const all = !!L.length; this.things = []; if (!all) return; if (O.step === 7) { h.hud.slam('All eight', 'Bring them to the fisherman', 'hot', 2200); h.snd.play('chime', .7); } else if (O.step === 12) { this.gain({ time: 1, jet: 1 }, 5, 'The 5th digit: 5', 'And time is yours to turn'); this.talkOn(SAY.tockDone, WHO.tock.name); this.go(13); }
  }
  // the bike does not go through what stands in the camp
  bump(b, dt) {
    const c = this.own.camp; if (!c || !this.list || b.p.y > this.list[0].y + 4.5 || hyp(c[0] - b.p.x, c[1] - b.p.z) > 14) return; for (const [u, w, r] of [...POST.all, ...(POST[this.own.ck || 'hill'] || [])]) { const [cx, cz] = this.spotAt(u, w), R0 = r + .45, dx = b.p.x - cx, dz = b.p.z - cz, d = hyp(dx, dz); if (d > R0 || d < .01) continue; const nx = dx / d, nz = dz / d, V = b.vel, vn = V.x * nx + V.z * nz; for (const o of [b, b.hip, b.chest]) { o.p.x += nx * (R0 - d); o.p.z += nz * (R0 - d); } if (vn < 0) { for (const o of [b.vel, b.hip.v, b.chest.v]) { o.x -= 1.35 * vn * nx; o.z -= 1.35 * vn * nz; } if (vn < -3) this.h.snd.play('wood', Math.min(.7, -vn * .04), 1.1); } }
  }
  // for the walker (asked by main.js "stands")
  push(p, r) { if (!this.on || !this.list || this.h.trip().where !== 'earth') return null; const m = this.man, c = this.own.camp; if (!c || hyp(c[0] - p.x, c[1] - p.z) > 16) return null; let hit = null; for (const [cx, cz, R0] of [...[...POST.all, ...(POST[this.own.ck || 'hill'] || [])].map(([a, b, q]) => [...this.spotAt(a, b), q]), ...(m && !m.st ? [[m.x, m.z, .45]] : [])]) { const a = p.x - cx, b = p.z - cz, d = hyp(a, b) || .01; if (d < R0 + r) { p.x = cx + a / d * (R0 + r); p.z = cz + b / d * (R0 + r); hit = this; } } return hit; }
  // the people of the story (asked by saga.js between the others)
  people(dt, crowd, wilds) {
    if (this.boss?.on) return this.boss.people(dt, crowd);
    if (this.on) this.rally?.draw(dt, this.h.org(), crowd); const m = this.man; if (!this.on || !m || this.h.trip().where !== 'earth' || this.film?.on && !/ride|walk/.test(this.film.k)) return; const b = this.h.bike, p = b.p, d = m.d = hyp(m.x - p.x, m.z - p.z); if (d > 260) return; const T0 = this.h.saga().talk, me = T0.open && T0.who === m, V = b.vel, sp = hyp(V.x, V.z); m.t0 = (m.t0 || 0) + dt; let rate = 1;
    // nobody is ever run over: she is quicker than she looks
    if (!m.st && !b.free && sp > 5 && p.y - m.y < 3) { const vx = V.x / sp, vz = V.z / sp, dx = m.x - p.x, dz = m.z - p.z, run = dx * vx + dz * vz, off = dz * vx - dx * vz; if (run > -1 && run / sp < .55 && Math.abs(off) < 2.6) { const k = off >= 0 ? 1 : -1; m.st = 1; m.lx = -vz * k; m.lz = vx * k; m.go = 0; m.lv = Math.max(8, 4.4 / Math.max(.12, run / sp)); m.yaw = Math.atan2(-m.lx, -m.lz); act(m, 'leap', .05); this.h.word('Whoops!', v(m.x, m.y + 2, m.z)); } }
    if (m.st === 1) { if (m.go < 4.4) { const q = Math.min(4.4 - m.go, m.lv * dt); m.go += q; m.x += m.lx * q; m.z += m.lz * q; } if (m.t > 1.28) { m.st = 2; act(m, 'walk', .2); } }
    else if (m.st === 2) { const dx = m.hx - m.x, dz = m.hz - m.z, q = hyp(dx, dz); m.yaw = near(m.yaw, Math.atan2(-dx, -dz), 1 - Math.exp(-dt * 8)); if (q < .15) { m.st = 0; act(m, 'idle', .3); } else { m.x += dx / q * Math.min(q, 1.5 * dt); m.z += dz / q * Math.min(q, 1.5 * dt); } }
    else { m.glad = Math.max(0, (m.glad || 0) - dt); const w = d > 13 && d < 220 ? 'wave' : me ? T0.typing ? 'talk' : 'idle' : 'idle'; act(m, m.glad > 0 ? 'cheer' : w, .25); m.yaw = near(m.yaw, Math.atan2(m.x - p.x, m.z - p.z), 1 - Math.exp(-dt * 5)); }
    m.y = height(m.x, m.z); tick(m, dt, rate); crowd.draw(m); if (![2, 4, 9, 14].includes(this.own.step) && !(this.things.length) && !this.rally?.on && !T0.open && d < 120 && !m.st) wilds.show('sign', m.x, m.y + 2.32 * m.tall, m.z, 1);
  }
}
