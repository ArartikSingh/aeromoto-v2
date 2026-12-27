import * as T from '../vendor/three.module.min.js';
import { Boom, biteAt } from './boom.js';
import { U, LITE, keepAlpha } from './shared.js';

// A single sky triangle. Reconstruct world rays from the live projection so
// camera roll, aspect changes and boost FOV all move the same celestial sphere.
const rays = `
varying vec3 ray;
void main(){
  ray=vec3((position.xy+projectionMatrix[2].xy)/
    vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.)*mat3(viewMatrix);
  gl_Position=vec4(position.xy,.9999998,1.);
}`;
const common = `
varying vec3 ray;
uniform sampler2D uNoise;
uniform vec3 uSun;
uniform float clockTime,phase;
vec3 unitRay(vec3 v){return v*inversesqrt(max(dot(v,v),1.e-16));}
float azimuth(vec2 v){return atan(v.y,abs(v.x)<1.e-8?1.e-8:v.x);}
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 hash3(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.xxy+a.yzz)*a.zyx);
}
// Stereographic projection, continuous all the way past the sides of the view.
vec2 chart(vec3 d,vec3 axis){
  vec3 x=abs(axis.y)>.99999?vec3(1.,0.,0.):unitRay(vec3(-axis.z,0.,axis.x));
  return vec2(dot(d,x),dot(d,cross(x,axis)))*(2./max(.001,1.+dot(d,axis)));
}
float grain(){return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;}
vec4 noiseAt(vec2 p){return texture2D(uNoise,p);}
`;

class Layer {
  constructor(scene, fragment, order, opaque=false){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.uniforms={uSun:U.uSun,uNoise:U.uNoise,clockTime:{value:0},phase:{value:0},fall:{value:0}};
    const material=new T.ShaderMaterial({
      uniforms:this.uniforms,vertexShader:rays,fragmentShader:common+fragment,
      depthWrite:false,...(opaque?{}:keepAlpha)
    });
    const m=this.mesh=new T.Mesh(geo,material);
    m.frustumCulled=false;
    m.renderOrder=order;
    m.visible=false;
    scene.add(m);
  }
  set visible(v){this.mesh.visible=v;}
  get visible(){return this.mesh.visible;}
  update(k,t,cam){
    this.mesh.position.copy(cam.position);
    this.uniforms.phase.value=Math.max(0,Math.min(1,k));
    this.uniforms.clockTime.value=t;
  }
}

const stars = `
vec3 field(vec2 uv,float scale,float threshold,float size,float pw){
  vec2 cell=uv*scale;
  vec3 h=hash3(floor(cell));
  vec2 p=fract(cell)-.5-(h.xy-.5)*.73;
  float px=clamp(pw*scale,.001,.55)*.41;
  float r=length(p);
  float width=max(px*.67,size*(.43+.67*h.y));
  float core=1.-smoothstep(max(0.,width-px),width+px,r);
  float shine=core*min(1.,size/width);
  if(h.z>.955 && size>.025){
    float arm=min(abs(p.x),abs(p.y));
    vec2 edge=.5-abs(fract(cell)-.5);
    shine+=smoothstep(0.,.16,min(edge.x,edge.y))*exp(-r*10.)*(.38+1.7*exp(-arm/max(.006,px*.6)))*
           (.89+.11*sin(clockTime*2.+h.x*100.));
  }
  return mix(vec3(.59,.81,1.),vec3(1.,.73,.49),h.x)*
    (shine*step(threshold,h.z)*(.085+3.9*pow((h.z-threshold)/(1.-threshold),5.)));
}
vec3 skyStars(vec3 d){
  vec3 a=abs(d);
  if(max(a.x,max(a.y,a.z))<.00001)return vec3(0.);
  vec2 q=a.z>=max(a.x,a.y)?d.xy/d.z:
         (a.x>a.y?d.zy/d.x+4.:d.xz/d.y+8.);
  float m=max(a.x,max(a.y,a.z)),pw=(length(dFdx(d))+length(dFdy(d)))/max(.00000001,m*m);
  return field(q,31.,.55,.020,pw)+field(q+3.71,8.,.60,.026,pw);
}
// powdery star dust for the bright band, on the same even grid as the stars
vec3 starDust(vec3 d){
  vec3 a=abs(d);
  float m=max(a.x,max(a.y,a.z)),pw=(length(dFdx(d))+length(dFdy(d)))/max(.00000001,m*m);
  vec2 q=a.z>=max(a.x,a.y)?d.xy/max(1e-6,a.z):(a.x>a.y?d.zy/max(1e-6,a.x)+4.:d.xz/max(1e-6,a.y)+8.);
  return field(q+1.37,37.,.74,.018,pw)${LITE?'':'+field(q+6.11,89.,.80,.022,pw)*.55'};
}
`;

const world = `
// Spin the surface in 3D before sampling it. A vortex advects several
// frequencies of cloud detail independently of the land.
vec3 globe(vec2 p,float spin,float kind,float split){
  float z=sqrt(max(0.,1.-dot(p,p)));
  vec3 n=vec3(p,z),s=n;
  s.xz=rot(spin)*s.xz;
  vec2 uv=s.xy*.79+s.z*vec2(.14,-.075)+kind*2.37;
  vec4 base=noiseAt(uv);
  vec4 rock=noiseAt(uv*3.6+base.rg*.18);
  float elev=base.r*.76+.17*rock.r+.07*rock.b;
  float land=smoothstep(.545,.568,elev);
  vec3 c=mix(vec3(.002,.045,.066),vec3(.009,.49,.47),smoothstep(.24,.56,elev));
  c=mix(c,mix(vec3(.15,.051,.018),vec3(.67,.39,.117),rock.g),land);
  if(kind==1.) c=mix(vec3(.074,.006,.003),vec3(.95,.193,.047),elev*rock.g*1.9);
  if(kind==2.) c=mix(vec3(.002,.044,.38),vec3(.025,.66,1.16),smoothstep(.27,.69,elev));
  vec2 a=uv+vec2(.002*clockTime,.03);
  vec2 v=a-vec2(.21,-.2)-kind*2.37;
  a+=rot(3.8*exp(-dot(v,v)*21.))*v-v;
  vec4 swirl=noiseAt(a*.94+1.7);
  a+=.27*(swirl.rg-.5);
  a.y*=1.48;
  vec4 wisps=noiseAt(a*2.35);
  vec4 fleck=noiseAt(a*7.8+wisps.rg*.18);
  float clouds=smoothstep(.466,.643,.43*swirl.r+.29*wisps.g+.18*fleck.r+.10*fleck.b);
  c=mix(c,kind==1.?vec3(1.,.48,.23):vec3(1.28,1.15,.79),clouds*(kind==1.?.36:.96));
  vec3 sun=normalize(vec3(-.64,.72,.55));
  float l=dot(n,sun);
  float rim=pow(max(0.,1.-z),3.);
  c*=.046+1.08*smoothstep(-.34,.65,l);
  c+=vec3(1.,.96,.73)*(.14*pow(max(0.,dot(n,unitRay(sun+vec3(0,0,1)))),38.)*(1.-land));
  c+=(kind==1.?vec3(1.,.18,.025):vec3(.18,.95,1.))*
     (rim*(.16+1.9*sat(l+.32))+.13*(1.-z));
  if(split>0.){
    vec2 f=uv*1.47+(rock.rg-.5)*.21;
    vec4 crust=noiseAt(f);
    float mainFault=abs(crust.r-.48);
    float seams=abs(noiseAt(f*1.83+.08*crust.gb).r-.52);
    float fault=3.6*min(mainFault,seams+.11*abs(crust.g-.66));
    float heat=smoothstep(.0,.37,split+.38*(base.b-.6));
    c+=vec3(4.7,.82,.044)*heat*(exp(-fault*24.)+.14*exp(-fault*6.));
  }
  return c*(1.+.113*grain());
}
`;

