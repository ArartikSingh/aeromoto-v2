import * as T from '../vendor/three.module.min.js';
import {patch,LITE} from './shared.js';
const V=(...a)=>new T.Vector3(...a), S=Math.sin,C=Math.cos,PI=Math.PI,tau=PI*2;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const plum=0x261c38,ink=0x101024,ash=0x594568,oak=0x92523d,cream=0xffdeb0,ice=0x9cddff,gold=0xffac43,scarlet=0xec4353,mint=0x52dfdf;
const Q=new T.Quaternion(),M=new T.Matrix4(),D=new T.Euler(),P=V(),N=V(),scale=V();
const unitBox=new T.BoxGeometry(),orb=new T.SphereGeometry(1,12,8),tube=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,12),Y=V(0,1,0);
function paint(dawn){
  return patch(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),{
    key:dawn?'wakeRoom':'nightToys',ink:true,uniforms:dawn?{dawn}:{},
    vhead:'attribute float aLit; varying float vLit; varying vec3 vLocal;',
    begin:'vec3 transformed=position;vLit=aLit;vLocal=position;',
    fhead:'varying float vLit; varying vec3 vLocal;'+(dawn?'uniform float dawn;':''),
    light:`outgoingLight=mix(outgoingLight*.75+diffuseColor.rgb*.21,diffuseColor.rgb*(.84+vLit),min(1.,vLit));`+
      (dawn?`
        vec3 morning=outgoingLight*vec3(1.28,1.03,.82)+diffuseColor.rgb*vec3(.34,.15,.065);
        if(abs(vLit-.48)<.001||abs(vLit-1.3)<.001||abs(vLit-1.65)<.001){
          vec2 p=vLocal.xy-vec2(-.84,1.41);
          morning=mix(vec3(1.8,.56,.19),vec3(.26,.45,1.),smoothstep(-.2,1.11,p.y));
          morning+=vec3(1.65,.88,.23)*exp(-3.55*dot(p,p));
          morning+=vec3(1.7,1.81,1.24)*(1.-smoothstep(.217,.23,length(p)));
          morning+=vec3(.24,.113,.03)*smoothstep(.86,1.,cos(19.*p.y+.32*sin(5.*p.x)));
        }
        if(vLit>2.8)morning=vec3(.008,.008,.021);
        outgoingLight=mix(outgoingLight,morning,dawn);`:'')
  });
}
// Bake many little painted objects into a single indexed mesh per moving part.
class Kit{
  constructor(){this.p=[];this.n=[];this.c=[];this.l=[];this.i=[];this.col=new T.Color();}
  shape(g,x,y,z,w,h,d,color,lit=0,rx=0,ry=0,rz=0){
    if(rx!==null)Q.setFromEuler(D.set(rx,ry,rz));
    M.compose(P.set(x,y,z),Q,scale.set(w,h,d));
    const count=this.p.length/3,A=g.attributes,c=this.col.set(color);
    for(let j=0;j<A.position.count;j++){
      P.fromBufferAttribute(A.position,j).applyMatrix4(M);
      N.fromBufferAttribute(A.normal,j).divide(scale).applyQuaternion(Q).normalize();
      this.p.push(P.x,P.y,P.z);this.n.push(N.x,N.y,N.z);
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
function group(parent){const g=new T.Group();parent.add(g);return g;}
function* bedroom(d){
  const dawn=d.dawn={value:0},roomMat=paint(dawn);
  const room=d.bedroom=group(d.g);room.visible=false;
  let k=new Kit();
  // Open downstage for the camera. Indigo wallpaper, oak wainscot, moonlit planks.
  k.box(0,1,-2.39,7,3.75,.13,0x343260);
  k.box(-3.5,1,0,.14,3.75,5.2,0x212143);
  for(let j=0;j<23;j++){
    const x=(j-11)*.303;
    k.box(x,-.665,0,.3,.12,5.6,j%3?0x57384a:0x613d4d);
    k.box(x,-.11,-2.29,.294,1,.07,plum);
    k.box(x,1.66,-2.318,.018,2.42,.01,0x514674);
  }
  for(const y of [.39,-.55,2.62])k.box(0,y,-2.22,7,.08,.11,ash);
  for(let i=0;i<4;i++)k.shape(tube,.05,-.598+i*.002,.13,2.55-i*.145,.013,2-i*.135,[0x2a1d37,0xc15f5b,0xf3af75,0x763653][i]);
  const X=-.41;
  k.box(X,1.56,-2.16,2.29,1.95,.14,plum);
  k.box(X,1.56,-2.08,2.12,1.78,.03,0x1b3279,.48);
  for(let i=0;i<41;i++)k.box(X+.99*S(i*48),1.56+.83*S(i*7),-2.044,.016,.016,.01,ice,1.3);
  k.ball(X-.44,1.96,-2.025,.28,.28,.015,0xfff7cd,1.65);
  for(let i=0;i<17;i++){
    const h=.16+.24*(1+C(i*5));
    k.box(X-1+i*.125,.68+h/2,-2.01,.13,h,.04,0x151736);
    if(i%3)k.box(X-1+i*.125,.55+h,-1.98,.035,.058,.02,gold,.83);
  }
  for(const j of [-1,0,1]){
    k.box(X+j*1.05,1.56,-1.97,.055,1.85,.07,ash);
    k.box(X,1.56+.89*j,-1.965,2.18,.055,.07,ash);
  }
  for(const s of [-1,1])for(let j=0;j<4;j++)k.ball(X+s*(1.01+.113*j),1.58,-1.89,.125,1.26,.115,j%2?0x563569:0x783b69,0,0,0,s*.08);
  k.box(X,.61,-1.96,2.65,.09,.46,0x827192);
  // Two screen-printed posters, one for the launch and one for the mountain.
  for(const side of [-1,1]){
    const x=side<0?-2.55:1.96;
    k.box(x,1.49,-2.23,1.07,1.46,.06,cream);
    k.box(x,1.49,-2.19,.98,1.37,.02,side<0?0x334d81:0xb44e55);
    k.ball(x-.12,1.72,-2.16,.285,.285,.016,gold,.6);
    for(let j=0;j<4;j++)k.shape(cone,x-.32+.22*j,1.08,-2.136+j*.012,.26,.52+.16*S(j*4),.023,j%2?plum:ash);
    for(const a of [-1,1])k.box(x+.41*a,2.2,-2.15,.21,.082,.012,0xe8be88,0,0,0,.3*a);
  }
  for(let j=0;j<19;j++){
    const x=-3.2+.35*j,y=2.61-.23*Math.abs(S(j*PI/9));
    if(j)k.rod(x-.35,2.61-.23*Math.abs(S((j-1)*PI/9)),-1.82,x,y,-1.82,.009,ink);
    k.ball(x,y-.047,-1.82,.034,.057,.034,j%3?gold:scarlet,1.94);
  }
  k.mesh(room,roomMat);yield;
  k=new Kit();
  k.box(0,-.324,0,1.88,.26,2.97,oak);
  k.box(0,-.17,0,1.83,.29,2.88,0xbb98aa);
  k.box(0,-.06,0,1.82,.12,2.86,0xe4b9ab);
  for(const a of [-1,1]){
    k.box(.92*a,-.247,0,.093,.29,3.03,0x542f3a);
    for(const s of [-1,1])k.box(.92*a,s<0?.035:-.32,1.45*s,.14,s<0?1.28:.57,.14,oak);
  }
  k.box(0,.19,-1.46,1.78,.83,.11,oak);
  for(let i=-4;i<=4;i++)k.box(i*.181,.22,-1.39,.146,.69,.05,0x713d3c);
  k.ball(-.02,.064,-.966,.699,.126,.387,0xffd8bf);
  k.ball(-.52,.105,-1.08,.32,.13,.271,0xeea07a);
  // Nightstand, reading light and an unnaturally bright rectangle.
  k.box(1.38,-.265,-.91,.762,.68,.74,0x693748);
  k.box(1.38,.093,-.91,.82,.085,.78,oak);
  for(let i=0;i<2;i++){
    k.box(1.38,-.11-.273*i,-.522,.69,.226,.065,0x995343);
    k.ball(1.38,-.11-.273*i,-.461,.053,.04,.048,gold);
  }
  k.shape(tube,1.56,.163,-1.1,.153,.05,.153,plum);
  k.rod(1.56,.17,-1.1,1.56,.6,-1.1,.025,gold);
  k.shape(cone,1.56,.672,-1.1,.245,.354,.245,0xff9143,.88);
  k.ball(1.56,.513,-1.1,.15,.05,.15,cream,2);
  k.box(1.24,.158,-.763,.163,.035,.303,ink,0,0,.24);
  k.box(1.24,.178,-.763,.144,.009,.273,mint,2.9,0,.24);
  for(let i=0;i<3;i++)k.box(1.24,.186,-.82+i*.044,.071,.005,.015,cream,3,0,.24);
  k.mesh(room,roomMat);yield;
  // Quilted duvet, tapered at the shoulders, hanging over the bed edges.
  const quilt=new T.PlaneGeometry(2.22,2,44,38),a=quilt.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=.61-a.getY(i),edge=Math.abs(x);
    a.setXYZ(i,Math.sign(x)*Math.min(edge,.936+.08*Math.max(0,edge-.93)),.087+(.426-.121*smooth(-z*3))*Math.exp(-x*x*2.62)*(1.045-.14*z)+.074*Math.exp(-((z-1.08)**2)*33-x*x*9)+.017*C(x*23+z*4)-2.6*Math.max(0,edge-.89)-1.8*Math.max(0,z-1.4),z+.042*S(5*x));
  }
  quilt.computeVertexNormals();
  const cloth=patch(new T.MeshLambertMaterial({side:T.DoubleSide}),{key:'moonQuilt',ink:true,
    vhead:'varying vec2 vSheet;',begin:'vec3 transformed=position;vSheet=uv;',fhead:'varying vec2 vSheet;',
    color:`vec2 q=vSheet*vec2(9.,8.);vec2 p=abs(fract(q)-.5);
    diffuseColor.rgb=mix(vec3(.066,.108,.29),vec3(.124,.26,.48),mod(floor(q.x)+floor(q.y),2.));
    if(p.x>.472||p.y>.472)diffuseColor.rgb*=.49;
    if(p.x+p.y<.21)diffuseColor.rgb=vec3(.92,.52,.17);
    if(vSheet.y>.914)diffuseColor.rgb=vec3(.7,.55,.45);`});
  d.blanket=new T.Mesh(quilt,cloth);room.add(d.blanket);yield;
  k=new Kit();
  // Toys on the shelf and beside the rug.
  k.box(-1.83,-.315,-.63,1.41,.56,.61,plum);
  k.box(-1.83,-.01,-.63,1.51,.086,.69,oak);
  for(let j=0;j<7;j++)k.box(-2.35+j*.124,-.31,-.32,.095,.35,.12,[gold,scarlet,ice][j%3],0,0,0,.09);
  for(const x of [-2.34,-1.92]){
    k.shape(tube,x,.218,-.51,.121,.35,.121,cream);
    k.shape(cone,x,.475,-.51,.154,.236,.154,scarlet);
    k.box(x,.265,-.39,.052,.104,.024,plum);
  }
  k.box(-2.13,.153,-.51,.39,.23,.18,cream);
  for(let j=0;j<4;j++)k.box(-2.28+.1*j,.30,-.51,.059,.071,.18,cream);
  k.shape(tube,-1.43,.078,-.58,.145,.066,.145,ice);
  k.shape(tube,-1.43,.186,-.58,.13,.197,.13,0x116fb1,.52);
  for(let j=0;j<11;j++)k.ball(-1.43+.119*S(j*.57),.293+.021*C(3*j),-.58+.119*C(j*.57),.048,.039,.048,mint,.65);
  k.shape(tube,-1.43,.416,-.58,.118,.067,.118,oak);
  for(const s of [-1,1])k.rod(-1.43+s*.12,.19,-.58,-1.43+s*.09,.405,-.58,.009,ice,1.5);
  k.shape(tube,-.97,.87,-1.89,.058,.34,.058,cream,0,0,0,-.23);
  k.shape(cone,-.92,1.103,-1.89,.073,.162,.073,scarlet,0,0,0,-.23);
  k.ball(-.96,.924,-1.834,.035,.035,.016,ice,.92);
  for(const s of [-1,1])k.box(-1+.063*s,.751,-1.89,.038,.16,.079,scarlet,0,0,0,.41*s);
  for(const s of [-1,1]){
    const x=1.51+s*.29;
    k.shape(tube,x,-.429,.58,.152,.093,.152,ink,0,PI/2);
    k.shape(tube,x,-.429,.58,.091,.105,.091,ice,0,PI/2);
    k.rod(x,-.429,.58,1.51+s*.13,-.195,.58,.029,gold);
  }
  k.box(1.48,-.205,.58,.524,.097,.156,scarlet,0,0,0,.12);
  k.box(1.345,-.138,.58,.19,.055,.127,plum);
  k.rod(1.68,-.18,.58,1.74,-.022,.58,.018,ash);
  k.rod(1.74,-.022,.46,1.74,-.022,.7,.019,ink);
  for(let j=0;j<12;j++){
    const x=1.62*C(j*2.1),z=1.71+.53*S(3*j);
    k.box(x,-.55+j*.003,z,.29,.031,.38,j%4?cream:scarlet,0,0,j*1.54);
  }
  k.mesh(room,roomMat);yield;
  d.zs=[];
  for(let j=0;j<3;j++){
    k=new Kit();
    for(let i=0;i<5;i++){
      k.box((i-2)*.022,.054,0,.023,.022,.018,cream,1.6);
      k.box((i-2)*.022,-.054,0,.023,.022,.018,ice,1.6);
      k.box((i-2)*.022,(i-2)*.022,0,.023,.023,.018,cream,1.6);
    }
    d.zs.push(k.mesh(room,roomMat));
  }
  d.glow=new T.PointLight(0x53ebff,1.2,1.85);d.glow.position.set(1.22,.31,-.77);room.add(d.glow);
  d.sunrise=new T.PointLight(0xffb661,0,5.8);d.sunrise.position.set(-.84,1.49,-1.72);room.add(d.sunrise);
  const lamp=new T.PointLight(0xff9b49,3.7,3.4);lamp.position.set(1.44,.496,-.94);room.add(lamp);
}
export class Dream {
  constructor(near){this.g=group(near);this.g.visible=false;this.ready=false;this.mat=paint();}
  *parts(){yield* bedroom(this);yield* memories(this);yield* nightmare(this);this.ready=true;yield;}
  room(on,t,at,dawn=0){
    if(!this.ready)return;
    this.bedroom.visible=on;if(!on)return;
    this.g.visible=true;this.bedroom.position.copy(at);
    this.dawn.value=dawn;
    this.sunrise.intensity=5.6*dawn;
    this.blanket.scale.y=1+.032*S(t*2.15);
    this.glow.intensity=(1-dawn)*(1.14+.42*S(t*3)+.24*C(t*8));
    this.zs.forEach((z,i)=>{
      const k=(t*.39+i/3)%1;
      z.visible=dawn<.999;z.position.set(-.21-.46*k+.067*S(8*k),.53+.95*k,-.81);
      z.rotation.set(-.22,.35,.24*S(5*k));z.scale.setScalar((1-dawn)*(.65+k)*smooth(k*8)*smooth((1-k)*6));
    });
  }
  void(on,t,cam,fall=1){
    if(!this.ready)return;
    this.dark.visible=on;if(!on){this.prev=null;return;}
    this.g.visible=true;
    this.dark.position.copy(cam.position||cam);
    if(cam.quaternion){
      N.set(0,0,-1).applyQuaternion(cam.quaternion);
      this.dark.rotation.y=Math.atan2(-N.x,-N.z);
    }
    const dt=this.prev==null?0:Math.min(.08,Math.max(0,t-this.prev));
    this.prev=t;this.scroll=(this.scroll||0)+dt*(1.26+fall*3.4);
    for(let i=0;i<this.bits.length;i++){
      const m=this.bits[i],a=.25*t+5*i,y=((i*3.714+10.6+this.scroll)%26)-13;
      m.position.set((i%2?1:-1)*(3.83+.77*S(a)),y,-8.36-2.3*(i%3));
      m.rotation.set(.21*S(a),.39*t+i*2.4,.23*C(a));
      m.scale.setScalar((.83+.16*C(i))*smooth((13-Math.abs(y))*.36));
    }
  }
  phone(on,t,at,size=1,mood=0){
    if(!this.ready)return;
    const g=this.device;g.visible=on;if(!on)return;
    this.g.visible=true;
    const m=smooth(mood),wake=smooth((m-.04)*2.2),rage=smooth((m-.26)*1.7);
    g.position.copy(at);
    g.scale.setScalar(size*(1+.019*m*S(10*t)));
    if(this.dark.visible)g.lookAt(this.dark.position);else g.quaternion.identity();
    g.rotateZ(.08*m*S(3.3*t));g.rotateY(.11*m*S(1.92*t));
    this.wait.visible=wake<.56;this.wait.position.y=.015*S(t*4);
    this.grin.visible=wake>0;this.grin.scale.set(1,Math.max(.01,wake*(1-.93*Math.pow(Math.max(0,C(t*2.26)),96))),1);
    for(const {side,arm,pos,plug} of this.tendrils){
      arm.visible=plug.visible=rage>.01;if(!arm.visible)continue;
      const time=t*4+side;
      for(let i=0;i<=28;i++){
        const u=i/28,x=side*(.24+rage*(.53*u+.096*S(5*u+time)*u)),y=-.266+rage*(.53*u-.23*S(6*u)+.18*u*S(time+8*u)),z=.024+rage*u*(.29+.17*C(7*u+time));
        for(let j=0;j<8;j++){
          const a=j*PI/4,r=(i%7?.027:.034)*rage;
          pos.setXYZ(8*i+j,x-r*C(a)*S(5*u),y+r*C(a)*C(5*u),z+r*S(a));
        }
        if(i===28){plug.position.set(x,y,z);plug.rotation.z=-side*.56+.39*S(time);plug.scale.setScalar(rage);}
      }
      pos.needsUpdate=true;arm.geometry.computeVertexNormals();
    }
    for(let i=0;i<8;i++){
      const b=this.alerts[i],a=t*(1.3+.11*i)+2.4*i;
      b.position.set(.58*C(a),.65*S(a*1.45+i),.071+.4*S(a));
      b.rotation.z=.22*S(t*13+i);
      b.scale.setScalar(smooth((m-.15-i*.07)*6)*(.81+.19*S(t*11+i)));
    }
  }
  hide(){
    this.g.visible=false;
    if(this.bedroom)this.bedroom.visible=false;
    if(this.dark)this.dark.visible=false;
    if(this.device)this.device.visible=false;
    this.prev=null;this.scroll=0;
  }
}
// Mattress centre at b.p - O, head toward -Z, face tilted toward the nightstand.
export function sleep(r,b,O,t){
  if(r.portrait){const face=r.portrait.userData.expression;face.alert.value=0;face.blink.value=1;}
  const hip=V().copy(b.p).sub(O).add(V(0,.234+.012*S(t*2.15),.045)),up=V(0,0,-1),face=V(.13,1,0).normalize();
  r.torso(hip,up,up,face,up,V(.46,1,0).normalize());
  for(const side of ['L','R']){
    const s=side==='L'?1:-1;
    r.arm(side,hip.clone().add(V(.252*s,-.026,.103)),V(s,-.6,0),V(-.26*s,.03,1),face);
    r.leg(side,hip.clone().add(V(.151*s,-.086,s>0?.93:.917)),V(s*.57,1,0),V(s*.65,.33,.88),up);
  }
  r.hands(1);
}

function* memories(d){
  const g=d.dark=group(d.g);g.visible=false;
  const sky=new T.Mesh(new T.SphereGeometry(120,20,12),new T.MeshBasicMaterial({color:0,side:T.BackSide,fog:false,depthWrite:false}));
  sky.renderOrder=-99;g.add(sky);
  const stars=new Kit();
  for(let i=0;i<210;i++){
    const a=i*2.4,h=2*(i+.5)/210-1,R=59*Math.sqrt(1-h*h),r=i%13?.102:.176;
    stars.box(R*S(a),h*59,R*C(a),r,r,r,i%4?ice:cream,1);
  }
  stars.mesh(g,d.mat);yield;
  d.bits=[];
  for(let i=0;i<7;i++){
    const k=new Kit(),tint=[0x99e959,gold,0x88fbff,0x429ffd,0xff7258,0xb0a6ff,cream][i];
    if(i===0||i===1||i===4||i===5){
      for(let j=0;j<11;j++){
        const a=j*2.4,x=.95*C(a),z=.78*S(a);
        k.shape(cone,x,-.51,z,.76,1.2+.52*C(5*j),.64,j%2?plum:ash,0,PI);
        k.shape(tube,x,-.06,z,.66,.27,.61,i<2?0x84b839:0x81728b,.26);
        k.rod(x*1.53,-.21,z*1.6,x*1.53,-.29-.65*Math.abs(C(j)),z*1.6,.033,tint,.7);
      }
      k.shape(tube,0,-.07,0,1.1,.29,1,ash);
    }
    if(i===0){
      for(let j=0;j<13;j++){
        const t=j/12;
        k.box(t*2.4-1.2,.13+1.04*t*t,0,.235,.087,1.15,j%2?oak:0xdf995e,0,0,0,.7*t);
        if(j%3===0)for(const s of [-1,1])k.box(t*2.4-1.2,t*t*.5,s*.46,.09,.19+t*t,.09,plum);
      }
      for(let j=0;j<15;j++)k.ball(S(j*6.93),.16,C(j*6.93),.07,.11,.074,j%2?cream:gold,.71);
    }else if(i===1){
      k.box(0,.68,0,1.86,1.34,1.5,cream);
      for(const s of [-1,1]){
        k.box(s*.54,1.63,0,1.45,.14,1.94,scarlet,0,0,0,-s*.68);
        for(const z of [-1,1]){
          k.box(s*.85,.72,z*.758,.13,1.42,.1,oak);
          k.box(s*.49,.81,z*.77,.41,.47,.048,gold,1.45);
          k.box(s*.49,.81,z*.8,.05,.49,.04,plum);
          k.box(0,.45,z*.797,.4,.9,.058,oak);
          k.box(0,1.3,z*.78,1.89,.12,.089,oak);
        }
      }
      k.box(.63,1.88,-.23,.31,.9,.34,plum);
    }else if(i===2){
      for(let j=-9;j<=9;j++){
        const a=j*.113,x=2.58*S(a),z=2.58*C(a)-2.31;
        k.box(x,.04*j,z,.29,.071,1.49,0x235485,.79,0,a,.135);
        for(const s of [-1,1])k.box(x+.715*s*S(a),.04*j+.074,z+.715*s*C(a),.392,.071,.048,mint,1.9,0,a,.13);
        if(j%3===0)k.box(x,.04*j+.06,z,.18,.03,.053,cream,1.34,0,a,.13);
      }
    }else if(i===3){
      for(let j=0;j<24;j++){
        const x=(j-12)*.134,h=.76+.54*S(j*.176);
        for(let m=0;m<7;m++){
          const a=m*.445;
          k.box(x,h*(1-C(a))*.72-.47,.84*S(a)-.4,.15,.423,.38,m===6?ice:m===5?mint:m>2?0x188db9:0x123490,m*.132,a);
        }
        k.ball(x,h*1.38-.39,.036,.123,.188,.16,cream,.87);
        k.ball(x,1.66*h-.28,.32+.17*S(j),.042,.05,.042,ice,1.2);
      }
    }else if(i===4){
      k.shape(tube,0,1,0,.79,2,.79,ash);
      for(let j=0;j<12;j++){
        const a=tau*j/12;
        k.box(.78*S(a),2.22,.78*C(a),.245,.44,.27,cream,0,0,a);
        if(j%2===0)k.box(.79*S(a),1.3,.79*C(a),.12,.52,.06,gold,1,0,a);
      }
      k.rod(0,2,0,0,3.39,0,.039,oak);
      k.box(.383,3.04,0,.76,.45,.051,scarlet);
    }else if(i===5){
      k.shape(tube,0,1.24,0,.58,2.52,.58,0x334265);
      for(let j=0;j<34;j++){
        const a=j*.364;
        k.box(S(a),.083*j,C(a),.457,.096,.49,cream,.45,0,a,.21);
        k.box(1.235*S(a),.083*j+.071,1.235*C(a),.51,.046,.056,tint,1.42,0,a,.19);
      }
    }else{
      k.ball(0,.12,0,1.98,.244,.261,cream,.51);
      for(const s of [-1,1]){
        k.box(.1,.13,s*1.04,.61,.063,2.05,ice,.48,0,s*.37);
        k.box(.67,.26,s*1.97,.44,.32,.067,scarlet,0,0,s*.37);
        k.box(1.5,.2,s*.41,.36,.071,.8,cream,.5,0,s*.31);
        k.shape(tube,-.13,-.061,s*.91,.139,.61,.139,scarlet,.4,0,0,PI/2);
        for(let j=-5;j<=5;j++)k.box(.19*j,.16,s*.244*Math.sqrt(1-(.19*j/2)**2),.096,.098,.066,0x375986,.75);
      }
      k.box(1.53,.54,0,.4,.82,.08,scarlet,0,0,0,-.35);
    }
    if(i%2===0)for(let j=0;j<43;j++){
      const r=.04+.12*Math.abs(S(j));
      k.box(1.24+j*.032,.11+.61*S(j*41),C(j*8)*.63,r,r,r,j%4?plum:0xbcf329,j%4?0:1.4);
    }
    d.bits.push(k.mesh(g,d.mat));yield;
  }
}

function* nightmare(d){
  const g=d.device=group(d.g);g.visible=false;
  let k=new Kit();
  // The case is one unit tall. Copper corner guards, broken glass and a speaker grille.
  k.box(0,0,0,.549,.978,.091,ink);
  k.box(0,0,.033,.574,.913,.061,ash);
  k.box(0,0,.066,.532,.934,.023,plum);
  k.box(0,-.012,.081,.496,.844,.014,0x151d4a,.49);
  for(const s of [-1,1]){
    k.box(.25*s,0,.093,.009,.84,.009,mint,1.1);
    k.box(0,.421*s-.012,.093,.5,.009,.009,mint,1.1);
    for(const a of [-1,1])k.ball(.241*s,a*.447,0,.046,.048,.059,ash);
  }
  for(let i=-4;i<=4;i++)k.box(.021*i,.446,.086,.012,.011,.009,ink);
  for(let i=0;i<13;i++)k.box(-.002,i*.063-.39,.089,.485,.002,.002,0x423266,.3);
  k.box(.287,.211,.02,.022,.097,.039,scarlet);
  k.box(-.287,.138,.02,.022,.136,.039,gold);
  k.box(0,-.462,.069,.119,.012,.013,0x8885c9,.93);
  for(let i=0;i<5;i++)k.box(-.201+.031*i,.368,.096,.017,.011+.009*i,.004,ice,.84);
  k.box(.181,.361,.096,.074,.036,.004,ice,.96);
  k.box(.181,.361,.099,.064,.026,.004,ink);
  k.box(.158,.361,.103,.014,.022,.004,scarlet,2);
  k.mesh(g,d.mat);yield;
  const grin=d.grin=group(g);
  k=new Kit();
  for(let j=0;j<8;j++){
    const a=j*2.4,x=-.053,y=.231,L=.096+.135*Math.abs(S(j*7));
    const b=x+.5*L*C(a),c=y+.5*L*S(a);
    k.rod(x,y,.097,b,c,.097,.0029,ice,.85);
    k.rod(b,c,.097,b+.52*L*C(a+.41),c+.52*L*S(a+.41),.097,.002,ice,.97);
    k.rod(b,c,.097,b+.03*C(a-1),c+.03*S(a-1),.097,.0016,mint,.9);
  }
  k.ball(0,-.201,.104,.21,.132,.021,ink);
  for(let j=-4;j<=4;j++){
    const x=j*.041,y=.046*(j/4)**2;
    k.shape(cone,x,-.154+y,.13,.024,.051+.023*C(j*2),.012,cream,1,PI);
    k.shape(cone,x,-.283+y,.13,.023,.061+.018*S(j*8),.012,ice,.91);
  }
  k.ball(.041,-.287,.132,.072,.019,.012,scarlet,.8);
  for(const s of [-1,1]){
    k.shape(tube,s*.118,.109,.107,.111,.034,.111,ink,0,PI/2);
    k.shape(tube,s*.118,.109,.131,.089,.024,.089,s<0?scarlet:gold,1.25,PI/2);
    k.box(s*.118,.198,.149,.232,.038,.033,ink,0,0,0,s*.37);
    // A triangular play key and two pause bars stare out from the broken screen.
    if(s<0)k.shape(new T.CylinderGeometry(.062,.062,.012,3),s*.118,.104,.152,1,1,1,ink,0,PI/2,-PI/2);
    else for(const a of [-1,1])k.box(.118+.024*a,.098,.152,.028,.098,.014,ink);
    k.ball(s*.118-.034,.138,.164,.018,.017,.007,cream,2);
  }
  k.mesh(grin,d.mat);yield;
  k=new Kit();
  for(let j=0;j<3;j++)k.ball(.043*(j-1),0,.109,.013,.013,.012,mint,1.9);
  d.wait=k.mesh(g,d.mat);
  d.tendrils=[];
  for(const side of [-1,1]){
    const cable=new T.BufferGeometry(),index=[],colors=[],lit=[],n=28;
    const pos=new T.BufferAttribute(new Float32Array((n+1)*8*3),3).setUsage(T.DynamicDrawUsage);
    for(let i=0;i<=n;i++)for(let j=0;j<8;j++){
      const a=i*8+j,b=i*8+(j+1)%8;
      if(i<n)index.push(a,b,b+8,a,b+8,a+8);
      const c=new T.Color(i%7===0?scarlet:j===2?0x6963a1:0x291643);
      colors.push(c.r,c.g,c.b);lit.push(i%7===0?1.21:.18);
    }
    cable.setAttribute('position',pos);cable.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    cable.setAttribute('aLit',new T.Float32BufferAttribute(lit,1));cable.setIndex(index);
    const arm=new T.Mesh(cable,d.mat);arm.frustumCulled=false;g.add(arm);
    k=new Kit();
    k.box(0,0,0,.143,.132,.125,ash);
    k.box(0,0,.067,.116,.098,.026,scarlet,.91);
    for(const a of [-1,1]){k.box(.038*a,.109,0,.024,.087,.064,cream,1);k.box(.044*a,.157,0,.047,.026,.062,gold,1);}
    d.tendrils.push({side,arm,pos,plug:k.mesh(g,d.mat)});yield;
  }
  d.alerts=[];
  const digits=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001010010010','111101111101111','111101111001111'];
  for(let j=0;j<8;j++){
    k=new Kit();k.shape(tube,0,0,0,.062,.027,.062,0xef1938,.98,PI/2);
    const value=['1','3','7','12','5','99','8','42'][j];
    for(let m=0;m<value.length;m++)for(let i=0;i<15;i++)if(digits[value[m]][i]==='1')
      k.box((m-(value.length-1)*.5)*.045+(i%3-1)*.011,(2-Math.floor(i/3))*.013,.016,.0115,.0135,.005,cream,1.5);
    d.alerts.push(k.mesh(g,d.mat));
    if(j%2)yield;
  }
}
