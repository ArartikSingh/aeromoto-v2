import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';

const water=`
uniform float seaTime,depthK,nightK,progress,burstAt;
uniform sampler2D uNoise;
uniform vec3 uO;
vec3 deep(){
 return mix(mix(vec3(.006,.287,.342),vec3(.002,.029,.125),depthK),vec3(.002,.013,.028),nightK);
}
vec3 safeUnit(vec3 v){return v*inversesqrt(max(.00000001,dot(v,v)));}
float rays(vec3 d){
 vec2 uv=d.xz/(.34+abs(d.y))+.06*d.xy;
 vec4 a=texture2D(uNoise,uv*.094+seaTime*.0013);
 vec4 b=texture2D(uNoise,uv*.26+a.rg*.062-vec2(seaTime*.002,0.));
 return smoothstep(.41,.86,.47*a.g+.53*b.r);
}
float ripple(vec2 q){
 vec4 a=texture2D(uNoise,q*.019+seaTime*.003);
 vec4 b=texture2D(uNoise,q*.046+a.rg*.096-vec2(.007*seaTime,0.));
 return exp(-abs(b.r-.52)*43.)+.44*exp(-abs(a.g-.55)*47.);
}
vec3 seaFog(vec3 c,vec3 v){
 float D=length(v);
 float haze=1.-exp(-max(0.,D-12.)*.013);
 return mix(c,deep()*(.55+.62*max(0.,v.y/max(.01,D))),haze);
}
`;
const sky=`
varying vec3 ray;
void main(){
 ray=vec3(position.xy/vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.)*mat3(viewMatrix);
 gl_Position=vec4(position.xy,1.,1.);
}`;
const ocean=water+`
varying vec3 ray;
void main(){
 vec3 d=safeUnit(ray);
 float u=max(0.,d.y);
 float l=rays(d);
 float shimmer=ripple(19.*d.xz/max(.18,u));
 vec3 c=deep()*(.38+.67*smoothstep(-.5,.7,d.y)+.46*l);
 c+=vec3(.093,.68,.72)*(.13*l+.78*l*u*u+.22*shimmer*u)*(1.-nightK*.92);
 float light=max(dot(d,safeUnit(vec3(-.38,.82,-.33))),0.);
 c+=vec3(.72,1.32,1.46)*pow(light,31.)*(1.-nightK);
 gl_FragColor=vec4(c,1.);
}`;
const fixed=water+`
attribute vec3 form;
varying vec3 q,p,v;
void main(){
 q=form;p=position;
 if(form.z==6.)p.x+=sin(seaTime*1.36+position.z*.86+position.y*.44)*form.y*.53;
 v=p+uO-cameraPosition;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
}`;
const surface=water+`
varying vec3 q,p,v;
float edge(float x,float w){
 float px=max(.0001,.51*fwidth(x));
 return (1.-smoothstep(w-px,w+px,abs(x)))*min(1.,w/px);
}
void main(){
 float id=floor(q.z+.5),D=length(v);
 vec3 n=safeUnit(cross(dFdx(v),dFdy(v)));
 float light=.36+.64*max(n.y,0.);
 vec3 c;
 if(id==0.){
   float x=abs(q.x),s=q.y;
   float boost=smoothstep(1810.,1860.,s);
   float pulse=.53+.47*cos(.091*s-seaTime*6.4);
   float grid=edge(fract(s*.1+.5)-.5,.005)+edge(x-3.91,.031);
   float line=edge(x-7.54,.17)+.43*edge(x-6.94,.047);
   float wake=(fract((s+.64*x-seaTime*36.)/17.+.5)-.5)*17.;
   float arrow=edge(wake,1.14)*(1.-smoothstep(5.49,6.79,x));
   float caustic=ripple(p.xz)*smoothstep(62.,116.,s);
   c=vec3(.011,.036,.057)+vec3(.02,.109,.12)*(.41*grid+.66*caustic);
   c+=mix(vec3(.014,.347,.424),vec3(.57,.146,.013),boost)*exp(-abs(x-7.44)*.61);
   c+=mix(vec3(.26,1.36,1.48),vec3(2.35,1.28,.15),boost)*line;
   c+=boost*(vec3(.12,.016,.003)+arrow*mix(vec3(1.7,.27,.025),vec3(3.1,1.97,.28),pulse));
   c+=vec3(.076,.17,.237)*(.25+.75*pulse)*pow(max(0.,1.-abs(dot(safeUnit(v),n))),3.);
   c=mix(c,deep(),smoothstep(125.,475.,D));
 }else if(id==1.){
   c=vec3(.027,.09,.115)*light+vec3(.02,.24,.26)*edge(q.y-.6,.14);
   c+=vec3(.21,.88,.93)*edge(q.y-.96,.038);
 }else if(id==2.){
   float seam=abs(q.y-.5);
   c=vec3(.042,.083,.108)*light+vec3(.057,.31,.42)*smoothstep(.33,.5,seam);
   c+=vec3(.19,1.01,1.26)*edge(seam-.312,.046)*(.26+.74*step(.74,fract(q.x*7.)));
 }else if(id==3.){
   vec4 a=texture2D(uNoise,p.xz*.067+p.y*.037);
   c=vec3(.073,.088,.106)*light*(.38+a.g);
   c+=vec3(1.23,.36,.047)*step(.87,q.x)*step(q.x,.93)*edge(fract(q.y*.1)-.5,.062);
 }else if(id==4.){
   vec4 a=texture2D(uNoise,p.xz*.011);
   c=vec3(.119,.31,.29)*(.31+.73*a.g+.74*ripple(p.xz))*(.47+.63*light);
 }else if(id==5.){
   c=mix(vec3(1.16,.081,.141),vec3(1.43,.54,.091),fract(p.z*.36))*(.32+q.y*.78+.39*ripple(p.xy));
 }else if(id==6.){
   c=mix(vec3(.002,.033,.037),vec3(.11,.46,.19),q.y)*(.43+.66*light);
 }else if(id==7.){
   c=vec3(.37,.22,.13)*(.61+light)*(.52+.61*texture2D(uNoise,p.xz*.11).g);
 }else c=vec3(.46,1.71,1.84);
 if(id>0.)c=seaFog(c,v);
 gl_FragColor=vec4(c,.75);
}`;
const glass=water+`
varying vec3 q,p,v;
void main(){
 vec3 n=safeUnit(cross(dFdx(v),dFdy(v)));
 float edge=1.-abs(dot(n,safeUnit(v)));
 float froth=ripple(p.xz+.45*p.y);
 float crest=smoothstep(-8.,.01,p.y);
 vec3 color=vec3(.077,.58,.647)*(.46+.68*edge+.58*froth)+crest*vec3(.52,.86,.89);
 float alpha=.036+.162*edge*edge+.044*froth+.19*crest;
 gl_FragColor=vec4(color,alpha*(1.-smoothstep(92.,215.,length(v))));
}`;

