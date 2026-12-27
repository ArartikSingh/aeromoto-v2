import * as T from '../vendor/three.module.min.js';
import { U, keepAlpha } from './shared.js';

// A sliding window of tunnel frames keeps the surge against the curved glass.
const vs=`
uniform vec4 path[56];
uniform vec3 uO,jets[8];
uniform float timeF,frontF,riderF,pressure,halfW;
attribute vec2 tag;
varying vec3 sampleF;
varying float foam,kind,opacity;
vec3 place(float s,float x,float y){
 float j=clamp(s,0.,54.999);
 int i=int(j);
 vec4 p=mix(path[i],path[i+1],fract(j));
 vec2 right=vec2(cos(p.w),-sin(p.w));
 return p.xyz+vec3(right.x*x,y,right.y*x);
}
void main(){
 float t=timeF,k=pressure;
 kind=tag.x;opacity=1.;foam=0.;
 float a=position.x,b=position.y,c=position.z;
 float i=frontF,x=0.,y=0.;
 float chase=smoothstep(.14,.55,k),closeK=smoothstep(.55,1.,k);
 float reach=mix(frontF+1.,max(frontF+1.,riderF+1.32+.84*closeK),chase);
 if(kind<.5){
   // Concave breaking face, then a continuous tongue curling along the roof.
   float swell=sin(7.*a+t*5.+b*4.)+.43*sin(17.*a-t*7.+b*21.);
   float r=min(b,1.)*9.33;
   i+=.42*pow(min(b,1.),3.)+.11*swell+.13*sin(12.*b-t*3.);
   if(b>1.){
     float h=b-1.;
     i=mix(i,reach+.24*swell,h);
     r-=sin(h*3.14159)*(.41+closeK*3.21+.32*swell)+h*.35;
     foam=.52*smoothstep(.68,1.,h)+.16*swell;
   }else foam=.21+.22*swell;
   x=r*cos(a);y=r*sin(a)-.16;
 }else if(kind>6.5){
   i=frontF-3.*b;x=9.3*cos(a);y=9.3*sin(a)-.16;foam=.18;
 }else if(kind<1.5){
   i=frontF-3.+b*(3.+max(0.,riderF-frontF+1.9)*smoothstep(.62,.85,k));
   x=a*halfW;
   y=.13+.061*sin(7.*a+t*6.+i*4.)+.055*sin(i*14.-t*9.);
   foam=.13+.43*smoothstep(.65,1.,abs(a))+.51*smoothstep(.83,1.,b);
   opacity=1.-smoothstep(.89,1.,b);
 }else if(kind<2.5){
   // Cracks stay fixed to the same panes while their tips race ahead.
   i=b;
   x=9.29*cos(a);y=9.29*sin(a)-.16;
   float d=i-riderF;
   opacity=smoothstep(.2,2.,d)*(1.-smoothstep(11.,14.,d))*smoothstep(.0,.42,fract(t*.92+tag.y)-c*.55);
   foam=1.;
 }else if(kind<3.5){
   vec3 jet=jets[int(tag.y)];
   float f=jet.z;
   float w=(.34+.89*b+.19*sin(b*27.-t*18.+a*4.))*f;
   x=jet.y*(8.09-8.15*b*f);
   y=4.28-4.14*b*b+w*cos(a);
   i=jet.x+.1*w*sin(a);
   foam=.24+.42*b+.23*sin(b*16.-t*14.+a);
   opacity=f;
 }else if(kind<5.5){
   float seed=tag.y;
   float angle=.17+2.79*fract(seed*61.);
   float h=fract(seed+.58*t);
   float r=2.+6.9*fract(seed*173.);
   float spin=seed*41.+t*(3.+fract(seed*21.)*8.);
   vec2 w=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*position.xy;
   x=r*cos(angle)+w.x;
   y=r*sin(angle)+w.y*cos(spin*.7);
   i+=.16+h*.73+.1*(w.y*sin(spin*.7)+c);
   opacity=sin(h*3.14159);
 }else{
   float h=fract(t*1.23+tag.y);
   vec3 jet=jets[int(c)];
   x=jet.y*(8.-jet.z*(7.8*h+a));
   y=4.32-4.2*h*h+b*h;
   i=jet.x+.22*h*sin(tag.y*374.);
   opacity=jet.z*sin(h*3.14);
   foam=1.;
 }
 vec3 p=place(i,x,y);
 sampleF=p;
 if(kind==3.)sampleF=vec3(b*12.,cos(a),sin(a));
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p+uO-cameraPosition),1.);
 if(opacity<.001&&kind>=3.)gl_Position=vec4(2.,2.,2.,1.);
 gl_PointSize=clamp(128./max(1.,gl_Position.w),1.3,8.);
}`;
const fs=`
uniform float timeF;
uniform sampler2D uNoise;
varying vec3 sampleF;
varying float foam,kind,opacity;
void main(){
 if(opacity<.005)discard;
 vec2 uv=sampleF.xy+sampleF.z*vec2(.48,.83);
 float t=timeF;
 vec3 n=texture2D(uNoise,uv*.042-vec2(t*.13,t*.22)).rgb;
 vec3 g=texture2D(uNoise,uv*.151+n.rg*.162+vec2(-t*.34,t*.16)).rgb;
 float curl=1.-smoothstep(.012,.087,abs(g.r+.29*n.b-.63));
 float froth=smoothstep(.61,1.08,foam+.57*g.g+.38*n.r+.24*curl);
 vec3 col=mix(vec3(.002,.036,.139),vec3(.009,.34,.56),smoothstep(.22,.82,n.g+.21*g.b));
 col=mix(col,vec3(.57,.92,1.03),froth);
 float alpha=.97;
 if(kind==1.)alpha=.24+.53*froth;
 if(kind==2.){col=vec3(.71,1.51,1.84);alpha=.96;}
 if(kind==3.)alpha=.76+.22*froth;
 if(kind==4.){col=vec3(.23,.83,1.16)*(g.g+.56);alpha=.78;}
 if(kind==5.)col=vec3(.021,.094,.131)+.14*g.g;
 #ifdef DROPS
 alpha=1.-smoothstep(.13,.48,length(gl_PointCoord-.5));
 #endif
 gl_FragColor=vec4(col,alpha*opacity);
}`;

