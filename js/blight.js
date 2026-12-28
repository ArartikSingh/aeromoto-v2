// Beyond the last house. Collision and drawing consume the same seeded list.
import * as T from '../vendor/three.module.min.js';
import {height,restful} from './terrain.js';
import {WILD,outWild} from './wildmap.js';
import {keepAlpha,LITE,U} from './shared.js';
import {landscape} from './places.js';
const {Faces,material,village,limb,strand}=landscape;
const tau=Math.PI*2,S=Math.sin,C=Math.cos;
const work=new WeakMap();
function roads(plan){
  const rays=[];
  const add=a=>rays.push([S(a),C(a)]);
  for(const street of plan.streets)for(const p of [street.pts[0],street.pts.at(-1)]){
    if(Math.hypot(...p)>plan.R*.72)add(Math.atan2(...p));
  }
  // Even where only two roads reach the boundary, reserve six approaches.
  for(let i=0;i<6;i++){
    const a=tau*i/6;
    if(!rays.some(([x,z])=>x*S(a)+z*C(a)>.98))add(a);
  }
  return rays;
}
function* layout(c){
  const plan=WILD[c.k],items=[];
  if(!plan.sick)return c.blightPlan=items;
  let seed=(c.seed*2147483647|0)^plan.seed;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const lo=c.R+4,hi=plan.sick,rays=roads(plan),grid=new Set();
  function place(t,u,v,r,h,a=0,extra=null){
    const R=Math.hypot(u,v);
    if(R<lo+r||R>hi-r)return false;
    for(let i=0;i<rays.length;i++){
      const ray=rays[i];
      if(ray[0]*u+ray[1]*v>0&&Math.abs(ray[0]*v-ray[1]*u)<7.5+r)return false;
    }
    const x=Math.floor(u/5),z=Math.floor(v/5),reach=Math.ceil((r+1)/5);
    for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++)if(grid.has((x+i)*1024+z+j))return false;
    const p=outWild(c,u,v),Y=height(p.x,p.z);
    if(!Number.isFinite(Y)||Math.hypot(height(p.x+1,p.z)-Y,height(p.x,p.z+1)-Y)>.5)return false;
    for(let i=1-reach;i<reach;i++)for(let j=1-reach;j<reach;j++)grid.add((x+i)*1024+z+j);
    items.push({t,u,v,a,s:rand(),r,h,brk:0,y:Y-c.y,...extra});
    return true;
  }
  const sample=()=>{const a=rand()*tau,d=lo+22+rand()*(hi-lo-44);return [d*S(a),d*C(a),a];};
  const groves=[];
  for(let i=0;i<24;i++)groves.push(sample());
  for(let i=0,n=0;i<52&&n<4;i++){
    const [u,v,a]=sample();
    if(place('farm',u,v,11,6.6,a,{w:11,d:16})){
      n++;
      place('cart',u+17*C(a),v-17*S(a),1.9,1.7,a+.54,{w:2,d:3.6});
      place('well',u+21*S(a),v+21*C(a),1.8,4,a);
      place('field',u-31*C(a),v+31*S(a),14,1.7,a,{w:20,d:18,soft:1});
    }
    yield;
  }
  for(let i=0;i<rays.length;i++){
    const [x,z]=rays[i],a=Math.atan2(x,z);
    for(let j=0;j<6;j++){
      const d=lo+28+j*46,b=(j%2?-1:1)*(11+rand()*4);
      const t=['sign','fence','shrine','fence','wagon','stone'][j];
      place(t,x*d+z*b,z*d-x*b,j===1||j===3?3.4:1.4,2.6,a);
    }
    yield;
  }
  for(let i=0;i<28;i++){
    const [u,v,a]=sample();
    place(i%3?'ring':'stone',u,v,i%3?3:.97,2+rand()*4,a,{soft:i%3?1:0});
    if(i%4===0)yield;
  }
  const count=195+Math.floor(rand()*51);
  for(let i=0,n=0;i<2300&&n<count;i++){
    const [x,z]=groves[i%groves.length],a=rand()*tau,d=rand()*(i>600?152:57);
    if(place('deadtree',x+S(a)*d,z+C(a)*d,.3+.4*rand(),9+rand()*5,rand()*tau))n++;
    if(i%6===0)yield;
  }
  return c.blightPlan=items;
}
function job(c){
  let task=work.get(c);
  if(!task){task=layout(c);work.set(c,task);}
  return task;
}
export class Blight{
  static plan(c){
    if(!c.blightPlan){
      const task=job(c);
      while(!task.next().done){}
    }
    return c.blightPlan;
  }
  constructor(near){
    this.near=near;this.sites=new Map();
  }
  update(dt,org,cam,list){
    const end=performance.now()+2.6;
    for(const site of this.sites.values())site.group.visible=false;
    for(let i=0;i<list.length&&i<3;i++){
      const {c,d,sick,wave}=list[i],plan=WILD[c.k];
      if(!plan.sick||d>9000)continue;
      if(!c.blightPlan){
        if(!restful(c,plan.sick)){work.delete(c);continue;}
        const task=job(c);
        while(performance.now()<end&&!task.next().done){}
        if(!c.blightPlan)continue;
      }
      let site=this.sites.get(c);
      if(!site){
        site=new Grove(c);this.sites.set(c,site);this.near.add(site.group);
      }
      site.group.visible=true;
      site.group.position.set(c.x-org.x,c.y-org.y,c.z-org.z);
      site.group.rotation.y=c.yaw;
      site.step(end,d,sick,wave,dt,cam);
    }
    if(this.sites.size>4)for(const [c,site] of this.sites){
      if(!site.group.visible){site.dispose();this.sites.delete(c);if(this.sites.size<=4)break;}
    }
  }
}
const brown=0x65402b,grey=0x857869,linen=0xd3bd94,iron=0x34313b;
// A separate seed stream leaves the breakable props and solid trees intact.
// Scatter in loose drifts around the groves, with a low fringe at lane edges.
function* floorPlan(site){
  const {c,plan}=site,rays=roads(plan),under=[];
  let state=(c.seed*2147483647|0)^plan.seed^0x51b217;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  const kinds=['reeds','bush','fern','bramble','snag','reeds','fern','bush'];
  for(const tree of c.blightPlan){
    if(tree.t!=='deadtree')continue;
    const start=rnd()*tau;
    for(let j=0;j<(LITE?6:10);j++){
      const a=start+j*2.4,D=2.2+rnd()*(j<4?8:21),u=tree.u+D*S(a),v=tree.v+D*C(a);
      const R=Math.hypot(u,v);
      if(R<c.R+6||R>plan.sick-3||rays.some(([x,z])=>x*u+z*v>0&&Math.abs(x*v-z*u)<10))continue;
      const p=outWild(c,u,v),y=height(p.x,p.z);
      if(!Number.isFinite(y)||Math.hypot(height(p.x+1,p.z)-y,height(p.x,p.z+1)-y)>.52)continue;
      const s=rnd(),t=kinds[Math.floor(rnd()*8)];
      under.push({t,u,v,y:y-c.y,a,s,h:(t==='fern'?.83:1.42)+s*.87,r:1.32+rnd()*1.2,soft:1});
    }
    yield;
  }
  return under;
}
function litter(g,q){
  const {s,h,r}=q;
  if(q.t==='snag'){
    const elbow=[-.21,.35,.18];
    limb(g,[-r,-.35,0],elbow,.23,.17,brown,4);
    limb(g,elbow,[r,-.28,.75],.17,.09,brown,4);
    strand(g,elbow,[.57,1.03,-.23],.115,.021,brown,true);
    for(let j=0;j<4;j++){
      const x=.27*j-.4,H=.24+.21*S(j*4+s),z=.61+.13*C(j*7);
      if(g.near){
        g.cone(x,-.13,z,.056,.033,H+.13,linen,30,4);
        g.cone(x,H,z,.18,.014,.135,j%2?0xb14e27:0xbe8857,30,5);
      }
      g.card(x,H+.22,z,.28,.23,0x88a242,32);
    }
    return;
  }
  // Arched fronds, pairs of tapered leaflets and a heart of new growth.
  for(let j=0;j<(g.near?6:4);j++){
    const a=j*2.4+s,R=r*(.49+.39*S(j*7+s));
    const p=(f,b=0)=>[S(a)*R*f+b*C(a),h*(f*(2.24-1.73*f))-.14,C(a)*R*f-b*S(a)];
    strand(g,p(0),p(.57),.036,.022,brown);
    strand(g,p(.57),p(1),.022,.003,brown);
    for(let i=1;i<=(g.near?4:2);i++){
      const f=.23+i*.126;
      for(const k of [-1,1])g.face(p(f),p(f+.16,k*(1-f)*.58),p(f+.115),null,i%2?0xba924f:0x92764b,33);
    }
  }
  g.card(0,h*.62,0,.69,.65,0x699633,32);
  g.card(.14,h*.92,.17,.19,.27,0xf4bd82,26);
}
function detail(g,q){
  const {t,h,s}=q;
  if(t==='snag'||t==='fern')return litter(g,q);
  if(t==='deadtree'&&g.near){
    // Arch out from the trunk and break the ground again beyond the bole.
    for(let j=0;j<3;j++){
      const a=s*tau+2.4*j,R=2.6+1.7*S(j*4+s*11);
      const at=(r,y,b)=>[r*S(a)+b*C(a),y,r*C(a)-b*S(a)];
      const knee=at(R*.54,.31,.39);
      strand(g,at(.08,.74,0),knee,.29,.15,brown,true);
      strand(g,knee,at(R,-.49,0),.16,.037,brown,true);
      strand(g,knee,at(.73*R,-.32,.89),.078,.012,brown);
      g.card(...at(R*.49,.42,.31),.51,.36,0x639239,32);
    }
  }
  if(t==='deadtree'&&LITE&&g.near&&s>.14){
    g.near=false;village(g,q);g.near=true;return;
  }
  if(t==='deadtree'||t==='well'||t==='field'||t==='cart')return village(g,q);
  if(!g.lod&&t!=='farm'&&t!=='stone')return;
  if(t==='farm'){
    // Weatherboard shell with a slipped roof, missing planks and a loft.
    for(const k of [-1,1]){
      g.box(k*5.26,-1.7,0,.41,7.4,16,brown,3,.56);
      g.box(k*3.63,-1.7,-7.81,3.7,7.4,.42,brown,3,.56);
      const peak=[1.18,8.1,-8.6],eave=[k*6+.49,5.33,-8.6];
      g.face(eave,peak,[1.18,7.4,8.5],[k*6+.49,5.13,8.5],0x744838,29);
      if(!g.lod)continue;
      for(let j=0;j<11;j++)if(j!==3&&j!==7){
        const x=k*(2+j*.33);
        g.box(x,-1,7.94,.31,6.4-.36*S(j*6.6),.24,j%3?brown:grey,3,.53);
      }
      for(let j=-3;j<=3;j++){
        const z=j*2.31;
        g.box(k*5.28,-1,z,.61,6.6,.26,0x392a29,3,.55);
        strand(g,[k*5.86,5.37,z],[1.18,7.85-z*.04,z],.16,.16,brown,true);
      }
      g.box(0,4.65,k*7.9,11.38,.42,.46,brown,3);
    }
    g.box(0,4.9,0,10.7,.29,15.76,grey,3);
    return;
  }
  if(t==='stone'){
    g.box(0,-.69,0,1.45,h+.69,1.1,grey,1,.48);
    g.box(.48,h,0,1.13,.33,.94,0x948875);
    if(g.lod)g.panel(.26,h*.4,.61,.13,h*.42,0xb7bd49,31,.17);
  }else if(t==='sign'||t==='shrine'){
    g.box(0,-.44,0,.24,3,.26,brown,3,.28);
    if(t==='sign'){
      for(const k of [-1,1]){
        const y=1.63+k*.39;
        g.box(.19,y,0,2.36,.56,.17,brown,3);
        g.face([.18+k,y,.1],[.18+k*1.73,y+.28,.1],[.18+k,y+.56,.1],null,linen);
        g.panel(.11,y+.24,.14,1.77,.094,linen);
      }
    }else{
      g.box(0,-.39,0,1.42,1.35,1.1,grey,1);
      for(const k of [-1,1]){
        g.box(.64*k,.94,0,.14,1.43,.86,brown,3);
        g.face([k,2.23,-.73],[k,2.23,.73],[.04,2.96,.73],[.04,2.96,-.73],iron);
      }
      for(let j=-1;j<=1;j++){
        g.cone(j*.34,.96,.34,.093,.09,.35,linen);
        g.cone(j*.34,1.31,.34,.078,0,.19,0xff9835,13);
      }
    }
  }else if(t==='fence'){
    for(let i=-1;i<=1;i++)g.box(0,-.89,i*3,.23,2.49,.24,brown,3,s*.42);
    for(let j=0;j<2;j++)strand(g,[.16,.61+j*.7,-3],[.19,.24+j*.71,3],.113,.095,brown,true);
  }else if(t==='wagon'){
    g.box(0,.05,0,1.24,1.75,2.67,brown,3,.59);
    for(const k of [-1,1]){
      g.box(.24,.37,k*1.19,.36,.23,3.9,grey,3);
      g.cone(-.87,.58,k*.74,.72,.72,.13,iron,0,12);
      for(let j=0;j<4;j++)strand(g,[-.87,.62,k*.74],[-.87+.71*S(j*1.57),.62,k*.74+.71*C(j*1.57)],.054,.054,brown,true);
    }
  }else if(t==='ring'){
    for(let i=0;i<13;i++){
      const a=i*tau/13,r=2.23+.3*S(i*1.23),x=r*S(a),z=r*C(a),y=.22+.29*(.5+.5*C(i*4));
      g.cone(x,-.31,z,.09,.062,y+.31,linen,0,5);
      g.cone(x,y,z,.31,.053,.193,i%3?0xbf9653:0x8caa23,i%3?0:31,7);
    }
  }
}
function* meshes(site,lod){
  let list=site.c.blightPlan;
  const group=new T.Group();
  if(lod){
    if(!site.under)site.under=yield* floorPlan(site);
    list=list.concat(lod===2?site.under:site.under.filter((q,i)=>i%3===0));
  }
  site.levels[lod]=group;site.group.add(group);group.visible=false;
  // Bound temporary arrays and uploads. Reuse a batch for many objects.
  for(let i=0;i<list.length;){
    const g=new Faces(site.plan,lod,lod?23000:4500);
    do{
      const q=list[i++];g.frame(q);detail(g,q);yield;
    }while(i<list.length&&g.i<(lod?16700:3750)*3);
    const geo=yield* g.finish();
    geo.boundingSphere=new T.Sphere(new T.Vector3(),site.plan.sick+180);
    const m=new T.Mesh(geo,site.mat);m.receiveShadow=true;group.add(m);
    yield;
  }
}
class Grove{
  constructor(c){
    this.c=c;this.plan=WILD[c.k];this.group=new T.Group();
    this.levels=[];this.tasks=[];this.ready=[];
    this.u={health:{value:0},waveFront:{value:0},blossom:{value:0},millAxis:{value:new T.Vector2()},radius:{value:this.plan.sick}};
    this.mat=material(this.u);
    this.air=air(this);this.group.add(this.air);
  }
  step(end,d,sick,wave,dt,cam){
    this.u.health.value=1-sick;
    this.u.waveFront.value=wave??(sick?0:1e9);
    this.air.visible=d<950;
    const target=d<780?2:d<1500?1:0;
    for(let i=0;i<=target;i++){
      if(this.ready[i])continue;
      const it=this.tasks[i] ||= meshes(this,i);
      while(performance.now()<end){
        if(it.next().done){this.ready[i]=true;this.tasks[i]=null;break;}
      }
    }
    const active=this.ready[target]?target:this.ready[1]&&target?1:0;
    for(let i=0;i<this.levels.length;i++)if(this.levels[i])this.levels[i].visible=i===active;
  }
  dispose(){
    this.group.removeFromParent();
    this.group.traverse(o=>{if(o.geometry)o.geometry.dispose();});
    this.air.material.dispose();this.mat.dispose();
  }
}

