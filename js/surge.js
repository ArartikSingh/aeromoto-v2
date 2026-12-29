// The trails of the runner on foot. Super sprint: two brush strokes, white and gold, that weave round each other low behind his back.
// Super jump: three strokes, white and blue, that wind round his way through the air like a screw and open up; where he pushes off
// and where he comes down a crown of short strokes springs out of the ground. Every point stays where it was laid and thins out there.
import * as T from '../vendor/three.module.min.js';
import { U, keepAlpha } from './shared.js';
const v = () => new T.Vector3(), sat = x => Math.max(0, Math.min(1, x)), ease = x => { x = sat(x); return x * x * (3 - 2 * x); };
const N = 72, STEP = .5, LINES = 5, CROWN = 9, ROWS = 12, LIFE = [.85, 1.15];
export class Surge {
  constructor(scene) {
    const rows = LINES * (N + 1) + CROWN * ROWS, g = new T.BufferGeometry(), I = []; let o = 0; const strip = n => { for (let i = 0; i < n - 1; i++) { const a = (o + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } o += n; }; for (let l = 0; l < LINES; l++) strip(N + 1); for (let l = 0; l < CROWN; l++) strip(ROWS);
    this.P = new T.BufferAttribute(new Float32Array(rows * 6), 3).setUsage(T.DynamicDrawUsage); this.Q = new T.BufferAttribute(new Float32Array(rows * 8), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.P); g.setAttribute('aQ', this.Q); g.setIndex(I);
    this.m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, ...keepAlpha, blendSrcAlpha: T.ConstantAlphaFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, blendAlpha: .31, forceSinglePass: true, depthWrite: false, uniforms: { uPix: U.uPix },
      // q: along, across, how much, kind (0 sprint, 1 jump)
      vertexShader: 'attribute vec4 aQ; varying vec4 q; void main(){ q=aQ; vec4 p=viewMatrix*vec4(position,1.); q.z*=smoothstep(.8,2.2,-p.z); gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec4 q; uniform float uPix; void main(){ float d=abs(q.y),aa=clamp(fwidth(q.y)*.7,.012,.5),t=.03*sin(q.x*46.+q.w*9.)+.02*sin(q.x*121.);
        vec3 dye=mix(vec3(1.30,.60,.07),vec3(.10,.62,1.35),step(.5,q.w)),c=mix(dye,vec3(1.30,1.27,1.18),smoothstep(-.30-aa,-.30+aa,q.y+t*2.));
        float a=q.z*(uPix>.5?step(d,.8):1.-smoothstep(.88+t-aa,.88+t+aa,d)); if(a<.01) discard; gl_FragColor=vec4(c,a); }` }));
    this.m.visible = false; this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.name = 'surge'; scene.add(this.m);
    this.lines = Array.from({ length: LINES }, (_, i) => ({ jump: i > 1 ? 1 : 0, turn: i < 2 ? i * Math.PI : (i - 2) * 2.0944, pts: [], pool: Array.from({ length: N }, () => ({ p: v(), t: 9, k: 0 })), head: v(), rem: 0, k: 0 }));
    this.way = 0; this.last = v(); this.crowns = [{ p: v(), t: 9, k: 1 }, { p: v(), t: 9, k: 1 }]; this.wide = 0; this.a = v(); this.b = v(); this.c = v(); this.d = v(); this.e = v();
  }
  crown(p, k = 1) { const c = this.crowns.reduce((a, b) => a.t > b.t ? a : b); c.p.copy(p); c.t = 0; c.k = k; }
  // p: his middle, in the numbers of the world. f: the way he runs. run, jump: how much of each trail is being laid (0..1)
  update(dt, org, cam, p, f, run, jump) {
    const step = this.a.subVectors(p, this.last), d = step.length(); if (d > 40) for (const l of this.lines) l.pts.length = 0; else this.way += d; this.last.copy(p); this.wide = jump ? Math.min(1, this.wide + dt * 1.5) : 0;
    const s = this.b.set(f.z, 0, -f.x).normalize(), up = this.c.set(0, 1, 0); let any = false; if (jump && d > 1e-4 && d < 40) { this.d.copy(step).normalize(); up.crossVectors(s, this.d).normalize(); if (up.y < 0) up.negate(); }
    for (const l of this.lines) {
      const on = l.jump ? jump : run; for (const q of l.pts) q.t += dt; while (l.pts.length && l.pts[l.pts.length - 1].t > LIFE[l.jump]) l.pts.pop(); l.k += (on - l.k) * Math.min(1, dt * (on ? 9 : 14)); if (!on && !l.pts.length) { l.live = false; continue; }
      const h = this.d.copy(p); if (l.jump) { const a = this.way * .40 + l.turn, r = .26 + .62 * ease(this.wide); h.addScaledVector(s, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); h.y += .15; } else { const a = this.way * .34 + l.turn; h.addScaledVector(s, Math.cos(a) * .46); h.y += .18 + .20 * Math.sin(a); }
      if (!l.live) { l.live = true; l.pts.length = 0; l.head.copy(h); l.rem = 0; }
      if (on) { const w = this.e.subVectors(h, l.head), D = w.length(); if (D > 1e-4) { let x = STEP - l.rem; for (; x <= D; x += STEP) { const q = l.pts.length === N ? l.pts.pop() : l.pool.find(q => !l.pts.includes(q)); q.p.copy(l.head).addScaledVector(w, x / D); q.t = dt * (1 - x / D); q.k = l.k; l.pts.unshift(q); } l.rem = STEP + D - x; } l.head.copy(h); }
    }
    for (const c of this.crowns) c.t += dt;
    const P = this.P, Q = this.Q, A = this.a, side = this.b, far = Math.max(1, this.d.copy(p).sub(org).distanceTo(cam)), big = 1 + Math.max(0, far - 9) * .045; let z = 0;
    const put = (x, y, zz, w, along, k, kind) => { P.setXYZ(z, x - side.x * w, y - side.y * w, zz - side.z * w); P.setXYZ(z + 1, x + side.x * w, y + side.y * w, zz + side.z * w); Q.setXYZW(z, along, -1, k, kind); Q.setXYZW(z + 1, along, 1, k, kind); z += 2; if (k > .02 && w > .002) any = true; };
    const face = (x, y, zz) => { side.set(x - cam.x, y - cam.y, zz - cam.z).cross(A); if (side.lengthSq() < 1e-9) side.set(0, 1, 0); side.normalize(); if (side.y < 0) side.negate(); };
    for (const l of this.lines) {
      const n = l.pts.length, L = LIFE[l.jump]; if (!n) { for (let i = 0; i <= N; i++) put(0, 0, 0, 0, 0, 0, 0); continue; }
      for (let i = 0; i <= N; i++) {
        const j = Math.min(i, n) - 1, q = j < 0 ? null : l.pts[j], c = q ? q.p : l.head, x = c.x - org.x, y = c.y - org.y, zz = c.z - org.z; A.subVectors(l.pts[Math.min(n - 1, j + 1)].p, j < 1 ? l.head : l.pts[j - 1].p); face(x, y, zz);
        const age = q ? q.t / L : 0, dist = q ? l.rem + j * STEP : 0, end = 1 - i / Math.max(4, n), k = i > n ? 0 : (q ? q.k : l.k), lead = ease((dist - .15) / (l.jump ? 1.6 : 2.6));
        put(x, y, zz, (l.jump ? .062 : .074) * big * k * lead * Math.pow(sat(1 - age), .8) * Math.min(1, end * 3), dist * .05, k * (1 - ease((age - .55) / .45) * .8), l.jump);
      }
    }
    for (let j = 0; j < CROWN; j++) for (let i = 0; i < ROWS; i++) {
      const c = this.crowns[0].t < this.crowns[1].t ? this.crowns[0] : this.crowns[1], T1 = .46, t = c.t / T1; if (t >= 1) { put(0, 0, 0, 0, 0, 0, 0); continue; }
      const a = j / CROWN * 6.2832 + .5 * Math.sin(j * 5.3), s1 = i / (ROWS - 1), o = 1 - (1 - t) * (1 - t), long = (.75 + .45 * Math.abs(Math.sin(j * 3.1))) * c.k, at = u => { const r = (.30 + 1.7 * o * long + u * .95 * long * (1 - .55 * t)), h = .06 + (u * u * 1.05 + .55 * o * u) * long * (1 - .35 * t); return [c.p.x + Math.cos(a + .35 * u) * r - org.x, c.p.y + h - org.y, c.p.z + Math.sin(a + .35 * u) * r - org.z]; };
      const q = at(s1), q2 = at(s1 + .05); A.set(q2[0] - q[0], q2[1] - q[1], q2[2] - q[2]); face(q[0], q[1], q[2]); put(q[0], q[1], q[2], .085 * c.k * Math.min(big, 2) * Math.sin(Math.PI * Math.pow(s1, .7)) * (1 - t), s1, 1 - ease((t - .6) / .4), 1);
    }
    this.m.visible = any; if (any) P.needsUpdate = Q.needsUpdate = true;
  }
}