// The animal's local axis runs nose to tail along x. Each species gets
// its own deformation, with the fins rooted at the spine.
const animalVS=water+`
attribute vec3 form;
attribute vec4 home;
uniform vec4 escort;
varying vec3 q,p,v;
void main(){
 q=form;
 float type=form.z,phase=home.w+seaTime;
 vec3 b=position;
 if(type<1.5){
   float kick=smoothstep(.0,1.,form.x);
   if(type<.5)b.y+=kick*1.45*sin(phase*1.36-form.x*3.);
   else b.z+=kick*.98*sin(phase*2.02-form.x*4.);
 }else if(type<2.5){
   b.y+=abs(b.z)*.41*sin(phase*1.81-abs(b.z)*.63);
 }else if(type<3.5){
   b.y+=abs(b.z)*.37*sin(phase*2.7);
 }else{
   b.xz*=1.+.146*sin(phase*3.2+b.y);
   b.x+=min(0.,b.y)*.13*sin(phase*1.92+b.y*3.);
 }
 bool giant=home.w>50.;
 float angle=giant?escort.w:home.w+.18*sin(phase*.54);
 b.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*b.xz;
 p=(giant?escort.xyz:home.xyz)+b;
 p.y+=.88*sin(phase*.72);
 if(!giant)p.xz-=vec2(cos(home.w),sin(home.w))*sin(phase*.34)*1.45;
 v=p+uO-cameraPosition;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
}`;
const animalFS=water+`
varying vec3 q,p,v;
void main(){
 vec3 n=safeUnit(cross(dFdx(v),dFdy(v)));
 float type=floor(q.z+.5);
 float beam=ripple(p.xz+.31*p.y);
 vec3 c=mix(vec3(.008,.036,.052),vec3(.113,.269,.32),smoothstep(-.7,.83,n.y));
 if(type==0.)c=mix(vec3(.012,.042,.068),vec3(.27,.47,.49),(1.-smoothstep(-.72,.08,q.y)));
 if(type==1.)c=mix(vec3(.026,.107,.139),vec3(.41,.561,.579),(1.-smoothstep(-.48,.1,q.y)));
 if(type==2.)c=mix(vec3(.009,.025,.057),vec3(.382,.554,.52),step(.33,-n.y));
 if(type==3.)c=mix(vec3(.032,.106,.068),vec3(.33,.361,.121),texture2D(uNoise,p.xz*.21).g);
 float rim=1.-abs(dot(n,safeUnit(v)));
 float arch=smoothstep(-1.1,1.1,q.y);
 c*=.44+.43*arch+.27*abs(n.y)+.81*beam;
 c+=vec3(.037,.15,.19)*(rim*rim+.55*arch*arch);
 if(type<2.)c+=vec3(.029,.049,.054)*smoothstep(.56,.84,texture2D(uNoise,p.xy*.16).r)*arch;
 if(type==4.)c=mix(vec3(.059,.41,.73),vec3(.56,1.48,1.76),.5+.46*cos(seaTime*3.+p.y*4.))*(.54+.46*q.y);
 if(type==5.)c=vec3(.002,.005,.006);
 gl_FragColor=vec4(seaFog(c,v),.75);
}`;

