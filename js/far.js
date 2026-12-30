// The backdrop: sky, sea, farmland, arch walls, balloons and clouds. Nothing here is a painting: each thing stands at a
// real place from terrain.js and is swapped for the solid version when you get within SPLIT metres.
import * as T from '../vendor/three.module.min.js';
import { cake, piece, Pick } from './cull.js';
import { U, SKY, SPLIT, slim, keepAlpha, dropY, LITE, PRO, sendStrips } from './shared.js';
import { wave, grown, raw, GRADE, CZ, BAY, relief, REL, wallOn, hash, balloonAt, wallBefore, wallZ } from './terrain.js';
import { MountainPass, Waterfront } from './pass.js';
import { RULES } from './worlds.js';
import { Cumulus } from './cumulus.js';
const MAP = 512, CELL = 130, NW = 4;
const VS = `#define VERT\n${SKY}`, pos4 = `gl_Position=projectionMatrix*viewMatrix*vec4(rel+uCam,1.);`;
const ELEV = `float elev(vec2 w){ return bioAt(w).r; }`;

// Each cloud owns one reusable draw record. Most neighbours keep their order
// between frames, so repair the old order instead of sorting a fresh copy.
const card = () => ({ d: 0, x: 0, y: 0, z: 0, w: 0, t: 0, f: 0, a: 0, id: 0, o: 1, stamp: 0, order: 0, listed: false });
const farther = (a,b) => b.d-a.d || a.order-b.order;
const len = (x,z) => Math.sqrt(x*x+z*z);
const unit = x => Math.max(0, Math.min(1,x));
function queue(C,q,d,x,y,z,w,t,f,a) {
  if (!q.listed) { C.list.push(q); q.listed=true; }
  q.stamp=C.frame; q.order=C.order++; q.d=d; q.x=x; q.y=y; q.z=z;
  q.w=w; q.t=t; q.f=f; q.a=a; q.o=1; q.id=0;
  return q;
}
function upload(C,got) {
  const L=C.list;
  let n=0;
  for(let i=0;i<L.length;i++){
    const q=L[i];
    if(q.stamp===C.frame){
      q.a*=q.id ? (got.get(q.id) ?? q.o) : q.o;
      if(q.a>.004){ L[n++]=q; continue; }
    }
    q.listed=false;
  }
  L.length=n;
  let shifts=0;
  for(let i=1;i<n;i++){
    const q=L[i]; let j=i;
    while(j && farther(L[j-1],q)>0){ L[j]=L[j-1]; j--; }
    L[j]=q;
    if((shifts+=i-j)>n*2){ L.sort(farther); break; } // first frame or teleport
  }
  let i=0;
  for(let k=Math.max(0,n-C.n);k<n;k++,i++){
    const q=L[k];
    C.A.setXYZW(i,q.x,q.y,q.z,q.w); C.B.setXYZW(i,q.t,q.f,q.a,0);
  }
  C.g.instanceCount=i;
  if(i) C.A.needsUpdate=C.B.needsUpdate=true;
}
function wrap(x){ return x-52000*Math.floor(x/52000)-26000; }

