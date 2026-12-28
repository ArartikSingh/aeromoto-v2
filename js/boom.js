// Explosions with real depth. One block of 3D noise is shared by everything here:
//   Boom   two worlds blowing each other apart: a boiling volume of fire and smoke, a shock ring, pieces of crust, burning streams, sparks
//   Burst  a meteor or a car going up near the road: a hot glow, sparks and rocks thrown in arcs
import * as T from '../vendor/three.module.min.js';
import { U, LITE, keepAlpha } from './shared.js';

const ADD = { ...keepAlpha, blendDst: T.OneFactor }, SIZE = LITE ? 40 : 64;
let seed = 91; const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
const ball = () => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };

/* ---- the noise: red = billows, like cauliflower; green, blue = soft clouds; alpha = finer billows. It repeats without a seam ---- */
let tex = null;
function* bake() {
  const N = SIZE, data = [0, 1, 2, 3].map(() => new Float32Array(N ** 3));
  const cells = n => { const p = new Float32Array(n * n * n * 3); for (let i = 0; i < p.length; i++) p[i] = rnd(); return { n, p }; };
  const near = ({ n, p }, x, y, z) => { x *= n; y *= n; z *= n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let m = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = (((Z + k + n) % n * n + (Y + j + n) % n) * n + (X + i + n) % n) * 3, a = X + i + p[o] - x, b = Y + j + p[o + 1] - y, c = Z + k + p[o + 2] - z, d = a * a + b * b + c * c; if (d < m) m = d; } return 1 - Math.min(1, Math.sqrt(m)); };
  const grid = n => { const p = new Float32Array(n * n * n); for (let i = 0; i < p.length; i++) p[i] = rnd(); return { n, p }; };
  const soft = ({ n, p }, x, y, z) => { x *= n; y *= n; z *= n; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const g = (i, j, k) => p[((Z + k) % n * n + (Y + j) % n) * n + (X + i) % n], l = (u, w, t) => u + (w - u) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), a), l(g(0, 1, 0), g(1, 1, 0), a), b), l(l(g(0, 0, 1), g(1, 0, 1), a), l(g(0, 1, 1), g(1, 1, 1), a), b), c); };
  const W = [3, 6, 12].map(cells), F = LITE ? [7, 13].map(cells) : [9, 18].map(cells), G = [3, 7, 15].map(grid), B = [4, 9, 19].map(grid);
  for (let z = 0; z < N; z++) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (z * N + y) * N + x, a = x / N, b = y / N, c = z / N; data[0][o] = near(W[0], a, b, c) * .60 + near(W[1], a, b, c) * .28 + near(W[2], a, b, c) * .12; data[3][o] = near(F[0], a, b, c) * .66 + near(F[1], a, b, c) * .34; data[1][o] = soft(G[0], a, b, c) * .57 + soft(G[1], a, b, c) * .29 + soft(G[2], a, b, c) * .14; data[2][o] = soft(B[0], a, b, c) * .55 + soft(B[1], a, b, c) * .30 + soft(B[2], a, b, c) * .15; } if (z % 3 === 2) yield; }
  const out = new Uint8Array(N ** 3 * 4); for (let c = 0; c < 4; c++) { const d = data[c]; let m = 0, v = 0; for (const q of d) m += q; m /= d.length; for (const q of d) v += (q - m) ** 2; v = Math.sqrt(v / d.length); for (let i = 0; i < d.length; i++) out[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + (d[i] - m) / v * 56)); }
  const t = new T.Data3DTexture(out, N, N, N); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; tex = t; vol.value = t;
}
const vol = { value: null };
export function* fireNoise() { if (!tex) yield* bake(); }
const need = () => { if (!tex) for (const _ of bake()); };

/* ---- how it grows ---- */
export const reach = s => .30 + 3.35 * (1 - Math.exp(-s * .55)) + .05 * s;
const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const biteAt = s => .97 - 1.1 * ss(0, 4.5, s) - 1.15 * ss(3.6, 10.5, s);          // how much of both worlds is gone: 1 nothing, -1 everything

