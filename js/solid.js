// What stands in the air and on the hill is really there: the airliner's hull, wings and fin, wind turbines and their blades, the big
// wheel and the posts of the piers. Whoever rides, falls or glides into one of them glances off and keeps the bars in hand.
// Castles: castlemap.js. Villages: town.js. The giant machines: oldride.js. Trees, houses, glass towers and arch walls: main.js.
import { Vector3 as V3, Quaternion, Matrix4 } from '../vendor/three.module.min.js';
import { deck, DK, deckLocal, grown, wave, realm, surf } from './terrain.js';
import { coast, shoreS, alongShore, PIER } from './shore.js';
import { U } from './shared.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), n = new V3(), q = new V3(), r = new V3(), rel = new V3(), UP = new V3(0, 1, 0), Q = new Quaternion(), F = new V3(), NIL = new V3();
const TC = Math.cos(.35), TS = Math.sin(.35), post = y => y < 62 ? 1.9 - 1.15 * y / 62 : 2;          // how the turbines stand and how thick their masts are
const HULL = { w: 24, y: -9 };
export class Solid {
  constructor(h) { this.h = h; this.was = new V3(); this.on = false; this.cool = 0; }
  // a point at p (r wide): pushed out of a turbine's mast. For whoever walks as well
  mast(list, p, w, y0 = 0) { for (const t of list) { const dx = p.x - t.x, dz = p.z - t.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue; const y = p.y - t.y; if (y < y0 - 2 || y > 64.5 || wave.r < 1e6 && grown(t.x, t.z) < .6) continue; const d = Math.hypot(dx, dz) || .01, R = post(y) + w; if (d >= R) continue; n.set(dx / d, 0, dz / d); p.x = t.x + n.x * R; p.z = t.z + n.z * R; return t; } return null; }
  blade(t, a, b) {          // between two pictures: did he fly through a blade?
    const hx = t.x - 3.7 * TS, hz = t.z - 3.7 * TC, hy = t.y + 62.5, da = (a.x - hx) * TS + (a.z - hz) * TC, db = (b.x - hx) * TS + (b.z - hz) * TC; if (da * db > 0 || da === db) return 0; const k = da / (da - db), x = a.x + (b.x - a.x) * k - hx, y = a.y + (b.y - a.y) * k - hy, z = a.z + (b.z - a.z) * k - hz, X = x * TC - z * TS, R = Math.hypot(X, y); if (R > 31) return 0;
    if (R > 2.4) { let hit = false; for (let i = 0; i < 3; i++) { const f = -U.uT.value * .95 - t.p + i * 2.0944, along = -X * Math.sin(f) + y * Math.cos(f), off = Math.abs(X * Math.cos(f) + y * Math.sin(f)); if (along > 0 && off < 1.7 - along * .035) hit = true; } if (!hit) return 0; }
    const s = Math.sign(da) || 1, w = 26 * Math.min(1, R / 20), e = R || 1; n.set(TS * s, 0, TC * s); r.set(y / e * w * TC, -X / e * w, -y / e * w * TS); return 1;
  }
  // the airliner, seen from its own deck. p is moved; n says which way is out
  jet(p, a) {
    if (!deck.on || Math.abs(p.x - deck.p.x) > 270 || Math.abs(p.z - deck.p.z) > 270) return false; const L = deckLocal(p.x, p.z), x = L.x, z = L.z, y = p.y - deck.p.y, ax = Math.abs(x), s = Math.sign(x) || 1, f = deck.f; if (z < -DK.nose || z > 204 || y > 78 || y < -56) return false; let mx = 0, my = 0;
    const out = (X, Y) => { mx = X; my = Y; };
    if (z < DK.tail) { const w = Math.max(3, HULL.w * DK.wide(z)), kn = z < -DK.front ? cl((-DK.front - z) / (DK.nose - DK.front)) : 0, kt = cl((z - 60) / (DK.tail - 60)), d = Math.max(4, 38 * Math.sqrt(1 - kn * kn * .96) * (1 - kt * kt * .82) + kn * 14 * (1 - kn * .4) - 9), top = DK.roof(x, z), Y = y - HULL.y; if (ax < w && y < top - 1.9 && y > HULL.y - d) { if (Y >= 0) out(s * (w - ax + .4), 0); else { const e = Math.hypot(ax / w, Y / d); if (e < 1) { const k = 1.03 / Math.max(e, .2) - 1; out(x * k, Y * k); } } } }
    if (!mx && !my && ax > 20 && ax < DK.span && z > DK.wf(ax) && z < DK.wb(ax)) { const top = DK.wing(ax), low = top - 1.2 - 8 * (1 - (ax - 21) / 154 * .75); if (y < top - 1.9 && y > low) out(0, low - .3 - y); }
    if (!mx && !my && y > -4 && y < 74) { const t = (y + 4) / 78, w = 3.2 * (1 - t * .7) + .7; if (ax < w && z > 104 + 66 * t && z < 184 + 18 * t) out(s * (w - ax), 0); }
    if (!mx && !my) for (const X of [66, 118]) { const zf = DK.wf(X) - 26, cy = DK.wing(X) - 15, dx = ax - X, dy = y - cy, d = Math.hypot(dx, dy); if (z > zf && z < zf + 46 && d < 10.4) out(s * dx / (d || 1) * (10.6 - d), dy / (d || 1) * (10.6 - d)); }
    if (!mx && !my) return false; const l = Math.hypot(mx, my); p.x += -f.z * mx; p.z += f.x * mx; p.y += my; n.set(-f.z * mx / l, my / l, f.x * mx / l); return true;
  }
  wheel(a, p) {
    const W = this.h.beach()?.hub; if (!W || !coast.on || wave.r > 1e6) return false; const sx = Math.sin(W.yaw), sz = Math.cos(W.yaw), db = (p.x - W.x) * sx + (p.z - W.z) * sz; if (Math.abs(db) > 40) return false; const da = (a.x - W.x) * sx + (a.z - W.z) * sz, T = 3.1, s = Math.sign(da) || 1; if (Math.abs(db) > T && da * db > 0) return false; const lat = (p.x - W.x) * sz - (p.z - W.z) * sx, y = p.y - W.y; if (Math.hypot(lat, y) > 23.5) return false; const m = s * (T + .1) - db; if (m * s <= 0) return false; p.x += sx * m; p.z += sz * m; n.set(sx * s, 0, sz * s); return true;
  }
  posts(p, w) {
    if (!coast.on || wave.r > 1e6 || p.y - .19 * p.z > PIER.h - 1) return false; const s = shoreS(p.x, p.z); if (s < PIER.s0 || s > PIER.s1) return false; const u = alongShore(p.x, p.z), c = PIER.from + Math.round((u - PIER.from) / PIER.every) * PIER.every, d = u - c, k = PIER.s0 + 5 + Math.round((s - PIER.s0 - 5) / 10) * 10, h = s > PIER.w0 && s < PIER.w1 ? PIER.wide - .8 : PIER.half - .8, dd = d - (d < 0 ? -h : h), ds = s - k, e = Math.hypot(dd, ds) || .01, R = .5 + w; if (e >= R || k > PIER.up) return false;
    const nu = dd / e, ns = ds / e; n.set(-coast.nz * nu + coast.nx * ns, 0, coast.nx * nu + coast.nz * ns).normalize(); p.x += n.x * (R - e); p.z += n.z * (R - e); return true;
  }
  // n is the way out of the thing: he turns along it and keeps most of his speed. base: how the thing itself moves. Gives back how hard it was
  glance(b, base = NIL, keep = .93) {
    rel.copy(b.vel).sub(base); const s = rel.length(), into = -rel.dot(n); if (into <= 0) return 0; rel.addScaledVector(n, into * 1.12); let e = rel.length(); const want = s * (keep - .16 * into / Math.max(s, 1));
    if (e < s * .25) { F.set(0, 0, -1).applyQuaternion(b.q); q.crossVectors(n, UP); if (q.lengthSq() < .1) q.set(1, 0, 0); q.normalize(); if (q.dot(F) < 0) q.negate(); rel.addScaledVector(q, s * .5).addScaledVector(UP, b.suit ? s * .12 : 0); e = rel.length(); }
    if (e < want && s > 3) rel.multiplyScalar(want / Math.max(e, .1)); rel.add(base); for (const o of [b.vel, b.hip.v, b.chest.v]) o.copy(rel);
    const h = Math.hypot(rel.x, rel.z); if (b.suit) { const S = b.suit; if (h > 2) S.yaw = Math.atan2(-rel.x, -rel.z); S.pitch = cl(Math.atan2(rel.y, Math.max(h, 1)), -1.45, .9); S.sp = Math.min(S.sp, Math.max(20, rel.length())); } else if (h > 2) { F.set(0, 0, -1).applyQuaternion(b.q); b.q.premultiply(Q.setFromAxisAngle(UP, cl(wrap(Math.atan2(-rel.x, -rel.z) - Math.atan2(-F.x, -F.z)), -.45, .45))); } return into;
  }
  // after everything has moved. Gives back {t: what, k: how hard} or null
  step(dt) {
    const b = this.h.bike, p = b.p, a = this.was; this.cool -= dt; if (b.free || b.crashed || realm.on) { this.on = false; return null; } if (!this.on || a.distanceTo(p) > 40) { this.on = true; a.copy(p); return null; }
    const N = Math.min(12, Math.max(1, Math.ceil(a.distanceTo(p) / 1.1))), air = !b.grounded, list = this.h.turbines(), near = list.filter(t => Math.abs(t.x - p.x) < 50 && Math.abs(t.z - p.z) < 50 && p.y < t.y + 100), w = b.suit ? .8 : .55; let hit = null, base = NIL, from = q.copy(a).clone();
    for (let i = 1; i <= N && !hit; i++) { const c = r.lerpVectors(a, p, i / N).clone(), o = c.clone(); let t; if (near.length && this.mast(near, c, w)) hit = 'mast'; else if (near.length && air && (t = near.find(t => !(wave.r < 1e6 && grown(t.x, t.z) < .6) && this.blade(t, from, c)))) { hit = 'blade'; } else if (air && !b.aboard && this.jet(c, from)) { hit = 'jet'; base = deck.v; } else if (this.wheel(from, c)) hit = 'wheel'; else if (this.posts(c, b.kind === 'boat' ? 1.1 : w)) hit = 'post'; if (hit) { const kick = hit === 'blade' ? r.clone() : null; c.sub(o); const back = 1 - i / N; q.subVectors(p, a).multiplyScalar(back); const into = Math.min(0, q.dot(n)); c.addScaledVector(n, -into); for (const e of [b.p, b.hip.p, b.chest.p]) e.add(c); const k = this.glance(b, base); if (kick) { for (const e of [b.vel, b.hip.v, b.chest.v]) e.add(kick); if (b.suit) { b.suit.yaw = Math.atan2(-b.vel.x, -b.vel.z); } } if (b.suit) b.suit.py = null; hit = { t: hit, k: Math.max(k, kick ? 20 : 0) }; } from = o; }
    a.copy(p); if (!hit || hit.k < 4 || this.cool > 0) return null; this.cool = .3; return hit;
  }
}
