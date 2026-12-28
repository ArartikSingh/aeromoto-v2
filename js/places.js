// Buildings are authored in (right, up, front), then baked into plan space.
// One indexed mesh per plan and distance, shared between all its settlements.
import * as T from '../vendor/three.module.min.js';
import { patch,LITE } from './shared.js';
import { WILD, roofAt, rampAt } from './wildmap.js';

const tau=Math.PI*2, sin=Math.sin,cos=Math.cos;
const rand=x=>{const y=sin(131.23*x+37.7)*8351.77;return y-Math.floor(y);};
const wood=0x653924,oak=0x995835,dark=0x302329,iron=0x374052,rock=0xab9780,
  cream=0xffe5b1,gold=0xffb943,red=0xc7412c,blue=0x267389,green=0x678733;
const flags=[red,blue,gold,cream,0x398565];
const STONE=1,TILE=2,WOOD=3,GLASS=4,BOARD=5,LEAF=6,CLOTH=7,FLOWER=8,
  SAIL=9,POND=10,FIRE=11,CEMENT=12,ORANGE=13,THATCH=14,BLOSSOM=15,IVY=16,CURTAIN=17;
const BARK=30,ROT=31,BUD=32,MAIZE=33;
const houseTypes=new Set(['cottage','townhouse','longhouse','inn','chapel','smithy','hall']);
const limits=[9000,48000,LITE?165000:210000];
const paint=new Map();
function material(u){
  return patch(new T.MeshLambertMaterial({side:T.DoubleSide}),{
    key:'wildPlaces',ink:true,uniforms:u,
    vhead:`attribute vec3 aTint,aKind; varying vec3 vTint,vKind,vLocal;
      uniform vec2 millAxis;uniform float health,blossom,waveFront;uniform float radius;`,
    begin:`vec3 transformed=position;vTint=aTint;vKind=aKind;vLocal=position;
      float mode=aKind.x;
      if(mode==9.){
        float rot=uT*.29;
        vec2 turn=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*aKind.yz-aKind.yz;
        transformed+=vec3(turn.x*millAxis.x,turn.y,turn.x*millAxis.y);
      }
      if(mode==7.)transformed.z+=aKind.z*.17*sin(uT*3.+position.x*1.3+position.z);
      // Camera-facing canopies. Offsets live in the two spare kind channels.
      if(mode==33.)transformed.x+=aKind.z*.083*sin(uT*2.2+position.z+position.x*.47);
      if(mode==32.){
        float wake=waveFront<0.?smoothstep(.84*length(position.xz)/radius,.84*length(position.xz)/radius+.15,health*1.13)
          :smoothstep(-3.,11.,waveFront-length(position.xz));
        vKind=vec3(19.,sign(aKind.yz));
        transformed+=vec3(aKind.yz*wake,0.)*mat3(modelViewMatrix);
      }
      if(mode>=18.&&mode<28.){
        vKind.yz=sign(aKind.yz);
        vec2 span=aKind.yz;
        if(mode<18.5){
          float growth=smoothstep(0.,.065,blossom-(mode-18.)*2.5);
          span*=growth;
          transformed.x+=.18*sin(uT*1.4+position.x*.24+position.z*.31);
        }
        if(mode==22.){
          float age=fract(uT*.19+position.x*.34+position.z*.21+position.y*1.7);
          transformed+=vec3(age*(1.5+age*3.)+.25*sin(8.*age),age*5.5,age);
          span*=(.29+age)*smoothstep(0.,.12,age)*(1.-smoothstep(.64,1.,age))*health;
        }
        transformed+=vec3(span,0.)*mat3(modelViewMatrix);
      }
    `,
    fhead:`varying vec3 vTint,vKind,vLocal;
      uniform float health,blossom,radius,waveFront;
      float seedAt(vec2 cell){return fract(sin(dot(cell,vec2(17.41,83.7)))*14372.39);}`,
    color:`
      float matId=floor(vKind.x+.5);
      vec2 uvw=vKind.yz;
      float rad=length(vLocal.xz)/radius;
      float freeK=waveFront<0.?smoothstep(.84*rad,.84*rad+.15,health*1.13):smoothstep(-3.,11.,waveFront-length(vLocal.xz));
      vec3 inkColor=vTint*vTint,litPlace=vec3(0.);
      vec2 grain=texture2D(uNoise,(vLocal.xz+vec2(.45,1.)*vLocal.y)*.063).rg;
      float closeK=1.-smoothstep(80.,260.,length(vRel));
      if(matId==30.){
        float fibre=texture2D(uNoise,vec2((vLocal.x+vLocal.z)*.63,vLocal.y*.045)).r;
        inkColor*=.54+.68*fibre+.21*grain.g;
        inkColor+=vec3(.11,.11,.067)*smoothstep(.63,.78,fibre)*grain.y;
      }else if(matId==31.){
        inkColor=mix(vec3(.14,.21,.028),vec3(.12,.27,.051),freeK);
        litPlace=vec3(.49,1.18,.024)*(1.-freeK)*(.76+.23*sin(2.6*uT+vLocal.y*4.));
      }else if(matId==33.)inkColor=mix(inkColor,vec3(.24,.44,.054),freeK);
      else if(matId==28.){
        vec2 boards=vec2(uvw.x,uvw.y*2.46);
        float slat=floor(boards.y),f=fract(boards.y);
        float bevel=smoothstep(.0,.047+fwidth(f)*.4,min(f,1.-f));
        float grainLine=sin(61.*boards.y+grain.r*4.+boards.x*.8);
        float edge=min(uvw.x,1.-uvw.x);
        float wear=smoothstep(.13,.38,edge)*(1.-smoothstep(.35,.47,abs(uvw.x-.5)));
        float nail=length(vec2((edge-.073)*7.,(f-.46)*.61));
        inkColor*=.78+.34*seedAt(vec2(slat,2.))+.09*grainLine*closeK;
        inkColor*=mix(1.,(.4+.6*bevel)*(.55+.45*smoothstep(.021,.043,nail)),closeK);
        float track=1.-smoothstep(.015,.073,abs(abs(uvw.x-.5)-.147+.026*grain.x));
        inkColor+=vec3(.125,.096,.051)*wear*(grain.y+.31);
        inkColor*=1.-.37*track*(.78+.22*sin(boards.y*17.));
        inkColor+=vec3(.24,.16,.07)*(1.-smoothstep(.032,.05,edge))*step(.27,grain.x);
        inkColor+=vec3(.037,.022,.012);
      }else if(matId==29.){
        float rot=smoothstep(.43,.69,grain.y+.18*grain.r);
        inkColor*=.86+.19*grain.x;
        inkColor=mix(inkColor,vec3(.049,.041,.034),rot*(1.-freeK));
        if(uvw.y<.6&&grain.r>.75&&grain.g>.47&&freeK<.4)inkColor=vec3(.014,.009,.019);
        float row=fract(uvw.y*11.);
        inkColor*=1.-closeK*.33*(1.-smoothstep(.0,.11,row));
      }else if(matId==1.||matId==2.){
        vec2 st=uvw*(matId==1.?vec2(.93,2.12):vec2(1.94,2.51));
        st.x+=.5*mod(floor(st.y),2.);
        vec2 f=fract(st);float h=seedAt(floor(st));
        float line=matId==1.?min(min(f.x,1.-f.x),f.y):f.y-.42*(f.x-.5)*(f.x-.5);
        float aa=min(.53,fwidth(st.y)+fwidth(st.x)*.4);
        inkColor*=mix(1.,(.84+.29*h)*(.54+.46*smoothstep(.01,.065+aa,line)),closeK*(1.-smoothstep(.18,.61,aa)));
        if(matId==2.){
          float joint=min(f.x,1.-f.x);
          float glint=smoothstep(.04,.1,line)*(1.-smoothstep(.11,.23,line));
          inkColor*=mix(1.,(.69+.31*smoothstep(.0,.067+aa,joint))+.24*glint,closeK);
        }
        if(matId==2. && freeK<.85 && grain.x>.76+.18*freeK && h>.44)inkColor*=.2;
      }else if(matId==3.){
        inkColor*=.74+.28*grain.r+.09*sin((uvw.x+.054*grain.y)*29.)*closeK;
      }else if(matId==4.){
        float rim=min(abs(uvw.x-.5),abs(uvw.y-.62));
        float border=min(min(uvw.x,1.-uvw.x),min(uvw.y,1.-uvw.y));
        float openPane=smoothstep(.026,.055,rim)*smoothstep(.062,.083,border);
        inkColor=vec3(.027,.031,.042);
        float flame=.93+.07*sin(6.*uT+vLocal.x*3.);
        vec3 lamp=mix(vec3(.37,.143,.044),vec3(1.36,.54,.11),step(.53,grain.x))*flame;
        litPlace=openPane*mix(lamp*(.16+.57*step(.47,seedAt(floor(vLocal.xz*.24)))),vec3(1.,.49,.115)*(.83+uNight*1.1),freeK);
      }else if(matId==5. && freeK>.48)discard;
      else if(matId==7.||matId==8.){
        if(matId==8.&&freeK<.56)discard;
        if(matId==7.&&uvw.y>.38+freeK+.41*grain.y)discard;
      }else if(matId==10.){
        float ripple=texture2D(uNoise,vLocal.xz*.09+vec2(.017,-.03)*uT).g;
        inkColor=mix(inkColor,vec3(.56,.92,.87),smoothstep(.68,.78,ripple+.13*grain.g));
        litPlace=inkColor*.21;
      }else if(matId==11.)litPlace=vec3(1.6,.61,.09)*(.58+.65*uNight)*(.43+.57*freeK);
      else if(matId==12.){
        float stain=texture2D(uNoise,vec2((vLocal.x+vLocal.z)*.18,vLocal.y*.026)).r;
        inkColor*=.42+.48*stain+.24*grain.y;
        float seam=fract((vLocal.y+.06*grain.r)*.41);
        inkColor*=1.-.19*closeK*(1.-smoothstep(.0,.055,seam));
        inkColor=mix(inkColor,vec3(.038,.098,.02),smoothstep(.46,.71,grain.g*.61+stain*.51));
      }else if(matId==13.)litPlace=inkColor*.71;
      else if(matId==14.)inkColor*=.61+.74*grain.r+.13*sin(uvw.x*49.)*closeK;
      else if(matId==22.){
        float curl=sin(uvw.x*9.+vLocal.y)*cos(uvw.y*11.+uT);
        if(dot(uvw,uvw)+.38*grain.g+.16*curl>.83)discard;
        litPlace=inkColor*.14;
      }
      else if(matId>=23.&&matId<28.){
        // Each head is a small shaded impostor. Stalks and outer leaves
        // are separate so the planting has depth as the player walks past.
        if(freeK<.5&&matId!=24.)discard;
        if(matId==24.)inkColor=mix(vec3(.29,.119,.046),inkColor,freeK);
        vec2 p=uvw;
        float rr=dot(p,p),ang=atan(p.y,p.x+.0001);
        float r=sqrt(rr),gloss=0.;
        if(matId==23.){ // tomato with a five-point calyx
          if(rr>.95)discard;
          vec2 cap=p-vec2(.04,.67);
          if(length(cap)<.21+.13*cos(5.*atan(cap.y,cap.x+.0001)))inkColor=vec3(.09,.24,.026);
          gloss=.57*(1.-smoothstep(.065,.19,length(p-vec2(-.36,.42))));
        }else if(matId==24.){
          float rib=cos(14.*p.x/(1.13-.49*p.y*p.y));
          if(rr>.86+.08*rib)discard;
          inkColor*=.76+.24*rib;
        }else if(matId==25.){
          if(r>.88+.071*sin(7.*ang))discard;
          float leaf=fract(3.2*r+.24*sin(ang*4.+r*5.)+.29*ang);
          inkColor*=.51+.76*leaf;
          inkColor+=vec3(.14,.19,.043)*smoothstep(.78,.95,leaf);
        }else if(matId==26.){
          if(r>.82+.15*cos(15.*ang))discard;
          if(rr<.145)inkColor=vec3(.115,.038,.009)*(1.+.42*sin(56.*p.x)*sin(54.*p.y));
          else inkColor*=.91+.24*cos(15.*ang);
        }else{
          if(rr>.89||p.y>.48-.26*cos(p.x*9.))discard;
          inkColor*=.91+.22*cos(p.x*8.+p.y);
        }
        inkColor*=.54+.57*sqrt(max(0.,1.-rr))+.27*p.y-.14*p.x;
        litPlace=inkColor*.19+vec3(gloss);
      }
      else if(matId>=18.&&matId<23.){
        // Nested scallops, dark undersides and a broken sunlit fringe.
        vec2 pt=uvw;
        float phase=dot(vLocal,vec3(.81,.16,.51));
        vec2 leafUV=pt*vec2(.87,.68)+phase;
        vec2 fleck=texture2D(uNoise,leafUV*.48).rg;
        float edge=dot(pt,pt)+.16*sin(pt.x*19.+phase)*cos(pt.y*15.-phase)
                    +.096*sin(pt.x*36.+pt.y*21.)+.49*(fleck.g-.5);
        if(edge>.86)discard;
        float bevel=sqrt(max(.0,1.-dot(pt,pt)));
        float sunlit=dot(pt,vec2(-.27,.59))+.42*bevel+.45*(fleck.r-.5);
        float dapple=sin(pt.x*31.+phase+fleck.r*7.)*sin(pt.y*37.-phase+fleck.g*6.);
        sunlit+=.115*dapple+.09*sin(pt.y*21.+pt.x*13.);
        float cap=smoothstep(.41,.75,sunlit);
        float rim=smoothstep(.54,.9,edge)*smoothstep(-.25,.51,pt.y);
        inkColor*=.39+.51*smoothstep(-.45,.28,sunlit)+.32*cap+.28*fleck.g;
        inkColor+=vec3(.95,.83,.36)*(.16*rim+.082*cap);
        litPlace=inkColor*((matId==19.||matId==21.) ? .15 : .36)+.072*rim;
      }else if(matId==16.)inkColor=mix(vec3(.114,.052,.024),inkColor,freeK);
      else if(matId==17.){
        vec2 tuft=texture2D(uNoise,vec2(uvw.x*1.7,uvw.y*.34)+vLocal.xz*.031).rg;
        float lip=uvw.y+.28*abs(2.*uvw.x-1.)+.29*tuft.x+.18*grain.y;
        if(lip>1.04+.075*sin(uvw.x*37.))discard;
        inkColor=mix(vec3(.087,.055,.038),inkColor,freeK);
        inkColor*=.38+.66*tuft.g+.32*grain.x+.44*step(.71,tuft.r);
        inkColor+=vec3(.086,.132,.012)*smoothstep(.72,.96,lip);
      }
      if(matId==2.||matId==14.){
        vec3 blight=mix(vec3(.041,.038,.062),vec3(.112,.14,.067),smoothstep(.36,.71,grain.g));
        inkColor=mix(blight,inkColor*1.14,freeK);
      }
      if(matId==29.){
        float damp=smoothstep(.36,.72,grain.g+.11*grain.x);
        inkColor=mix(inkColor,mix(vec3(.11,.064,.054),vec3(.062,.069,.033),damp),.58*(1.-freeK));
        if(uvw.y<.6&&grain.r>.75&&grain.g>.47&&freeK<.4)inkColor*=.14;
      }
      if(matId==21.)inkColor=mix(vec3(.048,.023,.051),inkColor,freeK);
      inkColor*=.84+.28*grain.g;
      float value=dot(inkColor,vec3(.25,.6,.15));
      vec3 faded=mix(inkColor,vec3(value),.46)*vec3(.57,.425,.36)+vec3(.022,.012,.032);
      diffuseColor.rgb=mix(faded,inkColor,freeK);
    `,
    light:'outgoingLight+=litPlace+diffuseColor.rgb*(.115+.06*uNight);'
  });
}

