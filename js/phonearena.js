import * as T from '../vendor/three.module.min.js';
import {patch} from './shared.js';

// One atlas, four pixels per metre. All the small screen art is baked once.
const W=160,H=296;
function screens(){
  const data=new Uint8Array(W*H*10*4);
  let base=0,seed=174;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function box(x,y,w,h,c){
    x=Math.round(x);y=Math.round(y);
    for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++){
      const p=4*(base+j*W+i);
      data[p]=c>>16;data[p+1]=c>>8;data[p+2]=c;data[p+3]=255;
    }
  }
  function disc(x,y,r,c){
    for(let j=-r;j<=r;j++){const a=Math.round(Math.sqrt(r*r-j*j));box(x-a,y+j,2*a+1,1,c);}
  }
  const sky=[0x223c67,0x252543,0x63344b,0x123958,0x231f45,0x531c34,0x13162f,0x184965,0x33315c,0x271e42];
  for(let n=0;n<10;n++,base+=W*H){
    box(0,0,W,H,sky[n]);
    for(let j=0;j<110;j++)box(rand()*W,rand()*H,1,1,0x7d83ab);
    disc(117,92,26,n===6?0x37678a:0xb46a55);
    if(n===6){
      for(let i=0;i<96;i++)box(69+i,104-i*.26,2,3,0xad7795);
      disc(50,206,58,0x2b315a);disc(47,212,58,0x171c3b);
    }else for(let x=0;x<W;x++){
      const k=n===9?Math.floor(x/20):n;
      const hill=Math.sin(x*.053)*14+Math.sin(x*.14)*3;
      const y=107+hill,deep=157-18*Math.cos(x*.044);
      if(k===4){
        const top=71+Math.floor(rand()*45);
        if(x%8===0){box(x,top,8,126,0x161932);for(let j=top+3;j<148;j+=5)box(x+2,j,4,2,rand()<.5?0x386494:0x853451);}
      }else if(k===5){
        const h=69+Math.abs(x-55)*1.22+hill*.3;
        box(x,h,1,H,0x9f412e);box(x,h+5+rand()*20,1,H,0x311c2f);
      }else if(k===8){
        box(x,110+14*Math.floor(hill/9),1,H,0x482e63);
      }else{
        box(x,y,1,H,k===2?0xa2523c:k===7?0x417848:0x284065);
        box(x,y+4,1,H,k===2?0x844039:k===7?0x235644:0x182a4a);
      }
      if(k!==4)box(x,k===3?121:deep,1,H,[0x14253b,0x1b2038,0x542941,0x124669,0,0x601e29,0x1d2541,0x16393b,0x232349][k]);
    }
    if(n===1)for(let i=0;i<104;i++)box(48-i*.32+i%32*.55,52+i,3,1,0x93a3d2);
    if(n===3||n===5)for(let j=0;j<220;j++)box(rand()*W,150+rand()*145,rand()*14,1,n===3?0x387a90:0x9b3825);
    if(n===4||n===0)for(let i=0;i<150;i++){
      const x=80+23*Math.sin(i*.034),w=2+i*.49;
      box(x-w,146+i,w*2,1,0x854260);box(x-w+2,146+i,2*w-4,1,0x20213c);
      if(i%17<9)box(x,146+i,2,1,0xaa876e);
    }
    if(n===8)for(let j=0;j<130;j++)box(8*Math.floor(rand()*20),8*Math.floor(21+rand()*16),7,7,0x403461);
    // Status bar, 00:01, message stack, dock.
    const ink=0xafb8cb;
    for(let i=0;i<4;i++)box(16+i*3,14-i*2,2,2+i*2,ink);
    box(128,9,15,7,ink);box(143,11,2,3,ink);box(129,10,13,5,0x17172a);box(130,11,8,3,ink);
    for(const x of [37,57,89,109]){
      box(x,35,15,25,ink);box(x+5,40,5,15,sky[n]);
      if(x===109){box(x,35,15,25,sky[n]);box(x+5,35,5,25,ink);box(x,40,5,5,ink);box(x,55,15,5,ink);}
    }
    box(77,40,5,5,ink);box(77,50,5,5,ink);
    for(let i=0;i<3;i++){
      const y=176+i*23,x=20+i*5;
      box(x,y,160-2*x,20,0x22263e);box(x+2,y,156-2*x,1,0x606785);
      box(x+5,y+4,12,12,[0x90536e,0x417498,0x726499][i]);box(x+10,y+6,2,5,ink);box(x+10,y+12,2,2,ink);
      box(x+22,y+5,49-i*9,3,0x70738f);box(x+22,y+11,81-i*12,2,0x454b65);
    }
    for(let i=0;i<4;i++){
      const x=26+i*30;
      box(x,255,21,21,[0x307365,0x86506b,0x426497,0x564983][i]);
      disc(x+10,265,6,ink);disc(x+10,265,3+i%2,0x3c3759);
      if(i===1){disc(x+19,255,5,0xb03b52);box(x+18,252,2,6,ink);}
    }
    box(61,286,38,2,ink);
  }
  const a=new T.DataTexture(data,W,H*10);
  a.colorSpace=T.SRGBColorSpace;a.magFilter=a.minFilter=T.NearestFilter;a.needsUpdate=true;
  return a;
}
const glass=`
varying vec3 vPhone;
uniform sampler2D lockArt;
uniform vec4 pages;
uniform float damage,phoneTime;
uniform int countMarks;
uniform vec4 warnings[8];
uniform float styles[8];
vec3 screenArt(vec2 p){
  vec2 q=abs(p)-vec2(15.,32.);
  float edge=6.-length(max(q,0.))-min(max(q.x,q.y),0.);
  if(edge<1.2){
    if(edge<.16||abs(edge-.84)<.07)return vec3(.51,.58,.74);
    if(edge>.93)return vec3(.014,.009,.025);
    return vec3(.11,.11,.19)+.05*sin(p.x*.36+p.y*.28);
  }
  vec2 uv=p/vec2(40.,74.)+.5;
  float sheet=pages.x,shine=0.;
  if(pages.z>=0.){
    float seam=pages.w>0.?pages.z:1.-pages.z;
    shine=1.-smoothstep(.002,.042,abs(uv.x-seam));
    if((uv.x-seam)*pages.w>0.)sheet=pages.y;
    uv.x=fract(uv.x-pages.w*pages.z);
  }
  vec3 c=texture2D(lockArt,vec2(uv.x,(sheet+uv.y)*.1)).rgb*.48;
  c+=vec3(.26,.56,.95)*shine;
  if(damage>0.){
    vec2 d=p-vec2(6.,-5.);
    float r=length(d),a=atan(d.y,d.x+.0001)*2.069;
    float line=abs(fract(a+.12*sin(r*1.3)+.23*sin(r*.51+a))-.5)*r;
    float branch=abs(fract(.6*a+r*.096+.056*sin(r*2.))-.5)*9.;
    float l=min(line,branch+max(0.,line-2.));
    if(r<damage*(42.+14.*sin(floor(a)*37.)))c=mix(c,vec3(.39,.55,.8),.58*(1.-smoothstep(.04,.16,l)));
  }
  for(int j=0;j<8;j++){
    if(j>=countMarks)break;
    vec4 m=warnings[j];
    vec2 d=floor((p-m.xy)*5.+.5)*.2;
    float dist=styles[j]==1.?abs(d.y):length(d);
    float border=m.z-dist;
    if(styles[j]==2.)border=min(border,d.y*.58-abs(d.x));
    if(border<0.)continue;
    float live=step(dist,m.z*m.w);
    vec3 hot=mix(vec3(.45,.018,.012),vec3(1.,.11,.008),live);
    if(border<.48||abs(dist-m.z*m.w)<.32)hot=vec3(1.6,.59,.075);
    else if(mod(d.x+d.y-floor(phoneTime*9.)*.2,2.)<.38)hot*=.54;
    c=max(c,hot);
  }
  return c;
}`;
export class PhoneArena{
  constructor(near){
    this.g=new T.Group();near.add(this.g);this.hide();
    const u=this.u={lockArt:{value:screens()},pages:{value:new T.Vector4()},damage:{value:0},phoneTime:{value:0},
      countMarks:{value:0},warnings:{value:Array.from({length:8},()=>new T.Vector4())},styles:{value:new Float32Array(8)}};
    const rim=new T.Shape();
    rim.moveTo(-15,-38);rim.lineTo(15,-38);
    for(let i=0;i<4;i++)rim.absarc(i<2?15:-15,i===0||i===3?-32:32,6,(i-1)*Math.PI/2,i*Math.PI/2,false);
    rim.closePath();
    const shell=new T.ExtrudeGeometry(rim,{depth:3,curveSegments:8,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-3,0);
    this.g.add(new T.Mesh(shell,patch(new T.MeshLambertMaterial({color:0x49495e}),{
      key:'phoneGlass',ink:true,uniforms:u,vhead:'varying vec3 vPhone;',
      begin:'vec3 transformed=position; vPhone=position;',fhead:glass,
      light:'if(vPhone.y>-.0001)outgoingLight=screenArt(vPhone.xz);else if(abs(vPhone.y+.6)<.09||abs(vPhone.y+2.7)<.08)outgoingLight*=2.4;'
    })));
    const pos=[],norm=[],col=[];
    function part(geo,x,y,z,color){
      const a=geo.toNonIndexed().translate(x,y,z).attributes,c=new T.Color(color);
      pos.push(...a.position.array);norm.push(...a.normal.array);
      for(let i=0;i<a.position.count;i++)col.push(c.r,c.g,c.b);
    }
    for(const [x,z,l] of [[21,-12,9],[-21,-14,5],[-21,-7,5]])part(new T.BoxGeometry(.94,1.2,l),x,-1.54,z,0xaaa4c1);
    part(new T.BoxGeometry(14,1.3,15),-10,-3.6,-26,0x37364e);
    for(const [x,z] of [[-13,-29],[-7,-26],[-13,-23]])for(const [r,y,c] of [[2.85,-4.4,0xa5a0ba],[2.46,-4.7,0x121020],[1.52,-4.8,0x293465],[.66,-4.9,0x14122b]])
      part(new T.CylinderGeometry(r,r,.35,20),x,y,z,c);
    const bits=new T.BufferGeometry();
    for(const [key,data] of [['position',pos],['normal',norm],['color',col]])bits.setAttribute(key,new T.Float32BufferAttribute(data,3));
    this.g.add(new T.Mesh(bits,patch(new T.MeshLambertMaterial({vertexColors:true}),{key:'phoneKeys',ink:true})));
  }
  hide(){this.g.visible=false;this.page=null;}
  draw(dt,s){
    if(!s)return this.hide();
    this.g.visible=true;this.g.position.copy(s.at);
    if(this.page!==s.page){this.last=this.page??s.page;this.page=s.page;}
    const u=this.u;
    u.pages.value.set(this.page,this.last,s.swipe??-1,s.dir||1);
    u.damage.value=s.crack||0;u.phoneTime.value=s.t;
    u.countMarks.value=Math.min(8,s.marks?.length||0);
    for(let j=0;j<u.countMarks.value;j++){
      const m=s.marks[j];u.warnings.value[j].set(m.x,m.z,m.r,m.k);u.styles.value[j]=m.kind;
    }
  }
}
