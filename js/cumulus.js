// Clouds with a body. From far off a cloud is a painted picture (far.js). When you come near, the very same picture gets thick: its outline, its light and its
// heaps stay as they were (cloudshape.js works out how deep each spot is), and it never fades. Whoever flies into it bores a hole that stays, its rim puffed up,
// and pulls two torn strips of cloud out behind him. Every cloud is one box that is looked through step by step to the skin of the cloud.
// All of them are drawn into a smaller picture of their own, with their depth, and that is laid into the scene: soft as they are nobody sees it, and it costs a quarter.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, dropY, LITE, PRO } from './shared.js';
import { VOL, fireNoise } from './boom.js';
import { build, pixels, thick, SW, SH } from './cloudshape.js';
const N = LITE ? 5 : 7, NP = 10, NT = 9, hyp = (x,y,z=0) => Math.sqrt(x*x+y*y+z*z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const FROM = 2.3; const BORED = 6.5;                    // in half widths: from here on the picture is a body; one with a hole in it stays a body for longer
const AGE = [0, .06, .16, .30, .50, .78, 1.15, 1.65, 2.3];           // the tail: how long ago he was there

const extent = (a,b,c,k,w) => (Math.abs(a)+Math.abs(b)*.625+Math.abs(c)*k)*w+6;
const closest = (a,b) => a.e/a.w-b.e/b.w, farthest = (a,b) => b.e-a.e;
const F = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3();
const V = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
const VS = `#define VERT\n${SKY}\nuniform vec3 kC,kE; varying vec3 vR; varying vec2 vPr; void main(){ vec3 rel=kC+position*kE; vR=rel; vPr=vec2(projectionMatrix[2][2],projectionMatrix[3][2]); gl_Position=projectionMatrix*viewMatrix*vec4(rel+uCam,1.); }`;
const FS = (tail, steps) => `precision highp sampler3D;
${SKY}
uniform sampler3D vol; uniform vec3 kC,kE,kO; uniform vec4 kP[${tail ? NT * 2 : NP}],kEye; uniform float kW,kAl;${tail ? '' : ' uniform sampler2D uCl,hT; uniform mat3 kM; uniform vec4 kT; uniform vec3 kL; uniform float kPix;'}  uniform int kPn; varying vec3 vR; varying vec2 vPr;
float smn(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float bub=0.,hol=1e3;
/* a stretch of the way: how far a point is from its skin */
float cone(vec3 p,vec4 a,vec4 b){ vec3 q=b.xyz-a.xyz,o=p-a.xyz; float t=clamp(dot(o,q)/max(dot(q,q),1e-4),0.,1.); return length(o-q*t)-mix(a.w,b.w,t); }
${tail ? '' : `/* where a spot of the cloud is in its picture. kT: which of the eight, mirrored, how thick it has become, how it melts far off */
vec2 inPic(vec3 q){ return vec2((mod(kT.x,4.)+clamp(q.x*kT.y,-.98,.98)*.5+.5)*.25,(floor(kT.x/4.)+.5-clamp(q.y*1.6,-.98,.98)*.5)*.5); }
vec4 pic(vec2 c,float t){ return textureLod(uCl,vec2(c.x,1.-c.y),max(0.,log2(256./kW*t*kPix))); }
float solid(vec4 t,vec2 e){ return smoothstep(.015,.79,t.a)*smoothstep(0.,.34,t.g*1.6+t.a*.5)*(1.-smoothstep(.84,.98,max(abs(e.x),abs(e.y)*1.6))); }
/* what is taken out of it: the hole he has bored, and the view from the eye to the rider, which is always free. Above 0: gone */
float cut(vec3 p,float m){
  hol=1e3; for(int i=0;i<kPn-1;i++){ if(kP[i+1].w<0.||kP[i].w<0.) continue; hol=min(hol,cone(p,kP[i],kP[i+1])); }
  if(hol<34.) hol+=(textureLod(vol,(p+kO)*.055,0.).a-.5)*3.4+(m-.5)*2.6;
  vec3 e=p+kC,q=kEye.xyz; float t=clamp(dot(e,q)/max(dot(q,q),1e-3),0.,1.); return kEye.w-length(e-q*t); }
`}float map(vec3 p){
  float d=1e4;
${tail ? `  for(int i=0;i<${NT * 2 - 1};i++){ if(i==${NT - 1}) continue; d=min(d,cone(p,kP[i],kP[i+1])); }
  if(d>2.6) return d-1.2; vec3 w=p+kO; float n=textureLod(vol,w/14.,0.).r,m=textureLod(vol,w/5.,0.).a; bub=n; d-=(n-.56)*1.9+(m-.5)*.62;` : `  vec3 q=p*kM/kW; float s=textureLod(hT,inPic(q),0.).r-length(max(abs(q.xy)-vec2(.98,.6125),0.)); d=s<0.?length(vec2(s,q.z)):(abs(q.z)-s*kT.z)*.8; d*=kW;
  float am=min(kW*.05,9.)*kT.z; if(d>am+14.) return min(d-am*.6-2.,kW*.16);
  vec3 w=p+kO; float s2=1./min(kW*.30,54.),m=textureLod(vol,w*s2,0.).r; bub=m; d-=am*(m-.5)*.8; float nr=(1.-smoothstep(120.,460.,length(p+kC)))*kT.z; if(nr>.01){ float o=textureLod(vol,w/15.+m*.12,0.).r; bub=mix(m,m*.5+o*.5,nr); d-=(o-.5)*2.8*nr; }
  /* the hole: its wall is combed along the way, its rim swells */
  float ey=cut(p,m); if(hol<34.){ float rm=min(kW*.022,9.),hq=(hol-rm*1.1)/rm; d-=rm*.95*exp(-hq*hq); float h=max(3.-abs(d+hol),0.)/3.; d=max(d,-hol)+h*h*.75; } d=max(d,ey);`}
${tail ? `  /* the view from the eye to the rider is always free */
  { vec3 e=p+kC,q=kEye.xyz; float t=clamp(dot(e,q)/max(dot(q,q),1e-3),0.,1.); d=max(d,kEye.w*mix(1.9,.55,smoothstep(0.,.8,t))-length(e-q*t)); }` : ''}
  return d; }
void main(){
  vec3 r=normalize(vR),i=1./(abs(r)+1e-6)*(step(0.,r)*2.-1.),a=(kC-kE)*i,b=(kC+kE)*i,lo=min(a,b),hi=max(a,b); float t=max(max(lo.x,lo.y),max(lo.z,.05)),t1=min(hi.x,min(hi.y,hi.z)); if(t1<=t) discard;
${tail ? '' : `  /* the flat picture in its middle: the soft edge comes from there */
  float tp=dot(kC,kM[2])/dot(r,kM[2]),pa=0.; if(tp>.05){ vec3 p=r*tp-kC,q=p*kM/kW; vec4 c=pic(inPic(q),tp); pa=solid(c,q.xy); float ey=cut(p,.5); pa*=1.-smoothstep(-2.,1.,max(ey,-hol)); }
`}  float best=1e3,bt=t,d=1.; bool hit=false; for(int k=0;k<${steps};k++){ d=map(r*t-kC); float e=d/(t*${tail ? '.010' : '.0042'}+${tail ? '.10' : '.14'}); if(e<best){ best=e; bt=t; } if(e<.12){ hit=true; break; } t+=max(d*${tail ? '.72' : '.86'},.02+t*.0012); if(t>t1) break; }
${tail ? `  float al=hit?1.:1.-smoothstep(.12,1.,best); if(!hit&&t<t1&&d<.5) al=max(al,.9); al*=kAl; if(al<.01) discard;
` : `  if(!hit&&t<t1&&d<1.5) hit=true; if(!hit){ if(pa<.004) discard; bt=tp; }
`}  vec3 p=r*bt-kC; float h=${tail ? '.16' : 'clamp(kW*.010,.4,2.2)'}+bt*.0050; map(p); float cre=bub,ho=hol;
  // A missed ray only displays the atlas. No surface normal or light probes needed.
  vec3 n=vec3(0.); float sh=1.;
  if(${tail?'true':'hit && (kT.z>=.004 || ho<7.)'}){
  vec2 e=vec2(1.,-1.); n=normalize(e.xyy*map(p+e.xyy*h)+e.yyx*map(p+e.yyx*h)+e.yxy*map(p+e.yxy*h)+e.xxx*map(p+e.xxx*h));
  /* light: how much cloud lies between here and the sun */
  float s=${tail ? '1.2' : 'min(kW*.055,14.)'}; sh=clamp(.5+.5*map(p+uSun*s+n*s*.25)/s,0.,1.);${tail ? '' : ' sh*=clamp(.62+.5*map(p+uSun*s*3.)/(s*3.),0.,1.);'}
  }
${tail ? `  float l=dot(n,uSun)*.5+.5; l=l*(.30+.70*sh); l=clamp(l*1.12+(cre-.42)*.12,0.,1.); float tone=.06+smoothstep(.25,.30,l)*.24+smoothstep(.43,.48,l)*.32+smoothstep(.66,.72,l)*.24+smoothstep(.86,.92,l)*.14; l=mix(l,tone,.78);
  float up=n.y*.5+.5,cr=smoothstep(.22,.62,cre),back=max(dot(r,uSun),0.),edge=1.-abs(dot(n,r));
  vec3 c=uSunC*(.012+.33*l+.34*pow(back,3.)*edge*edge)+uAmb*(.26+.34*up)*(.70+.30*cr)+vec3(.004,.017,.054); c+=uSunC*.06;
  c=mix(c,vec3(.03,.17,.80)*(l*.62+.10*up)+vec3(.002,.016,.11)+vec3(.35,.5,.8)*pow(back,2.)*edge*.5,uNight*.88); c*=1.-.46*uCloudy;
` : `
  /* the skin shows the picture as it is; only where that has nothing to show, in the hole and on the flanks, it is lit by its own shape */
  vec3 q0=p*kM/kW; vec2 uv=inPic(q0); float nr=(1.-smoothstep(120.,460.,bt))*kT.z; if(nr>.01) uv+=(vec2(textureLod(vol,(p+kO)/33.,0.).r,textureLod(vol,(p.zxy+kO)/33.,0.).r)-.5)*nr*2.4/kW*vec2(.125,.40);
  vec4 t4=pic(uv,bt); float a0=max(max(solid(t4,q0.xy),pa),hit?kT.z*smoothstep(.80,.40,abs(dot(r,kM[2]))):0.),in_=hit?1.-smoothstep(1.,7.,ho):0.,sd=hit?max(in_,kT.z*.85*smoothstep(.50,.16,abs(dot(n,kM[2])))*step(.004,kT.z)):0.;
  float al=kT.w>.25?smoothstep((1.-kAl)*.80,(1.-kAl)*.80+.26+.4*kAl,a0)*min(1.,kAl*4.):a0*kAl; if(al<.004) discard;
  float l=t4.r*max(kL.x,0.)+t4.b*max(-kL.x,0.)+t4.g*max(kL.y+.12,0.),g=t4.g,ta=t4.a,dt=.025*(g-.5); l=mix(l,(smoothstep(.0,.03,l-.14+dt)*.24+smoothstep(.0,.03,l-.34+dt)*.32+smoothstep(.0,.03,l-.55+dt)*.30),uToon*.16);
  float le=dot(n,uSun)*.5+.5; le*=.30+.70*sh; float up=n.y*.5+.5; le=clamp(le*1.05+.22*in_,0.,1.)*(1.-.16*in_); l=mix(l,le*.80,sd); g=mix(g,up*(.30+.45*le)+.24*in_,sd); ta=mix(ta,1.,sd); float fine=(cre-.46)*nr; l=clamp(l*(1.+.24*fine)+fine*.05,0.,1.2); g=clamp(g+fine*.09,0.,1.);
  float back=max(kL.z,0.),rim=pow(1.-min(ta,1.),1.4)*pow(back,2.)*1.35+back*.15*g; vec3 c=uSunC*(l*l*.81+rim*.51+.018)+uAmb*(.23+.29*g)+vec3(.004,.017,.054);
  c+=uSunC*.42*smoothstep(.52,.96,g); c=mix(c,vec3(.03,.17,.80)*(l*.62+.10*g)+vec3(.002,.016,.11)+vec3(.35,.5,.8)*rim*.5,uNight*.88); c=mix(c,uAmb*.30+uB*.05,(1.-smoothstep(.30,.62,a0))*uToon*.15); c*=1.-.46*uCloudy;
`}  vec3 q=r*bt; ${tail ? 'c=hazed(c,q,uHaze);' : 'c=mix(hazed(c,q,uHaze),c,.52*smoothstep(5200.,12000.,length(q)));'} al*=1.-.94*uDustK; gl_FragColor=vec4(c*al,al); float z=(viewMatrix*vec4(q,0.)).z; gl_FragDepth=clamp(.5*(vPr.x*z+vPr.y)/-z+.5,0.,1.); }`;

export class Cumulus {
  constructor(near, pics) {
    const S = this.shape = build(pixels(pics.image)), hf = new Uint16Array(S.length); for (let i = 0; i < S.length; i++) hf[i] = T.DataUtils.toHalfFloat(S[i]); const hT = this.hT = new T.DataTexture(hf, SW, SH, T.RedFormat, T.HalfFloatType); hT.minFilter = hT.magFilter = T.LinearFilter; hT.needsUpdate = true; this.pose = new Map(); this.got=new Map(); this.free=[]; this.active=[];
    if (!VOL.value) for (const _ of fireNoise()); const g = new T.BoxGeometry(2, 2, 2), V4 = n => ({ value: Array.from({ length: n }, () => new T.Vector4()) }), V3 = () => ({ value: new T.Vector3() }); this.eye = { value: new T.Vector4(0, 0, 0, 0) }; this.pix = { value: .001 }; this.sc = new T.Scene(); this.sc.matrixWorldAutoUpdate = true;
    const make = (tail, steps) => { const m = new T.ShaderMaterial({ uniforms: { ...U, vol: VOL, kC: V3(), kE: V3(), kO: V3(), kP: V4(tail ? NT * 2 : NP), kEye: this.eye, kW: { value: 1 }, kAl: { value: 0 }, kPn: { value: 0 }, ...(tail ? {} : { uCl: { value: pics }, hT: { value: hT }, kM: { value: new T.Matrix3() }, kT: { value: new T.Vector4() }, kL: V3(), kPix: this.pix }) }, vertexShader: VS, fragmentShader: FS(tail, steps), transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.BackSide, depthWrite: true }), o = new T.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 5.1; this.sc.add(o); return { o, u: m.uniforms, id: null, w: 0, m:[null,null,new T.Vector3()], c: [0, 0, 0], k: 0 }; };
    this.S = Array.from({ length: N }, () => make(false, LITE ? PRO ? 30 : 22 : 40)); this.tail = make(true, LITE ? 18 : 26); this.tail.o.renderOrder = 5.2; this.way = new Map(); this.H = []; this.pull = 0; this.k = 0; this.t = 0; this.on = true;
    const D = this.dt = new T.DepthTexture(4, 4, T.UnsignedIntType); this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: true, depthTexture: D, generateMipmaps: false });
    const lay = new T.ShaderMaterial({ uniforms: { uND: U.uND, tC: { value: this.rt.texture }, tD: { value: D }, uR: this.res = { value: new T.Vector2(1, 1) } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'uniform float uND; uniform sampler2D tC; uniform highp sampler2D tD; uniform vec2 uR; varying vec2 v; void main(){ vec4 c=texture2D(tC,v); if(c.a<.006) discard; vec2 p=v*uR-.5,f=fract(p); ivec2 i=ivec2(floor(p)),m=ivec2(uR)-1; vec4 d=vec4(texelFetch(tD,clamp(i,ivec2(0),m),0).r,texelFetch(tD,clamp(i+ivec2(1,0),ivec2(0),m),0).r,texelFetch(tD,clamp(i+ivec2(0,1),ivec2(0),m),0).r,texelFetch(tD,clamp(i+1,ivec2(0),m),0).r); float lo=min(min(d.x,d.y),min(d.z,d.w)),hi=max(max(d.x,d.y),max(d.z,d.w)); gl_FragColor=c; gl_FragDepth=1.-hi>.86*(1.-lo)?mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y):lo; gl_FragDepth*=uND; }',
      transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthWrite: true });
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.lay = new T.Mesh(q, lay); this.lay.frustumCulled = false; this.lay.renderOrder = 5.1; this.lay.visible = false; this.lay.userData.puff = true; near.add(this.lay);
  }
  // how near a cloud must be to be a body, in half widths
  from(id) { return this.pose.get(id)?.hole ? BORED : FROM; }
  // seen from behind a cloud is its picture mirrored, and it stays that way when it is a picture again
  side(id) { return this.pose.get(id)?.flip ? -1 : 1; }
  // L: every cloud near by as { id, x, y, z (its foot, from the eye), w, seed, t, f (which picture, mirrored), a: how strong, sm, e: how far }. Gives a body to the nearest; got: how much of the flat picture is left
  pick(L, wx, wy, wz, dt = 1 / 60) {
    this.dts=cl(dt,0,.05); this.got.clear();
    const free=this.free, active=this.active;
    free.length=active.length=0;
    if(!this.on) L.length=0;
    if(L.length>1) L.sort(closest);
    L.length=Math.min(L.length,N);
    // At most seven slots. Preserve their identity without building a map or copying the list.
    for(const s of this.S){
      let i=0;
      while(i<L.length && L[i]?.id!==s.id) i++;
      if(i===L.length){ free.push(s); continue; }
      this.set(s,L[i],wx,wy,wz); L[i]=null;
    }
    for(const q of L) if(q){
      const s=free.pop(); s.id=q.id; this.set(s,q,wx,wy,wz);
    }
    for(const s of free){ s.id=null; s.o.visible=false; }
    for(const s of this.S) if(s.id!==null) active.push(s);
    if(active.length>1) active.sort(farthest);
    for(let i=0;i<active.length;i++) active[i].o.renderOrder=5.1+i*.01;
    return this.got;
  }
  set(s, q, wx, wy, wz) {
    const u = s.u, w = q.w, E = q.e / w, A = this.pose; let P = A.get(q.id); if (!P) { A.set(q.id, P = { M: null, flip: false, hole: false, k: 0 }); if (A.size > 160) for (const [k, v] of A) if (k !== q.id && !this.S.some(o => o.id === k)) { A.delete(k); break; } }
    // it faces you like its picture does, until you are close or have been in it: then it stands still
    const y = q.y + dropY(q.x, q.z); F.set(q.x, y, q.z).normalize(); X.crossVectors(F, UP).normalize(); Y.crossVectors(X, F).normalize().multiplyScalar(.55).addScaledVector(UP, .45).normalize(); const n = P.hole ? sm(BORED * .74, BORED * .95, E) : sm(1.15, FROM * .93, E);
    if (!P.M || n >= 1) { P.flip = P.M && P.M[0].dot(X) < 0 ? !P.flip : P.flip; P.M ||= [new T.Vector3(),new T.Vector3()]; P.M[0].copy(X); P.M[1].copy(Y); } else { const f = P.M[0].dot(X) < 0 ? -1 : 1, k = 1 - Math.exp(-this.dts * 24 * n * n); P.M[0].lerp(X.multiplyScalar(f), k).normalize(); P.M[1].lerp(Y, k).addScaledVector(P.M[0], -P.M[1].dot(P.M[0])).normalize(); }
    const mx=P.M[0], my=P.M[1], mz = V.crossVectors(mx, my), lim = P.hole ? BORED : FROM; P.k = P.hole ? 1 - sm(BORED * .74, BORED * .95, E) : sm(FROM * .95, 1.05, E);
    const cx = q.x + my.x * .3875 * w, cy = y + my.y * .3875 * w, cz = q.z + my.z * .3875 * w; s.w = w; s.e = q.e; s.t = q.t; s.f = q.f * (P.flip ? -1 : 1); s.k = P.k; s.m[0]=mx; s.m[1]=my; s.m[2].copy(mz); s.c[0]=cx+wx; s.c[1]=cy-y+q.y+wy; s.c[2]=cz+wz;
    u.kC.value.set(cx, cy, cz); const zScale=.02+.34*P.k;
    u.kE.value.set(extent(mx.x,my.x,mz.x,zScale,w),extent(mx.y,my.y,mz.y,zScale,w),extent(mx.z,my.z,mz.z,zScale,w));
    u.kW.value = w; u.kM.value.set(mx.x, my.x, mz.x, mx.y, my.y, mz.y, mx.z, my.z, mz.z); u.kT.value.set(q.t, s.f, Math.max(P.k, .0005), q.sm); const S = U.uSun.value; u.kL.value.set(S.dot(mx) * s.f, S.dot(my), S.dot(F)); u.kO.value.set(q.seed * 431, q.seed * 877, q.seed * 193);
    u.kAl.value = q.a * cl((lim - E) / .06); s.o.visible = u.kAl.value > .004; this.got.set(q.id, cl((E - lim + .12) / .06)); this.holes(s);
  }
  // the hole of a cloud into its shader. It opens fast behind him and then stays
  holes(s) { const W = this.way.get(s.id), P = s.u.kP.value; if (!W) { s.u.kPn.value = 0; return; } let n = 0; for (const q of W.L) { if (n >= NP) break; const r = q.end ? -1 : q.r0 + (q.r1 - q.r0) * (1 - Math.exp(-(this.t - q.t) * 1.9)); P[n++].set(q.x, q.y, q.z, r); } s.u.kPn.value = n; }
  // how deep in the cloud a point is, in metres; outside it is below 0
  deep(s, x, y, z) { const w = s.w, D = V.set((x - s.c[0]) / w, (y - s.c[1]) / w, (z - s.c[2]) / w), X = D.dot(s.m[0]), Y = D.dot(s.m[1]), Z = Math.abs(D.dot(s.m[2])); if (Math.abs(X) > 1.1 || Math.abs(Y) > .72 || Z > .5) return -w * .2; const h = thick(this.shape, s.t, s.f, X, Y); return (h < 0 ? -hyp(h, Z) : h - Z) * w; }
  // once a frame: p, v: the rider. Gives back how much he is in a cloud, 0..1
  step(dt, p, v) {
    this.t += dt; const sp = hyp(v.x, v.y, v.z), ux = v.x / (sp || 1), uy = v.y / (sp || 1), uz = v.z / (sp || 1); let k = 0;
    if (sp > 2) for (const s of this.S) {
      if (s.id === null) continue; const D = this.deep(s, p.x, p.y, p.z), F = this.deep(s, p.x + ux * sp * .30, p.y + uy * sp * .30, p.z + uz * sp * .30); let W = this.way.get(s.id); k = Math.max(k, cl(D / 9)); const near = Math.max(D, F) > -9;
      if (!near) { if (W?.open) { W.open = false; const h = W.L[W.L.length - 1]; if (h) { h.r0 = 4; h.r1 = cl(7 + s.w * .055, 10, 32); h.t = this.t; } } continue; } if (!W) { this.way.set(s.id, W = { L: [], open: false }); const Q = this.pose.get(s.id); if (Q) Q.hole = true; if (this.way.size > 14) { const o = this.way.keys().next().value, B = this.pose.get(o); this.way.delete(o); if (B) B.hole = false; } }
      const x = p.x - s.c[0], y = p.y - s.c[1] + .4, z = p.z - s.c[2], lead = cl(sp * .42, 9, 46), R1 = cl(6 + s.w * .05, 9, 30), gap = Math.max(15, s.w * .26), at = (d, r0, r1) => ({ x: x + ux * d, y: y + uy * d, z: z + uz * d, r0, r1, t: this.t });
      if (!W.open) { W.open = true; if (W.L.length) W.L[W.L.length - 1].end = true; W.L.push(at(-14, 4.5, R1), at(0, 4, R1), at(lead, 1, 1)); } else { const L = W.L, h = L[L.length - 1], q = L[L.length - 2], b = L[L.length - 3]; Object.assign(q, { x, y, z, t: this.t, r0: 4.2, r1: R1 }); Object.assign(h, at(lead, 1.1, 1.1)); if (!b || b.end || hyp(b.x - x, b.y - y, b.z - z) > gap) L.splice(L.length - 2, 0, at(0, 4.2, R1 * (.82 + .30 * Math.random()))); }
      while (W.L.length > NP) { W.L.shift(); if (W.L[0]?.end) W.L.shift(); }
    }
    this.k = k; this.strips(dt, p, ux, uy, uz, sp, k); return k;
  }
  // the strips: they hang in the air where he has been, spread, swell and tear
  strips(dt, p, ux, uy, uz, sp, k) {
    this.pull = k > .12 ? Math.min(1, this.pull + dt * 7) : Math.max(0, this.pull - dt / 4.2); const H = this.H, h = hyp(ux, uz), was = H[0]; if (was && hyp(was.x - p.x, was.y - p.y, was.z - p.z) > 60) H.length = 0;
    H.unshift({ t: this.t, x: p.x, y: p.y, z: p.z, rx: h > .15 ? -uz / h : was?.rx ?? 1, rz: h > .15 ? ux / h : was?.rz ?? 0, k: sp > 8 ? this.pull : 0 }); while (H.length > 2 && this.t - H[H.length - 1].t > 2.5) H.pop(); let j = 0, big = 0; const P = this.P ||= Array.from({ length: NT * 2 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < NT; i++) { const at = this.t - AGE[i]; while (j < H.length - 1 && H[j + 1].t > at) j++; const a = H[j], b = H[Math.min(j + 1, H.length - 1)], f = a.t > b.t ? cl((a.t - at) / (a.t - b.t)) : 0, g = AGE[i], K = mix(a.k, b.k, f), r = (g < .16 ? mix(.26, .74, g / .16) : g < .78 ? mix(.66, 1.95, (g - .16) / .62) : mix(1.95, .2, (g - .78) / 1.52)) * (.35 + .65 * K) - (1 - K) * .34 - (K < .02 ? 2 : 0); big = Math.max(big, K);
      for (let q = 0; q < 2; q++) { const o = (q ? 1 : -1) * (.42 + 2.5 * Math.min(1, g * 2.1) + .5 * Math.sin(at * 9 + q * 2) * Math.min(1, g * 4)), e = P[q * NT + i]; e[0] = mix(a.x, b.x, f) + mix(a.rx, b.rx, f) * o; e[1] = mix(a.y, b.y, f) + (q ? .25 : .05) + .6 * Math.sin(at * 7 + q * 3.1) * Math.min(1, g * 4) + g * .5; e[2] = mix(a.z, b.z, f) + mix(a.rz, b.rz, f) * o; e[3] = r; } } this.big = big;
  }
  // the small picture. w, h: how big the real one is; hide: not now (a portal is open)
  paint(R, cam, w, h, hide) {
    const any = !hide && this.on && (this.tail.o.visible || this.S.some(s => s.o.visible)); this.lay.visible = any; if (!any) return; const k = LITE ? .5 : w * h > 3e6 ? .5 : .67, W = Math.max(4, Math.round(w * k)), H = Math.max(4, Math.round(h * k)); if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); this.res.value.set(W, H); } this.pix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1) / H;
    const t = R.getRenderTarget(), c = R.getClearColor(this.cc ||= new T.Color()), a = R.getClearAlpha(), ac = R.autoClear, m = cam.layers.mask; R.setRenderTarget(this.rt); R.setClearColor(0, 0); R.autoClear = false; R.clear(true, true, false); cam.layers.enable(0); R.render(this.sc, cam); cam.layers.mask = m; R.autoClear = ac; R.setClearColor(c, a); R.setRenderTarget(t);
  }
  // right before the picture: cam: where the eye is in the world, p: the rider
  draw(cx, cy, cz, p, free) {
    this.eye.value.set(p.x - cx, p.y - cy + .4, p.z - cz, free ? 1.7 : 0); const t = this.tail; t.o.visible = this.on && this.big > .02; if (!t.o.visible) return; let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const e of this.P) for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], e[i] - 3.4); b[i] = Math.max(b[i], e[i] + 3.4); }
    const m = a.map((q, i) => (q + b[i]) / 2); t.u.kC.value.set(m[0] - cx, m[1] - cy, m[2] - cz); t.u.kE.value.set(...a.map((q, i) => (b[i] - q) / 2)); t.u.kO.value.set(m[0] % 70, m[1] % 70, m[2] % 70); t.u.kAl.value = cl(this.big * 3); this.P.forEach((e, i) => t.u.kP.value[i].set(e[0] - m[0], e[1] - m[1], e[2] - m[2], e[3]));
  }
}
