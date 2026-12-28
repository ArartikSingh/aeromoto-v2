// Airbrush packets. History lives in world coordinates so origin shifts and
// portals can move the wake along with the vehicle.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';
export const TRAILS = ['White','Comic','Neon','Fire','Lightning','Stars','Rainbow'];
const v=()=>new T.Vector3(), sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=sat(x);return x*x*(3-2*x);};
const N=150, STEP=.8;                 // points kept for each line, metres between them
const width=[1,1.28,.88,1.46,1.23,1.48,1.35];
const rand=n=>{const x=Math.sin(n*13.713+1.73)*4375.213;return x-Math.floor(x);};
const vert=`
  attribute vec4 aQ;
  uniform vec3 focus;
  uniform float preview;
  varying vec4 ink;
  varying vec2 screen;
  void main(){
    vec4 p=viewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    vec4 rider=viewMatrix*vec4(focus,1.);
    vec2 slope=p.xy/max(.01,-p.z);
    float miss=length((slope-rider.xy/max(.01,-rider.z))*vec2(1.,.56))*max(.01,-rider.z);
    ink=aQ;
    ink.z*=mix(smoothstep(1.25,2.7,length(p.xyz))*(.94+.06*smoothstep(2.7,6.,length(p.xyz)))*smoothstep(.32,1.1,-p.z)*smoothstep(.26,.60,miss),smoothstep(.7,1.8,-p.z),preview);
    screen=gl_Position.xy/max(.01,gl_Position.w);
  }`;
const frag=`
  uniform vec3 uA,uB,uC;
  uniform float style,pixel;
  varying vec4 ink;
  varying vec2 screen;
  void main(){
    float x=ink.x,y=ink.y,h=ink.w,d=abs(y);
    float aa=clamp(fwidth(y)*.68,.014,.55);
    float phase=x*70.+h*32.;
    float tooth=.022*sin(phase)+.016*sin(phase*2.72);
    float mask=.85+tooth;
    vec3 a=h<.33?uA:h<.66?uB:uC,b=h<.33?uB:h<.66?uC:uA;
    vec3 c=mix(vec3(.49,.76,1.),vec3(1.28,1.19,1.04),smoothstep(-.42-aa,-.42+aa,y+tooth*2.));
    if(style>.5 && style<1.5){
      c=d>.62?vec3(.023,.014,.052):y<-.18?b:a*1.4;
      mask=.95-.17*step(.4,x)*step(y,0.);
    }else if(style>=1.5 && style<2.5){
      c=mix(a*1.65,vec3(2.),1.-smoothstep(.08,.36,d));mask=.71;
    }else if(style>=2.5 && style<3.5){
      mask=.7+.23*sin(phase+3.*y);
      c=d<.32?vec3(2.,1.74,1.13):mix(a,b,step(.57,d+x*.22))*1.64;
    }else if(style>=3.5 && style<4.5){
      c=d<.27?vec3(2.):a*1.7;mask=.59+tooth;
    }else if(style>=4.5 && style<5.5){
      float k=abs(fract(x*2.5+h)-.5);
      mask=.21+.78*pow(1.-2.*k,6.);c=mix(b,vec3(1.95),step(.4,mask));
    }else if(style>=5.5){c=(y<-.25?a:y<.32?b:(h<.33?uC:h<.66?uA:uB))*1.36;}
    float alpha=ink.z*(1.-smoothstep(mask-aa,mask+aa,d));
    if(pixel>.5)alpha=ink.z*step(d,.76);
    alpha*=1.-smoothstep(.76,.97,max(abs(screen.x),abs(screen.y)));
    if(alpha<.008)discard;
    gl_FragColor=vec4(c,alpha);
  }`;
