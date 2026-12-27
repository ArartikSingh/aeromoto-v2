import * as T from '../vendor/three.module.min.js';
import { U, SKY, SPLIT, LITE } from './shared.js';

const vertex = `#define VERT
${SKY}
uniform vec3 uCO;
uniform float uSc,roadTime;
attribute vec3 surface;
varying vec3 local,rel,mark;
void main(){
  local=position;
  mark=surface;
  if(surface.z==4.){
    float tail=1.-surface.y;
    local.x+=tail*(.43*sin(position.y*.88+roadTime*4.)+.18*sin(position.y*2.-roadTime*5.));
    local.z+=tail*(.76+.62*cos(position.y*.61+roadTime*3.));
  }
  vec3 q=uCO+local;
  float gk=uWave>1e6?1.:smoothstep(0.,.9,growK(uCO.xz-uCam.xz+uCW));
  q.y-=gk*uSc*52.;
  q.y+=dropY(q.xz-uCam.xz);
  rel=q-uCam;
  gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
}`;

const fragment = `${SKY}
uniform float roadTime,riderAt,runwayAt,takeoff,halfRoad;
varying vec3 local,rel,mark;
float stripe(float dist,float width,float px){
  px=max(.001,px*.54);
  return (1.-smoothstep(max(0.,width-px),width+px,abs(dist)))*min(1.,width/px);
}
void main(){
  float D=length(rel);
  if(D KEEP ${SPLIT}.)discard;
  vec3 n=cross(dFdx(rel),dFdy(rel));
  n*=inversesqrt(max(1.e-18,dot(n,n)));
  float id=mark.z;
  vec2 uv=local.xz+local.y*vec2(.27,.91);
  if(id==0.)uv=mark.xy;
  vec4 a=texture2D(uNoise,uv*.0091);
  vec4 b=texture2D(uNoise,uv*.038+.19);
  float closeUp=1.-smoothstep(180.,780.,D);
  vec4 fine=vec4(.5);
  if(D<780.)fine=texture2D(uNoise,uv*.29);
  vec3 stone=mix(vec3(.36,.355,.345),vec3(.60,.565,.49),smoothstep(.34,.66,a.r*.55+b.g*.45));
  stone*=.78+.31*b.r+.14*fine.g;
  float seam=abs(a.b-.5+.16*(b.b-.5));
  float vein=(1.-smoothstep(.003,.021,seam))*smoothstep(.38,.54,a.g);
  vec3 gold=vec3(.84,.423,.067);
  vec3 col=mix(stone,gold,.8*vein),emit=vec3(0.);
  if(id==0.){
    float x=abs(mark.x),s=mark.y; col*=vec3(.40,.39,.385);
    vec2 px=fwidth(mark.xy);
    vec2 paving=vec2(mark.x/4.25,s/5.);
    paving.x+=.5*mod(floor(paving.y),2.);
    vec2 joint=abs(fract(paving+.5)-.5);
    col*=1.-.21*closeUp*max(stripe(joint.x,.006,px.x/4.25),stripe(joint.y,.007,px.y/5.));
    float moss=max(smoothstep(halfRoad-.03,halfRoad+.61,x+.64*(a.r-.4)+.41*(fine.g-.5)),smoothstep(.0,.9,x-halfRoad*.62+7.*(b.g-.5)+5.*(a.r-.5)+2.*(fine.g-.5)));
    col=mix(col,mix(vec3(.016,.066,.006),vec3(.070,.172,.014),b.g),moss);
    float inlay=stripe(x-halfRoad+1.35,.135,px.x)+stripe(x-halfRoad+1.74,.043,px.x);
    col=mix(col,gold,min(1.,inlay));
    float runway=smoothstep(runwayAt-12.,runwayAt+6.,s);
    float side=stripe(x-halfRoad+3.1,.30,px.x)+stripe(x-halfRoad+3.9,.09,px.x);
    float ticks=stripe(fract(s/20.)-.5,.23,px.y/20.);
    float guide=runway*(side+.82*stripe(x,.28,px.x)*ticks);
    float dist=(fract((s+x*.61-roadTime*23.)/38.+.5)-.5)*38.;
    float arrow=stripe(dist,1.24,px.y+.61*px.x)*(1.-smoothstep(4.6,6.2,x));
    float nearBike=riderAt<0.?0.:1.-smoothstep(24.,195.,abs(s-riderAt-54.));
    float lip=smoothstep(takeoff-29.,takeoff,s);
    float light=arrow*(.20+.62*nearBike)+guide*.74+inlay*.18;
    col=mix(col,vec3(.98,.918,.684),min(1.,light));
    emit=vec3(1.05,.62,.17)*(.55*light*closeUp+lip*(.27+1.52*stripe(takeoff-s,2.4,px.y)));
    col*=1.-.24*smoothstep(halfRoad-3.,halfRoad+.65,x)*closeUp;
  }else if(id==2.){
    col=gold*(.67+.46*b.r);
    emit=vec3(.09,.048,.009);
  }else if(id==3.){
    col=gold;
    emit=vec3(3.8,1.81,.37)*(.83+.17*sin(3.*roadTime+local.y));
  }else if(id==4.){
    vec2 f=mark.xy;
    if(f.y<.19*abs(f.x))discard;
    float braid=step(.81,abs(f.x))+stripe(f.y-.19*abs(f.x)-.08,.025,fwidth(f.y));
    col=mix(vec3(.48,.023,.019)*(.72+.34*cos(f.x*11.+f.y*4.)),gold,min(1.,braid));
  }else if(id==5.){
    float y=mark.y;
    vec2 q=vec2(mark.x,y);
    vec4 tuft=texture2D(uNoise,q*vec2(.082,.054));
    vec2 bed=vec2(q.x*1.44,q.y*1.9);
    vec2 cell=floor(bed);
    vec2 offset=texture2D(uNoise,(cell+.5)/256.).bg;
    vec2 petal=fract(bed)-.5-(offset-.5)*.54;
    float flower=(1.-smoothstep(.084,.159,length(petal)))*step(.49,offset.y);
    if(y>.07+.64*tuft.g+.34*tuft.b && flower<.1)discard;
    col=mix(vec3(.018,.070,.007),vec3(.120,.265,.026),y*tuft.b*1.64);
    col=mix(col,mix(vec3(1.,.68,.046),vec3(1.24,1.21,1.),step(.5,offset.x)),flower);
    n=vec3(0.,1.,0.);
  }else{
    float runoff=smoothstep(.51,.76,b.g)*(.28-.26*abs(n.y));
    col*=1.-runoff;
    float row=local.y*.32;
    col*=1.-.18*stripe(fract(row)-.5,.023,fwidth(row))*closeUp;
    col*=id==6.?.61:.74;
  }
  n+=((b.rgb-.5)*.17+(fine.rgb-.5)*.24)*closeUp;
  n*=inversesqrt(max(1.e-12,dot(n,n)));
  float ao=.73+.23*n.y;
  vec3 lit=uSunC*(.92*toonN(dot(n,uSun))+.055*ao)+uAmb*(.24+.86*ao)*(.72+.28*n.y)
    +uGnd*.28*ao*(1.-n.y)+uNight*uA*.05;
  vec3 color=col*lit+emit;
  color=mix(color,max(color,vec3(.47,.438,.38)*(.54*uSunC+.63*uAmb)),smoothstep(1900.,5300.,D)*.71);
  gl_FragColor=vec4(hazed(color,rel,uHaze*1.15),D<${SPLIT}.?.75:.9);
}`;

