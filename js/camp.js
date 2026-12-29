import * as T from '../vendor/three.module.min.js';
import {patch} from './shared.js';
const V=(...a)=>new T.Vector3(...a), S=Math.sin,C=Math.cos,PI=Math.PI;
import {height} from './terrain.js';
const plum=0x261c38,ink=0x101024,ash=0x594568,oak=0x92523d,cream=0xffdeb0,ice=0x9cddff,gold=0xffac43,scarlet=0xec4353,mint=0x52dfdf;
const Q=new T.Quaternion(),M=new T.Matrix4(),D=new T.Euler(),P=V(),N=V(),scale=V();
const unitBox=new T.BoxGeometry(),orb=new T.SphereGeometry(1,8,5),tube=new T.CylinderGeometry(1,1,1,8),cone=new T.ConeGeometry(1,1,8),Y=V(0,1,0);
class Kit{
  constructor(){this.anchors=[];this.p=[];this.n=[];this.c=[];this.l=[];this.i=[];this.col=new T.Color();}
  shape(g,x,y,z,w,h,d,color,lit=0,rx=0,ry=0,rz=0){
    if(rx!==null)Q.setFromEuler(D.set(rx,ry,rz));
    M.compose(P.set(x,y,z),Q,scale.set(w,h,d));
    const count=this.p.length/3,A=g.attributes,c=this.col.set(color);
    for(let j=0;j<A.position.count;j++){
      P.fromBufferAttribute(A.position,j).applyMatrix4(M);
      N.fromBufferAttribute(A.normal,j).divide(scale).applyQuaternion(Q).normalize();
      this.anchors.push(this.anchor);this.p.push(P.x,P.y,P.z);this.n.push(N.x,N.y,N.z);
      this.c.push(c.r,c.g,c.b);this.l.push(lit);
    }
    for(const i of g.index.array)this.i.push(count+i);
  }
  box(...a){this.shape(unitBox,...a);}
  ball(...a){this.shape(orb,...a);}
  rod(x,y,z,X,Y1,Z,r,col,lit=0){
    N.set(X-x,Y1-y,Z-z);const h=N.length();if(h<.00001)return;
    Q.setFromUnitVectors(Y,N.normalize());this.shape(tube,(x+X)/2,(y+Y1)/2,(z+Z)/2,r,h,r,col,lit,null);
  }
  mesh(parent,mat){
    const g=new T.BufferGeometry();
    for(const [name,a,n] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['aLit',this.l,1]])g.setAttribute(name,new T.Float32BufferAttribute(a,n));
    g.setIndex(this.i);
    const mesh=new T.Mesh(g,mat);parent.add(mesh);return mesh;
  }
}