export class SpaceSky extends Layer {
  constructor(scene){
    super(scene,stars+`
    void main(){
      vec3 d=unitRay(ray);
      vec3 specks=starDust(d)*.62;
      if(phase>=1.){gl_FragColor=vec4(specks,1.);return;}
      vec2 uv=vec2(.84*d.x-.54*d.y+.19*d.z,.54*d.x+.84*d.y+.26*d.z);
      vec4 veil=noiseAt(uv*.53+.31);
      vec2 q=uv+.22*(veil.rg-.5);
      vec4 mass=noiseAt(q*1.19);
      vec4 threads=noiseAt(q*3.7+.18*mass.rg);
      float dust=.57*mass.r+.28*threads.g+.15*threads.b;
      float lat=q.y+.068*(threads.r-.5);
      float halo=exp(-abs(lat)*3.8);
      float spine=exp(-abs(lat)*14.);
      float core=exp(-abs(q.x+.46)*3.6);
      float dark=smoothstep(.27,.59,dust+.16*veil.r);
      float hot=smoothstep(.39,.81,mass.g*.63+threads.r*.37);
      vec3 gas=mix(vec3(.013,.24,.28),vec3(.181,.048,.351),
                   smoothstep(.25,.71,veil.r+.19*q.x));
      gas=mix(gas,vec3(.62,.241,.089),core*.91);
      vec3 c=vec3(.0019,.0017,.0043)+gas*(halo*.55+spine*.81)*hot*dark;
      c+=vec3(.47,.37,.29)*spine*(.23+core)*sq(dark)*sq(hot);
      c*=1.-.91*exp(-abs(lat+.097*(mass.g-.6))*59.)*smoothstep(.29,.59,threads.g);
      c+=specks*1.6*halo*sq(dark)*(.12+.6*hot);
      c+=skyStars(d)*(.69+.43*halo);
      vec3 sun=unitRay(uSun);
      float sol=length(d-sun);
      vec2 offset=chart(d,sun);
      float angle=azimuth(offset);
      float rays=sq(sq(cos(angle*5.)))+.32*sq(cos(angle*13.));
      c+=vec3(1.,.78,.51)*(9.*(1.-smoothstep(.012,.016,sol))+
           2.8*exp(-sol*51.)+.21*exp(-sol*6.)+rays*exp(-sol*17.));
      gl_FragColor=vec4(mix(c,specks,phase),1.);
    }`, -100,true);
  }
  update(t,cam,dark=0){super.update(dark,t,cam);}
}

export class BluePlanet extends Layer {
  constructor(scene){
    super(scene,world+`
    void main(){
      vec3 d=unitRay(ray);
      vec2 p=chart(d,vec3(0.,0.,-1.))/.299;
      bool moon=d.x>.34;
      if(moon) p=chart(d,normalize(vec3(.775,.012,-1.)))/.085;
      float r=length(p),aa=max(.002,fwidth(r));
      if(r>1.04||d.y<-.07) discard;
      vec3 c=globe(p,clockTime*.006+(moon?2.3:.71),2.,0.);
      c=mix(c*vec3(.52,.87,1.15),vec3(.045,.47,1.),.29);
      c+=vec3(.23,.62,1.)*exp(-abs(r-.993)*98.);
      float opacity=phase*(moon?.24:.68)*smoothstep(-.062,.112,d.y)*
         (1.-smoothstep(1.-aa,1.+aa,r));
      gl_FragColor=vec4(c,opacity);
    }`, -80);
  }
}

// Each angular lane carries a separate tumbling plate and a tapering wake.
// This keeps the blast in one pass even when it covers the entire sky.
export class Incursion extends Layer {
  constructor(scene){
    super(scene,world+`
    vec3 fragments(vec2 p,float age,float count,float seed){
      float a=(azimuth(p)/6.2831853+.5)*count;
      vec3 h=hash3(vec2(floor(a),seed));
      float r=length(p);
      float lead=.055+.109*h.z+age*(.28+2.1*h.x);
      float size=(.003+.014*sq(h.y))*(1.-.55*age);
      vec2 q=vec2(r-lead,(fract(a)-.5+(h.z-.5)*.52)*r*6.2831853/count);
      float streak=exp(-abs(q.y)*3./size-abs(q.x)*14./(.15+age))*step(q.x,0.);
      q=rot(age*(7.+h.z*16.)+h.x*5.)*q/size;
      float rock=max(abs(q.x+.31*q.y),abs(q.y)*1.6+.28*abs(q.x));
      vec3 plate=mix(vec3(.038,.009,.005),vec3(3.,.57,.033),smoothstep(-.2,1.,q.x-q.y));
      return plate*(1.-smoothstep(.72,1.08,rock))+vec3(2.4,.32,.037)*streak;
    }
    void main(){
      vec3 d=unitRay(ray);
      vec3 origin=normalize(vec3(-.43,.508,-1.));
      vec2 p=rot(-.18)*chart(d,origin);
      float r=length(p),k=phase;
      float age=max(0.,(k-.60)*2.5);
      float heat=smoothstep(.443,.60,k);
      float aa=max(.0006,fwidth(r));
      float angle=acos(clamp(dot(origin,d),-1.,1.));
      float width=max(.002,fwidth(angle));
      vec3 c=vec3(0.);
      float mask=0.;
      if(k<.64){
        float gap=.163*max(0.,1.-k/.45)-.029*heat;
        vec2 left=(p+vec2(.145+gap,0.))/.145;
        vec2 right=(p-vec2(.117+gap,0.))/.117;
        bool red=length(left)>length(right);
        vec2 uv=red?right:left;
        float b=length(uv);
        float opacity=1.-smoothstep(.60,.639,k);
        if(b<1.06){
          mask=(1.-smoothstep(.99,1.+aa*8.,b))*opacity;
          c=globe(uv,red?1.2-k*1.4:.17+k,red?1.:0.,heat)*mask;
        }
        c+=opacity*vec3(.56,.199,.071)*exp(-abs(b-1.)*27.);
        c+=heat*vec3(6.,1.73,.21)*exp(-r*15.);
      }
      if(k>.45 && r<2.75){
        float flight=age+.055*heat;
        c+=heat*(fragments(p,flight,39.,1.)+fragments(p.yx,flight,71.,4.));
      }
      if(k>=.60){
        float ring=age*5.6;
        float delta=abs(angle-ring);
        c+=vec3(.93,1.84,3.7)*(exp(-delta*100.)*.45+1.-smoothstep(.002,.005+width,delta));
        c+=vec3(8.8,8.2,7.1)*exp(-age*32.);
        if(r<2.4){
          vec2 radial=p/max(.001,r);
          vec4 turb=noiseAt(radial*.53+p*1.4-clockTime*.052);
          float textureFire=turb.r+.39*noiseAt(p*4.+turb.rg*.28).g;
          float front=.11+age*(1.14+.34*textureFire);
          float shell=r/front+.29*(textureFire-.74);
          float fire=exp(-abs(shell-1.)*12.)+.62*exp(-abs(shell-.69)*19.);
          c+=vec3(5.6,1.41,.115)*fire*exp(-age*4.8)*(.23+textureFire);
          c+=vec3(9.,5.4,2.6)*exp(-r*4./front-age*7.);
          c+=vec3(4.,1.11,.26)*exp(-abs(p.y)*170.-abs(p.x)*2.9-age*11.);
        }
      }
      float alpha=max(mask,sat(max(c.r,max(c.g,c.b))*1.23));
      gl_FragColor=vec4(min(c/max(.001,alpha),vec3(12.)),alpha*(1.-smoothstep(.75,1.,k)));
    }`, -70);
  }
}

