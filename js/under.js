import * as T from '../vendor/three.module.min.js';
import { U,LITE,keepAlpha } from './shared.js';
import { line,rock,river,STEP,W,N,LAND,THROAT,RIVERS,ROCKS } from './underway.js';

const shared=`
uniform sampler2D uNoise;
uniform float age,quake,blast,travel;
uniform vec3 uO;
varying vec3 p,rel,mark;
`;
const vertex=shared+`
attribute vec3 label;
void main(){
 p=position;mark=label;
 rel=p+uO-cameraPosition;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*rel,1.);
}`;
const palette=shared+`
vec3 mist(vec3 c){
 float d=length(rel);
 float haze=1.-exp(-.0026*max(d-28.,0.));
 float low=exp(-abs(rel.y+18.)*.009);
 vec3 tint=mix(vec3(.052,.019,.089),vec3(.34,.054,.026),low);
 return mix(c,tint,haze);
}
vec3 fire(float t){
 return mix(vec3(.41,.009,.001),vec3(1.94,.267,.006),smoothstep(.0,.61,t))
       +vec3(1.4,1.24,.37)*smoothstep(.59,1.04,t);
}
vec3 normalAt(){
 vec3 n=cross(dFdx(rel),dFdy(rel));
 return n*inversesqrt(max(.0000001,dot(n,n)));
}
`;
const basalt=palette+`
void main(){
 float k=mark.z;
 vec2 q=mark.xy;
 vec3 n=normalAt();
 vec2 uv=k<.5?p.xz:p.xz+vec2(.41,.81)*p.y;
 vec3 coarse=texture2D(uNoise,uv*.0029).rgb;
 vec3 grit=texture2D(uNoise,uv*.098).rgb;
 vec3 veins=texture2D(uNoise,uv*.013+coarse.rg*.082+grit.rg*.002).rgb;
 float ridge=abs(veins.g-.49)+.12*max(.0,.54-veins.b);
 float cut=1.-smoothstep(.003,.009+min(.029,fwidth(ridge)*.57),ridge);
 float up=max(0.,n.y);
 float facet=.36+.46*up+.25*abs(n.x)+.14*n.z;
 vec3 c=mix(vec3(.021,.013,.046),vec3(.14,.089,.175),coarse.b)*facet*(.47+grit.g);
 c*=.52+.51*smoothstep(.02,.052,ridge);
 float pulse=.64+.36*sin(age*2.1+p.z*.06+veins.b*6.);
 float hot=0.;
 if(k<.5){
   if(travel>304.){
     float ascent=smoothstep(318.,343.,travel);
     float race=exp(-abs(fract((p.z+age*65.+abs(q.x)*.48)/36.)-.5)*23.);
     c+=ascent*fire(.73)*race*smoothstep(7.,20.,abs(q.x));
     c+=blast*vec3(2.4,1.18,.43)*(.51+.51*grit.g);
   }
   float edge=smoothstep(14.,27.,abs(q.x));
   c+=vec3(.24,.46,.67)*exp(-dot(p.xz+vec2(0.,72.),p.xz+vec2(0.,72.))*.00018)*(.48+grit.g);
   float lip=q.y;
   hot=edge+.86*quake+lip;
   vec3 chips=texture2D(uNoise,uv*.47).rgb;
   c+=vec3(.033,.024,.054)*(.37+grit.r)*(.61+.35*up);
   c*=.54+.38*step(.48,grit.b)+.42*chips.r;
   c+=vec3(.31,.031,.004)*exp(-abs(grit.g-.5)*88.)*smoothstep(.44,.73,veins.g)*(.29+quake+edge);
   c+=vec3(.98,.14,.012)*exp(-abs(abs(q.x)-25.)*1.7)*(.24+coarse.r);
   c+=vec3(.44,.045,.008)*(edge*edge+.62*lip);
   c+=vec3(.027,.19,.21)*pow(max(0.,sin(p.z*.034)),8.)*edge;
   c+=fire(.8)*smoothstep(.85,1.,lip);
 }else if(k<1.5){
   hot=1.1;
   c+=fire(.86)*smoothstep(.75,1.,q.y);
 }else{
   float base=exp(-abs(q.y)*.023);
   c+=vec3(.62,.058,.009)*base*(.29+.71*abs(n.x));
   c+=vec3(.24,.03,.007)*max(0.,-n.y);
   hot=.22+.61*base;
   if(k>2.5)c*=.52;
 }
 c+=fire(.29+.4*pulse)*min(1.4,hot)*(cut*(.19+.7*coarse.g)+.23*exp(-ridge*16.));
 gl_FragColor=vec4(mist(c),.75);
}`;

