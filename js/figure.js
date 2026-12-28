import { Float32BufferAttribute } from '../vendor/three.module.min.js';
// Work in bind space, before Build lengthens the limbs and Gear fits the clothes.
const bell=(d,r)=>Math.exp(-(d*d)/(r*r));
const sat=x=>Math.max(0,Math.min(1,x));
const fold=(d,w)=>bell(d,w)-.61*bell(d+w*1.32,w*.71);

export function figure(g,names){
  const {position:P,skinIndex:S,skinWeight:W}=g.attributes;
  const zones=names.map(n=>/UpperArm|Forearm/.test(n)?1:/Thigh|Calf/.test(n)?2:
    /Pelvis|Spine|Clavicle/.test(n)?3:0);
  for(let i=0;i<P.count;i++){
    const X=P.getX(i),x=Math.abs(X),y=P.getY(i),z=P.getZ(i);
    let dx=0,dy=0,dz=0;
    for(let k=0;k<4;k++){
      const w=W.getComponent(i,k);
      if(!w)continue;
      const zone=zones[S.getComponent(i,k)];
      if(zone===3){
        const waist=bell(y-1.087,.113),chest=bell(y-1.324,.104);
        const seat=bell(y-.874,.085),rear=sat(-z*11);
        const crease=.012*fold(y-1.044+.16*z+.063*x,.023)
          +.009*fold(y-1.129-.12*x+.13*z,.029);
        dx+=w*x*(-.167*waist+.099*chest+.082*seat+crease*5);
        dz+=w*(z*(-.108*waist+crease*6)+seat*(-.033*rear*bell(x-.092,.071)-.015*sat(z*9))
          +chest*(.034*bell(x-.093,.085)*sat(z*11)-.026*rear*bell(x-.114,.067)));
        dy-=w*.009*seat*rear;
      }else if(zone===2){
        const axis=.109-.053*(y-.497),out=sat((x-axis)*13),back=sat(-z*15);
        const thigh=bell(y-.708,.115),knee=bell(y-.498,.047),calf=bell(y-.347,.086);
        const ankle=bell(y-.188,.075),seat=bell(y-.85,.087);
        const bunch=.011*fold(y-.447+.19*(x-axis),.018)*(.32+back)
          +.013*fold(y-.527-.14*x,.021)*back+.012*fold(y-.39+.13*z,.019)
          +.008*fold(y-.582+.24*z-.09*x,.023);
        dx+=w*((x-axis)*(.176*thigh-.093*knee+.092*calf-.174*ankle+bunch*9)+out*.009*thigh);
        dz+=w*(.017*thigh*sat(z*11)-.024*seat*back-.018*calf*back
          +.01*knee*sat(z*13)+z*(bunch*11-.16*ankle));
      }else if(zone===1){
        // Resolve sleeve volume perpendicular to the sloping arm in its A pose.
        const t=(x-.21)*.721+(1.428-y)*.693;
        const r=(x-.21)*.693+(y-1.428)*.721;
        const depth=z+.024-.37*Math.max(0,t-.28);
        const cuff=.19*fold(t-.259+.36*depth,.021)+.17*fold(t-.314-.26*r,.019);
        const shape=.30*bell(t-.036,.083)+.106*bell(t-.168,.063)
          +.13*bell(t-.377,.059)-.072*bell(t-.497,.055)+cuff;
        dx+=w*r*shape*.693;
        dy+=w*(r*shape*.721+.012*bell(t-.026,.065));
        dz+=w*depth*shape;
      }
    }
    P.setXYZ(i,X+Math.sign(X)*dx,y+dy,z+dz);
  }
  P.needsUpdate=true;
  g.computeVertexNormals();
  // Match normals across duplicated UV borders of the suit.
  const N=g.attributes.normal,groups=new Map();
  for(let i=0;i<P.count;i++){
    const key=[P.getX(i),P.getY(i),P.getZ(i)].map(x=>Math.round(x*1e5)).join();
    let ids=groups.get(key);
    if(!ids)groups.set(key,ids=[]);
    ids.push(i);
  }
  for(const ids of groups.values()){
    if(ids.length<2)continue;
    let x=0,y=0,z=0;
    for(const i of ids){x+=N.getX(i);y+=N.getY(i);z+=N.getZ(i);}
    const d=Math.hypot(x,y,z);
    if(d>.001)for(const i of ids)N.setXYZ(i,x/d,y/d,z/d);
  }
  bakeShade(g);
  g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

// Local visibility in the bind pose. Project vertex samples into a small
// depth grid from a Fibonacci sphere. Ignore distant limbs and the first
// few millimetres of each surface. This runs once per cached outfit.
export function bakeShade(g,sword=false){
  const {position:P,normal:N}=g.attributes,n=P.count;
  const depth=new Float32Array(160*160),blocked=new Float32Array(n);
  const bins=new Uint16Array(n),dist=new Float32Array(n);
  for(let k=0;k<14;k++){
    const h=(k+.5)/7-1,r=Math.sqrt(1-h*h),a=k*2.39996323;
    const c=Math.cos(a),s=Math.sin(a),dx=c*r,dz=s*r;
    depth.fill(-2);
    for(let i=0;i<n;i++){
      const x=P.getX(i),y=P.getY(i)-.93,z=P.getZ(i),f=c*x+s*z;
      const u=80+Math.floor(68*(c*z-s*x)),v=80+Math.floor(68*(h*f-r*y));
      const b=bins[i]=u+v*160,d=dist[i]=f*r+h*y;
      if(d>depth[b])depth[b]=d;
    }
    for(let i=0;i<n;i++){
      const b=bins[i],gap=depth[b]-dist[i];
      if(gap<.006||gap>.255)continue;
      const w=N.getX(i)*dx+N.getY(i)*h+N.getZ(i)*dz;
      blocked[i]+=Math.max(0,w)*sat((gap-.006)*76)*(1-gap*3.7);
    }
  }
  // Average adjacent faces to soften grid boundaries, then add contact
  // bands where the suit and removable pieces meet across separate meshes.
  const sum=new Float32Array(n),weight=new Uint16Array(n),idx=g.index.array;
  for(let i=0;i<idx.length;i+=3){
    const avg=(blocked[idx[i]]+blocked[idx[i+1]]+blocked[idx[i+2]])/3;
    for(let j=i;j<i+3;j++){sum[idx[j]]+=avg;weight[idx[j]]++;}
  }
  for(let i=0;i<n;i++){
    const x=Math.abs(P.getX(i)),y=P.getY(i),z=P.getZ(i);
    let shade=.25*(sum[i]+blocked[i])/(1+weight[i]);
    if(!sword){
      shade+=.36*bell(x-.183,.056)*bell(y-1.327,.094)
        +.43*bell(x,.061)*bell(y-.5,.192)
        +.34*bell(y-.966,.037)*bell(x,.221)
        +.32*bell(y-1.421,.062)*bell(x,.234)
        +.31*bell(y-1.537,.04)*bell(x,.121);
      if(y>1.06&&y<1.52&&x<.23){
        const t=Math.atan2(P.getX(i),z)+1.35;
        shade+=.21*bell(y-1.102-.375*Math.cos(t*.5)**2+.027*Math.sin(t)**2,.034);
      }
    }
    blocked[i]=sat(1-shade);
  }
  g.setAttribute('aAO',new Float32BufferAttribute(blocked,1));
}
