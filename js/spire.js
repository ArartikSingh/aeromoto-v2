// The colossal tower of the green world: one carved surface (tools/make_spire.mjs), with its shadows already in it. Near
// and far are drawn from the same data, like the cities. As the hill comes back it sinks into the ground.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, SPLIT, LITE } from './shared.js';
import { hash, noise } from './terrain.js';
const NH = 72, NA = 96;
export const SIZE = 150, REACH = 17 * SIZE;                  // metres in one unit of the model; how far its foot reaches
export class Spire {
  constructor(near, far, d) {
    const raw = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; }, p = new Int16Array(raw(d.p).buffer), e = raw(d.e), i = raw(d.i).buffer;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const I = new T.InterleavedBuffer(e, 8); g.setAttribute('aN', new T.InterleavedBufferAttribute(I, 3, 0, true)); g.setAttribute('aE', new T.InterleavedBufferAttribute(I, 3, 3, true)); g.setIndex(new T.BufferAttribute(d.wide ? new Uint32Array(i) : new Uint16Array(i), 1));
    // how far the walls stand out, for every direction and height, so that nobody rides or flies through them
    { let top = 1; for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]); this.tall = top * .0015384615 * SIZE; const R = this.hull = new Float32Array(NH * NA); for (let i = 0; i < p.length; i += 3) { if (p[i + 1] < 0) continue; const h = Math.max(0, Math.min(NH - 1, p[i + 1] / top * NH | 0)), a = (Math.atan2(p[i], p[i + 2]) / 6.2832 + 1) % 1 * NA | 0, k = h * NA + a % NA; R[k] = Math.max(R[k], Math.hypot(p[i], p[i + 2]) * .001 * SIZE); } for (let h = NH - 1; h >= 0; h--) for (let a = 0; a < NA; a++) if (!R[h * NA + a]) R[h * NA + a] = Math.max(R[h * NA + (a + 1) % NA], R[h * NA + (a + NA - 1) % NA], h < NH - 1 ? R[(h + 1) * NA + a] : 0); }
    this.p = new T.Vector3(); this.u = { ...U, uCO: { value: new T.Vector3() }, uSc: { value: SIZE } }; this.m = [near, far].map((s, k) => { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS.replace('KEEP', k ? '<' : '>=') })); m.frustumCulled = false; m.visible = false; s.add(m); return m; });
    // the old town around its foot: a few hundred small houses with red roofs
    const P = [], Q = [], K = [], face = (k, ...v) => { const a = v[0], b = v[1], c = v[2], n = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize(); for (let i = 1; i < v.length - 1; i++) for (const q of [a, v[i], v[i + 1]]) { P.push(...q); Q.push(n.x, n.y, n.z); K.push(k); } }, h = .5, o = .58, t = 1.62;
    face(0, [-h, -1, h], [h, -1, h], [h, 1, h], [0, t - .1, h], [-h, 1, h]); face(0, [h, -1, -h], [-h, -1, -h], [-h, 1, -h], [0, t - .1, -h], [h, 1, -h]); face(0, [h, -1, h], [h, -1, -h], [h, 1, -h], [h, 1, h]); face(0, [-h, -1, -h], [-h, -1, h], [-h, 1, h], [-h, 1, -h]); face(1, [-o, .94, o], [0, t, o], [0, t, -o], [-o, .94, -o]); face(1, [o, .94, -o], [0, t, -o], [0, t, o], [o, .94, o]);
    const H = this.town = new T.InstancedBufferGeometry(); H.setAttribute('position', new T.Float32BufferAttribute(P, 3)); H.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); H.setAttribute('aK', new T.Float32BufferAttribute(K, 1)); this.nT = LITE ? 380 : 1000; H.setAttribute('aO', new T.InstancedBufferAttribute(new Float32Array(this.nT * 4), 4)); H.setAttribute('aS', new T.InstancedBufferAttribute(new Float32Array(this.nT * 4), 4)); H.instanceCount = 0;
    for (const [k, sc] of [near, far].entries()) { const m = new T.Mesh(H, new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, vertexShader: HV, fragmentShader: HF.replace('KEEP', k ? '<' : '>=') })); m.frustumCulled = false; m.visible = false; sc.add(m); this.m.push(m); }
  }
  // ground: the height of the land. wet: whether there is water. to: where it is looked at from
  place(x, y, z, ground, wet, to) {
    this.p.set(x, y, z); const A = this.town.attributes.aO, S = this.town.attributes.aS, a0 = Math.atan2(to.x - x, to.z - z), homes = this.homes = []; let n = 0, i = 0; this.town.instanceCount = 0;
    // the houses are set a few at a time, so arriving costs nothing
    this.sow = ms => { const T1 = performance.now(); for (; i < 9000 && n < this.nT && performance.now() - T1 < ms; i++) { const a = a0 + (hash(i, 1, 900) - .5) * 4.4, r = 1980 + 1650 * hash(i, 2, 900) ** 1.25, dx = Math.sin(a) * r, dz = Math.cos(a) * r, X = x + dx, Z = z + dz; if (noise(X / 330, Z / 330, 901) + .5 * noise(X / 120, Z / 120, 902) < .16 + .00011 * (r - 1980)) continue; if (Math.abs(noise(X / 260 + 7, Z / 260, 903)) < .035 || wet(X, Z)) continue;
      const big = hash(i, 3, 900), w = 17 + 17 * hash(i, 4, 900), tall = big > .985; const Y = ground(X, Z), hh = tall ? 62 : 12 + 13 * hash(i, 6, 900), k = n; A.setXYZW(n, dx, Y - y, dz, hash(i, 5, 900)); homes.push({ x: X, z: Z, y: Y, w, d: w, h: hh, house: true, hide: () => { S.setY(k, 0); S.setX(k, 0); S.needsUpdate = true; } }); S.setXYZW(n, tall ? 20 : w, hh, tall ? 20 : w * (1 + .7 * hash(i, 7, 900)), Math.round(a * 2) / 2 + 1.571 * (hash(i, 8, 900) > .5) + .25 * noise(X / 200, Z / 200, 904)); n++; }
      this.town.instanceCount = n; A.needsUpdate = S.needsUpdate = true; if (i >= 9000 || n >= this.nT) this.sow = null; };
  }
  // the wall's distance from the middle, at a place seen from the foot of the tower
  rim(x, z, y) { if (y > this.tall) return 0; const h = Math.max(0, Math.min(NH - 1.001, y / this.tall * NH - .5)), a = (Math.atan2(x, z) / 6.2832 + 1) % 1 * NA - .5 + NA, i = h | 0, j = a | 0, u = h - i, w = a - j, g = (k, l) => this.hull[k * NA + l % NA], m = k => g(k, j) * (1 - w) + g(k, j + 1) * w; return m(i) * (1 - u) + m(Math.min(NH - 1, i + 1)) * u; }
  set visible(v) { for (const m of this.m) m.visible = v; }
  update(org) { this.u.uCO.value.copy(this.p).sub(org); }
}
const VS = `#define VERT\n${SKY} attribute vec3 aN,aE; uniform vec3 uCO; uniform float uSc; varying vec3 vP,vN,vR,vE; void main(){ vP=position*vec3(.001,.0015384615,.001); vN=normalize(aN*2.-1.); vE=vec3(aE.xy,floor(aE.z*255.+.5)); vec3 q=uCO+vP*uSc; float gk=uWave>1e6?1.:smoothstep(0.,.9,growK(uCO.xz-uCam.xz+uCW)); q.y-=gk*uSc*52.; q.y+=dropY(q.xz-uCam.xz); vR=q-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const FS = `${SKY} uniform float uSc; varying vec3 vP,vN,vR,vE;
  vec4 tri(vec3 p,vec3 w){ return texture2D(uNoise,p.zy)*w.x+texture2D(uNoise,p.xz)*w.y+texture2D(uNoise,p.xy)*w.z; }
  /* what it is made of: 0 roof, 1 wall, 2 statue, 3 rock, 4 cloth, 5 rope and planks */
  void main(){ float D=length(vR); if(D KEEP ${SPLIT}.) discard; vec3 n=normalize(vN),vd=vR/D,w=pow(abs(n),vec3(3.)); w/=w.x+w.y+w.z; float m=vE.z; vec3 p=vP;
    vec4 a=tri(p*vec3(.050,.026,.050),w),b=tri(p*vec3(.23,.12,.23)+.3,w),c=tri(p*vec3(1.1,.7,1.1)+.6,w),e=tri(p*vec3(5.3,4.1,5.3),w); float close=1.-smoothstep(1800.,5200.,D), wall=step(.5,m)*step(m,1.5),cut=step(m,2.5),wild=step(2.5,m)*step(m,3.5);
    n=normalize(n+(b.rgb-.5)*mix(.70,.22,cut)+(c.rgb-.5)*mix(.75,.35,cut)+(e.rgb-.5)*.35*close);
    vec3 stone=mix(vec3(.36,.355,.345),vec3(.60,.565,.49),smoothstep(.34,.66,a.r*.55+b.g*.45)),rock=mix(vec3(.17,.18,.195),vec3(.47,.45,.40),smoothstep(.30,.70,a.g*.4+b.r*.35+c.g*.25)); vec3 col=mix(rock,stone,cut); col*=.72+.56*c.r; col*=mix(1.,.62,smoothstep(.56,.72,texture2D(uNoise,vec2((p.x+p.z)*.21,p.y*.012)).g)*(1.-abs(n.y)));      /* rain has run down it for ages */
    /* gold in the stone, in veins that branch */
    float v1=abs(a.b-.5+.16*(b.b-.5)),v2=abs(b.a+b.b*.5-.75+.2*(c.r-.5)),vein=max(smoothstep(.026,.006,v1),.75*smoothstep(.030,.004,v2)*smoothstep(.10,.03,v1)); vein*=smoothstep(.38,.52,a.g); col=mix(col,vec3(.86,.44,.075),vein*.85);
    if(wall>.5){ float cy=p.y*3.2,ln=abs(fract(cy)-.5),aa=clamp(fwidth(cy),.02,.5); vec2 q2=vec2((w.x>.5?p.z:p.x)*1.7+.5*mod(floor(cy),2.),0.); float jt=abs(fract(q2.x)-.5); float j=max(smoothstep(.5-.05-aa,.5-.01,ln),smoothstep(.5-.03-aa*.6,.5-.005,jt)); col*=1.-.20*j*(1.-smoothstep(.12,.42,aa)); }
    if(m>3.5&&m<4.5){ col=mix(vec3(.50,.035,.030),vec3(.26,.012,.03),smoothstep(.4,.6,b.r)); col=mix(col,vec3(.80,.46,.10),smoothstep(.05,.02,abs(fract(p.y*.31)-.5))); } else if(m>4.5) col=vec3(.17,.095,.05)*(.7+.6*c.r); else if(m<.5) col=mix(vec3(.50,.13,.065),vec3(.36,.10,.07),c.g);
    /* green on every ledge low down */
    float gy=p.y-.19*p.z,grass=smoothstep(.50,.74,n.y+(b.g-.5)*.5)*smoothstep(11.,4.,gy)*wild; col=mix(col,mix(vec3(.045,.13,.022),vec3(.13,.25,.03),b.r),max(grass,smoothstep(2.2,.2,gy+(b.r-.5)*2.4)*.8*wild));
    float ao=vE.x,sh=smoothstep(.12,.62,vE.y),nl=toonN(dot(n,uSun)); vec3 lit=uSunC*nl*sh*.92+uAmb*(.24+.86*ao)*(.72+.28*n.y)+uGnd*(.35*ao)*(1.-n.y)*.8+uSunC*.055*ao; lit+=uNight*uA*.05; vec3 o=col*lit; if(wall>.5) o+=uNight*vec3(1.5,.8,.25)*step(.93,e.r)*ao*.4;
    vec3 air=hazed(o,vR,uHaze*1.15); air=mix(air,hazed(uMid*.35+uHor*.45,vR,uHaze*1.5),smoothstep(3.4,-.6,gy+(a.r-.5)*3.)*.38*(1.-uNight*.7)); gl_FragColor=vec4(air,D<${SPLIT}.?.5:.9); }`;

const HV = `#define VERT
${SKY} attribute float aK; attribute vec4 aO,aS; uniform vec3 uCO; varying vec3 vN,vR,vP; varying vec2 vK,vG; void main(){ vec3 q=position*aS.xyz; float c=cos(aS.w),s=sin(aS.w); q.xz=vec2(q.x*c+q.z*s,-q.x*s+q.z*c); vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c); vP=position*aS.xyz; vK=vec2(aK,aO.w); vG=abs(normal.x)>.5?vP.zy:vP.xy; vec3 b=uCO+aO.xyz; float gk=uWave>1e6?1.:smoothstep(0.,.5,growK(b.xz-uCam.xz+uCW)); q=b+q*(1.-gk); q.y+=dropY(q.xz-uCam.xz); vR=q-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); if(gk>.99) gl_Position=vec4(3.,3.,3.,1.); }`;
const HF = `${SKY} varying vec3 vN,vR,vP; varying vec2 vK,vG; void main(){ float D=length(vR); if(D KEEP ${SPLIT}.) discard; vec3 n=normalize(vN),v=vR/D; float k=vK.y; vec3 wall=mix(vec3(.62,.55,.44),vec3(.44,.40,.35),fract(k*7.)); wall=mix(wall,vec3(.70,.67,.60),step(.7,fract(k*13.))); vec3 roof=mix(vec3(.50,.135,.060),vec3(.33,.10,.065),fract(k*5.)); roof=mix(roof,vec3(.20,.21,.26),step(.86,fract(k*11.)));
  vec2 f=fract(vG/vec2(4.6,5.4)+vec2(.5,0.)); float win=step(.32,f.x)*step(f.x,.66)*step(.30,f.y)*step(f.y,.72)*(1.-smoothstep(500.,1500.,D)); vec3 c=mix(mix(wall,vec3(.06,.08,.12),win),roof*(.80+.35*step(.5,fract(vP.y*.8))*(1.-smoothstep(300.,900.,D))),vK.x); vec3 o=c*(uSunC*toonN(dot(n,uSun))*.92+uAmb*(.62+.38*n.y)+uGnd*.20); o+=(1.-vK.x)*uNight*vec3(1.6,.85,.28)*max(win,.30*smoothstep(900.,2600.,D))*step(.35,fract(k*17.)); gl_FragColor=vec4(hazed(o,vR,uHaze),D<${SPLIT}.?.5:.9); }`;