// One transparent pass for ground wisps, windblown fragments and roosts.
// The camera and rider offset are already relative to the floating origin.
function air(site){
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  const data=[],type=[];
  for(const q of site.c.blightPlan){
    if(q.t!=='deadtree')continue;
    const a=q.s*274.59;
    const push=(k,x,y,z,s)=>{data.push(x,y,-z,s);type.push(k);};
    if(q.s<.16)push(0,q.u,q.y+1.28,q.v,a);
    if(q.s>.8)for(let i=0;i<3;i++)push(1,q.u+1.76*S(i*2.4),q.y+.34,q.v+1.76*C(i*2.4),a+i);
    for(let i=0;i<(LITE?4:9);i++)push(i%3?2:3,q.u+6*S(a+i*2),q.y,q.v+6*C(a+i*2),a+i*.47);
  }
  geometry.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(data),4));
  geometry.setAttribute('species',new T.InstancedBufferAttribute(new Float32Array(type),1));
  geometry.instanceCount=type.length;
  const mat=new T.ShaderMaterial({...keepAlpha,side:T.DoubleSide,depthWrite:false,
    uniforms:{uT:U.uT,uNoise:U.uNoise,uSee:U.uSee,waveFront:site.u.waveFront},
    vertexShader:`
      attribute vec4 anchor;attribute float species;
      uniform vec4 uSee;uniform float uT,waveFront;
      varying vec2 uvA;varying vec4 paintA;varying vec3 infoA;
      void main(){
        uvA=position.xy;
        float t=uT,s=anchor.w,f=species;
        vec3 p=anchor.xyz;
        float alive=smoothstep(-3.,11.,waveFront-length(p.xz));
        vec3 offset=(modelMatrix*vec4(p,1.)).xyz-cameraPosition;
        float dist=length(offset),lift=1.-smoothstep(5.,32.,length(offset.xz-uSee.xz));
        vec2 span;
        if(f<.5){
          p.x+=6.*sin(.24*t+s);p.z+=3.*cos(.17*t+s);
          span=vec2(18.+4.*sin(s),2.55+.7*cos(s));
          paintA=vec4(.59,.47,.42,.26*(1.-alive)*smoothstep(3.,16.,dist));
        }else if(f<1.5){
          p.y+=lift*(8.+3.*sin(s))+lift*sin(3.*t+s);
          p.xz+=lift*vec2(6.*cos(s+t*.68),5.*sin(s+t*.68));
          span=vec2(.23+.53*lift,.33+.25*lift);
          paintA=vec4(.024,.018,.036,1.-alive);
        }else{
          float k=fract(t*(.14+.035*sin(s))+s);
          p.y+=10.*(1.-k);p.x+=6.*k+sin(s+t);p.z+=1.6*cos(t*.68+s);
          span=f<2.5?vec2(.032):vec2(.092,.054+.034*sin(4.*t+s));
          paintA=vec4(mix(f<2.5?vec3(.92,.76,.51):vec3(.54,.29,.08),vec3(.88,.61,.54),alive),sin(k*3.14159));
        }
        paintA.a*=1.-smoothstep(85.,f<1.5?335.:130.,dist);
        infoA=vec3(f,s,lift);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        mv.xy+=uvA*span*step(.001,paintA.a);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform sampler2D uNoise;uniform float uT;
      varying vec2 uvA;varying vec4 paintA;varying vec3 infoA;
      void main(){
        vec2 p=uvA;float a=paintA.a;
        if(infoA.x<.5){
          float f=texture2D(uNoise,p*vec2(.29,.14)+infoA.y+vec2(-uT*.019,.0)).g;
          a*=max(0.,1.-dot(p,p))*(.26+f);
        }else if(infoA.x<1.5){
          float x=abs(p.x),k=infoA.z;
          float wing=(sin(uT*16.+infoA.y)*.57*x+.24*sin(x*3.))*k;
          bool body=length(p*vec2(3.4,1.68))<1.||length((p-vec2(.13,.39))*4.)<1.;
          if(!body&&(k<.08||abs(p.y-wing)>.24*(1.-x)))discard;
        }else if(abs(p.x)+abs(p.y)>.99)discard;
        gl_FragColor=vec4(paintA.rgb,a);
      }`});
  const mesh=new T.Mesh(geometry,mat);
  mesh.frustumCulled=false;mesh.renderOrder=2;return mesh;
}
