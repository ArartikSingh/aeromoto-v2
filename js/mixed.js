// Everything at once: pieces of all the worlds, torn out and floating round the phone in space. A bit of hill with its trees, a few streets of the
// city, a castle, the drift road, a volcano, two pieces of sea (the kraken's arms come out of them), the desert, a portal and a heart of big dots.
// Seven or eight simple models in one material, made once and hung up again and again.
import * as T from '../vendor/three.module.min.js';
import { patch, LITE } from './shared.js';
const TAU = Math.PI * 2, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), H = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
export const SEA_AT = 68;          // how far to the side the two pieces of sea hang
class Geo {
  constructor() { this.P = []; this.N = []; this.C = []; this.G = []; }
  // glow: 0 plain, up to 1 shines by itself, 2 a house front with lit windows
  add(g, col, glow = 0, f = null) { const q = g.index ? g.toNonIndexed() : g; if (f || !q.attributes.normal) q.computeVertexNormals(); const p = q.attributes.position, n = q.attributes.normal, c = new T.Color(), o = new T.Color(col); for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); c.copy(o); f?.(c, p.getX(i), p.getY(i), p.getZ(i), i); this.C.push(c.r, c.g, c.b); this.G.push(glow); } return this; }
  box(w, h, d, x, y, z, col, glow = 0, ry = 0) { const g = new T.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return this.add(g.translate(x, y + h / 2, z), col, glow); }
  cone(r0, r1, h, n, x, y, z, col, glow = 0) { return this.add(new T.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), col, glow); }
  ball(r, x, y, z, col, s = 0) { const g = new T.IcosahedronGeometry(r, LITE?0:1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .22 * (H(Math.round(p.getX(i) * 9) + s, Math.round(p.getY(i) * 9 + p.getZ(i) * 5)) - .5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .9, p.getZ(i) * k); } return this.add(g.translate(x, y, z), col, 0, (c, X, Y) => c.multiplyScalar(.72 + .42 * cl((Y - y) / r * .5 + .5))); }
  // the ground: a flat or hilly top, and torn rock hanging down from it. sx: narrower to the sides
  isle(r, deep, top, rock, seed, hill = null, sx = 1, glow = 0) {
    const n = LITE?16:32, m = hill?(LITE?4:7):1, at = (i, k) => { const a = i % n / n * TAU, e = 1 + .16 * (H(i % n, seed) - .5) + .07 * Math.sin(a * 3 + seed), q = r * e * k; return [Math.sin(a) * q * sx, hill ? hill(Math.sin(a) * q * sx, Math.cos(a) * q) * (1 - k ** 4) : 0, Math.cos(a) * q]; }, P = [], R = [], tri = (L, a, b, c) => L.push(...a, ...b, ...c);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = at(i, j / m), b = at(i + 1, j / m), c = at(i + 1, (j + 1) / m), d = at(i, (j + 1) / m); if (j) tri(P, a, c, b); tri(P, a, d, c); }
    const low = (i, k) => { const a = i % n / n * TAU, e = 1 + .16 * (H(i % n, seed) - .5) + .07 * Math.sin(a * 3 + seed), w = (1 - k) ** .62 * (k ? .80 + .36 * H(i % n, seed + k * 9) : 1), q = r * e * w; return [Math.sin(a) * q * sx, -deep * (k ** .85) * (k && k<1 ? .72 + .5 * H(i % n + 7, seed + k * 5) : 1), Math.cos(a) * q]; }, K = LITE?[0,.16,.53,1]:[0,.1,.26,.48,.76,1];
    for (let j = 0; j < K.length - 1; j++) for (let i = 0; i < n; i++) { const a = low(i, K[j]), b = low(i + 1, K[j]), c = low(i + 1, K[j + 1]), d = low(i, K[j + 1]); tri(R, a, d, c); tri(R, a, c, b); }
    const mk = L => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(L, 3)); return g; }; this.add(mk(P), top, glow, (c, x, y, z, i) => c.multiplyScalar(.88 + .24 * H(i / 3 | 0, seed))); // Basalt teeth and a light seam just beneath the turf.
    for(let i=0;i<n;i+=LITE?4:2){
      const [x,,z]=at(i,.82),h=deep*(.22+.49*H(i,seed));
      this.cone(.1,r*.135,h,5,x,-h-1,z,rock);
    }
    return this.add(mk(R), rock, 0, (c, x, y, z, i) => c.multiplyScalar((.62 + .5 * H(i / 3 | 0, seed + 2)) * (y>-.09*deep?1.65:y<-.52*deep?.42:.84)));
  }
  done() { const g = new T.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k)); F('position', this.P, 3); F('normal', this.N, 3); F('color', this.C, 3); F('aGl', this.G, 1); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.3; this.P = this.N = this.C = this.G = null; return g; }
}
// Props are merged into their island during construction.
function dress(g,name){
  if(name==='hill'){
    for(let j=0;j<(LITE?6:14);j++){
      const a=j*2.4,x=Math.sin(a)*24,z=Math.cos(a)*24,h=12+H(j,32)*13;
      g.cone(.85,.52,9,5,x,-2,z,0x633328);
      for(let i=0;i<3;i++)g.cone(h*(.28-i*.044),0,h*.48,6,x,h*(.13+i*.2),z,[0x10483c,0x168058,0x69bb43][i]);
    }
    for(let j=0;j<4;j++)g.add(new T.BoxGeometry(6.2,.15,.64).rotateX(.42).translate(12,2+j*1.1,12.4-j*2.45),0xffec89,.3);
    // Windmill on the ridge.
    g.cone(4.6,2.8,17,8,-8,6,-6,0xffedbc);
    g.cone(4.6,0,6,8,-8,23,-6,0xd83b41);
    for(let j=0;j<4;j++){
      const a=.55+j*TAU/4;
      g.add(new T.BoxGeometry(.65,13,.7).translate(0,6,0).rotateZ(a).translate(-8,21,-2),0x543140);
      g.add(new T.BoxGeometry(2.8,9,.4).translate(1.2,8,.5).rotateZ(a).translate(-8,21,-2),0xffe697,.19);
    }
  }
  if(name==='city'){
    for(const [x,z,w,h] of [[4,-14,13,82],[-14,-10,12,58],[2,6,12,50]]){
      for(const d of [-1,1])g.box(.8,h+4,w+.6,x+d*w*.45,0,z,0x71ddff,.55);
      for(let i=0;i<3;i++)g.box(w+1,1,w+1,x,h-4-i*4,z,0xc8f9ff,.6);
      g.box(w*.65,9,w*.65,x,h,z,0x292a51);
    }
    g.cone(3,0,28,6,4,90,-14,0xe1ffff,.55);
    g.box(22,5,5,-5,37,-11,0x242249);
    g.box(22,.8,5.2,-5,40,-11,0xff4c93,.9);
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      g.box(6,6+H(i,4)*15,6,26*Math.sin(a),0,26*Math.cos(a),0x373561,2);
    }
  }
  if(name==='castle'){
    for(const d of [-1,1]){
      g.box(4,17,5,d*6,0,15,0xffe1b2);
      g.cone(4,0,9,4,d*6,17,15,0x3456ab);
      g.box(2.5,9,.4,d*6,6,17.6,0xb8123e);
      g.box(.7,4,.5,d*6,9,17.7,0xffcc35,.4);
      g.box(4,15,4,d*11,0,-14,0xc7b19c);
      g.cone(3,2,22,7,d*9,0,-7,0xffdeb1);
      g.cone(4,0,13,7,d*9,22,-7,0xd32e4f);
    }
    g.box(8,7,12,0,-6,22,0x88533c);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      g.box(1.7,8,1,Math.sin(a)*7,21,Math.cos(a)*7-4,0x282443,.12,a);
      g.box(1,4,1.1,Math.sin(a)*7,24,Math.cos(a)*7-4,0xffc556,.65,a);
    }
    g.box(.52,14,.52,0,53,-4,0xf6d291);
    g.box(11,5,.45,5.5,62,-4,0xe51f45,.2);g.box(6,3,.45,14,61,-4,0xff6532,.2);
  }
  if(name==='lava'){
    for(let i=0;i<15;i++){
      const a=i*TAU/15,h=5+H(i,17)*15;
      g.cone(4,0,h,5,Math.sin(a)*26,-1,Math.cos(a)*26,0x311729);
      g.cone(2,0,2+h*.28,5,Math.sin(a)*6,22,Math.cos(a)*6,0x902322,.35);
    }
    g.cone(5.9,5.9,.4,16,0,23,0,0xffdd52,1);
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      g.add(new T.ConeGeometry(2.1,9+H(i,1)*13,5).rotateX(.29).rotateY(a).translate(Math.sin(a)*3,29,Math.cos(a)*3),i%2?0xff4820:0xffab23,.85);
    }
  }
  if(name==='dune'){
    for(const [x,z,h] of [[-10,6,23],[4,-11,16]]){
      g.cone(h*.74,0,h,4,x,1,z,0xe29544);
      g.cone(h*.16,0,h*.23,4,x,1+h*.78,z,0xffdf78,.45);
    }
  }
  return g.done();
}
const MAKE = {
  // our hill: green, round trees, a wooden ramp
  hill() { const g = new Geo(), h = (x, z) => 7 * Math.exp(-((x + 8) ** 2 + (z + 6) ** 2) / 260) + 1.2 * Math.sin(x * .16) * Math.cos(z * .13); g.isle(36, 34, 0x57b52c, 0x6d4a34, 3, h); for (let i = 0; i < (LITE?9:15); i++) { const a = H(i, 1) * TAU, r = 10 + 20 * Math.sqrt(H(i, 2)), x = Math.sin(a) * r, z = Math.cos(a) * r, y = h(x, z) - .4, s = 2.6 + 2.4 * H(i, 3); g.cone(.5, .34, s * 1.7, 6, x, y, z, 0x5b3a22); g.ball(s, x, y + s * 2.1, z, i % 4 ? 0x3f9c26 : 0x7fca34, i); if (i % 2) g.ball(s * .66, x + s * .6, y + s * 1.7, z + .5, 0x4cab2b, i + 9); }
    const p = new T.BoxGeometry(6, .5, 13).rotateX(.42).translate(12, 3.6, 8); g.add(p, 0xc98d4a); for (const s of [-1, 1]) g.box(.5, 5.6, .5, 12 + s * 2.6, .2, 3, 0x8a5a2c); return dress(g,'hill'); },
  // a few streets: towers with lit windows
  city() { const g = new Geo(); g.isle(34, 38, 0x343a55, 0x3a3350, 8); [[-14, -10, 12, 58, 12], [4, -14, 13, 82, 13], [18, -2, 10, 44, 11], [-16, 9, 11, 34, 11], [2, 6, 12, 50, 10], [15, 15, 9, 27, 9]].forEach(([x, z, w, y, d], i) => { g.box(w, y, d, x, 0, z, [0x4a7bd0, 0x35b5c8, 0x8a63d6, 0xd76a86, 0x3f66c4, 0xe09a4a][i], 2); g.box(w * .6, 3, d * .6, x, y, z, 0x2a2f48); g.box(.5, 9, .5, x, y + 3, z, 0xdde4ff); g.box(1, 1, 1, x, y + 12, z, 0xff3c5a, .9); }); for (const z of [-4.5, 12]) g.box(56, .12, 3.4, 0, .02, z, 0x1b1e30); for (let i = 0; i < 12; i++) g.box(2.2, .16, .3, -25 + i * 4.5, .04, -4.5, 0xffd45a, .5); return dress(g,'city'); },
  castle() { const g = new Geo(), S = 0xc9bda6, D = 0xa99c86, R = 0xc23a4a, t = (x, z, r, h, c = R) => { g.cone(r * 1.06, r, h, 10, x, 0, z, S); g.cone(r * 1.22, r * 1.22, 1.6, 10, x, h, z, D); for (let i = 0; i < (LITE?0:6); i++) { const a = i / 6 * TAU; g.box(1, 1.5, 1, x + Math.sin(a) * r * 1.1, h + 1.6, z + Math.cos(a) * r * 1.1, S); } g.cone(r * 1.12, .05, r * 2.6, 10, x, h + 1.4, z, c); g.box(.24, 5, .24, x, h + 1.4 + r * 2.5, z, 0xe8e0cc); g.box(3, 1.7, .14, x + 1.6, h + 4.4 + r * 2.5, z, 0xffc21a, .3); }; g.isle(34, 36, 0x5fae35, 0x6a5a58, 14); for (const [x, z] of [[-17, -15], [17, -15], [17, 15], [-17, 15]]) t(x, z, 4.4, 19); t(0, -4, 7, 34, 0x2f5fb8); for (const [w, d, x, z] of [[34, 2.4, 0, -15], [2.4, 30, -17, 0], [2.4, 30, 17, 0], [12, 2.4, -11, 15], [12, 2.4, 11, 15]]) { g.box(w, 12, d, x, 0, z, D); for (let i = 0, n = Math.round(Math.max(w, d) / (LITE?5:3)); i < n; i++) { const k = (i + .5) / n - .5; g.box(1.5, 1.4, 1.5, x + (w > d ? k * w : 0), 12, z + (w > d ? 0 : k * d), S); } } g.box(10.6, 3, 2.6, 0, 10, 15, S); return dress(g,'castle'); },
  // the night road, torn off at both ends
  road() { const g = new Geo(), n = LITE ? 18 : 44, W = 8, at = i => { const a = (i / n - .5) * 2.5; return [Math.sin(a) * 62, 7 * Math.sin(a * 1.4), -Math.cos(a) * 62 + 48, a]; }, strip = (o0, o1, y, col, gl, step = 1, len = 1) => { const L = []; for (let i = 0; i < n; i += step) { const [x, h, z, a] = at(i), [X, h2, Z, b] = at(i + len), p = (x, h, z, a, o) => [x + Math.sin(a) * o, h + y, z - Math.cos(a) * o], A = p(x, h, z, a, o0), B = p(x, h, z, a, o1), C = p(X, h2, Z, b, o1), D = p(X, h2, Z, b, o0); L.push(...A, ...C, ...B, ...A, ...D, ...C, ...A, ...B, ...C, ...A, ...C, ...D); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(L, 3)); g.add(q, col, gl, () => { }); }; strip(-W, W, 0, 0x262a44, 0); strip(-W, W, -1.2, 0x14162a, 0); strip(-.3, .3, .06, 0xffffff, .6, 2, .9); for (const s of [-1, 1]) { strip(s * W - .35, s * W + .35, .1, s < 0 ? 0x21d8ff : 0xff3aa0, .95); strip(s * W - .2, s * W + .2, 1.5, s < 0 ? 0x21d8ff : 0xff3aa0, .95); }
    for(let i=1;i<n;i+=LITE?4:3){
      const [x,h,z,a]=at(i);
      for(const d of [-1,1]){
        const X=x+Math.sin(a)*W*d,Z=z-Math.cos(a)*W*d;
        g.box(.65,3,.65,X,h-1.3,Z,0xa9acc9);
        if(i%2||!LITE)g.box(3,1.2,1,X,h-1.4,Z,d<0?0x28dfff:0xfe3989,.7,-a);
      }
    }
    for(const i of [n*.26,n*.69]){
      const [x,h,z,a]=at(i);
      for(const d of [-1,1])g.box(1.1,12,1.1,x+Math.sin(a)*W*d,h,z-Math.cos(a)*W*d,0x474876);
      g.box(1.5,3,19,x,h+10,z,0x221a48,0,-a);
      for(let j=-2;j<=2;j++)g.box(1.7,1,2,x+Math.sin(a)*j*3,h+11,z-Math.cos(a)*j*3,0xff5495,.9,-a);
    }
    for (let i = 2; i < n; i += 5) { const [x, h, z, a] = at(i), X = x + Math.sin(a) * (W + .6), Z = z - Math.cos(a) * (W + .6); g.box(.3, 9, .3, X, h, Z, 0x8a90b8); g.box(1.6, .5, 1.6, X - Math.sin(a) * 1, h + 9, Z + Math.cos(a) * 1, 0xffe6a0, 1); } return g.done(); },
  // the underworld: black rock, a mountain with fire in it
  lava() { const g = new Geo(), h = (x, z) => 1.4 * Math.sin(x * .3) * Math.sin(z * .27); g.isle(33, 40, 0x3a2028, 0x2a1520, 21, h); g.add(new T.CylinderGeometry(6, 22, 24, 13, 4, true).translate(0, 11, 0), 0x40242c, 0, (c, x, y, z, i) => c.multiplyScalar(.7 + .6 * H(i / 3 | 0, 4))); g.cone(6.1, 6.1, .4, 13, 0, 21.4, 0, 0xffa020, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, L = []; let r0 = 6.2, y0 = 23.4, b = a; for (let k = 0; k < 7; k++) { const r1 = r0 + 4.1, y1 = Math.max(.7, 23.4 - (r1 - 6.2) * 1.52), c = b + (H(i, k) - .5) * .26, w = 1.0 - .07 * k, p = (r, y, a, o) => [Math.sin(a) * r + Math.cos(a) * o, y + .4, Math.cos(a) * r - Math.sin(a) * o], A = p(r0, y0, b, -w), B = p(r0, y0, b, w), C = p(r1, y1, c, w), D = p(r1, y1, c, -w); L.push(...A, ...D, ...C, ...A, ...C, ...B, ...A, ...C, ...D, ...A, ...B, ...C); r0 = r1; y0 = y1; b = c; } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(L, 3)); g.add(q, 0xff5a10, 1, () => { }); } return dress(g,'lava'); },
  // a piece of sea in a cup of rock
  sea() { const g = new Geo(); g.isle(46, 58, 0x1f86c8, 0x3d4a6a, 33, (x, z) => .9 * Math.sin(x * .35 + z * .2) + .6 * Math.sin(z * .5), .62, .12); // Follow the actual shoreline, then fan the falls away from the cliff.
    const n=LITE?16:32;
    function edge(i){
      const a=i%n*TAU/n,r=46*(1+.16*(H(i%n,33)-.5)+.07*Math.sin(a*3+33));
      return new T.Vector3(Math.sin(a)*r*.62,0,Math.cos(a)*r);
    }
    for(let i=0;i<n;i++){
      const A=edge(i),B=edge(i+1),h=12+H(i,11)*31;
      for(let j=0;j<(LITE?2:4);j++){
        const u=j===0?0:H(i,j)*.83,w=j===0?1:.045+H(j,i)*.14;
        const path=(t,y)=>{const v=A.clone().lerp(B,t).multiplyScalar(1.005+.11*Math.sqrt(y)+j*.004);v.y=.44-y*h*(j?.74:1);return v.toArray();};
        const P=[];
        for(const [v,V] of [[0,.13],[.13,1]]){
          const a=path(u,v),b=path(u+w,v),c=path(u+w,V),d=path(u,V);
          P.push(...a,...b,...c,...a,...c,...d,...a,...c,...b,...a,...d,...c);
        }
        const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));
        g.add(geo,j?0xc2ffff:0x32c5f4,.29,(c,x,y)=>c.multiplyScalar(cl(1+y/h*.8,.22,1)));
      }
      const C=A.clone().lerp(B,.5);
      g.box(A.distanceTo(B)+.6,1.2,3.4,C.x,0,C.z,0xc8faff,.35,Math.atan2(A.z-B.z,B.x-A.x));
      if(!LITE&&i%2)g.ball(2,A.x,.55,A.z,0xebffff,i);
    }
    return g.done(); },
  dune() { const g = new Geo(), h = (x, z) => 6 * Math.max(0, 1 - Math.abs(x + 3 + 4 * Math.sin(z * .09)) / 15) + 2 * Math.max(0, 1 - Math.abs(z - 12) / 9); g.isle(30, 28, 0xe8b25a, 0xa8683a, 41, h); for (const [x, z, s] of [[14, -8, 1], [19, 2, .8], [11, 13, 1.15]]) { const y = h(x, z) - .5; let X = x, Y = y; for (let i = 0; i < 6; i++) { g.cone(.6 * s, .5 * s, 2.1 * s, 6, X, Y, z, 0x8a5a30); Y += 2 * s; X += .22 * i * s * .5; } for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.add(new T.BoxGeometry(1.1 * s, .2, 6 * s).translate(0, 0, 2.9 * s).rotateX(.42).rotateY(a).translate(X, Y + .3, z), i % 2 ? 0x3f9c36 : 0x57b83e); } } for (let i = 0; i < 3; i++) g.box(4 - i, 3, 4 - i, -14, i * 3 - .4, -12 + i * .4, 0xd9a050); return dress(g,'dune'); },
  gate() { const g = new Geo(); g.add(new T.TorusGeometry(22, 1.7, LITE?5:8, LITE?24:40), 0x3a3560); g.add(new T.TorusGeometry(20.2, .55, LITE?3:6, LITE?24:40), 0x35e0ff, 1); g.add(new T.TorusGeometry(23.6, .4, LITE?3:6, LITE?24:40), 0xff3aa0, 1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.add(new T.BoxGeometry(5, 5, 4).rotateZ(a).translate(Math.cos(a) * 22, Math.sin(a) * 22, 0), 0x57518a); } return g.done(); },
  // the oldest world of all: a heart of big dots
  dots() { const g = new Geo(), M = ['.KK...KK.', 'KRRK.KRRK', 'KRWRKRRRK', 'KRWRRRRRK', 'KRRRRRRRK', '.KRRRRRK.', '..KRRRK..', '...KRK...', '....K....'], C = { K: 0x1c1140, R: 0xff2f55, W: 0xffffff }; M.forEach((r, j) => [...r].forEach((c, i) => { if (C[c] !== undefined) g.box(2.9, 2.9, 2.9, (i - 4) * 3, (8 - j) * 3 - 12, 0, C[c], c === 'K' ? 0 : .55); })); return g.done(); },
};
// what hangs where: angle from the far end of the phone (degrees, to the right), distance, height, size, turn
const HANG = [['castle', -24, 172, 20, 1.15, .3], ['city', 23, 190, 4, 1.2, -.4], ['hill', -58, 118, 26, 1, 0], ['road', 62, 142, 42, 1.1, .5], ['lava', 98, 176, -26, 1.2, 0], ['dune', -104, 156, -18, 1.1, .7], ['gate', 3, 236, 74, 1.5, 0], ['dots', -39, 146, 74, 1, .5], ['dots', 138, 120, 52, .8, -2.2], ['hill', 160, 168, -34, 1.2, 2], ['castle', 196, 190, 34, 1, 3], ['road', -146, 132, 30, 1, -2.4], ['city', 122, 260, 52, 1.4, 1], ['sea', 90, SEA_AT, -4.2, 1, 0], ['sea', -90, SEA_AT, -4.2, 1, Math.PI]];

