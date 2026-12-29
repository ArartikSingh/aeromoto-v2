// One stream for the tread marks, thrown soil and soft dust. Each wheel
// keeps its own contact history. All cached positions are in world space.
import * as T from '../vendor/three.module.min.js';
import { LITE, keepAlpha, U } from './shared.js';

const v=()=>new T.Vector3(),sat=x=>Math.min(1,Math.max(0,x));
const marks=128,bits=LITE?300:460;
const palette={
  // track, broken earth, dust, dust fraction
  grass:[0x43351c,0x6b4c2c,0xd8c79c,.40],
  dirt:[0x46301c,0x80583a,0xe0c096,.50],
  road:[0x262538,0xbab6ad,0xdad7cb,1],
  sand:[0x966039,0xebac63,0xffde9c,.76],
  snow:[0x6c90a9,0xd4eeff,0xf2fcff,.81]
};
for(const key in palette)for(let i=0;i<3;i++)palette[key][i]=new T.Color(palette[key][i]);
const blade=new T.Color(0x87b928);
const vertexShader=`
  attribute vec4 tint;
  attribute vec3 brush;
  uniform vec4 uSee;
  varying vec4 ink;
  varying vec2 uvInk;
  varying float puff;
  void main(){
    vec4 p=viewMatrix*vec4(position,1.);
    puff=brush.z;
    uvInk=brush.xy;
    // from far away the dust is drawn larger, so it can be seen. Not what passes close under the camera
    float grow=uSee.w*smoothstep(9.,30.,-p.z);
    p.xy+=brush.xy*max(0.,puff)*vec2(1.38+.9*grow,.81)*(1.+1.7*grow);
    ink=tint;
    ink.a*=mix(smoothstep(.65,2.65,-p.z),puff>0.?.66*smoothstep(5.,22.,-p.z):smoothstep(2.,7.,-p.z),uSee.w);
    gl_Position=projectionMatrix*p;
  }`;
const fragmentShader=`
  uniform float uNight;
  varying vec4 ink;
  varying vec2 uvInk;
  varying float puff;
  void main(){
    vec2 q=uvInk;
    float a=ink.a;
    vec3 c=ink.rgb;
    if(puff>0.){
      // Two unequal lobes with a clipped base and a narrow sunlit top.
      float r=min(length((q+vec2(.26,.08))*vec2(1.,.89))-.59,
                  length(q-vec2(.28,.17))-.49);
      a*=1.-smoothstep(-.16,.115,r);
      c*=mix(.76,1.29,smoothstep(.14,.24,q.y));
    }else if(puff<0.){
      float edge=abs(q.x);
      a*=1.-smoothstep(.47,1.,edge);
      a*=.71+.29*smoothstep(.21,.4,abs(fract(q.y+.28*edge)-.5));
    }
    if(a<.006)discard;
    gl_FragColor=vec4(c*(1.-.64*uNight),a);
  }`;