function batch(){
 const pos=[],forms=[],indices=[],homes=[];
 let origin;
 function tri(type,a,b,c){
   const i=pos.length/3;
   for(const v of [a,b,c]){
     pos.push(v[0],v[1],v[2]);forms.push(v[3]??0,v[4]??0,type);
     if(origin)homes.push(...origin);
   }
   indices.push(i,i+1,i+2);
 }
 function face(type,a,b,c,d){tri(type,a,b,c);tri(type,a,c,d);}
 function quad(type,a,b,c,d,u=0,v=0,x=1,y=1){
   face(type,[...a,u,v],[...b,x,v],[...c,x,y],[...d,u,y]);
 }
 function geo(){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('form',new T.Float32BufferAttribute(forms,3));
   if(homes.length)g.setAttribute('home',new T.Float32BufferAttribute(homes,4));
   return g;
 }
 return {tri,face,quad,geo,place:(p,a)=>{origin=[...p,a];}};
}

function animal(A,type,scale){
 const V=(x,y,z,t=0)=>[x*scale,y*scale,z*scale,t,y];
 const fin=(...p)=>A.tri(type,...p.map(v=>V(...v)));
 function hull(k,rows,count=8){
   let prev;
   for(const [x,h,w,y=0,z=0,t=0] of rows){
     const ring=[];
     for(let i=0;i<count;i++){
       const a=i*6.283185/count;ring.push(V(x,y+h*Math.sin(a),z+w*Math.cos(a),t));
     }
     if(prev)for(let i=0;i<count;i++)A.face(k,prev[i],ring[i],ring[(i+1)%count],prev[(i+1)%count]);
     prev=ring;
   }
 }
 if(type<2){
   const whale=type===0;
   hull(type,[[-5,.12,.22],[-4.43,.72,.78],[-3.53,1.03,1.03],[-1.46,1.17,1.24],[.4,.95,.99,0,0,.13],[2.21,.53,.49,0,0,.49],[4.64,.16,.13,0,0,1]],LITE?9:14);
   for(const sign of [-1,1]){
     fin([-2.7,-.14,.76*sign],[-.36,-.79,3.2*sign],[-.82,-.29,.77*sign]);
     if(whale)fin([4.05,0,0,1],[5.18,.08,2.1*sign,1],[5.04,.14,0,1]);
     else fin([3.45,.03,0,.74],[5.08,sign*(sign>0?1.86:1.18),0,1],[4.57,0,0,1]);
     hull(5,[[-3.84,.01,.02,.12,sign*.935],[-3.7,.095,.088,.12,sign*.976],[-3.58,.01,.02,.12,sign*.946]],5);
   }
   fin([-.83,1,0],[.24,whale?1.56:2.41,0],[.91,.77,0]);
 }else if(type===2){
   hull(2,[[-1.5,.1,.72],[-.55,.46,1.04],[.72,.25,.84],[1.53,.067,.089],[4.6,.01,.011]],7);
   for(const sign of [-1,1]){
     for(let i=0;i<6;i++){
       const edge=(t,back)=>V(-1.17+t*2.21+back*(1-t)*2.89,.14*t,sign*(.61+t*3.91));
       const t=i/6,u=(i+1)/6;A.face(2,edge(t,0),edge(u,0),edge(u,1),edge(t,1));
     }
     fin([-1.21,0,sign*.66],[-2.04,.21,sign*.94],[-1.14,.08,sign*.32]);
   }
 }else if(type===3){
   hull(3,[[-1.49,.02,.06],[-1.23,.28,.27],[-.91,.19,.19],[-.54,.51,.72],[.25,.58,.84],[1.1,.1,.18]],7);
   for(const s of [-1,1]){
     fin([-.8,0,.4*s],[-.78,.14,1.74*s],[.11,.01,.51*s]);
     fin([.46,0,.3*s],[1.13,0,.98*s],[.96,0,.18*s]);
   }
 }else{
   for(let i=0;i<9;i++){
     const v=(j,r,y)=>V(Math.cos(j*.698132)*r,y,Math.sin(j*.698132)*r);
     A.tri(4,v(i,.53,.41),v(i+1,.53,.41),v(i,0,.69));
     A.face(4,v(i,.53,.41),v(i+1,.53,.41),v(i+1,.77,0),v(i,.77,0));
     A.tri(4,v(i,.63,.05),v(i+.24,.63,.05),v(i,.48,-1.52-.57*Math.cos(i*7.)));
   }
 }
}

