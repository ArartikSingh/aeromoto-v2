import * as T from '../vendor/three.module.min.js';
import {patch} from './shared.js';

// Drawn in centimetres in the Head joint's rest frame. Eyes and mouth are
// painted on the curved cheek surface, so they follow the profile exactly.
const {sin,cos,PI}=Math;
const facePaint=`
vec3 p=vFace,line=vec3(.024,.009,.019);
float x=abs(p.x),y=p.y;
float aa=clamp(fwidth(p.x)*.48,.018,.16);
vec3 skin=vec3(.817,.421,.258),paint=skin;
if(vLock.x>2.5){
  // Brush strokes follow the growth direction, even as a tip moves.
  float t=vLock.w,u=vLock.z;
  float ribbon=sin(t*3.14);
  float streak=exp(-85.*pow(abs(t-.39-.095*u+.033*sin(7.*u)),2.));
  float filament=exp(-510.*pow(abs(u+.41-.14*ribbon),2.))+.54*exp(-260.*pow(abs(u-.48+.11*ribbon),2.));
  float edge=smoothstep(.7,.98,abs(u));
  paint=mix(vec3(.018,.008,.022),vec3(.089,.036,.079),ribbon*(.69+.31*u));
  paint+=vec3(.083,.037,.07)*(streak*(.7+.29*sin(16.*u+3.*t))+.7*filament*ribbon);
  paint=mix(paint,line*.47,.85*edge);
}else if(vLock.x>1.5){
  paint=mix(vec3(.045,.026,.029),vec3(.016,.007,.019),smoothstep(8.,18.,y));
}else if(vLock.x>.5){
  vec2 q=vLock.zw;
  float d=length(q);
  paint=mix(skin,vec3(.35,.106,.076),1.-smoothstep(.47,.78,d));
  paint=mix(paint,line,.81*(1.-smoothstep(.03,.11,abs(d-.69)))*smoothstep(-.6,.1,q.y));
  paint=mix(paint,skin,1.-smoothstep(.19,.34,length(q-vec2(.24,-.2))));
  paint*=1.-.45*smoothstep(.85,1.,d);
}else{
  paint*=mix(vec3(.81,.70,.69),vec3(1.),smoothstep(-4.8,1.9,y+.17*p.z));
  paint*=1.-.32*smoothstep(14.2,19.,y+.26*x);
  if(p.z>3.&&x<9.7){
    float lid=max(blink,smoothstep(.985,.999,cos(uT*1.96+1.))*(1.-alert));
    float u=(x-4.67)/2.69,arc=max(0.,1.-u*u);
    float low=11.75+.45*u-arc*(.61+.33*alert);
    float top=mix(11.75+.45*u+arc*(1.04+.52*alert),low,lid);
    float dist=max(y-top,low-y);
    paint=mix(paint,vec3(.56,.193,.14),.35*exp(-.29*(y-10.)*(y-10.)-.25*(x-6.)*(x-6.)));
    paint*=1.-.26*exp(-.54*(y-top)*(y-top))*arc;
    if(abs(u)<1.){
      vec3 eye=vec3(1.,.925,.813);
      vec2 q=vec2(x-4.42,y-12.03);
      float r=length(q);
      vec3 iris=mix(vec3(.013,.086,.109),vec3(.14,.88,.76),smoothstep(-.2,.94,-q.y));
      iris=mix(iris,line,smoothstep(.9,1.12,r));
      iris=mix(iris,line,1.-smoothstep(.39,.54,r));
      eye=mix(eye,iris,1.-smoothstep(1.09,1.09+aa,r));
      eye*=1.-.49*smoothstep(top-.59,top-.27,y);
      eye+=vec3(1.52)*(1.-smoothstep(.132,.22+aa,length(q-vec2(sign(p.x)*.34,.18))));
      paint=mix(paint,eye,(1.-smoothstep(-aa,aa,dist))*(1.-lid));
      paint=mix(paint,line,1.-smoothstep(.052,.064+aa,abs(y-low)+.053*(1.-u)));
      paint=mix(paint,line,1.-smoothstep(.23+.06*u,.25+.06*u+aa,abs(y-top-.097)));
      paint*=1.-.52*(1.-smoothstep(.01,.092,abs(y-top-.68)))*arc*(1.-lid);
    }
    if(u>1.&&u<1.31&&abs(y-12.29-(u-1.)*1.21)<(1.31-u)*1.07)paint=line;
    if(u>-.99&&u<1.12)paint=mix(paint,line,1.-smoothstep(.16+.235*arc,.18+.235*arc+aa,abs(y-13.94-.96*u-.41*arc-.39*alert)));
    // Bridge, tip, nostrils, lip and the healed cut.
    paint*=1.-.21*exp(-2.6*(x-.97)*(x-.97)-.14*(y-10.)*(y-10.));
    paint*=1.-.38*exp(-1.05*x*x-4.*(y-7.73)*(y-7.73));
    paint*=1.-.38*exp(-15.*(x-.52)*(x-.52)-24.*(y-7.46)*(y-7.46));
    paint+=vec3(.093,.075,.052)*exp(-2.*x*x-1.3*(y-8.63)*(y-8.63));
    float mouth=y-4.84+.18*x*x*.2-.54*(1.-alert)*max(0.,sin(uT*.58))*smoothstep(.9,2.44,x);
    paint*=1.-.29*exp(-x*x-6.*(mouth+.69)*(mouth+.69));
    paint=mix(paint,vec3(.16,.036,.028),(1.-smoothstep(.041,.12+aa,abs(mouth)))*(1.-smoothstep(2.29,2.51,x)));
    if(alert>.5&&length(vec2(x/2.56,mouth/1.29))<1.)paint=mouth>.68?vec3(.98,.88,.8):mouth<-.61?vec3(.56,.093,.088):vec3(.08,.005,.02);
    float scar=p.x-6.12-.088*(y-7.)-.22*abs(y-7.);
    paint*=1.-.52*(1.-smoothstep(.027,.09+aa,abs(scar)))*smoothstep(2.7,5.,y)*(1.-smoothstep(9.,10.24,y));
    if(y>6.47&&y<7.4&&abs(scar+.74*(y-7.))<.066)paint*=.67;
  }
}
diffuseColor.rgb=paint;`;
export function animeHead(r){
  const pos=[],flags=[],idx=[];
  function vert(x,y,z,kind=0,sway=0,u=0,t=0){
    pos.push(x,y,z);flags.push(kind,sway,u,t);return pos.length/3-1;
  }
  function quad(a,b,c,d){idx.push(a,b,c,a,c,d);}
  // Fit a separate cheek and muzzle profile to each latitude.
  const rows=[[0,2.2,5,5,.13],[1,5.6,8.5,3.15,.27],[3,8.55,10,1.58,.3],
    [4.1,9,10.5,1,.31],[4.85,9.34,10.66,.94,.55],[5.7,9.64,10.77,.77,.27],
    [7.23,10.2,10.95,.65,.12],[7.94,10.47,11,.68,1.77],[8.55,10.65,11.12,.46,1.91],
    [10.47,11.07,11.32,.3,1.08],[12.03,11.09,11.1,.14,.73],[13.73,11.18,11.4,.22,.38],
    [15.8,11.24,11.55,.13,.17],[20,9.4,10,0,0],[23,6,7,0,0],[24,.1,.1,0,0]];
  for(let j=0;j<rows.length;j++)for(let i=0;i<24;i++){
    const [y,w,d,b,nose]=rows[j],q=i>12?i-24:i;
    const a= Math.sign(q)*PI*(Math.abs(q)/12)**1.46,x=w*sin(a);
    const z=d*cos(a)+b+(cos(a)>0?nose*Math.exp(-x*x*.74)+.74*Math.exp(-((Math.abs(x)-5)**2)/11-((y-9.6)**2)/6):0);
    const n=vert(x,y,z),m=i===23?n-23:n+1;
    if(j)quad(n-24,m-24,m,n);
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)for(let i=0;i<14;i++){
      const a=i*PI/7,u=sin(a)*j*.5,t=cos(a)*j*.5;
      const n=vert(s*(11.03-1.85*u+.22*t-.86*t*t),9.13+3.14*t,1.46+2.21*u,1,0,u,t);
      if(j){const m=i===13?n-13:n+1;quad(n-14,m-14,m,n);}
    }
  }
  // A continuous fitted cap under overlapping, bent blade-shaped locks.
  for(let j=0;j<=6;j++)for(let i=0;i<24;i++){
    const a=i*PI/12,b=.015+j/6*(1.83-.82*cos(a));
    const n=vert(12.14*sin(b)*sin(a),13.6+12.26*cos(b),12.87*sin(b)*cos(a)-.65,2),m=i===23?n-23:n+1;
    if(j)quad(n,m,m-24,n-24);
  }
  // A shadow-coloured throat keeps the jaw connected through head turns.
  for(let j=0;j<3;j++)for(let i=0;i<16;i++){
    const a=i*PI/8,w=[6.45,6,6.6][j],n=vert(w*sin(a),-9+j*7,w*cos(a)-1,0);
    if(i&&j)quad(n-17,n-16,n,n-1);
    if(i===15&&j)quad(n-16,n-31,n-15,n);
  }
  // Bent, tapered tufts. The cross section follows the sweep of each lock.
  function tuft(A,B,C,w){
    const a=new T.Vector3(...A),b=new T.Vector3(...B),c=new T.Vector3(...C);
    for(let j=0;j<=6;j++){
      const t=j/6,h=1-t,p=a.clone().multiplyScalar(h*h).addScaledVector(b,2*h*t).addScaledVector(c,t*t);
      const f=b.clone().sub(a).lerp(c.clone().sub(b),t).normalize();
      const l=new T.Vector3(p.x,p.y-13,p.z).normalize().cross(f).normalize();
      const m=f.clone().cross(l),width=w*(.62+.67*sin(PI*t))*(1-t*t);
      for(let i=0;i<6;i++){
        const angle=i*PI/3,q=p.clone().addScaledVector(l,width*cos(angle)).addScaledVector(m,width*.65*sin(angle));
        const n=vert(q.x,q.y,q.z,3,t*t,cos(angle),t);
        if(j){const k=i===5?n-5:n+1;quad(n-6,k-6,k,n);}
      }
    }
  }
  // Broad overlapping fans at the nape, crown and brow.
  for(let j=-2;j<=2;j++){
    tuft([j*3,19,0],[j*5+1,17,-16],[j*5-3,7+Math.abs(j)*2,-15],4.05);
    tuft([j*3,22,5],[j*5-3,27,-11],[j*5+1,16+cos(j*3)*3,-19],4.62);
    tuft([j*3,20,7],[j*5+4,32-Math.abs(j),1],[j*5+6,26-Math.abs(j)*3,-12],4.26);
  }
  for(const d of [-1,1]){
    tuft([d*6,19,7],[d*15,23,2],[d*14,17,-13],3.45);
    tuft([d*4,23,8],[d*14,22,10],[d*10,11.6,7],3.08);
    tuft([d*4,24,6],[d*8,24,13],[d*8,14.87,10],3.12);
  }
  tuft([3,23,3],[0,26,14],[-5.73,15.35,11.89],3.9);
  tuft([4,23,4],[7,23,14],[-.87,13.06,13.32],3.64);
  tuft([1,23,6],[1,21,13.4],[6.71,15.91,11.98],2.78);
  tuft([-4,23,4],[-6,28,4],[-12.8,28,-4],2.92);
  tuft([-3,24,0],[-4,28,-13],[7,11,-17],4.9);
  tuft([3,24,0],[4,25,-16],[-5,14,-17],4.27);
  const g=new T.BufferGeometry();
  for(const [key,a,n] of [['position',pos,3],['aLock',flags,4]])g.setAttribute(key,new T.Float32BufferAttribute(a,n));
  g.setIndex(idx);g.computeVertexNormals();
  const state={blink:{value:0},alert:{value:0}};
  const mat=patch(new T.MeshLambertMaterial({side:T.DoubleSide}),{
    key:'dawnFace',mask:true,uniforms:state,
    vhead:'attribute vec4 aLock; varying vec4 vLock; varying vec3 vFace;',
    begin:'vec3 transformed=position;vFace=position;vLock=aLock;transformed.x+=aLock.y*(.44*sin(uT*4.9+position.z*.27)+.19*sin(uT*7.));',
    fhead:'varying vec4 vLock;varying vec3 vFace;uniform float blink,alert;',
    color:facePaint,
    light:`vec3 nf=inverseTransformDirection(normal,viewMatrix);
      float lightness=smoothstep(-.94,.91,dot(nf,uSun));
      float grazing=abs(dot(normal,normalize(vViewPosition)));
      vec3 tint=mix(vec3(.72,.54,.61),vec3(1.06,1.,.94),lightness);
      float rim=(1.-smoothstep(.025,.21,grazing))*(1.-lightness);
      outgoingLight=diffuseColor.rgb*tint*(1.-.28*uNight)+.045*outgoingLight+rim*vec3(.27,.063,.032);
      outgoingLight=mix(outgoingLight,vec3(.021,.008,.022),.73*(1.-smoothstep(.014,.083,grazing)));`
  });
  const mesh=new T.Mesh(g,mat);mesh.name='Dawn';mesh.quaternion.copy(r.rq.Head).invert();
  mesh.frustumCulled=false;mesh.castShadow=true;mesh.userData.expression=state;r.B.Head.add(mesh);
  return mesh;
}

