import * as T from '../vendor/three.module.min.js';
import {U,LITE,keepAlpha} from './shared.js';
import {DUSK,SUN} from './dusk.js';

const common=`
uniform float steer,spin,brake,lights,assembly,roll,pitch,shake,travel,slip,boost,clockC;
uniform sampler2D uNoise;
float scan(){return -2.65+5.36*smoothstep(.035,.805,assembly);}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
`;
const vs=common+`
attribute vec3 meta,bary;
attribute vec2 axle;
varying vec3 p,n,eye,edgeC;
varying vec3 info,nw,ew;
void main(){
 p=position;
 n=normal;
 float g=meta.y;
 float stage=g==4.?.803:.13+.49*(g>=5.?step(0.,axle.y):clamp((p.z+2.3)/4.6,0.,1.));
 float t=clamp((assembly-stage)/.141,0.,1.);
 float open=pow(1.-t,2.)-.11*sin(t*6.283)*t;
 if(g>=5.){
   if(g==5.){
     mat2 r=rot(-spin-10.*open);
     p.yz=r*p.yz;n.yz=r*n.yz;
   }
   mat2 c=rot(axle.x*(.051+open*1.51));
   p.xy=c*p.xy;n.xy=c*n.xy;
   if(axle.y<0.){p.xz=rot(steer)*p.xz;n.xz=rot(steer)*n.xz;}
   p+=vec3(axle.x*(.842+.55*open),.337+.37*open,axle.y);
 }else{
   p+=open*(g==4.?vec3(0.,.67,.26):vec3(sign(p.x)*.28,.25+p.y*.31,.06*p.z));
   p.y-=.46;
   p.xy=rot(roll)*p.xy;n.xy=rot(roll)*n.xy;
   p.yz=rot(pitch)*p.yz;n.yz=rot(pitch)*n.yz;
   p.y+=.46+.006*shake*sin(clockC*57.);
 }
 info=vec3(meta.x,meta.z,t);
 edgeC=bary;
 eye=(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz-p;
 nw=mat3(modelMatrix)*n;ew=mat3(modelMatrix)*eye;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const fs=common+DUSK+`
