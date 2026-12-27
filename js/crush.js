import * as T from '../vendor/three.module.min.js';
import { U, SKY, LITE, keepAlpha } from './shared.js';
import { PATH, pathU } from './path.js';

// Every layer samples the same moving ground. d-run is fixed to the
// landscape while the path and the pressure front follow the road.
const terrain=`#define VERT
${SKY}
${PATH}
uniform vec3 road;
uniform float elapsed,travelled,timeNow;
varying vec3 rel,loc;
varying vec4 detail;
float rndC(float x){return fract(sin(x*37.23+3.3)*23467.41);}
float squareC(float x){return x*x;}
float gapC(float h,float d){
  float u=clamp(elapsed/30.,0.,1.);
  return 900.-970.*u*(.79+.21*u)+
         (squareC(h-420.)+squareC(d+900.))/5200.;
}
float clearC(float h){
  return (34.+89.*(1.-smoothstep(11.,26.,elapsed)))*
    (1.-smoothstep(61.,157.,abs(h)))*(1.-smoothstep(29.,30.,elapsed));
}
float elev;
float wall(float side,float h,float d){
  vec2 uv=vec2(h,d-travelled)*.00094+side*.173;
  vec4 a=textureLod(uNoise,uv,0.);
  vec4 b=textureLod(uNoise,uv*2.19,0.);
  // broad hills, and chains of mountains that reach across to the other world first
  vec4 m=textureLod(uNoise,uv*.52+vec2(.31,.77),0.);
  float hills=smoothstep(.27,.87,a.r*.59+a.g*.24+b.r*.17);
  float chain=1.-min(1.,abs(m.r-.5)*6.5+.22*b.r);
  chain=max(0.,chain)*smoothstep(.36,.60,m.g+.16*(a.r-.5));
  chain*=chain*(1.6-.6*chain);
  elev=hills*.44+chain*.62+.06*(b.g-.5);
  return gapC(h,d)-25.-153.*hills-25.*b.g-265.*chain;
}
float folding(float raw,float h,float d){
  float pressure=1.-smoothstep(-40.,47.,raw);
  return raw+pressure*(13.*sin(.058*h+.024*(d-travelled))+6.*sin(.157*h+timeNow*4.));
}
void locate(vec3 q){
  q.xy+=roadPath(q.z);
  rel=road+q;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*rel,1.);
}
`;
const rockFS=SKY+`
varying vec3 rel,loc;
varying vec4 detail;
uniform vec3 road;
vec3 unitC(vec3 v){return v*inversesqrt(max(1.e-18,dot(v,v)));}
void main(){
  vec3 X=dFdx(rel),Y=dFdy(rel),n=unitC(cross(X,Y));
  n*=dot(n,rel)>0.?-1.:1.;
  float D=length(rel),side=rel.x-road.x>0.?1.:-1.;
  // the sun, a little sky, and light thrown back by the world opposite
  #define LIT(n) (.15+1.02*max(0.,dot(n,uSun))+.30*max(0.,dot(n,vec3(-side*.92,.2,.34))))
  float sun=LIT(n);
  float hot=detail.y;
  vec3 c;
  #ifdef GROUND
    vec2 uv=loc.yz;
    vec4 a=texture2D(uNoise,uv*.002);
    vec4 b=texture2D(uNoise,uv*.017+a.rg*.15);
    vec4 f=texture2D(uNoise,uv*.078);
    float crag=.53*a.g+.32*b.r+.15*f.g;
    float strata=.5+.5*sin(loc.x*.36+a.r*17.+b.g*5.);
    float far=1./(1.+D*.0011),e=detail.w+.10*(crag-.5)+.05*(f.g-.5);
    // rough ground: the light follows gullies and boulders far smaller than the mesh
    float hb=(21.*b.r+15.*b.g+5.*f.g+2.4*f.r)*far;
    vec3 r1=cross(Y,n),r2=cross(n,X);
    float det=dot(X,r1);
    vec3 up=abs(det)*n-sign(det)*(dFdx(hb)*r1+dFdy(hb)*r2);
    n=dot(up,up)>1.e-20?unitC(up):n;
    sun=LIT(n);
    float steep=smoothstep(.93,.62,abs(n.x));
    float river=abs(a.r-.52+.051*(b.g-.5)),low=1.-smoothstep(.10,.34,e);
    if(detail.x>0.){
      // a green world: water, meadows, forest, bare rock, snow
      vec3 grass=mix(vec3(.045,.20,.030),vec3(.20,.42,.07),b.g*.7+f.r*.5);
      vec3 rock=mix(vec3(.085,.085,.10),vec3(.34,.32,.31),crag)*(.72+.4*strata);
      c=mix(grass,vec3(.018,.085,.030),smoothstep(.50,.62,b.r+.3*(f.g-.5))*.85);
      c=mix(c,rock,max(steep*.75,smoothstep(.40,.52,e)));
      c=mix(c,vec3(.80,.90,1.02),smoothstep(.56,.66,e+.10*(b.g-.5))*(1.-steep*.55));
      c*=sun*(.60+.62*crag);
      float sea=1.-smoothstep(.075,.10,e);
      vec3 water=mix(vec3(.004,.055,.13),vec3(.02,.26,.34),smoothstep(.0,.09,e))*(.35+sun);
      water+=vec3(.9,1.,1.1)*pow(max(0.,dot(reflect(rel/D,n),uSun)),40.)*.7;
      c=mix(c,water,sea);
      c=mix(c,vec3(.75,.86,.9)*sun,(1.-smoothstep(.0,.012,abs(e-.094)))*.7);
      c+=vec3(.019,.40,.62)*exp(-river*190.)*(1.-sea)*(.3+.5*b.g);
    }else{
      // a burning world: black crust, rust, pale ash on the peaks, lava in every valley
      vec3 crust=mix(vec3(.030,.024,.026),vec3(.20,.085,.045),crag);
      vec3 rust=mix(vec3(.16,.052,.022),vec3(.62,.27,.10),b.g*.6+f.r*.5)*(.7+.45*strata);
      c=mix(crust,rust,smoothstep(.16,.46,e));
      c=mix(c,vec3(.62,.52,.46),smoothstep(.58,.72,e+.1*(b.g-.5))*(1.-steep*.6));
      c*=sun*(.55+.75*crag);
      float melt=exp(-river*70.)+.9*low*smoothstep(.40,.62,b.r);
      c+=mix(vec3(1.5,.13,.012),vec3(4.2,1.35,.16),smoothstep(.45,.95,melt+.4*(f.g-.5)))*melt*(.55+.6*b.g);
    }
    float fault=exp(-abs(detail.z)*.049);
    c+=vec3(3.52,.52,.04)*(fault*.8+hot*.035)*(.28+crag);
    c*=1.-.45*hot*smoothstep(.25,.7,crag);
    c+=hot*vec3(4.6,.92,.09)*exp(-abs(b.r-.52)*88.)*(.25+a.b);
  #else
    if(detail.w<.5){
      vec2 grid=vec2(loc.x*.247,(loc.y+loc.z)*.36);
      vec2 width=fwidth(grid);
      vec2 cell=fract(grid);
      float shade=fract(sin(dot(floor(grid),vec2(13.93,7.61))+detail.z*73.)*5747.);
      float light=step(.61,shade)*smoothstep(.13,.26,cell.x)*(1.-smoothstep(.64,.79,cell.x))*
        smoothstep(.13,.29,cell.y)*(1.-smoothstep(.77,.91,cell.y));
      light=mix(light,.069,smoothstep(.28,1.,max(width.x,width.y)));
      vec3 glass=mix(vec3(.035,.17,.30),vec3(.22,.50,.58),detail.z);
      vec3 stone=mix(vec3(.26,.12,.075),vec3(.62,.40,.24),detail.z);
      float ledge=.72+.28*smoothstep(.04,.12,cell.x);
      c=mix(stone,glass,step(.2,detail.w))*(.25+sun)*ledge;
      c+=vec3(.55,.75,.9)*step(.2,detail.w)*pow(1.-abs(dot(n,rel/D)),3.)*.35;
      c+=mix(vec3(1.61,.73,.19),vec3(.32,.76,1.31),step(.54,detail.z)*step(.2,detail.w))*light;
      c+=vec3(.074,.16,.22)*smoothstep(.93,1.,detail.x);
    }else if(detail.w<1.5){
      c=mix(vec3(.020,.13,.030),vec3(.11,.28,.045),detail.z)*(.2+sun)*(.55+.6*detail.x);
    }else{
      c=vec3(.117,.085,.071)*sun;
    }
    c+=vec3(1.17,.19,.019)*hot*(.10+.5*detail.x*detail.x);
  #endif
  float mist=1.-exp(-D*.00045);
  c=mix(c,vec3(.043,.071,.109)+hot*vec3(.15,.035,.008),mist);
  gl_FragColor=vec4(c,.75);
}`;