const kinds=['hill','shore','dune','clock','star','race'];
function build(kind){
  const k=new Kit(),peg=(x,z)=>k.anchor=[x,z],post=(x,z,h)=>k.rod(x,-1.25,z,x,h,z,.083,oak);
  const flag=[scarlet,mint,0xf38c34,scarlet,0x907cff,scarlet][kinds.indexOf(kind)];
  peg(-3.4,1);
  post(-3.4,1,5.8);
  k.ball(-3.4,5.9,1,.14,.18,.14,gold,1);
  for(let i=0;i<12;i++){
    const x=-3.47-i*.14,h=1.23-(i>7?(i-7)*.18:0);
    k.box(x,5.52-h/2,1,.147,h,.038,i===1||i===10?cream:flag,3);
    if(i>2&&i<9)k.box(x,4.95,1,.15,.72-.185*Math.abs(i-6),.056,gold,3);
  }
  k.shape(cone,-3.4,12.9,1,.102,14,.102,cream,1.9);
  if(kind==='hill'){
    peg(0,4.65);
    for(const s of [-1,1]){
      k.box(s*.94,1.05,4.65,3.32,.08,3.74,s>0?0x296666:0x53aaa0,0,0,0,-.95*s);
      k.rod(0,2.43,2.81,s*1.93,-.36,2.81,.065,oak);
      k.box(s*.99,.61,2.85,.54,2.68,.08,cream,0,0,0,s*.61);
      k.box(s*.68,.23,4.17,.88,.3,2.18,plum);
    }
    k.rod(0,2.41,2.54,0,2.41,6.86,.076,oak);
    peg(3.75,.2);
    for(let i=0;i<11;i++)k.ball(3.75+.84*C(i*.57),.04,.2+.84*S(i*.57),.28,.28,.25,i%2?ash:plum);
    for(let i=-1;i<=1;i++){
      k.box(3.75,.15,.2,.24,.2,1.29,oak,0,0,1.12*i);
      k.shape(cone,3.75+.24*i,.58,.2,.32,.98-.25*Math.abs(i),.32,i?scarlet:gold,4,0,0,i*.25);
    }
    k.rod(2.97,-.45,.2,3.75,1.66,.2,.05,ink);k.rod(4.55,-.45,.2,3.75,1.66,.2,.05,ink);
    k.rod(3.75,1.66,.2,3.75,1.18,.2,.025,ink);k.ball(3.75,1.09,.2,.36,.29,.36,ink);k.box(3.75,1.3,.2,.55,.062,.55,ash);
  }else if(kind==='shore'){
    for(let i=0;i<10;i++){
      const z=3+i*.47;peg(0,z);k.box(0,.26,z,2.5,.22,.45,i%2?oak:0xb8704d);
      if(i%3===0)for(const s of [-1,1])post(1.07*s,z,.81);
    }
    peg(4,1);k.ball(4,.05,1,1.04,.78,2.73,0x256a85);k.ball(4,.05,1,1.09,.45,2.77,cream);
    for(const x of [3.05,5.04])post(x,-1.65,2.79);
    for(let i=0;i<=10;i++){
      const x=3.05+.2*i;
      k.rod(x,2.66,-1.65,x,.56,-1.65,.014,cream);
      k.rod(3.05,.56+.21*i,-1.65,5.05,.56+.21*i,-1.65,.014,cream);
    }
    k.ball(3.05,2.88,-1.65,.21,.39,.21,gold,2);
  }else if(kind==='dune'){
    peg(0,4.78);
    for(const s of [-1,1])for(const z of [3,6.56])post(s*2.63,z,3);
    for(let i=-6;i<=6;i++){
      k.box(.42*i,2.86+.38*C(i*.75),4.78,.45,.096,3.86,i%2?scarlet:cream,0,0,0,-.58*S(i*.75));
      k.box(.42*i,2.63+.38*C(i*.75),2.87,.42,.45,.056,i%2?scarlet:cream);
      k.box(0,.09,4.7+.254*i,4.96,.18,.26,i%3?0x913659:gold);
    }
    for(let i=0;i<7;i++){
      const x=-2.26+.72*i,z=4.78+.57*C(i),h=.57+.23*S(i*4);
      k.ball(x,h*.83,z,.39,h,.39,i%2?oak:mint);k.shape(tube,x,h*1.8,z,.23,.28,.23,gold);
    }
  }else if(kind==='clock'){
    peg(0,5);
    k.shape(tube,0,1.7,5,3.67,1.53,3.67,scarlet,0,PI/2);
    k.shape(tube,0,1.7,4.22,3.38,.15,3.38,gold,0,PI/2);
    k.shape(tube,0,1.7,4.1,3.2,.16,3.2,cream,.26,PI/2);
    for(let i=0;i<12;i++)k.box(2.74*S(i*PI/6),1.7+2.74*C(i*PI/6),3.94,.22,.64,.13,ink,0,0,0,-i*PI/6);
    for(const s of [-1,1]){
      k.ball(s*2.49,4.79,5,1.49,.86,1.1,scarlet,0,0,0,-s*.63);
      k.rod(0,1.7,3.79,s*1.43,3.1+s*.61,3.79,.15,ink);
    }
    k.ball(0,1.7,3.71,.31,.31,.19,scarlet);
  }else if(kind==='star'){
    peg(4,1);
    for(let i=0;i<3;i++)k.rod(4,2,1,4+1.2*S(2.09*i),-.64,1+1.2*C(2.09*i),.084,oak);
    k.rod(4,1.69,2.1,4,3.89,-1.1,.35,gold);
    for(let i=0;i<4;i++)k.rod(4,1.65+.71*i,2.14-1.03*i,4,1.76+.71*i,1.98-1.03*i,.38+i*.042,plum);
    k.rod(4,3.91,-1.12,4,4,-1.25,.43,ice,1);
    peg(0,4);k.box(0,1.1,4,3.7,.21,1.74,oak);
    for(const s of [-1,1])post(1.47*s,4,1.1);
    k.box(0,1.23,4,3.4,.05,1.5,0x273365);
    for(let i=0;i<24;i++)k.ball(1.51*C(i*7),1.28,4+.67*S(i*3),.05,.024,.05,cream,1);
  }else{
    for(const s of [-1,1]){
      const x=s*5;peg(x,0);post(x,0,8);
      for(let i=0;i<32;i++)k.box(x+.19*S(i),i*.26-.52,0,1.66,.29,1.7,i%4?cream:0xdaaf93,0,0,.19*C(i));
      k.shape(tube,x,6,0,1.44,2,1.44,scarlet,.62,PI/2);
      for(const z of [-1.04,1.04]){
        k.box(x,6,z,.31,1.62,.094,cream,1);k.box(x,5.26,z,.87,.23,.095,cream,1);
        k.box(x-.19*Math.sign(z),6.57,z,.53,.26,.096,cream,1);          // the flag of the 1 is on the left from both sides
      }
    }
  }
  return k;
}