uniform float rival;
varying vec3 p,n,eye,edgeC,info,nw,ew;
float bar(float x,float w){float a=max(.0005,fwidth(x));return 1.-smoothstep(w-a,w+a,abs(x));}
void main(){
 if(assembly<=.001)discard;
 float k=floor(info.x+.5);
 vec3 N=normalize(n+vec3(.00001)),V=normalize(eye);
 if(dot(V,N)<0.)N=-N;
 vec3 R=reflect(-V,N);
 float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
 float gloss=.11+.69*fres;
 float h=smoothstep(-.22,.51,R.y);
 // polished paint: the evening sky above, a dark street with a pink rim below, a hard bright line where they meet
 vec3 Nw=normalize(nw+vec3(.00001)),Vw=normalize(ew);if(dot(Nw,Vw)<0.)Nw=-Nw;vec3 Rw=reflect(-Vw,Nw);
 vec3 env=Rw.y>0.?glossy(Rw,.12):vec3(.016,.006,.040)+vec3(1.25,.16,.72)*exp(Rw.y*11.)*.45;env+=vec3(1.6,.80,.95)*exp(-abs(Rw.y-.02)*34.)*.34;
 float a=R.z*2.6+(p.z-travel)*.157+R.x*.64+slip;
 float strip=pow(.5+.5*cos(a*4.),18.);
 env+=mix(vec3(.025,1.40,2.2),vec3(2.1,.08,.78),.5+.5*sin(a*.55))*strip*(.35+.65*h)*.62;
 vec2 uv=p.xy+p.zy*.61+p.zx*.45;
 vec3 rain=texture2D(uNoise,uv*1.6).rgb;
 float l=.32+.76*max(0.,N.y)+.28*abs(N.x);
 vec3 c=vec3(.009,.012,.022)*l;
 float alpha=rival>.5?.30:.04;       // the player's own machine: never smeared by the speed
 if(k==0.){
   c=mix(vec3(.010,.005,.062),vec3(.20,.010,.20),pow(1.-abs(dot(N,V)),1.25))*l;
   if(p.z>2.02&&p.y>.50&&p.y<.80&&rival<.5)c=vec3(.006,.004,.014);
   // three warm stripes run up the flanks, as they were painted then
   if(rival<.5){float side=smoothstep(.55,.75,abs(N.x))*step(p.y,.80),t=p.y-.415-.055*(p.z+.4);c=mix(c,vec3(1.05,.62,.10)*l,side*bar(t,.020));c=mix(c,vec3(1.10,.24,.08)*l,side*bar(t-.055,.022));c=mix(c,vec3(1.00,.05,.34)*l,side*bar(t-.113,.024));}
   // Follow the bonnet shut line, leaving the front wings body coloured.
   float hood=step(p.z,-1.016)*step(-2.184,p.z)*step(.635,p.y)
     *step(abs(p.x),.642+.078*(p.z+2.18))*step(.48,abs(N.y));
   if(rival>.5)c=mix(vec3(.77,.81,.86),vec3(.006,.008,.014),hood)*l;
   if(p.y>.79&&p.y<.94&&abs(p.x)<.775&&p.z>-.99&&p.z<1.46)c=vec3(.016,.022,.031)*l;
   c+=env*(.04+.80*fres+.16*smoothstep(.2,.9,N.y)-.03*hood*rival);
   c*=1.-.42*rival*hood*step(.98,abs(p.x)/(.642+.078*(p.z+2.18)));
 }else if(k==2.)c=vec3(.12,.155,.193)*l+env*.54;
 else if(k==3.)c=vec3(.013,.014,.021)*l;
 else if(k==4.)c=vec3(.59,.257,.064)*(l+.67*env)+.15*env;
 else if(k==5.){
   c=vec3(.006,.004,.018)+env*(gloss*.9+.12);
   alpha=.55+.42*fres;
 }else if(k==6.||k==7.){
   float seq=(p.x>0.?2.:0.)+step(.56,abs(p.x));
   float fire=smoothstep(.856+.034*seq,.889+.034*seq,assembly);
   c=vec3(.156,.001,.002)+fire*(k==6.?vec3(3.2,.022,.003):vec3(.56,.004,.003))*(1.+brake*2.);
 }else if(k==8.)c=vec3(.56,.83,1.)*(.43+lights*2.);
 else if(k==9.)c=vec3(.97,.123,.016)*l;
 else if(k==10.)c=vec3(.68,.77,.75)*l;
 c*=info.y;
 if(assembly<1.){
   vec3 w=edgeC/max(fwidth(edgeC),vec3(.00001));
   float wire=1.-smoothstep(.27,1.,min(w.x,min(w.y,w.z)));
   float band=abs(scan()-p.z);
   if(info.z<.18){
     if(wire<.39||p.z>scan()+1.92*min(1.,assembly*10.))discard;
     c=vec3(.015,.37,.94)*wire;
   }
   c+=vec3(.24,1.65,2.5)*(exp(-band*13.)+wire*exp(-abs(assembly-.922)*43.));
 }
 gl_FragColor=vec4(c,alpha);
}`;

// Expand triangles once for true panel wireframes. The wheel template is shared on disk.
function decode(data){
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const v=new DataView(bytes(data.v).buffer),idx=new Uint16Array(bytes(data.i).buffer);
 const batches=[{},{}];
 for(const b of batches)for(const key of ['position','normal','meta','axle','bary'])b[key]=[];
 for(let i=0;i<(LITE?data.lite:idx.length);i+=3){
   const j=idx[i]*12,g=v.getUint8(j+10),m=v.getUint8(j+9),b=batches[+(m===5)];
   for(let w=0;w<(g>=5?4:1);w++)for(let k=0;k<3;k++){
     const r=idx[i+k]*12,x=w%2?-1:1;
     for(let a=0;a<3;a++){
       const sign=a===0?x:1;
       b.position.push(sign*v.getInt16(r+a*2,true)*.0001);
       b.normal.push(sign*v.getInt8(r+6+a)/127);
       b.bary.push(+(a===k));
     }
     // Apply the same curve to adjoining panels, glazing and lamp housings.
     // Axles, wheels and the aerofoil keep their original hard points.
     if(g<4){
       const pos=b.position,nor=b.normal,j=pos.length-3;
       const X=pos[j],Y=pos[j+1],Z=pos[j+2],ax=Math.abs(X),az=Math.abs(Z);
       const end=Math.max(0,(az-1.75)/.6),corner=Math.max(0,(ax-.48)/.52);
       const crown=Math.max(0,Math.min(1,(Y-.51)/.28));
       const roof=Math.max(0,Math.min(1,(Y-.88)/.36));
       pos[j]-=X*(.036*end*end+.045*roof*roof);
       pos[j+1]+=crown*((.023+.017*roof)*(1-X*X*1.55)-.044*corner*corner-.039*end*end);
       pos[j+2]-=Math.sign(Z)*.082*corner*corner*end;
       if(m===0||m===5){
         nor[j]+=.23*X*crown*Math.abs(nor[j+1]);
         nor[j+1]+=(Y-.48)*.69*Math.abs(nor[j]);
         nor[j+2]+=.35*Math.sign(Z)*end*Math.abs(nor[j]);
       }
     }
     b.meta.push(m,g,v.getUint8(r+11)/255);
     b.axle.push(x,w<2?-1.31:1.31);
   }
 }
 return batches.map(b=>{
   const geo=new T.BufferGeometry();
   for(const [name,a] of Object.entries(b))geo.setAttribute(name,new T.Float32BufferAttribute(a,name==='axle'?2:3));
   return geo;
 });
}

const decal=common+`uniform float rival;varying vec3 p;
void main(){
 float x=abs(p.x),d=-p.z-2.;
 float f=clamp(d/25.,0.,1.);
 float width=.32+f*3.8;
 float beam=exp(-pow(abs(x-.62-f*.54)/width,2.))*smoothstep(-.2,1.,d)*(1.-smoothstep(.12,1.,f));
 float wet=texture2D(uNoise,vec2(p.x*.54,(p.z-travel)*.024)).g;
 float tail=exp(-abs(x-.55)*5.-abs(p.z-2.39)*.54);
 float shadow=(1.-smoothstep(.76,1.16,x))*(1.-smoothstep(1.8,2.58,abs(p.z)));
 vec2 o=max(abs(p.xz)-vec2(.86,2.15),0.);float under=exp(-dot(o,o)*5.5)*(1.-shadow);
 vec3 glowC=rival>.5?vec3(.03,.95,1.35):vec3(1.15,.05,.72);
 vec3 c=vec3(.62,.50,.62)*beam*lights*.34*(.5+wet)+vec3(1.2,.006,.004)*tail*(.30+brake)*(.39+wet)+glowC*under*.62;
 gl_FragColor=vec4(c,max(.86*shadow,min(1.,beam*lights*.34+tail+under*.55))*smoothstep(.38,.95,assembly));
}`;
const fxVS=common+`varying vec2 tc; varying float kind;
void main(){
 kind=position.z;tc=position.xy;
 vec3 q;
 if(kind==0.){
   float angle=tc.x*6.283185;
   q=vec3(1.39*cos(angle),.58+1.03*sin(angle),scan()+tc.y*.29);
 }else{
   float r=(.076+.025*sin(clockC*86.+tc.x*14.))*(1.-tc.y);
   q=vec3(-.734+(kind-1.)*.184+r*cos(tc.x*6.283),.206+r*sin(tc.x*6.283),2.37+tc.y*boost*(.83+.27*sin(clockC*71.)));
 }
 gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
}`;
const fxFS=common+`varying vec2 tc; varying float kind;
void main(){
 if(kind<.5){
   float k=exp(-abs(tc.y)*6.)*smoothstep(0.,.07,assembly)*(1.-smoothstep(.77,.88,assembly));
   gl_FragColor=vec4(.23,1.78,2.8,k);
 }else gl_FragColor=vec4(mix(vec3(2.,2.,2.),vec3(.015,.19,2.),smoothstep(.0,.57,tc.y)),boost*(1.-tc.y)*step(.97,assembly));
}`;

export class DriftCar{
 constructor(scene,rival=0){
   this.g=new T.Group();scene.add(this.g);this.m=[];this.visible=false;
   this.u={uNoise:U.uNoise,rival:{value:rival===1?1:0}};
   this.u.sunN={value:new T.Vector4(SUN.az,SUN.el,Math.tan(SUN.r),1)};this.u.hz={value:1};this.u.clockN={value:0};
   for(const k of ['steer','spin','brake','lights','assembly','roll','pitch','shake','travel','slip','boost','clockC'])this.u[k]={value:0};
 }
 build(data){
   if(this.m.length)return;
   const add=(geometry,vertexShader,fragmentShader,options={})=>{
     const m=new T.Mesh(geometry,new T.ShaderMaterial({uniforms:this.u,side:T.DoubleSide,forceSinglePass:true,vertexShader,fragmentShader,...options}));
     m.frustumCulled=false;this.g.add(m);this.m.push(m);return m;
   };
   const [body,glass]=decode(data);
   add(body,vs,fs);
   add(glass,vs,fs,{...keepAlpha,depthWrite:false});
   const plane=new T.PlaneGeometry(18,36,1,36);
   plane.rotateX(-Math.PI/2);plane.translate(0,.056,-9);
   add(plane,'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',decal,{...keepAlpha,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
   const fx=new T.BufferGeometry(),verts=[];
   for(let k=0;k<3;k++)for(let i=0;i<64;i++){
     const a=i/64,b=(i+1)/64,y=k?0:-1;
     verts.push(a,y,k,b,y,k,b,1,k,a,y,k,b,1,k,a,1,k);
   }
   fx.setAttribute('position',new T.Float32BufferAttribute(verts,3));
   this.fx=add(fx,fxVS,fxFS,{...keepAlpha,blendDst:T.OneFactor,depthWrite:false});
 }
 set visible(v){this.g.visible=v;}
 get visible(){return this.g.visible;}
 pose(dt,o){
   const u=this.u;
   for(const key of ['steer','spin','brake','roll','pitch','shake','slip','boost'])u[key].value=+(o[key]??0);
   u.lights.value=+(o.lights??1);u.assembly.value=o.build??1;u.travel.value=o.s??0;u.clockC.value+=dt;
   if(this.fx)this.fx.visible=u.assembly.value<1||u.boost.value>0;
 }
}
