// The end of the sea. Far out the water turns dark and a huge shadow follows you. Nobody ever sees more of it than an arm:
// whoever goes on is taken hold of, lifted high over the water and thrown all the way back over the beach.
// Everything here is placed by its height over the water; one shear in the matrix lays it onto the endless slope (shore.js).
import * as T from '../vendor/three.module.min.js';
import { U, SKY, patch, keepAlpha, LITE } from './shared.js';
import { coast, shoreS, shorePoint, alongShore, SLOPE } from './shore.js';
import { height, surf } from './terrain.js';

const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, k) => a + (b - a) * k, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const UP = v(0, 1, 0), PI = Math.PI, q1 = new T.Quaternion(), q2 = new T.Quaternion(), a1 = v(), a2 = v(), a3 = v();
export const DEEP = { warn: 4100, take: 5600 };
const NT = 4, NJ = 34, SEG = LITE ? 54 : 88, SIDES = LITE ? 12 : 18, LONG = 170, FAT = 7.6, HOLD = 0;          // arm 0 is the one that takes hold
const sea = z => SLOPE * z;

// ---- colours: indigo skin with warm magenta below, wet lights, freckles that glow a little ----
const SKIN = `
vec3 kskin(float in0,float tone,vec3 p){ vec3 n=texture2D(uNoise,p.xz*.021+p.y*.013).rgb,m=texture2D(uNoise,p.xy*.083+p.z*.031).rgb;
  vec3 f=texture2D(uNoise,p.zy*.27+p.x*.09).rgb; float D=length(vRel),fine=1.-smoothstep(60.,240.,D);
  vec3 top=mix(vec3(.004,.012,.030),vec3(.016,.010,.056),smoothstep(.34,.66,n.r+.30*(m.g-.5))),low=mix(vec3(.17,.018,.075),vec3(.36,.085,.125),m.b);
  top=mix(top,vec3(.052,.006,.040),smoothstep(.56,.72,n.g+.2*(m.b-.5))*.8); top=mix(top,vec3(.004,.050,.066),smoothstep(.60,.70,n.b+.25*(m.r-.5))*.6); float vein=1.-smoothstep(.012,.050,abs(m.r-.5+.18*(n.b-.5))); top*=1.-.55*vein; top*=mix(1.,.62+.76*f.g,fine);
  vec3 c=mix(top,low,in0); float spot=smoothstep(.70,.745,m.b+.30*(f.r-.5)*fine)*(1.-in0); c=mix(c,vec3(.13,.125,.115)*(.6+.8*f.b),spot*.55); return c*tone; }
// wet: a cold rim, a sharp light where the sun meets it, and sea mist around its foot
vec3 kwet(vec3 c,vec3 nn,vec3 vw,float hh){ vec3 e=normalize(vw); float fr=pow(1.-clamp(dot(nn,e),0.,1.),3.); c+=fr*(uAmb*.10+vec3(.0,.035,.085));
  float sp=pow(max(dot(nn,normalize((viewMatrix*vec4(uSun,0.)).xyz+e)),0.),90.); c+=uSunC*sp*.07*(.35+.65*texture2D(uNoise,gl_FragCoord.xy*.004).r);
  float D=length(vRel); return mix(c,(uSunC*.26+uAmb*.62)*vec3(.70,.88,1.),(exp(-max(hh,0.)/9.)*.40+.10*exp(-max(hh,0.)/60.))*smoothstep(20.,170.,D)); }`;

function armGeometry() {
  const g = new T.InstancedBufferGeometry(), pos = [], idx = []; for (let i = 0; i <= SEG; i++) for (let k = 0; k <= SIDES; k++) pos.push(k / SIDES * PI * 2, i / SEG, 0);
  for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDES; k++) { const a = i * (SIDES + 1) + k, b = a + SIDES + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length).fill(.577), 3)); g.setIndex(idx); g.setAttribute('aI', new T.InstancedBufferAttribute(new Float32Array(NT).map((_, i) => i), 1)); g.instanceCount = NT; return g;
}
// ---- what holds the rider: first the arm, then only the air ----
class Held {
  constructor(k, b) { Object.assign(this, { kind: 'fall', mode: 'held', beast: true, t: 0, wild: 1, dk: 0, dive: 0, box: 0, fresh: false, bank: 0, yaw: 0, sp: 0, up: 999 }); this.k = k; this.look = v(coast.nx, 0, coast.nz); this.v0 = b.vel.clone(); this.p0 = b.p.clone(); this.h0 = b.p.y - sea(b.p.z); this.slip = v(); }
  move(dt, b) { this.t += dt; this.k.carry(dt, b, this); b.grounded = true; b.air = 0; b.roll = 0; b.steer = 0; b.boosting = false; b.hip.p.copy(b.p); b.chest.p.copy(b.p).add(UP); b.hip.v.copy(b.vel); b.chest.v.copy(b.vel); }
  open(b) { if (this.mode === 'thrown' && this.t > .5) this.k.release(b, false); return true; }
}

