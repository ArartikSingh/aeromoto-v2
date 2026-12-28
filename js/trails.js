// Airbrush packets. History lives in world coordinates so origin shifts and
// portals can move the wake along with the vehicle.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';
export const TRAILS = ['White','Comic','Neon','Fire','Lightning','Stars','Rainbow'];
const v=()=>new T.Vector3(), sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=sat(x);return x*x*(3-2*x);};
const N=132, STEP=.7, slices=LITE?16:24;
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
    ink.z*=mix(smoothstep(1.25,2.7,length(p.xyz))*(.94+.06*smoothstep(2.7,6.,length(p.xyz)))*smoothstep(.32,1.1,-p.z)*smoothstep(.49,.91,miss),smoothstep(.7,1.8,-p.z),preview);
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
    float phase=x*17.+h*32.;
    float tooth=.058*sin(phase)+.043*sin(phase*2.72);
    float mask=.85+tooth;
    vec3 a=h<.33?uA:h<.66?uB:uC,b=h<.33?uB:h<.66?uC:uA;
    vec3 c=mix(vec3(.49,.76,1.),vec3(1.28,1.19,1.04),smoothstep(-.37-aa,-.37+aa,y+tooth*2.+x*.28));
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
    // A dragged brush splits at the tip. Keep the notches fixed to the
    // stroke and filter them out at subpixel widths.
    float cut=abs(y-.39+.1*x-tooth*.43);
    float split=(1.-smoothstep(.054,.054+aa,cut))*smoothstep(.37,.76,x)*(1.-smoothstep(.1,.38,aa));
    float alpha=ink.z*(1.-smoothstep(mask-aa,mask+aa,d))*(1.-split);
    if(pixel>.5)alpha=ink.z*step(d,.76);
    alpha*=1.-smoothstep(.76,.97,max(abs(screen.x),abs(screen.y)));
    if(alpha<.008)discard;
    gl_FragColor=vec4(c,alpha);
  }`;
export class Trails {
  constructor(scene){
    this.r=Array.from({length:1},()=>({pts:[],pool:Array.from({length:N},()=>({p:v()})),head:v(),dir:v(),rem:0,turn:0}));
    this.line=Array.from({length:slices+1},v);
    const count=12*(slices+1)*2,g=new T.BufferGeometry(),idx=[];
    for(let i=0;i<count;i+=2)if((i/2)%(slices+1)!==slices)idx.push(i,i+1,i+2,i+1,i+3,i+2);
    this.P=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
    this.Q=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.P);g.setAttribute('aQ',this.Q);g.setIndex(idx);
    this.u={uA:U.uA,uB:U.uB,uC:U.uC,style:{value:0},pixel:U.uPix,preview:{value:0},focus:{value:v()}};
    this.m=new T.Mesh(g,new T.ShaderMaterial({uniforms:this.u,side:T.DoubleSide,...keepAlpha,
      // marks the picture where a stroke lies: motion blur leaves it alone, so the brush stays crisp
      blendSrcAlpha:T.ConstantAlphaFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,blendAlpha:.31,
      forceSinglePass:true,depthWrite:false,vertexShader:vert,fragmentShader:frag}));
    this.m.visible=false;this.m.frustumCulled=false;this.m.renderOrder=8;scene.add(this.m);
    this.s=new T.Group();this.bow=new T.Group();this.s.visible=this.bow.visible=false;
    this.su={uFl:{value:9},uK:{value:0},uTr:{value:v()},uV:{value:v()}};
    this.raw=0;this.rings=[];this.age=1;this.time=0;this.style=0;this.air=0;this.boost=0;
    this.mid=v();this.level=0;this.slot=Array.from({length:5},(_,i)=>({t:[0,.5,.27,.72,.12][i],n:i*3,life:1.3}));      // the strokes, set off one after the other
    this.axis=v();this.side=v();this.normal=v();this.point=v();this.delta=v();this.prev=v();
    this.garage=[{p:v(),w:1,o:-1},{p:v(),w:1,o:1}];this.vel=v();
  }
  set(k){this.style=this.u.style.value=k;}
  push(b,k=1){this.age=0;this.power=k;}
  ring(){} // Retain event hooks without drawing screen effects.
  rush(){}
  wind(dt,b){
    this.air+=((b.grounded?0:1)-this.air)*Math.min(1,5*dt);
  }
  pose(b,org,cam,dt){
    const back=this.vel.set(0,0,1).applyQuaternion(b.q).setY(0).normalize();
    const r=this.r[0],q0=this.mid.copy(b.p);q0.y+=.32;
    for(let i=0;i<2;i++){const e=this.garage[i];e.p.copy(q0);e.p.x+=back.z*e.o*.44;e.p.z-=back.x*e.o*.44;}
    r.pts.length=0;r.head.copy(q0);r.rem=0;r.turn=0;
    for(let j=0;j<24;j++){const q=r.pool[j];q.p.copy(q0).addScaledVector(back,STEP*j);r.pts.push(q);}
    this.update(dt,this.garage,1,org,cam,back.multiplyScalar(-40),true,0);
  }
  record(r,p){
    const pts=r.pts,delta=this.delta.subVectors(p,r.head),d=delta.length();
    if(!pts.length||d>60){
      pts.length=0;pts.push(r.pool[0]);pts[0].p.copy(p);r.rem=r.turn=0;r.dir.set(0,0,0);
    }else if(d>.0001){
      delta.divideScalar(d);
      const bend=r.dir.x*delta.z-r.dir.z*delta.x;
      r.turn+=(Math.max(-1,Math.min(1,bend*5))-r.turn)*Math.min(1,d*.26);
      r.dir.lerp(delta,Math.min(1,d*.15)).normalize();
      let s=STEP-r.rem;
      for(;s<=d;s+=STEP){
        const q=pts.length===N?pts.pop():r.pool[pts.length];
        q.p.copy(r.head).addScaledVector(delta,s);pts.unshift(q);
      }
      r.rem=STEP+d-s;
    }
    r.head.copy(p);
  }
  // Each packet travels back along its own emitter's sampled path. A
  // small change in pressure is held for two animation exposures.
  stroke(r,e,org,cam,start,len,w,alpha,h,offset,bend,curl,pix,lift=0){
    if(r.pts.length<2||alpha<.012||start>=STEP*(r.pts.length-1)+r.rem)return;
    const axis=this.axis,side=this.side,n=this.normal,p=this.point;
    const tick=Math.floor(this.time*12+h),pressure=pix?0:Math.sin(tick*.67+h*31)*.075;
    const sign=e.o?Math.sign(e.o):h>.5?1:-1;
    const last=r.pts.length-1,prev=this.prev;
    for(let i=0;i<=slices;i++){
      const t=i/slices,d=start+t*len,u=(d-r.rem)/STEP,j=Math.max(0,Math.min(last-1,Math.floor(u)));
      const a=r.pts[j].p,b=r.pts[j+1].p;
      p.lerpVectors(a,b,sat(u-j)).sub(org);
      axis.subVectors(r.pts[Math.min(j+2,last)].p,r.pts[Math.max(j-1,0)].p).normalize();
      side.set(axis.z,0,-axis.x).normalize();
      if(side.lengthSq()<.01)side.set(1,0,0);
      n.crossVectors(axis,side);
      const sweep=Math.sin(Math.PI*t),roll=this.air*(d*.13+h*4.7);
      const fan=sign*(.27+.066*d)*(1+this.air*.35)+offset;
      const hook=curl*t*t*t*(1.6*t-1);
      const kick=this.style===4?(i%3===1?1:-.35)*.19*sweep:0;
      p.addScaledVector(side,fan*Math.cos(roll)+bend*sweep+hook+r.turn*t*t*1.4+kick)
       .addScaledVector(n,.21+lift+.036*d+fan*Math.sin(roll)+sweep*(h-.55)*.67+hook*.56);
      side.subVectors(p,cam).cross(axis);
      if(side.lengthSq()<.00001)side.copy(n);
      side.normalize();if(i&&side.dot(prev)<0)side.negate();prev.copy(side);
      const brush=Math.sqrt(sweep)*(1.39-.94*t)*(1+pressure*Math.sin(t*12+h*9));
      const size=w*brush,opacity=alpha*smooth((last-u)*.42);
      for(let f=-1;f<=1;f+=2){
        const z=this.cursor++;
        this.P.setXYZ(z,p.x+side.x*size*f,p.y+side.y*size*f,p.z+side.z*size*f);
        this.Q.setXYZW(z,t,f,opacity,h);
      }
    }
  }
  // A curl drawn across his path: it leaves him, turns by sweep and tightens
  // towards the tip. t0..t1 is the part of it that is on the picture.
  swoosh(r,org,cam,start,len,w,alpha,h,x0,y0,R,from,sweep,sign,t0,t1,reach){
    if(r.pts.length<4||alpha<.012||start+len*t0>=STEP*(r.pts.length-3)+r.rem)return;
    const L=this.line,last=r.pts.length-1,axis=this.axis,side=this.side,n=this.normal,prev=this.prev,pts=r.pts;
    const spin=this.air*(h-.5)*1.1,cs=Math.cos(spin),sn=Math.sin(spin),cx=R*Math.cos(from),cy=R*Math.sin(from);
    for(let i=0;i<=slices;i++){
      const t=t0+(t1-t0)*i/slices,d=start+t*len,u=Math.max(0,(d-r.rem)/STEP),j=Math.max(0,Math.min(last-1,Math.floor(u))),f=sat(u-j);
      const p=L[i].lerpVectors(pts[j].p,pts[j+1].p,f).sub(org);
      // the direction of the path turns evenly from sample to sample, so nothing kinks
      axis.subVectors(pts[Math.min(j+2,last)].p,pts[Math.max(j-1,0)].p);n.subVectors(pts[Math.min(j+3,last)].p,pts[j].p);axis.lerp(n,f).normalize();
      side.set(axis.z,0,-axis.x);if(side.lengthSq()<.01)side.set(1,0,0);side.normalize();n.crossVectors(axis,side);if(n.y<0)n.negate();
      const a=from+sweep*t,q=R*(1-.42*t*t),kick=this.style===4?(i%3===1?1:-.4)*.13:0;
      const x=q*Math.cos(a)-cx+x0+kick,y=q*Math.sin(a)-cy+y0-kick;
      p.addScaledVector(side,sign*(x*cs-y*sn)-r.turn*t*t*1.1).addScaledVector(n,x*sn+y*cs);
    }
    for(let i=0;i<=slices;i++){
      const t=i/slices,p=L[i],d=start+(t0+(t1-t0)*t)*len;
      axis.subVectors(L[Math.min(i+1,slices)],L[Math.max(i-1,0)]);side.subVectors(p,cam).cross(axis);
      if(side.lengthSq()<1e-7)side.copy(n);side.normalize();if(i&&side.dot(prev)<0)side.negate();prev.copy(side);
      const size=w*Math.sqrt(Math.sin(Math.PI*Math.min(1,t*.97+.015)))*(1.42-1.0*t);
      const o=alpha*(1-smooth((d-reach*.66)/(reach*.34)));
      for(let f=-1;f<=1;f+=2){const z=this.cursor++;this.P.setXYZ(z,p.x+side.x*size*f,p.y+side.y*size*f,p.z+side.z*size*f);this.Q.setXYZW(z,t,f,o,h);}
    }
  }
  update(dt,em,k,org,cam,vel,on,bo=0){
    this.cursor=0;this.m.visible=false;
    const preview=em===this.garage,pix=!!U.uPix.value,was=this.u.preview.value;
    this.u.preview.value=preview?1:0;
    if(bo>.1&&this.boost<=.1&&this.age>.33)this.push(null);
    this.boost=bo;this.time+=dt;this.age+=dt;
    const count=on?Math.min(em.length,7):0,r=this.r[0],mid=this.mid;
    if(!count||(!preview&&was)){r.pts.length=0;this.level=0;}
    if(!count)return;
    // one steady path for all of them: the middle of whatever he rides
    mid.set(0,0,0);for(let i=0;i<count;i++)mid.add(em[i].p);mid.multiplyScalar(1/count);
    if(!preview)this.record(r,mid);
    this.level+=(sat(k*2.4)-this.level)*Math.min(1,(preview?1e3:7)*dt);
    if(this.level<.02)return;
    const focus=this.u.focus.value.copy(mid).sub(org);focus.y+=.45;
    const far=this.delta.subVectors(cam,focus).length(),away=smooth((far-14)/60),intensity=this.level;
    const scale=width[this.style]*(.050+.040*Math.min(k,1.6))*(1+away*far*.05);
    if(pix){ // one clean stroke in the picture made of pixels
      const h=rand(11);this.stroke(r,em[0],org,cam,1.65,4.3,scale*1.3*(em[0].w||1)*(.69+h*.55),intensity,h,0,0,0,true);
    }else{
      // Few strokes, each a whole movement: drawn from the root to the tip, held,
      // then eaten away from the root. A new one only ever starts out of nothing.
      // They stay between him and the lens and never run past it to the edges.
      const reach=preview?6.5:Math.max(3.1,Math.min(9+away*70,far*.84)),room=smooth((reach-3)/3.5),big=(.46+.44*room)*(1+.32*bo)*(1+away*far*.035);
      let hi=0,lo=0,wide=0;for(let i=0;i<count;i++){const e=em[i],x=Math.abs(this.delta.subVectors(e.p,mid).setY(0).length());wide=Math.max(wide,Math.min(1.3,x));hi=Math.max(hi,e.p.y-mid.y);lo=Math.min(lo,e.p.y-mid.y);}
      for(let i=0;i<5;i++){
        const s=this.slot[i];s.t+=dt/s.life;
        if(s.t>=1){s.t-=Math.floor(s.t);s.n++;s.life=1.05+.5*rand(s.n*7+i);}
        const g=rand(i*29+s.n*3+5),h=rand(i*71+s.n+11),life=s.t,here=i<3?1:smooth(bo*2.2);
        const t1=smooth(life*2.5),t0=smooth((life-.5)*2);if(t1-t0<.05||here<.02)continue;
        const low=i===2,sign=low?(s.n%2?1:-1):i%2?1:-1,up=low||i>2;
        const R=big*(low?.46+.2*h:.70+.45*g),from=up?-1.57+.35*(h-.5):1.57-.35*(h-.5),sweep=(up?1:-1)*(1.05+.7*h);
        const start=(low?.8:.35)*(1+away*2)+(low?.3:.7)*room+Math.pow(life,1.3)*reach*.42,len=reach*(.42+.22*g);
        const w=scale*(low?.85:1)*(.8+.4*h)*(i>2?.8:1),a=intensity*here,x0=low?.08:.10+wide*.45,y0=low?lo+.05:i<2?hi*.7:.1;
        this.swoosh(r,org,cam,start,len,w,a,h,x0,y0,R,from,sweep,sign,t0,t1,reach);
        if(i<2)this.swoosh(r,org,cam,start+.18,len*.94,w*.26,a*.85,g,x0+.05,y0+.04,R*1.2,from,sweep*.92,sign,t0+(t1-t0)*.14,t0+(t1-t0)*.84,reach);
      }
      if(!preview&&this.age<.62){ // the push: one broad stroke of paint thrown out low on either side
        const t=this.age/.62,t1=smooth(t*3.2),t0=smooth((t-.34)*1.6);
        if(t1-t0>.03)for(let i=0;i<2;i++){
          const h=rand(14+i);
          this.swoosh(r,org,cam,.9+t*reach*.4,reach*(.5+.2*h),(.12+.05*h)*this.power*(1+away*far*.05),1,h,.12,lo+.05,big*(1.05+.7*t),-1.57,1.25,i?1:-1,t0,t1,reach);
        }
      }
    }
    this.m.visible=this.cursor>0;
    this.m.geometry.setDrawRange(0,this.cursor/(2*(slices+1))*6*slices);
    this.P.needsUpdate=this.Q.needsUpdate=true;
  }
}