// One indexed stream per surface pass. Coordinates are in route space.
function batch(){
 const pos=[],tag=[],idx=[];
 function face(k,a,b,c,d,u=0,v=0,U=1,V=1){
   const j=pos.length/3;
   pos.push(...a,...b,...c,...d);
   tag.push(u,v,k,U,v,k,U,V,k,u,V,k);
   idx.push(j,j+1,j+2,j,j+2,j+3);
 }
 function geo(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('label',new T.Float32BufferAttribute(tag,3));
   g.setIndex(idx);return g;
 }
 return {face,geo};
}
const tau=Math.PI*2;
function ring(n,point){return Array.from({length:n},(_,i)=>point(tau*i/n,i));}
function join(B,k,a,b,y=0,Y=1){
 for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length;
   B.face(k,a[i],a[j],b[j],b[i],i,y,i+1,Y);
 }
}
function terrain({at,rnd,add}){
 const B=batch();
 // Sample both sides of the vertical break at a lip. The ride function
 // drops to zero exactly at e, so the incoming row uses its left limit.
 for(let i=0;i<N-1;i++){
   if(river(i+.5))continue;
   const ramp=ROCKS.find(([e,,,l])=>i>=e-l&&i<e);
   const lip=RIVERS.some(([a])=>a===i+1);
   const xs=[-W,W];
   if(ramp){
     const [,c,w]=ramp;
     for(const sign of [-1,1])for(let j=0;j<=6;j++)xs.push(c+sign*(w+j*.5));
     xs.push(c);
   }
   xs.sort((a,b)=>a-b);
   const steps=ramp?(LITE?2:4):1;
   for(let j=0;j<steps;j++){
     const s=i+j/steps,t=i+(j+1)/steps;
     const end=ramp&&t===ramp[0];
     const height=(u,x)=>ramp?rock(end&&u===t?t-.00001:u,x):0;
     const hot=(u,x)=>lip?u-i:ramp?Math.max(0,(u-ramp[0]+1.4)/1.4)*height(u,x)/ramp[4]:0;
     for(let l=1;l<xs.length;l++){
       const x=xs[l-1],X=xs[l],a=at(s,x,height(s,x)),b=at(s,X,height(s,X)),c=at(t,X,height(t,X)),d=at(t,x,height(t,x));
       B.face(0,a,b,c,d,x,hot(s,x),X,hot(t,X));
       if(end||lip)B.face(1,at(t,x,lip?-21:0),at(t,X,lip?-21:0),c,d);
     }
   }
   for(const sign of [-1,1]){
     const edge=j=>at(j,sign*(W+3+1.6*Math.sin(j*14.34)),.84*Math.sin(j*3.87));
     B.face(2,at(i,sign*W),at(i+1,sign*W),edge(i+1),edge(i));
     B.face(2,at(i,sign*(W+4),-24),at(i+1,sign*(W+4),-24),edge(i+1),edge(i),0,-24,1,0);
   }
 }
 for(const [,e] of RIVERS)B.face(2,at(e,-W,-22),at(e,W,-22),at(e,W),at(e,-W),0,-22,1,0);
 // Jointed columns with staggered crowns and broken tops.
 for(const side of [-1,1])for(let i=0;i<THROAT+4;i+=LITE?1.65:.81){
   const r=9+rnd()*14,h=150+250*rnd(),width=107+36*Math.cos(i*.108)+rnd()*31;
   if(side>0&&i>185&&i<219||i<17&&width<109||Math.sin(i*.14+side*2)>.91)continue;
   const x=side*width,lean=side*(rnd()-.41)*22;
   const foot=ring(6,a=>at(i,x+r*Math.cos(a),-48,r*Math.sin(a)));
   const head=ring(6,a=>at(i,x+lean+r*.87*Math.cos(a),h+rnd()*9,r*.87*Math.sin(a)));
   join(B,2,foot,head,-48,h);
   if(!LITE){
     const rim=ring(6,a=>at(i,x+lean+r*.61*Math.cos(a),h+13,r*.61*Math.sin(a)));
     join(B,2,head,rim,h,h+13);
   }
   if(i>18&&rnd()<.52){
     const low=ring(6,a=>at(i,x*.84+r*Math.cos(a),rnd()*51+12,r*Math.sin(a)));
     join(B,2,foot,low,-48,31);
     join(B,2,low,low.map(()=>at(i,x*.84,36)),31,36);
   }
 }
 for(const i of [42,85,125,171,219,256,297,332]){
   const H=62+96*rnd();
   let prev;
   for(let j=0;j<=24;j++){
     const a=j*Math.PI/24,r=86+14*rnd();
     const next=ring(6,b=>at(i,(r+21*Math.cos(b))*Math.cos(a),(H+19*Math.cos(b))*Math.sin(a)-13,23*Math.sin(b)));
     if(prev)join(B,2,prev,next,H*Math.sin(a)-9,H*Math.sin(a));
     prev=next;
   }
 }
 for(let i=16;i<THROAT;i+=4){
   const y=j=>330+34*Math.sin(j*.16);
   B.face(3,at(i,-380,y(i)),at(i,380,y(i)),at(i+4,380,y(i+4)),at(i+4,-380,y(i+4)),0,320,1,320);
 }
 add(B.geo(),vertex,basalt);
}

