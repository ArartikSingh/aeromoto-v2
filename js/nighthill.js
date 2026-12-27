import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';
import { DUSK, SUN } from './dusk.js';

const noise=`
uniform sampler2D uNoise;
${DUSK}
float hashN(vec2 v){vec3 u=fract(v.xyx*vec3(.1031,.103,.0973));u+=dot(u,u.yzx+33.33);return fract((u.x+u.y)*u.z);}
float band(float x,float w){float a=max(.0001,fwidth(x));return 1.-smoothstep(w-a,w+a,abs(x));}
`;
const skyFS=noise+`
varying vec3 eye;
// mountains drawn with straight lines: peaks from cell to cell, a glowing net over them
float peak(float n,float s){return .012+.075*pow(hashN(vec2(n,s)),1.6);}
void main(){
 vec3 d=normalize(eye);
 vec3 c=dusk(d)*sunN.w;
 vec2 q=onSun(d);vec4 sun=disc(q);
 float l=length(q),rise=hz*hz*(3.-2.*hz),fy=mix(-.46,0.,rise),dy=d.y-fy,above=smoothstep(-.013,-.010,dy);        // the horizon comes up from below
 // stars, a few of them breathing
 vec2 g=d.xz/(abs(d.y)+.42)*74.,id=floor(g),f=fract(g)-.5;float h=hashN(id);
 f+=(vec2(hashN(id+7.),hashN(id+19.))-.5)*.7;
 c+=vec3(.75,.80,1.)*step(.952,h)*exp(-dot(f,f)*190.)*(.55+.45*sin(clockN*2.*h+h*90.))*smoothstep(.05,.42,d.y)*1.5;
 // long flat clouds, lit from below
 float az=atan(d.x,-d.z);
 float bank=texture2D(uNoise,vec2(az*.42+clockN*.0006,d.y*5.2)).r*.62+texture2D(uNoise,vec2(az*1.3,d.y*17.)).g*.38;
 float cl=smoothstep(.53,.60,bank)*smoothstep(.035,.09,d.y)*(1.-smoothstep(.20,.40,d.y));
 c+=vec3(.62,.075,.13)*sunN.w*exp(-max(0.,l-1.)*1.9)*.42;
 c=mix(c,sun.rgb,sun.a*above);
 vec3 lit=mix(vec3(.040,.006,.072),vec3(.62,.085,.13),smoothstep(.53,.575,bank)*(1.-smoothstep(.575,.63,bank))*exp(-max(0.,l-1.)*.8));
 c=mix(c,lit*sunN.w,cl*.86*hz);
 // the net of mountains left and right of the sun
 float A=az-sunN.x,far=smoothstep(.24,.62,abs(A));
 if(hz>.01&&dy<.13&&dy>-.06){
  for(int k=0;k<2;k++){
   float s=float(k),x=A*(k==0?15.:9.5)+s*4.3,n=floor(x),u=fract(x);
   float top=(mix(peak(n,s),peak(n+1.,s),u))*far*(k==0?1.:.72)-.012;
   if(dy<top){
    float v=(top-dy)*(k==0?88.:70.),e=fwidth(x)*1.1,ey=fwidth(v)*1.1;
    float net=1.-smoothstep(0.,e,min(u,1.-u))+(1.-smoothstep(0.,ey,min(fract(v),1.-fract(v))))*.7+(1.-smoothstep(0.,e*1.6,abs(u-fract(v*.5+.5*mod(n,2.)))))*.5;
    float rim=1.-smoothstep(0.,.0024,top-dy);
    c=(k==0?vec3(.030,.008,.070):vec3(.014,.005,.042))+(k==0?vec3(.62,.07,.62):vec3(.10,.46,.95))*(net*.34*smoothstep(.0,.10,top-dy+.05)+rim*.9);c*=sunN.w;
   }
  }
 }
 if(dy<-.012)c=mix(vec3(.030,.008,.055),vec3(.010,.004,.030),rise);
 gl_FragColor=vec4(c,1.);
}`;

