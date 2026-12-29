// The weather. It turns by itself while you ride: sunny, clear, windy, rain, storm with lightning, a tornado you can ride into,
// and in the desert a wall of sand. Everything here only ever pushes; the bars stay in your hands.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, keepAlpha, LITE, PRO } from './shared.js';
import { surf, height, biome, GRADE } from './terrain.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, R = Math.random;
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = (r, g, b) => new T.Color().setRGB(r, g, b), VS = `#define VERT\n${SKY}`, tc = C(0, 0, 0), t1 = v(), t2 = v();
// cloud: how closed the sky is, rain, wind, dust: a sandstorm around you, sun: how golden the light, bow: a rainbow
const KIND = {
  sunny: { cloud: 0, rain: 0, wind: .22, dust: 0, sun: 1, bow: 0 }, clear: { cloud: 0, rain: 0, wind: .34, dust: 0, sun: .2, bow: 0 }, windy: { cloud: .34, rain: 0, wind: 1, dust: 0, sun: .3, bow: 0 },
  rain: { cloud: .74, rain: .62, wind: .45, dust: 0, sun: 0, bow: 0 }, storm: { cloud: 1, rain: 1, wind: .92, dust: 0, sun: 0, bow: 0 }, tornado: { cloud: .96, rain: .22, wind: 1.1, dust: 0, sun: 0, bow: 0 },
  earthquake: { cloud: .90, rain: 0, wind: .5, dust: 0, sun: 0, bow: 0 },
  sandstorm: { cloud: .30, rain: 0, wind: 1.15, dust: 1, sun: 0, bow: 0 }, shower: { cloud: .22, rain: .40, wind: .3, dust: 0, sun: .7, bow: 1 }, rainbow: { cloud: .08, rain: 0, wind: .25, dust: 0, sun: 1, bow: 1 },
};
export const WEATHERS = ['sunny', 'clear', 'windy', 'rain', 'storm', 'tornado', 'sandstorm', 'earthquake'];
const SAY = { sunny: 'Sunny', clear: 'Clear', windy: 'Windy', rain: 'Rain', storm: 'Storm', tornado: 'Tornado', sandstorm: 'Sandstorm', earthquake: 'Earthquake' };
const quad = (y0 = -1) => new Float32Array([-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0]), many = (n, p, ix = [0, 1, 2, 0, 2, 3]) => { const g = new T.InstancedBufferGeometry(), r = new Float32Array(n * 4); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setIndex(ix); for (let i = 0; i < r.length; i++) r[i] = R(); g.setAttribute('aR', new T.InstancedBufferAttribute(r, 4)); g.instanceCount = n; return g; };