export class BlackHole extends Layer {
  constructor(scene){
    super(scene,stars+`
    uniform vec3 holeDir;
    void main(){
      if(phase<=0.) discard;
      vec3 d=unitRay(ray);
      vec3 axis=unitRay(holeDir);
      vec2 screen=rot(.177)*chart(d,axis);
      float dist=length(screen);
      if(phase>=1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
      float radius=.346*phase*smoothstep(.045,.25,phase)+3.6*pow(max(0.,phase),7.);
      float collapse=smoothstep(.89,1.,phase);
      vec2 p=screen/max(radius,.00001);
      float r=length(p),aa=clamp(fwidth(r),.001,.1);
      if(r>6. && phase>=.26 && collapse<=0.) discard;
      float fade=smoothstep(.082,.26,phase);
      float seed=phase*.49;
      if(phase<.26){
        float deflection=seed*seed/max(.000001,dist*dist);
        vec3 warped=unitRay(d+(d-axis)*deflection);
        float envelope=(1.-smoothstep(.54,1.,dist/max(.0001,seed*4.)))*smoothstep(.0,.06,phase);
        if(phase<=.082 || r>=6.){
          gl_FragColor=vec4(starDust(warped)*.62,envelope*(1.-fade));
          return;
        }
      }
      float bend=1./max(.25,r*r);
      vec3 lensed=unitRay(d+(d-axis)*bend*1.67);
      vec3 c=skyStars(lensed)*smoothstep(1.,1.28,r);
      // Project the hot near side as a narrow ellipse. Its far side wraps
      // into two images on opposite sides of the shadow.
      float x=p.x,y=p.y,warp=exp(-.51*x*x);
      float u=abs(y+.28*warp);
      float disc=length(vec2(.28*x,3.65*u));
      float arc=length(vec2(.84*x,y*(y>0.?.78:1.03)));
      float orbit=min(abs(arc-1.13)*3.7,disc);
      float coord=orbit*.79+azimuth(p)*.006;
      float resolve=1.-smoothstep(.004,.035,fwidth(coord));
      vec4 lanes=noiseAt(vec2(coord*1.6,x*.22-clockTime*.23));
      float fine=noiseAt(vec2(coord*5.+lanes.r*.07,x*.11-clockTime*.37)).b;
      float dust=(.34+lanes.g*.87+fine*.46)*(.77+.23*resolve*sin(coord*69.+lanes.b*4.));
      float boost=1.15-.66*clamp(x*.65,-1.,1.);
      float belt=exp(-orbit*1.93)*(1.-smoothstep(2.7,5.,r))*boost;
      c+=vec3(3.2,.81,.15)*belt*dust;
      c+=vec3(1.28,.96,.57)*belt*sq(dust)*exp(-orbit*1.44);
      c+=vec3(1.,.29,.033)*exp(-abs(r-1.)*8.);
      c*=smoothstep(1.-aa,1.+aa,r);
      c+=vec3(6.,4.43,2.37)*(1.-smoothstep(.004,.015+aa,abs(r-1.008)));
      c+=vec3(1.3,.41,.063)*exp(-u*26.)*(1.-smoothstep(1.4,4.5,abs(x)))*
        smoothstep(.87,1.05,r);
      c=min(c,vec3(2.6,1.9,1.25))*mix(1.,.62,smoothstep(1.05,1.6,r));
      float alpha=1.-smoothstep(1.65,3.45,r);
      alpha=max(alpha,sat(belt*3.+exp(-u*26.)*(1.-smoothstep(2.,4.5,abs(x)))));
      if(r<1.) c=vec3(0.);
      gl_FragColor=vec4(c*(1.-collapse),mix(alpha*fade,1.,collapse));
    }`, -60);
    this.uniforms.holeDir={value:new T.Vector3(0,.074,-1)};
  }
  update(k,t,cam,dir){
    super.update(k,t,cam);
    const axis=this.uniforms.holeDir.value;
    if(dir && dir.lengthSq()>1e-12)axis.copy(dir);
    else axis.set(0,.074,-1);
  }
}

// Discard both the backdrop and beams inside the same angular window.
const exitLight = `
uniform float opening,windowK;
vec4 throughWindow(vec3 c,vec3 d,float opacity){
  if(windowK>=1.||opening<=0.||opacity<=0.)discard;
  vec2 q=abs(d.xy)/max(.015,-d.z);
  float r=max(q.x*.79,q.y);
  float size=windowK*(.27+windowK*1.46)/max(.08,1.-windowK);
  float gap=r-size;
  if(windowK>0. && gap<0. && d.z<0.)discard;
  float frame=exp(-abs(gap)*128./(1.+size))*smoothstep(.0,.047,windowK);
  return vec4(c+vec3(2.1,1.64,.77)*frame,opacity);
}
`;

function shaftGeometry(){
  const geo=new T.InstancedBufferGeometry();
  const cube=new T.BoxGeometry();
  geo.index=cube.index;
  geo.setAttribute('position',cube.attributes.position);
  geo.setAttribute('normal',cube.attributes.normal);
  const offsets=[],sizes=[],styles=[];
  let seed=715;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  // Four walls, a clear eight-metre bore and a deeper second colonnade.
  for(let i=0;i<32;i++){
    for(let side=0;side<4;side++){
      const sign=side<2?1:-1;
      const box=(x,y,z,w,h,l,style)=>{
        if(side%2){
          offsets.push(y*sign,x,24*i+z);
          sizes.push(h,w,l);
        }else{
          offsets.push(x,y*sign,24*i+z);
          sizes.push(w,h,l);
        }
        styles.push(style,rand(),side%2);
      };
      box(0,17.9,12,36,.48,24,0);
      box(0,9.2,1,18,.65,.72,1);
      box(0,8.84,1,18,.056,.13,2);
      for(let j=-1;j<=1;j++){
        const x=6*j;
        box(x,13.8,12,5.78,1.2,15+rand()*8,0);
        box(x,13.2,12,5.82,.21,.38,1);
        box(x-2.94,11.1,12,.23,5.8,.27,1);
        box(x-2.94,8.3,12,.31,.31,24,1);
        box(x-2.73,8.07,12,.037,.037,24,2);
        if(!LITE || j===0){
          box(x+1.5,9.1,12,.026,.026,24,2);
          box(x,10.7,5,5.97,.052,.052,2);
        }
      }
    }
  }
  geo.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(offsets),3));
  geo.setAttribute('span',new T.InstancedBufferAttribute(new Float32Array(sizes),3));
  geo.setAttribute('style',new T.InstancedBufferAttribute(new Float32Array(styles),3));
  geo.instanceCount=offsets.length/3;
  return geo;
}