const HEAD = `precision highp sampler3D; uniform sampler3D vol; uniform vec3 center,axis; uniform float seconds,R,bite,clockTime,Rr,sep,power;
float sat(float x){return clamp(x,0.,1.);} float sq(float x){return x*x;}
`;
// is a point behind the fire, seen from the camera?
const HIDE = `float seen(vec3 v){ float D=length(v); vec3 d=v/D; float al=dot(center,d),m=length(d*al-center),q=.80*R; if(m>q) return 1.; float f=al-sqrt(q*q-m*m); return 1.-smoothstep(-.05,.45+.12*R,D-f)*(1.-smoothstep(8.,14.,seconds))*(1.-.5*smoothstep(.55,1.,m/q)); }
`;

const fireVS = `uniform vec3 center; uniform float extent; varying vec3 ray; void main(){ ray=center+position*extent; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.); gl_Position.z=.9999996*gl_Position.w; }`;
// The fire is drawn first, on its own, into a smaller picture with many more steps through the cloud; then it is laid over the view, softened
// between its points. SCREEN is filled in by the game; without it (the test page) the fire is drawn straight into the view.
export const SCREEN = { R: null, size: null };
const layFS = `uniform sampler2D tex; uniform vec2 res,dot2; varying vec3 ray; void main(){ vec2 p=gl_FragCoord.xy/res; vec4 c=texture2D(tex,p+vec2(dot2.x,dot2.y*.4))+texture2D(tex,p+vec2(-dot2.x*.4,dot2.y))+texture2D(tex,p-vec2(dot2.x,dot2.y*.4))+texture2D(tex,p+vec2(dot2.x*.4,-dot2.y)); c*=.25; if(c.a<.002) discard; gl_FragColor=c; }`;
const LAY = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, transparent: true };
const fireFS = steps => HEAD + `varying vec3 ray; uniform vec3 uSun; uniform float hot,erode,thick,squash,own;
float dither(){ return fract(52.982919*fract(dot(gl_FragCoord.xy+5.588*floor(mod(clockTime*60.,64.)),vec2(.06711056,.00583715)))); }
void main(){
  vec3 d=normalize(ray); float s=seconds,along=dot(center,d); vec3 off=d*along-center; float miss=length(off),B=R*1.30,stop=1.e9,tr=1.; vec3 c=vec3(0.);
  /* what is left of the two worlds stands in front of the fire behind them */
  for(int i=0;i<2;i++){ float sd=i==0?-1.:1.; vec3 cc=center+axis*sd*sep; float al=dot(cc,d); vec3 of=d*al-cc; float m2=dot(of,of); if(m2<.998&&al>0.){ float z=sqrt(1.-m2); if(al-z>0.&&-sd*dot(of-d*z,axis)<bite-.03) stop=min(stop,al-z); else if(-sd*dot(of+d*z,axis)<bite-.06) stop=min(stop,al+z); } }
  /* the shock ring, thrown out along the seam */
  vec3 rn=normalize(axis+vec3(.10,.24,.07)); float den=dot(d,rn),rt=1.e9,ra=0.; vec3 rc=vec3(0.);
  if(abs(den)>.001){ rt=dot(center,rn)/den; if(rt<0.||rt>stop) rt=1.e9; else { vec3 q=d*rt-center; float rd=length(q),x=(Rr-rd)/(.50+.42*s); if(x>-.7&&x<2.6&&rd>.3){ vec3 a=q/rd; float st=textureLod(vol,a*3.1+vec3(s*.01),0.).b,fi=textureLod(vol,a*9.7+a.zxy*rd*.03,0.).g,cl=textureLod(vol,q*.31-a*s*.10,0.).a; float tear=smoothstep(.30,.76,st*.42+fi*.33+cl*.25),wide=x+.55*(st-.5)+.30*(cl-.5),lead=smoothstep(-.30,.12,wide)*exp(-max(0.,wide)*4.),body=smoothstep(-.12,.45,wide)*exp(-max(0.,wide)*1.9); ra=(lead*(.05+.55*tear)*exp(-s*1.3)+body*.62*tear*tear*tear)*exp(-s*.42)*smoothstep(.0,.25,s)*smoothstep(.02,.20,abs(den)); rc=mix(vec3(1.7,.42,.06),vec3(.75,1.35,2.6),sat(lead*1.5*exp(-s*1.3)))*(.35+.95*cl); rc+=vec3(1.4,1.2,1.)*lead*tear*exp(-s*.9); ra=sat(ra); } else rt=1.e9; } }
  if(miss<B){ float hc=sqrt(B*B-miss*miss),t0=max(.03,along-hc),t1=min(stop,along+hc);
    if(t1>t0){ float dt=(t1-t0)/${steps}.,t=t0+dt*dither(),pix=.0011; bool wait=rt<1.e8;
      for(int i=0;i<${steps};i++){
        if(wait&&t>rt){ c+=tr*ra*rc; tr*=1.-ra; wait=false; }
        vec3 q=(d*t-center)/R; float ax=dot(q,axis),rr=length(q+axis*ax*squash);
        if(rr<1.34){
          vec4 n0=textureLod(vol,q*.37+vec3(.13,.57,.29)+s*.0045,0.); float dd=1.-rr+(n0.r-.5)*.92+(n0.g-.5)*.34-erode-smoothstep(.92,1.30,rr)*.62;
          if(dd>-.46){
            vec3 w=q*1.27+.26*(n0.gba-.5)+vec3(.41,.07,.83)-q*s*.012; float l=log2(max(1.,${SIZE}.*1.27/R*t*pix)); vec4 n1=textureLod(vol,w,l),n2=textureLod(vol,w*3.9+n1.gba*.30+s*.013,l+1.96);
            dd+=(n1.r-.5)*.62+(n2.r-.5)*.27+(n2.a-.5)*.10;
            if(dd>0.){
              float a=1.-exp(-smoothstep(0.,.17,dd)*thick*dt/R);
              float h=hot+(n1.b-.5)*1.55+(n0.b-.5)*1.25+(n2.g-.5)*.62-rr*.60+dd*.16,sh=1.;
              ${LITE ? '' : 'vec3 up=q/max(.05,rr); float nb=textureLod(vol,w-up*.085,l).r; sh=.26+1.45*sat(.5+(n1.r-nb)*3.1);'}
              float k=sat(h); vec3 e=vec3(2.25,.36,.028)*k*k+vec3(2.1,1.15,.34)*sq(sq(k))*k*k*k;
              e+=vec3(.9,.20,.022)*exp(-rr*3.)*sat(hot)*.7;
              vec3 smoke=vec3(.040,.026,.022)*(.35+n2.r)+vec3(.050,.062,.088)*sat(dot(q/max(.05,rr),uSun)*.7+.25)*(.4+n1.r);
              c+=tr*a*(e+smoke)*sh; tr*=1.-a; if(tr<.018) break;
            }
          }
        }
        t+=dt;
      }
      if(wait){ c+=tr*ra*rc; tr*=1.-ra; } rt=1.e9;
    }
  }
  if(rt<1.e8){ c+=tr*ra*rc; tr*=1.-ra; }
  /* the heart, the glassy wave in front, and the first white flash */
  float face=step(0.,along),A=1.-tr,shell=exp(-abs(miss-Rr*.72)*(7./(1.+.4*s)))*exp(-s*.95)*face*step(stop,1.e8),heart=exp(-miss*(3.1/max(.4,R*.55)))*exp(-s*.34)*smoothstep(0.,.3,along)*step(stop,1.e8),flash=exp(-s*13.);
  vec3 g=vec3(2.3,.95,.26)*heart*(.18+.6*tr)+vec3(.35,.8,1.6)*shell*.42+vec3(10.,8.4,6.4)*flash*exp(-miss*.5); c+=g; A=max(A,sat(heart*.75+shell*.4+flash*5.));
  if(A<.003) discard; float f=1.-smoothstep(12.8,17.4,s); gl_FragColor=vec4(min(vec3(13.),c/A),A*f); if(gl_FragColor.a<.002) discard; if(own>.5) gl_FragColor.rgb*=gl_FragColor.a;
}`;

