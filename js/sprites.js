// Real sprites, drawn live: every zombie and every villager is a small picture of few pixels that always faces you, like in an old
// game. The bodies of folk.js and pixels.js are drawn very small into the cells of one sheet, as seen from where you stand
// (turned in steps of 22.5 degrees), the dead 18 times a second in 8 bits, people 20 times a second in 16 bits. A crowd is then one single call.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, gfx, patch } from './shared.js';
import { PX, PIXGLSL } from './pixels.js';
const W = 1024, H = 2048, Z8 = 50, Z16 = 82, SPLIT = 700, HI = .0305;            // the sheet, the two sizes of cells, where the second kind begins, one pixel of the finer kind in metres
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2, STEP = TAU / 16, TILT = .20;
export const FPS8 = 18, FPS16 = 20;
export class Sprites {
  constructor(near, poses, head, bones) {
    this.near = near; this.n = 0; this.f = 0; this.cells = []; const c8 = Math.floor(W / Z8), r8 = Math.floor(SPLIT / Z8), c16 = Math.floor(W / Z16), r16 = Math.floor((H - SPLIT) / Z16);
    for (let j = 0; j < r8; j++) for (let i = 0; i < c8; i++) this.cells.push({ x: i * Z8, y: j * Z8, z: Z8, e: null, u: -9 }); this.n8 = this.cells.length; for (let j = 0; j < r16; j++) for (let i = 0; i < c16; i++) this.cells.push({ x: i * Z16, y: SPLIT + j * Z16, z: Z16, e: null, u: -9 }); this.at = [0, this.n8];
    this.rt = new T.WebGLRenderTarget(W, H, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, depthBuffer: true }); this.scene = new T.Scene(); this.scene.matrixAutoUpdate = false; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const hp = poses.rest.Head.p, u = { uBones: { value: poses.tex }, uHB: { value: poses.at.Head }, uHP: { value: new T.Vector3(hp.x, hp.y, hp.z) } };
    // the little painter: one body into one cell. Colour (as its root) and, in the alpha, how near each point is
    const mat = (px) => new T.ShaderMaterial({ uniforms: u, side: px ? T.FrontSide : T.DoubleSide, vertexShader: `${head}
      uniform float uHB; uniform vec3 uHP; varying vec3 vCol,vN; varying float vSh,vSl,vD; varying vec3 vP;
      void main(){ ${bones} vec4 p4=vec4(position,1.); ${px ? '' : 'if(abs(aB.x-uHB)<.5&&aB.z<.5){ p4.xyz=(p4.xyz-uHP)*vec3(1.42,1.36,1.42)+uHP; }'}
        vec3 pp=vec3(dot(ba,p4),dot(bb,p4),dot(bc,p4)),n3=normalize(vec3(dot(ba.xyz,normal),dot(bb.xyz,normal),dot(bc.xyz,normal)));
        float cd=cos(iP.z),sd=sin(iP.z),ct=cos(iP.w),st=sin(iP.w); vec3 q=vec3(-pp.x*cd+pp.z*sd,pp.y-iM.z,-pp.x*sd-pp.z*cd),m=vec3(-n3.x*cd+n3.z*sd,n3.y,-n3.x*sd-n3.z*cd);
        vN=vec3(m.x,m.y*ct-m.z*st,m.z*ct+m.y*st); vec2 s=vec2(q.x,q.y*ct-q.z*st); vD=q.z*ct+q.y*st; vP=position;
        float sl=floor(aB.w); vSl=sl; vSh=fract(aB.w); vCol=${px ? 'pixC' : 'slotC'}(sl,un24(iC.x),un24(iC.y),un24(iC.z),un24(iC.w));
        vec2 lim=clamp(s/iM.x,-iM.y,iM.y); gl_Position=vec4(iP.xy+lim*vec2(${(2 / W).toFixed(8)},${(2 / H).toFixed(8)}),clamp(-vD*.3,-.98,.98),1.); }`,
      fragmentShader: `precision highp float; varying vec3 vCol,vN,vP; varying float vSh,vSl,vD; ${px ? '' : 'uniform vec3 uHP;'}
      void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float l=dot(n,normalize(vec3(-.45,.72,.55)));
        ${px ? `vec3 c=vCol*(vSh>.7?1.30:vSh>.4?1.:.56); c*=l<.02?.55:n.y>.75?1.22:1.; c=sqrt(clamp(c,0.,1.)); c=floor(c*7.+.5)/7.; if(vSl>5.5&&vSl<6.5) c=vec3(1.,.95,.25);`
        : `float t=l*.5+.5,ck=mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)-.5; t=floor(t*4.6+ck*.42)/4.; vec3 c=vCol*(.60+.55*vSh); c=c*mix(vec3(.34,.30,.52),vec3(1.28,1.20,1.04),clamp(t,0.,1.)); c=sqrt(clamp(c,0.,1.)); c=floor(c*15.+.5)/15.; if(vSl>8.5&&vSl<9.5) c=vec3(.75,.98,1.);`}
        gl_FragColor=vec4(c,.12+.86*clamp(vD*.36+.5,0.,1.)); }` });
    this.m8 = mat(true); this.m16 = mat(false); this.sets = [];
    // wipes a cell before it is drawn anew
    const wg = new T.InstancedBufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); wg.setIndex([0, 1, 2, 0, 2, 3]); this.wa = new T.InstancedBufferAttribute(new Float32Array(this.cells.length * 4), 4).setUsage(T.DynamicDrawUsage); wg.setAttribute('iR', this.wa); wg.instanceCount = 0;
    this.wipe = new T.Mesh(wg, new T.ShaderMaterial({ depthFunc: T.AlwaysDepth, side: T.DoubleSide, vertexShader: 'attribute vec4 iR; void main(){ gl_Position=vec4(iR.xy+position.xy*iR.zw,1.,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' })); this.wipe.frustumCulled = false; this.wipe.renderOrder = -1; this.scene.add(this.wipe); this.nw = 0;
    // the cards that stand in the world
    const N = this.max = LITE ? 220 : 420, g = this.g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.A = {}; for (const [k, s] of [['cP', 4], ['cU', 4], ['cM', 4]]) { this.A[k] = new T.InstancedBufferAttribute(new Float32Array(N * s), s).setUsage(T.DynamicDrawUsage); g.setAttribute(k, this.A[k]); } g.instanceCount = 0;
    const su = { uSheet: { value: this.rt.texture } }, VH = 'attribute vec4 cP,cU,cM; varying vec2 vQ; varying vec4 vU,vM;', card = 'vQ=position.xy*.5+.5; vU=cU; vM=cM;';
    const m = this.mat = patch(new T.MeshLambertMaterial(), { key: 'cards', vivid: true, uniforms: su, vhead: VH, normal: 'vec3 objectNormal=normalize(normalize(uSun)*.75+vec3(0.,.6,0.));',
      begin: `${card} vec3 toC=uCam-(modelMatrix*vec4(cP.xyz,1.)).xyz; float hz=max(length(toC.xz),.001); vec3 rr=vec3(toC.z,0.,-toC.x)/hz; vec3 dd=toC/max(length(toC),.001),uu=cross(dd,rr); vec3 transformed=cP.xyz+rr*position.x*cM.x+uu*position.y*cM.y; transformed.y+=uLev.y*(transformed.z-cP.z);`,
      fhead: `uniform sampler2D uSheet; varying vec2 vQ; varying vec4 vU,vM; vec4 cardC(){ vec2 S=vec2(${W}.,${H}.),px=vQ*vU.z; vec2 fw=fwidth(px); float f=max(fw.x,fw.y); vec2 o=vU.xy; float hi=vU.z-1.;
        vec2 c=clamp(floor(px),0.,hi); vec4 a=texture2D(uSheet,(o+c+.5)/S);
        if(f>1.15){ vec4 s=vec4(0.); float n=0.; vec2 d=fw*.27; for(int i=0;i<4;i++){ vec2 q=clamp(floor(px+d*vec2(i==0||i==3?-1.:1.,i<2?-1.:1.)),0.,hi); vec4 t=texture2D(uSheet,(o+q+.5)/S); if(t.a>.05){ s+=t; n+=1.; } } if(n<1.5) discard; s/=n; return vec4(s.rgb*mix(1.,.86,step(n,3.5)),1.); }
        vec4 l=texture2D(uSheet,(o+vec2(max(c.x-1.,0.),c.y)+.5)/S),r=texture2D(uSheet,(o+vec2(min(c.x+1.,hi),c.y)+.5)/S),u=texture2D(uSheet,(o+vec2(c.x,min(c.y+1.,hi))+.5)/S),d=texture2D(uSheet,(o+vec2(c.x,max(c.y-1.,0.))+.5)/S); float near=max(max(l.a,r.a),max(u.a,d.a));
        if(vM.z<-.5&&a.a>.05) discard; if(a.a<.05){ if(near<.05) discard; return vec4(vM.w<.5?vec3(.055,.030,.095):mix(vec3(.07,.035,.10),(l.a>.05?l.rgb:r.a>.05?r.rgb:u.a>.05?u.rgb:d.rgb)*.42,.55),.5); }
        if(near>a.a+(vM.w<.5?.085:.075)) return vec4(vM.w<.5?a.rgb*.30:a.rgb*.52,1.); return vec4(a.rgb,1.); }`,
      color: `vec4 cc=cardC(); if(vM.z>.001&&vM.z<=1.){ vec2 gp=floor(vQ*vU.z*.5); if(fract(sin(dot(gp,vec2(12.9898,78.233)))*43758.5453)<vM.z*1.04) discard; } diffuseColor.rgb=cc.rgb*cc.rgb; { float lc=dot(diffuseColor.rgb,vec3(.3,.56,.14)); diffuseColor.rgb=max(vec3(0.),mix(vec3(lc),diffuseColor.rgb,vM.w<.5?1.42:1.22))*(vM.w<.5?.80:.86); } diffuseColor.rgb*=1.+min(vU.w,0.); if(vU.w>.5) diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.3,.56,.14)))*vec3(.62,.66,.75);`,
      light: `outgoingLight=outgoingLight*.86+diffuseColor.rgb*(uAmb*.42+uNight*.12+.03); { bool eye=vM.w<.5&&cc.r>.97&&cc.g>.86&&cc.b<.45||vM.w>.5&&cc.b>.99&&cc.g>.95&&cc.r<.8; if(eye) outgoingLight=vM.w<.5?vec3(1.55,.78,.02):vec3(.5,1.5,1.9); } if(vM.z>1.5) outgoingLight=vec3(1.7);`,
      frag: s => s.replace(/}\s*$/, ' if(length(vRel)<90.) gl_FragColor.a=.315; }') });          // near ones stay sharp however fast he goes
    const o = this.card = new T.Mesh(g, m); o.frustumCulled = false; o.layers.set(1); o.castShadow = true; o.receiveShadow = true; o.visible = false; near.add(o);
    const dm = o.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); dm.onBeforeCompile = s => { Object.assign(s.uniforms, su, { uSun: U.uSun }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun;' + VH).replace('#include <begin_vertex>', `${card} vec3 rr=normalize(vec3(uSun.z,0.,-uSun.x)+1e-4); vec3 transformed=cP.xyz+rr*position.x*cM.x*.85+vec3(0.,1.,0.)*position.y*cM.y;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSheet; varying vec2 vQ; varying vec4 vU,vM;').replace('#include <clipping_planes_fragment>', `if(texture2D(uSheet,(vU.xy+floor(vQ*vU.z)+.5)/vec2(${W}.,${H}.)).a<.05||vM.z>.6&&vM.z<=1.) discard;`); }; dm.customProgramCacheKey = () => 'cards';
  }
  // a body that can be drawn: its geometry gets room for as many as may change at once
  body(g, px, M) { const A = {}; for (const n of ['iP', 'iA', 'iC', 'iM']) { A[n] = new T.InstancedBufferAttribute(new Float32Array(M * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(n, A[n]); } g.instanceCount = 0; const m = new T.Mesh(g, px ? this.m8 : this.m16); m.frustumCulled = false; m.visible = false; this.scene.add(m); const s = { g, m, A, M, n: 0, px }; this.sets.push(s); return s; }
  begin(org, cam) { this.org = org; { const s = U.uSee.value; this.view = s.x || s.z ? s : null; } this.n = 0; this.nw = 0; this.f++; for (const s of this.sets) s.n = 0; const R = gfx.R; void R; this.eye = cam; this.now = performance.now() / 1000; }
  cell(e, px) { const c0 = this.cells[e.cl]; if (c0 && c0.e === e) { c0.u = this.f; return c0; } const a = px ? 0 : this.n8, b = px ? this.n8 : this.cells.length, n = b - a, k = px ? 0 : 1; for (let t = 0; t < n; t++) { const i = this.at[k] = a + (this.at[k] - a + 1) % n, c = this.cells[i]; if (c.u >= this.f - 1) continue; c.e = e; c.u = this.f; e.cl = i; e.k18 = -1; return c; } return null; }
  // e as in Crowd.draw, s: its body, row: gives the rows of the pose picture
  put(e, s, rows, o) {
    if (this.n >= this.max) return; const px = s.px, c = this.cell(e, px); if (!c) return; const k = this.eye, h0 = px ? .98 : .92, tall = e.tall || 1, wide = e.wide || 1, X = e.x - this.org.x, Y = e.y - this.org.y, Z = e.z - this.org.z, dx = k.x - X, dy = k.y - Y - h0 * tall, dz = k.z - Z, far = dx * dx + dz * dz > (LITE ? 1600 : 4900), step = Math.floor(this.now * (px ? FPS8 : FPS16) * (far ? .5 : 1) + (e.ph ??= Math.random()));
    if (step !== e.k18 && s.n < s.M) { e.k18 = step; e.qx = e.x; e.qy = e.y; e.qz = e.z; const i = s.n++ * 4, P = s.A.iP.array, A = s.A.iA.array, C = s.A.iC.array, M = s.A.iM.array, r = rows(e, o); P[i] = (c.x + c.z / 2 + .27) / W * 2 - 1; P[i + 1] = (c.y + c.z / 2 + .27) / H * 2 - 1; P[i + 2] = Math.round((Math.atan2(dx, dz) - e.yaw) / STEP) * STEP; P[i + 3] = Math.round(cl(Math.atan2(dy, Math.hypot(dx, dz)), -.6, 1.25) / TILT) * TILT; A[i] = r[0]; A[i + 1] = r[1]; A[i + 2] = r[2]; A[i + 3] = 0; C.set(e.col, i); M[i] = px ? PX : HI; M[i + 1] = c.z / 2 - 1; M[i + 2] = h0; M[i + 3] = 0; const w = this.nw++ * 4, B = this.wa.array; B[w] = c.x / W * 2 - 1; B[w + 1] = c.y / H * 2 - 1; B[w + 2] = c.z / W * 2; B[w + 3] = c.z / H * 2; }
    const j = this.n++ * 4, a = this.A.cP.array, u = this.A.cU.array, m = this.A.cM.array, half = c.z / 2 * (px ? PX : HI); a[j] = e.qx - this.org.x; a[j + 1] = e.qy - this.org.y + h0 * tall; a[j + 2] = e.qz - this.org.z; a[j + 3] = 0; u[j] = c.x; u[j + 1] = c.y; u[j + 2] = c.z; u[j + 3] = e.grey ? 1 : -(e.dim || 0); m[j] = half * wide; m[j + 1] = half * tall; { const V = this.view, L = V ? Math.hypot(V.x, V.z) : 0; let g = 0; if (L > .5) { const t = (-dx * V.x - dz * V.z) / L, off = Math.abs(-dx * V.z + dz * V.x) / L; if (t > -.5 && t < L - .25 && off < half * wide * .42 + .30) g = t < L * .62 ? 2 : 1; } if (g > 1) { this.n--; return; } m[j + 2] = g ? -1 : (e.flash || 0) > .35 ? 2 : Math.min(1, e.fade || 0); } m[j + 3] = px ? 0 : 1;
  }
  end() {
    const R = gfx.R, send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }; this.card.visible = this.n > 0; this.g.instanceCount = this.n; if (this.n) for (const k in this.A) send(this.A[k], this.n);
    if (!this.nw || !R) return; this.wipe.geometry.instanceCount = this.nw; send(this.wa, this.nw); for (const s of this.sets) { s.m.visible = s.n > 0; s.g.instanceCount = s.n; if (s.n) for (const k in s.A) send(s.A[k], s.n); } this.draw(R);
  }
  draw(R) { const t = R.getRenderTarget(), ac = R.autoClear, sh = R.shadowMap.autoUpdate, nu = R.shadowMap.needsUpdate; R.autoClear = false; R.shadowMap.autoUpdate = false; R.shadowMap.needsUpdate = false; R.setRenderTarget(this.rt); if (!this.clean) { this.clean = true; const c = new T.Color(), al = R.getClearAlpha(); R.getClearColor(c); R.setClearColor(0, 0); R.clear(true, true, false); R.setClearColor(c, al); } R.render(this.scene, this.cam); R.setRenderTarget(t); R.autoClear = ac; R.shadowMap.autoUpdate = sh; R.shadowMap.needsUpdate = nu; }
}