export class Tesseract extends Layer {
  constructor(scene){
    super(scene,exitLight+`
      void main(){
        vec3 d=unitRay(ray);
        float shaft=length(d-vec3(0.,0.,-1.));
        vec3 c=vec3(.002,.004,.012)+vec3(.09,.47,1.15)*exp(-shaft*22.);
        gl_FragColor=throughWindow(c,d,smoothstep(.13,.69,opening));
      }`, -100);
    this.uniforms.opening={value:1};
    this.uniforms.windowK={value:0};
    const mat=new T.ShaderMaterial({
      ...keepAlpha,
      uniforms:this.uniforms,
      vertexShader:`
        uniform float fall;
        attribute vec3 anchor,span,style;
        varying vec3 localPos,eye,info;
        varying float shade;
        void main(){
          localPos=position*span;
          vec3 center=anchor;
          // Recycle an entire bay behind the eye instead of wrapping its vertices.
          center.z=mod(fall-anchor.z+720.,768.)-720.;
          eye=center+localPos;
          info=style;
          shade=.34+.66*abs(dot(normal,normalize(vec3(-.48,.74,.55))));
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*eye,1.);
        }`,
      fragmentShader:`
        uniform float phase,clockTime;
        varying vec3 localPos,eye,info;
        varying float shade;
        `+exitLight+`
        void main(){
          float depth=length(eye);
          vec3 dir=eye*inversesqrt(max(dot(eye,eye),1.e-16));
          vec3 cold=vec3(.06,.42,1.22);
          vec3 tint=mix(vec3(1.21,.63,.18),cold,smoothstep(35.,320.,depth));
          vec3 c=tint*.19*shade;
          if(info.x<.5){
            // Recessed archive bays. Narrow ribs fade out before they alias.
            vec2 uv=vec2(mix(localPos.x,localPos.y,info.z),localPos.z);
            uv*=vec2(.68,.43);
            vec2 cell=floor(uv);
            float h=fract(sin(dot(cell,vec2(31.1,72.7))+info.y*7.)*2713.31);
            vec2 edge=abs(fract(uv)-.5);
            vec2 aa=min(fwidth(uv),vec2(.26));
            vec2 frame=smoothstep(vec2(.45)-aa,vec2(.48)+aa,edge);
            float ribs=pow(abs(sin(uv.x*16.+h*8.)),10.)*(1.-smoothstep(.027,.18,aa.x));
            float lit=step(.71,h)*(.76+.24*sin(clockTime+h*80.));
            c=tint*(.015+.16*h+.31*ribs+lit*.68+max(frame.x,frame.y)*.81)*shade;
          }else if(info.x>1.5){
            c=tint*(1.26+info.y*1.84);
          }
          c=mix(c,cold*.38,smoothstep(110.,690.,depth));
          c=mix(c,vec3(.002,.004,.012)+vec3(.09,.47,1.15)*exp(-length(dir-vec3(0.,0.,-1.))*22.),
              smoothstep(540.,696.,depth));
          float front=clamp(depth/670.,0.,1.);
          float wire=step(1.5,info.x);
          float arrival=(1.-front)*.74+.15*(1.-wire);
          float draw=smoothstep(arrival,arrival+.105,opening);
          c=mix(vec3(2.1,1.13,.36),c,smoothstep(arrival,arrival+.104,opening));
          gl_FragColor=throughWindow(c,dir,draw);
        }`
    });
    const lattice=this.lattice=new T.Mesh(shaftGeometry(),mat);
    lattice.frustumCulled=false;
    lattice.visible=false;
    lattice.renderOrder=-90;
    scene.add(lattice);
  }
  set visible(v){this.mesh.visible=this.lattice.visible=v;}
  get visible(){return this.mesh.visible;}
  update(k,t,cam,travel,open=1,exit=0){
    this.uniforms.opening.value=open;
    this.uniforms.windowK.value=exit;
    super.update(k,t,cam);
    this.uniforms.fall.value=travel%768;
    this.lattice.position.copy(cam.position);
  }
}

