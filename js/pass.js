// One static batch for the ridge. Surface height, road centre and camera
// curvature use the same functions as the ground mesh.
import * as T from '../vendor/three.module.min.js';
import { solid as height, wave, grown, summitX, relief, GRADE, hash, openGround } from './terrain.js';
import { U, SKY, LITE } from './shared.js';

export class MountainPass {
  constructor(scene) {
    this.g = new T.BufferGeometry();
    this.mesh = new T.Mesh(this.g, new T.ShaderMaterial({
      uniforms:U, vertexColors:true,
      vertexShader:`#define VERT
        ${SKY}
        varying vec3 vR,vC;
        void main(){
          vec3 p=position-vec3(uCW.x,.19*uCW.y-uGY,uCW.y);
          p.xz+=uCam.xz;
          vR=p-uCam;
          vR.y+=dropY(vR.xz);
          vC=color*(uAmb*.61+uSunC*(.19+.45*max(0.,dot(normal,uSun))));
          gl_Position=projectionMatrix*viewMatrix*vec4(vR+uCam,1.);
        }`,
      fragmentShader:SKY+`
        varying vec3 vR,vC;
        void main(){gl_FragColor=vec4(hazed(vC,vR,uHaze),.75);}
      `
    }));
    this.mesh.frustumCulled=false;
    scene.add(this.mesh);
    this.rebuild();
  }
  rebuild(){
    const pos=[], normals=[], colors=[], idx=[];
    const box=new T.BoxGeometry(), dir=new T.Vector3(), up=new T.Vector3(0,1,0);
    const p=new T.Vector3(), rotation=new T.Quaternion(), middle=new T.Vector3();
    // Boxes along a segment give posts and cables thickness from any angle.
    function beam(a,b,w,color){
      const length=dir.subVectors(b,a).length(), base=pos.length/3;
      rotation.setFromUnitVectors(up,dir.normalize());
      middle.lerpVectors(a,b,.5);
      for(let j=0;j<24;j++){
        p.fromBufferAttribute(box.attributes.position,j);
        p.set(p.x*w,p.y*length,p.z*w).applyQuaternion(rotation).add(middle);
        pos.push(p.x,p.y,p.z);
        p.fromBufferAttribute(box.attributes.normal,j).applyQuaternion(rotation);
        normals.push(p.x,p.y,p.z);
        colors.push(...color);
      }
      for(const index of box.index.array) idx.push(base+index);
    }
    const point=(z,x,y)=>{
      const X=summitX(z)+x;
      return new T.Vector3(X,height(X,z)+y,z);
    };
    const iron=[.061,.047,.036], silver=[.45,.41,.32], amber=[1,.45,.046];
    let last;
    for(let i=0;i<16;i++){
      const z=46-i*35, pole=point(z,6.5,0), head=pole.clone();
      head.y+=6.8;
      beam(pole,head,.126,iron);
      const arm=head.clone(); arm.y-=.32;
      beam(arm.clone().setX(arm.x-1),arm.clone().setX(arm.x+1),.102,iron);
      if(last) for(const side of [-.83,.83]){
        let prev=last.clone(); prev.x+=side;
        for(let j=1;j<=6;j++){
          const t=j/6, q=last.clone().lerp(head,t);
          q.x+=side; q.y-=3.7*t*(1-t);
          beam(prev,q,.029,iron); prev=q;
        }
      }
      last=head;
    }
    for(const side of [-1,1]){
      let tip;
      for(let j=0;j<100;j++){
        const z=54-5*j, foot=point(z,side*5.19,-.1), top=foot.clone();
        top.y+=.22;
        if(j%11<9){
          beam(foot,top,.107,iron);
          if(tip) beam(tip,top,.13,silver);
          if(j%3===0) beam(top,top.clone().setY(top.y+.11),.14,amber);
          tip=top;
        }else tip=null;
      }
    }
    // Reuse the same buffers across world changes.
    const g=this.g;
    if(!g.index) g.setIndex(idx);
    for(const [name,data] of [['position',pos],['normal',normals],['color',colors]]){
      const a=g.getAttribute(name);
      if(a){ a.array.set(data); a.needsUpdate=true; }
      else g.setAttribute(name,new T.Float32BufferAttribute(data,3));
    }
    box.dispose();
  }
  update(x,z){ this.mesh.visible=wave.r>1e6 && Math.abs(x)<1300 && z>-1720 && z<1300; }
}