const swarmsVS=water+`
attribute vec4 shoal;
attribute vec3 splitDir;
varying float glint;
varying vec3 v;
void main(){
 float seed=shoal.w;
 float t=seaTime*.59+floor(seed);
 float a=fract(seed)*6.283;
 vec3 q=position*(.52+.73*fract(seed*23.));
 q.z+=max(0.,q.x)*.31*sin(14.*seaTime+a);
 float spread=smoothstep(0.,1.,.5+.5*sin(t+.35*sin(a)));
 float yaw=splitDir.z+.24*sin(a+seaTime)+.39*spread;
 q.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*q.xz;
 q.xz+=splitDir.xy*(spread*9.)-vec2(cos(yaw),sin(yaw))*sin(t)*2.;
 q.y+=1.13*sin(t+a)-7.3*spread;
 v=q+shoal.xyz+uO-cameraPosition;
 glint=.25+.68*max(0.,sin(a*3.+seaTime*4.));
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
}`;
const swarmsFS=water+`
varying float glint; varying vec3 v;
void main(){gl_FragColor=vec4(seaFog(mix(vec3(.018,.119,.16),vec3(.66,.93,.79),glint),v),.75);}
`;

export class SeaTube{
 constructor(scene,uO){
   this.scene=scene;this.m=[];this.on=false;
   this.u={escort:{value:new T.Vector4()},uO,uNoise:U.uNoise,seaTime:{value:0},depthK:{value:0},nightK:{value:0},progress:{value:0},burstAt:{value:0}};
 }
 set visible(v){this.on=v;for(const m of this.m)m.visible=v;}
 build(P,n,W,inn,burst){
   const add=(g,vertexShader,fragmentShader,options={},points=false)=>{
     const mat=new T.ShaderMaterial({uniforms:this.u,vertexShader,fragmentShader,side:T.DoubleSide,forceSinglePass:true,...options});
     const m=points?new T.Points(g,mat):new T.Mesh(g,mat);
     m.visible=this.on;m.frustumCulled=false;this.scene.add(m);this.m.push(m);return m;
   };
   this.u.burstAt.value=burst;
   const radius=9.5,segments=LITE?16:24;
   const angles=[];
   for(let i=0;i<n;i++){
     const a=3*Math.max(i-1,0),b=3*Math.min(i+1,n-1);
     angles.push(Math.atan2(P[a]-P[b],P[a+2]-P[b+2]));
   }
   function at(i,x,y=0,z=0){
     const c=Math.cos(angles[i]),s=Math.sin(angles[i]);
     return [P[3*i]+x*c+z*s,P[3*i+1]+y,P[3*i+2]-x*s+z*c];
   }
   let seed=163;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const B=batch(),G=batch(),A=batch(),F=batch(),fish=[],dirs=[],dust=[];
   const roof=(i,a,r,z=0)=>at(i,Math.cos(a)*r,Math.sin(a)*r-.16,z);
   for(let i=0;i<n-1;i++){
     const j=i+1;
     B.quad(0,at(i,-W),at(i,W),at(j,W),at(j,-W),-W,i*10,W,j*10);
     for(const side of [-1,1]){
       const x=side*(W+.04);
       B.quad(1,at(i,x,-.38),at(j,x,-.38),at(j,x,1.01),at(i,x,1.01));
       B.quad(1,at(i,x,0),at(i,side*9.54),at(j,side*9.54),at(j,x,0));
     }
     if(i<burst)for(let k=0;k<segments;k++){
       const a=k*Math.PI/segments,b=(k+1)*Math.PI/segments;
       (i<inn?B:G).quad(i<inn?3:0,roof(i,a,radius),roof(i,b,radius),roof(j,b,radius),roof(j,a,radius),k/segments,i*10,(k+1)/segments,j*10);
       if(i%2===0||i===inn||i===burst-1){
         const w=i===inn||i===burst-1?1.1:.19;
         B.quad(2,roof(i,a,9.37,-w),roof(i,b,9.37,-w),roof(i,b,9.37,w),roof(i,a,9.37,w),k/segments,0,(k+1)/segments,1);
       }
     }
     if(i<inn||i>burst-1)continue;
     if(i%3===0){
       const side=i%2?1:-1;
       const dx=side*(14+4*Math.cos(i*13.));
       F.quad(0,at(i,dx-17,-12),at(i,dx+8,-12),at(i,dx+18,38),at(i,dx+6,38));
     }
     // Reef ledges rise above the guardrail, leaving the tunnel bed clear.
     const floor=(j,r)=>at(j,r,(Math.abs(r)<10?-9:1.7)+1.43*Math.cos(j*.46+r*.15));
     for(const sign of [-1,1])for(const [l,r] of [[9,13],[13,62]]){
       B.quad(4,floor(i,l*sign),floor(i,r*sign),floor(j,r*sign),floor(j,l*sign));
     }
     for(let k=0;k<(LITE?2:10);k++){
       const x=(k%2?1:-1)*(13+rand()*18),[X,Y,Z]=floor(i,x),h=3+rand()*10,w=.45+rand()*.72;
       const blade=(t,u)=>[X+w*u+Math.sin(t*5)*.65,Y-2+t*h,Z+t*w];
       for(let j=0;j<3;j++)B.quad(6,blade(j/3,-.5),blade(j/3,.5),blade((j+1)/3,.5),blade((j+1)/3,-.5));
     }
     const [X,Y,Z]=floor(i,(i%2?1:-1)*(13+rand()*5));
     for(let j=-2;j<=2;j++){
       const top=Y+2+rand()*3-.61*Math.abs(j);
       const bx=X+j*.76,by=(Y+top)*.5;
       const tx=bx+.54*Math.sin(i+j*5),ty=top+.48*Math.cos(i*j);
       B.tri(5,[bx-.21,by,Z+.24,.1,.5],[bx+.21,by,Z+.24,.9,.5],[tx,ty,Z-.36,.5,1]);
       B.tri(5,[bx-.16,by,Z+.24,.1,.5],[bx+.16,by,Z+.24,.9,.5],[bx+j*.55,top-.65,Z+1,.5,1]);
       B.quad(5,[X-.32,Y-1,Z],[X+.32,Y-1,Z],[X+j*1.22+.14,top,Z+.4],[X+j*1.22-.14,top,Z+.4]);
     }
     for(let j=0;j<12;j++)dust.push(...at(i,(rand()-.5)*79,rand()*31-7,rand()*10));
   }
   for(const i of [32,114,179]){
     const p=(x,h,z)=>at(i,(i===114?-1:1)*(19+x),h+3.5,z);
     for(const s of [-1,1]){
       B.quad(7,p(0,-6,-16),p(0,-6,16),p(s*4,0,12),p(s*4,2,-16));
       B.quad(7,p(s*4,2,-16),p(s*4,0,12),p(s*3,0,15),p(s*3,2,-14));
     }
     B.quad(7,p(-3,2,-14),p(3,2,-14),p(3,0,15),p(-3,0,15));
     for(const z of [-7,6]){
       B.quad(7,p(-.39,0,z),p(.39,0,z),p(-3,22,z),p(-3.4,22,z));
       B.quad(7,p(-3,16,z-7),p(-3,16,z+7),p(-3,16.44,z+7),p(-3,16.44,z-7));
       B.tri(7,p(-3,16,z-5),p(-3,16,z+6),p(-1,6,z-4));
     }
   }
   this.path=P;
   this.angles=angles;
   A.place([0,0,0],64);
   animal(A,0,4.65);
   const mix=[2,4,3,1,4,2,4,0,4,3,2,1];
   for(let i=inn+3,k=0;i<burst-3;i+=LITE?2:1,k++){
     const type=mix[k%mix.length],high=type===2||type===0;
     const side=k%4<2?1:-1;
     const x=high?(rand()-.5)*10:side*(type===1?16:12.6+rand()*2);
     A.place(at(i,x,high?12.8+rand()*2:rand()*7+4),Math.PI/2-angles[i]+rand()*.86-.43);
     animal(A,type,type===0?1.75:type===1?1.04:1.1+rand()*.62);
     if(type===4)for(let j=0;j<(LITE?1:3);j++){
       A.place(at(i,x+side*rand()*4,4+rand()*9,rand()*11),rand()*8);animal(A,4,.44+rand()*.57);
     }
   }
   for(let group=0;group<22;group++){
     const i=inn+7+group*10;
     for(let j=0;j<(LITE?65:164);j++){
       const a=rand()*6.28,r=rand()*2.65,side=j%2?1:-1;
       fish.push(...at(i,side*(6.5+r*Math.cos(a)),14.6+r*Math.sin(a),rand()*16-8),group+rand());
       dirs.push(side*Math.cos(angles[i]),-side*Math.sin(angles[i]),Math.PI/2-angles[i]);
     }
   }
   const school=new T.InstancedBufferGeometry();
   school.setAttribute('position',new T.Float32BufferAttribute([-.64,0,0, 0,.21,0, 0,0,.122, 0,-.21,0, .59,0,0, .79,.27,0, .79,-.27,0],3));
   school.setIndex([0,1,2,0,2,3,1,4,2,2,4,3,4,5,6]);
   school.setAttribute('shoal',new T.InstancedBufferAttribute(new Float32Array(fish),4));
   school.setAttribute('splitDir',new T.InstancedBufferAttribute(new Float32Array(dirs),3));
   school.instanceCount=fish.length/4;
   const motes=new T.BufferGeometry();motes.setAttribute('position',new T.Float32BufferAttribute(dust,3));
   this.sky=add(new T.PlaneGeometry(2,2),sky,ocean,{depthWrite:false});
   this.sky.renderOrder=-100;
   add(B.geo(),fixed,surface);
   add(A.geo(),animalVS,animalFS);
   add(school,swarmsVS,swarmsFS);
   add(G.geo(),fixed,glass,{...keepAlpha,depthWrite:false});
   add(F.geo(),fixed,water+`
   varying vec3 q,p,v;
   void main(){
     float streak=texture2D(uNoise,vec2(q.x*.92+seaTime*.006,p.z*.03)).g;
     float a=sin(q.x*3.14159)*sin(q.y*3.14159)*streak*streak;
     gl_FragColor=vec4(.16,.69,.84,a*.34*(1.-smoothstep(30.,145.,length(v)))*(1.-nightK));
   }`,{...keepAlpha,depthWrite:false,blendDst:T.OneFactor});
   add(motes,water+`varying float alpha;varying vec2 dir;void main(){
     vec3 v=position+uO-cameraPosition;
     v.y+=sin(position.z+seaTime*.83);
     alpha=.57*(1.-smoothstep(8.,69.,length(v)));
     gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
     dir=gl_Position.xy/max(.001,length(gl_Position.xy));
     gl_PointSize=1.6+alpha*12.;
   }`,`varying float alpha;varying vec2 dir;void main(){
     vec2 c=gl_PointCoord-.5;
     float r=length(vec2(dot(c,vec2(dir.x,-dir.y)),3.1*dot(c,dir.yx)));
     gl_FragColor=vec4(.51,1.,1.,alpha*(1.-smoothstep(.04,.5,r)));
   }`,
   {...keepAlpha,depthWrite:false,blendDst:T.OneFactor},true);
 }
 step(dt,s){
   const u=this.u;
   // Follow the bend during the pass, then peel away into the blue.
   const j=Math.max(1,Math.min(this.angles.length-2,121.4+(s-120)*.86));
   const i=Math.floor(j),t=j-i,P=this.path;
   const axis=k=>P[3*i+k]*(1-t)+P[3*i+k+3]*t;
   const a=this.angles[i],x=26+Math.max(0,Math.abs(s-120)-24)*2;
   u.escort.value.set(axis(0)+x*Math.cos(a),axis(1)+10,axis(2)-x*Math.sin(a),Math.PI/2-a);
   u.seaTime.value+=dt;u.progress.value=s;
   u.depthK.value=T.MathUtils.smoothstep(s,14,98);
   u.nightK.value=T.MathUtils.smoothstep(s,181,u.burstAt.value);
   this.sky.visible=this.on&&s<u.burstAt.value;
 }
}
