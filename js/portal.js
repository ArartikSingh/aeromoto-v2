// Portals on the hill: a neon ring you ride through, with a beam of light over it that you can see from far away.
// The first one stands on the summit road, the others on riding lines all over the hill.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, SKY, keepAlpha, dropY } from './shared.js';
import { hash, height, surf, raw, laneX, lane, towerAt, seaAt, cityMask, summitX, peakAt } from './terrain.js';
const CX = 2600, CZ = 4100, R = 10; const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const VS = '#define VERT\n' + SKY + 'uniform float uH; varying vec3 vR,vL,vN; void main(){ vL=position; vN=normal; vec4 w=modelMatrix*vec4(position,1.); w.y+=dropY((modelMatrix*vec4(0.,0.,0.,1.)).xz-uCam.xz); vR=w.xyz-uCam; gl_Position=projectionMatrix*viewMatrix*w; }';
export { R as RING };
export class Portals {
  constructor(scene) {
    this.at = new Map(); this.show = []; this.on = false; this.call = null; this.view = { uView: { value: null }, uRes: { value: new T.Vector2(1, 1) } }; const mat = (fs, o) => new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: SKY + 'varying vec3 vR,vL,vN; ' + fs, side: T.DoubleSide, ...o });
    // a comic neon rim; a window full of stars that swirls; the beam
    const rim = mat('void main(){ float a=atan(vL.y,vL.x)/6.2832; float s=step(.5,fract(a*14.-uT*.7)); vec3 c=mix(uA*1.5,uC*1.7,s); c*=.75+.55*max(dot(normalize(vN),normalize(vec3(-.4,.7,.5))),0.); gl_FragColor=vec4(hazed(c*(1.+.35*sin(uT*5.+a*30.)),vR,uHaze),.75); }');
    // from nearer than 400 m the window shows the road in space itself, a little bent along the rim
    const win = () => { const m = mat(`uniform sampler2D uView; uniform vec2 uRes; uniform float uK; void main(){ float r=length(vL.xy)/${R.toFixed(1)}; if(r>1.) discard; float a=atan(vL.y,vL.x+1e-5); vec3 d=normalize(vR); float sw=a+2.6/(r+.35)-uT*1.1; vec4 n=texture2D(uNoise,vec2(sw*.1592*2.,r*.8-uT*.06)),m=texture2D(uNoise,vec2(sw*.1592*3.,r*1.7-uT*.11));
      vec3 c=mix(vec3(.004,.002,.022),vec3(.02,.16,.26),smoothstep(.45,.75,n.r)); c+=vec3(.34,.03,.42)*smoothstep(.5,.8,m.g)*r; vec2 q=d.xy/max(abs(d.z),.2)*26.; vec2 f=fract(q)-.5; float h=fract(sin(dot(floor(q),vec2(12.98,78.23)))*43758.5); c+=smoothstep(.16,.02,length(f))*step(.82,h)*vec3(1.6,1.8,2.2);
      c+=mix(uB,uA,.5+.5*sin(sw*3.))*pow(r,5.)*1.6; c+=vec3(1.,1.2,1.4)*smoothstep(.26,0.,r)*(.5+.2*sin(uT*3.)); c=hazed(c,vR,uHaze); float al=.9;
      if(uK>0.){ float D=length(vR),e=smoothstep(.55,1.,r)*smoothstep(3.,16.,D); vec2 dir2=normalize(vL.xy+1e-4); float n2=texture2D(uNoise,vec2(a*.4775+.2,r*1.3-uT*.22)).r-.5; vec4 s=texture2D(uView,gl_FragCoord.xy/uRes+dir2*e*(.03*n2-.02)*min(1.,40./D)); float k=uK*(1.-smoothstep(.86,1.,r)*.75*smoothstep(2.,12.,D)); c=mix(c,s.rgb,k)+mix(uB,uA,.5+.5*sin(sw*3.))*pow(r,14.)*1.3*uK*smoothstep(2.,12.,D); al=k>.5?s.a:.9; }
      gl_FragColor=vec4(c,al); }`); m.uniforms = { ...U, ...this.view, uK: { value: 0 } }; return m; };
    const beam = (low, high) => mat('void main(){ float h=vL.y/900.,D=length(vR.xz); float e=abs(normalize(vN).z*1.+0.); vec3 n=normalize(vec3(vN.x,0.,vN.z)); float f=abs(dot(n,normalize(vec3(vR.x,0.,vR.z)+1e-4))); float k=f*f*exp(-h*2.6)*smoothstep(0.,.012,h)*smoothstep(25.,160.,D)*(.75+.25*sin(vL.y*.05-uT*6.)); gl_FragColor=vec4(mix(' + low + ',' + high + ',h*1.6)*1.5,clamp(k*.62,0.,1.)); }', { ...keepAlpha, depthWrite: false }), ray = beam('uC', 'uA');
    const g1 = new T.TorusGeometry(R + .5, .75, LITE ? 6 : 10, LITE ? 40 : 72), g2 = new T.CircleGeometry(R + .2, 40), g3 = new T.CylinderGeometry(16, 4.5, 900, 20, 1, true); g3.translate(0, 450, 0);
    this.m = [0, 1, 2].map(() => { const g = new T.Group(); for (const [a, b, o] of [[g1, rim, 0], [g2, win(), 1], [g3, ray, 7]]) { const q = new T.Mesh(a, b); if (o === 1) g.win = q.material; q.renderOrder = o; q.frustumCulled = false; q.layers.set(1); g.add(q); } g.visible = false; scene.add(g); return g; });
    // the sea tunnels show themselves from far away in the same way, in the colours of the water
    const wet = beam('vec3(.02,.62,.95)', 'vec3(.10,.98,.80)'); this.sea = [0, 1, 2].map(() => { const q = new T.Mesh(g3, wet); q.renderOrder = 7; q.frustumCulled = false; q.layers.set(1); q.visible = false; scene.add(q); return q; });
  }
  tunnels(list, org) { this.sea.forEach((m, i) => { const p = list[i]; m.visible = !!p; if (p) m.position.set(p.x - org.x, p.y + 15 - org.y, p.z - org.z); }); }
  clear() { this.at.clear(); this.px = undefined; this.show = []; this.call = null; }
  // one opens on the line you are riding, and keeps to that line until you are nearly there
  summon(b) { const s = b.vel.z > 4 ? 1 : -1; this.call = { x: b.p.x, y: b.p.y + 6, z: b.p.z + s * Math.min(230, Math.max(95, Math.abs(b.vel.z) * 2.6)), t: 0, own: true, set: false }; }
  home(b, dt) {
    const c = this.call; c.t += dt; const d = Math.abs(c.z - b.p.z), T1 = Math.min(6, d / Math.max(6, Math.abs(b.vel.z))), x = b.p.x + b.vel.x * T1, g = surf(x, c.z, b.p.y + 5), y = Math.max(g + 7.2, b.grounded || b.free ? -1e9 : b.p.y + b.vel.y * T1 - 7.5 * T1 * T1); if (c.set && d < 16) return; const k = c.set ? 1 - Math.exp(-dt * (d < 60 ? 9 : 5)) : 1; c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.set = true;
  }
  // how much of the real view the window of one portal shows; the others keep their swirl
  look(q, k, tex, w, h) { this.m.forEach((m, i) => m.win.uniforms.uK.value = q && this.show[i] === q ? k : 0); if (tex) { this.view.uView.value = tex; this.view.uRes.value.set(w, h); } }
  // the rider is through and the camera is not: the window no longer hides what stands behind it
  open(q) { this.m.forEach((m, i) => m.win.depthWrite = !(q && this.show[i] === q)); }
  // where the portal of one stretch of hill stands, if it has one
  cell(i, j) {
    const key = i * 100003 + j; let p = this.at.get(key); if (p !== undefined) return p; p = null; let x, z; if (i === 0 && j === -1) { z = -1350; x = summitX(z); } else { x = (i + (hash(i, j, 301) - .5) * .7) * CX; z = (j + .2 + .6 * hash(i, j, 302)) * CZ; }
    raw(() => { for (let k = 0; k < 14 && !p; k++, z -= 36) { const X = i === 0 && j === -1 ? summitX(z) : laneX(lane(x, z).i, z); if (towerAt(X, z) || seaAt(X, z) > .02 || cityMask(X, z) > .08 || peakAt(X, z).h > 60) continue; const y = height(X, z), a = height(X, z + 22) - y; const first = i === 0 && j === -1; if (Math.abs(height(X - 9, z) - y) > (first ? 9 : 5) || Math.abs(height(X + 9, z) - y) > (first ? 9 : 5) || Math.abs(a) > (first ? 20 : 11)) continue; p = { x: X, z, y: y + 7.2 }; } }); if (this.at.size > 400) this.at.clear(); this.at.set(key, p); return p;
  }
  drop() { this.call = null; this.px = undefined; this.show = this.show.filter(q => !q.own); }
  // the portal the rider has just gone through, if any
  update(b, org, dt, on) {
    this.on = on; if (!on) { for (const m of this.m) m.visible = false; this.last = null; return null; } const p = b.p; if (this.px === undefined || Math.hypot(p.x - this.px, p.z - this.pz) > 120) { this.px = p.x; this.pz = p.z; const L = [], i0 = Math.round(p.x / CX), j0 = Math.floor(p.z / CZ); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 2; j <= j0 + 1; j++) { const q = this.cell(i, j); if (q) L.push(q); } this.show = L.sort((a, c) => Math.hypot(a.x - p.x, (a.z - p.z) * (a.z > p.z + 60 ? 3 : 1)) - Math.hypot(c.x - p.x, (c.z - p.z) * (c.z > p.z + 60 ? 3 : 1))).slice(0, 3); }
    if (this.call) { this.home(b, dt); if (this.show[0] !== this.call) this.show = [this.call, ...this.show.filter(q => !q.own)].slice(0, 3); if ((b.p.z - this.call.z) * (this.call.s ||= b.p.z > this.call.z ? 1 : -1) < -60) this.drop(); } let hit = null; this.near = 1e9; this.m.forEach((m, k) => { const q = this.show[k]; m.visible = !!q; if (!q) return; m.position.set(q.x - org.x, q.y - org.y, q.z - org.z); { const s = q.own ? Math.min(1, q.t / .55) : 1; m.scale.setScalar(Math.max(.001, s < 1 ? 1 + 2.7 * (s - 1) ** 3 + 1.7 * (s - 1) ** 2 : 1)); } const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.z < p.z && d < this.near) { this.near = d; } const l = this.last; if (l && (l.z - q.z) * (p.z - q.z) <= 0 && l.z !== p.z) { const f = (l.z - q.z) / (l.z - p.z), x = l.x + (p.x - l.x) * f, y = l.y + (p.y - l.y) * f; if (Math.hypot(x - q.x, y - q.y) < R + 1) { hit = q; this.side = l.z > q.z ? 1 : -1; } } }); this.last = p.clone(); return hit;
  }
}
