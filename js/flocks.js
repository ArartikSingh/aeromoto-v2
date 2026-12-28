// Small birds far away. They are what tells you how big a tower, a castle or the sea really is: true to size, dozens at a time,
// turning round the tops of tall things and drifting in long strings over the water.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, LITE, keepAlpha } from './shared.js';
import { castlesNear, citiesNear, dreamsNear, grown, hash, height, inland, seaAt, wave, coast } from './terrain.js';
import { shorePoint, shoreS } from './shore.js';
const EACH = LITE ? 14 : 22, MOST = LITE ? 16 : 26, TAU = Math.PI * 2;
export class Flocks {
  constructor(near) {
    // two wings of two parts each, and a sliver of body
    const P = [], K = [], tri = (...q) => { for (const [x, y, z, k] of q) { P.push(x, y, z); K.push(k); } }; for (const s of [-1, 1]) tri([0, 0, -.16, 0], [s * .5, 0, -.24, 1], [0, 0, .14, 0], [s * .5, 0, -.24, 1], [s * .44, 0, .04, 1], [0, 0, .14, 0], [s * .5, 0, -.24, 1], [s * 1.12, 0, .16, 2], [s * .44, 0, .04, 1]); tri([-.07, 0, -.1, 0], [.07, 0, -.1, 0], [0, 0, .46, 0], [-.06, 0, -.1, 0], [0, 0, -.42, 0], [.06, 0, -.1, 0]);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1)); const n = EACH * MOST; this.a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); this.b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.instanceCount = 0; this.g = g;
    for (let i = 0; i < n; i++) this.b.setXYZW(i, hash(i, 1, 951) * TAU, hash(i, 2, 951), hash(i, 3, 951) * 2 - 1, hash(i, 4, 951) * 2 - 1);
    // everything a flock does is worked out per bird on the graphics chip: a circle with its own wobble, wings that beat in bursts and glide in between
    const m = new T.ShaderMaterial({ uniforms: this.u = { ...U, uFl: { value: Array.from({ length: MOST }, () => new T.Vector4()) }, uFk: { value: Array.from({ length: MOST }, () => new T.Vector4()) }, uPx: { value: .002 } }, side: T.DoubleSide, ...keepAlpha, depthWrite: false,
      vertexShader: `#define VERT\n${SKY} attribute float aK; attribute vec4 aB; uniform vec4 uFl[${MOST}],uFk[${MOST}]; uniform float uPx; varying vec3 vR; varying float vL,vA;
        void main(){ int f=gl_InstanceID/${EACH}; vec4 C=uFl[f],S=uFk[f]; float dir=S.y<0.?-1.:1.,w=abs(S.y),line=S.z,lag=aB.y*(line>.5?1.5:6.28),a=uT*w*(line>.5?1.:.86+.28*aB.y)*dir+S.x-lag*dir+(line>.5?0.:aB.x);
          float R=C.w*(line>.5?1.+.03*aB.z:.62+.75*aB.y); vec3 c=C.xyz+vec3(cos(a)*R*(line>.5?1.9:1.),aB.z*(line>.5?5.:C.w*.42)+sin(uT*.31+aB.x*3.)*C.w*.10,sin(a)*R); vec2 h=normalize(vec2(-sin(a)*(line>.5?1.9:1.),cos(a))*dir); if(uLev.x>0.) c.y+=uLev.y*(c.z-C.z);
          float D=length(c-uCam),s=max(S.w,D*uPx),fl=sin(uT*(9.+3.*aB.y)+aB.x*7.),bt=smoothstep(-.35,.35,sin(uT*.8+aB.x*5.)),wv=mix(.10,fl,bt); vec3 q=vec3(position.x,abs(position.x)*(.12+.62*wv)-(aK>1.5?.22*wv:0.),position.z)*s; float bk=.45*dir; q.xy=vec2(q.x*cos(bk)-q.y*sin(bk),q.x*sin(bk)+q.y*cos(bk));
          vec3 p=c+vec3(-h.y*q.x-h.x*q.z,q.y,h.x*q.x-h.y*q.z); p.y+=dropY(p.xz-uCam.xz); vR=p-uCam; vL=.5+.5*wv; vA=smoothstep(9000.,6200.,D)*smoothstep(26.,60.,D)*min(1.,.45+S.w/max(s,.01)*1.6); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `${SKY} varying vec3 vR; varying float vL,vA; void main(){ if(vA<.02) discard; vec3 c=mix(vec3(.035,.045,.075),vec3(.80,.84,.90)*(uSunC*.4+uAmb*.7),step(.80,vL)*.55); gl_FragColor=vec4(hazed(c,vR,uHaze*.6),vA); }` });
    this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 7; near.add(this.m); this.list = []; this.t = 0;
  }
  // which flocks are about: s how big a bird is, w how fast it goes round, line: strung out one behind the other
  seek(p) {
    const L = [], add = (x, y, z, R, o = {}) => L.push({ x, y, z, R, s: 1.15, w: 15 / R, line: 0, ph: hash(x | 0, z | 0, 952) * TAU, d: Math.hypot(x - p.x, z - p.z), ...o }), green = wave.r < 1e6, up = (x, z) => !green || grown(x, z) > .5;
    for (const c of castlesNear(p.x, p.z, 4200)) if (up(c.x, c.z)) { add(c.x, c.y + c.tall * .86, c.z, 62); add(c.x + 60, c.y + c.tall * 1.25, c.z - 50, 120, { w: -.12 }); }
    for (const c of citiesNear(p.x, p.z, 5200)) { if (!c.dream && !up(c.x, c.z)) continue; const Q = c.T.filter(Boolean).sort((a, b) => b.top - a.top).slice(0, 3); for (const [i, t] of Q.entries()) add(t.x, (t.top ?? t.roof) - 30 - 90 * i, t.z, 85 + 40 * i, { w: (i % 2 ? -1 : 1) * .15 }); }
    if (green && wave.spire) { const X = wave.spire.x, Z = wave.spire.z, Y = height(X, Z); for (const [y, R] of [[260, 820], [620, 700], [1050, 560], [1500, 420], [1950, 300], [2300, 190]]) for (const k of [0, 1]) add(X, Y + y + 90 * k, Z, R + 60 * k, { w: (k ? -1 : 1) * 17 / R, s: 1.7, ph: y + k * 2.4, d: Math.hypot(X - p.x, Z - p.z) * .4, spread: 1 }); }
    if (green && coast.on) { const s0 = shoreS(p.x, p.z), a = shorePoint(0, 0), b = shorePoint(1000, 0), u0 = ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / 1e6 * 1000; for (let i = -4; i <= 4; i++) for (const s of [260, 1100, 2300, 3900]) { const k = Math.round(u0 / 900) + i, h = n => hash(k, s, n), S = s + 500 * h(961); if (h(962) < .25 || Math.abs(S - s0) > 4500) continue; const q = shorePoint((k + .8 * h(963)) * 900, S); if (grown(q.x, q.z) > .3) continue; add(q.x, .19 * q.z + 16 + 70 * h(964), q.z, 70 + 90 * h(965), { line: h(966) < .5 ? 1 : 0, w: (h(967) < .5 ? -1 : 1) * .13, s: 1.3 }); } }
    const C = 1300, ci = Math.floor(p.x / C), cj = Math.floor(p.z / C); for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 4; j <= cj + 2; j++) { const x = (i + hash(i, j, 971)) * C, z = (j + hash(i, j, 972)) * C; if (!up(x, z) || hash(i, j, 973) < .3) continue; const wet = seaAt(x, z) > .5; if (!wet && hash(i, j, 974) < .5) continue; add(x, height(x, z) + (wet ? 22 : 90) + 80 * hash(i, j, 975), z, 60 + 80 * hash(i, j, 976), { line: hash(i, j, 977) < .45 ? 1 : 0, w: (hash(i, j, 978) < .5 ? -1 : 1) * .13 }); }
    L.sort((a, b) => a.d - b.d); this.list = L.slice(0, MOST);
  }
  update(dt, org, eye, fov, tall, on) {
    this.m.visible = on; if (!on) return; if ((this.t -= dt) < 0) { this.t = 1.4; this.seek(eye); } this.u.uPx.value = 2 * Math.tan(fov * Math.PI / 360) / tall * 4.2; const F = this.u.uFl.value, K = this.u.uFk.value; this.list.forEach((q, i) => { F[i].set(q.x - org.x, q.y - org.y, q.z - org.z, q.R); K[i].set(q.ph, q.w, q.line, q.s); }); this.g.instanceCount = this.list.length * EACH;
  }
}