export class TyreDirt {
  constructor(scene){
    this.wheels=Array.from({length:4},()=>({
      path:Array.from({length:marks},()=>({p:v(),side:v(),time:0,line:0,run:0})),
      last:v(),head:0,count:0,line:0,rolling:false,rate:0,air:0
    }));
    this.bits=Array.from({length:bits},()=>({p:v(),n:v(),side:v(),dir:v(),age:2,life:0}));
    this.axis=v();this.side=v();this.at=v();this.tip=v();this.offset=v();this.cross=v();
    this.seed=2751;this.next=0;this.time=0;
    const g=new T.BufferGeometry(),capacity=4*marks*2+bits*4;
    const attr=(name,size)=>{
      const a=new T.BufferAttribute(new Float32Array(capacity*size),size).setUsage(T.DynamicDrawUsage);
      g.setAttribute(name,a);return a;
    };
    this.p=attr('position',3);this.c=attr('tint',4);this.q=attr('brush',3);
    this.index=new T.BufferAttribute(new Uint16Array(4*marks*6+bits*12),1).setUsage(T.DynamicDrawUsage);
    g.setIndex(this.index);g.setDrawRange(0,0);
    const m=this.m=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{uNight:U.uNight,uSee:U.uSee},vertexShader,fragmentShader,side:T.DoubleSide,
      ...keepAlpha,forceSinglePass:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    }));
    m.visible=false;m.frustumCulled=false;m.renderOrder=6;scene.add(m);
  }
  clear(){
    for(let i=0;i<4;i++){
      const w=this.wheels[i];w.rolling=false;w.count=w.head=w.rate=w.air=0;
    }
    for(let i=0;i<bits;i++)this.bits[i].life=0;
    this.m.visible=false;this.m.geometry.setDrawRange(0,0);
  }
  random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  vertex(p,c,light,alpha,u=0,v=0,size=0){
    const i=this.vertices++;
    this.p.setXYZ(i,p.x,p.y,p.z);
    this.c.setXYZW(i,c.r*light,c.g*light,c.b*light,alpha);
    this.q.setXYZ(i,u,v,size);
  }
  tri(a,b,c){
    const arr=this.index.array;
    arr[this.indices++]=a;arr[this.indices++]=b;arr[this.indices++]=c;
  }
  throwBit(w,e,kind,pal,strength,fraction){
    const b=this.bits[this.next++%bits],soft=kind==='sand'||kind==='snow';
    b.p.lerpVectors(w.last,e.p,fraction);b.n.copy(e.n);b.dir.copy(this.axis);b.side.copy(this.side);
    b.age=0;b.puff=this.random()<pal[3];b.grass=!b.puff&&kind==='grass'&&this.random()<.35;
    b.color=b.puff?pal[2]:b.grass?blade:pal[1];
    b.size=(.56+.6*this.random())*(b.puff?(kind==='road'?.13:soft?.27:.21):b.grass?.095:.078)*(.8+.6*strength);
    b.alpha=b.puff?(kind==='road'?.26:soft?.56:.44):.96;
    b.carry=this.speed*(b.puff?.62:.80);      // thrown up by a wheel that is moving on: it flies along for a moment, then the air stops it
    b.phase=this.random()*6.28;
    b.speed=1.7+this.random()*3.5+strength*1.6;
    b.lateral=(2*this.random()-1)*(soft?2.35:1.25)*(.55+1.5*strength);
    b.up=(.9+this.random()*(1.5+2.3*strength)+strength*1.7)*(kind==='road'?.45:1);
    b.life=b.puff?.36+this.random()*(.30+.35*strength):b.up/10+.17;
  }
  contact(w,e,vel,dt){
    if(!e||!e.on){w.rolling=false;w.air+=dt;w.rate=0;return;}
    const kind=e.kind,pal=palette[kind]||palette.dirt;
    const speed=this.axis.copy(vel).addScaledVector(e.n,-e.n.dot(vel)).length();
    const impact=sat(w.air*4)*sat(.56+Math.abs(vel.y)*.06);
    w.air=0;
    if(speed<.7&&!impact){w.rolling=false;return;}
    if(speed<.01)this.axis.set(0,0,-1);
    this.axis.normalize();this.side.crossVectors(this.axis,e.n).normalize();
    this.speed=speed;
    const strength=sat(.12+.18*sat(speed/50)+.56*e.slip+.33*e.push+impact);
    const disconnected=!w.rolling||w.last.distanceToSquared(e.p)>Math.max(25,speed*speed*dt*dt*6);
    if(disconnected){w.last.copy(e.p);w.line++;w.rolling=true;}
    // Keep a moving endpoint, committing at most sixty samples per second.
    const previous=w.path[(w.head+marks-1)%marks];
    const save=disconnected||w.count<2||this.time-w.path[(w.head+marks-2)%marks].time>=1/60;
    const mark=save?w.path[w.head]:previous;
    if(save){w.head=(w.head+1)%marks;w.count=Math.min(marks,w.count+1);}
    mark.run=disconnected?0:(previous.run+w.last.distanceTo(e.p)*3.9)%4096;
    mark.p.copy(e.p).addScaledVector(e.n,.021);
    mark.side.copy(this.side).multiplyScalar((kind==='road'?.048:.068)*(.82+.44*strength));
    mark.time=this.time;mark.line=w.line;mark.color=pal[0];mark.opacity=.19+.32*strength;
    w.rate+=dt*(e.front?.4:1)*Math.min(LITE?170:230,10+speed*1.7+strength*120)*(kind==='road'?.48:1)+impact*5;
    const n=Math.min(14,Math.floor(w.rate));w.rate%=1;
    for(let i=0;i<n;i++)this.throwBit(w,e,kind,pal,strength,1-(i+this.random())/n);
    w.last.copy(e.p);
  }
  track(w,org){
    let last=-1;
    for(let i=0;i<w.count;i++){
      const m=w.path[(w.head+marks-1-i)%marks],age=this.time-m.time;
      if(age>=2){w.count=i;break;}
      const a=m.opacity*(1-age*.5),j=this.vertices;
      this.at.subVectors(m.p,org).sub(m.side);
      this.vertex(this.at,m.color,1,a,-1,m.run,-1);
      this.at.addScaledVector(m.side,2);
      this.vertex(this.at,m.color,1,a,1,m.run,-1);
      if(m.line===last){this.tri(j-2,j-1,j);this.tri(j,j-1,j+1);}
      last=m.line;
    }
  }
  drawBit(b,org){
    const t=b.age,k=t/b.life,i=this.vertices,alpha=b.alpha*sat((1-k)*3.4);
    const fly=b.puff?t:Math.min(t,b.up/10);
    const lift=b.puff?.018+b.up*t*(1-k*.72):Math.max(0,b.up*fly-10*fly*fly);
    const p=this.at.subVectors(b.p,org).addScaledVector(b.dir,b.carry*(1-Math.exp(-4.2*fly))/4.2-b.speed*fly*(1-.48*fly))
      .addScaledVector(b.side,b.lateral*fly).addScaledVector(b.n,.014+lift);
    if(b.puff){
      const r=b.size*(.40+1.9*k);
      this.vertex(p,b.color,1,alpha,-1,-1,r);this.vertex(p,b.color,1,alpha,1,-1,r);
      this.vertex(p,b.color,1,alpha,-1,1,r);this.vertex(p,b.color,1,alpha,1,1,r);
      this.tri(i,i+1,i+2);this.tri(i+2,i+1,i+3);return;
    }
    const spin=b.phase+fly*17,size=b.size,flat=sat(lift*15);
    const x=this.offset.copy(b.side).multiplyScalar(size*(b.grass?.28:1));
    const y=this.cross.copy(b.dir).multiplyScalar(Math.cos(spin)*flat+1-flat)
      .addScaledVector(b.n,flat*Math.sin(spin)).multiplyScalar(size);
    const q=this.tip;
    this.vertex(q.copy(p).sub(x),b.color,.65,alpha);
    this.vertex(q.copy(p).add(x),b.color,.91,alpha);
    this.vertex(q.copy(p).addScaledVector(y,b.grass?2.8:1.2),b.color,1.36,alpha);
    this.tri(i,i+1,i+2);
    if(!b.grass){
      this.vertex(q.copy(p).addScaledVector(y,-.78).addScaledVector(b.n,size*.92),b.color,.46,alpha);
      this.tri(i,i+1,i+3);this.tri(i,i+2,i+3);this.tri(i+1,i+2,i+3);
    }
  }
  step(dt,wheels,vel,org,cam){
    this.time+=dt;this.vertices=this.indices=0;
    for(let i=0;i<bits;i++)this.bits[i].age+=dt;
    for(let i=0;i<4;i++){
      const w=this.wheels[i];
      this.contact(w,wheels[i],vel,dt);
      this.track(w,org);
    }
    for(let i=0;i<bits;i++){
      const b=this.bits[i];
      if(b.age<b.life)this.drawBit(b,org);
    }
    this.m.visible=this.indices>0;
    this.m.geometry.setDrawRange(0,this.indices);
    if(this.indices)this.p.needsUpdate=this.c.needsUpdate=this.q.needsUpdate=this.index.needsUpdate=true;
  }
}