// Shared by Lambert cloth and Standard enamel. Coverage follows the projected
// normal gradient so the interior ink stays thin as the camera pulls back.
export const cel=`
  vec3 sight=normalize(vViewPosition),nw=inverseTransformDirection(normal,viewMatrix);
  float nl=dot(nw,uSun), nv=abs(dot(normal,sight));
  float pen=clamp(fwidth(nv)*.92,.04,.31);
  float ink=(1.-smoothstep(.035,.06+pen,nv))*(1.-smoothstep(5.,21.,length(vViewPosition)));
  float lit=smoothstep(-.085,-.045,nl);
  vec3 daylight=(.66+.20*min(uAmb,vec3(1.4))+.17*min(uSunC,vec3(1.5)))*(1.-.32*uNight);
  vec3 band=mix(vec3(.39,.46,.68),vec3(1.),lit)*daylight;
  vec3 gleam=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
  float streak=1.-smoothstep(.04,.06,abs(gleam.y-.23-.16*gleam.x));
  float rim=(1.-smoothstep(.19,.255,nv))*(1.-smoothstep(.05,.13,nl));
  vec3 enamel=diffuseColor.rgb*band+.038*min(outgoingLight,vec3(2.));
  enamel+=vec3(.85,.21,.068)*rim+gloss*(.25*streak+.52*step(.94,dot(gleam,uSun)))*(.45+.55*min(vec3(1.4),uSunC));
  outgoingLight=mix(enamel,vec3(.009,.006,.026),ink);
`;
