// From one world into the next without a cut. At the moment of the blow the last finished picture is copied; then the world behind it changes
// at once, with everybody still in the same place on the screen, and the old picture is pushed away: by a ring that runs out from the blow,
// or by the king's finger, like a page on a phone. Costs one copy and one full-screen square while it runs, nothing at all otherwise.
import * as T from '../vendor/three.module.min.js';
const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', FS = `
varying vec2 v; uniform sampler2D tO; uniform vec2 uC; uniform float uA,uK,uT,uMode,uDir,uCalm;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 q=(v-uC)*vec2(uA,1.); float T12=floor(uT*24.);
  vec2 cell=floor(v*vec2(40.*uA,40.)),big=floor(v*vec2(9.*uA,9.)); float n=(h2(cell+T12*.13)-.5)*.085+(h2(big+3.7)-.5)*.17; n*=1.-.8*uCalm;
  float e,reach; vec2 out1; if(uMode<.5){ e=length(q); reach=length(vec2(max(uC.x,1.-uC.x)*uA,max(uC.y,1.-uC.y)))+.25; out1=q/max(e,1e-3); }
  else { e=uDir>0.?v.x*uA:(1.-v.x)*uA; e+=(v.y-.5)*.18; reach=uA+.35; out1=vec2(uDir,0.); }
  float R=uK*reach-.10,d=e+n-R; if(d<-.035) discard;
  if(d<0.){ gl_FragColor=vec4(mix(vec3(.30,.95,1.),vec3(1.),smoothstep(-.035,-.004,d)),smoothstep(-.035,-.012,d)); return; }
  float near=exp(-d*7.),row=floor(v.y*46.),jit=(h2(vec2(row,T12))-.5)*step(.55,h2(vec2(row,T12+5.)))*.10*near*(1.-uCalm);
  vec2 w=v+vec2(jit,0.)-out1*vec2(1./uA,1.)*near*.060; float s=.012*near+.002;
  vec3 c=vec3(texture2D(tO,w+vec2(s,0.)).r,texture2D(tO,w).g,texture2D(tO,w-vec2(s,0.)).b);
  c=mix(c,vec3(1.,.16,.62)*(.55+.45*h2(cell+T12)),step(.93,h2(cell*.37+T12))*near*.85*(1.-uCalm)); c*=1.+.5*near;
  gl_FragColor=vec4(c,1.); }`;
export class Swap {
  constructor() {
    this.k = 1; this.want = this.have = false; this.sc = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.u = { tO: { value: null }, uC: { value: new T.Vector2(.5, .5) }, uA: { value: 1 }, uK: { value: 0 }, uT: { value: 0 }, uMode: { value: 0 }, uDir: { value: 1 }, uCalm: { value: 0 } };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); m.frustumCulled = false; this.sc.add(m); this.mesh = m; this.size = new T.Vector2();
  }
  // ask for the picture that is just being drawn. c: where the blow lands on the screen (0..1, up is +). secs: how long the old picture takes to go
  ask(c, o = {}) { this.want = true; this.have = false; this.next = { x: c?.x ?? .5, y: c?.y ?? .5, mode: o.swipe ? 1 : 0, dir: o.dir || 1, T: o.T || .62, calm: o.calm ? 1 : 0 }; }
  // the worlds have changed places: from now on the copy is on top and goes away
  go() { const n = this.next, u = this.u; if (!n) return; this.k = 0; this.T = n.T; u.uC.value.set(n.x, n.y); u.uMode.value = n.mode; u.uDir.value = n.dir; u.uCalm.value = n.calm; this.have = false; }
  // after the game has drawn its picture. raw: seconds, never slowed down
  after(R, raw) {
    if (!this.want && this.k >= 1) return; R.setRenderTarget(null);
    if (this.k < 1) { this.k = Math.min(1, this.k + Math.min(raw, .04) / this.T); const u = this.u; u.uK.value = 1 - (1 - this.k) ** 1.7; u.uT.value += raw; R.getDrawingBufferSize(this.size); u.uA.value = this.size.x / this.size.y; const a = R.autoClear; R.autoClear = false; R.render(this.sc, this.cam); R.autoClear = a; if (this.k >= 1 && !this.want) this.free(); }
    if (this.want) { R.getDrawingBufferSize(this.size); const { x, y } = this.size; if (!this.tex || this.tex.image.width !== x || this.tex.image.height !== y) { this.tex?.dispose(); this.tex = new T.FramebufferTexture(x, y); this.tex.minFilter = this.tex.magFilter = T.LinearFilter; this.tex.generateMipmaps = false; } R.copyFramebufferToTexture(this.tex); this.u.tO.value = this.tex; this.want = false; this.have = true; }
  }
  free() { this.tex?.dispose(); this.tex = null; this.u.tO.value = null; }
}
