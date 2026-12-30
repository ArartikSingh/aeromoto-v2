import { swellGLSL } from './swell.js';
import { SHORE, lev, coast } from './shore.js';
// Things every material shares: light, sky colours, haze, the curve of the world.
import * as T from '../vendor/three.module.min.js';
// phones get a lighter build of everything: same places, same colours, less work per picture (add #lite to the address to see it on a computer)
export const LITE = !/full/.test(globalThis.location?.hash || '') && (typeof matchMedia === 'function' && (matchMedia('(pointer:coarse)').matches || location.hash.includes('lite')));
// the strong ones among them (iPhone 14 Pro, 15 and everything newer: three dots a point and a tall screen) take rounder trees and crisper ground as well. #pro to see it on a computer
export const PRO = LITE && (/\bpro\b/.test(location.hash) || /iPhone/.test(navigator.userAgent) && devicePixelRatio > 2.9 && Math.max(screen.width, screen.height) > 850);
export const U = {
  uT: { value: 0 }, uT12: { value: 0 }, uCam: { value: new T.Vector3() }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color() }, uAmb: { value: new T.Color() }, uGnd: { value: new T.Color() },
  uZen: { value: new T.Color() }, uMid: { value: new T.Color() }, uHor: { value: new T.Color() }, uNight: { value: 0 }, uGold: { value: 0 }, uGlow: { value: 1 },
  uRoom: { value: [0, 1, 2].map(() => new T.Vector4(1e7, 1e7, 1, 1)) }, uRoomN: { value: 0 },          // floors inside the town blocks he has broken into (pass.js): middle and half size, in the numbers of the world
  uND: { value: 1 },          // how much of the depth the near half of the picture has: for shaders that write their own (main.js bothHalves)
  uHaze: { value: 1 / 30000 }, uOrg: { value: new T.Vector3() }, uNoise: { value: null }, uWind: { value: new T.Vector2(.8, -.6) }, uMap: { value: null }, uLift: { value: 0 }, uCW: { value: new T.Vector2() }, uPW: { value: new T.Vector2() }, uGY: { value: 0 },
  uPix: { value: 0 }, uSink: { value: new T.Vector2() }, uBike: { value: new T.Vector4(0, 0, 0, 0) }, uToon: { value: 1 }, uDot: { value: 6 }, uLandT: { value: null }, uLights: { value: null }, uSeaA: { value: new T.Color() }, uSeaB: { value: new T.Color() }, uLeaf: { value: new T.Color() },
  uCloudy: { value: 0 }, uShade: { value: 1 }, uShM: { value: null }, uFo: { value: Array.from({ length: 4 }, () => new T.Vector4(1e6, 1e6, 1, 0)) }, uFoR: { value: new T.Vector4(1, 1, 1, 1) }, uGiant: { value: new T.Vector4(0, 0, 0, 0) }, uWet: { value: 0 }, uRainK: { value: 0 }, uDustK: { value: 0 }, uBolt: { value: 0 }, uBoltD: { value: new T.Vector3(0, 0, -1) }, uBow: { value: 0 }, uBlow: { value: new T.Vector2() }, uQ: { value: new T.Vector4(0, 0, 1, 0) }, uQ2: { value: new T.Vector4(0, 0, 1, 1) }, uQf: { value: 0 }, uQs: { value: [...Array(8)].map(() => new T.Vector4()) }, uQh: { value: [...Array(8)].map(() => new T.Vector2()) },
  uSee: { value: new T.Vector4(0, 0, 0, 0) },       // far camera: from the lens to the rider, and how far that view has set in (trees in between open up)
  uA: { value: new T.Color(0, .7, 1) }, uB: { value: new T.Color(1, 0, .4) }, uC: { value: new T.Color(1, .8, 0) }, uGl1: { value: new T.Color() }, uGl2: { value: new T.Color() }, uW1: { value: new T.Color() }, uW2: { value: new T.Color() }, uW3: { value: new T.Color() }, uRoof: { value: new T.Color() }, uRock: { value: new T.Color() }, uBloom: { value: new T.Color() }, uDeck: { value: 0 }, uStyle: { value: 0 }, uWave: { value: 1e9 }, uGW: { value: new T.Vector3() }, uWC: { value: new T.Vector2() },
  uSick: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) }, uBlight: { value: 0 },          // haunted land: how far it reaches, how far the healing has come; and how deep in it the camera is
  uWilA: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) }, uWilB: { value: Array.from({ length: 4 }, () => new T.Vector4(1, 0, 0, 0)) }, uGreA: { value: Array.from({ length: 3 }, () => new T.Vector4(0, 0, 0, 0)) }, uWilN: { value: 0 }, uGreN: { value: 0 }, uGloom: { value: 0 }, uWilM: { value: null }, uMend: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) }, uMendN: { value: 0 }, uCo: { value: new T.Vector4(0, 0, 1, 0) }, uCo2: { value: new T.Vector2(0, 850) }, uLev: { value: new T.Vector4() }, uLevP: { value: new T.Vector3() }, uKr: { value: new T.Vector4(0, 0, 200, 0) },
};
export const sendCoast = () => { U.uCo.value.set(coast.x, coast.z, coast.nx, coast.nz); U.uCo2.value.set(coast.on ? 1 : 0, coast.w); };
// maps that scroll with you: send only the newly uncovered rows and columns to the graphics chip, not the whole map again.
// The map is N cells square and wraps round; it was centred on cell (ox, oz) and is now centred on (cx, cz). False: send all of it.
export const gfx = { R: null };
export function sendStrips(t, N, ch, ox, oz, cx, cz) {
  const R = gfx.R, p = R && R.properties.get(t), dx = cx - ox, dz = cz - oz; if (!p || !p.__webglTexture || p.__version !== t.version || Math.abs(dx) + Math.abs(dz) > N / 10) return false;
  const gl = R.getContext(), H = N / 2, a = t.image.data, F = ch === 2 ? gl.RG : gl.RGBA, Y = a instanceof Float32Array ? gl.FLOAT : gl.HALF_FLOAT, put = (x, y, w, h) => gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, F, Y, a, (y * N + x) * ch);
  const wrap = (from, to, f) => { const n = to - from; if (n <= 0) return; const s = ((from % N) + N) % N, k = Math.min(n, N - s); f(s, k); if (n > k) f(0, n - k); };
  R.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N);
  wrap(dx > 0 ? ox + H : cx - H, dx > 0 ? cx + H : ox - H, (s, k) => put(s, 0, k, N)); wrap(dz > 0 ? oz + H : cz - H, dz > 0 ? cz + H : oz - H, (s, k) => put(0, s, N, k)); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); return true;
}
export const NEARD = .9, DEEP = (1 / NEARD).toFixed(9);          // near things use the first nine tenths of the depth, the backdrop the rest (main.js bothHalves)
export const SPLIT = 5600;           // nearer than this is drawn as solid ground you ride on, further is the backdrop. Same places in both.
// How the endless slope is shown: true size close by; far off it falls away the same in every direction and meets the land below.
export const dropY = (dx, dz) => { const D = Math.hypot(dx, dz); let c = Math.min(1, Math.max(0, (D - 60) / 840)); c = c * c * (3 - 2 * c); const s = Math.max(.19 * D - 1100, 0); let l = Math.min(1, Math.max(0, (D - 700) / 4700)); l = l * l * (3 - 2 * l); return -U.uLift.value * l + (1 - lev.k) * (s * s / (s + 150) - c * .19 * (D + dz)) - D * D / 660000; };
export const SKY = /* glsl */`${LITE ? '#define PHONE' : ''}
uniform vec3 uCam,uSun,uSunC,uAmb,uGnd,uZen,uMid,uHor,uOrg,uSeaA,uSeaB,uA,uB,uC; uniform float uT,uT12,uNight,uGold,uGlow,uHaze,uToon,uDot,uStyle,uGY,uPix; uniform sampler2D uNoise,uMap,uShM; uniform vec2 uCW,uWC; uniform float uLift,uWave,uCloudy,uShade,uWet,uRainK,uDustK,uBolt,uBow; uniform vec3 uGW,uBoltD; uniform vec2 uBlow;
#ifdef HILL
#define uWave 1e9
#endif
#ifdef GREEN
#define uWave -1.
#endif
/* how much of the world stands at a place while it grows back out of the green one (terrain.js has the same) */
#ifdef GREEN
float growK(vec2 w){ return 0.; } float grown(vec2 w){ return 0.; } float spring(vec2 w){ return 0.; }
#else
float growK(vec2 w){ float d=distance(w,uWC); return clamp((uWave-d)/(40.+d*.22),0.,1.); }
float grown(vec2 w){ if(uWave>1e6) return 1.; float k=growK(w); return k*k*(3.-2.*k); }
float spring(vec2 w){ if(uWave>1e6) return 1.; float k=growK(w); return max(0.,1.-exp(-4.6*k)*cos(9.4*k)*(1.-k)); }
#endif
${SHORE}
/* villages, ruins and colourless lands (wilds.js). uWilA: place from the camera, how far its flat ground reaches, which corner of the plan picture; uWilB: the way it faces, how overrun it is, its paving. uGreA: place, reach of the grey, how far the colour has come back */
uniform vec4 uWilA[4],uWilB[4],uGreA[3],uSick[4],uMend[4]; uniform float uMendN,uWilN,uGreN,uGloom,uBlight;
#ifdef HILL
#define uMendN 0.
#define uWilN 0.
#define uGreN 0.
#define uGloom 0.
#define uBlight 0.
#endif
 vec3 gloomy(vec3 c,float k){ float l=dot(c,vec3(.30,.56,.14)); return mix(c,vec3(l)*vec3(.50,.54,.64)*(.62+.2*l),k); }
float clearing(vec2 w){ float k=1.; if(uWilN>.5){ vec2 d=w-uCW; for(int i=0;i<4;i++){ float R=uWilA[i].z; if(R>0.) k*=smoothstep(R+10.,R+60.,distance(d,uWilA[i].xy)); } } return k; }
float lush(vec2 w){ return uWave<1e6?max(uGW.z*smoothstep(1100.,2100.,distance(w,uGW.xy))*clearing(w),coSand(coS(w))):0.; }
float fields(vec2 w){ if(uWave>1e6) return 0.; float s=coS(w); return max(uGW.z*smoothstep(1100.,2100.,distance(w,uGW.xy))*clearing(w)*(1.-smoothstep(-uCo2.y-60.,-uCo2.y+260.,s)),coSand(s)); }          // where the painted fields and villages show: not on the meadows above the beach      // the green world begins on a bare hill (uGW: where); further out the woods, lakes, lanes and villages stand
vec4 bioAt(vec2 w){ vec4 b=texture2D(uMap,(w/130.+.5)/512.); if(uWave<1e6){ float g=grown(w),l=max(g,lush(w)); b.g*=g; b.b*=b.b<0.?l:g; b.r=mix(max(b.r,8.),b.r,l); if(uCo2.x>.5){ float s=coS(w); if(s>-uCo2.y){ float A=1.-g,m=coM(s)*A,o=coSand(s)*A; b.r=mix(b.r,coP(s)-46.*clamp((s+16.)/60.,0.,1.),m); b.g=mix(b.g*(1.-m),1.,o); b.b*=1.-m; b.a*=1.-m; } } } return b; }
/* pale beach sand, damp and darker towards the water */
vec3 beach(vec2 w,float s,vec3 g){ vec4 a=texture2D(uNoise,w/210.),b=texture2D(uNoise,w/19.); vec3 c=mix(vec3(.60,.445,.255),vec3(.80,.655,.43),smoothstep(.30,.70,a.r*.55+b.r*.45))*(.90+.20*b.b); c=mix(c,vec3(.34,.255,.150),smoothstep(-19.,-5.,s+7.*(a.g-.5))*.85); return mix(g,c,smoothstep(.35,.65,coSand(s)+(b.g-.5)*.5)); }
float asleep(vec2 w){ return uWave<1e6?900.*(1.-grown(w)):0.; }          // no bare rock, no snow caps in the green world
float laneC(float x){ return 2.2-.46*x+1.5*sin(x*.061)*smoothstep(3.,20.,abs(x))+13.*sin(x*.0105); }
float blissPath(vec2 w){ vec2 p=w-uGW.xy; float x=p.x,c=laneC(x); return uGW.z*(1.-smoothstep(1.15,2.0,abs(p.y-c)/1.06))*(1.-smoothstep(700.,1000.,abs(x))); }      // the lane that crosses it          // at a true place in the world: height, sand, snow(+) or forest(-), summit height
float edgeJ(vec2 w){ return (texture2D(uNoise,w/1024.).g-.5)*.5+(texture2D(uNoise,w/128.).r-.5)*.4; }
float rockAt(float alt,float up,vec2 w){ if(up<.075 || alt+up*150.<90.) return 0.; float n=texture2D(uNoise,w/512.).b-.5; return smoothstep(210.,216.,alt+up*150.+n*120.+(texture2D(uNoise,w/2048.).r-.5)*120.)*smoothstep(.100,.112,up+n*.05); }   /* high up, steep faces are bare rock; gentle ground keeps its grass */
float edgeOf(float a,float j){ return a+j*a*(1.-a)*3.; }   /* the same ragged border for the paint, the grass and the ripples */
float summitX(float z){
  return 5.+11.*(1.-cos(z*.009))*smoothstep(115.,355.,-z)-27.*smoothstep(700.,1100.,-z)+21.*smoothstep(1200.,1600.,-z);
}
/* the earthquake (terrain.js has the same). uQ: middle, seen from the camera, radius, how far it has opened. uQ2: lip, depth, breadth of the lip and of the wall.
   uQs: the plates of rock: end of each and the way it points, uQh: height, how far it has risen */
uniform vec4 uQ,uQ2,uQs[8]; uniform vec2 uQh[8]; uniform float uQf;
uniform vec4 uRoom[3]; uniform float uRoomN; float indoor(vec2 w){ float k=99.; if(uRoomN>.5) for(int i=0;i<3;i++){ vec2 d=abs(w-uRoom[i].xy)-uRoom[i].zw; k=min(k,max(d.x,d.y)); } return k; }
#if defined(HILL) || defined(GREEN)
#define uQ vec4(0.,0.,1.,0.)
#endif
float ragged(float a){ return 1.+.07*sin(3.*a+1.3)+.05*sin(7.*a+2.1)+.025*sin(13.*a+.7); }
#if defined(VERT) && !defined(FREE)
float torn(vec2 d){ if(uQ.w<=0.) return 0.; vec2 p=d-uQ.xy; float r=length(p); if(r>uQf) return 0.; float R=uQ.z*uQ.w*ragged(atan(p.y,p.x+1e-4)),h;
  if(r>R){ float t=max(0.,1.-(r-R)/uQ2.z); h=uQ2.x*uQ.w*t*t; } else { float t=min(1.,(R-r)/uQ2.w); h=uQ2.x*uQ.w-uQ2.y*uQ.w*t*t*(3.-2.*t); }
  for(int i=0;i<8;i++){ float H0=uQh[i].x,H=H0*uQh[i].y; if(H<.05) continue; vec2 q=d-uQs[i].xy; float v=abs(q.x*uQs[i].w+q.y*uQs[i].z),u=q.x*uQs[i].z-q.y*uQs[i].w,L=3.1*H0,W=8.+.42*H0; if(u<-L||u>H0*.5||v>W+3.+H0*.25) continue; float t=1.+u/L; float k=u<=0.?(t<.8?t*t*1.0416667:(t-.4)/.6):1.-smoothstep(0.,H0*.5,u); h=max(h,k*H*(1.-smoothstep(W,W+3.+H0*.25,v))); }
  return h; }
float gulp(vec2 d){ if(uQ.w<=0.) return 0.; vec2 p=d-uQ.xy; float r=length(p); if(r>uQf) return 0.; if(r<uQ.z*uQ.w*ragged(atan(p.y,p.x+1e-4))*1.05) return 1.; for(int i=0;i<8;i++){ float H0=uQh[i].x; if(H0*uQh[i].y<.3) continue; vec2 q=d-uQs[i].xy; float v=abs(q.x*uQs[i].w+q.y*uQs[i].z),u=q.x*uQs[i].z-q.y*uQs[i].w; if(u>-3.1*H0-1.&&u<H0*.5+1.&&v<11.+.7*H0) return 1.; } return 0.; }
float fissure(vec2 d){ if(uQ.w<=0.) return 0.; float r=length(d-uQ.xy); if(r>uQf) return 0.; float bw=1.-smoothstep(1.,3.3,r/max(1.,uQ.z*uQ.w)); vec2 w=uCW+d; float a=texture2D(uNoise,w/330.).g,b=texture2D(uNoise,w/61.).r; return 1.-smoothstep(.008+.022*bw,.014+.042*bw,abs(a+.14*(b-.5)-.52)+(bw<=.01?1.:0.)); }
float scorch(vec2 d){ if(uQ.w<=0.) return 0.; vec2 p=d-uQ.xy; return 1.-smoothstep(1.05,2.0,length(p)/max(1.,uQ.z*uQ.w)); }
#define TORN(d) torn(d)
#else
#define TORN(d) 0.
#endif
/* uSink: while you ride out of the night tunnel, the hill behind its mouth is not there */
uniform vec2 uSink;
/* the castles round about (place from the camera, which way they face) and the giant tower: mist gathers at their feet */
uniform vec4 uFo[4],uFoR,uGiant;
#if defined(VERT) && !defined(FREE)
#define SUNK(q) (uSink.y>.5&&(q)+uCam.z>uSink.x?4000.:0.)
#else
#define SUNK(q) 0.
#endif
float dropY(vec2 d){ float D=length(d),c=smoothstep(60.,900.,D),s=max(.19*D-1100.,0.); return TORN(d)-SUNK(d.y)-uLift*smoothstep(700.,5400.,D)+(1.-uLev.x)*(s*s/(s+150.)-c*.19*(D+d.y))-D*D/660000.; }
vec3 skyBase(vec3 d){ float h=max(d.y,0.)*(1.25+uLift*.00194); vec3 c=mix(uHor,uMid,smoothstep(0.,.37,h)); c=mix(c,uZen,smoothstep(.19,.79,h));
  float s=max(dot(d,uSun),0.); return c+uSunC*uGlow*(pow(s,6.)*.001+pow(s,30.)*.008); }
/* a sandstorm: thick, warm and never even */
vec3 dusty(vec3 c,vec3 rel){ if(uDustK<.004) return c; float D=length(rel); vec2 w=(uCW+rel.xz)/420.; float n=texture2D(uNoise,w-uBlow*.055).r*.6+texture2D(uNoise,w*3.1-uBlow*.13).g*.4; float k=1.-exp(-max(D-9.,0.)*uDustK*(.0030+.0080*n)); return mix(c,vec3(.66,.36,.145)*(uAmb*.85+uSunC*.52)*(.50+.86*n),k); }
/* the air between you and a place: mist lying in the low ground, then ridge after ridge paler until land and sky are one */
/* where the colour has gone out of the world, and the gloom that hangs over a place full of the dead */
vec3 faded(vec3 c,vec3 rel){
#ifndef HERO
  if(uGreN>.5){ float n=(texture2D(uNoise,(uCW+rel.xz)/260.).r-.5)*90.+(texture2D(uNoise,(uCW+rel.xz)/47.).g-.5)*16.; for(int i=0;i<3;i++){ vec4 g=uGreA[i]; if(g.z<=0.) continue; float r=distance(rel.xz,g.xy),q=r+n*.45; float k=smoothstep(g.z+26.,g.z-26.,r+n)*smoothstep(g.w-3.,g.w+3.,q); if(k>0.){ float l=dot(c,vec3(.30,.56,.14)); c=mix(c,vec3(l)*vec3(.54,.58,.68)*(.60+.30*l)+.010,k); }
    if(g.w>1.){ float e=(q-g.w)/7.; c+=(.55+.45*cos(vec3(0.,2.1,4.2)+q*.16-uT*3.))*exp(-e*e)*.75*smoothstep(g.z+20.,g.z-40.,g.w)*step(r,g.z+30.); } } }
#ifndef VIVID
  /* a closed tear (wilds.js): its light runs over the ground and the colours stay behind it */
  if(uMendN>.5) for(int j=0;j<4;j++){ vec4 h=uMend[j]; if(h.w<.01) continue; float e=(distance(rel.xz,h.xy)-h.z)/3.2; c+=mix(vec3(1.,.72,.26),vec3(1.),exp(-e*e*3.))*exp(-e*e)*h.w*1.15; }
  if(uWilN>.5) for(int i=0;i<4;i++){ vec4 w=uSick[i]; if(w.x<=0.||w.z<.01) continue; vec2 q=rel.xz-uWilA[i].xy; float r=length(q); if(r>w.x+90.) continue; vec2 P=uCW+rel.xz; float a=texture2D(uNoise,P/210.).r,b=texture2D(uNoise,P/43.).g,n=(a-.5)*150.+(b-.5)*30.; float in_=smoothstep(w.x+30.,w.x-90.,r+n)*smoothstep(w.y-6.,w.y+6.,r+n*.12)*w.z; if(uMendN>.5) for(int j=0;j<4;j++){ vec4 h=uMend[j]; if(h.z>.5) in_*=smoothstep(h.z-9.,h.z+5.,distance(rel.xz,h.xy)+n*.10); } if(in_>.002){
      float l=dot(c,vec3(.3,.56,.14)),gk=clamp((c.g-max(c.r,c.b*1.04))/max(c.g,.001)*2.6,0.,1.); vec3 st=mix(vec3(.98,.60,.42),vec3(2.15,1.38,.50),smoothstep(.34,.66,a*.6+b*.4)); st=mix(st,vec3(.62,.44,.62),smoothstep(.62,.80,b)*.7); vec3 t=mix(mix(vec3(l),c,.74)*vec3(1.02,.94,.96),l*st,gk); c=mix(c,t,in_); }
    if(w.y>2.&&w.y<w.x+80.){ float e=(r+n*.12-w.y)/6.; c+=(.55+.45*cos(vec3(0.,2.1,4.2)+r*.18-uT*3.))*exp(-e*e)*.8*step(r,w.x+40.); } }
#endif
#endif
  return c; }
/* the thick air over haunted land: amber towards the sun, violet away from it, lying in banks */
vec3 hauntA(vec3 d){ float s=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),0.); return mix(uMid*1.25+uHor*.13,uHor*.66+uMid*.25,.10+.90*s*s); }
vec3 haunt(vec3 c,vec3 rel,float D){ if(uBlight<.01) return c; vec2 w=(uCW+rel.xz)/310.; float n=texture2D(uNoise,w-uT*vec2(.0052,.0021)).r*.6+texture2D(uNoise,w*3.4+uT*vec2(.0071,-.0044)).g*.4; float up=rel.y+uCam.y-uGY-.19*rel.z-dropY(rel.xz),low=exp(-max(up,0.)/26.); float k=1.-exp(-max(D-10.,0.)*uBlight*(.0016+.0052*low*smoothstep(.30,.68,n))); return mix(c,hauntA(rel/max(D,.001))*(.86+.4*n),k*mix(.93,.62,smoothstep(120.,900.,up))); }
/* how much of a thing's own colour the air lets through (m) and what the air adds to it (a) */
void veil(vec3 rel,float k,out vec3 m,out vec3 a){
  float D=length(rel), H=length(rel.xz); m=vec3(1.); a=vec3(0.);
  if(H<65.) return;
  vec3 d=rel/max(D,.001); if(uLev.x>0.) d=normalize(vec3(rel.x,rel.y-uLev.y*rel.z,rel.z));
  if(H>38000.){ m=vec3(0.); a=skyBase(d); return; }
  float high=clamp(uLift/335.,0.,1.);
  float sunward=max(dot(d,uSun),0.);
  float scatter=sunward*sunward; scatter*=scatter*scatter;
  // Undo the visual curvature and downhill grade so ridges rise above the haze.
  float level=rel.y+uCam.y-uGY-.19*rel.z-dropY(rel.xz);
  float basin=1.-smoothstep(15.,260.+.004*H,level);
  float depth=max(0.,H-65.)*.0001;
  float density=mix(.52,1.02,basin)*mix(1.,.62,high);
  float tau=depth*(density+.34*depth*depth)+D*(k*.26+uRainK*.00016+uCloudy*.00002)*smoothstep(65.,950.,H);
  if(uCo2.x>.5) tau*=1.-.55*smoothstep(-300.,900.,coS(uCW+rel.xz))*(1.-smoothstep(9000.,26000.,H));          // the sea keeps its own blue for a long way out, then it fades
  float mist=0., dust=0.;
  if(H>700. && basin>.01){
    vec2 w=uCW+rel.xz;
    float billow=texture2D(uNoise,w/9600.+uT*vec2(.00045,.00022)).g*.69
                +texture2D(uNoise,w/2800.-uT*vec2(.00048,.00025)).r*.31;
    float bank=1.-smoothstep(-30.,160.+H*.004,level+(billow-.5)*340.);
    mist=basin*bank*smoothstep(600.,4600.,H)*mix(.52,.32,high);
    float desert=bioAt(w).g; if(uCo2.x>.5) desert*=1.-smoothstep(-420.,-300.,coS(w));          // the beach is no desert: no dust in its air
    if(uCo2.x>.5) mist*=1.-.86*smoothstep(-400.,700.,coS(w));          // clear air over the open sea
    mist*=1.-.72*smoothstep(.28,.68,desert);
    dust=(1.-.88*high)*smoothstep(.45,.75,desert)*basin*smoothstep(700.,3000.,H)*(.32+.38*billow);
    mist+=dust;
  }
  if(H>260.){ float mk=0.; for(int i=0;i<4;i++){ vec2 q=rel.xz-uFo[i].xy; float r2=dot(q,q); if(r2<1.7e6){ float r=sqrt(r2),R=uFoR[i]; mk=max(mk,smoothstep(R*1.15,R*2.4,r)*(1.-smoothstep(620.,1250.,r))); } }
    vec2 sq=rel.xz-uGiant.xy; float sr=length(sq),up=rel.y+uCam.y-uGiant.z-dropY(rel.xz); float sk=uGiant.w*(1.-smoothstep(900.,2600.,sr));
    if(mk>.003||sk>.003){ vec2 w=(uCW+rel.xz)/760.; float n=texture2D(uNoise,w+uT*vec2(.0060,.0024)).g*.6+texture2D(uNoise,w*3.3-uT*vec2(.0082,.0060)).r*.4; float rag=smoothstep(.40,.66,n);
      mist+=mk*(.16+.62*rag)*smoothstep(260.,1000.,H)*mix(1.,.45,high)*(1.-.5*smoothstep(-20.,90.,level))*(uCo2.x>.5?1.-smoothstep(-500.,-100.,coS(uCW+rel.xz)):1.);
      float y1=up+(n-.5)*230.,band=exp(-pow((y1-40.)/95.,2.))*.72+exp(-pow((y1-640.)/110.,2.))*.62+exp(-pow((y1-1430.)/150.,2.))*.52; mist+=sk*band*(.35+1.1*rag)*smoothstep(700.,2600.,H); } }
  float haze=1.-exp(-tau-mist);
  float farCoast=high*smoothstep(6500.,11800.,H)*(1.-uNight);
  m=mix(vec3(1.),vec3(.05,.19,.47),farCoast*.99)*(1.-haze);
  // Blue skylight in shadow, forward-scattered light when looking toward the sun.
  vec3 air=mix(uMid*.55,uHor,.055+.92*smoothstep(.30,1.,haze));
  if(haze>.79) air=mix(air,skyBase(d),smoothstep(.79,1.,haze));
  air+=uSunC*uGlow*(.10*scatter+.067*mist)*(1.-smoothstep(.55,1.,haze));
  air=mix(air,vec3(.79,.62,.43)*(.15+uSunC*.31),dust*(1.-smoothstep(.74,1.,haze)));
  a=air*haze;
}
vec3 hazed(vec3 c,vec3 rel,float k){
  if(uGreN+uWilN>.5) c=faded(c,rel);
  vec3 m,a; veil(rel,k,m,a); c=c*m+a; float D=length(rel);
  if(uGloom>.01) c=gloomy(c,uGloom*smoothstep(90.,600.,length(rel.xz))); return dusty(haunt(c,rel,D),rel);
}
#if !defined(VERT) || defined(PHONE) || defined(TONES)          /* TONES: a program that needs the colours of the land before the dots (the grass) */
vec3 blissTone(vec2 w,float D){ float a=texture2D(uNoise,w/900.).r*.6+texture2D(uNoise,w/210.).r*.4,b=texture2D(uNoise,w/31.).b; vec3 g=mix(vec3(.030,.175,.004),vec3(.175,.50,.018),smoothstep(.30,.68,a)); float d=distance(w,uGW.xy),k=uGW.z*(1.-smoothstep(900.,2300.,d)); if(k>0.){ float s=texture2D(uNoise,vec2(w.x/420.+w.y/900.,w.y/95.)).g*.55+texture2D(uNoise,vec2(w.x/70.,w.y/26.)).r*.45; g=mix(g,mix(vec3(.036,.165,.008),vec3(.190,.365,.026),smoothstep(.36,.68,s)),k*.88); if(D<900.){ float p=blissPath(w); if(p>0.){ vec2 q=w-uGW.xy; float n=texture2D(uNoise,w/7.).r,rut=smoothstep(.55,.20,abs(abs(q.y-laneC(q.x))/1.06-.86)); g=mix(g,mix(vec3(.50,.37,.21),vec3(.98,.80,.54),n*.6+.4*texture2D(uNoise,w/1.7).g)*(1.-.26*rut)*mix(1.,.62,smoothstep(.60,.70,texture2D(uNoise,w/2.3).b)),smoothstep(.22,.62,p+(n-.5)*.7)); } } } return g*(.80+.40*b); }
float cloudShade(vec2 w,float D){ if(uNight==1.||uShade==0.) return 0.; float n=.45+.17*texture2D(uShM,(w+uT*vec2(15.6,6.7))/7400.).r; return smoothstep(.505,.562,n)*(1.-uNight)*(1.-.7*uCloudy)*uShade; }
const vec3 CLOUDY=vec3(.40,.50,.66);   /* shadows of the clouds */
// the kind of country painted over the fields: dark woods, golden sand with dune shadows, blue-white snow
vec3 country(vec3 g,vec4 b,vec2 w,float D,vec4 n1,vec4 n2){
  vec4 n3=vec4(.5); if(b.g+abs(b.b)>.12) n3=texture2D(uNoise,w/2048.); float wood=max(-b.b,0.),snow=max(b.b,0.),j=(n1.g-.5)*.5+(n2.r-.5)*.4,far=smoothstep(500.,5000.,D);
  g=mix(g,g*vec3(.40,.62,.55),smoothstep(.36,.60,wood+j)*(.72+.28*step(.5,n1.b)));
  float ss=smoothstep(.44,.54,b.g+j*b.g*(1.-b.g)*3.); if(ss>0.){
    vec3 sandBase=mix(vec3(.345,.205,.092),vec3(.425,.275,.132),smoothstep(.35,.62,n3.g*.6+n1.r*.4))*mix(vec3(1.92,1.80,1.62),vec3(1.),uToon);
    g=mix(g,sandBase,ss);
  }
  g*=mix(vec3(1.),mix(CLOUDY,vec3(.52,.60,.72),smoothstep(600.,4200.,D)),cloudShade(w,D)*(1.-.45*ss));
  g*=1.-.36*uWet*(1.-ss);
  float sn=smoothstep(.44,.54,snow+j*snow*(1.-snow)*3.); if(sn>0.){ vec3 s=mix(vec3(.19,.30,.47),vec3(.285,.385,.52),smoothstep(.42,.56,n1.r*.6+n2.g*.4)); s=mix(s,vec3(.10,.24,.20),smoothstep(.70,.75,n3.g*.7+n1.b*.35)*.8*far); g=mix(g,s,sn); }
  return g; }
vec3 country(vec3 g,vec4 b,vec2 w,float D){ return country(g,b,w,D,texture2D(uNoise,w/1024.),texture2D(uNoise,w/128.)); }
#endif
${swellGLSL}
#ifndef VERT
float dots(float s){ vec2 p=mat2(.866,.5,-.5,.866)*gl_FragCoord.xy*(6.2832/s); return .5+.25*(cos(p.x)+cos(p.y)); }
// comic light: two flat steps with printed dots where they meet
vec3 trueHue(vec3 lit,vec3 own,float k){ const vec3 w=vec3(.2126,.7152,.0722); return mix(lit,own*dot(lit,w)/max(dot(own,w),1e-3),k*(1.-.5*uNight)); }   // grass keeps its own green whatever colour the sky is
float toonC(float x){ return mix(clamp(x,0.,1.),smoothstep(.0,.03,x-.04)*.56+smoothstep(.0,.03,x-.50)*.44,uToon); }   // same light steps without printed dots, for the rider
float toonG(float x){ return mix(clamp(x,0.,1.),.12*smoothstep(.01,.09,x)+.32*smoothstep(.20,.38,x)+.56*clamp(x,0.,1.),uToon); }     // for open land: flat ground is fully lit, no dots
float toonN(float x){ return mix(clamp(x,0.,1.),.38*smoothstep(.01,.14,x)+.36*smoothstep(.42,.58,x)+.26*clamp(x,0.,1.),uToon); }
vec3 peaks(vec3 c,float alt,float up,vec2 w){
#ifdef PHONE
  if(alt+up*150.<85.) return c;   /* low land: no bare rock or snow caps here */
#endif
  float n=texture2D(uNoise,w/512.).b-.5,n2=texture2D(uNoise,w/2048.).r-.5; vec3 rock=mix(vec3(.066,.054,.066),vec3(.125,.105,.115),step(.30,up+n*.3)); c=mix(c,rock,smoothstep(210.,216.,alt+up*150.+n*120.+n2*120.)*smoothstep(.100,.112,up+n*.05)); return mix(c,vec3(.33,.42,.54),smoothstep(330.,338.,alt+n*90.+n2*160.-up*120.)); }
vec3 seaCol(vec2 w,vec3 vd,float D,float sh,float sl,float wet){
  if(uLev.x>0.) vd=normalize(vd-vec3(0.,uLev.y*vd.z,0.));
  // World-space currents warp three scales of ripples. Fade the small
  // shapes before their footprint is smaller than a pixel.
  float distant=smoothstep(390.,2600.,D);
  float detail=(1.-smoothstep(45.,225.,D))*(1.-.76*uPix);
  vec3 wave=D<650.?seaMotion(w,wet,D):vec3(0.);
  vec2 flow=vec2(-.31,.91)*uT;
  vec3 shoal=texture2D(uNoise,w/3937.).rgb-.5;
  vec2 tide=texture2D(uNoise,w/473.+flow*.002+shoal.rb*.17).rg-.5;
  vec2 q=mat2(.823,.568,-.568,.823)*w;
  vec3 r=texture2D(uNoise,q*vec2(.008,.017)+flow*.011+tide*.22).rgb-.5;
  vec3 fine=D<2600.?texture2D(uNoise,(w+flow*1.4)*vec2(.033,.071)+r.gb*.14).rgb-.5:vec3(0.);
  // out at sea lie shallows of all sizes: turquoise patches you can see from the top of the hill
  float bank=smoothstep(.17,.34,shoal.g+.42*shoal.b+.22*tide.y+.10*r.r);
  float far0=uCo2.x>.5?smoothstep(2500.,4200.,coS(w)):0.; bank*=1.-far0;
  float depth=clamp(sh+.34*shoal.r*(1.-far0)+.22*tide.x+.58*bank,0.,1.);
  vec3 blue=mix(uSeaA*.68,vec3(.003,.048,.256),.45);
  vec3 aqua=mix(uSeaB*vec3(.7,1.14,1.09),vec3(.015,.63,.69),.48);
  vec3 water=mix(blue,aqua,smoothstep(.0,.96,depth+.13));
  if(D<2600.){ vec3 floorNoise=texture2D(uNoise,w/38.+tide*.12+r.gb*.08).rgb;
  float sandbar=smoothstep(.55,.94,depth-.22*bank)*(1.-distant);
  water=mix(water,vec3(.25,.72,.56)*(.61+.6*floorNoise.g),sandbar*.68);
  water+=sandbar*vec3(.21,.25,.145)*(1.-smoothstep(.018,.079,abs(floorNoise.b+.16*fine.g-.58))); }
  vec2 grad=wave.yz+tide*.085+r.rg*.16+detail*fine.rb*.14;
  vec3 normalSea=normalize(vec3(-grad.x,1.,-grad.y)*(vec3(1.-distant,1.,1.-distant)));
  float facing=clamp(dot(-vd,normalSea),0.,1.);
  vec3 reflected=reflect(vd,normalSea);
  // only here and there a crest rises far enough to break: patches of different sizes, never rows
  float gust=smoothstep(.02,.20,.62*tide.x+.55*tide.y+.30*shoal.b+.42*r.g),crest=smoothstep(.125,.381,wave.x+.16*r.r+.10*tide.x)*(.16+.84*gust)*(1.-.75*smoothstep(110.,420.,D));
  water+=vec3(.01,.28,.235)*crest*(.62+.38*facing);
  water*=mix(uAmb*.64+uSunC*.27+vec3(.24),vec3(.075,.115,.19),uNight);
  water=mix(water,skyBase(reflected),(.064+.61*pow(1.-facing,3.))*(1.-.84*distant));
  if(D<2600.){ float sun=max(0.,dot(reflected,uSun)); float glint=0.; if(D<150.){
  float grain=texture2D(uNoise,q*vec2(.069,.25)+tide*.38+r.br*.32+flow*.07).r;
  // a second, larger grain at another angle breaks up the first, so the glitter never lines up in rows
  float grain2=texture2D(uNoise,w.yx*vec2(.0213,.0571)-tide*.6+r.gr*.21-flow.yx*.05).g;
  glint=smoothstep(.60,.84,grain*.62+grain2*.52+.42*fine.b-.10)*smoothstep(-.10,.16,r.g+.7*tide.y)*smoothstep(.71,.972,sun); }
  water+=uSunC*(.24*pow(sun,68.)*(1.-distant)+detail*(1.-smoothstep(40.,150.,D))*glint*.52); }
  water=mix(water,vec3(.004,.030,.135)*(uSunC*.22+uAmb*.65+.12)+grad.x*vec3(.0,.03,.06),far0*.80);
  // something huge below the surface: a dark body with arms that turn slowly
  if(uKr.w>.004){ vec2 kd=w-uKr.xy; float kr=length(kd)/uKr.z; if(kr<1.7){ float ka=atan(kd.y,kd.x)+.55*sin(kr*5.-uT*.9),arm=smoothstep(.15,.75,sin(ka*4.+kr*3.4+uT*.25)); float ks=max(1.-smoothstep(.26,.52,kr+.10*r.r),arm*(1.-smoothstep(.55,1.62,kr))*.85); water=mix(water,vec3(.004,.016,.052)*(uSunC*.2+uAmb*.7+.15),ks*uKr.w*.88); } }
  if(D>=2600.) return water;
  // foam: drawn lace that hangs on the higher crests and thins out behind them, with a white lip only along the very top
  float lace=texture2D(uNoise,w*.037+r.rg*.34+tide*.3).g-.5,net=texture2D(uNoise,w.yx*.101+fine.rg*.22+flow*.006).b-.5;
  float some=crest*gust*smoothstep(-.26,.16,r.g+.5*fine.r),lw=fwidth(lace)*1.2;
  float veil=(1.-smoothstep(.016+lw,.050+lw*2.,abs(lace)))*smoothstep(.22,.66,some);
  veil=max(veil,(1.-smoothstep(.030,.085,abs(net)))*smoothstep(.55,.95,some)*(1.-smoothstep(60.,190.,D)));
  float breaking=max(veil*.9,smoothstep(.90,1.06,some+.30*fine.g+.18*r.b)*.92);
  float swash=wet+.082*r.g+.061*sin(uT*1.75+6.*tide.x+4.*r.r);
  float edge=1.-smoothstep(.023,.116,abs(swash-.267));
  float bubbles=max(breaking,smoothstep(.61,.79,edge*.86+.60*fine.r+.16*lace+sl*1.55+.15*r.g));
  vec3 milk=(uAmb*.72+uSunC*.26+vec3(.17,.2,.22))*(1.-.6*uNight);
  return mix(water,milk,(.89*bubbles+.09*edge)*(1.-distant));
}
#endif
`;
// the painted ground of those places. x: metres to the street (below 0: on it), y: to the nearest wall, z: to water, w: which paving (below 0: no such place here)
export const WAYS = /* glsl */`uniform sampler2D uWilM;
vec4 wildAt(vec2 d){ if(uWilN>.5) for(int i=0;i<4;i++){ vec4 a=uWilA[i]; vec2 q=d-a.xy; if(a.z<=0.||dot(q,q)>a.z*a.z) continue; vec4 j=uWilB[i]; vec2 uv=vec2(q.x*j.x-q.y*j.y,-q.x*j.y-q.y*j.x)/(2.*a.z)+.5; vec4 m=texture2D(uWilM,(vec2(mod(a.w,2.),floor(a.w*.5))+clamp(uv,.003,.997))*.5); return vec4((.5-m.xyz)*12.,j.w); } return vec4(9.,9.,9.,-1.); }
`;
// the lights as the blades of grass need them (main.js lamps): where the sun's shadow picture is, the headlight and the light at the back
export const lamp = { uShX: { value: new T.Matrix4() }, uShT: { value: null }, uShK: { value: 0 }, uSpP: { value: new T.Vector4() }, uSpD: { value: new T.Vector4() }, uSpC: { value: new T.Vector4() }, uTaP: { value: new T.Vector4() }, uTaC: { value: new T.Vector4() } };
// Three versions of the drawing programs that fill most of the picture. On the ordinary hill everything that only the green world and the earthquake need
// is left out (HILL), in the green world everything that only stands on the hill (GREEN), which the graphics chip thanks us for with every dot. The full
// version (2) can do it all: while one world grows into the other, and while the ground breaks. need() decides which one is used
export const slim = { L: [], now: 0, late: 0,
  // alt: other materials altogether, for the ordinary hill and for the green world
  add(mesh, scene, alt) { const e = { mesh, scene, m: mesh.material, alt }; this.L.push(e); this.put(0, e); return mesh; },
  put(k, e) { for (const { m, mesh, alt } of e ? [e] : this.L) { if (alt) { mesh.material = alt[k] || m; if (alt[k]) continue; } const D = m.defines ||= {}, w = ['HILL', 'GREEN'][k]; if (w ? D[w] : !D.HILL && !D.GREEN && m.slimmed) continue; delete D.HILL; delete D.GREEN; if (w) D[w] = 1; m.slimmed = true; m.needsUpdate = true; } },
  need() { const w = U.uWave.value; if (U.uQ.value.w > 0 || w < 1e6 && w >= 0) return 2; if (w < 0) return 1; return U.uCo2.value.x > .5 || U.uWilN.value > 0 || U.uGreN.value > 0 || U.uMendN.value > 0 || U.uBlight.value > 0 || U.uGloom.value > 0 ? 2 : 0; },
  step(dt) { const n = this.need(); if (n === this.now) this.late = 2; else if (this.now !== 2 || (this.late -= dt) < 0) { this.now = n; this.late = 2; this.put(n); } } };