// Rasterise just the back of a conservative hull. Solve the true silhouette
// in planet radii, avoiding near-plane clipping even on a surface skimming pass.
const hullVertex=`
uniform vec3 center;
uniform float extent;
varying vec3 ray;
void main(){
  ray=center+position*extent;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
  gl_Position.z=.9999996*gl_Position.w;
}`;
const planetShader=common+`
vec2 gx,gy;
vec4 tex(vec2 p,float k){return textureGrad(uNoise,p,gx*k,gy*k);}
uniform vec3 center;
uniform float species,turn,fracture,opacity;
uniform vec3 wound;
uniform float broken,bite;
const vec3 ringN=vec3(.221,.934,.281);
float fissure(vec2 p,vec4 base){
  float vein=abs(base.r-.48);
  float seam=abs(tex(p*2.97+.127*base.gb,2.97).r-.46);
  return min(vein,seam+.057*abs(base.g-.62));
}
vec3 atmosphere(){
  if(species==1.)return vec3(1.,.103,.012);
  if(species==2.)return vec3(.91,.58,.32);
  if(species==4.)return vec3(.69,.12,1.);
  if(species==5.)return vec3(1.,.34,.11);
  return vec3(.08,.71,1.);
}
vec3 look(vec3 n,vec3 d,float limb,vec3 s,vec2 fp,float face){
  vec3 light=unitRay(uSun);
  float sun=dot(n,light);
  float day=smoothstep(-.23,.62,sun);
  vec2 uv=fp*.91+face*vec2(3.37,1.91);
  vec4 a=tex(uv,1.);
  vec4 b=tex(uv*1.93+.41+.18*a.rg,1.93);
  float detail=1.-smoothstep(5.,18.,length(center));
  vec4 fine=vec4(.5);
  if(detail>.001){
    fine=tex(uv*8.7+b.rg*.21,8.7);
    if(length(center)<3.5) fine+=.59*(tex(uv*39.+fine.rg*.14,39.)-.5);
    ${LITE?'':'if(length(center)<1.6) fine+=.42*(tex(uv*173.+fine.gb*.1,173.)-.5);'}
  }
  float f=.62*a.r+.27*b.r+.11*fine.r;
  float mineral=.55*b.g+.28*fine.g+.17*a.b;
  vec3 c,emit=vec3(0.);
  if(species==0.){
    float land=smoothstep(.504,.527,f);
    c=mix(vec3(.001,.013,.052),vec3(.017,.29,.33),smoothstep(.35,.538,f));
    c=mix(c,mix(vec3(.041,.058,.023),vec3(.44,.303,.157),mineral),land);
    vec2 v=fp*.91-vec2(.21,-.18);
    vec2 q=uv+rot(3.9*exp(-dot(v,v)*17.))*v-v+vec2(clockTime*.0014,0.);
    vec4 wind=tex(q+1.27,1.);
    q+=.26*(wind.rg-.5);
    vec4 storm=tex(q*vec2(2.1,3.8),3.);
    float mist=.45*wind.r+.34*storm.g+.21*fine.r;
    if(detail>.01)mist+=.26*detail*(tex(q*13.+.18*storm.rg,13.).b-.5);
    vec2 castOffset=vec2(dot(light,vec3(.78,0.,.32)),light.y)*.028;
    vec4 shade=tex(q*vec2(2.1,3.8)+castOffset,3.);
    float shadow=smoothstep(.46,.69,.45*wind.r+.34*shade.g+.21*fine.r);
    float upper=tex(q*5.7-.003*clockTime,5.7).r;
    float cloud=smoothstep(.471,.663,mist)+.21*smoothstep(.58,.77,upper);
    c*=1.-.61*shadow;
    float spec=sat(dot(n,unitRay(light-d)));
    c+=(1.-land)*vec3(.97,.89,.78)*(.22*pow(spec,22.)+1.5*pow(spec,129.));
    c=mix(c,vec3(.94,.97,1.07)*(.42+.79*upper),sat(cloud));
    vec4 districts=tex(uv*12.3,12.3);
    float lights=smoothstep(.61,.84,districts.b)*smoothstep(.44,.76,b.g);
    emit+=vec3(1.79,.72,.195)*lights*land*(1.-sat(cloud))*(1.-day);
  }else if(species==1.){
    float lava=fissure(uv,a);
    float hot=smoothstep(.35,.64,b.g+.12*fine.b);
    c=vec3(.083,.039,.034)*mineral;
    emit=vec3(2.7,.25,.014)*exp(-lava*73.)*(.14+hot)
       +vec3(2.7,1.21,.12)*exp(-lava*327.)*hot
       +vec3(.43,.018,.003)*smoothstep(.57,.71,f);
  }else if(species==2.){
    vec2 q=vec2(s.x+.24*s.z,dot(n,ringN));
    vec2 eye=(q-vec2(.25,-.24))*vec2(2.9,6.8);
    float vortex=exp(-dot(eye,eye));
    float lat=q.y+.029*(a.g-.5)+.011*(b.r-.5)+.084*vortex*sin(8.*length(eye));
    float band=noiseAt(vec2(q.x*.33,lat*4.)).r;
    float belts=.51+.2*sin(22.*lat)+.11*sin(93.*lat)+.81*(band-.5)+.1*(fine.g-.6);
    c=mix(vec3(.194,.045,.037),vec3(1.26,.96,.54),sat(belts));
    c=mix(c,vec3(.71,.095,.033),sat(vortex*1.6)*smoothstep(-.3,.3,s.z));
  }else if(species==3.){
    float ice=fissure(uv,a);
    c=mix(vec3(.066,.29,.54),vec3(.85,1.14,1.27),sat(f+.48*mineral));
    c*=1.-.74*exp(-ice*183.);
    float polar=abs(s.y)+.086*b.g+.052*fine.r;
    emit=vec3(.04,1.53,.91)*exp(-abs(polar-.81)*29.)*(.22+mineral)
      +vec3(.09,.36,.68)*exp(-ice*150.);
  }else if(species==4.){
    vec2 grid=uv*30.+4.2*(b.rg-.5);
    vec2 local=fract(grid)-.5;
    vec3 cell=hash3(floor(grid));
    float facet=step(local.x,local.y)*.26+.74*cell.y;
    c=mix(vec3(.043,.008,.14),vec3(.64,.099,1.),facet*mineral);
    float city=smoothstep(.37,.57,f)*step(.33,cell.r);
    float roads=exp(-32.*min(abs(local.x),abs(local.y)));
    emit=mix(vec3(.19,.78,1.),vec3(1.,.21,.73),cell.b)*city*
      (.19+roads+2.8*smoothstep(.64,.79,fine.b))*(1.1-day);
  }else{
    vec2 cell=uv*7.6+.42*(b.rg-.5);
    vec3 h=hash3(floor(cell));
    float crater=length(fract(cell)-.5-.39*(h.xy-.5))-.061-.19*h.z;
    float dune=.5+.5*sin(uv.y*117.+a.r*14.+b.g*3.);
    c=mix(vec3(.19,.029,.008),vec3(1.17,.428,.145),sat(f+.16*dune+.31*(fine.r-.5)));
    c*=1.+step(.32,h.x)*(-.53*(1.-smoothstep(-.047,.01,crater))+.46*exp(-abs(crater)*51.));
    float dust=tex(uv*vec2(.53,3.)+a.rg*.14+clockTime*.003,1.8).g;
    c=mix(c,vec3(1.1,.63,.32),.54*smoothstep(.63,.85,dust));
  }
  if(fracture>.0){
    float rip=fissure(uv,a);
    float hot=smoothstep(.0,.4,fracture+.54*(b.g-.76));
    emit+=hot*vec3(5.7,1.21,.088)*(exp(-rip*mix(102.,190.,detail))+mix(.19,.035,detail)*exp(-rip*21.));
  }
  float rim=sq(sq(1.-limb));
  return max(vec3(0.),c*(.014+day*.82)+emit+
    atmosphere()*rim*(.19+1.62*sat(sun+.34)));
}
vec3 surface(vec3 n,vec3 d,float limb){
  vec3 s=n; s.xz=rot(turn)*s.xz;
  vec3 w=abs(s),sx=dFdx(s)*.91,sy=dFdy(s)*.91; vec2 p1,p2,ax,ay,bx,by; float f1,f2,gap;
  vec2 px=s.zy,py=s.xz,pz=s.xy; float fx=s.x>0.?1.:2.,fy=s.y>0.?3.:4.,fz=s.z>0.?0.:5.;
  if(w.x>=w.y&&w.x>=w.z){p1=px;f1=fx;ax=sx.zy;ay=sy.zy;if(w.y>w.z){p2=py;f2=fy;bx=sx.xz;by=sy.xz;gap=w.x-w.y;}else{p2=pz;f2=fz;bx=sx.xy;by=sy.xy;gap=w.x-w.z;}}
  else if(w.y>=w.z){p1=py;f1=fy;ax=sx.xz;ay=sy.xz;if(w.x>w.z){p2=px;f2=fx;bx=sx.zy;by=sy.zy;gap=w.y-w.x;}else{p2=pz;f2=fz;bx=sx.xy;by=sy.xy;gap=w.y-w.z;}}
  else{p1=pz;f1=fz;ax=sx.xy;ay=sy.xy;if(w.x>w.y){p2=px;f2=fx;bx=sx.zy;by=sy.zy;gap=w.z-w.x;}else{p2=py;f2=fy;bx=sx.xz;by=sy.xz;gap=w.z-w.y;}}
  gx=ax;gy=ay;
  vec3 c=look(n,d,limb,s,p1,f1);
  float k=.5*(1.-smoothstep(0.,${LITE?'.13':'.24'},gap));
  if(k>.002){gx=bx;gy=by;c=mix(c,look(n,d,limb,s,p2,f2),k);}
  return c;
}
void main(){
  vec3 d=unitRay(ray);
  float along=dot(d,center);
  vec3 off=d*along-center;
  float rho=length(off);
  float aa=clamp(fwidth(rho),.00004,.085);
  float z=sqrt(max(0.,1.-rho*rho));
  float hit=along-z;
  float alpha=0.;
  vec3 rgb=vec3(0.);
  if(along>0. && rho<1.089){
    float edge=1.-smoothstep(1.-aa,1.+aa,rho);
    vec3 n=unitRay(off-d*z);
    if(edge>0.)rgb=surface(n,d,z)*edge;
    float halo=exp(-max(0.,rho-1.)*175.)*(1.-edge)*(.26+.73*sat(dot(n,uSun)+.31));
    rgb+=atmosphere()*halo;
    alpha=edge+halo;
    if(broken>0.){
      vec4 basalt=noiseAt(n.xy*2.13+n.z*.56);
      float cut=dot(n,wound)+.26*(basalt.g-.5)+.13*(basalt.b-.5);
      float scar=bite-cut;
      float heat=1.-smoothstep(6.,13.,broken);
      float torn=smoothstep(-.025,.02,scar);
      rgb*=mix(.25,1.,smoothstep(.02,.36,scar));
      rgb+=(rgb*2.1+vec3(.030,.011,.003)*edge)*vec3(3.4,1.15,.30)*sq(sat(dot(n,wound)*.62+.44))*heat;
      rgb+=heat*vec3(4.4,.84,.07)*exp(-abs(scar)*15.)*(.25+basalt.g)*edge;
      rgb+=vec3(.02,.31,.82)*exp(-abs(rho-1.)*116.);
      if(torn<1.){
        // through the part that is gone: the far side of the shell from within, dark crust and lava
        vec3 nb=unitRay(off+d*z);
        vec4 m=noiseAt(nb.xy*2.7+nb.z*.9),m2=noiseAt(nb.zy*6.3+nb.x);
        float sb=bite-dot(nb,wound)-.26*(m.g-.5)-.1*(m2.b-.5),inn=smoothstep(-.025,.02,sb)*edge;
        vec3 lava=vec3(.050,.022,.016)*(.4+m2.r)+heat*(vec3(4.6,.90,.07)*(exp(-abs(m.r-.5)*30.)+.45*exp(-abs(m2.g-.5)*22.)+exp(-abs(sb)*13.))+vec3(1.2,.25,.02)*m.b);
        rgb=mix(lava*inn,rgb,torn);
        alpha=mix(inn,alpha,torn);
      }
    }
  }
  if(species==2.){
    float den=dot(d,ringN);
    float t=dot(center,ringN)/(abs(den)>.00001?den:.00001);
    vec3 q=d*t-center;
    float r=length(q);
    float bands=.5+.5*sin(141.*r)*(1.-smoothstep(.004,.03,fwidth(r)));
    if(t>0. && r>1.24 && r<2.29 && (t<hit||alpha<.98)){
      float density=smoothstep(1.24,1.36,r)*(1.-smoothstep(2.14,2.29,r))*
        smoothstep(.012,.042,abs(r-1.83))*(.41+.27*bands+.27*sin(23.*r));
      float shadow=smoothstep(.96,1.04,length(q-uSun*min(0.,dot(q,uSun))));
      vec3 ring=mix(vec3(.38,.19,.098),vec3(1.28,1.06,.73),bands)*(.12+.88*shadow);
      rgb=mix(rgb,ring,density);
      alpha+=density*(1.-alpha);
    }
  }
  if(alpha<.001)discard;
  gl_FragColor=vec4(rgb/max(alpha,.001),sat(alpha*opacity));
}`;

