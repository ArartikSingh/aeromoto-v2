import {cel} from './anime.js';
// The rider's cape: a sheet of real cloth. Every point has weight, is held by its neighbours, is pushed by the air and
// slides off the body, the seat and the ground. It lives next to the rider, so speed is wind and hard braking swings it forward.
import * as T from '../vendor/three.module.min.js';
import { U, patch, LITE } from './shared.js';
import { surf } from './terrain.js';
export const CAPES = ['Long', 'Short', 'Torn', 'None'], CUT = [1.16, .64, 1.16, 0];
const W = LITE ? 9 : 13, H = LITE ? 11 : 17, N = W * H, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const G1 = new Float32Array(N), G2 = new Float32Array(N), RUN = new Float32Array(N), CAP = new Float32Array(20 * 8), HANG = new Float64Array(27), root = Math.sqrt;
const LOOK = { uC1: { value: new T.Color() }, uC2: { value: new T.Color() }, uCut: { value: 0 } };
// The four loops over all points and threads are small programs of their own: the phone's script engine makes fast code of those, and hardly ever of one
// very long one. They work on plain numbers only
// the air presses on the cloth, weight pulls it, and every point moves on
function push(p, o, h, hw, keep, fx, fy, fz, wx0, wy0, wz0, Xx, Xy, Xz, Ux, Uy, Uz, air, hop) {
  for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) {
    const a = (j * W + i) * 3, l = a - (i ? 3 : 0), R = a + (i < W - 1 ? 3 : 0), u = a - W * 3, d = a + (j < H - 1 ? W * 3 : 0); const ax = p[R] - p[l], ay = p[R + 1] - p[l + 1], az = p[R + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const n = root(nx * nx + ny * ny + nz * nz) || 1, id = j * W + i; nx /= n; ny /= n; nz /= n;
    const vx = (p[a] - o[a]) / h, vy = (p[a + 1] - o[a + 1]) / h, vz = (p[a + 2] - o[a + 2]) / h, g1 = G1[id], g2 = G2[id]; const wx = wx0 + Xx * g2 + Ux * g1 - vx, wy = wy0 + Xy * g2 + Uy * g1 - vy, wz = wz0 + Xz * g2 + Uz * g1 - vz, run = RUN[id], f = clamp((wx * nx + wy * ny + wz * nz + run) * air, -70, 70);
    const Fx = fx + nx * f + wx * .42, Fy = fy + ny * f + wy * .42 - (hop && p[a + 1] > -.10 ? Math.min(60, (p[a + 1] + .10) * 160) + Math.max(0, vy) * 9 : 0), Fz = fz + nz * f + wz * .42; const z0 = p[a], z1 = p[a + 1], z2 = p[a + 2]; p[a] = z0 + (z0 - o[a]) * keep + Fx * hw; p[a + 1] = z1 + (z1 - o[a + 1]) * keep + Fy * hw; p[a + 2] = z2 + (z2 - o[a + 2]) * keep + Fz * hw; o[a] = z0; o[a + 1] = z1; o[a + 2] = z2;
  }
}
// how the wind flutters at every point
function gusts(t, wt, wave) { for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const n = j * W + i; G1[n] = Math.sin(t * 9.1 + j * .55 + i * .35) + .6 * Math.sin(t * 15.7 - j * .8 + i * .9); G2[n] = Math.sin(t * 6.3 + j * .4 - i * .5); RUN[n] = Math.sin(t * wt - j * .62 + Math.sin(i * .9 + t * 1.7) * .9) * (.2 + .8 * j / H) * wave + Math.sin(t * wt * 1.9 - j * 1.15 + i * .8) * .35 * wave; } }
// the threads pull every two points they tie together back to their distance
function hold(p, I, K, R, KN, len) {
  for (let n = 0; n < KN; n++) { const e0 = n * 4, a = I[e0], d = I[e0 + 1], cj = I[e0 + 2], st = K[n], dx = p[d] - p[a], dy = p[d + 1] - p[a + 1], dz = p[d + 2] - p[a + 2], l = root(dx * dx + dy * dy + dz * dz) || 1e-6, rest = R[n] * (cj ? len : .35 + .65 * len); let e1 = (l - rest) / l * st; if (st < .3 && l > rest) continue; const pa = a < W * 3 ? 0 : 1, pd = d < W * 3 ? 0 : 1, sum = pa + pd; if (!sum) continue; e1 /= sum; if (pa) { p[a] += dx * e1; p[a + 1] += dy * e1; p[a + 2] += dz * e1; } if (pd) { p[d] -= dx * e1; p[d + 1] -= dy * e1; p[d + 2] -= dz * e1; } }
}
// nothing goes through his body and limbs (CAP), the sword and the bow on his back (HANG) or the ground
function touch(p, o, near, S, Bx, By, Bz, Xx, Xy, Xz, armed, floor, hung, blade) {
      for (let n = W; n < N; n++) { const a = n * 3; let x = p[a], y = p[a + 1], zz = p[a + 2];
        for (let k = 0; k < near; k++) { const e = k * 8, ux = CAP[e + 3], uy = CAP[e + 4], uz = CAP[e + 5]; let ex = x - CAP[e], ey = y - CAP[e + 1], ez = zz - CAP[e + 2], tt = (ex * ux + ey * uy + ez * uz) * CAP[e + 6]; tt = tt < 0 ? 0 : tt > 1 ? 1 : tt; ex -= ux * tt; ey -= uy * tt; ez -= uz * tt; const R0 = CAP[e + 7], l2 = ex * ex + ey * ey + ez * ez; if (k && l2 >= R0 * R0) continue; const l = root(l2);
          if (k === 0) { const back = ex * Bx + ey * By + ez * Bz, side = ex * Xx + ey * Xy + ez * Xz, wd = R0 * 1.42, tall = clamp(1.15 - Math.abs(tt - .30) * 1.5, .35, 1), need = Math.abs(side) < wd ? (R0 + (.052 + armed) * tall) * Math.sqrt(1 - side * side / (wd * wd)) : 0; if (Math.abs(side) < wd && back < need && back > -.35) { const q1 = need - back; x += Bx * q1; y += By * q1; zz += Bz * q1; } continue; }
          if (l < R0) { if (l < 1e-5) { ex = Bx; ey = By; ez = Bz; } const q1 = l < 1e-5 ? R0 : (R0 - l) / l; x += ex * q1; y += ey * q1; zz += ez * q1; } }
        if (hung) { const X0 = x * S - HANG[0], Y0 = y * S - HANG[1], Z0 = zz * S - HANG[2], lx = (HANG[9] * X0 + HANG[10] * Y0 + HANG[11] * Z0) * HANG[3], ly = (HANG[13] * X0 + HANG[14] * Y0 + HANG[15] * Z0) * HANG[3], lz = (HANG[17] * X0 + HANG[18] * Y0 + HANG[19] * Z0) * HANG[3]; let z1 = lz;
          if (blade) { const ax = lx - HANG[20], ay = ly - HANG[21], t1 = ax * HANG[23] + ay * HANG[24]; if (t1 > -.05 && t1 < HANG[26] && Math.abs(ax * HANG[24] - ay * HANG[23]) < .115 && z1 > HANG[22] + HANG[25] * t1 && z1 < HANG[22] + .15) z1 = HANG[22] + HANG[25] * t1; }
          if (lx > HANG[4] && lx < HANG[5] && ly > HANG[6] && ly < HANG[7] && z1 < HANG[8]) z1 = HANG[8];
          if (z1 !== lz) { const q1 = (z1 - lz) / S; x += HANG[17] * q1; y += HANG[18] * q1; zz += HANG[19] * q1; if (Math.abs(q1) > .03) { o[a] += HANG[17] * q1; o[a + 1] += HANG[18] * q1; o[a + 2] += HANG[19] * q1; } } }
        if (y < floor) { y = floor; o[a] += (x - o[a]) * .5; o[a + 2] += (zz - o[a + 2]) * .5; } p[a] = x; p[a + 1] = y; p[a + 2] = zz; }
}
export class Cape {
  constructor(scene, rider) {
    this.r = rider; this.p = new Float32Array(N * 3); this.o = new Float32Array(N * 3); this.len = CUT[0]; this.k = 1; this.c = v(); this.last = null; this.vel = v(); this.t = 0; this.acc = v(); this.S = 1;
    const g = this.g = new T.BufferGeometry(), uv = [], ix = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { uv.push(i / (W - 1), j / (H - 1)); if (i < W - 1 && j < H - 1) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); } }
    this.P = new T.Float32BufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    // Cut two unequal flight feathers from the torn cape. The cloth grid
    // stays continuous across the cut, so both tails share the same gusts.
    const torn = `
    float forkEdge=1.;
    if(uCut>1.5){
      float t=vQ.y;
      float hemCut=abs(fract(vQ.x*5.3)-.5);
      if(t>1.-.067*hemCut-.054*abs(vQ.x-.5)-.061*step(.445,hemCut))discard;
    }`;
    const m = this.m = new T.Mesh(g, patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'cape', mask: true, uniforms: LOOK, vhead: 'varying vec2 vQ;', begin: 'vec3 transformed=position; vQ=uv;', fhead: 'varying vec2 vQ; uniform vec3 uC1,uC2; uniform float uCut;',
      color: `${torn}
        float x=abs(vQ.x-.5), y=vQ.y;
        float edge=min(.5-x,1.-y);
        float fold=step(.24,x+.094*y)+step(.42,x+.06*y)+step(.13,abs(x-.22+.05*y));
        vec3 dye=mix(uC2,uC1,gl_FrontFacing?1.:.76)*(.69-.135*fold);
        vec2 seal=vec2(vQ.x-.5,1.62*(y-.341));
        float sun=step(abs(length(seal)-.183),.026)*step(.029,abs(seal.x-.32*seal.y));
        float chips=step(.81,fract(vQ.x*24.+vQ.y*31.))*step(.69,fract(vQ.y*57.));
        float trim=step(.94,y);
        diffuseColor.rgb=mix(dye,vec3(.93,.421,.075),max(sun,trim)*(1.-chips));`,
      light: `float gloss=0.; ${cel}` }));
    m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.noGhost = true; m.name = 'cape'; scene.add(m);
    // two clasps at the collar bones
    this.pins = [0, 1].map(() => { const q = new T.Mesh(new T.SphereGeometry(.026, LITE ? 8 : 14, LITE ? 6 : 10), patch(new T.MeshStandardMaterial({ color: 0xffc24a, metalness: .85, roughness: .28 }), { key: 'clasp', mask: true })); q.scale.set(1, 1, .6); q.frustumCulled = false; scene.add(q); return q; });
    this.top = [...Array(W)].map(() => v()); this.J = {}; for (const n of ['Neck', 'Head', 'Pelvis', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm', 'L_Hand', 'R_Hand', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_Foot', 'R_Foot']) this.J[n] = v();
    // which points are tied together: threads both ways, corners, and every second one so it does not crumple
    const C = []; const tie = (a, b, ci, cj, s) => C.push([a, b, ci, cj, s]); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * W + i; if (i < W - 1) tie(a, a + 1, 1, 0, 1); if (j < H - 1) tie(a, a + W, 0, 1, 1); if (i < W - 1 && j < H - 1) { tie(a, a + W + 1, 1, 1, .5); tie(a + 1, a + W, 1, 1, .5); } if (i < W - 2) tie(a, a + 2, 2, 0, LITE ? .07 : .22); if (j < H - 2) tie(a, a + 2 * W, 0, 2, .08); } this.C = C; this.I = new Int32Array(C.length * 4); this.K = new Float32Array(C.length); C.forEach(([a, d, , cj, s], n) => { this.I.set([a * 3, d * 3, cj, 0], n * 4); this.K[n] = s; }); this.R = new Float32Array(C.length); this.size(CUT[0]);
  }
  wear(a, b, cut) { LOOK.uC1.value.set(a); LOOK.uC2.value.set(b); LOOK.uCut.value = cut; if (this.cut !== cut) { this.cut = cut; if (CUT[cut]) this.size(CUT[cut]); this.last = null; } }
  // the direction every point faces, from the faces around it
  shine() {
    const A = this.P.array, q = this.g.attributes.normal, M = q.array, D = this.g.index.array; M.fill(0);
    for (let n = 0; n < D.length; n += 3) { const a = D[n] * 3, b = D[n + 1] * 3, c = D[n + 2] * 3, x = A[c] - A[b], y = A[c + 1] - A[b + 1], z = A[c + 2] - A[b + 2], X = A[a] - A[b], Y = A[a + 1] - A[b + 1], Z = A[a + 2] - A[b + 2], nx = y * Z - z * Y, ny = z * X - x * Z, nz = x * Y - y * X; M[a] += nx; M[a + 1] += ny; M[a + 2] += nz; M[b] += nx; M[b + 1] += ny; M[b + 2] += nz; M[c] += nx; M[c + 1] += ny; M[c + 2] += nz; }
    for (let n = 0; n < M.length; n += 3) { const l = root(M[n] * M[n] + M[n + 1] * M[n + 1] + M[n + 2] * M[n + 2]) || 1; M[n] /= l; M[n + 1] /= l; M[n + 2] /= l; } q.needsUpdate = true;
  }
  wide(t) { return .47 + (this.cut===2?.62:this.len>.9?.50:.26)*t**.8; }
  size(L) { this.len = L; const dy = L / (H - 1); this.C.forEach(([a, , ci, cj], n) => { const j = Math.floor(a / W) + (cj ? cj / 2 : 0), dx = this.wide(j / (H - 1)) / (W - 1); this.R[n] = Math.hypot(ci * dx, cj * dy); }); }
  // where the top edge is sewn on: from one collar bone round the back of the neck to the other
  sew() {
    const J = this.J, up = v().subVectors(J.Neck, J.Pelvis).normalize(), x = v().subVectors(J.R_UpperArm, J.L_UpperArm), S = this.S = clamp(x.length() / .40, .8, 40); x.addScaledVector(up, -x.dot(up)).normalize(); const b = v().crossVectors(x, up).normalize(); this.up = up; this.x = x; this.b = b;       // b: out of the back
    const m = this.mid = v().addVectors(J.L_UpperArm, J.R_UpperArm).multiplyScalar(.5); for (let i = 0; i < W; i++) { const u = i / (W - 1) * 2 - 1, a = u * 1.95; this.top[i].copy(x).multiplyScalar(Math.sin(a * .80) / .9999 * .178 * S).addScaledVector(b, (.146 * Math.cos(a) + .024) * S).addScaledVector(up, (.098 - .056 * Math.abs(u) ** 2.2) * S); }
  }
  hang(vel) { const s = vel.length(), d = v(0, -1, 0).addScaledVector(this.b, .45 + Math.min(2, s * .05)).normalize(), S = this.S; for (let j = 0; j < H; j++) { const w = this.wide(j / (H - 1)) / .47; for (let i = 0; i < W; i++) { const a = (j * W + i) * 3, q = this.top[i], u = q.dot(this.x) * (w - 1) * .5; for (const [n, k] of [[0, 'x'], [1, 'y'], [2, 'z']]) this.p[a + n] = this.o[a + n] = (q[k] + d[k] * j / (H - 1) * this.len * S + this.x[k] * u) / S; } } }
  // e: { on, gravity, breeze } - breeze: air that moves even when you stand
  update(b, O, dt, e) {
    const r = this.r, m = this.m, busy = r.wing.visible || b.kind === 'buggy' && !b.free && !b.suit, want = busy ? 0 : 1; this.k += clamp(want - this.k, -dt * 3.2, dt * 2.2); const show = CUT[this.cut] > 0 && this.k > .03 && !r.me && e.on !== false; m.visible = show; for (const q of this.pins) q.visible = show; if (!show) { this.last = null; return; }
    for (const n in this.J) r.B[n].getWorldPosition(this.J[n]); this.sew(); const S = this.S, p = this.p, o = this.o, c = this.mid;
    const far = !this.last || this.last.distanceTo(b.p) > 9 + b.vel.length() * dt * 2.5; if (far) { this.hang(this.gust || b.vel); this.gust = null; this.vel.copy(b.vel); this.acc.set(0, 0, 0); this.warm = 0; } (this.last ||= v()).copy(b.p);
    // speed is wind; a change of speed throws the cloth the other way
    if (dt > 1e-5) { const a = v().subVectors(b.vel, this.vel).divideScalar(dt).clampLength(0, b.free?.kind === 'foot' ? 15 : 42); this.acc.lerp(a, 1 - Math.exp(-dt * 14)); } this.vel.copy(b.vel); this.t += dt; const s = b.vel.length(), blow = 24 * (1 - Math.exp(-s / 22)), wind = v().copy(b.vel).multiplyScalar(s > .01 ? -blow / s : 0); const hop = b.free?.kind === 'foot' && !b.free.big; if (hop) wind.y *= .3; /* on foot the hem may lift and stream, but nothing throws it over his shoulder */ if (e.breeze) wind.add(e.breeze); wind.addScaledVector(this.b, .5 * blow * clamp(1 - Math.abs(wind.dot(this.b)) / (blow + .1), 0, 1) * .35);
    const g = e.gravity ?? 9.8, fx = -this.acc.x * .55, fy = b.free?.kind === 'foot' && !b.free.big ? Math.min(-g - this.acc.y * .62, -4.5) : -g - this.acc.y * .62, fz = -this.acc.z * .55, steps = clamp(Math.ceil(dt * 120), 1, LITE ? 2 : 4), h = Math.min(dt, .04) / steps, its = LITE ? 4 : 6, air = 1.55, rough = .10 * blow + .25, wave = .55 * blow + .4, wt = 5 + .42 * blow;
    const J = this.J, ends = (n, q, R) => [J[n].x - c.x, J[n].y - c.y, J[n].z - c.z, J[q].x - c.x, J[q].y - c.y, J[q].z - c.z, R * S].map(k => k / S); const sole = l => { const q = ends(l + '_Calf', l + '_Foot', .105); for (const i of [3, 4, 5]) q[i] += (q[i] - q[i - 3]) * .22; return q; };          // down to the sole: a sprinting boot comes up right behind him
    const caps = [ends('Neck', 'Pelvis', .180), ends('L_UpperArm', 'R_UpperArm', .128), ends('L_UpperArm', 'L_Forearm', .112), ends('R_UpperArm', 'R_Forearm', .112), ends('L_Forearm', 'L_Hand', .10), ends('R_Forearm', 'R_Hand', .10), ends('L_Thigh', 'L_Calf', .108), ends('R_Thigh', 'R_Calf', .108), sole('L'), sole('R'), ends('Head', 'Head', .185)];
    if ((b.kind === 'bike' || b.kind === 'aqua') && !b.free && !b.crashed) { const q = r.now.q, at = (x, y, z) => v(x, y - .55, z).applyQuaternion(q).add(r.now.p).sub(O).sub(c); for (const [A, B, R] of [[at(0, .84, -.15), at(0, .88, .45), .125], [at(0, .88, .45), at(0, .98, .98), .10]]) caps.push([A.x, A.y, A.z, B.x, B.y, B.z, R * S].map(k => k / S)); }
    const armed = r.gear.armed && r.gear.sword.visible && !r.gear.out ? .042 : 0;
    // The sword lies under the cloth, the bow and the quiver hang outside and hold it down. All three are fixed to the upper back and share its
    // space, so one look per point is enough. (Asked for its place now: the one from the last frame is nearly a metre behind at full speed.)
    let F = null, W0 = null; { const Q = r.gear.backBow, bow = Q?.visible && Q.userData.box, on = bow ? Q : armed ? r.gear.sword : null; if (on) { on.updateWorldMatrix(true, false); const M = on.matrixWorld.elements; F = { g: 1 / (M[0] * M[0] + M[1] * M[1] + M[2] * M[2]), M, tx: M[12] - c.x, ty: M[13] - c.y, tz: M[14] - c.z, x0: 9, x1: -9, y0: 0, y1: 0, z: 0 }; if (bow) Object.assign(F, { x0: bow.min.x - .08, x1: bow.max.x + .06, y0: bow.min.y - .04, y1: bow.max.y, z: bow.max.z + .016 }); if (armed) { const [a, b1] = r.gear.ends, L = Math.hypot(b1.x - a.x, b1.y - a.y); W0 = { x: a.x, y: a.y, z: a.z - .042, ux: (b1.x - a.x) / L, uy: (b1.y - a.y) / L, dz: (b1.z - a.z) / L, l: L * .76 }; } } }
    if (F) { HANG[0] = F.tx; HANG[1] = F.ty; HANG[2] = F.tz; HANG[3] = F.g; HANG[4] = F.x0; HANG[5] = F.x1; HANG[6] = F.y0; HANG[7] = F.y1; HANG[8] = F.z; for (let i = 0; i < 11; i++) HANG[9 + i] = F.M[i]; } if (W0) { HANG[20] = W0.x; HANG[21] = W0.y; HANG[22] = W0.z; HANG[23] = W0.ux; HANG[24] = W0.uy; HANG[25] = W0.dz; HANG[26] = W0.l; }
    const X = this.x, B = this.b, UP = this.up, len = this.k, low = b.free || !b.grounded || b.crashed || s < 4 ? [] : null; let floor = -1e9; if (low && (b.grounded || b.free)) floor = (surf(c.x + O.x + B.x * .5, c.z + O.z + B.z * .5, b.p.y + .5) - O.y - c.y) / S + .03;
    // the gusts change slowly next to one picture, so they are worked out once for all its steps
    { const t = this.t + h * (steps - 1) / 2; gusts(t, wt, wave); }
    const Bx = B.x, By = B.y, Bz = B.z, Xx = X.x, Xy = X.y, Xz = X.z, Ux = UP.x, Uy = UP.y, Uz = UP.z, wx0 = wind.x, wy0 = wind.y, wz0 = wind.z, I = this.I, K = this.K, R = this.R, TW = W * 3, KN = K.length, top = this.top; let near = 0;
    for (let q = 0; q < steps; q++) {
      this.warm = Math.min(1, (this.warm || 0) + h * 4); const hh = h * h, keep = Math.exp(-h * 1.1);
      push(p, o, h, hh * (.35 + .65 * this.warm), keep, fx, fy, fz, wx0, wy0, wz0, Xx * rough, Xy * rough, Xz * rough, Ux * rough, Uy * rough, Uz * rough, air, hop);
      for (let i = 0; i < W; i++) { const a = i * 3, Q = top[i]; p[a] = o[a] = Q.x / S; p[a + 1] = o[a + 1] = Q.y / S; p[a + 2] = o[a + 2] = Q.z / S; }
      // Of his limbs only those are asked that are anywhere near the cloth: arms on the handlebars never touch it. The rest of the line is worked out once, not for every point
      { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let a = TW; a < N * 3; a += 3) { const x = p[a], y = p[a + 1], z = p[a + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        near = 0; for (let k = 0; k < caps.length; k++) { const Q = caps[k], m = Q[6] + .12; if (k && (Math.min(Q[0], Q[3]) - m > x1 || Math.max(Q[0], Q[3]) + m < x0 || Math.min(Q[1], Q[4]) - m > y1 || Math.max(Q[1], Q[4]) + m < y0 || Math.min(Q[2], Q[5]) - m > z1 || Math.max(Q[2], Q[5]) + m < z0)) continue; const e = near++ * 8, ux = Q[3] - Q[0], uy = Q[4] - Q[1], uz = Q[5] - Q[2], L2 = ux * ux + uy * uy + uz * uz; CAP[e] = Q[0]; CAP[e + 1] = Q[1]; CAP[e + 2] = Q[2]; CAP[e + 3] = ux; CAP[e + 4] = uy; CAP[e + 5] = uz; CAP[e + 6] = L2 < 1e-6 ? 0 : 1 / L2; CAP[e + 7] = Q[6]; } }
      for (let z = 0; z < its; z++) {
        hold(p, I, K, R, KN, len);
        if (z % 2 === 0 && z < its - 1) continue;
        touch(p, o, near, S, Bx, By, Bz, Xx, Xy, Xz, armed, floor, !!F, !!W0);
      }
    }
    const A = this.P.array; for (let n = 0; n < N * 3; n += 3) { A[n] = p[n] * S + c.x; A[n + 1] = p[n + 1] * S + c.y; A[n + 2] = p[n + 2] * S + c.z; } this.P.needsUpdate = true; this.shine();
    this.pins.forEach((q, i) => { const Q = this.top[i ? W - 1 : 0]; q.position.copy(Q).add(c).addScaledVector(B, -.012 * S); q.scale.set(S, S, .6 * S); q.quaternion.copy(r.now.q); });
  }
}