// phones: mist changes over hundreds of metres, the corners of the hill lie a few metres apart. So the air is worked out there, not once more for each of a million dots
const VEIL = '#ifdef HILL\nvarying vec3 vVeM,vVeA;\n#endif\n';
// patch a stock three.js lit material so it bends with the world and fades into the sky
export function patch(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n#define VERT\n${o.mask ? '#define FREE\n' : ''}${SKY}\nvarying vec3 vRel;\n${o.land && LITE ? VEIL : ''}${o.vhead || ''}`)
      .replace('#include <beginnormal_vertex>', o.normal || '#include <beginnormal_vertex>').replace('#include <begin_vertex>', o.begin || '#include <begin_vertex>')
      .replace('#include <project_vertex>', `vec4 wp0=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp0=instanceMatrix*wp0;
#endif
 wp0=modelMatrix*wp0;${o.coast ? `
#ifdef USE_INSTANCING
 if(uWave>-.5){ vec3 b0=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz; wp0.xyz=b0+(wp0.xyz-b0)*max(.0001,1.-1.15*grown(b0.xz-uCam.xz+uCW)); }
#endif` : ''}${o.sprout ? `
#ifdef USE_INSTANCING
 if(uWave<1e6){ vec3 b0=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz; wp0.xyz=b0+(wp0.xyz-b0)*max(spring(b0.xz-uCam.xz+uCW),smoothstep(.25,.75,lush(b0.xz-uCam.xz+uCW))); }
#endif` : ''}

#if defined(USE_INSTANCING) && !defined(FREE)
 if(uQ.w>0.){ vec3 b1=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz; if(gulp(b1.xz-uCam.xz)>.5) wp0.xyz=b1; }
#endif
 ${o.mask ? `if(uLev.x>0.){ vec3 r0=wp0.xyz-uLevP; float c0=sqrt(1.-uLev.z*uLev.z); r0.yz=vec2(c0*r0.y-uLev.z*r0.z,uLev.z*r0.y+c0*r0.z); wp0.xyz=uLevP+r0; wp0.y+=uLev.w*r0.z; }` : `
#ifdef USE_INSTANCING
 if(uLev.x>0.) wp0.y+=uLev.y*(wp0.z-(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).z);
#endif
`}
 wp0.y+=dropY(wp0.xz-uCam.xz); vRel=wp0.xyz-uCam;${o.land && LITE ? '\n#ifdef HILL\n veil(vRel,uHaze,vVeM,vVeA);\n#endif\n' : ''} vec4 mvPosition=viewMatrix*wp0; gl_Position=projectionMatrix*mvPosition;`);
    for (const k of ['lights_lambert_pars_fragment', 'lights_physical_pars_fragment']) s.fragmentShader = s.fragmentShader.replace(`#include <${k}>`, T.ShaderChunk[k].replace('saturate( dot( geometryNormal, directLight.direction ) )', (o.mask ? 'toonC' : o.land ? 'toonG' : 'toonN') + '( dot( geometryNormal, directLight.direction ) )'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${o.mask ? '#define HERO\n' : ''}${o.vivid ? '#define VIVID\n' : ''}${SKY}\nvarying vec3 vRel;\n${o.land && LITE ? VEIL : ''}${o.fhead || ''}`).replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`)
      .replace('#include <opaque_fragment>', `${o.light || ''}\n${o.land || o.soft ? '' : 'outgoingLight*=mix(vec3(1.),CLOUDY*1.12,cloudShade(uCW+vRel.xz,length(vRel)));'}\n#include <opaque_fragment>${o.land && LITE ? '\n#ifdef HILL\n gl_FragColor.rgb=dusty(gl_FragColor.rgb*vVeM+vVeA,vRel);\n#else\n gl_FragColor.rgb=hazed(gl_FragColor.rgb,vRel,uHaze);\n#endif' : '\n gl_FragColor.rgb=hazed(gl_FragColor.rgb,vRel,uHaze);'}${o.mask ? '\n gl_FragColor.a=0.;' : o.soft ? '\n gl_FragColor.a=.75;' : o.ink ? `\n gl_FragColor.a=${o.near ? `length(vRel)<${o.near}?.75:.5` : '.5'};` : ''}`);
    if (o.frag) s.fragmentShader = o.frag(s.fragmentShader);
  };
  m.customProgramCacheKey = () => (o.key || '') + (o.mask ? 'm' : '') + (o.ink ? 'i' : '') + (o.soft ? 's' : '') + (o.land ? 'g' : '') + (o.vivid ? 'v' : ''); return m;
}
// how the ground looks where it breaks: x how far down the wall, y glowing cracks, z burnt, w plates of rock
export const TEAR = `
vec3 ember(float t){ return mix(vec3(.55,.018,.002),vec3(2.1,.42,.03),smoothstep(0.,.6,t))+vec3(1.3,1.15,.45)*smoothstep(.62,1.,t); }
vec4 tear(vec2 d){ vec2 p=d-uQ.xy; float r=length(p); if(r>uQf) return vec4(0.); float R=max(1.,uQ.z*uQ.w*ragged(atan(p.y,p.x+1e-4))),t=clamp((R-r)/uQ2.w,0.,1.); vec2 w=uCW+d; vec3 n=texture2D(uNoise,w/330.).rgb,m=texture2D(uNoise,w/61.).rgb; float slab=0.,rim=1e3,by=1.-smoothstep(1.,2.5,r/R);
  for(int i=0;i<8;i++){ float H0=uQh[i].x; if(H0*uQh[i].y<.05) continue; vec2 q=d-uQs[i].xy; float v=abs(q.x*uQs[i].w+q.y*uQs[i].z)+(m.g-.5)*3.,u=q.x*uQs[i].z-q.y*uQs[i].w+(m.r-.5)*3.,L=3.1*H0,W=8.+.42*H0; float o=max(v-W-2.,max(-u-L,u-H0*.4)); rim=min(rim,abs(o)); if(o<0.) slab=1.; by=max(by,uQh[i].y*(1.-smoothstep(0.,46.,o))); }
  float bw=max(by,1.-smoothstep(1.,3.3,r/R)),wd=(.007+.026*by*by)*smoothstep(0.,.12,bw),web=abs(n.g+.14*(m.r-.5)-.52),c=1.-smoothstep(wd*.3,wd+1e-4,web); c=max(c*(1.-slab),(1.-smoothstep(.25,1.5,rim))*.9); float s=smoothstep(.10,.62,by+(m.b-.5)*.5);
  return vec4(r<R?max(t,.001):0.,c*step(r,R+1e4),s,slab); }`;
