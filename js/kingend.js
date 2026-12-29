import * as T from '../vendor/three.module.min.js';
import {patch,LITE,U} from './shared.js';
import {KingCel} from './kingcel.js';

const cap=LITE?220:500,unit=9*.58/112,cl=x=>Math.max(0,Math.min(1,x));
const glyphs=[
 ['..rrr..','.rrrrr.','rrrWrrr','rrWWrrr','rrrWrrr','.rrrrr.','..rrr..'],
 ['.rr.rr.','rWWrrrr','rWrrrrr','rrrrrrr','.rrrrr.','..rrr..','...r...'],
 ['...W...','..WW...','..WW...','bWWWWWW','bWWWWW.','bWWWWW.','b.WWW..'],
 ['.bbbbb.','bbbbbbb','bbWWWbb','bbWWbbb','bbWbbbb','bbbbbbb','.bbbbb.']
];
function atlas(){
  const a=new Uint8Array(45*9*4);
  for(let i=0;i<5;i++)for(let y=0;y<9;y++)for(let x=0;x<9;x++){
    const at=(X,Y)=>i?glyphs[i-1][Y-1]?.[X-1]:X>=1&&X<=7&&Y>=1&&Y<=7?'W':null;
    const c=at(x,y),on=v=>v&&v!=='.';
    if(!on(c)&&![at(x-1,y),at(x+1,y),at(x,y-1),at(x,y+1)].some(on))continue;
    const col=c==='W'?0xffffff:c==='r'?0xff3046:c==='b'?0x5764ee:0x160c25;
    a.set([col>>16,col>>8,col,255],4*((8-y)*45+i*9+x));
  }
  const map=new T.DataTexture(a,45,9);map.colorSpace=T.SRGBColorSpace;
  map.minFilter=map.magFilter=T.NearestFilter;map.needsUpdate=true;return map;
}
export class KingEnd{
  constructor(near){
    this.king=new KingCel(near);
    const geo=new T.PlaneGeometry(),tile=new T.InstancedBufferAttribute(new Float32Array(cap),1);
    geo.setAttribute('tile',tile);
    this.bits=new T.InstancedMesh(geo,patch(new T.MeshBasicMaterial({map:atlas(),alphaTest:.5}),{
      key:'scrollConfetti',ink:true,vhead:'attribute float tile;',
      begin:'vec3 transformed=position; vMapUv.x=(tile+uv.x)*.2;'
    }),cap);
    this.bits.frustumCulled=false;this.bits.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.tmp=new T.Object3D();this.col=new T.Color();
    this.phone=new T.Group();
    const box=(w,h,d,y,z,c)=>{
      const m=new T.Mesh(new T.BoxGeometry(w,h,d),patch(new T.MeshLambertMaterial({color:c}),{key:'lastPhone',ink:true}));
      m.position.set(0,y,z);this.phone.add(m);
    };
    box(.205,.033,.39,0,0,0x171521);box(.182,.004,.36,-.017,0,0x364258);
    box(.089,.009,.04,.02,-.14,0x424252);
    near.add(this.bits,this.phone);this.hide();
  }
  hide(){this.king.hide();this.bits.visible=this.phone.visible=false;this.last=-1;}
  freeze(s){
    const k=this.king;
    k.draw(0,{p:s.p,yaw:s.yaw,t:0,mood:'beaten'});
    this.base=k.data.slice();this.kingQ=k.g.quaternion.clone().setFromRotationMatrix(new T.Matrix4().lookAt(U.uCam.value,s.p,new T.Vector3(0,1,0)));
    this.cells=[];
    let seed=42;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    const size=LITE?6:4;
    for(let y=0;y<112;y+=size)for(let x=0;x<112;x+=size){
      let p=-1,n=0;
      for(let j=y;j<Math.min(112,y+size);j++)for(let i=x;i<Math.min(112,x+size);i++){
        const q=(j*112+i)*4;
        if(this.base[q+3]&&rand()<1/++n)p=q;
      }
      if(p<0)continue;
      const pos=new T.Vector3(x+size*.5-56,y+size*.5,0).multiplyScalar(unit).applyQuaternion(this.kingQ);
      const a=rand()*6.283,r=2+rand()*6,tile=rand()<.18?1+Math.floor(rand()*4):0;
      this.cells.push({pos,x,y,size,start:.5+1.7*cl(1-(y+size*.5)/80+(rand()-.5)*.07),
        dx:r*Math.sin(a)+pos.x,dz:r*Math.cos(a)+pos.z,dy:2+rand()*6,spin:rand()*4-2,tile,
        rgb:tile?0xffffff:this.base[p]*65536+this.base[p+1]*256+this.base[p+2]});
    }
  }
  draw(dt,s){
    if(!s)return this.hide();
    const t=s.t,k=this.king,b=this.bits,h=this.phone;
    k.g.visible=t<2.2;b.visible=false;h.visible=t>=2.2;
    if(h.visible){
      const u=cl((t-2.2)/.85),v=cl((t-3.05)/.35);
      h.position.copy(s.p);h.position.y+=.019+1.72*(1-u*u)+.25*4*v*(1-v);
      h.rotation.set((1-u)*6.283+.37*Math.sin(Math.PI*v),s.yaw+.36+2*(1-u),.8*(1-u),'YXZ');
    }else{
      if(this.last<0||t<this.last||!this.base)this.freeze(s);
      k.g.position.copy(s.p);k.data.set(this.base);
      for(let y=0;y<90;y++)for(let x=10;x<102;x++){
        const off=4*(112*y+x);
        if(!k.data[off+3])continue;
        const d=Math.hypot(x-56,y-27);
        if(d>t*122)continue;
        const a=Math.atan2(y-27,x-56)*1.43+.16*Math.sin(d*.72)+.06*Math.sin(d*1.8);
        if(Math.abs(a-Math.round(a))*d<1.35||d<4)k.data.fill(255,off,off+3);
      }
      b.position.copy(s.p);b.count=0;
      for(const c of this.cells){
        const age=t-c.start;if(age<0)continue;
        for(let y=c.y;y<Math.min(112,c.y+c.size);y++)k.data.fill(0,4*(112*y+c.x),4*(112*y+Math.min(112,c.x+c.size)));
        if(b.count===cap)continue;
        const m=this.tmp,f=1-Math.exp(-age*2.5);
        m.position.set(c.dx*f,c.dy*f+age*1.85,c.dz*f).add(c.pos);
        m.quaternion.copy(this.kingQ);m.rotateZ(c.spin*f);
        m.scale.setScalar(unit*c.size*(c.tile?2.2:1.3)*cl((2.2-t)*4)/(1+age*.9));
        m.updateMatrix();b.setMatrixAt(b.count,m.matrix);b.setColorAt(b.count,this.col.setHex(c.rgb));
        b.geometry.attributes.tile.setX(b.count++,c.tile);
      }
      k.map.needsUpdate=true;
      if(b.count){b.visible=true;b.instanceMatrix.needsUpdate=b.instanceColor.needsUpdate=b.geometry.attributes.tile.needsUpdate=true;}
    }
    this.last=t;
  }
}