const groundVS=terrain+`
void main(){
  float side=gl_InstanceID==0?-1.:1.;
  float d=position.x+mod(travelled,${LITE?'62.5':'31.25'});
  float h=position.y;
  float raw=wall(side,h,d);
  float x=max(clearC(h),folding(raw,h,d));
  float hot=1.-smoothstep(-44.,96.,raw);
  loc=vec3(x,h,d-travelled);
  detail=vec4(side,hot,raw,elev);
  locate(vec3(side*x,h,d));
}`;

const cityVS=terrain+`
attribute vec4 seedC;
void main(){
  float side=seedC.x;
  float d=mod(seedC.z+travelled,5000.)-4500.;
  float h=seedC.y;
  float raw=wall(side,h,d),root=max(clearC(h),folding(raw,h,d));
  float id=seedC.w;
  #ifdef TREES
    float height=11.+24.*id;
    float top=position.y+.5;
    vec3 v=vec3(top*height,position.x*14.,position.z*14.);
    float kind=1.;
  #else
    float height=34.+150.*id*id;
    float top=position.x+.5;
    vec3 v=vec3(top*height,position.y*(15.+12.*id),position.z*(17.+11.*id));
    float kind=side>0.?.3:0.;
  #endif
  loc=v;
  float pressure=1.-smoothstep(-87.,27.,raw-height);
  float hinge=clamp((top-.41)*1.7,0.,1.);
  #ifndef TREES
    hinge=step(.41,top);
  #endif
  float snap=smoothstep(.34,.81,pressure);
  float pitch=pressure*(.34+hinge*.6)+snap*1.26;
  float end=max(0.,v.x-height*.41);
  v.x+=end*(cos(pitch)-1.)+hinge*snap*21.;
  v.y-=sin(pitch)*end+snap*hinge*(41.+100.*id);
  v.z+=snap*hinge*(id-.5)*108.;
  float y=h+v.y;
  float room=max(0.,root-clearC(y));
  float x=max(clearC(y),root+13.-v.x*min(1.,(room+8.)/height));
  x+=max(0.,v.x)*.37*snap;
  detail=vec4(top,pressure*(.17+.65*hinge),id,kind);
  locate(vec3(x*side,y,d+v.z));
}`;
const rainVS=terrain+`
void main(){
  float id=float(gl_InstanceID);
  float a=rndC(id),b=rndC(id+317.),c=rndC(id+955.);
  float k=fract(timeNow*(.28+.24*c)+b);
  float size=(.22+4.1*a*a*a)*sin(k*3.14159);
  float d=mod(1220.*c+travelled,1220.)-1090.;
  float h=477.-k*k*850.;
  float x=(b-.5)*(104.+117.*k);
  float angle=k*(5.+id*.008);
  vec3 q=position*size;
  q.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q.xy;
  loc=q;
  detail=vec4(0.,step(.78,a)*(1.-k),c,2.);
  locate(vec3(x,h,d)+q);
}`;

