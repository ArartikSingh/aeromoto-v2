// Broken Sun. Local +Z points downrange, and the grip is the origin.
import * as T from '../vendor/three.module.min.js';
import {patch,keepAlpha} from './shared.js';
const V=(...p)=>new T.Vector3(...p),up=V(0,1,0),forward=V(0,0,1);
const MANY=40,tau=2*Math.PI,S=Math.sin,C=Math.cos,sat=x=>Math.max(0,Math.min(1,x));
const black=0x241723,wood=0x632c22,red=0xb02026,gold=0xe7a644,steel=0xabb5c4,edge=0xf6ebcf;
// One batch per rigid weapon. Fourth component is the illuminated inlay.
class Inlay {
  constructor(){this.p=[];this.c=[];this.i=[];}
  face(a,b,c,d,tint,lit=0){
    const n=this.p.length/3,rgb=new T.Color(tint);
    for(const v of d?[a,b,c,d]:[a,b,c]){this.p.push(...v);this.c.push(rgb.r,rgb.g,rgb.b,lit);}
    this.i.push(n,n+1,n+2);if(d)this.i.push(n,n+2,n+3);
  }
  rings(rows,col,n=8,lit=0){
    const at=([y,z,w,d],i)=>[w*S(i*tau/n),y,z+d*C(i*tau/n)];
    for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
      const a=rows[j-1],b=rows[j];
      this.face(at(a,i),at(a,i+1),at(b,i+1),at(b,i),Array.isArray(col)?col[i%col.length]:col,lit);
    }
  }
  done(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('aInlay',new T.Float32BufferAttribute(this.c,4));
    g.setIndex(this.i);g.computeVertexNormals();return g;
  }
}
function recurve(){
  const B=new Inlay();
  B.rings([[-.155,0,.025,.026],[0,0,.018,.021],[.155,0,.025,.026]],red);
  for(let j=-4;j<=4;j++)B.rings([[j*.029,0,.025,.027],[j*.029+.009,0,.024,.026]],j%3?0x631827:gold);
  for(const s of [-1,1]){
    const rows=[[.13,0,.031,.031],[.19,.036,.041,.042],[.26,.058,.026,.043],[.35,.043,.021,.032],
      [.46,-.004,.019,.025],[.58,-.069,.016,.019],[.655,-.087,.014,.016],[.722,-.063,.012,.014],[.78,.002,.007,.009]];
    B.rings(rows.map(([y,...p])=>[s*y,...p]),[wood,black,black,wood,wood,black,black,wood]);
    for(const j of [0,1,3,5,7]){
      const [y,z,w,d]=rows[j],next=rows[j+1],t=.015/(next[0]-y);
      B.rings([[s*y,z,w+.004,d+.004],[s*(y+.015),z+(next[1]-z)*t,w+.003,d+.003]],gold);
    }
    for(const k of [-1,1]){
      const line=(j,f)=>{const [y,z,w,d]=rows[j];return [k*(w+.001),s*y,z+d*f];};
      for(let i=1;i<8;i++)B.face(line(i,-.2),line(i,.2),line(i+1,.2),line(i+1,-.2),gold,1);
      const A=[k*.021,s*.56,-.056],D=[0,s*.855,.076],P=[k*.023,s*.694,-.008];
      B.face(A,[0,s*.69,-.098],D,P,steel);
      B.face(A,P,D,[0,s*.66,.036],edge,.38);
      B.face([0,s*.148,-.018],[k*.045,s*.218,.042],[0,s*.34,.127],null,steel);
      B.face([0,s*.192,.103],[k*.045,s*.218,.042],[0,s*.34,.127],null,gold,.5);
    }
  }
  // Interrupted halo on both cheeks of the riser.
  for(const k of [-1,1]){
    const p=(a,r)=>[k*.044,.205+r*C(a),.043+r*S(a)];
    for(let i=0;i<24;i++){
      const a=tau*i/24,b=a+tau/24;
      if(i%8)B.face(p(a,.038),p(a,.054),p(b,.054),p(b,.038),gold,.72);
      if(i%3===0)B.face(p(a-.14,.027),p(a+.14,.027),p(a,.069),null,edge,.85);
      B.face(p(a,.024),p(b,.024),p(a,0),null,0xf69721,1);
    }
  }
  return B.done();
}
function metal(key,uniforms,begin,light,mask=true,instanced=false){
  return patch(new T.MeshStandardMaterial({roughness:.39,metalness:.19,side:T.DoubleSide}),{
    key,mask,uniforms,
    vhead:(instanced?'attribute float aHeat;':'')+'attribute vec4 aInlay; varying vec4 vMetal; varying float vHeat; uniform float uDraw,uHeat;',
    begin:'vec3 transformed=position; vMetal=aInlay; vHeat=uHeat;'+begin,
    fhead:'varying vec4 vMetal; varying float vHeat;',color:'diffuseColor.rgb=vMetal.rgb;',
    light:'outgoingLight+=vMetal.rgb*.13;'+light
  });
}
function arrow(){
  const B=new Inlay();
  const pt=(i,z,r)=>[r*C(i*tau/7),r*S(i*tau/7),z];
  for(const [a,b,r,c] of [[-.835,-.118,.0075,wood],[-.836,-.807,.011,gold],[-.635,-.608,.009,gold],[-.16,-.117,.012,gold]]){
    for(let j=0;j<7;j++)B.face(pt(j,a,r),pt(j+1,a,r),pt(j+1,b,r),pt(j,b,r),c,.36);
  }
  for(let i=0;i<3;i++){
    const a=tau*i/3,at=(z,r)=>[r*C(a),r*S(a),z];
    B.face(at(-.792,.006),at(-.824,.044),at(-.742,.039),at(-.719,.006),red,.18);
    B.face(at(-.719,.006),at(-.742,.039),at(-.70,.036),at(-.682,.006),edge);
    B.face(at(-.682,.006),at(-.70,.036),at(-.634,.006),null,red,.33);
  }
  for(const k of [-1,1])for(const f of [-1,1]){
    const A=[0,0,0],B0=[k*.035,0,-.086],D=[0,f*.012,-.091],E=[0,0,-.137];
    B.face(A,B0,D,null,f*k>0?edge:steel,1);
    B.face(D,B0,E,null,0x536379,.65);
    B.face(A,[k*.019,f*.002,-.076],D,null,gold,1);
  }
  return B.done();
}
const burn='outgoingLight+=vec3(2.66,.71,.046)*vHeat*(vMetal.a+.15);';
// Two small reusable streams. Preserve the scene alpha used by the post pass.
class Ink extends T.Mesh{
  constructor(cap){
    const g=new T.BufferGeometry();
    super(g,new T.ShaderMaterial({...keepAlpha,depthWrite:false,side:T.DoubleSide,
      vertexShader:`attribute vec4 aPaint; varying vec4 pigment;
        void main(){pigment=aPaint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:'varying vec4 pigment; void main(){gl_FragColor=pigment;}'}));
    this.xyz=new T.BufferAttribute(new Float32Array(cap*3),3).setUsage(T.DynamicDrawUsage);
    this.rgba=new T.BufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.xyz);g.setAttribute('aPaint',this.rgba);
    this.renderOrder=6;this.n=0;g.setDrawRange(0,0);
  }
  point(p,c,a){
    this.xyz.setXYZ(this.n,p.x,p.y,p.z);this.rgba.setXYZW(this.n++,c[0],c[1],c[2],a);
  }
  finish(){
    this.visible=this.n>0;this.geometry.setDrawRange(0,this.n);
    if(this.n)for(const a of [this.xyz,this.rgba]){
      a.clearUpdateRanges();a.addUpdateRange(0,this.n*a.itemSize);a.needsUpdate=true;
    }
    this.n=0;
  }
}
const flame=[2.65,.69,.043],honey=[1.61,.92,.31],chalk=[1.55,1.35,.87],bark=[.24,.105,.057],dust=[.66,.67,.58],spore=[.89,1.51,.22];
export class Arms {
  constructor(near){
    this.meshes=[];this.near=near;
    this.basis=new T.Matrix4();this.tmp=V();this.vec=V();
    this.u={uDraw:{value:0},uHeat:{value:0}};
    this.frame=this.add(new T.Mesh(recurve(),metal('sunBow',this.u,`
      float bend=clamp((abs(position.y)-.13)/.65,0.,1.);
      transformed.z-=.234*uDraw*bend*bend;
      transformed.y*=1.-.102*uDraw*bend;
      vHeat*=.45+.55*smoothstep(.03,.41,fract(uT*1.8-bend*.91));`,
      'outgoingLight+=vec3(2.8,.99,.11)*vMetal.a*vHeat;')));
    const cord=patch(new T.MeshLambertMaterial({color:0xffde96}),{key:'sunCord',mask:true,
      uniforms:this.u,fhead:'uniform float uHeat;',light:'outgoingLight+=vec3(.99,.43,.08)*(.16+uHeat);'});
    const line=new T.CylinderGeometry(.0022,.0022,1,5).translate(0,.5,0);
    this.strings=[-1,1].map(()=>this.add(new T.Mesh(line,cord)));
    const shaft=arrow(),flight=shaft.clone();
    this.nock=this.add(new T.Mesh(shaft,metal('sunNock',this.u,'',burn)));
    this.heat=new T.InstancedBufferAttribute(new Float32Array(MANY),1).setUsage(T.DynamicDrawUsage);
    flight.setAttribute('aHeat',this.heat);
    this.flight=this.add(new T.InstancedMesh(flight,metal('sunFlight',this.u,'vHeat=aHeat;',burn,false,true),MANY),true);
    this.flight.count=0;this.flight.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.dummy=new T.Object3D();
    this.ribbon=this.add(new Ink(MANY*2*16*6),true);
    this.pens=Array.from({length:10},()=>V());
    this.stops=new WeakMap();
    this.flash=this.add(new Ink(16*18*6),true);
    this.events=Array.from({length:16},()=>({t:1,p:V(),u:V(),v:V(),d:V()}));
    this.cursor=0;
  }
  add(m,world=false){
    m.visible=false;m.frustumCulled=false;if(world)m.layers.set(1);
    this.meshes.push(m);this.near.add(m);return m;
  }
  *parts(){yield* this.meshes;}
  bow(o){
    const m=this.frame;
    m.visible=this.strings[0].visible=this.strings[1].visible=!!o;
    this.nock.visible=!!o&&o.draw>.012;
    if(!o)return;
    const draw=this.u.uDraw.value=sat(o.draw),heat=this.u.uHeat.value=sat(o.charge);
    m.position.copy(o.at);m.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.tmp.crossVectors(o.up,o.aim),o.up,o.aim));
    if(this.nock.visible){
      const aim=this.vec.subVectors(o.at,o.string).addScaledVector(o.up,.013);
      if(aim.lengthSq()<.0001)aim.copy(o.aim);
      aim.normalize();
      this.nock.position.copy(o.string).addScaledVector(aim,.835);
      this.nock.quaternion.setFromUnitVectors(forward,aim);
    }
    for(let i=0;i<2;i++){
      const cord=this.strings[i];
      cord.position.copy(o.at).addScaledVector(o.up,(i?1:-1)*.78*(1-.102*draw)).addScaledVector(o.aim,.002-.234*draw);
      const delta=this.tmp.subVectors(o.string,cord.position);
      cord.scale.set(1+heat*.35,delta.length(),1+heat*.35);
      cord.quaternion.setFromUnitVectors(up,delta.normalize());
    }
  }
  arrows(list,dt){
    const mesh=this.flight,obj=this.dummy;
    mesh.count=Math.min(MANY,list.length);mesh.visible=mesh.count>0;
    for(let i=0;i<mesh.count;i++){
      const a=list[i],dir=this.vec.copy(a.d).normalize();
      obj.position.copy(a.p);obj.quaternion.setFromUnitVectors(forward,dir);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
      const heat=this.heat.array[i]=sat(a.charge||0);
      const age=Math.max(0,a.age||0);
      if(!a.stuck)this.stops.delete(a);
      const pause=a.stuck?(this.stops.get(a)||0)+dt:0;
      if(a.stuck)this.stops.set(a,pause);
      if(pause>=.25||age<=0)continue;
      const [u,v,l,r,nextL,nextR,axis,mid]=this.pens;
      u.crossVectors(dir,Math.abs(dir.y)>.97?forward:up).normalize();
      v.crossVectors(u,dir);
      const length=Math.min(9,Math.max(0,a.speed||0)*Math.min(.25,age));
      if(length<.06)continue;
      for(let pass=0;pass<2;pass++){
        let prev=0;
        for(let j=0;j<=16;j++){
          const t=j/16,phase=4.7*t-age*11+pass*3.1;
          const rad=(pass?.125:.056)*t*(1+.23*S(13*t+age*17));
          mid.copy(a.p).addScaledVector(dir,-.63-t*length).addScaledVector(u,rad*C(phase)).addScaledVector(v,rad*S(phase));
          mid.y-=.22*t*t*length/9;
          const width=(pass?.013:.026)*(1+heat*.77)*(1-t)*(1+.18*S(j*2.7+age*24));
          axis.copy(u).multiplyScalar(S(phase)).addScaledVector(v,C(phase));
          nextL.copy(mid).addScaledVector(axis,width);nextR.copy(mid).addScaledVector(axis,-width);
          const alpha=(1-t)**2*(1-pause*4)*(pass?.62:.95),ink=this.ribbon,c=pass?honey:heat>.7?flame:chalk;
          if(j){
            ink.point(l,c,prev);ink.point(r,c,prev);ink.point(nextR,c,alpha);
            ink.point(l,c,prev);ink.point(nextR,c,alpha);ink.point(nextL,c,alpha);
          }
          l.copy(nextL);r.copy(nextR);prev=alpha;
        }
      }
    }
    this.ribbon.finish();
    if(mesh.count){mesh.instanceMatrix.needsUpdate=true;this.heat.needsUpdate=true;}
  }
  hit(p,d,kind){
    const e=this.events[this.cursor++%this.events.length];
    e.p.copy(p);e.d.copy(d).normalize();if(!e.d.lengthSq())e.d.copy(forward);
    e.u.crossVectors(e.d,Math.abs(e.d.y)>.96?forward:up).normalize();
    e.v.crossVectors(e.d,e.u);
    e.kind=kind;e.seed=this.cursor*2.39996;e.t=0;
    e.scale=kind==='heavy'?1.54:kind==='stone'?.72:kind==='arrow'?.57:1;
  }
  update(dt){
    const ink=this.flash,[a,b,c,d,ray,across,center]=this.pens;
    for(const e of this.events){
      if(e.t>=.47)continue;
      e.t+=dt;
      const t=sat(e.t/.47),hot=e.kind==='root'?spore:e.kind==='stone'?dust:flame;
      for(let i=0;i<18;i++){
        const spark=i<7,flake=i>=7&&i<12;
        if(spark&&t>.33)continue;
        const angle=i*2.4+e.seed,phase=S(i*72.7+e.seed),k=1+.42*phase;
        ray.copy(e.u).multiplyScalar(C(angle)).addScaledVector(e.v,S(angle)).addScaledVector(e.d,.35*phase);
        across.copy(e.u).multiplyScalar(-S(angle)).addScaledVector(e.v,C(angle));
        center.copy(e.p).addScaledVector(ray,e.scale*k*(spark?t*t*2.3:.72*t));
        if(!spark){
          center.y+=flake?1.17*t-1.76*t*t:t*(.34+k*.26);
          center.addScaledVector(e.d,-.42*t).addScaledVector(across,.072*S(8*t+angle));
          across.addScaledVector(e.d,S(14*t+angle));
        }
        const size=e.scale*(spark?1-t*3:1-t),width=size*(spark?.074:flake?.044:.019);
        const length=size*(spark?.72*k:flake?.135:.043);
        a.copy(center).addScaledVector(ray,-length*.13);
        b.copy(center).addScaledVector(ray,length*.22).addScaledVector(across,width);
        c.copy(center).addScaledVector(ray,length);
        d.copy(center).addScaledVector(ray,length*.07).addScaledVector(across,-width*.76);
        const col=flake?(e.kind==='stone'?dust:bark):spark?hot:i%2?honey:hot;
        const alpha=spark?1-t*3:1-t*t;
        ink.point(a,spark?chalk:col,alpha);ink.point(b,col,alpha);ink.point(c,col,alpha*.67);
        ink.point(a,spark?chalk:col,alpha);ink.point(c,col,alpha*.67);ink.point(d,col,alpha);
      }
    }
    ink.finish();
  }
}