export const keepAlpha = { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, transparent: true };
// tiling noise: R soft, G ridged, B fine, A white
export function noiseTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), rnd = (() => { let s = 12345; return () => (s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296); })();
  const lat = {}; const vn = (x, y, p, k) => { const L = lat[p + '_' + k] ||= Float32Array.from({ length: p * p }, rnd); const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = (i, j) => L[((j % p + p) % p) * p + (i % p + p) % p]; return (a(ix, iy) * (1 - u) + a(ix + 1, iy) * u) * (1 - v) + (a(ix, iy + 1) * (1 - u) + a(ix + 1, iy + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 0, r = 0, f = 0, w = .5, p = 4; for (let o = 0; o < 6; o++, p *= 2, w *= .5) { const q = vn(x / N * p, y / N * p, p, 1); a += q * w; const g = vn(x / N * p, y / N * p, p, 2); r += (1 - Math.abs(g * 2 - 1)) * w; } p = 32; w = .55; for (let o = 0; o < 3; o++, p *= 2, w *= .5) f += vn(x / N * p, y / N * p, p, 3) * w;
    const i = (y * N + x) * 4; d[i] = a * 255; d[i + 1] = r * 255; d[i + 2] = f * 255; d[i + 3] = rnd() * 255;
  }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PRO ? 4 : LITE ? 1 : 8; t.needsUpdate = true; U.uShM.value = shadows(d, N); return t;
}
// The shadows of the clouds. Their coarse, middle and fine shapes all drift along with the same wind, so together they are one picture that is pushed along:
// it is put together here once, instead of being looked up three times for every dot of the land
function shadows(d, N) {
  const M = 1024, o = new Uint8Array(M * M), at = (x, y, c) => { const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy, a = ix & N - 1, b = ix + 1 & N - 1, e = (iy & N - 1) * N, f = (iy + 1 & N - 1) * N; return ((d[(e + a) * 4 + c] * (1 - u) + d[(e + b) * 4 + c] * u) * (1 - v) + (d[(f + a) * 4 + c] * (1 - u) + d[(f + b) * 4 + c] * u) * v) / 255; };
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const X = (x + .5) / M * N, Y = (y + .5) / M * N, n = at(X - .5, Y - .5, 0) * .62 + at(X * 3 - .5, Y * 3 - .5, 0) * .30 + at(X * 12 - .5, Y * 12 - .5, 2) * .08; o[y * M + x] = Math.min(255, Math.max(0, (n - .45) / .17 * 255 + .5)); }
  const t = new T.DataTexture(o, M, M, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 2 : 8; t.needsUpdate = true; return t;
}