// Short-lived plumes and branching discharges follow the moving contact front.
const fxVS=terrain+`
void main(){
  float id=float(gl_InstanceID);
  float a=rndC(id),b=rndC(id+771.),c=rndC(id+291.);
  float d=mod(2460.*c+travelled,2460.)-2310.;
  float h=(a-.23)*1240.;
  float raw=gapC(h,d)-144.;
  float touch=1.-smoothstep(12.,155.,raw);
  float k=fract(timeNow*.58+b);
  loc=position;
  #ifdef BOLT
    float u=position.x;
    float tick=floor(timeNow*13.);
    float jag=(rndC(id+tick+floor(32.*u))-.5)*39.;
    float gap=clamp(raw,47.,550.);
    detail=vec4(step(.71,rndC(id+tick))*smoothstep(0.,80.,raw)*touch,0.,0.,0.);
    locate(vec3(u*gap,h+jag+position.y*2.5+u*76.,d));
  #else
    float radius=(26.+k*105.)*(.46+b);
    float opacity=.78*touch*sin(k*3.14159);
    detail=vec4(opacity,k,b,c);
    vec3 q=vec3((b-.5)*113.,h+128.*k,d);
    q+=vec3(position.xy*radius,0.)*mat3(viewMatrix);
    locate(q);
  #endif
}`;
const fxFS=SKY+`
varying vec3 rel,loc;
varying vec4 detail;
void main(){
  #ifdef BOLT
    gl_FragColor=vec4(2.1,3.14,5.7,detail.x*(1.-abs(loc.y)));
  #else
    vec4 a=texture2D(uNoise,loc.xy*.48+detail.zw);
    float r=length(loc.xy)+.42*(a.g-.5);
    float flame=(1.-smoothstep(.0,.81,detail.y))*(.35+a.b);
    vec3 c=mix(vec3(.126,.098,.093),vec3(3.8,.69,.062),flame);
    gl_FragColor=vec4(c,detail.x*(1.-smoothstep(.13,.95,r))*.87);
  #endif
}`;