// Packed face builder. A single object-local frame also handles rotated lots.
class Faces{
  constructor(plan,lod,budget=limits[lod]){
    this.plan=plan;this.lod=lod;this.near=lod===2;this.n=0;this.i=0;
    const count=budget*3;
    this.p=new Float32Array(count*3);this.normal=new Int8Array(count*3);
    this.tint=new Uint8Array(count*3);this.kind=new Float32Array(count*3);
    this.index=count>65535?new Uint32Array(count):new Uint16Array(count);
  }
  frame(q){this.q=q;this.c=cos(q.a);this.s=sin(q.a);}
  face(a,b,c,d,color,m=0,w=1,h=1,shade=1){
    const X=b[0]-a[0],Y=b[1]-a[1],Z=b[2]-a[2],x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2];
    const nx=Y*z-Z*y,ny=Z*x-X*z,nz=X*y-Y*x,l=127/(Math.hypot(nx,ny,nz)||1);
    const start=this.n,q=this.q;
    let rgb=paint.get(color);
    if(!rgb){rgb=new T.Color(color);paint.set(color,rgb);}
    for(let j=0;j<(d?4:3);j++){
      const v=j===0?a:j===1?b:j===2?c:d,i=this.n++*3;
      this.p[i]=q.u+v[0]*this.c+v[2]*this.s;this.p[i+1]=(q.y||0)+v[1];
      this.p[i+2]=-q.v+v[0]*this.s-v[2]*this.c;
      this.normal[i]=-(nx*this.c+nz*this.s)*l;this.normal[i+1]=-ny*l;this.normal[i+2]=(nz*this.c-nx*this.s)*l;
      const k=255*Math.sqrt(shade*(j<2?.82:1));
      this.tint[i]=Math.min(255,k*rgb.r**.5);this.tint[i+1]=Math.min(255,k*rgb.g**.5);this.tint[i+2]=Math.min(255,k*rgb.b**.5);
      this.kind[i]=m;
      this.kind[i+1]=m===SAIL?v[0]:m===BLOSSOM?w:(j===1||j===2?w:0);
      this.kind[i+2]=m===SAIL?v[1]-q.h*.77:(j>=2?h:0);
    }
    const I=this.index;
    I[this.i++]=start;I[this.i++]=start+1;I[this.i++]=start+2;
    if(d){I[this.i++]=start;I[this.i++]=start+2;I[this.i++]=start+3;}
  }
  panel(x,y,z,w,h,col,m=0,tilt=0){
    const a=x-w/2,b=x+w/2;
    this.face([a,y-tilt,z],[b,y+tilt,z],[b,y+h+tilt,z],[a,y+h-tilt,z],col,m);
  }
  box(x,y,z,w,h,d,col,m=0,lean=0){
    const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
    const A=[a,y,c],B=[b,y,c],C=[b,y,e],D=[a,y,e];
    const E=[a+lean,y+h,c],F=[b+lean,y+h,c],G=[b+lean,y+h,e],H=[a+lean,y+h,e];
    this.face(D,C,G,H,col,m,w,h);this.face(B,A,E,F,col,m,w,h);
    this.face(A,D,H,E,col,m,d,h,.88);this.face(C,B,F,G,col,m,d,h,.88);
    this.face(H,G,F,E,col,m,w,d);
    if(y>.3&&this.near)this.face(A,B,C,D,col,m,w,d,.48);
  }
  // Wall-mounted trim has no visible back or underside.
  trim(x,y,z,w,h,d,col){
    this.panel(x,y,z+d/2,w,h,col,WOOD);
    this.face([x-w/2,y+h,z-d/2],[x+w/2,y+h,z-d/2],[x+w/2,y+h,z+d/2],[x-w/2,y+h,z+d/2],col,WOOD);
    for(const k of [-1,1]){
      const a=x+k*w/2;
      this.face([a,y,z-d/2],[a,y,z+d/2],[a,y+h,z+d/2],[a,y+h,z-d/2],col,WOOD);
    }
  }
  cone(x,y,z,r,R,h,col,m=0,n=7,dx=0,dz=0){
    const at=(i,t)=>[x+t*dx+(t?R:r)*sin(i*tau/n),y+t*h,z+t*dz+(t?R:r)*cos(i*tau/n)];
    for(let i=0;i<n;i++)this.face(at(i,0),at(i+1,0),at(i+1,1),R?at(i,1):null,col,m,1,h);
  }
  card(x,y,z,w,h,col,mode,shade=1){
    const v=[x,y,z],first=this.n;
    this.face(v,v,v,v,col,mode,1,1,shade);
    for(let i=0;i<4;i++){
      const k=(first+i)*3;
      this.normal[k+1]=127;
      this.kind[k+1]=i===1||i===2?w:-w;
      this.kind[k+2]=i>=2?h:-h;
    }
  }
  tuft(x,y,z,r,h,col,m=LEAF,bud=0,n=6){
    if(m===LEAF||m===BLOSSOM||m===ORANGE||m===IVY){
      const bloom=m===BLOSSOM,mode=bloom?18+bud*.4:m===ORANGE?20:m===IVY?21:19;
      const count=this.near?(bloom?10:r>2.65?(LITE?9:12):LITE?4:6):this.lod?4:2;
      const seed=x*.59+z*.3+y;
      this.card(x,y+h*.45,z,r*.82,h*.49,col,mode,.68);
      for(let j=1;j<count;j++){
        const a=2.4*j+seed,t=rand(seed+j),k=.38+.25*t;
        const px=x+sin(a)*r*.63,pz=z+cos(a)*r*.62;
        const py=y+h*(.29+.47*rand(j+seed*3));
        this.card(px,py,pz,r*k,h*k*.65,col,mode,.83+.32*t);
        if(bloom&&this.near&&j%3===0){
          for(let b=1;b<=3;b++)this.card(px+.15*b,py-h*(.21+b*.14),pz+.12*b,
            r*(.24-.047*b),h*(.26-.045*b),b===3?0xffebe1:col,mode);
        }
      }
      return;
    }
    const ring=i=>[x+sin(tau*i/n)*r,y+h*(.33+.21*rand(i%n+x)),z+cos(tau*i/n)*r*.88];
    for(let i=0;i<n;i++){
      const a=ring(i),b=ring(i+1);
      this.face(a,b,[x+.13*r,y+h,z],null,col,m,bud,1,.91+.23*rand(i+x));
      this.face(b,a,[x,y,z],null,col,m,bud,1,.58);
    }
  }
  *finish(){
    if(this.i>this.index.length)throw Error('Place exceeds triangle budget: '+this.plan.id+' '+this.i/3);
    const g=new T.BufferGeometry();
    const attr=(key,array,norm=false)=>g.setAttribute(key,new T.BufferAttribute(array.slice(0,this.n*3),3,norm));
    attr('position',this.p);attr('normal',this.normal,true);yield;
    attr('aTint',this.tint,true);attr('aKind',this.kind);yield;
    g.setIndex(new T.BufferAttribute(this.index.slice(0,this.i),1));
    g.boundingSphere=new T.Sphere(new T.Vector3(0,40,0),this.plan.R+60);return g;
  }
}