const hull=new T.SphereGeometry(1,20,14);
function body(scene){
  const uniforms={center:{value:new T.Vector3()},extent:{value:1.14},
    wound:{value:new T.Vector3()},broken:{value:0},bite:{value:1},species:{value:0},turn:{value:0},fracture:{value:0},opacity:{value:1},
    clockTime:{value:0},uSun:U.uSun,uNoise:U.uNoise};
  const mesh=new T.Mesh(hull,new T.ShaderMaterial({uniforms,vertexShader:hullVertex,
    fragmentShader:planetShader,side:T.BackSide,depthWrite:false,...keepAlpha}));
  mesh.frustumCulled=false;
  mesh.visible=false;
  scene.add(mesh);
  return {mesh,uniforms,active:false,distance:0};
}
function place(slot,type,pos,r,spin,crack,visible){
  const u=slot.uniforms;
  slot.distance=pos.length();
  slot.active=r>0 && slot.distance>0;
  slot.mesh.visible=visible&&slot.active;
  u.center.value.copy(pos).multiplyScalar(1/Math.max(.0001,r));
  u.species.value=type;
  u.extent.value=type===2?2.38:1.14;
  u.turn.value=spin;
  u.fracture.value=crack;
  slot.mesh.renderOrder=-82-Math.atan(slot.distance);
}
export class Worlds {
  constructor(scene,n=8){
    this.slots=Array.from({length:n},()=>body(scene));
    this.enabled=true;
  }
  set visible(v){
    this.enabled=v;
    for(let i=0;i<this.slots.length;i++){
      const slot=this.slots[i];
      slot.mesh.visible=v&&slot.active;
    }
  }
  get visible(){return this.enabled;}
  set(i,{type,pos,r,spin=0,crack=0}){
    place(this.slots[i],type,pos,r,spin,crack,this.enabled);
  }
  hide(i){
    this.slots[i].mesh.visible=this.slots[i].active=false;
  }
  update(t,cam){
    for(let i=0;i<this.slots.length;i++){
      const slot=this.slots[i];
      if(!slot.active)continue;
      slot.mesh.position.copy(cam.position);
      slot.uniforms.clockTime.value=t;
    }
  }
}

