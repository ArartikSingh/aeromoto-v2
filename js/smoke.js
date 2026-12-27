// The white smoke of a boost: the same torn cloud that races past the airliner. Two thick streams roll out from behind
// the wheels and stay in the air where they were born, and loose scraps rush by low on both sides.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, LITE, keepAlpha } from './shared.js';
const v = () => new T.Vector3(), QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
// one scrap of cloud: q -1..1 across it, vS where in the noise it is cut from, vA how thick
// never in front of the rider: whatever comes between you and the bike gives way
const CLEAR = 'uniform vec3 uMe; float clear(vec4 c){ vec4 m=viewMatrix*vec4(uMe,1.); vec2 d=c.xy/min(c.z,-.1)-m.xy/min(m.z,-.1); return mix(1.,smoothstep(.07,.30,length(d*vec2(1.25,1.))),smoothstep(m.z-1.5,m.z+1.,c.z)); }';
export const WISP = SKY + `uniform float uK; varying vec2 q,vS; varying float vA; void main(){ float r=length(q); if(r>1.) discard; vec2 w=q*vec2(.10,.13)+vS*7.; vec2 wb=vec2(texture2D(uNoise,w*.9+.31).g,texture2D(uNoise,w*.9+.77).r)-.5; float n=texture2D(uNoise,w+wb*.05).g*.50+texture2D(uNoise,w*2.7+wb*.08).b*.32+texture2D(uNoise,w*7.3).r*.18; float rr=length(q*vec2(1.,1.15)+wb*1.5); float m=smoothstep(.02,.46,(n-.5)*2.6+.52-rr*.95)*(1.-smoothstep(.62,.98,r)); m=mix(m,step(.42,m)*.94,uPix); if(m*vA<.004) discard; vec3 c=mix(uAmb*.95+uZen*.10,uSunC*.46+uAmb*.72,smoothstep(-.5,.7,q.y+(n-.5)*1.6)); gl_FragColor=vec4(c,m*mix(vA,step(.25,vA)*.9,uPix)); }`;
export class Smoke {
  constructor(scene) {
    const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(QUAD, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
    { const n = this.n = LITE ? 54 : 130, g = quad(), dyn = (k, x) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4).fill(x), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.P = dyn('aP', -99); this.V = dyn('aV', 0); g.instanceCount = n; this.i = this.c = 0; this.last = -9; this.kb = v().set(1e9, 0, 0);
      this.u = { ...U, uK: { value: 1 }, uNow: { value: 0 }, uOff: { value: v() }, uMe: this.me = { value: v() } };
      this.m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, ...keepAlpha, depthWrite: false, vertexShader: `#define VERT
${SKY} ${CLEAR} attribute vec4 aP,aV; uniform float uNow; uniform vec3 uOff; varying vec2 q,vS; varying float vA; void main(){ float t=uNow-aP.w,l=.62+.5*aV.w; vA=t<0.||t>l?0.:1.-t/l; q=position.xy; vS=vec2(fract(aV.w*17.3),fract(aV.w*41.7));
        float e=(1.-exp(-3.4*t))/3.4,g=1.-exp(-3.6*t); vec3 p=aP.xyz+uOff+aV.xyz*e+vec3(0.,1.7*t*t,0.); vec4 c=viewMatrix*vec4(p,1.); vec3 d=(viewMatrix*vec4(aV.xyz,0.)).xyz; vec2 a=normalize(d.xy+vec2(1e-3,1e-4)),b=vec2(-a.y,a.x); float s=(.34+2.1*g)*(.75+.5*vS.x);
        vA=pow(vA,1.25)*smoothstep(0.,.05,t)*smoothstep(1.6,6.5,-c.z)*.86*clear(c); c.xy+=a*position.x*s*1.35+b*position.y*s; gl_Position=vA>.004?projectionMatrix*c:vec4(3.,3.,3.,1.); }`, fragmentShader: WISP })); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m); }
    { const n = LITE ? 26 : 64, g = quad(), R = new Float32Array(n * 4); for (let i = 0; i < n; i++) { R[i * 4] = Math.random(); R[i * 4 + 1] = Math.random(); R[i * 4 + 2] = (i + Math.random() * .7) / n; R[i * 4 + 3] = Math.random(); } g.setAttribute('aR', new T.InstancedBufferAttribute(R, 4)); g.instanceCount = n;
      this.su = { ...U, uK: { value: 0 }, uGo: { value: 0 }, uMe: this.me }; this.s = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.su, ...keepAlpha, depthWrite: false, vertexShader: `#define VERT
${SKY} ${CLEAR} attribute vec4 aR; uniform float uGo,uK; varying vec2 q,vS; varying float vA; void main(){ q=position.xy; vS=aR.xw; float z=fract(aR.z+uGo)*170.-146.,sd=aR.x<.5?-1.:1.,f=fract(aR.x*2.),x=sd*(4.6+f*f*24.),y=-.2+aR.y*aR.y*7.; float s=(1.5+2.6*fract(aR.w*13.))*(.7+f);
        vec4 c=modelViewMatrix*vec4(x,y,z,1.); vec3 d=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz); vec2 fl=d.xy-c.xy/min(c.z,-.5)*d.z,a=normalize(fl+1e-4),b=vec2(-a.y,a.x); float along=min(1.,length(fl)*1.3); vA=uK*smoothstep(-146.,-70.,z)*smoothstep(24.,6.,z)*smoothstep(3.,15.,-c.z)*.50*clear(c);
        c.xy+=a*position.x*s*(1.+2.4*along)+b*position.y*s*.46; gl_Position=vA>.004?projectionMatrix*c:vec4(3.,3.,3.,1.); }`, fragmentShader: WISP })); this.s.frustumCulled = false; this.s.renderOrder = 6; this.s.visible = false; scene.add(this.s); }
    this.all = [this.m, this.s];
  }
  // k: 0..1 how hard it pushes, from: the places it comes out of, p and V: where you are and how fast you go, near: 0 when the eyes are in the helmet
  step(dt, k, from, p, V, org, near = 1) {
    this.me.value.copy(p).sub(org); this.me.value.y += .35; const now = this.u.uNow.value += dt, c = V.length(); if (this.kb.distanceToSquared(org) > 4e6) { this.kb.copy(org); this.P.array.fill(-99); this.P.needsUpdate = true; } this.u.uOff.value.subVectors(this.kb, org);
    if (k > .06 && from.length && c > 8) {
      this.last = now; this.c = Math.min(this.c + dt * (LITE ? 62 : 150) * Math.min(1, .35 + k), 24); let any = false; const f = V.clone().divideScalar(c), s = v().set(-f.z, 0, f.x).normalize();
      while (this.c > 1) { this.c--; any = true; const i = this.i++ % this.n, a = i % from.length, o = from[a], back = Math.random() * dt, sd = from.length > 1 ? (a % 2 ? 1 : -1) : Math.random() < .5 ? -1 : 1, w = (2.2 + Math.random() * 5.5) * sd, up = .3 + Math.random() * 1.6, d = .34 + Math.random() * .12;
        this.P.setXYZW(i, o.x - V.x * back - this.kb.x, o.y - V.y * back - this.kb.y, o.z - V.z * back - this.kb.z, now - back); this.V.setXYZW(i, V.x * d + s.x * w, V.y * d + up, V.z * d + s.z * w, Math.random()); }
      if (any) this.P.needsUpdate = this.V.needsUpdate = true;
    }
    this.m.visible = now - this.last < 1.2; const K = this.su.uK; K.value += (Math.max(0, k - .1) * 1.1 * near - K.value) * Math.min(1, dt * 6); this.s.visible = K.value > .01 && c > 6; if (!this.s.visible) return;
    this.su.uGo.value = (this.su.uGo.value + dt * Math.max(c, 40) * 1.05 / 170) % 1; this.s.position.copy(p).sub(org); this.s.quaternion.setFromRotationMatrix(M.lookAt(v(), V, UP));
  }
}
const M = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