function roof(g,x,y,z,w,d,H,col,m=TILE){
  const left=x-w/2,right=x+w/2,bend=g.near?.21:0;
  for(const s of [-1,1]){
    const a=[left,y,z+s*d/2],b=[right,y,z+s*d/2],c=[right,y+H,z],e=[left,y+H,z];
    if(bend){
      const f=[x,y-.09,z+s*d/2],p=[x,y+H-bend,z+.11];
      g.face(a,f,p,e,col,m,w/2,H*1.5);g.face(f,b,c,p,col,m,w/2,H*1.5);
      const eave=z+s*d/2,outer=eave+s*.105;
      g.face([left,y-.24,outer],[right,y-.24,outer],[right,y-.24,eave-s*.17],[left,y-.24,eave-s*.17],wood,WOOD,w,.27);
      g.face([left,y-.24,outer],[right,y-.24,outer],[right,y+.035,outer],[left,y+.035,outer],col,TILE,w,.39);
      g.face([left,y+.035,outer],[right,y+.035,outer],[right,y+.035,eave-s*.18],[left,y+.035,eave-s*.18],col,TILE,w,.39);
    }else g.face(a,b,c,e,col,m,w,H);
    const end=x+s*(w/2-.32);
    g.face([end,y,z-d/2],[end,y,z+d/2],[end,y+H,z],null,oak,WOOD,w,H);
  }
}
// Small painted trade emblems, read from either end of the market street.
function trade(g,x,y,z,id){
  g.box(x,y+1.02,z+.86,.15,.19,2.08,wood,WOOD);
  g.box(x,y-.71,z+1.58,1.56,1.47,.19,[0x883929,0x27424b,0x305f5d,0x3d385a][id]);
  const line=(a,b,c,d,w=.084)=>strand(g,[x+a,y+b,z+1.73],[x+c,y+d,z+1.73],w,w,cream);
  if(id===0){
    g.panel(x,y-.22,z+1.74,.96,.45,gold,0,.13);
    for(let j=-1;j<=1;j++)g.panel(x+j*.23,y+.011+j*.064,z+1.8,.06,.18,cream,0,-.06);
  }else if(id===1){
    line(-.31,-.42,.24,.34);line(-.15,.49,.52,.09,.16);
  }else if(id===2){
    g.panel(x-.14,y-.26,z+1.74,.44,.71,cream);
    g.panel(x+.07,y-.37,z+1.8,.93,.27,gold);
  }else{
    for(let i=0;i<8;i++)line(-.23+.21*cos(i*tau/8),.21+.21*sin(i*tau/8),-.23+.21*cos((i+1)*tau/8),.21+.21*sin((i+1)*tau/8),.062);
    line(-.11,.09,.44,-.43);line(.21,-.26,.4,-.1);
  }
  for(const k of [-1,1])g.panel(x+k*.54,y+.72,z+1.57,.07,.32,iron);
}
function serviceYard(g,q,z){
  const a=q.w*.12,kind=Math.floor(rand(q.s*12)*5);
  if(kind===0){
    for(const k of [-1,1])g.face([a+k*.36,0,z-1.15],[a+k*.36+.09,0,z-1.15],
      [a+k*.36+.09,3.87,z-.14],[a+k*.36,3.87,z-.14],wood,WOOD);
    for(let j=1;j<=9;j++)g.panel(a+.04,j*.39,z-1.15+j*.102,.81,.072,oak,WOOD);
  }else if(kind===1){
    g.cone(a,0,z-.64,.45,.55,.88,oak,WOOD,8);
    g.cone(a,.79,z-.64,.49,0,.015,blue,POND,8);
    g.cone(a,.6,z-.64,.58,.58,.09,iron,0,8);
  }else if(kind===2){
    for(let j=0;j<4;j++)g.box(a,j*.22,z-.46,2.64-j*.32,.205,.69,j%2?wood:oak,WOOD);
  }else if(kind===3){
    g.panel(0,2.47,z-.53,q.w,.059,wood);
    for(let j=0;j<5;j++)g.panel((j-2)*.94,1.46,z-.56,.84,1.05,flags[j],CLOTH,.04);
  }else{
    for(let j=0;j<2;j++){
      g.cone(a+j*.74,0,z-.46,.21,.34,.52,0xae5037,0,6);
      crop(g,a+j*.74,.51,z-.46,27,.16,.3+j*.5);
    }
  }
}
const plaster=[
  [0xffe7bc,0xedb86d,0xbad6dc,0xeab6a3],
  [0xfff7d8,0xf7d495,0xc5e6e8,0xf3c6b5],
  [0xe5d5bc,0xdcb583,0xb4cad3,0xd2aaa1]
];
const roofs=[
  [0xbb4023,0xde652e,0x994136,0xd14c29],
  [0x8b913c,0xa29642,0x737e3c,0xb1a64c],
  [0x3c6080,0x46526f,0x557889,0x385561]
];
// In this frame l runs along the ridge, b across it. No decoration
// protrudes into the flat strip. Heights come from the same data as riding.
function ridgeRoof(g,q,tile){
  const {w,d,h,top,ax,flat,s}=q,L=(ax?d:w)/2+.4,E=(ax?w:d)/2+.55,F=flat*.5;
  const point=(l,b,dy=0)=>[ax?b:l,roofAt(q,ax?b:l,ax?l:b)+dy,ax?l:b];
  g.face(point(-L,-F),point(-L,F),point(L,F),point(L,-F),0xd8a363,28,1,2*L);
  for(const k of [-1,1]){
    const b=k*E,f=k*F,l=k*(L-.4);
    g.face(point(-L,b),point(L,b),point(L,f),point(-L,f),tile,29);
    g.face(point(-L,b,-.23),point(L,b,-.23),point(L,b),point(-L,b),wood,WOOD,L*2,.23);
    g.face(point(l,-E+.55),point(l,E-.55),point(l,F),point(l,-F),oak,WOOD,2*E,top-h);
    if(!g.lod)continue;
    g.face(point(k*L,-F,-.19),point(k*L,F,-.19),point(k*L,F),point(k*L,-F),wood,WOOD);
    for(const a of [-1,1])g.face(point(k*L,a*E,-.24),point(k*L,a*F,-.19),point(k*L,a*F),point(k*L,a*E),wood,WOOD);
    if(g.near){
      const e=k*(E-.22);
      for(let j=0;j<8;j++){
        const u=L*(j/4-.95);
        strand(g,point(u,e,-.25),point(u,k*(E-1.1),-.86),.10,.13,wood,true);
      }
      if(q.row&&s>.76&&k>0){
        for(let i=-1;i<=1;i++)g.box(i*1.56,top-.44,F+.26,.14,1.06,.15,wood);
        strand(g,point(-1.56,F+.26,.72),point(1.56,F+.26,.72),.065,.065,oak,true);
      }
    }
  }
  if(!g.lod||q.t==='barn')return;
  if(q.t==='chapel'){
    const x=-(F+2.54),z=-d*.29,y=roofAt(q,x,z);
    g.box(x,y-1.69,z,2.54,3.8,2.61,rock,STONE);
    for(const a of [-1,1])for(const b of [-1,1])g.box(x+a*1.08,y+2,z+b*1.08,.22,2.71,.22,wood);
    g.cone(x,y+2.48,z,.89,.34,1.81,0xb68a44,0,9);
    g.box(x,y+4.31,z,2.77,.36,2.77,oak,WOOD);
    g.cone(x,y+4.67,z,2.01,0,4.31,tile,TILE,4);return;
  }
  if(E-F>3&&s>.13){
    const l=-L*(.27+.36*s),b=-F-1.98,x=ax?b:l,z=ax?l:b,y=roofAt(q,x,z),bend=(s-.5)*.64;
    g.box(x,y-.83,z,1.06,3.23,1.04,0x936453,STONE,bend);
    g.box(x+bend,y+2.4,z,1.33,.33,1.3,rock,STONE);
    if(g.near)for(const k of [-1,1]){
      const a=x+bend+k*.28,b=k*.15,H=.52+.28*k*s;
      g.cone(a,y+2.73,z,.24,.17,H,0x9b4a34,STONE,5,b);
      g.cone(a+b,y+2.73+H,z,.235,.24,.14,0x783c30,STONE,5);
      g.cone(a+b,y+2.87+H,z,.19,0,.01,dark,0,5);
    }
    if(g.near&&s>.48)for(let j=0;j<5;j++)g.card(x+bend+.43,y+3.5+j*.118,z,.99,1.12,0xdcd2c4,22);
  }
  if(g.near&&s>.43&&E-F>3.3){
    const x=ax?F+2.22:L*.36,z=ax?L*.36:F+2.22,y=roofAt(q,x,z);
    g.box(x,y-.84,z,1.86,1.96,1.65,cream);
    g.panel(x,y-.17,z+.9,1.16,1.11,gold,GLASS);
    roof(g,x,y+1.09,z,2.19,2.02,.76,tile);
  }
}
function scars(g,q,X,z){
  const {w,h,u,v,s}=q,style=Math.floor(rand(u+v*.76)*3);
  // Storefronts, covered stoops and lean-tos have different profiles.
  if(style===0||q.t==='hall'){
    const W=q.t==='hall'?w*.39:2.14,Y=Math.min(3.67,h-.16);
    g.box(0,.014,z+.98,W*2,.19,1.84,oak,WOOD);
    for(const k of [-1,1]){
      g.box(k*(W-.17),.19,z+1.7,.21,Y-.64,.22,wood,WOOD);
      strand(g,[k*(W-.17),Y-1.21,z+1.71],[k*(W-1.16),Y-.36,z+1.71],.077,.077,oak,true);
    }
    g.face([-W,Y,z],[W,Y,z],[W,Y-.49,z+2.04],[-W,Y-.49,z+2.04],0x886048,29);
    g.box(0,Y-.68,z+2.02,W*2,.21,.24,wood,WOOD);
  }else if(style===1){
    const x=-w*.31,Y=Math.min(h-.17,3.91);
    g.face([x-1.69,Y,z],[x+1.69,Y,z],[x+1.69,Y-.86,z+1.56],[x-1.69,Y-.86,z+1.56],0x70614a,29);
    for(const k of [-1,1])g.box(x+k*1.5,0,z+1.37,.16,Y-.73,.17,wood,WOOD);
    g.box(x,Y-.97,z+1.56,3.45,.12,.15,oak);
  }else{
    g.box(X,.11,z+1.31,2.75,.12,.5,0x978a73,STONE);
    g.box(X,0,z+1.71,3.05,.105,.41,rock,STONE);
  }
  const side=s>.45?1:-1,x=side*(w*.5-.84);
  // A palm and five finger marks in pale clay beside the boarded entrance.
  const mark=X+side*1.38;
  g.panel(mark,1.49,z+.24,.19,.205,cream,BOARD,.035);
  for(let j=-2;j<=2;j++)g.panel(mark+j*.061,1.71-.016*j*j,z+.25,.037,.149-.02*j*j,cream,BOARD,.023*j);
  if(s<.45){
    g.panel(x,1.44,z+.31,.91,.88,wood,BOARD,.16);
    for(const k of [-1,1])g.panel(x,1.82,z+.4+k*.052,.72,.074,cream,BOARD,k*.29);
  }
  if(s>.51){
    g.box(-w*.31,1.11,z+.51,.18,.31,.17,cream);
    g.cone(-w*.31,1.42,z+.51,.049,0,.14,gold,ORANGE);
  }
  const infected=g.plan.nests.some(n=>Math.hypot(n.u-u,n.v-v)<44);
  if(!infected)return;
  for(let j=0;j<6;j++){
    let a=[x+j*.13,.05,z+1.5+rand(j)*1.3];
    for(let i=1;i<=7;i++){
      const f=i/7,b=[x-side*(f*2.12+.53*sin(j+f*6)),f*h*.94,z+.53+.11*cos(j+i)];
      limb(g,a,b,.165-.018*i,.14-.017*i,0x48353c,5,BOARD);
      if(i===3||i===5)g.cone(...b,.22,.06,.25,green,ROT,6);
      a=b;
    }
  }
}
function house(g,q){
  const {w,d,h,t,s}=q,style=g.plan.style,inn=t==='inn',shop=t==='smithy',church=t==='chapel';
  const high=h>6&&!church,z=d/2;
  const wall=plaster[style][Math.floor(rand(q.u*3+q.v)*4)],tile=roofs[style][Math.floor(rand(s)*4)];
  const jet=high&&(inn||s>.86)?1.58:1,dx=.29*jet,dz=q.over?.5:.34*jet;

  const door=style===1?0x286591:wood,beam=style===2?0x866048:wood;
  if(shop&&g.lod){
    g.box(0,0,-1,w,h,d-2,rock,STONE);
    for(const k of [-1,1])g.box(k*(w/2-.25),0,z-.28,.48,h,.48,wood,WOOD);
    g.box(0,.1,z-1.1,3,1.2,1.65,iron,STONE);
    g.tuft(0,1.3,z-1,.79,1.24,gold,FIRE);
    g.box(0,2.7,z-1,3,.6,1.8,iron);
  }else{
    g.box(0,0,0,w,h,d,wall,style===2?STONE:0);
    if(high&&g.lod)g.box(0,h*.48,0,w+dx*2,h*.52-.065,d+dz*2,wall,style===2?STONE:0);
  }
  if(q.over&&!high){
    // The low units only have room for a projecting attic, not another window row.
    g.box(0,h-.57,z+.22,w,.51,.56,wall);
    g.box(0,h-.68,z+.26,w+.12,.15,.63,wood,WOOD);
  }
  ridgeRoof(g,q,tile);
  if(!g.lod)return;
  const X=(s-.5)*w*.27;
  if(!g.near&&s>.42)g.panel(0,1.76,z+.31,2.16,.41,oak,BOARD,.63);
  g.box(0,0,0,w+.17,.65,d+.17,rock,STONE);
  if(!shop){
    g.panel(X,.05,z+.11,1.96,2.04,dark);g.panel(X,.16,z+.18,1.59,1.93,door,WOOD);
    if(g.near&&s<.52){
      g.panel(X,.23,z+.24,1.51,1.78,dark,BOARD);
      g.face([X-.73,.25,z+.29],[X+.47,.11,z+1.27],[X+.38,1.76,z+1.27],[X-.73,2.03,z+.29],door,BOARD);
    }
    for(const k of [0,1]){
      const r=k?.795:.98,Z=z+(k?.18:.11),pt=i=>[X+r*cos(i*Math.PI/8),2.09+r*sin(i*Math.PI/8),Z];
      for(let i=0;i<8;i++)g.face([X,2.09,Z],pt(i),pt(i+1),null,k?door:dark,k?WOOD:0);
    }
    if(g.near){
      g.box(X,0,z+1.06,2.49,.115,.49,rock,STONE);
      g.panel(X,1.42,z+.37,2.27,.25,oak,BOARD,.44);
      g.panel(X,1.15,z+.45,2.19,.24,wood,BOARD,-.59);
    }
    g.box(X,0,z+.43,2.13,.22,.84,rock,STONE);
  }
  for(const k of [-1,1]){
    const corner=k*(w/2-.09);
    g.panel(corner,.61,z+.14,.26,h-.61,beam,WOOD);
    for(const f of [-1,1]){
      const x=k*(w/2+.074),b=f*(z-.12);
      g.face([x,.61,b-.15],[x,.61,b+.15],[x,h,b+.15],[x,h,b-.15],beam,WOOD);
    }
    for(let row=0;row<(high?2:1);row++){
      const x=k*w*.31,y=row?h*.48+1.08:1.37,f=z+(row?dz+.09:.15);
      g.panel(x,y-.12,f,1.68,1.88,dark);g.panel(x,y,f+.06,1.37,1.6,gold,GLASS);
      if(!g.near)continue;
      g.trim(x,y-.26,f+.09,1.92,.21,.45,oak);
      g.panel(x,y+.52,f+.18,1.98,.26,oak,BOARD,k*.45);
      g.panel(x,y+.87,f+.24,1.84,.23,wood,BOARD,-k*.14);
      g.panel(x+k*1.09,y-.27,f+.19,.43,1.36,door,BOARD,k*.39);
      for(const a of [-1,1]){
        g.panel(x+a*1.09,y,f+.075,.48,1.6,door,FLOWER);
        g.panel(x+a*1.09,y+.27,f+.13,.51,.12,oak,FLOWER);
      }
      if(k===1||row||s<.7){
        g.card(x,y+.12,f+.39,.78,.29,0x64943c,21);
        g.trim(x,y-.12,f+.32,1.32,.34,.44,wood);
        for(let a=-1;a<=1;a++)g.card(x+a*.45,y+.34,f+.35,.22,.23,a?0xff5051:gold,26);
      }
    }
    for(let j=0;j<(high?2:1);j++){
      const y=1.24+j*h*.48;
      for(const side of [-1,0,1]){
        if(!side&&k===-1&&shop)continue;
        const wall=side?w/2+(j?dx:0):z+(j?dz:0);
        const pt=(u,v,t)=>side?[k*(wall+t),y+v,side*d*.23+u]:[k*w*.27+u,y+v,-wall-t];
        const face=(a,b,c,e,col,m)=>g.face(pt(...a),pt(...b),pt(...c),pt(...e),col,m);
        face([-.76,0,.075],[.76,0,.075],[.76,1.69,.075],[-.76,1.69,.075],gold,GLASS);
        if(!g.near)continue;
        for(const sign of [-1,1]){
          const edge=sign*.71;
          face([edge,0,.085],[edge+sign*.15,0,.22],[edge+sign*.15,1.77,.22],[edge,1.77,.085],beam,WOOD);
        }
        face([-.96,-.15,.38],[.96,-.15,.38],[.96,0,.38],[-.96,0,.38],oak,WOOD);
        face([-.96,0,.38],[.96,0,.38],[.96,0,0],[-.96,0,0],oak,WOOD);
        face([-.93,1.66,.18],[.93,1.66,.18],[.93,1.83,.18],[-.93,1.83,.18],beam,WOOD);
      }
    }
    if(g.near){
      const x=k*(w*.5+(high?dx+.13:.13));
      g.face([x,.64,-.12],[x,.64,.12],[x,h,.12],[x,h,-.12],beam,WOOD);
      g.panel(k*(w*.5-.19),.64,-z-(high?dz+.13:.12),.24,h-.64,beam,WOOD);
      g.panel(k*w*.18,h-1.06,-z-(high?dz+.15:.15),w*.32,.18,beam,WOOD,k*.89);
      if(k>0&&s<.39){
        const X=w*.5;
        g.face([X+.14,0,-.84],[X+.14,0,.84],[X+.14,2.59,.84],[X+.14,2.59,-.84],dark);
        g.face([X+.21,.1,-.69],[X+.21,.1,.69],[X+.21,2.41,.69],[X+.21,2.41,-.69],door,WOOD);
        g.box(X+.36,0,0,.86,.16,1.91,rock,STONE);
      }
    }
  }
  if(g.near){serviceYard(g,q,-z);scars(g,q,X,z);}
  if(high)g.box(0,h*.48-.19,0,w+2*dx+.18,.29,d+2*dz+.15,beam,WOOD);
  if(!g.near)return;
  for(const k of [-1,1]){
    g.panel(k*w*.17,.6,z+.18,.18,h-.57,beam,WOOD);
    g.panel(k*(w*.5-1.06),h-1.41,z+(high?dz+.2:.29),1.93,.23,beam,WOOD,k*.94);
  }
  g.trim(X,3.19,z+.42,2.58,.19,1.26,beam);
  // A second course of weathered tiles, with vines spilling over the fascia.
  const e=z+(high?dz:0)+.19;
  g.face([-w*.51,h+.25,e],[w*.51,h+.25,e],[w*.52,h-.34,e+.65],[-w*.52,h-.34,e+.65],tile,29);
  for(let j=0;j<3;j++){
    const a=(j-1)*w*.36,b=.71+rand(j+s)*1.1;
    g.face([a-b,h-.33,e+.66],[a+b,h-.33,e+.66],[a+b,h-2.9,e+.73],[a-b,h-2.3,e+.71],0x587232,CURTAIN);
  }
  if(!church&&!q.over&&s<.78){
    const a=-w*.32,b=Math.min(1.95,w*.15),f=z+1.89;
    g.face([a-b,3.41,z],[a+b,3.41,z],[a+b,2.54,f],[a-b,2.54,f],tile,29);
    g.box(a,2.37,f,2*b,.18,.17,wood,WOOD);
    for(const k of [-1,1])g.box(a+k*(b-.17),0,f,.13,2.4,.15,oak,WOOD);
    for(let i=0;i<3;i++){
      const x=a+(i===1?.46:-.46),y=i===2?.82:0;
      g.box(x,y,z+.78,.85,.81,.86,i?oak:wood,WOOD);
      g.panel(x,y+.32,z+1.23,1,.13,cream,BOARD,i%2?.64:-.64);
      g.panel(x,y+.71,z+1.23,.88,.09,wood,BOARD);
    }
  }
  if(shop||inn||s<.28)trade(g,-w*.23,2.64,z,shop?1:inn?3:s<.14?0:2);
  g.panel(X+.56,1.34,z+.29,.16,.16,gold);
  if(inn||style===2&&high){
    const y=h*.48;
    g.box(0,y,z+.82,w*.72,.22,1.47,oak,WOOD);
    g.box(0,y+1.16,z+1.49,w*.72,.15,.17,wood);
    for(let j=-4;j<=4;j++)g.panel(w*j*.086,y+.21,z+1.49,.11,.94,wood,WOOD);
  }
  if(inn){
    g.box(3,3.9,z+1.36,.21,.27,2.94,wood);
    g.box(3,2.28,z+2.42,.22,1.58,1.65,blue);
    g.tuft(3,2.58,z+2.42,.49,.92,gold,FIRE);
  }
  if(church){
    g.panel(0,4,z+.18,2.35,3.6,gold,GLASS);
  }
  for(let j=0;j<6;j++){
    const x=w*.44+.34*sin(j*1.6),y=h-1.13-j*.61;
    g.card(x,y+.56,z+.51,.59,.83,green,21);
    g.panel(x-.11,y+.41,z+.88,.29,.3,j%2?0xf54455:0xff9c82,FLOWER,.07);
    if(j%2===0)g.panel(x-.34,y-.97,z+.72,.31,1.54,0x503941,BOARD,.46);
  }
}

