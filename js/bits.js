// The way from the flat 8 bit dream into the game: the finished picture drawn again in big square dots, with few colours and a dark line
// round whatever stands in front of something else. Then the dots get smaller and smaller, the colours more and the lines thinner, until
// nothing is left of them and it simply is the game. There is no edge and no cut. on: 1 = 120 dots along the short side, 0 = the game.
import * as T from '../vendor/three.module.min.js';
import { DEEP } from './shared.js';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const LINES = 120, FADE = .14;              // below FADE the dots are as small as the screen's own and the real picture takes over
export class Bits {
  constructor() {
    this.on = 0; this.full = null;
    this.dots = new T.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, transparent: true, defines: { DEEP }, uniforms: { tC: { value: null }, tD: { value: null }, uC: { value: new T.Vector2() }, uNF: { value: new T.Vector2(.25, 9000) }, uK: { value: 1 }, uS: { value: 6 }, uL: { value: 0 }, uA: { value: 1 }, uF: { value: 0 } }, fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D tC,tD; uniform vec2 uC,uNF; uniform float uK,uS,uL,uA,uF;
      // the picture is bent like behind a round lens (post.js), so the depth has to be read the same way
      float far(vec2 p){ vec2 c=p-.5; float r=uC.y/uC.x; vec2 q=c*vec2(r,1.); p=.5+c*(1.-uF*(1.-min(dot(q,q)*4./(r*r+1.),1.))); float d=min(texture2D(tD,p).r*DEEP,1.)*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-d*(uNF.y-uNF.x)); }
      void main(){
        vec2 o=(floor((v-.5)/uC)+.5)*uC+.5,q=uC*.27; const vec3 w=vec3(.3,.59,.11);
        // the dot takes the colour that most of it has, so faces and stripes stay clean instead of turning to mud
        vec3 a=textureLod(tC,o-q,uL).rgb,b=textureLod(tC,o+vec2(q.x,-q.y),uL).rgb,c=textureLod(tC,o+vec2(-q.x,q.y),uL).rgb,d=textureLod(tC,o+q,uL).rgb,m=(a+b+c+d)*.25;
        float da=dot(abs(a-m),w),db=dot(abs(b-m),w),dc=dot(abs(c-m),w),dd=dot(abs(d-m),w),lo=min(min(da,db),min(dc,dd)); vec3 n=lo==da?a:lo==db?b:lo==dc?c:d; vec3 x=mix(m,n,.65*uK),y=x;
        // few shades: brightness in clear steps, shadows a little towards violet, all colours fuller
        float l=dot(y,w),s=sqrt(l)*uS,f=floor(s),z=(f+smoothstep(.40,.60,s-f))/uS; z*=z; y=mix(y,y*min(z/max(l,.004),2.2),smoothstep(.002,.03,l)); l=dot(y,w); y=max(l+(y-l)*1.30,0.); y+=vec3(.016,.0,.040)*(1.-smoothstep(.0,.22,l)); y=floor(y*(uS+3.)+.5)/(uS+3.);
        // the sky and all that is very far away comes in the blues of the drawn sky
        float t=far(o); { float g=pow(l,.4545); vec3 k=g<.42?vec3(.227,.482,1.):g<.925?vec3(.247,.843,1.):vec3(1.); y=mix(y,k,smoothstep(2600.,6500.,t)*smoothstep(.45,.95,uK)); }
        x=mix(x,y,uK);
        // a dark line one dot wide, just outside of whatever is nearer
        float e=min(min(far(o+vec2(uC.x,0.)),far(o-vec2(uC.x,0.))),min(far(o+vec2(0.,uC.y)),far(o-vec2(0.,uC.y)))); x=mix(x,vec3(.043,.024,.086),step(e*1.10+.40,t)*(1.-smoothstep(90.,160.,e))*uK);
        gl_FragColor=vec4(x,uA); }` });
  }
  free() { this.full?.dispose(); this.full = null; }
  // draw(target): the finished picture in its plain form. depth: how far things are. pass(material, target)
  run(pass, draw, depth, nf, w, h, r) {
    if (!this.full || this.full.width !== w || this.full.height !== h) { this.free(); this.full = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); }
    const u = this.dots.uniforms, p = cl((1 - this.on) / (1 - FADE)), s = Math.min(w, h), n = LINES * Math.pow(s / LINES, p); draw(this.full); u.tC.value = this.full.texture; u.tD.value = depth; u.uC.value.set(s / n / w, s / n / h); u.uNF.value.copy(nf); u.uK.value = 1 - ss(.12, .92, p); u.uS.value = 6 + 14 * p; u.uL.value = Math.max(0, Math.log2(s / n * .5)); u.uA.value = ss(0, FADE, this.on);
    const a = r.autoClear; r.autoClear = this.on >= FADE; pass(this.dots, null); r.autoClear = a;
  }
}
