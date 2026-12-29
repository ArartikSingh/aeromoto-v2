// Soft shade where things meet (ambient occlusion) and short shadows towards the sun (contact shadows), both worked out from how
// far away every dot of the picture is. Drawn at half size with a 4 by 4 pattern, then smoothed without crossing the edges of things.
// The result holds: x how open the spot is, y how much sun reaches it, zw how far away it is.
import * as T from '../vendor/three.module.min.js';
const Z = `float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
  vec2 pack(float z){ float q=z/(z+40.)*255.; return vec2(floor(q)/255.,fract(q)); }
  float unpack(vec2 p){ float q=min((p.x*255.+p.y)/255.,.9999); return 40.*q/(1.-q); }`;
// for the pass that lays the shade over the picture: four looks around the dot, only those at the same distance count
export const LAY = Z + `
  vec2 openAt(vec2 p,float z){ vec2 g=p*uAR-.5,f=fract(g),b=(floor(g)+.5)/uAR; vec3 s=vec3(0.); for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec2 o=vec2(i,j); vec4 a=texture2D(tA,b+o/uAR); float w=(i==0?1.-f.x:f.x)*(j==0?1.-f.y:f.y)*(.0005+exp(-abs(unpack(a.zw)-z)/(.03+z*.025)))+1e-6; s+=vec3(a.xy,1.)*w; } return s.xy/s.z; }
  vec3 lay(vec3 c,vec2 a){ float own=smoothstep(1.1,3.,max(c.r,max(c.g,c.b))); return c*mix(mix(uAC,vec3(1.),a.x)*mix(vec3(.34,.35,.52),vec3(1.),a.y),vec3(1.),own); }`;
export class Shade {
  constructor(M, lite) {
    const t = () => ({ value: null }), N = lite ? 8 : 14, C = lite ? 6 : 10;
    this.o = { type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }; this.on = true; this.sun = new T.Vector3(); this.sunK = 0;
    this.nf = { value: new T.Vector2() };
    this.look = M(`varying vec2 v; uniform sampler2D tD; uniform vec2 uNF,uTan,uR; uniform vec3 uSunV; uniform float uSunK; ${Z}
      vec3 at(vec2 p){ float z=lin(min(texture2D(tD,p).r*DEEP,1.)); return vec3((p*2.-1.)*uTan*z,-z); }
      void main(){ vec2 p=(floor(v*uR)+.5)/uR,e=1./uR; float d=min(texture2D(tD,p).r*DEEP,1.); if(d>=.99999){ gl_FragColor=vec4(1.); return; }
        vec3 c=at(p),l=c-at(p-vec2(e.x,0.)),r=at(p+vec2(e.x,0.))-c,b=c-at(p-vec2(0.,e.y)),u=at(p+vec2(0.,e.y))-c;
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(u.z)?b:u)); float z=-c.z;
        vec2 q=mod(floor(gl_FragCoord.xy),4.); float k=mod(q.x*5.+q.y*11.+floor(q.y*.5)*3.,16.)/16.,R=min(.34+.050*z,10.),far=exp(-z/900.);
        vec2 w=min(R/(z*uTan)*.5,vec2(.11)*vec2(uTan.y/uTan.x,1.)); float s=0.;
        for(int i=0;i<${N};i++){ float f=(float(i)+k+.2)/${N}.,a=float(i)*2.39996+k*6.28318; vec3 g=at(p+vec2(cos(a),sin(a))*w*f)-c; float gg=dot(g,g),h=max(1.-gg/(R*R),0.); s+=h*max((dot(g,n)-.012-.0035*z)/(sqrt(gg)+.01),0.); }
        float open=1.-min(s/${N}.*4.2,1.)*far,lit=1.; open*=mix(1.,open,.35);
        if(uSunK>.01&&dot(n,uSunV)>-.1){ float L=min(.28+.050*z,4.); vec3 o=c+n*(.012+.003*z); for(int i=0;i<${C};i++){ float f=(float(i)+k+.15)/${C}.; vec3 g=o+uSunV*L*f; if(g.z>-.05) break; vec2 h=g.xy/(-g.z*uTan)*.5+.5; if(h.x<0.||h.y<0.||h.x>1.||h.y>1.) break; float t=-g.z-lin(min(texture2D(tD,h).r*DEEP,1.)); if(t>.012+.004*z&&t<L*.8){ lit=min(lit,smoothstep(.35,1.,f)); } } lit=mix(1.,lit,uSunK*far); }
        gl_FragColor=vec4(open,lit,pack(z)); }`, { tD: t(), uNF: this.nf, uTan: { value: new T.Vector2() }, uR: { value: new T.Vector2() }, uSunV: { value: this.sun }, uSunK: { value: 0 } });
    this.soft = M(`varying vec2 v; uniform sampler2D tA; uniform vec2 uD,uNF; ${Z}
      void main(){ vec4 c=texture2D(tA,v); if(c.z>.999){ gl_FragColor=c; return; } float z=unpack(c.zw); vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec4 a=texture2D(tA,v+uD*(float(i)-1.5+.001)); float w=exp(-abs(unpack(a.zw)-z)/(.05+z*.035))+1e-4; s+=vec3(a.xy,1.)*w; } gl_FragColor=vec4(s.xy/s.z,c.zw); }`, { tA: t(), uD: { value: new T.Vector2() }, uNF: this.nf });
  }
  size(w, h) { this.free(); this.w = Math.ceil(w / 2); this.h = Math.ceil(h / 2); this.fw = w; this.fh = h; this.a = new T.WebGLRenderTarget(this.w, this.h, this.o); this.b = new T.WebGLRenderTarget(this.w, this.h, this.o); }
  free() { this.a?.dispose(); this.b?.dispose(); this.a = this.b = null; }
  // depth: how far away every dot is. Leaves the finished shade in this.a. Costs .2 ms on a Mac at the phone's 1080 lines (by the clock: the graphics timer shows far more than it takes)
  run(pass, cam, depth) {
    const L = this.look.uniforms, S = this.soft.uniforms, e = cam.projectionMatrix.elements; this.nf.value.set(cam.near, cam.far); L.tD.value = depth; L.uTan.value.set(1 / e[0], 1 / e[5]); L.uR.value.set(this.fw, this.fh); L.uSunK.value = this.sunK; pass(this.look, this.a);
    S.tA.value = this.a.texture; S.uD.value.set(1 / this.w, 0); pass(this.soft, this.b); S.tA.value = this.b.texture; S.uD.value.set(0, 1 / this.h); pass(this.soft, this.a); return this.a.texture;
  }
}
