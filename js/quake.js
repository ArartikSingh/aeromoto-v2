// The earthquake: the hill shakes, cracks full of lava run across it, plates of rock rise into ramps, and in front of you the
// ground falls in: a crater some 600 metres across. Whoever jumps in lands in the underworld (js/deep.js) and is thrown out
// again by a volcano further down. The shape of the ground is in terrain.js (torn) and shared.js; this is when, where and what flies.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, keepAlpha, LITE } from './shared.js';
import { quake, hole, solid, height, cityMask, seaAt, towerAt, wallZ, wallBefore, raw, GRADE } from './terrain.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, R = Math.random, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), up = v(0, 1, 0), t1 = v(), t2 = v();
const quad = n => { const g = new T.InstancedBufferGeometry(), r = new Float32Array(n * 4); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < r.length; i++) r[i] = R(); for (let i = 0; i < n; i++) r[i * 4] = (i + .5) / n; g.setAttribute('aR', new T.InstancedBufferAttribute(r, 4)); g.instanceCount = n; return g; };
const FIRE = `vec3 ember(float t){ return mix(vec3(.55,.018,.002),vec3(2.1,.42,.03),smoothstep(0.,.6,t))+vec3(1.3,1.15,.45)*smoothstep(.62,1.,t); }`;
const CRATER = { R: 285, H: 17, D: 215, w: 95, v: 92 }, CONE = { R: 66, H: 92, D: 60, w: 255, v: 26 };
const SRC = 10;           // places where lava jumps out of the ground

