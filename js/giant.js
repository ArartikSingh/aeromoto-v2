// AERO-WORLD, the green giant: the title of the green world. Real, thick letters with grass growing on them. They sprout one
// after another in the open sky beside the tower while the camera swings round, stand in the sun, and blow away in leaves.
import * as T from '../vendor/three.module.min.js';
import { patch, U, LITE } from './shared.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// heavy block letters, one unit high: width, outline, holes
const O = [[.20, 0], [.66, 0], [.80, .07], [.86, .21], [.86, .79], [.80, .93], [.66, 1], [.20, 1], [.06, .93], [0, .79], [0, .21], [.06, .07]];
const G = {
  A: [.92, [[0, 0], [.27, 0], [.315, .19], [.605, .19], [.65, 0], [.92, 0], [.66, 1], [.26, 1]], [[.37, .41], [.55, .41], [.46, .78]]],
  E: [.70, [[0, 0], [.70, 0], [.70, .24], [.27, .24], [.27, .39], [.62, .39], [.62, .61], [.27, .61], [.27, .76], [.70, .76], [.70, 1], [0, 1]]],
  R: [.83, [[0, 0], [.27, 0], [.27, .33], [.37, .33], [.54, 0], [.83, 0], [.63, .38], [.75, .47], [.80, .58], [.80, .78], [.73, .92], [.57, 1], [0, 1]], [[.27, .55], [.47, .55], [.53, .61], [.53, .72], [.47, .78], [.27, .78]]],
  O: [.86, O, [[.33, .22], [.53, .22], [.59, .30], [.59, .70], [.53, .78], [.33, .78], [.27, .70], [.27, .30]]],
  '-': [.42, [[0, .38], [.42, .38], [.42, .62], [0, .62]]],
  W: [1.22, [[.22, 0], [.49, 0], [.61, .46], [.73, 0], [1, 0], [1.22, 1], [.95, 1], [.845, .42], [.73, .92], [.49, .92], [.375, .42], [.27, 1], [0, 1]]],
  L: [.68, [[0, 0], [.68, 0], [.68, .24], [.27, .24], [.27, 1], [0, 1]]],
  D: [.84, [[0, 0], [.50, 0], [.72, .09], [.84, .28], [.84, .72], [.72, .91], [.50, 1], [0, 1]], [[.27, .24], [.46, .24], [.54, .32], [.57, .44], [.57, .56], [.54, .68], [.46, .76], [.27, .76]]],
  T: [.77, [[.25, 0], [.52, 0], [.52, .76], [.77, .76], [.77, 1], [0, 1], [0, .76], [.25, .76]]],
  H: [.82, [[0, 0], [.27, 0], [.27, .38], [.55, .38], [.55, 0], [.82, 0], [.82, 1], [.55, 1], [.55, .62], [.27, .62], [.27, 1], [0, 1]]],
  G: [.82, [[.20, 0], [.82, 0], [.82, .55], [.44, .55], [.44, .35], [.56, .35], [.56, .23], [.33, .23], [.27, .30], [.27, .70], [.33, .77], [.80, .77], [.80, .93], [.70, 1], [.20, 1], [.06, .93], [0, .79], [0, .21], [.06, .07]]],
  N: [.84, [[0, 0], [.26, 0], [.26, .50], [.58, 0], [.84, 0], [.84, 1], [.58, 1], [.58, .50], [.26, 1], [0, 1]]],
  I: [.27, [[0, 0], [.27, 0], [.27, 1], [0, 1]]]
};
let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// one letter: thick, with soft edges; grass blades and daisies on everything that faces up. aG: 0 letter, up to 1 blade, 2 daisy, 3 its middle
function letter(ch, deep, grass) {
  const [w, out, ...holes] = G[ch], s = new T.Shape(out.map(p => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))); const e = new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: .035, bevelSize: .022, bevelOffset: -.012, bevelSegments: LITE ? 1 : 2, steps: 1 }).translate(-w / 2, 0, -deep / 2), P = [...e.attributes.position.array], N = [...e.attributes.normal.array], A = Array(P.length / 3).fill(0);
  const n0 = P.length / 3, a = v(), b = v(), c = v(), tri = (p, q, r, n, k) => { P.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z); for (let i = 0; i < 3; i++) N.push(n.x, n.y, n.z); A.push(...k); };
  if (grass) for (let i = 0; i < n0; i += 3) { if (N[i * 3 + 1] < .8) continue; a.fromArray(P, i * 3); b.fromArray(P, i * 3 + 3); c.fromArray(P, i * 3 + 6); const area = v().crossVectors(b.clone().sub(a), c.clone().sub(a)).length() / 2, n = area * (LITE ? 800 : 2100) * grass; for (let k = 0; k < n; k++) {
    if (k + 1 > n && R() > n - k) break; let x = R(), y = R(); if (x + y > 1) { x = 1 - x; y = 1 - y; } const p = a.clone().addScaledVector(b.clone().sub(a), x).addScaledVector(c.clone().sub(a), y), t = R() * 6.28, h = (.045 + .075 * R()), d = v(Math.cos(t), 0, Math.sin(t)).multiplyScalar(.0085 + .006 * R()), lean = v((R() - .5) * .05, h, (R() - .5) * .05 + .022);
    tri(p.clone().sub(d), p.clone().add(d), p.clone().add(lean), v(0, .8, .6), [0.05, 0.05, 1]); if (R() < .035) { const o = p.clone().add(lean), r = .021 + .010 * R(); for (let q = 0; q < 6; q++) { const f = u => v(Math.cos(u) * r, Math.sin(u) * r, 0).add(o); tri(o.clone().add(v(0, 0, .004)), f(q * 1.047 - .42), f(q * 1.047 + .42), v(0, .3, .95), [2, 2, 2]); } for (let q = 0; q < 5; q++) tri(o.clone().add(v(0, 0, .008)), o.clone().add(v(Math.cos(q * 1.257) * r * .4, Math.sin(q * 1.257) * r * .4, .007)), o.clone().add(v(Math.cos((q + 1) * 1.257) * r * .4, Math.sin((q + 1) * 1.257) * r * .4, .007)), v(0, .3, .95), [3, 3, 3]); }
  } }
  e.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aG', new T.Float32BufferAttribute(A, 1)); return { g, w };
}
const LINES = [['AERO-', 1.74, 1.17, .30, 1], ['WORLD', .56, 1, .30, 1], ['THE GREEN GIANT', 0, .33, .34, 0]], WIDE = 4.75, TALL = 2.91;
export class Giant {
  constructor(scene) {
    this.g = new T.Group(); this.g.visible = false; scene.add(this.g); this.u = { uSw: { value: -9 }, uPt: { value: 0 } }; const mat = small => patch(new T.MeshStandardMaterial({ roughness: .62, metalness: 0, side: T.DoubleSide }), { key: 'giant' + small, ink: true, uniforms: this.u, vhead: 'uniform float uPt; attribute float aG,aX; varying vec3 vP0,vN0; varying float vGr,vX;', begin: `vec3 transformed=position; vP0=position; vN0=normal; vGr=aG; vX=aX+position.x; transformed.x+=aG*step(aG,1.5)*.022*sin(uPt*2.6+vX*5.);`, fhead: 'varying vec3 vP0,vN0; varying float vGr,vX; uniform float uSw;',
      color: `vec4 tn=texture2D(uNoise,vec2(vX*.55+vP0.z*.8,vP0.y*.55)); vec3 c; if(vGr>2.5) c=vec3(.55,.30,.02); else if(vGr>1.5) c=vec3(.52); else if(vGr>.001) c=mix(vec3(.018,.115,.005),vec3(.16,.42,.02),vGr); else {
        float up=smoothstep(.45,.85,vN0.y),front=smoothstep(.55,.9,vN0.z); c=mix(vec3(.004,.030,.004),vec3(.010,.075,.006),clamp(vP0.y+.3*tn.r,0.,1.)); ${small ? 'c=mix(c,vec3(.012,.105,.010),front); ' : 'float gl=smoothstep(-.012,.012,vP0.y-.50-.05*sin(vX*2.2)); c=mix(c,mix(mix(vec3(.012,.115,.006),vec3(.045,.235,.010),vP0.y*2.),mix(vec3(.105,.36,.016),vec3(.21,.50,.035),vP0.y*2.-1.),gl)*(.82+.36*tn.r),front); c=mix(c,vec3(.045,.24,.008),front*smoothstep(.90,1.,vP0.y+(tn.g-.45)*.16)); c=mix(c,vec3(.040,.21,.008),up);'} }
        diffuseColor.rgb=c;`, light: 'outgoingLight+=diffuseColor.rgb*(uAmb*.35+.05+uNight*.25); { float sw=vX-uSw+vP0.y*.35; outgoingLight+=vec3(1.,1.,.86)*exp(-sw*sw*26.)*.30*step(vGr,.5); }' });
    const M = [mat(''), mat('s')]; this.L = []; let i = 0;
    for (const [txt, y, sc, deep, big] of LINES) { const W = [...txt].map(c => c === ' ' ? .34 : G[c][0]), sum = W.reduce((a, b) => a + b, 0) * sc, gap = (WIDE - sum) / (txt.length - 1); let x = -WIDE / 2; [...txt].forEach((c, k) => { if (c !== ' ') { const { g, w } = letter(c, deep, big); g.setAttribute('aX', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill((x + w * sc / 2) / sc), 1)); const m = new T.Mesh(g, M[big ? 0 : 1]); m.frustumCulled = false; this.g.add(m); this.L.push({ m, x: x + w * sc / 2, y, sc, big, at: big ? i * .115 : 1.35 + k * .055, s: R() }); i++; } x += W[k] * sc + gap; }); }
    // the leaves that fly when a letter comes or goes
    const n = this.n = LITE ? 90 : 220, q = new T.Shape(); q.moveTo(0, -.5); q.quadraticCurveTo(.34, 0, 0, .5); q.quadraticCurveTo(-.34, 0, 0, -.5); this.leaves = new T.InstancedMesh(new T.ShapeGeometry(q, 3), patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'gleaf', ink: true, light: 'outgoingLight+=diffuseColor.rgb*(uAmb*.3+.1);' }), n); this.leaves.frustumCulled = false; this.F = Array.from({ length: n }, (_, k) => { this.leaves.setColorAt(k, new T.Color().setRGB(.10 + .30 * R(), .42 + .25 * R(), .02 + .05 * R())); return { t: 9, p: v(), v: v(), r: v(R(), R(), R()), s: .1 + .12 * R() }; }); this.k = 0; this.g.add(this.leaves); this.t = -1; this.gone = -1; this.m = [...this.L.filter(l => l.big).slice(0, 1).map(l => l.m), this.L.find(l => !l.big).m, this.leaves];
  }
  // cam, q: where the camera will stand at the end of its swing, so the title comes to rest in the open sky
  rise(cam, q, fov, aspect) {
    const d = 92, H = Math.tan(fov * Math.PI / 360) * d, W = H * aspect, tall = aspect < 1.05, wide = tall ? 1.60 : Math.min(.80, 1.50 / aspect), s = wide * W / WIDE, cx = tall ? 0 : .86 - wide / 2, cy = tall ? .58 : .80 - TALL * s / H / 2; this.at = v(cx * W, cy * H, -d).applyQuaternion(q).add(cam); this.g.scale.setScalar(s); this.g.quaternion.copy(q).multiply(new T.Quaternion().setFromEuler(new T.Euler(.05, tall ? -.10 : -.20, tall ? .03 : .035))); this.t = 0; this.gone = -1; for (const l of this.L) { l.up = l.off = false; l.m.visible = false; } for (const f of this.F) f.t = 9; this.g.visible = true;
  }
  leave() { if (this.t >= 0 && this.gone < 0) this.gone = 0; }
  puff(l, n, k) { for (let i = 0; i < n; i++) { const f = this.F[this.k = (this.k + 1) % this.n], a = R() * 6.28, h = R(); f.t = 0; f.p.set(l.x + (R() - .5) * l.sc * .8, l.y - TALL / 2 + h * l.sc * (k ? 1 : .3), .2); f.v.set(Math.cos(a) * (.5 + R()) + (k ? 1.6 : 0), .6 + 1.7 * R(), Math.sin(a) * .7 + .5); } }
  // say(kind): a letter came or went, for the sound
  step(dt, org, say) {
    if (this.t < 0) return; this.t += dt; if (this.gone >= 0) this.gone += dt; this.u.uPt.value += dt; this.u.uSw.value = lerp(-4, 5, clamp((this.t - 2.5) / 1.5, 0, 1)); this.g.position.copy(this.at).sub(org); let left = false;
    for (const l of this.L) { const a = this.t - l.at, m = l.m; if (a < 0) continue; left = true; if (!l.up) { l.up = true; m.visible = true; if (l.big) { this.puff(l, LITE ? 7 : 16, 0); say?.('up', l); } } const T1 = l.big ? 5.2 : 7.5, grow = 1 - Math.exp(-T1 * a) * Math.cos(9.5 * a), stand = Math.exp(-4.2 * a) * Math.cos(6.5 * a), idle = Math.sin(this.t * 1.1 + l.x * 1.4) * .018; let k = Math.max(.001, grow), y = l.y - TALL / 2 - (l.big ? .55 : .25) * Math.exp(-5 * a) + idle, rz = stand * (l.s - .5) * .7, rx = -stand * 1.15, x = l.x, z = 0;
      if (this.gone >= 0) { const o = (this.gone - (l.x / WIDE + .5) * .55 - (l.big ? 0 : .1)) / .45; if (o > 0) { if (!l.off) { l.off = true; this.puff(l, l.big ? (LITE ? 8 : 15) : 2, 1); say?.('off', l); } if (o >= 1) { m.visible = false; continue; } k *= 1 + .18 * Math.sin(Math.min(1, o * 2.4) * 3.14) - o * o; rz -= o * o * .9; x += o * o * .7; y += o * .25; } }
      m.scale.set(l.sc * k * lerp(1.25, 1, clamp(grow, 0, 1)), l.sc * k, l.sc * k); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); }
    const D = Giant.D ||= new T.Object3D(); let fly = false; this.F.forEach((f, i) => { if (f.t > 2.4) { D.scale.setScalar(0); D.position.set(0, 0, 0); } else { fly = true; f.t += dt; f.v.multiplyScalar(Math.exp(-1.5 * dt)); f.v.y -= 1.5 * dt; f.v.x += .9 * dt; f.p.addScaledVector(f.v, dt); f.p.x += Math.sin(f.t * 5 + f.r.x * 9) * .25 * dt; D.position.copy(f.p); D.rotation.set(f.r.x * 6 + f.t * (2 + 3 * f.r.y), f.r.y * 6 + f.t * 2.4, f.r.z * 6 + f.t * 3 * (f.r.x - .5)); D.scale.setScalar(f.s * ss(2.4, 1.5, f.t) * ss(0, .1, f.t)); } D.updateMatrix(); this.leaves.setMatrixAt(i, D.matrix); }); this.leaves.instanceMatrix.needsUpdate = true;
    if (this.gone > 1.2 && !fly) { this.t = -1; this.g.visible = false; }
  }
  hide() { this.t = -1; this.g.visible = false; }
}
