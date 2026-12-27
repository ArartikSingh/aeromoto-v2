// The airliner. Jump high enough and a gigantic jet slides in underneath: land anywhere on its roof or wings, stay as
// long as you like, or take the ramp behind the cockpit. The surface you ride on lives in terrain.js (deck); this file
// draws it and flies it: under the rider, clear of towers and arches, down the endless hill.
import * as T from '../vendor/three.module.min.js';
import { patch, SKY, U, keepAlpha, LITE } from './shared.js';
import { deck, deckLocal, DK, height, farHeight, citiesNear, towerAt, wallZ, wallsPassed, BAY } from './terrain.js';
import { G } from './bike.js';
import { blockTop } from './pass.js';
const go = new T.Vector3(); const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.min(b, Math.max(a, x));
function lettering() {                 // AEROMOTO AIR, painted along the roof and the sides
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 116px Impact, "Arial Black", sans-serif'; g.fillText('AEROMOTO AIR', 512, 70, 1000); const t = new T.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}
export class Airliner {
  constructor(scene) { this.g = new T.Group(); this.g.visible = false; this.build(); this.air(); scene.add(this.g); this.cool = 6; this.look = 0; this.state = ''; this.t = 0; this.vy = 0; }
  build() {
    const P = [], K = [], I = [], add = (pts, w, h, k, flip) => { const o = P.length / 3; for (const p of pts) { P.push(...p); K.push(k); } for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = o + j * w + i, b = a + 1, c = a + w, d = c + 1; flip ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d); } };
    // body: the roof line is exactly the surface you ride on; belly and tail are drawn from it
    const Z = []; for (let i = 0; i <= 20; i++) Z.push(-DK.nose + (DK.nose - DK.front) * (1 - Math.cos(i / 20 * Math.PI / 2))); for (let i = 1; i <= 34; i++) Z.push(-DK.front + (DK.front + DK.tail) * i / 34); const ring = [], n = 44;
    for (const z of Z) { const w = DK.wide(z), kn = z < -DK.front ? cl((-DK.front - z) / (DK.nose - DK.front), 0, 1) : 0, kt = cl((z - 60) / (DK.tail - 60), 0, 1), belly = -38 * Math.sqrt(1 - kn * kn * .96) * (1 - kt * kt * .82) - kn * 14 * (1 - kn * .4); for (let i = 0; i <= n; i++) { const a = i / n * 2; let x, y; if (a <= 1) { const s = a * 2 - 1; x = s * 24 * w; y = DK.roof(x, z); } else { const s = (a - 1) * Math.PI, e = DK.roof(24 * w, z); x = Math.cos(s) * 24 * w * (1 + .10 * Math.sin(s)); y = e + (belly - e) * Math.sin(s) ** .8; } ring.push([x, y, z]); } }
    add(ring, n + 1, Z.length, 0, true); { const o = P.length / 3, e = ring.slice(-(n + 1)); P.push(0, e[0][1] - 3, DK.tail); K.push(0); for (const p of e) { P.push(...p); K.push(0); } for (let i = 0; i < n; i++) I.push(o, o + 2 + i, o + 1 + i); }
    // wings and tailplane: top skin on the riding surface, a lower skin under it
    const wing = (side, x0, x1, f0, f1, b0, b1, top, th, k) => { const A = [], B = [], m = 24, q = 6; for (let j = 0; j <= m; j++) { const t = j / m, x = x0 + (x1 - x0) * t, f = f0 + (f1 - f0) * t, b = b0 + (b1 - b0) * t; for (let i = 0; i <= q; i++) { const u = i / q, z = f + (b - f) * u; A.push([side * x, top(x, t), z]); B.push([side * x, top(x, t) - .3 - th * (1 - t * .75) * Math.sin(Math.PI * Math.min(1, u * 1.02) ** .6), z]); } } add(A, q + 1, m + 1, k, side > 0); add(B, q + 1, m + 1, k, side < 0); for (const e of [0, q]) { const s = []; for (let j = 0; j <= m; j++) s.push(A[j * (q + 1) + e], B[j * (q + 1) + e]); add(s, 2, m + 1, k, (side > 0) === (e > 0)); } add([A[m * (q + 1)], A[m * (q + 1) + q], B[m * (q + 1)], B[m * (q + 1) + q]], 2, 2, k, side < 0); };
    for (const s of [-1, 1]) { wing(s, 21, DK.span, DK.wf(21), DK.wf(DK.span), DK.wb(21), DK.wb(DK.span), x => DK.wing(x), 9, 1); wing(s, 5, 66, 128, 168, 172, 190, (x, t) => -9 + 7 * t, 4, 1); }
    // fin
    { const A = [], m = 14; for (const s of [-1, 1]) { const F = []; for (let j = 0; j <= m; j++) { const t = j / m, y = -4 + 78 * t, f = 104 + 66 * t, b = 184 + 18 * t; for (let i = 0; i <= 6; i++) { const u = i / 6; F.push([s * 3.2 * (1 - t * .7) * Math.sin(Math.PI * Math.min(.98, .04 + u)) ** .7, y, f + (b - f) * u]); } } add(F, 7, m + 1, 2, s < 0); } add([[-1, 74, 170], [1, 74, 170], [-1, 74, 202], [1, 74, 202]], 2, 2, 2, true); }
    // four engines
    for (const s of [-1, 1]) for (const x of [66, 118]) { const zf = DK.wf(x) - 26, y = DK.wing(x) - 15, R = [], prof = [[6.4, 6], [8.6, 0], [9.6, 4], [9.8, 16], [8.6, 34], [5.4, 46], [0, 47]]; for (const [r, z] of prof) for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; R.push([s * x + Math.cos(a) * r, y + Math.sin(a) * r, zf + z]); } add(R, 25, prof.length, 3); const F = []; for (const r of [0, 6.5]) for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; F.push([s * x + Math.cos(a) * r, y + Math.sin(a) * r, zf + 5.5 - (r ? 0 : 5)]); } add(F, 25, 2, 4); add([[s * x - 1.2, y + 5, zf + 12], [s * x + 1.2, y + 5, zf + 12], [s * x - 1.2, y + 5, zf + 48], [s * x + 1.2, y + 5, zf + 48], [s * x - 1.2, y + 14.6, zf + 26], [s * x + 1.2, y + 14.6, zf + 26], [s * x - 1.2, y + 14.6, zf + 60], [s * x + 1.2, y + 14.6, zf + 60]], 2, 4, 1); }
    // the launch ramp
    { const A = [], m = 16, W = DK.rampW; for (let j = 0; j <= m; j++) { const z = -DK.r0 - (DK.r1 - DK.r0) * j / m; A.push([-W, DK.ramp(z), z], [W, DK.ramp(z), z]); } add(A, 2, m + 1, 5); for (const s of [-1, 1]) { const B = []; for (let j = 0; j <= m; j++) { const z = -DK.r0 - (DK.r1 - DK.r0) * j / m; B.push([s * W, DK.ramp(z), z], [s * W, -2, z]); } add(B, 2, m + 1, 6, s < 0); } const e = -DK.r1; add([[-W, DK.ramp(e), e], [W, DK.ramp(e), e], [-W, -2, e], [W, -2, e]], 2, 2, 6); }
    // little lit fins down both sides of the runway: they whip past close by, which is what makes speed
    for (const s of [-1, 1]) for (let z = 100; z > -90; z -= 9.5) { const x = s * 7.7, h = 1.25, a = [[-.07, 0, -.75], [-.07, 0, .75], [-.05, h, .15], [-.05, h, .75]], w = q => q.map(p => [x + p[0], p[1] - .1, z + p[2]]), o = q => q.map(p => [x - p[0], p[1] - .1, z + p[2]]); add(w(a), 2, 2, 7); add(o(a), 2, 2, 7, true); add([[x - .05, h - .1, z + .15], [x + .05, h - .1, z + .15], [x - .05, h - .1, z + .75], [x + .05, h - .1, z + .75]], 2, 2, 7); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1)); g.setIndex(I); g.computeVertexNormals();
    const m = patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'jet', ink: true, uniforms: { uTxt: { value: typeof document === 'undefined' ? null : lettering() } }, vhead: 'attribute float aK; varying float vK; varying vec3 vP;', begin: 'vec3 transformed=position; vK=aK; vP=position;', fhead: 'varying float vK; varying vec3 vP; uniform vec3 uW3; uniform sampler2D uTxt; float hj(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float bx(vec2 p,vec2 c,vec2 r){vec2 d=abs(p-c)-r; return step(max(d.x,d.y),0.);}',
      color: `vec3 p=vP; float ax=abs(p.x); vec3 wh=vec3(.63,.74,.86), navy=vec3(.009,.026,.075), enamel=vec3(.006,.35,.60); vec3 c=wh; float glow=0.,near=smoothstep(420.,120.,length(vRel));
        if(vK<.5){ float side=smoothstep(-7.4,-8.2,p.y); float band=step(abs(p.y+21.),3.2); c=mix(wh,vec3(.70,.74,.80),smoothstep(-31.,-32.,p.y)); c=mix(c,uA*.85,band); c=mix(c,uB*.85,step(abs(p.y+26.2),1.1));
          vec2 w=vec2(fract(p.z/5.2)-.5,(p.y+13.2)/3.); float win=step(length(max(abs(w*vec2(1.7,1.))-vec2(.22,.26),0.)),.24)*step(-150.,p.z)*step(p.z,120.)*side; c=mix(c,vec3(.03,.10,.24),win); glow=win*step(.35,fract(sin(floor(p.z/5.2)*12.9)*43758.5));
          float ck=step(p.z,-163.)*step(-181.,p.z)*step(-15.+(p.z+163.)*.35,p.y)*step(p.y,-6.5+(p.z+163.)*.62); c=mix(c,vec3(.03,.09,.20),ck); glow+=ck*.5;
          vec2 su=vec2((p.z+118.)/88.,(p.y+13.2)/14.+.5); if(side>.5&&su.x>0.&&su.x<1.&&su.y>.62) c=c;
          if(p.y>-7.6&&ax<24.){                       /* the roof: metal panels, seams, hatches, walkway, lettering */
            vec2 g=p.xz/vec2(6.,14.), id=floor(vec2(g.x,g.y+.5*mod(floor(g.x),2.))), q=abs(fract(vec2(g.x,g.y+.5*mod(floor(g.x),2.)))-.5); c=vec3(.20,.255,.34)*(.82+.36*hj(id)); float seam=max(smoothstep(.478,.490,q.x),smoothstep(.489,.495,q.y)); c*=1.-.62*seam*near;
            vec2 rv=abs(fract(p.xz/vec2(1.,1.))-.5); c*=1.-.22*step(length(rv),.13)*step(.43,max(q.x*.985,q.y*.93))*smoothstep(90.,30.,length(vRel));
            float runway=step(-93.,p.z)*step(p.z,104.);
            float margin=step(4.1,ax)*step(ax,5.75);
            float dash=step(.57,fract((p.z+ax*.84)/2.1));
            float lamp=step(abs(ax-5.42),.16)*step(.74,fract(p.z/5.)); float chase=step(.80,fract((p.z-uT*110.)/44.)); lamp*=1.+2.2*chase;
            vec3 road=navy*(.8+.36*hj(id))+.012;
            road*=1.-.40*seam;
            road=mix(road,wh*.40,step(abs(ax-3.55),.048));
            road=mix(road,vec3(.9,.58,.024),max(step(abs(ax-4.),.14),margin*dash*.71));
            float chevron=fract((p.z-ax*.84-uT*44.)/16.);       /* they run at you: riding forwards has to feel fast */
            float arrow=step(ax,2.60)*smoothstep(.32,.35,chevron)*(1.-smoothstep(.47,.49,chevron));
            road=mix(road,uA,arrow);
            road=mix(road,wh,arrow*step(.44,chevron));
            road=mix(road,vec3(.42,1.4,2.5),lamp);
            glow+=runway*(lamp+arrow*.58);
            c=mix(c,road,step(ax,5.8)*runway);
            c=mix(c,enamel,step(abs(ax-19.5),1.6)*step(-150.,p.z)*step(p.z,150.));
            vec2 tu=vec2(1.-(p.z+78.)/112.,(12.4-p.x)/11.2+.0); if(p.x>6.8&&p.x<18.&&tu.x>0.&&tu.x<1.) c=mix(c,vec3(.86,.90,.96),texture2D(uTxt,vec2(tu.x,1.-(p.x-6.8)/11.2)).r); vec2 tv=vec2((p.z+78.)/112.,1.-(-p.x-6.8)/11.2); if(p.x<-6.8&&p.x>-18.&&tv.x>0.&&tv.x<1.) c=mix(c,vec3(.86,.90,.96),texture2D(uTxt,tv).r);
            for(int i=0;i<4;i++){ vec2 h=vec2(i<2?-12.:12.,i==0?52.:i==1?84.:i==2?52.:84.); float o=bx(p.xz,h,vec2(2.6,3.6)), n=bx(p.xz,h,vec2(2.1,3.1)); c=mix(c,vec3(.95,.72,.10),o*(1.-n)); c=mix(c,vec3(.14,.17,.24),n); } } }
        else if(vK<1.5){ vec2 g=vec2(ax/11.,(p.z-ax*.6)/13.), id=floor(g), q=abs(fract(g)-.5); c=vec3(.21,.265,.35)*(.82+.36*hj(id+7.)); c*=1.-.62*max(smoothstep(.478,.488,q.x),smoothstep(.482,.492,q.y))*near; float bk=34.+(ax-21.)/154.*52.-p.z; c=mix(c,vec3(.13,.17,.24),step(bk,11.)*step(ax,132.)*step(p.y,2.)); c*=1.-.6*step(abs(bk-11.),.35)*step(ax,132.); c=mix(c,uA*.85,step(abs(p.z+(58.-(ax-21.)/154.*112.)-2.2),2.2));  float tip=smoothstep(138.,145.,ax);
          c=mix(c,navy,tip); c=mix(c,enamel,step(152.,ax)); c=mix(c,wh,step(abs(ax-149.),1.3));
          float nav=step(172.,ax); c=mix(c,p.x>0.?vec3(.04,1.,.28):vec3(1.,.01,.02),nav); glow+=nav*4.;
        }
        else if(vK<2.5){
          float sweep=p.z-p.y*.68;
          c=mix(navy,enamel,smoothstep(103.,154.,sweep));
          c=mix(c,wh,step(124.,sweep)*step(sweep,133.));
          c=mix(c,vec3(.97,.42,.024),step(136.,sweep)*step(sweep,140.));
        }
        else if(vK<3.5){
          float front=p.z+84.-(mix(66.,118.,step(92.,ax))-21.)*112./154.;
          c=mix(navy,enamel,smoothstep(3.,24.,front));
          c=mix(c,wh,step(front,4.)+step(36.,front));
          c=mix(c,uW3,step(abs(front-8.),1.3));
        }
        else if(vK<4.5) c=vec3(.007,.014,.034);
        else if(vK<5.5){ float a=ax/${'RW'}; float ch=fract((p.z+a*7.)/11.+uT*1.6); c=mix(uA,vec3(1.,.98,.92),smoothstep(.44,.47,ch)*smoothstep(.97,.94,ch)); c=mix(c,uB,step(.84,a)); c*=.85; glow=.35; }
        else if(vK<6.5) c=mix(uB*.8,wh,step(.5,fract((p.z+p.y)/9.)));
        else { float tp=step(.72,p.y); c=mix(navy*2.,mix(uC,vec3(1.),.35)*1.5,tp); glow=tp*(.8+2.2*step(.80,fract((p.z-uT*110.)/44.))); }
        diffuseColor.rgb=c;`.replace('RW', DK.rampW.toFixed(1)), light: `
          vec3 jetRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float shine=pow(max(dot(jetRay,uSun),0.),38.);
          outgoingLight+=uSunC*.19*shine+skyBase(jetRay)*(.018+.11*smoothstep(.33,.93,1.-abs(dot(normal,normalize(vViewPosition)))));
          outgoingLight+=glow*mix(diffuseColor.rgb*.25,vec3(1.,.72,.34)*1.4,uNight*step(vK,.5)); outgoingLight+=diffuseColor.rgb*uNight*step(1.5,vK)*step(vK,2.5)*.6;` });
    this.m = new T.Mesh(g, m); this.m.receiveShadow = true; this.m.frustumCulled = false; this.g.add(this.m);
  }
  // the air it tears through: scraps of cloud racing back past the wings, and now and then right over the roof
  air() {
    const n = LITE ? 52 : 120, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const R = new Float32Array(n * 4); for (let i = 0; i < n; i++) { R[i * 4] = Math.random(); R[i * 4 + 1] = Math.random(); R[i * 4 + 2] = (i + Math.random() * .7) / n; R[i * 4 + 3] = Math.random(); } g.setAttribute('aR', new T.InstancedBufferAttribute(R, 4)); g.instanceCount = n;
    this.au = { ...U, uGo: { value: 0 }, uK: { value: 0 } };
    this.am = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.au, ...keepAlpha, depthWrite: false, vertexShader: `#define VERT
${SKY} attribute vec4 aR; uniform float uGo,uK; varying vec2 q; varying vec2 vS; varying float vA; void main(){ q=position.xy; vS=aR.xw; float near=step(aR.w,.30), z=fract(aR.z+uGo)*760.-560.;
        float sd=aR.x<.5?-1.:1., f=fract(aR.x*2.), x=near>.5?sd*(7.+f*26.):sd*(34.+f*f*150.), y=near>.5?3.5+aR.y*9.:-46.+aR.y*78.; float s=near>.5?3.6+4.*fract(aR.w*13.):13.+20.*fract(aR.w*7.);
        vec4 c=modelViewMatrix*vec4(x,y,z,1.); vec3 d=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz); vec2 fl=d.xy-c.xy/min(c.z,-.5)*d.z, a=normalize(fl+1e-4), b=vec2(-a.y,a.x); float along=min(1.,length(fl)*1.3); vA=uK*smoothstep(-560.,-380.,z)*smoothstep(200.,110.,z)*smoothstep(3.,near>.5?22.:46.,-c.z)*(near>.5?.50:.86);
        c.xy+=a*position.x*s*(1.+2.6*along)+b*position.y*s*(near>.5?.42:.55); gl_Position=vA>.004?projectionMatrix*c:vec4(3.,3.,3.,1.); }`, fragmentShader: SKY + `uniform float uK; varying vec2 q,vS; varying float vA; void main(){ float r=length(q); if(r>1.) discard; vec2 w=q*vec2(.10,.13)+vS*7.; vec2 wb=vec2(texture2D(uNoise,w*.9+.31).g,texture2D(uNoise,w*.9+.77).r)-.5; float n=texture2D(uNoise,w+wb*.05).g*.50+texture2D(uNoise,w*2.7+wb*.08).b*.32+texture2D(uNoise,w*7.3).r*.18; float rr=length(q*vec2(1.,1.15)+wb*1.5); float m=smoothstep(.02,.46,(n-.5)*2.6+.52-rr*.95)*(1.-smoothstep(.62,.98,r)); if(m*vA<.004) discard; vec3 c=mix(uAmb*.95+uZen*.10,uSunC*.46+uAmb*.72,smoothstep(-.5,.7,q.y+(n-.5)*1.6)); gl_FragColor=vec4(c,m*vA); }` }));
    this.am.frustumCulled = false; this.am.renderOrder = 6; this.am.visible = false; this.g.add(this.am);
  }
  top(x, z) { const t = towerAt(x, z), h = height(x, z); return Math.max(h, t ? t.top : -1e9, blockTop(x, z, 8)); }
  // is there room for the whole machine with its deck at height y, centre at x,z, flying along fx,fz?
  room(x, y, z, fx, fz) { for (const [a, s, m] of [[-180, 0, 24], [-90, 0, 40], [0, 0, 40], [90, 0, 36], [175, 0, 6], [40, 90, 26], [40, -90, 26], [80, 165, 5], [80, -165, 5]]) { const X = x - fx * a - fz * s, Z = z - fz * a + fx * s; if (this.top(X, Z) > y - m) return false; } return true; }
  // how high the deck has to be to pass over everything on this course, given that it can climb steeply
  climb(x, z, vx, vz) {
    const h = Math.hypot(vx, vz), fx = vx / h, fz = vz / h, gap = (s, l) => (s < 200 ? (l > 100 ? 12 : 42) : l > 100 ? 30 : 56) - Math.max(0, s - 230) * .70; let need = -1e9;
    for (let s = -180; s < 2100; s += s < 400 ? 72 : 150) for (const l of [0, -80, 80, -165, 165]) { const X = x + fx * s - fz * l, Z = z + fz * s + fx * l; need = Math.max(need, farHeight(X, Z) + gap(s, Math.abs(l)), blockTop(X, Z) + 14); }
    for (const c of citiesNear(x + fx * 950, z + fz * 950, 2600)) for (const t of c.T) if (t) { const dx = t.x - x, dz = t.z - z, s = dx * fx + dz * fz, l = Math.abs(-dx * fz + dz * fx), r = Math.max(t.W, t.D) * .6; if (l < 178 + r && s > -190 - r && s < 2150) need = Math.max(need, t.top + 12 + gap(Math.max(0, s - r - 60), Math.max(0, l - r))); } return need;
  }
  // look along the jump and pick the moment to be there
  plan(b) {
    const V = b.vel, h = Math.hypot(V.x, V.z); if (h < 26) return null; const fx = V.x / h, fz = V.z / h, sp = cl(h - 17, 36, 84);
    for (let s = 1.7; s < 6; s += .2) { const vy = V.y - G * s; if (vy < -88) break; const x = b.p.x + V.x * s * .97, z = b.p.z + V.z * s * .97, y = b.p.y + V.y * s - .5 * G * s * s - .9, cx = x + fx * DK.land, cz = z + fz * DK.land; for (const dv of [-.19 * sp * Math.max(0, -fz), 4]) { const r = vy - dv; if (r > -20 || r < -46) continue; if (this.room(cx, y, cz, fx, fz) && this.climb(cx, cz, fx * sp, fz * sp) < y + 30) return { s, x: cx, y, z: cz, fx, fz, sp, dv }; } }
    return null;
  }
  call(b, q) { deck.on = true; deck.f.set(q.fx, 0, q.fz); deck.yaw = Math.atan2(-q.fx, -q.fz); deck.v.set(q.fx * q.sp, q.dv ?? 0, q.fz * q.sp); this.vy = deck.v.y; this.in = q.s; this.T = q.s; this.base = v(q.x, q.y, q.z).addScaledVector(deck.v, -q.s); this.sp = q.sp; this.state = 'come'; this.t = this.free = this.lat = 0; this.sure = false; this.look = 0; this.need = this.floor = -1e9; this.back = 640; this.side = Math.random() < .5 ? -1 : 1; this.pull = 0; deck.p.copy(this.base); this.off(b); this.g.visible = false; }
  off(b) { const k = 1 - this.pull, e = k * k * k; deck.p.copy(this.base).addScaledVector(deck.f, -this.back * e); deck.p.x += -deck.f.z * this.side * 230 * e; deck.p.z += deck.f.x * this.side * 230 * e; deck.p.y += -26 * e + .19 * this.back * Math.max(0, e - .35) * Math.max(0, -deck.f.z); if (b && !b.grounded) deck.p.y = Math.min(deck.p.y, b.p.y - (this.pull < 1 ? .95 : .70) - 15 * Math.min(1, e * 6)); }
  // call before the bike moves. Returns what happened, for score and words.
  update(dt, b, live) {
    let ev = ''; const D = deck; this.cool -= dt;
    if (!D.on) { if (live && this.cool < 0 && !b.grounded && !b.crashed && !b.aim && !b.inside && b.air > .4 && (this.look -= dt) < 0) { this.look = .12; if (b.high() > 48) { const q = this.plan(b); if (q) this.call(b, q); } } if (!D.on) return ev; }
    this.t += dt; const riding = b.aboard && b.grounded, L = deckLocal(b.p.x, b.p.z);
    if (this.state === 'come') {
      if (riding) { this.state = 'ride'; this.free = 0; this.look = 0; return 'land'; }
      this.in -= dt; this.base.addScaledVector(D.v, dt);
      // follow small changes of the rider's flight until just before touchdown
      if (!b.grounded && !b.crashed) { if (this.in > .25) { const n = this.in, w = b.vel.y - D.v.y, to = b.p.y - .9 + (b.suit ? w * n : w * n - .5 * G * n * n * (1 - n * .02)); if ((this.look -= dt) < 0) { this.look = .1; this.floor = this.climb(this.base.x + D.v.x * n, this.base.z + D.v.z * n, D.v.x, D.v.z) - 26 - D.v.y * n; if (!this.sure && Math.max(this.floor - this.base.y, 0) > 26) { this.clear(); this.cool = 1.5; return ''; } } this.base.y += cl(Math.max(to, this.floor) - this.base.y, -60 * dt, (this.floor > to ? 45 : 9) * dt); } const y = b.p.y - .9 - this.base.y, vy = b.vel.y - D.v.y, s = b.suit ? y / Math.max(5, -vy) : (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * y))) / G; if ((y > 0 || vy > 0) && vy * vy + 2 * G * y > 0 && s > .12) { this.in = Math.max(s, .05); const ex = b.p.x + b.vel.x * s * .985 - (this.base.x + D.v.x * s), ez = b.p.z + b.vel.z * s * .985 - (this.base.z + D.v.z * s), al = ex * D.f.x + ez * D.f.z + DK.land, la = -ex * D.f.z + ez * D.f.x, k = b.suit ? .5 : 1, r = 60 * dt * k; const a = cl(al, -r, r) * (Math.abs(al) > 25 || b.suit ? 1 : .2), l = cl(la, -r, r); this.base.x += D.f.x * a - D.f.z * l; this.base.z += D.f.z * a + D.f.x * l; } }
      if (this.sure) this.pull = Math.min(1, this.pull + dt / .47); else if (this.in < 1.08) { if (b.suit && this.climb(b.p.x + D.f.x * DK.land, b.p.z + D.f.z * DK.land, D.v.x, D.v.z) > b.p.y + 34) { this.clear(); this.cool = 1.5; return ''; } this.sure = this.g.visible = true; ev = 'come'; }      /* the entrance: slow motion, it sweeps in from behind */
      this.off(b); D.p.addScaledVector(D.v, -dt);
      if ((b.p.y < this.base.y - 14 && b.vel.y < D.v.y) || b.grounded || this.t > 14) this.state = 'gone';
    } else if (this.state === 'ride') { if (riding) this.free = 0; else if ((this.free = (this.free || 0) + dt) > .25 && !b.aboard) { this.state = 'gone'; this.t = 0; this.cool = 32; ev = L.z < -DK.r1 + 6 && Math.abs(L.x) < DK.rampW + 6 ? 'launch' : 'off'; } }
    else { if (riding) { this.state = 'ride'; ev = 'land'; } this.cool = Math.max(this.cool, 0); const d = Math.hypot(b.p.x - D.p.x, b.p.z - D.p.z); if (this.t > 6 && (d > 2300 || this.t > 45)) { D.on = false; this.g.visible = false; this.cool = Math.max(this.cool, 14); return ev; } }
    // cruise: keep clear of everything ahead, otherwise sink with the hill
    if (this.state !== 'come') { if ((this.look -= dt) < 0) { this.look = .2; const wn = wallsPassed(D.p.x, D.p.z) + 1, gap = D.p.z - wallZ(D.p.x, wn), tt = Math.max(gap, 60) / Math.max(12, -D.v.z), X = D.p.x + D.f.x * this.sp * tt, bx = (Math.floor(X / BAY) + .5) * BAY, home = gap < 2600 ? cl((bx - X) / tt, -34, 34) : 0; let best = 1e9; for (const o of [home, -38, 38]) { const n = this.climb(D.p.x, D.p.z, D.f.x * this.sp + o, D.f.z * this.sp), c = Math.max(n - D.p.y, 0) + (o === home ? 0 : gap < 900 ? 500 : 70); if (c < best) { best = c; this.lat = o; this.need = n; } } } const old = go.copy(D.v); if (riding && this.state === 'ride') this.sp = Math.min(Math.max(this.sp, 98), this.sp + 9 * dt); const want = cl((this.need + 22 - D.p.y) * 1.1, -.19 * this.sp - 7, Math.max(52, .64 * this.sp)) + (this.state === 'gone' && this.t > 3 ? 9 : 0); D.v.y += cl(want - D.v.y, -10 * dt, 26 * dt); D.v.x += cl(D.f.x * this.sp + (this.lat || 0) - D.v.x, -12 * dt, 12 * dt); D.v.z += cl(D.f.z * this.sp - D.v.z, -12 * dt, 12 * dt); if (riding) for (const o of [b.vel, b.hip.v, b.chest.v]) { o.x += D.v.x - old.x; o.z += D.v.z - old.z; } }
    return ev;
  }
  // how much of the rush is on: all of it while you are up there
  rush(dt, b) { const on = deck.on && b.aboard ? 1 : 0; this.k = (this.k || 0) + (on - (this.k || 0)) * Math.min(1, dt * (on ? 2.6 : 5)); if (!deck.on) this.k = 0; this.au.uK.value = this.k; this.au.uGo.value = (this.au.uGo.value + dt * 185 / 760) % 1; this.am.visible = this.k > .01; return this.k; }
  draw(org) { if (!deck.on) return; this.g.position.copy(deck.p).sub(org); const k = this.state === 'come' ? 1 - this.pull : 0; this.g.rotation.set(.10 * k, deck.yaw, this.side * .5 * k, 'YXZ'); }
  clear() { deck.on = false; this.g.visible = false; this.cool = 6; this.state = ''; }
}
