// The last explosion of all: two worlds go up like a star. A white heart, a bubble of glass with burning veins and rainbow edges,
// one huge flat ring of light, and dust that flies past you. Then the wave itself washes over you, and one small star is left.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';
import { VOL } from './boom.js';
export const WASH = 2.5;                                                      // seconds until the bubble reaches you
export const bubble = q => .30 + 1.35 * (1 - Math.exp(-q * 2.1)) + .30 * q + 5.2 * Math.max(0, q - 1.35) ** 2.1;
let seed = 77; const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
const OVER = { depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
export class Nova {
  constructor(scene) {
    this.u = { uNoise: U.uNoise, vol: VOL, center: { value: new T.Vector3() }, q: { value: 0 }, Rs: { value: 0 }, clockTime: { value: 0 }, uReach: { value: 4 } };
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, ...OVER,
      vertexShader: `varying vec3 ray; varying vec2 sc; uniform vec3 center; void main(){ gl_Position=vec4(position.xy,0.,1.); vec3 v=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.); ray=v*mat3(viewMatrix); vec3 c=mat3(viewMatrix)*center; sc=c.z<-.01?v.xy-c.xy/-c.z:vec2(9.); }`,
      fragmentShader: `precision highp sampler3D; uniform sampler3D vol; uniform sampler2D uNoise; uniform vec3 center; uniform float q,Rs,clockTime; varying vec3 ray; varying vec2 sc;
      float sat(float x){return clamp(x,0.,1.);} float ss(float a,float b,float x){return smoothstep(a,b,x);}
      /* burning veins on the glass: bright where the cells of the noise meet */
      vec2 veins(vec3 n,float soft){ vec4 a=textureLod(vol,n*.27+q*.013,soft),b=textureLod(vol,n*.60+(a.gba-.5)*.34+.31,soft); float l=a.r*.62+b.r*.38+(a.g-.5)*.22,thin=exp(-max(0.,l-.27)*(22.-soft*4.)),wide=exp(-max(0.,l-.22)*8.); float hot=ss(.50,.80,textureLod(vol,n*.16+.63,0.).b); return vec2(thin*(.55+2.6*hot)+wide*hot*1.5,hot); }
      void main(){
        vec3 d=normalize(ray),c=vec3(0.),e=center/length(center); float a=0.,C=length(center),along=dot(center,d),out1=1.-ss(5.5,9.,q); vec3 off=d*along-center; float m=length(off),pass=Rs-C;
        /* the bubble, from outside. Red, green and blue bend a little differently, so every edge splits into a rainbow */
        float close=ss(-3.2,-.4,pass),bub=ss(0.,.18,q)*(1.-ss(-.5,.1,pass));
        if(bub>.001&&along>0.&&m<Rs*1.12){ for(int i=0;i<3;i++){ float R=Rs*(1.+(1.-float(i))*(.013+.006*q)*(1.-.75*close)); if(m>=R) continue; float x=m/R,z=sqrt(1.-x*x); vec3 n1=off/R-d*z,n2=off/R+d*z; vec2 v1=veins(n1,.4),v2=veins(n2*1.03+.2,1.); float edge=ss(1.,.985-.05*close,x),rim=pow(x,14.)*edge*(1.-.5*close),rim2=exp(-pow((x-.80)*17.,2.)); float s=rim*(.35+2.4*v1.x)+rim2*(.05+.85*v2.x)+(v1.x*.34+v2.x*.18)*ss(.25,1.,x)*edge+.022*ss(.3,1.,x); s*=(.75+.9*exp(-q*1.4))*bub; c[i]+=s*(i==0?1.02:i==1?1.08:1.75); a+=s*.16; } }
        /* the ring: a thin plate, thrown out much faster, made of many fine threads */
        { vec3 up=normalize(vec3(.10,1.,.04)-e*dot(vec3(.10,1.,.04),e)),rn=normalize(up-e*.045); float den=dot(d,rn),t=dot(center,rn)/(abs(den)<1e-5?1e-5:den),k=exp(-q*.42)*ss(.02,.25,q)*(1.-ss(3.4,5.,q)); if(t>.03&&k>.003){ vec3 p=d*t-center; float r=length(p); vec3 w=p/max(r,.01); float X=r/(Rs*2.7); vec4 n=textureLod(vol,vec3(w.xz*.42,X*1.9),0.),f=textureLod(vol,vec3(w.xz*.9,X*7.5+n.g*.3),.6); for(int i=0;i<3;i++){ float x=X/(1.+(1.-float(i))*.011); if(x>1.02||x<.34) continue; float tint=i==0?n.r*1.3:i==1?.62:1.35-n.r*.7; float th=pow(sat(1.35-abs(n.g-.5)*5.),3.)*.5+pow(sat(1.2-abs(f.b-.5)*5.),4.)*.65,glow=exp(-abs(x-.985)*70.)*2.1+exp(-abs(x-.80)*46.)*.45*n.r; float near=1.-exp(-t*.55),s=(glow*(.35+1.1*n.b)+th*ss(.34,.62,x)*ss(1.,.93,x)*.55*(.25+n.r))*k*near; c[i]+=s*tint*1.6; a+=s*.12; } } }
        /* inside the wave as it washes over: great soft folds of light, blue and violet, with rainbow edges */
        float in1=ss(-1.2,.7,pass),gone=exp(-max(0.,q-${WASH.toFixed(2)})*1.75)*(1.-ss(4.2,5.6,q)); if(in1>.001&&gone>.002){ float zz=along+sqrt(max(0.,Rs*Rs-m*m)); vec3 n=(d*max(zz,.02)-center)/max(Rs,.1); n=mix(n,d*.8+n*.4,.45); vec3 flow=e*(q-${WASH.toFixed(2)})*.16; float lo=ss(.3,-.5,d.y); for(int i=0;i<3;i++){ vec3 u=n*(1.+(float(i)-1.)*.030)+flow; vec4 A=textureLod(vol,u*.19+.13,1.2),B=textureLod(vol,u*vec3(.52,.20,.52)+(A.gba-.5)*.42,1.); float fold=pow(sat(1.-abs(A.g-.53)*3.6),5.)*1.5+pow(sat(1.-abs(B.b-.5)*3.8),6.)*1.1,web=exp(-max(0.,B.r*.7+A.r*.3-.27)*13.)*1.5; float s=(fold*(.35+B.g)+web*(.3+A.b)+.10)*in1*gone*(.62+.5*lo); c[i]+=s*(i==0?.86:i==1?.80:1.55); a+=s*.30; } }
        /* the heart: white at first, with a warm halo and faint rays; then one small blue star, for as long as you drift */
        if(along>0.){ float l=length(sc),an=atan(sc.y,sc.x),big=exp(-q*1.15),puls=ss(0.,.08,q); float rays=pow(texture2D(uNoise,vec2(an*.95493,.37)).g*texture2D(uNoise,vec2(an*1.9099,.71)).r*2.6,3.); c+=puls*(vec3(1.9,1.35,.95)*exp(-l*(9.-5.5*big))*(.10+1.25*big)+vec3(9.,8.2,7.4)*exp(-l*(34.+46.*(1.-big)))*(.25+.9*big)+vec3(1.3,1.05,.85)*rays*exp(-l*5.)*big*.9);
          float y=abs(sc.y+sc.x*.03),x=abs(sc.x); c+=ss(.9,2.,q)*(vec3(.55,.85,1.9)*(exp(-l*95.)*3.2+exp(-l*22.)*.16)+vec3(.45,.75,1.8)*exp(-y*520.)*exp(-x*22.)*1.2); vec3 fl=vec3(8.,7.4,6.6)*exp(-q*8.)*exp(-l*.9); c+=fl; a+=exp(-q*8.); }
        a=sat(a)*out1; c*=out1; if(c.r+c.g+c.b+a<.003) discard; gl_FragColor=vec4(min(c,vec3(12.)),a);
      }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -60; this.mesh.visible = false; scene.add(this.mesh);
    // dust: half of it aimed at you
    const N = LITE ? 700 : 2200, g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(2, 2), A = new Float32Array(N * 4), B = new Float32Array(N * 4); g.index = p.index; g.setAttribute('position', p.attributes.position); g.instanceCount = N;
    for (let i = 0; i < N; i++) { const z = rnd() * 2 - 1, f = rnd() * 6.2832, r = Math.sqrt(1 - z * z); A.set([r * Math.cos(f), r * Math.sin(f), z, .35 + 1.5 * rnd() ** 1.4], i * 4); B.set([rnd(), rnd(), rnd(), i % 5 ? .55 + 1.9 * rnd() : 0], i * 4); }
    g.setAttribute('aS', new T.InstancedBufferAttribute(A, 4)); g.setAttribute('aT', new T.InstancedBufferAttribute(B, 4));
    this.dust = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, ...keepAlpha, blendDst: T.OneFactor, depthWrite: false, side: T.DoubleSide,
      vertexShader: `uniform vec3 center; uniform float q,uReach; attribute vec4 aS,aT; varying vec2 vP; varying vec4 vC;
      vec3 at(float t){ vec3 e=normalize(-center),dir=normalize(aS.xyz+e*aT.w); return center+dir*(.12+uReach*aS.w*(.18*(1.-exp(-t*3.))+.62*pow(max(0.,t)/${WASH.toFixed(2)},2.6))); }
      void main(){ vec3 a=at(q),b=at(q-.022),m=a; float D=length(m); vec3 l=normalize(cross(a-b,m)+vec3(1.e-6)),u=normalize(cross(l,m)); float w=max(.00085*D,.0016+.0042*aT.x*aT.x),len=max(w,.5*length(a-b)); vec3 p=(a+b)*.5+l*position.x*w+u*position.y*len; vP=position.xy;
        vec3 col=aT.y<.42?vec3(.75,1.1,2.4):aT.y<.62?vec3(2.1,1.05,.42):vec3(1.5); vC=vec4(col,smoothstep(.0,.5,q)*(1.-smoothstep(3.2,5.4,q))*(.35+.65*aT.z)*smoothstep(.05,.5,D)); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.); gl_Position.z=.9999991*gl_Position.w; }`,
      fragmentShader: 'varying vec2 vP; varying vec4 vC; void main(){ float r=dot(vP,vP); if(r>1.) discard; gl_FragColor=vec4(vC.rgb,vC.a*(1.-r)); }' }));
    this.dust.frustumCulled = false; this.dust.renderOrder = -59; this.dust.visible = false; scene.add(this.dust);
  }
  hide() { this.mesh.visible = this.dust.visible = false; }
  update(q, t, cam, pos, r, on) {
    const v = on && q >= 0 && q < 9; this.mesh.visible = v; this.dust.visible = v && q < 5.4; if (!v) return; const u = this.u; u.q.value = q; u.Rs.value = bubble(q); u.clockTime.value = t; u.center.value.copy(pos).multiplyScalar(1 / r); u.uReach.value = Math.max(3, u.center.value.length()); this.dust.position.copy(cam.position);
  }
}