// Separate vertex sets at the fracture allow the crown to come free.
function tower(){
  const base=new T.BoxGeometry(1,1,1).toNonIndexed().attributes.position;
  const p=new Float32Array(base.count*6);
  for(let i=0;i<base.count*2;i++){
    const j=i%base.count,upper=i>=base.count;
    p[i*3]=(base.getX(j)+.5)*(upper?.589:.409)+(upper?-.089:-.5);
    p[i*3+1]=base.getY(j);
    p[i*3+2]=base.getZ(j);
  }
  return new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(p,3));
}

export class Crush {
  constructor(scene){
    const u=this.u={...U,...pathU,road:{value:new T.Vector3()},elapsed:{value:0},travelled:{value:0},timeNow:{value:0}};
    this.group=new T.Group();
    this.group.visible=false;
    scene.add(this.group);
    const batch=(src,count,vertexShader,fragmentShader,defines={},fx=false)=>{
      const g=new T.InstancedBufferGeometry();
      g.index=src.index;
      g.setAttribute('position',src.attributes.position);
      g.instanceCount=count;
      const mat=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,defines,
        side:T.DoubleSide,forceSinglePass:true,...(fx?{...keepAlpha,depthWrite:false}:{})});
      const mesh=new T.Mesh(g,mat);
      mesh.frustumCulled=false;
      this.group.add(mesh);
      return mesh;
    };
    const land=new T.PlaneGeometry(5000,3000,LITE?80:160,LITE?55:110);
    land.translate(-2000,310,0);
    batch(land,2,groundVS,rockFS,{GROUND:1});
    let seed=3981;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let type=0;type<2;type++){
      const count=type?(LITE?1200:3400):LITE?520:1300;
      const shape=type?new T.ConeGeometry(.5,1,4):tower();
      const batchMesh=batch(shape,count,cityVS,rockFS,type?{TREES:1}:{});
      const seeds=new Float32Array(count*4);
      for(let i=0;i<count;i++){
        const district=Math.floor(i/(type?72:32));
        seeds[i*4]=1;      // houses and woods stand on the green world only: the other one is bare burning rock
        seeds[i*4+1]=175+Math.sin(district*4.19)*556+(rand()-.5)*(type?254:369);
        seeds[i*4+2]=(district*717+rand()*(type?293:465))%5000;
        seeds[i*4+3]=rand();
      }
      batchMesh.geometry.setAttribute('seedC',new T.InstancedBufferAttribute(seeds,4));
    }
    this.debris=batch(new T.IcosahedronGeometry(1,0),LITE?1250:2800,rainVS,rockFS);
    this.smoke=batch(new T.PlaneGeometry(2,2),LITE?94:178,fxVS,fxFS,{},true);
    this.bolts=batch(new T.PlaneGeometry(2,2,37,1),24,fxVS,fxFS,{BOLT:1},true);
  }
  set visible(v){this.group.visible=v;}
  get visible(){return this.group.visible;}
  update(s,t,cam,{p,run}){
    this.u.road.value.copy(p).sub(cam.position);
    this.u.elapsed.value=s;
    this.u.timeNow.value=t;
    this.u.travelled.value=run;
    this.group.position.copy(cam.position);
    this.debris.visible=s>18;
    this.smoke.visible=this.bolts.visible=s>13;
  }
}
