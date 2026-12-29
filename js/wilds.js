// The places of the green world come alive here: which ones are near, how overrun they are, the dead that wander in them, the
// rot they grow from, and the people who return. Plans: wildmap.js. Houses: places.js. Bodies: folk.js. Swords and arrows: fight.js.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, patch } from './shared.js';
import { WILD, outBox, inWild, outWild, wildYaw, wildPush, wildTop, woodPush } from './wildmap.js';
import { standing, castlesNear, wildsNear, wildHere, giantsNear, giantHere, giantPush, height, surf } from './terrain.js';
import { court } from './court.js';
import { castlePush } from './castlemap.js';
import { act, tick, looks } from './folk.js';
import { Pixels, pixelCols } from './pixels.js';
const PI = Math.PI, TAU = PI * 2, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), R1 = Math.random;
const plan = c => c.kind === 'castle' ? court(c) : WILD[c.k], shove = (c, p, r, tall, n) => c.kind === 'castle' ? castlePush(c, p, r, tall) : wildPush(c, p, r, tall, n);
const LOW = v(-.66, .30, .52).normalize(), N0 = 256, IN = 620, OUT = 900;          // a plan picture is 256 dots wide; people exist from IN metres, until OUT
const o2 = { u: 0, v: 0 }, away = { x: 0, z: 0 };
export const NOBLE = /king|queen|elder|priest/;

export class Wilds {
  constructor(near, h) {
    this.h = h; this.list = []; this.sites = new Map(); this.pics = WILD.map(() => null); this.slot = [-1, -1, -1, -1]; this.used = [0, 0, 0, 0]; this.look = 0; this.crowd = null; this.places = null; this.busy = null; this.here = null; this.t = 0; this.marks = [];
    const d = this.px = new Uint8Array(N0 * N0 * 16), t = this.tex = new T.DataTexture(d, N0 * 2, N0 * 2); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; U.uWilM.value = t; this.made = h.store.get('wilds', {}); this.nests(near); this.items(near); this.px8 = new Pixels(near);
  }
  // ---- the picture of a plan: how far it is to a street, to a wall and to water, for the ground's colours and the grass ----
  *paint(k) {
    const P = WILD[k], o = this.pics[k] = new Uint8Array(N0 * N0 * 4), R = P.R + 8, S = P.solid.filter(s => s.nest === undefined && !(s.y0 > 2)).map(s => ({ ...s, m: s.r || Math.hypot(s.w, s.d) / 2 })), wet = [], f = m => cl((.5 - m / 12) * 255, 0, 255);
    if (P.stream) for (let i = 0; i < P.stream.length - 1; i++) wet.push([...P.stream[i], ...P.stream[i + 1]]);
    for (let j = 0; j < N0; j++) { const V = ((j + .5) / N0 - .5) * 2 * R; for (let i = 0; i < N0; i++) { const u = ((i + .5) / N0 - .5) * 2 * R, n = (j * N0 + i) * 4; let w = 9, a = 9; for (const s of S) { const d = Math.hypot(u - s.u, V - s.v) - s.m; if (d > w) continue; w = Math.min(w, s.r ? d : outBox(s, u, V)); }
        for (const [x0, y0, x1, y1] of wet) { const x = x1 - x0, y = y1 - y0, t = cl(((u - x0) * x + (V - y0) * y) / (x * x + y * y), 0, 1); a = Math.min(a, Math.hypot(u - x0 - x * t, V - y0 - y * t) - 4.6 - 1.4 * Math.sin((x0 + x * t) * .13)); } if (P.id === 'pond') a = Math.min(a, Math.hypot(u, V) - 24);
        o[n] = f(P.way(u, V)); o[n + 1] = f(w); o[n + 2] = f(a); o[n + 3] = 255; } if (j % 4 === 3) yield; }
    P.pic = true;
  }
  // all pictures and bodies, a little at a time
  *parts() { for (const k of [0, 3, 1, 2, 4, 6, 5]) if (!this.pics[k]) yield* this.paint(k); }
  work(ms) { const e = performance.now() + ms; this.busy ||= this.parts(); while (performance.now() < e) if (this.busy.next().done) return true; return false; }
  // the four pictures the ground can see at a time
  seat(k) { let i = this.slot.indexOf(k); if (i < 0) { if (!WILD[k].pic) return -1; i = this.used.indexOf(Math.min(...this.used)); this.slot[i] = k; const P = this.pics[k], X = (i & 1) * N0, Y = (i >> 1) * N0; for (let j = 0; j < N0; j++) this.px.set(P.subarray(j * N0 * 4, (j + 1) * N0 * 4), ((Y + j) * N0 * 2 + X) * 4); this.tex.needsUpdate = true; } this.used[i] = ++this.look; return i; }

  // ---- what has become of a place. Kept between rides ----
  key(c) { return this.h.seed() + c.id; }
  state(c) { if (c.st) return c.st; const s = this.made[this.key(c)], free = c.kind === 'village' && c.seed < .24 || c.kind === 'grey' || c.kind === 'castle', P = plan(c); c.st = { clean: !!s?.c || free, nests: P.nests.map((_, i) => s?.c || free || s?.n & 1 << i ? 0 : TEAR), relic: !s?.r, life: s?.l ? 1 : 0, wave: s?.l ? 900 : 0, sick: s?.c || free ? 0 : 1, heal: s?.c || free ? 1e9 : 0, met: s?.m || 0 }; c.nests = c.st.nests; return c.st; }
  keep(c) { const s = c.st; this.made[this.key(c)] = { ...(s.clean ? { c: 1 } : c.kind !== 'grey' && s.nests.some(n => n <= 0) ? { n: s.nests.reduce((a, n, i) => a | (n <= 0 ? 1 << i : 0), 0) } : {}), ...(s.relic ? {} : { r: 1 }), ...(s.life > 0 ? { l: 1 } : {}), ...(s.met ? { m: s.met } : {}) }; this.h.store.set('wilds', this.made); }