/* ---- pieces of both worlds: crust on one side, molten on the other ---- */
const rockVS = HEAD + HIDE + `uniform float metres,extra; attribute vec4 aN,aD; varying vec3 vW,vL,vO; varying vec4 vK; varying float vB;
mat3 spin(vec3 a,float t){ float c=cos(t),s=sin(t),k=1.-c; return mat3(c+a.x*a.x*k,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.y*a.z*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }
void main(){
  float sd=aD.w>.5?1.:-1.,cut=-sd*dot(aN.xyz,axis),t0=cut>-.13?.15+(.97-cut)*3.4:4.+(-.13-cut)*5.6,age=max(0.,seconds-t0*(aD.z>.90?.25:1.)),big=aN.w;
  vec3 at=axis*sd*sep+aN.xyz*(.95-big*.5),go=normalize(at+aN.xyz*.35+.25*(fract(aD.xyz*7.3)-.5)); float sp=(.16+.62*aD.x*aD.x)*(1.+1.9*exp(-big*26.));
  if(aD.z>.90){ big=min(big,.055); vec3 e=normalize(-center),x=normalize(cross(e,vec3(.12,1.,.2))),y=cross(x,e); go=normalize(e*1.4+x*(aD.x-.5)*1.7+y*(aD.y-.5)*1.5); sp=2.2+2.6*aD.x; }
  float far=(1.-exp(-age*.11))/.11; vec3 v=center+at+go*sp*far*power; vec3 ax=normalize(fract(aD.yzx*5.7)-.5+vec3(.01)); mat3 m=spin(ax,aD.y*40.+age*(.10+.55*aD.x)*(1.+exp(-big*30.)*2.));
  vB=big; vL=position; vO=transpose(m)*aN.xyz; vW=v+m*position*big*smoothstep(0.,.7,age); vK=vec4(aD.w>.5?1.:0.,age,seen(v),aD.x*9.+aD.y); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vW*metres,1.);
}`;
const rockFS = HEAD + `uniform vec3 uSun,skinA,skinB,skinC,skinD; varying vec3 vW,vL,vO; varying vec4 vK; varying float vB;
void main(){ if(vK.z<.02) discard; vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); n*=dot(n,vW)>0.?-1.:1.; vec4 t=texture(vol,vL*.33+vK.w),f=texture(vol,vL*1.15+vK.w); vec4 z=texture(vol,vL*3.7+vK.w*2.); n=normalize(n*.80+(t.gba-.5)*1.1+(f.gba-.5)*1.25+(z.gba-.5)*.9);
  float o=dot(vL,vO)+.35*(t.r-.5),skin=smoothstep(.36,.52,o),s=seconds,cool=exp(-vK.y*(.13+.30*exp(-vB*26.)))*(1.-smoothstep(9.,15.,s)); vec3 rock=mix(vec3(.014,.011,.010),vec3(.115,.082,.064),f.r*.6+z.r*.4)*(.55+.45*sin(o*26.+t.g*9.))*(.35+z.a);
  vec3 land=vK.x>.5?mix(skinC,skinD,smoothstep(.38,.62,t.b)):mix(skinA,skinB,smoothstep(.38,.62,t.b)); vec3 a=mix(rock,land*(.20+.7*f.g+.55*z.r),skin);
  vec3 L=center-vW; float D=length(L); float g=max(0.,dot(n,L/D)); vec3 c=a*(vec3(1.25,1.3,1.5)*max(0.,dot(n,uSun))+vec3(5.2,1.45,.28)*g*cool/(.6+D*D*.16)+vec3(.02,.025,.04));
  float crack=smoothstep(.16,.0,abs(f.a-.52)+.4*skin),under=1.-smoothstep(-.75,.30,o); c+=vec3(3.6,.60,.045)*cool*(crack*(.16+1.1*under)*(.3+z.r)+under*under*(.10+.55*t.a*f.r));
  c+=vec3(.12,.22,.45)*pow(1.-abs(dot(n,normalize(vW))),3.)*skin*.5; gl_FragColor=vec4(c,vK.z*(1.-smoothstep(13.,17.,s))*smoothstep(.0,.15,vK.y)); if(gl_FragColor.a<.01) discard; }`;