// ---- the town between the pass and the water ----
// Real blocks: the ones seen from the summit still stand when you get there, and come down when you ride through them.
const CELL = 90, blocks = new Map();
const key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
const inTown = (x, z) => x > -2300 && x < 2300 && z < -1900 && z > -4600;
function near9(x, z, f) { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const L = blocks.get(key(x + i * CELL, z + j * CELL)); if (L) for (const b of L) if (!b.gone) f(b); } }
// height of the highest roof around a point, for the airliner
export function blockTop(x, z, r = 40) { let t = -1e9; if (inTown(x, z)) near9(x, z, b => { if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) t = Math.max(t, b.y + b.h); }); return t; }

export class Waterfront {
  constructor(scene){
    const box=new T.BoxGeometry(), g=this.g=new T.InstancedBufferGeometry(), n=LITE?760:1320;
    g.index=box.index;
    g.setAttribute('position',box.attributes.position);
    g.setAttribute('normal',box.attributes.normal);
    this.data=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
    this.size=new T.InstancedBufferAttribute(new Float32Array(n*3),3);
    g.setAttribute('aBlock',this.data); g.setAttribute('aSize',this.size);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:U,
      vertexShader:`#define VERT
        ${SKY}
        attribute vec4 aBlock; attribute vec3 aSize;
        varying vec3 vR,vP,vN,vS; varying float vId;
        void main(){
          vec2 delta=aBlock.xz-uCW;
          float fade=(1.-smoothstep(4350.,5450.,length(delta)))*max(grown(aBlock.xz),spring(aBlock.xz)*step(coS(aBlock.xz),-uCo2.y));
          vec3 size=vec3(aSize.x,aSize.y+29.,aSize.z);
          vR=vec3(delta.x,aBlock.y+uGY-.19*uCW.y-uCam.y,delta.y);
          vR.xz+=position.xz*size.xz;
          float up=(position.y+.5)*size.y-29.;
          vR.y+=(up+29.)*fade-29.+dropY(vR.xz);
          vP=vec3(position.x*size.x,up,position.z*size.z); vN=normal; vS=aSize; vId=aBlock.w;
          gl_Position=projectionMatrix*viewMatrix*vec4(vR+uCam,1.);
        }`,
      fragmentShader:SKY+`
        varying vec3 vR,vP,vN,vS; varying float vId;
        float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+vId*61.)*43758.5453); }
        // x: window, y: a number for each window
        vec2 panes(vec2 w,float k,float px,float ribbon){
          vec2 cell=vec2(3.9,3.6)*k, c=w/cell, f=abs(fract(c)-vec2(.5,.54)); float aa=px/cell.y;
          float m=(1.-smoothstep(.27-aa,.27+aa,f.y))*mix(1.-smoothstep(.31-aa,.31+aa,f.x),1.,ribbon);
          return vec2(m,rnd(floor(c)+k*17.));
        }
        void main(){
          vec3 n=normalize(vN); float id2=fract(vId*7.4), id3=fract(vId*31.7);
          vec3 wallC=id2<.40?vec3(.66,.60,.48):id2<.72?vec3(.56,.64,.70):id2<.90?vec3(.58,.45,.33):vec3(.52,.25,.17);
          float px=max(length(vec2(dFdx(vP.x)+dFdx(vP.z),dFdy(vP.x)+dFdy(vP.z))),length(vec2(dFdx(vP.y),dFdy(vP.y))));
          vec3 c; float glow=0., tall=clamp(vP.y/16.,0.,1.);
          vec3 e=vS*.5-abs(vec3(vP.x,vP.y-vS.y*.5,vP.z)); float corner;
          if(abs(n.y)<.5){
            bool sx=abs(n.x)>.5; vec2 w=vec2(sx?vP.z+vS.z*.5:vP.x+vS.x*.5,vP.y);
            float lod=max(0.,log2(px/.62)), l0=floor(lod); vec2 a=panes(w,exp2(l0),px,step(.62,id3)), b=panes(w,exp2(l0+1.),px,step(.62,id3)); float bl=smoothstep(.55,1.,lod-l0);
            corner=sx?e.z:e.x; float frame=smoothstep(.8,1.5,corner)*smoothstep(1.3,2.2,vS.y-vP.y)*smoothstep(3.,3.8,vP.y);
            float win=mix(a.x,b.x,bl)*frame, r=mix(a.y,b.y,step(.5,bl)); win*=1.-.45*smoothstep(3.,9.,px);
            vec3 glass=mix(vec3(.018,.052,.105),uHor*.30+uMid*.16,.22+.55*r*r);
            float band=smoothstep(.5,.0,abs(vS.y-vP.y-.6)-.6);
            vec3 own=mix(wallC*(.93+.14*step(.5,fract(vP.y/3.6))*step(px,1.)),wallC*1.14,band);
            c=own*(uAmb*(.56+.30*tall)+uGnd*.42*(1.-tall)+uSunC*(.052+.50*max(0.,dot(n,uSun))));
            c=mix(c,glass*(1.-.72*uNight)+uSunC*.06*max(0.,dot(n,uSun)),win);
            glow=win*step(.52,r)*(.45+.55*fract(r*37.));
          } else {
            corner=min(e.x,e.z); vec3 top=mix(vec3(.40,.42,.43),id2>.72?vec3(.50,.22,.13):vec3(.25,.38,.37),step(.45,id3));
            vec2 u=vec2(vP.x,vP.z)/7.5, q=abs(fract(u)-.5); float unit=step(.70,rnd(floor(u)))*step(max(q.x,q.y),.30)*step(2.5,corner)*(1.-smoothstep(1.5,4.,px));
            top=mix(top,vec3(.60,.62,.63),unit); top=mix(wallC*1.05,top,smoothstep(1.,1.25,corner));
            c=top*(uAmb*.74+uSunC*(.09+.78*max(0.,uSun.y)));
          }
          c*=1.-.78*uToon*(1.-smoothstep(.16+px*.5,.30+px*1.1,corner))*(1.-smoothstep(2.,6.,px));
          c*=mix(1.,.62+.38*tall,step(abs(n.y),.5));
          c=c*(1.-.35*uNight)+uNight*glow*mix(vec3(1.25,.62,.17),vec3(1.1,.86,.52),id3);
          gl_FragColor=vec4(hazed(c,vR,uHaze),.9);
        }`
    }));
    this.mesh.frustumCulled=false;
    scene.add(this.mesh);
    this.rebuild();
  }
  rebuild(){
    let n=0; blocks.clear(); this.list=[]; this.falling=[]; this.down=0;
    const spacing=LITE?66:49;
    for(let j=0;j<28;j++) for(let side of [-1,1]) for(let k=0;k<22;k++){
      const x=side*(616+k*spacing+hash(k,j,43)*15);
      const z=-2090-j*80+side*21;
      if(hash(k*side,j,321)>.91-.026*k || n>=this.data.count) continue;
      const y=relief(x,z);
      if(y<5 || y>150) continue;
      const id=hash(k*side,j,433), f=q=>q-Math.floor(q), w=22+f(id*15)*25, d=35+f(id*24)*27, h=19+id*id*104;
      if(!openGround(x,z,w/2+5,d/2+5)) continue;
      const b={i:n,x,z,y:GRADE*z+y,w,d,h,gone:false}, c=key(x,z); this.list.push(b);
      if(!blocks.has(c)) blocks.set(c,[]); blocks.get(c).push(b);
      this.size.setXYZ(n,w,h,d); this.data.setXYZW(n++,x,b.y,z,id);
    }
    this.g.instanceCount=n;
    this.data.needsUpdate=this.size.needsUpdate=true;
  }
  // the block this point is inside, if any
  hit(p){ let o=null; if(inTown(p.x,p.z)) near9(p.x,p.z,b=>{ if(Math.abs(p.x-b.x)<b.w/2+.5 && Math.abs(p.z-b.z)<b.d/2+.5 && p.y<b.y+b.h && grown(b.x,b.z)>.6) o=b; }); return o; }
  drop(b,now=false){ b.gone=true; this.down++; if(now){ this.data.setY(b.i,b.y-b.h-40); this.data.needsUpdate=true; } else this.falling.push({b,t:0}); }
  // keep the place where a ride starts free
  clear(x,z){ if(inTown(x,z)) near9(x,z,b=>{ if(Math.abs(x-b.x)<b.w/2+14 && z>b.z-b.d/2-14 && z-70<b.z+b.d/2) this.drop(b,true); }); }
  update(x,z,dt){
    this.mesh.visible=Math.abs(x)<7500 && z<3400 && z>-9800;
    if(this.falling.length){ for(const f of this.falling){ f.t+=dt; this.data.setY(f.b.i,f.b.y-Math.min(f.b.h+40,8*f.t+58*f.t*f.t)); } this.falling=this.falling.filter(f=>8*f.t+58*f.t*f.t<f.b.h+40); this.data.needsUpdate=true; }
    // far away again: the town is rebuilt
    if(this.down && (Math.abs(x)>4200 || z>-900 || z<-6400)){ for(const b of this.list) if(b.gone){ b.gone=false; this.data.setY(b.i,b.y); } this.falling=[]; this.down=0; this.data.needsUpdate=true; }
  }
}
