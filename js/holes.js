// Riding on roofs and straight through houses. Every building of the hill world carries the roads that were smashed through it:
// a road is a tube with a ragged edge, cut out of its walls and floors for good. The bricks fly along with you.
import * as T from '../vendor/three.module.min.js';
import { U, patch, LITE } from './shared.js';
import { solid as height, roofs, wave } from './terrain.js';

export const STOREY = 3.6;
// p in metres from the middle of the building's foot. below 0: smashed away. The edge follows the bricks
export const BORE = n => `
float rag(vec3 p){ vec3 c=floor(p/vec3(1.15,.72,1.15)+.01); return .78+.34*fract(sin(dot(c,vec3(12.9898,78.233,37.719)))*43758.5453); }
float saw(float x){ return abs(fract(x)-.5)*2.; }
// a torn edge like in a comic: big teeth and small ones, other ones every few metres along the road
float tube(vec3 p,vec4 a,vec3 b){ vec3 d=b-a.xyz,q=p-a.xyz; float t=dot(q,d)/max(dot(d,d),1e-3); vec3 o=q-d*clamp(t,0.,1.); float l=length(o); if(l>a.w*1.4) return l-a.w; vec3 f=normalize(d+vec3(1e-4,0.,0.)),u=normalize(cross(f,vec3(.05,1.,.02))),w=cross(u,f); float s=floor(dot(q,f)/7.3)*.37+a.x,g=atan(dot(o,u),dot(o,w)+1e-5)/6.28318; return l-a.w*(.74+.17*saw(g*7.+s)+.13*saw(g*11.-s*1.7)+.07*saw(g*29.+s*3.1)); }
float bore(vec3 p){ float d=1e3; ${Array.from({ length: n }, (_, i) => `if(vCa${i}.w>0.) d=min(d,tube(p,vCa${i},vCb${i}.xyz));`).join(' ')} return d; }`;
export const HOLD = (n, kind) => Array.from({ length: n }, (_, i) => `${kind === 'attribute' ? 'attribute' : 'flat varying'} vec4 ${kind === 'attribute' ? 'aC' : 'vC'}a${i},${kind === 'attribute' ? 'aC' : 'vC'}b${i};`).join(' ');
export const PASS = n => Array.from({ length: n }, (_, i) => `vCa${i}=aCa${i}; vCb${i}=aCb${i};`).join(' ');
// the attributes for n roads in each of `count` buildings
export function roads(count, n) { const L = []; for (let i = 0; i < n; i++) L.push([0, 1].map(() => new T.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage))); return L; }
export const wear = (g, L) => L.forEach(([a, b], i) => { g.setAttribute('aCa' + i, a); g.setAttribute('aCb' + i, b); });

// ---- bricks ----
class Rubble {
  constructor(scene) {
    const n = this.n = LITE ? 90 : 190, g = new T.BoxGeometry(1, 1, 1).toNonIndexed(), P = g.attributes.position, at = {}; let k = 0; for (let i = 0; i < P.count; i++) { const id = P.getX(i) + ',' + P.getY(i) + ',' + P.getZ(i), o = at[id] ||= [0, 0, 0].map(() => ((Math.sin(++k * 91.7) * 4375.5) % 1) * .26); P.setXYZ(i, P.getX(i) + o[0], P.getY(i) + o[1], P.getZ(i) + o[2]); } g.computeVertexNormals();
    this.m = new T.InstancedMesh(g, patch(new T.MeshLambertMaterial({}), { key: 'rubble', ink: true }), n); this.m.frustumCulled = false; this.m.castShadow = !LITE; this.m.receiveShadow = true; this.m.count = 0; this.m.setColorAt(0, new T.Color(1, 1, 1)); scene.add(this.m); this.L = []; this.at = 0;
  }
  burst(p, v, col, n, size, wide, wild) {
    for (let i = 0; i < n; i++) { const q = this.L.length < this.n ? (this.L[this.L.push({ p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), w: new T.Vector3(), s: new T.Vector3(), c: new T.Color() }) - 1]) : this.L[this.at = (this.at + 1) % this.n], r = Math.random, a = r() * 6.283, d = Math.sqrt(r()) * wide, z = size * (.35 + 1.3 * r() * r());
      q.p.set(p.x + Math.cos(a) * d * Math.abs(v.z) / (Math.hypot(v.x, v.z) + .1) + (r() - .5), p.y + Math.sin(a) * d, p.z - Math.cos(a) * d * v.x / (Math.hypot(v.x, v.z) + .1) + (r() - .5)); const k = .45 + .75 * r(); q.v.set(v.x * k + (r() - .5) * wild, v.y * k + (r() - .2) * wild, v.z * k + (r() - .5) * wild).addScaledVector(q.p.clone().sub(p), .9 + r() * 1.6);
      q.q.set(r() - .5, r() - .5, r() - .5, r() - .5).normalize(); q.w.set(r() - .5, r() - .5, r() - .5).multiplyScalar(17); q.s.set(z * (1 + r()), z * (.45 + .4 * r()), z * (.7 + .5 * r())); const g = .72 + .5 * r(); q.c.setRGB(col[0] * g, col[1] * g, col[2] * g); q.t = 0; q.l = 3.5 + 3 * r(); q.lie = false; }
  }
  update(dt, org) {
    const L = this.L, m = this.m; if (!L.length) { m.count = 0; return; } this.f = (this.f || 0) + 1; const Q = Rubble.Q, M = Rubble.M, A = Rubble.A, B = Rubble.B; let live = 0;
    for (let i = 0; i < L.length; i++) { const q = L[i]; q.t += dt; if (!q.lie) { q.v.y -= 17 * dt; q.v.multiplyScalar(1 - .25 * dt); q.p.addScaledVector(q.v, dt); const a = q.w.length(); if (a > .01) q.q.premultiply(Q.setFromAxisAngle(A.copy(q.w).multiplyScalar(1 / a), a * dt)); if (q.v.y < 0 && (i + this.f) % 2 === 0) { const h = height(q.p.x, q.p.z) + q.s.y * .4; if (q.p.y < h) { q.p.y = h; q.v.set(q.v.x * .55, -q.v.y * .32, q.v.z * .55); q.w.multiplyScalar(.6); if (q.v.lengthSq() < 5) q.lie = true; } } }
      const k = Math.max(0, Math.min(1, (q.l - q.t) / .5)) * Math.min(1, .25 + q.t * 5); if (k > 0) live++; m.setMatrixAt(i, M.compose(A.copy(q.p).sub(org), q.q, B.copy(q.s).multiplyScalar(k + 1e-4))); m.setColorAt(i, q.c); }
    m.count = L.length; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; if (!live) L.length = 0;
  }
}
Rubble.Q = new T.Quaternion(); Rubble.M = new T.Matrix4(); Rubble.A = new T.Vector3(); Rubble.B = new T.Vector3();