export class Mixed {
  constructor(near, A) { this.near = near; this.A = A; this.g = new T.Group(); this.g.visible = false; near.add(this.g); this.m = []; this.t = 0; }
  *parts() {
    if (this.ready) return; this.mat ||= patch(new T.MeshLambertMaterial({ vertexColors: true }), { key: 'mixIsle', ink: true, vhead: 'attribute float aGl; varying float vGl; varying vec3 vMx,vMn;', begin: 'vec3 transformed=position; vGl=aGl; vMx=position; vMn=normal;', fhead: 'varying float vGl; varying vec3 vMx,vMn;',
      color: 'float mw=0.; if(vGl>1.5&&abs(vMn.y)<.5){ float mu=abs(vMn.x)>.5?vMx.z:vMx.x; vec2 mc=vec2(mu/2.3,vMx.y/3.1),mi=floor(mc),mf=abs(fract(mc)-.5); float me=step(mf.x,.31)*step(mf.y,.30); mw=me*step(.42,fract(sin(dot(mi,vec2(12.9,78.2))+vMn.x*3.)*43758.5)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.05,.12),me*.8); }', light: 'outgoingLight+=diffuseColor.rgb*(vGl<1.5?vGl*1.25:0.)+mw*vec3(1.,.78,.36)*.95;' });
    const G = {}; for (const [k, a, d, y, s, r] of HANG) { if (!G[k]) { G[k] = MAKE[k](); yield; } const m = new T.Mesh(G[k], this.mat), w = a / 180 * Math.PI; m.userData = { x: Math.sin(w) * d, y, z: -Math.cos(w) * d, s, r, k, i: this.m.length }; if (LITE && (k === 'dots' && a > 0 || a === 122)) continue; this.m.push(m); this.g.add(m); } this.ready = true;
  }
  hide() { this.g.visible = false; this.t = 0; }
  // ar: the arena, on: is this its world? k: how much of it is there (the finale lets it fall apart)
  step(dt, ar, on, k = 1) {
    if (!on) { if (this.g.visible) this.hide(); return; } if (!this.ready) for (const _ of this.parts()) { /* at once */ } this.t += dt; this.g.visible = true; this.g.position.copy(ar.c).sub(ar.h.org()); const t = this.t;
    for (const m of this.m) { const u = m.userData, a = cl((t - .05 - u.i * .07) / .42), e = a >= 1 ? 1 : 1 + 2.1 * (a - 1) ** 3 + 1.1 * (a - 1) ** 2, sea = u.k === 'sea', q = sea ? 0 : 1, f = .23 + .05 * (u.i % 4); m.visible = a > 0; m.scale.setScalar(Math.max(.001, u.s * e)); m.position.set(u.x + q * 5 * Math.sin(t * f + u.i), u.y + q * 4 * Math.sin(t * (f + .2) + u.i * 2), u.z + q * 5 * Math.cos(t * f + u.i)); m.rotation.set(q * .07 * Math.sin(t * .5 + u.i), u.r + (u.k === 'dots' ? t * .7 : q * .10 * Math.sin(t * .21 + u.i)), q * .08 * Math.cos(t * .43 + u.i)); if (k < 1) { m.position.multiplyScalar(1 + (1 - k) * .8); m.position.y -= (1 - k) ** 2 * 260; m.rotation.x += (1 - k) * (u.i % 2 ? 1 : -1); } if (u.k === 'lava' && a >= 1 && Math.random() < dt * 14) { const p = m.localToWorld(new T.Vector3(0, 23, 0)).add(ar.h.org()); ar.h.fx?.()?.add(11, p, new T.Vector3(0, 26, 0), 1.6, 1.3, LITE ? 1 : 3, 12); } }
  }
}