function ejecta(scene,uniforms,rocks){
  const g=new T.InstancedBufferGeometry();
  const src=rocks?new T.IcosahedronGeometry(1,0):new T.PlaneGeometry(2,2,1,24);
  g.index=src.index;
  g.setAttribute('position',src.attributes.position);
  g.instanceCount=rocks?(LITE?92:185):80;
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,...keepAlpha,
    vertexShader:`
    uniform float seconds;
    uniform vec3 center;
    uniform mat3 frame;
    varying vec4 data;
    varying vec3 stone;
    float rnd(float n){return fract(sin(n*137.17+33.91)*18343.81);}
    void main(){
      float id=float(gl_InstanceID),s=seconds;
      vec3 v;
      ${rocks?`
      float a=rnd(id)*6.2832,b=rnd(id+412.),h=rnd(id+209.);
      float fall=s*(.055+.27*b);
      vec3 axis=vec3(cos(a),sin(a),h*.94+.15);
      vec3 block=position*(.61+.58*rnd(id+position.x*4.+position.z));
      block.y*=.47;
      float t=id+s*(.43+b);
      block.xy=mat2(cos(t),sin(t),-sin(t),cos(t))*block.xy;
      block.yz=mat2(cos(t),sin(t),-sin(t),cos(t))*block.yz;
      v=center+axis*(.39+fall)+block*(.012+.098*h*h*h);
      stone=block;
      data=vec4(h,b,fall,id);
      `:`
      float i=mod(id,40.);
      float side=mod(i,2.)*2.-1.;
      float a=rnd(i+7.),b=rnd(i+51.),h=rnd(i+12.);
      float age=s-a*6.3;
      float duration=2.1+3.4*b;
      float progress=clamp(age/duration,0.,1.);
      float u=progress*(position.y*.5+.5);
      vec3 normal=vec3(side*(a-.28),1.42*h-.65,.42+.54*b);
      normal*=inversesqrt(max(.00001,dot(normal,normal)));
      vec3 target=vec3(side*.96,0.,0.)+normal;
      vec3 start=vec3(-.23*side,.44*(h-.5),.67);
      vec3 lift=vec3(.16*side,.56+.92*b,.46);
      v=center+frame*(mix(start,target,u)+lift*(4.*u*(1.-u)));
      v+=vec3(sin(u*31.+i),sin(u*23.+i*2.),sin(u*27.+i*3.))*.011*u;
      vec3 tangent=frame*(target-start+lift*(4.-8.*u));
      vec3 lateral=cross(tangent,v);
      float width=max(.007,length(center)*.00135);
      v+=position.x*width*lateral*inversesqrt(max(1.e-8,dot(lateral,lateral)));
      if(id>=40.){
        float radius=max(.055,.008*length(center));
        v=center+frame*(mix(start,target,progress)+lift*(4.*progress*(1.-progress)))+
          (vec3(position.xy,0.)*mat3(viewMatrix))*radius;
      }
      data=vec4(position.xy,age-duration,age);
      stone=vec3(id,u,a);
      `}
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
      gl_Position.z=.9999994*gl_Position.w;
    }`,
    fragmentShader:`
    uniform float seconds;
    varying vec4 data;
    varying vec3 stone;
    void main(){
      float life=smoothstep(.11,.74,seconds)*(1.-smoothstep(10.,15.,seconds));
      ${rocks?`
      vec3 n=cross(dFdx(stone),dFdy(stone));
      float edge=abs(n.x)*inversesqrt(max(1.e-18,dot(n,n)));
      float ember=step(.84,data.y)*(1.-smoothstep(6.,13.,seconds));
      vec3 rock=vec3(.018,.009,.008)*(.31+edge)+vec3(1.95,.32,.034)*ember*edge;
      gl_FragColor=vec4(rock,life);
      `:`
      float age=data.z;
      float opacity=life*smoothstep(.0,.24,data.w)*(1.-smoothstep(.0,1.7,age));
      float r=length(data.xy);
      if(stone.x<40.){
        float smoke=1.-smoothstep(.08,.95,abs(data.x));
        float trail=smoothstep(.12,1.,.5+.5*data.y);
        gl_FragColor=vec4(mix(vec3(.20,.135,.120),vec3(1.05,.52,.30),trail*trail),
          smoke*opacity*trail*.62);
      }else{
        float ring=exp(-abs(r-.86*clamp(age,0.,1.))*38.)*step(.0,age);
        float spark=exp(-r*7.)+.32*ring;
        gl_FragColor=vec4(vec3(6.,1.84,.26)*spark,opacity*min(1.,spark*6.));
      }
      `}
    }`});
  const m=new T.Mesh(g,mat);
  m.frustumCulled=false;
  m.renderOrder=rocks?-69:-68;
  m.visible=false;
  scene.add(m);
  return m;
}

