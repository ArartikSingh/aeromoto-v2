// The speedboat: how it rides (sail) and what it looks like (buildBoat). A light hull that skims the water, far faster than anything
// on wheels: it jumps off the swell and off every ramp, leans into its turns and slides wide in them when you brake.
import * as T from '../vendor/three.module.min.js';
import { surf, surfNormal, seaAt, sandAt, height, boostAt } from './terrain.js';
import { shoreS, afloat, coast } from './shore.js';
import { swell } from './swell.js';
import { U } from './shared.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt);
const G = 21, DRAFT = .62, SPINE = .42, UP = v(0, 1, 0), AX = v(1, 0, 0), AZ = v(0, 0, 1), q1 = new T.Quaternion(), n = v(), a = v(), g = { x: 0, y: 0, z: 0 };
const wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
// metres a second: plain and with nitro. 200 is 720 km/h, 350 is 1260
export const KNOTS = { top: b => Math.max(170, b.top * 1.33), nitro: 150 };
const solid = (x, z) => { if (!coast.on) return 0; const s = shoreS(x, z); return s > 60 ? afloat(x, z, s) : 0; };        // a floating ramp or an island: something harder than water

export function sail(b, dt) {
  const I = b.input, V = b.vel; let H = b.hull;
  if (!H) { a.set(0, 0, -1).applyQuaternion(b.q); const s = Math.hypot(V.x, V.z); H = b.hull = { yaw: s > 3 ? Math.atan2(-V.x, -V.z) : Math.atan2(-a.x, -a.z), pitch: Math.asin(clamp(a.y, -1, 1)), roll: 0, wp: 0, push: 0, side: 0, duck: 0, wd: 0, pre: 0, hard: 0 }; }
  b.tick = (b.tick | 0) + 1; const air = !b.grounded, s0 = Math.hypot(V.x, V.z), top = KNOTS.top(b);
  // ---- helm ----
  const st = b.steerIn || 0, w = clamp(I.steer, -1, 1), d = dt * (w * st >= 0 && Math.abs(w) > Math.abs(st) ? 5.2 : 9); b.steerIn = st + clamp(w - st, -d, d);
  const go = !air && I.drift && Math.abs(b.steerIn) > (b.sliding ? .10 : .25) && s0 > 12; if (go) { if (!b.sliding) b.slideT = 0; b.slideT += dt; } else if (b.sliding && b.slideT > .7) b.events.push({ t: 'slide', time: b.slideT }); b.sliding = go; b.slide = lerp(b.slide || 0, go ? 1 : 0, ease(6, dt)); b.hold = lerp(b.hold ?? 1, air && b.air > .2 ? .40 : 1, ease(12, dt));
  b.turn = b.steerIn * 80 / (s0 + 16) * clamp(s0 / 6, 0, 1) * b.hold * (1 + .9 * clamp((s0 - 60) / 90, 0, 1)) * (1 + .55 * b.slide); H.yaw -= b.turn * dt; b.steer = b.steerIn * .45;
  const fx = -Math.sin(H.yaw), fz = -Math.cos(H.yaw), rx = -fz, rz = fx;
  // ---- the engines, and water that lets the hull slip sideways a little before it bites ----
  let f = V.x * fx + V.z * fz, l = V.x * rx + V.z * rz; const l1 = l * Math.exp(-(air ? 1.2 : 3.6 - 2.3 * b.slide) * dt); f = Math.sign(f || 1) * Math.sqrt(Math.max(0, f * f + (l * l - l1 * l1) * .9)); l = l1;
  const nitro = b.wantBoost(I), gift = !nitro && b.burst > 0, was = f; b.burst = Math.max(0, b.burst - dt);
  if (nitro) b.boost = Math.max(0, b.boost - dt / 2.4); else if (!air) { b.boost = Math.min(1, b.boost + dt * .16 + (b.bank || 0)); b.bank = 0; } b.nitroT = Math.max(0, (b.nitroT || 0) - dt);
  if (nitro && !b.wasOn && !b.nitroT) { b.nitroT = 1.1; f += (air ? 14 : 34) * Math.min(1, .35 + b.boost); b.events.push({ t: 'nitro' }); } b.wasOn = nitro;
  const most = top + (nitro || gift ? KNOTS.nitro : 0); if ((nitro || gift) && f < most) f = Math.min(most, f + (air ? 46 : 120) * dt); else if (!air && I.gas > .05 && f < top) f = Math.min(top, f + 64 * I.gas * Math.min(1, .25 + (top - f) / 40) * dt); else if (!air && f > top) f = Math.max(top, f - Math.min(70, (f - top) * .8 + 6) * dt);
  if (!air) { if (I.brake > .1) f -= (f > 0 ? 78 * (1 - .75 * b.slide) : 10) * I.brake * dt; if (I.gas < .05 && !nitro) f -= f * .32 * dt; f = Math.max(f, -9); } else f *= 1 - .00012 * f * dt;
  V.x = fx * f + rx * l; V.z = fz * f + rz * l;
  // ---- water, ramps and air ----
  const x = b.p.x + V.x * dt, z = b.p.z + V.z * dt, y0 = b.p.y - .55; if (!(b.tick % 3)) b.wet = seaAt(x, z, b.p.y);          /* asked often: at full speed the shore is only a moment away */ let hard = solid(x, z) > .02 || b.wet < .5; b.p.x = x; b.p.z = z;
  const calm = 1 / (1 + (s0 / 105) ** 2), S = surf(x, z, y0); surfNormal(x, z, S, hard ? 1.2 : 3, n); if (n.y < .88) hard = true;          /* water never stands this steep: that is a bank */ const sw = hard ? 0 : calm * swell(x, z, U.uT.value - b.acc, b.wet, g), top_ = S + sw + DRAFT; let sx = -n.x / n.y, sz = -n.z / n.y; { const m = Math.hypot(sx, sz); if (hard && m > .55) { sx *= .55 / m; sz *= .55 / m; } } if (!hard) { sx += g.x * calm; sz += g.z * calm; }
  let vs = sx * V.x + sz * V.z + (hard ? 0 : g.y * calm); if (hard) vs = Math.min(vs, 66 + .06 * s0);      /* ramps throw high, but not into space */ const over = b.p.y - top_, rel = V.y - vs; let on = over < (air ? 0 : .30) && (rel < 6 || over < -.05);
  if (hard && over < -1.6) { b.p.y += (8 + .62 * s0) * dt - V.y * dt; V.y = Math.max(V.y, Math.min(60, .4 * s0)); on = true; }          /* the back of a ramp: up and over it, not straight to the top */
  else if (hard && over <= .02) { if (rel < -3 && air) b.events.push({ t: 'land', v: -rel, front: false, air: b.air }); if (rel < 0) V.y = vs; b.p.y = top_; on = true; if (!H.hard) b.rough = 2; }
  else if (over < 0 || !air) { const up = clamp(240 * -over - 25 * rel + G, 0, 5200); if (air && over < 0 && rel < -3) { b.events.push({ t: 'land', v: -rel, front: false, air: b.air }); H.wd -= clamp(-rel * .07, 0, 3.2); if (rel < -16 && s0 > 60) V.y += -rel * .10; } V.y += (up - G) * dt; }
  else V.y -= G * (1 + .5 * clamp(b.air - .8, 0, 1)) * dt;
  H.hard = hard; V.y = Math.min(V.y, 66 + .06 * s0); b.p.y += V.y * dt; if (over < -3) { b.p.y = top_ - 3; if (V.y < vs) V.y = vs; }
  // a hop: hold it to press the hull down, let go and it jumps
  if (I.preload && on) H.pre = Math.min(1, H.pre + dt * 3); else { if (H.pre > .15 && on) { V.y = Math.max(V.y, vs) + 17 * H.pre; on = false; b.events.push({ t: 'pop', k: H.pre }); } H.pre = 0; } b.pre = H.pre;
  // ---- attitude ----
  const uphill = Math.atan(sx * fx + sz * fz), bank = Math.atan(sx * rx + sz * rz); H.push = lerp(H.push, clamp((f - was) / dt / 90, -1, 1), ease(5, dt));
  if (on) {
    const trim = .045 + .10 * clamp(H.push, -.7, 1) + .05 * Math.min(1, s0 / 90) - .10 * H.pre, want = (hard ? uphill : uphill * (s0 > 120 ? .7 : 1)) + (hard ? 0 : trim), P = wrap(H.pitch); H.pitch = P; H.wp = lerp(H.wp, (want - P) * (hard ? 20 : 9), ease(hard ? 40 : 14, dt)); H.pitch += H.wp * dt;
    H.roll = lerp(H.roll, -bank + b.steerIn * .46 * clamp(s0 / 45, 0, 1) * (1 + .35 * b.slide), ease(7, dt));
  } else {
    if (!(b.tick % 12)) b.spot(); const near = b.eta < .55, L = near ? 0 : clamp(I.lean, -1, 1);
    if (Math.abs(L) > .1) H.wp = lerp(H.wp, -L * 5.6, ease(8, dt)); else { const S1 = b.landN, sl = near ? Math.atan(-(S1.x * fx + S1.z * fz) / Math.max(S1.y, .2)) + .10 : clamp(Math.atan2(V.y, Math.max(20, s0)) * .55 + .08, -.45, .55), e = wrap(sl - H.pitch); H.wp = lerp(H.wp, clamp(e * (near ? 9 : 4.5), -9, 9), ease(near ? 16 : 6, dt)); }
    H.pitch += H.wp * dt; H.roll = lerp(H.roll, near ? 0 : w * .62, ease(near ? 7 : 4, dt)); b.spinX += H.wp * dt;
  }
  b.q.setFromAxisAngle(UP, H.yaw).multiply(q1.setFromAxisAngle(AX, H.pitch)).multiply(q1.setFromAxisAngle(AZ, -H.roll)); b.roll = H.roll; b.w.set(0, 0, 0); b.slipSide = l;
  // ---- the one at the wheel: knees give on a landing, the body leans against the pull of the engines ----
  H.wd += ((on ? 0 : -.25) - H.duck) * 150 * dt - H.wd * 17 * dt; H.duck = clamp(H.duck + H.wd * dt, -.32, .12); H.side = lerp(H.side, clamp(b.steerIn, -1, 1), ease(6, dt)); const K = b.K.sit, la = (K.lean + 16 * Math.max(0, H.push) + 10 * (nitro ? 1 : 0) - 30 * H.duck) * Math.PI / 180, E = b.eased ||= { h: v(), c: v(), n: 0 }; E.n = 1;
  E.h.set(H.side * .05, K.h.y - .55 + H.duck * .62 - H.pre * .16, K.h.z + .05 * H.push); E.c.set(E.h.x + SPINE * (H.side * .10 - H.roll * .22), E.h.y + SPINE * Math.cos(la), E.h.z - SPINE * Math.sin(la)); b.world(E.h, b.hip.p); b.world(E.c, b.chest.p); b.hip.v.copy(V); b.chest.v.copy(V);
  // ---- book-keeping the rest of the game reads ----
  const flew = air; b.grounded = on; b.gn.copy(n); b.support = on ? 1 : 0; b.crouch = H.pre > .3; b.stand = 0; b.rough = lerp(b.rough, on ? Math.abs(rel) : 0, ease(3.5, dt)); for (const W of b.wheels) { W.on = on; W.spin = f / W.d.r; W.vx = on ? 0 : Math.abs(rel); W.dirt = -1; W.contact.copy(b.p); }
  if (on) { b.plunge = false; b.kicks = 0; if (flew && b.air > .35) b.landed(); b.air = 0; } else { if (!flew) { b.takeoffY = b.p.y; b.takeP = b.p.clone(); b.spinX = b.spinY = 0; b.airTop = b.p.y; b.eta = 9; b.events.push({ t: 'off' }); } b.air += dt; b.airTop = Math.max(b.airTop, b.p.y); }
  if (!(b.tick % 12)) { b.pad = on ? boostAt(b.p.x, b.p.z) : 0; b.wet = seaAt(b.p.x, b.p.z, b.p.y); b.sand = sandAt(b.p.x, b.p.z); b.ground = height(b.p.x, b.p.z); b.inside = 0; if (b.pad) { if (!b.padWas && f > 8) { V.x += fx * 24; V.z += fz * 24; b.events.push({ t: 'nitro', ramp: true }); } b.padWas = 1; b.burst = .5; } else b.padWas = 0; if (!(b.tick % 24)) b.suits(); if (on && !(b.tick % 240)) b.safe = { x: b.p.x, z: b.p.z, yaw: H.yaw }; }
  b.rpm = lerp(b.rpm, clamp(.20 + .62 * f / top + (on ? 0 : .22) + (nitro ? .12 : 0), .15, 1.12), ease(7, dt)); b.gear = 1; b.load = lerp(b.load, Math.max(I.gas, nitro ? 1 : 0), ease(12, dt)); b.boosting = nitro || gift;
}