export class Camps{
  constructor(near){
    this.near=near;this.groups={};this.slots=[null,null,null];
    this.mat=patch(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),{
      key:'questCamp',ink:true,vhead:'attribute float aLit; varying float vLit;',
      begin:`vec3 transformed=position;vLit=aLit;
        if(aLit==3.)transformed.z+=max(0.,-position.x-3.4)*.21*sin(position.x*4.+uT*5.);
        if(aLit==4.)transformed.y+=.092*sin(uT*10.+position.x*8.);`,
      fhead:'varying float vLit;',light:'outgoingLight=vLit>3.5?diffuseColor.rgb*2.6:vLit>2.5?outgoingLight+.26*diffuseColor.rgb:mix(outgoingLight,diffuseColor.rgb*(.7+vLit),min(1.,vLit));'
    });
  }
  *parts(){
    for(const kind of kinds){
      const kit=build(kind),group=this.groups[kind]=[];
      for(let i=0;i<3;i++){
        const m=kit.mesh(this.near,this.mat);m.visible=false;m.frustumCulled=false;
        // The lower vertices sit on a terrain grid. Keep the upper
        // structure rigid, including the clock face and telescope.
        group.push({m,anchors:kit.anchors,base:kit.p,ground:new Float32Array(17*17)});yield;
      }
    }
  }
  update(dt,org,cam,list){
    for(let i=0;i<3;i++){
      const p=list[i],old=this.slots[i],item=p&&this.groups[p.k]?.[i];
      if(old&&old!==item)old.m.visible=false;
      this.slots[i]=item;if(!item)continue;
      const m=item.m,yaw=p.yaw||0;
      m.visible=true;m.position.set(p.x-org.x,p.y-org.y,p.z-org.z);m.rotation.y=yaw;
      if(item.x===p.x&&item.z===p.z&&item.y===p.y&&item.yaw===yaw)continue;
      item.x=p.x;item.z=p.z;item.y=p.y;item.yaw=yaw;
      const a=m.geometry.attributes.position,c=C(yaw),s=S(yaw);
      let last,dy;
      const grid=item.ground;grid.fill(NaN);
      for(let j=0;j<a.count;j++){
        const peg=item.anchors[j];
        if(last!==peg){
          last=peg;dy=height(p.x+c*peg[0]+s*peg[1],p.z+c*peg[1]-s*peg[0])-p.y;
        }
        const v=j*3,y=item.base[v+1];
        let lift=dy;
        if(y<.95&&p.k!=='clock'){
          const x=item.base[v]+8,z=item.base[v+2]+8,ix=Math.floor(x),iz=Math.floor(z);
          let floor=0;
          for(let h=0;h<4;h++){
            const u=ix+(h&1),w=iz+(h>>1),id=w*17+u;
            if(Number.isNaN(grid[id]))grid[id]=height(p.x+c*(u-8)+s*(w-8),p.z+c*(w-8)-s*(u-8))-p.y;
            floor+=grid[id]*(1-Math.abs(x-u))*(1-Math.abs(z-w));
          }
          lift+=(floor-dy)*Math.min(1,(.95-y)*1.6);
        }
        a.setY(j,y+lift);
      }
      a.needsUpdate=true;
    }
  }
}

