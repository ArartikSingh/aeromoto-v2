// The last downhill. Course and event points are world coordinates.
// Only the meshes and Scroll's pose are relative to the floating origin.
import * as T from '../vendor/three.module.min.js';
import {patch} from './shared.js';
import {height,seaAt,roadAt,towerAt,jumpsNear,grown,cityMask,wildHere,houseAt,HOUSE,forestAt,sandAt} from './terrain.js';
import {Scroll} from './scroll.js';
import {Pings} from './camp.js';

const V=()=>new T.Vector3(), clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t, smooth=t=>t*t*(3-2*t);
const WIDTH=34, END=46;

export function clear(x,z,w){
  if(wildHere(x,z,w+14))return false;
  for(let i=-2;i<=2;i++){
    const a=x+w*i*.5;
    if(seaAt(a,z)>.01||(grown(a,z)>.5&&cityMask(a,z)>.04)||towerAt(a,z)||roadAt(a,z)>.05)return false;
  }
  for(let i=Math.floor((x-w-11)/HOUSE);i<=Math.floor((x+w+11)/HOUSE);i++){
    for(let j=Math.floor((z-11)/HOUSE);j<=Math.floor((z+11)/HOUSE);j++){
      const h=houseAt(i,j);
      if(h&&Math.abs(h.z-z)<11)return false;
    }
  }
  return true;
}

function course(p,seed,N=9){
  const path=[{x:p.x,y:p.y,z:p.z,d:0}], phase=(seed|0)*.0317;
  for(let i=1;i<=N;i++){
    const last=path[i-1],w=i===N?END:WIDTH;
    const aim=last.x+92*Math.sin(phase+i*1.49),z0=last.z-500;
    let best=Infinity,gate=null;
    function tryGate(x,z,ramp=null){
      const dz=last.z-z,dx=x-last.x;
      if(dz<400||Math.hypot(dz,dx)>600)return;
      let cost=Math.abs(x-aim)+.55*Math.abs(dz-500)+.22*Math.abs(dx);
      if(ramp)cost-=220;
      if(cost>=best||!clear(x,z,w))return;
      const y=height(x,z),l=height(x-w,z),r=height(x+w,z);
      cost+=65*forestAt(x,z)+100*sandAt(x,z)+1.6*Math.abs(l-r);
      if(cost<best){best=cost;gate={x,y,z,l,r,w,ramp,d:p.z-z};}
    }
    if(i<N)for(const j of jumpsNear(aim,z0+91,368)){
      for(const gap of [clamp(42+j.H*2.4,58,148),40,122,184]){
        const x=j.x+j.s*gap,z=j.z-j.c*gap;
        if(Math.abs(j.s)<.48&&Math.abs(x-last.x)<192&&Math.abs(j.x-last.x)<185)tryGate(x,z,j);
      }
    }
    for(let a=0;a<=12;a++){
      for(const dz of [0,44,-44,89,-89])tryGate(aim+(a%2?1:-1)*Math.ceil(a/2)*34,z0+dz);
      if(gate&&best<50)break;
    }
    // A long lake or city can occupy the whole normal search fan.
    if(!gate)for(let j=0;j<48&&!gate;j++){
      for(const sign of [-1,1])for(const dz of [430,505,575])tryGate(last.x+sign*j*10,last.z-dz);
    }
    if(!gate){
      for(let ring=1;!gate&&ring<=80;ring++)for(const s of [-1,1]){
        const x=last.x+ring*24*s,z=z0;
        if(clear(x,z,w))gate={x,z,y:height(x,z),l:height(x-w,z),r:height(x+w,z),d:p.z-z,w};
      }
    }
    // Outside the green world whole bands of terrain can be ocean.
    // Skip the wet band rather than planting a finish in the sea.
    for(let n=1;!gate&&n<160;n++)for(const off of [0,90,-90,190,-190,380,-380]){
      const x=last.x+off,z=z0-n*60;
      if(clear(x,z,w)){gate={x,z,y:height(x,z),l:height(x-w,z),r:height(x+w,z),d:p.z-z,w};break;}
    }
    if(!gate)return null;
    path.push(gate);
  }
  // Back the turn up several gates if the coast forced a sharp detour.
  for(let pass=0;pass<3;pass++)for(let i=N-1;i>0;i--){
    const a=path[i-1],b=path[i],c=path[i+1];
    if(Math.abs(c.x-b.x)<190&&Math.hypot(c.x-b.x,c.z-b.z)<=600)continue;
    const center=(c.x+a.x)*.5;
    if(a.z-c.z>1150)continue;
    search:for(let n=0;n<=24;n++){
      for(let v=0;v<15;v++){
        const z=(a.z+c.z)*.5+(v%2?1:-1)*Math.ceil(v/2)*16;
        const x=center+(n%2?1:-1)*Math.ceil(n/2)*19;
        if(Math.hypot(c.x-x,c.z-z)>600||a.z-z<400||z-c.z<400||a.z-z>570||!clear(x,z,WIDTH))continue;
        path[i]={x,z,w:WIDTH,d:p.z-z,y:height(x,z),l:height(x-WIDTH,z),r:height(x+WIDTH,z)};
        break search;
      }
    }
  }
  return path;
}