function tree(g,x,y,z,h,r,orange=false){
  const n=g.near?8:g.lod?4:1,leaf=orange?ORANGE:LEAF;
  g.cone(x,y,z,r,r*.43,h*.7,wood,WOOD,g.lod?7:4,r*.49);
  for(let i=0;i<n;i++){
    const a=i*2.4+g.q.s*5,f=i/n,d=n===1?0:h*(.237-.163*f)*(1+.34*sin(i*7.1));
    const X=sin(a)*d,Z=cos(a)*d;
    if(g.near)g.cone(x+r*.23,y+h*.34,z,r*.38,.09,h*(.24+f*.24),wood,WOOD,4,X,Z);
    g.tuft(x+X,y+h*(n===1?.45:.49+.2*f),z+Z,h*(n===1?.35:.218),h*(n===1?.55:.33),
      orange?(i%2?0xf67b12:gold):[0x305b35,0x538533,0x87ad42][i%3],leaf,0,g.near?8:5);
  }
}
// A submerged skirt, a broad shoulder and an offset crown. Use the same
// profile for river stones and the larger boulders among the ruined towers.
function boulder(g,x,y,z,r,h,seed){
  const start=g.n,n=LITE?6:9,phase=rand(seed)*tau,tilt=.18*sin(phase);
  const base=[],rim=[],cap=[],wet=rand(seed+8)>.53;
  const grey=[0x787873,0x938778,0x797f79,0xada089][Math.floor(rand(seed+4)*4)];
  const crown=[x+.19*r*cos(phase),y+h*.78,z+.16*r*sin(phase)];
  for(let i=0;i<n;i++){
    const a=phase+tau*i/n,R=r*(.87+.21*rand(i+seed)),X=R*cos(a),Z=R*sin(a)*.81;
    base.push([x+X*.83,y-h*.52,z+Z*.83]);
    rim.push([x+X,y+h*(.14+tilt*cos(a)+.14*rand(i+8+seed)),z+Z]);
    cap.push([crown[0]+X*.61,y+h*(.59+.14*rand(i+seed)+tilt*.4*cos(a)),crown[2]+Z*.61]);
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    g.face(base[i],base[j],rim[j],rim[i],grey,0,1,1,.62);
    g.face(rim[i],rim[j],cap[j],cap[i],wet&&i%3?0x707947:grey);
    g.face(cap[i],cap[j],crown,null,wet?0x82944b:grey,0,1,1,1.15);
  }
  // Radial normals round the shoulders without another subdivision.
  const cx=g.q.u+x*g.c+z*g.s,cz=-g.q.v+x*g.s-z*g.c;
  for(let i=start*3;i<g.n*3;i+=3){
    const X=(g.p[i]-cx)/r,Y=(g.p[i+1]-y-(g.q.y||0)+.12*h)/h,Z=(g.p[i+2]-cz)/r;
    const scale=127/Math.hypot(X,Y,Z);
    g.normal[i]=X*scale;g.normal[i+1]=Y*scale;g.normal[i+2]=Z*scale;
  }
}
function crop(g,x,y,z,kind,r,s){
  const flower=kind>=26,H=kind===26?1.03+.42*s:kind===27?.53+.24*s:r*.81;
  const color=[0xf2391c,0xff8313,0x91c851,0xffbe15,s>.43?0xfc315b:0xff9063][kind-23];
  const X=x+(flower?.18*(s-.5):0);
  if(flower){
    g.face([x-.018,y,z],[x+.018,y,z],[X+.018,y+H,z],[X-.018,y+H,z],green,FLOWER);
    g.face([x,y,z-.02],[X,y+H,z-.02],[X,y+H,z+.02],[x,y,z+.02],green,FLOWER);
  }
  if(kind===24)g.cone(x,y+H*1.73,z,.041,.031,.16,0x63712a,FLOWER,4,.04);
  if(kind!==23){
    const n=kind===25?5:2;
    for(let j=0;j<n;j++){
      const a=j*tau/n+s*2,L=flower?.29:r*1.26,Y=y+(flower?H*(.19+j*.16):.02);
      const pt=(u,v,h)=>[x+L*(cos(a)*u-sin(a)*v),Y+L*h,z+L*(sin(a)*u+cos(a)*v)];
      g.face(pt(0,0,0),pt(.63,.38,.25),pt(1,0,flower?.86:.78),pt(.63,-.38,.25),j%2?0x638d30:0x3a7734,FLOWER);
    }
  }
  g.card(X,y+H,z,r,r*(kind===24?.79:kind===27?1.36:.96),color,kind);
}
function stall(g,q){
  const h=q.h,cloth=[red,blue,0x378360,0xd88a26][Math.floor(q.s*4)];
  for(const a of [-1,1]){
    g.box(a*1.88,0,-.51,.13,h+.29,.13,wood,WOOD);
    g.box(a*1.88,0,1,.13,h,.13,wood,WOOD);
    g.box(a*1.88,.71,.24,.16,.16,1.76,wood,WOOD);
  }
  g.box(0,.68,1,3.88,.16,.1,oak,WOOD);
  for(let i=0;i<5;i++)g.box(0,.86,-.43+i*.36,4,.09,.346,i%2?0xbe7740:0xa86135,WOOD);
  for(let i=0;i<10;i++){
    const x=-2.1+i*.42,c=i%2?cream:cloth;
    g.face([x,h,1.38],[x+.42,h,1.38],[x+.42,h+.47,-1.45],[x,h+.47,-1.45],c,CLOTH);
    if(g.near)for(let j=0;j<4;j++){
      const p=(k,b)=>[x+.105*k,h-(b?.14+.117*sin(k*Math.PI/4):0),1.38];
      g.face(p(j,0),p(j+1,0),p(j+1,1),p(j,1),c,CLOTH);
    }
  }
  if(!g.near)return;
  g.box(0,h-.085,1.04,4.12,.10,.11,wood);
  for(let j=-1;j<=1;j++){
    const x=j*1.19,p=(u,v,b=0)=>[x+u,.96+.32*v+b,1.06-v];
    g.face(p(-.55,0),p(.55,0),p(.55,.92),p(-.55,.92),wood,WOOD);
    for(const k of [-1,1]){
      const a=k*.55,v=k>0?.92:0;
      g.face(p(a,0),p(a,.92),p(a,.92,.17),p(a,0,.17),oak,WOOD);
      g.face(p(-.55,v),p(.55,v),p(.55,v,.15),p(-.55,v,.15),0xc0864e,WOOD);
    }
    for(let row=0;row<3;row++)for(let i=0;i<4;i++){
      const pos=p((i-1.5)*.26,.15+row*.29,.15+.035*rand(i+j+row));
      g.card(...pos,.145,.134,[0xee301a,0xffac16,0x97c548][j+1],j===1?25:23);
    }
  }
  for(let i=0;i<3;i++)g.panel(.67+i*.4,h-.68,1.08,.32,.68,i%2?blue:cream,CLOTH,.035);
  for(let j=0;j<2;j++){
    g.cone(2.32,0,j-.53,.34,.48,.81,0xc9ac74,0,7);
    g.cone(2.32,.81,j-.53,.48,.16,.39,cream,0,7);
    g.cone(2.32,1.2,j-.53,.16,.25,.17,oak,0,7);
  }
}
function deck(g,q){
  const {t,w,d,h0}=q,kick=t==='kicker',ramp=t==='rooframp',bridge=t==='footbridge';
  const N=ramp?18:kick||t==='ramp'?12:1;
  const p=(x,f,dy=0)=>[x,rampAt(q,f)+dy,d*(f-.5)];
  for(let i=0;i<N;i++){
    const a=i/N,b=(i+1)/N,half=w*.5;
    const n=g.n;
    g.face(p(-half,a),p(half,a),p(half,b),p(-half,b),kick?0xb78644:0xcf995f,28,1,d);
    // Continuous board coordinates across the subdivisions.
    for(let j=0;j<4;j++)g.kind[(n+j)*3+2]=d*(j<2?a:b);
    if(!g.lod)continue;
    for(const x of [-half,half]){
      const base=f=>kick||t==='ramp'?[x,h0,d*(f-.5)]:p(x,f,-.32);
      g.face(base(a),base(b),p(x,b),p(x,a),wood,WOOD,d/N,.32);
    }
    if(!kick)g.face(p(-half,b,-.31),p(half,b,-.31),p(half,a,-.31),p(-half,a,-.31),wood,WOOD);
    if(kick&&i>0&&i<11){
      const width=j=>j<7?.34:1.59*(11-j)/4;
      g.face(p(-width(i),a,.036),p(width(i),a,.036),p(width(i+1),b,.036),p(-width(i+1),b,.036),0xffefd1);
    }
  }
  if(!g.lod)return;
  for(const f of [0,1]){
    const down=kick?h0-rampAt(q,f):-.32;
    if(down)g.face(p(-w/2,f,down),p(w/2,f,down),p(w/2,f),p(-w/2,f),oak,WOOD);
  }
  for(const k of [-1,1]){
    if(ramp){
      const x=k*(w/2-.25);
      for(let j=1;j<=6;j++){
        const f=j/7,y=rampAt(q,f),z=d*(f-.5);
        g.box(x,0,z,.32,y-.17,.36,wood,WOOD);
        if(j>1){
          strand(g,[x,.16,z],p(x,f-1/7,-.36),.115,.115,oak,true);
          strand(g,[x,.16,z-d/7],p(x,f,-.36),.115,.115,wood,true);
        }
        if(g.near)g.box(x,y-.68,z,.51,.18,.56,iron);
      }
    }
    if(bridge){
      const x=k*(w/2+.35),m=Math.max(2,Math.ceil(d/3.1));
      for(let i=0;i<=m;i++){
        g.box(x,rampAt(q,i/m)-.42,(i/m-.5)*d,.15,1.37,.16,wood,WOOD);
        g.box(x-k*.32,rampAt(q,i/m)-.28,(i/m-.5)*d,.84,.15,.18,wood);
        if(i<m)for(let j=0;j<5;j++){
          const knot=l=>p(x,(i+l/5)/m,.78-.23*sin(Math.PI*l/5));
          strand(g,knot(j),knot(j+1),.037,.037,0xb2976b,true);
        }
      }
    }
  }
}
function passage(g,q){
  const {w,h,d,t,open,tall}=q;
  if(t==='gatehouse'){
    const leg=(w-open)/2;
    g.box(0,tall,0,w,h-tall-.19,d,rock,STONE);
    g.box(0,h-.23,0,w,.18,11.2,wood,WOOD);
    g.face([-w/2,h,-5.6],[w/2,h,-5.6],[w/2,h,5.6],[-w/2,h,5.6],0xc68f5e,28,1,11.2);
    for(const k of [-1,1]){
      const x=k*(open+leg)*.5;
      g.box(x,0,0,leg,tall,d,rock,STONE);
      if(!g.lod)continue;
      g.box(x,0,0,leg,.72,d+.38,0x706558,STONE);
      for(let j=-3;j<=3;j++){
        g.panel(x+j*1.36,3.54,d*.5+.1,.52,1.87,gold,GLASS);
        g.panel(x+j*1.36,3.54,-d*.5-.1,.52,1.87,gold,GLASS);
      }
      for(const f of [-1,1]){
        g.box(k*(open*.5+.38),0,f*(d*.5+.16),.72,tall,.5,oak,WOOD);
        g.box(x,tall-.42,f*(d*.5+.26),leg,.41,.61,wood,WOOD);
        g.box(k*(open*.5+.43),4.67,f*(d*.5+.69),.49,.94,.51,gold,FIRE);
      }
      // Keep both approach lines clear across the battlements.
      for(let j=-3;j<=3;j++)if(j!==1)g.box(j*1.83,h,k*5.31,1.23,.39+.55*rand(j+k),.38,rock,STONE);
      g.box(0,tall,k*5.34,open,.39,.47,wood,WOOD);
      for(let j=-1;j<=1;j++)g.panel(j*2,tall+.51,k*5.37,1.21,.59,iron);
    }
    return;
  }
  ridgeRoof(g,q,0x7c5043);
  for(const k of [-1,1]){
    const x=k*(w/2-.3);
    if(!g.lod){g.box(x,0,0,.6,h,d,oak);continue;}
    const N=Math.ceil(d/.61);
    for(let i=0;i<N;i++)if(i%14!==7)g.box(x,0,((i+.5)/N-.5)*d,.21,h,d/N-.036,i%3?oak:wood,WOOD);
    for(let j=0;j<=5;j++){
      const z=(j/5-.5)*(d-.42);
      g.box(x,0,z,.61,h,.42,wood,WOOD);
      strand(g,[x,2.9,z],[k*3.19,h,z],.17,.14,wood,true);
      if(k>0)g.box(0,h-.17,z,w,.29,.39,wood,WOOD);
    }
    g.box(k*(w/2-1.24),3.57,0,2.46,.25,d,oak,WOOD);
    for(let j=0;j<5;j++){
      const z=(j/5-.41)*d;
      g.box(k*(w/2-1.36),3.82,z,1.59,1.14,2.15,0xc79d50,THATCH);
      if(j%2)g.box(k*(w/2-1.47),0,z,1.69,1.58,2.62,0x947344,THATCH);
    }
    for(const f of [-1,1]){
      g.box(k*3.26,0,f*(d/2-.18),.39,h,.47,wood,WOOD);
      g.box(k*3.64,3.2,f*(d/2+.07),.4,.67,.35,gold,FIRE);
    }
  }
}
// A tapered limb with a stable radial frame even for horizontal trunks.
function limb(g,a,b,r,R,col=0x5c4438,n=5,mode=BARK){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dz),L=Math.hypot(h,dy)||1;
  const X=h?dz/h:1,Z=h?-dx/h:0;
  const p=(o,r,i)=>{
    const s=sin(i*tau/n)*r,c=cos(i*tau/n)*r;
    return [o[0]+X*c+Z*dy*s/L,o[1]+h*s/L,o[2]+Z*c-X*dy*s/L];
  };
  for(let i=0;i<n;i++)g.face(p(a,r,i),p(a,r,i+1),p(b,R,i+1),p(b,R,i),col,mode,1,L,.78+.22*rand(i));
}
function rotten(g,q){
  const {s,h,r,t}=q,kind=Math.floor(4*s),birch=kind===1,willow=kind===2,fir=kind===3;
  const bark=birch?0xb1a999:fir?0x433536:willow?0x675349:0x574134;
  const near=g.near,detail=g.lod>0;
  if(t==='fallentree'){
    if(!detail)return;
    limb(g,[0,.46,-q.d/2],[0,.37,q.d/2],q.w*.51,.33,bark,8);
    for(let k=0;k<6;k++){
      const z=(k/6-.42)*q.d;
      limb(g,[0,.41,z],[sin(k*4),1.1+rand(k),z+.82],.18,.04,bark);
      g.card(.4,1,z,.8,.55,0x77a54b,BUD);
    }
    return;
  }
  if(t==='stump'){
    if(!detail)return;
    g.cone(0,-.14,0,r,.71*r,h+.14,bark,BARK,9);
    g.cone(0,h,0,.71*r,0,.035,0xc7a275,0,9);
    g.card(.4,h,0,r,.61,green,BUD);return;
  }
  const lean=(willow?.27:fir?.035:birch?-.14:.097)*h;
  const trunk=f=>[lean*f*f+.24*sin(f*7),h*f,.47*sin(f*5)];
  const forks=fir?13:willow?8:birch?6:7,N=detail?5:2;
  for(let j=0;j<N;j++){
    const a=j/N,b=(j+1)/N;
    limb(g,trunk(a),trunk(b),r*(1.23-a),r*(1.19-b),bark,detail?8:4);
  }
  if(near){
    for(let k=0;k<6;k++){
      const a=k*2.4;
      limb(g,trunk(.12),[2.47*r*sin(a),-.14,2.47*r*cos(a)],r*.53,.08,bark);
      if(k<4){
        const y=.6+k*.42,x=r*.88*sin(a),z=r*.88*cos(a);
        g.cone(x,y,z,.37,.08,.12,0xb58358,BARK,7);
        g.cone(x,y-.05,z,.11,.38,.061,cream,0,7);
      }
      const x=1.65*r*sin(a),z=1.65*r*cos(a);
      g.cone(x,0,z,.061,.041,.23,cream,0,5);
      g.cone(x,.21,z,.18,.04,.14,k===1?green:0xe6d6aa,k===1?ROT:0,6);
    }
    if(!kind){
      g.panel(.19,1.09,r*1.12+.47,r,1.63,0x211921,0,.22);
      for(const k of [-1,1])limb(g,[.17+k*r*.58,.86,r*1.12+.47],[.32+k*r*.39,2.84,r*1.12+.47],.13,.057,bark);
    }
    if(birch)for(let i=0;i<12;i++){
      const [x,y,z]=trunk(.11+i*.06);
      g.panel(x,y,z+r*(1.17-i*.06),r,.068,iron,0,.093);
    }
  }
  const count=detail?forks:4;
  for(let i=0;i<count;i++){
    const a=i*2.399+s*8,f=.26+.63*i/count,D=h*(fir?.28*(1-f):willow?.27:birch?.14:.22);
    const point=(p,x,y,z)=>[p[0]+D*(sin(a)*x+cos(a)*z),p[1]+h*y,p[2]+D*(cos(a)*x-sin(a)*z)];
    const base=trunk(f),elbow=point(base,.68,fir?.012:.117,.09),tip=point(elbow,.46,willow?-.09:fir?.058:.15,-.31);
    limb(g,base,elbow,r*(fir?.28:.49),r*.21,bark,detail?5:3);
    limb(g,elbow,tip,r*.23,.035,bark,detail?4:3);
    if(detail){
      const fork=point(elbow,.22,fir?.057:.142,.32);
      limb(g,elbow,fork,r*.16,.022,bark,4);
      if(near){
        limb(g,tip,point(tip,.14,.063,.21),.069,.007,bark,3);
        limb(g,fork,point(fork,-.25,.065,-.16),.05,.005,bark,3);
        if(i===2){
          g.cone(...elbow,.27,.61,.31,wood,BARK,9);
          for(let j=-2;j<=2;j++)strand(g,[elbow[0]-.62,elbow[1]+.24,elbow[2]+j*.12],[elbow[0]+.62,elbow[1]+.44,elbow[2]-j*.12],.048,.037,oak,true);
        }
      }
      if(willow)for(let k=0;k<5;k++){
        const p=point(tip,-.12*k,.02*k,.09*k),end=point(p,-.09,-.37*rand(k+i)-.085,.08);
        strand(g,p,end,.063,.012,0x918577,true);
      }
      if(i%3===1)g.tuft(...tip,.44,.39,0x88653c);
    }
    g.card(...tip,D*.77+.4,h*.142,fir?0x3a7051:0x679244,BUD);
    if(detail){
      g.card(...elbow,D*.92+.3,h*.16,0x4a7335,BUD);
      g.card(tip[0]+.22,tip[1]+.44,tip[2],.81,.64,i%2?0xffcfac:0x92bf52,BUD);
    }
  }
  if(birch)limb(g,trunk(.24),[h*.17,h*.92,1.21],r*.82,.07,bark,6);
  if(near&&s<.078){
    const [x,y,z]=trunk(.7);
    g.face([x,y+.81,z+.35],[x+.58,y,z+.35],[x,y-1,z+.35],[x-.58,y,z+.35],0x448693,CLOTH);
    strand(g,[x,y-1,z+.35],[x+1,y-3,z+.35],.056,.039,gold);
  }
}
function maize(g,q){
  const {w,d,s}=q;
  const rows=Math.ceil(w/(g.near?1.9:4)),cols=Math.ceil(d/(g.near?1.64:4));
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const k=rand(i*67+j+s),x=w*((i+.35+k*.3)/rows-.5),z=d*((j+.24+k*.56)/cols-.5);
    if(Math.abs(x)<1.78||Math.abs(z)<1.5||k<.17)continue;
    const h=.42+k*1.54,b=.42*sin(i+j);
    g.face([x-.041,0,z],[x+.041,0,z],[x+b+.034,h,z],[x+b-.028,h,z],0xa68a4c,MAIZE);
    for(let a=0;a<(g.near?4:2);a++){
      const u=(a+1)*.17,X=x+b*u,Y=h*u,K=a%2?1:-1;
      g.face([X,Y,z],[X+.26*K,Y+.28,z-.16],[X+.68*K,Y+.17,z+.17],[X+.21*K,Y+.13,z+.12],a%2?0xb3924d:0x84673e,MAIZE);
    }
    if(k>.86)g.card(x+.41,.23,z,.34,.26,0xcc8035,24);
  }
}
function abandoned(g,q){
  const {t,w,d,h,s,r}=q;
  switch(t){
    case 'silo':
      g.cone(0,0,0,r,r,h,0xb5a791,STONE,16);
      g.cone(0,h,0,r+.27,.47,2.34,iron,0,16);
      if(g.lod)for(let i=1;i<=5;i++)g.cone(0,h*i/5-.28,0,r+.08,r+.08,.24,wood,WOOD,16);
      return;
    case 'field':if(g.lod)maize(g,q);return;
    case 'churchyard':
      if(g.near)for(let i=0;i<97;i++){
        const x=(rand(i+s)-.5)*w,z=(rand(3*i+s)-.5)*d;
        g.face([x,.06,z],[x+.18,.08,z-.07],[x+.36,.055,z+.09],[x+.16,.063,z+.13],0x9b753d);
      }
      return;
    case 'drystone':
      g.box(0,0,0,w,h,d,0x867b6c,STONE);
      if(g.near)for(let j=0;j<Math.floor(w);j++)g.box(j-w/2+.48,h,0,.94,.13+.19*rand(j+s),d+.16,0xa69a80,STONE);
      return;
    case 'grave':
      g.box(0,0,0,w,h,d,0x958f85,STONE,.23*s-.12);
      if(g.near){
        g.box(0,.03,0,1.23,.29,.64,0x6b6557,STONE);
        g.box(.23*s-.12,h,0,w*.72,.16,d,rock);
        g.panel(0,.56,d*.5+.06,.44,.51,iron);
        g.panel(0,.65,d*.5+.115,.22,.25,rock);
        boulder(g,0,0,1.07,.81,.36,s);
      }return;
    case 'scarecrow':
      g.box(0,0,0,.11,2.27,.13,wood,WOOD,.11);
      g.box(.06,1.73,0,2.25,.13,.13,wood,WOOD);
      g.cone(0,.83,0,.51,.29,1.13,0x513848,CLOTH);
      g.cone(.11,1.88,0,.26,.35,.51,cream,THATCH);
      g.cone(.11,2.33,0,.66,.24,.21,oak,THATCH);
      g.cone(.11,2.54,0,.26,.2,.21,wood);
      for(const k of [-1,1])g.panel(.11+k*.126,2.13,.34,.093,.061,green,ROT,k*.041);
      return;
    case 'jetty':
      for(let j=0;j<24;j++)g.box(0,h-.16,d*((j+.5)/24-.5),w,.16,d/24-.023,j%2?oak:wood,WOOD);
      for(const k of [-1,1])for(let i=-1;i<=1;i++)g.cone(k*w/2,0,i*d*.47,.19,.16,1.05,wood,WOOD);
      return;
    case 'barricade':
      for(let i=0;i<9;i++){
        const x=w*((i+.5)/9-.5),H=h*(.78+.42*rand(i+s));
        g.box(x,0,.18*sin(i),.61,H,.19,i%3?oak:iron,WOOD,.44*sin(i));
        g.cone(x,0,.42,.17,.14,H,wood,WOOD,5,.26,.14);
        g.cone(x+.26,H,.56,.14,0,.41,cream,0,5,.08,.07);
      }
      for(const k of [-1,1]){
        g.panel(0,.71,.73,w,.28,wood,WOOD,k*.54);
        g.box(k*2.45,.42,-.49,1.67,.73,.74,wood,WOOD);
        g.cone(k*2.45,0,.71,.19,.16,1.51,oak,WOOD);
      }
      return;
  }
  if(!g.near)return;
  switch(t){
    case 'table':
      g.box(0,h-.093,0,w,.093,d*.61,oak,WOOD);
      for(const k of [-1,1])for(const j of [-1,1]){
        g.box(k*w*.42,0,j*.51,.1,h-.096,.1,wood);
        g.cone(k*.7,h,j*.38,.21,.26,.052,cream,0,9);
        g.cone(k*.7,h+.052,j*.38,.19,0,.012,0x925932,0,9);
        g.cone(k*.36,h,j*.38,.081,.11,.24,blue);
      }
      g.cone(0,h,0,.07,.044,.48,cream);
      g.cone(0,h+.48,0,.052,0,.14,gold,ORANGE);
      g.box(.4,h,.03,.41,.12,.19,0xdca464);
      break;
    case 'trough':
      for(const k of [-1,1]){
        g.box(0,0,k*.35,w,h,.12,oak,WOOD);g.box(k*1.04,0,0,.12,h,.78,wood);
      }
      g.box(0,0,0,2,.58,.58,0x345460,POND);break;
    case 'doghouse':case 'coop':{
      const coop=t==='coop',y=coop?.54:0;
      g.box(0,y,0,w,h-y,d,oak,WOOD);
      roof(g,0,h,0,w+.29,d+.35,.53,iron);
      g.panel(0,y+.03,d/2+.06,.59,.73,dark);
      if(coop){
        for(const k of [-1,1])g.box(k*.81,0,0,.16,.58,1.36,wood);
        g.face([-.32,.04,2],[.32,.04,2],[.32,.61,.86],[-.32,.61,.86],wood,WOOD);
        for(let j=0;j<5;j++)g.panel(.51+j*.148,.87,.97,.078,.52,iron);
      }else g.cone(.64,0,.94,.22,.28,.16,blue);
      break;
    }
    case 'sacks':
      for(let j=0;j<3;j++){
        const x=.37*sin(j*2.1),z=.37*cos(j*2.1);
        g.cone(x,0,z,.27,.36,.59,0xb69568);
        g.cone(x,.59,z,.36,.072,.26,cream);g.cone(x,.85,z,.075,.15,.106,oak);
      }break;
    case 'firepit':
      for(let j=0;j<9;j++)boulder(g,r*.73*sin(j*.698),0,r*.73*cos(j*.698),.29,.34,s+j);
      for(let i=-2;i<=2;i++){
        g.box(i*.175,.08,0,.136,.098,.86,0x422724);
        g.panel(i*.175,.151,.41,.113,.064,0xff8826,ORANGE);
        g.card(i*.17,.39,.07,.113,.18,gold,26);
      }break;
  }
}
// Interlaced canes stay visible through the winter. The healing front
// unfurls the leaves on those same stems, including in the outer wood.
function copse(g,q){
  if(!g.lod)return;
  const {r,h,s,t}=q,grass=t==='reeds',thorn=t==='bramble';
  const n=grass?(g.near?19:7):g.near?8:4;
  for(let i=0;i<n;i++){
    const a=i*2.4+s*6,k=(i+.5)/n,x=sin(a)*k*r,z=cos(a)*k*r;
    const H=h*(1-.42*k)*(.84+.31*rand(i+71*s)),X=x*1.28+.16,Z=z*1.26;
    if(grass){
      const b=.055+.082*rand(a),c=i%3?0xb09152:0xd3b471;
      g.face([x-b,-.24,z-b],[x+b,-.24,z+b],[X+b*.27,H*.84,Z],[X-b*.27,H*.84,Z],c,MAIZE);
      g.face([X-.042,H*.84,Z],[X+.042,H*.84,Z],[X+.19,H,Z+.09],null,c,MAIZE);
      if(i%4===0)g.card(X,H*.87,Z,.05,.18,0x884832,24);
      continue;
    }
    const knee=[x*.84,H*.72,z*.84],tip=[X,H*(thorn?.71:1),Z];
    strand(g,[x*.39,-.26,z*.39],knee,.067,.035,wood);
    strand(g,knee,tip,.036,.014,oak);
    if(thorn){
      strand(g,knee,[x-.32,H,z+.23],.045,.002,dark);
      g.face(tip,[X-.11,tip[1]+.03,Z],[X+.08,H+.13,Z-.1],null,wood);
    }
    const size=r*(thorn?.32:.51);
    g.card(X,H*.69,Z,size,H*.48,i%2?0x86ac34:0x437135,thorn?BUD:21);
    if(g.near&&i%2===0)g.card(X,H*.92,Z+.11,.17,.19,i?0xffbe54:0xff847a,26);
  }
}
function village(g,q){
  const {t,w,d,h,r,s}=q;
  if(t==='bramble'||t==='reeds'||t==='bush')return copse(g,q);
  if(t==='deadtree'||t==='fallentree'||t==='stump')return rotten(g,q);
  if(t==='barn'||t==='gatehouse')return passage(g,q);
  if(t==='rooframp'||t==='footbridge'||t==='planks'||t==='kicker'||t==='ramp')return deck(g,q);
  if(t==='keep'){
    g.box(0,0,0,w,h,d,rock,STONE);
    if(g.lod)for(let i=0;i<5;i++){
      g.box(0,h-1-i*5,0,w+.69,.53,d+.69,0x796459,STONE);
      for(const k of [-1,1])for(let j=-2;j<=2;j++)g.panel(j*2.9,h-4-i*5,k*(d/2+.084),.56,1.91,gold,GLASS);
    }
    return;
  }
  if(houseTypes.has(t))return house(g,q);
  if(t==='greattree'||t==='tree'){if(g.lod||t==='greattree')tree(g,0,0,0,h,r);return;}
  if(t==='mill'){
    g.cone(0,0,0,r,r*.66,h,cream,STONE,g.lod?12:6);
    g.cone(0,h,0,r*.85,0,4,red,TILE,8);
    if(!g.lod)return;
    g.panel(0,0,r+.08,2.25,3,wood,WOOD);
    g.cone(0,h*.57,0,r*.92,r*.92,.55,wood,WOOD,12);
    for(let i=0;i<4;i++){
      const arm=(a,b)=>[a*cos(i*tau/4)-b*sin(i*tau/4),h*.77+a*sin(i*tau/4)+b*cos(i*tau/4),r+.34];
      g.face(arm(0,-.15),arm(h*.55,-.15),arm(h*.55,.16),arm(0,.16),wood,SAIL);
      g.face(arm(1.62,.16),arm(h*.54,.16),arm(h*.54,1.86),arm(1.62,.82),cream,SAIL);
    }
    g.tuft(0,h*.77,r+.29,.71,1.16,oak,WOOD);return;
  }
  if(t==='keep'||t==='watchtower'||t==='belltower'){
    const a=r||w/2,tall=t==='belltower';
    g.box(0,0,0,2*a,h,2*a,rock,STONE);
    g.box(0,h-3,0,2*a+1,3.1,2*a+1,oak,WOOD);
    g.cone(0,h,0,a*1.73,0,a*1.64,0x365774,TILE,4,a*.09);
    if(!g.lod)return;
    for(let k=-1;k<=1;k++){
      g.panel(k*a*.55,h-2.66,a+.58,a*.4,2.32,dark);
      if(tall)g.cone(k*a*.55,h-2.57,a+.83,.86,.42,1.62,gold,FIRE);
    }
    for(let y=3;y<h-4;y+=5){
      g.box(0,y,0,2*a+.41,.31,2*a+.41,cream,STONE);
      g.panel(0,y+1,a+.12,.86,2,gold,GLASS);
    }
    g.box(0,h+a,0,.16,a+3,.16,wood);
    g.panel(1.68,h+2*a+1,0,3.28,1.87,red,CLOTH);
    return;
  }
  if(t==='silo')return abandoned(g,q);
  if(!g.lod)return;
  if(t==='gatebeam'){roof(g,0,h-.21,0,w+.65,d+.74,1.2,red);g.box(0,0,0,w,h-.23,d,wood,WOOD);return;}
  if(t==='gatepost'){g.cone(0,0,0,r,r*.86,h,rock,STONE);g.cone(0,h,0,r*1.3,0,2,iron,TILE);return;}
  if(t==='pond'){
    g.cone(0,.09,0,r,0,.019,0x309899,POND,44);
    if(g.near)for(let i=0;i<88;i++){
      const x=sin(i*2.4),z=cos(i*2.4);
      boulder(g,r*x,.04,r*z,.47+1.02*rand(i+5),.36+.91*rand(i),i);
      g.tuft((r-.71)*x,0,(r-.71)*z,.43,.78+rand(i),green);
    }
    return;
  }
  if(t==='stall')return stall(g,q);
  if(t==='well'){
      g.cone(0,0,0,r,r,1.14,rock,STONE,12);g.cone(0,1.06,0,r,0,.021,0x266680,POND,12);
      g.box(0,2.57,0,3.24,.18,.18,wood);
      g.box(.34,1.51,0,.061,1.08,.061,wood);
      g.cone(.34,1.19,0,.26,.36,.46,oak,WOOD,8);
      g.cone(.34,1.5,0,.39,.39,.085,iron,0,8);
      roof(g,0,h-.64,0,4.73,3.46,1.45,red);
    for(const k of [-1,1])g.box(k*1.51,0,0,.22,h,.22,wood);return;
  }
  if(t==='statue'){
    g.cone(0,0,0,r,r*.7,2.6,rock,STONE);g.cone(0,2.6,0,1.4,.84,4.3,0x568a7e);
    g.tuft(0,6.8,0,.85,1.7,gold,0);g.box(1.25,2.6,0,.15,6.6,.15,gold);return;
  }
  if(!g.near)return abandoned(g,q);
  const box=(...a)=>g.box(...a);
  switch(t){
    case 'lamp':
      box(0,0,0,.18,h,.18,wood);box(0,h-.25,.45,.18,.18,1.13,wood);
      box(0,h-1,.91,.43,.67,.43,gold,FIRE);g.cone(0,h-.33,.91,.46,0,.38,iron,0,4);break;
    case 'bench':
      for(const a of [-1,1]){
        box(a*.77,0,-.24,.085,.89,.086,wood);
        box(a*.77,0,.19,.085,.4,.086,wood);
        box(a*.77,.31,0,.11,.079,.57,wood);
        box(0,.398,a*.13,w,.052,.241,oak,WOOD);
        box(0,.68+a*.082,-.23,w,.13,.055,oak,WOOD);
      }
      break;
    case 'fence':
      for(const a of [-1,1])box(a*w*.41,0,0,.16,h,.18,wood);
      for(let i=0;i<2;i++)box(0,.4+i*.39,-i*.12,w,.18,i?.13:d,oak,WOOD);break;

    case 'hive':
      box(0,0,0,2.1*r,.21,2.1*r,oak);
      for(let j=0;j<5;j++){
        const R=r*(1-.021*j*j);
        g.cone(0,.2+j*h*.17,0,R,R*.88,h*.17,j%2?0xd98d36:0xffc659,THATCH,7);
      }
      g.cone(0,.2+.85*h,0,r*.61,0,.18*h,gold,THATCH);
      g.panel(0,.25,r+.08,.37,.18,dark);break;
    case 'haystack':case 'barrel':{
      const col=t==='barrel'?oak:0xeab14f;
      g.cone(0,0,0,r*.87,r,h*.69,col,WOOD);
      g.cone(0,h*.69,0,r,0,h*.31,col,THATCH);
      g.cone(0,h*.45,0,r+.06,r+.06,.13,iron);break;}
    case 'crate':box(0,0,0,w,h,d,oak,WOOD);g.panel(0,h*.38,.69,1.22,.16,wood,0,.46);break;
    case 'handcart':case 'cart':
      box(0,.61,0,w,.72,d,oak,WOOD);
      for(const a of [-1,1]){
        box(a*w*.37,1.38,.5,.13,.13,d+1.52,wood);
        for(const z of [-1,1]){
          const circle=(j,r)=>[a*(w*.51+.07),.63+r*sin(j*tau/10),z*d*.34+r*cos(j*tau/10)];
          for(let j=0;j<10;j++){
            g.face(circle(j,.61),circle(j+1,.61),circle(j+1,.47),circle(j,.47),iron);
            g.face(circle(j,.49),circle(j+.28,.49),circle(j,.02),null,oak);
          }
        }
      }
      break;
    case 'woodpile':for(let i=0;i<4;i++)box(0,.34*i,0,w-i*.31,.32,d,i%2?oak:wood,WOOD);break;
    case 'laundry':
      for(const a of [-1,1])box(a*2.4,0,0,.13,h,.13,wood);
      box(0,h-.19,0,w,.085,.08,wood);
      for(let i=0;i<4;i++)g.panel(-1.79+i*1.2,h-1.38,.08,1,1.27,flags[i],CLOTH);break;
    case 'beds':
      box(0,0,0,w,.23,d,wood);
      for(let j=0;j<3;j++)for(let i=0;i<6;i++){
        const f=rand(i+j*6+s),kind=j===0?26:j===1?27:f>.5?25:23;
        crop(g,(i-2.5)*w/6,.23,(j-1)*d*.29,kind,[.17,.3,.26,.225,.14][kind-23],f);
      }
      break;
    default:return abandoned(g,q);
    case 'pumpkins':
      for(let i=0;i<5;i++)crop(g,.59*cos(i*2.51),0,.59*sin(i*2.51),24,.25+.13*rand(i+s),rand(i+s));break;
  }
}