const vert=`
attribute vec3 code;
uniform vec3 uO; uniform float clockN,wave;uniform vec3 trainAxis;
varying vec3 p,r,m;varying float vW;
void main(){
 m=code;p=position;
 // the world is drawn from where you come in, outwards: what stands on the ground grows out of it as the line passes
 float K=floor(code.z+.5),D0=length(position.xz);vW=wave-D0;
 if(K>1.5&&K!=3.&&K!=10.&&K!=21.&&K!=8.&&K!=54.&&K!=53.){float up=clamp((vW-6.)/(46.+D0*.09),0.,1.);up=1.-pow(1.-up,3.)*cos(up*4.2);p.y-=(1.-up)*(K==9.||K==4.?150.:26.);}
 if(K==60.){float t=clockN*(5.2+fract(code.z*7.)*2.)+position.x*3.+position.z;vec3 b=p+uO-cameraPosition,side=normalize(cross(b,vec3(0.,1.,0.))+vec3(1e-6));p+=side*(code.x-.5)*1.7+vec3(0.,code.y*2.5+.11*abs(sin(t)),0.);}
 if(code.z==51.)p+=trainAxis*(mod(clockN*21.+172.,264.)-132.);
 if(code.z==52.){p.y-=mod(clockN*1.75+position.x,5.);p.x+=sin(clockN+position.z);}
 r=p+uO-cameraPosition;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);
}`;
const surfaces=noise+`
varying vec3 p,r,m;varying float vW;
uniform float cityAt,endAt,dayAt;
uniform vec3 exitP,dayS,dayC,dayA;
float opening(vec3 d){vec2 h=(p+d*((exitP.z-p.z)/min(d.z,-.001))).xy-exitP.xy;h.y+=.35;return d.z<-.03?(1.-smoothstep(.86,1.04,length(h*vec2(.1085,.1252))))*smoothstep(-.3,.5,h.y):0.;}
float shineOf(vec3 d){vec2 h=(p+d*((exitP.z-p.z)/min(d.z,-.001))).xy-exitP.xy;h=(h-vec2(0.,3.))*vec2(.150,.052);return d.z<-.03?exp(-2.4*dot(h,h)):0.;}        // the same light on the wet road: a long soft streak
vec3 neon(float id){return neonOf(id);}
float capD(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.))-r;}
vec3 pane(vec2 v,float seed){
 vec2 f=fract(v);float h=hashN(floor(v)+seed);
 float lit=step(.55,h)*step(.19,f.x)*step(f.x,.79)*step(.29,f.y)*step(f.y,.8);
 return (h>.93?vec3(1.55,.14,.72):h>.78?vec3(.12,.95,1.35):vec3(1.35,.66,.24))*(.35+.65*fract(h*17.))*lit;
}
void main(){
 float k=floor(m.z+.5),D=length(r);
 vec2 q=m.xy;
 vec3 n=cross(dFdx(r),dFdy(r));n*=inversesqrt(max(dot(n,n),1.e-15));
 vec2 uv=p.xz+vec2(.31,.69)*p.y;
 vec4 grain=texture2D(uNoise,uv*.053);
 float face=.52+.42*abs(n.y)+.24*n.x;
 vec3 c=vec3(.021,.048,.051)*face*(.52+grain.g);
 if(k==0.){
   float x=abs(q.x),s=q.y;
   float lamp=floor((s+20.)/40.);
   float dz=s-lamp*40.;
   float dx=q.x-(mod(lamp,2.)*2.-1.)*5.;
   float pool=exp(-.026*(dx*dx+.52*dz*dz));
   vec4 streak=texture2D(uNoise,q*vec2(.63,.048));
   float gleam=exp(-abs(dx+(streak.g-.5)*.91)*2.66-abs(dz+6.)*.106);
   float tunnel=smoothstep(endAt-9.,endAt+4.,s);
   vec3 light=mix(mix(vec3(.10,.62,1.05),vec3(1.35,.13,.62),step(1.5,mod(lamp,4.))),vec3(1.,.265,.058),tunnel);
   if(tunnel>.0)pool+=tunnel*(.47+.36*cos(s*.3927));
   float puddle=smoothstep(.25,.7,grain.g+.29*(grain.b-.5));
   c=mix(vec3(.013,.008,.026),vec3(.004,.012,.017),tunnel)*(.62+.61*grain.r)+light*(.12*pool+.80*gleam*puddle);
   // the evening sky lies in the wet road, and the sun runs down it towards you
   if(tunnel<1.){vec3 v=normalize(r),w=normalize(n+vec3((grain.g-.5)*.05,0.,(streak.b-.5)*.03)),d=reflect(v,w);d.y=abs(d.y);float fr=.05+.95*pow(1.-max(0.,-v.y),4.);c+=glossy(d,.6)*fr*(.20+.80*puddle)*(1.-tunnel)*.62;}
   c+=vec3(.96,.34,.071)*smoothstep(1207.,1214.,s)*(1.-smoothstep(1297.,1306.,s))*(.14+.07*cos(s*.785))*(.6+puddle);
   c+=mix(vec3(1.25,.62,.10)*step(.32,fract(s*.125)),vec3(.55,.32,.046),tunnel)*band(x,.10)*(.65+pool)+vec3(.48,.61,.57)*band(x-7.95,.092)*(.46+pool)*tunnel;
   {vec3 tube=neonOf(q.x<0.?1.:0.)*(1.-tunnel);float e=abs(x-8.13);float run=.62+.85*smoothstep(.06,.0,abs(fract(s/14.)-.5)-.17);c+=tube*(1.05*run*(1.-smoothstep(.10,.17,e))+.34*run*exp(-e*1.7)*(.35+.65*puddle))+vec3(.8)*run*(1.-tunnel)*(1.-smoothstep(.03,.06,e));}
   c+=vec3(.32,.183,.081)*exp(-1.33*abs(q.x+6.2+streak.b*.84)-.008*(s-6.)*(s-6.))*puddle;
   c+=vec3(.026,.107,.119)*exp(-.019*abs(s-16.)-2.1*abs(q.x-3.46+streak.b))*streak.g;
   c+=vec3(.93,.18,.09)*step(8.19,x)*(.31+.53*step(.5,fract(s*.27)))*tunnel;
   if(s>222.&&s<cityAt){
     float offset=mod(s,40.)-20.;
     float side=mod(floor(s/40.),2.)<1.?1.:-1.;
     float nearLamp=q.x-side*7.46;
     c+=mix(vec3(.05,.50,.85),vec3(1.10,.14,.52),step(0.,side))*
        (.19*exp(-.078*nearLamp*nearLamp-.032*offset*offset)+
         .41*puddle*exp(-2.9*abs(nearLamp+streak.b-.5)-.14*abs(offset+4.)));
   }
   if(s>cityAt-54.&&s<endAt){
     float lane=sign(q.x);
     float wobble=(streak.g-.5)*1.24+.17*sin(s*7.);
     for(int j=0;j<3;j++){
       float t=floor(s/16.)+float(j);
       float id=t+lane*2.;
       float dx=x-(2.7+4.*hashN(vec2(id,3.)))+wobble;
       c+=neon(id)*exp(-abs(dx)*1.83-abs(s-t*16.+8.)*.071)*(.11+.73*puddle)*(.32+.68*streak.b);
     }
     c+=vec3(.55,.68,.74)*step(.4,fract(s*.98))*step(mod(s-cityAt,128.),5.7)*step(x,7.4)*(.42+.37*pool);
     c+=vec3(.49,.57,.62)*band(x-4.,.083)*step(.51,fract(s*.104));
   }
 }else if(k==1.){
   vec2 g=p.xz/22.,w=fwidth(g)*1.15,e=min(fract(g),1.-fract(g));vec2 ln=(1.-smoothstep(w*.35,w,e))*clamp(.09/max(w,vec2(.001)),0.,1.);
   c=vec3(.011,.005,.030)*(.7+.6*grain.r)+vec3(1.05,.09,.78)*max(ln.x,ln.y)*.62*exp(-D*.00055);
   vec3 v=normalize(r);c+=dusk(reflect(v,n))*.05*pow(1.-abs(dot(v,n)),2.);
 }else if(k==2.){
   vec2 g=q*vec2(.92,1.44);g.x+=.5*mod(floor(g.y),2.);
   c+=vec3(.014,.061,.022)*smoothstep(.44,.79,grain.g)*max(0.,1.-q.y*.33);c*=.45+.45*step(.042,min(fract(g.x),fract(g.y)));
 }else if(k==3.){
   c=vec3(.045,.083,.091)*(.65+grain.r)+vec3(.19,.38,.39)*band(q.y-.87,.045);
 }else if(k==4.){
   c=vec3(.030,.011,.060)*face*(.6+.7*grain.g)+pane(q*vec2(.48,.32),floor(p.y*.01))*.85*(.28+.72*step(.21,fract(q.y*4.3)));
 }else if(k==5.){
   vec4 leaf=texture2D(uNoise,q*2.8+p.z*.001);
   vec4 bunch=texture2D(uNoise,q*.93+p.x*.024);
   float edge=length((q-vec2(.5,.52))*vec2(2.14,2.08));
   if(edge>.45+.37*leaf.b+.46*bunch.g+.19*(leaf.r-.5))discard;
   c=mix(vec3(.006,.002,.016),vec3(.085,.016,.105),bunch.r*bunch.g*leaf.b+.16*q.y);
 }else if(k==6.){
   c=vec3(.58,1.77,1.58);
 }else if(k==7.){
   c=vec3(.82,.21,.041)*(.48+.52*step(.92,fract(q.y*.32)));
 }else if(k==8.){
   c=vec3(.045,.068,.066)*(.48+grain.r)*(.51+.34*step(.042,min(fract(q.x),fract(q.y))));
   c+=vec3(.31,.121,.022)*exp(-abs(fract(q.y*.0625)-.5)*7.);
 }else if(k==9.){
   float id=floor((m.z-9.)*60.+30.),H=clamp((p.y+236.)/150.,0.,1.),lw=max(.20,D*.00085);
   c=mix(vec3(.050,.007,.070),vec3(.006,.003,.024),pow(H,.5))*(.72+.5*abs(n.x));
   c+=pane(q*vec2(.38,.31),id)*.50*(1.-.45*smoothstep(700.,3000.,D));
   vec3 tube=neonOf(id);
   c+=tube*(1.-smoothstep(lw*.45,lw,q.x))*(.80-.50*smoothstep(400.,2600.,D));
   if(mod(id,5.)<1.)c+=neonOf(id+2.)*band(fract(q.y*.052)-.5,.045)*.42;
 }else if(k==10.){
   vec2 pos=p.xz+vec2(16.46,5.47);
   vec2 t=vec2(dot(pos,vec2(.807,-.591)),dot(pos,vec2(.591,.807)));
   vec2 tile=fract(t*1.56);
   vec4 wet=texture2D(uNoise,t*vec2(.32,.125));
   float spill=exp(-.58*abs(t.y)-.72*max(0.,abs(t.x)-4.9));
   float reflection=exp(-.62*abs(t.x+.22*t.y+(wet.g-.5)*.53))*exp(-.25*abs(t.y-2.8));
   float shopLight=spill*(.23+.55*wet.g)+reflection*(.25+.51*wet.r);
   c=vec3(.006,.023,.026)*(.51+wet.g)+vec3(.79,.44,.139)*shopLight;
   c+=mix(vec3(.026,.39,.36),vec3(.94,.42,.12),step(.44,fract(t.x*.38)))*exp(-abs(t.y-2.1)*.55)*wet.r*wet.g*step(abs(t.x),6.);
   c+=vec3(.022,.145,.119)*spill*wet.b;
   c*=.49+.51*smoothstep(.0,.077,min(tile.x,tile.y));
   c*=1.-.55*exp(-abs(t.y-.75)*1.93)*smoothstep(.63,2.,abs(t.x));
 }else if(k==11.){
   c=vec3(.78,1.11,.94);
   if(q.y>.67&&q.y<.82)c=vec3(1.68,.44,.047);
   if(q.y>.17&&q.y<.6)c=vec3(.006,.59,.49);
   if(q.y<.11)c=vec3(.011,.149,.139);
 }else if(k==12.||k==13.){
   vec2 uv2=q*(k==12.?vec2(19.,4.):vec2(7.,4.));
   vec2 f=fract(uv2);float t=hashN(floor(uv2)+floor(p.z));f.y+=.28*t;
   vec3 product=mix(vec3(1.16,.272,.087),vec3(.029,.382,.584),t);
   if(t>.74)product=vec3(.89,.72,.164);
   c=mix(vec3(.79,.97,.76),product,step(.1,f.x)*step(f.x,.9)*step(.105,f.y)*step(f.y,.83));
   c+=vec3(.43,.44,.31)*step(.76,q.y)+vec3(.4,.48,.51)*step(.9,f.y);
   c*=k==12.?.81:.37; c*=.65+.35*smoothstep(.04,.28,f.x);
 }else if(k==14.)c=vec3(.005,.067,.074);
 else if(k==15.)c=vec3(1.37,1.28,.86);
 else if(k==16.)c=vec3(.235,.024,.019);
 else if(k==17.)c=vec3(.136,.206,.196)*face;
 else if(k==18.)c=mix(vec3(.54,.009,.006),vec3(.83,.81,.58),step(.52,fract(q.x*3.-abs(q.y-.5))));
 else if(k==19.)c=vec3(.006,.011,.014);
 else if(k==20.){float fan=length((q-.5)*vec2(1.,1.17));
   c=mix(vec3(.046,.069,.072),vec3(.003,.009,.01)+.023*step(.63,fract(q.y*16.)),1.-smoothstep(.38,.41,fan));}
 else if(k==21.){
   float bay=length((p.xz-vec2(1510.,-3440.))/vec2(1670.,1100.));
   vec3 v=normalize(r);vec4 wv=texture2D(uNoise,p.xz*vec2(.0022,.0085)+clockN*.0016);
   vec3 sea=glossy(normalize(vec3(v.x+(wv.r-.5)*.10,abs(v.y)+.012+wv.g*.05,v.z)),.2)*.62;
   vec2 g=p.xz/vec2(158.,172.),w=fwidth(g)*1.1,e=min(fract(g),1.-fract(g));vec2 ln=(1.-smoothstep(w*.35,w,e))*clamp(.05/max(w,vec2(.001)),0.,1.);
   vec3 town=vec3(.020,.006,.042)*(.6+grain.g)+(vec3(1.2,.12,.80)*ln.x+vec3(.10,.55,1.25)*ln.y)*.20;
   c=mix(sea,town,smoothstep(.99,1.02,bay));
 }
 else if(k==22.)c=vec3(.32,.49,.51)*(.46+.54*q.y);
 else if(k==29.)c=vec3(.022,.010,.050)*(.53+.66*grain.r+.27*step(.26,fract(p.y*5.5)))+neonOf(floor(p.x*.013)+floor(p.z*.017))*.85*(1.-smoothstep(.02,.045,q.y))*step(D,900.);
 else if(k==30.)c=vec3(.043,.081,.077)*(.35+.65*step(.29,fract(q.x*28.)));
 else if(k==23.)c=vec3(.008,.028,.033)*(.38+grain.r)+vec3(.021,.038,.034)*grain.g;
 else if(k==24.)c=vec3(.038,.066,.069)*face;
 else if(k==25.)c=vec3(.067,.034,.014)*face;
 else if(k==26.)c=vec3(.75,.58,.31)*(.56+grain.r);
 else if(k==27.){
   c=mix(vec3(.72,.114,.025),vec3(.94,.79,.44),step(.47,q.y));
   c*=.35+.65*step(.14,fract(q.y*8.+.1))*step(.09,fract(q.x*3.));
 }
 else if(k==28.)c=vec3(.048,.132,.027)*(.36+.84*face);
 else if(k>=31.&&k<=36.){
   vec2 cell=abs(n.y)<.5&&abs(dFdx(q.x))+abs(dFdy(q.x))<.45?vec2(q.x,q.y*5.):q;
   if(length(dFdy(q))>4.*length(dFdx(q)))cell=vec2(q.y,7.*q.x);
   vec2 f=fract(cell);
   float id=hashN(vec2(k,floor(cell.y)));
   float ink=band(f.x-.4-id*.2,.038)*step(.06,f.y)+band(f.y-.49,.038)+band(f.y-.81,.036)*step(id*.6,f.x);
   if(id>.51)ink+=band(f.x-.21-.58*f.y,.041)*step(f.y,.62);
   if(id<.24)ink=band(length(f-.5)-.32,.049);
   ink+=band(f.x-.22,.041)*step(id,f.y)+band(f.x-.79,.043)*step(f.y,.35+.57*id);
   float frame=step(.44,abs(q.x-.5))+step(.486,abs(q.y-.5));
   c=neon(k-31.)*(.035+.66*min(1.,ink+frame))+.16*min(1.,ink);
 }else if(k==37.||k==51.){
   vec2 f=fract(q*vec2(.53,.34));
   c=mix(vec3(.035,.073,.123),vec3(1.32,.72,.29),step(.095,f.x)*step(.26,f.y)*step(f.y,.89));
   c+=vec3(.87,.034,.044)*step(.89,f.y);
   c*=.47+.53*hashN(floor(q*vec2(.53,.34)));
   if(k==37.)c*=.38+.62*step(.24,fract(q.y*2.1));
 }else if(k==38.||k==39.){
   // Each card is a single bough. Punch holes at twig and leaf scales.
   vec2 leafUV=q+vec2(p.z,p.x)*.037;
   vec3 tuft=texture2D(uNoise,leafUV*.31,-1.6).rgb;
   vec3 leaf=texture2D(uNoise,leafUV*1.48,-2.1).rgb;
   vec2 f=q*2.-1.;
   float edge=length(f*vec2(1.,1.12));
   if(k==38.)edge+=.19*abs(f.x)+.22*sin(8.*f.x+tuft.r*3.)*f.y;
   float lobes=.093*sin(19.*f.x+tuft.g*7.)+.081*cos(21.*f.y+tuft.b*5.);
   float coverage=.084+.79*tuft.r+.67*leaf.b+.24*leaf.g-edge+lobes;
   if(coverage<.18||leaf.r+.53*tuft.g<.506)discard;
   float bloom=(.21+.79*leaf.b)*(.18+.82*tuft.g);
   float below=pow(1.-q.y,2.)+.25*edge;
   vec3 lampTint=mix(vec3(.43,.83,1.),vec3(1.,.68,.36),grain.r);
   c=k==38.?vec3(.045,.014,.075):vec3(.80,.10,.32);
   c*=bloom*(.62+below*1.36);
   c+=lampTint*bloom*below*(k==38.?.075:.58);
 }else if(k==40.){
   vec2 v=fract(q*vec2(9.,3.));
   c=mix(vec3(.012,.019,.035),neon(floor(q.x*9.+clockN*.62))*.7,step(.1,v.x)*step(.11,v.y));
 }else if(k==41.)c=vec3(.98,.034,.012);
 else if(k==42.)c=vec3(.035,1.4,.59);
 else if(k==43.)c=vec3(.27,.012,.014)*face;
 else if(k==44.)c=vec3(.96,.44,.185)*face;
 else if(k==52.)c=vec3(1.16,.41,.57);
 else if(k==60.){
   // people as flat cut-outs, like the sprites of the time: big hair, wide shoulders, arms in the air, the sun along their edge
   float id=fract((m.z-60.)*13.7),i2=fract(id*7.13),i3=fract(id*31.7),t=clockN*(5.2+fract(m.z*7.)*2.)+id*40.,D2=0.;vec2 g=(q-vec2(.5,.02))*vec2(1.7,2.5);
   float up=step(.30,i2),sw=sin(t*.5)*.10;g.x-=sw*smoothstep(.6,1.9,g.y)*.6;
   float legs=min(capD(g,vec2(-.07,.86),vec2(-.15,.05),.070),capD(g,vec2(.07,.86),vec2(.15,.05),.070)),body=min(capD(g,vec2(0.,.94),vec2(0.,1.28),.135),capD(g,vec2(-.15,1.35),vec2(.15,1.35),.085));
   vec2 hl=mix(vec2(-.30,1.02),vec2(-.34+.10*sin(t),2.02),up),hr=mix(vec2(.33,1.55),vec2(.33+.10*sin(t+1.1),2.02+.05*cos(t)),step(.18,i3)),el=mix(vec2(-.31,1.18),vec2(-.40,1.62),up),er=vec2(.40,mix(1.22,1.62,step(.18,i3)));
   float arms=min(min(capD(g,vec2(-.20,1.38),el,.055),capD(g,el,hl,.046)),min(capD(g,vec2(.20,1.38),er,.055),capD(g,er,hr,.046)));
   float head=length((g-vec2(0.,1.64))*vec2(1.10,.92))-.105,hair=i2<.55?length((g-vec2(0.,1.70))*vec2(1.,1.05))-.165:i2<.8?min(length(g-vec2(0.,1.72))-.115,capD(g,vec2(-.10,1.68),vec2(-.13,1.40),.05)):length((g-vec2(0.,1.735))*vec2(.85,1.5))-.115;
   vec2 st=hr+vec2(.05*sin(t+1.1),.34);float stick=step(.45,i3)*(1.-step(1.,capD(g,hr,st,.026)*1e3+1.));float glowS=step(.45,i3)*exp(-max(0.,capD(g,hr,st,.02))*26.);
   D2=min(min(legs,body),min(arms,min(head,hair)));if(D2>0.&&stick<.5)discard;
   vec3 coat=i3<.25?vec3(.62,.60,.72):i3<.5?neonOf(floor(id*6.))*.30:i3<.75?vec3(.10,.06,.24):vec3(.50,.08,.12);
   c=legs<=D2+.001?vec3(.030,.034,.105):coat*(.55+.45*smoothstep(.9,1.4,g.y));if(arms<=D2+.001)c=coat*.8;if(i3<.5&&body<0.)c=mix(c,vec3(.75,.65,.30),step(.86,sin(g.y*30.))*.5);
   if(min(length(g-hl),length(g-hr))<.062)c=vec3(.55,.26,.17);if(head<0.)c=vec3(.60,.28,.18);if(hair<0.&&(head>0.||g.y>1.70))c=i3<.6?vec3(.035,.018,.050):vec3(.42,.16,.05);
   if(head<0.&&g.y<1.70&&i2>.5&&abs(g.y-1.655)<.022)c=vec3(.01,.01,.03)+vec3(.9,.2,.6)*step(.045,abs(g.x));
   c*=.95;c+=vec3(1.45,.26,.46)*smoothstep(-.026,-.004,D2)*(.18+.55*step(0.,dFdx(D2)))*sunN.w;c+=neonOf(floor(id*9.))*glowS*(stick>.5?1.5:.5);
 }else if(k==61.)c=vec3(.040,.014,.055)*(.5+.5*step(.3,fract(q.y*9.)))+vec3(1.1,.12,.55)*.30*exp(-q.y*1.6);
 else if(k==62.){float e=abs(q.y-.5)*2.,cut=.30+.70*abs(fract(q.x*11.-e*1.1)-.5)*2.;if(e>cut*(1.05-.85*q.x*q.x*q.x))discard;c=vec3(.010,.005,.024)+vec3(.95,.10,.36)*.055*sunN.w*(1.-e)*q.x+vec3(.02,.30,.36)*.10*(1.-q.x);}
 else if(k==63.||k==64.){
   float id=floor((m.z-k)*20.+.5);vec3 N=n*(dot(n,r)>0.?-1.:1.),v=normalize(r),d=reflect(v,N);float fr=pow(1.-abs(dot(v,N)),3.);
   vec3 paint=k==64.?vec3(.004,.004,.012):id<1.?vec3(.40,.025,.05):id<2.?vec3(.50,.50,.58):id<3.?vec3(.55,.33,.03):id<4.?vec3(.02,.20,.27):vec3(.022,.014,.045);
   c=paint*(.26+.50*max(0.,N.y)+.20*abs(N.x))+(d.y>0.?glossy(d,.1):vec3(.02,.008,.05)+vec3(1.4,.16,.75)*exp(d.y*14.)*.3)*(k==64.?.34+.5*fr:.13+.6*fr);
   if(k==63.&&abs(N.y)<.5)c=mix(c,vec3(.01,.008,.02),step(q.y,.17)+band(q.y-.62,.03)*.6);
 }else if(k==65.)c=vec3(2.3,.05,.09)*(.35+.65*step(.32,fract(q.y*3.)))*step(.04,fract(q.x*2.))+.1;
 else if(k==66.){vec2 g=q-.5;float l=length(g)*2.,a=atan(g.y,g.x);if(l>1.)discard;c=l>.68?vec3(.010,.008,.016):l>.60?vec3(.40,.38,.48):mix(vec3(.014,.010,.026),vec3(.30,.28,.38),step(.45,fract(a*.7958)))*step(.13,l)+vec3(.25)*step(l,.13);}
 else if(k==67.){
   // pictures bent out of glass tubes
   float id=floor((m.z-67.)*20.+.5);vec2 g=(q-.5)*vec2(2.9,2.);float w=.030,f=0.;c=vec3(.012,.006,.026);
   if(id<1.){vec2 a=g*1.18;float l=length(a),t=.2-a.y,b=step(clamp(t*.62,0.,.75),fract(t*4.6-clockN*.05));c+=mix(vec3(2.,.12,.66),vec3(2.1,1.35,.30),smoothstep(-.5,.8,a.y))*step(l,.92)*mix(1.,b,step(0.,t))*.78;c+=vec3(.04,1.3,1.9)*band(l-1.05,w);}
   else if(id<2.){for(int i=0;i<3;i++){float z=.92-.24*float(i);vec2 a=g/z+vec2(0.,.12);float t=max(abs(a.x)*.866+a.y*.5,-a.y)-.46;c+=neonOf(float(i)+.1)*band(t*z,w)*(.45+.55*step(fract(clockN*.7-float(i)*.33),.55));}}
   else if(id<3.){vec2 a=abs(g);float o=max(a.x-1.02,a.y-.62),n1=length(vec2(a.x-.44,g.y-.05));c+=vec3(.04,1.3,1.9)*band(o,w)+vec3(2.,.12,.66)*band(max(a.x-.78,abs(g.y-.05)-.27),w)+vec3(2.1,1.35,.30)*(band(n1-.15,w)+step(n1,.13)*step(.5,fract(atan(g.y-.05,a.x-.44)*.955+clockN*.8))*.5)+vec3(2.,.12,.66)*band(max(a.x-.55,abs(g.y+.50)-.10),w*.8);}
   else {vec2 a=g;float t=abs(a.x+a.y*.32-.10*sign(a.y))-(.34-.30*abs(a.y));float z=max(t,abs(a.y)-.86);c+=vec3(2.1,1.35,.30)*band(z,w*1.2)+vec3(2.,.5,.1)*.18*step(z,0.);float l=length(g*vec2(.86,1.));c+=vec3(.80,.10,1.95)*band(l-.97,w)*step(.35,fract(atan(g.y,g.x)*1.59+clockN*.4));}
   c+=vec3(.35,.05,.32)*exp(-length(g)*1.4)*.22;
 }else if(k==68.){float e=abs(q.y-.5)*2.;c=neonOf(floor((m.z-68.)*20.+.5))*(1.15-.5*e)+vec3(1.2)*(1.-smoothstep(.15,.55,e));}
 if(k>=31.&&k<=36.)c*=1.-.82*smoothstep(290.,1160.,D);
 // Daylight that has come in through the far end: sky light all along, and the sun itself where it reaches.
 float toDay=dayAt-q.y;
 if((k==0.||k==8.||k==54.)&&toDay<240.){
   vec3 N=n*(dot(n,r)>0.?-1.:1.);
   float al=k==0.?.07+.12*grain.r:(.13+.13*grain.r)*(.72+.28*step(.042,min(fract(q.x),fract(q.y))));
   c+=al*dayA*(1.5*exp(-toDay*.052)+.62*exp(-toDay*.016)+.05);
   c+=al*dayC*1.5*opening(dayS)*max(dot(N,dayS),0.);
   if(k==0.){
     float streakD=texture2D(uNoise,q*vec2(.63,.048)).g;
     vec3 v=normalize(r),d=normalize(reflect(v,N)+vec3((grain.g-.5)*.035,(streakD-.5)*.03,0.));
     float dim=1.-smoothstep(.0,.42,abs(d.x));float fres=.05+.95*pow(1.-max(0.,-v.y),5.);
     c+=dayA*2.6*fres*dim*shineOf(d)*(.35+.65*grain.b)*(1.-smoothstep(40.,130.,toDay));
   }
 }
 if(k==54.)c=vec3(.075,.062,.05)*(.5+grain.r)*(.6+.4*step(.05,fract(q.y*.5)))+vec3(.12,.05,.012)*(.6+.36*cos(q.y*.3927));
 if(k==53.){float lit=opening(dayS);c=mix(vec3(.012,.045,.008),vec3(.20,.52,.045)*(.5+.5*dayC),q.y*(.45+.4*hashN(floor(p.xy*7.))));}
 // everything solid stands in the same violet dusk, with the low sun on the sides that face it
 bool lamp=k==0.||k==1.||k==4.||k==6.||k==7.||k==8.||k==9.||k==12.||k==13.||k==15.||k==18.||k==21.||k==27.||k==29.||(k>=31.&&k<=42.)||k>=51.;
 if(!lamp){float L=dot(c,vec3(.34,.42,.34));c=mix(c,L*vec3(1.02,.52,1.62),.78);}
 if(!lamp||k==4.||k==9.||k==29.||k==5.||k==38.){vec3 N=n*(dot(n,r)>0.?-1.:1.);c+=vec3(1.05,.17,.25)*sunN.w*max(0.,dot(N,vec3(sin(sunN.x),.12,-cos(sunN.x))))*(k==9.?.075:.050)*(.6+.8*grain.r);}
 float inside=(k==8.||k==54.||k==53.||k==0.&&q.y>endAt)?.12:1.;
 float fog=(1.-exp(-D*.00040))*inside;
 c=mix(c,hazeOf(r),fog*(k==9.?.74:.90));
 if(vW<1500.){
   float D1=length(p.xz),reach=70.+D1*.30;
   if(vW<0.){
     if(k!=0.&&k!=1.&&k!=21.&&k!=10.||vW<-reach*3.4)discard;
     vec2 g=p.xz/(k==21.?160.:22.),w=fwidth(g)*1.2,e=min(fract(g),1.-fract(g));vec2 ln=(1.-smoothstep(w*.3,w,e))*(1.-.90*smoothstep(.10,.42,w));
     c=vec3(.008,.003,.024)+vec3(.05,.85,1.35)*max(ln.x,ln.y)*exp(vW/reach);if(k==0.)c+=neonOf(q.x<0.?1.:0.)*(1.-smoothstep(.10,.2,abs(abs(q.x)-8.13)))*exp(vW/reach);
   }
   c+=vec3(.45,1.25,1.9)*(exp(-abs(vW)/(1.6+D1*.010))*1.3+exp(-max(0.,vW)/(12.+D1*.10))*.22*step(0.,vW));
 }
 gl_FragColor=vec4(c,.75);
}`;