// ---- him and the buildings ----
const houseRoof = (h, x) => h.y + h.h * (1 + .62 * (1 - Math.abs(x - h.x) / (.58 * h.w)));
export class Holes {
  constructor(h) { this.h = h; this.bits = new Rubble(h.scene); this.near = []; this.in = null; this.next = 0; roofs.on = (x, z, y) => this.top(x, z, y); }
  // the highest roof under this point that he is not far below of; inside a tall block also the storey he came in on
  top(x, z, y) {
    let t = this.h.town.roof(x, z, y, this.in); for (const h of this.near) if (Math.abs(x - h.x) < .58 * h.w && Math.abs(z - h.z) < .56 * h.d) { const r = houseRoof(h, x); if (y + 1.8 > r && r > t) t = r; } return t;
  }
  inside(o, p, e = 0) { return Math.abs(p.x - o.x) < o.w / 2 + e && Math.abs(p.z - o.z) < o.d / 2 + e; }
  color(o) { if (!o.house) return this.h.town.wall(o); const c = this.h.ground.pal.wall[o.c * 7 % 1 < .68 ? 0 : 1]; return [c[0] * .9, c[1] * .9, c[2] * .9]; }
  // where he first touches it: houses are looked for on every metre of the way
  find(w0, p) {
    const n = w0.distanceTo(p) < 40 ? Math.min(6, Math.max(1, Math.ceil(w0.distanceTo(p) / 1.5))) : 1, q = this.q ||= p.clone();
    for (let i = 1; i <= n; i++) { q.lerpVectors(w0, p, i / n); for (const h of this.near) if (this.inside(h, q, .5) && q.y < houseRoof(h, q.x) - 1.2 && q.y > h.y - 2) return h; } q.copy(p); const b = this.h.town.hit(p); return b && p.y < b.y + b.h - 1.2 ? b : null;
  }
  update(dt, b, on, org) {
    const p = b.p, G = this.h.ground, town = this.h.town; this.near.length = 0; if (on) for (const q of G.near) if (q.house && !q.hide && Math.abs(q.x - p.x) < 34 && Math.abs(q.z - p.z) < 34) this.near.push(q); this.bits.update(dt, org);
    const w0 = this.w0 ||= p.clone(); if (on && !b.crashed && b.free?.kind !== 'foot' && b.free?.kind !== 'down') { let o = this.in; if (o) this.go(b, o, dt); if (!this.in) { o = this.find(w0, p); if (o) this.enter(b, o, this.q); } } else if (this.in) this.leave(b, this.in, false); w0.copy(p); { const o = this.in || (on && b.free ? town.hit(p) : null); town.peek(o && !o.house && town.open(o) ? o : null, p, org); U.uRoomN.value = on && town.laid ? town.laid.length : 0; }
  }
  enter(b, o, q) {
    const s = b.vel.length(), d = (this.d ||= b.vel.clone()).copy(b.vel); if (s < 2) d.set(0, 0, -1).applyQuaternion(b.q); d.normalize(); const back = Math.min(12, Math.max(0, Math.min(Math.abs(d.x) > .01 ? (q.x - o.x + Math.sign(d.x) * o.w / 2) / d.x : 99, Math.abs(d.z) > .01 ? (q.z - o.z + Math.sign(d.z) * o.d / 2) / d.z : 99))), E = q.clone().addScaledVector(d, -back);
    // he is inside already (got off in here and on again, or was put here): nothing breaks
    const quiet = !o.house && this.h.town.open(o) && this.inside(o, q, -2.5); if (quiet) E.copy(q);
    this.in = o; this.t = 0; this.k = o.n = ((o.n ?? -1) + 1) % (o.house ? 2 : 3); const g = height(q.x, q.z); let fl = 0; o.floor = -1e9;
    // on wheels, high up: he rides along the storey he came in on, or a lower one if he comes in falling hard
    if (!o.house && !b.suit && !b.free && q.y - g > 3.4) { const k = Math.floor((q.y - .4 - o.y) / STOREY) - Math.max(0, Math.floor((-b.vel.y - 9) / 8)); if (k > 0 && o.y + k * STOREY > g + 1) { fl = k * STOREY; o.floor = o.y + fl; } }
    const r = o.house ? 2.55 : 4.5; this.A = E.clone().addScaledVector(d, -3); this.d0 = d.clone(); this.r = r; this.fl = fl; this.write(o, p2(this, b, d, 2)); if (!o.house && !fl) this.h.town.lay(o); if (quiet) return; this.wall(b, E, d, o, 1); const h = this.h; h.shake(o.house ? .55 : .9); h.word(o.house ? ['Crash!', 'Blam!'] : ['Kaboom!', 'Krash!', 'Blam!'], E); if (!o.house) { h.kick(); h.impact(1); } for (const m of [b.vel, b.hip.v, b.chest.v]) m.multiplyScalar(o.house ? .94 : .95); h.add(o.house ? 500 : 1200, o.house ? 6 : 12, o.house ? 'House call' : 'Straight through');
  }
  // the wall breaks: bricks, glass, dust
  wall(b, at, d, o, k) {
    const h = this.h, s = Math.min(75, b.vel.length()), v = d.clone().multiplyScalar(s * (k > .9 ? .62 : 1.02)), c = this.color(o), big = !o.house, few = LITE ? .55 : 1; this.bits.burst(at, v, c, Math.round((big ? 62 : 34) * few), big ? .44 : .30, this.r * .8, big ? 13 : 9); this.bits.burst(at, v, [.52, .50, .47], Math.round((big ? 18 : 8) * few), .34, this.r * .7, 14);
    const f = v.clone().multiplyScalar(.45); h.fx.add(5, at, v, big ? .20 : .14, 1.7, big ? 16 : 8, 18); h.fx.add(10, at, f, big ? 1.5 : 1, 1.3, big ? 9 : 6, big ? 12 : 8); h.fx.add(0, at, f, .4, 1, 14, 12); const u = big ? 1 : .8; h.snd.play('stone', .75 * u, .9); h.snd.play('planks', .6 * u, .85, .04); h.snd.play('pane', (big ? .55 : .32), 1, .07); if (big) h.snd.play('clang', .22, .8, .12);
  }
  write(o, B) { const y = o.house ? o.y : o.y; if (!o.house) this.h.town.road(o, this.k, this.A, B, this.r, this.fl); else { (o.cut ||= [])[this.k] = [this.A.x - o.x, this.A.y - y, this.A.z - o.z, this.r, B.x - o.x, B.y - y, B.z - o.z, 0]; this.h.ground.road(o); } }
  go(b, o, dt) {
    this.t += dt; const v = b.vel, s = v.length(), d = this.d.copy(v); if (s < 2) d.copy(this.d0); else d.normalize(); const p = b.p;
    if (!this.inside(o, p, o.house ? .3 : 0) || p.y > (o.house ? houseRoof(o, p.x) : o.y + o.h) + .5) return this.leave(b, o, true);
    // he has turned: a new piece of road begins here
    if (!o.house && d.dot(this.d0) < .90 && p.distanceTo(this.A) > 7) { this.k = o.n = (o.n + 1) % 3; this.A = p.clone().addScaledVector(this.d0, -1); this.d0.copy(d); } this.write(o, p2(this, b, d, 2));
  }
  leave(b, o, loud) { const d = this.d.copy(b.vel); if (d.lengthSq() < 4) d.copy(this.d0); d.normalize(); this.write(o, b.p.clone().addScaledVector(d, 3.5)); if (loud && this.t > .02) this.wall(b, b.p.clone().addScaledVector(d, 1), d, o, .8); this.in = null; o.floor = -1e9; if (loud) this.h.shake(.35); }
  // someone on foot: is this point inside a road through a tall block?
  open(o, p) { return !o.house && this.h.town.free(o, p); }
  // the inside is one open hall: its walls hold him from within as well, except where he broke through
  hollow(o, p) { return !o.house && this.h.town.open(o) && this.inside(o, p); }
}
const p2 = (S, b, d, a) => b.p.clone().addScaledVector(d, a + Math.min(4, b.vel.length() * .05));