  update(dt, org, cam, dir, on, home) {
    const eye = v().copy(cam).add(org); this.t += dt; if (!this.crowd) return; this.crowd.begin(org, cam); this.org = org; this.px8.update(dt, org);
    this.giants(dt, org, cam, eye, on);
    if (!on) { U.uMendN.value = U.uWilN.value = U.uGreN.value = U.uGloom.value = 0; U.uBlight.value = 0; this.blight?.update(dt, org, cam, []); if (this.list.length) { this.list = []; this.places?.update(dt, org, cam, []); } this.here = null; for (const m of this.roots) m.visible = false; if (!home) this.sites.clear(); else this.courts(dt, eye); this.showItems(dt); return; }
    for (const [id, s] of this.sites) if (s.c.kind === 'castle') this.sites.delete(id);
    if ((this.nt = (this.nt || 0) - dt) < 0) { this.nt = .5; this.list = wildsNear(eye.x, eye.z, LITE ? 6500 : 9000).map(c => ({ c, d: Math.hypot(c.x - eye.x, c.z - eye.z) })).sort((a, b) => a.d - b.d).slice(0, 7); for (const { c, d } of this.list) if (d < IN && !this.sites.has(c.id)) this.sites.set(c.id, new Site(this, c)); for (const [id, s] of this.sites) if (Math.hypot(s.c.x - eye.x, s.c.z - eye.z) > OUT) this.sites.delete(id); }
    const L = this.list, last = L[4]?.d ?? 9000; let n = 0, g = 0; const A = U.uWilA.value, B = U.uWilB.value, G = U.uGreA.value;
    for (const q of L) { const c = q.c, s = this.state(c), far = WILD[c.k].sick || c.R + 60, C = U.uSick.value; q.d = Math.hypot(c.x - eye.x, c.z - eye.z); q.sick = s.sick; q.life = s.life; q.wave = c.far ? s.wave : s.heal; if (n < 4) { C[n].set(far, s.heal < 1e8 ? s.heal : 1e6, c.kind === 'grey' || s.heal > far + 100 ? 0 : (c.kind === 'ruin' ? .5 : 1) * (1 - ss(.8, 1, q.d / last)), 0); const i = this.seat(c.k); A[n].set(c.x - eye.x, c.z - eye.z, i < 0 ? 0 : c.R, Math.max(0, i)); B[n].set(c.c, c.s, s.sick * (c.kind === 'ruin' ? .45 : 1) * (1 - ss(.8, 1, q.d / last)), c.kind === 'ruin' ? 3 : c.kind === 'grey' ? 2 : WILD[c.k].style === 1 ? 1 : WILD[c.k].style === 2 ? 2 : 0); n++; }
      if (c.far && s.wave < 860 && g < 3) { G[g].set(c.x - eye.x, c.z - eye.z, c.far * (1 - ss(.82, 1, q.d / 9000)), s.wave > 0 ? s.wave : -60); g++; } if (s.life > 0 && s.wave < 900) { s.wave += dt * (34 + s.wave * .22); s.life = cl(s.wave / 260, .01, 1); } if (s.clean && s.heal < far + 100) { s.heal += dt * (26 + s.heal * .42); s.sick = cl(1 - s.heal / far, 0, 1); if (s.heal >= far + 100) s.heal = 1e9; } }
    for (let i = n; i < 4; i++) A[i].z = 0; for (let i = g; i < 3; i++) G[i].z = 0; U.uWilN.value = n; U.uGreN.value = g; this.places?.update(dt, org, cam, L.slice(0, 6)); this.blight?.update(dt, org, cam, L.filter(q => WILD[q.c.k].sick).slice(0, 4));
    { let k = 0; for (const q of L) { const far = WILD[q.c.k].sick, s = q.c.st; if (!far || !(s.heal < 1e8)) continue; k = Math.max(k, ss(far + 60, far * .62, q.d) * (1 - ss(q.d - 40, q.d + 70, s.heal))); } this.bl = lerp(this.bl || 0, k, 1 - Math.exp(-dt * 1.7)); U.uBlight.value = this.bl < .004 ? 0 : this.bl; if (this.bl > .3) { const b = this.h.bike.p; this.px8.motes(dt, b.x, b.y, b.z, this.bl); } }
    { let k = 0; for (const q of L) { const c = q.c, s = c.st, i = c.far ? ss(c.far + 40, c.far - 130, q.d) * (1 - ss(q.d * .7, q.d + 50, s.wave)) * .92 : 0; if (i > k) k = i; } U.uGloom.value = lerp(U.uGloom.value, k, 1 - Math.exp(-dt * 2.2)); }
    this.here = null; const b = this.h.bike; for (const s of this.sites.values()) { s.d = Math.hypot(s.c.x - b.p.x, s.c.z - b.p.z); s.step(dt); if (s.d < s.c.R + 14 && (!this.here || s.d < this.here.d)) this.here = s; }
    this.showNests(dt); this.showItems(dt); this.mends(dt);
  }
  // the parts of the village whose tear is closed: their colours are back already
  mends(dt) {
    let s = this.here, m = 1e9, n = 0; if (!s) for (const q of this.sites.values()) if (q.d < m && q.P.nests.length) { m = q.d; s = q; } const M = U.uMend.value; if (s && s.c.st.heal < 1e8) for (let i = 0; i < Math.min(4, s.P.nests.length); i++) { M[i].set(0, 0, 0, 0); if (s.c.st.nests[i] > 0) continue; const R = s.c.R * .5, r = s.mend[i] = Math.min(R, (s.mend[i] ?? R) + dt * (16 + .55 * (s.mend[i] ?? R))), w = s.nestAt(i); s.lit[i] = Math.max(0, (s.lit[i] || 0) - dt * (r < R ? .12 : 1.6)); M[i].set(w.x - this.org.x - this.h.cam().position.x, w.z - this.org.z - this.h.cam().position.z, r, s.lit[i]); n++; } U.uMendN.value = n;
  }

  // the light over haunted land: a low amber sun, a violet sky that turns to ink. Called once a picture, after sun and weather have had their say
  tint(sky) {
    const k = this.bl || 0; if (k < .004) return; const m = (n, r, g, b, q = k) => { const c = U[n].value; c.r = lerp(c.r, r, q); c.g = lerp(c.g, g, q); c.b = lerp(c.b, b, q); };
    m('uZen', .022, .014, .062); m('uMid', .082, .052, .150); m('uHor', .98, .34, .055); m('uAmb', .33, .27, .46); m('uGnd', .17, .10, .055); m('uSunC', 2.25, 1.08, .40); U.uSun.value.lerp(LOW, k * .8).normalize(); U.uGlow.value = lerp(U.uGlow.value, .85, k); if (sky && sky.sat) sky.sat = lerp(sky.sat, 1.12, k);
  }

  // the people of the castles on the hill
  courts(dt, eye) {
    if ((this.nt = (this.nt || 0) - dt) < 0) { this.nt = .5; for (const [id, s] of this.sites) if (s.c.kind !== 'castle' || Math.hypot(s.c.x - eye.x, s.c.z - eye.z) > OUT) this.sites.delete(id); for (const c of castlesNear(eye.x, eye.z, IN)) if (standing(c) && !this.sites.has(c.id)) this.sites.set(c.id, new Site(this, c)); }
    const b = this.h.bike; for (const s of this.sites.values()) { s.d = Math.hypot(s.c.x - b.p.x, s.c.z - b.p.z); s.step(dt); }
  }

