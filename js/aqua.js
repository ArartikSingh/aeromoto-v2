// The bike's water kit. The bike stays a bike: a ski comes out under the front wheel and steers with it, two floats swing out
// on arms and stay flat on the water while the bike leans between them, and paddles rise out of the rear tyre.
// Like every other change of shape its pieces grow out of the machine (morph.js); w is how far it is out, 0 to 1.
import * as T from '../vendor/three.module.min.js';
import { U, keepAlpha } from './shared.js';
import { folds, pieces, shadowOf } from './morph.js';
import { join, rod, pipe, box, both } from './rides.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, ease = (r, dt) => 1 - Math.exp(-r * dt);
const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const HUB = v(0, .25, .20), OUT = .60;                    // what the arms swing about, and how far out the floats are
// S: [z, half width, deck, keel] from nose to tail. Smooth along its length, crisp at the edges, closed at the tail
const ring = ([, w, d, k]) => { const h = d - k; return [[0, k], [w * .80, k + h * .30], [w, k + h * .62], [w * .74, d], [0, d + h * .07]]; };
function hull(S, x = 0) {
  const P = [], I = []; for (const m of [-1, 1]) for (let e = 0; e < 4; e++) { const o = P.length / 3; for (const s of S) { const r = ring(s); for (const q of [r[e], r[e + 1]]) P.push(x + m * q[0], q[1], s[0]); } for (let i = 0; i < S.length - 1; i++) { const a = o + i * 2; I.push(...(m > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } }
  const s = S[S.length - 1], r = ring(s), o = P.length / 3; P.push(x, (s[2] + s[3]) / 2, s[0]); for (const m of [1, -1]) for (const q of r) P.push(x + m * q[0], q[1], s[0]); for (let i = 0; i < 4; i++) I.push(o, o + 1 + i, o + 2 + i, o, o + 7 + i, o + 6 + i);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const SKI = [[-.96, .012, -.070, -.085], [-.88, .066, -.090, -.135], [-.74, .112, -.155, -.225], [-.56, .148, -.235, -.318], [-.36, .174, -.292, -.383], [-.10, .186, -.318, -.408], [.20, .180, -.322, -.408], [.46, .158, -.322, -.396]];
const FLOAT = [[-.70, .010, .235, .215], [-.62, .042, .222, .150], [-.46, .076, .192, .070], [-.22, .100, .164, .000], [.10, .113, .146, -.044], [.50, .116, .140, -.054], [.90, .108, .140, -.048], [1.14, .092, .140, -.016]];
const PAN = [[-.37, .030, .27, .235], [-.29, .088, .275, .175], [-.10, .120, .275, .140], [.14, .118, .275, .140], [.31, .080, .27, .185]];
const swept = (x, t, q) => { const P = []; for (const k of [-1, 1]) for (const [z, y] of q) P.push(x + k * t, y, z); const f = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], O = []; for (const a of f) for (const i of [0, 1, 2, 0, 2, 3]) O.push(P[a[i] * 3], P[a[i] * 3 + 1], P[a[i] * 3 + 2]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(O, 3)); g.computeVertexNormals(); return g; };

// Water peeling off the noses of ski and floats: two curling sheets a hull, which ride along with it. aS: along, up, side, own number
function sheets() {
  const P = [], A = [], I = [], N = 16, R = 5, one = (c, S, tail, big) => { const z0 = S[0][0] + .10, z1 = tail, wide = z => { let i = 0; while (i < S.length - 2 && S[i + 1][0] < z) i++; const a = S[i], b = S[i + 1]; return lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1)); };
    for (const m of [-1, 1]) { const o = P.length / 3; for (let i = 0; i <= N; i++) for (let j = 0; j <= R; j++) { const u = i / N, k = j / R, z = lerp(z0, z1, u); P.push(c + m * wide(z) * .9, -HUB.y - .02, z - HUB.z); A.push(u, k, m, big + (m > 0 ? 10 : 0) + c * 3); } for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = o + i * (R + 1) + j; I.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); } } };
  one(-OUT, FLOAT, 2.1, 1); one(OUT, FLOAT, 2.1, 1); one(0, SKI.map(([z, ...q]) => [z - .78, ...q]), .7, 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(A, 4)); g.setIndex(I); return g;
}
const foamy = () => new T.ShaderMaterial({ uniforms: { uNoise: U.uNoise, uAmb: U.uAmb, uSunC: U.uSunC, uSeaB: U.uSeaB, uNight: U.uNight, uK: { value: 0 }, uGo: { value: 0 }, uL: { value: 0 } }, side: T.DoubleSide, transparent: true, ...keepAlpha, depthWrite: false,
  vertexShader: `attribute vec4 aS; uniform float uK,uL; varying vec4 vS; void main(){ vS=aS; float u=aS.x,k=aS.y,b=uK*(1.+1.1*max(0.,aS.z*uL)); vec3 p=position; p.x+=aS.z*k*(.03+.62*pow(u,1.15))*b; p.y+=.33*b*sin(min(1.,u*1.55+.05)*3.1416)*k*(1.75-.75*k)+.10*k*b*(1.-u); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `uniform sampler2D uNoise; uniform vec3 uAmb,uSunC,uSeaB; uniform float uNight,uK,uGo; varying vec4 vS;
    void main(){ float u=vS.x,k=vS.y; vec2 q=vec2(u*.62-uGo+vS.w*.137,k*.23+u*.10+vS.w*.31); float n=texture2D(uNoise,q).r*.55+texture2D(uNoise,q*3.1+vec2(-uGo*.6,.2)).g*.52;
      float cut=n+.27-k*.64-u*.52, a=smoothstep(.02,.20,cut)*smoothstep(0.,.05,u)*(1.-smoothstep(.70,1.,k))*(1.-smoothstep(.62,1.,u))*smoothstep(0.,.25,uK); if(a<.01) discard;
      vec3 c=mix(uSeaB*.65+vec3(.09,.27,.34),vec3(.93,1.08,1.13),smoothstep(.06,.24,cut)); gl_FragColor=vec4(c*(uAmb*.64+uSunC*.28+.23)*(1.-.42*uNight),a*.92); }` });

export class Aqua {
  // r: the rider's view, whose bike this hangs on. paint: makes a material in the rider's own colours
  constructor(r, paint) {
    this.r = r; this.w = this.tilt = 0; const F = this.F = Object.assign(folds(0, 0, .30), { uJet: { value: 0 } }), M = (k, c, q) => paint(k, c, q, F), shade = shadowOf(F), root = r.bike, all = this.all = [];
    F.uMs.value.set(.20, .55, .35); F.uMo.value.set(0, .30, 0);
    const add = (G, g, m, still) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.kit = o.userData.noGhost = true; G.add(o); pieces(o, root, still); o.customDepthMaterial = shade; all.push(o); return o; };
    const arms = this.arms = new T.Group(), ski = this.ski = new T.Group(), pad = this.pad = new T.Group(); arms.position.copy(HUB); root.add(arms); r.fork.add(ski); r.wr.add(pad); const L = p => v(...p).sub(HUB), S = q => q.map(([z, w, d, k]) => [z - HUB.z, w, d - HUB.y, k - HUB.y]);
    const shell = M('kitshell', `vec3 p=vP0; float ax=abs(p.x),d=abs(ax-${OUT.toFixed(2)}),q=p.z+d*1.6; vec3 wh=vec3(.93),dk=vec3(.05,.045,.085),s=uR4;
      s=mix(s,uR2,step(q,-.44)); s=mix(s,wh,step(-.44,q)*step(q,-.38)); s=mix(s,wh,step(.52,q)*step(q,.57)); s=mix(s,uR2,step(.57,q)*step(q,.74)); s=mix(s,dk,step(d,.020)*step(-.20,p.z)*step(p.z,.46)*step(-.13,p.y)); s=mix(s,dk,step(p.y,-.222)); diffuseColor.rgb=s;`, .2);
    const front = M('kitski', 'vec3 p=vP0; float d=abs(p.x),q=p.z+d*1.2; vec3 wh=vec3(.93),dk=vec3(.05,.045,.085),s=uR4; s=mix(s,uR2,step(q,-.60)); s=mix(s,wh,step(-.60,q)*step(q,-.54)); s=mix(s,dk,step(d,.088)*step(-.40,p.z)); s=mix(s,wh,step(.30,q)*step(q,.34)*step(.088,d)); s=mix(s,dk,step(p.y,-.368)*step(-.42,p.z)); diffuseColor.rgb=s;', .2);
    const dark = M('kitdark', 'diffuseColor.rgb=vec3(.055,.05,.085);', .6), steel = M('kitsteel', 'diffuseColor.rgb=vec3(.42,.44,.52);', .25), coil = M('kitcoil', 'diffuseColor.rgb=mix(uR3,vec3(.06,.05,.09),step(.5,fract(vP0.x*17.)));', .4), glow = M('kitglow', 'diffuseColor.rgb=vec3(.03); totalEmissiveRadiance+=vec3(.25,.95,1.5)*(.55+.5*uNight+2.2*uJet);', .5);
    // the floats and what they hang on
    add(arms, join([...both(k => [hull(S(FLOAT), k * OUT)]), hull(S(PAN))]), shell);
    add(arms, join(both(k => [swept(k * OUT, .011, [[.90, .145], [1.10, .325], [1.22, .325], [1.17, .140]].map(([z, y]) => [z - HUB.z, y - HUB.y]))])), M('kitfin', 'diffuseColor.rgb=mix(uR2,vec3(.93),step(.03,vP0.y));', .25));
    add(arms, join([...both(k => [...pipe([L([k * .06, .215, .05]), L([k * .38, .262, .03]), L([k * .545, .175, .01]), L([k * .60, .125, .00])], .027), ...pipe([L([k * .06, .225, .28]), L([k * .38, .275, .36]), L([k * .545, .175, .46]), L([k * .60, .125, .48])], .027), rod(L([k * .38, .262, .03]), L([k * .38, .275, .36]), .020), rod(L([k * OUT, .075, 1.12]), L([k * OUT, .075, 1.23]), .064)])]), steel);
    add(arms, join(both(k => [rod(L([k * .15, .232, .17]), L([k * .52, .185, .22]), .034)])), coil);
    add(arms, join(both(k => [...pipe(S(FLOAT).slice(1).map(s => v(k * OUT + k * (ring(s)[2][0] + .003), ring(s)[2][1], s[0])), .0085), rod(L([k * OUT, .075, 1.225]), L([k * OUT, .075, 1.236]), .050)])), glow);
    // the ski carries the front wheel like a cradle; its struts start at the axle
    add(ski, hull(SKI), front);
    add(ski, join([...both(k => [box(.020, .062, .62, k * .108, -.302, .02), ...pipe([v(k * .122, 0, 0), v(k * .128, -.296, -.27)], .017), ...pipe([v(k * .122, 0, 0), v(k * .128, -.296, .25)], .017), rod(v(k * .098, 0, 0), v(k * .150, 0, 0), .034)])]), steel);
    add(ski, join(both(k => [...pipe(SKI.slice(1).map(s => v(k * (ring(s)[2][0] + .003), ring(s)[2][1], s[0])), .0075)])), glow);
    // paddles round the rear tyre, each a shallow scoop
    { const L1 = [], n = 11, R = r.rad[1]; for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const g = box(.108, .082, .016, 0, 0, 0); g.rotateY(e * .34); g.translate(e * .050, R + .012, 0); g.rotateX(i / n * Math.PI * 2); L1.push(g); } add(pad, join(L1), M('kitpaddle', `float r=length(vP0.yz); diffuseColor.rgb=mix(vec3(.075,.065,.10),uR2,step(${(R + .026).toFixed(3)},r));`, .55), true); }
    { const o = this.wash = new T.Mesh(sheets(), foamy()); o.frustumCulled = false; o.renderOrder = 6; o.userData.kit = o.userData.noGhost = true; o.visible = false; arms.add(o); }
    for (const G of [arms, ski, pad]) G.visible = false;
  }
  // wet: the bike is on the water. whole: how much of the bike itself is there right now
  step(b, wet, whole, dt) {
    const was = this.w; this.w = clamp(was + (wet && whole > .55 ? dt / .52 : -dt / .34), 0, 1); if (was < .97 && this.w >= .97) this.locked?.(); const on = this.w > .001 && whole > .02; this.arms.visible = this.ski.visible = this.pad.visible = on; if (!on) return;
    const F = this.F, x = Math.min(this.w, whole), low = b.grounded && !b.crashed; F.uMf.value = x > .999 ? 1 : x; F.uJet.value = lerp(F.uJet.value, b.boosting ? 1 : .25 * b.load, ease(9, dt));
    // the floats lie flat on the water however far the bike leans; in the air they follow the bike and hang a little
    this.tilt = lerp(this.tilt, low ? clamp(b.assist ? b.relRoll || 0 : b.roll, -.8, .8) : 0, ease(low ? 18 : 5, dt)); this.arms.rotation.z = this.tilt; this.sag = lerp(this.sag || 0, low ? clamp(this.r.xr, -.08, .20) : -.05, ease(low ? 26 : 6, dt)); this.arms.position.y = HUB.y + this.sag;
    const W = this.wash, q = W.material.uniforms, go = b.vel.length(); q.uK.value = lerp(q.uK.value, low && b.wet > .4 && wet ? .25 * clamp(go / 6, 0, 1) + .75 * clamp(go / 62, 0, 1) + .22 * (b.boosting ? 1 : 0) : 0, ease(low ? 9 : 14, dt)); q.uGo.value = (q.uGo.value + dt * (.5 + Math.min(go, 90) * .040)) % 1; q.uL.value = clamp(b.roll * 1.5, -1, 1); W.visible = q.uK.value > .02;
    const s = ss(this.w * 1.6 - .6); this.pad.scale.set(1, .80 + .20 * s, .80 + .20 * s);
  }
}