const DRY = 200;                         // seconds
export class Weather {
  constructor(near, h) {
    this.h = h; this.near = near; this.kind = 'sunny'; this.auto = true; this.t = this.age = 0; this.next = 60; this.now = { ...KIND.sunny }; this.snow = this.sand = 0; this.roof = 0; this.flash = 0; this.fs = []; this.bolts = []; this.boltT = 3; this.blow = v(); this.fallA = v(); this.fallB = v(); this.gust = 0; this.last = []; this.spin = 0; this.front = 0; this.cam0 = null;
    this.drops(); this.rings(); this.leaves(); this.bolt(); this.twister(); this.wall();
  }
  add(g, V, F, u, o = {}) { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: VS + V, fragmentShader: SKY + F, ...keepAlpha, depthWrite: false, side: T.DoubleSide, ...o })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; this.near.add(m); return m; }
  // rain, snow and flying sand are the same thing: a box of grains that travels with you
  drops() {
    this.uD = { uBox: { value: v(44, 26, 44) }, uFall: { value: v() }, uVr: { value: v(0, -1, 0) }, uAhead: { value: v() }, uK: { value: 0 }, uMode: { value: new T.Vector2() }, uNeon: { value: 0 } };
    this.mD = this.add(many(PRO ? 2600 : LITE ? 1300 : 4600, quad()), `attribute vec4 aR; uniform vec3 uBox,uFall,uVr,uAhead; uniform float uK; uniform vec2 uMode; varying vec2 q; varying float vA,vH;
      void main(){ q=position.xy; vH=fract(aR.w*17.3); vec3 r=mod(aR.xyz*uBox+uFall,uBox)-uBox*.5; float edge=1.-smoothstep(uBox.x*.30,uBox.x*.5,length(r.xz)); r+=uAhead; r.xz+=uMode.x*.35*vec2(sin(uT*1.3+aR.w*40.),cos(uT*1.1+aR.w*70.)); float D=length(r);
        vec3 sd=normalize(cross(uVr,r+vec3(1e-4))),up=uVr*.5; float w=.0062+D*.00082; if(uMode.x>.5){ up=normalize(cross(sd,r)); w=(.016+.022*aR.w)*(1.+D*.012); up*=w; sd=normalize(cross(up,r)); } if(uMode.y>.5){ w=.012+D*.0011; }
        vA=step(aR.w,uK)*edge*smoothstep(1.3,4.5,D); gl_Position=projectionMatrix*viewMatrix*vec4(uCam+r+sd*q.x*w+up*q.y,1.); if(vA<.01) gl_Position=vec4(3.,3.,3.,1.); }`,
      `varying vec2 q; varying float vA,vH; uniform vec2 uMode; uniform float uNeon; void main(){ float a=uMode.x>.5?1.-smoothstep(.45,1.,length(q)):max(0.,1.-q.x*q.x)*max(0.,1.-q.y*q.y); vec3 c=uMode.y>.5?vec3(.86,.60,.33)*(uAmb*.7+uSunC*.42):mix(uHor*1.2+uAmb*.9+uSunC*.10+vec3(.03,.045,.06)+uBolt*.5,vec3(1.1)*(uAmb+uSunC*.35)+.05,uMode.x); c=mix(c,vH<.42?vec3(.20,.95,1.45):vH<.80?vec3(1.35,.26,1.05):vec3(1.2,1.2,1.4),uNeon*.85); gl_FragColor=vec4(c,a*vA*(uMode.x>.5?.92:uMode.y>.5?.40:.58)); }`, this.uD);
  }
  // rings where the drops land
  rings() {
    const n = this.nR = LITE ? 26 : 90, g = many(n, quad()); this.aP = new T.InstancedBufferAttribute(new Float32Array(n * 4).fill(9), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('aP', this.aP); this.iR = 0; this.toR = 0;
    this.mR = this.add(g, `attribute vec4 aR,aP; varying vec2 q; varying float k; void main(){ q=position.xy; k=aP.w; vec3 p=aP.xyz-uOrgR; float r=(.03+.13*k)*(.6+.8*aR.x); p+=vec3(q.x*r,.03+q.y*r*.19*-1.,q.y*r); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(k>1.) gl_Position=vec4(3.,3.,3.,1.); }`.replace('attribute', 'uniform vec3 uOrgR; attribute'),
      `varying vec2 q; varying float k; void main(){ float l=length(q),e=smoothstep(.62,.80,l)*(1.-smoothstep(.86,1.,l))+.6*(1.-smoothstep(.0,.35,l))*(1.-smoothstep(.0,.4,k)); gl_FragColor=vec4(uHor*.9+uAmb*.7,e*(1.-k)*.60); }`, this.uR = { uOrgR: { value: v() } });
  }
  // leaves on the wind, in the desert dry straw, in the snow white
  leaves() {
    this.uL = { uBox: { value: v(64, 22, 64) }, uFall: { value: v() }, uAhead: { value: v() }, uK: { value: 0 }, uMode: { value: new T.Vector2() } };
    this.mL = this.add(many(LITE ? 70 : 190, quad()), `attribute vec4 aR; uniform vec3 uBox,uFall,uAhead; uniform float uK; varying vec2 q; varying vec4 vR; varying float vL,vA;
      void main(){ q=position.xy; vR=aR; float t=uT*(2.+3.*aR.w)+aR.x*60.; vec3 r=mod(aR.xyz*uBox+uFall+vec3(sin(t*.4),sin(t*.7)*.8,cos(t*.5))*1.4,uBox)-uBox*.5; float edge=1.-smoothstep(uBox.x*.32,uBox.x*.5,length(r.xz)); r+=uAhead; float D=length(r);
        vec3 a=normalize(vec3(sin(t),cos(t*.8),sin(t*.6+2.))),b=normalize(cross(a,vec3(cos(t*.5),.4,sin(t*.9)))); float s=(.07+.10*aR.w)*uK; vL=.55+.45*abs(dot(normalize(cross(a,b)),uSun)); vA=edge*smoothstep(1.5,4.,D)*step(aR.y*.0+aR.z,uK); gl_Position=projectionMatrix*viewMatrix*vec4(uCam+r+(a*q.x*.55+b*q.y)*s,1.); if(vA<.01) gl_Position=vec4(3.,3.,3.,1.); }`,
      `varying vec2 q; varying vec4 vR; varying float vL,vA; uniform vec2 uMode; void main(){ float w=1.-q.y*q.y; if(abs(q.x)>w) discard; float h=fract(vR.x*7.); vec3 c=h<.45?vec3(.17,.36,.035):h<.75?vec3(.52,.40,.045):vec3(.50,.15,.030); c=mix(c,vec3(.62,.46,.24),uMode.y); c=mix(c,vec3(.8,.88,1.),uMode.x); c*=.8+.5*step(.12,abs(q.x)); gl_FragColor=vec4(c*(uSunC*vL*.72+uAmb*1.0),vA); }`, this.uL);
  }
  // lightning: one trunk with branches, drawn anew for every strike
  bolt() {
    const n = this.nB = 420, g = new T.BufferGeometry(); this.bP = new T.BufferAttribute(new Float32Array(n * 18), 3).setUsage(T.DynamicDrawUsage); this.bA = new T.BufferAttribute(new Float32Array(n * 12), 2).setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.bP); g.setAttribute('aA', this.bA); this.uB = { uOrgR: { value: v() }, uI: { value: 0 } };
    this.mB = this.add(g, `uniform vec3 uOrgR; attribute vec2 aA; varying vec2 q; varying float vD; void main(){ q=aA; vec3 p=position-uOrgR; p.y+=dropY(p.xz-uCam.xz); vD=length(p-uCam); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, `varying vec2 q; varying float vD; uniform float uI; void main(){ float x=abs(q.x),a=(exp(-x*x*70.)*1.6+exp(-x*x*7.)*.20)*q.y*uI; gl_FragColor=vec4(mix(vec3(.55,.75,1.9),vec3(2.6,2.9,3.4),exp(-x*x*70.))*a,1.); }`, this.uB, { blendDst: T.OneFactor });
  }
  strike(p, d, fwd, near = false, spot = null) {
    const a = near ? (R() - .5) * .25 : (R() - .5) * 1.5, x = spot ? spot.x : p.x + (fwd.x * Math.cos(a) - fwd.z * Math.sin(a)) * d, z = spot ? spot.z : p.z + (fwd.z * Math.cos(a) + fwd.x * Math.sin(a)) * d, y0 = spot ? spot.y : height(x, z), top = y0 + 620 + 260 * R(), P = this.bP.array, A = this.bA.array; let k = 0; const w0 = 7 + d * .015, sx = -(z - p.z) / d, sz = (x - p.x) / d;
    const seg = (ax, ay, az, bx, by, bz, w, i0, i1) => { if (k >= this.nB) return; const o = k * 18, e = k * 12, X = sx * w, Z = sz * w, V = [[ax - X, ay, az - Z, -1, i0], [ax + X, ay, az + Z, 1, i0], [bx + X, by, bz + Z, 1, i1], [ax - X, ay, az - Z, -1, i0], [bx + X, by, bz + Z, 1, i1], [bx - X, by, bz - Z, -1, i1]]; V.forEach((q, j) => { P.set(q.slice(0, 3), o + j * 3); A.set(q.slice(3), e + j * 2); }); k++; };
    const run = (ax, ay, az, bx, by, bz, w, i, deep) => { const L = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(3, Math.min(42, L / 24 | 0)); let px = ax, py = ay, pz = az, ox = 0, oz = 0; for (let j = 1; j <= n; j++) { const t = j / n; ox = (ox + (R() - .5) * 34) * (1 - t * .25) * (j === n ? 0 : 1); oz = (oz + (R() - .5) * 34) * (1 - t * .25) * (j === n ? 0 : 1); const qx = lerp(ax, bx, t) + ox, qy = lerp(ay, by, t) + (R() - .5) * 9, qz = lerp(az, bz, t) + oz, i1 = i * (deep ? 1 - t * .9 : 1); seg(px, py, pz, qx, qy, qz, w, i * (deep ? 1 - (j - 1) / n * .9 : 1), i1); if (!deep && R() < .22 && t > .12 && t < .9) { const r = (90 + 190 * R()) * (R() < .5 ? -1 : 1); run(qx, qy, qz, qx + sx * r, qy - 80 - 170 * R(), qz + sz * r, w * .55, .55, 1); } else if (deep === 1 && R() < .10) { const r = 60 * (R() < .5 ? -1 : 1); run(qx, qy, qz, qx + sx * r, qy - 60, qz + sz * r, w * .7, i1 * .7, 2); } px = qx; py = qy; pz = qz; } };
    run(x + (R() - .5) * 260, top, z + (R() - .5) * 260, x, y0 - 3, z, w0, 1, 0); this.mB.geometry.setDrawRange(0, k * 6); this.bP.needsUpdate = this.bA.needsUpdate = true; this.bt = 0; this.flash = clamp(1.5 - d / 2600, .45, 1.25); U.uBoltD.value.set(x - p.x, 420, z - p.z).normalize(); this.at = v(x, y0, z);
    const S = this.h.snd, w = Math.min(3.2, d / 700); S.play('boom', clamp(.75 - d / 5200, .16, .62), .62 + .3 * R(), w); if (d < 700) { S.play('crash', .55, .5, w * .5); this.h.shake(.5); } return this.at;
  }
  // the tornado: a funnel in two shells under a turning lid of cloud, a skirt of dust and whatever it has picked up
  twister() {
    const RN = LITE ? 26 : 44, AN = LITE ? 22 : 40, p = [], ix = [], g = new T.BufferGeometry(); for (const s of [0, 1]) for (let i = 0; i <= RN; i++) for (let a = 0; a <= AN; a++) p.push(a / AN, i / RN, s); for (const s of [0, 1]) for (let i = 0; i < RN; i++) for (let a = 0; a < AN; a++) { const b = s * (RN + 1) * (AN + 1) + i * (AN + 1) + a; ix.push(b, b + 1, b + AN + 1, b + 1, b + AN + 2, b + AN + 1); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const u = this.uN = { uP: { value: v() }, uN: { value: 0 }, uSp: { value: 0 }, uDirt: { value: C(.20, .15, .09) } }, path = `uniform vec3 uP,uDirt; uniform float uN,uSp; vec3 stem(float h){ return vec3(sin(h*3.4+uT*.55)*46.*h+sin(h*8.+uT*1.3)*9.*h*(1.-h)*4.,0.,cos(h*2.7+uT*.42)*38.*h); }
      float rad(float h){ return 15.+13.*exp(-h*26.)+30.*h+150.*pow(h,3.2)+70.*smoothstep(.86,1.,h); }`;
    this.mN = this.add(g, path + `varying vec3 vR,vN; varying vec2 q; varying float vS; void main(){ float h=position.y,a=position.x*6.28318,s=position.z; float wob=1.+.10*sin(a*3.+h*22.-uSp*1.7)+.06*sin(a*5.-h*31.-uSp*2.6); float r=rad(h)*wob*mix(1.,.62,s)*(.25+.75*uN); vec3 n=vec3(cos(a),0.,sin(a)); vec3 p=uP+stem(h)+n*r+vec3(0.,h*640.-6.,0.); p.y=mix(uP.y+640.,p.y,clamp(uN*1.25-(1.-h)*.25,0.,1.)); p.y+=dropY(p.xz-uCam.xz); vR=p-uCam; vN=n; q=vec2(position.x,h); vS=s; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      path + `varying vec3 vR,vN; varying vec2 q; varying float vS; void main(){ float h=q.y,D=length(vR); vec3 d=vR/D; float f=abs(dot(normalize(vec3(d.x,0.,d.z)),vN));
        float sp=uSp*(.16+.10*vS); vec2 w=vec2(q.x*2.+sp-h*2.6,h*2.2-uT*.06); float n=texture2D(uNoise,w*vec2(1.,.55)).r*.55+texture2D(uNoise,w*vec2(3.,1.3)+.3).g*.45; float rope=texture2D(uNoise,vec2(q.x*4.+sp*2.-h*9.,h*1.4)).b;
        float a=smoothstep(.05,.62,f)*smoothstep(.20,.62,n+.30*f)*mix(.80,.92,vS)*smoothstep(0.,.03,h)*(1.-smoothstep(.90,1.,h));
        float lit=clamp(dot(vN,normalize(vec3(uSun.x,0.,uSun.z)))*.5+.5,0.,1.); vec3 c=mix(uMid*.30+uAmb*.10,uHor*.62+uAmb*.45+uSunC*.05,smoothstep(.30,.75,n*.65+rope*.30+lit*.22-(1.-f)*.18)); c=mix(uDirt*(uAmb*1.25+uSunC*.5)*(.6+.8*n),c,smoothstep(.0,.34,h+.12*n)); c+=vec3(.75,.85,1.25)*uBolt*.5*n;
        gl_FragColor=vec4(hazed(c,vR,uHaze),a*uN); }`, u, { depthWrite: false });
    // the lid: the cloud it hangs from
    const dg = new T.CircleGeometry(1, LITE ? 40 : 72); this.mC = this.add(dg, path + `varying vec3 vR; varying vec2 q; void main(){ q=position.xy; vec3 p=uP+stem(1.)+vec3(q.x*980.,640.-150.*exp(-dot(q,q)*9.),q.y*980.); p.y+=dropY(p.xz-uCam.xz); vR=p-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      path + `varying vec3 vR; varying vec2 q; void main(){ float l=length(q),a=atan(q.y,q.x)/6.28318; float s=texture2D(uNoise,vec2(a*3.+l*2.2-uSp*.05,l*1.6)).r*.6+texture2D(uNoise,vec2(a*7.+l*4.-uSp*.08,l*3.2)).g*.4; vec3 c=mix(uMid*.32+uAmb*.06,uHor*.62+uAmb*.34,smoothstep(.36,.74,s+.12*l)); c+=vec3(.75,.85,1.25)*uBolt*s; float e=smoothstep(1.,.42,l+(s-.5)*.5); gl_FragColor=vec4(hazed(c,vR,uHaze),e*uN*.96); }`, u);
    // the skirt and the things in the air
    this.mS = this.add(many(LITE ? 26 : 64, quad()), path + `attribute vec4 aR; varying vec3 vR; varying vec2 q; varying float vS; void main(){ q=position.xy; vS=aR.x; float a=aR.x*6.28318+uSp*(.30+.18*aR.y),r=(22.+66.*aR.y)*(.4+.6*uN),t=fract(aR.z+uT*.09); vec3 p=uP+stem(t*.06)+vec3(cos(a)*r,3.+t*30.*(1.3-aR.y),sin(a)*r); p.y+=(p.z-uP.z)*${GRADE}*(1.-t*.5)+dropY(p.xz-uCam.xz); vR=p-uCam; vec3 f=normalize(vR),x=normalize(cross(f,vec3(0.,1.,0.))),y=cross(x,f); float s=(13.+20.*aR.w)*(.5+.5*uN); q*=1.; p+=(x*position.x+y*position.y*.8)*s; vR=p-uCam; vS=sin(t*3.14159); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      path + `varying vec3 vR; varying vec2 q; varying float vS; void main(){ float l=length(q),n=texture2D(uNoise,q*.21+vec2(vR.x*.002-uSp*.02,uT*.03)).r; float a=(1.-smoothstep(.15,1.,l+(n-.5)*1.1))*vS*uN; vec3 c=uDirt*(uAmb*1.3+uSunC*(.45+.35*q.y))*(.7+.7*n)*1.5; gl_FragColor=vec4(hazed(c,vR,uHaze),a*.62*smoothstep(3.,16.,length(vR))); }`, u);
    const bx = new T.BoxGeometry(1, 1, 1), bg = many(LITE ? 50 : 150, bx.attributes.position.array, [...bx.index.array]); bg.setAttribute('normal', bx.attributes.normal);
    this.mJ = this.add(bg, path + `attribute vec4 aR; varying vec3 vR,vN; varying float vS; vec3 tw(vec3 p,float a){ float c=cos(a),s=sin(a); p.xy=mat2(c,s,-s,c)*p.xy; float b=a*1.37; c=cos(b);s=sin(b); p.yz=mat2(c,s,-s,c)*p.yz; return p; }
      void main(){ vS=aR.x; float t=fract(aR.y+uT*(.035+.05*aR.w)),a=aR.x*6.28318+uSp*(.42-.16*t),r=rad(t*.42)*(1.12+.75*aR.z)+7.; vec3 s=aR.x<.35?vec3(3.2,.16,.5):aR.x<.6?vec3(1.5,1.3,1.5):aR.x<.8?vec3(2.2,.12,1.7):vec3(.7,.7,.12); vec3 p=uP+stem(t*.42)+vec3(cos(a)*r,2.+t*250.,sin(a)*r)+tw(position*s*(.7+.8*aR.w),uSp*(1.+aR.z)+aR.y*30.)*step(.1,uN); vN=tw(normal,uSp*(1.+aR.z)+aR.y*30.); p.y+=dropY(p.xz-uCam.xz); vR=p-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); if(t>.96||uN<.5) gl_Position=vec4(3.,3.,3.,1.); }`,
      path + `varying vec3 vR,vN; varying float vS; void main(){ vec3 c=vS<.35?vec3(.30,.17,.07):vS<.6?vec3(.52,.38,.10):vS<.8?vec3(.46,.07,.04):vec3(.10,.24,.04); c*=uAmb*1.2+uSunC*toonN(dot(normalize(vN),uSun)); gl_FragColor=vec4(hazed(c,vR,uHaze),1.); }`, u, { depthWrite: true, transparent: false, blending: T.NoBlending });
    this.tw = null;
  }
  // a wall of sand, hundreds of metres high, that comes over the dunes and swallows you
  wall() {
    const AN = LITE ? 40 : 84, g = new T.PlaneGeometry(1, 1, AN, 14); this.uW = { uP: { value: v() }, uRad: { value: 3000 }, uYaw: { value: 0 }, uN: { value: 0 } };
    this.mW = this.add(g, `uniform vec3 uP; uniform float uRad,uYaw; varying vec3 vR; varying vec2 q; void main(){ q=vec2(position.x+.5,position.y+.5); float a=uYaw+position.x*3.1,n=texture2D(uNoise,vec2(a*.9,uT*.010)).r; float r=uRad*(1.+.16*(n-.5))+q.y*q.y*90.; vec3 p=vec3(uCam.x+sin(a)*r,0.,uCam.z-cos(a)*r); float H=(300.+260.*n)*smoothstep(0.,.14,q.x)*smoothstep(1.,.86,q.x); p.y=uP.y+${GRADE}*(p.z-uCam.z)-90.+q.y*(H+90.)+dropY(p.xz-uCam.xz); vR=p-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `uniform float uN,uRad; varying vec3 vR; varying vec2 q; void main(){ float x=q.x*9.; vec2 w=vec2(x*.34+uT*.006,q.y*.62-uT*.022); vec2 wp=texture2D(uNoise,w*.7).rg-.5; float a=texture2D(uNoise,w+wp*.35).r,b=texture2D(uNoise,w*2.7+wp*.8+uT*.012).g,c0=texture2D(uNoise,w*6.+wp).b; float n=a*.55+b*.30+c0*.15,up=texture2D(uNoise,w+wp*.35+vec2(.02,.055)).r*.55+b*.30+c0*.15;
        float lit=clamp((n-up)*5.+.42+q.y*.35,0.,1.); vec3 S=uAmb*.75+uSunC*.55; vec3 c=mix(vec3(.15,.064,.022),vec3(.74,.42,.18),smoothstep(.10,.90,lit))*S; c=mix(c*.72,c,smoothstep(0.,.35,q.y)); float e=smoothstep(1.,.66,q.y+(n-.5)*.75)*smoothstep(0.,.10,q.x)*smoothstep(1.,.90,q.x); float air=1.-exp(-uRad*.00016); c=mix(c,uHor*.8,air*.42); gl_FragColor=vec4(c,e*uN); }`, this.uW);
  }
  meshes() { return [this.mD, this.mR, this.mL]; }        // the ones that can come along to other worlds
  reset() { this.drop(); const own = this.auto ? '' : this.kind; this.turns = 0; this.shook = false; this.kind = 'sunny'; this.t = this.age = 0; this.next = 60; Object.assign(this.now, KIND.sunny); this.front = 0; this.flash = 0; if (own) { this.set(own, false); this.next = 1e9; if (own !== 'sandstorm') Object.assign(this.now, KIND[own]); } }
  // while the opening film runs the sun shines, whatever was chosen before
  calm() { this.drop(); this.auto = true; this.kind = 'sunny'; this.t = this.age = this.turns = this.flash = this.front = 0; this.next = 60; Object.assign(this.now, KIND.sunny); }
  drop() { this.tw = null; this.uN.uN.value = 0; if (this.held) this.held = 0; }
  // name: one of KIND. loud: say it on the screen
  set(k, loud = true, secs = 0) {
    if (!KIND[k]) return; if (k === this.kind && this.t > 2) { this.next = this.t + 40; return; } if (this.kind === 'tornado' && this.tw) this.tw.end = Math.min(this.tw.end, this.tw.t + 5); this.last = [this.kind, ...this.last].slice(0, 2); this.kind = k; this.t = 0; this.next = secs || { sunny: 46, clear: 38, windy: 36, rain: 40, storm: 50, tornado: 58, sandstorm: 46, earthquake: 70, shower: 26, rainbow: 30 }[k]; this.boltT = 5; this.front = k === 'sandstorm' ? 1 : 0; this.told = false; if (this.last[0] === 'earthquake' && k !== 'earthquake') this.h.settled?.(); this.quaked = 0;
    if (loud) { const S = { storm: ['storm', 'Storm', 'Hold on tight'], tornado: ['storm', 'Tornado', 'Ride into it, if you dare'], sandstorm: ['desert', 'Sandstorm', 'Here comes a'] }[k]; if (S) this.h.place(...S); }
  }
  // the next one: what fits the country you are in, and never the same twice in a row
  turn(p) {
    if (this.age >= DRY) this.turns = (this.turns || 0) + 1; const room = this.h.room(); if (this.turns >= 3 && !this.shook && room) return this.set('earthquake');
    // the first minutes of a ride stay dry and bright, only the wind may get up
    if (this.age < DRY) { const L = ['sunny', 'clear', 'windy'].filter(k => k !== this.kind); return this.set(L[R() * L.length | 0], false); }
    const B = biome(p.x, p.z), wet = this.kind === 'rain' || this.kind === 'storm' || this.kind === 'tornado', L = B.sand > .5 ? ['sunny', 'windy', 'sandstorm', 'sandstorm', 'tornado'] : B.snow > .5 ? ['clear', 'rain', 'storm', 'sunny'] : ['sunny', 'clear', 'windy', 'rain', 'storm', 'storm', 'tornado', 'earthquake']; if (wet && R() < .6) return this.set(B.sand > .5 ? 'sunny' : 'rainbow'); let k; for (let i = 0; i < 9; i++) { k = L[R() * L.length | 0]; if (k !== this.kind && !this.last.includes(k) && (k !== 'earthquake' || room)) break; } this.set(k === 'earthquake' && !room ? 'windy' : k);
  }
  cycle() { if (this.locked) return; this.auto = false; const i = WEATHERS.indexOf(this.kind); this.pick(WEATHERS[(i + 1) % WEATHERS.length]); }
  // quiet: without a title
  mood(k, now) { this.auto = false; this.set(k, false); this.next = 1e9; this.near = true; if (now && KIND[k]) { const d = this.now.dust; Object.assign(this.now, KIND[k]); this.now.dust = Math.min(d, KIND[k].dust); } }
  pick(k) { if (this.locked) return; if (k === 'auto') { this.auto = true; this.next = this.t + 4; return; } this.auto = false; this.set(k); this.next = 1e9; if (!['storm', 'tornado', 'sandstorm', 'earthquake'].includes(k)) this.h.note('Weather', SAY[k]); }
  // back up out of the volcano: a clean, sunny sky
  after() { this.auto = true; this.kind = 'sunny'; this.t = 0; this.next = 40; Object.assign(this.now, KIND.sunny); }
  // the rider went round the crater: by itself the weather moves on, chosen by hand it tries again further down
  missed() { if (this.auto) this.next = this.t + 2; else this.quaked = -14; }
  get label() { return this.auto ? 'Changing' : SAY[this.kind] || 'Changing'; }
  // where: 'earth' lets it turn by itself; other places say what they want. b: the bike
  step(dt, b, cam, org, o) {
    if (o.calm) this.calm(); const N = this.now, p = b.p, out = o.where === 'earth' || o.where === 'back'; this.t += dt; if (o.playing && !o.calm) this.age += dt; if (o.playing && o.where === 'earth' && this.auto && this.t > this.next) this.turn(p);
    const want = out ? KIND[this.kind] : o.want || KIND.clear, slow = ease(this.kind === 'sandstorm' && this.uW.uRad.value > 700 ? .1 : .42, dt); for (const k in N) N[k] = lerp(N[k], want[k], k === 'dust' ? ease(want.dust && this.front > .02 ? .02 : .9, dt) : slow);
    { const B = o.solid ? biome(p.x, p.z) : null; this.snow = lerp(this.snow, B ? ss(.35, .65, B.snow) : 0, ease(1, dt)); this.sand = lerp(this.sand, B ? ss(.35, .65, B.sand) : 0, ease(1, dt)); } this.roof = lerp(this.roof, b.inside || o.roof ? 1 : 0, ease(9, dt));
    if (this.kind === 'earthquake' && out && o.playing && o.solid && this.quaked <= 0 && this.t > 1.2) { this.quaked += dt; if (this.quaked > 0) { if (this.h.quake()) { this.quaked = 1e9; this.shook = true; } else { if (!this.told) { this.told = true; this.h.note('Earthquake', 'It is building up'); } this.quaked = -1.5; if (this.auto && this.t > 20) this.set('storm'); } } }
    // wind comes in gusts
    const t = U.uT.value; this.gust = clamp(.62 + .38 * Math.sin(t * .37) + .25 * Math.sin(t * 1.13 + 2), 0, 1.2); const w = N.wind * (.6 + .5 * this.gust), W = U.uWind.value; W.set(.8, -.6).multiplyScalar(.55 + .95 * w); this.blow.x += W.x * dt; this.blow.y += W.y * dt; U.uBlow.value.set(this.blow.x, this.blow.y); U.uWet.value = N.rain ? Math.min(1, U.uWet.value + dt * .08 * N.rain) * 1 : Math.max(0, U.uWet.value); U.uWet.value = lerp(U.uWet.value, N.rain > .12 ? (1 - this.snow) * Math.min(1, N.rain * 1.4) : 0, ease(N.rain > .12 ? .35 : .09, dt));
    const c0 = t1.copy(cam.position).add(org), cv = this.cam0 && c0.distanceToSquared(this.cam0) < 900 ? t2.copy(c0).sub(this.cam0).divideScalar(Math.max(dt, 1e-3)) : t2.set(0, 0, 0); (this.cam0 ||= v()).copy(c0);
    // what falls
    const snow = this.snow, sand = ss(.25, .8, N.dust) * (1 - N.rain), k = Math.max(N.rain, sand * .9) * (1 - this.roof) * (o.fall ?? 1), D = this.uD, box = D.uBox.value; this.mD.visible = k > .02; if (this.mD.visible) {
      const sp = sand > .5 ? 0 : lerp(-27, -5.5, snow), wx = w * lerp(7, 4, snow) + sand * 34, wz = -w * 5 - sand * 20; D.uVr.value.set(wx - cv.x * .20, sp - cv.y * .12, wz - cv.z * .20).multiplyScalar(snow > .5 ? .02 : .036); const L = D.uVr.value.length(); if (L > 1.15) D.uVr.value.multiplyScalar(1.15 / L); const f = this.fallA; f.x += (wx - cv.x * .45) * dt; f.y += (sp - cv.y * .45) * dt; f.z += (wz - cv.z * .45) * dt; for (const a of ['x', 'y', 'z']) f[a] = ((f[a] % box[a]) + box[a]) % box[a]; D.uFall.value.copy(f); D.uK.value = k; D.uNeon.value = o.where === 'night' ? 1 : 0; D.uMode.value.set(snow > .5 && sand < .5 ? 1 : 0, sand > .5 ? 1 : 0); D.uAhead.value.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(13); D.uAhead.value.y += 3;
    }
    const A = this.aP.array, live = N.rain > .1 && snow < .5 && !this.roof && o.solid; this.mR.visible = live || this.ringOn; this.ringOn = false; if (this.mR.visible) { for (let i = 0; i < this.nR; i++) if (A[i * 4 + 3] <= 1) { A[i * 4 + 3] += dt * 3.4; this.ringOn = true; } if (live) { this.toR += dt * N.rain * (LITE ? 70 : 230); const F = t2.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); while (this.toR > 1) { this.toR--; const d = 7 + 24 * R() + cv.length() * .03, a = (R() - .5) * 1.5, x = c0.x + (F.x * Math.cos(a) - F.z * Math.sin(a)) * d, z = c0.z + (F.z * Math.cos(a) + F.x * Math.sin(a)) * d, i = this.iR++ % this.nR; A[i * 4] = x; A[i * 4 + 1] = surf(x, z, p.y + 3); A[i * 4 + 2] = z; A[i * 4 + 3] = 0; } this.ringOn = true; } this.aP.needsUpdate = true; this.uR.uOrgR.value.copy(org); }
    // what flies
    const lk = ss(.55, 1, N.wind) * (1 - this.roof) * (1 - N.dust * .4) * (o.fall ?? 1), Lu = this.uL, lb = Lu.uBox.value; this.mL.visible = lk > .03 && o.solid; if (this.mL.visible) { const f = this.fallB; f.x += (w * 15 - cv.x * .62) * dt; f.y += (-1.4 + 2.5 * Math.sin(t * .8) - cv.y * .6) * dt; f.z += (-w * 11 - cv.z * .62) * dt; for (const a of ['x', 'y', 'z']) f[a] = ((f[a] % lb[a]) + lb[a]) % lb[a]; Lu.uFall.value.copy(f); Lu.uK.value = lk; Lu.uMode.value.set(this.snow, this.sand); Lu.uAhead.value.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(20); }
    // lightning
    const fwd = t2.set(b.vel.x, 0, b.vel.z); if (fwd.lengthSq() < 4) fwd.set(0, 0, -1); fwd.normalize(); if (o.playing && out && N.cloud > .8 && this.kind !== 'rain' && (this.boltT -= dt) < 0) { this.boltT = 2.2 + 5 * R(); this.strike(p, R() < .28 ? 260 + 240 * R() : 700 + 2300 * R() * R(), fwd.clone(), false); }
    this.flash *= Math.exp(-dt * 5.2); this.bt = (this.bt ?? 9) + dt; const fl = this.bt < .7 ? this.flash * (.55 + .45 * (Math.sin(this.bt * 74) > -.2 ? 1 : 0)) : 0; U.uBolt.value = fl; this.mB.visible = fl > .03; this.uB.uI.value = Math.min(1, fl * 1.7); this.uB.uOrgR.value.copy(org);
    // the wall of sand
    const wk = this.uW; if (this.kind === 'sandstorm' && out && this.front > 0) { if (this.front === 1) { wk.uRad.value = this.near ? 620 : 3300; this.near = false; this.front = .99; wk.uYaw.value = Math.atan2(fwd.x, -fwd.z); } wk.uRad.value = Math.max(30, wk.uRad.value - dt * (90 + wk.uRad.value * .115)); const r = wk.uRad.value; wk.uN.value = lerp(wk.uN.value, 1, ease(1.4, dt)) * ss(30, 330, r); wk.uP.value.set(0, cam.position.y - 6, 0); if (r < 420) { N.dust = Math.max(N.dust, ss(420, 60, r)); if (!this.told) { this.told = true; this.h.shake(.5); this.h.snd.play('whoosh', .9, .5); } } if (r <= 31) this.front = 0; } else wk.uN.value = lerp(wk.uN.value, 0, ease(3, dt)); this.mW.visible = wk.uN.value > .01;
    this.tornado(dt, b, org, o, out); U.uCloudy.value = N.cloud * (1 - .55 * this.sand); U.uRainK.value = N.rain; U.uDustK.value = N.dust; U.uBow.value = N.bow * (1 - U.uNight.value);
    return this.push(dt, b, o, w);
  }
  tornado(dt, b, org, o, out) {
    const u = this.uN; if (this.kind === 'tornado' && out && o.playing && !this.tw && this.t > 3.5 && this.t < 8) { const s = R() < .5 ? -1 : 1, x = b.p.x + s * (240 + 200 * R()), z = b.p.z - 1050; this.tw = { x, z, t: 0, end: 46, s }; this.h.snd.play('whoosh', .6, .4); }
    const w = this.tw, on = !!w && out; for (const m of [this.mN, this.mC, this.mS, this.mJ]) m.visible = on; if (!w) return; w.t += dt; const grow = ss(0, 4.5, w.t) * (1 - ss(w.end - 4, w.end, w.t)); if (w.t > w.end) { this.tw = null; if (this.kind === 'tornado' && this.auto) this.set('rain', false); else if (this.kind === 'tornado') this.t = 0; return; }
    // it wanders down the hill a little slower than you do, so you meet it; far behind, it lets go
    const d = w.z - b.p.z, sp = clamp(Math.hypot(b.vel.x, b.vel.z), 20, 90) * (d < -500 ? .45 : d < -160 ? .74 : .5); w.z -= sp * dt; w.x += (Math.sin(w.t * .42) * 26 * w.s + clamp((b.p.x - w.x) * .10, -12, 12)) * dt; if (d > 900) w.end = Math.min(w.end, w.t + 4); const g = height(w.x, w.z); w.y = lerp(w.y ?? g, g, ease(3, dt)); u.uP.value.set(w.x, w.y, w.z).sub(org); u.uN.value = grow; u.uSp.value += dt * 3.4; if (this.sand > .5) u.uDirt.value.setRGB(.55, .36, .18); else u.uDirt.value.setRGB(.20, .15, .09);
  }
  // what the air does to you. Returns how loud the wind is
  push(dt, b, o, w) {
    const kick = (x, y, z) => { for (const o of [b.vel, b.hip.v, b.chest.v]) { o.x += x; o.y += y; o.z += z; } }; let roar = .16 * this.now.wind ** 2 + .26 * this.now.dust; if (!o.playing || b.free || b.crashed || b.aboard) { this.held = 0; return roar; }
    if (!b.grounded && o.where === 'earth' && !b.inside) { const k = (b.suit ? .8 : .5) * Math.max(0, w - .5); kick(5.5 * k * dt * (1 + this.gust), 0, 0); }
    const q = this.tw; if (!q || o.where !== 'earth') { this.held = 0; return roar; } const dx = q.x - b.p.x, dz = q.z - b.p.z, d = Math.hypot(dx, dz) || 1, h = b.p.y - q.y, k = this.uN.uN.value; roar = Math.max(roar, .75 * k * (1 - ss(60, 900, d))); if (d < 420) this.h.rumble?.(.35 * k * (1 - d / 420));
    if (this.held) {          // inside: round and up, as long as you do not break out with the boost
      this.held += dt; const T0 = this.held, sw = q.s, tx = -dz / d * sw, tz = dx / d * sw, R0 = 40 + 14 * T0, up = 34 + 16 * Math.min(T0, 1.6), S = -clamp(b.input.steer || 0, -1, 1), f = ease(3.4, dt); kick((tx * 62 + dx / d * (d - R0) * 2.4 - S * 14 - b.vel.x) * f, (up - b.vel.y) * f, (tz * 62 + dz / d * (d - R0) * 2.4 - b.vel.z) * f);
      if (T0 > 2.7 || T0 > .5 && b.input.boost) { this.held = 0; this.cool = 8; const st = clamp(b.input.steer || 0, -1, 1); kick(st * 34 - b.vel.x, 46 - b.vel.y, -98 - b.vel.z); b.boost = 1; this.h.out(b); }
      return roar;
    }
    this.cool = Math.max(0, (this.cool || 0) - dt); if (this.cool || k < .7) return roar; if (d < 260 && h < 260) { const f = (1 - d / 260) ** 1.6 * k; kick(dx / d * 26 * f * dt, 0, dz / d * 20 * f * dt); } if (d < 46 && h < 330) { this.held = .001; if (b.suit) b.mount(false); if (b.grounded) this.h.toss(b, 26); this.h.in(b); }
    return roar;
  }
  // colours of the sky and the light. Called right after the sky has set its own
  tint(sky, k = 1) {
    const N = this.now, n = U.uNight.value, day = 1 - .80 * n, c = clamp(N.cloud, 0, 1) * k * (1 - .5 * this.sand), g = N.sun * (1 - c) * k * (1 - n), storm = ss(.78, 1, c), mix = (u, r, gg, b, q) => U[u].value.lerp(tc.setRGB(r * day, gg * day, b * day), q); sky.sunK *= (1 - ss(.2, .75, c)) * (1 - ss(.1, .6, N.dust));
    if (g > .01) { U.uSunC.value.multiplyScalar(1 + .10 * g); U.uSunC.value.b *= 1 - .10 * g; sky.sat += .05 * g; }
    if (c > .01) { const q = c * .94; mix('uZen', lerp(.050, .006, storm), lerp(.085, .012, storm), lerp(.15, .030, storm), q); mix('uMid', lerp(.15, .020, storm), lerp(.205, .038, storm), lerp(.29, .062, storm), q); mix('uHor', lerp(.32, .062, storm), lerp(.39, .106, storm), lerp(.46, .124, storm), q); mix('uAmb', lerp(.31, .135, storm), lerp(.385, .188, storm), lerp(.48, .250, storm), q * .95); U.uSunC.value.multiplyScalar(1 - lerp(.70, .74, storm) * c); sky.sat *= 1 - .06 * storm; U.uGlow.value *= 1 - .8 * c; sky.exp *= 1 + .20 * c; }
    if (N.dust > .01) { const q = N.dust * .92; mix('uZen', .17, .085, .032, q * .8); mix('uMid', .30, .155, .060, q); mix('uHor', .46, .255, .105, q); mix('uAmb', .40, .27, .165, q * .85); U.uSunC.value.multiplyScalar(1 - .66 * N.dust); U.uGlow.value *= 1 - .6 * N.dust; }
    // the earth is burning: ash above, embers along the horizon
    this.ash = lerp(this.ash || 0, this.kind === 'earthquake' ? 1 : 0, .02); if (this.ash > .01) { const q = this.ash * .95 * k; mix('uZen', .030, .017, .032, q); mix('uMid', .105, .046, .052, q); mix('uHor', .52, .185, .070, q); mix('uAmb', .275, .205, .235, q * .9); U.uSunC.value.lerp(tc.setRGB(.78 * day, .40 * day, .22 * day), q * .85); sky.exp *= 1 + .06 * q; }
    const f = U.uBolt.value; if (f > .01) { U.uAmb.value.r += .55 * f; U.uAmb.value.g += .65 * f; U.uAmb.value.b += .95 * f; U.uHor.value.r += .20 * f; U.uHor.value.g += .25 * f; U.uHor.value.b += .36 * f; }
  }
}
