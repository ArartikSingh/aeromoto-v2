// The rider's cape: a sheet of real cloth. Every point has weight, is held by its neighbours, is pushed by the air and
// slides off the body, the seat and the ground. It lives next to the rider, so speed is wind and hard braking swings it forward.
import * as T from '../vendor/three.module.min.js';
import { U, patch, LITE } from './shared.js';
import { surf } from './terrain.js';
export const CAPES = ['Long', 'Short', 'Torn', 'None'], CUT = [1.16, .64, 1.16, 0];
const W = LITE ? 9 : 13, H = LITE ? 11 : 17, N = W * H, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const LOOK = { uC1: { value: new T.Color() }, uC2: { value: new T.Color() }, uCut: { value: 0 } };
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
      float fray=texture2D(uNoise,vec2(vQ.x*1.73,.24)).r;
      float split=.47+.068*sin(4.2*t)-.077*t;
      float endY=1.-.17*abs(vQ.x-.78)-.127*fray;
      forkEdge=abs(vQ.x-split)-.194*smoothstep(.08,.88,t);
      if((t>.08&&forkEdge<0.)||t>endY||abs(vQ.x-.5)>.5-.126*t*t)discard;
      if(t>.51&&texture2D(uNoise,vQ*vec2(.77,1.24)).b>.735+.22*(1.-t))discard;
    }`;
    const m = this.m = new T.Mesh(g, patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'cape', mask: true, uniforms: LOOK, vhead: 'varying vec2 vQ;', begin: 'vec3 transformed=position; vQ=uv;', fhead: 'varying vec2 vQ; uniform vec3 uC1,uC2; uniform float uCut;',
      color: `${torn} float out1=gl_FrontFacing?1.:0.; float hem=max(step(.955,vQ.x),step(vQ.x,.045)); if(uCut<1.5) hem=max(hem,step(.955,vQ.y)); vec3 wv=texture2D(uNoise,vQ*vec2(5.,9.)).rgb; float gx=vQ.x*31.+sin(vQ.y*5.+vQ.x*9.)*.7,fold=.5+.5*sin(gx); fold=mix(1.,.62+.38*smoothstep(.10,.75,fold),(1.-smoothstep(.25,1.05,vQ.y))*.85+.15); vec3 c1=uC1*fold*(.74+.18*wv.g),c2=uC2*(.80+.16*wv.g); if(uCut>1.5){ float d1=texture2D(uNoise,vQ*vec2(1.7,1.1)).r,d2=texture2D(uNoise,vQ*vec2(4.,5.)+.3).g; float st=texture2D(uNoise,vec2(vQ.x*7.,vQ.y*.55)).r; c1*=(1.-.30*smoothstep(.40,.80,d1))*(.84+.30*st); c1=mix(c1,vec3(.045,.022,.016),smoothstep(.40,1.15,vQ.y+.35*(d2-.5))*.66);
        // Broken sun and long stitched quills on both sides of the split.
        vec2 crest=(vQ-vec2(.74,.245))*vec2(1.,1.86);
        float seal=(1.-smoothstep(.009,.017,abs(length(crest)-.092)))*step(.022,abs(crest.x)+max(0.,-crest.y));
        float quill=1.-smoothstep(.006,.013,abs(forkEdge-.052));
        float printMask=max(seal,quill*smoothstep(.12,.37,vQ.y))*(1.-smoothstep(.51,.79,d2));
        vec3 gold=vec3(.67,.32,.081)*fold;
        c1=mix(c1,gold,printMask);c2=mix(c2,gold,.65*printMask);
        hem=1.-smoothstep(.006,.021,min(abs(forkEdge),.5-.126*vQ.y*vQ.y-abs(vQ.x-.5)));
        c1*=.5+.5*smoothstep(.0,.18,vQ.y);
       } diffuseColor.rgb=mix(c2,mix(c1,uC2,hem),out1);`,
      light: 'outgoingLight+=diffuseColor.rgb*(uAmb*.24+.05+uNight*.12); { vec3 vd=normalize(vRel); outgoingLight+=diffuseColor.rgb*uSunC*.22*pow(max(dot(vd,uSun),0.),2.); }' }));       /* the sun shines through it a little */
    m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.noGhost = true; m.name = 'cape'; scene.add(m);
    // two clasps at the collar bones
    this.pins = [0, 1].map(() => { const q = new T.Mesh(new T.SphereGeometry(.026, LITE ? 8 : 14, LITE ? 6 : 10), patch(new T.MeshStandardMaterial({ color: 0xffc24a, metalness: .85, roughness: .28 }), { key: 'clasp', mask: true })); q.scale.set(1, 1, .6); q.castShadow = true; q.frustumCulled = false; scene.add(q); return q; });
    this.top = [...Array(W)].map(() => v()); this.J = {}; for (const n of ['Neck', 'Head', 'Pelvis', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm', 'L_Hand', 'R_Hand', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_Foot', 'R_Foot']) this.J[n] = v();
    // which points are tied together: threads both ways, corners, and every second one so it does not crumple
    const C = []; const tie = (a, b, ci, cj, s) => C.push([a, b, ci, cj, s]); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * W + i; if (i < W - 1) tie(a, a + 1, 1, 0, 1); if (j < H - 1) tie(a, a + W, 0, 1, 1); if (i < W - 1 && j < H - 1) { tie(a, a + W + 1, 1, 1, .5); tie(a + 1, a + W, 1, 1, .5); } if (i < W - 2) tie(a, a + 2, 2, 0, LITE ? .07 : .22); if (j < H - 2) tie(a, a + 2 * W, 0, 2, .08); } this.C = C; this.I = new Int32Array(C.length * 4); this.K = new Float32Array(C.length); C.forEach(([a, d, , cj, s], n) => { this.I.set([a * 3, d * 3, cj, 0], n * 4); this.K[n] = s; }); this.R = new Float32Array(C.length); this.size(CUT[0]);
  }
  wear(a, b, cut) { LOOK.uC1.value.set(a); LOOK.uC2.value.set(b); LOOK.uCut.value = cut; if (this.cut !== cut) { this.cut = cut; if (CUT[cut]) this.size(CUT[cut]); this.last = null; } }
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
    if (dt > 1e-5) { const a = v().subVectors(b.vel, this.vel).divideScalar(dt).clampLength(0, 42); this.acc.lerp(a, 1 - Math.exp(-dt * 14)); } this.vel.copy(b.vel); this.t += dt; const s = b.vel.length(), blow = 24 * (1 - Math.exp(-s / 22)), wind = v().copy(b.vel).multiplyScalar(s > .01 ? -blow / s : 0); if (e.breeze) wind.add(e.breeze); wind.addScaledVector(this.b, .5 * blow * clamp(1 - Math.abs(wind.dot(this.b)) / (blow + .1), 0, 1) * .35);
    const g = e.gravity ?? 9.8, fx = -this.acc.x * .55, fy = -g - this.acc.y * .62, fz = -this.acc.z * .55, steps = clamp(Math.ceil(dt * 120), 1, LITE ? 3 : 4), h = Math.min(dt, .04) / steps, its = LITE ? 4 : 6, air = 1.55, rough = .10 * blow + .25, wave = .55 * blow + .4, wt = 5 + .42 * blow;
    const J = this.J, ends = (n, q, R) => [J[n].x - c.x, J[n].y - c.y, J[n].z - c.z, J[q].x - c.x, J[q].y - c.y, J[q].z - c.z, R * S].map(k => k / S); const caps = [ends('Neck', 'Pelvis', .180), ends('L_UpperArm', 'R_UpperArm', .128), ends('L_UpperArm', 'L_Forearm', .112), ends('R_UpperArm', 'R_Forearm', .112), ends('L_Forearm', 'L_Hand', .10), ends('R_Forearm', 'R_Hand', .10), ends('L_Thigh', 'L_Calf', .108), ends('R_Thigh', 'R_Calf', .108), ends('L_Calf', 'L_Foot', .088), ends('R_Calf', 'R_Foot', .088), ends('Head', 'Head', .185)];
    if (b.kind === 'bike' && !b.free && !b.crashed) { const q = r.now.q, at = (x, y, z) => v(x, y - .55, z).applyQuaternion(q).add(r.now.p).sub(O).sub(c); for (const [A, B, R] of [[at(0, .84, -.15), at(0, .88, .45), .125], [at(0, .88, .45), at(0, .98, .98), .10]]) caps.push([A.x, A.y, A.z, B.x, B.y, B.z, R * S].map(k => k / S)); }
    const armed = r.gear.armed && r.gear.sword.visible && !r.gear.out ? .042 : 0; if (armed) { const M = r.gear.sword.matrixWorld, [q0, q1] = r.gear.ends.map(e => e.clone().applyMatrix4(M)); caps.push([q0.x - c.x, q0.y - c.y, q0.z - c.z, c.x * 0 + (q0.x + (q1.x - q0.x) * .74) - c.x, (q0.y + (q1.y - q0.y) * .74) - c.y, (q0.z + (q1.z - q0.z) * .74) - c.z, .062 * S].map(k => k / S)); }
    const X = this.x, B = this.b, UP = this.up, len = this.k, low = b.free || !b.grounded || b.crashed || s < 4 ? [] : null; let floor = -1e9; if (low && (b.grounded || b.free)) floor = (surf(c.x + O.x + B.x * .5, c.z + O.z + B.z * .5, b.p.y + .5) - O.y - c.y) / S + .03;
    for (let q = 0; q < steps; q++) {
      this.warm = Math.min(1, (this.warm || 0) + h * 4); const t = this.t + q * h, hh = h * h, keep = Math.exp(-h * 1.1);
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) {
        const a = (j * W + i) * 3, l = a - (i ? 3 : 0), R = a + (i < W - 1 ? 3 : 0), u = a - W * 3, d = a + (j < H - 1 ? W * 3 : 0); const ax = p[R] - p[l], ay = p[R + 1] - p[l + 1], az = p[R + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
        const vx = (p[a] - o[a]) / h, vy = (p[a + 1] - o[a + 1]) / h, vz = (p[a + 2] - o[a + 2]) / h, g1 = Math.sin(t * 9.1 + j * .55 + i * .35) + .6 * Math.sin(t * 15.7 - j * .8 + i * .9), g2 = Math.sin(t * 6.3 + j * .4 - i * .5); const wx = wind.x + (X.x * g2 + UP.x * g1) * rough - vx, wy = wind.y + (X.y * g2 + UP.y * g1) * rough - vy, wz = wind.z + (X.z * g2 + UP.z * g1) * rough - vz, run = Math.sin(t * wt - j * .62 + Math.sin(i * .9 + t * 1.7) * .9) * (.2 + .8 * j / H) * wave + Math.sin(t * wt * 1.9 - j * 1.15 + i * .8) * .35 * wave, f = clamp((wx * nx + wy * ny + wz * nz + run) * air, -70, 70);
        const Fx = fx + nx * f + wx * .42, Fy = fy + ny * f + wy * .42, Fz = fz + nz * f + wz * .42; const hw = hh * (.35 + .65 * this.warm), z0 = p[a], z1 = p[a + 1], z2 = p[a + 2]; p[a] = z0 + (z0 - o[a]) * keep + Fx * hw; p[a + 1] = z1 + (z1 - o[a + 1]) * keep + Fy * hw; p[a + 2] = z2 + (z2 - o[a + 2]) * keep + Fz * hw; o[a] = z0; o[a + 1] = z1; o[a + 2] = z2;
      }
      for (let i = 0; i < W; i++) { const a = i * 3, Q = this.top[i]; p[a] = o[a] = Q.x / S; p[a + 1] = o[a + 1] = Q.y / S; p[a + 2] = o[a + 2] = Q.z / S; }
      for (let z = 0; z < its; z++) {
        const I = this.I, K = this.K, R = this.R; for (let n = 0; n < K.length; n++) { const e0 = n * 4, a = I[e0], d = I[e0 + 1], cj = I[e0 + 2], st = K[n], dx = p[d] - p[a], dy = p[d + 1] - p[a + 1], dz = p[d + 2] - p[a + 2], l = Math.hypot(dx, dy, dz) || 1e-6, rest = R[n] * (cj ? len : .35 + .65 * len); let e1 = (l - rest) / l * st; if (st < .3 && l > rest) continue; const pa = a < W * 3 ? 0 : 1, pd = d < W * 3 ? 0 : 1, sum = pa + pd; if (!sum) continue; e1 /= sum; if (pa) { p[a] += dx * e1; p[a + 1] += dy * e1; p[a + 2] += dz * e1; } if (pd) { p[d] -= dx * e1; p[d + 1] -= dy * e1; p[d + 2] -= dz * e1; } }
        if (z % 2 === 0 && z < its - 1) continue;
        for (let n = W; n < N; n++) { const a = n * 3; let x = p[a], y = p[a + 1], zz = p[a + 2];
          for (let k = 0; k < caps.length; k++) { const Q = caps[k], ux = Q[3] - Q[0], uy = Q[4] - Q[1], uz = Q[5] - Q[2], L2 = ux * ux + uy * uy + uz * uz, tt = L2 < 1e-6 ? 0 : clamp(((x - Q[0]) * ux + (y - Q[1]) * uy + (zz - Q[2]) * uz) / L2, 0, 1); let ex = x - Q[0] - ux * tt, ey = y - Q[1] - uy * tt, ez = zz - Q[2] - uz * tt; const l = Math.hypot(ex, ey, ez), R0 = Q[6];
            if (k === 0) { const back = ex * B.x + ey * B.y + ez * B.z, side = ex * X.x + ey * X.y + ez * X.z, wd = R0 * 1.42, tall = clamp(1.15 - Math.abs(tt - .30) * 1.5, .35, 1), need = Math.abs(side) < wd ? (R0 + (.052 + armed) * tall) * Math.sqrt(1 - side * side / (wd * wd)) : 0; if (Math.abs(side) < wd && back < need && back > -.35) { const q1 = need - back; x += B.x * q1; y += B.y * q1; zz += B.z * q1; } continue; }
            if (l < R0) { if (l < 1e-5) { ex = B.x; ey = B.y; ez = B.z; } const q1 = l < 1e-5 ? R0 : (R0 - l) / l; x += ex * q1; y += ey * q1; zz += ez * q1; } }
          if (y < floor) { y = floor; o[a] += (x - o[a]) * .5; o[a + 2] += (zz - o[a + 2]) * .5; } p[a] = x; p[a + 1] = y; p[a + 2] = zz; }
      }
    }
    const A = this.P.array; for (let n = 0; n < N * 3; n += 3) { A[n] = p[n] * S + c.x; A[n + 1] = p[n + 1] * S + c.y; A[n + 2] = p[n + 2] * S + c.z; } this.P.needsUpdate = true; this.g.computeVertexNormals();
    this.pins.forEach((q, i) => { const Q = this.top[i ? W - 1 : 0]; q.position.copy(Q).add(c).addScaledVector(B, -.012 * S); q.scale.set(S, S, .6 * S); q.quaternion.copy(r.now.q); });
  }
}