function landmark(g,plan){
  if(plan.id==='market'){
    const q=plan.things.find(o=>o.t==='belltower');
    g.frame(q);
    const y=q.h-7.5;
    for(const side of [-1,1]){
      const point=(i,r,d)=>[sin(i*tau/24)*r,y+cos(i*tau/24)*r,side*(q.d*.5+d)];
      for(let i=0;i<24;i++){
        g.face(point(i,2.78,.27),point(i+1,2.78,.27),point(i+1,2.43,.27),point(i,2.43,.27),gold);
        g.face(point(i,2.43,.27),point(i+1,2.43,.27),point(0,0,.27),null,cream);
        if(i%2===0)strand(g,point(i,2.21,.35),point(i,1.84,.35),.09,.07,wood,true);
      }
      strand(g,point(0,0,.45),point(20,1.37,.45),.17,.09,iron);
      strand(g,point(0,0,.54),point(3,2.04,.54),.12,.045,iron);
    }
  }else if(plan.id==='pond'){
    g.frame(plan.things.find(o=>o.t==='pond'));
    for(let i=0;i<3;i++){
      const r=4.3-i*1.42,y=1+i*1.54;
      g.cone(0,y-1.54,0,r*.34,r*.29,1.06,rock,STONE,12);
      g.cone(0,y-.48,0,r*.29,r,.48,cream,STONE,16);
      g.cone(0,y,0,r,0,.06,0x52cbce,POND,16);
      for(let j=0;j<8;j++){
        const a=j*tau/8,pt=(R,Y)=>[R*sin(a),Y,R*cos(a)];
        const b=a+.39;
        g.card(r*sin(b),y-.11,r*cos(b),r*.31,.38,0x708635,21);
        g.card(r*sin(b),y+.08,r*cos(b),.17,.18,gold,26);
        strand(g,pt(r,y),pt(r+.28,y-.25),.21,.13,0xa6ebea,true);
        strand(g,pt(r+.28,y-.25),pt(r+.51,i?y-1.52:.09),.13,.085,0x80cfd7,true);
      }
    }
    g.cone(0,4.1,0,.32,.12,1.54,gold,ORANGE);
  }else if(plan.id==='hamlet'){
    g.frame(plan.things.find(o=>o.t==='greattree'));
    const p=(i,r,y)=>[sin(i*tau/16)*r,y,cos(i*tau/16)*r];
    for(let i=2;i<14;i++){
      for(const r of [2.11,2.39])g.face(p(i,r,.45),p(i+1,r,.45),p(i+1,r+.25,.45),p(i,r+.25,.45),oak,WOOD);
      g.face(p(i,2.64,.45),p(i+1,2.64,.45),p(i+1,2.64,.36),p(i,2.64,.36),wood);
      if(!(i%2))g.box(...p(i,2.37,0),.15,.44,.36,wood);
    }
  }else if(plan.id==='stone'){
    g.frame(plan.things.find(o=>o.t==='statue'));
    // Fluted plinth, bronze mantle, sunburst halo and spear pennant.
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      g.cone(1.87*sin(a),.32,1.87*cos(a),.29,.17,2.07,0x877c68,STONE,6,-.27*sin(a),-.27*cos(a));
      strand(g,[1.07*sin(a),7.53+1.07*cos(a),-.87],[1.61*sin(a),7.53+1.61*cos(a),-.87],.15,.031,gold,true);
    }
    g.cone(0,5.43,0,1.61,.86,1.59,0x40736b,0,10);
    g.panel(1.97,8.17,0,1.46,.86,red,CLOTH,.16);
  }
}
function keepsakes(g,plan){
  // Nest the shrine in an existing tree lot and the lookout in a planted bed.
  const treeLot=plan.things.find(q=>q.t==='greattree');
  if(treeLot){
    g.frame(treeLot);
    const z=treeLot.r+.72;
    g.box(0,0,z,2.06,.42,1.49,rock,STONE);
    g.box(0,.42,z,1.44,1.37,1.04,wood,WOOD);
    g.panel(0,.67,z+.58,.84,.97,dark);
    g.cone(0,.74,z+.68,.23,.12,.54,gold,FIRE);
    roof(g,0,1.79,z,2.38,1.88,.81,blue);
  }
  const plot=plan.things.find(q=>q.t==='beds');
  if(!plot)return;
  g.frame(plot);
  g.box(0,0,0,.15,2.48,.15,wood);
  g.box(0,1.84,0,2.46,.13,.12,oak);
  g.cone(0,.96,0,.58,.34,1.11,blue,CLOTH,7);
  g.cone(0,1.97,0,.29,.38,.59,cream,THATCH,7);
  g.cone(0,2.49,0,.72,.31,.23,gold,THATCH,8);
  g.cone(0,2.72,0,.34,.24,.27,oak,THATCH,8);
  for(const side of [-1,1]){
    g.panel(side*.14,2.29,.4,.08,.094,dark);
    g.box(side*.66,1.73,0,.72,.3,.34,blue);
  }
  g.panel(0,1.88,.41,.94,.22,red,CLOTH,.08);
}
function* build(plan,lod){
  const g=new Faces(plan,lod);
  const spans=[];
  for(let id=0;id<plan.things.length;id++){
    const q=plan.things[id],start=g.i;
    g.frame(q);
    if(plan.kind==='ruin'&&q.t!=='ramp')ruin(g,q);
    else if(q.t==='worldtree')yield* giant(g,q);
    else if(q.t==='stele'||q.t==='bowl')shrine(g,q);
    else village(g,q);
    if(q.brk&&g.i>start)spans[id]=[start,g.i];
    yield;
  }
  if(plan.stream&&lod){
    yield* brook(g,plan.stream);
    yield* canopyLines(g,plan);
  }
  if(lod===2&&plan.kind==='village'){
    landmark(g,plan);yield;
    keepsakes(g,plan);yield;
    g.frame({u:0,v:0,a:0});
    for(const street of plan.streets)for(let j=2;j<street.pts.length-1;j+=7){
      const [x,z]=street.pts[j],[X,Z]=street.pts[j+1],length=Math.hypot(X-x,Z-z);
      if(length<.01||plan.things.some(q=>q.top&&Math.hypot(x-q.u,z-q.v)<.5*street.w+.5*Math.max(q.w,q.d)))continue;
      for(let i=-6;i<=6;i++){
        const step=(street.w*.5+.41)/6,u=i*step,v=length*.53;
        const p=(d,h)=>[x+((X-x)*v+(Z-z)*(u+d))/length,9.2+.034*(u+d)**2+h,z+((Z-z)*v-(X-x)*(u+d))/length];
        if(i<6)g.face(p(0,0),p(step,0),p(step,.065),p(0,.065),wood,WOOD);
        if(Math.abs(i)===6){
          const [a,y,b]=p(0,0);
          g.box(a,0,b,.16,y+.24,.16,wood,WOOD);
        }else if(i%4===0){
          const [a,y,b]=p(0,0);
          g.cone(a,y-1.22,b,.31,.39,.79,gold,FIRE,6);
          g.cone(a,y-.43,b,.48,.08,.43,iron,0,6);
          g.cone(a,y-1.33,b,.33,.33,.12,wood,0,6);
        }else g.face(p(-.28,.025),p(.28,.025),p(0,-.68),null,flags[(6+i+j)%5],CLOTH);
      }
      yield;
    }
  }
  const geometry=yield* g.finish();
  geometry.userData.spans=spans;
  return geometry;
}