const acrossWorlds=new T.Vector3(.94,-.26,.20).normalize();
export const HIT=2.1,BLOW=8.2,WAVE=11.5;          // seconds; and how many planet radii a second the last wave covers
// The last shockwave: a shell of light with a torn edge, two flat rings that cut across the whole sky, a long flare, and,
// once it has run over us, streaks of dust racing outwards. Drawn in one go over everything that is far away.
class Wave {
  constructor(scene){
    this.u={uNoise:U.uNoise,center:{value:new T.Vector3()},axis:{value:new T.Vector3()},q:{value:0},clockTime:{value:0}};
    this.mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:this.u,depthTest:false,depthWrite:false,transparent:true,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
      vertexShader:`varying vec3 ray; varying vec2 sc; uniform vec3 center; void main(){ gl_Position=vec4(position.xy,0.,1.); vec3 v=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.); ray=v*mat3(viewMatrix); vec3 c=mat3(viewMatrix)*center; sc=c.z<-.01?v.xy-c.xy/-c.z:vec2(9.); }`,
      fragmentShader:`uniform sampler2D uNoise; uniform vec3 center,axis; uniform float q,clockTime; varying vec3 ray; varying vec2 sc;
      float sat(float x){return clamp(x,0.,1.);}
      vec4 nz(vec2 p){return texture2D(uNoise,p);}
      vec4 onBall(vec3 n,float k){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return nz(n.yz*k)*w.x+nz(n.zx*k+.37)*w.y+nz(n.xy*k+.71)*w.z; }
      void main(){
        vec3 d=normalize(ray),c=vec3(0.); float a=0.,C=length(center),along=dot(center,d),Rs=.6+${WAVE.toFixed(1)}*q; vec3 off=d*along-center; float m=length(off);
        float pass=(Rs-C),late=exp(-max(0.,pass)*.16),fade=1.-smoothstep(5.,9.,q);
        /* the shell, seen from outside: bright where we look along it */
        if(pass<0.&&m<Rs&&along>0.){ float z=sqrt(Rs*Rs-m*m); vec3 n=(off-d*z)/Rs; vec4 t=onBall(n,1.1+.02*q),f=onBall(n,3.7); float rim=pow(m/Rs,7.),net=smoothstep(.36,.70,t.r*.6+f.g*.4); float s=rim*(1.1+1.6*net)+.10+.24*net*net; s*=smoothstep(1.,.975,m/Rs); c+=mix(vec3(1.7,.62,.16),vec3(.75,1.25,2.5),sat(rim*1.6))*s; a+=s*.42; }
        /* rings: thin plates of fire flung out flat, far faster than anything else */
        for(int i=0;i<2;i++){ vec3 e=-center/C,up=normalize(vec3(0.,1.,0.)-e*e.y),rn=i==0?normalize(up*.93+e*.30+axis*.20):normalize(axis*.78+e*.55-up*.20); float den=dot(d,rn),t=dot(center,rn)/(abs(den)<1e-4?1e-4:den); if(t<=.02) continue; vec3 p=d*t-center; float r=length(p),R1=i==0?.9+7.2*pow(q,.82):.9+13.*q,wd=.30+(i==0?.62:1.3)*q,x=(R1-r)/wd; if(x<-.15||x>4.) continue; vec3 u=p/max(r,.01); vec4 n=onBall(u,2.3),f=onBall(u,9.); float streak=.35+1.2*smoothstep(.35,.75,n.b*.55+f.g*.45); float s=(smoothstep(-.12,.0,x)*exp(-max(0.,x)*7.)*2.2+smoothstep(0.,.25,x)*exp(-x*1.4)*.55*streak*streak)*exp(-q*(i==0?.42:.95))*smoothstep(.015,.10,abs(den)); c+=mix(vec3(2.1,.70,.16),vec3(1.1,1.5,2.6),sat(exp(-max(x,0.)*5.)*1.3))*s; a+=s*.45; }
        /* it has gone over us: everything streaks away from the centre */
        if(pass>-1.5){ float an=atan(sc.y,sc.x),l=log(length(sc)+.02); if(along<0.){ an=atan(d.y,d.x); l=1.+log(1.5-along/C); } float w=smoothstep(-1.5,.4,pass); vec4 s1=nz(vec2(an*.95493,l*.09-q*.42)),s2=nz(vec2(an*2.8648+.31,l*.16-q*.9)); float st=pow(sat(s1.g*.55+s2.b*.65-.18),3.)*smoothstep(.62,.80,s2.g*.5+s1.b*.5+.12); c+=mix(vec3(1.6,.85,.40),vec3(.8,1.1,1.9),s1.r)*st*w*exp(-max(0.,pass)*.085)*2.4; a+=st*w*.25*exp(-max(0.,pass)*.085); }
        /* the point where it all began: a flare across the whole view */
        if(along>0.){ float fl=exp(-q*1.05),y=abs(sc.y+sc.x*.02),x=abs(sc.x); c+=vec3(.9,1.15,1.7)*fl*(exp(-y*(90.+60.*q))*exp(-x*.75)*2.6+exp(-x*160.)*exp(-y*3.2)*.9)+vec3(2.2,1.5,.85)*fl*exp(-length(sc)*3.0)*1.1+vec3(8.,7.2,6.2)*exp(-q*11.)*exp(-length(sc)*1.1); a+=exp(-q*11.); }
        a=sat(a)*fade; gl_FragColor=vec4(min(c*fade,vec3(12.)),a);
      }`}));
    this.mesh.frustumCulled=false; this.mesh.renderOrder=-60; this.mesh.visible=false; scene.add(this.mesh);
  }
  update(q,t,cam,pos,r,axis,on){ const v=on&&q>=0&&q<9; this.mesh.visible=v; if(!v)return; this.u.q.value=q; this.u.clockTime.value=t; this.u.center.value.copy(pos).multiplyScalar(1/r); this.u.axis.value.copy(axis); }
}
export class Blast {
  constructor(scene,small=false){
    this.worlds=new Worlds(scene,2);
    this.point=new T.Vector3();
    this.uniforms={center:{value:new T.Vector3()},extent:{value:2},seconds:{value:0},
      clockTime:{value:0},uNoise:U.uNoise,frame:{value:new T.Matrix3()}};
    this.boom=new Boom(scene,small);
    this.enabled=true;
    this.active=false;
    this.arcs=small?null:ejecta(scene,this.uniforms,false);
    this.wave=small?null:new Wave(scene);
  }
  show(v){
    this.active=v;
    this.boom.visible=this.enabled&&v;
    if(this.arcs)this.arcs.visible=this.enabled&&v;
    if(this.wave&&!v)this.wave.mesh.visible=false;
  }
  set visible(v){
    this.enabled=this.worlds.visible=v;
    this.show(this.active);
  }
  get visible(){return this.enabled;}
  // The finale. First both worlds, whole, run into each other and bore into one another while the seam between them blows
  // out; HIT is when they touch. At BLOW everything goes at once, and a wave runs out over us and all the stars
  update(s,t,cam,spec){
    const c=x=>Math.max(0,Math.min(1,x)),q=s-BLOW,axis=spec.axis||acrossWorlds;
    if(q<0){
      const h=s-HIT,sep=h<0?1.02+.16*Math.pow(-h/HIT,1.6):.56+.46*Math.exp(-h*.62),edge=Math.sqrt(Math.max(0,1-sep*sep)),hold=c((-q-.02)/.5);
      const R=(h<0?.42+.16*s:.62+edge*.86+.30*(1-Math.exp(-h*1.4))+.05*Math.sin(s*5.1))*(.62+.38*hold);
      this.erupt(h<0?.34+.12*s:.60+h*.66,t,cam,spec,axis,{R,sep,bite:Math.min(1.25,sep+.05+.2*c(-h*2)),Rr:h<0?-9:.9+2.3*h**.8,squash:.9,hot:.16+.7*(1-hold),power:1.15,crack:.25+.75*c(s/BLOW),turn:s*.05});
    }else{
      const sep=.56+.7*(1-Math.exp(-q*.9));
      this.erupt(q*1.12,t,cam,spec,axis,{R:Math.max(1.15,(.30+5.3*(1-Math.exp(-q*.80))+.06*q)),sep,bite:.60-1.9*(1-Math.exp(-q*.75)),Rr:.9+7.5*q**.9,power:1.9,hot:.10*Math.exp(-q),squash:.35*Math.exp(-q),crack:1,turn:.38});
    }
    if(this.wave)this.wave.update(q,t,cam,spec.pos,spec.r,axis,this.enabled);
  }
  erupt(s,t,cam,{pos,r,a,b},axis,o={}){
    this.show(s>=0&&s<17.4);
    for(let i=0;i<2;i++){
      if(!this.active){this.worlds.hide(i);continue;}
      const slot=this.worlds.slots[i],side=i?1:-1;
      this.point.copy(pos).addScaledVector(axis,side*r*(o.sep??.96));
      place(slot,i?b:a,this.point,r,(i?.52-s*.016:.85+s*.02)+(o.turn||0)*(i?-1:1),o.crack??.51*Math.max(0,1-s/10),this.enabled);
      slot.uniforms.wound.value.copy(axis).multiplyScalar(-side);
      slot.uniforms.broken.value=s+.001;
      slot.uniforms.bite.value=o.bite??biteAt(s);
      slot.uniforms.opacity.value=Math.min(1,Math.max(0,(16-s)*.21));
    }
    this.worlds.update(t,cam);
    if(this.arcs){
      this.arcs.position.copy(cam.position);
      const y=new T.Vector3(0,1,0).addScaledVector(axis,-axis.y).normalize(),z=new T.Vector3().crossVectors(axis,y);
      this.uniforms.frame.value.set(axis.x,y.x,z.x,axis.y,y.y,z.y,axis.z,y.z,z.z);
    }
    this.boom.update(s,t,cam,{pos,r,a,b},axis,o);
    this.uniforms.center.value.copy(pos).multiplyScalar(1/Math.max(.0001,r));
    this.uniforms.extent.value=Math.max(2.45,Math.min(8.,.86+s*1.93));
    this.uniforms.clockTime.value=t;
    this.uniforms.seconds.value=s;
  }
}

export class Clash extends Blast {
  constructor(scene){super(scene,true);}
  update(k,t,cam,spec){
    const {pos,axis,r,a,b,gap=0}=spec;
    if(k>=.60){this.erupt((k-.6)*40,t,cam,spec,axis);return;}
    this.show(false);
    const heat=Math.max(0,(k-.45)/.15);
    const separation=r*(1+.6*Math.max(0,1-k/.45)-.019*heat*(gap?0:1)+gap);
    for(let i=0;i<2;i++){
      this.point.copy(pos).addScaledVector(axis,i?separation:-separation);
      const slot=this.worlds.slots[i];
      place(slot,i?b:a,this.point,r,i?1.2-k*.81:.17+k*.68,heat,this.enabled);
      slot.uniforms.opacity.value=1;
      slot.uniforms.broken.value=0;
    }
    this.worlds.update(t,cam);
  }
}
