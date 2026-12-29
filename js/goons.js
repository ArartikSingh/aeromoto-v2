// Races against the riders of the P.H.O.N.E.: five to seven of them and you, from one big ring of light to the next. Whoever comes near a
// ring has it, at any height: ride through, jump over it, fly past. The goons keep to a line that is laid out beforehand, take the
// ramps that lie on it, and are never far away: how fast they are depends on how fast you have been.
import * as T from '../vendor/three.module.min.js';
import { patch, keepAlpha, LITE } from './shared.js';
import { height, surf, towerAt, jumpsNear } from './terrain.js';
import { act, tick } from './folk.js';
import { pixelLooks } from './pixels.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), hyp = Math.hypot, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, ss = t => t * t * (3 - 2 * t), R1 = Math.random;
export const R = 46, WIDE = 78, MISS = 130;                    // how near is near enough, how far beside the ring it still counts, what a missed ring costs (metres)
const STEP = 16, TALL = 30, SEG = 72, FALL = 19;

// ---- the rings ----
class Rings {
  constructor(near) {
    this.near = near; this.m = []; const mat = patch(new T.MeshBasicMaterial({ ...keepAlpha, depthWrite: false, side: T.DoubleSide }), { key: 'rings', vhead: 'attribute vec4 aG; varying vec4 vG; varying vec2 vU;', begin: 'vec3 transformed=position; vG=aG; vU=uv;', fhead: 'varying vec4 vG; varying vec2 vU;',
      // vG: 0 the wall of light, 1 the beam, 2 the arrow; which ring it is (0 the next one, 1 the one after it, 2 the last); how much it is fading
      color: `vec3 hot=vG.y>1.5?vec3(1.7,.10,.16):vG.y>.5?vec3(.95,1.15,1.35):vec3(1.7,1.25,.06); float a;
        if(vG.x<.5){ float y=vU.y,b=floor(y*7.)/7.; a=y<.045?.95:(1.-b)*(1.-b)*.46; float q=abs(fract(vU.x*36.)-.5)*.5,c=fract(y*2.6-uT*.9-q*.9); if(y>.045&&y<.72&&c<.16) a=max(a,.72*(1.-y)); if(vG.y>1.5&&y<.30&&y>.045){ float k=mod(floor(vU.x*96.)+floor(y*26.),2.); hot=mix(vec3(.03,.01,.05),vec3(1.7,1.6,1.4),k); a=.85; } if(vG.y>.5&&vG.y<1.5) a*=.42; }
        else if(vG.x<1.5){ a=(1.-vU.y)*(1.-vU.y)*(vG.y>.5&&vG.y<1.5?.22:.50)*(1.-smoothstep(.30,.5,abs(vU.x-.5))); }
        else { a=vG.y>.5&&vG.y<1.5?0.:.96; hot*=.62+.5*vU.y; if(vU.x>1.5) hot=vec3(.03,.01,.05); }
        a*=1.-vG.z; if(a<.012) discard; diffuseColor=vec4(hot,a);` });
    for (let i = 0; i < 3; i++) this.m.push(this.one(mat));
  }
  one(mat) {
    const P = [], U = [], G = [], I = [], put = (x, y, z, u, v, k) => { P.push(x, y, z); U.push(u, v); G.push(k, 0, 0, 0); return P.length / 3 - 1; };
    for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2; for (let j = 0; j < 2; j++) put(Math.sin(a) * R, j * TALL, Math.cos(a) * R, i / SEG, j, 0); if (i) { const b = i * 2; I.push(b - 2, b, b - 1, b - 1, b, b + 1); } } const wall = P.length / 3;
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a) * 5, s = Math.sin(a) * 5, i = put(-c, 0, -s, 0, 0, 1); put(c, 0, s, 1, 0, 1); put(-c, 420, -s, 0, 1, 1); put(c, 420, s, 1, 1, 1); I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } const arrow = P.length / 3;
    // an arrow that turns above the middle and points down
    for (const [w, o] of [[1.16, 2], [1, 0]]) for (const f of [0, 1]) { const S = [[0, -7.5], [6.2, 0], [2.6, 0], [2.6, 8], [-2.6, 8], [-2.6, 0], [-6.2, 0]].map(([x, y]) => { const X = x * w, Y = (y - .2) * w + .2; return f ? put(0, Y, X + (o ? 0 : .001), o, (y + 7.5) / 15.5, 2) : put(X, Y, o ? 0 : .001, o, (y + 7.5) / 15.5, 2); }); I.push(S[0], S[1], S[2], S[0], S[2], S[5], S[0], S[5], S[6], S[5], S[2], S[3], S[5], S[3], S[4]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('aG', new T.Float32BufferAttribute(G, 4)); g.setIndex(I); const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; m.layers.set(1); this.near.add(m); return { m, base: Float32Array.from(P), wall, arrow, at: null, k: -1, t: 0, out: 0 };
  }
  // ring number i stands round the point q; look: 0 next, 1 the one after, 2 the last
  set(i, q, look) {
    const o = this.m[i], a = o.m.geometry.attributes.position, g = o.m.geometry.attributes.aG; if (o.at !== q) { o.at = q; o.out = 0; if (q) { for (let n = 0; n < o.wall; n++) a.setY(n, o.base[n * 3 + 1] + Math.max(surf(q.x + o.base[n * 3], q.z + o.base[n * 3 + 2], q.y + 40) - q.y, -60) - 1); a.needsUpdate = true; } }
    if (o.look !== look) { o.look = look; for (let n = 0; n < g.count; n++) g.setY(n, look); g.needsUpdate = true; } o.m.visible = !!q;
  }
  update(dt, org) { for (const o of this.m) { const q = o.at; if (!q) { o.m.visible = false; continue; } o.t += dt; o.m.position.set(q.x - org.x, q.y - org.y, q.z - org.z); const a = o.m.geometry.attributes.position, c = Math.cos(o.t * 2.2), s = Math.sin(o.t * 2.2), up = 34 + 2.4 * Math.sin(o.t * 3.4); for (let n = o.arrow; n < a.count; n++) { const x = o.base[n * 3], y = o.base[n * 3 + 1], z = o.base[n * 3 + 2]; a.setXYZ(n, x * c + z * s, y * 1.25 + up, -x * s + z * c); } a.needsUpdate = true; if (o.out > 0) { o.out = Math.min(1, o.out + dt * 2.4); const g = o.m.geometry.attributes.aG; for (let n = 0; n < g.count; n++) g.setZ(n, o.out); g.needsUpdate = true; o.m.scale.set(1 + .5 * o.out, 1 + .6 * o.out, 1 + .5 * o.out); if (o.out >= 1) { o.out = 0; o.at = null; for (let n = 0; n < g.count; n++) g.setZ(n, 0); o.m.scale.set(1, 1, 1); o.m.visible = false; } } } }
  hide() { const g0 = this.m; for (const o of g0) { o.at = null; o.out = 0; o.m.visible = false; o.m.scale.set(1, 1, 1); const g = o.m.geometry.attributes.aG; for (let n = 0; n < g.count; n++) g.setZ(n, 0); g.needsUpdate = true; } }
}