// Coordinates in a road frame are lateral distance, vertical offset and
// horizontal advance. Only the deck itself uses the rideable interval.
function masonry(P,n,W,air,lip,wall){
  const xyz=[],marks=[],idx=[],frames=[];
  for(let i=0;i<n;i++){
    const a=Math.max(i-1,0)*3,b=Math.min(i+1,n-1)*3;
    const x=P[b]-P[a],z=P[b+2]-P[a+2],l=Math.hypot(x,z)||1;
    frames.push([x/l,z/l]);
  }
  function point(i,x,y=0,z=0){
    const [fx,fz]=frames[i];
    return [P[i*3]-fz*x+fx*z,P[i*3+1]+y,P[i*3+2]+fx*x+fz*z];
  }
  function face(k,a,b,c,d,u=0,v=1,y=0,h=1){
    const j=xyz.length/3;
    xyz.push(...a,...b,...c,...d);
    marks.push(u,y,k,v,y,k,v,h,k,u,h,k);
    idx.push(j,j+1,j+2,j,j+2,j+3);
  }
  function join(k,a,b,caps=false){
    for(let j=0;j<4;j++){
      const l=(j+1)%4;
      face(k,a[j],a[l],b[l],b[j]);
    }
    if(caps){
      face(k,...a);
      face(k,...b);
    }
  }
  function post(i,x,y,top,width,depth,k=1,taper=1){
    const end=(e,w,d)=>[point(i,x-w,e,-d),point(i,x+w,e,-d),point(i,x+w,e,d),point(i,x-w,e,d)];
    join(k,end(y,width/2,depth/2),end(top,taper*width/2,taper*depth/2),true);
  }
  const edge=W+2.8;
  const depth=i=>4+12*Math.max(0,Math.min(1,(202-i)/20));
  for(let i=0;i<n-1;i++){
    const j=i+1;
    for(const dir of [-1,1]){
      const x=edge*dir;
      face(0,point(i,0),point(i,x),point(j,x),point(j,0),0,x,i*10,j*10);
      face(1,point(i,x),point(i,x,-depth(i)),point(j,x,-depth(j)),point(j,x));
      if(!LITE){
        face(2,point(i,x,-.48),point(i,x+dir*.23,-.83),point(j,x+dir*.23,-.83),point(j,x,-.48));
      }
    }
    face(6,point(i,-edge,-depth(i)),point(i,edge,-depth(i)),point(j,edge,-depth(j)),point(j,-edge,-depth(j)));
  }
  for(const i of [0,n-1])face(i?2:1,point(i,-edge),point(i,edge),point(i,edge,-depth(i)),point(i,-edge,-depth(i)));

  for(const side of [-1,1]){
    const verge=side*(W+.72),rail=side*(W+1.96);
    const step=LITE?2:1;
    for(let i=0;i<air;i+=step){
      const j=Math.min(i+step,air);
      face(5,point(i,verge,-.07),point(j,verge,-.07),point(j,verge+.31*side,.94),point(i,verge+.31*side,.94),i*10,j*10);
    }
    const pitch=LITE?7:4;
    for(let i=0;i<lip;i+=pitch){
      const j=Math.min(lip,i+pitch-1);
      if(i===j || (i<air && (i+side*7)%37===0))continue;
      const cap=(r,h)=>[point(r,rail-.76,-.28),point(r,rail+.76,-.28),point(r,rail+.76,h),point(r,rail-.76,h)];
      join(1,cap(i,1.36),cap(j,.94+.62*Math.sin(i*3.1)*Math.sin(i*3.1)),true);
    }
    for(let i=5;i<lip;i+=LITE?15:9){
      post(i,rail,-.4,2.24,1.96,2.04,1,.75);
      post(i,rail,2.24,3.46,1.19,1.19,3,.59);
      if(!LITE)post(i,rail,3.46,3.97,1.42,1.42,2,.21);
    }
  }

  function pennant(i,side,x,base,length,z=-2.83){
    const corner=(h,sign)=>point(i,side*x+sign*1.78,base-length*(1-h),z);
    for(let j=0;j<4;j++){
      const a=j/4,b=(j+1)/4;
      face(4,corner(a,-1),corner(a,1),corner(b,1),corner(b,-1),-1,1,a,b);
    }
  }
  for(let i=22;i<air;i+=30){
    for(const side of [-1,1]){
      const x=side*(W+3.28);
      post(i,x,-4,13,5.72,5.4,1,.9);
      post(i,x,12.65,14.01,6.47,6.24,2);
      if(!LITE){
        post(i,x,-3,2.92,6.26,6.15,1,.94);
        post(i,x,14.,19.,4.,4.,1,.16);
      }
      if(i%90!==52)pennant(i,side,W+3.28,12.8,9.4);
    }
    const slices=LITE?8:14;
    let prev;
    for(let j=0;j<=slices;j++){
      const a=j*Math.PI/slices,c=Math.cos(a),s=Math.sin(a);
      const corner=(x,z)=>point(i,c*(W+1.46+x),13.92+s*(13+x),z);
      const arc=[corner(0,-2.4),corner(3,-2.4),corner(3,2.4),corner(0,2.4)];
      if(prev)join(1,prev,arc);
      prev=arc;
    }
    post(i,0,25.35,30.84,3.42,5.18,2,1.42);
  }

  // Corbels sweep down into the tower on its left. Across the wider
  // ravines an inverted arcade carries the outer edge from pier to pier.
  const span=LITE?20:14;
  const girder=(i,x,y,w,h)=>[point(i,x-w,y),point(i,x+w,y),point(i,x+w,y-h),point(i,x-w,y-h)];
  for(let i=160;i<lip;i+=span){
    const reach=Math.max(24,wall[Math.min(wall.length-1,Math.round(i/10))]||24);
    const j=Math.min(lip,i+span);
    const short=reach<160;
    const drop=short?67:Math.min(325,reach*.62+65);
    const brace=(t)=>{
      const x=W-1-(reach+35)*t,y=-2-drop*t*t;
      const r=4+6*t;
      return [point(i,x,y,-r),point(i,x,y,r),point(i,x,y-10-13*t,r),point(i,x,y-10-13*t,-r)];
    };
    if(short || i<air){
      const pieces=LITE?3:6;
      for(let k=0;k<pieces;k++)join(6,brace(k/pieces),brace((k+1)/pieces));
    }
    if(!short){
      post(i,0,-drop*.66,-3,9,10,1,.72);
      post(i,0,-drop*.66-8,-drop*.66,11,12,2,.85);
    }
    const steps=LITE?4:7;
    let prev;
    for(let k=0;k<=steps;k++){
      const t=k/steps,r=Math.round(i+t*(j-i));
      const section=girder(r,0,-3-52*(2*t-1)**2,5.1,8);
      if(prev)join(1,prev,section);
      prev=section;
    }
  }
  for(let i=air;i<=lip;i+=6){
    for(const side of [-1,1]){
      post(i,side*(W+2.45),-1,14,.61,.61,2);
      post(i,side*(W+2.45),13.61,13.89,3.92,.74,2);
      post(i,side*(W+2.45),13.3,14.6,1.19,1.19,3,.38);
      pennant(i,side,W+2.45,13.68,9.35,-.32);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('surface',new T.Float32BufferAttribute(marks,3));
  g.setIndex(idx);
  return g;
}

export class SkyRoad {
  constructor(near,far,uCO){
    this.u={...U,uCO,uSc:{value:150},roadTime:{value:0},riderAt:{value:-1},
      runwayAt:{value:0},takeoff:{value:0},halfRoad:{value:17}};
    const empty=new T.BufferGeometry();
    this.m=[near,far].map((scene,i)=>{
      const m=new T.Mesh(empty,new T.ShaderMaterial({uniforms:this.u,side:T.DoubleSide,
        vertexShader:vertex,fragmentShader:fragment.replace('KEEP',i?'<':'>=')}));
      m.visible=false;
      m.frustumCulled=false;
      scene.add(m);
      return m;
    });
  }
  build(P,n,W,air,lip,wall){
    const g=masonry(P,n,W,air,lip,wall);
    const old=this.m[0].geometry;
    this.m[0].geometry=this.m[1].geometry=g;
    old.dispose();
    this.u.halfRoad.value=W;
    this.u.runwayAt.value=air*10;
    this.u.takeoff.value=lip*10;
  }
  set visible(v){this.m[0].visible=this.m[1].visible=v;}
  step(dt,s){
    this.u.roadTime.value+=dt;
    this.u.riderAt.value=s<0?-1:s*10;
  }
}