// Faces are batched by pass, with the surface and its local coordinates
// carried per vertex. The same road frame locates lines, walls and props.
function batch(){
 const pos=[],code=[],indices=[];
 function face(k,a,b,c,d,w=1,h=1,x=0,y=0){
   const i=pos.length/3;pos.push(...a,...b,...c,...d);
   code.push(x,y,k,x+w,y,k,x+w,y+h,k,x,y+h,k);
   indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 function box(k,x,y,z,w,h,d,angle=0,roof=true){
   const co=Math.cos(angle),si=Math.sin(angle);
   const p=(a,b,e)=>[x+co*a+si*e,y+b,z-si*a+co*e];
   const a=p(-w/2,0,d/2),b=p(w/2,0,d/2),c=p(w/2,0,-d/2),e=p(-w/2,0,-d/2);
   const top=q=>[q[0],q[1]+h,q[2]];
   const tower=k===9,kk=tower?9+((Math.abs(Math.sin(x*12.9+z*78.2)*43758.5)%1)-.5)*.9:k;
   for(const [l,r,s] of [[a,b,w],[b,c,d],[c,e,w],[e,a,d]]){face(kk,l,r,top(r),top(l),k===4||tower?s:1,k===4||tower?h:1);
     if(tower&&h>24){const t=.35+h*.009,id=Math.floor((kk-9)*60+30)%6,low=q=>[q[0],q[1]+h-t,q[2]];face(68+id/20,low(l),low(r),top(r),top(l));}}
   if(roof)face(k===4||k===9?19:k,top(a),top(b),top(c),top(e));
 }
 function beam(k,a,b,w){
   const length=Math.hypot(b[0]-a[0],b[2]-a[2])||1;
   const dx=-(b[2]-a[2])/length*w*.5,dz=(b[0]-a[0])/length*w*.5;
   const at=(q,t)=>[q[0]+dx*t,q[1],q[2]+dz*t];
   face(k,at(a,-1),at(a,1),at(b,1),at(b,-1));
   face(k,a,b,[b[0],b[1]+w,b[2]],[a[0],a[1]+w,a[2]]);
 }
 function geo(){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   g.setAttribute('code',new T.Float32BufferAttribute(code,3));g.setIndex(indices);return g;
 }
 return {face,box,beam,geo,code};
}

function shop(B,flower,glass){
 const {box,face,beam}=B;
 const yaw=.632,c=Math.cos(yaw),s=Math.sin(yaw);
 const pt=(x,y,z)=>[-14.16+c*x+s*z,.87+y,-5.47-s*x+c*z];
 const block=(k,x,y,z,w,h,d)=>box(k,...pt(x,y,z),w,h,d,yaw);
 const panel=(k,x,y,z,w,h)=>face(k,pt(x-w/2,y,z),pt(x+w/2,y,z),pt(x+w/2,y+h,z),pt(x-w/2,y+h,z));
 const deck=[[-30,.85,3.9],[-14,.85,3.9],[-6.87,.85,-4.5],[-6.87,.85,-21],[-30,.85,-21]];
 face(10,deck[0],deck[1],deck[2],deck[4]);
 face(10,deck[4],deck[2],deck[3],deck[3]);
 for(let i=0;i<4;i++){
   const a=deck[i],b=deck[i+1];
   face(2,[a[0],-8,a[2]],[b[0],-8,b[2]],b,a,14,9);
   const line=(t,h)=>[a[0]+(b[0]-a[0])*t,.85+h,a[2]+(b[2]-a[2])*t];
   if(i===2){
     for(let j=0;j<=58;j++)box(19,...line(j/58,0),.054,1.09,.054);
     for(const h of [.18,1.06])beam(17,line(0,h),line(1,h),.062);
   }else for(let j=1;j<7;j++){
     box(19,...line(j/7,0),.17,.74,.17);
     box(17,...line(j/7,.74),.18,.056,.18);
   }
 }
 // A hollow storefront. Front and side glazing look through separate aisles.
 block(17,0,0,-6.52,12,3.48,.19);
 block(17,5.91,0,-3.24,.18,3.45,6.51);
 block(15,0,3.25,-3.24,11.8,.07,6.48);
 block(26,0,0,-3.25,12,.08,6.6);
 for(let i=0;i<3;i++){
   const x=i===0?0:i===1?-3.78:3.54,w=i===0?11.7:3.75,z=i===0?-6.31:-2.79;
   block(26,x,0,z-.26,w,i===0?3.04:1.93,.53);
   panel(12,x,.13,z+.013,w,i===0?2.93:1.8);
   for(let j=0;j<(i===0?6:4);j++)block(15,x,.14+j*.48,z+.04,w,.044,.128);
 }
 for(let j=0;j<3;j++)block(15,-4.6+j*4.6,3.11,-3.15,.28,.092,5.3);
 block(17,-3.63,.02,-1.15,3.84,.91,.76);
 block(14,-3.63,.91,-1.15,4,.094,.89);
 block(19,-2.72,1,-1.16,.51,.42,.15);
 for(const x of [-5.92,-4.08,-2.23,-1.11,0,1.11,2.23,4.08,5.92])
   block(19,x,0,.04,.069,3.34,.126);
 for(const y of [.14,.82,2.88,3.25])block(17,0,y,.065,11.93,.062,.13);
 for(const z of [-.12,-2.18,-4.28,-6.4])block(19,-5.96,0,z,.14,3.34,.09);
 for(const y of [.14,1.,3.19])block(17,-5.96,y,-3.25,.14,.085,6.4);
 glass.face(1,pt(-6,.15,0),pt(6,.15,0),pt(6,3.28,0),pt(-6,3.28,0));
 glass.face(1,pt(-6,.15,-6.5),pt(-6,.15,0),pt(-6,3.28,0),pt(-6,3.28,-6.5));
 for(const x of [-.089,.089])block(19,x,1.01,.153,.047,.61,.047);
 for(const x of [-5.12,-3.26,1.65,5.39])panel(27,x,1.29,.133,.71,.96);
 panel(27,-.82,2.52,.133,3.2,.49);
 // Rolled corners, aluminium edging and the recessed tar roof.
 const corners=[];
 for(const [x,z,start] of [[5.84,-.09,0],[5.84,-6.38,1],[-5.84,-6.38,2],[-5.84,-.09,3]])
   for(let i=0;i<=6;i++){
     const a=(start+i/6)*Math.PI/2;
     corners.push([x+.49*Math.sin(a),z+.49*Math.cos(a)]);
   }
 for(let i=0;i<corners.length;i++){
   const [x,z]=corners[i],[X,Z]=corners[(i+1)%corners.length];
   face(11,pt(x,3.31,z),pt(X,3.31,Z),pt(X,4.45,Z),pt(x,4.45,z));
   for(const y of [3.23,4.45])beam(19,pt(x,y,z),pt(X,y,Z),.082);
 }
 block(23,0,4.39,-3.24,12.32,.139,7.12);
 for(const k of [-1,1]){
   block(19,k*6.11,4.51,-3.21,.17,.24,7.11);
   block(19,0,4.51,-3.21+k*3.47,12.32,.24,.17);
 }
 block(14,0,3.29,.425,3.56,1.19,.108);
 const glyphs=['010101111101101','111100110100111','110101110101101','111101101101111','111001111100111','101101111001001'];
 for(let i=0;i<6;i++)for(let y=0;y<5;y++)for(let x=0;x<3;x++){
   if(glyphs[i][y*3+x]==='1')panel(i<4?15:7,(i-2.5)*.492+(x-1)*.128+(i<4?-.06:.06),4.19-y*.191,.486,.133,.198);
 }
 for(const [x,z,h] of [[-4.59,-1.5,.93],[-2.82,-1.64,1.04],[.52,-4.51,1.28],[3.71,-3.33,1.79],[4.43,-1.1,.91]]){
   for(const dx of [-.43,.43])block(19,x+dx,4.52,z,.11,.21,1.09);
   block(24,x,4.71,z,1.41,h,1.07);
   panel(20,x-.085,4.78,z+.539,1.11,h-.13);
   beam(17,pt(x+.69,4.86,z),pt(x+.96,4.59,z),.088);
   beam(19,pt(x+.96,4.59,z),pt(x+.96,4.58,-5.97),.073);
 }
 for(let i=0;i<3;i++){
   const x=2.03+i*1.29;
   block(i?17:16,x,0,.77,1.24,2.33,1.04);
   panel(13,x,.91,1.3,1.145,1.26);
   panel(19,x,.29,1.301,.88,.204);
   panel(6,x+.29,.67,1.301,.17,.062);
 }
 for(let i=0;i<2;i++){
   block(17,1.01-i*.55,0,.89,.51,1.11,.59);
   panel(19,1.01-i*.55,.84,1.195,.32,.13);
 }
 for(let i=0;i<6;i++){
   const x=-5.57+i*.834,h=.32+.13*(i%3);
   block(25,x,0,.86,h,h,h);
   for(let j=0;j<12;j++){
     const a=j*2.4,dx=.48*Math.cos(a),dz=.43*Math.sin(a),tip=h*(1.48+.94*Math.sin(3*a));
     face(28,pt(x,h,.86),pt(x+dx*.51-.1,h*2.15,.86+dz*.55),pt(x+dx,tip,.86+dz),pt(x+dx*.5+.1,h*2.04,.86+dz*.5));
   }
 }
 for(let i=0;i<2;i++)flower(pt(i?3:-3,3.1,.71),3.1,1);
}

const dotsVS=`
attribute vec3 tint;
uniform vec3 uO;
uniform float clockN,wave;
varying vec3 light;
void main(){
 vec3 r=position+uO-cameraPosition;
 light=tint;
 float H=fract(position.x*.371+position.z*.113),W=wave-length(position.xz);
 if(tint.b>=0.)light=max(tint.g,max(tint.r,tint.b)*.8)*(H<.46?vec3(1.42,.66,.26):H<.74?vec3(1.45,.20,.74):vec3(.22,.98,1.45));
 if(tint.r>1.6&&tint.g<.1)light*=step(.42,fract(clockN*.81+position.x));
 if(tint.b< -1.5)light=vec3(.61,.11,.04)*(.61+.36*sin(position.x*.11-clockN*5.));
 else 
 if(tint.b<0.)light=vec3(1.24,1.02,.68)*(.72+.28*sin(position.x*.116+position.z*.031+clockN*3.7));
 float D=length(r);
 float haze=smoothstep(1500.,6700.,D);
 light=mix(light,dot(light,vec3(.34))*vec3(1.5,.52,.80),.50*haze);
 light*=step(0.,W)*(1.+2.6*exp(-max(0.,W)/140.));
 light*=(tint.b<0.?.70:.50)*(1.-.84*haze);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*r,1.);
 gl_PointSize=clamp(1.02+1010./max(1.,D),1.04,2.85)*(.96+.09*light.r);
}`;
const dotsFS=`varying vec3 light;
void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(light,exp(-r*r*14.));
}`;
const fxVS=`
attribute vec3 code; attribute float codeScale;
uniform float clockN,wave;
uniform vec3 uO;
varying vec3 m;varying float seen;
void main(){
  m=code;seen=smoothstep(0.,40.,wave-length(position.xz));
  vec3 v=position+uO-cameraPosition;
  if(m.z==3.){
    vec3 q=position;
    q.y=mod(q.y-clockN*21.,32.)-16.;
    v=q;
  }
  if(m.z==4.){v.y+=mod(clockN*1.6+position.z,3.);v.x+=.42*sin(clockN+position.x);}
  vec3 eye=mat3(viewMatrix)*v;
  if(m.z!=3.){
    float size=m.z==2.?1.:m.z==1.?2.:1.24;
    eye.xy+=vec2(m.x-.5,m.y-.5)*size*codeScale;
  }
  gl_Position=projectionMatrix*vec4(eye,1.);
}`;
const fxFS=`varying vec3 m;varying float seen;uniform float dry;
void main(){
 vec2 q=m.xy-.5;
 if(m.z==3.){gl_FragColor=vec4(.36,.72,.79,.17*(1.-abs(q.y)*2.)*(1.-dry));return;}
 float a=exp(-dot(q,q)*17.);
 if(m.z==4.){gl_FragColor=vec4(.64,.78,.95,a*.13);return;}
 vec3 c=m.z==1.?vec3(1.,.50,.38):vec3(.30,.66,1.);
 if(m.z==2.)a=exp(-q.x*q.x*19./max(.022,1.-m.y))*(.15+.69*m.y)*(1.-smoothstep(.88,1.,m.y));
 gl_FragColor=vec4(c,a*seen*(m.z==2.?.075:.193));
}`;

export class NightHill{
 constructor(scene,uO){
   this.scene=scene;this.u={uO,uNoise:U.uNoise,clockN:{value:0},sunN:{value:new T.Vector4(SUN.az,SUN.el,Math.tan(SUN.r),1)},hz:{value:1},wave:{value:1e6},dry:{value:0},dayAt:{value:1e9},exitP:{value:new T.Vector3()},dayS:{value:new T.Vector3(0,1,0)},dayC:{value:new T.Color(0,0,0)},dayA:{value:new T.Color(0,0,0)}};
   this.m=[];this.last=[];this.on=false;
 }
 set visible(v){this.on=v;for(const m of this.m)m.visible=v;}
 // Only the last tunnel stays: the night is gone, and our own hill lies at its end.
 alone(v){this.on=false;for(const m of this.m)m.visible=v&&this.last.includes(m);}
 build(P,n,W,out,land,info={}){
   const city=info.city??598,plain=info.plain??-234.7,tail=info.tail??n;
   this.tail=tail;this.out=out;
   this.u.cityAt={value:city*4};this.u.endAt={value:out*4};
   this.ranges=[];
   const u=this.u;
   const add=(g,vs,fs,blend=false,points=false)=>{
     const mat=new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,forceSinglePass:true,
       ...(blend?{...keepAlpha,depthWrite:false,blendDst:T.OneFactor}:{})});
     const mesh=points?new T.Points(g,mat):new T.Mesh(g,mat);
     mesh.visible=this.on;mesh.frustumCulled=false;this.scene.add(mesh);this.m.push(mesh);return mesh;
   };
   const sky=new T.PlaneGeometry(2,2);
   add(sky,`varying vec3 eye;void main(){eye=vec3(position.xy/vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.)*mat3(viewMatrix);gl_Position=vec4(position.xy,1.,1.);}`,skyFS).material.depthWrite=false;
   this.m[0].renderOrder=-100;
   const B=batch(),F=batch(),sizes=[],{face,box,beam}=B;
   const B2=batch(),F2=batch(),sizes2=[],lid=batch();        // lid: the plain above the last tunnel, gone while you are in there
   let seed=3381;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   const frame=[];
   for(let i=0;i<n;i++){
     const a=Math.max(0,i-1)*3,b=Math.min(n-1,i+1)*3;
     frame.push(Math.atan2(P[a]-P[b],P[a+2]-P[b+2]));
   }
   this.u.trainAxis={value:new T.Vector3(Math.cos(frame[327]),0,-Math.sin(frame[327]))};
   const at=(i,x=0,h=0,z=0)=>{
     const c=Math.cos(frame[i]),s=Math.sin(frame[i]);
     return [P[i*3]+x*c+z*s,P[i*3+1]+h,P[i*3+2]-x*s+z*c];
   };
   function glow(q,size,k=0){F.face(k,q,q,q,q);sizes.push(size,size,size,size);}
   const mix2=(i,x,z=0)=>Math.abs(Math.sin(i*37.7+x*91.3+z*17.9)*9871.3)%1;
   // people are cut-outs that turn towards you (kind 60); the part behind the point says who it is
   const fan=(D,i,x,z=0,y=.02)=>{const q=at(i,x,y,z);D.face(60+(mix2(i,x,z)-.5)*.9,q,q,q,q);};
   // parked cars: wedges with straight edges, as they were drawn then
   function wedge(D,i,x,z0=0,id=0,turn=1){
     const L=[[-2.20,.50,.80],[-2.02,.64,.86],[-.92,.83,.88],[-.12,1.23,.62],[.92,1.25,.62],[1.70,.97,.84],[2.12,.95,.86],[2.20,.56,.84]],sill=.23,b=.92,o=63+id/20,g=64,pt=(X,y,z)=>at(i,x+X*turn,y,z0+z*turn);
     for(let j=0;j<L.length-1;j++){const [z,y,w]=L[j],[Z,Y,V]=L[j+1],win=j===2||j===4?g:o,lo=Math.min(y,.80),LO=Math.min(Y,.80);
       D.face(win,pt(-w,y,z),pt(w,y,z),pt(V,Y,Z),pt(-V,Y,Z));
       for(const d of [-1,1]){D.face(o,pt(d*b,sill,z),pt(d*b,sill,Z),pt(d*b,LO,Z),pt(d*b,lo,z));if(j>1&&j<5)D.face(g,pt(d*b,lo,z),pt(d*b,LO,Z),pt(d*V,Y,Z),pt(d*w,y,z));else D.face(o,pt(d*b,lo,z),pt(d*b,LO,Z),pt(d*V,Y,Z),pt(d*w,y,z));}}
     D.face(o,pt(-b,sill,-2.2),pt(b,sill,-2.2),pt(.8,.5,-2.2),pt(-.8,.5,-2.2));D.face(o,pt(-b,sill,2.2),pt(b,sill,2.2),pt(.84,.94,2.14),pt(-.84,.94,2.14));
     D.face(65,pt(-.80,.62,2.24),pt(.80,.62,2.24),pt(.80,.82,2.20),pt(-.80,.82,2.20));for(const d of [-1,1]){D.face(15,pt(d*.44,.44,-2.23),pt(d*.76,.44,-2.23),pt(d*.76,.55,-2.19),pt(d*.44,.55,-2.19));
       for(const q of [-1.36,1.34])D.face(66,pt(d*.945,.0,q-.33),pt(d*.945,.0,q+.33),pt(d*.945,.66,q+.33),pt(d*.945,.66,q-.33));}
   }
   // palms: a bent trunk and a crown of long hanging leaves
   function palm(D,i,x,z=0,h=9,y=-.6){
     const a=mix2(i,x)*6.28,lean=.6+mix2(x,i)*1.5,mid=t=>[x+Math.cos(a)*lean*t*t,y+h*t,z+Math.sin(a)*lean*t*t],n=5;
     for(let j=0;j<n;j++){const [X,Y,Z]=mid(j/n),[U,V,Q]=mid((j+1)/n),r=.21-.022*j,R=.21-.022*(j+1);D.face(61,at(i,X-r,Y,Z),at(i,X+r,Y,Z),at(i,U+R,V,Q),at(i,U-R,V,Q),1,h/n,0,j*h/n);D.face(61,at(i,X,Y,Z-r),at(i,X,Y,Z+r),at(i,U,V,Q+R),at(i,U,V,Q-R),1,h/n,0,j*h/n);}
     const [cx,cy,cz]=mid(1),F=LITE?7:12;
     for(let f=0;f<F;f++){const b=f*6.283/F+a,co=Math.cos(b),si=Math.sin(b),l=3.0+mix2(f,x)*1.1,up=.9+.7*mix2(x,f),w=.62,p=t=>[cx+co*l*t,cy+up*Math.sin(t*2.5)*.8-1.9*t*t*t,cz+si*l*t];
       for(let j=0;j<3;j++){const [X,Y,Z]=p(j/3),[U,V,Q]=p((j+1)/3);D.face(62,at(i,X-si*w,Y-.12,Z+co*w),at(i,X+si*w,Y-.12,Z-co*w),at(i,U+si*w,V-.12,Q-co*w),at(i,U-si*w,V-.12,Q+co*w),1,1,0,0);const c=code2(D);c(j);}}
   }
   // the leaf runs along x in the pattern, its width along y
   const code2=D=>j=>{const c=D.code,o=c.length-12,u=j/3,v=(j+1)/3;[[u,0],[u,1],[v,1],[v,0]].forEach(([a,b],k)=>{c[o+k*3]=a;c[o+k*3+1]=b;});};
   // gates of neon tube over the road
   function gate(D,i,type,id){
     const X=W+1.35,path=type?[[-X,.1],[-X,5.2],[-X+3.6,9.4],[X-3.6,9.4],[X,5.2],[X,.1]]:[[-X-1.6,.1],[0,15.5],[X+1.6,.1],[-X-1.6,.1]];
     for(const [r,k] of [[0,id],[.75,id+1]]){const sh=([x,y])=>{const l=Math.hypot(x,y-4)||1;return [x+x/l*r,y+(y-4)/l*r];};
       for(let j=0;j<path.length-1;j++){if(!type&&j===2)break;const a=sh(path[j]),b=sh(path[j+1]),l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l*.17,ny=(b[0]-a[0])/l*.17;
         D.face(68+(k%6)/20,at(i,a[0]-nx,a[1]-ny),at(i,b[0]-nx,b[1]-ny),at(i,b[0]+nx,b[1]+ny),at(i,a[0]+nx,a[1]+ny));D.face(68+(k%6)/20,at(i,a[0],a[1],-.17),at(i,b[0],b[1],-.17),at(i,b[0],b[1],.17),at(i,a[0],a[1],.17));}}
   }
   function lamp(i,sign){
     const x=sign*(W+.99);
     box(19,...at(i,x,-1),.2,9,.2);
     beam(19,at(i,x,7.7),at(i,sign*5,7.92),.12);
     const q=at(i,sign*5,7.78);
     box(i%40>=20?68:6,...q,.79,.146,.37);
     glow(q,4.6);glow(at(i,sign*5,3.74),8.19,2);
   }
   const glass=batch();
   const offset=W-6.2;
   const shift=v=>[v[0]-offset,v[1],v[2]];
   const shifted=b=>({face:(k,a,c,d,e,...rest)=>b.face(k,shift(a),shift(c),shift(d),shift(e),...rest),
     beam:(k,a,c,w)=>b.beam(k,shift(a),shift(c),w),box:(k,x,...rest)=>b.box(k,x-offset,...rest)});
   shop(shifted(B),(p,...args)=>glow(shift(p),...args),shifted(glass));
   add(glass.geo(),vert,noise+`varying vec3 p,r,m;void main(){
     vec3 d=reflect(normalize(r),normalize(cross(dFdx(r),dFdy(r))));
     float shine=exp(-abs(d.y-.22)*14.);
     gl_FragColor=vec4(.14,.41,.47,.132+.37*shine);
   }`,true);
   const {nx,nz,cell,x0,z0,h}=land;
   const ground=(i,j)=>[x0+cell*i,h[j*nx+i]*.1,z0+cell*j];
   const stride=LITE?4:2;
   for(let i=0;i<nx-stride;i+=stride)for(let j=0;j<nz-stride;j+=stride){
     const a=ground(i,j),b=ground(i+stride,j),c=ground(i+stride,j+stride),d=ground(i,j+stride);
     for(const q of [a,b,c,d])q[1]-=LITE?2.9:1.73;
     (tail<n&&c[2]<P[tail*3+2]+30&&a[2]>P[n*3-1]-60&&Math.abs(a[0]-P[n*3-3])<90?lid.face:face)(1,a,b,c,d);
   }
   face(0,[-W,0,22],[W,0,22],at(0,W),at(0,-W),2*W,22,-W,-22);
   for(let i=0;i<n-1;i++){
     const j=i+1,{face,box}=i>=tail?B2:B;
     for(const side of [-1,1]){
       const x=side*W;
       face(0,at(i),at(i,x),at(j,x),at(j),x,4,0,i*4);
       face(2,at(i,x),at(i,x+side*.63,-6),at(j,x+side*.63,-6),at(j,x),6,4);
     }
     if(i>=out){
       for(const side of [-1,1]){const x=side*W,o=side*(W+.12),e=side*9.3;face(3,at(i,x,-.02),at(j,x,-.02),at(j,o,.15),at(i,o,.15));face(54,at(i,o,.15),at(j,o,.15),at(j,e,.15),at(i,e,.15),1,4,0,i*4);}
       const shell=(idx,a)=>at(idx,9.22*Math.cos(a),7.99*Math.sin(a)-.35);
       for(let k=0;k<14;k++){
         const a=k*Math.PI/14,b=(k+1)*Math.PI/14;
         face(8,shell(i,a),shell(i,b),shell(j,b),shell(j,a),1.8,4,k*1.8,i*4);
         if(i===out)face(2,shell(i,a),shell(i,b),at(i,16*Math.cos(b),14*Math.sin(b)-1),at(i,16*Math.cos(a),14*Math.sin(a)-1));
       }
       if(i%4===0){box(7,...at(i,0,7.35),3,.18,.72);if(i>=tail){const q=at(i,0,7.24);F2.face(1,q,q,q,q);sizes2.push(4,4,4,4);}else glow(at(i,0,7.24),4,1);}
       continue;
     }
     const turn=Math.sin(frame[Math.min(i+4,out)]-frame[Math.max(i-4,0)]);
     const side=turn>.05?1:turn<-.05?-1:1;
     const x=side*(W+.73);
     face(3,at(i,x,.46),at(j,x,.46),at(j,x,.93),at(i,x,.93));
     if(i>6&&i<city)face(2,at(i,-x,-3),at(j,-x,-3),at(j,-x,1.44),at(i,-x,1.44),4,4.44);
     if(i%3===0)box(19,...at(i,x,-.85),.16,1.83,.19);
     if(i%10===0&&i!==0)lamp(i,i%20?1:-1);
     if(Math.abs(turn)>.33&&i%5===0){
       const ax=side*(W+1.7);
       face(18,at(i,ax,.89,-1.6),at(i,ax,.89,1.6),at(i,ax,2.06,1.6),at(i,ax,2.06,-1.6));
       box(19,...at(i,ax,0),.11,3.03,.11);
       box(22,...at(i,ax,2.5),.61,.67,.18,frame[i]+side*.71);
     }
     if(i===112||i===382||i===477){
       box(16,...at(i,-10.3),1.14,2.52,1,frame[i]);
       face(13,at(i,-10.86,.82,.52),at(i,-9.76,.82,.52),at(i,-9.76,2.34,.52),at(i,-10.86,2.34,.52));
       glow(at(i,-10.3,1.64,.57),2.8);
     }
   }
   for(const [i,k] of [[13,0],[19,1],[25,2],[31,3]])gate(B,i,0,k);
   for(const d of [-1,1])for(let i=d<0?9:4;i<27;i++){
     for(let r=0;r<3;r++){box(24,...at(i,d*(W+2.5+r*1.3),-2),1.3,2.35+r*.62,4.1,frame[i]);if(!LITE||i%2)for(let j=0;j<3;j++)if(mix2(i,r,j)>.12)fan(B,i,d*(W+2.4+r*1.3),j*1.32-1.3,.36+r*.62);}
     if(i%3===0){box(68+(i%4)/20,...at(i,d*(W+6.6),2.6),.12,.12,12,frame[i]);palm(B,i,d*(W+8.4),0,10+mix2(i,d)*4,-2);}
     if(i%6===0)for(const y of [2.7,3.4])glow(at(i,d*(W+6.2),y),5,i%2);
   }
   function tree(x,y,z,w){
     beam(19,[x,y-1,z],[x+.03,y+w*.67,z],.35);
     for(const a of [0,1.57]){
       const q=(u,v)=>[x+w*u*Math.cos(a),y+w*v,z+w*u*Math.sin(a)];
       face(5,q(-.57,.24),q(.57,.24),q(.57,1.54),q(-.57,1.54));
     }
   }
   for(let i=10;i<city-6;i+=LITE?6:4){
     const side=rand()>.5?1:-1;
     if(i<17)continue;
     const [x,y,z]=at(i,side*(16+rand()*7),-2);
     const ht=6+rand()*5;
     box(4,x,y-3,z,9,ht,8,frame[i]);
     const q=(a,b,c)=>[x+a*Math.cos(frame[i])+c*Math.sin(frame[i]),y-3+ht+b,z-a*Math.sin(frame[i])+c*Math.cos(frame[i])];
     for(const d of [-4.64,4.64])face(29,q(-5,0,d),q(5,0,d),q(5,2,0),q(-5,2,0));
     if(i<155||!LITE){
       face(30,q(-4,-3.1,4.77),q(4,-3.1,4.77),q(4,-2.09,4.77),q(-4,-2.09,4.77));
       beam(19,q(-4,-3.1,4.79),q(4,-3.1,4.79),.21);
       beam(19,q(-4,-2.09,4.79),q(4,-2.09,4.79),.087);
       if(i%3===1){box(6,...q(-3,-4,4.08),.56,1.26,.18,frame[i]);glow(q(-3,-3.5,4.5),3.6);}
     }
   }
   for(let i=0;i<(LITE?289:1030);i++){
     const j=9+Math.floor(rand()*(city-10));
     if(j<55)continue;
     const q=at(j,(rand()<.5?-1:1)*(16+rand()*25),-4.8);
     tree(...q,4+rand()*7);
   }
   tree(14,-9,-37,6);tree(19,-10,-44,7);tree(-25,-3,-7,15);
   tree(-31,-4,-21,19);tree(-22,-4,-12,11);
   for(let j=0;j<11;j++)tree(16+j*1.8,-10-j*1.2,-22-j*3.2,6+j%4);
   box(19,-20.84,-2,1.34,.36,18,.39);
   beam(19,[-20.84,11.2,1.34],[-20.18,12.31,1.34],.15);
   beam(19,[-20.18,12.31,1.34],[-17.76,12.51,1.34],.14);
   box(6,-17.76,12.44,1.34,.85,.13,.38);glow([-17.76,12.44,1.34],3.2);glow([-17.76,7.81,1.34],9.5,2);
   for(let i=0;i<7;i++){
     const x=14.2+i*2.14,z=-29-i*10.5,y=-3.1-i*1.76;
     box(4,x,y-11,z,7.5,11,8.88);
     for(const sign of [-1,1]){
       const r=x+sign*4.23;
       face(29,[r,y-.31,z-4.81],[r,y-.31,z+4.81],[x,y+1.9,z+4.81],[x,y+1.9,z-4.81]);
     }
     face(4,[x-4,y,z+4.46],[x+4,y,z+4.46],[x,y+1.9,z+4.46],[x,y+1.9,z+4.46]);
     box(19,x,y-3.39,z+4.93,7.52,.18,1.17);
     face(30,[x-3.7,y-3.29,z+5.44],[x+3.7,y-3.29,z+5.44],[x+3.7,y-2.38,z+5.44],[x-3.7,y-2.38,z+5.44]);
     box(6,x-2.89,y-5,z+4.52,.81,1.32,.19);glow([x-2.89,y-4.3,z+4.97],4);
     box(15,x-3.51,y-1.31,z+4.55,.59,.11,.23);glow([x-3.51,y-1.31,z+4.73],2.7);
   }
   // Span the road above the driving envelope.
   const mast=[-9.43,0,-11.96];
   box(19,...mast,.35,12.91,.37);
   for(const y of [8.8,9.8,12.63])box(19,-9.43,y,-11.96,2.96,.14,.24);
   box(24,-9.76,7.2,-11.95,.78,1.42,.83);
   box(24,-9.22,11.83,-11.94,.75,.91,.46);
   for(let k=0;k<7;k++){
     const point=t=>[-9.44+t*(19.18+k*.09),8.76+k*.32-1.58*t-(5.6+k*.48)*t*(1-t),-12-t*(16+k*.16)];
     for(let i=0;i<14;i++){
       const a=point(i/14),b=point((i+1)/14);
       face(19,a,b,[b[0],b[1]+.052,b[2]],[a[0],a[1]+.052,a[2]]);
     }
   }
   for(const side of [-1,1]){
     let last;
     for(let i=side<0?3:7;i<out;i+=LITE?15:11){
       const x=side*(W+1.83);
       box(19,...at(i,x,-2),.29,13.2,.28);
       box(19,...at(i,x,10.18),2.63,.14,.21,frame[i]);
       box(17,...at(i,x,7.49),.68,1.26,.69);
       if(last!==undefined)for(const wire of [-1,0,1]){
         const a=at(last,x+wire,10.32),b=at(i,x+wire,10.32);
         const point=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-6*t*(1-t),a[2]+(b[2]-a[2])*t];
         for(let j=0;j<6;j++){
           const l=point(j/6),r=point((j+1)/6);
           face(19,l,r,[r[0],r[1]+.106,r[2]],[l[0],l[1]+.106,l[2]]);
         }
       }
       last=i;
     }
   }
   // Keep the skyline persistent. Street furniture is split into short runs.
   const points=[],colors=[];
   function dot(x,y,z,r,g,b){points.push(x,y,z);colors.push(r,g,b);}
   for(let start=60;start<out;start+=80){
     const D=batch(),end=Math.min(out,start+80);
     for(let i=start;i<end;i++){
       const side=i%2?1:-1;
       const block=(k,x,y,z,w,h,d)=>D.box(k,...at(i,x,y,z),w,h,d,frame[i]);
       const span=(k,x,y,z,X,Y,Z,w)=>D.beam(k,at(i,x,y,z),at(i,X,Y,Z),w);
       const front=(k,x,y,z,w,h,u=1,v=1)=>D.face(k,at(i,x-w/2,y,z),at(i,x+w/2,y,z),at(i,x+w/2,y+h,z),at(i,x-w/2,y+h,z),u,v);
       const wall=(k,x,y,z,w,h,u=1,v=1)=>D.face(k,at(i,x,y,z-w/2),at(i,x,y,z+w/2),at(i,x,y+h,z+w/2),at(i,x,y+h,z-w/2),u,v);
       const person=(x,z)=>fan(D,i,x,z,.10),parked=x=>wedge(D,i,x,0,(i*7+(x>0?3:1))%5,1);
       if(i%3===0)front(15,W+.77,.63,0,.15,.18);
       if(i>=city){
         for(const d of [-1,1]){
           const X=t=>d*(W+t);
           D.face(24,at(i,X(.61),.11),at(i,X(10),.11),at(i+1,X(10),.11),at(i+1,X(.61),.11),9,4);
           if(i%4!==0)continue;
           const h=14+Math.floor(rand()*21)*3.19,id=31+((i/4+d*2+6)%6);
           block(9,X(15),-3,0,17,h+3,14.7);
           wall(37,X(6.42),.25,0,13.6,3.6,13.6,3.6);
           block(19,X(5.71),3.87,0,2.1,.41,14.5);
           wall(i%12?id:40,X(4.62),4.08,0,13.7,1.24);
           for(const z of [-5.5,5.5]){
             block(17,X(4.92),0,z,.36,4,.36);
             if(z<0&&rand()<.52)continue;
             const height=5+rand()*17;
             block(19,X(4.7),5,z,3.52,height,.54);
             front(z>0?id:31+(id-29)%6,X(4.7),5,z+.29,3.34,height);
             wall(id,X(2.91),5,z,.65,height);
             glow(at(i,X(2.82),7,z),5,id%2);
           }
           if((i/4+d)%3===0)wall(67+((i/4+d+1)/3%4)/20,X(6.4),7.4,0,12.4,8.6);
           for(let j=-2;j<=2;j++)block(7,X(4.7),2.61,j*1.54,.53,.77,.55);
           for(let j=0;j<(LITE?2:5);j++)if(mix2(i,d,j)>.25)person(X(1.35+mix2(j,i,d)*2.6),mix2(d,j,i)*12-6);
           if(i%16===4)palm(D,i,X(1.5),0,8.5+mix2(i,d)*3,0);
           if((i/4+d)%5===0)parked(X(1.97));
           if(i%12===0)for(let j=0;j<5;j++)glow(at(i,X(3.76),1.2,j*.56),1.8,4);
           if(i%32===0){
             block(19,X(1.3),0,0,.2,6,.2);
             block(19,X(1.3),4.22,0,.76,2.04,.53);
             front(d>0?42:41,X(1.3),d>0?4.41:5.49,.29,.47,.47);
           }
         }
       }else{
         const x=side*(W+3.6);
         if(i%14===0)palm(D,i,-side*(W+4.4),0,9+mix2(i,3)*4,-1);
         if(i%7===0){
           const cherry=i%3!==0;
           const height=cherry?6.9+rand():11+rand()*4;
           const lean=rand()*.72-.36;
           // Tapered trunk, irregular forks and layered sprays of foliage.
           const trunk=(t,w)=>at(i,x+lean*t+w,t*height,0);
           D.face(19,trunk(-.34,-.23),trunk(-.34,.23),trunk(1,.04),trunk(1,-.04));
           block(19,x+lean*.28,-3,0,.27,height+2.33,.26);
           const count=cherry?11:15;
           for(let j=0;j<count;j++){
             const t=j/count,angle=j*2.4+i,level=.38+.55*t;
             const reach=(cherry?2.41:2.58)*(1-t*(cherry?.61:.91))*(.77+rand()*.29);
             const X=x+lean*level+Math.cos(angle)*reach,Z=Math.sin(angle)*reach;
             const Y=height*level+(cherry?.77:-.14)+rand()*.46;
             const fork=at(i,X,Y,Z);
             const base=trunk(level-(cherry?.18:-.035),0);
             D.face(19,base,fork,[fork[0],fork[1]+.038,fork[2]],[base[0],base[1]+.145,base[2]]);
             const w=cherry?3.1+rand():4.1-2.1*t,h=cherry?2.98:2.36;
             front(cherry?39:38,X,Y-h*.43,Z,w,h);
             wall(cherry?39:38,X,Y-h*.47,Z,w*.91,h);
           }
           if(cherry){
             glow(at(i,x,3),3.4,1);
             for(let j=0;j<13;j++)front(52,x+rand()*7-3.5,5+rand()*3,rand()*6,.1,.056);
           }
         }
         if(i%11===3){
           const d=i%22===3?-1:1,home=d*(W+7.6);
           const height=6+(i%4)*1.35;
           block(4,home,-2,0,8,height+2,10);
           for(const r of [-1,1]){
             D.face(29,at(i,home-4.36,height,r*5.6),at(i,home+4.36,height,r*5.6),
               at(i,home+4.36,height+1.68,0),at(i,home-4.36,height+1.68,0));
           }
           wall(37,home-d*4.04,1.63,0,7.6,1.94,7.6,2.9);
           block(19,home-d*4.49,3.58,0,1.28,.19,8.46);
           front(31+i%6,home-d*4.64,2.87,4.24,1.18,3.09);
           block(15,home-d*4.83,3.48,0,.15,.09,4.6);
           glow(at(i,home-d*4.9,3.24,0),4.2,1);
         }
         if(i%19===4){
           const X=side*(W+1.81);
           for(let j=0;j<2;j++){
             block(j?17:16,X,-.51,j*1.44,1.1,3.29,1.39);
             wall(13,X-side*.57,1.44,j*1.44,1.25,1.13);
             wall(15,X-side*.58,2.58,j*1.44,1.24,.106);
           }
           front(13,X,1.46,2.15,1.01,1.13);
           glow(at(i,X-side*.71,2.13,.67),3.1);
         }
         if(i%10===5){
           const d=i%20===5?1:-1;
           span(19,d*9.64,-1,0,d*9.66,5.71,0,.14);
           span(19,d*9.66,5.7,0,d*7.7,5.89,0,.12);
           block(i%20===5?15:6,d*7.69,5.75,0,.67,.12,.32);
           glow(at(i,d*7.69,5.68),3.9,i%20===5?1:0);
           glow(at(i,d*7.69,3),5.6,2);
         }
         if(i%23===0){
           block(23,x,-2,0,4.4,6.4,10);
           wall(37,x-side*2.23,.23,0,9,3.13,9,3);
           front(31+i%6,x,2.38,5.1,3.88,5.7);
           for(let j=-2;j<=2;j++)block(7,x-side*2.46,2.63,j*1.65,.46,.7,.49);
           glow(at(i,x,4.5,5.2),5,1);
         }
         if(i%17===0){
           span(19,x,4,-4,x,4,4,.054);
           for(let j=0;j<5;j++)wall(j%2?22:16,x,3,j*1.26-3,1,.97);
         }
         if([116,247,361,474,550].includes(i)){
           for(let j=0;j<5;j++){rand();wedge(D,Math.min(end-1,i+j),11.3,0,(j+i)%5,1);}rand();
           for(let j=0;j<(LITE?14:34);j++)person(-10.2-mix2(i,j)*2.4,mix2(j,i)*26-13);
           for(let j=0;j<4;j++)palm(D,Math.min(end-1,i+j*2),-14.5,0,10+j%2*2,-1.5);
         }
         if(i===81){
           block(24,11.6,3.24,0,4.5,.29,10);
           for(const z of [-4,4])block(17,12,0,z,.18,3.3,.18);
           block(17,12,.49,0,1,.16,6);
           block(15,11.1,3.15,0,.32,.14,8);
           front(32,11.6,.5,4,2.39,2.53);
         }
         if(i===195){
           for(const z of [-4,4]){
             block(43,-12,-1,z,.77,9,.77);
             for(const dz of [-1,1])block(7,-11.4,4.7,z+dz,.67,1.2,.67);
           }
           for(const y of [6.1,7.8])block(43,-12,y,0,1,.57,13);
           block(19,-12,8.36,0,1.59,.41,15);
         }
         if(i>=303&&i<=325){
           D.face(8,at(i,-11,7),at(i,11,7),at(i+1,11,7),at(i+1,-11,7),22,4);
           if(i%2===0)for(const d of [-1,1]){
             block(2,d*10,-2,0,.74,9,1.3);
             block(7,d*6,6.74,0,1.2,.23,2.6);glow(at(i,d*6,6.49),5,1);
           }
         }
       }
       if([city+3,city+7,city+11,city+80,city+84,city+88,city+168,city+172,city+176,200,204,208,430,434,438].includes(i))gate(D,i,1,i%6);
       if([327,687,814].includes(i)){
         const rail=i===327;
         for(const d of [-1,1])block(2,d*11,-3,0,1.55,11,3.5);
         block(24,0,7,0,rail?145:49,1.3,i===687?16:4);
         front(37,0,8.31,2,39,1.34,39,1.3);
         for(let x=-9;x<=9;x+=3)front(7,x,7.48,i===687?8.02:2.03,1.86,.17);
         if(rail)for(let j=-3;j<=3;j++){
           const [x,y,z]=at(i,0,8.51);
           front(51,17*j,8.51,1.6,16,3,16,3);
         }
       }
     }
     this.ranges.push({start,end,mesh:add(D.geo(),vert,surfaces)});
   }
   // Lit plain and shoreline. Buildings and freeways share the road's datum.
   const bay=(x,z)=>Math.hypot((x-1510)/1670,(z+3440)/1100);
   face(21,[-7000,plain-5,-7000],[7000,plain-5,-7000],[7000,plain-5,3800],[-7000,plain-5,3800]);
   for(let i=0;i<(LITE?42000:102000);i++){
     const x=rand()*9000-4500,z=rand()*6400-6940;
     if(bay(x,z)<1||Math.abs(x)<316&&z>-2340)continue;
     const X=i%2?x:Math.round(x/79)*79,Z=i%2?Math.round(z/86)*86:z;
     const v=(.23+rand()**5*1.63)*(.6+.38*Math.sin(.013*x)*Math.cos(.008*z));
     const h=rand();
     dot(X,plain+rand()*8,Z,v*(h<.31?1.22:.43),v*1.21,v*(h<.31?.81:1.19));
     if(v>1.28&&Z>-4400)glow([X,plain+9,Z],Math.min(57,-Z*.026),0);
   }
   // Lower districts on the visible slope, with dark gaps between streets.
   for(let j=0;j<138;j++){
     const x=rand()*2000-1000,z=-520-rand()*1070;
     if(Math.abs(x)<336)continue;
     for(let m=0;m<49;m++){
       const X=x+rand()*111,Z=z+Math.floor(rand()*5)*18;
       const v=.11+rand()**3*.95;
       dot(X,plain+rand()*21,Z,v*(m%4?.39:1.18),v,v*(m%4?1.03:.62));
     }
   }
   for(let j=0;j<3;j++){
     const route=x=>[x,plain+13+j*4,-1610-j*1070+Math.sin(x*.004+j)*211+Math.sin(x*.012)*47];
     for(let i=0;i<1850;i++){
       const x=i*3.2-2860,[X,Y,Z]=route(x);
       if(bay(X,Z)<1||Math.abs(X)<325&&j===0)continue;
       dot(X,Y,Z,1,1,-1);dot(X,Y,Z+9,1,1,-2);
       if(i%12===0)beam(17,route(x),route(x+38.4),8);
     }
   }
   for(let i=0;i<970;i++){
     const x=-140+i*2.94,z=-3030-.26*x;
     dot(x,plain+24,z,.26,.82,.71);
   }
   for(const x of [735,1220]){
     const z=-3030-.26*x;
     for(const dx of [-13,13]){box(17,x+dx,plain-5,z,7,141,9);dot(x+dx,plain+136,z,2,.09,.016);}
     for(let j=-50;j<=50;j++)dot(x+j*4.53,plain+126-Math.abs(j)*1.74,z-j*1.18,.41,1.16,1.04);
   }
   for(let i=0;i<(LITE?486:2130);i++){
     const x=rand()*4400-2200,z=-760-rand()*3400;
     if(bay(x,z)<1.04||Math.abs(x)<358&&z>-2340)continue;
     const ht=17+rand()**3*(z< -2330?65:137);
     const bw=17+rand()*31,bd=20+rand()*20;if(z<-2300&&z>P[n*3-1]-40&&Math.abs(x-P[n*3-3])<75)continue;      // the tunnel home runs here
     box(9,x,plain-5,z,bw,ht,bd);
     if(ht>79){
       dot(x,plain+ht,z,1.82,.018,.008);
       face(31+i%6,[x-7,plain+ht-5,z],[x+7,plain+ht-5,z],[x+7,plain+ht+6,z],[x-7,plain+ht+6,z]);
     }
   }
   for(let i=0;i<(LITE?265:670);i++){
     const x=rand()*54-27,y=rand()*32,z=rand()*51-28;
     F.face(3,[x,y,z],[x+.009,y,z],[x+.035,y+.49,z],[x+.026,y+.49,z]);
     sizes.push(1,1,1,1);
   }
   add(B.geo(),vert,surfaces);
   if(tail<n){
     this.lid=add(lid.geo(),vert,surfaces);
     // grass hangs over the edge of the way out
     for(let i=0;i<(LITE?70:190);i++){
       const a=.10+rand()*2.94,b=a+.012+rand()*.022,l=.35+rand()*rand()*1.7,R=9.3,H=8.07,z=-.02-rand()*.3;
       const p1=at(n-1,R*Math.cos(a),H*Math.sin(a)-.35,z),p2=at(n-1,R*Math.cos(b),H*Math.sin(b)-.35,z),t=at(n-1,(R-.1)*Math.cos((a+b)/2)+(rand()-.5)*.3,H*Math.sin((a+b)/2)-.35-l,z-.1);
       B2.face(53,p1,p2,t,t);
     }
     this.last.push(add(B2.geo(),vert,surfaces));
     const g=F2.geo();g.setAttribute('codeScale',new T.Float32BufferAttribute(sizes2,1));this.last.push(add(g,fxVS,fxFS,true));
   }
   const lightsGeo=new T.BufferGeometry();
   lightsGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));
   lightsGeo.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
   add(lightsGeo,dotsVS,dotsFS,true,true);
   const fx=F.geo();fx.setAttribute('codeScale',new T.Float32BufferAttribute(sizes,1));
   add(fx,fxVS,fxFS,true);
 }
 // t: seconds since you came in; the sun sinks to its place while the world is drawn
 arrive(t){
   const e=(a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);},u=this.u,k=e(.10,1.45);
   u.sunN.value.set(SUN.az*k,-.10+(SUN.el+.10)*k,Math.tan(1.02+(SUN.r-1.02)*(1-(1-k)**2)),1.18-.18*k);u.hz.value=e(.35,1.1);u.wave.value=t>7?1e6:t<.45?-1:40*(Math.exp((t-.45)*1.48)-1);
 }
 step(dt,s,cam){
   this.u.clockN.value+=dt;this.u.dry.value=1;
   for(const m of this.last)m.visible=this.on&&s>this.out-30;
   if(this.lid)this.lid.visible=this.on&&s<=this.out-30;
   for(const {mesh,start,end} of this.ranges)mesh.visible=this.on&&s>=start-(LITE?87:207)&&s<end+34;
 }
}