  // ---- walls. p: feet. Moves p out of what is in its way ----
  push(p, r, tall, n) { const c = wildHere(p.x, p.z, 6); if (c) return wildPush(c, p, r, tall, n); const t = this.wood(p, r, tall, n); if (t) return t; const g = giantHere(p.x, p.z, 4); return g ? giantPush(g, p, r, tall, n) : null; }
  wood(p, r, tall, n) { for (const { c } of this.list) { const s = WILD[c.k].sick; if (!s || !c.blightPlan || Math.abs(c.x - p.x) > s || Math.abs(c.z - p.z) > s) continue; return woodPush(c, c.blightPlan, p, r, tall, n); } return null; }
  // the giant machines and bones: they rise out of the ground when the green world opens, and sink back into it
  giants(dt, org, cam, eye, on) {
    if (!this.old) return; const L = this.oldL ||= []; const M = LITE ? 5200 : 7000; if (!on) { this.reach = 0; if (L.length) { L.length = 0; this.old.update(dt, org, cam, L); } return; } const wide = (this.reach || 0) < M; if (wide) this.reach = Math.min(M, (this.reach || 900) + (this.reach > 3000 ? 260 : 520));   /* a little further with every picture: working out all of them at once stopped the game for a moment */
    if ((this.gt = (this.gt || 0) - dt) < 0 || wide) { this.gt = .6; const all = giantsNear(eye.x, eye.z, this.reach); L.length = 0; for (const c of all) L.push(c.draw ||= { x: c.x, y: c.y, z: c.z, yaw: c.yaw, k: c.k, s: c.m, seed: c.seed, d: 0, g: 1, c }); for (const e of L) e.d = Math.hypot(e.x - eye.x, e.z - eye.z); L.sort((a, b) => a.d - b.d); if (L.length > 72) L.length = 72; }
    this.giant = null; const p = this.h.bike.p; for (const e of L) { e.d = Math.hypot(e.x - eye.x, e.z - eye.z); if (e.d < e.c.R + 300 && Math.hypot(e.x - p.x, e.z - p.z) < e.c.R * 1.05) this.giant = e.c; } this.old.update(dt, org, cam, L);
  }

