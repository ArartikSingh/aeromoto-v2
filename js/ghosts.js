// Ghosts: your own earlier rides in this world, replayed beside you. Up to five: the best one and the four newest.
import * as T from '../vendor/three.module.min.js';
import { U, SKY } from './shared.js';
import { height } from './terrain.js';
const HZ = 8, W = 8, MAXS = HZ * 300, MAX = 5, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const TINT = [[.25, .85, 1], [1, .35, .75], [1, .85, .2], [.45, 1, .45], [.75, .55, 1]];
export class Ghosts {
  constructor(scene, store) { this.scene = scene; this.store = store; this.on = store.get('ghostsOn', true); this.runs = []; this.rec = null; this.t = 0; this.now = []; this.m = []; }
  // one still copy of the bike and rider, taken from the real ones, shared by every ghost
  bake(p, rot, groups) {
    const P = [], I = [], M = new T.Matrix4().compose(p, rot, v(1, 1, 1)).invert(), q = v();
    for (const g of groups) { g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh || !o.visible || o.material.name === 'rider_hair' || o.userData.noGhost) return; if (o.name === 'gear') { const h = new T.IcosahedronGeometry(.155, 2).attributes.position, b = P.length / 3, m = new T.Matrix4().multiplyMatrices(M, o.skeleton.bones.find(x => x.name === 'Head').matrixWorld); for (let i = 0; i < h.count; i++) { q.fromBufferAttribute(h, i); const c = v().setFromMatrixPosition(m); P.push(q.x + c.x, q.y + c.y + .08, q.z + c.z); I.push(b + i); } return; } const a = o.geometry.attributes.position, b = P.length / 3, m = new T.Matrix4().multiplyMatrices(M, o.matrixWorld); for (let i = 0; i < a.count; i++) { o.getVertexPosition(i, q).applyMatrix4(m); P.push(q.x, q.y, q.z); } if (o.geometry.index) for (const i of o.geometry.index.array) I.push(b + i); else for (let i = 0; i < a.count; i++) I.push(b + i); }); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    // flying: body, helmet and a pair of wings
    const S = [], add = (h, x, y, z, sx, sy, sz) => { if (h.index) h = h.toNonIndexed(); h.scale(sx, sy, sz); h.translate(x, y, z); S.push(...h.attributes.position.array); }; add(new T.IcosahedronGeometry(1, 1), 0, 0, 0, .20, .15, .62); add(new T.IcosahedronGeometry(1, 1), 0, .08, -.72, .16, .17, .19); for (const k of [-1, 1]) { S.push(k * .15, 0, -.45, k * 1.05, .05, -.05, k * .15, 0, .45, k * .10, 0, .4, k * .42, 0, 1.15, 0, 0, .9); add(new T.IcosahedronGeometry(1, 0), k * .2, 0, .85, .08, .08, .42); } const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(S, 3));
    const mat = new T.ShaderMaterial({ uniforms: U, transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.ZeroFactor, side: T.DoubleSide, depthWrite: true, vertexShader: '#define VERT\n' + SKY + 'attribute vec4 aC; varying vec4 vC; varying vec3 vR,vL; void main(){ vC=aC; vL=position; vec4 w=instanceMatrix*vec4(position,1.); w.y+=dropY(w.xz-uCam.xz); vR=w.xyz-uCam; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: SKY + 'varying vec4 vC; varying vec3 vR,vL; void main(){ if(vC.a<.99&&dots(uDot)>vC.a) discard; vec3 n=normalize(cross(dFdx(vR),dFdy(vR))); float f=1.-abs(dot(n,normalize(vR))); float s=step(.55,fract(vL.y*5.-uT*.8)); vec3 c=vC.rgb*(.55+.35*s+.9*step(.62,f))*(.75+uNight*.6); gl_FragColor=vec4(hazed(c,vR,uHaze),/* also marks it as softly inked */ .75); }' });
    this.m = [g, w].map(geo => { const c = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); geo.setAttribute('aC', c); const m = new T.InstancedMesh(geo, mat, MAX); m.frustumCulled = false; m.count = 0; m.renderOrder = 6; m.userData.c = c; this.scene.add(m); return m; }); this.tris = I.length / 3;
  }
  load(seed) { this.seed = seed; const a = this.store.get('ghosts2', []); this.runs = (a.find(w => w.s === seed)?.r || []).slice(0, MAX); return this.runs.length; }
  start() { this.t = 0; this.acc = 0; this.rec = { id: Date.now(), k: 0, d: [] }; this.bot = 0; this.lead = this.runs.map(() => 0); this.cool = 2; }
  save(score) {                       // keep the best ride and the four newest
    const r = this.rec; if (!r || r.d.length < W * HZ * 8 || this.bot > this.t * .3) return; r.k = Math.round(score); let L = [...this.runs.filter(x => x.id !== r.id), r]; const top = L.reduce((a, b) => b.k > a.k ? b : a); L = [top, ...L.filter(x => x !== top).sort((a, b) => b.id - a.id)].slice(0, MAX); const all = this.store.get('ghosts2', []).filter(w => w.s !== this.seed); all.unshift({ s: this.seed, r: L }); this.store.set('ghosts2', all.slice(0, 2)); this.kept = L;
  }
  finish(score) { this.save(score); if (this.kept) this.runs = this.kept; this.rec = null; this.now = []; }
  update(dt, b, O, playing, zen) {
    const n = [0, 0]; this.now = []; let passed = 0; if (playing && this.rec) {
      this.t += dt; if (zen) this.bot += dt; const d = this.rec.d; if (d.length < MAXS * W && this.t * HZ >= d.length / W) { const q = b.suit ? this.sq(b) : b.q, late = Math.min(.05, this.t - d.length / W / HZ), V = b.vel; /* where he was at the very moment, not a picture later: else his ghost would go fast and slow by turns */ d.push(Math.round((b.p.x - V.x * late) * 50), Math.round((b.p.y - V.y * late) * 50), Math.round((b.p.z - V.z * late) * 50), Math.round(q.x * 200), Math.round(q.y * 200), Math.round(q.z * 200), Math.round(q.w * 200), b.crashed ? 2 : b.suit ? 1 : 0); }
      this.cool -= dt; if (this.on) this.runs.forEach((r, i) => {
        const f = this.t * HZ, a = Math.floor(f) * W, D = r.d; if (r.id === this.rec.id || a + W * 2 > D.length) return; const k = f % 1, st = D[a + 7], P = v(D[a], D[a + 1], D[a + 2]).multiplyScalar(.02), Q = v(D[a + W], D[a + W + 1], D[a + W + 2]).multiplyScalar(.02); if (P.distanceTo(Q) < 45) this.glide(D, a, k, P); const q = new T.Quaternion(D[a + 3], D[a + 4], D[a + 5], D[a + 6]).normalize().slerp(new T.Quaternion(D[a + W + 3], D[a + W + 4], D[a + W + 5], D[a + W + 6]).normalize(), k);
        P.x += (i % 2 ? 1 : -1) * (1 + (i >> 1)) * 2.5 * Math.max(0, 1 - this.t / 7);                         // line up side by side at the start
        const far = P.distanceTo(b.p), h = height(P.x, P.z) + .5; if (P.y < h && !st) P.y = h; this.now.push({ i, z: P.z, d: far, st }); const lead = Math.sign(P.z - b.p.z); if (this.lead[i] && lead > this.lead[i] && far < 70 && this.cool < 0) { passed = i + 1; this.cool = 3; } if (Math.abs(P.z - b.p.z) > 3) this.lead[i] = lead;
        if (st === 2 || far > 4500) return; const m = this.m[st], c = Math.min(1, Math.max(0, (far - 2.2) / 4)) * Math.min(1, (D.length - a) / W / 10); m.setMatrixAt(n[st], new T.Matrix4().compose(P.sub(O), q, v(1, 1, 1).multiplyScalar(1 + Math.min(2.2, Math.max(0, far - 60) / 240)))); m.userData.c.setXYZW(n[st]++, ...TINT[i], c); });
    }
    this.m.forEach((m, j) => { m.count = n[j]; m.visible = n[j] > 0; m.instanceMatrix.needsUpdate = m.userData.c.needsUpdate = true; }); return passed;
  }
  // a soft line through the kept places, each of them evened out with its two neighbours
  glide(D, a, k, P) {
    const n = D.length - W, at = (i, c) => D[Math.min(n, Math.max(0, i)) + c] * .02, far = i => Math.hypot(at(i, 0) - at(i + W, 0), at(i, 1) - at(i + W, 1), at(i, 2) - at(i + W, 2)) > 45; for (let i = a - 2 * W; i <= a + 2 * W; i += W) if (far(i)) { P.lerp(v(at(a + W, 0), at(a + W, 1), at(a + W, 2)), k); return; }
    const p = [0, 1, 2].map(c => { const e = i => (at(i - W, c) + 2 * at(i, c) + at(i + W, c)) / 4, A = e(a), B = e(a + W), m = (B - e(a - W)) / 2, q = (e(a + 2 * W) - A) / 2; return A + k * (m + k * (3 * (B - A) - 2 * m - q + k * (2 * (A - B) + m + q))); }); P.set(p[0], p[1], p[2]);
  }
  sq(b) { const V = b.vel; return new T.Quaternion().setFromEuler(new T.Euler(Math.atan2(V.y, Math.hypot(V.x, V.z)), Math.atan2(-V.x, -V.z), 0, 'YXZ')); }
}