export class Under{
 constructor(scene,uO){
   this.scene=scene;this.m=[];this.meshes=[];this.on=false;
   this.u={uO,uNoise:U.uNoise,age:U.uTime||U.uT,quake:{value:0},blast:{value:0},travel:{value:0}};
 }
 get visible(){return this.on;}
 set visible(v){this.on=v;for(const mesh of this.meshes)mesh.visible=v;}
 build(P=line()){
   if(this.m.length)return;
   let seed=13051;
   const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const right=[];
   for(let i=0;i<N;i++){
     const a=3*Math.max(0,i-1),b=3*Math.min(N-1,i+1),x=P[a+2]-P[b+2],z=P[b]-P[a];
     const len=Math.hypot(x,z);right.push([x/len,z/len]);
   }
   const at=(s,x=0,y=0,z=0)=>{
     s=Math.min(N-1,Math.max(0,s));
     const i=Math.min(N-2,Math.floor(s)),t=s-i,j=i*3;
     const X=right[i][0]*(1-t)+right[i+1][0]*t,Z=right[i][1]*(1-t)+right[i+1][1]*t;
     return [P[j]*(1-t)+P[j+3]*t+X*x-Z*z,P[j+1]*(1-t)+P[j+4]*t+y,P[j+2]*(1-t)+P[j+5]*t+Z*x+X*z];
   };
   const add=(geometry,vertexShader,fragmentShader,options={},points=false)=>{
     const material=new T.ShaderMaterial({uniforms:this.u,vertexShader,fragmentShader,side:T.DoubleSide,forceSinglePass:true,...options});
     const mesh=points?new T.Points(geometry,material):new T.Mesh(geometry,material);
     mesh.visible=this.on;mesh.frustumCulled=false;this.scene.add(mesh);this.meshes.push(mesh);this.m.push(material);return mesh;
   };
   const ctx={at,rnd,add,P};
   const sky=add(new T.PlaneGeometry(2,2),`varying vec3 ray;void main(){
     ray=vec3(position.xy/vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.)*mat3(viewMatrix);
     gl_Position=vec4(position.xy,1.,1.);
   }`,`varying vec3 ray;uniform sampler2D uNoise;uniform float age;
   void main(){
     vec3 d=normalize(ray);vec2 q=d.xy+d.zy*.5;
     vec3 f=texture2D(uNoise,q*.41+age*.002).rgb;
     float low=exp(-abs(d.y)*3.);
     gl_FragColor=vec4(mix(vec3(.043,.017,.081),vec3(.32,.057,.024),low)*(.51+f.r),1.);
   }`,{depthWrite:false});
   sky.renderOrder=-110;
   terrain(ctx);
   magma(ctx);
   daybreak(ctx);
   dust(ctx);
   wonders(ctx);
   chimney(ctx);
 }
 step(dt,s,cam,o={}){
   this.u.travel.value=s;this.u.quake.value=o.quake??0;this.u.blast.value=o.blast??0;
 }
}
const lavaFS=palette+`
void main(){
 float fall=step(.5,mark.z);
 vec2 q=mix(p.xz,mark.xy,fall);
 q.y+=age*mix(1.8,27.,fall);
 vec2 freq=mix(vec2(.006,.004),vec2(.046,.0017),fall);
 vec3 wave=texture2D(uNoise,q*freq).rgb;
 vec3 plate=texture2D(uNoise,q*freq*1.73+wave.rg*.09+age*.004).rgb;
 vec3 bubbles=texture2D(uNoise,q*freq*7.+plate.gb*.024).rgb;
 float crack=abs(plate.g-.52)+.23*abs(wave.b-.5);
 float molten=1.-smoothstep(.041,.119,crack+.035*(bubbles.r-.5));
 vec3 c=mix(vec3(.045,.009,.027)*(.55+wave.b),fire(.13+.58*molten+.29*bubbles.b),.12+.88*molten);
 if(fall>.5){
   float edge=abs(mark.x);
   float stream=.22+.38*wave.g+.44*plate.g+.27*bubbles.r;
   if(edge>.83+.23*plate.b)discard;
   c=fire(stream*(1.-smoothstep(.57,1.,edge+.15*plate.r))+.12);
   c+=vec3(.94,.32,.027)*exp(-abs(mark.y)*.092);
 }
 gl_FragColor=vec4(mist(c),.75);
}`;
function cascade(B,at,rnd,i,x,h,w){
 for(let j=0;j<5;j++){
   const width=w*(j===0?.62:.11+rnd()*.18);
   const off=j===0?0:w*(j%2?-1:1)*(.57+.43*rnd());
   const pt=(f,a)=>at(i,x-Math.sign(x)*w*.37*Math.sqrt(f)+.41*Math.sin(5*f+j)+a*width*.42,
     h-(h+17)*f,off+a*width*(1-.28*f)+f*1.4);
   for(let l=0;l<6;l++){
     const f=l/6,g=(l+1)/6;
     B.face(1,pt(f,-1),pt(f,1),pt(g,1),pt(g,-1),-1,h-(h+17)*f,1,h-(h+17)*g);
   }
 }
}
function magma({at,add,rnd,P}){
 const B=batch(),stone=batch();
 for(let i=0;i<THROAT+4;i++){
   for(const d of [-1,1]){
     const bed=(j,x)=>at(j,x*d,-13+1.5*Math.sin(j*.12));
     B.face(0,bed(i,W+6),bed(i,202),bed(i+1,202),bed(i+1,W+6));
     B.face(0,bed(i,W+6),at(i,d*28,-17),at(i+1,d*28,-17),bed(i+1,W+6));
   }
 }
 for(const [a,b] of RIVERS){
   for(let i=a;i<b;i++){
     const pt=(j,x)=>at(j,x,P[3*a+1]-P[3*j+1]-14);
     B.face(0,pt(i,-39),pt(i,39),pt(i+1,39),pt(i+1,-39));
   }
 }
 for(let i=23;i<THROAT-4;i+=12+Math.floor(rnd()*13)){
   const d=i>=180&&i<216?-1:Math.floor(i/11)%2?1:-1,x=d*(58+rnd()*17),h=122+123*rnd();
   cascade(B,at,rnd,i,x,h,9+7*rnd());
   const lip=ring(6,a=>at(i,x+d*24+25*Math.cos(a),h+1,21*Math.sin(a)));
   join(B,0,lip,lip.map(()=>at(i,x+d*24,h+1)));
   join(stone,2,lip,ring(6,a=>at(i,x+d*34+25*Math.cos(a),-25,22*Math.sin(a))),h,-25);
 }
 add(stone.geo(),vertex,basalt);
 add(B.geo(),vertex,lavaFS);
}
const lightPass={...keepAlpha,depthWrite:false,blendDst:T.OneFactor};
function daybreak({at,rnd,add}){
 const B=batch(),beam=batch();
 const polar=(a,r,h)=>at(0,Math.cos(a)*r,h,Math.sin(a)*r);
 const count=LITE?88:156;
 const edge=ring(count,a=>polar(a,94+rnd()*11,256+rnd()*9));
 const lower=ring(count,a=>polar(a,106+rnd()*18,208+rnd()*26));
 join(B,1,lower,edge);
 join(B,1,lower,ring(count,a=>polar(a,490,135+47*Math.cos(a*6))));
 join(B,2,edge,ring(count,a=>polar(a,128,262)));
 join(B,0,ring(count,a=>polar(a,204,279)),edge.map(()=>at(0,0,279)));
 for(let j=0;j<count;j++){
   const a=tau*j/count,r=95+rnd()*5,h=260+rnd()*4;
   for(let k=0;k<3;k++){
     const b=a+.064*rnd(),H=h+2+rnd()*8;
     const tip=polar(b+.021,r-2,H);
     B.face(2,polar(b-.027,r,h-5),polar(b+.024,r,h-5),tip,tip);
   }
   let prev=polar(a,r,h);
   for(let k=0;k<4;k++){
     const next=polar(a+.033*Math.sin(k+j),r-2-k,h-(k+1)*(6+j%7));
     const widen=p=>[p[0]+Math.cos(a+1.6)*(4-k)*.5,p[1],p[2]+Math.sin(a+1.6)*(4-k)*.5];
     B.face(3,prev,widen(prev),widen(next),next);
     prev=next;
   }
 }
 add(B.geo(),vertex,palette+`
 void main(){
   vec3 c;
   if(mark.z<.5){
     float f=texture2D(uNoise,p.xz*.002).r;
     c=mix(vec3(.16,.67,1.84),vec3(2.7,3.1,3.7),smoothstep(.38,.74,f));
   }else if(mark.z<1.5){
     float rim=smoothstep(196.,264.,p.y);
     c=mix(vec3(.034,.018,.053),vec3(.37,.43,.56),rim*rim);
     c*=.25+texture2D(uNoise,p.xz*.025).g+.35*abs(normalAt().x);
   }else c=mark.z<2.5?vec3(.19,.42,.06):vec3(.045,.021,.019);
   gl_FragColor=vec4(c,.75);
 }`);
 for(let j=0;j<9;j++){
   const a=j*tau/9;
   const pt=(r,h)=>at(0,r*Math.cos(a),h,r*Math.sin(a)+(h-260)*.32);
   beam.face(0,pt(-93,-215),pt(93,-215),pt(93,260),pt(-93,260),-1,0,1,1);
 }
 add(beam.geo(),vertex,palette+`
 void main(){
   float shafts=texture2D(uNoise,vec2(mark.x*.15,p.y*.00009+age*.001)).g;
   float fade=(1.-smoothstep(.15,1.,abs(mark.x)))*smoothstep(.0,.32,mark.y);
   fade*=1.-smoothstep(195.,430.,length(rel));
   gl_FragColor=vec4(.48,.76,1.,fade*(.036+.119*shafts*shafts));
 }`,lightPass);
}
function dust({add,rnd}){
 const geo=new T.BufferGeometry(),points=[];
 for(let i=0;i<(LITE?950:2300);i++){
   const y=rnd()*396-170;
   points.push(rnd()*160-80,y,(y-260)*.32+rnd()*160-80);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 add(geo,`uniform vec3 uO;uniform float age;varying float fade;
 void main(){
   vec3 v=position+uO-cameraPosition;v.x+=sin(age+position.z)*2.;
   fade=1.-smoothstep(12.,124.,length(v));
   gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
   gl_PointSize=1.+2.*fade;
 }`,`varying float fade;void main(){
   gl_FragColor=vec4(.69,.9,1.,fade*.78*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));
 }`,lightPass,true);
}
function wonders({at,rnd,add}){
 const B=batch(),flow=batch(),aura=batch();
 const glow=(p,w,h,k=0)=>aura.face(k,p,p,p,p,-w,-h,w,h);
 // Clear quartz cores, tipped at different angles from a common fault.
 for(let i=13;i<THROAT;i+=7+Math.floor(rnd()*7)){
   const sign=Math.sin(i*.72)>0?1:-1;
   const x=sign*(40+rnd()*10);
   for(let j=0;j<(LITE?6:10);j++){
     const H=j===0?48+rnd()*12:11+32*rnd(),w=H*(.078+.046*rnd());
     const X=x+sign*rnd()*10,Z=rnd()*24-12,dx=(rnd()-.27)*H*.51*sign,dz=(rnd()-.5)*H*.6;
     const pt=(a,f,r)=>at(i,X+f*dx+r*w*Math.cos(a),-13+f*(H+13),Z+f*dz+r*w*Math.sin(a));
     const base=ring(6,a=>pt(a,0,1.12)),cap=ring(6,a=>pt(a,.78,.86));
     join(B,1,base,cap,0,.78);join(B,1,cap,cap.map(()=>pt(0,1,0)),.78,1);
     if(j<3)glow(pt(0,.65,0),w*4,H*.72);
   }
   glow(at(i,x,2),44,21);
 }
 for(let i=30;i<THROAT;i+=23){
   const x=(i>=180&&i<216?-1:i%2?1:-1)*(69+rnd()*22),h=82+rnd()*119;
   const ringAt=(r,y)=>ring(10,a=>at(i,x+r*Math.cos(a),h+y+rnd()*8,r*Math.sin(a)));
   const base=ringAt(5,-45),rim=ringAt(33,-7),top=ringAt(28,3);
   join(B,2,base,rim);join(B,2,rim,top);
   join(B,2,top,top.map(()=>at(i,x,h+11)));
   cascade(flow,at,rnd,i,x-Math.sign(x)*29,h,3.9);
   glow(at(i,x,h),47,19,1);
 }
 // Between the columns a second, much more distant escarpment.
 for(const side of [-1,1])for(let i=6;i<THROAT;i+=4){
   const x=(265+55*Math.sin(i*.27))*side;
   const H=100+rnd()*178;
   const arc=y=>ring(6,a=>at(i,x+58*Math.cos(a),y,54*Math.sin(a)));
   join(B,3,arc(-125),arc(H));
   if(i%12===6)glow(at(i,x*.77,68),108,53,0);
 }
 // The sleeper faces diagonally back along the valley. Closed eyelids and
 // fractured inlays are part of the stone silhouette.
 const pt=(x,y,z)=>at(204,107+.82*x-.57*z,y,.57*x+.82*z);
 function carving(rows,k=4){
   let last;
   for(const [y,x,z,w,d] of rows){
     const r=ring(14,a=>pt(x+w*Math.sin(a),y,z+d*Math.cos(a)));
     if(last)join(B,k,last,r);
     last=r;
   }
 }
 carving([[-49,0,-13,91,54],[19,0,-4,103,52],[49,0,-5,79,48],[73,0,-4,37,31],[86,0,0,24,24]]);
 carving([[58,0,18,13,18],[67,0,12,26,31],[96,0,5,39,39],[130,0,0,41,40],[151,0,-2,33,35],[167,0,-5,20,23],[171,0,-7,0,0]]);
 carving([[83,0,45,10,5],[89,0,48,8,9],[116,0,40,4,3]]);
 const seam=(a,b,w)=>B.face(5,pt(...a),pt(...b),pt(b[0],b[1]+w,b[2]),pt(a[0],a[1]+w,a[2]));
 for(const d of [-1,1]){
   carving([[100,d*17,37,14,5],[109,d*18,38,16,9],[117,d*21,34,14,5]]);
   carving([[49,d*37,-2,8,16],[112,d*41,1,12,21],[152,d*39,-3,7,14],[184,d*42,-6,1,4]]);
   seam([d*6,99,46],[d*17,96,44],1.14);
   seam([d*17,96,44],[d*28,100,37],1.14);
   seam([d*27,97,37],[d*23,83,39],.54);
   seam([d*23,83,39],[d*29,76,35],.63);
   seam([d*3,19,49],[d*49,48,37],2.3);
   seam([d*49,48,37],[d*69,32,31],1.3);
   glow(pt(d*17,98,47),19,7);
 }
 seam([-10,77,44],[10,77,44],.59);
 seam([0,153,36],[-5,137,41],1.23);
 seam([-5,137,41],[0,118,42],.76);
 add(B.geo(),vertex,palette+`
 void main(){
   vec3 n=normalAt(),v=normalize(rel);
   vec2 q=p.xy*.032+p.z*.012;
   vec3 a=texture2D(uNoise,q).rgb;
   float rim=pow(1.-min(1.,abs(dot(n,v))),3.);
   float light=.27+.49*abs(n.x)+.32*n.y;
   vec3 c=vec3(.035,.024,.055)*(.41+a.r)*light;
   if(mark.z<1.5){
     float edge=1.-smoothstep(.006,.054,min(fract(mark.x),1.-fract(mark.x)));
     float stripe=pow(.5+.5*sin(mark.y*72.+3.*a.b),8.);
     float core=.37+.54*mark.y+.13*sin(age*1.28+p.y*.19);
     c=mix(vec3(.002,.041,.09),vec3(.012,.93,1.08),core*light*(.46+a.g));
     c+=vec3(.19,1.06,1.12)*(.31*edge+.18*stripe+.6*rim+.45*smoothstep(.76,.87,mark.y));
   }else if(mark.z<2.5)c+=vec3(.45,.069,.008)*max(0.,-n.y)*a.b;
   else if(mark.z<3.5)c+=vec3(.008,.16,.21)*a.b;
   else if(mark.z<4.5)c+=vec3(.025,.11,.12)*(.62*rim+.19*a.b)*light;
   else c=vec3(.07,1.5,1.24)*(.68+.31*sin(age*.79));
   gl_FragColor=vec4(mist(c),.75);
 }`);
 add(flow.geo(),vertex,lavaFS);
 for(let i=12;i<THROAT;i+=3){
   const x=(i%2?1:-1)*(33+rnd()*20);
   glow(at(i,x,1),31,13,1);
 }
 add(aura.geo(),shared+`attribute vec3 label;
 void main(){
   mark=vec3(sign(label.xy),label.z);p=position;
   rel=p+uO-cameraPosition;
   vec3 eye=mat3(viewMatrix)*rel;
   eye.xy+=label.xy;
   gl_Position=projectionMatrix*vec4(eye,1.);
 }`,shared+`
 void main(){
   vec2 q=mark.xy;
   float f=texture2D(uNoise,q*.21+vec2(p.z*.006,-age*.078)).r;
   q.x+=.069*sin(q.y*31.+age*4.)*f;
   float a=exp(-dot(q,q)*4.3)*(.46+f)*(1.-smoothstep(90.,490.,length(rel)));
   vec3 c=mark.z<.5?vec3(.01,.74,.81):vec3(1.,.161,.014);
   gl_FragColor=vec4(c,a*.41);
 }`,lightPass);
 const g=new T.BufferGeometry(),seeds=[];
 for(let i=0;i<(LITE?1680:4100);i++)seeds.push(rnd()*124-62,rnd()*76,rnd()*138-110);
 g.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
 add(g,`uniform float age,travel;uniform vec3 uO;varying vec3 tint;
 void main(){
   float spark=step(0.,sin(position.x*9.));
   vec3 v=mod(position+uO-cameraPosition,vec3(124.,76.,138.))-vec3(62.,19.,81.);
   v.y=mod(v.y+age*mix(-2.,6.,spark)+19.,76.)-19.;
   v.x+=2.*sin(age+position.y);
   tint=mix(vec3(.28,.17,.26),vec3(2.,.46,.035),spark)*(1.-smoothstep(29.,74.,length(v)));
   gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
   gl_PointSize=clamp(92./max(1.,gl_Position.w),1.,6.);
 }`,`varying vec3 tint;void main(){
   gl_FragColor=vec4(tint,1.-smoothstep(.07,.49,length(gl_PointCoord-.5)));
 }`,lightPass,true);
}
function chimney({at,rnd,add}){
 const B=batch(),sun=batch(),count=LITE?36:64;
 // The mouth flares into the chamber. Align the circular section with
 // the slope so its apparent height stays constant through the climb.
 let previous;
 for(let i=THROAT-3;i<N;i++){
   const a=at(i-1),b=at(i+1),pitch=Math.atan2(b[1]-a[1],a[2]-b[2]);
   const radius=30+Math.max(0,THROAT+3-i)**2*1.36;
   const row=ring(count,t=>{
     const r=radius+rnd()*2.8;
     const y=6+r*Math.sin(t);
     return at(i,r*Math.cos(t),y*Math.cos(pitch),y*Math.sin(pitch));
   });
   if(previous)join(B,0,previous,row,(i-1-THROAT)*STEP,(i-THROAT)*STEP);
   previous=row;
 }
 const center=at(N-1,0,4,-45);
 join(sun,1,previous,previous.map(()=>center));
 add(B.geo(),vertex,palette+`
 void main(){
   vec2 q=mark.xy;
   float ahead=q.y-age*65.;
   vec3 n=normalAt();
   vec3 a=texture2D(uNoise,q*vec2(.067,.009)).rgb;
   vec3 b=texture2D(uNoise,q*vec2(.34,.04)+a.gb*.08).rgb;
   float seam=abs(fract(q.x+a.g*.19)-.5);
   float stripe=abs(fract(ahead/49.+.015*b.b)-.5);
   float pulse=exp(-stripe*14.);
   float rockLight=.56+.32*abs(n.y)+.21*n.x;
   vec3 c=vec3(.107,.041,.094)*rockLight*(a.r+.52*b.g);
   c+=fire(.27+.68*pulse)*(.21+.79*b.r)*exp(-seam*16.);
   c+=fire(.53+.49*pulse)*(pulse+.48*exp(-stripe*85.));
   c+=vec3(.37,.035,.012)*exp(-abs(a.b-.5)*18.)*b.g;
   float day=smoothstep(302.,429.,q.y);
   c=mix(c,vec3(.68,.84,1.)*(.37+b.b),day*day);
   c+=vec3(2.5,1.2,.46)*blast*(.34+pulse+max(0.,-n.y));
   gl_FragColor=vec4(mix(c,vec3(.56,.122,.028),.39*smoothstep(100.,360.,length(rel))),.75);
 }`);
 add(sun.geo(),vertex,palette+`
 void main(){
   vec3 d=normalize(rel);
   vec3 c=mix(vec3(.16,.67,1.42),vec3(2.6,2.1,1.49),smoothstep(.29,.7,texture2D(uNoise,d.xy*.41).g));
   c+=blast*vec3(2.,1.31,.57);
   gl_FragColor=vec4(c,.75);
 }`);
}