  // ---- what a blade or an arrow meets ----
  // everybody within reach in front of p. arc: how wide, as an angle. Returns those hit
  strike(p, yaw, reach, arc, power, o = {}) {
    const out = [], fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const s of this.sites.values()) { if (s.d > s.c.R + 60) continue;
      for (const z of s.dead) { if (z.hp <= 0 || z.rise > 0) continue; const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz); if (d > reach + z.r || Math.abs(z.y - p.y) > 2.1) continue; if (d > z.r + .35 && Math.acos(cl((dx * fx + dz * fz) / d, -1, 1)) > arc) continue; s.hurt(z, power, dx / (d || 1), dz / (d || 1), o.push ?? 3); out.push(z); }
      s.P.nests.forEach((_, i) => { if (!s.c.st.nests[i]) return; const w = s.nestAt(i), dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz); if (d < reach + 1.7 && (d < 2.4 || Math.acos(cl((dx * fx + dz * fz) / d, -1, 1)) < arc)) { s.chop(i, power); out.push({ nest: true, x: w.x, y: w.y, z: w.z }); } }); } return out;
  }
  // an arrow on its way from a to b. Gives back { t: 0..1, z | nest | wall }
  shot(a, b, skip) {
    let best = null; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz || 1; for (const s of this.sites.values()) { if (Math.hypot(s.c.x - a.x, s.c.z - a.z) > s.c.R + 90) continue;
      for (const z of s.dead) { if (z.hp <= 0 || z.rise > .5 || skip?.has(z)) continue; const X = z.x - a.x, Z = z.z - a.z, t = cl((X * dx + Z * dz) / (dx * dx + dz * dz || 1), 0, 1), y = a.y + dy * t - z.y; if (Math.hypot(X - dx * t, Z - dz * t) < z.r + .16 && y > -.1 && y < (z.kind === 'crawl' ? .8 : 1.95) * z.tall && (!best || t < best.t)) best = { t, z, s, head: z.kind !== 'crawl' && y > 1.35 * z.tall }; }
      s.P.nests.forEach((_, i) => { if (!s.c.st.nests[i]) return; const w = s.nestAt(i), X = w.x - a.x, Y = w.y + 1.2 - a.y, Z = w.z - a.z, t = cl((X * dx + Y * dy + Z * dz) / L2, 0, 1); if (Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) < 1.9 && (!best || t < best.t)) best = { t, nest: i, s }; });
      for (let k = 0; k <= 4; k++) { const t = k / 4, q = { x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t }, x = q.x, z = q.z; const w = shove(s.c, q, .05, .1); if (w && w.nest === undefined && Math.hypot(q.x - x, q.z - z) > .01) { if (!best || t < best.t) best = { t, wall: w, s }; break; } } } return best;
  }
  // who is worth aiming at: near the middle of the picture, not too far
  aim(p, yaw, far = 60, wide = .5, ka = 26) { let best = null, m = 1e9; const f = (x, y, z, o) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > far || d < .6) return; const a = Math.abs(wrap(Math.atan2(-dx, -dz) - yaw)); if (a > wide) return; const s = a * ka + d; if (s < m) { m = s; best = { x, y, z, d, ...o }; } }; for (const s of this.sites.values()) { if (s.d > s.c.R + far) continue; for (const z of s.dead) if (z.hp > 0 && !(z.rise > .4)) f(z.x, z.y + (z.kind === 'crawl' ? .42 : 1.15) * z.tall, z.z, { e: z }); s.P.nests.forEach((_, i) => { if (s.c.st.nests[i]) { const w = s.nestAt(i); f(w.x, w.y + 1.2, w.z, { e: { nest: i, s } }); } }); } return best; }

  // ---- the rot: where the dead come up. Only a blade or an arrow breaks it ----
  nests(near) {
    const P = [], C = [], I = [], S = LITE ? 9 : 14, add = (path, r, col, glow) => { const m = path.length, base = P.length / 3; for (let i = 0; i < m; i++) { const p = path[i], d = v().subVectors(path[Math.min(m - 1, i + 1)], path[Math.max(0, i - 1)]).normalize(), a = v(d.y + .01, d.z, d.x).cross(d).normalize(), b = v().crossVectors(d, a); for (let k = 0; k < 7; k++) { const t = k / 7 * TAU, q = p.clone().addScaledVector(a, Math.cos(t) * r(i / (m - 1))).addScaledVector(b, Math.sin(t) * r(i / (m - 1))); P.push(q.x, q.y, q.z); C.push(...col, glow); } } for (let i = 0; i < m - 1; i++) for (let k = 0; k < 7; k++) { const a = base + i * 7 + k, b = base + i * 7 + (k + 1) % 7; I.push(a, b, a + 7, b, b + 7, a + 7); } };
    const ball = (c, r, col, glow) => add(Array.from({ length: 6 }, (_, i) => c.clone().add(v(0, (i / 5 - .5) * 2 * r, 0))), t => r * Math.sqrt(Math.max(.004, 1 - (t * 2 - 1) ** 2)), col, glow); let q = 9; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < S; i++) { const a = i / S * TAU + r() * .4, L = 1.9 + 1.6 * r(), h = 1.1 + 1.5 * r(), w = (r() - .5) * 1.6, n = 9; add(Array.from({ length: n }, (_, k) => { const t = k / (n - 1), e = a + w * t * t; return v(Math.cos(e) * (.15 + L * t ** 1.3), Math.max(-.12, h * (1 - t) ** .8 * (.6 + .7 * Math.sin(PI * Math.min(1, t * 1.4))) + .10 * Math.sin(t * 14 + i)), Math.sin(e) * (.15 + L * t ** 1.3)); }), t => .30 * (1 - t) ** .7 + .03, [.085, .060, .075], 0); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3, h = 2.1 + 1.1 * r(); add(Array.from({ length: 8 }, (_, k) => { const t = k / 7; return v(Math.cos(a + t * 2.4) * (.55 - .30 * t + .5 * t * t), h * t, Math.sin(a + t * 2.4) * (.55 - .30 * t + .5 * t * t)); }), t => .24 * (1 - t * .9) + .012, [.11, .07, .09], 0); }
    void ball;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); this.rootG = g;
    this.roots = Array.from({ length: LITE ? 5 : 8 }, () => { const u = { uHit: { value: 0 }, uGo: { value: 1 } }, m = patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'nest', ink: true, vivid: true, uniforms: u, vhead: 'attribute vec4 aC; varying vec4 vC; varying vec3 vP0; uniform float uHit,uGo;', begin: 'vec3 transformed=position; vC=aC; vP0=position; float pu=.5+.5*sin(uT*2.6+position.x*1.3); transformed*=1.+aC.a*(.05*pu+.12*uHit)+uHit*.05*sin(uT*60.); transformed.xz+=vec2(sin(uT*1.3+position.y*2.),cos(uT*1.1+position.y*1.7))*.05*position.y*(1.-aC.a); transformed.y=transformed.y*uGo-(1.-uGo)*1.2;', fhead: 'varying vec4 vC; varying vec3 vP0; uniform float uHit,uGo;', color: 'float ns=texture2D(uNoise,vP0.xz*.4+vP0.y*.23).g; diffuseColor.rgb=vC.rgb*(.6+.9*ns); if(uGo<.98&&ns<(1.-uGo)*1.15) discard;', light: 'float pf=.5+.5*sin(uT*2.6+vP0.x*1.3); outgoingLight+=vC.a*vec3(.40,1.15,.14)*(.35+.65*pf)*(.6+.6*ns)+vec3(1.2,1.3,.9)*uHit*.8;' }), o = new T.Mesh(g, m); o.u = u; o.frustumCulled = false; o.visible = false; o.castShadow = true; near.add(o); o.add(this.tear(u)); return o; });
  }
  // a tear in the picture of the world itself: jagged, full of wrong colours, and eyes look out of it
  tear(u) {
    const g = new T.PlaneGeometry(1, 1), m = patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'tear', vivid: true, uniforms: u, vhead: 'varying vec2 vQ; uniform float uHit,uGo;', begin: 'vQ=position.xy+.5; vec3 c0=(modelMatrix*vec4(0.,0.,0.,1.)).xyz,tc=uCam-c0; vec3 rr=normalize(vec3(tc.z,0.,-tc.x)+1e-5); mat3 im=transpose(mat3(modelMatrix)); vec3 transformed=im*(rr*position.x*4.6*(.4+.6*uGo)+vec3(0.,(position.y+.5)*5.0*uGo-.25,0.)+normalize(tc)*.5);',
      fhead: 'varying vec2 vQ; uniform float uHit,uGo; float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }',
      color: `vec2 g=floor(vQ*vec2(30.,34.)); float tk=floor(uT*11.),ts=floor(uT*5.),yy=(g.y+.5)/34.,w=pow(sin(3.14159*clamp(yy*.96+.02,0.,1.)),.62)*8.6+(h1(vec2(g.y,tk))-.5)*4.6-(1.-uGo)*7.+uHit*3.,cx=15.+(h1(vec2(floor(g.y/3.),ts))-.5)*5.,d=abs(g.x+.5-cx); bool stray=h1(g+tk*.37)>.972&&d<w+5.;
        if(d>w&&!stray) discard; vec3 tc=vec3(.020,.004,.045); float k=h1(vec2(floor(g.x/3.),floor(g.y/2.))+ts*.71); if(k>.86) tc=vec3(.03,.95,.10); else if(k>.74) tc=vec3(.42,.02,.75); else if(k>.66) tc=vec3(.90,.02,.38); else if(k>.60) tc=vec3(.02,.70,.95); else if(mod(g.y+tk,4.)<1.) tc=vec3(.07,.02,.16);
        if(d>w-1.) tc=h1(vec2(g.y,ts+3.))>.5?vec3(.1,1.3,1.6):vec3(1.5,.1,1.1); if(d>w-2.&&d<=w-1.) tc=vec3(.01,.0,.02); if(stray) tc=h1(g*1.7+tk)>.5?vec3(.05,1.2,.15):vec3(1.3,.05,1.);
        for(int i=0;i<3;i++){ float fi=float(i),b=step(.18,fract(uT*.31+fi*.37)); vec2 e=vec2(12.+fi*3.+floor(sin(uT*.9+fi*2.)*2.),10.+fi*7.); vec2 q=g-e; if(b>.5&&q.y>=0.&&q.y<2.&&((q.x>=0.&&q.x<1.)||(q.x>=2.&&q.x<3.))) tc=vec3(2.2,1.3,.05); } diffuseColor.rgb=tc;`,
      light: 'outgoingLight=diffuseColor.rgb*1.25+vec3(1.6)*step(.45,uHit);' }), o = new T.Mesh(g, m); o.frustumCulled = false; return o;
  }
  showNests(dt) { let k = 0; for (const s of this.sites.values()) { if (s.c.kind === 'grey' || s.d > 420) continue; for (let i = 0; i < s.P.nests.length && k < this.roots.length; i++) { const st = s.c.st, g = st.nests[i] > 0 ? Math.min(1, (s.go[i] ?? 1) + dt) : Math.max(0, (s.go[i] ?? 0) - dt * 1.4); s.go[i] = g; s.jolt[i] = Math.max(0, (s.jolt[i] || 0) - dt * 4); if (s.nb[i] > 0) { s.nb[i] -= dt; if (st.nests[i] > 0) { const w = s.nestAt(i); this.px8.bar(w.x, w.y + 5.1, w.z, 2.4, st.nests[i] / TEAR); } } if (g <= 0) continue; const w = s.nestAt(i), m = this.roots[k++]; m.visible = true; m.position.set(w.x - this.org.x, w.y - this.org.y, w.z - this.org.z); m.rotation.y = i * 2.1; m.u.uGo.value = g; m.u.uHit.value = s.jolt[i]; } } for (; k < this.roots.length; k++) this.roots[k].visible = false; }

  // ---- things to carry, floating where they wait, and the sign over somebody who has something to say ----
  items(near) {
    const lathe = (pts, n = 10) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), join = L => { const P = [], C = [], I = []; for (const [g, c, w, m] of L) { if (m) g.applyMatrix4(m); const b = P.length / 3, p = g.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); C.push(...c, w); } if (g.index) for (const i of g.index.array) I.push(b + i); else for (let i = 0; i < p.count; i++) I.push(b + i); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals(); return g; }, at = (x, y, z, s = 1) => new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeScale(s, s, s));
    const gold = [.95, .58, .10], red = [.75, .06, .07], cream = [.86, .78, .60], blue = [.08, .30, .70], wood = [.30, .16, .07];
    this.shapes = {
      sign: join([[new T.CylinderGeometry(.085, .045, .34, 6), gold, .55, at(0, .30, 0)], [new T.SphereGeometry(.058, 8, 6), gold, .55, at(0, .03, 0)]]),
      jar: join([[lathe([[0, 0], [.16, 0], [.20, .10], [.18, .26], [.10, .34], [.10, .40], [.13, .42], [0, .42]]), [.55, .85, 1], .25], [new T.SphereGeometry(.15, 10, 8), [1, .35, .55], 1.1, at(0, .17, 0)], [new T.CylinderGeometry(.09, .09, .08, 8), wood, 0, at(0, .45, 0)]]),
      crown: join([[(() => { const g = new T.CylinderGeometry(.24, .21, .16, 20, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, i % 2 ? .20 : .05); return g; })(), gold, .35], [new T.TorusGeometry(.215, .025, 6, 20), gold, .2, new T.Matrix4().makeTranslation(0, -.08, 0).multiply(new T.Matrix4().makeRotationX(PI / 2))], ...[0, 1, 2, 3].map(i => [new T.SphereGeometry(.035, 6, 5), i % 2 ? red : blue, .5, at(Math.cos(i * PI / 2) * .225, -.02, Math.sin(i * PI / 2) * .225)])]),
      book: join([[new T.BoxGeometry(.34, .09, .44), red, 0], [new T.BoxGeometry(.32, .065, .45), cream, 0, at(.02, 0, 0)], [new T.BoxGeometry(.10, .10, .10), gold, .4]]),
      bread: join([[new T.SphereGeometry(.2, 10, 7).scale(1.4, .7, .8), [.62, .33, .10], 0], ...[-1, 0, 1].map(i => [new T.BoxGeometry(.03, .02, .2), cream, 0, at(i * .11, .13, 0)])]),
      letter: join([[new T.BoxGeometry(.42, .03, .28), cream, 0], [new T.CylinderGeometry(.05, .05, .02, 10), red, .2, at(0, .025, 0)]]),
      potion: join([[lathe([[0, 0], [.15, .02], [.18, .14], [.06, .27], [.06, .36], [.09, .38], [0, .38]]), [.20, .95, .45], .8], [new T.CylinderGeometry(.05, .05, .08, 8), wood, 0, at(0, .40, 0)]]),
      flower: join([[new T.SphereGeometry(.07, 8, 6), gold, .6, at(0, .3, 0)], ...Array.from({ length: 6 }, (_, i) => [new T.SphereGeometry(.09, 7, 5).scale(1, .45, 1), [.95, .55, .85], .25, at(Math.cos(i * PI / 3) * .13, .3, Math.sin(i * PI / 3) * .13)]), [new T.CylinderGeometry(.015, .02, .34, 5), [.1, .4, .08], 0, at(0, .12, 0)]]),
      hammer: join([[new T.CylinderGeometry(.03, .035, .6, 7), wood, 0], [new T.BoxGeometry(.36, .16, .16), [.35, .42, .52], .1, at(0, .32, 0)]]),
    };
    this.itemM = patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'item', ink: true, vhead: 'attribute vec4 aC; varying vec4 vC;', begin: 'vec3 transformed=position; vC=aC;', fhead: 'varying vec4 vC;', color: 'diffuseColor.rgb=vC.rgb;', light: 'outgoingLight+=vC.rgb*(vC.a*.9+.12);' });
    this.things = Array.from({ length: 12 }, () => { const m = new T.Mesh(this.shapes.sign, this.itemM); m.frustumCulled = false; m.visible = false; m.castShadow = true; near.add(m); return m; }); this.wait = [];
  }
  // shown this picture: { t: what, x, y, z, s: size }
  show(t, x, y, z, s = 1) { this.wait.push({ t, x, y, z, s }); }
  showItems() { this.things.forEach((m, i) => { const w = this.wait[i]; m.visible = !!w; if (!w) return; m.geometry = this.shapes[w.t] || this.shapes.sign; m.position.set(w.x - this.org.x, w.y - this.org.y + Math.sin(this.t * 2.4 + w.x) * .07, w.z - this.org.z); m.rotation.y = this.t * 1.6; m.scale.setScalar(w.s); }); this.wait.length = 0; }
}

