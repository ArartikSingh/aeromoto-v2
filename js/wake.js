import * as T from '../vendor/three.module.min.js';
import { U,keepAlpha } from './shared.js';
import { height,seaAt } from './terrain.js';
import { swell } from './swell.js';

const N=90,rows=N+4,sat=x=>Math.max(0,Math.min(1,x));
const rise=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x);};
function sample(){return {x:0,z:0,sx:1,sz:0,y:0,grade:0,wet:1,t:0,u:0,k:0,l:0,hit:0};}

// Two rails in each mesh. Three cross-sections on each side resolve the
// curled edge of the wake and the translucent sheet above it.
function prepare(mesh,spray){
  const g=mesh.geometry,idx=[],n=spray?3:5;
  for(let side=0;side<2;side++)for(let j=0;j<rows-1;j++)for(let k=0;k<n-1;k++){
    const i=(side*rows+j)*n+k;
    idx.push(i,i+n,i+1,i+1,i+n,i+n+1);
  }
  g.setIndex(idx);
  for(const key of ['position','aQ'])
    g.setAttribute(key,new T.BufferAttribute(new Float32Array(2*n*rows*3),3).setUsage(T.DynamicDrawUsage));
  const m=mesh.material;
  Object.assign(m,keepAlpha);
  m.forceSinglePass=true;
  m.fragmentShader=`
    varying vec3 vQ;
    uniform sampler2D uNoise;
    uniform vec3 uAmb,uSunC,uSeaB;
    uniform float uNight,uT;
    void main(){
      float a=vQ.z,v=vQ.y;
      vec2 uv=vec2(vQ.x*.047,v*.087+a*.24);
      vec2 foam=texture2D(uNoise,uv).rg;
      float foamlet=texture2D(uNoise,uv*3.6+foam*.09+vec2(.0,uT*.028)).b;
      float fleck=foam.g*.64+.42*foamlet;
      ${spray?`
        float cut=fleck+.18-v*.81-.29*a;
        float alpha=smoothstep(.02,.17,cut)*smoothstep(.0,.16,v)*(1.-smoothstep(.79,1.,v));
        float white=smoothstep(.13,.35,cut)+.29*v;
      `:`
        float band=abs(v-.67+.27*(foam.r-.5));
        float cut=fleck-.16-band*.81-a*.33;
        float alpha=smoothstep(-.14,.12,cut)*smoothstep(0.,.21,v)*(1.-smoothstep(.82,1.,v));
        float white=smoothstep(.07,.19,cut);
      `}
      alpha*=1.-smoothstep(.24,1.,a);
      if(alpha<.008)discard;
      vec3 tint=mix(uSeaB*.65+vec3(.09,.27,.34),vec3(.93,1.08,1.13),min(1.,white));
      gl_FragColor=vec4(tint*(uAmb*.64+uSunC*.28+.23)*(1.-.42*uNight),alpha*.93);
    }`;
  m.needsUpdate=true;
}

export class BoardWake {
  // rise: [from, to] metres behind the start over which a sheet grows up, so that it never stands like a wall behind the wheel
  // o: how wide it starts (w) and spreads (grow), how far forward the bow wave reaches, how big the foam and how tall the sheets are
  constructor(water,spray,o={}){
    this.o={w:.32,grow:2.95,bow:2.16,big:1,tall:1,life:2.15,gap:.72,fast:57,base:.22,hit:1,turn:.88,...o};this.push=1;
    this.water=water;this.spray=spray;
    prepare(water,false);prepare(spray,true);
    spray.renderOrder=5;
    this.path=Array.from({length:N},sample);
    this.count=this.run=this.air=this.hit=0;
    this.last=false;
  }
  step(dt,on,p,side,speed,org,lean){
    const path=this.path,o=this.o;
    for(let i=0;i<this.count;i++)path[i].t+=dt;
    while(this.count&&path[this.count-1].t>=o.life)this.count--;
    this.hit=Math.max(0,this.hit-dt*2.7);
    if(on){
      const old=path[0],dist=this.count?Math.hypot(p.x-old.x,p.z-old.z):0;
      if(dist>(o.big>1||o.tall>1?70:24))this.count=0;
      if(!this.last&&this.air>.08)this.hit=sat(this.air*2.8)*sat(speed/22)*o.hit;
      this.air=0;
      if(!this.count||Math.hypot(p.x-this.x,p.z-this.z)>o.gap){
        if(this.count<N)this.count++;
        const spare=path[this.count-1];
        for(let i=this.count-1;i>0;i--)path[i]=path[i-1];
        path[0]=spare;this.x=p.x;this.z=p.z;
      }
      const q=path[0];
      q.x=p.x;q.z=p.z;q.sx=side.x;q.sz=side.z;q.y=height(p.x,p.z);
      q.grade=(height(p.x+side.x,p.z+side.z)-q.y);
      q.wet=seaAt(p.x,p.z);q.t=0;q.u=this.run+=dist;q.l=lean;
      q.k=.36+.72*sat(speed/o.fast);q.hit=this.hit;
    }else this.air+=dt;
    this.last=on;
    this.water.visible=this.spray.visible=this.count>0;
    if(!this.count)return;
    for(let pass=0;pass<2;pass++){
      const mesh=pass?this.spray:this.water,g=mesh.geometry,P=g.attributes.position,Q=g.attributes.aQ;
      const n=pass?3:5;
      let index=0;
      for(let s=-1;s<=1;s+=2)for(let j=0;j<rows;j++){
        const i=Math.max(0,j-4),q=path[Math.min(i,this.count-1)],t=q.t;
        const bow=on?Math.max(0,1-j*.25):0,along=bow*o.bow;
        const age=i>=this.count?1:Math.max(t/(pass?.68*o.life/2.15:o.life),i/N);
        const force=q.k*(o.base+o.turn*Math.max(0,-s*q.l)+q.hit*1.48);
        const spread=(o.w+q.k*(t*o.grow+.36*Math.sin(bow*3.14))+.65*q.hit)*(1-.96*bow*bow);
        const lip=force*(.17+.94*Math.sin(Math.min(1,t*1.65+.09)*Math.PI)+bow*.32)*(1-bow*bow)*o.tall*this.push*(o.rise?rise(o.rise[0],o.rise[1],path[0].u-q.u):1);
        const x=q.x+along*q.sz,z=q.z-along*q.sx;
        const base=bow?height(x,z):q.y;
        const surface=base+swell(x+q.sx*s*spread,z+q.sz*s*spread,U.uT.value,q.wet);
        for(let k=0;k<n;k++){
          const v=k/(n-1);
          const offset=s*(spread+(pass?v*.61*lip:(v-.66)*(.45+t*1.37)*o.big*(1-bow)));
          const h=pass?lip*v*(1.26-.31*v):.065*o.big*Math.sin(Math.PI*v)*(1-age);
          P.setXYZ(index,x+q.sx*offset-org.x,surface+q.grade*offset+.048+h-org.y,z+q.sz*offset-org.z);
          Q.setXYZ(index++,q.u+along+s*5,v,age);
        }
      }
      P.needsUpdate=Q.needsUpdate=true;
    }
  }
}