// Two long lines, one from either side of whatever he rides. A line is laid into the world and stays there: every point keeps
// the place and the pressure it was drawn with, so nothing crawls or flickers however fast he goes. It starts as a point a little
// behind him, swells, and thins out over its whole length.
export class Trails {
  constructor(scene){
    const line=()=>({pts:[],pool:Array.from({length:N},()=>({p:v(),k:0,h:1})),head:v(),off:v(),rem:0});
    this.r=[line(),line()];
    const rows=N+1,count=rows*4,g=new T.BufferGeometry(),idx=[];
    for(let l=0;l<2;l++)for(let i=0;i<rows-1;i++){const o=(l*rows+i)*2;idx.push(o,o+1,o+2,o+1,o+3,o+2);}
    this.P=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    this.Q=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.P);g.setAttribute('aQ',this.Q);g.setIndex(idx);
    this.u={uA:U.uA,uB:U.uB,uC:U.uC,style:{value:0},pixel:U.uPix,preview:{value:0},focus:{value:v()}};
    this.m=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,side:T.DoubleSide,...keepAlpha,
      // marks the picture where a line lies: motion blur leaves it alone, so the brush stays crisp
      blendSrcAlpha:T.ConstantAlphaFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,blendAlpha:.31,
      forceSinglePass:true,depthWrite:false,vertexShader:vert,fragmentShader:frag}));
    this.m.visible=false;this.m.frustumCulled=false;this.m.renderOrder=8;scene.add(this.m);
    this.s=new T.Group();this.bow=new T.Group();this.s.visible=this.bow.visible=false;
    this.su={uFl:{value:9},uK:{value:0},uTr:{value:v()},uV:{value:v()}};
    this.age=9;this.power=0;this.style=0;this.boost=0;this.level=0;this.was=false;
    this.axis=v();this.side=v();this.prev=v();this.delta=v();this.mid=v();this.q=v();
    this.garage=[{p:v(),w:1},{p:v(),w:1}];
  }
  set(k){this.style=this.u.style.value=k;}
  push(b,k=1){this.age=0;this.power=k;}
  ring(){} // Retain event hooks without drawing screen effects.
  rush(){}
  wind(){}
  pose(b,org,cam,dt){
    const back=this.q.set(0,0,1).applyQuaternion(b.q).setY(0).normalize();
    for(let l=0;l<2;l++){
      const r=this.r[l],e=this.garage[l],o=l?1:-1;e.p.copy(b.p);e.p.y+=.16;e.p.x+=back.z*o*.42;e.p.z-=back.x*o*.42;
      r.pts.length=0;r.head.copy(e.p);r.rem=0;
      for(let j=0;j<15;j++){const q=r.pool[j];q.p.copy(e.p).addScaledVector(back,STEP*(j+.02));q.p.y+=.10*Math.sin(j*.42)*Math.min(1,j*.2);q.k=1;r.pts.push(q);}
    }
    this.update(dt,this.garage,1,org,cam,back,true,0,b.p);
  }
  // lays points along the way p has gone since the last picture, all the same distance apart
  record(r,p,k){
    const pts=r.pts,delta=this.delta.subVectors(p,r.head),d=delta.length();
    if(!pts.length||d>60){pts.length=0;const q=r.pool[0];q.p.copy(p);q.k=0;pts.push(q);r.rem=0;r.k=0;}
    else if(d>.0001){
      let s=STEP-r.rem;
      for(;s<=d;s+=STEP){const q=pts.length===N?pts.pop():r.pool[pts.length];q.p.copy(r.head).addScaledVector(delta,s/d);q.k=r.k+(k-r.k)*s/d;q.h=1+.14*Math.sin((r.n=(r.n||0)+1)*.23)+.05*Math.sin(r.n*.61);pts.unshift(q);}
      r.rem=STEP+d-s;r.k=k;
    }
    r.head.copy(p);
  }
  // em: the two places the lines come from. mid: the steady middle of the machine. k: how loud
  update(dt,em,k,org,cam,vel,on,bo=0,mid=null){
    const preview=em===this.garage,pix=!!U.uPix.value;
    if(preview!==this.was){for(const r of this.r)if(!preview)r.pts.length=0;this.was=preview;this.level=0;}
    this.u.preview.value=preview?1:0;this.m.visible=false;
    if(bo>.1&&this.boost<=.1&&this.age>.33)this.push(null);
    this.boost=bo;this.age+=dt;
    if(em.length<2||!mid){for(const r of this.r)r.pts.length=0;this.level=0;return;}
    this.level+=((on?sat(k*2.4):0)-this.level)*Math.min(1,(preview?1e3:on?6:9)*dt);if(this.level<.004)this.level=0;
    const kick=this.power*Math.exp(-this.age*5.5),press=this.level*(.72+.30*Math.min(k,1.5)+.30*bo+.65*kick);
    let any=false;
    if(!preview)for(let l=0;l<2;l++){
      // which side of him it is on may turn quickly, but never shakes with the suspension
      const r=this.r[l],o=this.delta.subVectors(em[l].p,mid);if(!r.pts.length)r.off.copy(o);else r.off.lerp(o,1-Math.exp(-dt*13));
      this.record(r,this.q.copy(mid).add(r.off),press*(em[l].w||1));
    }
    const focus=this.u.focus.value.copy(mid).sub(org);focus.y+=.45;
    const far=this.delta.subVectors(cam,focus).length(),away=smooth((far-14)/36);
    const size=width[this.style]*(pix?.075:.058)*(1+away*far*.052)*(preview?1.1:1),reach=preview?11.5:N*STEP-2,near=Math.max(1.3,far*.20);
    const axis=this.axis,side=this.side,prev=this.prev,rows=N+1;
    for(let l=0;l<2;l++){
      const r=this.r[l],pts=r.pts,n=pts.length,h=l?.86:.14;
      for(let i=0;i<rows;i++){
        const z=(l*rows+i)*2,j=Math.min(i-1,n-1),p=this.q;
        if(!n||i>n){const c=n?pts[n-1].p:mid;for(let f=0;f<2;f++){this.P.setXYZ(z+f,c.x-org.x,c.y-org.y,c.z-org.z);this.Q.setXYZW(z+f,1,0,0,h);}continue;}
        p.copy(j<0?r.head:pts[j].p);const A=j<1?r.head:pts[j-1].p,B=pts[Math.min(n-1,j+1)].p;axis.subVectors(B,A);p.sub(org);
        const d=j<0?0:r.rem+j*STEP,x=sat(d/reach),dist=Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z);
        side.set(p.x-cam.x,p.y-cam.y,p.z-cam.z).cross(axis);if(side.lengthSq()<1e-9)side.set(1,0,0);side.normalize();if(i&&side.dot(prev)<0)side.negate();prev.copy(side);
        const kk=j<0?r.k||0:pts[j].k,lead=smooth((d-.25-away*1.2)/(1.6+away*7)),tail=Math.pow(1-x,.85);
        // the same line all the way: it does not swell up just because it comes close to the lens
        const slim=Math.min(1,Math.pow(dist/Math.max(far,.1),.62)),hand=pix||j<0?1:pts[j].h;
        const w=size*(preview?1:kk)*lead*tail*slim*hand,o=(preview?1:sat(kk*2.2))*smooth((dist-near*.55)/near)*(1-smooth((x-.5)/.5)*.7);
        if(o>.01&&w>.0005)any=true;
        for(let f=0;f<2;f++){const s=f?1:-1;this.P.setXYZ(z+f,p.x+side.x*w*s,p.y+side.y*w*s,p.z+side.z*w*s);this.Q.setXYZW(z+f,x,s,o,h);}
      }
    }
    if(!any)return;
    this.m.visible=true;this.P.needsUpdate=this.Q.needsUpdate=true;
  }
}