// Both banners share one batch. A jagged hem, a broken seal and double
// chevrons stay legible even when the flag is only a few pixels tall.
function standards(){
  const g=new T.PlaneGeometry(1,1,10,12).translate(0,.5,0);
  const mat=patch(new T.MeshBasicMaterial({side:T.DoubleSide}),{
    key:'scrollFlags',ink:true,vhead:'varying vec2 vFlag;',fhead:'varying vec2 vFlag;',
    begin:`vec3 transformed=position; vFlag=uv;
      transformed.z+=.17*position.x*sin(uT*3.6+uv.x*4.+uv.y*8.+instanceMatrix[3].x);`,
    color:`vec2 p=vec2(abs(vFlag.x-.5),vFlag.y);
      float hem=.29+.16*p.x+.058*abs(fract(p.x*5.)-.5);
      vec3 c=vec3(.043,.012,.06);
      if(p.x<.047)c=vec3(1.6,.74,.17);
      if(p.y>.93||p.y<hem){if(p.x>.074)discard;}
      else{
        float edge=min(.5-p.x,min(p.y-hem,.93-p.y));
        if(edge>.012)c=edge<.025?vec3(1.72,.52,.08):vec3(.86,.009,.049);
        vec2 q=vec2(p.x,(p.y-.742)*3.);
        if(abs(length(q)-.272)<.067&&q.x>.05)c=vec3(2.,1.4,.54);
        float chevron=p.y-.21*p.x;
        if(min(abs(chevron-.415),abs(chevron-.49))<.027&&p.x<.38)c=vec3(1.7,1.45,.89);
      }
      diffuseColor.rgb=c;`
  });
  const mesh=new T.InstancedMesh(g,mat,24);
  mesh.frustumCulled=false;return mesh;
}

// Independent triangular shards, with barycentric fracture lines. Keep a
// clear, translucent centre until the rider punches out the screen.
function phone(burst){
  const g=new T.PlaneGeometry(112,78,12,9).toNonIndexed();
  const a=g.attributes.position,centres=[],edges=[];
  for(let i=0;i<a.count;i+=3){
    const x=(a.getX(i)+a.getX(i+1)+a.getX(i+2))/3;
    const y=(a.getY(i)+a.getY(i+1)+a.getY(i+2))/3;
    for(let j=0;j<3;j++){centres.push(x,y);edges.push(+(j===0),+(j===1),+(j===2));}
  }
  g.setAttribute('hub',new T.Float32BufferAttribute(centres,2));
  g.setAttribute('edge3',new T.Float32BufferAttribute(edges,3));
  const mat=patch(new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide}),{
    key:'lastScreen',uniforms:{burst},
    vhead:'attribute vec2 hub; attribute vec3 edge3; varying vec3 bary; varying vec2 screenUV;uniform float burst;',
    begin:`vec3 transformed=position;bary=edge3;screenUV=uv;
      float h=fract(sin(dot(hub,vec2(4.3,11.7)))*4482.);
      float t=burst*(.6+h);
      transformed.xy+=t*(hub+vec2(0.,43.))-vec2(0.,70.*burst*burst);
      transformed.z-=t*(28.+51.*h)+t*(position.x-hub.x)*3.;
      transformed.xy-=min(1.,burst*.6)*(position.xy-hub);`,
    fhead:'varying vec3 bary;varying vec2 screenUV;uniform float burst;',
    color:`vec2 q=abs(screenUV-.5)*vec2(1.44,1.);
      float d=length(max(q-vec2(.625,.405),0.))-.092;
      if(d>0.)discard;
      vec4 c=vec4(.15,.026,.24,.34);
      if(d>-.048)c=vec4(.036,.009,.061,1.);
      if(abs(d+.053)<.007||abs(d+.009)<.007)c=vec4(2.,.066,.019,1.);
      if(q.x<.12&&screenUV.y>.966)c=vec4(1.,.58,.28,1.);
      if(screenUV.y>.71&&screenUV.y<.84&&q.x<.61){
        float check=mod(floor(screenUV.x*33.)+floor(screenUV.y*23.),2.);
        c=vec4(mix(vec3(.08,.012,.09),vec3(2.,1.81,1.2),check),1.);
      }
      float seam=min(bary.x,min(bary.y,bary.z));
      vec2 hit=screenUV-vec2(.5,.16);
      float ray=atan(hit.y,hit.x+.00001);
      float crack=abs(sin(ray*6.+.31*sin(length(hit)*64.)+.24*sin(ray*11.)));
      if(d<-.05&&crack*length(hit)<.009)c=vec4(1.6,.93,.72,.94);
      if(d<-.05&&seam<.011&&burst>0.)c=vec4(1.,.63,.46,.79);
      c.a*=1.-smoothstep(.46,1.23,burst);diffuseColor=c;`
  });
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;return mesh;
}