// ---- one place while you are near ----
const TEAR = 9;          // how many blows a tear takes
class Site {
  constructor(W, c) {
    this.W = W; this.c = c; this.P = plan(c); this.dead = []; this.men = []; this.go = []; this.jolt = []; this.nb = []; this.mend = []; this.lit = []; this.d = 1e9; this.nt = 3; this.n = 0; const s = W.state(c), k = LITE ? 1.35 : 2.5; this.full = s.clean ? 0 : Math.round(this.P.hordes.reduce((a, h) => a + h.n, 0) * k); this.first = s.clean;
    if (!s.clean) for (const h of this.P.hordes) for (let i = 0; i < Math.round(h.n * k); i++) { const a = R1() * TAU, d = Math.sqrt(R1()) * h.r, u = h.u + Math.sin(a) * d, w = h.v + Math.cos(a) * d; if (!this.P.nests.length || s.nests[this.owner(u, w)] > 0) this.rise(u, w, false); }
    if (s.clean) this.people(false);
  }
  // every one of the dead hangs on a tear, the nearest one
  owner(u, w, open = false) { let k = -1, m = 1e9; this.P.nests.forEach((n, i) => { if (open && !(this.c.st.nests[i] > 0)) return; const d = Math.hypot(n.u - u, n.v - w); if (d < m) { m = d; k = i; } }); return k; }
  nestAt(i) { const n = this.P.nests[i], w = outWild(this.c, n.u, n.v); w.y = this.c.y; return w; }
  rise(u, w, up = true) {
    const c = this.c, r = R1(), kind = r < .035 ? 'brute' : r < .10 ? 'gaunt' : r < .22 ? 'crawl' : r < .42 ? 'husk' : r < .70 ? 'deadw' : 'dead', big = kind === 'brute', thin = kind === 'gaunt', p = outWild(c, u, w), q = { x: p.x, y: c.y, z: p.z }; shove(c, q, .5, 1.7); const L = looks(kind, R1());
    const z = { kind, ...L, x: q.x, y: c.y, z: q.z, yaw: R1() * TAU, r: big ? .95 : kind === 'crawl' ? .60 : .50, hp: big ? 9 : thin ? 3 : 1, max: big ? 9 : thin ? 3 : 1, clip: up ? 'rise' : 'sway', t: up ? 0 : R1() * 4, fk: 1, vx: 0, vz: 0, vy: 0, fade: 0, flash: 0, mad: up ? 6 : 0, rate: .8 + .45 * R1(), go: { brute: 'bruteW', gaunt: 'gauntW', crawl: 'crawlW' }[kind] || (R1() < .5 ? 'dead1' : 'dead2'), bite: big ? 'bruteS' : kind === 'crawl' ? 'crawlG' : 'grab', home: { x: q.x, z: q.z }, rise: up ? 1.9 : 0, cool: R1() * 2, id: this.n++, wait: R1() * 6, turn: 0, sp: { brute: 1.0, gaunt: 1.25, husk: .95, crawl: .7 }[kind] || .78 + .5 * R1() }; z.nest = this.owner(u, w, true); this.dead.push(z); return z;
  }
  // the people of the place. joy: they have just been freed
  people(joy) {
    const c = this.c, g = c.kind === 'grey'; this.men = this.P.folk.map((f, i) => { const p = outWild(c, f.u, f.v), kind = { woman: i % 3 === 2 ? 'granny' : 'woman' }[f.role] || f.role, L = looks(kind, (c.seed * 97 + i * .381) % 1); return { kind, role: f.role, ...L, x: p.x, y: c.y, z: p.z, yaw: wildYaw(c, f.a) + PI, yaw0: wildYaw(c, f.a) + PI, r: .38, clip: /elder|guard|king/.test(f.role) ? 'guard' : this.rest(f.role), t: R1() * 5, fk: 1, home: { x: p.x, z: p.z }, id: c.id + ':' + i, site: this, name: '', cool: R1() * 9, joy: joy ? 5 + R1() * 6 : 0, pop: joy ? -.3 - R1() * 1.6 : 1, rate: .9 + .2 * R1(), still: g, roam: !g && /child|girl|woman|man|farmer/.test(f.role) && i % 2 === 0 }; });
  }
  rest(role) { return role === 'smith' ? 'hammer' : role === 'guard' || role === 'king' ? 'guard' : 'idle'; }