// ---- who rides ----
// every crew: the one who talks, and the others. One line each: that is what they call out when they go past
export const CREWS = {
  swipe: { boss: 'Swipe', names: ['Swipe', 'Ping', 'Mute', 'Lag', 'Cookie'] },
  popup: { boss: 'Popup', names: ['Popup'] },
  buffer: { boss: 'Buffer', names: ['Buffer', 'Spam', 'Clickbait', 'Autoplay', 'Captcha', 'Glitch', 'Cookie'] },
};
const SHOUT = { Swipe: 'Left! No, right!', Ping: 'Ping!', Mute: '...', Lag: 'Wait... for... me', Cookie: 'Accept all!', Popup: 'Are you sure?', Buffer: 'Loading... done!', Spam: 'You have won!', Clickbait: 'You will not believe this!', Autoplay: 'Next one in 3, 2, 1', Captcha: 'I am not a robot', Glitch: 'Gl-gl-glitch!' };
const KIND = ['goon', 'goonp', 'goong'], SHIRT = [0xd23b2e, 0x2f7fb8, 0xe0a526, 0x3f9b57, 0x8a4fa8, 0xd96a8c, 0x3a8f94, 0xe07b32];

export class Rally {
  // h: ground things the story lends: house(x, z), snd, fx()
  constructor(near, h) { this.rings = new Rings(near); this.h = h; this.on = false; this.g = []; this.E = []; this.state = ''; }
  hide() { this.on = false; this.g = []; this.state = ''; this.rings.hide(); }
  // can one ride here? The bikes run over water, so only houses and towers are in the way
  free(x, z, w = 13) { for (const a of [-w, 0, w]) if (towerAt(x + a, z) || towerAt(x, z + a)) return false; return !this.h.house(x, z) && !this.h.house(x + w, z) && !this.h.house(x - w, z); }
  // the rings, down the hill. n of them, about gap metres apart, swinging from side to side by up to side metres
  course(x, z, n, gap, side, seed) {
    const P = [{ x, z, y: height(x, z), d: 0 }]; for (let i = 1; i <= n; i++) { const L = P[i - 1], ax = L.x + side * Math.sin(seed * 2.17 + i * 1.83), az = L.z - gap * (.88 + .24 * ((i * 7 + seed) % 5) / 4); let best = null, k0 = 1e9; for (let r = 0; r < 9; r++) for (const s of r ? [-1, 1] : [0]) for (const dz of [0, 46, -46]) { const X = ax + s * r * 30, Z = az + dz, k = r * 30 + Math.abs(dz) * .4 + (this.free(X, Z) ? 0 : 5000) - (jumpsNear(X, Z + 90, 60).length ? 70 : 0); if (k < k0) { k0 = k; best = { x: X, z: Z }; } } P.push({ ...best, y: surf(best.x, best.z), d: z - best.z }); } P[n].last = true; return P;
  }
  // the line of the goons: through the rings, round the houses, onto the ramps
  lay() {
    const P = this.P, D = P[P.length - 1].d + 420, n = Math.ceil(D / STEP) + 1, X = this.X = new Float32Array(n), z0 = P[0].z; let i = 1; for (let k = 0; k < n; k++) { const d = k * STEP; while (i < P.length - 1 && d > P[i].d) i++; const a = P[i - 1], b = P[i]; let x = mix(a.x, b.x, ss(cl((d - a.d) / (b.d - a.d)))); const z = z0 - d; if (k > 3) for (const J of jumpsNear(x, z - 60, 90)) if (Math.abs(J.s) < .4 && Math.abs(J.x - x) < 46) { const u = d - (z0 - J.z); if (u > -150 && u < 10) x = mix(x, J.x + u * J.s / Math.max(.5, J.c), ss(cl((u + 150) / 90))); break; } X[k] = x; }
    for (let k = 2; k < n; k++) { const z = z0 - k * STEP; if (this.free(X[k], z, 9)) continue; for (let r = 10; r < 90; r += 10) { const s = this.free(X[k] + r, z, 9) ? 1 : this.free(X[k] - r, z, 9) ? -1 : 0; if (s) { X[k] += s * r; break; } } } for (let t = 0; t < 2; t++) for (let k = 1; k < n - 1; k++) X[k] = X[k] * .5 + (X[k - 1] + X[k + 1]) * .25; for (let k = 1; k < n; k++) X[k] = cl(X[k], X[k - 1] - 17, X[k - 1] + 17);
  }
  // a soft curve through the points, without a corner at any of them
  at(d) { const X = this.X, k = cl(d / STEP, 0, X.length - 1.001), i = k | 0, t = k - i, a = X[i], b = X[i + 1], m = (b - X[Math.max(0, i - 1)]) / 2, n = (X[Math.min(X.length - 1, i + 2)] - a) / 2; return a + t * (m + t * (3 * (b - a) - 2 * m - n + t * (2 * (a - b) + m + n))); }
  // crew: who, o: { n rings, gap, side, seed, hard 0..1, flee: one of them runs away and has to be bumped that often }
  start(crew, x, z, o = {}) {
    const C = CREWS[crew]; this.hide(); this.o = { n: 9, gap: 400, side: 130, seed: 1, hard: .3, ...o }; this.P = this.course(x, z, this.o.n, this.o.gap, this.o.side, this.o.seed); this.lay(); const D = this.D = this.P[this.o.n].d, m = C.names.length; this.x0 = x; this.z0 = z; this.of = m + 1;
    this.g = C.names.map((name, i) => { const kind = KIND[(i + this.o.seed) % 3], L = pixelLooks(kind, .13 + i * .171 + this.o.seed * .07), lane = (i + (i >= m / 2 ? 1 : 0) - m / 2) * 3.7; return { ...L, col: [L.col[0], L.col[1], SHIRT[(i * 3 + this.o.seed) % SHIRT.length], L.col[3]], live: true, ov: 0, kind, name, id: 'goon' + i, clip: 'goon', t: R1(), r: R1(), fk: 1, fade: 0, flash: 0, yaw: Math.PI * 0, d: o.flee ? 70 : 1.5 - (i % 2) * 3.5, off: o.flee ? 0 : lane, to: o.flee ? 0 : lane, next: 2 + 3 * R1(), v: 0, vy: 0, air: 0, hurt: 0, hits: 0, cool: 0, side: 0, skill: mix(.86, .98 + .045 * this.o.hard, m > 1 ? 1 - i / (m - 1) : .5) }; });
    this.i = 1; this.pen = 0; this.pv = 80; this.t = 0; this.count = 4; this.state = 'count'; this.on = true; this.me = 0; this.rank = this.of; this.prev = V(x, 0, z); this.done = 0; for (const e of this.g) this.stand(e, 0); this.show(); return true;
  }
  get next() { return this.P?.[this.i] || null; }
  show() { const f = !!this.o.flee; for (let k = 0; k < 2; k++) { const q = this.P[this.i + k], s = (this.i + k) % 3; if (q && !f && this.state !== 'done') this.rings.set(s, q, q.last ? 2 : k); } }
  emit(t, o = {}) { this.E.push({ t, ...o }); }
  stand(e, dt) { const z = this.z0 - e.d, x = this.at(e.d) + e.off, g = Math.max(height(x, z), surf(x, z, (e.y || -1e9) + 1)), was = e.g ?? g; e.x = x; e.z = z; if (!dt) { e.y = g; e.vy = 0; } else { e.vy -= FALL * dt; e.y += e.vy * dt; if (e.y <= g) { e.vy = cl((g - was) / dt, -80, 27); e.y = g; if (e.air > .35 && this.near(e) < 60) this.h.snd.play('land', .25, 1.1); e.air = 0; } else e.air += dt; } e.g = g; }
  near(e) { const p = this.bp; return p ? hyp(e.x - p.x, e.z - p.z) : 1e9; }
  // gives back what happened: count, go, ring, missed, pass, bump, smash, finish, caught
  update(dt, b) {
    const E = this.E = []; if (!this.on) return E; const p = b.p; this.bp = p; this.t += dt;
    if (this.state === 'count') { const n = Math.max(0, 3 - Math.floor(this.t / .9)); if (n < this.count) { this.count = n; this.emit(n ? 'count' : 'go', { n }); } for (const e of this.g) { act(e, e.id === 'goon0' && this.t < 1.6 ? 'goonT' : 'goon', .1); tick(e, dt, 1.6); } if (n) { this.prev.copy(p); return E; } this.state = 'run'; this.t = 0; }
    const flee = this.o.flee, V0 = b.vel, sp = b.crashed ? 0 : hyp(V0.x, V0.z); this.pv += (cl(sp, 50, 128) - this.pv) * (1 - Math.exp(-dt / 5)); const base = .42 * 98 + .58 * this.pv, me = this.me = this.z0 - p.z - this.pen, end = cl((this.D - me) / 800); let ahead = 0;
    // ---- the goons ----
    for (const e of this.g) {
      const gap = e.d - (this.z0 - p.z), was = e.d; e.hurt = Math.max(0, e.hurt - dt); e.cool = Math.max(0, e.cool - dt); e.call = Math.max(0, (e.call || 0) - dt); let v;
      if (flee) { e.show = e.hurt > 0 || this.t < 5 ? 0 : ((this.t - 5) % 7) < 2.1 && gap < 260 ? 1 : 0; v = e.caught ? 0 : cl(base * .95 + cl((90 - gap) * .16, -40, 9) - e.hits * 4, 30, 150) * (b.crashed ? .5 : 1) * (e.show ? .52 : 1) * (1 - Math.min(.3, this.t * .005)); }          // and he gets tired          // every few seconds he has to stop and show off: that is when he can be had
      else { const easy = mix(.45, 1, end); v = base * e.skill + (gap > 0 ? -cl(gap * .12, 0, 34) : cl(-gap * .10, 0, mix(22, 14, this.o.hard)) * easy); if (this.state === 'done' || e.d > this.D + 60) v = Math.max(0, e.v - 40 * dt * 3); }
      if (e.hurt > 0) v *= e.hurt > .9 ? .35 : .8; e.v += (v - e.v) * (1 - Math.exp(-dt * (e.hurt > 0 ? 5 : 1.15))); e.d += e.v * dt; if (flee && !e.caught && e.d > this.D) e.d = this.D;
      if ((e.next -= dt) < 0) { e.next = 1.6 + 3.4 * R1(); e.to = cl((R1() - .5) * 34, -15, 15); if (flee) { e.next *= .6; e.to = cl((p.x - this.at(e.d) > 0 ? -1 : 1) * (4 + 15 * R1()), -17, 17); } } const o0 = e.off; e.ov = cl(e.ov + ((e.to - e.off) * 3.2 - e.ov * 3.4) * dt, -9, 9); e.off += (e.ov + e.side) * dt; e.side *= Math.exp(-dt * 3.2);
      for (const q of this.g) if (q !== e && Math.abs(q.d - e.d) < 2.6 && Math.abs(q.off - e.off) < 1.8) e.ov += (e.off >= q.off ? 1 : -1) * 22 * dt; this.stand(e, dt); const dx = (e.off - o0) / Math.max(dt, .001) + (this.at(e.d + 6) - this.at(e.d)) / 6 * e.v; e.yaw += (Math.atan2(-dx, e.v + 4) - e.yaw) * (1 - Math.exp(-dt * 9));
      act(e, e.hurt > 0 ? 'goonH' : e.air > .16 ? 'goonA' : e.show || e.call > .2 || this.state === 'done' && e.d > this.D ? 'goonT' : 'goon', .1); tick(e, dt, 1);
      // against each other
      const X = e.x - p.x, Z = e.z - p.z; if (!b.free && !b.crashed && e.cool <= 0 && Math.abs(Z) < (flee ? 5.2 : 2.3) && Math.abs(X) < (flee ? 3.8 : 1.45) && Math.abs(e.y + .6 - p.y) < (flee ? 4 : 1.9)) { const s = X >= 0 ? 1 : -1, hard = b.boosting || flee; e.cool = hard ? 1.5 : .6; e.hurt = hard ? 2.1 : .7; e.side = s * (hard ? 26 : 13); e.flash = 1; if (hard) { e.vy = 7; e.y += .1; } for (const o of [b.vel, b.hip.v, b.chest.v]) o.x -= s * (hard ? 1.2 : 2.6); e.hits++; this.emit(hard ? 'smash' : 'bump', { e }); if (flee && e.hits >= flee && !e.caught) { e.caught = true; this.state = 'done'; this.emit('caught', { e }); } }
      if (e.d >= this.D && was < this.D && !flee) e.in = ++this.done;
      const front = e.in ? true : e.d > me; if (front) ahead++; if (this.t > 3 && e.front !== undefined && e.front !== front && Math.abs(gap) < 45) { if (!front) this.emit('pass', { e }); else { e.call = 1.1; this.emit('passed', { e, say: SHOUT[e.name] }); } } e.front = front;
    }
    if (this.state !== 'done') this.rank = 1 + ahead;
    // ---- the rings ----
    const q = this.next; if (q && this.state === 'run' && !flee) {
      const a = this.prev, l = (p.x - a.x) ** 2 + (p.z - a.z) ** 2, k = l > 0 ? cl(((q.x - a.x) * (p.x - a.x) + (q.z - a.z) * (p.z - a.z)) / l) : 1, d = hyp(mix(a.x, p.x, k) - q.x, mix(a.z, p.z, k) - q.z), over = p.z < q.z, hit = d < R || over && Math.abs(p.x - q.x) < WIDE, lost = over && !hit;
      if (hit && (!q.last || over || d < 12) || lost) { if (lost) this.pen += MISS; const o = this.rings.m[this.i % 3]; if (o.at === q) o.out = .01; this.emit(lost ? 'missed' : 'ring', { q, i: this.i, of: this.o.n }); if (q.last) { this.state = 'done'; this.t = 0; this.emit('finish', { rank: this.rank, of: this.of, won: this.rank <= (this.o.top || 1) }); } else { this.i++; this.show(); } }
    }
    this.prev.copy(p); return E;
  }
  // size: in the far view everybody in the race is drawn as much larger as you are
  draw(dt, org, crowd) { this.rings.update(dt, org); if (!this.on || !crowd) return; const p = this.bp; for (const e of this.g) { if (e.gone) continue; if (this.state === 'done' && this.t > 6) { e.fade = Math.min(1, e.fade + dt); if (e.fade >= 1) { e.gone = true; continue; } } if (!p || hyp(e.x - p.x, e.z - p.z) < 900) { const a = e.tall, w = e.wide, k = this.size || 1; e.tall = (a || 1) * k; e.wide = (w || 1) * k; crowd.draw(e); e.tall = a; e.wide = w; } } }
}