export class Race{
  constructor(near){
    this.root=new T.Group();near.add(this.root);
    this.burst={value:0};this.matrix=new T.Matrix4();
    this.pose={p:V(),t:0,yaw:0,speed:0,mood:'taunt'};
    this.king=V();this.prev=V();this.hit=V();this.pool=[];this.items=[];
    this.events=[];this.stop();
  }
  *parts(){
    if(this.ready)return;
    this.scroll=new Scroll(this.root);yield;
    this.badges=new Pings(this.root);yield;
    this.flags=standards();this.root.add(this.flags);yield;
    this.screen=phone(this.burst);this.root.add(this.screen);yield;
    for(let i=0;i<30;i++)this.pool.push({x:0,y:0,z:0,spin:0,n:1,fly:0});
    this.ready=true;
  }
  stop(){
    this.root.visible=false;this.scroll?.hide();this.active=false;
    this.events.length=this.items.length=0;this.next=null;
    this.k=this.lead=this.left=0;this.state='count';
  }
  start(bike,seed){
    if(!this.ready)for(const _ of this.parts()){}
    this.stop();
    const p=bike.p;
    // Try a different bend phase if a water crossing still forces a long leg.
    let path=null,best=Infinity;
    for(let trial=0;trial<6;trial++){
      const route=course(p,(seed|0)+trial*53);
      if(!route)continue;
      let cost=0;
      for(let i=1;i<route.length;i++){
        const a=route[i-1],b=route[i];
        cost+=Math.max(0,Math.hypot(a.x-b.x,a.z-b.z)-600);
      }
      if(cost<best){path=route;best=cost;}
      if(!cost)break;
    }
    this.path=path;
    if(!path)return false;
    this.startZ=p.z;this.end=path[path.length-1];this.left=this.end.d;
    this.index=1;this.next=path[1];this.prev.copy(p);
    this.side=(seed&1)?1:-1;this.king.set(p.x+7*this.side,0,p.z);
    this.king.y=height(this.king.x,p.z);
    this.active=true;this.root.visible=true;this.badges.mesh.count=0;
    this.screen.visible=true;this.burst.value=0;this.clock=0;this.count=4;this.cleared=false;
    this.progress=this.speed=this.taunt=this.hurt=this.penalty=this.jumped=0;
    this.pass=0;this.cool=1.2;this.pattern=0;this.offset=7*this.side;this.drift=this.wing=this.room=0;
    this.pose.yaw=0;this.pose.mood='taunt';this.pose.speed=0;
    return true;
  }
  emit(t,p,n){
    const e={t,p:new T.Vector3(p.x,p.y,p.z)};
    if(n!==undefined)e.n=n;
    this.events.push(e);return e;
  }
  draw(dt,org){
    const m=this.matrix,g=this.flags,f=this.end;
    let n=0;
    for(let i=Math.max(1,this.index-1);i<this.path.length;i++){
      const a=this.path[i];
      if(a.d>this.k*f.d+1450)break;
      const size=a===f?1.53:1;
      for(let j=-1;j<=1;j+=2){
        m.makeScale(16*size,48*size,16*size);
        m.setPosition(a.x+j*a.w-org.x,(j<0?a.l:a.r)-org.y-1,a.z-org.z);
        g.setMatrixAt(n++,m);
      }
    }
    g.count=n;g.instanceMatrix.needsUpdate=true;
    this.screen.visible=this.left<1500&&this.burst.value<1.24;
    this.screen.position.set(f.x-org.x,f.y+30-org.y,f.z-org.z);
    const s=this.pose;s.t=this.clock;s.p.copy(this.king).sub(org);if(this.state!=='race')s.speed=0;
    s.mood=this.state==='won'?'beaten':this.hurt>0?'hurt':
      this.state==='count'||this.state==='lost'||this.taunt>0?'taunt':'ride';
    this.scroll.update(dt,s);this.badges.update(dt,org,this.items);
  }
  // Smooth interpolation through the gate centres, steering onto the ramp
  // before the lip instead of cutting diagonally across its face.
  line(d){
    let i=1;
    while(i<this.path.length-1&&d>this.path[i].d)i++;
    const a=this.path[i-1],b=this.path[i],j=b.ramp;
    let x=mix(a.x,b.x,smooth(clamp((d-a.d)/(b.d-a.d),0,1)));
    if(j){
      const u=d-(this.startZ-j.z);
      const approach=smooth(clamp((u+230)/167,0,1));
      x=mix(x,j.x+u*j.s/j.c,approach);
    }
    return x;
  }
  // The same line with its corners at gates and ramps rounded off.
  way(d){return (this.line(d-18)+2*this.line(d-9)+2*this.line(d)+2*this.line(d+9)+this.line(d+18))/8;}
  rival(dt,bike,d){
    const p=bike.p,prior=this.progress,gap=prior-d;
    this.taunt-=dt;this.hurt-=dt;
    const open=this.left<=800;
    let target=76+4*Math.sin(Math.PI*this.k);
    if(!open)target+=clamp(-gap*.18,-38,41);
    else target=94;
    if(this.hurt>0)target*=.62;
    if(!open&&this.penalty>0){target+=14;this.penalty-=dt;}
    if(bike.crashed)target=0;
    this.speed=mix(this.speed,target,1-Math.exp(-dt*(bike.crashed?6:3.4)));
    let step=this.speed*dt;
    if(!open){
      step=Math.min(step,Math.max(0,60-gap));
      if(!bike.crashed)step=Math.max(step,-90-gap);
    }
    this.progress+=step;
    if(dt>0)this.pose.speed=step/dt;
    const z=this.startZ-this.progress,center=this.way(this.progress);
    let offset=this.side*7;
    if(Math.abs(z-p.z)<32){
      const dx=p.x-center;
      if(Math.abs(z-p.z)>10&&Math.abs(offset-dx)<5)this.side=dx>0?-1:1;
      offset=7*this.side;
    }
    // He changes sides like somebody who steers: speeding up, then slowing down again.
    this.drift+=((offset-this.offset)*14-this.drift*7.5)*dt;this.offset+=this.drift*dt;
    let x=center+this.offset;
    // Next to you he keeps a bike's width away. That grows while he draws near, so he never jumps aside.
    const beside=1-smooth(clamp((Math.abs(z-p.z)-5)/13,0,1)),dx=x-p.x;
    const right=beside>0?(this.wing||=dx>=0?1:-1):(this.wing=0);
    const room=right&&dx*right<4?(4-dx*right)*right*beside:0;
    this.room=mix(this.room,room,1-Math.exp(-dt*9));x+=this.room;
    if(step>.001)this.pose.yaw=mix(this.pose.yaw,Math.atan2(this.king.x-x,step),1-Math.exp(-dt*8));
    let y=height(x,z);
    for(let i=1;i<this.path.length;i++){
      const j=this.path[i].ramp;if(!j)continue;
      const lip=this.startZ-j.z;
      if(prior<lip&&this.progress>=lip&&i>this.jumped){
        this.jumped=i;this.launch=lip;this.takeoff=height(j.x+this.offset,j.z);
        this.span=clamp(65+j.H*4,85,228);
        this.touch=height(this.line(lip+this.span)+this.offset,j.z-this.span);
        this.rise=8+j.H*.87;this.hit.set(x,this.takeoff,j.z);this.emit('jump',this.hit);
      }
    }
    if(this.jumped){
      const t=(this.progress-this.launch)/this.span;
      if(t>=0&&t<1)y=Math.max(y,mix(this.takeoff,this.touch,t)+4*this.rise*t*(1-t));
    }
    this.king.set(x,y,z);this.lead=d-this.progress;
    const who=this.lead>2?1:this.lead< -2?-1:0;
    if(who&&who!==this.pass){
      this.pass=who;this.emit('pass',who>0?p:this.king).who=who>0?'you':'king';
      if(who<0)this.taunt=.97;
    }
  }
  drop(){
    const pattern=this.pattern++%3,number=this.k<.22?1:this.k<.48?9:this.k<.74?47:999;
    const gap=this.pattern%2?3:-3;
    for(let j=-9;j<=9&&this.items.length<30;j++){
      if(pattern===0&&Math.abs(j-gap)<2)continue;
      if(pattern===1&&Math.abs(j)>7)continue;
      const d=this.progress-3-(pattern===1?Math.abs((j+8)%8-4)*4:0);
      const a=this.pool[this.items.length];
      a.x=this.line(d)+j*2.04;a.z=this.startZ-d;a.y=height(a.x,a.z)+1.04;
      a.n=number;a.spin=j*.32;a.fly=0;this.items.push(a);
    }
    this.struck=false;
    this.emit('throw',this.king);this.cool=3.55-.89*this.k;
  }
  weapons(dt,bike){
    const p=bike.p,a=this.prev,list=this.items;
    this.cool-=dt;
    if(!bike.crashed&&this.lead< -36&&this.cool<=0&&list.length===0&&this.left>90)this.drop();

    for(let i=list.length-1;i>=0;i--){
      const q=list[i];q.spin+=dt*(q.fly?15:2.65);
      let remove=false;
      if(q.fly){
        q.fly-=dt;
        const k=Math.min(1,dt/(q.fly+dt));
        q.x=mix(q.x,this.king.x,k);q.z=mix(q.z,this.king.z,k);
        q.y=mix(q.y,this.king.y+2,k)+dt*13;
        if(q.fly<=0){this.hurt=1;remove=true;}
      }else{
        const t=clamp((q.z-a.z)/(p.z-a.z||.00001),0,1);
        const dx=q.x-mix(a.x,p.x,t),dz=q.z-mix(a.z,p.z,t);
        if(!bike.crashed&&dx*dx+dz*dz<2.15&&Math.abs(q.y-mix(a.y,p.y,t))<1.74){
          if(!this.struck){
            this.emit(bike.boosting?'smash':'ping',q,q.n);this.struck=true;
            if(bike.boosting&&this.king.distanceTo(p)<60)q.fly=.34;
          }
          remove=!q.fly;
        }else if(q.z>p.z+16)remove=true;
      }
      if(remove){
        const last=list.pop();
        if(i<list.length){list[i]=last;this.pool[i]=last;this.pool[list.length]=q;}
      }
    }
  }
  update(dt,org,cam,bike){
    const events=this.events;events.length=0;
    if(!this.active)return events;
    const p=bike.p;
    this.clock+=dt;
    if(this.state==='count'){
      const n=Math.max(0,3-Math.floor(this.clock+1e-7));
      while(this.count>n)this.emit('count',p,--this.count);
      if(n){this.prev.copy(p);this.draw(dt,org);return events;}
      this.state='race';dt=Math.max(0,this.clock-3);
    }
    if(this.state==='race'){
      const d=this.startZ-p.z,D=this.end.d,old=this.startZ-this.prev.z;
      this.k=clamp(d/D,0,1);this.left=Math.max(0,D-d);
      const before=this.progress;
      this.rival(dt,bike,d);
      this.weapons(dt,bike);
      while(this.next&&d>=this.next.d){
        const a=this.next,t=clamp((a.d-old)/(d-old||1),0,1);
        const ok=Math.abs(mix(this.prev.x,p.x,t)-a.x)<=a.w;
        if(a===this.end)this.cleared=ok;
        this.emit(ok?'gate':'missed',a,this.index);
        if(!ok)this.penalty=1.5;
        this.next=this.path[++this.index]||null;
      }
      if(d>=D||this.progress>=D){
        const playerTime=d<D?Infinity:dt*clamp((D-old)/(d-old||1),0,1);
        const kingTime=this.progress<D?dt+(D-this.progress)/Math.max(1,this.speed):
          dt*clamp((D-before)/(this.progress-before||1),0,1);
        const won=playerTime<kingTime&&this.cleared;
        this.state=won?'won':'lost';this.speed=0;
        this.emit('finish',d>=D?p:this.king).won=won;
      }
      this.prev.copy(p);
    }
    if(this.state==='won'||this.state==='lost'){
      this.burst.value+=dt;
      this.items.length=0;
    }
    this.draw(dt,org);return events;
  }
}
