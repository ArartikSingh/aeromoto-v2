// What he leaves behind in the air. When he takes the wings, the machine he was on flies on without him, tumbles down ahead of
// him, catches fire and goes up in one explosion where it hits the ground, never before. Three of each kind can be on their way;
// one more takes the place of the oldest, which is far below by then, so it works as often as you like.
import * as T from '../vendor/three.module.min.js';
import { seaAt, surf, towerAt } from './terrain.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), q1 = new T.Quaternion(), ax = v(), MOST = 45;
export class Wrecks {
  // rider: whose machines these are. blast: a fireball at p of size s
  constructor(scene, rider, base, hooks) { Object.assign(this, { scene, rider, base, hooks, pool: { bike: [], buggy: [], boat: [] }, live: [] }); }
  // a copy of the machine as it is drawn right now, which never folds
  copy(kind) {
    const src = this.rider.obj[kind]; if (!src) return null; const g = src.clone(true), A = [], B = [], mats = new Map(); src.traverse(o => A.push(o)); g.traverse(o => { B.push(o); o.layers.set(0); });
    B.forEach((o, i) => { if (!o.isMesh) return; const m = A[i].material; if (!mats.has(m)) { const c = m.clone(), old = m.onBeforeCompile; c.onBeforeCompile = (s, r) => { old.call(m, s, r); if (s.uniforms.uMf) s.uniforms.uMf = { value: 1 }; }; c.customProgramCacheKey = m.customProgramCacheKey.bind(m); mats.set(m, c); } o.material = mats.get(m); o.castShadow = false; o.customDepthMaterial = undefined; });
    g.visible = false; this.scene.add(g); return { kind, g, A, B, mats, n: A.length };
  }
  take(kind) {
    const L = this.pool[kind], n = this.rider.obj[kind]?.children.length; let c = L.find(x => !x.busy); if (!c && L.length < 3) { c = this.copy(kind); if (c) L.push(c); }
    if (!c) { const old = this.live.find(w => w.c.kind === kind); if (!old) return null; old.done = true; this.live.splice(this.live.indexOf(old), 1); c = old.c; } return c;
  }
  // one spare of everything, made while nothing else is going on
  warm() { for (const k of ['bike', 'buggy', 'boat']) if (this.rider.obj[k] && !this.pool[k].length) { const c = this.copy(k); if (c) this.pool[k].push(c); return c?.g; } return null; }
  drop(e, high) {
    const kind = e.kind === 'aqua' ? 'bike' : e.kind, c = this.take(kind); if (!c) return false; let now = 0; this.rider.obj[kind].traverse(() => now++);
    if (now !== c.n) { this.scene.remove(c.g); const f = this.copy(kind); Object.assign(c, f); }          // the machine has got new parts since
    c.B.forEach((o, i) => { const a = c.A[i]; o.position.copy(a.position); o.quaternion.copy(a.quaternion); o.scale.copy(a.scale); o.visible = a.visible; }); for (const [m, n] of c.mats) { n.color?.copy(m.color); n.roughness = m.roughness; n.metalness = m.metalness; n.emissive?.copy(m.emissive); n.emissiveIntensity = m.emissiveIntensity; }
    const h = Math.max(high, 6), flat = v(e.v.x, 0, e.v.z), s = flat.length(); if (s < 1) flat.set(0, 0, -1).applyQuaternion(e.q).setY(0); flat.normalize();
    const V = e.v.clone().addScaledVector(flat, 9); V.y = Math.min(V.y, 6) - 3; this.side = -(this.side || 1); const roll = v(-flat.z, 0, flat.x);
    const T1 = v(1, 1, 1).multiplyScalar(kind === 'bike' ? this.rider.bike.scale.x || 1 : 1); c.busy = true; c.g.visible = true; c.g.scale.copy(T1); this.live.push({ c, p: e.p.clone(), q: e.q.clone(), v: V, w: e.w.clone().multiplyScalar(.3).addScaledVector(roll, -(2.2 + 2 * Math.random())).add(v(0, (Math.random() - .5) * 2, 0)), t: 0, puff: .25, side: this.side, f: flat.clone(), in: !!towerAt(e.p.x, e.p.z, e.p.y) }); return true;
  }
  // what the camera may glance at: the one on its way down, or the fire of the last one
  get sight() { const w = this.live[this.live.length - 1]; if (w && w.t > .7 && w.t < 6) return w.p; return this.age < 1.3 ? this.last : null; }
  burst(w, water = false) { w.done = true; this.age = 0; (this.last ||= v()).copy(w.p); w.c.busy = false; w.c.g.visible = false; this.hooks.blast(w.p, w.t, water); }
  clear() { for (const w of this.live) { w.c.busy = false; w.c.g.visible = false; } this.live.length = 0; }
  // b: who left it. As long as he glides, it falls away in front of him and a little to one side, so he sees it hit
  step(dt, org, b) {
    this.age = (this.age ?? 9) + dt;
    const S = b?.suit && !b.suit.dive, L = S ? Math.hypot(b.vel.x, b.vel.z) : 0;
    for (const w of this.live) {
      if (w.done) continue; w.t += dt; w.v.y = Math.max(w.v.y - 30 * dt, -150); if (S && L > 5) { w.f.lerp(ax.set(b.vel.x / L, 0, b.vel.z / L), 1 - Math.exp(-1.5 * dt)).normalize(); const d = Math.max(0, b.p.y - w.p.y), k = 1 - Math.exp(-2.6 * dt), lead = 1.12 * d + 14, off = w.side * .34 * d, X = b.p.x + w.f.x * lead - w.f.z * off, Z = b.p.z + w.f.z * lead + w.f.x * off; w.v.x += (clamp(b.vel.x + (X - w.p.x) * 1.3, -190, 190) - w.v.x) * k; w.v.z += (clamp(b.vel.z + (Z - w.p.z) * 1.3, -190, 190) - w.v.z) * k; } else { const x = Math.exp(-.12 * dt); w.v.x *= x; w.v.z *= x; } w.p.addScaledVector(w.v, dt); const s = w.w.length(); if (s > .01) w.q.premultiply(q1.setFromAxisAngle(ax.copy(w.w).divideScalar(s), s * dt));
      if ((w.puff -= dt) < 0) { w.puff = .055; this.hooks.flame(w.p, w.v, Math.min(1, w.t)); }
      const g = surf(w.p.x, w.p.z, w.p.y + 2), t = towerAt(w.p.x, w.p.z, w.p.y); if (!t) w.in = false; if (w.t > MOST) { w.done = true; w.c.busy = false; w.c.g.visible = false; continue; }          // fell for so long that nobody sees it any more
      if (w.p.y < g + .5) { w.p.y = g + .3; this.burst(w, seaAt(w.p.x, w.p.z) > .4); continue; }
      w.c.g.quaternion.copy(w.q); w.c.g.position.copy(this.base).negate().applyQuaternion(w.q).add(w.p).sub(org);
    }
    this.live = this.live.filter(w => !w.done);
  }
}