function sheet(){
 const pos=[],tags=[],index=[];
 function vertex(k,id,a,b,c=0){
   tags.push(k,id);pos.push(a,b,c);return tags.length/2-1;
 }
 function grid(k,id,w,h,pt){
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
     const a=vertex(k,id,...pt(i/w,j/h));
     if(i&&j)index.push(a-w-2,a-1,a,a-w-2,a,a-w-1);
   }
 }
 function geo(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('tag',new T.Float32BufferAttribute(tags,2));
   if(index.length)g.setIndex(index);
   return g;
 }
 return {vertex,grid,geo};
}

export class Flood{
 constructor(scene,uO){
   this.scene=scene;this.m=[];this.on=false;
   this.u={uO,uNoise:U.uNoise,timeF:{value:0},frontF:{value:0},riderF:{value:0},
     pressure:{value:0},halfW:{value:8},path:{value:Array.from({length:56},()=>new T.Vector4())},
     jets:{value:Array.from({length:8},()=>new T.Vector3())}};
 }
 set visible(v){this.on=v;for(const m of this.m)m.visible=v;}
 get visible(){return this.on;}
 build(P,n,W){
   this.P=P;this.n=n;this.u.halfW.value=W;
   const water=sheet(),cracks=sheet(),shards=sheet(),spray=sheet();
   let seed=372;
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   water.grid(7,0,48,16,(a,b)=>[Math.PI*a,b]);
   water.grid(0,0,106,92,(a,b)=>[Math.PI*a,2*b]);
   water.grid(1,0,36,92,(a,b)=>[a*2-1,b]);
   for(let j=0;j<8;j++){
     water.grid(3,j,16,34,(a,b)=>[a*6.283185,b]);
     for(let k=0;k<112;k++)spray.vertex(6,random(),random()*2-1,random()*3-1.5,j);
   }
   for(let j=0;j<210;j++){
     const rib=j%9===0,w=rib?.086:.04+random()*.22,h=rib?1.65:random()*.45;
     shards.grid(rib?5:4,random(),1,1,(a,b)=>[(a-.5)*w*(b&&!rib?.07:1),(b-.5)*h,a*w]);
   }
   // Fixed crack networks in frame coordinates. Recycle each time a pane passes.
   for(let j=0;j<56;j++){
     const phase=random();
     function branch(angle,start,d,length,width,depth){
       let x=angle,z=start;
       for(let l=0;l<length;l++){
         const X=x+(random()-.5)*.14+d,Z=z+.054+random()*.089;
         cracks.grid(2,j+phase,1,1,(a,b)=>[(b?X:x)+(a-.5)*width,b?Z:z,(l+b)/length]);
         if(depth&&l%4===2)branch(X,Z,d+(random()<.5?-.097:.097),4,width*.48,0);
         x=X;z=Z;
       }
     }
     branch(.58+random()*1.97,j,(random()-.5)*.069,14,.009,1);
   }
   const add=(g,points=false)=>{
     const mat=new T.ShaderMaterial({...keepAlpha,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
       uniforms:this.u,vertexShader:vs,fragmentShader:fs,defines:points?{DROPS:1}:{}});
     const m=points?new T.Points(g.geo(),mat):new T.Mesh(g.geo(),mat);
     m.visible=this.on;m.frustumCulled=false;m.renderOrder=4+this.m.length;
     this.scene.add(m);this.m.push(m);
   };
   add(water);add(cracks);add(shards);add(spray,true);
   this.cracks=this.m[1].geometry.attributes.position;
   this.original=this.cracks.array.slice();
   this.panes=this.m[1].geometry.attributes.tag.array;
 }
 step(dt,{front,s,k,jets=[]}){
   const u=this.u,P=this.P,base=Math.floor(s)-23;
   u.timeF.value+=dt;u.frontF.value=front-base;u.riderF.value=s-base;u.pressure.value=k;
   if(base!==this.base){
     this.base=base;
     for(let j=0;j<56;j++){
       const i=Math.max(0,Math.min(this.n-1,base+j)),a=3*Math.max(0,i-1),b=3*Math.min(this.n-1,i+1);
       u.path.value[j].set(P[i*3],P[i*3+1],P[i*3+2],Math.atan2(P[a]-P[b],P[a+2]-P[b+2]));
     }
     const arr=this.cracks.array;
     for(let j=1,a=1;j<arr.length;j+=3,a+=2){
       const pane=Math.floor(this.panes[a]);
       arr[j]=(pane-base+5600)%56+this.original[j]-pane;
     }
     this.cracks.needsUpdate=true;
   }
   let count=0;
   for(const jet of jets){
     if(jet.on<.002||jet.i<s-4||jet.i>s+26)continue;
     u.jets.value[count++].set(jet.i-base,jet.side,jet.on);
     if(count===8)break;
   }
   while(count<8)u.jets.value[count++].set(0,0,0);
 }
}
