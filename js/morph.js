// Mode changes: one machine that folds itself into the next. Every rod and panel of a vehicle is its own piece; the pieces of
// the old one turn, slide and shrink towards the shape of the new one while the new one's pieces grow out of the old shape.
// It all happens in the vertex shader, driven by one number per vehicle (uMf: 0 folded away, 1 whole), and costs nothing at 1.
import * as T from '../vendor/three.module.min.js';
const vec = (x = 0, y = 0, z = 0) => ({ value: new T.Vector3(x, y, z) });
// uMs, uMo: where a piece at p folds to (p * s + o). uMd: the direction the change sweeps through the machine
export const folds = (dx, dy, dz) => ({ uMf: { value: 1 }, uMs: vec(1, 1, 1), uMo: vec(), uMd: vec(dx, dy, dz) });
const VARS = 'uniform float uMf; uniform vec3 uMs,uMo,uMd; varying float vMk;';
const PIECES = {
  head: 'attribute vec4 aC; attribute vec3 aPv;' + VARS,
  turn: `float mK=1.; mat3 mR=mat3(1.); bool mOn=uMf<.9995&&aC.w>=0.;
    if(mOn){ float big=step(1.,aC.w),hs=aC.w-big,od=clamp(dot(aPv,uMd)+.5,0.,1.)*.8+hs*.2; mK=clamp((uMf-od*.45)/.55,0.,1.);
      float me=(1.-mK)*(1.-mK),ma=big>.5?me*-.75:me*(fract(hs*7.3)<.5?3.1416:-3.1416),cs=cos(ma),sn=sin(ma),ax=big>.5?0.:fract(hs*3.7);
      mR=ax<.4?mat3(1.,0.,0.,0.,cs,sn,0.,-sn,cs):ax<.75?mat3(cs,sn,0.,-sn,cs,0.,0.,0.,1.):mat3(cs,0.,-sn,0.,1.,0.,sn,0.,cs); objectNormal=mR*objectNormal; }
    vMk=mK;`,
  move: `if(mOn){ float e=1.-mK,b=1.-e*e*(2.7*e-1.7); vec3 pv=mix(aPv*uMs+uMo,aPv,b)+vec3(sign(aPv.x)*.20,.14,0.)*sin(mK*3.1416);
      transformed=aC.xyz+mR*(transformed-aC.xyz)*smoothstep(0.,.26,mK)+pv-aPv; }`
};
// the surfboard has no pieces: it rolls out from under the middle, nose and tail at once
const ROLL = {
  head: VARS,
  turn: `float mA=0.,mL=mix(.06,1.36,uMf); bool mOn=uMf<.9995; if(mOn){ mA=max(abs(position.z)-mL,0.)/.15*sign(position.z); float cs=cos(mA),sn=sin(mA); objectNormal=vec3(objectNormal.x,objectNormal.z*sn+objectNormal.y*cs,objectNormal.z*cs-objectNormal.y*sn); } vMk=mOn?.45+.55*uMf:1.;`,
  move: `if(mOn){ float h=.15-(transformed.y-.06); if(mA!=0.) transformed.yz=vec2(.21-h*cos(mA),sign(position.z)*mL+h*sin(mA)); transformed.x*=mix(.3,1.,smoothstep(0.,.7,uMf)); }`
};
export const FLASH = 'outgoingLight=mix(outgoingLight,mix(uR2,vec3(1.),.45)*(.80+.5*uNight),clamp(1.-vMk,0.,1.)*.8);';
export function morphing(u, roll, x = {}) {
  const G = roll ? ROLL : PIECES;
  return { vhead: G.head + (x.vhead || ''), normal: '#include <beginnormal_vertex>\n' + G.turn, begin: (x.begin || '#include <begin_vertex>') + '\n' + G.move, fhead: 'varying float vMk;' + (x.fhead || ''), u, tag: roll ? 'R' : 'M' };
}
// shadows fold with the machine
export function shadowOf(u, roll) {
  const G = roll ? ROLL : PIECES, m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + G.head).replace('#include <begin_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);\n' + G.turn + '\n#include <begin_vertex>\n' + G.move); };
  m.customProgramCacheKey = () => 'fold' + (roll ? 'R' : 'M'); return m;
}
// find the separate pieces of a mesh and note, for every vertex, the middle of its piece: in the mesh (aC) and in the vehicle (aPv).
// Small neighbours share one number, so bolts and brackets travel together. still: a part that is moved some other way
export function pieces(mesh, root, still = false) {
  const g = mesh.geometry, p = g.attributes.position, n = p.count, C = new Float32Array(n * 4), V = new Float32Array(n * 3);
  if (still) for (let i = 0; i < n; i++) C[i * 4 + 3] = -1;
  else {
    const off = new T.Vector3(); for (let o = mesh; o && o !== root; o = o.parent) off.add(o.position);
    const at = new Map(), up = new Int32Array(n), key = x => Math.round(x * 2000) + 8192, top = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    for (let i = 0; i < n; i++) { const k = (key(p.getX(i)) * 16384 + key(p.getY(i))) * 16384 + key(p.getZ(i)), q = at.get(k); up[i] = q ?? i; if (q === undefined) at.set(k, i); }
    const ix = g.index, m = ix ? ix.count : n, id = i => ix ? ix.getX(i) : i; for (let i = 0; i < m; i += 3) { const a = top(id(i)); up[top(id(i + 1))] = a; up[top(id(i + 2))] = a; }
    const box = new Map(); for (let i = 0; i < n; i++) { const r = top(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i); let b = box.get(r); if (!b) box.set(r, b = [x, y, z, x, y, z]); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); }
    for (const b of box.values()) { const c = b.c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], s = Math.sin(Math.floor((c[0] + off.x) / .22) * 12.9898 + Math.floor((c[1] + off.y) / .22) * 78.233 + Math.floor((c[2] + off.z) / .22) * 37.719) * 43758.5453; b.h = (s - Math.floor(s)) * .999 + (Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > 1.3 ? 1 : 0); }   // 1 and up: a big piece, it only tips
    for (let i = 0; i < n; i++) { const b = box.get(top(i)); C.set(b.c, i * 4); C[i * 4 + 3] = b.h; V[i * 3] = b.c[0] + off.x; V[i * 3 + 1] = b.c[1] + off.y; V[i * 3 + 2] = b.c[2] + off.z; }
  }
  g.setAttribute('aC', new T.BufferAttribute(C, 4)); g.setAttribute('aPv', new T.BufferAttribute(V, 3));
}
// what the pieces of one machine fold into when the other machine is next: scale and shift, in the machine's own space
export const INTO = {
  bike: { foot: [.25, 0, .25, 0, .04, 0], board: [.6, 0, 1.1, 0, .09, 0], buggy: [1.9, .85, 1.35, 0, .10, 0], boat: [2.4, .55, 2.9, 0, .25, 0], wing: [3, .12, .55, 0, .68, -.12] },
  buggy: { boat: [1.2, .5, 2.2, 0, .2, 0], bike: [.25, .8, .75, 0, .05, 0], board: [.25, 0, .8, 0, .09, 0], wing: [1.1, .1, .4, 0, .68, -.10] },
  wing: { boat: [3.6, 1, 6, 0, -.40, .2], bike: [1.8, 1, 2.2, 0, -.40, .2], buggy: [2.4, 1, 2.6, 0, -.40, .2], board: [1.2, .4, 2.6, 0, -.55, .2] },
  boat: { bike: [.28, .8, .30, 0, .12, 0], board: [.27, 0, .32, 0, .09, 0], buggy: [.7, .8, .42, 0, .1, 0], wing: [.5, .1, .10, 0, .68, -.10] },
  board: {}
};