  // ---- blows ----
  hurt(z, power, dx, dz, push) {
    const h = this.W.h; if (z.hp <= 0) return; z.hp -= power; z.flash = 1; z.mad = 12; z.vx += dx * push / (z.r * 2.4); z.vz += dz * push / (z.r * 2.4); const p = v(z.x, z.y + 1.1 * z.tall, z.z); h.hit?.(p, v(dx * push, 1.5, dz * push), z.hp <= 0, power);
    if (z.hp > 0) { if (z.kind !== 'brute' || power >= 3) { act(z, power >= 3 ? 'stun' : 'hit', .06); z.t = 0; z.stun = power >= 3 ? 1.3 : .5; } z.bar = 3; return; } const back = -(dx * -Math.sin(z.yaw) + dz * -Math.cos(z.yaw)) > -.1; act(z, push > 6 ? 'fly' : power > 1 ? 'spin' : back ? 'fallB' : 'fallF', .08); z.t = 0; z.out = 0; z.pop = push > 6 ? .42 : .26 + .1 * R1(); if (push > 6) z.vy = push * .42; h.felled?.(z, p); this.count();
  }
  // run over by something fast
  toss(z, V) { const s = Math.hypot(V.x, V.z); z.hp = 0; z.flash = .6; z.vx = V.x * .85 + (R1() - .5) * 5; z.vz = V.z * .85 + (R1() - .5) * 5; z.vy = cl(s * .22, 3, 11); z.spin = (R1() - .5) * 14; act(z, 'fly', .08); z.t = 0; z.out = 0; z.pop = .07 + .16 * R1(); this.W.h.felled?.(z, v(z.x, z.y + 1, z.z), true); this.count(); }
  // nothing stays but its pixels
  burst(z) { const big = z.kind === 'brute', k = (LITE ? 9 : 18) * (big ? 3 : 1); if (this.d < this.c.R + 140) this.W.px8.burst(z.x, z.y + .1, z.z, this.floor(z), pixelCols(z), k, { size: .085 * z.tall, tall: (z.kind === 'crawl' ? .6 : 1.7) * z.tall, wide: .6 * z.wide, vx: (z.vx || 0) * .55, vz: (z.vz || 0) * .55, up: 4 + Math.min(5, Math.max(0, z.vy || 0)), out: big ? 5 : 3 }); }
  chop(i, power) { const s = this.c.st, w = this.nestAt(i), h = this.W.h; s.nests[i] = Math.max(0, s.nests[i] - power); this.jolt[i] = 1; this.nb[i] = 3; if (s.nests[i] > 0) { const n = this.P.nests[i]; if (this.alive < this.full) for (let k = 0; k < (LITE ? 1 : 2); k++) { const a = R1() * TAU; this.rise(n.u + Math.sin(a) * 3.4, n.v + Math.cos(a) * 3.4); } } else this.shut(i, w); h.root?.(v(w.x, w.y + 1.1, w.z), s.nests[i] <= 0, s.nests.filter(n => n > 0).length, s.nests.length, this); for (const z of this.dead) if (Math.hypot(z.x - w.x, z.z - w.z) < 24) z.mad = Math.max(z.mad, 9); this.count(); }
  get alive() { let n = 0; for (const z of this.dead) if (z.hp > 0) n++; return n; }
  // a tear is shut: its light runs out over its part of the village, and whoever hung on it falls apart when it reaches him
  shut(i, w) { let n = 0; this.mend[i] = 1; this.lit[i] = 1; for (const z of this.dead) if (z.hp > 0 && z.nest === i) { const d = Math.hypot(z.x - w.x, z.z - w.z); z.hp = 0; act(z, 'stun', .15); z.t = 0; z.out = -Math.log(1 + d * .55 / 16) / .55 - .15 * R1(); z.pop = .06; n++; } this.gone = n; this.W.keep(this.c); return n; }
  // the last tear shut, its light all the way out: the village is free. Left over ones crumble by themselves
  count() { const s = this.c.st; if (s.clean || this.end > 0 || s.nests.some(n => n > 0)) return; for (const z of this.dead) if (z.hp > 0) { z.hp = 0; act(z, 'stun', .15); z.t = 0; z.out = -R1() * 1.6; z.pop = .2; } this.end = 1.9; }
  free() { const s = this.c.st; if (s.clean) return; s.clean = true; this.W.keep(this.c); this.wakes = 1.6; this.W.h.freed?.(this); }

