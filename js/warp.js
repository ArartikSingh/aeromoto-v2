// Worlds do not simply stand there: they teleport in. Light rushes together, bursts white over the whole disc, and when
// it fades the planet is there, with a ring running out from it. The burst hides the moment the planet starts being drawn.
import * as T from '../vendor/three.module.min.js';
import { U } from './shared.js';
export const HIT = .34;                              // seconds from the first spark to the burst
const LIFE = 1.9, N = 8;
export class Warp {
  constructor(scene) {
    const g = new T.PlaneGeometry(2, 2); this.a = Array.from({ length: N }, () => {
      const u = { uNoise: U.uNoise, uP: { value: new T.Vector4(0, 0, -1, 1) }, uK: { value: 0 }, uC: { value: new T.Color() }, uS: { value: 0 } };
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
        vertexShader: `uniform vec4 uP; varying vec2 q; void main(){ q=position.xy*4.; vec4 p=viewMatrix*vec4(cameraPosition+uP.xyz,1.); float s=sqrt(max(1.-uP.w*uP.w/dot(p.xyz,p.xyz),.04)); vec3 z=normalize(p.xyz),x=normalize(cross(z,vec3(0.,1.,.001))),y=cross(x,z); p.xyz+=(x*position.x+y*position.y)*uP.w*4./s; gl_Position=projectionMatrix*p; }`,
        fragmentShader: `uniform sampler2D uNoise; uniform float uK,uS; uniform vec3 uC; varying vec2 q; void main(){ float r=length(q); if(r>4.) discard; float a=atan(q.y,q.x+1e-5),pre=clamp(uK/${HIT.toFixed(2)},0.,1.),t=max(uK-${HIT.toFixed(2)},0.),edge=smoothstep(4.,2.6,r);
          float ray=texture2D(uNoise,vec2(a*.6366*3.+uS,.13+uS)).r*.6+texture2D(uNoise,vec2(a*.6366*8.,uS*2.7)).g*.4;
          /* light rushing in */
          float R=mix(3.7,.15,pre*pre); vec3 c=uC*(1.-step(1.,pre))*pre*(smoothstep(.55,.0,abs(r-R)/(.25+R*.4))*smoothstep(.48,.72,ray)*2.6+exp(-r*mix(9.,2.6,pre))*3.*pre);
          /* the burst, wider than the planet for a moment, and what glows on around it */
          float on=step(1.,pre),b=exp(-t*7.5),disc=smoothstep(1.32,.96,r); c+=on*b*(vec3(1.)*disc*7.+mix(uC,vec3(1.),.5)*exp(-max(r-1.,0.)*(2.1+t*3.))*3.4);
          c+=on*exp(-t*3.1)*uC*(smoothstep(.26,.0,abs(r-1.02))*2.4+disc*.30*smoothstep(.45,.7,texture2D(uNoise,q*.33+uS+t*.2).g));
          /* a ring runs out, spokes with it, and one thin flare across */
          float g=1.+t*2.6*(1.-t*.18),w=.05+t*.10; c+=on*exp(-t*2.6)*mix(vec3(1.),uC,.55)*smoothstep(w,0.,abs(r-g))*2.; c+=on*b*uC*smoothstep(.55,.8,ray)*smoothstep(g+.5,.9,r)*1.5;
          c+=mix(uC,vec3(1.),.4)*exp(-abs(q.y)*(26.+t*60.))*exp(-abs(q.x)*.9)*(on*exp(-t*4.5)*3.+pre*pre*(1.-on)*1.2); gl_FragColor=vec4(c*edge,1.); }` }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 40; scene.add(m); return { m, u, t: LIFE, at: null, r: 1, done: null };
    }); this.i = 0;
  }
  // at: a function that tells where the planet is, seen from the camera. done: called when the burst covers it
  fire(at, r, color, done) { const o = this.a[this.i++ % N]; if (o.done) o.done(); o.t = 0; o.at = at; o.r = r; o.done = done || null; o.u.uC.value.setRGB(...color); o.u.uS.value = Math.random(); }
  clear() { for (const o of this.a) { o.t = LIFE; o.done = null; o.m.visible = false; } }
  step(dt) { for (const o of this.a) if (o.t < LIFE) { o.t += dt; if (o.done && o.t >= HIT) { const f = o.done; o.done = null; f(); } } }
  draw(on) { for (const o of this.a) { o.m.visible = on && o.t < LIFE; if (!o.m.visible) continue; const p = o.at(); o.u.uP.value.set(p.x, p.y, p.z, o.r); o.u.uK.value = o.t; } }
}