// A cell only pays for its own index copy after the first break. All
// vertex attributes stay shared. Collapsed triangles also vanish in shadows.
const broken=new WeakMap();
function remaining(c,src,lod){
  if(!c.gone?.size)return src;
  let variants=broken.get(c);
  if(!variants){variants=[];broken.set(c,variants);}
  let state=variants[lod];
  if(!state||state.src!==src){
    const geo=new T.BufferGeometry();
    for(const key in src.attributes)geo.setAttribute(key,src.attributes[key]);
    geo.setIndex(src.index.clone().setUsage(T.DynamicDrawUsage));
    geo.boundingSphere=src.boundingSphere;
    state=variants[lod]={src,geo,seen:new Set(),version:-1};
  }
  const version=c.goneN??c.gone.size;
  if(state.version!==version){
    const index=state.geo.index;
    for(const id of state.seen)if(!c.gone.has(id)){
      const [a,b]=src.userData.spans[id];
      index.array.set(src.index.array.subarray(a,b),a);
      index.addUpdateRange(a,b-a);state.seen.delete(id);
    }
    for(const id of c.gone){
      const pair=src.userData.spans[id];if(!pair||state.seen.has(id))continue;
      const [a,b]=pair;index.array.fill(0,a,b);index.addUpdateRange(a,b-a);state.seen.add(id);
    }
    index.needsUpdate=true;state.version=version;
  }
  return state.geo;
}
// Shared builders keep the transition between the village and the wood seamless.
export const landscape={Faces,material,village,limb,strand};

