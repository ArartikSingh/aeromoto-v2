// Everything you ride through: hill mesh, grass, flowers, trees, turbines. All heights come from terrain.js.
import { roads, wear, BORE, HOLD, PASS } from './holes.js';
import { climb } from './climb.js';
import { view, Cells, FINDV, cake, piece, Pick } from './cull.js';
import * as T from '../vendor/three.module.min.js';
import { U, SKY, patch, slim, lamp, WAYS, LITE, PRO, sendStrips, gfx, TEAR, dropY } from './shared.js';
import { UNIVERSES } from './worlds.js';
import { coast, shoreS, shoreP, shoreM } from './shore.js';
import { Ahead } from './ahead.js';
import { GRADE, solid as height, swallowed, rampPart, wave, grown, lushAt, raw, farHeight, dirtPaint, treeAt, TREE_CELL, houseAt, HOUSE, lane, hash, noise, cityMask, sandAt, peakAt } from './terrain.js';

const N = 256, HALF = LITE ? 64 : 96, LEVELS = 8, S0 = LITE ? .75 : .5;
class Level {                                       // one scrolling height map; only the strips you uncover are recomputed
  constructor(l) { this.l = l; this.s = S0 * 2 ** l; this.a = new Float32Array(N * N * 4); this.t = new T.DataTexture(this.a, N, N, T.RGBAFormat, T.FloatType); this.t.minFilter = this.t.magFilter = T.NearestFilter; this.cx = this.cz = null; }
  cell(i, j) { const k = ((j & 255) * N + (i & 255)) * 4, x = i * this.s, z = j * this.s; if (this.l < 4) { this.a[k] = height(x, z); this.a[k + 2] = rampPart(); this.a[k + 1] = dirtPaint(x, z, false, this.s * 2.2); } else { this.a[k] = farHeight(x, z); this.a[k + 2] = rampPart(); this.a[k + 1] = dirtPaint(x, z, true, this.s * 2.2); } }
  async fill(x, z, tick) {
    const cx = Math.floor(x / this.s), cz = Math.floor(z / this.s), R = N / 2; for (let j = cz - R; j < cz + R; j++) { for (let i = cx - R; i < cx + R; i++) this.cell(i, j); if (!(j & 7)) await tick((this.l + (j - cz + R) / N) / LEVELS); } this.cx = cx; this.cz = cz; this.t.needsUpdate = true;
  }
  // the same map for another place, line by line, while nobody looks at it
  *warm(x, z) {
    const ox = this.cx, oz = this.cz, cx = Math.floor(x / this.s), cz = Math.floor(z / this.s), R = N / 2; if (cx === ox && cz === oz) return; this.cx = null;
    for (let j = cz - R; j < cz + R; j++) { const old = ox !== null && j >= oz - R && j < oz + R; raw(() => { for (let i = cx - R; i < cx + R; i++) if (!old || i < ox - R || i >= ox + R) this.cell(i, j); }); yield; } this.cx = cx; this.cz = cz; this.t.needsUpdate = true; gfx.R?.initTexture(this.t); yield;
  }
  // a row and a piece of a column of the map: taken from what the worker has ready (js/ahead.js), worked out here where it has not
  line(j, i, to) { while (i < to) { const e = Math.min(to, (i | 15) + 1), b = this.ahead?.get(this.l, i >> 4, j >> 4), a = this.a; if (b) for (let k = ((j & 255) * N + (i & 255)) * 4, q = ((j & 15) * 16 + (i & 15)) * 4; i < e; i++, k += 4, q += 4) { a[k] = b[q]; a[k + 1] = b[q + 1]; a[k + 2] = b[q + 2]; } else for (; i < e; i++) this.cell(i, j); } }
  line1(i, j, to) { const b = this.ahead?.get(this.l, i >> 4, j >> 4), a = this.a; for (; j < to; j++) { if (!b) { this.cell(i, j); continue; } const k = ((j & 255) * N + (i & 255)) * 4, q = ((j & 15) * 16 + (i & 15)) * 4; a[k] = b[q]; a[k + 1] = b[q + 1]; a[k + 2] = b[q + 2]; } }
  center(x, z) {
    const cx = Math.floor(x / this.s), cz = Math.floor(z / this.s), R = N / 2; if (cx === this.cx && cz === this.cz) return;
    if (this.cx === null || Math.abs(cx - this.cx) >= N || Math.abs(cz - this.cz) >= N) { for (let j = cz - R; j < cz + R; j++) this.line(j, cx - R, cx + R); }
    else {
      const dx = cx - this.cx, dz = cz - this.cz;
      for (let i = dx > 0 ? this.cx + R : cx - R; i < (dx > 0 ? cx + R : this.cx - R); i++) for (let j = cz - R; j < cz + R;) { const e = Math.min(cz + R, (j | 15) + 1); this.line1(i, j, e); j = e; }
      for (let j = dz > 0 ? this.cz + R : cz - R; j < (dz > 0 ? cz + R : this.cz - R); j++) this.line(j, cx - R, cx + R);
    }
    const ox = this.cx, oz = this.cz; this.cx = cx; this.cz = cz; if (ox === null || !sendStrips(this.t, N, 4, ox, oz, cx, cz)) this.t.needsUpdate = true;
  }
}
const HF = WAYS + `uniform highp sampler2D uH; uniform vec4 uL; uniform vec2 uCell,uOnMap;   // uL: spacing, morph start, origin y. uOnMap: the middle of the height map
// the map goes round and round: past its edge stands the hill from the other side, much higher or lower. Nothing may grow there
float onMap(vec2 p){ vec2 a=abs(p-uOnMap)/uL.x; return 1.-smoothstep(118.,126.,max(a.x,a.y)); }
float rK=1.;   // ramps rise out of the ground while the world grows back
vec2 hf(ivec2 c){ vec4 t=texelFetch(uH,c&255,0); return vec2(t.r-(1.-rK)*t.b,t.g); }
vec2 hb(vec2 p){ vec2 f=floor(p); ivec2 i=ivec2(f); p-=f; return mix(mix(hf(i),hf(i+ivec2(1,0)),p.x),mix(hf(i+ivec2(0,1)),hf(i+ivec2(1,1)),p.x),p.y); }`;
const GRASSCOL = `
uniform vec3 uBloom,uRock; uniform sampler2D uLandT; vec3 grassTone(vec2 w){ vec4 a=texture2D(uNoise,w/512.),b=texture2D(uNoise,w/64.); return texture2D(uLandT,w/8192.).rgb*mix(vec3(.38,.26,1.15),vec3(1.38,.66,.68),smoothstep(.40,.67,a.g*.6+b.r*.5))*(1.+.44*(b.b-.5)); }`;

const WEDGE = .66;                   // grass is planted in a square in front of the camera, not a circle round it
// Small indexed clumps use a whole group of vertex lanes instead of issuing
// a separate 3–7 vertex instance for every stem. The cell list and random
// seeds are unchanged. Z stores the stem number, never a world coordinate.
const CLUMP = LITE ? 32 : 1;
const STEM = LITE ? `int stem=gl_InstanceID*${CLUMP}+int(position.z);
  if(stem>=uStems){ gl_Position=vec4(3.,3.,3.,1.); return; }
  int nr=stem+uFrom;` : 'int nr=gl_InstanceID+uFrom;';
function groupStems(mesh,u) {
  if(!LITE) return;
  const g=mesh.geometry, vertexCount=g.attributes.position.count;
  for(const name of Object.keys(g.attributes)){
    const attr=g.attributes[name], src=attr.array, values=new Float32Array(CLUMP*src.length);
    for(let i=0;i<CLUMP;i++){
      const base=i*src.length;
      values.set(src,base);
      if(name==='position') for(let j=2;j<src.length;j+=3) values[base+j]=i;
    }
    g.setAttribute(name,new T.BufferAttribute(values,attr.itemSize));
  }
  const src=g.index.array, indices=new Uint16Array(CLUMP*src.length);
  for(let i=0;i<CLUMP;i++) for(let j=0;j<src.length;j++) indices[i*src.length+j]=src[j]+i*vertexCount;
  g.setIndex(new T.BufferAttribute(indices,1));
  // The rest of the game deals in individual stems. Convert to clumps only
  // for the draw, rejecting the unused slots of the very last instance.
  mesh.onBeforeRender=()=>{
    u.uStems.value=g.instanceCount;
    g.instanceCount=Math.ceil(g.instanceCount/CLUMP);
  };
  mesh.onAfterRender=()=>{ g.instanceCount=u.uStems.value; };
}
// ---- one blade of grass, in pieces ----  SPOT: where it stands and how the ground slopes there. TALL: how high it grows. GUST: the wind running over the hill. TONE: its colour
const ROOT = `vec2 rq=(fract(aR.xy-uOff)-.5)*uTile; float be=uTile*.5-max(abs(rq.x),abs(rq.y)); vec2 rel=rq+uCt; vec2 wp=uCam.xz+rel; float di=length(rel); `;
const SURFACE = `float gw=1.; if(uWave<1e6) rK=gw=grown(uCW+rel); vec2 gp=wp/uL.x+uCell; vec2 hd=hb(gp); hd.y*=gw;  float cS=coS(uCW+rel),cM=cS>-uCo2.y?coM(cS)*(1.-gw):0.; if(cM>0.){ hd.x=mix(hd.x,.19*(uCW.y+rel.y)+coP(cS),cM); hd.y=mix(hd.y,0.,step(.5,cM)); }
#ifdef PHONE
          ivec2 ig=ivec2(floor(gp+.5)); vec3 gn=normalize(vec3(hf(ig-ivec2(1,0)).x-hf(ig+ivec2(1,0)).x,2.*uL.x,hf(ig-ivec2(0,1)).x-hf(ig+ivec2(0,1)).x));
#else
          vec3 gn=normalize(vec3(hb(gp-vec2(1.,0.)).x-hb(gp+vec2(1.,0.)).x,2.*uL.x,hb(gp-vec2(0.,1.)).x-hb(gp+vec2(0.,1.)).x));
#endif
          `;
const FADE = `vec4 cl=texture2D(uNoise,vW/64.); float own=fract(aR.x*91.7+aR.y*37.3),gone=uGeo.w*clamp(.30+.68*own-.16*(cl.g-.5),.2,.98),born=uGeo.z*(.30+.70*fract(own*13.7)); float fade=(1.-smoothstep(gone*.86,gone,di))*smoothstep(born*.8,born+.01,di)*smoothstep(0.,uTile*.11,be)*onMap(wp);          /* every blade ends at a distance of its own, so the grass thins out and never stops at a line */
          `;
const HEIGHT = `vec4 bio=bioAt(uCW+rel); float ht=uGeo.y*(1.-smoothstep(.41,.47,edgeOf(max(bio.g,max(bio.b,0.)),edgeJ(vW))+(aR.w-.5)*.03))*(1.-rockAt(hd.x-uL.z-uGY-.19*rel.y-bio.a-asleep(uCW+rel),1.-gn.y+.004,vW))*(.45+.75*aR.z)*(.55+.95*cl.r)*(1.-smoothstep(.12,.46,abs(hd.y)+(aR.w-.5)*.2))*(1.-smoothstep(.03,.10,-hd.y+(aR.w-.5)*.05))*step(abs(hf(ivec2(floor(gp+.5))).y)*gw,.6)*fade; if(cM>.5) ht*=smoothstep(-128.,-152.,cS)*(1.+.7*smoothstep(-240.,-160.,cS));
          if(uQ.w>0.) ht*=(1.-gulp(rel))*(1.-.86*scorch(rel))*(1.-.92*fissure(rel)); vec2 place=uCW+rel; if(gw<1.) ht*=(1.-smoothstep(.10,.55,blissPath(place)*(1.-gw)))*mix(1.,mix(.40,1.,smoothstep(90.,900.,distance(place,uGW.xy))),uGW.z*(1.-gw)); if(gw<.5){ vec4 wa=wildAt(rel); if(wa.w>-.5) ht*=smoothstep(-.10,.75,wa.x+(cl.b-.5)*.9)*smoothstep(-.4,.2,wa.y)*smoothstep(-.4,.3,wa.z)*mix(wa.w>2.5?1.15:.46,1.,smoothstep(2.,6.,min(wa.x,wa.y))*.35); }
          if(uRoomN>.5) ht*=step(.12,indoor(place));
          if(gw>.5 && abs(place.x)<75. && place.y<160. && place.y>-2010.) ht*=smoothstep(5.4,5.68,abs(place.x-summitX(place.y)));
          `;