export class Kraken {
  // h: what the game lends: bike, cam, org, snd, shake, kick, flash, word, note, slam, drop, spray, trip, calm
  constructor(scene, h) {
    this.h = h; this.st = 0; this.t = 0; this.next = 0; this.warned = 0; this.eye = null;
    this.arms = Array.from({ length: NT }, (_, i) => ({ i, on: 0, up: 0, x: 0, z: 0, L: 1, yaw: 0, t: 0, life: 0, mode: '', ph: i * 2.4, bend: 0, J: Array.from({ length: NJ }, () => v()), R: new Float32Array(NJ) }));
    const D = this.data = new Float32Array(NJ * NT * 2 * 4), tex = this.tex = new T.DataTexture(D, NJ, NT * 2, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true;
    this.u = { uArm: { value: tex }, };
    const arm = patch(new T.MeshLambertMaterial(), {
      key: 'krakarm', ink: true, uniforms: this.u, fhead: 'varying vec4 vAr; varying vec3 vM; varying float vHy;' + SKIN, vhead: `attribute float aI; varying vec4 vAr; varying vec3 vM; varying float vHy; uniform sampler2D uArm;
vec3 crom(vec3 a,vec3 b,vec3 c,vec3 d,float t){ return .5*(2.*b+(c-a)*t+(2.*a-5.*b+4.*c-d)*t*t+(3.*b-a-3.*c+d)*t*t*t); }
vec4 jt(float k,float r){ return texelFetch(uArm,ivec2(int(clamp(k,0.,${NJ - 1}.)),int(r)),0); }
void armAt(float t,float ang,out vec3 P,out vec3 N,out float R){ float f=t*${NJ - 1}.,k=min(floor(f),${NJ - 2}.),u=f-k; vec4 a=jt(k-1.,aI*2.),b=jt(k,aI*2.),c=jt(k+1.,aI*2.),d=jt(k+2.,aI*2.);
  P=crom(a.xyz,b.xyz,c.xyz,d.xyz,u); vec3 Q=crom(a.xyz,b.xyz,c.xyz,d.xyz,u+.02)-crom(a.xyz,b.xyz,c.xyz,d.xyz,u-.02),Tn=normalize(Q+vec3(0.,1e-5,0.)); R=mix(b.w,c.w,u);
  vec3 I=mix(jt(k,aI*2.+1.).xyz,jt(k+1.,aI*2.+1.).xyz,u); I=normalize(I-Tn*dot(I,Tn)+vec3(1e-5)); vec3 S=cross(Tn,I); N=I*cos(ang)*.90+S*sin(ang); P+=N*R; N=normalize(N); }`,
      normal: 'vec3 aP,aN; float aR; armAt(position.y,position.x,aP,aN,aR); vec3 objectNormal=aN;', begin: 'vec3 transformed=aP; vAr=vec4(position.x,position.y,aR,aI); vM=vec3(cos(position.x)*aR+aI*37.,position.y*170.,sin(position.x)*aR); vHy=aP.y;',
      // suckers in two rows along the inner side, smaller towards the tip
      color: `float ia=vAr.x>3.14159?vAr.x-6.28318:vAr.x,inn=1.-smoothstep(.95,1.30,abs(ia)); vec3 bc=kskin(inn,.80+.30*sin(vAr.y*150.+sin(vAr.x*3.)*1.4)*(1.-inn)*.6,vM);
  float rows=log2(1.02-vAr.y)*-15.+vAr.y*26.,sid=floor(rows+(ia>0.?.5:0.)),fy=fract(rows+(ia>0.?.5:0.))-.5; vec2 sq=vec2((abs(ia)-.46)*1.55,fy*.95); float sr=length(sq),sw=fwidth(sr)+1e-4,far0=smoothstep(.10,.35,sw);
  vec3 cup=mix(vec3(.56,.30,.29),vec3(.13,.010,.05),smoothstep(.16+sw,.16-sw,sr)); cup=mix(cup,vec3(.10,.01,.07),smoothstep(.34-sw,.34+sw,sr)*.6); bc=mix(bc,mix(cup,vec3(.34,.12,.16),far0),(1.-smoothstep(.40-sw,.40+sw,sr))*step(.02,vAr.y)*inn);
  diffuseColor.rgb=bc;`, light: 'outgoingLight+=diffuseColor.rgb*vec3(.10,.09,.20); outgoingLight=kwet(outgoingLight,normal,vViewPosition,vHy);',
    });
    this.arm = new T.Mesh(armGeometry(), arm); this.arm.matrixAutoUpdate = false; this.arm.frustumCulled = false;
    // foam where something breaks through the water, and rings that run outwards
    const NF = this.NF = NT + 9, FG = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2, 1, 1).rotateX(-PI / 2)); this.fa = new T.InstancedBufferAttribute(new Float32Array(NF * 4), 4); this.fa.setUsage(T.DynamicDrawUsage); this.fb = new T.InstancedBufferAttribute(new Float32Array(NF * 2), 2); this.fb.setUsage(T.DynamicDrawUsage); FG.setAttribute('aF', this.fa); FG.setAttribute('aG', this.fb); FG.instanceCount = NF;
    this.foam = new T.Mesh(FG, new T.ShaderMaterial({ uniforms: U, ...keepAlpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -30, vertexShader: `#define VERT\n${SKY}\nattribute vec4 aF; attribute vec2 aG; varying vec2 vQ; varying vec3 vR; varying vec3 vF; void main(){ vQ=position.xz; vF=vec3(aF.w,aG); vec3 w=vec3(position.x*aF.z+aF.x,.55,position.z*aF.z+aF.y); w=(modelMatrix*vec4(w,1.)).xyz; w.y+=dropY(w.xz-uCam.xz); vR=w-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `${SKY}\nvarying vec2 vQ; varying vec3 vR,vF; void main(){ float r=length(vQ); if(r>1.||vF.x<.01) discard; float an=atan(vQ.y,vQ.x); vec2 p=vQ*vF.y; float n=texture2D(uNoise,p*.020+uT*.012).r,m=texture2D(uNoise,p*.061-uT*.02+n*.2).g; float ring=vF.z>.5?exp(-pow((r-.86)/.07,2.))+.55*exp(-pow((r-.62)/.12,2.))*step(.45,m):1.-smoothstep(.30,1.,r); float a=smoothstep(.50,.62,ring*.60+(m-.5)*1.05+(n-.5)*.5)*vF.x*.9; if(a<.02) discard; gl_FragColor=vec4(hazed((uSunC*.42+uAmb*.55)*mix(vec3(.80,.90,1.),vec3(1.),m),vR,uHaze),a); }` }));
    const NS = this.NS = 14, SG = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 1, 1, 1).translate(0, .5, 0)); this.sa = new T.InstancedBufferAttribute(new Float32Array(NS * 4), 4); this.sa.setUsage(T.DynamicDrawUsage); SG.setAttribute('aS', this.sa); SG.instanceCount = NS;
    this.spout = new T.Mesh(SG, new T.ShaderMaterial({ uniforms: U, ...keepAlpha, depthWrite: false, side: T.DoubleSide, vertexShader: `#define VERT\n${SKY}\nattribute vec4 aS; varying vec2 vQ; varying vec3 vR; varying vec2 vS; void main(){ vQ=position.xy; vS=vec2(aS.w,fract(aS.x*.013+aS.y*.017)); vec3 b0=(modelMatrix*vec4(aS.x,0.,aS.y,1.)).xyz; vec2 e=normalize(uCam.xz-b0.xz+1e-3),r=vec2(e.y,-e.x); vec3 w=b0; w.xz+=r*position.x*aS.z*.62*step(aS.w,.999); w.y+=(position.y*1.9-.10)*aS.z*step(aS.w,.999)+${SLOPE}*(w.z-b0.z); w.y+=dropY(w.xz-uCam.xz); vR=w-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `${SKY}\nvarying vec2 vQ,vS; varying vec3 vR; void main(){ float a=vS.x,s=vS.y*7.,y=vQ.y; if(a>=1.) discard; float rise=1.-pow(1.-min(a*1.9,1.),2.6),fall=smoothstep(.45,1.,a); float X=vQ.x; vec2 q=vec2(X*.17+s,y*.50-rise*.40+fall*.26); q.x+=X*y*.10; float n=texture2D(uNoise,q*.8).r,m=texture2D(uNoise,q*2.6+s).g,j=texture2D(uNoise,vec2(X*.30+s,s*.3-a*.05)).b; float top=rise*(.16+1.15*j)*(1.-.72*X*X)*(1.-.60*fall),wd=.26+.62*y+.30*a; float body=min((top-y)*2.6,(wd-abs(X))*2.4)+(m-.5)*1.35+(n-.5)*.9-fall*.85-.06; body*=smoothstep(28.,95.,length(vR)); if(body<.04) discard; float lit=smoothstep(.05,.60,body+.8*(m-.5)-.25*X); vec3 c=(uSunC*.40+uAmb*.62)*mix(vec3(.22,.58,.88),vec3(1.),lit); gl_FragColor=vec4(hazed(c,vR,uHaze),min(.94,body*5.)*(1.-fall*.4)); }` }));
    this.spout.matrixAutoUpdate = false; this.spout.frustumCulled = false; this.spout.renderOrder = 4; this.jets = Array.from({ length: NS }, () => ({ t: 9, T: 1, x: 0, z: 0, r: 1 }));
    this.foam.matrixAutoUpdate = false; this.foam.frustumCulled = false; this.foam.renderOrder = 3; this.rings = Array.from({ length: NF - NT }, () => ({ t: 9, T: 1, x: 0, z: 0, r: 1 }));
    this.g = new T.Group(); this.g.add(this.arm, this.foam, this.spout); this.g.visible = false; scene.add(this.g);
  }
  get busy() { return this.st >= 2; }
  // the free camera while it has you, or nothing
  get view() { return this.eye?.k ? this.eye : null; }
  // in the last fight the arms come up beside the king's phone, wherever that hangs. stand: { x, z, y, k } height of the water there, and its slope
  lvl(z) { const S = this.stand; return S ? S.y + S.k * (z - S.z) : sea(z); }
  put(m, x, z, h, yaw = 0, k = 1) { const O = this.h.org(), c = Math.cos(yaw) * k, s = Math.sin(yaw) * k, L = this.stand ? this.stand.k : SLOPE; m.matrix.set(c, 0, s, x - O.x, L * -s, k, L * c, h + this.lvl(z) - O.y, -s, 0, c, z - O.z, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; }
  splash(x, z, k, ring = true) { const p = v(x, this.lvl(z) + 1, z); this.h.spray(p, k); for (let i = 0, n = k > .8 ? 3 : 2; i < n; i++) { const J = this.jets.reduce((a, b) => b.t / b.T > a.t / a.T ? b : a), w = i * 2.4 + x, d = i ? 13 * k : 0; Object.assign(J, { t: -.07 * i, T: 1.5 + .6 * k + .2 * i, x: x + Math.cos(w) * d, z: z + Math.sin(w) * d, r: (i ? 21 : 32) * k }); } if (ring) { const R = this.rings.reduce((a, b) => b.t / b.T > a.t / a.T ? b : a); Object.assign(R, { t: 0, T: 1.3 + .7 * k, x, z, r: 26 + 60 * k }); } }
  // ---- the arms: a chain of joints, bent anew in every picture ----
  raise(a, x, z, mode = 'sway', life = 5, L = 1) { Object.assign(a, { on: 1, up: 0, x, z, mode, life, L, t: 0, bend: 0, hit: 0, aim: null, yaw: Math.atan2(this.h.bike.p.x - x, this.h.bike.p.z - z) }); this.splash(x, z, .9 * L); const d = Math.hypot(x - this.h.bike.p.x, z - this.h.bike.p.z); if (d < 700) { this.h.snd.play('splash', clamp(1.1 - d / 600, .2, .9), .42); this.h.shake(clamp(.8 - d / 500, .05, .6)); } }
  pose(a, dt) {
    const { J, R, L } = a, b = this.h.bike.p; a.t += dt; const t = a.t, out = a.life && t > a.life; a.up = lerp(a.up, out ? 0 : 1, ease(out ? 2.2 : 3.0, dt)); if (out && a.up < .03) { a.on = 0; return; }
    const A = a.aim || b, want = Math.atan2(A.x - a.x, A.z - a.z); a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * ease(a.mode === 'slam' && t > a.at ? .2 : 1.4, dt); const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), len = LONG * L, st = len / (NJ - 1);
    let bend = 0; if (a.mode === 'slam') { const s = t - a.at; bend = s < 0 ? -.55 * ss(-.9, 0, s) : s < 2.2 ? lerp(-.55, 1.46, ss(0, .42, s) ** 1.6) : lerp(1.46, 0, ss(2.2, 3.6, s)); if (s > .36 && !a.hit) { a.hit = 1; this.slam(a, fx, fz, len); } }
    let x = 0, y = -30 * L - (1 - a.up) * (len + 6), z = 0; for (let i = 0; i < NJ; i++) {
      const s = i / (NJ - 1), k = a.ph; J[i].set(x, y, z); R[i] = FAT * L * (.10 + .90 * (1 - s) ** .85) * (1 + .05 * Math.sin(s * 40 + t * 3 + k));
      const lean = bend * ss(.12, .34, s) + (1 - Math.min(1, Math.abs(bend))) * (.10 - .55 * ss(.12, .50, s) * (.7 + .3 * Math.sin(t * .6 + k)) + 1.05 * ss(.34, .74, s) + 3.5 * ss(.62, 1, s) * (.72 + .34 * Math.sin(t * .9 + k * 1.7))) + .24 * Math.sin(t * 1.7 - s * 7 + k) * s, yaw = .95 * Math.sin(t * .8 - s * 3.4 + k * 2.1) * s, c = Math.cos(yaw), w = Math.sin(yaw), l = Math.sin(lean); x += st * l * (fx * c + fz * w); z += st * l * (fz * c - fx * w); y += st * Math.cos(lean);
    }
    this.write(a);
  }
  // joints into the texture, with the direction in which the suckers look
  write(a) {
    const D = this.data, o0 = a.i * 2 * NJ * 4, o1 = o0 + NJ * 4, { J, R } = a; let nx = Math.sin(a.yaw), ny = 0, nz = Math.cos(a.yaw);
    for (let i = 0; i < NJ; i++) { const p = J[i], q = J[Math.min(i + 1, NJ - 1)], r = J[Math.max(i - 1, 0)]; let tx = q.x - r.x, ty = q.y - r.y, tz = q.z - r.z; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m; const k = i * 4; D[o0 + k] = p.x + a.x - this.o.x; D[o0 + k + 1] = p.y; D[o0 + k + 2] = p.z + a.z - this.o.z; D[o0 + k + 3] = R[i]; D[o1 + k] = nx; D[o1 + k + 1] = ny; D[o1 + k + 2] = nz; }
  }
  slam(a, fx, fz, len) {
    const h = this.h, b = h.bike; for (let i = 0; i < 4; i++) this.splash(a.x + fx * len * (.28 + .17 * i), a.z + fz * len * (.28 + .17 * i), i === 2 ? 1.1 : .7, i === 2); const rx = b.p.x - a.x, rz = b.p.z - a.z, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx), d = Math.hypot(rx, rz);
    h.snd.play('splash', clamp(1.3 - d / 420, .15, 1), .38); h.snd.play('blow', clamp(.9 - d / 500, 0, .7), .7); h.shake(clamp(1.3 - d / 300, .05, 1));
    if (along > 0 && along < len + 25 && side < 60 && !b.free && !b.suit && b.p.y - sea(b.p.z) < 12) { h.toss(b, 26 * (1 - side / 80)); h.word('Whoa!', b.p); }          // the wave of it throws the boat into the air
  }
  // the arm that has him: up out of the water, over him, and round and round his waist
  grip(a, dt) {
    const { J, R, L } = a, b = this.h.bike, P = a1.set(b.p.x - a.x, b.p.y - sea(b.p.z), b.p.z - a.z), n0 = NJ - 13, k = ss(0, .42, this.t), f = this.free, X = a2.set(-coast.nz, 0, coast.nx), Z = a3.set(coast.nx, 0, coast.nz), swing = Math.sin(this.t * 1.7);
    for (let i = 0; i < NJ; i++) {
      if (i <= n0) { const s = 1 - (1 - i / n0) ** 2.1, e = s * s * (3 - 2 * s), out = Math.sin(s * PI); J[i].set(P.x * e, lerp(-34, P.y - 1.08, s), P.z * e).addScaledVector(X, (13 + 5 * swing) * out * L + 1.15 * e).addScaledVector(Z, 9 * out * L + .75 * e); }
      else { const s = (i - n0) / (NJ - 1 - n0), an = .58 + s * PI * 3.7, r = lerp(1.05, .50, s) + (1 - k) * 9 * (1 - s * .4); J[i].set(P.x, P.y - .85 + 1.15 * s, P.z).addScaledVector(X, Math.cos(an) * r).addScaledVector(Z, Math.sin(an) * r); }
      const q = i / (NJ - 1); R[i] = i <= n0 ? lerp(FAT * L * .92, .50, (1 - (1 - i / n0) ** 2.1) ** .72) : lerp(.46, .10, ((i - n0) / (NJ - 1 - n0)) ** .8); if (k < 1) J[i].y = lerp(Math.min(J[i].y, -20 - 60 * (1 - q)), J[i].y, ss(q * .5, .5 + q * .5, k));
    }
    this.write(a);
  }
  // ---- the story: far out it stirs, further out it takes you ----
  start(b) {
    const h = this.h, V = b.vel, W = shoreS(b.p.x, b.p.z), O = coast; this.st = 2; this.t = 0; h.snd.play('splash', 1, .5); h.snd.play('blow', .8, .8); h.shake(1.2); h.kick(.8);
    const hi = Math.max(0, b.p.y - sea(b.p.z)), a = this.arms[HOLD], N = Math.atan2(-O.nx, -O.nz); this.yaw = N; if (b.suit) b.suit = null; else h.drop({ kind: b.kind, p: b.p.clone(), q: b.q.clone(), v: V.clone().multiplyScalar(.55).add(v(0, 9, 0)), w: v(2.4, 1.1, .8) }, Math.max(6, hi));
    this.free = b.free = new Held(this, b); this.top = Math.max(56, Math.min(hi, 900) + 8); a.L = clamp((this.top + 70) / 150, 1, 6); this.stay = v(b.p.x, 0, b.p.z).addScaledVector(v(V.x, 0, V.z), .16);     Object.assign(a, { on: 1, up: 1, mode: 'grip', life: 0, t: 0, x: this.stay.x + O.nx * 16 + O.nz * 15, z: this.stay.z + O.nz * 16 - O.nx * 15, yaw: N }); this.splash(this.stay.x, this.stay.z, 1);
    for (const o of this.arms) if (o.i !== HOLD && o.on) o.life = Math.min(o.life || 9, o.t + .1);
    this.eye = h.eye(); this.eye.grab(h.cam(), h.org(), b.p); this.eye.rest.set(1.6, 1.3, 11); this.eye.wide = 76; h.word('Got you!', b.p, 1); h.begun();
  }
  carry(dt, b, f) {          // moves the rider, called by the physics
    const t = f.t, I = b.input; if (f.mode === 'held') {
      const S = this.stay, up = ss(.40, 1.75, t), h0 = Math.max(f.h0, 1.2), wind = ss(2.55, 3.10, t), go = ss(3.10, 3.36, t); const h = lerp(h0, this.top, up) + Math.sin(t * 2.2) * 1.6 * up - 26 * wind + 50 * go, k = 1 - Math.exp(-5.5 * t); a1.set(lerp(f.p0.x, S.x, k), 0, lerp(f.p0.z, S.z, k)); const out = 40 * wind - 92 * go + Math.sin(t * 1.3) * 3 * up; a1.x += coast.nx * out; a1.z += coast.nz * out; a1.y = h + sea(a1.z); b.vel.copy(a1).sub(b.p).divideScalar(Math.max(dt, 1e-4)); const l = b.vel.length(); if (l > 420) b.vel.multiplyScalar(420 / l); b.p.copy(a1);
      q1.setFromAxisAngle(UP, this.yaw + PI * ss(.25, 1.5, t)).multiply(q2.setFromAxisAngle(a2.set(1, 0, 0), .10 * Math.sin(t * 5) + .55 * wind - 1.0 * go)).multiply(q2.setFromAxisAngle(a2.set(0, 0, 1), .14 * Math.sin(t * 3.7) * up)); b.q.slerp(q1, ease(7, dt)); f.wild = lerp(1, .45, up * (1 - wind)); if (t > 3.36) this.throw(b, f); return;
    }
    // through the air, in one long bow back over the beach. Steering leans him over and shifts the place where he comes down
    const E = this.arc, u = clamp(t / E.T, 0, 1), e = E.a * u + E.b * u * u + E.c * u * u * u; f.slip.x = lerp(f.slip.x, clamp(I.fx || I.steer || 0, -1, 1), ease(2, dt)); E.side += f.slip.x * 70 * dt; f.bank = lerp(f.bank, -f.slip.x * .6, ease(3, dt));
    a1.set(lerp(E.x0, E.x1, e) - coast.nz * -E.side * E.s, 0, lerp(E.z0, E.z1, e) + coast.nx * -E.side * E.s); a1.y = E.y0 + E.vy * t - .5 * E.g * t * t; b.vel.copy(a1).sub(b.p).divideScalar(Math.max(dt, 1e-4)); b.p.copy(a1); const V = b.vel, c = Math.hypot(V.x, V.z) || 1; f.yaw = Math.atan2(-V.x, -V.z); f.look.set(V.x / c, 0, V.z / c); f.sp = V.length();
    const push = I.fy || 0; if (push < .25) f.fresh = true; f.dive = t > .55 && f.fresh && push > (f.dive ? .25 : .5) ? 1 : 0; f.dk = lerp(f.dk, f.dive, ease(2.8, dt)); f.box = lerp(f.box, t > .55 ? 1 : 0, ease(2.4, dt)); f.wild = lerp(f.wild, .12, ease(1.2, dt)); const p = Math.atan2(V.y, c); q1.setFromEuler(new T.Euler(lerp(-1.45 + p * .30, p - PI / 2, f.dk) * f.box + (1 - f.box) * -t * 6, f.yaw, 0, 'YXZ')).multiply(q2.setFromAxisAngle(UP, -f.bank)); b.q.slerp(q1, ease(f.box > .4 ? 5 : 9, dt));
    if (u >= 1 || t > 1.5 && V.y < 0 && b.p.y - surf(b.p.x, b.p.z, b.p.y) < 1150) this.release(b, true);
  }
  throw(b, f) {
    const h = this.h, u0 = alongShore(b.p.x, b.p.z), s0 = shoreS(b.p.x, b.p.z), P = shorePoint(u0 + 260, -640), T1 = clamp(7.5 + s0 / 1500, 8, 13), y1 = height(P.x, P.z) + 430; f.mode = 'thrown'; f.t = 0; this.st = 3; const a = 1.62, bb = -.68, g = 88;
    this.arc = { T: T1, x0: b.p.x, z0: b.p.z, x1: P.x, z1: P.z, y0: b.p.y, a, b: bb, c: 1 - a - bb, g, vy: (y1 - b.p.y + .5 * g * T1 * T1) / T1, side: 0, s: 1 }; this.arms[HOLD].mode = 'sway'; Object.assign(this.arms[HOLD], { life: 1.2, t: 0, bend: 0 });
    const e = this.eye; e.rest.set(0, .9, 5.4); e.wide = 92; h.snd.play('whoosh', 1, .6); h.snd.play('blow', .9, 1); h.shake(1.6); h.flash(.35); h.kick(1); h.word('Yeet!', b.p, 1); h.impact(1); h.thrown();
  }
  // out of the throw into an ordinary skydive or glide: from here on everything is his again
  release(b, dive) {
    const f = this.free, V = b.vel, sp = Math.max(40, V.length()); b.free = null; this.free = null; b.suit = { t: 1, yaw: Math.atan2(-V.x, -V.z), pitch: Math.asin(clamp(V.y / sp, -.95, .95)), bank: 0, sp: dive ? sp : Math.min(sp, 150), air0: 0, from: b.p.clone(), dive, dk: dive ? 1 : .6, hk: f?.dk || 0, head: dive && f?.dk > .5, fresh: true }; b.air = 1; b.grounded = false; b.kicks = 1; b.airTop = b.p.y; b.takeP = b.p.clone(); b.takeoffY = b.p.y; b.trick = null; if (!dive) { V.multiplyScalar(b.suit.sp / sp); this.h.snd.play('chute', .8); } this.eye.out = 1.1; this.st = 4; this.t = 0;
  }
  clear() { this.stand = null; if (!this.st && !this.g.visible) return; const b = this.h.bike; if (b.free?.beast) b.free = null; this.free = null; this.st = 0; this.t = 0; this.eye = null; for (const a of this.arms) a.on = 0; this.g.visible = false; U.uKr.value.w = 0; this.warned = 0; }
  update(dt, live, tall) {
    const h = this.h, b = h.bike; if (this.stand) { this.t += dt; U.uKr.value.w = 0; this.o = this.o || { x: 0, z: 0 }; this.o.x = this.stand.x; this.o.z = this.stand.z; return this.show(dt); } if (!coast.on || h.where() !== 'bliss') return this.clear(); if (!live) return; const s = shoreS(b.p.x, b.p.z), K = U.uKr.value; this.t += dt; this.o = this.o || { x: 0, z: 0 };
    if (this.st < 2) {
      const able = !b.crashed && !b.free && !b.aboard, V = b.vel, hi = b.p.y - sea(b.p.z);
      if (s < DEEP.warn - 500 || !able) { if (this.st) { this.st = 0; this.warned = 0; for (const a of this.arms) if (a.on) a.life = Math.min(a.life || 9, a.t); } K.w = Math.max(0, K.w - dt * .7); }
      else if (s > DEEP.warn || this.st) {
        if (!this.st) { this.st = 1; this.next = .25; if (!this.warned) { this.warned = 1; h.note('Deep water', 'Something moves below'); h.snd.play('groan', .9, .7); h.shake(.4); K.set(b.p.x + coast.nx * 900, b.p.z + coast.nz * 900, 210, 0); } }
        K.w = Math.min(1, K.w + dt * .5); const D = 160 + V.length() * 1.5; a1.set(b.p.x + V.x * 1.2 + coast.nx * D * .4, 0, b.p.z + V.z * 1.2 + coast.nz * D * .4); K.x = lerp(K.x, a1.x, ease(.9, dt)); K.y = lerp(K.y, a1.z, ease(.9, dt));
        if ((this.next -= dt) < 0 && s > DEEP.warn - 200) {          // arms come up left and right of the way you are heading, never where you are
          this.next = 1.3 + .8 * Math.random(); const a = this.arms.find(a => a.i !== HOLD && !a.on), sp = V.length(), dx = sp > 8 ? V.x / sp : coast.nx, dz = sp > 8 ? V.z / sp : coast.nz; if (a) { const F = 130 + sp * 2.1 + 90 * Math.random(), w = (Math.random() < .5 ? -1 : 1) * (42 + 80 * Math.random()), x = b.p.x + dx * F - dz * w, z = b.p.z + dz * F + dx * w; if (shoreS(x, z) > DEEP.warn - 500) { this.raise(a, x, z, Math.random() < .45 ? 'slam' : 'sway', 5.5 + 2 * Math.random()); a.at = 1.5 + .5 * Math.random(); if (Math.random() < .3) h.snd.play('groan', .55, .6 + .2 * Math.random()); } }
        }
        let hit = s > DEEP.take; if (able && hi < 95) for (const a of this.arms) if (a.on && a.up > .5 && a.mode !== 'slam' && Math.hypot(b.p.x - a.x, b.p.z - a.z) < 11) hit = true;          // riding into an arm counts too
        if (hit && able) this.start(b);
      }
    } else if (this.st === 2) {
      const t = this.t; K.w = lerp(K.w, 1, ease(2, dt)); K.x = lerp(K.x, this.stay.x, ease(3, dt)); K.y = lerp(K.y, this.stay.z, ease(3, dt)); if (t > .9 && !this.roared) { this.roared = 1; h.snd.play('groan', 1, .62); } if (t < 1.8) h.shake(.22 * ss(.3, .8, t)); if (t > 2.55 && !this.wound) { this.wound = 1; h.snd.play('groan', .8, .8); h.snd.play('splash', .5, .5); }
    } else { K.w = Math.max(0, K.w - dt * .4); if (this.st === 4 && this.t > 1.6 && !this.arms.some(a => a.on) && !this.eye?.k) { this.st = 0; this.warned = this.roared = this.wound = 0; } }
    if (this.free && b.free !== this.free) { this.free = null; this.st = 4; this.t = 0; if (this.eye) this.eye.out = .6; }
    this.o.x = Math.round(b.p.x / 256) * 256; this.o.z = Math.round(b.p.z / 256) * 256;
    this.show(dt); this.eye?.step(dt, tall); if (this.eye && this.eye.out && !this.eye.k) this.eye = null; this.aim(dt, b);
  }
  // everything that is up at the moment
  show(dt) {
    let any = false; const F = this.fa.array, G = this.fb.array, foam = (i, x, z, r, a, ring) => { F[i * 4] = x - this.o.x; F[i * 4 + 1] = z - this.o.z; F[i * 4 + 2] = r; F[i * 4 + 3] = a; G[i * 2] = r; G[i * 2 + 1] = ring; };
    for (const a of this.arms) { if (a.on) a.mode === 'grip' ? this.grip(a, dt) : this.pose(a, dt); if (a.on) { any = true; foam(a.i, a.x, a.z, 24 * Math.min(a.L, 1.6), .95 * a.up, 0); } else { const o = a.i * 2 * NJ * 4; for (let i = 0; i < NJ; i++) { this.data[o + i * 4 + 1] = -900; this.data[o + i * 4 + 3] = 0; } F[a.i * 4 + 3] = 0; } }
    this.rings.forEach((r, i) => { r.t += dt; const k = r.t / r.T; if (k < 1) { any = true; foam(NT + i, r.x, r.z, r.r * (.15 + .85 * Math.sqrt(k)), 1 - k * k, 1); } else F[(NT + i) * 4 + 3] = 0; });
    for (const j of this.jets) { j.t += dt; if (j.t < j.T) any = true; }
    if (this.g.visible = any) { { const Z = this.sa.array; this.jets.forEach((j, i) => { Z[i * 4] = j.x - this.o.x; Z[i * 4 + 1] = j.z - this.o.z; Z[i * 4 + 2] = j.r; Z[i * 4 + 3] = clamp(j.t / j.T, 0, 1); }); this.sa.needsUpdate = true; this.put(this.spout, this.o.x, this.o.z, 0); } this.tex.needsUpdate = true; this.fa.needsUpdate = this.fb.needsUpdate = true; this.put(this.arm, this.o.x, this.o.z, 0); this.put(this.foam, this.o.x, this.o.z, 0); }
  }
  // where the free camera looks: at its face, then along the way through the air
  aim(dt, b) {
    const e = this.eye, f = this.free; if (!e?.k || !f) return; if (f.mode === 'held') { const t = f.t; q1.setFromEuler(new T.Euler(lerp(-.05, -.13, ss(.4, 1.7, t)), this.yaw + PI * ss(.15, 1.75, t) + .06 * Math.sin(t * .9), .03 * Math.sin(t * 1.1), 'YXZ')); e.q.slerp(q1, ease(6, dt)); return; }
    const V = b.vel, c = Math.hypot(V.x, V.z); q1.setFromEuler(new T.Euler(clamp(Math.atan2(V.y, c) * .8 - .16, -1.0, .5), f.yaw, f.bank * .25, 'YXZ')); e.q.slerp(q1, ease(f.t < .8 ? 5 : 4, dt)); e.off.lerp(e.rest, ease(2.6, dt));
  }
}