export class Quake {
  constructor(near, h) {
    this.h = h; this.now = null; this.t = 0; this.uK = { value: 0 }; this.src = [...Array(SRC)].map(() => ({ p: v(), k: 0, pw: 0 })); this.uP = { value: this.src.map(() => new T.Vector4()) }; this.uS = { value: new T.Vector4() }; this.uV = { value: 0 }; this.uT2 = { value: 0 }; this.uDay = { value: 0 }; this.m = [];
    const add = (g, u, V, F, o = {}) => { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: `#define VERT\n${SKY}${FIRE}` + V, fragmentShader: SKY + FIRE + F, ...keepAlpha, depthWrite: false, side: T.DoubleSide, ...o })); m.frustumCulled = false; m.visible = false; near.add(m); this.m.push(m); return m; };
    // fountains: every drop flies its own arc and cools on the way down
    this.jet = add(quad(LITE ? 260 : 1300), { uP: this.uP }, `attribute vec4 aR; uniform vec4 uP[${SRC}]; varying vec2 q; varying float vL,vA; void main(){ int i=int(mod(aR.x*997.,${SRC}.)); vec4 s=uP[i]; q=position.xy; float t=fract(aR.y+uT*(.30+.14*aR.z)),T=2.6+1.4*aR.w,a=aR.z*6.2832+aR.x*50.,sp=(2.+9.*aR.w*aR.w)*(.4+.03*s.w); vec3 v0=vec3(cos(a)*sp,s.w*(.62+.5*aR.w),sin(a)*sp); float S=t*T; vec3 p=s.xyz+v0*S+vec3(0.,-9.*S*S,0.),w=v0+vec3(0.,-18.*S,0.);
        p.y+=dropY(p.xz-uCam.xz); vec3 r=p-uCam; vec3 u=normalize(w),x=normalize(cross(u,r)); float z=(.11+.42*aR.w*aR.w)*(1.+s.w*.012)*(1.-.55*t)+length(r)*.0010; p+=x*q.x*z+u*q.y*z*(1.3+.075*length(w)); vL=1.-t; vA=step(.5,s.w); gl_Position=vA>.0?projectionMatrix*viewMatrix*vec4(p,1.):vec4(3.,3.,3.,1.); }`,
      `varying vec2 q; varying float vL,vA; void main(){ float d=dot(q,q); if(d>1.) discard; float c=1.-d; gl_FragColor=vec4(ember(clamp(vL*1.0-.30+c*.40,0.,1.))*(.45+.8*c),smoothstep(0.,.5,c)*smoothstep(0.,.10,vL)); }`); this.jet.renderOrder = 7;
    // smoke out of the hole: dark, lit from below
    this.fume = add(quad(LITE ? 44 : 150), { uS: this.uS, uK: this.uK }, `attribute vec4 aR; uniform vec4 uS; uniform float uK; varying vec2 q,vS; varying float vA,vH; void main(){ q=position.xy; vS=aR.zw; float t=fract(aR.y+uT*(.030+.022*aR.z)),a=aR.x*6.2832+t*.5*(aR.w-.5),ring=aR.w<.72?1.:.35; float r=uS.w*ring*(.90+.16*aR.z)*(1.+t*.35); vec3 p=uS.xyz+vec3(cos(a)*r+t*t*90.,-30.+t*uS.w*(1.3+1.1*aR.z),sin(a)*r); p.y+=${GRADE}*(p.z-uS.z)+dropY(p.xz-uCam.xz); vec3 d=p-uCam; float D=length(d),z=uS.w*(.11+.40*t)*(.7+.6*aR.z); vec3 f=d/max(D,1e-3),x=normalize(cross(f,vec3(0.,1.,0.))),y=cross(x,f); float an=aR.z*6.+uT*.07*(aR.w-.5),c=cos(an),s=sin(an); vec2 k=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*z; p+=x*k.x+y*k.y; vH=t; vA=uK*smoothstep(0.,.10,t)*(1.-smoothstep(.45,1.,t))*smoothstep(z*.5,z*2.2,D)*.62; gl_Position=vA>.004?projectionMatrix*viewMatrix*vec4(p,1.):vec4(3.,3.,3.,1.); }`,
      `varying vec2 q,vS; varying float vA,vH; void main(){ float r=length(q); if(r>1.) discard; vec3 n=texture2D(uNoise,q*.23+vS+vec2(0.,-uT*.012)).rgb; float a=smoothstep(1.,.35,r+(n.r-.5)*1.1)*vA; float glow=exp(-vH*7.)*(.55+.45*n.g)*smoothstep(.6,-.7,q.y); vec3 c=mix(vec3(.050,.040,.050),vec3(.20,.17,.18),smoothstep(.3,.75,n.r+.22*q.y))*(uAmb*1.6+uSunC*.25)*.9+vec3(.85,.17,.02)*glow; gl_FragColor=vec4(c,a); }`); this.fume.renderOrder = 6;
    // what covers the picture while you fall through it: first smoke, then fire. 1 hides everything
    this.veil = add(new T.PlaneGeometry(2, 2), { uV: this.uV, uDay: this.uDay }, 'varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      `varying vec2 q; uniform float uV,uDay; void main(){ vec2 p=q*vec2(1.6,1.),o=normalize(p+1e-4); float r=length(p); vec2 w=vec2(atan(p.y,p.x+1e-4)*.48,.17/(r+.28)); float n=texture2D(uNoise,w+vec2(.0,uT*.55)).r*.55+texture2D(uNoise,w*vec2(2.,2.3)+vec2(.3,uT*1.1)).g*.45; float a=max(smoothstep(1.02-uV*1.25,1.30-uV*1.0,n+.42*r),smoothstep(.80,.98,uV)); vec3 c=mix(vec3(.030,.014,.020),vec3(.95,.20,.025),smoothstep(.42,.95,n+.30*(1.-r))*.9); c+=vec3(1.5,.75,.16)*smoothstep(.80,1.06,n+.22*(1.-r)); c=mix(c,vec3(1.7,1.55,1.35)*(.75+.5*n),uDay); gl_FragColor=vec4(c,a); }`, { depthTest: false }); this.veil.renderOrder = 90;
  }
  get on() { return this.now !== null; }
  // open ground for something this big, somewhere ahead of the rider
  find(p, a0, R0, out) {
    const n = wallBefore(p.z); let best = null, top = 1e9; raw(() => { for (const far of [0, 160, 340, 560, 820]) for (const da of [0, .13, -.13, .27, -.27, .45, -.45, .7, -.7]) {
      const a = a0 + da, d = out + far, x = p.x + Math.sin(a) * d, z = p.z - Math.cos(a) * d; let bad = 0; for (let w = n - 1; w <= n + 2; w++) if (w > 0 && Math.abs(z - wallZ(x, w)) < R0 + 160) bad = 1; if (bad || cityMask(x, z) > .01) continue;
      for (let k = 0; k < 8 && !bad; k++) { const u = x + Math.sin(k * .7854) * (R0 + 60), w = z + Math.cos(k * .7854) * (R0 + 60); if (cityMask(u, w) > .01 || seaAt(u, w) > .35 || towerAt(u, w)) bad = 1; } if (bad || seaAt(x, z) > .3) continue;
      const fall = (solid(x, z + R0) - solid(x, z - R0)) / (2 * R0), side = Math.abs(solid(x + R0, z) - solid(x - R0, z)) / (2 * R0), s = Math.abs(da) * 1.6 + far / 700 + Math.abs(fall - .22) * 2.2 + side * 3; if (s < top) { top = s; best = { x, z, a }; } } }); return best;
  }
  set(kind, at) {
    const K = kind === 'quake' ? CRATER : CONE; Object.assign(quake, K, { x: at.x, z: at.z, k: 0, slabs: [], far: 0 }); this.now = kind; this.t = 0; this.at = at; this.told = 0; this.y = solid(at.x, at.z); this.gone = 0; for (const s of this.src) s.pw = s.k = 0;
  }
  room(b, look) { const F = t1.copy(b.vel).setY(0); if (F.lengthSq() < 25) F.copy(look).setY(0); F.normalize(); return this.find(b.p, clamp(Math.atan2(F.x, -F.z), -.9, .9), CRATER.R, CRATER.R + clamp(b.vel.length() * 9.5, 520, 900)); }
  // false: there is no room for it here
  start(b, look) {
    if (this.now) return this.now === 'quake'; const p = b.p, at = this.room(b, look); if (!at) return false; this.set('quake', at);
    // the plates: a loose row on the way to the edge, and three large ones on the lip itself
    const dir = Math.atan2(at.x - p.x, -(at.z - p.z)), s = Math.sin(dir), c = Math.cos(dir), mk = (d, side, H, turn = 0) => { const A = dir + turn, x = at.x - s * d + c * side, z = at.z + c * d + s * side; return { x, z, s: Math.sin(A), c: Math.cos(A), H, L: 3.1 * H, W: 8 + .42 * H, up: 0, d }; }, R0 = CRATER.R;
    quake.slabs = [mk(R0 + 372, -13, 9), mk(R0 + 318, 24, 11), mk(R0 + 262, -34, 12), mk(R0 + 214, 3, 13), mk(R0 + 150, 44, 13), mk(R0 + 6, 0, 24), mk(R0 - 4, 96, 19, -.30), mk(R0 - 4, -96, 19, .30)]; quake.far = R0 * 3.35;
    this.src.forEach((q, i) => { const S = quake.slabs[i % 8]; if (i < 6) { q.p.set(S.x + S.c * (S.W + 7) * (i % 2 ? 1 : -1), 0, S.z + S.s * (S.W + 7) * (i % 2 ? 1 : -1)); q.want = 23 + 9 * R(); q.d = S.d; } else { const A = (i - 6) * 1.57 + .8; q.p.set(at.x + Math.sin(A) * R0 * .80, 0, at.z + Math.cos(A) * R0 * .80); q.want = 62 + 20 * R(); q.d = 0; } });
    const h = this.h; h.snd.play('boom', 1, .42); h.snd.play('crash', .8, .45, .2); h.shake(1.1); h.kick(.4); h.changed(); return true;
  }
  // the volcano that throws the rider out
  vent(at) { this.set('vent', at); quake.k = 1; quake.far = CONE.R * 1.2 + CONE.w; this.src.forEach((q, i) => { const A = i * 2.4; q.p.set(at.x + Math.sin(A) * 22, 0, at.z + Math.cos(A) * 22); q.want = q.pw = 74 + 26 * R(); q.d = 0; }); this.h.changed(); }
  stop() { if (!this.now) return; this.now = null; quake.k = 0; quake.slabs = []; this.uK.value = 0; this.jet.visible = this.fume.visible = false; this.h.changed(); }
  // how far over the edge the rider is: metres below the lip, or nothing
  depth(p) { return this.now === 'quake' && hole(p.x, p.z) > .02 ? Math.max(0, solid(p.x, p.z) + quake.H * quake.k - p.y) : 0; }
  step(dt, b, playing, home) {
    if (!this.now) return; if (!home) return this.stop(); const h = this.h, q = quake, p = b.p; this.t += dt; const t = this.t, d = Math.hypot(p.x - q.x, p.z - q.z);
    if (this.now === 'vent') { this.uK.value = lerp(this.uK.value, 1, ease(2, dt)); if (home && (d > 1700 || t > 60)) this.stop(); else if (t < 9) h.rumble(.28 * Math.exp(-d / 500)); return; }
    // it opens from the middle, in three jolts
    const open = .30 * ss(.7, 1.5, t) + .32 * ss(2.0, 2.9, t) + .38 * ss(3.4, 4.9, t); if (!this.gone) q.k = open; else if (this.depth(p) < 1) { q.k = Math.max(0, q.k - dt * (d < 1200 ? .25 : .8)); if (q.k <= 0) return this.stop(); }
    for (const [i, at] of [1.0, 2.3, 3.8].entries()) if (this.told === i && t > at) { this.told++; h.snd.play(i === 1 ? 'boom' : 'crash', .75 + .1 * i, .40 + .08 * i); h.snd.play('wreck', .4, .45); h.shake(1 + .25 * i); h.kick(.35); if (i === 0) h.place('lava', 'Earthquake', 'The ground is breaking'); }
    q.slabs.forEach((s, i) => { const at = 1.6 + i * .42, was = s.up; s.up = this.gone ? Math.min(s.up, q.k) : ss(at, at + .75, t); if (was < .05 && s.up >= .05 && Math.hypot(s.x - p.x, s.z - p.z) < 520) { h.snd.play('wood', .5, .4); h.snd.play('land', .8, .55); h.shake(.4); } });
    this.src.forEach((s, i) => { s.pw = lerp(s.pw, t > 1.8 + i * .4 && !this.gone ? s.want : 0, ease(3, dt)); }); this.uK.value = lerp(this.uK.value, this.gone ? 0 : ss(2, 6, t), ease(1.6, dt));
    h.rumble((t < 5.5 ? .50 : .13) * (.6 + .4 * Math.sin(t * 2.1)) * clamp(1.5 - d / 1500, .2, 1)); if (!playing || !home) return; if (this.told === 3 && t > 5.6) { this.told = 4; h.note('Jump into the crater', 'Straight ahead'); }
    // the hole pulls: the hot air under you gives way
    const f = hole(p.x, p.z); if (f > .02 && !b.free) { const y = this.depth(p); if (b.crashed && y > 4) return h.dive(); if (!b.grounded) { b.plunge = true; const k = 1 - .30 * dt * ss(0, .3, f); for (const o of [b.vel, b.hip.v, b.chest.v]) { o.x *= k; o.z *= k; o.y -= (b.suit ? 60 : 16) * dt * ss(0, .25, f); } } if (y > 74) return h.dive(); }
    if (!this.gone && p.z < q.z - q.R - 700 || d > 2600) { this.gone = 1; h.missed?.(); }
  }
  draw(org, cam, home, dt) {
    const q = quake, x = cam.position.x + org.x, z = cam.position.z + org.z, on = this.now !== null && home; U.uQ.value.set(q.x - x, q.z - z, q.R, on ? q.k : 0); U.uQ2.value.set(q.H, q.D, q.w, q.v); U.uQf.value = q.far; for (let i = 0; i < 8; i++) { const s = q.slabs[i]; if (s) { U.uQs.value[i].set(s.x - x, s.z - z, s.s, s.c); U.uQh.value[i].set(s.H, s.up); } else U.uQh.value[i].set(0, 0); }
    // smoke over the picture on the way down; afterwards it blows away
    const y = home && this.now ? this.depth(this.h.bike.p) : 0, want = this.cover ?? ss(6, 70, y); this.uV.value = want > this.uV.value ? want : lerp(this.uV.value, want, ease(3.2, dt)); this.uDay.value = this.white || 0; this.veil.visible = this.uV.value > .02; if (this.white && this.uV.value < .02) this.white = 0;
    this.jet.visible = on && this.src.some(s => s.pw > 1); this.fume.visible = on && this.uK.value > .01; if (!on) return; this.src.forEach((s, i) => this.uP.value[i].set(s.p.x - org.x, (s.d ? solid(s.p.x, s.p.z) : this.now === 'vent' ? this.y + q.H - q.D * .8 : solid(s.p.x, s.p.z) - q.D * .55) - org.y, s.p.z - org.z, s.pw)); this.uS.value.set(q.x - org.x, this.y + (this.now === 'vent' ? q.H : 0) - org.y, q.z - org.z, q.R);
  }
}
