// One static batch for the ridge. Surface height, road centre and camera
// curvature use the same functions as the ground mesh.
import { roads, wear, BORE, HOLD, PASS } from './holes.js';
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
const CELL = 90, blocks = new Map(), foot = new Map();      // foot: every cell a block stands on
const key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
// what you see inside a block: storeys, rooms and windows, worked out along the line of sight. No walls are built for it
const ROOMS=`
uniform mat4 projectionMatrix; uniform float uND;
void rooms(){
  vec3 C=vP-vR, D=vR; float L=length(D); D/=L; D+=vec3(equal(D,vec3(0.)))*1e-5; vec3 iD=1./D, h=vec3(vS.x*.5,0.,vS.z*.5);
  vec3 tn=min((vec3(-h.x,-29.,-h.z)-C)*iD,(vec3(h.x,vS.y,h.z)-C)*iD); float t0=max(0.,max(tn.x,max(tn.y,tn.z))), best=L; int what=0; vec3 X; bool own=false;
  // the storey he rides along on wheels is open from wall to wall and two storeys high; so is the hall on the ground, whose ceiling keeps the slope of the hill
#define OPEN(y) (vCa0.w>0.&&vCb0.w>0.&&y>vCb0.w-.3&&y<vCb0.w+7.1||vCa1.w>0.&&vCb1.w>0.&&y>vCb1.w-.3&&y<vCb1.w+7.1||vCa2.w>0.&&vCb2.w>0.&&y>vCb2.w-.3&&y<vCb2.w+7.1)
#define HALL(p) (.19*p.z+7.6)
  float up=0.,hall=0.,cx=1.; { float dn=D.y-.19*D.z,t=(HALL(C)-C.y)/(abs(dn)<1e-5?1e-5:dn); if(t>t0&&t<best){ X=C+D*t; if(!OPEN(X.y)&&min(bore(X),sight(D*t,X))>0.){ best=t; what=1; up=sign(dn); hall=1.; cx=abs(dn); } } }
  float y0=C.y+D.y*t0, k=D.y>0.?ceil(y0/3.6):floor(y0/3.6), st=sign(D.y);
  for(int i=0;i<12;i++){ float y=k*3.6,t=(y-C.y)*iD.y; k+=st; if(t>=best||y>vS.y-1.) break; if(t<=t0) continue; X=C+D*t; bool keep=vCa0.w>0.&&vCb0.w>0.&&abs(y-vCb0.w)<.1||vCa1.w>0.&&vCb1.w>0.&&abs(y-vCb1.w)<.1||vCa2.w>0.&&vCb2.w>0.&&abs(y-vCb2.w)<.1; if(!keep&&(OPEN(y)||y<HALL(X)+.3)) continue; if(keep||min(bore(X),sight(D*t,X))>0.){ best=t; what=1; own=keep; up=st; hall=0.; cx=abs(D.y); break; } }
  for(int a=0;a<2;a++){ float g=a==0?9.4:11.2, c0=a==0?C.x:C.z, d0=a==0?D.x:D.z, i0=a==0?iD.x:iD.z, hh=a==0?h.x:h.z, p0=c0+d0*t0, q=d0>0.?ceil(p0/g):floor(p0/g);
    for(int i=0;i<5;i++){ float w=q*g,t=(w-c0)*i0; q+=sign(d0); if(t>=best||abs(w)>hh-2.) break; if(t<=t0) continue; X=C+D*t; if(X.y<HALL(X)||OPEN(X.y)) continue; float u=a==0?X.z:X.x,f=fract(X.y/3.6)*3.6; if(abs(fract(u/5.)-.5)<.17&&f<2.5) continue; if(min(bore(X),sight(D*t,X))>0.){ best=t; what=2+a; own=false; break; } } }
  bool shell=what==0; if(shell){ if(vN.y<-.5) discard; if(abs(vN.y)<.5) what=abs(vN.x)>.5?2:3; }
  X=C+D*best; float px=best*.0016, tor=own||shell?(shell?min(bore(vP),sight(vR,vP)):1e3):min(bore(X),sight(D*best,X)), fl=floor(X.y/3.6+(what==1?-.5*up+.5:0.)), r=fract(sin(fl*17.3+vId*91.)*437.5), id2=fract(vId*7.4), id3=fract(vId*31.7);
  vec3 wallC=id2<.40?vec3(.66,.60,.48):id2<.72?vec3(.56,.64,.70):id2<.90?vec3(.58,.45,.33):vec3(.52,.25,.17), pale=mix(vec3(.74,.70,.62),wallC*1.25,.62), c=pale*.9; float lamp=0.;
  float e=min(h.x-abs(X.x),h.z-abs(X.z)), day=.42+.30*exp(-max(e,0.)*.13), ink=1.;
  if(what==1){ vec2 u=X.xz; float gx=px/max(cx,.03); if(up>0.){ vec2 g=abs(fract(u/vec2(3.1,2.4))-.5),ga=vec2(gx)/vec2(3.1,2.4)+.004; lamp=mix((1.-smoothstep(.34-ga.x,.34+ga.x,g.x))*(1.-smoothstep(.16-ga.y,.16+ga.y,g.y)),.218,smoothstep(.12,.45,ga.y)); c=vec3(.74); vec2 l=.5-g; ink=mix(smoothstep(.0,.02+px*.3,min(l.x,l.y)),1.,smoothstep(.02,.12,ga.y)); }
    else { vec3 a1=r<.3?vec3(.16,.30,.46):r<.6?vec3(.50,.32,.18):vec3(.42,.44,.42); vec2 g=fract(u/vec2(1.6)); float ck=mod(floor(u.x/1.6)+floor(u.y/1.6),2.),fa=smoothstep(.12,.5,gx/1.6); c=a1*(.86+.20*mix(ck,.5,fa)); ink=mix(smoothstep(.0,.03+px*.6,min(min(g.x,1.-g.x),min(g.y,1.-g.y))*.5+.004),1.,fa); } }
  else if(what>1){ bool low=X.y<HALL(X); float f=low?X.y-HALL(X)+7.6:fract(X.y/3.6)*3.6,top=low?7.6:3.6; if(OPEN(X.y)){ f=X.y-(vCa0.w>0.&&vCb0.w>0.&&X.y>vCb0.w-.3&&X.y<vCb0.w+7.1?vCb0.w:vCa1.w>0.&&vCb1.w>0.&&X.y>vCb1.w-.3&&X.y<vCb1.w+7.1?vCb1.w:vCb2.w); top=7.2; }
    c=mix(pale*.72,pale,step(.9,f)); ink=smoothstep(.03,.05+px,abs(f-.9)); float u=what==2?X.z:X.x; vec2 g=vec2(fract(u/5.)-.5,(f-2.1)/3.6);
    if(shell){ float pl=.5-abs(g.x),pa=px*.25+.004; c=mix(c*.80,c,smoothstep(.055-pa,.055+pa,pl)); ink*=mix(1.,.55,(1.-smoothstep(.006,.006+pa*2.,abs(pl-.055)))*(1.-smoothstep(.03,.2,pa))); c*=mix(1.,.82,step(top-.5,f)); ink*=smoothstep(.02,.05+px,abs(f-top+.5)); }
    float pic=step(max(abs(abs(g.x)-(shell?.0:.36))*(shell?2.6:5.),abs(g.y)*3.6),shell?.62:.42); float who=fract(sin(floor(u/5.)*7.7+(shell?0.:step(0.,g.x)*3.1)+fl*(low?0.:1.9)+vId*31.)*437.5); vec3 art=who<.3?vec3(.10,.28,.42):who<.6?vec3(.55,.22,.14):vec3(.62,.50,.26); art=mix(art,art*1.7+.08,step(.5,fract((g.x*5.+g.y*3.6)*1.6+who))); c=mix(c,art*.8,pic*step(shell?.36:.62,fract(who*9.3))); }
  if(tor<.75) c=mix(vec3(.10),vec3(.62,.60,.56)*(.7+.5*rag(X*1.7)),smoothstep(.05,.16,tor));
  vec3 light=(uAmb*.85+uGnd*.35+uSunC*.10)*(.34+.95*day)+uSunC*.16*exp(-max(tor,0.)*.45); c*=light*(1.-.7*uNight)+vec3(1.0,.66,.34)*uNight*.55; c*=mix(.42,1.,ink); c+=lamp*mix(vec3(.55,.60,.62),vec3(1.1,.80,.45),uNight)*max(step(.35,r),hall);
  vec4 at=projectionMatrix*viewMatrix*vec4(D*best+uCam,1.); gl_FragDepth=clamp(.5+.5*at.z/at.w,0.,1.)*uND;
  gl_FragColor=vec4(hazed(c,vR,uHaze),.9);
}`;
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
    g.setAttribute('aBlock',this.data); g.setAttribute('aSize',this.size); this.cuts=roads(n,3); wear(g,this.cuts); this.u={...U,uPeek:{value:new T.Vector4()}}; const FIT=(back)=>`${back?'if(aCa0.w<=0.&&aCa1.w<=0.&&aCa2.w<=0.||length(aBlock.xz-uCW)>1500.){ gl_Position=vec4(2.,2.,2.,1.); return; }':''} ${PASS(3)} vCut=aCa0.w+aCa1.w+aCa2.w; vIn=uPeek.w>0.&&abs(uPeek.w-1.-aBlock.w)<1e-5?1.:0.;`, HV=`${HOLD(3,'attribute')} ${HOLD(3,'v')} flat varying float vCut,vIn; uniform vec4 uPeek;\n`, HF=`${HOLD(3,'v')} flat varying float vCut,vIn; uniform vec4 uPeek;${BORE(3)}\n// between the camera and him nothing stays standing in the block he is in\nfloat sight(vec3 rel,vec3 p){ if(vIn<.5) return 1e3; float l=length(uPeek.xyz); if(l<1.3) return 1e3;          /* seen with his own eyes */ vec3 d=uPeek.xyz/max(l,.1); float a=clamp(dot(rel,d),0.,l); vec3 o=rel-d*a,u=normalize(cross(d,vec3(.05,1.,.02))),w=cross(u,d); float g=atan(dot(o,u),dot(o,w)+1e-5)/6.28318; return length(o)-(1.5+1.3*a/max(l,1.))*(.82+.16*saw(g*8.)+.10*saw(g*19.+.3)); }`;
    const make=back=>new T.ShaderMaterial({
      uniforms:this.u, side:back?T.BackSide:T.FrontSide,
      vertexShader:`#define VERT
        ${SKY}
        ${HV}        attribute vec4 aBlock; attribute vec3 aSize;
        varying vec3 vR,vP,vN,vS; varying float vId;
        void main(){
          ${FIT(back)}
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
      fragmentShader:SKY+HF+`
        varying vec3 vR,vP,vN,vS; varying float vId;
        float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+vId*61.)*43758.5453); }
        // x: window, y: a number for each window
        vec2 panes(vec2 w,float k,float px,float ribbon){
          vec2 cell=vec2(3.9,3.6)*k, c=w/cell, f=abs(fract(c)-vec2(.5,.54)); float aa=px/cell.y;
          float m=(1.-smoothstep(.27-aa,.27+aa,f.y))*mix(1.-smoothstep(.31-aa,.31+aa,f.x),1.,ribbon);
          return vec2(m,rnd(floor(c)+k*17.));
        }
        ${back?ROOMS:''}
        void main(){
          float torn=1e3; if(vCut>0.||vIn>.5){ torn=min(vCut>0.?bore(vP):1e3,sight(vR,vP)); if(torn<0.) discard; }
          ${back?'rooms(); return;':''}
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
            // skylights, slabs, a yellow line along the edge and now and then a landing circle
            vec2 sl=vec2(vP.x,vP.z)/2.5,sf=abs(fract(sl)-.5); float close=1.-smoothstep(.10,.45,px); top*=1.+close*(.12*rnd(floor(sl)+3.)-.06); top*=1.-.30*close*smoothstep(.468-px*.3,.488,max(sf.x,sf.y));
            float mx=max(q.x,q.y); vec3 sky2=mix(vec3(.05,.17,.30),vec3(.30,.55,.78),step(.5,fract((u.x+u.y)*2.1))); sky2=mix(sky2,vec3(.82),max(step(.262,mx),step(min(q.x,q.y),.012)*close)); top=mix(top,sky2,unit);
            float pad=step(.66,id3)*step(.0,min(vS.x,vS.z)-24.),pr=length(vec2(vP.x,vP.z)),aa=px*1.2+.03; top=mix(top,wallC*.55,pad*(1.-smoothstep(9.-aa,9.+aa,pr))); float paint=(1.-smoothstep(.30-aa,.30+aa,abs(pr-7.6)))+max((1.-smoothstep(.45-aa,.45+aa,abs(abs(vP.x)-2.)))*step(abs(vP.z),3.4),(1.-smoothstep(.45-aa,.45+aa,abs(vP.z)))*step(abs(vP.x),2.)); top=mix(top,vec3(.86,.84,.78),pad*min(1.,paint));
            top=mix(top,vec3(.86,.60,.07),(1.-smoothstep(.12,.12+aa,abs(corner-2.1)))*step(.40,id2)*close); top=mix(wallC*1.05,top,smoothstep(1.,1.25,corner));
            c=top*(uAmb*.74+uSunC*(.09+.78*max(0.,uSun.y)));
          }
          c*=1.-.78*uToon*(1.-smoothstep(.16+px*.5,.30+px*1.1,corner))*(1.-smoothstep(2.,6.,px));
          c*=mix(1.,.62+.38*tall,step(abs(n.y),.5));
          if(torn<.62) c=mix(c*.12,(vec3(.60,.57,.52)+.25*wallC)*(uAmb*.8+uSunC*(.08+.25*max(0.,dot(n,uSun))))*(.70+.42*rag(vP*1.6)),smoothstep(.05,.13,torn)*(1.-smoothstep(.50,.56,torn)));
          c=c*(1.-.35*uNight)+uNight*glow*mix(vec3(1.25,.62,.17),vec3(1.1,.86,.52),id3);
          gl_FragColor=vec4(hazed(c,vR,uHaze),.9);
        }`
    });
    this.mesh=new T.Mesh(g,make(false)); this.halls=new T.Mesh(g,make(true)); this.halls.visible=false;
    for(const m of [this.mesh,this.halls]){ m.frustumCulled=false; scene.add(m); }
    this.rebuild();
  }
  rebuild(){
    let n=0; blocks.clear(); foot.clear(); this.list=[]; this.falling=[]; this.down=0; this.heal();
    const spacing=LITE?66:49;
    for(let j=0;j<28;j++) for(let side of [-1,1]) for(let k=0;k<22;k++){
      const x=side*(616+k*spacing+hash(k,j,43)*15);
      const z=-2090-j*80+side*21;
      if(hash(k*side,j,321)>.91-.026*k || n>=this.data.count) continue;
      const y=relief(x,z);
      if(y<5 || y>150) continue;
      const id=hash(k*side,j,433), f=q=>q-Math.floor(q), w=22+f(id*15)*25, d=35+f(id*24)*27, h=19+id*id*104;
      if(!openGround(x,z,w/2+5,d/2+5)) continue;
      const b={i:n,x,z,y:GRADE*z+y,w,d,h,id,gone:false,floor:-1e9}, c=key(x,z); this.list.push(b); for(const q of new Set([key(x-w/2,z-d/2),key(x+w/2,z-d/2),key(x-w/2,z+d/2),key(x+w/2,z+d/2)])){ if(!foot.has(q)) foot.set(q,[]); foot.get(q).push(b); }
      if(!blocks.has(c)) blocks.set(c,[]); blocks.get(c).push(b);
      this.size.setXYZ(n,w,h,d); this.data.setXYZW(n++,x,b.y,z,id);
    }
    this.g.instanceCount=n;
    this.data.needsUpdate=this.size.needsUpdate=true;
  }
  // ---- roads smashed through (js/holes.js) ----
  // the last three blocks he broke into have a floor where the grass was (ground.js)
  lay(b){ const L=this.laid||=[]; if(L[0]===b) return; const i=L.indexOf(b); if(i>0) L.splice(i,1); L.unshift(b); L.length=Math.min(3,L.length); U.uRoom.value.forEach((f,i)=>{ const q=L[i]; if(q) f.set(q.x,q.z,q.w/2,q.d/2); else f.set(1e7,1e7,1,1); }); U.uRoomN.value=L.length; }
  open(b){ return this.cuts.some(([A])=>A.getW(b.i)>0); }
  heal(b){ for(const [A] of this.cuts){ if(b) A.setW(b.i,0); else A.array.fill(0); A.clearUpdateRanges(); A.needsUpdate=true; } if(!b){ this.cutN=0; this.laid=[]; U.uRoomN.value=0; } }
  road(b,k,a,e,r,fl){ const [A,B]=this.cuts[k]; if(!A.getW(b.i)) this.cutN=(this.cutN||0)+1; A.setXYZW(b.i,a.x-b.x,a.y-b.y,a.z-b.z,r); B.setXYZW(b.i,e.x-b.x,e.y-b.y,e.z-b.z,fl); for(const q of [A,B]){ q.clearUpdateRanges(); q.addUpdateRange(b.i*4,4); q.needsUpdate=true; } }
  peek(b,p,org){ const u=this.u.uPeek.value; u.set(0,0,0,0); if(b) u.set(p.x-org.x-U.uCam.value.x,p.y+.2-org.y-U.uCam.value.y,p.z-org.z-U.uCam.value.z,1+this.data.getW(b.i)); }
  roof(x,z,y,b1){ if(!inTown(x,z)) return -1e9; const L=foot.get(key(x,z)); let t=-1e9; if(L) for(const b of L) if(!b.gone && Math.abs(x-b.x)<b.w/2 && Math.abs(z-b.z)<b.d/2){ const r=b.y+b.h; if(y+1.8>r) t=Math.max(t,r); else if(b===b1 && y+1.8>b.floor) t=Math.max(t,b.floor); } return t; }
  wall(b){ const q=b.id*7.4%1; return q<.40?[.66,.60,.48]:q<.72?[.56,.64,.70]:q<.90?[.58,.45,.33]:[.52,.25,.17]; }
  // a point on foot: may it stand in this block, on a road through it?
  free(b,p){ for(const [A,B] of this.cuts){ const i=b.i,r=A.getW(i); if(!r) continue; const ax=A.getX(i),az=A.getZ(i),dx=B.getX(i)-ax,dz=B.getZ(i)-az,x=p.x-b.x-ax,z=p.z-b.z-az,t=Math.max(0,Math.min(1,(x*dx+z*dz)/Math.max(.01,dx*dx+dz*dz))),y=A.getY(i)+(B.getY(i)-A.getY(i))*t; if(Math.hypot(x-dx*t,z-dz*t)<r*.7 && Math.abs(p.y-b.y-y)<r) return true; } return false; }
  near(p,r,f){ if(!inTown(p.x,p.z)) return; const L=foot.get(key(p.x,p.z)); if(L) for(const b of L) if(!b.gone && Math.abs(p.x-b.x)<b.w/2+r && Math.abs(p.z-b.z)<b.d/2+r) f(b); }
  // the block this point is inside, if any
  hit(p){ let o=null; if(inTown(p.x,p.z)) near9(p.x,p.z,b=>{ if(Math.abs(p.x-b.x)<b.w/2+.5 && Math.abs(p.z-b.z)<b.d/2+.5 && p.y<b.y+b.h && grown(b.x,b.z)>.6) o=b; }); return o; }
  drop(b,now=false){ b.gone=true; this.down++; if(now){ this.data.setY(b.i,b.y-b.h-40); this.data.needsUpdate=true; } else this.falling.push({b,t:0}); }
  // keep the place where a ride starts free
  clear(x,z){ if(inTown(x,z)) near9(x,z,b=>{ if(Math.abs(x-b.x)<b.w/2+14 && z>b.z-b.d/2-14 && z-70<b.z+b.d/2) this.drop(b,true); }); }
  update(x,z,dt){
    this.mesh.visible=Math.abs(x)<7500 && z<3400 && z>-9800; this.halls.visible=this.mesh.visible && this.cutN>0; if(this.cutN && (Math.abs(x)>5200 || z>1200 || z<-7600)){ this.heal(); }
    if(this.falling.length){ for(const f of this.falling){ f.t+=dt; this.data.setY(f.b.i,f.b.y-Math.min(f.b.h+40,8*f.t+58*f.t*f.t)); } this.falling=this.falling.filter(f=>8*f.t+58*f.t*f.t<f.b.h+40); this.data.needsUpdate=true; }
    // far away again: the town is rebuilt
    if(this.down && (Math.abs(x)>4200 || z>-900 || z<-6400)){ for(const b of this.list) if(b.gone){ b.gone=false; this.data.setY(b.i,b.y); } this.falling=[]; this.down=0; this.data.needsUpdate=true; }
  }
}
