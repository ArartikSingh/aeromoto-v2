// The printed page: camera blur, bloom and sun rays first, then ink lines, printed dots, plates that slip out of register,
// and impact panels. uToon 0 turns the comic part off and leaves the glossy film look.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, PRO, DEEP } from './shared.js';
import { Pixel } from './pixel.js';
import { Bits, FADE } from './bits.js';
import { Sharp } from './sharp.js';
import { Shade, LAY } from './shade.js';
const P = LITE ? '#define PHONE\n' : '', TAPS = PRO ? 9 : LITE ? 6 : 10, ZOOM = PRO ? 9 : LITE ? 6 : 12;   // phones: fewer looks at the picture per dot
const VS = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.sc = new T.Scene().add(this.q); this.prev = new T.Matrix4(); this.first = true; this.N = LITE ? 3 : 6; this.pix = new Pixel(); this.bits = new Bits(); this.sharp = new Sharp(LITE); this.blurOn = true; this.wipe = LITE;
    const M = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, defines: { DEEP }, depthTest: false, depthWrite: false }), t = () => ({ value: null });
    // Symmetric shutter samples. The centre is extra weight, never a second texture fetch.
    // The rider's alpha mask excludes it from both ends of a moving background streak.
    // How much of the sun can be seen: looks at its disc in the picture. A place counts only where nothing near stands in it and it is as
    // bright as the sun itself, so clouds, hills, houses, tunnels and the rider all hide it. Going dark is instant, coming back takes a moment
    this.see = M(`varying vec2 v; uniform sampler2D tM,tD,tO; uniform vec2 uR; uniform vec4 uP; uniform float uE; void main(){ float n=0.,asp=uR.x/uR.y;
      for(int i=0;i<${LITE ? 12 : 24};i++){ float f=(float(i)+.5)/${LITE ? 12 : 24}.,a=float(i)*2.39996; vec2 p=uP.xy+vec2(cos(a)/asp,sin(a))*sqrt(f)*uP.z*.80; if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) continue; vec3 c=texture2D(tM,p).rgb; n+=step(.99999,min(texture2D(tD,p).r*DEEP,1.))*(uP.w>0.?smoothstep(uP.w*.55,uP.w,max(c.r,max(c.g,c.b))):1.); }
      n/=${LITE ? 12 : 24}.; float o=texture2D(tO,vec2(.5)).r; gl_FragColor=vec4(n<o?n:mix(o,n,uE),0.,0.,1.); }`, { tM: t(), tD: t(), tO: t(), uR: { value: new T.Vector2() }, uP: { value: new T.Vector4() }, uE: { value: 1 } });
    this.eye = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }));
    this.shade = new Shade(M, LITE); this.shadeOn = !LITE || PRO;
    this.blur = M(`
      varying vec2 v;
      uniform sampler2D tC,tD,tA; uniform vec2 uNF,uAR; uniform vec3 uAC; uniform float uA;
      ${LAY}
      uniform mat4 uInv,uPrev;
      uniform vec2 uR;
      uniform float uK;
      void main(){
        vec4 centre=texture2D(tC,v);
        if(!(dot(centre.rgb,vec3(1.))<1e5)) centre.rgb=vec3(0.);
        float depth=min(texture2D(tD,v).r*DEEP,1.); vec2 op=vec2(1.);
        if(uA>.5&&depth<.99999) op=openAt(v,lin(depth));
        gl_FragColor=vec4(lay(centre.rgb,op),1.);
        if(centre.a<.32||uK<.001) return;
        vec4 prev=uPrev*(uInv*vec4(v*2.-1.,depth*2.-1.,1.));
        if(prev.w<=.00001) return;
        vec2 motion=(v-prev.xy/prev.w*.5-.5)*uK;
        float pixels=length(motion*uR);
        if(pixels<.65) return;
        float cap=min(uR.y*.056,${PRO ? '20.' : LITE ? '16.' : '64.'});
        motion*=min(1.,cap/pixels);
        float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));      // every dot looks at slightly other places, so fast things smear instead of leaving rows of beads
        vec3 sum=centre.rgb*1.35;
        float weight=1.35;
        for(int i=0;i<${TAPS};i++){
          float offset=(float(i)+jit)/${TAPS}.-.5;
          vec4 tap=texture2D(tC,v+motion*offset);
          float keep=smoothstep(.25,.49,tap.a)*(1.-abs(offset)*.83);
          sum+=min(tap.rgb,vec3(12.))*keep;
          weight+=keep;
        }
        if(uA>.5&&depth<.99999&&pixels>3.) op=mix(op,(texture2D(tA,v+motion*.3).xy+texture2D(tA,v-motion*.3).xy)*.5,.66);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,lay(sum/weight,op),smoothstep(.65,2.2,pixels));
      }`, { tC:t(), tD:t(), uInv:{value:new T.Matrix4()}, uPrev:{value:new T.Matrix4()}, uR:{value:new T.Vector2()}, uK:{value:1}, tA:t(), uNF:this.shade.nf, uAR:{value:new T.Vector2()}, uAC:{value:new T.Color(.12,.11,.24)}, uA:{value:0} });
    this.down = M(`varying vec2 v; uniform sampler2D tC; uniform vec2 uP; uniform float uF; void main(){ vec3 s=vec3(0.); for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec3 c=min(texture2D(tC,v+(vec2(x,y)*1.5-.75)*uP).rgb,vec3(30.)); /* each look lies between the dots so that it takes them 3 to 1: together exactly the old nine looks */ if(!(dot(c,vec3(1.))<1e5)) c=vec3(0.); if(uF>.5){ float b=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,b)*.9+.012; } s+=c; } gl_FragColor=vec4(s*.25,1.); }`, { tC: t(), uP: { value: new T.Vector2() }, uF: { value: 0 } });
    this.up = M(`varying vec2 v; uniform sampler2D tC,tB; uniform vec2 uP; void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture2D(tC,v+vec2(x,y)*uP).rgb*(x==0?2.:1.)*(y==0?2.:1.); gl_FragColor=vec4(s/16.*.92+texture2D(tB,v).rgb,1.); }`, { tC: t(), tB: t(), uP: { value: new T.Vector2() } });
    // Phones: motion blur and soft shade are worked out right here instead of in a step of their own. On an iPhone it is not the sums that take time but
    // carrying a full picture out to memory and back in, so every full-size step that can be left out counts (ONE)
    this.one = LITE; this.fin = M(P + (LITE ? `#define ONE\nuniform sampler2D tA; uniform vec2 uAR; uniform vec3 uAC; uniform float uAo,uK; uniform mat4 uInv,uPrev; uniform vec2 uNF;${LAY}\n` : '') + `varying vec2 v; uniform sampler2D tC,tB,tM,tD; uniform vec2 uR,${LITE ? '' : 'uNF,'}uHero; uniform vec3 uS,uSC,uA,uB,uC,uTint; uniform float uT,uT12,uSat,uBl,uExp,uFlash,uSpeed,uNight,uToon,uDot,uStyle,uKick,uImpact,uGlitch,uSmash,uBoost,uLens,uHs,uFp,uPix,uRet,uWx,uUp,uWn; uniform vec4 uWv[3],uWc; uniform vec2 uWd; varying float fV;
#ifdef PLAIN
#define uToon 0.
#define uRet 0.
#define uPix 0.
#define uGlitch 0.
#define uImpact 0.
#endif
      vec3 curve(vec3 x){ x=max(x,0.); vec3 a=x*(x*2.35+.045); vec3 b=x*(x*2.25+.62)+.10; return a/b; }
      float h1(float x){ return fract(sin(x*12.9898)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float dots(float s,float a){ float c=cos(a),n=sin(a); vec2 p=mat2(c,n,-n,c)*gl_FragCoord.xy*(6.2832/s); return .5+.25*(cos(p.x)+cos(p.y)); }
      vec2 lens(vec2 p){ vec2 c=p-.5; float a=uR.x/uR.y; vec2 q=c*vec2(a,1.); return .5+c*(1.-uLens*(1.-min(dot(q,q)*4./(a*a+1.),1.))); }                 // fisheye: the middle swells towards you
      float hero(vec2 p){ return 1.-smoothstep(.12,.36,texture2D(tM,p).a); }
      vec3 grade(vec3 x){ x*=uExp; float l=dot(x,vec3(.2126,.7152,.0722)); x=curve(x); l=dot(x,vec3(.2126,.7152,.0722)); x=max(mix(vec3(l),x,uSat*mix(.90,.93,uToon)),0.); x=pow(x,vec3(1./2.2)); return mix(x,x*x*(3.-2.*x),.17*uToon); }
      // what the sun does inside a real lens: spots of light on the line through the middle of the picture, a rainbow ring round the sun and an arc of
      // colour across from it. Each spot is the shape of the opening of the lens, six-sided with round corners, brighter at its rim
      float spot(vec2 p,float r){ vec2 q=abs(mat2(.966,.259,-.259,.966)*p); float l=mix(length(p),max(q.x*.866+q.y*.5,q.y),.62)/r; return smoothstep(1.,.90,l)*(.42+.58*smoothstep(.45,.98,l)); }
      vec3 hue(float t){ return clamp(vec3(1.5-abs(t*4.-1.)*1.2,1.5-abs(t*4.-2.)*1.2,1.5-abs(t*4.-3.)*1.2),0.,1.); }        // red outside to blue inside
      vec3 flare(vec2 q,vec2 s){ vec3 g=vec3(0.); float off=smoothstep(.015,.20,length(s)); vec2 e=q-s; float d=length(e);
        g+=spot(q-s*.62,.038)*vec3(1.,.70,.30)*.26*off; g+=spot(q-s*.36,.015)*vec3(.75,1.,.95)*.42*off; g+=spot(q+s*.24,.030)*vec3(.35,.95,.85)*.28*off; g+=spot(q+s*.52,.021)*vec3(1.,.42,.62)*.32*off;
        { vec2 p=q+s*.40; float r=length(p); g+=smoothstep(.13,.0,r)*vec3(.20,.46,1.)*.13*off; } g+=spot(q+s*.86,.074)*vec3(.45,.92,.36)*.13*off; { vec2 p=q+s*1.28; float r=length(p)/.165; g+=hue(clamp((1.02-r)/.26,0.,1.))*smoothstep(1.03,.99,r)*smoothstep(.72,.90,r)*.17*off; g+=smoothstep(1.,.2,r)*vec3(.35,.30,.95)*.06*off; }
        g+=spot(q+s*1.66,.046)*vec3(1.,.60,.22)*.20*off; { float t=(.455-d)/.060; g+=hue(clamp(t,0.,1.))*smoothstep(-.12,.10,t)*smoothstep(1.12,.88,t)*(.075+.075*smoothstep(.2,1.,dot(e/max(d,.001),-s/max(length(s),.001)))); }
#ifndef PHONE
        { float t=(.90-d)/.085; g+=hue(clamp(t,0.,1.))*smoothstep(-.1,.12,t)*smoothstep(1.1,.85,t)*.12*off*smoothstep(.72,.97,dot(e/max(d,.001),-s/max(length(s),.001))); }
        vec2 c=q*9.+3.7,i=floor(c),f=fract(c)-.5; float h=h2(i),k=h2(i+31.7); vec2 o=(vec2(h,k)-.5)*.5; g+=step(.62,h)*smoothstep(1.,.86,length(f-o)/(.10+.16*k))*vec3(1.,.93,.82)*(.05+.05*k)*exp(-d*3.4);        // dust on the glass, lit by the sun
#endif
        return g; }
      void main(){ float px=uR.y/1000.,asp=uR.x/uR.y; vec2 vv=lens(v);
        if(uGlitch>.01&&uPix<.5){ float row=floor(v.y*(14.+20.*h1(uT12))),q=h2(vec2(row,uT12)); vv.x+=(q-.5)*step(.45,h2(vec2(row,uT12+7.)))*.22*uGlitch; vv=mix(vv,(floor(vv*vec2(48.,27.))+.5)/vec2(48.,27.),step(.82,h2(floor(v*vec2(7.,5.))+uT12))*step(.25,uGlitch)); }
        // waves of pressed air that run out from the rider when nitro fires: clear as glass, they only bend what is seen through them. Each is a round front that
        // stands across the way he rides, so it turns with the view; its edge is a little uneven. uWv: radius, strength, thickness, seed
        float air=0.; if(uWn>.5){ vec2 v0=vv,as=vec2(asp,1.),w=(v-uWc.xy)*as; vec2 e=w+uWd*dot(w,uWd)*uWc.z; float l0=length(e),an=9.; vec2 dr=w/max(length(w),.001);
          for(int i=0;i<3;i++){ vec4 q=uWv[i]; if(q.y<.0004||abs(l0-q.x)>q.z+l0*.049) continue; if(an>8.) an=atan(e.y,e.x); float r=l0*(1.+.030*sin(an*5.+q.w)+.018*sin(an*9.-q.w*1.7)),s=(r-q.x)/q.z; if(abs(s)>1.) continue; float g=1.-s*s,k=-2.6*s*g*g; vv-=dr/as*k*q.y; air+=k*q.y; } if(air!=0.&&max(hero(v0),hero(vv))>.3){ vv=v0; air=0.; } }          /* the rider himself stays as he is */
        vec2 c=v-.5; float r2=dot(c,c); vec2 plate=(1.-uPix)*mix(c*r2*(.006+.010*uSpeed),c*(.0016+r2*(.010+.030*uSpeed)+.020*uKick)+vec2(.0011,-.0006)*(1.+uStyle*.35)+vec2(.016,.004)*uGlitch*(h1(uT12)-.3),uToon);
        float rh=length((v-uHero)*vec2(asp,1.)),cl=smoothstep(mix(.08,.20,uHs),mix(.16,.38,uHs),rh); plate*=cl*.50;
#ifdef ONE
        vec4 ce=texture2D(tC,vv); float hv=1.-smoothstep(.12,.36,ce.a),brush=uBoost>.01?1.-smoothstep(.34,.46,ce.a):0.;
#else
        float hv=hero(vv),brush=uBoost>.01?1.-smoothstep(.34,.46,texture2D(tM,vv).a):0.;
#endif
        float dep=min(texture2D(tD,vv).r*DEEP,1.); { float q0=dep; plate*=mix(1.,.22,smoothstep(900.,3200.,uNF.x*uNF.y/(uNF.y-q0*(uNF.y-uNF.x)))); } /* clean print round the rider: no dots, no colour slip */
#ifdef ONE
        if(!(dot(ce.rgb,vec3(1.))<1e5)) ce.rgb=vec3(0.); vec2 op=vec2(1.),mo=vec2(0.); if(uAo>.5&&dep<.99999) op=openAt(vv,lin(dep));
        vec3 x=vec3(texture2D(tC,vv+plate).r,ce.g,texture2D(tC,vv-plate).b); if(!(dot(x,vec3(1.))<1e5)) x=ce.rgb;
        if(ce.a>=.32&&uK>=.001){ vec4 was=uPrev*(uInv*vec4(vv*2.-1.,dep*2.-1.,1.)); if(was.w>.00001){ mo=(vv-was.xy/was.w*.5-.5)*uK; float far0=length(mo*uR); if(far0<.65) mo=vec2(0.); else {
          mo*=min(1.,min(uR.y*.056,${PRO ? '20.' : '16.'})/far0); float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),wt=1.35; vec3 sum=ce.rgb*1.35; float pull=uBoost>.02&&uPix<.5?smoothstep(.24,.50,rh)*(1.-uFp*hv)*cl*(1.-brush):0.,nt=clamp(ceil(min(far0,min(uR.y*.056,${PRO ? '20.' : '16.'}))*.5)+1.,3.,${TAPS}.); nt=ceil(mix(nt,2.,pull*pull));
          for(int i=0;i<${TAPS};i++){ if(float(i)>=nt) break; float o=(float(i)+jit)/nt-.5; vec4 tap=texture2D(tC,vv+mo*o); float keep=smoothstep(.25,.49,tap.a)*(1.-abs(o)*.83); sum+=min(tap.rgb,vec3(12.))*keep; wt+=keep; }
          if(uAo>.5&&dep<.99999&&far0>3.) op=mix(op,(texture2D(tA,vv+mo*.3).xy+texture2D(tA,vv-mo*.3).xy)*.5,.66); x=mix(x,sum/wt,smoothstep(.65,2.2,far0)); } } }
        x=lay(x,op); x+=texture2D(tB,vv).rgb*uBl*mix(1.,.75,uToon);
#else
        vec3 x=vec3(texture2D(tC,vv+plate).r,texture2D(tC,vv).g,texture2D(tC,vv-plate).b); x+=texture2D(tB,vv).rgb*uBl*mix(1.,.75,uToon);
#endif
        cl*=1.-uFp*hv;
        // nitro: the edges of the picture are pulled outwards in one smooth streak. Many samples close together: a few far apart show as rows of copies, and the picture looks coarse
        if(uBoost>.01&&uPix<.5){ vec3 zz=x; float zk=.058*uBoost*smoothstep(.22,.80,rh),jz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(zk>.0005){ float nz=clamp(ceil(length((uHero-vv)*uR)*zk*.4)+1.,3.,${ZOOM}.);
          vec3 zs=vec3(0.); for(int i=0;i<${ZOOM};i++){ if(float(i)>=nz) break; float zf=(float(i)+jz)/nz; zs+=min(texture2D(tC,vv+(uHero-vv)*zk*zf
#ifdef ONE
          +mo*(zf-.5)).rgb,vec3(12.)); } zs=lay(zs/nz,op)*${ZOOM}.;
#else
          ).rgb,vec3(1e3)); } zs*=${ZOOM}./nz;
#endif
          zz+=zs; x=mix(x,zz/${ZOOM + 1}.,smoothstep(.24,.50,rh)*cl*(1.-.92*brush)); } }

        vec2 p=(vv-uS.xy)*vec2(asp,1.)*max(1.,1.25/asp-.25);          /* on a phone held upright it stays as wide on the screen as on a wide one, instead of covering all of it */ float d=length(p),a=atan(p.y,p.x); float fk=uS.z*fV; if(fk>.002){ float lit=1.-.74*hv;        /* the rider stands dark against the sun instead of drowning in it */ float pt=.5+.27*sin(a*3.+.6)*sin(a*2.-1.1)+.23*sin(a*5.+2.1); x+=uSC*fk*lit*(exp(-d*d*620.)*2.2+exp(-d*10.)*.95+exp(-d*3.8)*.17*pt+.034/(d*7.+.10)*.7); }          // the glow round the sun: soft and a little uneven, never a line
        if(uWn>.5) x*=1.+clamp(air*6.,-.14,.22);        /* the pressed side of the front catches a little light, the thin side loses some */
        x=grade(x); if(uRet>.01&&uPix<.5){ vec2 o=vec2(2.6*px/uR.x,0.); vec3 e=grade((texture2D(tC,vv+o).rgb+texture2D(tC,vv-o).rgb)*.5+texture2D(tB,vv).rgb*uBl*.75),w=vec3(.299,.587,.114); x=mix(x,max(e+(dot(x,w)-dot(e,w)),0.),.75*uRet); }          /* an old tube: the colour is a little softer than the drawing */
        if(uBoost>.01&&uPix<.5){ float bl=dot(x,vec3(.3,.59,.11)),ed=smoothstep(.16,.86,rh)*(1.-.75*uFp*hv)*(1.-.8*brush);          /* nitro: the world keeps its own colours, only deeper, crisper and darker towards the edges; the light parts catch a little of the fire */
          vec3 own=clamp(mix(vec3(bl),x,1.+.62*ed),0.,1.); own=mix(own,own*own*(3.-2.*own),.30+.45*ed); own*=mix(vec3(.80,.86,1.04),vec3(1.10,1.01,.88),smoothstep(.15,.85,bl)); x=mix(x,own*(1.-.30*ed*ed),min(1.,uBoost*(.35+.60*ed))); }
        if(uPix>.5){ }                            /* pixel art: the plain picture. No ink, no dots, no streaks, no flashes of other colours */
        else if(uToon>.01){
          float m0=texture2D(tM,vv).a,hm=hv,dc=dep,z=uNF.x*uNF.y/(uNF.y-dc*(uNF.y-uNF.x)); bool sky=dc>=.99999; float bld=sky?step(m0,.6):0.,land=sky?smoothstep(.95,.92,m0)*smoothstep(.85,.88,m0):0.; /* .9: far land */
          // printed tone: flat steps, dots in the shade, hatching in the dark
          float l=dot(x,vec3(.3,.59,.11)); float stp=floor(l*6.+.5)/6.; x*=mix(1.,stp/max(l,.02),.14*(1.-hm*.75)); float dd=dots(uDot,.52); float sh=smoothstep(.50,.10,l)*mix(.80,.55,uNight); float on=smoothstep(-.03,.03,sh*.86-dd)*(1.-.75*land); x=mix(x,x*mix(vec3(.50,.40,.80),vec3(.45,.45,.95),uNight),on*.30*(1.-hm)*cl); /* no dots or hatching on the rider */
          float ha=fract((gl_FragCoord.x+gl_FragCoord.y)/(uDot*1.25)); x=mix(x,x*.45,step(ha,.42)*smoothstep(.17,.07,l)*.6*(1.-uNight*.6)*(1.-hm)*cl);
          float hi=sky?smoothstep(.45,.85,l)*.42:smoothstep(.70,.95,l)*.5; x=mix(x,mix(x,vec3(1.),sky?.20:.15),smoothstep(-.03,.03,hi-dots(uDot*1.5,1.1))*(1.-hm)*(1.-land)*(1.-bld)*cl*.45);
          // ink: depth breaks, wobbling a little like it is redrawn 12 times a second
          vec2 wk=vec2(v.y*50.,v.x*90.),wob=(sin(wk*2.1+uT12*vec2(17.,23.))+sin(wk*4.7-uT12*vec2(29.,13.)))*.27*px/uR;        /* in soft waves: jumps from one place to the next would look like steps */  vec2 e=(1.25*px+.35)/uR*(1.+.18*uStyle)*mix(1.,mix(.55,1.7,uHs),hm); vec2 o=vv+wob; float s0=1e9,ed=0.,id=m0,mn=dc; 
#ifdef PHONE
          const int ND=2; vec2 D[2]; D[0]=vec2(.8,.62); D[1]=vec2(.62,-.8);
#else
          const int ND=4; vec2 D[4]; D[0]=vec2(1.,0.); D[1]=vec2(0.,1.); D[2]=vec2(.75,.75); D[3]=vec2(.75,-.75);
#endif
          for(int i=0;i<ND;i++){ vec2 a1=o+D[i]*e,b1=o-D[i]*e; float da=min(texture2D(tD,a1).r*DEEP,1.),db=min(texture2D(tD,b1).r*DEEP,1.); float ia=texture2D(tM,a1).a,ib=texture2D(tM,b1).a; if(da<mn){ mn=da; id=ia; } if(db<mn){ mn=db; id=ib; } ed=max(ed,abs(da+db-2.*dc)); ed=max(ed,step(.3,abs(ia-ib))*step(min(ia,ib),.25)*1e9); }
          float rel=ed/max(1.-mn,1e-7),th=mix(.055,1.6,smoothstep(.62,.9,id))*mix(1.,mix(5.,1.,uHs),hm); float nearest=uNF.x*uNF.y/(uNF.y-mn*(uNF.y-uNF.x)); float ink=smoothstep(th,th*1.7,rel)*(1.-.98*smoothstep(650.,3900.,nearest))*(1.-.86*smoothstep(.69,.73,id)*smoothstep(.81,.77,id)); /* id .75: birds and ghosts, barely inked */ if(sky&&mn>=.99999){ vec2 f=1.2*px/uR; vec3 w=vec3(.3,.59,.11); float gx=dot(texture2D(tC,vv+vec2(f.x,0.)).rgb-texture2D(tC,vv-vec2(f.x,0.)).rgb,w),gy=dot(texture2D(tC,vv+vec2(0.,f.y)).rgb-texture2D(tC,vv-vec2(0.,f.y)).rgb,w); ink=smoothstep(.20,.48,length(vec2(gx,gy))/(l+.12))*mix(.50,.0,land)*(1.-uWx); float amn=m0; float al=0.; for(int i=0;i<ND;i++){ float q1=texture2D(tM,o+D[i]*e).a,q2=texture2D(tM,o-D[i]*e).a; al=max(al,abs(q1-q2)); amn=min(amn,min(q1,q2)); } ink*=smoothstep(.62,.86,amn); ink=max(ink,smoothstep(.04,.07,al)*step(al,.12)*.10); }
          x=mix(x,vec3(.035,.012,.085)+uB*.03,ink);
          x=mix(x,x*(uTint*1.5+.25),smoothstep(.16,.50,r2)*.14*uStyle*.5);
          if(uImpact>.5){ float g=dot(texture2D(tC,vv).rgb*uExp,vec3(.3,.59,.11)); g=g/(g+.35); float k=step(.40+.24*(dots(uDot*2.2,.52)-.5)*cl,g); if(uImpact>1.5) k=1.-k; x=mix(uImpact>1.5?uB*.85:vec3(.03,.0,.08),uImpact>1.5?vec3(1.):uC,k); if(hm>.5) x=uImpact>1.5?vec3(.03,.0,.08):vec3(1.); if(ink>.5) x=vec3(.03,.0,.08); }
          x+=(h2(floor(gl_FragCoord.xy/2.)+3.)-.5)*.009*cl*(1.-hm);
        } else x+=(h2(gl_FragCoord.xy+uT*61.)-.5)*.006*cl;
        if(fk>.002&&uPix<.5){ vec3 g=flare((v-.5)*vec2(asp,1.)*max(1.,.8/asp),(uS.xy-.5)*vec2(asp,1.)*max(1.,.8/asp))*min(1.,fk*1.15)*2.3*mix(vec3(1.),uSC/max(uSC.r,max(uSC.g,uSC.b)),.55); g*=1.-.80*hv; x=1.-(1.-min(x,1.))*(1.-min(g,.92)); }
        x*=1.-r2*mix(.42,.95,uNight)*mix(1.,.55,uToon); if(uRet>.01&&uPix<.5){ x=mix(x,vec3(.050,.016,.095)+x*vec3(.97,.965,.93),uRet); float per=max(3.,floor(uR.y/300.)); x*=1.-uRet*mix(.085,.045,uUp)*(.5+.5*cos(gl_FragCoord.y*6.28318/per)); } x=mix(x,vec3(1.),uFlash); gl_FragColor=vec4(x,1.); }`,
      { tC: t(), tB: t(), tM: t(), tD: t(), uR: { value: new T.Vector2() }, uNF: { value: new T.Vector2(.25, 9000) }, uHero: { value: new T.Vector2(.5, .5) }, uHs: { value: 1 }, uFp: { value: 0 }, uRet: { value: 0 }, uWx: { value: 0 }, uUp: { value: 0 }, uPix: U.uPix, uS: { value: new T.Vector3() }, uSC: { value: new T.Color() }, uA: U.uA, uB: U.uB, uC: U.uC, uTint: U.uA, uT: { value: 0 }, uT12: U.uT12, uSat: { value: 1.16 }, uBl: { value: .30 }, uExp: { value: 1 }, uFlash: { value: 0 }, uSpeed: { value: 0 }, uNight: U.uNight, uToon: U.uToon, uDot: U.uDot, uStyle: U.uStyle, uKick: { value: 0 }, uImpact: { value: 0 }, uGlitch: { value: 0 }, uSmash: { value: 0 }, uBoost: { value: 0 }, uLens: { value: 0 }, tV: t(), uWn: { value: 0 }, uWv: { value: [0, 1, 2].map(() => new T.Vector4()) }, uWc: { value: new T.Vector4(.5, .5, 0, 0) }, uWd: { value: new T.Vector2(0, 1) } }); this.wv = [0, 1, 2].map(() => ({ t: 9, k: 0, s: 0 })); this.wt = 9;
    if (LITE) { const f = this.fin, a = 'tC,tB,tM,tD;'; if (!f.fragmentShader.includes(a)) console.warn('finish: not found'); f.fragmentShader = f.fragmentShader.replace(a, 'tC,tB,tD;').replace(/\btM\b/g, 'tC'); }          // there the finished world and the picture to be finished are the same: one place to look, not two
    if (LITE) { for (const k of ['uInv', 'uPrev', 'uK', 'tA', 'uAR', 'uAC']) this.fin.uniforms[k] = this.blur.uniforms[k]; this.fin.uniforms.uAo = this.blur.uniforms.uA; }
    this.finV = 'varying vec2 v; varying float fV; uniform sampler2D tV; void main(){ v=uv; fV=texture2D(tV,vec2(.5)).r; gl_Position=vec4(position.xy,0.,1.); }'; this.fin.vertexShader = this.finV; this.plain = this.fin.clone(); this.plain.uniforms = this.fin.uniforms; this.plain.defines = { ...this.fin.defines, PLAIN: 1 };
  }
  // which of the two finishes this picture: the one for every day, or the one that can do everything
  get end() { const u = this.fin.uniforms; return u.uToon.value > 0 || u.uRet.value > .01 || u.uPix.value > 0 || u.uGlitch.value > .01 || u.uImpact.value > 0 ? this.fin : this.plain; }
  // a wave of air, k: how strong. pulse: the smaller ones that follow while nitro burns
  warp(k = 1) { if (this.wt < .22) return; this.wt = 0; const w = this.wv.reduce((a, b) => b.t > a.t ? b : a); w.t = 0; w.k = k; w.s = Math.random() * 6; }
  pulse(k) { if (this.wt > .40) this.warp(k); }
  // where the rider is in the picture, and which way he goes as the camera sees it
  air(dt, x, y, dx, dy, dz) {
    this.wt += dt; const u = this.fin.uniforms, l = Math.hypot(dx, dy) || 1; let n = 0; u.uWc.value.set(x, y, 1 / Math.max(.42, Math.abs(dz)) - 1, 0); u.uWd.value.set(dx / l, dy / l);
    this.wv.forEach((w, i) => { w.t += dt; const on = w.t < .95, wide = .13 + .36 * w.t, a = on ? .34 * wide * w.k * Math.min(1, w.t * 22) * Math.exp(-w.t * 1.5) * (1 - w.t / .95) : 0;       /* never stronger than about a third of its thickness: beyond that the picture would fold over and tear */ if (on) n = 1; u.uWv.value[i].set(.04 + 1.55 * (1 - Math.exp(-w.t * 2.5)), a, wide, w.s); }); u.uWn.value = n;
  }
  // where the sun is in the picture, how strong, how large its disc, how bright it is there (0: do not ask), and the time since the last picture
  sun(x, y, k, r, lum, dt) { this.fin.uniforms.uS.value.set(x, y, k); const u = this.see.uniforms; u.uP.value.set(x, y, r, lum); u.uE.value = this.first ? 1 : 1 - Math.exp(-dt * 9); }
  // w, h: how large the world is drawn. W, H: the screen, where that is larger
  size(w, h, W = w, H = h) {
    if (W > w && !this.pix.on) this.sharp.size(w, h, W, H); else this.sharp.free(); this.fin.uniforms.uUp.value = this.sharp.low ? 1 : 0;        // sharpening makes the lines of the old screen stronger, so they start out fainter
    this.first = true; if (this.shadeOn) this.shade.size(w, h); else this.shade.free(); this.small?.dispose(); this.small = null;
    [this.main, this.b0, ...(this.chain || []), ...(this.ups || [])].forEach(x => x && x.dispose()); const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
    this.main = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.ms ?? (LITE ? 0 : 4) }); this.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); this.b0 = this.one ? null : new T.WebGLRenderTarget(w, h, o); this.w = w; this.h = h; this.chain = []; this.ups = [];
    for (let i = 0; i < this.N; i++) { const q = i + (LITE ? 2 : 1), a = Math.max(2, w >> q), b = Math.max(2, h >> q); this.chain.push(new T.WebGLRenderTarget(a, b, o)); this.ups.push(new T.WebGLRenderTarget(a, b, o)); }
  }
  // what was in the target before is thrown away first (wipe): otherwise a phone's chip fetches all of it from memory, only for it to be painted over
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); if (this.wipe) { this.r.state.buffers.color.setMask(true); this.r.clear(true, false, false); } this.r.render(this.sc, this.cam); }
  // shift: how far the render origin moved since the last frame
  render(cam, shift, blurK) {
    if (this.bits.on > 0) blurK *= Math.max(0, 1 - 3 * this.bits.on);        // a picture made of dots has no motion blur
    const B = this.blur.uniforms, vp = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (this.first || shift.lengthSq() > 128 * 128) { this.prev.copy(vp); this.first = false; }
    else if (shift.lengthSq()) this.prev.multiply(new T.Matrix4().makeTranslation(shift.x, shift.y, shift.z)); B.uInv.value.copy(vp).invert(); B.uPrev.value.copy(this.prev); this.prev.copy(vp); B.tC.value = this.main.texture; B.tD.value = this.main.depthTexture; B.uR.value.set(this.w, this.h); B.uK.value = blurK; const dark = this.shadeOn && this.shade.a && this.shade.on, still = !(this.blurOn && blurK > .001), useBlur = (!still || dark) && !this.one, one = useBlur ? this.b0 : this.main; if (still) B.uK.value = 0; B.uA.value = dark ? 1 : 0; if (dark) { B.tA.value = this.shade.run((m, t) => this.pass(m, t), cam, this.main.depthTexture); B.uAR.value.set(this.shade.w, this.shade.h); } if (useBlur) this.pass(this.blur, this.b0);
    let src = one; this.chain.forEach((t, i) => { const d = this.down.uniforms; d.tC.value = src.texture; d.uP.value.set(1 / src.width, 1 / src.height); d.uF.value = i ? 0 : 1; this.pass(this.down, t); src = t; });
    for (let i = this.N - 2; i >= 0; i--) { const u = this.up.uniforms; u.tC.value = src.texture; u.tB.value = this.chain[i].texture; u.uP.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.ups[i]); src = this.ups[i]; }
    { const u = this.see.uniforms; u.tM.value = this.main.texture; u.tD.value = this.main.depthTexture; u.tO.value = this.eye[0].texture; u.uR.value.set(this.w, this.h); this.pass(this.see, this.eye[1]); this.eye.reverse(); }
    const F = this.fin.uniforms; F.tV.value = this.eye[0].texture; F.tC.value = one.texture; F.tB.value = src.texture; F.tM.value = this.main.texture; F.tD.value = this.main.depthTexture; F.uR.value.set(this.w, this.h); if (!this.pix.on) { if (this.bits.on < FADE) { if (!this.sharp.low) this.pass(this.end, null); else { this.pass(this.end, this.sharp.low); this.sharp.run((m, t) => this.pass(m, t)); } } if (this.bits.on > 0) { const p = F.uPix.value; this.bits.dots.uniforms.uF.value = F.uLens.value; this.bits.run((m, t) => this.pass(m, t), t => { F.uPix.value = 1; this.pass(this.end, t); F.uPix.value = p; }, this.main.depthTexture, F.uNF.value, this.w, this.h, this.r); } else if (this.bits.full) this.bits.free(); return; }
    const k = this.pixK || 2; this.small ||= new T.WebGLRenderTarget(this.w, this.h, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); this.pass(this.end, this.small); const Pu = this.pix.m.uniforms; Pu.tC.value = this.small.texture; const o = k > 2 ? 2 / 3 : .5; Pu.uP.value.set(o / this.w, o / this.h); this.pass(this.pix.m, null);
  }
}