/* ---- burning streams: a hot head, fire behind it, then smoke ---- */
const streamVS = HEAD + HIDE + `attribute vec4 aS,aT; varying vec4 vS; varying vec2 vP; varying float vA;
vec3 way(float x,vec3 b){ return aS.xyz*x+b*aT.z*x*x*.030+b.yzx*.012*sin(x*4.+aT.w*40.)*x; }
void main(){ float age=seconds-aS.w,fly=.45+aT.x*power*(1.-exp(-max(0.,age)*.46)),tail=fly*mix(.10,.80,sat(age/8.)),y=position.y,x=mix(tail,fly,y); vec3 b=normalize(cross(aS.xyz,vec3(.31,.87,.38))),p=center+way(x,b),q=center+way(x+.03,b),l=normalize(cross(q-p,p)+vec3(1.e-7)); float w=aT.y*(.30+1.5*sq(1.-y))*(.65+.16*max(0.,age))*smoothstep(1.02,.90,y)+.0009*length(p);
  p+=l*position.x*w; vS=vec4(position.x,y,aT.w,age); vP=vec2(x,fly); vA=age>0.?seen(p):0.; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.); gl_Position.z=.9999993*gl_Position.w; }`;
const streamFS = HEAD + `varying vec4 vS; varying vec2 vP; varying float vA; void main(){ float e=1.-vS.x*vS.x,y=vS.y,age=vS.w; vec4 n=texture(vol,vec3(vS.x*.16+vS.z*7.,vP.x*.62-age*.03,vS.z*3.+age*.02)),f=texture(vol,vec3(vS.x*.5+vS.z*3.,vP.x*2.1-age*.10,vS.z*9.));
  float d=smoothstep(.30,.72,e*.75+(n.r-.5)*.75+(f.r-.5)*.40),h=sat(y*1.25-.30+(n.b-.5)*.8+(f.g-.5)*.4-age*.045); vec3 c=mix(vec3(.050,.036,.032)*(.5+n.r),vec3(2.4,.42,.036),h*h)+vec3(3.6,1.9,.7)*pow(sat(y*1.02),18.)*exp(-age*.16);
  float a=d*vA*smoothstep(0.,.35,y)*smoothstep(0.,.5,age)*(1.-smoothstep(6.,13.,age))*mix(.62,1.,h); if(a<.004) discard; gl_FragColor=vec4(c,a); }`;