const SPOT=ROOT+SURFACE, TALL=FADE+HEIGHT;
const GUST = `float gust=smoothstep(.35,.75,texture2D(uNoise,vW/128.-uBlow*.055).r); `;
const TONE = ` vG=country(grassTone(vW),vec4(0.,0.,min(bio.b,0.),0.),vW,0.); if(gw<1.) vG=mix(blissTone(uCW+rel,0.),vG,max(gw,fields(uCW+rel)));`;
// The table uses explicit LOD. Reject absent blades before fetching any heights or normals.
const TABLE_SPOT = ROOT + 'vec2 vW=wp+uOrg.xz;' + FADE +
  'if(fade<=0.){ o0=vec4(0.); o1=vec4(0.); return; }' + SURFACE + HEIGHT;
// All of this is worked out once for each blade and written into two small pictures, a dot for each blade, before the world is drawn.
// Without it the same sums ran again for each of a blade's 3 to 7 corners, which cost more than everything else on the hill together
const ROW = 512; class Table {
  constructor(list) {
    let h = 0; this.sc = new T.Scene(); this.cam = new T.OrthographicCamera(0, 1, 1, 0, -1, 1); this.parts = [];
    for (const g of list) { g.row = h; h += Math.ceil(g.n / ROW); }
    const t = this.t = new T.WebGLRenderTarget(ROW, h, { count: 2, type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false }); this.h = h;
    for (const g of list) {
      g.u.uD0.value = t.textures[0]; g.u.uD1.value = t.textures[1]; g.u.uRow.value = g.row;
      const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...U, ...g.u, uD0: { value: null }, uD1: { value: null }, uA: U.uA }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: '#undef texture2D\n#define texture2D(a,b) textureLod(a,b,0.)\n#define VERT\n#define TONES\n' + SKY + HF + FINDV + `uniform float uTile; uniform vec2 uOff,uCt; uniform vec4 uGeo; uniform int uRow; layout(location=0) out highp vec4 o0; layout(location=1) out highp vec4 o1;` + GRASSCOL + `
          void main(){ ivec2 dot0=ivec2(gl_FragCoord.xy); vec4 aR=seedOf(dot0.x+${ROW}*(dot0.y-uRow)); ${TABLE_SPOT} o0=vec4(hd.x-uL.z-.04,ht,gn.x,gn.z); o1=vec4(0.); if(ht<.004) return; vec3 vG; ${GUST}${TONE} o1=vec4(vG,gust); }` });
      const q = new T.Mesh(new T.PlaneGeometry(1, 1).translate(.5, .5, 0), m); q.frustumCulled = false; q.position.y = g.row / h; this.sc.add(q); this.parts.push([q, g]);
    }
  }
  fill(R) { let any = false; for (const [q, g] of this.parts) { const n = g.me.off ? 0 : g.me.total | 0; q.visible = n > 0; if (n) { any = true; q.scale.y = Math.ceil(n / ROW) / this.h; } } if (!any) return; const was = R.getRenderTarget(); R.setRenderTarget(this.t); R.render(this.sc, this.cam); R.setRenderTarget(was); }
  // can this device write such numbers at all? If not, the blades do their own sums as before
  static can(R) { try { if (!R.extensions.has('EXT_color_buffer_float')) return false; const t = new T.WebGLRenderTarget(4, 4, { count: 2, type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }), g = R.getContext(), was = R.getRenderTarget(); R.setRenderTarget(t); const ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; R.setRenderTarget(was); t.dispose(); return ok; } catch { return false; } }
}
// in the green world the ramps and short bumps are asleep: whatever stands on them stands that much lower
const low = t => { if (wave.r > 1e6) return 0; if (t.up === undefined) { t.h0 = height(t.x, t.z); t.up = rampPart(); } const A = 1 - grown(t.x, t.z); let d = t.up; if (coast.on) { const s = shoreS(t.x, t.z); if (s > -coast.w) d = t.h0 - ((t.h0 - t.up) * (1 - shoreM(s)) + (GRADE * t.z + shoreP(s)) * shoreM(s)); } return d * A; };
const beached = t => coast.on && wave.r < 1e6 && shoreS(t.x, t.z) > -350;            // nothing of the hill stands on the beach
export class Ground {
  constructor(scene, assets, q) {
    this.pal = UNIVERSES[0]; this.scene = scene; this.q = q; this.levels = Array.from({ length: LEVELS }, (_, l) => new Level(l)); this.ahead = new Ahead(this.levels); for (const L of this.levels) L.ahead = this.ahead; this.org = new T.Vector3(); this.rings = [];
    this.makeMesh(); this.makeGrass(); this.makeFlowers(); this.makeTrees(); this.makeHouses(); this.makeTurbines(); this.gone = new Set();
  }
  levelUniforms(l) { const L = this.levels[l]; return { uH: { value: L.t }, uL: { value: new T.Vector4(L.s, HALF * .78, 0, 0) }, uCell: { value: new T.Vector2() }, uOnMap: { value: new T.Vector2() } }; }
  makeMesh() {
    for (let l = 0; l < LEVELS; l++) {
      const pos = [], idx = [], W = HALF * 2 + 1, h = HALF / 2 - 1;
      for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) pos.push(i - HALF, 0, j - HALF);
      for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const x = i - HALF, z = j - HALF; if (l && x >= -h && x < h && z >= -h && z < h) continue; if (LITE && l === LEVELS - 1 && Math.hypot(x + .5, z + .5) * S0 * 2 ** l > 6000) continue; const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if ((i + j) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
      const core = []; if (!l) { const C = 16, out = []; for (let i = 0; i < idx.length; i += 3) { const x = (pos[idx[i] * 3] + pos[idx[i + 1] * 3] + pos[idx[i + 2] * 3]) / 3, z = (pos[idx[i] * 3 + 2] + pos[idx[i + 1] * 3 + 2] + pos[idx[i + 2] * 3 + 2]) / 3; (Math.abs(x) < C && Math.abs(z) < C ? core : out).push(idx[i], idx[i + 1], idx[i + 2]); } idx.length = 0; for (const i of out) idx.push(i); }
      const K = cake(idx, i => pos[i * 3], i => pos[i * 3 + 2]), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(K.index); g.setDrawRange(0, K.n);
      const u = this.levelUniforms(l), m = patch(new T.MeshLambertMaterial(), {
        key: 'ground', land: true, uniforms: u, vhead: HF + 'varying vec2 vW,vPt; varying float vDirt,vSl,vAlt;',
        normal: `if(uWave<1e6) rK=grown(uCW+position.xz*uL.x+modelMatrix[3].xz-uCam.xz); ivec2 gc=ivec2(position.xz)+ivec2(uCell); vec2 h0=hf(gc); float mo=clamp((max(abs(position.x),abs(position.z))-uL.y)/(${HALF}.*.97-uL.y),0.,1.); int st=mo>.5?2:1;
          ivec2 od=gc&1; ivec2 ea=ivec2(od.x,0),eb=ivec2(0,od.y); float hc=h0.x; if(mo>0.){ if(od.x==1&&od.y==1) hc=(((gc.x>>1)+(gc.y>>1)&1)==0)?.5*(hf(gc-od).x+hf(gc+od).x):.5*(hf(gc+ivec2(1,-1)).x+hf(gc+ivec2(-1,1)).x); else if(od.x==1) hc=.5*(hf(gc-ea).x+hf(gc+ea).x); else if(od.y==1) hc=.5*(hf(gc-eb).x+hf(gc+eb).x); }
          float hy=mix(h0.x,hc,mo); vec3 objectNormal=normalize(vec3(hf(gc-ivec2(st,0)).x-hf(gc+ivec2(st,0)).x,2.*uL.x*float(st),hf(gc-ivec2(0,st)).x-hf(gc+ivec2(0,st)).x)); float coK=0.,coV=0.;
          if(uCo2.x>.5){ vec2 cw=uCW+position.xz*uL.x+modelMatrix[3].xz-uCam.xz,cp=cw-uCo.xy,ct=vec2(-uCo.w,uCo.z); float cu=dot(cp,ct),cs=dot(cp,uCo.zw)+coBays(cu),cA=1.-grown(cw); if(cA>0.&&cs>-uCo2.y-uL.x*2.){ float e=uL.x*float(st),y0=.19*cw.y; vec2 gs=(uCo.zw+ct*coTurn(cu))*e; vec4 n4=vec4(hf(gc-ivec2(st,0)).x,hf(gc+ivec2(st,0)).x,hf(gc-ivec2(0,st)).x,hf(gc+ivec2(0,st)).x);
            #define CO(h,d,k) mix(h,y0+k+coP(cs+d),coM(cs+d)*cA)
            n4=vec4(CO(n4.x,-gs.x,0.),CO(n4.y,gs.x,0.),CO(n4.z,-gs.y,-.19*e),CO(n4.w,gs.y,.19*e)); hy=CO(hy,0.,0.); objectNormal=normalize(vec3(n4.x-n4.y,2.*e,n4.z-n4.w)); coK=coSand(cs)*cA; coV=coWet(cs); } }
          if(uQ.w>0.){ vec2 qd=position.xz*uL.x+modelMatrix[3].xz-uCam.xz; if(distance(qd,uQ.xy)<uQf+30.){ float s1=uL.x*float(st); vec3 g=objectNormal/objectNormal.y; g.x+=(torn(qd-vec2(s1,0.))-torn(qd+vec2(s1,0.)))/(2.*s1); g.z+=(torn(qd-vec2(0.,s1))-torn(qd+vec2(0.,s1)))/(2.*s1); objectNormal=normalize(g);
            if(mo>0.&&(od.x==1||od.y==1)){ vec2 q1=vec2(od)*uL.x,q2=q1; if(od.x==1&&od.y==1&&(((gc.x>>1)+(gc.y>>1)&1)!=0)) q2=vec2(q1.x,-q1.y); hy+=mo*(.5*(torn(qd-q2)+torn(qd+q2))-torn(qd)); } } } float on=step(1.6,h0.y),wet=step(4.,h0.y); vDirt=mix(h0.y,-wet,on); vPt=vec2(h0.y-4.*wet,1.)*on; if(coK>0.){ vDirt=mix(vDirt,-coV,coK); vPt*=step(coK,.01); } vSl=objectNormal.y;`,
        begin: `vec3 transformed=vec3(position.x*uL.x,hy-uL.z,position.z*uL.x); vW=transformed.xz+modelMatrix[3].xz+uOrg.xz;
          vec2 seaRel=transformed.xz+modelMatrix[3].xz-uCam.xz;
          if(vDirt<-.19&&dot(seaRel,seaRel)<422500.)transformed.y+=seaMotion(uCW+seaRel,-vDirt,length(seaRel)).x;
          vAlt=transformed.y-uGY-.19*(transformed.z+modelMatrix[3].z-uCam.z);`,
        fhead: 'uniform vec4 uBike; varying vec2 vW,vPt; varying float vDirt,vSl,vAlt; uniform sampler2D uLights;' + WAYS + GRASSCOL + TEAR,
        color: `float rd=length(vRel.xz); ${LITE ? '' : 'if(rd>6000.) discard;'} vec4 bio=vec4(0.); float ej=0.,sand=0.,snow=0.,bare=0.;
#ifdef GREEN
          /* the green world: where its bare meadows are, nothing of the painted country below them has to be worked out */
          float shown=fields(uCW+vRel.xz);
#define PAINTED if(shown>0.)
#else
#define PAINTED
#endif
          vec4 e1=vec4(.5),e2=vec4(.5);
          PAINTED { bio=bioAt(uCW+vRel.xz); e1=texture2D(uNoise,vW/1024.); e2=texture2D(uNoise,vW/128.); ej=(e1.g-.5)*.5+(e2.r-.5)*.4; sand=smoothstep(.44,.54,edgeOf(bio.g,ej)); snow=smoothstep(.44,.54,edgeOf(max(bio.b,0.),ej)); bare=max(sand,snow); } float pv0=vPt.x/max(vPt.y,.01),rmp=step(.7,vPt.y)*step(abs(pv0-2.5),.45)*(uWave<1e6?step(.5,grown(uCW+vRel.xz)):1.),sea=smoothstep(.05,.30,-vDirt)*(1.-rmp),rod=smoothstep(.75,1.05,vDirt)*(1.-rmp);
          vec4 n1=texture2D(uNoise,vW/8.),n2=texture2D(uNoise,vW/32.); vec3 gr=vec3(0.),pt=vec3(0.); float ck=0.,dm=0.;
          // Pavement stays on the actual riding surface. Widen the bright
          // edge in the distance to keep the road readable from the air.
          float road=0.; vec3 asphalt=vec3(0.);
#ifndef GREEN
          { vec2 place=uCW+vRel.xz;
          if(abs(place.x)<75. && place.y<160. && place.y>-2010.){
            float crossRoad=abs(place.x-summitX(place.y));
            float aa=clamp(fwidth(crossRoad)*.6,.024,4.);
            float scaleRoad=smoothstep(40.,1000.,rd);
            float bounds=smoothstep(-2010.,-1940.,place.y)*(1.-smoothstep(95.,160.,place.y));
            road=(1.-smoothstep(5.30-aa,5.50+aa,crossRoad))*bounds*(1.-rmp);
            asphalt=vec3(.154,.112,.088)*(.48+.44*n2.g+.28*n1.r+.14*(1.-uPix)*(fract(dot(floor(vW*21.),vec2(.6157,.3931)))-.5));
            float seam=abs(fract(place.y*.165)-.5);
            asphalt*=1.-.27*(1.-smoothstep(.001,.004+fwidth(seam),seam))*(1.-smoothstep(8.,38.,rd));
            asphalt*=.78+.22*smoothstep(.03,.48,abs(crossRoad-4.3));
            asphalt*=1.-.29*smoothstep(4.1,5.4,crossRoad);
            asphalt*=1.-.13*(1.-smoothstep(.05,.54,abs(crossRoad-1.)));
            float edge=1.-smoothstep(.073,.092+aa,abs(crossRoad-4.72));
            asphalt=mix(asphalt,vec3(.93,.87,.69),edge);
            asphalt=mix(asphalt,vec3(.13,.121,.112),smoothstep(4.95,5.05,crossRoad));
            asphalt+=vec3(.38,.34,.26)*smoothstep(5.11,5.21,crossRoad);
            asphalt=mix(asphalt,vec3(.65,.47,.28),scaleRoad*.64);
          } }
#endif
          // On the solid road only the dirt mask contributes to the lighting.
          // Keep the complete terrain path at its feathered edges and at water.
#ifdef HILL
          if(road==1. && vDirt>=0.){
            dm=smoothstep(.30,.42,vDirt+(n1.r-.5)*.45)*(1.-rod);
            diffuseColor.rgb=asphalt;
            rod=1.;
          } else
#endif
          PAINTED { gr=grassTone(vW)*mix(.66,1.05,smoothstep(10.,150.,rd))*(.71+.46*n1.b+.15*n2.r); vec3 di=mix(vec3(.215,.104,.044),vec3(.330,.176,.080),smoothstep(.45,.55,n1.r*.6+n2.g*.5));
          float fd=smoothstep(28.,70.,rd)*smoothstep(1500.,500.,rd); if(fd>0. && bare<1.){ vec2 tq=vW/vec2(9.,21.),ti=floor(tq),tf=(fract(tq)-.5)*vec2(1.,-1.); vec2 th=fract(sin(vec2(dot(mod(ti,512.),vec2(12.98,78.2)),dot(mod(ti,512.),vec2(39.3,11.1))))*43758.5); tf-=(th-.5)*.45; float tk=min(abs(tf.x),min(abs(tf.x-tf.y*.62-.05),abs(tf.x+tf.y*.62+.05))); float tuft=step(tk,.030)*step(-.16,tf.y)*step(tf.y,.20)*step(.42,th.x); gr=mix(gr,gr*.42,tuft*fd*(1.-bare)); }
          if(rd>26. && rd<420. && bare<1.){ vec2 bq=vW/3.2,bi=floor(bq); vec2 bh=fract(sin(vec2(dot(mod(bi,512.),vec2(12.98,78.2)),dot(mod(bi,512.),vec2(39.3,11.1))))*43758.5); float bl=step(length(fract(bq)-.5-(bh-.5)*.5),.20)*step(.80,bh.x)*step(.54,n2.r+n1.g*.15)*smoothstep(26.,60.,rd)*smoothstep(420.,160.,rd); gr=mix(gr,bh.y<.5?vec3(.80):uBloom,bl*(1.-bare)*(1.-.75*smoothstep(150.,600.,uLift))); } gr=country(gr,bio,vW,rd,e1,e2); float cs=coS(uCW+vRel.xz); ck=cs>-170.?coSand(cs)*(uWave<1e6?1.-grown(uCW+vRel.xz):0.):0.; if(ck>0.) gr=mix(gr,beach(uCW+vRel.xz,cs,gr)*mix(vec3(1.),CLOUDY,cloudShade(uCW+vRel.xz,rd)),ck); di=mix(di,gr*mix(.74,.94,sand),bare);
          if(sand>0.){
            if(rd<40.){
              vec2 w=uCW+vRel.xz;
              float phase=(w.y-.18*w.x+.41*vAlt+.34*sin(.51*w.x+.09*w.y)+.13*n2.g)*13.6;
              float fade=(1.-smoothstep(.7,2.65,fwidth(phase)))*(1.-smoothstep(9.,38.,rd));
              gr*=1.+sand*fade*(.068*sin(phase)+.017*sin(2.*phase+.7));
            }
            float sunSlope=dot(normalize(vNormal),normalize((viewMatrix*vec4(uSun,0.)).xyz));
            float shade=1.-smoothstep(.05,.49,sunSlope);
            gr*=mix(vec3(1.),vec3(.52,.42,.39),shade*sand*(1.-.65*uNight)*(1.-smoothstep(900.,3400.,rd)));
          }
#ifndef GREEN
          if(snow>0.){ float sd=dot(normalize(vNormal),normalize((viewMatrix*vec4(uSun,0.)).xyz)); gr=mix(gr,gr*mix(vec3(.60,.50,.62),vec3(.62,.72,.92),snow),snow*(1.-uNight*.6)*smoothstep(.20,.17,sd+(n2.r-.5)*.05)); gr=mix(gr,gr*1.18,snow*smoothstep(.46,.49,sd)); }
          if(snow>0.){ if(rd<1500.){ vec2 wq=texture2D(uNoise,vW/256.).rg-.5; float r2=fract((vW.y*.6+vW.x*.5)/32.+wq.x*2.2); gr=mix(gr,vec3(.17,.28,.47),snow*step(r2,.10)*.55*smoothstep(1500.,500.,rd)); } gr+=snow*step(.985,n1.b*.6+n2.b*.55)*.12; }
          // steep ground is cut rock: coloured layers with ink between them
          float rk=(1.-sand)*smoothstep(.885,.865,vSl+(n1.r-.5)*.05+.12*smoothstep(8.,70.,bio.a))*(uWave<1e6?grown(uCW+vRel.xz):1.); if(rk>0.){ float ly=vAlt/5.5+n2.g*1.3,li=floor(ly),lh=fract(sin(li*12.98)*43758.5); vec3 rc=uRock*(.10+.12*lh); rc*=.82+.36*n1.b; rc=mix(rc,rc*.35,step(fract(ly),.10)); gr=mix(gr,rc,rk*(1.-rmp)); }
#endif
          gr=peaks(gr,vAlt-bio.a-asleep(uCW+vRel.xz),1.-vSl,vW);
#ifdef GREEN
 diffuseColor.rgb=gr;
#else
 dm=smoothstep(.30,.42,vDirt+(n1.r-.5)*.45)*(uWave<1e6?grown(uCW+vRel.xz):1.)*(1.-rod)*(1.-rmp); diffuseColor.rgb=mix(gr,di,dm);
#endif
 if(rod>0.){ vec2 pq=vW/vec2(4.,8.); pq.y+=.5*mod(floor(pq.x),2.); vec2 pw=abs(fract(pq)-.5); float ph=fract(sin(dot(mod(floor(pq),512.),vec2(12.98,78.2)))*43758.5),pn=smoothstep(260.,90.,rd); vec3 pv=mix(vec3(.16,.17,.24),mix(vec3(.12,.13,.21),vec3(.23,.23,.31),ph),pn);  pv=mix(pv,vec3(.05,.04,.10),max(step(.482,pw.x),step(.491,pw.y))*pn); diffuseColor.rgb=mix(diffuseColor.rgb,pv*(.85+.3*n1.b),rod); }
#ifndef GREEN
          // the way up to a castle: pale worn slabs between kerb stones, drawn sharp for every pixel
          for(int i=0;i<4;i++){ vec2 fq=vRel.xz-uFo[i].xy; float fu=fq.x*uFo[i].z-fq.y*uFo[i].w,fv=-fq.x*uFo[i].w-fq.y*uFo[i].z; if(abs(fu)<11.&&fv<0.&&fv>-486.){
            float jag=(n1.g-.5)*1.5,aw=clamp(fwidth(fu)*.7,.05,3.),fw=smoothstep(7.1+aw,7.1-aw,abs(fu)+jag)*smoothstep(-484.,-452.,fv+jag*9.)*(1.-rmp)*(uWave<1e6?step(.5,grown(uCW+vRel.xz)):1.);
            vec2 sq=vec2(fu,fv)/vec2(1.9,1.45); sq.x+=.5*mod(floor(sq.y),2.); vec2 sf=abs(fract(sq)-.5); float sh=fract(sin(dot(floor(sq),vec2(12.98,78.2)))*43758.5),fn=smoothstep(170.,50.,rd); vec3 sl=mix(vec3(.50,.40,.27),mix(vec3(.38,.29,.19),vec3(.62,.51,.35),sh),fn)*(.78+.44*n2.g); sl=mix(sl,vec3(.13,.09,.06),max(smoothstep(.45,.475,sf.x),smoothstep(.44,.47,sf.y))*fn*.85);
            sl*=1.-.16*smoothstep(.75,.25,abs(abs(fu)-1.7)); float kb=smoothstep(6.15-aw,6.15+aw,abs(fu)+jag*.4); sl=mix(sl,vec3(.72,.66,.54)*(.8+.4*sh),kb*.75); diffuseColor.rgb=mix(diffuseColor.rgb,sl,fw); rod=max(rod,fw*.6); } }
          diffuseColor.rgb=mix(diffuseColor.rgb,asphalt,road);
          rod=max(rod,road);
          // painted ramps: running arrows in the universe's own ink colours
          if(rmp>0.){ float av=abs(pv0-2.5)/.45,ch=fract((vW.y+av*16.)/16.+uT*1.4);
          pt=mix(vec3(.012,.033,.087)+uA*.075,uA*.75,smoothstep(.23,.26,ch));
          pt=mix(pt,vec3(.89,.97,1.),smoothstep(.52,.55,ch)*(1.-smoothstep(.89,.92,ch)));
          pt=mix(pt,vec3(.015,.027,.072),smoothstep(.75,.78,av));
          pt=mix(pt,uB*1.6,smoothstep(.82,.84,av)*(1.-smoothstep(.91,.93,av)));
          pt+=vec3(.7,.92,1.)*smoothstep(.96,.98,av);
          diffuseColor.rgb=mix(diffuseColor.rgb,pt*.54,rmp); }
#endif
          float shore=smoothstep(.02,.10,-vDirt)*(1.-sea)*(1.-rmp); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.37,.205,.095),gr,ck),shore); }
          vec2 place=uCW+vRel.xz;
          float gw=1.;
#ifdef GREEN
          gw=0.; float gl=shown;
#else
          float gl=1.; if(uWave<1e6){ gw=grown(place); gl=max(gw,fields(place)); }
#endif
          if(uWave<1e6){ vec3 bt=blissTone(place,rd)*mix(.66,1.05,smoothstep(10.,150.,rd))*mix(vec3(1.),CLOUDY,cloudShade(place,rd)); gr=mix(bt,gr,gl); diffuseColor.rgb=mix(bt,diffuseColor.rgb,gl); sea*=gl; rmp*=gw; rod*=gl*(1.-ck); dm*=gw; sand*=gw; snow*=gw; bare*=gw; }
          // streets, squares, trodden yards and water in the villages and ruins of the green world
          if(uWilN>.5){ vec4 wa=wildAt(vRel.xz); if(wa.w>-.5&&uWave<1e6){ float awk=1.-grown(uCW+vRel.xz),jg=(n1.g-.5)*1.1+(n2.r-.5)*.9,aa=clamp(rd*.004,.10,3.),fn=smoothstep(150.,40.,rd); vec3 bs=diffuseColor.rgb;
            float yard=(1.-smoothstep(.2,2.6,wa.y+jg*1.6))*(1.-.45*step(2.5,wa.w)); vec3 er=mix(vec3(.205,.128,.066),vec3(.33,.225,.120),n1.r*.6+n2.g*.4); bs=mix(bs,er,yard*.80*awk);
            float st=smoothstep(.12+aa,.12-aa,wa.x+jg*(wa.w<.5||wa.w>1.5&&wa.w<2.5?.42:1.)); vec2 cq=wa.w<.5?vW/vec2(.62,.50):wa.w<2.5?vW/vec2(1.5,1.1):vW/vec2(3.4,2.6); cq.x+=.5*mod(floor(cq.y),2.); vec2 ci=floor(cq),cf=abs(fract(cq)-.5); float ch=fract(sin(dot(mod(ci,512.),vec2(12.98,78.2)))*43758.5),gp=max(smoothstep(.36,.47,cf.x),smoothstep(.34,.46,cf.y)); vec3 pvm;
            if(wa.w<.5) pvm=mix(vec3(.40,.31,.21),mix(vec3(.29,.215,.145),vec3(.53,.42,.29),ch),fn)*(.78+.42*n2.g)*(1.-.62*gp*fn);
            else if(wa.w<1.5) pvm=er*1.42*(.86+.3*n1.b)*(1.-.20*smoothstep(.42,.30,abs(abs(wa.x+2.6)-.9)));
            else if(wa.w<2.5) pvm=mix(vec3(.55,.51,.44),mix(vec3(.44,.40,.35),vec3(.68,.63,.54),ch),fn)*(.80+.36*n2.g)*(1.-.66*gp*fn);
            else { pvm=mix(vec3(.30,.31,.28),mix(vec3(.22,.235,.215),vec3(.38,.385,.35),ch),fn)*(.76+.44*n2.g)*(1.-.75*gp*fn); pvm=mix(pvm,gr*.72,smoothstep(.46,.60,n1.g*.5+n2.r*.5+.12*gp)*.85); }
            pvm=mix(pvm,pvm*1.16+.02,smoothstep(.25,.0,abs(wa.x+.55))*fn*(wa.w>1.5?1.:.4)); bs=mix(bs,pvm,st*awk);
            float wt=smoothstep(.1+aa,.1-aa,wa.z+jg*.5),bank=smoothstep(2.2,.2,wa.z+jg)*(1.-wt); bs=mix(bs,er*vec3(.62,.66,.60),bank*.7*awk); vec3 wc=mix(vec3(.035,.200,.190),vec3(.055,.33,.33),smoothstep(-5.5,-.5,wa.z)); float gl0=texture2D(uNoise,vW/13.+uT*vec2(.021,.035)).g*.5+texture2D(uNoise,vW/5.1-uT*vec2(.043,.026)).g*.5; wc+=vec3(.30,.44,.44)*smoothstep(.50,.78,gl0)*.26+vec3(.35,.42,.40)*smoothstep(.55,.05,abs(wa.z+.5))*smoothstep(.36,.66,gl0)*.55; bs=mix(bs,wc,wt*awk);
            diffuseColor.rgb=bs; rod=max(rod,awk*max(max(st,wt),max(yard*.85,bank*.7))); } }
          vec4 qk=uQ.w>0.?tear(vRel.xz):vec4(0.); if(qk.z+qk.w+qk.x>.001){ float in0=step(.0005,qk.x),dark=max(max(in0,qk.w),qk.z*.86); vec3 ash=mix(vec3(.030,.022,.034),vec3(.115,.082,.092),n1.b*.6+n2.r*.4)*(.7+.6*n1.r); float ly2=vAlt/7.+n2.g*1.6,lh2=fract(sin(floor(ly2)*12.98)*43758.5); vec3 wall=mix(vec3(.10,.050,.045),vec3(.24,.12,.085),lh2)*(.66+.6*n1.b); wall*=1.-.6*step(fract(ly2),.09); ash=mix(ash,wall,in0*step(vSl,.93)); rmp*=1.-max(max(in0,qk.w),smoothstep(.12,.5,qk.z)); diffuseColor.rgb=mix(diffuseColor.rgb,ash,dark); gr=mix(gr,ash,dark); bare=max(bare,dark); sea*=1.-dark; rod*=1.-dark; }`,
        light: `float sh=dot(reflectedLight.directDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),1e-3); vec3 vd=normalize(vRel); outgoingLight+=diffuseColor.rgb*vec3(.35,1.05,.40)*sh*(1.-dm)*(1.-sea)*(1.-bare)*pow(max(dot(vd,uSun),0.),3.)*.30; outgoingLight=trueHue(outgoingLight,gr,(.58-.34*bare)*(1.-dm)*(1.-rmp)*(1.-rod)*(1.-sea)); outgoingLight+=rmp*pt*(.14+.45*uNight);
          // Roof and street detail below the aerial approach. A filtered
          // floor texture under the blocks fades out before ground level.
#ifndef GREEN
          if(rd>550. && abs(place.x)<2400. && place.y< -1600. && place.y> -4650.){
            float amount=smoothstep(550.,1500.,rd)*(1.-smoothstep(1480.,2380.,abs(place.x)))
              *gw*smoothstep(-4650.,-4000.,place.y)*(1.-smoothstep(-2160.,-1600.,place.y))*(1.-rmp)*(1.-sea);
            vec2 block=abs(fract(place/vec2(110.,157.))-.5);
            float street=smoothstep(.414,.49,max(block.x,block.y));
            float roofs=texture2D(uNoise,place/840.).r;
            vec3 district=mix(vec3(.014,.031,.047),vec3(.29,.234,.195),roofs*roofs);
            district=mix(district,vec3(.235,.166,.113),street*.8);
            outgoingLight=mix(outgoingLight,district*(uAmb+uSunC*.25)+street*uNight*vec3(.33,.15,.04),amount);
          }
#endif
          if(uWet>.02&&rd<900.){ float pud=smoothstep(.55,.66,n2.g*.62+n1.r*.38)*(1.-sand)*(1.-snow)*smoothstep(.90,.96,vSl)*(1.-smoothstep(500.,900.,rd)),flat0=max(dm,max(rod,rmp*.6)); vec3 rn=normalize(vec3((n1.r-.5)*.05,1.,(n1.b-.5)*.05+.19)); vec3 rv=reflect(vd,rn); float fr=.10+.90*pow(1.-clamp(dot(-vd,rn),0.,1.),4.); outgoingLight=mix(outgoingLight,skyBase(rv)*1.1+uHor*.10,uWet*fr*clamp(.22*(1.-flat0)*pud+flat0*(.45+.55*pud),0.,1.)); }
          if(sea>0.){ vec3 wc=seaCol(place,vd,rd,1.-smoothstep(.31,1.,-vDirt),clamp(1.-vSl,0.,1.),-vDirt); outgoingLight=mix(outgoingLight,wc*mix(1.,.62+.38*clamp(sh*1.6,0.,1.),.5),sea); } if(uNight>0.) outgoingLight+=uNight*texture2D(uLights,vW/8192.).r*vec3(1.,.62,.22)*1.6*smoothstep(90.,500.,rd)*(1.-sea)*(1.-bare);
          if(sand>0. && rd>35. && rd<3500.){
            float drift=sin(dot(vW,vec2(.02454,.0767))-uT*.64+3.*n2.g);
            float low=1.-smoothstep(8.,100.,vAlt);
            float veil=smoothstep(35.,460.,rd)*(.075+.09*low+.055*drift)*(1.-smoothstep(1100.,3500.,rd));
            outgoingLight=mix(outgoingLight,vec3(.81,.62,.40)*(.22+uSunC*.28),veil*sand*(1.-rmp)*(1.-rod)*(1.-sea));
          }
          if(uWave<1e6&&uWave>0.){ float wd=(distance(place,uWC)-uWave)/(6.+uWave*.035); outgoingLight+=(uB*.5+vec3(.9,1.,.55))*exp(-wd*wd)*1.5; }
          if(qk.x+qk.y>.001){ float beat=.72+.28*sin(uT*2.3+n2.r*9.); vec3 q0=texture2D(uNoise,(uCW+vRel.xz)/150.+vec2(uT*.006,-uT*.004)).rgb,q1=texture2D(uNoise,(uCW+vRel.xz)/47.-vec2(uT*.011,uT*.007)).rgb; float pool=smoothstep(.90,.985,qk.x+(q1.g-.5)*.03),an=atan(vRel.z-uQ.y,vRel.x-uQ.x+1e-4),wob=(q1.r-.5)*.16+(n1.g-.5)*.10,rn=texture2D(uNoise,vec2((an+wob)*1.43,vAlt/900.+uT*.018)).g,run=smoothstep(.705,.745,rn+.05*qk.x+(q1.b-.5)*.05)*smoothstep(.05,.30,qk.x)*(1.-pool),halo=smoothstep(.58,.74,rn+.05*qk.x)*smoothstep(.05,.3,qk.x)*(1.-pool);
            outgoingLight+=ember(.34+.5*qk.y*beat)*qk.y*beat*(1.-step(.0005,qk.x)); outgoingLight+=vec3(.85,.15,.025)*qk.x*qk.x*(.10+.26*q1.r)*(1.-pool); outgoingLight+=vec3(.75,.12,.015)*halo*.30*(1.-run); outgoingLight=mix(outgoingLight,ember(.16+.42*q1.b),run); float crust=smoothstep(.10,.035,abs(q0.g+.35*(q1.r-.5)-.5)),hot=smoothstep(.035,.0,abs(q0.g+.35*(q1.r-.5)-.5)); outgoingLight=mix(outgoingLight,mix(vec3(.115,.026,.018)+vec3(.55,.09,.01)*q1.b*q1.b,ember(.30+.55*hot),max(crust*.85,smoothstep(.56,.70,q0.b))),pool); }
          // inside a block: a polished floor from wall to wall, lit by its lamps
          if(uRoomN>.5){ vec2 fw=uCW+vRel.xz; float fi=indoor(fw); if(fi<0.){ vec2 fq=fw/2.4,ff=abs(fract(fq)-.5); float ch2=mod(floor(fq.x)+floor(fq.y),2.),fa=clamp(rd*.004,.006,.4),jn=smoothstep(.485-fa,.5,max(ff.x,ff.y))*(1.-smoothstep(25.,70.,rd));
            float fk=0.; for(int i=0;i<3;i++){ vec2 d3=abs(fw-uRoom[i].xy)-uRoom[i].zw; if(max(d3.x,d3.y)<0.) fk=fract(uRoom[i].x*.137+uRoom[i].y*.071); } vec3 f1=fk<.35?vec3(.16,.27,.38):fk<.7?vec3(.40,.21,.13):vec3(.20,.31,.25),f2=fk<.35?vec3(.50,.54,.56):fk<.7?vec3(.60,.49,.36):vec3(.55,.54,.44);
            vec3 fc=mix(f1,f2,mix(ch2,.5,smoothstep(30.,90.,rd)))*(1.-.45*jn); fc=mix(f1*.8,fc,smoothstep(.0,.06,abs(-fi-1.6)-.28)); vec2 lq=abs(fract(fw/vec2(6.2,4.8))-.5); float gl2=smoothstep(.36,.10,lq.x)*smoothstep(.30,.06,lq.y);
            outgoingLight=fc*((uAmb*.85+uGnd*.35+uSunC*.10)*.95*(1.-.7*uNight)+uNight*vec3(1.,.66,.34)*.55)*(.86+.34*gl2)*(1.-.45*smoothstep(-1.1,0.,fi)); } }
          vec3 delta=vRel+uCam-uBike.xyz;
          outgoingLight*=1.-.55*uBike.w*(1.-smoothstep(.04,1.7,dot(delta.xz,delta.xz)))*(1.-smoothstep(.8,2.2,abs(delta.y)));`,
      });
      const me = new T.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; me.u = u; me.cake = K; me.lo = -900; me.hi = 900; this.scene.add(me); slim.add(me, this.scene); if (!l) { const g0 = new T.BufferGeometry(); g0.attributes = g.attributes; g0.setIndex(core); const c = this.core = new T.Mesh(g0, m); c.frustumCulled = false; c.receiveShadow = true; this.scene.add(c); } this.rings.push(me);
    }
  }
  makeGrass() {
    this.grass = []; const table = gfx.R && !/notable/.test(location.hash) && Table.can(gfx.R), list = [], once = LITE || table;
    const blade = (segs, k = 1) => {
      const p = [], ix = []; for (let i = 0; i <= segs; i++) { const t = i / segs; if (i === segs) p.push(0, 1, 0); else p.push(-k, t, 0, k, t, 0); }
      for (let i = 0; i < segs; i++) { const a = i * 2; if (i === segs - 1) ix.push(a, a + 1, a + 2); else ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(ix); return g; };
    // split: beyond that many metres a blade has one bend less. Nobody can see it there, and it is most of the grass
    const make = (R, count, lvl, segs, w, hgt, near, split) => {
      // Keep the multi-joint silhouette up close. Only the distant tier
      // collapses to a triangle, with width matched to the bent blade's area.
      const compact=LITE && table;
      const g = blade(segs);
      const cells = new Cells(count); count = cells.n; g.instanceCount = count;
      const u = { ...this.levelUniforms(lvl), ...cells.u, uStems:{value:0}, uTile: { value: 2 * R * WEDGE }, uCt: { value: new T.Vector2() }, uOff: { value: new T.Vector2() }, uGeo: { value: new T.Vector4(w, hgt, near, R) }, ...(table ? { uD0: { value: null }, uD1: { value: null }, uRow: { value: 0 } } : {}) };
      const STAND = STEM+' vec4 aR=seedOf(nr); ' + (table ? `vec2 rel=(fract(aR.xy-uOff)-.5)*uTile+uCt,wp=uCam.xz+rel; float di=length(rel); ivec2 ci=ivec2(nr%${ROW},uRow+nr/${ROW}); vec4 e0=texelFetch(uD0,ci,0),e1=texelFetch(uD1,ci,0);
          vec3 objectNormal=vec3(e0.z,sqrt(max(0.,1.-dot(e0.zw,e0.zw))),e0.w); vW=wp+uOrg.xz;` : SPOT + 'vec3 objectNormal=gn; vW=wp+uOrg.xz;'),
        GROW = `vH=position.y; ${table ? 'float ht=e0.y,gust=e1.a,base=e0.x;' : TALL + GUST + 'float base=hd.x-uL.z-.04;'} float an=aR.w*6.2832; vec2 sd=vec2(cos(an),sin(an));
          vec2 vd=normalize(rel+1e-3); vec2 pr=vec2(-vd.y,vd.x); sd=normalize(mix(sd,pr*sign(dot(sd,pr)+1e-3),.55)); vec2 fw=vec2(-sd.y,sd.x);
          vec2 lean=uWind*(.10+.95*gust+.12*sin(uT*4.6+aR.x*40.+aR.w*9.))*.62+fw*(aR.x-.5)*.75;
          vec2 bk=wp-uBike.xz; float bd2=dot(bk,bk); if(bd2<20.) lean+=normalize(bk+1e-3)*1.9*exp(-bd2*1.5)*uBike.w;
          float t=position.y,wd=uGeo.x*(1.-t*.55)*(1.+di/uGeo.w*1.5);
          vec3 transformed=vec3(uCam.x+rel.x,base,uCam.z+rel.y); transformed.xz+=sd*position.x*wd*smoothstep(.008,.085,ht)+lean*ht*t*t; transformed.y+=ht*t*(1.-.30*min(dot(lean,lean),2.3)*t); vHue=mix(aR.z,gust,.5);${once ? table ? ' vG=e1.rgb;' : TONE : ''}`;
      // On the ordinary hill every blade works out its light once for each of its corners and not for every dot on the screen. A blade is a few dots wide, nobody can see the difference,
      // and it was the most expensive thing on a phone. In the green world, where the air is much more complicated, the full version below takes over (slim in shared.js)
      const quick = u => !table ? null : ['HILL', 'GREEN'].map(k => new T.ShaderMaterial({ side: T.DoubleSide, defines: { [k]: 1 }, uniforms: { ...U, ...u, ...lamp }, vertexShader: '#include <packing>\n#define VERT\n' + SKY + HF + FINDV + `
        uniform highp sampler2D uD0,uD1; uniform int uRow,uStems; uniform float uTile; uniform vec2 uOff,uWind,uCt; uniform vec4 uGeo,uBike; uniform mat4 uShX; uniform sampler2D uShT; uniform float uShK; uniform vec4 uSpP,uSpD,uSpC,uTaP,uTaC; varying vec3 vC;
        float step3(float x){ return mix(clamp(x,0.,1.),.12*smoothstep(.01,.09,x)+.32*smoothstep(.20,.38,x)+.56*clamp(x,0.,1.),uToon); }
        float fall(float d,float R,float k){ float q=d/R,s=clamp(1.-q*q*q*q,0.,1.); return s*s/max(pow(d,k),.01); }
        float sunAt(vec2 p,float z){ return step(z,unpackRGBAToDepth(textureLod(uShT,p,0.))); }
        void main(){ vec2 vW; float vH,vHue; vec3 vG; vC=vec3(0.); ${STEM}
          ivec2 cell=ivec2(nr%${ROW},uRow+nr/${ROW}); vec4 e0=texelFetch(uD0,cell,0);
          if(e0.y<.008){ gl_Position=vec4(3.,3.,3.,1.); return; }
          vec4 aR=seedOf(nr),e1=texelFetch(uD1,cell,0);
          vec2 rel=(fract(aR.xy-uOff)-.5)*uTile+uCt,wp=uCam.xz+rel; float di=length(rel);
          vec3 objectNormal=vec3(e0.z,sqrt(max(0.,1.-dot(e0.zw,e0.zw))),e0.w); ${GROW}
          vec4 w0=vec4(transformed,1.); vec3 n0=objectNormal; float open=1.;
          if(uShK>.5){ vec3 q=(uShX*vec4(transformed+n0*.03,1.)).xyz; q.z-=.0004; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&q.z<=1.){ vec2 N=vec2(textureSize(uShT,0)),a=q.xy*N-.5,f=fract(a),b=(floor(a)+.5)/N,e=1./N; open=mix(mix(sunAt(b,q.z),sunAt(b+vec2(e.x,0.),q.z),f.x),mix(sunAt(b+vec2(0.,e.y),q.z),sunAt(b+e,q.z),f.x),f.y); vec2 g=abs(q.xy-.5); open=mix(open,1.,smoothstep(.36,.495,max(g.x,g.y))); } }
          w0.y+=dropY(w0.xz-uCam.xz); vec3 R=w0.xyz-uCam; gl_Position=projectionMatrix*viewMatrix*w0;
          vec3 D=mix(vG*mix(vec3(.26,.34,.67),vec3(1.9,1.34,.81),smoothstep(.03,.96,vH))*(.65+.67*vHue),vG*(.88+.30*vHue),.86*smoothstep(55.,215.,length(R.xz)));
          vec3 L=uSunC*(step3(dot(n0,uSun))*open);
          if(uSpC.x+uSpC.y>0.){ vec3 l=uSpP.xyz-w0.xyz; float d=length(l); l/=d; float a=smoothstep(uSpD.w,uSpC.w,dot(l,uSpD.xyz)); if(a>0.) L+=uSpC.rgb*(a*fall(d,uSpP.w,1.1)*step3(dot(n0,l))); }
          if(uTaC.x>0.){ vec3 l=uTaP.xyz-w0.xyz; float d=length(l); if(d<uTaP.w) L+=uTaC.rgb*(fall(d,uTaP.w,1.6)*step3(dot(n0,l/d))); }
          vec3 c=D*(L+mix(uGnd,uAmb,.5*n0.y+.5)); float sh=dot(D*L,vec3(.333))/max(dot(D,vec3(.333)),1e-3); vec3 e=normalize(R); float bl=pow(max(dot(e,uSun),0.),3.);
          c+=D*vec3(.35,1.05,.35)*sh*bl*vH*.7+uSunC*(sh*pow(max(dot(reflect(e,vec3(0.,1.,0.)),uSun),0.),10.)*vH*vH*.10);
          const vec3 lum=vec3(.2126,.7152,.0722); c=mix(c,D*dot(c,lum)/max(dot(D,lum),1e-3),.50*(1.-.5*uNight)); // The first band fades to zero inside 32 m, well before the 65 m haze onset.
          ${R===32 ? `if(uGreN+uWilN>.5) c=faded(c,R); vC=dusty(haunt(c,R,length(R)),R);` : 'vC=hazed(c,R,uHaze);'} }`,
        fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }' }));
      const skin = u => patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), {
        key: table ? 'grassT' : 'grass', land: true, uniforms: u,
        vhead: HF + FINDV + 'uniform int uStems;' + (table ? 'uniform highp sampler2D uD0,uD1; uniform int uRow;' : '') + `uniform float uTile; uniform vec2 uOff,uWind,uCt; uniform vec4 uGeo,uBike; varying vec2 vW; varying float vH,vHue;` + (once ? 'varying vec3 vG;' + GRASSCOL : ''),
        normal: STAND, begin: GROW,
        fhead: 'varying vec2 vW; varying float vH,vHue;' + (once ? 'varying vec3 vG;' : GRASSCOL),
        color: `vec3 g0=${once ? 'vG' : 'country(grassTone(vW),vec4(0.,0.,min(bioAt(uCW+vRel.xz).b,0.),0.),vW,0.)'};${once ? '' : ' if(uWave<1e6) g0=mix(blissTone(uCW+vRel.xz,999.),g0,max(grown(uCW+vRel.xz),fields(uCW+vRel.xz)));'} diffuseColor.rgb=g0*mix(vec3(.26,.34,.67),vec3(1.9,1.34,.81),smoothstep(.03,.96,vH))*(.65+.67*vHue); diffuseColor.rgb=mix(diffuseColor.rgb,g0*(.88+.30*vHue),.86*smoothstep(55.,215.,length(vRel.xz)));`,
        frag: s => s.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'),
        light: `float sh=dot(reflectedLight.directDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),1e-3); vec3 vd=normalize(vRel); float bl=pow(max(dot(vd,uSun),0.),3.);
          outgoingLight+=diffuseColor.rgb*vec3(.35,1.05,.35)*sh*bl*vH*.7; outgoingLight+=uSunC*sh*pow(max(dot(reflect(vd,normalize(vec3(0.,1.,0.))),uSun),0.),10.)*vH*vH*.10; outgoingLight=trueHue(outgoingLight,diffuseColor.rgb,.50);`,
      });
      const me = new T.Mesh(g, skin(u));
      groupStems(me,u);
      me.frustumCulled=false; me.receiveShadow=true; me.u=u; me.lvl=lvl;
      me.R=R; me.max=count; me.split=split;
      if(segs>1){
        const u2={...u,uFrom:{value:0},uStems:{value:0}};
        const lod=compact ? blade(1,segs>2?1.32:1.22) : blade(segs-1,segs>2?1.06:1.22);
        const low=me.low=new T.Mesh(lod,skin(u2));
        groupStems(low,u2);
        low.geometry.instanceCount=1; low.from=u2.uFrom; low.frustumCulled=false; low.receiveShadow=true;
        this.scene.add(low); slim.add(low,this.scene,quick(u2));
      }
      me.cells=cells; me.w=w; me.far=this.grass.length;
      this.scene.add(me); slim.add(me,this.scene,quick(u));
      this.grass.push(me); if(table) list.push({u,n:count,me});
    };
    make(32, 82000, 0, 3, .0165, .50, 0, 8); make(90, 72000, LITE ? 0 : 1, 2, .040, .57, 16, 28); make(260, 60000, 2, 1, .165, .70, 46, 0); if (table) this.table = new Table(list);
  }
  makeFlowers() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    const fl = (cx, cy, r, n, pet, mid, w) => { for (let k = 0; k < n; k++) { x.save(); x.translate(cx, cy); x.rotate(k / n * 6.283); const gr = x.createLinearGradient(0, 0, 0, -r); gr.addColorStop(0, mid); gr.addColorStop(.35, pet); gr.addColorStop(1, '#fff'); x.fillStyle = gr; x.beginPath(); x.ellipse(0, -r * .56, r * w, r * .46, 0, 0, 7); x.fill(); x.restore(); } const g = x.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, r * .28); g.addColorStop(0, '#fff2a0'); g.addColorStop(1, '#e79a10'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r * .25, 0, 7); x.fill(); };
    fl(64, 64, 56, 14, '#ffffff', '#e8f0ff', .15); fl(192, 64, 54, 6, '#ff9ad2', '#d8307e', .30); const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const n = 9000, R = 46, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const cells = new Cells(n); g.instanceCount = cells.n;
    const u = { ...this.levelUniforms(0), ...cells.u, uStems:{value:0}, uTile: { value: 2 * R }, uOff: { value: new T.Vector2() }, uGeo: { value: new T.Vector4(0, 0, 0, R) }, uF: { value: tex } };
    const m = patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'flower', uniforms: u, vhead: HF + FINDV + 'uniform int uStems; uniform float uTile; uniform vec2 uOff,uWind; uniform vec4 uGeo; varying vec2 vUv2; varying float vK;',
      normal: `${STEM} vec4 aR=seedOf(nr); vec3 objectNormal=vec3(0.,1.,0.); vec2 rel=(fract(aR.xy-uOff)-.5)*uTile; vec2 wp=uCam.xz+rel; float gw=1.; if(uWave<1e6) rK=gw=grown(uCW+rel); vec2 hd=hb(wp/uL.x+uCell); hd.y*=gw; float cS=coS(uCW+rel),cM=cS>-uCo2.y?coM(cS)*(1.-gw):0.; if(cM>0.) hd.x=mix(hd.x,.19*(uCW.y+rel.y)+coP(cS),cM); vec2 w2=wp+uOrg.xz; vec4 cl=texture2D(uNoise,w2/128.); vec4 cg=texture2D(uNoise,w2/70.-uBlow*.055);`,
      begin: `vec2 fp=wp/uL.x+uCell; float fu=1.-normalize(vec3(hb(fp-vec2(1.,0.)).x-hb(fp+vec2(1.,0.)).x,2.*uL.x,hb(fp-vec2(0.,1.)).x-hb(fp+vec2(0.,1.)).x)).y; float on=step(rockAt(hd.x-uL.z-uGY-.19*rel.y-bioAt(uCW+rel).a-asleep(uCW+rel),fu+.006,w2),.2)*step(mix(.40,.56,gw),cl.r+aR.z*.12)*step(abs(hd.y),.02)*step(abs(hf(ivec2(floor(fp+.5))).y)*gw,.1)*step(max(bioAt(uCW+rel).g,bioAt(uCW+rel).b),.34)*(1.-smoothstep(uGeo.w*.75,uGeo.w,length(rel)))*onMap(wp)*(gw<1.?step(blissPath(uCW+rel),.04)*(cM>.5?step(cS,-172.):1.):1.); if(gw<.5){ vec4 wa=wildAt(rel); if(wa.w>-.5) on*=step(.8,wa.x)*step(.3,wa.y)*step(.6,wa.z); } if(uRoomN>.5) on*=step(.2,indoor(uCW+rel)); vK=step(.5,texture2D(uNoise,w2/256.).g+aR.w*.2-.1); if(uQ.w>0.) on*=(1.-gulp(rel))*step(scorch(rel),.35); float sz=(.036+.030*aR.z)*on*(1.+length(rel)*.018); vUv2=vec2((uv.x+vK)*.5,uv.y);
        vec3 tc=normalize(vec3(-rel.x,1.6*length(rel)+.6,-rel.y)); vec3 rx=normalize(cross(vec3(0.,1.,0.),tc)),uy=cross(tc,rx); vec3 transformed=vec3(uCam.x+rel.x,hd.x-uL.z+.26+.30*aR.w,uCam.z+rel.y)+(rx*position.x+uy*position.y)*sz; transformed.xz+=uWind*(.04+.24*cg.r+.03*sin(uT*4.+aR.x*30.));`,
      fhead: 'varying vec2 vUv2; varying float vK; uniform sampler2D uF; uniform vec3 uBloom;', color: 'vec4 ft=texture2D(uF,vUv2); if(ft.a<.45) discard; diffuseColor.rgb=mix(ft.rgb,uBloom*(.55+.6*ft.g),clamp((ft.r-ft.g)*2.2,0.,1.)*smoothstep(.10,.20,ft.b));' });
    const me = new T.Mesh(g, m); groupStems(me,u); me.frustumCulled = false; me.receiveShadow = true; me.u = u; me.lvl = 0; me.R = R; me.max = cells.n; me.cells = cells; this.scene.add(me); this.grass.push(me);
  }
  // drawn trees: a trunk and a few round puffs, so the ink line reads
  makeTrees() {
    this.trees = []; const leaf = patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), { key: 'puff', ink: true, sprout: true, near: '12.5', color: `
      float nd=length(vRel);
      if(nd<8.5+17.*uSee.w) discard;
      if(uSee.w>.01){
        float far=length(uSee.xyz); vec3 to=uSee.xyz/max(far,1.); float along=dot(vRel,to);
        if(along<far-1.5){
          float open=length(vRel-to*along)/((1.2+5.4*along/far)*uSee.w);
          if(open<.80+.55*(texture2D(uNoise,vTwig.xy*.21+vTwig.z*.13).g-.3)) discard;
        }
      }
      float snow=step(.35,bioAt(uCW+vRel.xz).b);
      vec3 wood=vec3(.12,.055,.025);
      vec3 fir=mix(vec3(.012,.094,.069),vec3(.15,.40,.096),vColor.g);
      vec3 leafTint=vColor.b>.9?fir:vColor.b>.6?mix(fir,vec3(.73,.86,.98),snow):vColor.b>.3?vec3(.28,.14,.068):vColor.r>.9?uLeaf*.64:wood;
      float foliage=max(step(.9,vColor.r),step(.6,vColor.b));
      vec2 uv=vTwig.xz+vTwig.y*vec2(.42,.86);
      vec3 clusters=texture2D(uNoise,uv*.19).rgb;
      float fleck=smoothstep(.40,.71,clusters.g*.64+clusters.b*.46);
      leafTint*=mix(vec3(1.),vec3(.45,.58,.44)*(.57+fleck*.81),foliage);
      float lightLeaf=clamp(vColor.g*.78+.55*fleck-.13,0.,1.);
      vec3 tuft=mix(vec3(.28,.44,.68),vec3(1.22,1.13,.80),lightLeaf);
      diffuseColor.rgb=leafTint*mix(vec3(.62+.33*clusters.r),tuft,foliage);
      diffuseColor.rgb*=.62+.38*smoothstep(.15,3.8,vTwig.y);
      `, fhead: 'uniform vec3 uLeaf; uniform vec4 uSee; varying vec3 vTwig;', vhead: 'uniform vec2 uWind; varying vec3 vTwig;',
      begin: `vec3 transformed=position; vTwig=position;
        vec3 iw=instanceMatrix[3].xyz+uOrg;
        float gu=texture2D(uNoise,iw.xz/128.-uBlow*.055).r;
        transformed.xz+=uWind*(gu*1.1+.12*sin(uT*2.+iw.x*.049087385))*smoothstep(1.5,8.,position.y);` });
    const shape = (k, d) => {
      const P=[], Q=[], C=[], I=[];
      const add=(g,col,f)=>{
        const o=P.length/3, p=g.attributes.position, n=g.attributes.normal;
        // Three emits a triangle soup for each crown. Its lobe colour and
        // normal depend only on the original position within this sphere.
        const shared=g.index ? null : new Map();
        for(let i=0;i<p.count;i++){
          if(shared){
            const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);
            if(shared.has(key)){ I.push(shared.get(key)); continue; }
            shared.set(key,P.length/3); I.push(P.length/3);
          }
          const q=f(p,n,i);
          P.push(p.getX(i),p.getY(i),p.getZ(i)); Q.push(...q.n); C.push(...q.c);
        }
        if(g.index) for(const i of g.index.array) I.push(o+i);
      };
      const tr = new T.CylinderGeometry(.16, .34, 5, d ? 8 : 5, 1, true); tr.translate(0, 2.2, 0); add(tr, 0, (p, n, i) => ({ n: [n.getX(i), n.getY(i), n.getZ(i)], c: [0, 0, 0] })); const B = [[[0, 6.4, 0, 2.7], [1.5, 5.2, .7, 1.9], [-1.4, 5.3, -.6, 2.0], [.3, 8.2, -.3, 1.8]], [[0, 5.2, 0, 2.5], [.2, 7.4, .1, 2.0], [0, 9.2, 0, 1.3]], [[-.9, 5.6, .5, 2.3], [1.3, 6.3, -.2, 2.2], [.1, 7.6, .3, 2.0], [-.4, 5.0, -1.4, 1.7], [.7, 4.8, 1.4, 1.6]]][k];
      for (const [x, y, z, R] of B) { const g = new T.IcosahedronGeometry(R, d); g.translate(x, y, z); add(g, 1, (p, n, i) => { const v = new T.Vector3(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z).normalize(); const lobes = Math.sin(v.x*6 + y)*Math.cos(v.z*7 + x)*Math.sin(v.y*5 + z);
        const r = R * (1 + .16*lobes);
        p.setXYZ(i, x+r*v.x, y+r*v.y*.87, z+r*v.z);
        return { n: [v.x, v.y+.22*lobes, v.z], c: [1, .48 + .40*v.y + .12*lobes, 0] }; }); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
    const extra = (k, d) => {               // 3 palm, 4 cactus, 5 pine
      const P = [], Q = [], C = [], I = [], add = (g, c) => { const o = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); Q.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(...(typeof c === 'function' ? c(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)) : c)); } for (const i of g.index.array) I.push(o + i); };
      if (k === 3) { const n = 9, bend = y => .9 * (y / 8) ** 2; const t = new T.CylinderGeometry(.17, .33, 8, d > 1 ? 9 : 5, 12, true), p = t.attributes.position; t.translate(0, 4, 0); for (let i = 0; i < p.count; i++) { const y = p.getY(i), r = 1 + .16 * ((y * 1.6) % 1); p.setXYZ(i, p.getX(i) * r + bend(y), y, p.getZ(i) * r); } add(t, (x, y) => [0, (y * 1.6) % 1, .5]); const S = d > 1 ? 7 : 4; for (let f = 0; f < n; f++) { const a = f / n * 6.283 + (f % 2) * .2, L = 3.5 + .5 * (f % 3), up = f % 3 ? .55 : 1.1, ps = [], ix = []; for (let i = 0; i <= S; i++) { const u = i / S, r = L * u, y = 8 + up * Math.sin(u * 2.2) * 1.25 - 2.3 * u * u, w = .62 * Math.sin(Math.PI * Math.min(1, u * .86 + .13)) ** .7; for (const [s, dy] of [[-1, -.34], [0, 0], [1, -.34]]) ps.push(bend(8) + Math.cos(a) * r - Math.sin(a) * w * s, y + dy * w, Math.sin(a) * r + Math.cos(a) * w * s); if (i < S) for (const q of [0, 1]) { const o = i * 3 + q; ix.push(o, o + 3, o + 1, o + 1, o + 3, o + 4); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setIndex(ix); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); add(g, (x, y) => [0, .45 + .5 * Math.max(0, Math.min(1, (y - 6.6) / 2)), 1]); } const c = new T.IcosahedronGeometry(.34, 1); c.translate(bend(8), 7.8, 0); c.setIndex([...Array(c.attributes.position.count).keys()]); add(c, [0, .2, .5]); }
      else if (k === 4) { const cap = (x, y, z, r, h, tilt = 0) => { const g = new T.CapsuleGeometry(r, h, 4, d > 1 ? 12 : 7); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + .07 * Math.cos(a * 6); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } if (tilt) g.rotateZ(tilt); g.translate(x, y, z); add(g, (X, Y, Z, ny) => [0, .30 + .45 * Math.max(0, ny), 1]); }; cap(0, 2.6, 0, .46, 4.6); cap(.82, 2.6, 0, .28, .8, 1.571); cap(1.32, 3.5, 0, .29, 1.7); cap(-.72, 3.3, 0, .25, .6, 1.571); cap(-1.14, 3.9, 0, .26, 1.1); }
      else { const t = new T.CylinderGeometry(.16, .32, 2.4, 6, 1, true); t.translate(0, 1.1, 0); add(t, [0, 0, 0]); for (let q = 0; q < 4; q++) { const r = 2.5 - q * .56, g = new T.ConeGeometry(r, 3.2, d > 1 ? 14 : 7, 2, true); const pos = g.attributes.position;
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i), z=pos.getZ(i), y=pos.getY(i);
          const angle=Math.atan2(z,x), curl=Math.cos(5*angle+q*2.4);
          const taper=y<0?1+.14*curl:.78;
          pos.setXYZ(i,x*taper,y+(y<0?.34*curl:0),z*taper);
        }
        g.rotateY(q*1.36); g.computeVertexNormals();
        g.translate(0, 3.0 + q * 1.85, 0); const top = 4.6 + q * 1.85; add(g, (x, y) => top - y < 1.7 && q > 0 || top - y < .8 ? [0, .8, .75] : [0, .25 + .35 * (y - top + 3.2) / 3.2, 1]); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
    const M = [320, 2600], TL = LITE && !PRO ? [2, 0] : [3, 1]; for (let k = 0; k < 6; k++) for (let lod = 0; lod < 2; lod++) { const im = new T.InstancedMesh(k < 3 ? shape(k, lod ? TL[1] : TL[0]) : extra(k, lod ? TL[1] : TL[0]), leaf, M[lod]); im.frustumCulled = false; im.castShadow = im.receiveShadow = !lod; im.count = 0; if (lod) { let low; if (k < 3 && TL[1]) { low = new T.InstancedMesh(shape(k, 0), leaf, M[lod]); low.frustumCulled = false; low.count = 0; low.round = low.geometry; this.scene.add(low); } im.pick = new Pick(im, 7.5, 5.5, { low, cut: 340 }); } this.scene.add(im); (this.trees[k] ||= [])[lod] = [im]; if (!k && !lod) slim.add(im, this.scene); }
    this.chunks = new Map(); this.near = [];
  }
  // pixel art: every round tree becomes a tall layered fir, skirt over skirt of drooping branches with lit tips
  pixel(on) {
    if (on && !this.firs) { const fir = (h, R, n, m) => { const P = [], Q = [], C = [], I = [], pt = (x, y, z, g, b = 1, up = .55) => { const l = Math.hypot(x, z) || 1, k = Math.hypot(1, up); P.push(x, y, z); Q.push(x / l / k, up / k, z / l / k); C.push(0, g, b); return P.length / 3 - 1; }; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832; pt(Math.cos(a) * .30, 0, Math.sin(a) * .30, 0, 0); pt(Math.cos(a) * .16, h * .4, Math.sin(a) * .16, 0, 0); } for (let i = 0; i < 5; i++) { const a = i * 2, b = (i + 1) % 5 * 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
      for (let q = 0; q < n; q++) { const u = q / (n - 1), y = h * (.17 + .74 * u), r = R * (1 - u) ** .82 + .28, H = h / n * 1.75, top = pt(0, y + H, 0, .10, 1, 2), o = P.length / 3; for (let i = 0; i < m * 2; i++) { const a = (i + q * .83) / (m * 2) * 6.2832, tip = i % 2 === 0, j = .82 + .36 * Math.abs(Math.sin(i * 7.3 + q * 4.1 + h)), rr = r * (tip ? j : .56); pt(Math.cos(a) * rr, y - (tip ? .34 * r * j : -.10 * r), Math.sin(a) * rr, tip ? .92 : .30); } for (let i = 0; i < m * 2; i++) I.push(top, o + (i + 1) % (m * 2), o + i); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; }; this.round = this.trees.map(L => L.map(P => P[0].geometry)); const S = [[14, 3.1], [17.5, 2.7], [12, 3.4], , , [16, 3.2]]; this.firs = S.map(s => s && [fir(...s, LITE ? 8 : 11, LITE ? 6 : 8), fir(...s, LITE ? 5 : 7, 5)]); // they take the leaf colour of the tree they stand for
      this.firs.forEach((L, k) => L?.forEach((g, l) => { const c = this.round[k][l].attributes.color.array; let leaf = false; for (let i = 0; i < c.length; i += 3) if (c[i] > .9) { leaf = true; break; } if (leaf) { const q = g.attributes.color.array; for (let i = 0; i < q.length; i += 3) if (q[i + 2] > .9) { q[i] = 1; q[i + 2] = 0; } } })); }
    if (this.firs) this.trees.forEach((L, k) => { if (this.firs[k]) L.forEach((P, l) => { P[0].geometry = on ? this.firs[k][l] : this.round[k][l]; const w = P[0].pick?.low; if (w) w.geometry = on ? this.firs[k][l] : w.round; }); });
  }
  makeHouses() {
    const body = new T.BoxGeometry(1, 1, 1); body.translate(0, .5, 0); const rs = new T.Shape(); rs.moveTo(-.58, 0); rs.lineTo(0, .62); rs.lineTo(.58, 0); rs.closePath(); const roof = new T.ExtrudeGeometry(rs, { depth: 1.12, bevelEnabled: false }); roof.translate(0, 1, -.56); const im = (g, key, color) => { const m = new T.InstancedMesh(g, patch(new T.MeshLambertMaterial({}), { key, ink: true, sprout: true, vhead: HOLD(2,'attribute')+HOLD(2,'v')+'varying vec3 vP,vNo,vSc;', begin: 'vec3 transformed=position; '+PASS(2)+' vP=position; vNo=normal; vSc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));', fhead: HOLD(2,'v')+'varying vec3 vP,vNo,vSc;'+BORE(2), color: 'vec3 hm=vP*vSc; float hd=1e3; if(vCa0.w+vCa1.w>0.){ hd=bore(hm); if(hd<0.) discard; } '+color+' if(!gl_FrontFacing) diffuseColor.rgb=mix(vec3(.50,.40,.28),vec3(.34,.24,.15),step(.86,fract(hm.y/.45+.02)))*(.7+.3*rag(hm*.7)); if(hd<.55) diffuseColor.rgb*=mix(.14,.72,smoothstep(.07,.15,hd));' }), 900); m.material.side = T.DoubleSide; m.material.shadowSide = T.BackSide; wear(g, this.cuts ||= roads(900, 2)); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = true; m.count = 0; m.setColorAt(0, new T.Color(1, 1, 1)); this.scene.add(m); return m; };
    this.houses = [im(body, 'house', 'diffuseColor.rgb*=.9; vec2 hq=vec2(abs(vNo.x)>.5?vP.z*vSc.z:vP.x*vSc.x,vP.y*vSc.y); vec2 hf=fract(hq/vec2(3.4,3.2)); float sd=step(abs(vNo.y),.5),hk=fract(vSc.x*7.31),fn=smoothstep(170.,60.,length(vRel)); vec2 bk=hq/(hk<.5?vec2(.95,.42):vec2(99.,.55)); bk.x+=.5*mod(floor(bk.y),2.); float mt=max(step(.90,fract(bk.x)),step(.82,fract(bk.y))); diffuseColor.rgb*=mix(1.,mix(.86+.24*fract(sin(dot(floor(bk),vec2(12.9,78.2)))*43758.5),.55,mt),fn*sd); vec2 wd=abs(hf-vec2(.5,.55)); float fr=step(wd.x,.27)*step(wd.y,.26)*sd,wn=step(wd.x,.21)*step(wd.y,.20)*sd; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95),fr); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05,.20,.42),vec3(.55,.85,1.),step(.62,fract((hf.x+hf.y)*1.3))),wn); diffuseColor.rgb=mix(diffuseColor.rgb,uC*.8,wn*uNight);'), im(roof, 'roof', 'vec2 rq=vec2(vP.z*vSc.z/1.1,vP.y*vSc.y/.8); rq.x+=.5*mod(floor(rq.y),2.); vec2 rf=fract(rq)-vec2(.5,.95); diffuseColor.rgb*=mix(.94,.80+.26*fract(sin(dot(floor(rq),vec2(12.9,78.2)))*43758.5)-.34*step(.86,length(rf*vec2(1.1,1.))),smoothstep(190.,70.,length(vRel)));')]; this.houses[0].material.userData = {};
  }
  makeTurbines() {                                  // tall white wind turbines standing on the open hill
    const tower = new T.CylinderGeometry(.75, 1.9, 62, LITE ? 9 : 20, 1); tower.translate(0, 31, 0); const nac = new T.CapsuleGeometry(1.5, 5, LITE ? 2 : 6, LITE ? 8 : 14); nac.rotateX(Math.PI / 2); nac.translate(0, 62.5, .6);
    const bl = []; for (let k = 0; k < 3; k++) { const s = new T.Shape(); s.moveTo(-.35, 0); s.bezierCurveTo(-1.5, 5, -1.1, 9, -.16, 30); s.lineTo(.14, 30); s.bezierCurveTo(.55, 14, .6, 6, .35, 0); const g = new T.ExtrudeGeometry(s, { depth: .22, bevelEnabled: !LITE, bevelSize: .12, bevelThickness: .12, bevelSegments: 2, curveSegments: LITE ? 4 : 10 }); g.rotateZ(k * Math.PI * 2 / 3); g.translate(0, 0, -3.8); bl.push(g); } const hub = new T.SphereGeometry(1.5, LITE ? 8 : 16, LITE ? 6 : 12); hub.scale(1, 1, 1.5); hub.translate(0, 0, -3.4);
    const mat = patch(new T.MeshStandardMaterial({ color: 0xf6f9fb, roughness: .35 }), { key: 'turb', ink: true, sprout: true }), c = 90; const im = g => { const m = new T.InstancedMesh(g, mat, c); m.frustumCulled = false; m.castShadow = !LITE; m.count = 0; m.pick = new Pick(m, 66, 31, { keep: 130 }); this.scene.add(m); return m; };
    // Fixed and spinning parts each share a transform and one instance buffer.
    const batch = parts => {
      const g=new T.BufferGeometry(), p=[], n=[], ix=[];
      for(const part of parts){
        const offset=p.length/3, a=part.attributes;
        p.push(...a.position.array); n.push(...a.normal.array);
        if(part.index) for(const i of part.index.array) ix.push(offset+i);
        else for(let i=0;i<a.position.count;i++) ix.push(offset+i);
      }
      g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3)); g.setIndex(ix);
      return im(g);
    };
    this.turb = { body: [batch([tower,nac])], rot: [batch([...bl,hub])], list: [] };
  }
  chunk(cx, cz) {
    const k = cx * 65537 + cz; let c = this.chunks.get(k); if (c) return c; c = { t: [], h: [] }; const n = 10, C = n * TREE_CELL;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const t = treeAt(cx * n + i, cz * n + j); if (t) { t.y = height(t.x, t.z) - .15; c.t.push(t); } }
    for (let i = Math.ceil(cx * C / HOUSE - .5); (i + .5) * HOUSE < (cx + 1) * C; i++) for (let j = Math.ceil(cz * C / HOUSE - .5); (j + .5) * HOUSE < (cz + 1) * C; j++) { const h = houseAt(i, j); if (h) { h.y = Math.min(height(h.x, h.z - h.d / 2), height(h.x, h.z + h.d / 2)) - .5; h.house = true; c.h.push(h); } }
    this.chunks.set(k, c); return c;
  }
  *warm(x, z) { for (const L of this.levels) yield* L.warm(x, z); const n = 10 * TREE_CELL, R = LITE ? 820 : 1050; for (let i = Math.floor((x - R) / n); i <= Math.floor((x + R) / n); i++) for (let j = Math.floor((z - R) / n); j <= Math.floor((z + R) / n); j++) { raw(() => this.chunk(i, j)); yield; } }
  placeThings(x, z) {
    const n = 10 * TREE_CELL, R = LITE ? 820 : 1050, m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), O = this.org, cnt = Array.from({ length: 6 }, () => [0, 0]), P = new T.Vector3(), S = new T.Vector3(), col = new T.Color(); this.near = []; let nh = 0; const list = [], lim = this.q.grass < .5 ? 250 : 430;
    for (let i = Math.floor((x - R) / n); i <= Math.floor((x + R) / n); i++) for (let j = Math.floor((z - R) / n); j <= Math.floor((z + R) / n); j++) list.push([i, j, Math.hypot((i + .5) * n - x, (j + .5) * n - z)]); list.sort((a, b) => a[2] - b[2]);
    const wild = t => wave.r > 1e6 || grown(t.x, t.z) > .02 || lushAt(t.x, t.z) > .3 && !beached(t); for (const [i, j] of list) { const c = raw(() => this.chunk(i, j));
      for (const t of c.t) { if (this.gone.has(t) || !wild(t) || swallowed(t.x, t.z) || climb.on && climb.under(t.x, t.z, 22)) continue; const d = Math.hypot(t.x - x, t.z - z); if (d > R) continue; const lod = d < (PRO ? 60 : LITE ? 48 : 72) ? 0 : 1; const g = t.w ? Math.min(1, Math.max(0, (d - lim + 90) / 90)) : 0; if (g >= 1 && t.r > 2.6) continue; if (d < 90) this.near.push(t); const L = this.trees[t.k][lod][0], a = cnt[t.k][lod]; if (a >= L.instanceMatrix.count) continue; const s = t.s * (t.r > 2.6 ? 1 - g : 1 + .25 * g) * Math.min(1, (R - d) / 120); m.compose(P.set(t.x - O.x, t.y - O.y - low(t), t.z - O.z), q.setFromAxisAngle(up, t.r), S.set(s, s, s)); if (L.pick) L.pick.set(a, m); else L.setMatrixAt(a, m); cnt[t.k][lod]++; }
      for (const h of c.h) { if (this.gone.has(h) || nh >= 900 || !wild(h) || swallowed(h.x, h.z)) continue; const d = Math.hypot(h.x - x, h.z - z); if (d > R) continue; if (d < 90) this.near.push(h); m.compose(P.set(h.x - O.x, h.y - O.y - low(h), h.z - O.z), q.identity(), S.set(h.w, h.h, h.d)); h.i = nh; this.carve(h, true); this.houses.forEach((b, k) => { b.setMatrixAt(nh, m); b.setColorAt(nh, col.setRGB(...(k ? this.pal.roof[h.c < .5 ? 0 : 1] : this.pal.wall[h.c * 7 % 1 < .68 ? 0 : 1]))); }); nh++; } }
    if (this.homes) for (const h of this.homes) if (Math.abs(h.x - x) < 90 && Math.abs(h.z - z) < 90 && !this.gone.has(h) && !(wave.r > 0 && grown(h.x, h.z) > .2)) this.near.push(h);
    this.trees.forEach((L, k) => L.forEach((P, l) => { P[0].visible = cnt[k][l]>0; if (P[0].pick) { if(P[0].pick.low) P[0].pick.low.visible=P[0].visible; P[0].pick.n = cnt[k][l]; P[0].pick.sum = -1; return; } P[0].count = cnt[k][l]; const q = P[0].instanceMatrix; q.clearUpdateRanges(); q.addUpdateRange(0, Math.max(1, cnt[k][l]) * 16); q.needsUpdate = true; })); for (const [a, b] of this.cuts) for (const q of [a, b]) { q.clearUpdateRanges(); q.addUpdateRange(0, Math.max(1, nh) * 4); q.needsUpdate = true; } for (const b of this.houses) { b.visible = nh>0; b.count = nh; b.instanceMatrix.needsUpdate = true; b.instanceColor.needsUpdate = true; }
    if (this.chunks.size > 900) for (const k of [...this.chunks.keys()].slice(0, 400)) this.chunks.delete(k); if (this.gone.size > 400) this.gone.clear();
    raw(() => { const C = 420, L = this.turb.list = [], Q = 2600; for (let i = Math.floor((x - Q) / C); i <= Math.floor((x + Q) / C); i++) for (let j = Math.floor((z - Q) / C); j <= Math.floor((z + Q) / C); j++) { if (noise(i * .37, j * .37, 61) < .10 || hash(i, j, 62) < .35) continue; const X = (i + .2 + .6 * hash(i, j, 63)) * C, Z = (j + .2 + .6 * hash(i, j, 64)) * C; if (Math.abs(lane(X, Z).d) < 24 || cityMask(X, Z) > .1 || sandAt(X, Z) > .3 || peakAt(X, Z).h > 60) continue; const near = Math.hypot(X - x, Z - z) < 500; L.push({ x: X, z: Z, y: (near ? height(X, Z) : farHeight(X, Z)) - 1, p: hash(i, j, 65) * 6.28, r: .0 }); } });
    this.px = x; this.pz = z;
  }
  // just before the picture is drawn: what of all this does the camera see?
  cull() {
    const V = this.view = view, O = this.org, green = wave.r < 1e6, torn = U.uQ?.value.w > 0, y = (X, Z) => GRADE * (Z + O.z) - O.y + dropY(X - V.x, Z - V.z), out = [0, 0];
    // how far the hill lies above and below its even slope: looked up on a coarse net, one ring in every picture
    { const l = this.turn = ((this.turn ?? -1) + 1) % this.rings.length, L = this.levels[l], r = this.rings[l]; if (L.cx !== null) { let a = 1e9, b = -1e9; for (let j = -HALF; j <= HALF; j += 8) for (let i = -HALF; i <= HALF; i += 8) { const h = L.a[(((L.cz + j) & 255) * N + ((L.cx + i) & 255)) * 4] - GRADE * (L.cz + j) * L.s; if (h < a) a = h; if (h > b) b = h; } const m = 8 + L.s * (6 + HALF * .08); r.lo = a - m; r.hi = b + m; } }
    for (const r of this.rings) { const s = r.u.uL.value.x; r.visible = piece(V, r.cake, r.geometry, r.position.x, r.position.z, s, y, torn ? r.lo - 700 : green ? Math.min(r.lo, -90) : r.lo, green ? Math.max(r.hi, 60) : r.hi); }
    for (const g of this.grass) {
      if (!g.at) continue; const L = this.levels[g.lvl], C = g.cells, [cx, cz, t] = g.at, w = t / 16, m = 1.4 + .36 * w, s = L.s, at = (X, Z) => L.a[((Math.floor((V.z + O.z + Z) / s) & 255) * N + (Math.floor((V.x + O.x + X) / s) & 255)) * 4];
      const band = (a, b, c, d) => { const p = at(a, c), q = at(b, c), e = at(a, d), f = at(b, d), k = dropY((a + b) / 2, (c + d) / 2) - O.y; out[0] = Math.min(p, q, e, f) + k - m; out[1] = Math.max(p, q, e, f) + k + m; if (green || torn) { const z = GRADE * (V.z + O.z + c) + k; out[0] = Math.min(out[0], z - (torn ? 700 : 90)); out[1] = Math.max(out[1], z + 30); } return out; };
      const n = C.pick(V, t, g.u.uOff.value.x, g.u.uOff.value.y, cx, cz, g.w ? g.u.uGeo.value.z * .24 : 0, g.R, band, g.low ? g.split : 1e9), a = g.low ? C.a : n; g.off = !n; g.total = n * C.use; C.u.uPk.value.set(C.use, C.per); g.visible = a > 0; g.geometry.instanceCount = a * C.use; if (g.low) { g.low.visible = n > a; g.low.from.value = a * C.use; g.low.geometry.instanceCount = (n - a) * C.use; }
    }
    this.core.position.copy(this.rings[0].position); for (const b of [...this.turb.body, ...this.turb.rot]) b.pick.step(V, true);
    for (const L of this.trees) L[1][0].pick.step(V);
  }
  // trees and houses throw no shadow while they are still under the grass
  shade(on) { if (this.sh === on) return; this.sh = on; for (const L of this.trees) L[0][0].castShadow = on; for (const h of this.houses) h.castShadow = on; if (!LITE) for (const b of [...this.turb.body, ...this.turb.rot]) b.castShadow = on; }
  // the roads smashed through a house (js/holes.js)
  carve(h) { this.cuts.forEach(([A, B], k) => { const c = h.cut?.[k]; if (c) { A.setXYZW(h.i, c[0], c[1], c[2], c[3]); B.setXYZW(h.i, c[4], c[5], c[6], c[7]); } else A.setW(h.i, 0); }); }
  road(h) { if (h.i === undefined) return; this.carve(h); for (const L of this.cuts) for (const q of L) { if (!q.updateRanges.length) q.addUpdateRange(h.i * 4, 4); else if (q.updateRanges[0].start !== 0 && q.updateRanges[0].start !== h.i * 4) { q.clearUpdateRanges(); q.addUpdateRange(0, this.houses[0].count * 4); } q.needsUpdate = true; } }
  smash(t) { this.gone.add(t); t.hide?.(); this.near = this.near.filter(q => q !== t); this.px = undefined; }
  update(p, dt, cam, force, dir = { x: 0, z: -1 }, high = 0) {
    this.ahead.look(p.x, p.z, dt); raw(() => { for (const L of this.levels) L.center(p.x, p.z); }); const O = this.org;
    this.rings.forEach((r, l) => { const s = this.levels[l].s, cx = Math.floor(p.x / (2 * s)) * 2, cz = Math.floor(p.z / (2 * s)) * 2; r.u.uCell.value.set(cx & 255, cz & 255); r.position.set(cx * s - O.x, 0, cz * s - O.z); r.u.uL.value.z = O.y; });
    const gq = this.q.grass, gk = this.gk = this.gk === undefined || force ? gq : this.gk + Math.max(-dt * .8, Math.min(dt * .12, gq - this.gk));          // the number of blades drifts, it never jumps; fewer blades are a little broader
    for (const g of this.grass) { const s = this.levels[g.lvl].s, w = g.u.uCt, t = 2 * g.R * (w ? WEDGE : 1), k = w ? g.R * .44 : 0; if (w) w.value.set(dir.x * k, dir.z * k); const wx = cam.x + O.x + dir.x * k, wz = cam.z + O.z + dir.z * k; g.off = high >= g.R * 1.5 + 30; if (g.off) { g.at = null; g.visible = false; if (g.low) g.low.visible = false; continue; } g.u.uCell.value.set(((O.x / s) % 256 + 256) % 256, ((O.z / s) % 256 + 256) % 256); g.u.uOff.value.set(((wx / t) % 1 + 1) % 1, ((wz / t) % 1 + 1) % 1); g.u.uL.value.z = O.y; { const L = this.levels[g.lvl]; g.u.uOnMap.value.set(L.cx * s - O.x, L.cz * s - O.z); } const k1 = LITE && g.w ? gk ** (1 + g.far * .35) * (g.far ? .85 : 1) : gk; g.cells.use = Math.max(1, Math.floor(g.cells.per * Math.min(1, k1))); g.at = [wx - cam.x - O.x, wz - cam.z - O.z, t]; if (g.w) g.u.uGeo.value.x = g.w * (1 + .55 * (1 - k1) ** 1.5); }          // phones thin out the distance first, and what is left there is broader
    this.shade(wave.r > 900); const still = wave.r < 1e6 && !wave.start; this.wakeT = (this.wakeT || 0) + dt;                 // while the wave runs outwards everything near it is set down again a few times
    if (still && wave.r < 0) { if (this.px !== null) { this.px = null; this.near = []; } } else if (force || this.px == null || Math.hypot(p.x - this.px, p.z - this.pz) > 34 || wave.r > 0 && wave.r < 2600 && this.wakeT > (LITE ? .6 : .3)) { this.wakeT = 0; this.placeThings(p.x, p.z); }
    const m = new T.Matrix4(), a = new T.Matrix4(), T_ = this.turb, n = Math.min(T_.list.length, 90); for (let i = 0; i < n; i++) { const t = T_.list[i]; a.makeRotationY(.35); if (beached(t)) a.makeScale(0, 0, 0); a.setPosition(t.x - O.x, t.y - O.y - low(t), t.z - O.z); T_.body.forEach(b => b.pick.set(i, a)); m.makeRotationZ(-U.uT.value * .95 - t.p).setPosition(0, 62.5, 0); a.multiply(m); T_.rot.forEach(b => b.pick.set(i, a)); } for (const b of [...T_.body, ...T_.rot]) b.pick.n = n;
  }
}