  step(dt) {
    const c = this.c, W = this.W, b = W.h.bike, s = c.st, me = b.p, foot = b.free?.kind === 'foot' || b.free?.kind === 'down', y0 = me.y - .55, crowd = W.crowd, fast = !b.free && !b.suit && !b.crashed && b.grounded ? Math.hypot(b.vel.x, b.vel.z) : 0, near = this.d < c.R + 120; if (this.wakes > 0 && (this.wakes -= dt) <= 0) this.people(true); if (this.end > 0 && (this.end -= dt) <= 0) this.free(); else if (!s.clean && !(this.end > 0) && s.nests.length && !s.nests.some(n => n > 0)) this.count();
    // new ones climb out of the rot as long as it stands
    if (!s.clean && near && s.nests.some(n => n > 0) && (this.nt -= dt) < 0) { this.nt = LITE ? 1.8 : 1.0; const L = s.nests.map((n, i) => n > 0 ? i : -1).filter(i => i >= 0), i = L.sort((a, q) => { const A = this.nestAt(a), B = this.nestAt(q); return Math.hypot(A.x - me.x, A.z - me.z) - Math.hypot(B.x - me.x, B.z - me.z); })[0], n = this.P.nests[i]; if (this.alive < this.full * .75 * s.nests.filter(n => n > 0).length / s.nests.length) { const a = R1() * TAU; this.rise(n.u + Math.sin(a) * 3, n.v + Math.cos(a) * 3); } }
    const L = this.dead, odd = W.odd = (W.odd || 0) ^ 1; let k = 0, grabs = 0; const cy = foot && !b.free.fp ? b.free.cy : null, held = this.toks || 0; this.toks = 0;          // only a few come at him at once, the others wait round him in a ring and stay out of the picture's foreground
    for (let i = L.length - 1; i >= 0; i--) { const z = L[i]; const dx = me.x - z.x, dz = me.z - z.z, d = Math.hypot(dx, dz); if (z.hp <= 0) {
        z.vx *= Math.exp(-dt * (z.vy || z.y > this.floor(z) + .05 ? .3 : 7)); z.vz *= Math.exp(-dt * (z.vy || z.y > this.floor(z) + .05 ? .3 : 7)); z.x += z.vx * dt; z.z += z.vz * dt; if (z.vy || z.y > this.floor(z) + .05) { z.vy -= 15 * dt; z.y += z.vy * dt; z.yaw += (z.spin || 0) * dt; const g = this.floor(z); if (z.y <= g) { z.y = g; z.vy = 0; } } z.out += dt; tick(z, dt); z.flash = z.out > 0 && z.out < .10 ? 1 : 0; if (z.out > (z.pop || .3)) { this.burst(z); W.h.gone?.(z); L.splice(i, 1); continue; }
      } else {
        // run over
        if (fast > 7 && d < z.r + .75 && Math.abs(z.y - y0) < 1.6 && !(z.rise > 1)) { if (z.kind === 'brute' && fast < 22) { this.hurt(z, 2, -dx / d, -dz / d, 5); } else this.toss(z, b.vel); }
        const sees = d < (z.mad > 0 ? 70 : fast > 7 ? 42 : 28) && Math.abs(me.y - z.y) < 6 && !b.suit; z.mad = Math.max(0, z.mad - dt); z.cool -= dt; tick(z, dt, z.clip === z.go ? z.rate * z.sp * 1.25 : 1); let want = 0, to = z.yaw;
        if (z.rise > 0) { z.rise -= dt; if (z.rise <= 0) act(z, z.go, .3); }
        else if (z.stun > 0) z.stun -= dt;
        else if (z.clip === 'scream') { to = Math.atan2(-dx, -dz); if (z.t > 1.5) act(z, z.go, .2); }
        else if (z.clip === z.bite) { grabs++; const lt = z.kind === 'brute' ? 1.25 : .95; if (z.t < .52 && d > z.r + .55) want = 1.5; if (!z.bit && z.t > .52) { z.bit = true; if (d < z.r + 1.05 && Math.abs(me.y - .55 - z.y) < 1.4 && !b.suit) W.h.bitten?.(z, z.kind === 'brute' ? 2 : 1); } if (z.t < .4) to = Math.atan2(-dx, -dz); if (z.t > lt) { act(z, z.go, .2); z.cool = 1.6 + R1() * 2.6; z.tok = 0; } }
        else if (sees) { if (!(z.mad > 0)) { z.mad = 5; z.note = .75; if (R1() < .16) W.h.moan?.(z, d); if (z.kind === 'gaunt') { act(z, 'scream', .1); z.t = 0; for (const q of L) if (q.hp > 0 && Math.hypot(q.x - z.x, q.z - z.z) < 22) q.mad = Math.max(q.mad, 9); } } to = Math.atan2(-dx, -dz); const off = cy === null ? 9 : wrap(Math.atan2(-dx, -dz) - cy), front = Math.abs(off) > .85; if (z.tok > 0) { z.tok -= dt; if (d > 9 || !foot) z.tok = 0; else this.toks++; } else if (foot && z.cool <= 0 && d < 7 && front && held + this.toks < (LITE ? 3 : 4)) { z.tok = 5; this.toks++; } if (z.side) { to += z.side; if ((z.st -= dt) < 0) z.side = 0; } if (d < z.r + (z.cool <= 0 ? 1.05 : .72) && foot) { if (z.cool <= 0 && grabs < 3) { act(z, z.bite, .14); z.t = 0; z.bit = false; grabs++; } else act(z, 'sway', .35); } else if (z.clip === 'scream') want = 0; else if (foot && !(z.tok > 0) && d < (z.hold ||= 2.7 + 2.6 * R1()) + (front ? 0 : 3)) { const h0 = z.hold + (front ? 0 : 3); want = d < h0 - .7 ? -1.1 : 0; act(z, want ? z.go : 'sway', .35); if (!front) { const s = (off < 0 ? -1 : 1) * 5 * dt / Math.max(d, 1); z.vx -= dz * s; z.vz += dx * s; } } else { const run = z.kind === 'husk' && d < 13; want = run ? 2.5 : z.sp * (z.mad > 0 ? 1.12 : 1); act(z, run ? 'rush' : z.go, .3); } }
        else { if ((z.wait -= dt) < 0) { z.wait = 3 + R1() * 7; const far = Math.hypot(z.home.x - z.x, z.home.z - z.z); z.stroll = R1() < .45 || far > 9; z.dir = far > 9 ? Math.atan2(-(z.home.x - z.x), -(z.home.z - z.z)) : R1() * TAU; } if (z.stroll) { want = z.sp * .55; to = z.dir; act(z, z.go, .5); } else act(z, 'sway', .6); }
        z.yaw += cl(wrap(to - z.yaw) * 3, -2.2, 2.2) * dt; z.pace = lerp(z.pace || 0, want, 1 - Math.exp(-dt * 5)); const vx = -Math.sin(z.yaw) * z.pace + z.vx, vz = -Math.cos(z.yaw) * z.pace + z.vz; z.vx *= Math.exp(-dt * 6); z.vz *= Math.exp(-dt * 6); z.x += vx * dt; z.z += vz * dt;
        // they do not walk through each other, nor through walls
        if ((i & 1) === odd && near) { for (let j = i - 1; j >= 0; j--) { const q = L[j]; if (q.hp <= 0) continue; const X = z.x - q.x, Z = z.z - q.z, m = z.r + q.r + .12, e = X * X + Z * Z; if (e > m * m || e < 1e-6) continue; const l = Math.sqrt(e), f = (m - l) / l * .30; z.x += X * f; z.z += Z * f; q.x -= X * f; q.z -= Z * f; } if (foot && d < z.r + .42 && d > .01) { const f = (z.r + .42 - d) / d; z.x -= dx * f; z.z -= dz * f; }
          if (Math.abs(vx) + Math.abs(vz) > .15) { const h = shove(c, z, z.r, 1.6, away); if (h && want > 0 && !z.side) { const a = Math.atan2(-away.x, -away.z), t = wrap(a - to); if (Math.abs(t) > 1.9) { z.side = (R1() < .5 ? -1 : 1) * 1.45; z.st = 1.4 + R1(); } } } const m = Math.hypot(z.x - c.x, z.z - c.z); if (m > c.R + 18) { z.home.x = lerp(c.x, z.x, .7); z.home.z = lerp(c.z, z.z, .7); } if ((z.id + (W.t * 3 | 0)) % 3 === 0) z.y = lerp(z.y, this.floor(z), .5); } }
      const e = this.seen(z); if (e >= 0 && k < 400) { k++; crowd.draw(z, e); if (z.hp > 0 && e < 60) { const y = z.y + (z.kind === 'crawl' ? 1.05 : z.kind === 'gaunt' ? 2.75 : 2.05) * z.tall; if (z.note > 0) { z.note -= dt; if (z.note > .12 || (z.note * 18 | 0) & 1) W.px8.mark(z.x, y + .25 * ss(.75, .62, z.note), z.z, z.kind === 'brute' ? 1.6 : 1); } else if (z.bar > 0) { z.bar -= dt; W.px8.bar(z.x, y, z.z, z.kind === 'brute' ? 1.5 : .9, z.hp / z.max); } } } }
    this.folk(dt, me, foot, fast, crowd);
  }
  floor(z) { const c = this.c, d = Math.hypot(z.x - c.x, z.z - c.z); if (d > c.R - 6) return height(z.x, z.z); if (c.kind === 'ruin' || this.P.decks.length) { const t = wildTop(c, z.x, z.z, z.y + .3); if (t > c.y - 1) return Math.max(c.y, t); } return c.y; }
  // far enough in front of the camera to be drawn? Gives the distance, or -1
  seen(e) { const W = this.W, C = W.h.cam(), x = e.x - W.org.x - C.position.x, y = e.y + 1 - W.org.y - C.position.y, z = e.z - W.org.z - C.position.z, d = Math.hypot(x, y, z); if (d > (LITE ? 190 : 320)) return -1; if (d > 5) { const E = C.matrixWorld.elements, f = -(x * E[8] + y * E[9] + z * E[10]); if (f < d * .42 - 3) return -1; } return d; }
  folk(dt, me, foot, fast, crowd) {
    const c = this.c, s = c.st, W = this.W; for (const m of this.men) { if (m.pop < 1) { m.pop += dt * 1.5; if (m.pop <= 0) continue; if (!m.up) { m.up = true; W.h.back?.(m); } } const dx = me.x - m.x, dz = me.z - m.z, d = Math.hypot(dx, dz), grey = m.still && s.wave < Math.hypot(m.x - c.x, m.z - c.z) * 1.15 + 4; if (m.still && !grey && !m.woke) { m.woke = true; m.joy = 4 + R1() * 4; } m.grey = grey;
      if (!grey) { tick(m, dt, m.clip === 'walk' ? m.pace / 1.2 : m.rate); m.joy = Math.max(0, m.joy - dt); let to = m.yaw0, want = 0; const talk = W.h.talking?.() === m;
        if (talk) { to = Math.atan2(-dx, -dz); act(m, W.h.saying?.() ? NOBLE.test(m.role) ? 'tell' : 'talk' : 'idle', .25); } else if (m.once) { to = Math.atan2(-dx, -dz); act(m, m.once, .2); if (m.t > 1.7) m.once = null; } else if (m.joy > 0) { act(m, 'cheer', .25); to = Math.atan2(-dx, -dz); } else if (fast > 9 && d < 14) { m.fear = 1.2; m.dir = Math.atan2(dx, dz); } else if (d < 9 && foot) { to = Math.atan2(-dx, -dz); if (!m.greeted && d < 7) { m.greeted = 30; m.wv = 1.6; } if (m.wv > 0) { m.wv -= dt; act(m, 'wave', .25); } else act(m, m.role === 'smith' ? 'hammer' : 'idle', .3); }
        else if (m.roam) { if ((m.cool -= dt) < 0) { m.cool = 5 + R1() * 9; m.go = R1() < .6; const a = R1() * TAU, r = 4 + 9 * R1(); m.tx = m.home.x + Math.sin(a) * r; m.tz = m.home.z + Math.cos(a) * r; } const X = m.tx - m.x, Z = m.tz - m.z; if (m.go && Math.hypot(X, Z) > .6) { to = Math.atan2(-X, -Z); want = /child|girl/.test(m.role) ? 1.35 : 1.05; act(m, 'walk', .3); } else { to = m.yaw; act(m, 'idle', .4); } } else act(m, this.rest(m.role), .4);
        if (m.greeted > 0) m.greeted -= dt; if (m.fear > 0) { m.fear -= dt; to = m.dir; want = 3; act(m, 'jog', .12); } m.yaw += cl(wrap(to - m.yaw) * 5, -4.5, 4.5) * dt; m.pace = lerp(m.pace || 0, want, 1 - Math.exp(-dt * 6)); if (m.pace > .05) { m.x -= Math.sin(m.yaw) * m.pace * dt; m.z -= Math.cos(m.yaw) * m.pace * dt; const h = shove(c, m, .4, 1.6); if (h && m.go) m.go = false; } if (foot && d < .75 && d > .01) { const f = (.75 - d) / d * .5; m.x -= dx * f; m.z -= dz * f; } }
      else if (m.t > 0 && !m.set) { m.set = true; m.clip = /elder|guard/.test(m.role) ? 'guard' : 'idle'; m.t = (m.id.length * 1.7) % 9; }
      const e = this.seen(m); if (e >= 0) { m.big = m.pop < 1 ? ss(0, 1, m.pop) * (1 + .25 * Math.sin(PI * cl(m.pop, 0, 1))) : 1; if (m.pop < 1) { const T0 = m.tall, W0 = m.wide; m.tall *= m.big; m.wide *= m.big; crowd.draw(m, e); m.tall = T0; m.wide = W0; } else crowd.draw(m, e); if (m.sign && e < 60 && !W.h.talking?.()) W.show(m.sign === 1 ? 'sign' : m.sign, m.x, m.y + 2.32 * m.tall, m.z, m.sign === 1 ? 1 : .8); } }
    // what lies on the altar of a ruin
    const r = this.P.relic; if (r && c.kind === 'ruin' && s.relic && this.d < 200) { const w = outWild(c, r.u, r.v); W.show('crown', w.x, c.y + r.y + .45, w.z, 1.5); }
  }
}
