// The old works. Geometry is authored in survey coordinates (u,height,v).
// Skin, internal structure, growth and the running surface share one batch.
import * as T from '../vendor/three.module.min.js';
import {RELIC} from './relicmap.js';
import {LITE,patch,U} from './shared.js';
const {sin:S,cos:C,PI,hypot}=Math,tau=PI*2;
const rand=i=>{const v=S(i*87.21+42)*7634.12;return v-Math.floor(v);};
const shell=0xe2dbc1,ivory=0xfaf3da,steel=0x56626a,copper=0xac653d,glass=0x1b424c,
  light=0x48edff,soil=0x69513b,grass=0x81ac35,moss=0x496f29,bark=0x593e2b;
const palette=new Map();
const add=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
const unit=a=>{const m=hypot(...a)||1;return a.map(x=>x/m);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
class Forge{
  constructor(plan,lod){
    this.plan=plan;this.lod=lod;this.hi=lod===2;this.limit=[350,2500,LITE?6000:14000][lod];
    this.i=[];this.p=[];this.colors=[];this.anchors=[];this.edges=[];
  }
  get left(){return this.limit-this.i.length/3;}
  vertex(p,col,tag=0){
    let c=palette.get(col);if(!c){c=new T.Color(col);palette.set(col,c);}
    this.colors.push(c.r,c.g,c.b,col===light?1:tag);
    return this.p.push(p[0],p[1],-p[2])/3-1;
  }
  face(a,b,c,d,col,tag=0){
    const n=this.vertex(a,col,tag);this.vertex(b,col,tag);this.vertex(c,col,tag);
    this.i.push(n,n+1,n+2);
    if(d){this.vertex(d,col,tag);this.i.push(n,n+2,n+3);}
    if((tag===4||tag===2||tag===7)&&d){
      for(let i=0;i<4;i++)this.colors[(n+i)*4+3]=tag+i*.1;
    }
  }
  // Sweep a continuous cross section along a centreline. Fix its binormal
  // for planar arches to keep the flutes aligned at the crown.
  sweep(path,r,col,n=6,ref=null,caps=false,flat=1){
    let prev;
    if((typeof r==='number'?r:r[0])>3.5)for(let j=1;j<path.length;j++){const R=(typeof r==='number'?r:r[j])*.62,e=add(path[j],path[j-1],-1),l=hypot(e[0],e[2])||1;if(l<Math.abs(e[1])*.7)continue;const s=[-e[2]/l*R,-R*.45/.62,e[0]/l*R];for(const k of [-1,1]){const o=[s[0]*k,s[1],s[2]*k];this.edges.push([add(path[j-1],o),add(path[j],o)]);}}
    for(let j=0;j<path.length;j++){
      const p=path[j],axis=unit(add(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)],-1));
      let e=ref||prev||[0,0,1];
      if(hypot(...cross(axis,e))<.01)e=[1,0,0];
      const b=unit(cross(axis,e)),a=cross(b,axis);prev=a;
      const R=typeof r==='number'?r:r[j],first=this.p.length/3;
      for(let k=0;k<n;k++){
        const t=tau*k/n;
        this.vertex(add(add(p,a,R*C(t)*flat),b,R*S(t)),col);
      }
      if(j)for(let k=0;k<n;k++){
        const x=first+k,y=first+(k+1)%n;
        this.i.push(x-n,x,y,y,y-n,x-n);
      }
    }
    if(caps)for(const k of [0,1]){
      const idx=this.vertex(k?path.at(-1):path[0],col),base=idx-n-(k?1:(path.length-1)*n);
      for(let j=0;j<n;j++)this.i.push(idx,base+(j+k)%n,base+(j+1-k)%n);
    }
  }
  bar(a,b,r,R,col,n=5,caps=false){this.sweep([a,b],[r,R],col,n,null,caps);}
  box(x,y,z,w,h,d,col,grade=0,lean=0){
    const p=(a,b,c)=>[x+a*w*.5+lean*b,y+b*h+c*d*.5*grade,z+c*d*.5];
    const a=p(-1,0,-1),b=p(1,0,-1),c=p(1,0,1),d0=p(-1,0,1);
    const A=p(-1,1,-1),B=p(1,1,-1),D=p(-1,1,1),E=p(1,1,1);
    this.face(a,b,B,A,col);this.face(c,d0,D,E,col);this.face(b,c,E,B,col);this.face(d0,a,A,D,col);
    this.face(A,B,E,D,col);
    if(y+h>7&&w>6&&d>6)for(const [k,l,X,Z] of [[A,B,0,-1],[B,E,1,0],[E,D,0,1],[D,A,-1,0]])this.edges.push([add(k,[X*.35,.2,Z*.35]),add(l,[X*.35,.2,Z*.35])]);
    if(y>0)this.face(a,d0,c,b,col);
  }
  plant(x,y,z,size=1){this.anchors.push([x,y,z,size]);}
  done(){
    if(this.left<0)throw Error(this.plan.id+' exceeds relic budget by '+(-this.left));
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('aFinish',new T.Float32BufferAttribute(this.colors,4));
    g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
}
function track(g){
  const decks=g.plan.decks;
  for(let i=0;i<decks.length;i++){
    const q=decks[i],{w,d,a,h0,h1,u,v,boost}=q,s=S(a),c=C(a);
    // Bisect each turn so the fascia and copper inlay meet at a common edge.
    const prev=decks[i-1],next=decks[i+1];
    const start=prev&&prev.h1===h0?Math.tan((prev.a-a)*.5):0;
    const end=next&&next.h0===h1?Math.tan((next.a-a)*.5):0;
    const p=(x,t,y=0)=>{
      const along=d*(t-.5)-x*(start*(1-t)+end*t);
      return [u+c*x+s*along,h0+(h1-h0)*t+y,v-s*x+c*along];
    };
    const W=w/2;
    g.face(p(-W,0),p(W,0),p(W,1),p(-W,1),boost?copper:0xb4b59c,2);
    if(!g.lod)continue;
    for(const k of [-1,1]){
      const x=k*W;
      g.face(p(x,0),p(x,1),p(x,1,-1.8),p(x,0,-1.8),shell);
      g.face(p(x,0,-1.8),p(x,1,-1.8),p(x*.78,1,-2.6),p(x*.78,0,-2.6),steel);
      g.face(p(x*.93,0,.066),p(x*.93,1,.066),p(x*.88,1,.066),p(x*.88,0,.066),boost?light:copper);
      if(g.hi&&d>15)g.plant(...p(x,.35,-.2),.65);
    }
    g.face(p(-W*.78,0,-2.6),p(-W*.78,1,-2.6),p(W*.78,1,-2.6),p(W*.78,0,-2.6),steel);
    if(boost)for(let j=0;j<3;j++)for(const k of [-1,1]){
      const t=.45+j*.18;
      g.face(p(k*.68*W,t,.08),p(0,t+.075,.08),p(0,t+.108,.08),p(k*.68*W,t+.033,.08),ivory);
    }
  }
}
function ring(g){
  const N=g.lod?32:16,n=g.hi?16:g.lod?10:6;
  const at=(t,r=66,z=0)=>[r*S(t),r*C(t)-10,11*C(t)+z];
  for(const [a,b] of [[-1.73,.33],[.77,1.73]]){
    const m=Math.ceil((b-a)*N/3),path=Array.from({length:m+1},(_,i)=>at(a+(b-a)*i/m));
    g.sweep(path,7.8,shell,n,[0,0,1],true);
    if(!g.lod)continue;
    for(const k of [-1,1]){
      const arc=path.map(p=>add(p,[0,0,k*7.53]));
      g.sweep(arc,1.21,steel,5,[0,0,1]);
      g.sweep(arc.map(p=>add(p,[0,0,k*1.14])),.22,light,4,[0,0,1]);
    }
    for(let i=0;i<m;i+=3){
      const t=a+(b-a)*i/m;
      g.bar(at(t),at(t+.022),8.36,8.36,copper,10);
      g.plant(...at(t,71),2);
    }
    const t=a<0?b:a,dir=a<0?1:-1;
    for(let j=-2;j<=2;j++)g.bar(at(t,66+2*j),at(t+dir*(.054+.115*rand(j)),66+2*j),.79,.43,steel);
  }
}
function hand(g){
  const n=g.lod?9:4;
  g.box(0,-14,6,49,49,45,steel);
  g.box(0,30,8,51,6.9,45,shell);
  for(const k of [-1,1]){
    g.bar([k*12,-13,-94],[k*15,27,-16],11,13,shell,n);
    if(g.lod)for(let j=0;j<8;j++){
      const p=[k*(12+j*.37),-7+j*4.5,-82+j*9];
      g.bar(p,add(p,[0,.84,1.65]),12.2,12.3,j%3?steel:copper,9);
    }
    for(let j=0;j<2;j++){
      const x=k*(13+13*j),z=34-5*j,y=68-j*13-(k<0?4:0);
      const path=[[x*.77,24,19],[x,41,z],[x+k*2,y-10,z+6],[x-k*2,y,z+2]];
      g.sweep(path,[7,6,5,3],shell,n,null,true);
      if(g.lod)for(let i=1;i<3;i++){
        const p=path[i];g.bar(add(p,[-6,0,0]),add(p,[6,0,0]),5,5,steel,10,true);
        g.bar(add(p,[6*k,0,0]),add(p,[6.6*k,0,0]),3,3,copper,10,true);
      }
      g.plant(...path[3],.75);
    }
  }
  g.sweep([[-18,9,0],[-36,32,-3],[-41,47,7],[-36,51,14]],[10,9,7,5],shell,n,null,true);
  g.plant(-16,36.9,5,2.35);g.plant(19,36.9,-7,1.66);
}
function dish(g){
  const N=g.lod?32:14,p=(i,r,y)=>[r*S(tau*i/N),y+r*(.13*S(tau*i/N)+.043*C(tau*i/N)),r*C(tau*i/N)];
  const rings=[[0,1.7],[17,3],[31,8],[42,15.88],[47,14.5],[36,3],[12,-14]];
  for(let j=1;j<rings.length;j++)for(let i=0;i<N;i++){
    const a=rings[j-1],b=rings[j];
    g.face(p(i,...a),p(i+1,...a),p(i+1,...b),p(i,...b),j===4?copper:j===5?steel:shell);
    if(j===2&&g.lod){
      const t=tau*i/N,u=tau*(i+1)/N;
      g.face([0,4.24,0],[18*S(t),4.24,18*C(t)],[18*S(u),4.24,18*C(u)],null,0x469692,3);
      if(i%2===0)g.bar(p(i,15,2.7),p(i,38,13),.49,.28,steel,5);
      if(i%3===0)g.plant(...p(i,32,9),1.6);
    }
  }
}
function ribs(g,bone){
  const count=bone?10:11,x=bone?42:30;
  for(let i=0;i<count;i++){
    const f=i/(count-1),z=(i-(count-1)/2)*(bone?23:17);
    const q=g.plan.decks.find(d=>Math.abs(z-d.v)<=d.d/2);
    const y=bone?q.h0+(q.h1-q.h0)*((z-q.v)/q.d+.5)-3.54:38+16*S(f*PI);
    for(const k of [-1,1]){
      const path=[[x*k,-14,z],[k*(x+4),y*.47,z-3],[k*x*.72,y*.86,z-4],[k*(bone?5:1),y,z]];
      if(!g.lod)path.splice(1,1);
      g.sweep(path,bone?[4,3.7,3.1,2.8]:[4.3,4,3.6,3],i%3||bone?shell:copper,g.lod?7:3);
      if(g.lod){
        const p=path[1];
        g.bar(add(p,[0,-1,0]),add(p,[0,1,0]),5.1,4.96,bone?soil:steel,7);
        g.plant(...path[2],1.31);
      }
    }
    if(bone&&g.lod)g.box(0,y-7,z,12,6,14,ivory);
    else if(g.lod)g.box(0,y-2,z,10,6,10,steel);
  }
}
function drill(g){
  const p=z=>[0,9.5+z*.25,z],n=g.lod?16:7;
  g.bar(p(-69),p(60),15,14,steel,n,true);
  for(let i=0;i<6;i++){
    const z=-60+i*20;
    g.bar(p(z),p(z+16),16,16,i%3?shell:copper,n);
    if(g.lod){
      g.bar(p(z+17),p(z+18),15.65,15.65,light,n);
      g.plant(i%2?12:-12,22+z*.25,z+8,1.74);
    }
  }
  for(let j=0;j<3;j++)g.bar(p(59+j*7),p(64+j*7),17-j*4,14-j*4,shell,n,true);
  if(g.lod)for(let i=0;i<12;i++){
    const a=tau*i/12;
    g.bar([14*S(a),23.5+14*C(a),58],[17*S(a+.22),29+17*C(a+.22),67],2.56,.07,copper,5);
  }
}
function walker(g){
  for(const k of [-1,1])for(const l of [-1,1]){
    const knee=[34*k,18,30*l],foot=[39*k,-14,29*l];
    g.sweep([foot,knee,[19*k,32,16*l]],[8,6,9],shell,g.lod?10:5);
    if(g.lod){
      g.bar(add(knee,[0,0,-8]),add(knee,[0,0,8]),7.1,7.1,steel,12,true);
      g.bar(add(knee,[0,0,8]),add(knee,[0,0,9]),4,4,copper,10,true);
      for(let j=0;j<3;j++)g.sweep([[19*k,29,9*l],[22*k,9+j*3,7*l],[32*k,17,27*l]],.55,steel,5);
      g.plant(21*k,35.8,17*l,2.1);
    }
  }
  g.box(0,23,0,56,11,55,steel);g.box(0,32,0,61,3.89,57,shell);
  if(g.lod)for(const k of [-1,1]){
    g.box(k*27,26,0,4,4,45,glass);g.box(k*29,30,0,.3,.48,42,light);
    for(let i=-3;i<=3;i++)g.box(k*25,35.9,7*i,7,3.4,5.4,copper);
  }
}
function mast(g){
  const p=y=>[-y*.112,y,0],n=g.lod?13:5;
  g.bar(p(-14),p(218),16,9,steel,n,true);
  for(let i=0;i<7;i++){
    const y=19+i*30,r=27-i;
    g.bar(p(y),p(y+7),r,r-2,shell,n,true);
    if(g.lod){
      g.bar(p(y-1.4),p(y),r-.8,r-.8,copper,n);
      g.bar(p(y+7),p(y+7.8),r-4,r-4,light,n);
      for(let j=0;j<4;j++)g.plant(...add(p(y+7),[S(j*1.57)*16,0,C(j*1.57)*16]),1.62);
    }
  }
  if(g.lod)for(let j=0;j<8;j++){
    const a=j*2.4,r=30+j;
    g.sweep([[-19+14*S(a),176,14*C(a)],[r*S(a),127,r*C(a)],[r*S(a),42,r*C(a)],[r*1.28*S(a),-14,r*1.28*C(a)]],.45+.1*j,steel,5);
  }
}
function pods(g){
  const n=g.lod?11:4;
  for(const q of g.plan.solid){
    const {u:x,v:z,r,y1:h}=q;
    const p=(j,i)=>[x+r*S(i*tau/n)*[.81,1,.81,.08][j],[-14,h*.38,h*.78,h][j],z+r*C(i*tau/n)*[.81,1,.81,.08][j]];
    for(let j=0;j<3;j++)for(let i=0;i<n;i++){
      if(z%3&&i<3&&j>0)continue;
      g.face(p(j,i),p(j,i+1),p(j+1,i+1),p(j+1,i),j===1?0xbabca9:shell);
    }
    if(g.lod){
      g.bar([x,h*.36,z],[x,h*.41,z],r+.16,r+.16,copper,n);
      g.bar([x,-2,z],[x,h*.45,z],r*.48,r*.48,z%3?glass:light,n,true);
      g.plant(x,h*.41,z+r,1);
    }
  }
}
function skull(g){
  const n=g.lod?10:4;
  for(const k of [-1,1]){
    const jaw=[ [18*k,-14,-51],[20*k,3,-48],[24*k,7,-8],[31*k,19,16],[29*k,26,34] ];
    g.sweep(jaw,[5,5,6,8,6],ivory,n);
    const horn=[[k*25,31,14],[k*39,44,8],[k*41,54,1],[k*30,67,-4]];
    if(k<0)horn.pop();
    g.sweep(horn,[8,6,4,.1],0xb69a74,n,null,true);
    g.sweep([[k*20,17,-49],[k*21,21,-10],[k*27,31,7],[k*22,34,32],[k*5,34,36]],[3.5,5,6,6,5],shell,n);
    if(g.lod){
      for(let j=0;j<8;j++){
        const z=-47+j*5.7,x=(21+j*.35)*k;
        g.bar([x,4,z],[x-k,9+rand(j)*4,z-.6],2.22,.26,ivory,6);
        g.bar([x,17+j*.62,z],[x-k,13+j*.62,z-.6],1.97,.16,ivory,6);
      }
      g.sweep([[k*3,28,33],[k*11,36,38],[k*23,33,36],[k*27,21,28],[k*23,12,21]],3.1,ivory,9);
      g.plant(k*22,38,18,2.3);g.plant(k*25,9,-6,1.55);
    }
  }
  g.box(0,-14,22,6,50,29,shell);
  g.box(0,31,22,53,7.92,31,ivory,.017);
  g.box(0,18,-21,41,5,53,shell,.065);
  if(g.lod){
    g.bar([0,20,-47],[0,32,7],5.1,7.61,ivory,12);
    g.plant(-9,39,21,2.13);
  }
}
function block(g){
  const tilt=Math.tan(PI/15);
  for(const k of [-1,1]){
    g.box(25*k,-18,0,29,40,120,steel,tilt);
    if(g.lod)for(let i=0;i<6;i++){
      const y=-6+i*6.8,x=k*(26+.87*i);
      g.box(x,y,0,32,4.9,120,glass,tilt);
      g.box(x,y+4.9,0,36,1.7,121,shell,tilt);
      for(let j=-5;j<=5;j++){
        const z=j*10;
        g.box(x+k*16,y+z*tilt,z,1.04,4.93,.89,j%4?steel:copper,tilt);
        if(j%2===0&&y+6.6+z*tilt>0)g.plant(x+k*17,y+6.6+z*tilt,z,1.82);
      }
    }
  }
  g.box(0,13,0,23,8,120,steel);
  g.box(0,21+60*tilt,0,83,2.66,120,glass,tilt);
  g.box(0,23.7+60*tilt,0,96,3.22,120,shell,tilt);
  if(g.lod)for(let j=-3;j<=3;j++){
    const x=20+7*S(j*5),z=j*16,y=27+(z+60)*tilt;
    g.plant(x,y,z,2.83);g.plant(-x,y,z,2.4);
  }
}
const designs={ring,hand,dish,spine:g=>ribs(g,false),drill,walker,mast,pods,skull,block,skeleton:g=>ribs(g,true)};
// Plant pockets grow from actual joints and terrace edges. Cards have
// serrated silhouettes in the shader; major trunks and vines are solid.
function crown(g,p,r,col){
  const x=p[0],y=p[1],z=p[2];
  for(let j=0;j<3;j++){
    const a=PI*j/3,X=r*C(a),Z=r*S(a),Y=r*.86;
    g.face([x-X,y-Y,z-Z],[x+X,y-Y,z+Z],[x+X,y+Y,z+Z],[x-X,y+Y,z-Z],col,4);
  }
}
function garden(g,p,i,rich){
  const [x,y,z,s]=p,t=rand(i*9.81),R=s*(1.25+.4*t);
  const a=i*2.4;
  // Roots grip the shell and break into a fringe over the lip.
  g.bar([x,y-1.43*s,z],[x,y+.32*s,z],R*1.34,R,soil,5);
  g.bar([x,y+.32*s,z],[x,y+.65*s,z],R*1.12,R*.77,grass,5,true);
  for(let j=0;j<(rich?6:2);j++){
    const k=a+j*1.37,D=R*(.8+rand(j+i)*.5),X=x+D*C(k),Z=z+D*S(k);
    const b=add(p,[D*.63*C(k),.54*s,D*.63*S(k)]);
    const lower=[X+.44,y-(.91+rand(i*9+j)*4.6)*s,Z-.28];
    g.face(b,add(b,[.86,0,.32]),add(lower,[.16,0,.08]),lower,j%2?grass:moss,5);
    const f=rand(i*43+j),u=add(b,[.34*C(k),s*(.48+f),.43*S(k)]);
    g.face(b,add(b,[.29,.36,.35]),u,add(b,[-.3,.31,-.17]),j%3?grass:0xb4c850,6);
    if(j===2||j===4)crown(g,u,.29+f*.23,i%2?0xffbf50:0xffdea1);
  }
  if(!rich)return;
  const base=[x,y+.45*s,z],middle=add(base,[C(a)*s,2.6*s,S(a)*s]),high=add(middle,[-.64*s,1.81*s,.61*s]);
  g.sweep([base,middle,high],[.34*s,.18*s,.065*s],bark,5);
  for(let j=0;j<4;j++){
    const angle=a+2.4*j,tip=add(middle,[1.67*s*S(angle),s*(.74+.45*j),1.53*s*C(angle)]);
    g.bar(middle,tip,.17*s,.04*s,bark,4);
    crown(g,tip,s*1.9,[0x487031,0x609538,0x91ad3b,0xb6c651][j]);
    crown(g,add(tip,[.72*s,.9*s,.43*s]),s*1.11,0x96b947);
  }
  if(i%3===0){
    g.bar(middle,add(middle,[0,.32*s,0]),.31*s,.68*s,bark,7);
    for(let j=0;j<6;j++){
      const v=[.7*s*S(j),.12,.66*s*C(j)];
      g.bar(add(middle,v),add(add(middle,[0,.43*s,0]),v,-.91),.052,.031,soil,3);
    }
  }
}
// ivy that hangs from every rim: one cloth of leaves for each stretch, cut to its ragged shape in the picture
function curtains(g){
  const share=g.left-(g.hi?g.limit*.34:g.limit*.30),runs=[];let n=0;
  const hang=(a,b,most)=>{const l=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),m=Math.max(1,Math.round(l/(g.hi?14:34)));runs.push([a,b,m,most]);n+=m*2;};
  for(const q of g.plan.decks){const s=S(q.a),c=C(q.a);for(const k of [-1,1]){const x=k*(q.w*.5+.12),at=t=>[q.u+c*x+s*q.d*(t-.5),q.h0+(q.h1-q.h0)*t+.12,q.v-s*x+c*q.d*(t-.5)];hang(at(0),at(1),10);}}
  for(const [a,b] of g.edges)hang(a,b,15);
  const keep=Math.min(1,share/Math.max(n,1));let i=0;
  for(const [a,b,m,most] of runs)for(let j=0;j<m;j++){
    const r=rand(i++*1.7+3);if(r>keep*.86||g.left<40)continue;
    const p=mix(a,b,j/m),e=mix(a,b,(j+1)/m),L=k=>-Math.min(most*(.55+.6*rand(i*2.3)),Math.max(1.4,k[1]+3));
    if(p[1]<2.5&&e[1]<2.5)continue;
    g.face(add(p,[0,L(p),0]),add(e,[0,L(e),0]),e,p,i%3?moss:grass,7);
  }
}
function reclamation(g){
  const id=g.plan.id,hi=g.hi;curtains(g);
  // Turf strips define the track shoulders without blocking tyres.
  for(const q of g.plan.decks){
    if(g.left<110)break;
    const s=S(q.a),c=C(q.a);
    const p=(x,t,y)=>[q.u+c*x+s*q.d*(t-.5),q.h0+(q.h1-q.h0)*t+y,q.v-s*x+c*q.d*(t-.5)];
    for(const k of [-1,1]){
      const W=k*q.w*.5;
      for(let i=0;i<4;i++){
        const t=i*.25;
        g.face(p(W,t,.083),p(W*.953,t,.083),p(W*.96,t+.21,.083),p(W,t+.23,.083),i%2?grass:moss,6);
      }
      if(!hi)continue;
      const n=Math.min(24,Math.ceil(q.d/3));
      for(let j=0;j<n;j++){
        const t=(j+.21)/n,b=p(W,t,.1);
        g.face(b,p(W,t+.57/n,.08),p(W*1.06,t+.43/n,.55+rand(j)*.62),null,grass,6);
      }
      if(q.d>24&&g.left>300){
        for(let j=1;j<4;j++){
          const t=j/4;
          if(q.h0+(q.h1-q.h0)*t<4)continue;
          const from=p(W*.82,t,-2),base=p(W*.82,t,0);
          base[1]=-14;
          if(id==='mast'||id==='ring'||id==='spine'||id==='skeleton'||id==='walker'&&q.h0>0)continue;
          g.bar(base,from,.94,.68,steel,6);
        }
      }
    }
  }
  if(hi){
    // Exposed collars and cooling fins at the fracture lines.
    if(id==='ring'){
      for(let j=0;j<28;j++){
        const t=-1.42+j*.103;
        if(t>.3&&t<.8)continue;
        const at=(r,z)=>[r*S(t),r*C(t)-10,11*C(t)+z];
        g.bar(at(60,-4),at(60,4),1.56,1.56,steel,6,true);
        g.plant(...at(72,1),1.5);
      }
    }else if(id==='mast'){
      for(let i=0;i<7;i++){
        const y=19+30*i;
        for(let j=0;j<10;j++){
          const a=j*tau/10,p=[-.112*y+16*C(a),y-4,16*S(a)];
          g.bar(p,add(p,[6*C(a),4,6*S(a)]),1.18,.84,copper,5);
        }
      }
    }else if(id==='drill'){
      for(let j=0;j<10;j++){
        const a=tau*j/10;
        if(C(a)>.77)continue;
        const at=t=>[16.35*S(a),9.5+t*.25+16.35*C(a),t];
        g.bar(at(-55),at(54),.48,.46,j%2?steel:copper,8);
      }
    }else if(id==='block'){
      for(const k of [-1,1])for(let j=-4;j<=4;j++){
        const z=j*13,y=37+z*.21256;
        g.box(k*44,y-2,z,3.3,3,9,glass,.21256);
        g.box(k*44,y+1,z,3.45,.24,9,light,.21256);
      }
    }
  }
  // Distribute the growth budget over the entire silhouette.
  const list=g.anchors;
  const room=Math.floor(g.left/(hi?224:54));
  const count=Math.min(room,list.length);
  for(let i=0;i<count;i++){
    if(g.left<(hi?224:54))break;
    garden(g,list[Math.floor(i*list.length/count)],i,hi&&i%3!==1);
  }
  if(!hi)return;
  for(let i=0;i<g.plan.solid.length&&g.left>112;i++){
    const q=g.plan.solid[i];if(q.y0>0)continue;
    const r=q.r||Math.min(q.w,q.d)*.5;
    for(let j=0;j<3;j++){
      const a=2.4*j+i,base=[q.u+r*C(a),-2.46,q.v+r*S(a)];
      g.bar(base,add(base,[.53,4.72,1]),4.76,2.42,soil,6);
      g.bar(add(base,[.53,4.72,1]),add(base,[.77,5.44,1]),2.5,.57,moss,6,true);
    }
  }
}
function geometry(plan,lod){
  const g=new Forge(plan,lod);
  track(g);designs[plan.id](g);if(lod)reclamation(g);
  return g.done();
}
function finish(){
  return patch(new T.MeshLambertMaterial({side:T.DoubleSide}),{
    key:'relicPorcelain',ink:true,
    vhead:'attribute vec4 aFinish;varying vec4 vSurface;varying vec3 vSite;varying vec2 vLeaf;varying float vBig;',
    begin:'vec3 transformed=position;vBig=length(instanceMatrix[1].xyz);vSurface=aFinish;vSite=position;float iLeaf=floor(fract(aFinish.w)*10.+.5);vLeaf=vec2(iLeaf==1.||iLeaf==2.?1.:-1.,iLeaf>=2.?1.:-1.);',
    fhead:'varying vec4 vSurface;varying vec3 vSite;varying vec2 vLeaf;varying float vBig;',
    color:`
      vec2 uvR=vec2(vSite.x+vSite.z,vSite.y);
      vec2 patina=texture2D(uNoise,uvR*vec2(.092,.013)).rg;
      float fleck=texture2D(uNoise,vSite.xz*.041+vSite.y*.029).g;
      vec3 pigment=vSurface.rgb;
      vec3 faceN=normalize(cross(dFdx(vSite),dFdy(vSite))+vec3(0.,1e-9,0.)),wide=vSite*vBig;
      float drift=texture2D(uNoise,wide.xz*.0112+wide.y*.006).r,leafy=texture2D(uNoise,vec2(wide.x+wide.z*.91,wide.y+wide.z*.23)*.135).g;
      vec3 turf=mix(vec3(.036,.118,.012),vec3(.135,.315,.030),smoothstep(.28,.72,leafy*.7+drift*.3));
      // single leaves, only where he stands close enough to see them: two layers, one leaf to a cell
      float leafK=1.,nearK=1.-smoothstep(.012,.075,max(length(dFdx(wide)),length(dFdy(wide))));
      if(nearK>.01){
        vec2 uvW=abs(faceN.y)>.7?wide.xz:abs(faceN.x)>abs(faceN.z)?wide.zy:wide.xy;float lit=.40+.30*leafy;
        for(int i=0;i<2;i++){
          vec2 gW=uvW*(i==0?1.55:2.1)+float(i)*vec2(.37,.61),idW=mod(floor(gW),289.),hW=fract(sin(vec2(dot(idW,vec2(127.1,311.7)),dot(idW,vec2(269.5,183.3))))*437.585);
          float aW=hW.x*6.283,ca=cos(aW),sa=sin(aW);vec2 pW=fract(gW)-.5;pW=vec2(ca*pW.x-sa*pW.y,sa*pW.x+ca*pW.y);
          float edge=length(pW*vec2(1.,1.65+.7*pW.x));lit=mix(lit,(.72+.75*hW.y)*(1.-.32*smoothstep(.035,.0,abs(pW.y)))*(1.12-.5*edge),smoothstep(.47,.43,edge));
        }
        leafK=mix(1.,lit*1.12,nearK);turf*=leafK;
      }
      if(vSurface.w<.5){
        float rust=smoothstep(.58,.87,patina.x*.76+fleck*.29);
        pigment=mix(pigment,vec3(.36,.121,.041),rust*.67);
        float mossK=1.-smoothstep(.5,6.,vSite.y-3.*patina.y);
        pigment=mix(pigment,vec3(.094,.169,.036)*leafK,mossK*.81);
        float seam=smoothstep(.468,.484,abs(fract(vSite.y*.21+.06*patina.x)-.5));
        pigment*=1.-.30*seam*(1.-abs(faceN.y));
        float lawn=smoothstep(.40,.74,faceN.y)*smoothstep(.33,.40,drift*.66+leafy*.42);
        float strand=texture2D(uNoise,vec2((wide.x+wide.z*.83)*.0175,wide.y*.0031+.37)).r;
        float climb=strand*1.10+(leafy-.5)*.50+.27*(1.-smoothstep(0.,11.,vSite.y))-.10*smoothstep(-.2,-.8,faceN.y);
        float ivyK=smoothstep(.66,.70,climb);
        pigment=mix(pigment,turf*(.62+.62*leafy),max(lawn,ivyK));
        pigment*=1.-.35*smoothstep(.60,.655,climb)*(1.-ivyK)*(1.-lawn);
      }else if(vSurface.w>1.5&&vSurface.w<2.5){
        float bank=abs(vLeaf.x);
        float encroach=smoothstep(.56,.94,bank+fleck*.44+patina.g*.15-.24);
        pigment=mix(pigment,vec3(.112,.22,.034),encroach);
        float worn=texture2D(uNoise,vSite.xz*.0127).r,grit=texture2D(uNoise,vSite.xz*.23).g;
        vec3 stone=mix(vec3(.235,.225,.175),vec3(.43,.405,.31),worn*.75+fleck*.35)*(.80+.36*grit);
        float joint=smoothstep(.462,.482,abs(fract(vSite.z*.143+.02*patina.x)-.5)),split=1.-smoothstep(.012,.030,abs(bank-.44));
        stone*=1.-.42*max(joint,split*.8);
        float arrow=step(.80,fract((vSite.z-bank*7.)*.0476))*step(bank,.34)*smoothstep(.30,.52,worn+.35*grit);
        stone=mix(stone,vec3(.86,.80,.60),arrow*.62);
        stone=mix(stone,vec3(.62,.215,.055),(1.-smoothstep(.030,.045,abs(bank-.70)))*smoothstep(.22,.42,fleck+.3*grit)*.85);
        stone=mix(stone,vec3(.205,.135,.070),(1.-smoothstep(.02,.085,abs(bank-.13)))*.42*smoothstep(.25,.6,worn+grit*.3));
        pigment=mix(stone*.62,vec3(.095,.19,.026)*(.8+.5*grit),encroach);
      }
      if(vSurface.w>6.9){
        float cx=wide.x+wide.z*.83,fall=texture2D(uNoise,vec2(cx*.0130,.21)).r*1.05+texture2D(uNoise,vec2(cx*.083,.6)).g*.62-.38,down=.5-.5*vLeaf.y;
        if(down>fall+(leafy-.5)*.55||leafy>.80-.25*down)discard;
        pigment=turf*(.55+.95*leafy)*(1.12-.45*down);
      }else if(vSurface.w>3.9&&vSurface.w<4.5){
        float r2=dot(vLeaf,vLeaf);
        if(r2+.19*sin(vLeaf.x*14.)*sin(vLeaf.y*11.)+.18*fleck>1.)discard;
        pigment*=.78+.35*vLeaf.y+.36*sqrt(max(0.,1.-r2));
      }else if(vSurface.w>4.9&&vSurface.w<5.1){
        if(fleck>.73)discard; pigment*=.56+.76*fleck;
      }else if(abs(vSurface.w-3.)<.1){
        float waveR=texture2D(uNoise,vSite.xz*.037+uT*vec2(.018,-.009)).g;
        pigment+=vec3(.37,.66,.62)*smoothstep(.62,.81,waveR);
      }
      diffuseColor.rgb=pigment*(.85+.23*patina.g);`,
    light:`if(abs(vSurface.w-1.)<.1)outgoingLight+=vec3(.053,.71,.88)*(.63+.32*sin(uT*1.36+vSite.y*.26));
      outgoingLight+=diffuseColor.rgb*(vSurface.w>1.5&&vSurface.w<2.5?.05:.15+.24*max(0.,-faceN.y));`
  });
}
const birdCount=40;
function flock(){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([0,0,-.63,-.96,.28,0,-1.84,.13,.59,-.68,.12,.32,0,0,.61,.68,.12,.32,1.84,.13,.59,.96,.28,0],3));
  geo.setIndex([0,1,3,1,2,3,0,3,4,0,4,5,0,5,7,5,6,7]);
  const m=new T.MeshBasicMaterial({color:0x202730,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    s.uniforms.uT=U.uT;
    s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position;transformed.y+=sin(uT*5.+float(gl_InstanceID)*3.1)*abs(position.x)*.33;');
  };
  const birds=new T.InstancedMesh(geo,m,24*birdCount);
  birds.frustumCulled=false;birds.count=0;birds.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return birds;
}
const MOST=LITE?40:72;
export class Relics{
  constructor(near){
    this.near=near;this.mat=finish();this.sets=new Array(RELIC.length*4);
    this.matrix=new T.Matrix4();this.time=0;this.birds=flock();near.add(this.birds);
  }
  batch(k,l){
    const id=k*4+l;
    if(this.sets[id])return this.sets[id];
    const geo=l===3?this.batch(k,2).geometry:geometry(RELIC[k],l);
    const m=new T.InstancedMesh(geo,this.mat,l===3?4:l===2?10:MOST);
    m.count=0;m.frustumCulled=false;m.visible=false;m.castShadow=l===3;m.receiveShadow=l>0;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.near.add(m);
    return this.sets[id]=m;
  }
  *parts(){
    yield this.birds;
    for(let l=0;l<4;l++)for(let k=0;k<RELIC.length;k++)yield this.batch(k,l);
  }
  update(dt,org,cam,list){
    this.time+=dt;
    const birds=this.birds,M=this.matrix;
    birds.count=0;
    for(let i=0;i<this.sets.length;i++)if(this.sets[i])this.sets[i].count=0;
    for(let i=0;i<list.length&&i<MOST;i++){
      const {x,y,z,yaw,k,s,seed,d,g=1}=list[i];
      if(d>9000)continue;
      const e=d/s;let l=e<150?3:e<460?2:e<1700?1:0;let m=this.batch(k,l);while(l&&m.count>=m.instanceMatrix.count)m=this.batch(k,--l);if(m.count>=m.instanceMatrix.count)continue;
      const c=s*C(yaw),a=s*S(yaw),h=.19*g,X=x-org.x,Y=y-org.y,Z=z-org.z;
      M.set(c,0,a,X,-a*h,s,c*h,Y,-a,0,c,Z,0,0,0,1);
      m.setMatrixAt(m.count++,M);
      if(d>2600)continue;
      const plan=RELIC[k],n=12+Math.floor(rand(seed)*29);
      for(let j=0;j<n;j++){
        const f=rand(j+seed*7),t=this.time*(.083+.041*f)+seed*tau+j*2.4;
        const r=plan.R*s*(.30+f*.42)+13*S(t*.66),H=Y+s*plan.tall+62+125*f+7*S(t*1.7);
        const b=(1.7+f*.9)*(1+Math.min(1.6,d/1300));
        M.set(b*S(t),0,b*C(t),X+r*S(t),0,b,0,H,b*C(t),0,-b*S(t),Z+r*C(t),0,0,0,1);
        birds.setMatrixAt(birds.count++,M);
      }
    }
    for(let i=-1;i<this.sets.length;i++){
      const m=i<0?birds:this.sets[i];if(!m)continue;
      m.visible=m.count>0;
      if(m.visible){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;}
    }
  }
}