const sparkVS = HEAD + HIDE + `attribute vec4 aS,aT; varying vec4 vS; float go(float t){ return .35+aS.w*power*(1.-exp(-max(0.,t)*aT.z)); }
void main(){ float t=seconds-aT.x; vec3 w=.10*vec3(sin(t*1.3+aT.w*50.),sin(t*1.7+aT.w*90.),sin(t*1.1+aT.w*20.)); vec3 a=center+aS.xyz*go(t)+w*sat(t*.3),b=center+aS.xyz*go(t-.05-.10*aT.w)+w*sat(t*.3); vec3 m=(a+b)*.5; float D=length(m); vec3 l=normalize(cross(a-b,m)+vec3(1.e-7)),u=cross(l,m/D); float px=.00075*D*(.6+1.7*aT.y); vec3 p=mix(b,a,position.y*.5+.5)+l*position.x*px+u*position.y*px; float life=sat(1.-t/(3.5+11.*aT.w)); vS=vec4(position.xy,t>0.?seen(m)*life:0.,aT.w); gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.); gl_Position.z=.9999992*gl_Position.w; }`;
const sparkFS = HEAD + `varying vec4 vS; void main(){ float a=vS.z*(1.-smoothstep(.3,1.,abs(vS.x)))*(1.-smoothstep(.75,1.,abs(vS.y))); a*=.55+.45*sin(clockTime*(9.+30.*vS.w)+vS.w*99.); if(a<.004) discard; gl_FragColor=vec4(mix(vec3(3.2,.55,.05),vec3(5.,3.2,1.4),vS.z*vS.z),a); }`;

const quad = (w = 1, h = 1) => { const g = new T.PlaneGeometry(2, 2, w, h); return g; };
function lumps() {                                                                 // a few hundred faces, broken like rock
  const g = new T.IcosahedronGeometry(1, LITE ? 1 : 3), p = g.attributes.position, cuts = [...Array(9)].map(() => [...ball(), .52 + .34 * rnd()]); const h = (x, y, z) => { const s = Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5; return s - Math.floor(s); };
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + .22 * (h(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) - .5); x *= k; y *= k * .72; z *= k; for (const [a, b, c, d] of cuts) { const e = x * a + y * b + z * c - d; if (e > 0) { x -= a * e; y -= b * e; z -= c * e; } } p.setXYZ(i, x, y, z); } return g;
}
let rockGeo = null; const inst = (g, n, make) => { const q = new T.InstancedBufferGeometry(); q.index = g.index; q.setAttribute('position', g.attributes.position); q.instanceCount = n; const A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [a, b] = make(i); A.set(a, i * 4); B.set(b, i * 4); } return [q, A, B]; };
const SKIN = [[[.055, .19, .040], [.020, .10, .24]], [[.030, .022, .022], [.20, .060, .022]], [[.52, .33, .18], [.70, .55, .36]], [[.50, .72, .88], [.10, .32, .52]], [[.24, .035, .42], [.07, .02, .16]], [[.62, .24, .075], [.30, .10, .035]]];