// ---- the model. Nose towards -z, waterline at 0. rods, boxes and panels come from rides.js, colours are the rider's own ----
const drum = (p, q, r0, r1) => { const d = v().subVectors(q, p), o = new T.CylinderGeometry(r1, r0, d.length(), 24); o.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.normalize())); o.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); return o; };
const mix3 = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
// a skin between two curves; both ends of the hull run through the same stations, so neighbours always meet
function skin(A, B, t0, t1, k, m = 1, turn = false) { const P = [], X = []; for (let i = 0; i <= k; i++) { const t = lerp(t0, t1, i / k), p = A(t), q = B(t); for (let j = 0; j <= m; j++) P.push(...mix3(p, q, j / m)); } for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { const o = i * (m + 1) + j, c = [o, o + 1, o + m + 1, o + 1, o + m + 2, o + m + 1]; X.push(...(turn ? [c[0], c[2], c[1], c[3], c[5], c[4]] : c)); } const G1 = new T.BufferGeometry(); G1.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G1.setIndex(X); G1.computeVertexNormals(); return G1; }
const Z = t => -4.3 + 7.6 * t, up = (t, e) => Math.max(0, 1 - t) ** e;
const beam = t => .05 + 1.12 * (1 - up(t / .66, 2.1)) - .10 * Math.max(0, t - .7) / .3, rail = t => 1.04 - .26 * t + .10 * up(t / .5, 2), chineW = t => Math.max(.02, beam(t) * (.62 + .26 * Math.min(1, t / .5))), chineY = t => .14 + .60 * up(t / .52, 1.7), keelY = t => -.10 + .86 * up(t / .42, 2.3);
export function buildBoat(boat, add, M, { join, rod, pipe, box, both, loft }) {
  const P = (k, x, y) => t => [k * x(t), y(t), Z(t)], L = {}, deckY = t => rail(t) + .04, ridge = t => rail(t) + .17, half = t => beam(t) * .46, zero = () => 0, C0 = .545, C1 = .80;
  const deck = M('bdeck', 'vec3 p=vP0; float ax=abs(p.x),q=p.z+ax*.9; vec3 wh=vec3(.43,.395,.33),s=wh; float pl=step(.93,fract(ax*9.)); s=mix(s,mix(vec3(.30,.125,.045),vec3(.05,.022,.012),pl),step(.36,ax)*step(p.z,-.55)*step(ax*.62-3.35,p.z)); s=mix(s,uR4,step(ax,.27)*step(.07,ax)); s=mix(s,vec3(.045,.045,.07),step(.27,ax)*step(ax,.305)); s=mix(s,uR4,step(q,-2.95)); s=mix(s,vec3(.045,.045,.07),step(q,-2.95)*step(-3.04,q)); diffuseColor.rgb=s;', .30);
  const paint = M('bpaint', 'vec3 p=vP0; float q=p.z*.42+p.y*1.15; vec3 wh=vec3(.50,.46,.39),dk=vec3(.040,.042,.070),s=wh; s=mix(uR4*vec3(1.,.62,.62),wh,step(q,.30)); s=mix(s,dk,step(.22,q)*step(q,.30)); s=mix(s,dk,step(p.y,.24-.02*p.z)); s=mix(s,wh,step(abs(p.y-.262+.02*p.z),.016)); s=mix(s,dk,step(.93+.02-.045*p.z,p.y)*step(-3.4,p.z)); diffuseColor.rgb=s;', .22);
  const dark = M('bdark', 'diffuseColor.rgb=vec3(.050,.052,.085);', .55), steel = M('bsteel', 'float r=smoothstep(3.0,3.9,vP0.z)*step(vP0.y,.80); diffuseColor.rgb=mix(vec3(.21,.215,.245),vec3(.20,.105,.060),r); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.075,.16),smoothstep(3.70,3.78,vP0.z)*step(vP0.y,.80));', .20), glass = M('bglass', 'float f=smoothstep(.95,1.55,vP0.y); diffuseColor.rgb=mix(vec3(.015,.05,.12),vec3(.10,.34,.52),f*.8);', .06), wood = M('bwood', 'float s=fract(vP0.x*7.5+.25); diffuseColor.rgb=mix(vec3(.40,.19,.075),vec3(.055,.03,.02),step(.90,s));', .35), lamp = M('blamp', 'diffuseColor.rgb=vec3(1.,.93,.62); totalEmissiveRadiance+=vec3(1.,.85,.45)*(.55+uNight*3.);', .2), fire = M('bfire', 'float r=length(vec2(abs(vP0.x)-.50,vP0.y-.40)); diffuseColor.rgb=vec3(.03); totalEmissiveRadiance+=mix(vec3(.35,.85,1.6),vec3(1.8,.72,.16),smoothstep(.05,.24,r))*(.35+2.6*uJet);', .5);
  // hull and decks
  add(boat, join([...both(k => [skin(P(k, zero, keelY), P(k, chineW, chineY), 0, 1, 26, 2, k > 0), skin(P(k, chineW, chineY), P(k, beam, rail), 0, 1, 26, 2, k > 0)])]), paint);
  add(boat, join([...both(k => [skin(P(k, beam, rail), P(k, half, ridge), 0, C0, 16, 2, k > 0), skin(P(k, half, ridge), P(k, zero, t => ridge(t) + .035), 0, C0, 16, 1, k > 0), skin(P(k, beam, rail), P(k, () => .70, t => deckY(t) + .06), C0, C1, 6, 1, k > 0), skin(P(k, beam, rail), P(k, half, ridge), C1, 1, 5, 2, k > 0), skin(P(k, half, ridge), P(k, zero, t => ridge(t) + .035), C1, 1, 5, 1, k > 0)])]), deck);
  add(boat, join([...both(k => [skin(P(k, () => .70, t => deckY(t) + .06), P(k, () => .66, () => .30), C0, C1, 3, 1, k > 0), loft(3.29, .001, -.08, -.07, 3.31, .001, -.08, -.07)]), box(1.34, .60, .05, 0, .62, Z(C0) - .02), box(1.34, .62, .05, 0, .62, Z(C1) + .02), loft(3.26, .86, .12, .80, 3.34, .82, .16, .76), box(1.04, .16, .26, 0, 1.05, Z(C0) + .12, -.25), box(.98, .46, .16, 0, .98, 1.40, .16), ...both(k => [box(.10, .34, .30, k * .54, 1.05, 1.30)])]), dark);
  add(boat, box(1.32, .03, Z(C1) - Z(C0), 0, .30, (Z(C0) + Z(C1)) / 2), wood);
  // windscreen: five flat panes round the front of the cockpit
  { const base = [[-.98, .62], [-.80, -.14], [-.36, -.46], [.36, -.46], [.80, -.14], [.98, .62]], q = []; for (let i = 0; i < 5; i++) { const [x0, z0] = base[i], [x1, z1] = base[i + 1], h = j => j === 0 || j === 5 ? .10 : .50, y = zz => deckY((zz + 4.3) / 7.6) + (Math.abs(zz) < .5 ? .09 : .02), A = t => [lerp(x0, x1, t), y(lerp(z0, z1, t)), lerp(z0, z1, t)], B = t => { const H0 = lerp(h(i), h(i + 1), t); return [lerp(x0, x1, t) * (1 - .20 * H0), y(lerp(z0, z1, t)) + H0, lerp(z0, z1, t) + .62 * H0]; }; q.push(skin(A, B, 0, 1, 1, 1, true), skin(t => A(t).map((c, j) => c + (j === 2 ? .015 : 0)), t => B(t).map((c, j) => c + (j === 2 ? .015 : 0)), 0, 1, 1, 1, false)); } add(boat, join(q), glass); }
  // engines: two turbines through the stern, four pipes a side, scoops and a wing
  add(boat, join([...both(k => [drum(v(k * .50, .40, 3.0), v(k * .50, .40, 3.72), .25, .29), drum(v(k * .50, .40, 3.70), v(k * .50, .40, 3.98), .31, .27), ...[0, 1, 2, 3].flatMap(i => pipe([v(k * .42, 1.06, 1.98 + i * .24), v(k * .66, 1.18, 2.02 + i * .24), v(k * .88, 1.10, 2.20 + i * .24)], .052)), rod(v(k * .80, .95, 2.92), v(k * .86, 1.46, 3.16), .035), rod(v(k * .40, .98, 2.98), v(k * .40, 1.46, 3.16), .030)]), ...pipe([v(-.62, 1.02, -2.0), v(-.42, 1.16, -2.9), v(0, 1.20, -3.42), v(.42, 1.16, -2.9), v(.62, 1.02, -2.0)], .022)]), steel);
  add(boat, join([...both(k => [loft(1.92, .15, 1.06, 1.36, 2.86, .13, 1.02, 1.12).translate(k * .20, 0, 0)]), box(.86, .22, .98, 0, 1.0, 2.36)]), M('bhood', 'vec3 p=vP0; float ax=abs(p.x); vec3 s=mix(vec3(.05,.052,.085),uR4,step(1.13,p.y)); s=mix(s,uR1,step(1.13,p.y)*step(abs(ax-.20),.045)); diffuseColor.rgb=s;', .3));
  add(boat, join([...both(k => [drum(v(k * .50, .40, 3.90), v(k * .50, .40, 3.985), .24, .24)])]), fire);
  add(boat, join([loft(2.96, 1.16, 1.44, 1.47, 3.44, 1.20, 1.52, 1.545), ...both(k => [box(.04, .26, .62, k * 1.18, 1.50, 3.20)])]), M('bwing', 'vec3 p=vP0; float ax=abs(p.x); vec3 s=mix(uR4,vec3(.60,.555,.475),step(.62,ax)*step(ax,.80)); s=mix(s,vec3(.045,.045,.07),step(1.15,ax)); diffuseColor.rgb=s;', .2));
  add(boat, join([...both(k => [rod(v(k * .30, .86, -3.02), v(k * .27, .85, -3.16), .070), rod(v(k * .44, .85, -2.72), v(k * .41, .84, -2.88), .060)])]), lamp);
  // wheel and throttle
  const W = boat.wheel = new T.Group(), H = boat.lever = new T.Group(); W.position.set(-.14, 1.20, .06); W.rotation.order = 'YXZ'; W.rotation.x = -.62; { const t = new T.TorusGeometry(.17, .019, 8, 24); add(W, join([t, box(.32, .028, .018, 0, 0, 0), box(.028, .17, .018, 0, -.085, 0), rod(v(0, 0, 0), v(0, 0, -.16), .025)]), dark); } H.position.set(.40, 1.08, .16); add(H, join([rod(v(-.03, 0, 0), v(-.03, .20, 0), .014), rod(v(.03, 0, 0), v(.03, .20, 0), .014), rod(v(-.05, .21, 0), v(.05, .21, 0), .026)]), steel); boat.add(W, H); return [W, H];
}