export class Places{
  constructor(near){
    this.cache=WILD.map(()=>[]);this.jobs=WILD.map(()=>[]);
    this.slots=Array.from({length:6},()=>{
      const u={waveFront:{value:-1},health:{value:0},blossom:{value:0},millAxis:{value:new T.Vector2()},radius:{value:1}};
      const m=new T.Mesh(new T.BufferGeometry(),material(u));
      m.visible=false;m.receiveShadow=true;near.add(m);return {m,u};
    });
  }
  update(dt,org,cam,list){
    const end=performance.now()+2.85;
    for(let i=0;i<6;i++){
      const {m,u}=this.slots[i],item=list[i];m.visible=false;
      if(!item)continue;
      if(item.d>9000)continue;
      const {c,d,sick,life}=item,p=WILD[c.k],lod=d<350?2:d<1500?1:0;
      const cache=this.cache[c.k],jobs=this.jobs[c.k];
      for(let l=0;l<=lod;l++){
        if(cache[l])continue;
        const task=jobs[l] ||= build(p,l);
        while(performance.now()<end){
          const result=task.next();
          if(result.done){cache[l]=result.value;jobs[l]=null;break;}
        }
      }
      const active=cache[lod]?lod:cache[lod-1]?lod-1:0;
      if(!cache[active])continue;
      const geo=remaining(c,cache[active],active);
      if(m.geometry!==geo){
        m.geometry=geo;
        const mill=p.things.find(q=>q.t==='mill');
        u.millAxis.value.set(cos(mill?.a||0),sin(mill?.a||0));
        u.radius.value=p.R;
      }
      m.visible=true;m.position.set(c.x-org.x,c.y-org.y,c.z-org.z);m.rotation.y=c.yaw;
      m.castShadow=d<90;u.health.value=1-(sick||0);u.waveFront.value=item.wave??-1;u.blossom.value=life||0;
    }
  }
}

