// The bike is made of some thirty parts, and the graphics chip was handed every one of them on its own, twice: once for the picture and
// once for its shadow. Here they are put into one list. Every dot of it knows which axle it hangs on, so wheels, fork, bars and swing arm move as
// before, and a machine that folds itself into the next one still does. The parts themselves stay where they are: whatever copies, hides or
// counts them (wrecks, ghosts, the other machines) finds them as always, they are only no longer drawn one by one (layers.mask 0).
import * as T from '../vendor/three.module.min.js';
import { shadowOf } from './morph.js';
const NONE = new T.Matrix4().makeScale(0, 0, 0), HEAD = n => `attribute vec2 aJ; uniform mat4 uJ[${n}];`;
// A dot of the shadow picture is three centimetres wide, so its owner need not be finer: corners of one piece that lie within the same small cube become
// one, and triangles that end up with nothing between their corners are left out. Only the list of triangles is new, the corners themselves are shared
export function coarse(g, cell, own = [], small = 0) {
  if (!g.index) console.warn('coarse: no list of triangles'); const p = g.attributes.position, n = p.count, at = new Map(), to = new Uint32Array(n), I = [], seen = new Set();
  for (let i = 0; i < n; i++) { let k = Math.round(p.getX(i) / cell) + ',' + Math.round(p.getY(i) / cell) + ',' + Math.round(p.getZ(i) / cell); for (const a of own) for (let e = 0; e < a.itemSize; e++) k += ',' + Math.round(a.array[i * a.itemSize + e] * 500); const q = at.get(k); if (q === undefined) at.set(k, i); to[i] = q ?? i; }
  const x = g.index, m = x ? x.count : n, V = i => x ? x.getX(i) : i;
  // things that are thinner than a cube - cables, spokes, rods - would tear: a part that loses more than a fifth of its surface stays as it is.
  // Bolts and knobs that are hardly wider than one dot of the shadow picture are left out
  const up = new Uint32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, was = new Float32Array(n), now = new Float32Array(n), lo = new Float32Array(n * 3).fill(1e9), hi = new Float32Array(n * 3).fill(-1e9);
  const area = (a, b, c) => { const X = p.getX(a), Y = p.getY(a), Z = p.getZ(a), x1 = p.getX(b) - X, y1 = p.getY(b) - Y, z1 = p.getZ(b) - Z, x2 = p.getX(c) - X, y2 = p.getY(c) - Y, z2 = p.getZ(c) - Z; return Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2); };
  for (let i = 0; i < m; i += 3) { const a = root(V(i)); up[root(V(i + 1))] = a; up[root(V(i + 2))] = a; }
  // the same corner exists several times where a part has an edge: corners at one place belong to one part
  { const M = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(p.getX(i) * 5e3) + ',' + Math.round(p.getY(i) * 5e3) + ',' + Math.round(p.getZ(i) * 5e3), q = M.get(k); if (q === undefined) M.set(k, i); else up[root(i)] = root(q); } }
  for (let i = 0; i < n; i++) { const r = root(i) * 3; for (let k = 0; k < 3; k++) { const q = p.array[i * 3 + k]; if (q < lo[r + k]) lo[r + k] = q; if (q > hi[r + k]) hi[r + k] = q; } }
  for (let i = 0; i < m; i += 3) { const A = V(i), B = V(i + 1), C = V(i + 2), r = root(A); was[r] += area(A, B, C); now[r] += area(to[A], to[B], to[C]); }
  for (let i = 0; i < m; i += 3) { let a = V(i), b = V(i + 1), c = V(i + 2); const r = root(a), e = r * 3; if (small && Math.max(hi[e] - lo[e], hi[e + 1] - lo[e + 1], hi[e + 2] - lo[e + 2]) < small) continue; if (now[r] > was[r] * .8 && now[r] < was[r] * 1.2) { a = to[a]; b = to[b]; c = to[c]; } if (a === b || b === c || a === c) continue; while (a > b || a > c) { const t = a; a = b; b = c; c = t; } const k = (a * n + b) * n + c; if (seen.has(k)) continue; seen.add(k); I.push(a, b, c); }
  return new T.BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1);
}
export class Weld {
  constructor(rider, scene) { Object.assign(this, { rider, scene, sets: new Map(), now: null, J: Object.values(rider.joint) }); this.u = { uJ: { value: this.J.map(j => j.matrixWorld) } }; }
  // L: the parts of one machine
  show(L) { for (const s of this.sets.values()) s.m.visible = s.c.visible = false; if (!this.sets.has(L)) this.sets.set(L, this.make(L)); this.now = this.sets.get(L); }
  // m, drawn from the one list: the same look, only every dot goes to its axle first
  mat(m, raws) {
    const c = m.clone(), N = this.J.length; c.name = m.name; c.color = m.color; c.emissive = m.emissive; c.emissiveMap = m.emissiveMap;
    c.onBeforeCompile = (s, r) => {
      m.onBeforeCompile(s, r); Object.assign(s.uniforms, this.u); let V = s.vertexShader, F = s.fragmentShader; const put = (a, b, f) => { const X = f ? F : V; if (!X.includes(a)) console.warn('weld: not found', a); if (f) F = X.replace(a, b); else V = X.replace(a, b); };
      put('#include <common>', '#include <common>\n' + HEAD(N) + (raws ? 'attribute vec4 aW1,aW2; varying vec4 vW1,vW2;' : ''));
      put('#include <defaultnormal_vertex>', 'mat4 mJ=uJ[int(aJ.x+.5)]; objectNormal=mat3(mJ)*objectNormal;\n#include <defaultnormal_vertex>');
      put('vec4 wp0=vec4(transformed,1.);', `transformed=(mJ*vec4(transformed,1.)).xyz;${raws ? ' vW1=aW1; vW2=aW2;' : ''} vec4 wp0=vec4(transformed,1.);`);
      if (raws) { put('uniform vec4 uRw;', 'varying vec4 vW1,vW2;', true); F = F.replace(/\buRw\b/g, 'vW2'); put('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( vW1.rgb, opacity );', true); put('#include <roughnessmap_fragment>', 'float roughnessFactor = vW1.a;', true); put('#include <metalnessmap_fragment>', 'float metalnessFactor = vW2.z;', true); }
      s.vertexShader = V; s.fragmentShader = F;
    };
    c.customProgramCacheKey = () => m.customProgramCacheKey() + 'J' + (raws ? 'W' : ''); return c;
  }
  make(L) {
    const raw = o => !!o.material.userData.raw, J = this.J, by = new Map(), q = new T.Vector3(), n3 = new T.Matrix3();
    for (const o of L) { const k = raw(o) ? 'raw' : o.material; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
    let n = 0, t = 0; for (const o of L) { n += o.geometry.attributes.position.count; t += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    const A = { position: 3, normal: 3, aC: 4, aPv: 3, aJ: 2 }; if (by.has('raw')) { A.aW1 = 4; A.aW2 = 4; } if (L.some(o => o.geometry.attributes.uv && (o.material.map || o.material.normalMap || o.material.emissiveMap))) A.uv = 2;
    const D = {}; for (const k in A) D[k] = new Float32Array(n * A[k]); const I = n > 65535 ? new Uint32Array(t) : new Uint16Array(t), g = new T.BufferGeometry(), mats = [], pairs = []; let at = 0, it = 0;
    for (const [k, list] of by) {
      const from = it; for (const o of list) {
        let j = -1; const M = new T.Matrix4(); for (let p = o; p && j < 0; p = p.parent) { j = J.indexOf(p); if (j < 0) { p.updateMatrix(); M.premultiply(p.matrix); } } n3.getNormalMatrix(M);
        const a = o.geometry.attributes, c = a.position.count, x = o.geometry.index, w = o.material.userData.raw, C = o.material.color, flip = M.determinant() < 0; if (j < 0) console.warn('weld: no axle', o.name);
        for (let i = 0; i < c; i++) {
          const v = at + i; q.fromBufferAttribute(a.position, i).applyMatrix4(M).toArray(D.position, v * 3); q.fromBufferAttribute(a.normal, i).applyMatrix3(n3).normalize().toArray(D.normal, v * 3);
          q.set(a.aC.getX(i), a.aC.getY(i), a.aC.getZ(i)).applyMatrix4(M).toArray(D.aC, v * 4); D.aC[v * 4 + 3] = a.aC.getW(i); q.fromBufferAttribute(a.aPv, i).toArray(D.aPv, v * 3); D.aJ[v * 2] = Math.max(j, 0); if (A.uv && a.uv) { D.uv[v * 2] = a.uv.getX(i); D.uv[v * 2 + 1] = a.uv.getY(i); }
          if (w) { D.aW1.set([C.r, C.g, C.b, o.material.roughness], v * 4); D.aW2.set([w[0], w[1], o.material.metalness, w[3]], v * 4); }
        }
        const m = x ? x.count : c; for (let i = 0; i < m; i += 3) for (let e = 0; e < 3; e++) { const s = i + (flip && e ? 3 - e : e); I[it++] = at + (x ? x.getX(s) : s); } at += c; o.layers.mask = 0;
      }
      g.addGroup(from, it - from, mats.length); const src = list[0].material, c = this.mat(src, k === 'raw'); mats.push(c); if (k !== 'raw') pairs.push([c, src]);
    }
    for (const k in A) g.setAttribute(k, new T.BufferAttribute(D[k], A[k])); g.setIndex(new T.BufferAttribute(I, 1));
    const g2 = new T.BufferGeometry(); for (const k of ['position', 'aC', 'aPv', 'aJ']) g2.setAttribute(k, g.attributes[k]); g2.setIndex(coarse(g, .026, [g.attributes.aC, g.attributes.aJ], .045));          // the shadow asks for no colours: all of it in one go
    const still = (o, name) => { o.name = name; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; o.frustumCulled = false; o.userData.noGhost = true; o.visible = false; this.scene.add(o); this.onNew?.(o); return o; };
    const m = still(new T.Mesh(g, mats), 'welded'); m.receiveShadow = true; const c = still(new T.Mesh(g2, new T.MeshBasicMaterial({ side: L.some(o => o.material.side === T.DoubleSide) ? T.DoubleSide : T.FrontSide })), 'weldedShadow'); c.castShadow = true;
    const sh = c.customDepthMaterial = shadowOf(this.rider.fold), was = sh.onBeforeCompile; sh.onBeforeCompile = (s, r) => { was(s, r); Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD(J.length)).replace('#include <project_vertex>', 'transformed=(uJ[int(aJ.x+.5)]*vec4(transformed,1.)).xyz;\n#include <project_vertex>'); }; sh.customProgramCacheKey = () => 'foldMJ';
    return { m, c, pairs };
  }
  // once a picture, when everything stands where it belongs: what is hidden shrinks to nothing, and the paint follows the parts
  pose() {
    const s = this.now, B = this.rider.bike; if (!s) return; let on = B.visible; for (let p = B.parent; p && on; p = p.parent) on = p.visible; s.m.visible = on; if (!on) return;
    const V = this.u.uJ.value; for (let i = 0; i < V.length; i++) { let see = true; for (let p = this.J[i]; p !== B && see; p = p.parent) see = p.visible; V[i] = see ? this.J[i].matrixWorld : NONE; }
    for (const [c, m] of s.pairs) { c.roughness = m.roughness; c.metalness = m.metalness; c.emissiveIntensity = m.emissiveIntensity; c.envMapIntensity = m.envMapIntensity; }
  }
  // the shadow list is there only while shadows are drawn
  cast(on) { const s = this.now; if (s) s.c.visible = on && s.m.visible; this.suit(on); }
  // his armour and helmet throw a coarse shadow too: the same bones, fewer triangles
  suit(on) {
    const m = this.rider.gear?.m; if (!m) return; let c = this.plates; if (!c) { c = this.plates = new T.SkinnedMesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ side: m.material.side })); c.name = 'gearShadow'; c.userData.noGhost = true; c.frustumCulled = false; c.castShadow = true; c.visible = false; c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; this.kept = new Map(); c.customDepthMaterial = m.customDepthMaterial; m.parent.add(c); this.onNew?.(c); }
    if (!on) { c.visible = false; if (this.had) m.castShadow = true; this.had = false; return; } this.had = m.castShadow; c.visible = m.visible && m.castShadow; m.castShadow = false;          /* whether he throws one at all is decided elsewhere (gear.js: while the armour is still growing it does not) */ if (!c.visible) return; const g = m.geometry; if (!this.kept.has(g)) { const q = new T.BufferGeometry(); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]); q.setIndex(coarse(g, .024)); this.kept.set(g, q); } c.geometry = this.kept.get(g);
    c.skeleton = m.skeleton; c.bindMode = m.bindMode; c.bindMatrix = m.bindMatrix; c.bindMatrixInverse = m.bindMatrixInverse; c.matrixWorld = m.matrixWorld;
  }
}