export class Far {
  constructor(scene, near, A) {
    this.fillStrip = () => this.updateMap(U.uCW.value.x,U.uCW.value.y);
    this.setCell = (i,j) => {
      const k=((j & (MAP-1))*MAP+(i & (MAP-1)))*4, h=this.half, hf=T.DataUtils.toHalfFloat;
      h[k]=hf(relief(i*CELL,j*CELL)); h[k+1]=hf(REL.sand); h[k+2]=hf(REL.snow-REL.wood); h[k+3]=hf(REL.peak);
    };
    this.scene = scene; this.near = near; this.A = A;
    const srgb = t => { t.colorSpace = T.SRGBColorSpace; return t; }, rep = t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = PRO ? 6 : LITE ? 2 : 16; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
    rep(A.skytile); rep(srgb(A.wall)); A.clouds.anisotropy = LITE && !PRO ? 1 : 4; A.clouds.premultiplyAlpha = false;
    this.half = new Uint16Array(MAP * MAP * 4); this.mapT = new T.DataTexture(this.half, MAP, MAP, T.RGBAFormat, T.HalfFloatType); this.mapT.wrapS = this.mapT.wrapT = T.RepeatWrapping; this.mapT.minFilter = this.mapT.magFilter = T.LinearFilter; this.mc = null;
    U.uMap.value = this.mapT; this.u = { ...U, uTile: { value: A.skytile }, uWallT: { value: A.wall }, uCl: { value: A.clouds }, uRise: { value: 0 }, uMoon: { value: 0 }, uHo: { value: Array.from({ length: 6 }, () => new T.Vector4()) } }; this.gaps = Array.from({ length: 6 }, () => ({ p: new T.Vector3(), r: 0 })); this.gi = 0;
    this.pass = new MountainPass(near); this.waterfront = new Waterfront(near); this.sky(); this.land(); this.walls(); this.balloons(); this.clouds();
  }
  mat(v, f, o = {}, u = this.u) { return new T.ShaderMaterial({ uniforms: u, vertexShader: VS + v, fragmentShader: SKY + f, ...o }); }
  sky() {
    const g = new T.SphereGeometry(1, 48, 32), m = this.mat(`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(vec3(position.x,position.y+uLev.y*position.z,position.z)*1000.,1.); gl_Position=p.xyww; }`, `
      varying vec3 vD; uniform sampler2D uTile; uniform float uMoon;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float s=dot(d,uSun);
        // high thin cloud, swept into long arcs around the sun
        float cir=0.; if(d.y>.02 && uNight<1.){ vec2 q=d.xz/(d.y+.16); vec2 sq=uSun.xz/(uSun.y+.16); vec2 r=q-sq*1.0; float rl=length(r); float an=atan(r.y,r.x),seam=smoothstep(.03,.42,3.14159-abs(an));
        vec2 w=q*.055+vec2(uT*.0006,0.); vec2 wp=texture2D(uNoise,w).rg-.5; vec2 ar=vec2(an*.42+rl*.10,rl*.30)+wp*.55; float ci=texture2D(uNoise,ar*vec2(.55,1.9)).g*.62+texture2D(uNoise,ar*vec2(1.6,6.2)+wp).r*.5; float th=texture2D(uNoise,q*.028+.3).r;
        cir=smoothstep(.66,1.02,ci+.42*(th-.5)+.10*exp(-rl*.5))*smoothstep(.02,.20,d.y)*(1.-uNight)*seam; float filament=seam*smoothstep(.30,.72,texture2D(uNoise,vec2(an*.31+rl*.06,rl*.92)+wp*.30).r*.62+texture2D(uNoise,vec2(an*.9,rl*2.7)+wp*.5).g*.38);
        float curl=sin(52.*(d.y+.22*d.x-.29*d.x*d.x)+wp.x*9.+wp.y*5.); float sweep=smoothstep(.44,.72,texture2D(uNoise,vec2(d.x*.23+.31,d.y*.55+.12)+wp*.12).b*.75+filament*.25);
        c+=uSunC*.052*pow(.5+.5*curl,4.)*sweep*smoothstep(.08,.30,d.y)*(1.-smoothstep(.55,.85,d.y))*(1.-uNight);
        cir*=.12+.86*filament;
        c=mix(c,uSunC*.32+uAmb*.42,cir); }
        float horizon=1.-smoothstep(0.,.19,max(d.y,0.));
        c+=mix(vec3(.015,.045,.050),vec3(.24,.115,.045),uGold)*horizon*(1.-uNight);
        c+=uSunC*pow(max(s,0.),72.)*.004;
        c+=(uSunC*.5)*cir*pow(max(s,0.),8.)*.35;
        // rows of small moonlit cloud
        if(d.y>.015 && uNight+uGold>.01){ vec2 t=d.xz/(max(d.y,0.)+.075); vec2 uv=vec2(t.x*.42+t.y*.22,t.y*.62-t.x*.12)*.36+vec2(0.,uT*.0011); vec4 a=texture2D(uTile,uv); vec4 a2=texture2D(uTile,uv*1.7+.37);
          vec4 cv=texture2D(uNoise,uv*.09+vec2(.2,uT*.0002)); float den=a.r*smoothstep(.30,.52,cv.r+.12); den=max(den,a2.r*.55*smoothstep(.46,.60,cv.g*.6+cv.b*.4)); float lt=mix(a.b,a.g,smoothstep(-.5,.5,(uSun.x-d.x)*1.2)); float fr=smoothstep(.015,.10,d.y)*max(uNight,uGold*.55);
          vec2 sg=d.xz/(d.y+.55)*150.; vec2 si=floor(sg); vec3 sr=fract(vec3(si.xyx)*.1031); sr+=dot(sr,sr.yzx+33.33); float sh=fract((sr.x+sr.y)*sr.z); float st=step(.985,sh)*smoothstep(.30,.0,length(fract(sg)-.5))*smoothstep(.05,.4,d.y)*uNight; c+=vec3(.7,.85,1.)*st*(.25+.9*fract(sh*371.))*(1.-den);
          vec3 lit=mix((uSunC*(lt*.50+.02)+uAmb*(.30+.35*lt))*(1.+1.2*pow(max(s,0.),14.)),(vec3(.055,.22,.95)*lt*.62+vec3(.004,.022,.16))*(1.+1.9*pow(max(s,0.),10.))+vec3(.5,.6,.7)*lt*pow(max(s,0.),40.),uNight); c=mix(c,lit,den*fr*.95); }
        // a closed sky: heavy cloud rolling over you, shafts of rain under it, lightning inside it
        float shut=0.; if(d.y>-.03 && uCloudy>.01){ float hh=max(d.y,0.); vec2 cp=d.xz/(hh+.10),cq=cp*.052+vec2(uT*.0030,uT*.0016); vec2 cw=texture2D(uNoise,cq*.6).rg-.5; float c1=texture2D(uNoise,cq+cw*.22).r,c2=texture2D(uNoise,cq*2.6+cw*.5+uT*.0022).g,c3=texture2D(uNoise,cq*7.+cw).b,cn=c1*.56+c2*.32+c3*.12; vec2 sdir=normalize(uSun.xz+1e-4)*.045; float cu=texture2D(uNoise,cq+cw*.22+sdir).r*.56+texture2D(uNoise,cq*2.6+cw*.5+uT*.0022+sdir*2.).g*.32+c3*.12;
          shut=smoothstep(.70-.66*uCloudy,.86-.60*uCloudy,cn)*smoothstep(-.03,.015,d.y); float cl=clamp((cn-cu)*4.2+.40,0.,1.); vec3 dk=mix(uZen*1.05,uMid,.42),lt=mix(uMid,uHor,.72)*1.08+uSunC*.10*pow(max(s,0.),4.); vec3 cc=mix(dk,lt,smoothstep(.12,.88,cl)*.80+.20*smoothstep(.0,.16,.16-hh)); cc=mix(cc,cc*.86,step(.5,fract(cl*3.))*uToon*.35);
          float near=max(dot(d,uBoltD),0.); cc+=vec3(.75,.85,1.25)*uBolt*(.10+.9*pow(near,5.))*(.35+cn); c=mix(c,cc,shut*min(1.,uCloudy*1.5));
          float az=atan(d.x,-d.z),sh=smoothstep(.50,.72,texture2D(uNoise,vec2(az*.85+d.y*.55+uT*.004,.31)).r)*uRainK*smoothstep(-.02,.02,d.y)*(1.-smoothstep(.10,.27,d.y)); c=mix(c,uMid*.78+uHor*.10,sh*.62*(.75+.25*texture2D(uNoise,vec2(az*9.+d.y*3.,d.y*.6)).g)); }
        // a rainbow, across the way you ride
        if(d.y>-.01 && uBow>.01){ vec3 bd=normalize(vec3(.42,-.30,-.86)); float ba=acos(clamp(dot(d,bd),-1.,1.)); float bx=(ba-.70)/.062; vec3 bc=clamp(vec3(1.-abs(bx-.86)*2.3,1.-abs(bx-.52)*2.5,1.-abs(bx-.18)*2.5),0.,1.)+vec3(.35,0.,.45)*max(0.,1.-abs(bx-.02)*5.); float b2=(.86-ba)/.09; vec3 bc2=clamp(vec3(1.-abs(b2-.86)*2.3,1.-abs(b2-.52)*2.5,1.-abs(b2-.18)*2.5),0.,1.); c+=(bc*.46+bc2*.10+.05*step(ba,.70))*uBow*smoothstep(-.01,.05,d.y)*(uSunC*.22+uAmb*.35); }
        // sun or moon
        float sd=acos(clamp(s,-1.,1.)); if(uMoon<.5){ c+=uSunC*((1.-smoothstep(.014,.019,sd))*16.*(1.-shut)*(1.-uDustK)+.045/(sd*14.+.05)*uGlow*.26); }
        else { if(sd<.028){ float k=1.-smoothstep(.026,.028,sd); vec3 sx=normalize(cross(vec3(0.,1.,0.),uSun)),sy=cross(uSun,sx); vec2 mp=vec2(dot(d,sx),dot(d,sy))/.022; float cr=texture2D(uNoise,mp*.11+.2).r; c=mix(c,vec3(2.1,2.15,2.0)*(.62+.62*smoothstep(.35,.62,cr)),k*(1.-shut)); } c+=uSunC*(.056/(sd*9.+.06))*.48; }
        if(uDustK>.004){ float dn=texture2D(uNoise,vec2(atan(d.x,-d.z)*.5,d.y*1.3)-uBlow*.03).r; c=mix(c,vec3(.66,.36,.145)*(uAmb*.85+uSunC*.52)*(.62+.62*dn),uDustK*(1.-.42*smoothstep(.15,.9,d.y))); }
        if(uBlight>.01){ float hn=texture2D(uNoise,vec2(atan(d.x,-d.z)*.55+uT*.0016,d.y*1.1)).r; c=mix(c,hauntA(d)*(.80+.5*hn),uBlight*(.90-.86*smoothstep(-.02,.34+.22*hn,d.y))); c=mix(c,vec3(.030,.012,.055)+uHor*.10,uBlight*.62*smoothstep(.50,.66,hn)*smoothstep(.10,.30,d.y)*(1.-smoothstep(.45,.95,d.y))); } gl_FragColor=vec4(gloomy(c,uGloom*.92),1.); }`, { side: T.BackSide, depthWrite: false, depthTest: LITE });
    const s = new T.Mesh(g, m); s.frustumCulled = false; s.renderOrder = LITE ? 10 : -10;   /* phones: last, so only where no land is in front */ this.scene.add(s); this.dome = s;
  }
  land() {
    const steps = LITE ? 109 : 169, AN = LITE ? 210 : 320, R0 = SPLIT - 700, p = [], ix = [];
    // Beyond full extinction the colour depends only on the view ray. Keep
    // the 90 km rim, with fewer connecting rows under the opaque haze.
    let RN=0;
    for (let r = 0; r <= steps; r++) {
      const R = R0 * (90000 / R0) ** (r / steps);
      if(LITE && R>40000 && r!==steps && r%6) continue;
      RN++; for (let a = 0; a < AN; a++) { const t = a / AN * 6.28318530718; p.push(Math.cos(t) * R, 0, Math.sin(t) * R); } }
    for (let r = 0; r < RN - 1; r++) for (let a = 0; a < AN; a++) { const i = r * AN + a, j = r * AN + (a + 1) % AN; ix.push(i, j, i + AN, j, j + AN, i + AN); }
    const K = this.cake = cake(ix, i => p[i * 3], i => p[i * 3 + 2]), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(K.index); g.setDrawRange(0, K.n); const V = ELEV + `varying vec3 vR; varying vec2 vW;`;
    const m = this.mat(V + `void main(){ vW=uCW+position.xz; float e=elev(vW); vec3 rel=vec3(position.x,uGY-uCam.y+${GRADE}*position.z+max(e,0.)+dropY(position.xz),position.z); vR=rel; ${pos4} }`,
      V + `uniform sampler2D uLandT,uLights; void main(){ // At 38 km even the thinnest air has rounded to solid sky in float32.
        if(dot(vR.xz,vR.xz)>1444000000.){ gl_FragColor=vec4(hazed(vec3(0.),vR,uHaze),1.); return; }
        vec4 bio=bioAt(vW); float D=length(vR); float e=bio.r,thin=clamp(5./max(fwidth(e),.01),0.,1.); vec3 vd=vR/D; vec3 c; float k=max(130.,D*.012); vec2 uv=vW/8192.;
        if(e<0.){ c=seaCol(vW,vd,${R0}., /* inner radius, beyond all animated terms */ smoothstep(-46.,0.,e),0.,1.-smoothstep(-46.,0.,e)); c+=(uSunC*.4+uAmb*.3)*smoothstep(-7.,-1.,e)*.7*thin; }        /* foam narrower than a dot would only flicker */
        else { vec3 n=normalize(vec3(max(elev(vW-vec2(k,0.)),0.)-max(elev(vW+vec2(k,0.)),0.),2.*k,max(elev(vW-vec2(0.,k)),0.)-max(elev(vW+vec2(0.,k)),0.)));
          c=texture2D(uLandT,uv).rgb*1.12*(.78+.50*texture2D(uNoise,vW/23000.).r); c=country(c,bio,vW,D); float cs=coS(vW),ck=cs>-170.?coSand(cs)*(1.-grown(vW)):0.; if(ck>0.) c=mix(c,beach(vW,cs,c),ck); float bare=smoothstep(.4,.6,max(bio.g,bio.b)); c*=mix(1.,.62,bare*smoothstep(.24,.16,dot(n,uSun))); c=mix(vec3(.37,.205,.095),c,max(ck,smoothstep(3.,9.,e))); c=peaks(c,e-bio.a-asleep(vW),1.-n.y,vW); vec3 lit=uSunC*toonG(dot(n,uSun))*.96+uAmb*(.6+.4*n.y); float L=uNight>0.?texture2D(uLights,uv,-1.).r:0.; c=trueHue(c*lit,c,.80-.25*bare)+uNight*vec3(1.,.62,.22)*L*2.6*(1.-bare); if(uWave<1e6) c=mix(blissTone(vW,D)*cloudShade(vW,D)*-.35+blissTone(vW,D)*1.05*lit,c,max(grown(vW),fields(vW))); }
        gl_FragColor=vec4(hazed(c,vR,uHaze),mix(.9,1.,smoothstep(9000.,21000.,D))); }`);
    const me = this.hills = new T.Mesh(g, m); me.frustumCulled = false; this.scene.add(me); slim.add(me, this.scene);
  }
  // just before the picture is drawn: only what the camera sees. whole(): everything again, for the light that is caught from all sides
  cull(V) { piece(V, this.cake, this.hills.geometry, V.x, V.z, 1, (X, Z) => U.uGY.value + GRADE * (Z - V.z) + dropY(X - V.x, Z - V.z), -600, 7000); this.bal[0].pick.step(V, true); this.bal[1].pick.step(V, true); }
  whole() { this.hills.geometry.setDrawRange(0, this.cake.n); }
  // did the way from o to p lead through the stone of an arch wall? Gives back where, or null: the arches themselves are open
  arched(o, p) {
    if (!RULES.arches || wave.r < 1e6) return null; const m = wallBefore(o.z); for (let n = Math.max(1, m - 1); n <= m + 1; n++) { const a = o.z - wallZ(o.x, n), b = p.z - wallZ(p.x, n); if (a * b > 0 || a === b) continue; const t = a / (a - b), x = o.x + (p.x - o.x) * t, y = o.y + (p.y - o.y) * t, z = o.z + (p.z - o.z) * t, c = Math.floor(x / BAY); if (!wallOn((c + .5) * BAY, n)) continue;
      const top = 1 + 5 * this.u.uRise.value, fx = x / BAY - c, h = (y - GRADE * z - Math.max(0, relief(x, z))) / BAY, row = Math.floor(Math.max(h, 0)), k = fx * 4, u = Math.abs(fx - .5); if (h > top - .05 - .2 * Math.abs(k - Math.floor(k) - .5)) continue; const v = Math.max(0, h) - row; if (row < 1 && (v < .26 ? u < .315 : Math.hypot(u + .315, v - .26) < .63)) continue; return { x, y, z, n }; } return null;
  }
  gap(p, r) { const g = this.gaps[this.gi++ % 6]; g.p.set(p.x, p.y, p.z); g.r = r; }
  // arch walls: kilometres long, one tall row of open arches by day; more rows climb the sky at night
  walls() {
    const g = new T.PlaneGeometry(1, 1, 300, 1), ig = new T.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('aO', new T.InstancedBufferAttribute(new Float32Array([0, -9, -18, -27]), 1)); ig.instanceCount = 4; this.wallM = [];
    const V = ELEV + `attribute float aO; uniform float uWn,uTopY; varying vec2 vU; varying vec3 vR; varying float vO; void main(){ float x=(floor(uCW.x/100.)+position.x*300.)*100.; float z=-uWn*${CZ}.+230.*sin(x/1900.+uWn*2.1)+90.*sin(x/730.+uWn)+aO; float yr=mix(-240.,uTopY,position.y+.5),gk=spring(vec2(x,z)); vO=aO; vU=vec2(x,yr);
        vec2 d=vec2(x,z)-uCW; vec3 rel=vec3(d.x,yr*gk+uGY-uCam.y+${GRADE}*d.y+max(elev(vec2(x,z)),0.)+dropY(d),d.y); vR=rel; ${pos4} if(gk<.002) gl_Position=vec4(3.,3.,3.,1.); }`;
    const F = near => `varying vec2 vU; varying vec3 vR; varying float vO; uniform sampler2D uWallT; uniform float uRise,uWn,uTopY; uniform vec3 uW1,uW2,uW3; uniform vec4 uHo[6]; vec3 hue(float k){ return mod(k,2.)<1.?uA:uB; }
        void main(){ float D=length(vR.xz); if(D${near ? '>=' : '<'}${SPLIT}.) discard; if(bioAt(vec2((floor(vU.x/${BAY}.)+.5)*${BAY}.,uCW.y+vR.z)).g>.35) discard; float b=floor(vU.x/${BAY}.),fx=fract(vU.x/${BAY}.),y=vU.y/${BAY}.,row=floor(max(y,0.)),fy=y-row; vec2 q=vec2(abs(fx-.5),fy); float viaduct=(1.-uRise)*smoothstep(1000.,3700.,D);
          float hw=mix(.315,.48,viaduct),sp=mix(.26,.035,viaduct);
          q.y/=1.-.80*viaduct; float da=q.y<sp?q.x-hw:length(vec2(q.x+hw,q.y-sp))-2.*hw; if(row<.5&&da<0.) discard; if(vO<-1.&&da>.03) discard; if(vO<-1.){ q.x+=.012; }
          // The crossing reads as a low viaduct from high ground.
          if(y>uTopY/${BAY}.-.79*viaduct) discard;
          ${near ? 'float he=9.; for(int i=0;i<6;i++) if(uHo[i].w>0.){ vec3 dh=vR-uHo[i].xyz; if(abs(dh.z)<60.){ float hn=texture2D(uNoise,vec2(vU.x,vU.y)/19.).g-.5; he=min(he,length(dh.xy)-uHo[i].w*(1.+.8*hn)); } } if(he<0.) discard;' : ''}
          float top=uTopY/${BAY}.; float gable=.05+.10*abs(fract(fx*4.)-.5)*2.; if(y>top-gable) discard;
          float pick=row<.5?0.:mod(b*2.+row*3.+floor(b/4.),4.); float t=texture2D(uWallT,vec2((pick+clamp(fx,.004,.996))/4.,(mod(row,3.)+fy)/3.),-.6).r; t=pow(t,1.25); float edge=row<.5?smoothstep(.034,.0,da):0.; float pier=smoothstep(.13,.09,min(fx,1.-fx)); float win=smoothstep(.24,.36,t)*(1.-pier)*step(.5,row);
          vec3 c1=hue(b+row*2.),c2=hue(b*3.+4.+row),h=mix(c1,c2,pier*.85); vec3 ng=vec3(0.),dy=vec3(0.); if(uNight>.15){ float glow=mix(1.9,.18,smoothstep(0.,3.6,y)); float n=texture2D(uNoise,vec2(b*.137,row*.31+uT*.004)).r; ng=h*t*glow*(.55+1.1*n)*2.3+h*exp(-y*1.4)*.30+h*edge*2.1; ng+=mix(vec3(.35,.8,1.),vec3(.4,1.,.4),step(.5,fract(b*.37+row*.21)))*win*step(.62,fract(sin(b*12.9+row*78.2)*43758.5))*.16; vec2 sp2=floor(vec2(vU.x/13.,vU.y/17.)); ng+=vec3(1.,.86,.45)*step(.982,fract(sin(dot(sp2,vec2(12.98,78.23)))*43758.5))*smoothstep(.8,2.,y)*.42; }
          if(uNight<.75){ vec2 bq=vec2(vU.x/9.,vU.y/5.); bq.x+=.5*mod(floor(bq.y),2.); float bn=fract(sin(dot(floor(bq),vec2(12.98,78.23)))*43758.5),bf=1.-smoothstep(900.,2600.,D); float mo=max(step(.93,fract(bq.x)),step(.88,fract(bq.y)))*bf; vec3 st=mix(uW1,uW2,pier*step(.5,fract(fy*7.))*.85); st*=mix(1.,.80+.36*bn,bf); st=mix(st,st*.38,mo); dy=st*(.40+1.1*t)*(uSunC*(.34+.30*step(.22,t))+uAmb*.9); dy=mix(dy,uW3*(uSunC*.4+uAmb),edge); dy=mix(dy,h*.8+.2,win*.6); } vec3 c=mix(dy,ng,smoothstep(.15,.75,uNight)); if(vO<-1.) c*=.80+vO*.012;${near ? ' c*=.4+.6*smoothstep(0.,1.6,he);' : ''}
          c=mix(c,vec3(.045,.095,.166)*(.65+t),smoothstep(800.,3950.,D)*(1.-uNight)*.93);
          gl_FragColor=vec4(hazed(c,vR,uHaze),.5); }`;
    for (let k = 0; k < NW; k++) { const u = { ...this.u, uWn: { value: 1 }, uTopY: { value: 640 } }; const ms = [[this.near, true], [this.scene, false]].map(([sc, nr]) => { const m = new T.Mesh(ig, this.mat(V, F(nr), { side: T.DoubleSide }, u)); m.frustumCulled = false; sc.add(m); return m; }); this.wallM.push({ u, ms }); }
  }
  balloons() {
    const pr = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * Math.PI * .93; pr.push(new T.Vector2(Math.sin(a) * (1 - .18 * t * t) * 9 + .001, Math.cos(a) * 9.5 * (t > .5 ? 1.32 : 1))); } const env = new T.LatheGeometry(LITE ? pr.filter((_, i) => i % 2 === 0) : pr, LITE ? 20 : 40); const few = new T.LatheGeometry(pr.filter((_, i) => i % 13 === 0 || i % 4 === 1), 16), bk = new T.CylinderGeometry(1.1, .9, 1.7, 12); bk.translate(0, -16.5, 0); const n = LITE ? 60 : 120; this.bal = []; this.bl = [];
    for (const [g, k] of [[env, 1], [bk, 0]]) { const m = new T.InstancedMesh(g, this.mat(`varying vec3 vN,vR,vP; varying float vI; void main(){ vI=instanceMatrix[3].w; vP=position; vN=normal; mat4 M=instanceMatrix; M[3].w=1.; vec3 q=(M*vec4(position,1.)).xyz; q.y+=dropY(q.xz-uCam.xz); vec3 rel=q-uCam; vR=rel; ${pos4} }`, `varying vec3 vN,vR,vP; varying float vI;
        void main(){ vec3 n=normalize(vN),v=normalize(vR); float a=atan(vP.z,vP.x)/6.2832*16.; vec3 p1=fract(vI*3.)<.5?uA:uB,p2=vec3(.95); vec3 c=${k ? 'mix(p1,p2,step(.5,fract(a*.5)))' : 'vec3(.45,.22,.07)'}; ${k ? 'c=mix(c,p1,step(abs(vP.y+1.),1.3));' : ''} vec3 o=c*(uSunC*toonN(dot(n,uSun)*.5+.42)*.8+uAmb*.85); o+=c*vec3(1.,.62,.25)*uNight*(.8+.25*sin(uT*3.+vI*50.))*${k ? 'smoothstep(9.,-13.,vP.y)*1.6' : '.3'}; o+=uSunC*step(.93,dot(reflect(v,n),uSun))*.6; gl_FragColor=vec4(hazed(o,vR,uHaze),.5); }`), n); m.frustumCulled = false; this.near.add(m); this.bal.push(m); let low; if (k) { low = new T.InstancedMesh(few, m.material, n); low.frustumCulled = false; low.count = 0; this.near.add(low); } m.pick = new Pick(m, 19, -2, { low, cut: 900 }); }
    this.balN = n; this.ballMatrix = new T.Matrix4(); this.previous = new Map(); this.spare = [];
  }
  clouds() {
    const n = 420, NP = LITE ? 330 : 440; this.mist = new Cumulus(this.near, this.u.uCl.value); let s = 7; const r = () => (s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0, (s >>> 0) / 4294967296); this.cl = [];
    for (let i = 0; i < n; i++) { const k = i < 220 ? 0 : i < 350 ? 1 : 2; this.cl.push({ x: r() * 52000, z: r() * 52000, y: k === 0 ? 170 + 430 * r() : k === 1 ? 420 + 420 * r() : 1500 + 900 * r(), w: k === 0 ? 420 + 900 * r() : k === 1 ? 1300 + 2100 * r() : 700 + 900 * r(), t: k === 1 ? [1, 3, 5, 7][r() * 4 | 0] : [0, 2, 4, 6][r() * 4 | 0], f: r() < .5 ? -1 : 1, k, a: k === 2 ? .7 + .3 * r() : 1, s: r() }); }
    const make = (sc, n, near) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage), B = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('aA', A); g.setAttribute('aB', B); g.instanceCount = 0;
      const m = this.mat(`attribute vec4 aA,aB; varying vec2 vU; varying vec3 vR,vL; varying float vA,vSm; varying vec2 vT;
#ifdef HILL
varying vec3 vVeM,vVeA;
#endif
void main(){ vSm=aB.w; vT=position.xy; vec3 rel=aA.xyz; float w=aA.w; rel.y+=uGY-uCam.y+${GRADE}*rel.z+dropY(rel.xz); vec3 f=normalize(rel); vec3 rx=normalize(cross(f,vec3(0.,1.,0.))); vec3 uy=normalize(cross(rx,f)); uy=normalize(mix(vec3(0.,1.,0.),uy,.55)); rel+=rx*position.x*w+uy*(position.y+.62)*w*.625; vR=rel; vL=vec3(dot(uSun,rx)*aB.y,dot(uSun,uy),dot(uSun,f)); float ti=aB.x; vU=vec2((mod(ti,4.)+position.x*aB.y*.5+.5)*.25,1.-(floor(ti/4.)+.5-position.y*.5)*.5); vA=aB.z; ${pos4}
#ifdef HILL
 veil(vR,uHaze,vVeM,vVeA);
#endif
 }`, `
        uniform sampler2D uCl; uniform vec4 uSee; varying vec2 vU; varying vec3 vR,vL; varying float vA,vSm; varying vec2 vT;
#ifdef HILL
varying vec3 vVeM,vVeA;
#endif
void main(){ vec4 t=texture2D(uCl,vU); float a0=smoothstep(.015,.79,t.a)*smoothstep(.0,.34,t.g*1.6+t.a*.5); a0*=1.-smoothstep(.84,.98,max(abs(vT.x),abs(vT.y))); /* pieces up close melt from their edges inwards, they never turn to glass */ float ms=(1.-vA)*.80; float a=vSm>.25?smoothstep(ms,ms+.26+.4*vA,a0)*min(1.,vA*4.):a0*vA; if(a<.004){ gl_FragColor=vec4(0.); return; } if(uSee.w>.01){ float fl=length(uSee.xyz); vec3 to=uSee.xyz/max(fl,1.); float al=dot(vR,to); if(al>-20.&&al<fl) a*=mix(1.,max(smoothstep(.45,1.5,length(vR-to*al)/(2.+(vSm>.25?1.2:7.)*max(al,0.)/fl)),.10*step(.75,vSm)),min(1.,uSee.w)); if(a<.004){ gl_FragColor=vec4(0.); return; } } float l=t.r*max(vL.x,0.)+t.b*max(-vL.x,0.)+t.g*max(vL.y+.12,0.); float dt=.025*(t.g-.5); l=mix(l,(smoothstep(.0,.03,l-.14+dt)*.24+smoothstep(.0,.03,l-.34+dt)*.32+smoothstep(.0,.03,l-.55+dt)*.30),uToon*.16); float back=max(vL.z,0.); float rim=pow(1.-t.a,1.4)*pow(back,2.)*1.35+back*.15*t.g;
          vec3 c=uSunC*(l*l*.81+rim*.51+.018)+uAmb*(.23+.29*t.g)+vec3(.004,.017,.054);
          c+=uSunC*.42*smoothstep(.52,.96,t.g); c=mix(c,vec3(.03,.17,.80)*(l*.62+.10*t.g)+vec3(.002,.016,.11)+vec3(.35,.5,.8)*rim*.5,uNight*.88); c=mix(c,uAmb*.30+uB*.05,(1.-smoothstep(.30,.62,a0))*uToon*.15); c*=1.-.46*uCloudy;
#ifdef HILL
          vec3 air=dusty(c*vVeM+vVeA,vR);          /* one cloud, one distance: the air in front of it is worked out at its corners */
#else
          vec3 air=hazed(c,vR,uHaze);
#endif

          gl_FragColor=vec4(mix(air,c,.52*smoothstep(5200.,12000.,length(vR))),a*(1.-.94*uDustK)); }`, { ...keepAlpha, depthWrite: false }); const me = new T.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 5; me.userData.puff = true; sc.add(me); slim.add(me,sc); return { g, A, B, n, list: [], frame: 0, order: 0 }; };
    this.closeClouds=[]; this.candidates=Array.from({length:48},()=>({}));
    this.summit=[]; this.horizon=[]; this.towerCards=Array.from({length:16},card);
    for(const c of this.cl){
      c.card=card(); c.parts=[];
      if(c.k===2) continue;
      for(let i=0;i<(c.k?9:5);i++){
        const a=c.s*40+i*2.4, q=c.w*(.15+.75*((i*.618+c.s)%1));
        c.parts.push({ card:card(), x:Math.cos(a)*q, z:Math.sin(a)*q, y:c.y+90*Math.sin(a*3),
          w:95+130*((i*.37+c.s*3)%1), t:(c.t+i)%8&6, f:i&1?1:-1, seed:(c.s+i*.31)%1 });
      }
    }
    for(const side of [-1,1]) for(let i=0;i<12;i+=LITE?2:1){
      const h=hash(i,side,826), along=840+i*305;
      this.summit.push({ card:card(), i, h, side, x:side*along*(.35+.11*h), z:-along, w:along*(.18+.082*hash(i,side,752)),
        y:690+along*(.118+.176*h), t:[1,7,5,2][i%4] });
    }
    for(let i=0;i<29;i++) this.horizon.push({ card:card(), x:(i-14)*1040, z:-13100+2700*hash(i,3,540),
      y:1320+hash(i,0,71)*270, w:400+hash(i,0,29)*510, t:i%8, f:i%2?1:-1 });
    this.cF = make(this.scene, n); this.cN = make(this.near, NP);
  }
  // the first full map, a few rows at a time, so the loading bar keeps moving
  async fill(px, pz, tick) {
    const cx = Math.floor(px / CELL), cz = Math.floor(pz / CELL), R = MAP / 2, Q = MAP - 1, hf = T.DataUtils.toHalfFloat, h = this.half;
    for (let j = cz - R; j < cz + R; j++) { for (let i = cx - R; i < cx + R; i++) { const k = ((j & Q) * MAP + (i & Q)) * 4; h[k] = hf(relief(i * CELL, j * CELL)); h[k + 1] = hf(REL.sand); h[k + 2] = hf(REL.snow - REL.wood); h[k + 3] = hf(REL.peak); } if (!(j & 7)) await tick((j - cz + R) / MAP); }
    this.mc = [cx, cz]; this.mapT.needsUpdate = true;
  }
  updateMap(px, pz) {
    const cx=Math.floor(px/CELL), cz=Math.floor(pz/CELL), R=MAP/2, set=this.setCell;
    if (this.mc === null || Math.abs(cx - this.mc[0]) > R || Math.abs(cz - this.mc[1]) > R) { for (let j = cz - R; j < cz + R; j++) for (let i = cx - R; i < cx + R; i++) set(i, j); this.mapT.needsUpdate = true; }
    else { const ox=this.mc[0], oz=this.mc[1], dx = cx - ox, dz = cz - oz; if (!dx && !dz) return; for (let i = dx > 0 ? ox + R : cx - R; i < (dx > 0 ? cx + R : ox - R); i++) for (let j = cz - R; j < cz + R; j++) set(i, j); for (let j = dz > 0 ? oz + R : cz - R; j < (dz > 0 ? cz + R : oz - R); j++) for (let i = cx - R; i < cx + R; i++) set(i, j); if (!sendStrips(this.mapT, MAP, 4, ox, oz, cx, cz)) this.mapT.needsUpdate = true; }
    this.mc ||= [0,0]; this.mc[0]=cx; this.mc[1]=cz;
  }
  body(q,id,dy,e,seed,o) {
    const side=this.mist.side(id);
    q.f*=side; q.o=o;
    if(e>=q.w*this.mist.from(id)) return;
    const L=this.closeClouds, c=this.candidates[L.length] ||= {};
    c.id=q.id=id; c.x=q.x; c.y=dy-.39*q.w; c.z=q.z; c.w=q.w;
    c.e=e; c.seed=seed; c.t=q.t; c.f=q.f*side; c.a=q.a; c.sm=0;
    L.push(c);
  }
  // org: render origin. cam: camera in render space.
  update(org, cam, dt) {
    const wx = cam.x + org.x, wz = cam.z + org.z, N = U.uNight.value; U.uGY.value = GRADE * wz - org.y; U.uCW.value.set(wx, wz); if(!this.mc || Math.floor(wx/CELL)!==this.mc[0] || Math.floor(wz/CELL)!==this.mc[1]) raw(this.fillStrip); this.pass.update(wx,wz); { const T0 = U.uT.value; this.waterfront.update(wx, wz, Math.min(.05, Math.max(0, T0 - (this.wT ?? T0)))); this.wT = T0; }
    for(let i=0;i<this.gaps.length;i++){ const g=this.gaps[i]; this.u.uHo.value[i].set(g.p.x - wx, g.p.y - org.y - cam.y, g.p.z - wz, g.r); } const n0 = Math.max(1, wallBefore(wz)), first = Math.max(1, wz < wallZ(wx, n0) ? n0 : n0 - 1), H = BAY * (1 + 5 * this.u.uRise.value); for(let k=0;k<this.wallM.length;k++){ const w=this.wallM[k], n = first + k; w.u.uWn.value = n; w.u.uTopY.value = H; const on = RULES.arches, d = Math.abs(wz - wallZ(wx, n)); w.ms[0].visible = on && d < SPLIT; w.ms[1].visible = on && (k < 2 || N > .3); }
    // balloons drift a little around their own spot
    if (!this.bp || len(wx-this.bp[0],wz-this.bp[1])>250) {
      this.bp ||= [0,0]; this.bp[0]=wx; this.bp[1]=wz;
      const S=RULES.balloonEvery, R=4900, old=this.previous;
      for(const b of this.bl) old.set(b.id,b);
      this.spare.length=0;
      for(let i=Math.floor((wx-R)/S);i<=(wx+R)/S;i++) for(let j=Math.floor((wz-R)/S);j<=(wz+R)/S;j++){
        const b=balloonAt(i,j);
        if(b && this.spare.length<this.balN) this.spare.push(old.get(b.id)||b);
      }
      old.clear(); const tmp=this.bl; this.bl=this.spare; this.spare=tmp;
    }
    const m = this.ballMatrix, t = U.uT.value; for(let i=0;i<this.bl.length;i++){ const b=this.bl[i]; b.Y = b.y + 7 * Math.sin(t * .3 + b.c * 9); b.X = b.x + 14 * Math.sin(t * .11 + b.c * 20); if (b.hit > 0) b.hit = Math.max(0, b.hit - dt * 1.6); const d = len(b.X - wx, b.z - wz), q = 2.2 * Math.min(1, Math.max(0, (4900 - d) / 700)) * grown(b.X, b.z), h = (b.hit || 0) * Math.sin((b.hit || 0) * 22) * .35; m.makeScale(q * (1 + h), q * (1 - h), q * (1 + h)).setPosition(b.X - org.x, b.Y - org.y, b.z - org.z); m.elements[15] = b.c; for (const o of this.bal) o.pick.set(i, m); } for (const o of this.bal) o.pick.n = this.bl.length;
    // clouds: big banks far off break up into puffs you can fly through
    const dr=t*5, F=this.cF, P=this.cN, wy=cam.y+org.y, near=this.closeClouds;
    F.frame++; P.frame++; F.order=P.order=near.length=0;
    let ci=0;
    for(const c of this.cl){
      ci++;
      const x=wrap(c.x+dr-wx), z=wrap(c.z-wz), d2=x*x+z*z, hi=c.k===2;
      if(d2>24500*24500 || this.bankK>.01 && !hi && len(x+wx-this.foot.x,z+wz-this.foot.z)<1900+c.w*.6) continue;
      const d=Math.sqrt(d2), edge=Math.min(1,(24500-d)/1500);
      if(hi){
        const dy=c.y+GRADE*(z+wz)+.39*c.w-wy;
        this.body(queue(F,c.card,d,x,c.y,z,c.w,c.t,c.f,c.a*(1-N*.8)*edge),3e5+ci,dy,len(d,dy),c.s,unit((d-2500)/1500));
        continue;
      }
      if(d>6100) queue(F,c.card,d,x,c.y,z,c.w,c.t,c.f,c.a*edge*unit((d-6100)/1500));
      if(d>=7600) continue;
      for(let i=0;i<c.parts.length;i++){
        const p=c.parts[i], X=x+p.x, Z=z+p.z, e=len(X,Z);
        if(e>=5500) continue;
        const dy=p.y+GRADE*(Z+wz)+.39*p.w-wy, e3=len(e,dy);
        this.body(queue(P,p.card,e3,X,p.y,Z,p.w,p.t,p.f,unit((5500-e)/900)),ci*16+i,dy,e3,p.seed,unit((e3-p.w*.55)/(p.w*.8)));
      }
    }
    for(const c of this.summit){
      const x=c.x-wx+24*Math.sin(t*.013+c.i), z=c.z-wz, d=len(x,z);
      if(d>=5350) continue;
      const dy=c.y+GRADE*(z+wz)+.39*c.w-wy, e=len(d,dy);
      this.body(queue(P,c.card,e,x,c.y,z,c.w,c.t,c.side,unit((5350-d)/850)*(1-.55*N)),1e5+c.side*50+c.i,dy,e,c.h,unit((e-c.w*.6)/(c.w*.8)));
    }
    for(const c of this.horizon){
      const x=c.x-wx, z=c.z-wz, d=len(x,z), fade=Math.min(1,(d-6600)/2000,(22000-d)/2800);
      if(fade>0) queue(F,c.card,d,x,c.y,z,c.w,c.t,c.f,fade*(1-.6*N));
    }
    if(this.bank && this.bankK>.01) for(let i=0;i<this.bank.length;i++){
      ci++;
      const c=this.bank[i], x=c.x-wx+40*Math.sin(t*.01+c.w), z=c.z-wz, d=len(x,z), a=this.bankK*Math.min(1,(24500-d)/1500);
      if(a<=0) continue;
      const dy=c.y+GRADE*(z+wz)+.39*c.w-wy;
      this.body(queue(F,this.towerCards[i] ||= card(),d,x,c.y,z,c.w,c.t,c.f,a),2e5+ci,dy,len(d,dy),(c.w*.37+c.y*.11)%1,unit((d-c.w*.8)/(c.w*.5)));
    }
    const got=this.mist.pick(near,wx,wy,wz,dt);
    upload(F,got); upload(P,got); this.puffs=P.list;
  }
  // what the rider is touching up there
  touch(p, org) { let o = null; for (const b of this.bl) { const dx = p.x - b.X, dy = p.y - b.Y, dz = p.z - b.z; if (dx * dx + dz * dz < 23 * 23 && dy > -26 && dy < 24 && grown(b.X, b.z) > .6) { o = b; break; } } return o; }
}