export class Boom {
  constructor(scene, small = false) {
    need(); const n = (a, b, c, d) => LITE ? small ? d : c : small ? b : a, u = this.u = { vol, center: { value: new T.Vector3() }, axis: { value: new T.Vector3(1, 0, 0) }, extent: { value: 2 }, seconds: { value: 0 }, R: { value: 1 }, Rr: { value: 1 }, bite: { value: 1 }, sep: { value: .96 }, power: { value: 1 }, metres: { value: 1 }, clockTime: { value: 0 }, hot: { value: 1 }, erode: { value: 0 }, thick: { value: 9 }, squash: { value: 0 }, own: { value: 0 }, tex: { value: null }, res: { value: new T.Vector2(1, 1) }, dot2: { value: new T.Vector2() }, uSun: U.uSun }; for (const k of 'ABCD') u['skin' + k] = { value: new T.Vector3() };
    const add = (g, vertexShader, fragmentShader, order, o) => { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, depthWrite: false, ...o })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m; }, put = ([g, A, B], a, b) => { g.setAttribute(a, new T.InstancedBufferAttribute(A, 4)); g.setAttribute(b, new T.InstancedBufferAttribute(B, 4)); return g; };
    const flat = k => { const a = ball(); a[0] *= k; const l = Math.hypot(...a); return a.map(x => x / l); };                // more of it leaves along the seam than through the worlds
    this.all = [
      this.fire(add, SCREEN.R ? n(46, 24, 20, 11) : n(26, 14, 9, 6)),
      add(put(inst(rockGeo ||= lumps(), n(330, 110, 110, 40), i => [[...ball(), i < n(16, 7, 8, 4) ? .17 + .17 * rnd() : .012 + .10 * rnd() ** 4], [rnd(), rnd(), rnd(), rnd()]]), 'aN', 'aD'), rockVS, rockFS, -69, { ...keepAlpha, depthWrite: true }),
      add(put(inst(quad(1, LITE ? 14 : 30).translate(0, 1, 0).scale(1, .5, 1), n(84, 34, 30, 14), i => [[...flat(.75), rnd() < .72 ? .1 + .5 * rnd() : 1 + 4.5 * rnd()], [2.2 + 4.6 * rnd() ** 1.6, .045 + .13 * rnd() ** 2, (rnd() - .5) * 2, rnd()]]), 'aS', 'aT'), streamVS, streamFS, -68, { side: T.DoubleSide, ...keepAlpha }),
      add(put(inst(quad(), n(3000, 700, 620, 180), i => [[...flat(.85), 1.4 + 8 * rnd() ** 2.2], [rnd() < .6 ? .3 * rnd() : 6 * rnd(), rnd() ** 3, .16 + .5 * rnd(), rnd()]]), 'aS', 'aT'), sparkVS, sparkFS, -67, { side: T.DoubleSide, ...ADD }),
    ];
  }
  fire(add, steps) {
    const g = new T.SphereGeometry(1, 24, 16); if (!SCREEN.R) return add(g, fireVS, fireFS(steps), -70, { side: T.BackSide, ...keepAlpha });
    this.u.own.value = 1; this.own = new T.Scene(); this.ball = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: fireVS, fragmentShader: fireFS(steps), depthWrite: false, depthTest: false, side: T.BackSide, blending: T.NoBlending })); this.ball.frustumCulled = false; this.own.add(this.ball);
    return add(g, fireVS, layFS, -70, { side: T.BackSide, ...LAY });
  }
  // the small picture of the fire, made just before the view is drawn
  paint(cam) {
    const R = SCREEN.R, [W, H] = SCREEN.size(), k = LITE ? .5 : .55, w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k)), u = this.u; if (!this.rt) this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    u.tex.value = null; u.res.value.set(W, H); u.dot2.value.set(.62 / w, .62 / h); const was = R.getRenderTarget(), c = R.getClearColor(new T.Color()), a = R.getClearAlpha(); R.setRenderTarget(this.rt); R.setClearColor(0, 0); R.clear(true, false, false); this.ball.position.copy(cam.position); R.render(this.own, cam); R.setRenderTarget(was); R.setClearColor(c, a); u.tex.value = this.rt.texture;
  }
  set visible(v) { for (const m of this.all) m.visible = v; }
  update(s, t, cam, { pos, r, a = 0, b = 1 }, axis, o = {}) {
    const u = this.u, R = o.R ?? reach(s); u.sep.value = o.sep ?? .96; u.power.value = o.power ?? 1; u.center.value.copy(pos).multiplyScalar(1 / Math.max(1e-4, r)); u.axis.value.copy(axis); u.seconds.value = s; u.clockTime.value = t; u.metres.value = r; u.R.value = R; u.Rr.value = o.Rr ?? .9 + 2.15 * s ** .86; u.bite.value = o.bite ?? biteAt(s);
    u.hot.value = 1.26 - .42 * ss(0, 1.8, s) - .62 * ss(3, 12.5, s); u.erode.value = .86 * ss(5.5, 17, s); u.thick.value = 10 - 5 * ss(5, 16, s); u.squash.value = o.squash ?? .75 * (1 - ss(.4, 5, s)); u.hot.value += o.hot || 0; u.erode.value += o.erode || 0; u.extent.value = Math.max(R * 1.34, s < 13 ? Math.min(26, u.Rr.value + .5) : 0);
    const A = SKIN[a] || SKIN[0], B = SKIN[b] || SKIN[1]; u.skinA.value.set(...A[0]); u.skinB.value.set(...A[1]); u.skinC.value.set(...B[0]); u.skinD.value.set(...B[1]); for (const m of this.all) m.position.copy(cam.position); if (this.own && this.all[0].visible) this.paint(cam);
  }
}