// One draw for each pickup family. Instance data holds the catch progress
// or badge number, plus the rotation / wingbeat offset.
class Batch{
  constructor(near,count,idea,head,paint){
    this.idea=idea;this.limit=count;this.matrix=new T.Matrix4();
    const g=new T.PlaneGeometry(2,2);
    this.state=new T.InstancedBufferAttribute(new Float32Array(2*count),2).setUsage(T.DynamicDrawUsage);
    g.setAttribute('aState',this.state);
    const mat=patch(new T.MeshBasicMaterial({transparent:idea,depthWrite:!idea}),{
      key:idea?'thought':'badge',ink:!idea,
      vhead:'attribute vec2 aState;varying vec4 vCard;',
      begin:`vCard=vec4(position.xy,aState);
        float rad=${idea?'(1.49+2.6*aState.x)*max(1.,length(instanceMatrix[3].xyz-uCam)*.014)':'1.04'};
        vec3 transformed=(position*rad)*mat3(viewMatrix);`,
      fhead:'varying vec4 vCard;'+head,color:paint
    });
    const mesh=this.mesh=new T.InstancedMesh(g,mat,count);
    mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);near.add(mesh);
  }
  update(dt,org,list){
    let n=0;
    for(let i=0;i<list.length&&n<this.limit;i++){
      const p=list[i];if(this.idea&&p.got>=1)continue;
      this.mesh.setMatrixAt(n,this.matrix.makeTranslation(p.x-org.x,p.y-org.y,p.z-org.z));
      this.state.setXY(n++,this.idea?p.got||0:p.n||0,this.idea?i*2.41:p.spin||0);
    }
    this.mesh.count=n;
    if(n){this.mesh.instanceMatrix.needsUpdate=true;this.state.needsUpdate=true;}
  }
}

export class Ideas extends Batch{
  constructor(near){
    super(near,24,true,'',`
      vec2 p=vCard.xy;float t=vCard.z,r=length(p);
      float a=atan(p.y,p.x+.00001),wave=uT*8.+vCard.w;
      float star=pow(abs(cos(4.*a+uT*.46)),12.);
      float halo=max(0.,1.-r);
      diffuseColor=vec4(1.8,1.05,.21,halo*halo*(.69+.32*star));
      if(t<.01){
        float x=abs(p.x);
        vec2 wing=vec2(x-.25,p.y-.025-.42*sin(wave)*(x-.22));
        for(int j=0;j<3;j++){
          float f=float(j);
          vec2 q=vec2(wing.x+.034*f,wing.y-.48*wing.x+.089*f);
          if(length(q*vec2(4.6,15.))<1.)diffuseColor=vec4(1.52,1.67,2.,1.);
        }
        float bulb=length(p-vec2(0.,.066));
        if(bulb<.205||(x<.109&&p.y<0.&&p.y>-.20)){
          diffuseColor=vec4(2.,1.34,.16,1.);
          if(bulb<.169)diffuseColor.rgb=vec3(2.,1.88,.67);
          if(abs(x-.051-.32*p.y)<.012&&p.y<.028)diffuseColor.rgb=vec3(1.,.37,.02);
        }
        if(x<.095&&p.y<-.17&&p.y>-.292)diffuseColor=vec4(mix(vec3(.24,.09,.12),vec3(1.,.6,.19),step(.52,fract(p.y*26.))),1.);
      }else{
        float ring=1.-smoothstep(.018,.054,abs(r-.18-.71*t));
        float rays=pow(abs(cos(a*7.+vCard.w)),16.)*halo;
        diffuseColor=vec4(2.,1.62,.53,clamp(halo*halo*2.+ring+rays,0.,1.)*(1.-t));
      }
      if(diffuseColor.a<.018)discard;`);
  }
}

export class Pings extends Batch{
  constructor(near){
    super(near,30,false,`
      float numeral(vec2 q,int n){
        if(q.x<0.||q.x>=3.||q.y<0.||q.y>=5.)return 0.;
        int a=n==0?31599:n==1?11415:n==2?29671:n==3?29647:n==4?23497:
              n==5?31183:n==6?31215:n==7?29257:n==8?31727:31695;
        return float((a>>(int(q.y)*3+2-int(q.x)))&1);
      }`,`
      float c=cos(vCard.w),s=sin(vCard.w);
      vec2 p=floor(mat2(c,-s,s,c)*vCard.xy*16.)+.5;
      float d=length(p);if(d>15.8)discard;
      vec3 color=vec3(.055,.004,.028);
      if(d<14.6)color=p.y< -4.?vec3(.56,.006,.037):vec3(1.26,.019,.051);
      if(length(p-vec2(0.,-1.))>13.&&d<14.5&&p.y>3.)color=vec3(1.67,.32,.22);
      int n=clamp(int(vCard.z),0,999);
      vec2 q=floor(p/(n>99?2.:3.)+vec2(n>99?5.5:n>9?3.5:1.5,2.5));
      float glyph=numeral(q,n>99?n/100:n>9?n/10:n);
      if(n>9)glyph+=numeral(q-vec2(4.,0.),n>99?(n/10)%10:n%10);
      if(n>99)glyph+=numeral(q-vec2(8.,0.),n%10);
      diffuseColor.rgb=mix(color,vec3(1.64,1.47,1.26),glyph);`);
  }
}
