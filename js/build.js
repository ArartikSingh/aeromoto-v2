// The rider's build. The model is an ordinary man with a big helmet on; here he becomes a tall one with long legs, broad
// shoulders and a head of the right size. Every bone stretches what hangs on it, along itself and across, from where its own
// joint has moved to, so suit, armour, helmet and sword all follow and still fit. Runs once, before anything is measured.
import * as T from '../vendor/three.module.min.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// bone: [along, across] for a limb, [wide, tall, deep] for the trunk, one number for things that keep their shape
const SIZE = { Pelvis: [1.08, 1.05, 1.05], Spine: [1.07, 1.07, 1.05], Spine1: [1.09, 1.07, 1.06], Spine2: [1.12, 1.07, 1.07], Neck: [1.04, 1.45, 1.04], Head: .885, Clavicle: [1.13, 1.08], UpperArm: [1.09, 1.10], Forearm: [1.09, 1.07], Hand: 1.05, Thigh: [1.135, 1.07], Calf: [1.135, 1.07], Foot: 1.06 };
const NEXT = { Clavicle: 'UpperArm', UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot' };
export class Build {
  // bones: by name. rest: where each joint is in the resting body
  constructor(bones, rest) {
    this.old = { ...rest }; this.now = {}; this.M = {}; const at = n => rest[n];
    const size = n => { const [, side, k] = /^([LR]_)?(.*)$/.exec(n), s = SIZE[k] ?? (/^(Finger|Toe)/.test(k) ? SIZE[k[0] === 'F' ? 'Hand' : 'Foot'] : null), m = new T.Matrix3(); if (s === null || s === undefined) return m; if (typeof s === 'number') return m.set(s, 0, 0, 0, s, 0, 0, 0, s); if (s.length === 3) return m.set(s[0], 0, 0, 0, s[1], 0, 0, 0, s[2]); const d = at(side + NEXT[k]).clone().sub(at(n)).normalize(), [a, c] = s, b = a - c; return m.set(c + b * d.x * d.x, b * d.x * d.y, b * d.x * d.z, b * d.y * d.x, c + b * d.y * d.y, b * d.y * d.z, b * d.z * d.x, b * d.z * d.y, c + b * d.z * d.z); };
    const go = b => { const n = b.name, p = b.parent; this.M[n] = size(n); this.now[n] = p?.isBone && this.now[p.name] && n !== 'Pelvis' ? this.to(p.name, at(n).clone()) : at(n).clone(); for (const c of b.children) if (c.isBone) go(c); }; let top = bones.Pelvis; while (top.parent?.isBone) top = top.parent; go(top);
    // the soles stay on the ground, everything else goes up
    const up = at('L_Foot').y * SIZE.Foot - this.now.L_Foot.y; for (const n in this.now) this.now[n].y += up; this.N = {}; for (const n in this.M) this.N[n] = this.M[n].clone().invert().transpose();
    this.leg = (this.now.Pelvis.y - this.now.L_Foot.y) / (at('Pelvis').y - at('L_Foot').y); this.arm = 1.09; this.hip = this.now.Pelvis.y / at('Pelvis').y; this.ankle = this.now.L_Foot.y;
  }
  // a point of the old body, carried along by one bone
  to(n, p) { return p.sub(this.old[n]).applyMatrix3(this.M[n]).add(this.now[n]); }
  // names: which bone each number stands for. alone: the whole thing hangs on this one
  shape(g, names, alone) {
    const P = g.attributes.position, N = g.attributes.normal, S = g.attributes.skinIndex, W = g.attributes.skinWeight, n = P.count, p = v(), q = v(), a = v(), b = v(), r = v(); g.setAttribute('aP0', new T.BufferAttribute(new Float32Array(n * 3), 3)); const K = g.attributes.aP0; const out = new Float32Array(n * 3), nor = N && new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(P, i); K.setXYZ(i, p.x, p.y, p.z); if (N) q.fromBufferAttribute(N, i); a.set(0, 0, 0); b.set(0, 0, 0); let sum = 0;
      for (let k = 0; k < (alone ? 1 : 4); k++) { const w = alone ? 1 : W.getComponent(i, k); if (!w) continue; const m = alone || names[S.getComponent(i, k)]; if (!this.now[m]) continue; sum += w; a.addScaledVector(this.to(m, r.copy(p)), w); if (N) b.addScaledVector(r.copy(q).applyMatrix3(this.N[m]), w); }
      if (sum) a.divideScalar(sum); else a.copy(p); a.toArray(out, i * 3); if (N) (b.lengthSq() ? b.normalize() : b.copy(q)).toArray(nor, i * 3); }
    g.setAttribute('position', new T.BufferAttribute(out, 3)); if (N) g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.boundingBox = g.boundingSphere = null; return g;
  }
  // moves the joints themselves, parents first
  bones(all, skeletons) { let top = all.Pelvis; while (top.parent?.isBone) top = top.parent; const go = b => { b.parent.updateWorldMatrix(true, false); if (this.now[b.name]) b.position.copy(b.parent.worldToLocal(this.now[b.name].clone())); b.updateWorldMatrix(false, false); for (const c of b.children) if (c.isBone) go(c); }; go(top); for (const s of skeletons) s.calculateInverses(); }
}