/* ---- near the road ---- */
const MANY = 10, SP = LITE ? 26 : 64, RO = LITE ? 8 : 22;
const nearVS = part => `uniform vec4 uP[${MANY}]; uniform float uA[${MANY}]; attribute vec4 aS,aT; varying vec4 vS; varying vec3 vW,vL; varying float vH;
void main(){ int i=int(aS.w); vec4 P=uP[i]; float t=uA[i],s=P.w; vS=vec4(position.xy,t,aT.w); vL=position; vW=vec3(0.); vH=0.; if(t<0.||s<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  ${part === 'glow' ? 'vec4 p=viewMatrix*vec4(P.xyz+vec3(0.,s*.35,0.),1.); p.xy+=position.xy*s*3.4*(.6+t); gl_Position=projectionMatrix*p; vec4 q=projectionMatrix*vec4(p.xy,min(p.z+s*1.3,-.4),1.); gl_Position.z=q.z/q.w*gl_Position.w; vH=exp(-t*5.5)*smoothstep(4.,30.,-p.z);'
    : 'vec3 d=normalize(aS.xyz+vec3(0.,.55,0.)); float sp=s*(.9+3.6*aT.x),k=(1.-exp(-t*1.5))/1.5; vec3 a=P.xyz+d*sp*k-vec3(0.,s*.55*t*t,0.);' + (part === 'spark'
      ? 'float k2=(1.-exp(-(t-.035)*1.5))/1.5; vec3 b=P.xyz+d*sp*k2-vec3(0.,s*.55*sq(t-.035),0.); vec3 e=a-cameraPosition; float D=length(e); vec3 l=normalize(cross(a-b,e)+vec3(1.e-6)); float w=max(.0013*D,.0045*s*(.5+aT.y)); vec3 p=mix(b,a,position.y*.5+.5)+l*position.x*w; vH=clamp(1.-t/(.5+1.1*aT.z),0.,1.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);'
      : 'float c=cos(t*(3.+9.*aT.y)+aT.w*9.),n=sin(t*(3.+9.*aT.y)+aT.w*9.); mat3 m=mat3(c,n,0.,-n,c,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,c,n,0.,-n,c); vec3 p=a+m*position*s*(.018+.075*aT.z*aT.z*aT.z); vW=p; vH=exp(-t*1.1); if(t>2.2){ gl_Position=vec4(2.,2.,2.,1.); return; } gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);')}
}`.replace('uniform vec4 uP', 'float sq(float x){return x*x;} uniform vec4 uP');
export class Burst {
  constructor(G) {
    need(); this.b = [...Array(MANY)].map(() => ({ p: new T.Vector3(), s: 0, t: 9 })); this.k = 0; const u = this.u = { vol, uP: { value: this.b.map(() => new T.Vector4()) }, uA: { value: this.b.map(() => -1) }, uSun: U.uSun };
    const add = (g, n, part, fragmentShader, o, order) => { const [q, A, B] = inst(g, MANY * n, i => [[...ball(), i / n | 0], [rnd(), rnd(), rnd(), rnd()]]); q.setAttribute('aS', new T.InstancedBufferAttribute(A, 4)); q.setAttribute('aT', new T.InstancedBufferAttribute(B, 4)); const m = new T.Mesh(q, new T.ShaderMaterial({ uniforms: u, vertexShader: nearVS(part), fragmentShader: 'precision highp sampler3D; uniform sampler3D vol; uniform vec3 uSun; varying vec4 vS; varying vec3 vW,vL; varying float vH;' + fragmentShader, ...o })); m.frustumCulled = false; m.renderOrder = order; G.add(m); };
    add(rockGeo ||= lumps(), RO, 'rock', 'void main(){ vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); n*=dot(n,vW-cameraPosition)>0.?-1.:1.; vec4 f=texture(vol,vL*.7+vS.w); vec3 c=vec3(.10,.085,.085)*(.4+f.r)*(.15+1.3*max(0.,dot(n,uSun)))+vec3(4.6,1.,.10)*vH*(.10+smoothstep(.17,0.,abs(f.a-.5))); gl_FragColor=vec4(c,.75); }', {}, 1);
    add(quad(), 1, 'glow', 'void main(){ float r=length(vS.xy),a=vH*sq2(1.-min(1.,r)); if(a<.004) discard; gl_FragColor=vec4(vec3(2.6,.85,.17),a*.5); }'.replace('void main', 'float sq2(float x){return x*x*x;} void main'), { ...ADD, depthWrite: false }, 6);
    add(quad(), SP, 'spark', 'void main(){ float a=vH*(1.-smoothstep(.35,1.,abs(vS.x)))*smoothstep(-1.,.6,vS.y); if(a<.01) discard; gl_FragColor=vec4(mix(vec3(3.4,.6,.05),vec3(5.,3.6,1.8),vH*vH),a); }', { ...ADD, depthWrite: false, side: T.DoubleSide }, 9);
  }
  fire(p, s) { const b = this.b[this.k = (this.k + 1) % MANY]; b.p.copy(p); b.s = s; b.t = 0; }
  clear() { for (const b of this.b) b.t = 9; }
  update(dt, org) { this.b.forEach((b, i) => { b.t += dt; const on = b.t < 2.4; this.u.uA.value[i] = on ? b.t : -1; if (on) this.u.uP.value[i].set(b.p.x - org.x, b.p.y - org.y, b.p.z - org.z, b.s); }); }
}
// a round fireball on a flat card: a few slices of the same noise, for the puffs near the road
export const PUFF = `precision highp sampler3D; uniform sampler3D vol; varying vec2 q; varying float vS; varying vec4 vV; void main(){ float k=vV.x,r2=dot(q,q); if(r2>1.) discard; float tr=1.; vec3 c=vec3(0.),o=vec3(vV.y,vV.y*1.7,vV.y*.6),up=vec3(0.,-k*.22,0.);
  float z0=sqrt(1.-r2),dn=.3+.4*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))); vec4 f=texture(vol,vec3(q*1.5,z0*1.1)+o+up*2.); for(int i=0;i<${LITE ? 3 : 5};i++){ float z=z0*(1.-(float(i)+dn)*${LITE ? '.5' : '.34'}); vec3 p=vec3(q,z); vec4 n=textureLod(vol,p*.52+o+up+(f.gba-.5)*.10,0.); float rr=length(p),d=1.-rr*1.12+(n.r-.5)*1.05+(f.r-.5)*.42-k*k*.95; if(d<=0.) continue; float a=smoothstep(0.,.22,d)*.82,h=1.22-k*1.65-vV.z-rr*.55+(n.b-.5)*1.5+(f.g-.5)*.9,e=clamp(h,0.,1.); vec3 g=vec3(2.5,.42,.036)*e*e+vec3(2.9,1.6,.55)*pow(e,7.)+vec3(.050,.036,.034)*(.4+n.r); c+=tr*a*g*(.30+1.3*f.r); tr*=1.-a; if(tr<.03) break; }
  float A=1.-tr; if(A<.01) discard; gl_FragColor=vec4(c/A,A*vS*(1.-smoothstep(.72,1.,k))); if(gl_FragColor.a<.004) discard; }`;
export const VOL = vol;
