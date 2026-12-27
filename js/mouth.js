import * as T from '../vendor/three.module.min.js';
import { U, SKY } from './shared.js';

const vertexShader=`#define VERT
${SKY}
uniform vec3 anchor,uO,turn;
attribute vec3 tile;
varying vec3 here,rel,uvk;
void main(){
  here=position;
  uvk=tile;
  vec3 p=position;
  p.y-=.3+p.z*turn.z;
  p.xz=mat2(turn.x,-turn.y,turn.y,turn.x)*p.xz;
  p+=anchor+uO;
  p.y+=dropY(p.xz-uCam.xz);
  rel=p-uCam;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const fragmentShader=`${SKY}
uniform float tide;
varying vec3 here,rel,uvk;
void main(){
  vec3 n=normalize(cross(dFdx(rel),dFdy(rel)));
  vec3 light=uAmb*(.55+.37*n.y)+uSunC*toonN(dot(n,uSun));
  float k=uvk.z,z=here.z,x=abs(here.x);
  vec2 st=uvk.xy;
  float grain=texture2D(uNoise,st*.08).g;
  vec2 g=fract(st);
  vec2 seam=smoothstep(vec2(.015),.034+fwidth(st),min(g,1.-g));
  float joint=.52+.48*seam.x*seam.y;
  vec3 aqua=vec3(.015,1.48,1.96);
  vec2 q=here.xy+here.z*vec2(.38,.94);
  float wave=sin(q.x*2.+tide+sin(q.y*1.6))+sin(q.y*2.4-tide+sin(q.x+tide));
  float ripple=.12+.46*pow(max(0.,1.-abs(wave)*.68),4.);
  float day=smoothstep(-6.,2.,z);
  vec3 c=vec3(.48,.49,.42)*light;
  if(k<1.5){
    float floorMask=1.-step(.5,k);
    c=mix(vec3(.19,.43,.47),vec3(.155,.203,.224),floorMask);
    c*=light*day+vec3(.04,.26,.57);
    float stripe=1.-smoothstep(.08,.16,abs(x-6.85));
    float arrow=1.-smoothstep(.48,.58,abs(mod(z-.52*x+2.,5.)-2.));
    float paint=max(stripe,arrow*(1.-smoothstep(3.95,4.,x)))*floorMask;
    c+=paint*vec3(.68,1.34,1.38);
    c+=aqua*ripple*(.45+.55*smoothstep(3.,8.,x))*exp(-max(z,0.)*.2);
  }else if(k<2.5){
    c+=aqua*ripple*exp(-abs(length(here.xy*vec2(1.,.842))-8.)*.64);
  }
  c*=joint*(.78+.4*grain);
  if(k>2.5)c=vec3(.12,.36,.034)*light*(.5+grain);
  if(k>3.5)c=aqua*(1.1+.22*sin(tide+z));
  if(k>4.5){
    vec2 a=st*2.-1.;
    float d=length(a);
    c=vec3(.007,.05,.135)+aqua*(.12+.68*exp(-abs(d-.9)*14.));
    for(int i=0;i<3;i++){
      float l=abs(a.y-.19*sin(4.5*a.x+tide*.52)-.235*float(i)+.235);
      c+=vec3(.8,1.8,1.6)*(1.-smoothstep(.066,.108,l))*(1.-smoothstep(.62,.74,abs(a.x)));
    }
  }
  if(k>5.5)c=vec3(.001,.005,.015);
  c*=smoothstep(-30.,-9.,z);
  gl_FragColor=vec4(hazed(c,rel,uHaze),1.);
}`;

function shell(){
  const pos=[],tile=[],index=[];
  function face(k,a,b,c,d,u=1,v=1){
    const i=pos.length/3;
    pos.push(...a,...b,...c,...d);
    tile.push(0,0,k,u,0,k,u,v,k,0,v,k);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const arc=(i,r,z)=>[r*Math.cos(i*Math.PI/48),(r+1.5)*Math.sin(i*Math.PI/48),z];
  const top=(i,z)=>[15*Math.cos(i*Math.PI/48),13.7+2.5*Math.sin(i*Math.PI/48),z];
  for(let i=0;i<48;i++){
    const strip=(k,r,s,z,w)=>face(k,arc(i,r,z),arc(i+1,r,z),arc(i+1,s,w),arc(i,s,w));
    face(1,arc(i,8,0),arc(i+1,8,0),arc(i+1,8,-30),arc(i,8,-30),1,42);
    strip(4,8,8.21,0,.22);
    strip(2,8.21,10,.22,.58);
    strip(2,10,10.25,.58,0);
    for(let z=-3;z>-28;z-=4)strip(4,7.965,7.965,z,z-.13);
    face(2,arc(i,10.25,0),arc(i+1,10.25,0),top(i+1,0),top(i,0),1,6);
    face(6,arc(i,8,-30),arc(i+1,8,-30),[0,0,-30],[0,0,-30]);
    face(3,top(i,0),top(i+1,0),top(i+1,-30),top(i,-30),1,30);
    for(let j=0;j<16;j++){
      const t=i+j/16,a=top(t,.05),b=top(t+.23,.05);
      const tip=[a[0]+.28*Math.sin(t*321),a[1]+.48*Math.sin(t*53)+.2,.37];
      face(3,a,b,tip,tip);
    }
  }
  face(0,[-8,0,15],[8,0,15],[8,0,-30],[-8,0,-30],10,28);
  face(2,[-8,-14,15],[8,-14,15],[8,0,15],[-8,0,15],12,14);
  for(const s of [-1,1]){
    const wall=(x,z,y,X,Z,Y)=>face(2,[s*x,-14,z],[s*X,-14,Z],[s*X,Y,Z],[s*x,y,z],Math.ceil(Math.hypot(x-X,z-Z)/1.7),20);
    wall(8,0,0,8,15,0);
    wall(8,0,0,15,0,0);
    wall(15,0,13.7,15,-30,13.7);
    wall(10.25,0,4,14,10,1);
    face(4,[s*10.25,4,0],[s*14,1,10],[s*14.32,1,10],[s*10.57,4,0]);
  }
  face(2,[-15,-14,-30],[15,-14,-30],[15,16.2,-30],[-15,16.2,-30],18,28);
  const disc=(i,z)=>[4.35*Math.cos(i*Math.PI/32),14.5+4.35*Math.sin(i*Math.PI/32),z];
  for(let i=0;i<64;i++){
    face(2,disc(i,0),disc(i+1,0),disc(i+1,1),disc(i,1));
    const a=disc(i,1),b=disc(i+1,1),m=[0,14.5,1];
    face(5,a,b,m,m);
    let j=tile.length-12;
    for(const p of [a,b,m,m]){tile[j]=.5+p[0]/8.7;tile[j+1]=.5+(p[1]-14.5)/8.7;j+=3;}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('tile',new T.Float32BufferAttribute(tile,3));
  g.setIndex(index);
  return g;
}

export class Mouth {
  constructor(scene,uO){this.scene=scene;this.uO=uO;this.tide={value:0};this.m=this.meshes=[];}
  build(land){
    if(this.meshes.length)return;
    const geometry=shell();
    for(let i=0;i<3;i++){
      const uniforms={...U,uO:this.uO,tide:this.tide,anchor:{value:new T.Vector3()},turn:{value:new T.Vector3()}};
      const mesh=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide}));
      mesh.visible=mesh.frustumCulled=false;
      this.scene.add(mesh);
      this.meshes.push(mesh);
    }
  }
  place(list){
    this.meshes.forEach((mesh,i)=>{
      const p=list[i];
      mesh.visible=!!p;
      if(!p)return;
      const u=mesh.material.uniforms;
      u.anchor.value.set(p.x,p.y,p.z);
      u.turn.value.set(Math.cos(p.yaw),Math.sin(p.yaw),p.slope);
    });
  }
  step(dt){this.tide.value+=dt*1.6;}
}