// Crossed ribbons for cables, steel and roots. The second plane keeps
// the thicker strands readable from overhead as well as from the street.
function strand(g,a,b,r,R,col,thick=false){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dz)||1;
  const D=Math.hypot(L,dy);
  const strip=(x,y,z)=>{
    const v=(p,t)=>[p[0]+t*x,p[1]+t*y,p[2]+t*z];
    g.face(v(a,-r),v(a,r),v(b,R),v(b,-R),col,WOOD);
  };
  if(dx===0&&dz===0){
    strip(1,0,0);
    if(thick)strip(0,0,1);
    return;
  }
  strip(-dx*dy/L/D,L/D,-dz*dy/L/D);
  if(thick)strip(dz/L,0,-dx/L);
}
function* canopyLines(g,plan){
  g.frame({u:0,v:0,a:0});
  const peaks=plan.things.filter(q=>q.t==='block'&&q.lv===q.n-1);
  for(let i=1;i<peaks.length;i++){
    const a=peaks[i],b=peaks.slice(0,i).sort((p,q)=>Math.hypot(p.u-a.u,p.v-a.v)-Math.hypot(q.u-a.u,q.v-a.v))[0];
    const low=Math.min(a.y+a.h,b.y+b.h);
    if(low<18||Math.hypot(a.u-b.u,a.v-b.v)>108)continue;
    for(let j=0;j<(g.near?3:1);j++){
      let prev;
      for(let k=0;k<=10;k++){
        const t=k*.1,sag=4*t*(1-t)*Math.min(23,low*(.31+.11*j));
        const p=[a.u+(b.u-a.u)*t,a.y+a.h+(b.y+b.h-a.y-a.h)*t-1-sag,a.v+(b.v-a.v)*t+j*1.3];
        if(prev){
          strand(g,prev,p,j?.085:.31,j?.085:.31,j?iron:0x394521,!j);
          if(!j&&g.near)g.face(prev,p,[p[0],p[1]-4-rand(k)*9,p[2]+.4],[prev[0],prev[1]-5,prev[2]+.4],moss,CURTAIN);
        }
        prev=p;
      }
    }
    yield;
  }
}
const cement=0xa3aaa0,moss=0x5e8231,voidBlue=0x182c36;
function ruin(g,q){
  const {t,s,h,r,w,d}=q;
  if(t==='block'){
    const x=w*.5,z=d*.5,top=q.lv===q.n-1;
    const type=(q.n+Math.floor((q.u+180)/28))%4;
    const tint=[0x858d7e,0xc2bfaa,0x89948e,0xa2a995][type];
    const lean=q.lv?(s-.5)*Math.min(w*.56,h*.78):0;
    if(!g.lod){g.box(0,0,0,w,h,d,top?0x83966b:tint,CEMENT,lean);return;}
    const cut=Math.min(x,z)*(.26+.81*s);
    const edge=[[-x,-z],[x,-z],[x,z-cut],[x-cut,z],[-x,z]];
    const hollow=q.lv>0&&(top||s>.49||q.lv%3===2);
    for(let side=0;side<5;side++){
      const [a,b]=edge[side],[A,B]=edge[(side+1)%5],len=Math.hypot(A-a,B-b);
      const X=(A-a)/len,Z=(B-b)/len;
      const p=(u,y,f=0)=>[a+X*u+Z*f+lean*y/h,y,b+Z*u-X*f];
      const band=(l,R,y,Y,f,col,m=0)=>g.face(p(l,y,f),p(R,y,f),p(R,Y,f),p(l,Y,f),col,m,R-l,Y-y);
      const seed=rand(s*31+side*13),lip=h-.68;
      g.face(p(0,h),p(len,h),[lean,h,0],null,top?moss:cement,CEMENT);
      g.face(p(len,.03),p(0,.03),[0,.03,0],null,0x414941,CEMENT);
      if(hollow){
        band(0,len,.03,1.12,0,tint,CEMENT);
        band(0,len,lip-1,h,0,tint,CEMENT);
        if(side!==2){
          const l=len*(.12+.32*seed);
          g.face(p(0,1.12),p(l,1.12),p(l*.58,lip-1),p(0,lip-1),tint,CEMENT);
          band(len*.85,len,1.12,lip-1,0,tint,CEMENT);
          if(g.near){
            g.face(p(l,1.12),p(l,1.12,-1.25),p(l*.58,lip-1,-1.25),p(l*.58,lip-1),0x485041,CEMENT);
            for(let j=0;j<3;j++){
              const u=len*(.51+j*.09),v=p(u-.44,lip-2-j*.73);
              strand(g,p(u,lip),v,.099,.08,0x80422a,true);
              strand(g,v,p(u-.95,lip-2.85-j*.74,.82),.08,.063,iron);
            }
          }
        }
      }else{
        band(0,len,.03,h,0,side===2?0x424a46:tint,CEMENT);
        const n=Math.max(1,Math.floor(len/[5.6,3.2,7,4.5][type])),step=len/n;
        for(let j=0;j<n;j++){
          if(side===2||rand(j+seed)<.16)continue;
          const u=step*(j+.5),base=h*[.24,.2,.47,.31][type],end=h*(type===3?.54:.78);
          const half=step*(type===1?.29:.445);
          band(u-half,u+half,base,end,.09,seed>.38?voidBlue:0x263635);
          if(g.near){
            band(u-half,u+half,end-.57,end,.17,0x0d1b1e);
            band(u-.095,u+.095,base,end,.24,0x666c68);
            band(u-half,u+half,base-.35,base,.31,0x899376,CEMENT);
          }
        }
      }
      band(0,len,lip,h+.12,.15,moss,LEAF);
      const count=g.near?Math.ceil(len/4.7):1;
      for(let j=0;j<count;j++){
        const t=rand(j+side+s),u=len*j/count,v=u+len/count;
        const fall=h*(.36+t*1.37),f=.51+t*.55;
        g.face(p(u,h+.22,f),p(v,h+.22,f),p(v-.64,h-fall,f+.5),p(u-.33,h-fall*.81,f+.52),
          [0x3b612d,0x537f31,0x799632][j%3],CURTAIN);
        if(g.near&&t>(LITE?.55:.29))g.tuft(...p((u+v)*.5,h-.58,.28),1.6+t,1.45+t,0x719635,LEAF,0,5);
      }
      if(!g.near||side===2)continue;
      const left=len*.07,right=len*(.57+.39*seed),y=h*.19,depth=1.45+3.6*seed;
      if(seed>.29){
        g.face(p(left,y),p(right,y),p(right-1,y-.21,depth),p(left,y-.84,depth),moss,LEAF);
        g.face(p(left,y-.84,depth),p(right-1,y-.21,depth),p(right-1,y-1,depth),p(left,y-1.6,depth),tint,CEMENT);
        strand(g,p(left,y+.37,depth),p(right-1,y+.93,depth),.09,.08,iron);
        for(let i=left;i<right-1;i+=2.6)band(i,i+.14,y-.82,y+1,depth,iron);
        if(seed>(LITE?.84:.67)){
          const base=p(left+1,y-.38,depth*.73),tip=p(left+3,y+3.3,depth+1.7);
          strand(g,base,tip,.42,.14,wood,true);
          g.tuft(...tip,3.4,3.56,0x608835);
          g.tuft(tip[0]+1.6,tip[1]-.47,tip[2],2.1,2.4,0x86a745);
        }
      }
      if(seed>(LITE?.65:.44)||!q.lv){
        let prev=p(len*.73,h,.91);
        for(let j=1;j<=6;j++){
          const f=j/6,u=len*(.64+.13*cos(f*7)),v=p(u,h*(1-f),1.4+sin(f*4)+(!q.lv?f**5*6:0));
          strand(g,prev,v,1.31-.73*f,1.19-.73*f,j%2?0x50422b:0x57492c,true);
          strand(g,prev,p(u+1.67,v[1],2.23),.36,.1,0x414829,true);
          prev=v;
        }
      }
      if(!q.lv){
        const pt=p(len*.29,3.15,2.6);
        g.cone(...pt,2.27,0,.021,0x396066,POND,9);
        for(let j=0;j<5;j++){
          const r=rand(j+s);
          g.tuft(...p(len*r,2.72,1+r*3),.84+r,1.69+r,j%2?cement:0x696e61,STONE,0,4);
          if(j<2)g.tuft(...p(len*r,4.12,1+r*3),.44,.7,j?gold:0xf07b42,ORANGE,0,4);
        }
        if(seed>.53){
          band(1,6,6,8.4,.62,0x974a2e,CEMENT);
          band(1.3,5.7,6.35,6.57,.72,cream);
          band(1.6,2.7,6.84,7.93,.74,0xdeb854);
        }
      }
    }
    if(top){
      if(s>.33){
        const height=h*(.4+.55*s),dx=lean>0?-height*.76:height*.76;
        g.box(lean,h,-z*.52,w*.69,height,.96,tint,CEMENT,dx);
        g.box(lean+dx,h+height,-z*.52,w*.69+.27,.81,1.52,moss);
        for(let j=-1;j<=1;j++)g.box(lean+j*w*.23,h,z*.48,1.05,height*(.55+.24*j),1.13,tint,CEMENT,dx*.51);
      }
      tree(g,lean+1,h,-1,6+4*s,.43);
      if(g.near)tree(g,lean-x*.53,h,z*.54,4.9,.28);
    }
    return;
  }
  if(t==='bridge'){
    g.box(0,0,0,w,h,d,cement,CEMENT);
    if(g.lod)for(const k of [-1,1]){
      g.box(0,h-.4,k*d*.5,w,.69,.78,moss);
      if(g.near)for(let j=0;j<26;j++){
        const x=(j/26-.5)*w,H=rand(j)*8;
        g.panel(x,h-H,k*(d*.5+.56),.64,H,moss,LEAF,.41);
      }
    }
    return;
  }
  if(t==='dome'){
    const n=g.near?32:g.lod?20:10,R=q.R;
    const point=(i,j)=>{
      const a=i*tau/n,b=j*1.5;
      return [R*cos(b)*sin(a),19+15*sin(b),R*cos(b)*cos(a)];
    };
    for(let i=0;i<n;i++){
      const end=.42+.41*rand(i+5),rib=i%3===0;
      for(let j=0;j<5;j++){
        if(j/5>end&&!rib)continue;
        g.face(point(i,j/5),point(i+(j/5>end?.24:1),(j/5)),
          point(i+(j/5>end?.24:1),(j+1)/5),point(i,(j+1)/5),j===0?moss:cement,CEMENT);
      }
      if(g.near){const a=point(i,0);g.tuft(...a,3.4,2.4,moss);}
    }
    return;
  }
  if(t==='orangetree'||t==='jungletree'){if(g.lod||t==='orangetree')tree(g,0,0,0,h,r,t==='orangetree');return;}
  if(t==='column'||t==='arch'){
    g.cone(0,0,0,r,r*.82,h,cement,CEMENT,g.lod?9:4);
    if(g.lod){
      g.box(0,0,0,r*2.25,1.35,r*2.25,rock,STONE);
      g.box(0,h-1,0,r*2.43,1.1,r*2.43,moss);
      if(t==='arch')for(let i=0;i<5;i++)g.box(i*.82,h-1+i*.37,0,1.21,1.32,2.6,cement,CEMENT);
    }
    return;
  }
  if(!g.lod)return;
  if(t==='fallen'){
    g.box(0,-.43,0,w,h,d,cement,CEMENT,1.42);
    g.tuft(1,h-.81,0,w*.49,1.48,moss);
  }else if(t==='altar'){
    g.cone(0,0,0,r,r*.71,h,rock,STONE,8);
    g.cone(0,h-.35,0,r,r,.35,gold,ORANGE,8);g.cone(0,h,0,r,0,.08,iron);
  }else if(t==='rock'){
    boulder(g,0,0,0,r,h,s);
  }
}

function* brook(g,stream){
  g.frame({u:0,v:0,a:0});
  // Low, rail-free plank crossing where the street meets the brook.
  const i0=stream.findIndex(([u],j)=>j&&u*stream[j-1][0]<=0);
  if(i0>0){
    const [a,b]=stream[i0-1],[x,z]=stream[i0],v=b-a*(z-b)/(x-a);
    for(let j=-6;j<=6;j++){
      const y=.074+.115*(1-j*j/36);
      g.box(0,0,v+j*.81,8.9+.23*sin(j*5),y+.12,.77,j%2?oak:wood,WOOD);
    }
    for(const k of [-1,1])for(const j of [-1,1]){
      g.cone(4.28*k,0,v+j*4.8,.24,.21,1.09,wood,WOOD,6);
      g.cone(4.28*k,1.09,v+j*4.8,.3,0,.24,iron,0,6);
    }
  }
  yield;
  let prev;
  for(let i=0;i<stream.length-1;i++){
    const [a,b]=stream[i],[x,z]=stream[i+1],L=Math.hypot(x-a,z-b);
    for(let j=0;j<=12;j++){
      if(i&&j===0)continue;
      const t=j/12,w=2.4+.68*sin(i*12+j),X=a+(x-a)*t,Z=b+(z-b)*t;
      const bank=s=>[X+s*w*(z-b)/L,.078,Z-s*w*(x-a)/L];
      const pair=[bank(-1),bank(1)];
      if(prev)g.face(prev[0],prev[1],pair[1],pair[0],0x376970,POND);
      if(g.near)for(let k=0;k<2;k++){
        const p=pair[k],r=.45+rand(i*33+j+k)*1.12;
        if(Math.abs(p[0])<6)continue;
        const size=j%4?r:r*.52;
        boulder(g,...p,size,size*(.57+.44*rand(j+7)),i*37+j+k*.5);
      }
      prev=pair;
    }
    yield;
  }
}

// Each crown cluster belongs to a branch, including its point in the
// flowering sequence. Nothing is rebuilt as life returns.
function* giant(g,q){
  const bark=0x594238,heart=0x896446,petals=[0xff9fac,0xffead7,0xe96486,0xffc8bf];
  const n=g.near?9:g.lod?6:4;
  const trunk=[[0,-.5,0,5.4],[-1,5,1,4.8],[1,14,0,3.9],[-2,23,-1,3.45],
    [-1,30,1,2.73],[2,39,2,1.84],[0,48,-1,1.13],[3,55,0,.51],[2,58,2,.09]];
  for(let j=1;j<trunk.length;j++){
    const [x,y,z,r]=trunk[j-1],[X,Y,Z,R]=trunk[j];
    g.cone(x,y,z,r,R,Y-y,j%2?bark:0x63473b,WOOD,n,X-x,Z-z);
  }
  for(let i=0;i<(g.near?15:8);i++){
    const a=tau*i/(g.near?15:8),D=7+rand(i)*6;
    g.cone(D*sin(a),-.24,D*cos(a),.52,1.64,4+rand(i+51)*5,bark,WOOD,n,
      (3-D)*sin(a),(3-D)*cos(a));
  }
  yield;
  const count=g.lod?17:10;
  for(let i=0;i<count;i++){
    const f=i/count,a=i*2.39996,H=13+f*35;
    const length=(29-16*f)*(1.0+rand(i+28)*.23);
    const x=sin(a),z=cos(a),bend=rand(i*17)*.59-.29;
    let X=0,Y=H,Z=0;
    const forks=g.lod?4:2;
    for(let j=1;j<=forks;j++){
      const u=j/forks,l=length/forks,dx=l*(x+z*bend*j*.44),dz=l*(z-x*bend*j*.44);
      const dy=(j%2===1?1.44:.56)*(1.5+rand(i)*.92)*(g.lod?1:2);
      const r=(1.92-f)*(1.05-u+1/forks);
      g.cone(X,Y,Z,r,r*.53,dy,j%2?bark:heart,WOOD,n,dx,dz);
      X+=dx;Y+=dy;Z+=dz;
      if(g.lod&&j>1)for(let k=-1;k<=1;k+=2){
        const L=3+rand(i*7+j+k)*6,ex=(x*.36+k*z)*L,ez=(z*.36-k*x)*L;
        g.cone(X,Y,Z,r*.56,.13,L*.74,bark,WOOD,5,ex,ez);
        if(g.near){
          for(let b=0;b<3;b++){
            const tx=ex*.37+sin(b*2)*2.25,tz=ez*.36+cos(b*2)*2.25;
            g.cone(X+ex,Y+L*.74,Z+ez,.23,.034,1.74+b,heart,WOOD,4,tx,tz);
            g.tuft(X+ex+tx,Y+L*.74+b,Z+ez+tz,2.8,3.6,petals[(i+b)%4],BLOSSOM,.06+.79*u+.1*rand(i+b),7);
          }
        }
        g.tuft(X+ex,Y+L*.74-1.2,Z+ez,4.85,5.9,petals[(i+j)%4],BLOSSOM,.09+.72*u+.12*f,6);
      }
      g.tuft(X,Y-.81,Z,5.8,6.47,petals[i%4],BLOSSOM,.012+.68*u+.09*f,7);
    }
    yield;
  }
}
function shrine(g,q){
  if(q.t==='stele'){
    g.box(0,0,0,q.w,q.h,q.d,rock,STONE,.13);
    if(g.lod){
      g.box(0,.05,0,2.11,.75,1.23,iron);
      g.box(.13,4.54,0,1.94,.37,1.14,iron);
      g.face([-.52,3,.52],[.09,2.08,.52],[.7,3,.52],[.09,3.92,.52],gold,ORANGE);
      g.panel(.09,.83,.52,.11,1.24,gold,ORANGE);
    }
  }else{
    g.cone(0,0,0,1.096,0.512,0.277,rock,STONE,10);
    g.cone(0,0.277,0,0.512,0.408,0.29,iron,STONE,10);
    g.cone(0,0.568,0,0.408,1.36,0.403,rock,STONE,12);
    g.cone(0,0.97,0,1.36,1.176,0.046,gold,ORANGE,12);
    g.cone(0,1.016,0,1.176,0.528,-0.277,iron,0,12);
    g.cone(0,0.832,0,0.712,0,0.026,blue,POND,12);
  }
}
