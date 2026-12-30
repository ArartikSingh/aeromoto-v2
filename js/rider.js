import {animeHead,cel} from './anime.js';
import { faceHead } from './face.js';
// Draws the bike and rider from the physics. The skeleton has no animations at all: hips and chest come from the
// simulated masses, hands and feet are solved onto the bars and pegs, and in a crash the whole body goes loose.
import * as T from '../vendor/three.module.min.js';
import { patch, U as SU } from './shared.js';
import { PEG, GRIP, COM } from './bike.js';
import { swing } from './mounting.js';
import { soar } from './soar.js';
import { sleep } from './dream.js';
import { Aqua } from './aqua.js';
import { height, normal, surf as surfAt } from './terrain.js';
const land = (x, z, y) => y === undefined ? height(x, z) : surfAt(x, z, y);       // roofs, ramps and the road up the tower count as ground too
import { Rides } from './rides.js';
import { folds, morphing, shadowOf, pieces, FLASH, INTO } from './morph.js';
import { Gear, GEAR, JERSEY } from './gear.js';
import { Build } from './build.js';
import { figure } from './figure.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), FORK = v(0, .891, .454), REAR = v(0, .985, -.17), SAG = .10, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// how long a change takes, in seconds of the game's own time
const TIME = { fall: .7, down: .24, foot: .5, wing: .62, buggy: .72, bike: .60, boat: .80 };
const m4 = new T.Matrix4(), X = v(), Y = v(), Z = v();
const basis = (dir, ref) => { Y.copy(dir).normalize(); Z.copy(ref).addScaledVector(Y, -ref.dot(Y)); if (Z.lengthSq() < 1e-8) Z.set(.01, .02, 1).addScaledVector(Y, -Z.dot(Y)); Z.normalize(); X.crossVectors(Y, Z); return new T.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Y, Z)); };
function ik(A, B, l1, l2, pole) { const d3 = v().subVectors(B, A), D = d3.length() || 1e-4, d = clamp(D, Math.abs(l1 - l2) + .02, (l1 + l2) * .998); d3.multiplyScalar(1 / D); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)), p = pole.clone().addScaledVector(d3, -pole.dot(d3)).normalize(); return { mid: A.clone().addScaledVector(d3, a).addScaledVector(p, h), end: A.clone().addScaledVector(d3, d), pole: p }; }

// the rider's own colours: picked in the menu, the same in every world
export const COLORS = [['Pink', '#ff26ac'], ['Cyan', '#00d9ff'], ['Yellow', '#ffe000'], ['Red', '#e5161f'], ['Orange', '#ff6a00'], ['Lime', '#7dff1f'], ['Green', '#0b9f4c'], ['Teal', '#00b8a4'], ['Blue', '#1f4dff'], ['Purple', '#7b2dff'], ['White', '#f3f3f3'], ['Black', '#1b1826'], ['Navy', '#14235f'], ['Mint', '#7df2c4'], ['Silver', '#aab2c0'], ['Gold', '#f0a91c'], ['Rust', '#7d2016'], ['Bone', '#ddd6c8'], ['Leather', '#6b442b'], ['Iron', '#363a41']], DESIGNS = ['Racer', 'Stripes', 'Checks', 'Dots', 'Bolt', 'Bones', 'Camo', 'Fade', 'Flames', 'Leather'], FINISH = ['Gloss', 'Matt', 'Metal'], LOOK0 = { suit: 0, trim: 1, lid: 2, bike: 10, glove: 11, boot: 10, lens: 1, rim: 1, design: 0, helmet: 0, armour: 0, finish: 0, num: 8, trail: 0, cape: 3, lining: 11, cut: 0, frame: 0 };
// ready-made outfits
export const FRAMES = ['Motocross', 'Raw'];
// hand-built metal: rust in the hollows, scratches down to the steel, dust. uRw: rust, scratches, dust, painted in the bike's colour
const RAW = { head: 'varying vec3 vP0; uniform vec4 uRw; float gRu=0.;', color: `vec3 p=vP0; vec2 q=vec2(p.x+p.z*.8,p.y+p.x*.3); float n=texture2D(uNoise,q*1.65).r;
  vec3 c=uRw.w>.5?uR4:diffuseColor.rgb;
  gRu=step(.68,n)*uRw.x;
  c=mix(c,vec3(.39,.078,.024),gRu);
  float scar=abs(fract(q.y*8.-q.x*2.)-.5);
  c=mix(c,vec3(.78,.82,.91),step(scar,.026)*step(.58,n)*uRw.y); diffuseColor.rgb=c;`,
  frag: s => s.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gRu*.4,.08,1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-gRu*.8;') }, RAWS = { raw_iron: [.75, .5, .25, 0], raw_steel: [.45, .5, .15, 0], raw_tank: [.55, .9, .35, 1], raw_leather: [0, .5, .4, 0], raw_wrap: [0, 0, .6, 0], raw_brass: [.35, .4, .1, 0], raw_dial: [0, 0, .3, 0] };
export const KITS = [['Drifter', { suit: 11, trim: 3, lid: 10, bike: 3, glove: 11, boot: 18, lens: 4, rim: 19, design: 9, helmet: 3, armour: 3, finish: 1, num: -1, cape: 3, lining: 11, cut: 2, frame: 1 }], ['Classic', {}], ['Midnight', { cape: 9, lining: 11, suit: 11, trim: 9, lid: 11, bike: 11, glove: 11, boot: 11, lens: 9, rim: 9, design: 7, finish: 1 }], ['Lava', { cape: 11, lining: 4, suit: 3, trim: 4, lid: 11, bike: 11, glove: 3, boot: 11, lens: 4, rim: 4, design: 8 }], ['Glacier', { cape: 10, lining: 1, suit: 10, trim: 1, lid: 10, bike: 1, glove: 10, boot: 10, lens: 8, rim: 10, design: 7, helmet: 1, finish: 2 }], ['Jungle', { cape: 6, lining: 11, suit: 6, trim: 5, lid: 6, bike: 6, glove: 11, boot: 11, lens: 4, rim: 11, design: 6, finish: 1, helmet: 2, armour: 1 }], ['Champion', { cape: 3, lining: 15, suit: 12, trim: 15, lid: 12, bike: 12, glove: 15, boot: 10, lens: 15, rim: 15, design: 0, finish: 2, num: 1 }], ['Sherbet', { cape: 0, lining: 13, suit: 13, trim: 0, lid: 0, bike: 13, glove: 0, boot: 10, lens: 0, rim: 2, design: 3 }], ['Bee', { cape: 11, lining: 2, suit: 2, trim: 11, lid: 11, bike: 2, glove: 11, boot: 11, lens: 2, rim: 11, design: 1, helmet: 1 }]];
const LOOK = { uR1: { value: new T.Color() }, uR2: { value: new T.Color() }, uR3: { value: new T.Color() }, uR4: { value: new T.Color() }, uR5: { value: new T.Color() }, uR6: { value: new T.Color() }, uR7: { value: new T.Color() }, uR8: { value: new T.Color() }, uPat: { value: 0 }, uLid: { value: 0 }, uNumOn: { value: 0 }, uNumT: { value: null }, uGl: { value: 1 }, uNk: { value: 0 }, uMe: { value: 0 } }, LOOKG = 'uniform float uNk; uniform vec3 uR1,uR2,uR3,uR4,uR5,uR6,uR7,uR8; uniform float uPat,uLid,uNumOn,uGl,uMe; uniform sampler2D uNumT; ';
// the race number, drawn once whenever it changes
function digits(n) { let c = digits.c; if (!c) { c = digits.c = document.createElement('canvas'); c.width = 256; c.height = 192; digits.t = new T.CanvasTexture(c); digits.t.anisotropy = 4; LOOK.uNumT.value = digits.t; } const g = c.getContext('2d'); g.fillStyle = '#000'; g.setTransform(2, 0, 0, 2, 0, 0); g.fillRect(0, 0, 128, 96); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 92px "Arial Black", Impact, sans-serif`; const w = g.measureText(n).width; g.save(); g.translate(64, 52); g.scale(Math.min(1.15, 108 / w), 1); g.fillText(n, 0, 0); g.restore(); digits.t.needsUpdate = true; }
import { Cape } from './cape.js';
import { stance, TWIST } from './stance.js';
import * as limb from './limbs.js';
// how much of a look each part of the body takes on
const TURN = { Spine1: .10, Spine2: .16, Neck: .32, Head: .42 };
// The rider is a tall man, so the bike is drawn a size larger too: it grows from the ground up, wheels stay on the grass, and
// saddle, bars and pegs move with it. Only the picture grows; the way it rides does not change.
export const SIZE = 1.14; const saddle = v(0, 1.035, .27).multiplyScalar(SIZE - 1);
// fatter tyres: only the rubber gets wider, hub and spokes keep clear of the fork
const FAT = 1.34;
function fat(o, w, R) {
  const g = o.geometry; if (!g || g.userData.fat) return; g.userData.fat = true; const P = g.attributes.position, off = v(); for (let a = o; a && a !== w; a = a.parent) off.add(a.position);
  for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getY(i) + off.y, P.getZ(i) + off.z) / R, k = ss(.70, .84, r); if (k > 0) P.setX(i, (P.getX(i) + off.x) * (1 + (FAT - 1) * k) - off.x); } P.needsUpdate = true; g.computeBoundingSphere();
}
const gust0 = v();
export class RiderView {
  dress(l) {
    const c = k => COLORS[l[k]]?.[1] || COLORS[LOOK0[k]][1], M = this.mats; ['suit', 'trim', 'lid', 'bike', 'glove', 'boot', 'lens'].forEach((k, i) => LOOK['uR' + (i + 1)].value.set(c(k)));
    LOOK.uR8.value.set(c('cape')); LOOK.uPat.value = l.design; LOOK.uLid.value = l.helmet; LOOK.uNumOn.value = l.num >= 0 ? 1 : 0; if (digits.n !== l.num) { digits.n = l.num; digits(l.num < 0 ? '' : String(l.num)); }
    M.plastic_white.color.set(c('bike')); M.plastic_aqua.color.set(c('trim')); M.plastic_lime.color.set(c('trim')); M.rim.color.set(c('rim')); M.plate.emissiveIntensity = 0; M.plate.emissiveMap = null; const [r, m, g] = [[.19, 0, 1], [.72, 0, .12], [.27, .82, .9]][l.finish] || [.19, 0, 1]; for (const n of ['plastic_white', 'plastic_aqua', 'plastic_lime']) { M[n].roughness = r; M[n].metalness = m; } LOOK.uGl.value = g; this.gear.wear(l.helmet, l.armour); this.bare=l.helmet===4; this.showHead(); this.frame(l.frame || 0); this.cape?.wear(c('cape'), c('lining'), l.cut ?? 0);
  }
  // the second machine shares every joint with the first: its parts hang on the same axles, and only one set is drawn
  addRaw(G) {
    if (this.raw) return; const A = this.fold, seen = {}; this.stock(); this.raw = [];
    for (const [n, to] of Object.entries(this.joint)) { const from = G.getObjectByName(n), L = from.isMesh ? [from] : [...from.children], still = n.startsWith('wheel'); for (const o of L) {
      if (o === from) o.position.set(0, 0, 0); to.add(o); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (still) fat(o, to, this.rad[n === 'wheel_front' ? 0 : 1]); pieces(o, this.bike, still); o.customDepthMaterial = this.foldShade; const k = o.material.name; this.raw.push(o);
      if (RAWS[k]) { if (!seen[k]) { seen[k] = o.material; const x = morphing(A, { vhead: 'varying vec3 vP0;', begin: 'vec3 transformed=position; vP0=position;', fhead: RAW.head }); o.material.userData.raw = RAWS[k]; this.fix(o.material, 'raw', RAW.color, { ...x, tag: 'W', frag: RAW.frag, u: { ...A, uRw: { value: new T.Vector4(...RAWS[k]) } } }); } o.material = seen[k]; } else o.material = this.mats[k === 'plastic_black' && still ? 'rim' : k] || o.material; } }
    this.frame(this.want || 0);
  }
  // the parts of the first machine
  stock() { if (!this.enduro) { this.enduro = []; this.bike.traverse(o => { if (o.isMesh && !o.userData.kit) this.enduro.push(o); }); } return this.enduro; }
  frame(i) { this.want = i; if (i === 1 && !this.raw) { this.fetchRaw?.(); i = 0; } if (!this.raw || this.shown === i) return; this.shown = i; for (const o of this.enduro) o.visible = i === 0; for (const o of this.raw) o.visible = i === 1; this.weld?.show(i === 1 ? this.raw : this.enduro); }
  constructor(scene, bikeG, riderG) {
    const fix = (m, k, color = '', x = {}) => {
      const coated = k.startsWith('c') || ['lid','visor','xkitshell','xkitski','xkitfin','xpanel','xframe','xpackshell','xpackblade'].includes(k);
      if (coated) m.roughness = Math.min(m.roughness, k === 'visor' ? .075 : .19);
      if (k === 'suit') { m.roughness = .88; m.metalness = 0; }
      m.envMapIntensity = k === 'suit' ? .21 : k === 'raw' ? .62 : k === 'gear' ? .57 : coated ? 1.18 : .86;
      return patch(m, { key: 'std'+k+(x.tag||''), mask: true, color, light: `
        float gloss=${k==='suit'?'.09':coated?'uGl':'.37'};
        ${cel}
        outgoingLight+=totalEmissiveRadiance;
        ${x.tag ? FLASH : ''}`, ...x, uniforms: x.u ? { ...LOOK, ...x.u } : LOOK, fhead: LOOKG + (x.fhead || '') });
    };
    this.fix = fix; const seen = new Set();
    this.bike = new T.Group(); scene.add(this.bike); const get = n => bikeG.getObjectByName(n), root = this.bike; bikeG.updateMatrixWorld(true);
    this.steerG = new T.Group(); this.steerG.position.copy(get('steer').position); this.swing = new T.Group(); this.swing.position.copy(get('swingarm').position);
    this.joint = {}; const put = (n, g) => { let o = get(n); const p = o.position.clone().sub(g === root ? v() : g.position); o.removeFromParent(); if (o.isMesh) { const h = new T.Group(); o.position.set(0, 0, 0); h.add(o); o = h; } g.add(o); o.position.copy(p); return this.joint[n] = o; };
    root.add(this.steerG, this.swing); put('body', root); put('shock', root); put('steer', this.steerG); this.fork = put('fork_lower', this.steerG); this.wf = put('wheel_front', this.steerG); put('swingarm', this.swing); this.wr = put('wheel_rear', this.swing); this.f0 = this.fork.position.clone(); this.r0 = this.wr.position.clone(); this.mats = {}; this.fold = folds(0, 0, .5); const shade = this.foldShade = shadowOf(this.fold), rolls = new Set(); for (const w of [this.wf, this.wr]) { w.rotation.order = 'ZYX'; w.traverse(o => rolls.add(o)); } this.rad = [this.wf, this.wr].map(w => { const s = new T.Box3().setFromObject(w).getSize(v()); return s.y / 2; }); this.xf = this.xr = 0; [this.wf, this.wr].forEach((w, i) => w.traverse(o => { if (o.isMesh) fat(o, w, this.rad[i]); }));
    root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; pieces(o, root, rolls.has(o)); o.customDepthMaterial = shade; if (o.material.name === 'plastic_black' && rolls.has(o)) o.material = this.mats.rim || (this.rimM ||= Object.assign(o.material.clone(), { name: 'rim', roughness: .24, metalness: .35 })); if (!seen.has(o.material)) { seen.add(o.material); this.mats[o.material.name] = o.material; fix(o.material, o.material.name.startsWith('plastic') || o.material.name === 'rim' ? 'c' + (o.material.clearcoat > 0) : o.material.name === 'plate' ? 'plate' : '', o.material.name === 'plate' ? 'vec2 pq=vec2(vP0.x/.175,(vP0.y-.80)/.100); float pd=uNumOn>.5?texture2D(uNumT,pq+.5).r:0.; diffuseColor.rgb=mix(vec3(.92),uR1,step(.44,max(abs(pq.x),abs(pq.y)))); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.015,.05),step(.5,pd));' : '', o.material.name === 'plate' ? morphing(this.fold, { vhead: 'varying vec3 vP0;', begin: 'vec3 transformed=position; vP0=position;', fhead: 'varying vec3 vP0;' }) : morphing(this.fold)); } } });
    this.tail = this.mats.taillight; this.head = this.mats.headlight;
    // rider skeleton
    this.hold = new T.Group(); this.hold.matrixAutoUpdate = false; scene.add(this.hold); this.rig = riderG; this.hold.add(riderG); this.wings(); riderG.updateMatrixWorld(true); this.B = {};
    riderG.traverse(o => { if (o.isBone) this.B[o.name] = o; if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const a = o.material.name === 'rider_hair'; if (a) { o.material.alphaTest = .35; o.material.transparent = false; o.material.side = T.DoubleSide; } if (o.material.name === 'rider_body') this.skin = o, fix(o.material, 'suit', `if(uNk>.5&&vP0.y>1.40&&(length((vP0.xz-vec2(0.,.018))/vec2(.086,.080))<1.&&vP0.y>1.40+.068*smoothstep(.02,.07,vP0.z)||vP0.z>.03&&abs(vP0.x)<.07&&vP0.y-1.418-1.05*abs(vP0.x)>0.)) discard; if(uMe>.5&&(length((vP0-vec3(0.,1.66,.02))*vec3(1.,.9,1.))<.26||(vP0.y>(uMe>1.5?-1.:1.02)&&abs(vP0.x)<(uMe>1.5?.30:.20)))) discard; float wl=clamp(.72+dot(diffuseColor.rgb,vec3(.33))*2.6,.68,1.28); vec3 p=vP0; float ax=abs(p.x),arm=step(.215,ax)*step(.95,p.y),al=length(p.xy-vec2(sign(p.x)*.21,1.43)); vec3 k1=vec3(.035,.03,.07),wh=vec3(.90),s; gCl=1.;
          if(p.y>.99||arm>.5){ s=jersey(p,arm,al);
            if(arm<.5){ float side=smoothstep(.150,.158,ax+.18*abs(p.y-1.23))*step(p.y,1.36); s=mix(s,k1*1.6,side); s*=1.-.55*(1.-smoothstep(.0,.004,abs(ax+.18*abs(p.y-1.23)-.150)))*step(p.y,1.36); }
            else { s=mix(s,k1*1.4,step(.500,al)*step(al,.522)); if(al>.522){ s=uR5; gCl=.35; s=mix(s,k1,step(abs(fract(al*26.)-.5),.06)*step(.60,al)); } } }
          else { s=k1*2.4; float f=step(0.,p.z); s=mix(s,uR1,step(.118,ax)*step(.40,p.y)*step(p.y,.93-ax*.4)); s=mix(s,uR2,step(.118,ax)*step(.40,p.y)*step(abs(p.y-.70-ax*.5),.035)); s=mix(s,wh,step(abs(ax-.118),.004)*step(.40,p.y)*step(p.y,.93-ax*.4)); s=mix(s,k1*1.2,step(p.y,.60)*step(.40,p.y)*f*step(ax,.118)); s*=1.-.5*step(abs(p.y-.60),.003)*f; float rib=step(.5,fract(p.y*70.)); s=mix(s,k1*(1.2+.8*rib),(1.-f)*step(abs(p.y-.52),.07)); s=mix(s,k1,step(.972,p.y)); if(p.y<.36){ s=mix(uR6,k1,.35+.65*step(p.z,-.02)); gCl=.2; } } if(uPat>8.5) s=leather(p,arm,al); diffuseColor.rgb=s;`, { vhead: 'attribute vec3 aP0; varying vec3 vP0;', begin: 'vec3 transformed=position; vP0=aP0;', fhead: 'varying vec3 vP0; float gCl=0.;' + JERSEY }); else { this.face = this.face || []; this.face.push(o); fix(o.material, a ? 'h' : 'r', 'if(uMe>.5) discard;'); } } });
    const B = this.B, P = n => B[n].getWorldPosition(v()), Q = n => B[n].getWorldQuaternion(new T.Quaternion()), up = v(0, 1, 0), fw = v(0, 0, 1), bk = v(0, 0, -1); this.S = {}; this.rp = {}; this.rq = {};
    for (const n in B) { this.rp[n] = P(n); this.rq[n] = Q(n); }
    // measured in the old body, then everything takes on the new build
    this.skin.material.map=this.skin.material.normalMap=null;
    figure(this.skin.geometry, this.skin.skeleton.bones.map(b => b.name));
    this.gear = new Gear(this.skin, this.rp, fix(new T.MeshStandardMaterial({ roughness: .3, metalness: 0, side: T.DoubleSide }), 'gear', GEAR.color, GEAR));
    { const L = [this.skin, ...this.face], K = this.build = new Build(this.B, this.rp); for (const o of L) K.shape(o.geometry, o.skeleton.bones.map(b => b.name)); K.bones(this.B, new Set(L.map(o => o.skeleton))); for (const n in B) this.rp[n] = P(n); this.gear.fit(K); }
    for(const part of this.face)part.visible=false;
    this.portrait=faceHead(this)||animeHead(this);
    const seg = (n, dir, ref) => { this.S[n] = basis(dir, ref).invert().multiply(this.rq[n]); }, d = (a, b) => v().subVectors(this.rp[b], this.rp[a]);
    for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) seg(n, up, fw);
    this.len = {}; for (const s of ['L', 'R']) {
      seg(s + '_Clavicle', d(s + '_Clavicle', s + '_UpperArm'), up); seg(s + '_UpperArm', d(s + '_UpperArm', s + '_Forearm'), bk); seg(s + '_Forearm', d(s + '_Forearm', s + '_Hand'), bk); seg(s + '_Hand', d(s + '_Hand', s + '_Finger2'), d(s + '_Finger4', s + '_Finger1'));
      seg(s + '_Thigh', d(s + '_Thigh', s + '_Calf'), fw); seg(s + '_Calf', d(s + '_Calf', s + '_Foot'), fw); seg(s + '_Foot', d(s + '_Foot', s + '_Toe0'), up); this.len[s] = [d(s + '_UpperArm', s + '_Forearm').length(), d(s + '_Forearm', s + '_Hand').length(), d(s + '_Thigh', s + '_Calf').length(), d(s + '_Calf', s + '_Foot').length()];
      // curl the fingers round a grip
      const hd = d(s + '_Hand', s + '_Finger2').normalize(), kn = d(s + '_Finger4', s + '_Finger1').normalize(), palm = v().crossVectors(hd, kn).multiplyScalar(s === 'L' ? 1 : -1), ax = v().crossVectors(hd, palm).normalize();
      for (let f = 1; f <= 4; f++) for (const [j, a] of [['', 62], ['1', 88], ['2', 52]]) this.curl(s + '_Finger' + f + j, ax, a); this.curl(s + '_Finger0', v().addVectors(ax, hd.clone().multiplyScalar(s === 'L' ? .6 : -.6)).normalize(), 28); this.curl(s + '_Finger01', ax, 35); this.curl(s + '_Finger02', ax, 40);
    }
    const plain = { vhead: 'varying vec3 vP0;', begin: 'vec3 transformed=position; vP0=position;', fhead: 'varying vec3 vP0; uniform float uJet;' };
    const paint = (key, color, rough = .3, u = null) => fix(new T.MeshStandardMaterial({ roughness: rough, metalness: 0, side: T.DoubleSide }), 'x' + key, color, u ? morphing(u, plain) : plain), RD = this.rides = new Rides(paint, scene); this.aqua = new Aqua(this, paint); this.hold.add(RD.pack); RD.pack.traverse(o => { o.userData.noGhost = true; });
    this.folds = { bike: this.fold, buggy: RD.F.buggy, boat: RD.F.boat, wing: RD.F.wing }; this.obj = { bike: this.bike, buggy: RD.buggy, boat: RD.boat }; this.now = { p: v(), q: new T.Quaternion(), mode: '' }; this.mo = null; this.on = []; this.wq = {}; this.wp = {}; this.lookX = 0; this.nod = 0; this.rag = null; this.J = {}; this.cape = new Cape(scene, this); this.dress(LOOK0);
  }
  curl(n, axis, deg) { const b = this.B[n]; if (!b) return; const pq = this.rq[b.parent.name], ax = axis.clone().applyQuaternion(pq.clone().invert()); b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(ax, deg * Math.PI / 180)); }
  set(n, dir, ref) { const w = (this.wq[n] = basis(dir, ref).multiply(this.S[n])), b = this.B[n], p = this.wq[b.parent.name]; b.quaternion.copy(p ? p.clone().invert().multiply(w) : b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w)); }
  at(n) { const p = this.B[n].parent.name; return this.wp[n] = v().subVectors(this.rp[n], this.rp[p]).applyQuaternion(this.rq[p].clone().invert()).applyQuaternion(this.wq[p]).add(this.wp[p]); }
  torso(hip, pelD, T, ref, headU, headF) {
    const b = this.B.Pelvis; this.wp.Pelvis = hip.clone(); b.position.copy(b.parent.worldToLocal(hip.clone())); const pr = v().crossVectors(v().crossVectors(ref, T).negate(), pelD).negate(); if (pr.dot(ref) < 0) pr.negate(); this.set('Pelvis', pelD, pr);
    const ch = T.clone().addScaledVector(ref, .12).normalize(); [['Spine', .30], ['Spine1', .72], ['Spine2', 1]].forEach(([n, t]) => { this.at(n); this.set(n, v().lerpVectors(pelD, ch, t).normalize(), v().lerpVectors(pr, ref, t).addScaledVector(T, -.12 * t)); });
    this.at('Neck'); this.set('Neck', v().lerpVectors(ch, headU, .5).normalize(), v().addVectors(ref, headF)); this.at('Head'); this.set('Head', headU, headF);
    const side = v().crossVectors(T, ref).normalize(); for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; this.at(s + '_Clavicle'); this.set(s + '_Clavicle', side.clone().multiplyScalar(k).addScaledVector(ref, .22).addScaledVector(T, -.12), T); this.at(s + '_UpperArm'); this.at(s + '_Thigh'); }
  }
  arm(s, wrist, pole, hand, knuck) { const [a, b] = this.len[s], A = this.wp[s + '_UpperArm'], r = ik(A, wrist, a, b, pole); this.set(s + '_UpperArm', v().subVectors(r.mid, A), r.pole); this.wp[s + '_Forearm'] = r.mid; this.set(s + '_Forearm', v().subVectors(r.end, r.mid), r.pole); this.wp[s + '_Hand'] = r.end; this.set(s + '_Hand', hand, knuck); this.J['el' + s] = r.mid; this.J['ha' + s] = r.end; }
  leg(s, ankle, pole, foot, up) { const [, , a, b] = this.len[s], A = this.wp[s + '_Thigh'], r = ik(A, ankle, a, b, pole); this.set(s + '_Thigh', v().subVectors(r.mid, A), r.pole); this.wp[s + '_Calf'] = r.mid; this.set(s + '_Calf', v().subVectors(r.end, r.mid), r.pole); this.wp[s + '_Foot'] = r.end; this.set(s + '_Foot', foot, up); this.J['kn' + s] = r.mid; this.J['an' + s] = r.end; }

  // first person: the head is not drawn, but it keeps its shadow
  showHead(fall=false){
    const head=this.portrait,expression=head.userData.expression;
    head.visible=!this.me&&(this.bare||this.worn<.938); LOOK.uNk.value=head.visible&&expression.chest?1:0;
    expression.blink.value=0;expression.alert.value=fall?1:0;for(const k of ['mad','joy','talk'])if(expression[k])expression[k].value=0;
    if(!this.bare)head.scale.setScalar(1-.25*ss(.872,.942,this.worn??1));
    else head.scale.setScalar(1);
    if(this.big>1)head.scale.multiplyScalar(this.big);                 // the film: on the way out of the 8 bit picture he still has its big head
  }
  // the wind in his hair, seen from his own head; and he blinks now and then
  breeze(b, dt) { const x = this.portrait.userData.expression, W = x.wind; if (!W || !this.portrait.visible) return; this.wk = (this.wk ?? 2) - dt; if (this.wk < 0) this.wk = 1.8 + 3.4 * Math.random(); if (this.wk < .15) x.blink.value = Math.max(x.blink.value, Math.sin(this.wk / .15 * Math.PI)); const w = this.wv ||= v(); w.copy(b.vel).multiplyScalar(-.105).add(gust0.set(1.1, .15, .5)).clampLength(0, 6.4).applyQuaternion(this.portrait.getWorldQuaternion(this.wh ||= new T.Quaternion()).invert()); W.lerp(w, 1 - Math.exp(-6 * dt)); this.B.Spine2.updateWorldMatrix(true, false); x.chest.copy(this.portrait.matrixWorld).invert().multiply(this.B.Spine2.matrixWorld).multiply(x.rest); }
  eyes(q, free) { this.me = q; this.gear.firstPerson=q;this.gear.showBow(); this.portrait.visible=!q&&(this.bare||this.worn<.938); if(q)LOOK.uNk.value=0; LOOK.uMe.value = q ? free ? 2 : 1 : 0; }   /* 2: only the arms, with nothing below to look into */
  // first person: machine and arms are drawn turned up a little about the eye, so that they stay in the lower part of the view
  tilt(q, x, y, z) { const e = v(x, y, z); for (const G of this.on) { G.position.sub(e).applyQuaternion(q).add(e); G.quaternion.premultiply(q); } const H = this.hold; m4.makeRotationFromQuaternion(q).setPosition(v().copy(e).applyQuaternion(q).negate().add(e)); H.matrix.premultiply(m4); H.matrixWorldNeedsUpdate = true; }
  // seen from far away in the airliner's entrance, bike and rider are drawn larger so you never lose yourself
  grow(x, y, z, k) { for (const G of this.on) { G.scale.multiplyScalar(k); if (k !== 1) G.position.set(x + (G.position.x - x) * k, y + (G.position.y - y) * k, z + (G.position.z - z) * k); } if (k === 1) return; const H = this.hold; H.matrix.premultiply(m4.makeScale(k, k, k).setPosition(x * (1 - k), y * (1 - k), z * (1 - k))); H.matrixWorldNeedsUpdate = true; }
  // ---- changing from one machine to another ----
  // remember where body and machine were, so both can travel from there into the new shape. Asked back halfway, it runs backwards.
  change(from, to, b, dt) {
    const old = this.mo, N = this.now, T0 = this.quiet ? .26 : TIME[to], u0 = old && old.from === to ? 1 - old.t / old.T : 0, qi = b.q.clone().invert(), ki = this.kq.clone().invert(), snap = {}; for (const n in this.wq) snap[n] = this.B[n].quaternion.clone();
    return this.mo = { from, to, T: T0, t: u0 * T0, u0, snap, qo: qi.clone().multiply(N.q), po: N.p.clone().addScaledVector(b.vel, dt).sub(b.p).applyQuaternion(qi).clampLength(0, 3), hip: this.wp.Pelvis.clone().sub(this.kp).applyQuaternion(ki), hq: ki.multiply(this.wq.Pelvis) };
  }
  // he has just sat down (mounting.js): the bike stands as it was parked, his body is already in the saddle. From there both go on without a jump
  seated(P) { const N = this.now, O = this.O0; this.quiet = true; this.mo = null; N.mode = 'foot'; N.q.copy(P.q); N.p.copy(COM).applyQuaternion(P.q).add(P.p); this.kp = N.p.clone().sub(O); this.kq = N.q.clone(); }
  // where the bike's own zero point is
  base(b) { return COM.clone().negate().applyQuaternion(b.q).add(b.p); }
  // inside the drift car nobody sees the rider or the bike: they fold away when the car locks together round them
  update(b, O, dt, night) { b.body(this.hipAt ||= v(), this.chestAt ||= v()); const hide = b.free?.kind === 'drift' && b.free.build > .42; this.hold.visible = !hide; this.pose(b, O, dt, night); if (hide) for (const n in this.obj) if (this.obj[n]) this.obj[n].visible = false; }
  pose(b, O, dt, night) {
    const S = b.suit, RD = this.rides, car = b.free?.kind === 'drift', mode = car ? 'bike' : b.free ? b.free.kind : S ? 'wing' : b.kind === 'aqua' ? 'bike' : b.kind, N = this.now, I = this.qi ||= new T.Quaternion(); let M = this.mo;
    if (b.crashed) { M = this.mo = null; N.mode = ''; } else {
      const far = N.p.distanceTo(b.p) > 9 + b.vel.length() * dt * 2.5; if (far) M = this.mo = null;
      if ((mode === 'down' || mode === 'bed' || mode === 'dream') && N.mode !== mode) M = this.mo = null; else if (N.mode && N.mode !== mode && !far && this.wp.Pelvis && this.kp) { M = this.change(N.mode, mode, b, dt); this.begun?.(M.from, M.to, M.u0); }
      if (M && (M.t += dt) >= M.T) { this.mo = null; this.locked?.(M.from, M.to); M = null; } N.mode = mode;
    }
    // where machine and body are drawn: the jump between the two seats is worn off along the way
    const u = M ? M.t / M.T : 1, k = M ? clamp((u - M.u0) / (1 - M.u0), 0, 1) : 1, slip = M ? 1 - ss(0, .6, k) : 0, hop = M ? Math.sin(Math.PI * k) * (M.to === 'wing' ? 0 : M.from === 'wing' ? .12 : this.quiet ? 0 : .24) : 0; if (!M) this.quiet = false; N.q.copy(b.q); N.p.copy(b.p); if (M) { N.q.multiply(I.clone().slerp(M.qo, slip)); N.p.addScaledVector(v().copy(M.po).applyQuaternion(b.q), slip); }
    // ---- machines ----
    const eO = 1 - clamp(u / .78, 0, 1), eI = M ? clamp((u - .22) / .78, 0, 1) : 1, e = { bike: 0, buggy: 0, boat: 0, wing: 0 }, into = { bike: '', buggy: '', boat: '', wing: '' }; if (mode in e) e[mode] = eI; if (S) e.wing *= 1 - ss(.15, .8, S.dk || 0); if (M && mode !== 'fall') { if (M.from in e && M.to !== 'wing') e[M.from] = eO; into[M.from] = M.to; into[M.to] = M.from; } this.on = []; if (this.keep) { e.bike = mode === 'bike' ? 1 : 0; into.bike = ''; }          /* a parked bike stays a bike */
    for (const n in e) { const F = this.folds[n], x = e[n], a = INTO[n][into[n]]; F.uMf.value = x; if (a) { F.uMs.value.set(a[0], a[1], a[2]); F.uMo.value.set(a[3], a[4], a[5]); } const G = this.obj[n]; if (!G) continue; G.visible = x > .002; if (!G.visible) continue; this.on.push(G); G.scale.setScalar(n === 'bike' ? 1 + (SIZE - 1) * x : 1); G.quaternion.copy(N.q); G.position.copy(COM).negate().applyQuaternion(N.q).add(N.p).sub(O); }
    this.gear.packed=e.wing>.002;
    this.gear.aiming=b.free?.kind==='foot' && b.free.arms?.bow>.002;
    this.gear.showBow();
    RD.pack.visible = e.wing > .002; if (this.gear.sword) this.gear.sword.visible = this.gear.armed && !RD.pack.visible && (!this.me || !!this.gear.out);
    if (mode === 'bike') { this.xf = (b.wheels[0].x - SAG) / SIZE; this.xr = (b.wheels[1].x - SAG) / SIZE; this.wf.rotation.x = -b.wheels[0].ang; this.wr.rotation.x = -b.wheels[1].ang; } else if (M) for (const w of [this.wf, this.wr]) w.rotation.x -= Math.min(b.vel.length(), 60) / .34 * dt;
    this.steerG.quaternion.setFromAxisAngle(FORK, -b.steer); this.fork.position.copy(this.f0).addScaledVector(FORK, this.xf); this.wf.position.copy(this.fork.position); this.wr.position.copy(this.r0); this.swing.rotation.x = -clamp(this.xr * .985 / .585, -.3, .5);
    // the bike's two wheels: they split into the buggy's four, or fly up into the pack
    let bw = null; { const w = [this.wf, this.wr], bk = into.bike; if (bk === 'buggy') { const g = this.bike.scale.x; bw = [{ p: this.wf.position.clone().applyQuaternion(this.steerG.quaternion).add(this.steerG.position).multiplyScalar(g), r: this.rad[0] * g }, { p: this.wr.position.clone().applyQuaternion(this.swing.quaternion).add(this.swing.position).multiplyScalar(g), r: this.rad[1] * g }]; }
      w.forEach((o, i) => { const g = i ? this.swing : this.steerG, x = e.bike; o.visible = !(bk === 'buggy' && RD.buggy.visible); if (!M || !bk || bk === 'buggy') { o.scale.setScalar(1); o.rotation.z = 0; return; } const y = 1 - x, up = bk === 'wing', c = v(0, up ? .86 : .12, up ? (i ? .05 : -.30) : (i ? .45 : -.45)).sub(g.position).applyQuaternion(g.quaternion.clone().invert()), h = ss(0, 1, y); o.position.lerp(c, h); o.rotation.z = h * 1.5708 * (i ? 1 : -1); o.scale.setScalar(Math.max(.001, ss(0, .45, x))); }); }
    this.aqua.step(b, mode === 'bike' && b.kind === 'aqua', e.bike, dt);
    RD.helm(b, e.boat); RD.update(b, e.buggy, into.buggy, into.buggy === 'bike' ? bw : null, e.buggy);
    this.tail.emissiveIntensity = (b.input.brake > .1 ? 9 : 2.2) * (.6 + .8 * night); this.head.emissiveIntensity = 1.2 + night * 9;
    this.showHead(!!b.suit||!!b.free?.jump||b.vel?.y < -4); this.breeze(b, dt);
    if (b.crashed) { this.wing.visible = false; this.hold.matrix.identity(); this.hold.matrixWorldNeedsUpdate = true; this.ragdoll(b, O, dt); return; } this.rag = null; (this.O0 ||= v()).copy(O);   /* the pose below is measured from here; the world may move its centre before a crash */
    { const act = b.free?.act?.grip, A = !act && b.free?.kind === 'foot' ? b.free.arms : null; if (act) this.hands(1, act.R, act.L); else this.hands(lerp(this.loose || 0, b.free ? 1 : 0, 1 - Math.exp(-dt * 9)), A ? Math.max(A.sword > .5 ? 1 : 0, A.pull || 0) : 0, A ? Math.max(A.bow, (A.two || 0) * A.k) : 0); if (!A && this.gear.sword && this.gear.out) { this.gear.out = false; this.blade = null; this.gear.sword.matrix.copy(this.gear.home); this.gear.sword.matrixWorldNeedsUpdate = true; } } this.hold.matrix.identity(); this.hold.matrixWorldNeedsUpdate = true;
    if (b.free && !car) this[b.free.kind](b, O, dt); else if (S) this.fly(b, O); else if (b.kind === 'buggy') this.drive(b, O, dt); else if (b.kind === 'boat') this.pilot(b, O, dt); else this.ride(b, O, dt);
    if (M) this.blend(b, O, M, k, hop); this.kp = N.p.clone().sub(O); this.kq = N.q.clone();
    // wings and pack hang on the finished pose
    const aw = M ? (M.to === 'wing' ? [ss(.34, .74, u), ss(.48, .92, u)] : M.from === 'wing' ? [1 - ss(.05, .42, u), 1 - ss(0, .34, u)] : [0, 0]) : S ? [1, 1] : [0, 0]; const dkw = S ? 1 - ss(.05, .75, S.dk || 0) : 1; aw[0] *= dkw; aw[1] *= dkw; this.wing.visible = aw[0] + aw[1] > .01; if (this.wing.visible) this.cloth(N.q, aw[0], aw[1]); if (RD.pack.visible) this.wear(RD.pack);
  }
  // the body on its way: every joint turns from the old pose into the new one, then hands, feet and shoulders are read back
  blend(b, O, M, k, hop) {
    const N = this.now, f = ss(0, .88, k), B = this.B, qi = b.q.clone().invert(), hip = this.wp.Pelvis.clone().add(O).sub(b.p).applyQuaternion(qi), hq = qi.multiply(this.wq.Pelvis), at = v().lerpVectors(M.hip, hip, f); at.y += hop; at.applyQuaternion(N.q).add(N.p).sub(O); const q = M.hq.clone().slerp(hq, f).premultiply(N.q), P = B.Pelvis, up = P.parent; up.updateWorldMatrix(true, false);
    for (const n in this.wq) if (n !== 'Pelvis' && M.snap[n]) B[n].quaternion.copy(M.snap[n].clone().slerp(B[n].quaternion, f)); P.position.copy(up.worldToLocal(at)); P.quaternion.copy(up.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)); this.hold.updateMatrixWorld(true);
    for (const n in this.wp) this.wp[n] = B[n].getWorldPosition(v()); for (const n in this.wq) this.wq[n] = B[n].getWorldQuaternion(new T.Quaternion()); for (const s of ['L', 'R']) { this.J['el' + s] = this.wp[s + '_Forearm']; this.J['ha' + s] = this.wp[s + '_Hand']; this.J['kn' + s] = this.wp[s + '_Calf']; this.J['an' + s] = this.wp[s + '_Foot']; }
  }
  // the pack sits between the shoulder blades
  wear(D) { const w = this.wp, up = v().subVectors(w.Neck, w.Pelvis).normalize(), x = v().subVectors(w.R_UpperArm, w.L_UpperArm); x.addScaledVector(up, -x.dot(up)).normalize(); const z = up.clone().negate(), y = v().crossVectors(z, x); D.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z)); D.position.copy(w.Neck).addScaledVector(up, -.20).addScaledVector(y, .13); }
  // on the dirt bike
  ride(b, O, dt) {
    const q = b.q, F = v(0, 0, -1).applyQuaternion(q), R = v(1, 0, 0).applyQuaternion(q), U = v(0, 1, 0).applyQuaternion(q), W = p => p.clone().multiplyScalar(SIZE).sub(COM).applyQuaternion(q).add(b.p).sub(O);
    const K = this.build, t = SU.uT.value, go = b.vel.length(), tk = b.trickT * b.trickT * (3 - 2 * b.trickT), tr = b.trick, soft = r => 1 - Math.exp(-dt * r);
    // standing still he puts a foot on the ground and looks about; hard in a turn the inside leg comes off the peg and reaches forward
    const wet = b.kind === 'aqua', still = this.still = lerp(this.still || 0, !wet && b.grounded && go < 1.4 && !b.boosting ? 1 : 0, soft(go < 1.4 ? 3.5 : 7)), bank = this.bank = lerp(this.bank || 0, b.grounded && go > 9 && !tr ? -R.y : 0, soft(7)), out = wet ? 0 : ss(.30, .56, Math.abs(bank));
    const hip = this.hipAt.clone().sub(O).add(saddle.clone().applyQuaternion(q)).addScaledVector(U, (.012 + .05 * b.stand) * (1 - tk) - .035 * still - (tr === 'superman' ? .16 * tk : 0)).addScaledVector(F, tr === 'superman' ? .30 * tk : 0).addScaledVector(R, -.05 * still), Td = v().subVectors(this.chestAt, this.hipAt).normalize().addScaledVector(U, (.15 * (1 - tk) * (b.stand > 0 ? 1 - .25 * b.stand : 1) + .10 * still) * (1 - .9 * (this.fp || 0)) + Math.sin(t * 1.9) * (.006 + .010 * still)).normalize(); this.lookX = lerp(this.lookX, clamp(b.steer * 1.6 + b.input.steer * .35 - (this.gaze || 0) * .9 + still * .55 * Math.sin(t * .55) * Math.sin(t * .23 + 1), -1.05, 1.05), soft(6));
    const ref = v().crossVectors(Td, R).addScaledVector(R, this.lookX * .22).normalize(), pel = v().lerpVectors(U, Td, .62).normalize();
    const vh = b.vel.clone().normalize(), hf = F.clone().multiplyScalar(.8).addScaledVector(R, this.lookX * .7); hf.y = lerp(hf.y, b.grounded ? F.y * .6 - .06 : clamp(vh.y * .9, -.8, .2), .7); hf.normalize(); const acc = clamp((b.wheels[0].vx + b.wheels[1].vx) * .05, -.25, .5); this.nod = lerp(this.nod, acc, 1 - Math.exp(-dt * 14));
    const hu = v(0, U.y < -.2 ? -.4 : .85, 0).addScaledVector(Td, .45).addScaledVector(U, .35).addScaledVector(hf, .10 + this.nod).normalize(); this.torso(hip, pel, Td, ref, hu, hf);
    const sq = new T.Quaternion().setFromAxisAngle(FORK, -b.steer), sp = this.steerG.position, bar = v(1, 0, 0).applyQuaternion(sq).applyQuaternion(q), bf = v(0, 0, -1).applyQuaternion(sq).applyQuaternion(q);
    for (const s of ['L', 'R']) {
      const k = s === 'L' ? -1 : 1, g = GRIP.clone(); g.x *= k; g.sub(sp).applyQuaternion(sq).add(sp); const hand = bf.clone().multiplyScalar(.82).addScaledVector(U, -.42).addScaledVector(bar, -k * .10).normalize(), wrist = W(g).addScaledVector(hand, -.088).addScaledVector(U, .022), kn = bar.clone().multiplyScalar(-k), pole = R.clone().multiplyScalar(k * .9).addScaledVector(U, .30 + .2 * b.stand).addScaledVector(F, -.30);
      if (tr === 'nohand') { const free = this.wp[s + '_UpperArm'].clone().addScaledVector(R, k * .50).addScaledVector(U, .22).addScaledVector(F, -.12); wrist.lerp(free, tk); hand.lerp(R.clone().multiplyScalar(k).addScaledVector(U, .5), tk).normalize(); kn.lerp(F, tk); }
      this.arm(s, wrist, pole, hand, kn);
      const pg = PEG.clone(); pg.x *= k; const an = W(pg).addScaledVector(U, .098).addScaledVector(F, -.045), foot = F.clone().multiplyScalar(.95).addScaledVector(U, -.30 + .12 * b.stand).addScaledVector(R, k * .16), lp = F.clone().multiplyScalar(.95).addScaledVector(R, k * (.50 - .15 * b.stand)).addScaledVector(U, .25);
      if (tr === 'superman') { an.lerp(hip.clone().addScaledVector(F, -.76).addScaledVector(U, -.02).addScaledVector(R, k * .13), tk); foot.lerp(F.clone().negate().addScaledVector(U, -.4), tk); lp.lerp(U.clone().negate(), tk * .9); }
      if (tr === 'cancan' && s === 'R') { an.lerp(hip.clone().addScaledVector(R, -.56).addScaledVector(F, .44).addScaledVector(U, -.06), tk); foot.lerp(F.clone().addScaledVector(R, -.8).addScaledVector(U, .4), tk); lp.lerp(U.clone(), tk); }
      if (tr === 'heel') { an.lerp(W(v(k * .16, 1.30, -.52)), tk); foot.lerp(F.clone().addScaledVector(U, .7), tk); lp.lerp(R.clone().multiplyScalar(k).addScaledVector(U, .8), tk); }
      if (s === 'L' && still > .01) { const g = W(v(-.33, .2, .10)), y = land(g.x + O.x, g.z + O.z, b.p.y) - O.y; g.y = clamp(y, g.y - .5, g.y + .3) + K.ankle + .055; an.lerp(g, still); foot.lerp(F.clone().addScaledVector(U, -.62).addScaledVector(R, -.25), still); lp.lerp(F.clone().addScaledVector(R, -.55), still); }
      if (out > .01 && k * bank > 0) { an.lerp(W(v(k * .40, .37, -.40)), out * .9); foot.lerp(F.clone().addScaledVector(U, .22).addScaledVector(R, k * .2), out); lp.lerp(F.clone().multiplyScalar(.7).addScaledVector(R, k * .55).addScaledVector(U, .5), out); }
      this.leg(s, an, lp, foot, U);
    }
  }
  // ---- in the buggy: strapped into the seat, hands on the wheel ----
  drive(b, O, dt) {
    const q = b.q, F = v(0, 0, -1).applyQuaternion(q), R = v(1, 0, 0).applyQuaternion(q), U = v(0, 1, 0).applyQuaternion(q), W = p => p.clone().sub(COM).applyQuaternion(q).add(b.p).sub(O), tk = b.trickT * b.trickT * (3 - 2 * b.trickT), seat = W(v(0, .64, .26)), hip = this.hipAt.clone().sub(O).lerp(seat, .6), Td = v().subVectors(this.chestAt, this.hipAt).normalize().addScaledVector(U, .5).addScaledVector(F, -.10).normalize(), ref = v().crossVectors(Td, R).normalize(); this.lookX = lerp(this.lookX, clamp(b.steer * 1.6 + b.input.steer * .4, -.8, .8), 1 - Math.exp(-dt * 6));
    this.torso(hip, v().lerpVectors(U, Td, .7).normalize(), Td, ref, v().copy(U).addScaledVector(Td, .4).normalize(), F.clone().addScaledVector(R, this.lookX * .7).addScaledVector(U, -.10).normalize());
    for (const s of ['L', 'R']) { const k = s === 'L' ? -1 : 1, a = -b.steer * 3.2, c = v(k * .155 * Math.cos(a), k * .155 * Math.sin(a), 0).applyAxisAngle(v(1, 0, 0), -.50).add(v(0, .95, -.19)), hand = F.clone().multiplyScalar(.75).addScaledVector(U, .45).addScaledVector(R, -k * .25).normalize(), wr = W(c).addScaledVector(hand, -.085); if (tk > .01) { wr.lerp(this.wp[s + '_UpperArm'].clone().addScaledVector(U, .30).addScaledVector(F, .34).addScaledVector(R, k * .16), tk); hand.lerp(U, tk).normalize(); }
      this.arm(s, wr, U.clone().multiplyScalar(-.9).addScaledVector(R, k * .6), hand, U.clone().addScaledVector(R, -k * .4)); this.leg(s, W(v(k * .15, .50, -.66)), U.clone().addScaledVector(R, k * .30), F.clone().multiplyScalar(.75).addScaledVector(U, .65), U.clone().addScaledVector(F, -.6)); }
  }
  // ---- in the speedboat: on your feet, one hand on the wheel, the other on the throttle, knees taking the waves ----
  pilot(b, O, dt) {
    const q = b.q, F = v(0, 0, -1).applyQuaternion(q), R = v(1, 0, 0).applyQuaternion(q), U = v(0, 1, 0).applyQuaternion(q), W = p => p.clone().sub(COM).applyQuaternion(q).add(b.p).sub(O), tk = b.trickT * b.trickT * (3 - 2 * b.trickT), hip = this.hipAt.clone().sub(O), Td = v().subVectors(this.chestAt, this.hipAt).normalize(), ref = v().crossVectors(Td, R).normalize(), A = this.rides.boat; this.lookX = lerp(this.lookX, clamp((b.steerIn || 0) * .8, -.8, .8), 1 - Math.exp(-dt * 5));
    this.torso(hip, v().lerpVectors(U, Td, .55).normalize(), Td, ref, v().copy(U).addScaledVector(Td, .3).normalize(), F.clone().addScaledVector(R, this.lookX * .8).addScaledVector(U, -.06).normalize());
    for (const s of ['L', 'R']) { const f = s === 'L', k = f ? -1 : 1, a = A.wheel.rotation.z, hand = F.clone().multiplyScalar(.85).addScaledVector(U, f ? .30 : -.05).addScaledVector(R, f ? .12 : -.10).normalize(), c = f ? v(-.17 * Math.cos(a), -.17 * Math.sin(a), 0).applyAxisAngle(v(1, 0, 0), -.62).add(A.wheel.position) : v(0, .23, 0).applyAxisAngle(v(1, 0, 0), A.lever.rotation.x).add(A.lever.position), wr = W(c).addScaledVector(hand, -.085); if (tk > .01) { wr.lerp(this.wp[s + '_UpperArm'].clone().addScaledVector(U, .42).addScaledVector(R, k * .22).addScaledVector(F, .10), tk); hand.lerp(U, tk).normalize(); }
      this.arm(s, wr, U.clone().multiplyScalar(-.8).addScaledVector(R, k * .55).addScaledVector(F, -.25), hand, U.clone().addScaledVector(R, -k * .4)); this.leg(s, W(v(k * .23, .405, f ? .44 : .86)), F.clone().addScaledVector(R, k * .32), F.clone().addScaledVector(R, k * .22).normalize(), U); }
  }
  // ---- falling through space: arms and legs spread, turning over slowly, always reaching for something ----
  fall(b, O) {
    const bx = this.me ? 0 : ss(0, 1, b.free.box || 0) * (1 - ss(0, 1, b.free.dk || 0)), lean = clamp((b.free.bank || 0) * -1.4, -1, 1);
    const q = this.me || b.q, F = v(0, 0, -1).applyQuaternion(q), R = v(1, 0, 0).applyQuaternion(q), U = v(0, 1, 0).applyQuaternion(q), t = SU.uT.value, w = b.free.wild ?? .5, dk = this.me ? 0 : ss(0, 1, b.free.dk || 0), B1 = v().copy(F).negate(), hip = b.p.clone().sub(O).addScaledVector(U, -.12), T1 = v().copy(U).addScaledVector(F, (.20 + .04 * Math.sin(t * .8)) * (1 - 1.3 * dk)) .addScaledVector(R, .05 * Math.sin(t * .6)).lerp(v().copy(U).addScaledVector(B1, .24), bx).normalize(), ref = v().copy(F).addScaledVector(T1, -F.dot(T1)).normalize();
    this.torso(hip, v().copy(U).addScaledVector(F, -.12).normalize(), T1, ref, v().copy(U).addScaledVector(F, -.10 - .25 * bx).normalize(), v().copy(F).addScaledVector(R, .22 * Math.sin(t * .5) * (1 - dk)).lerp(v().copy(U).addScaledVector(F, .28).addScaledVector(R, .4 * lean), bx).lerp(v().copy(U).addScaledVector(F, -.08), dk).normalize());
    for (const s of ['L', 'R']) { const k = s === 'L' ? -1 : 1, a = t * (.55 + .5 * w) + (k > 0 ? 1.7 : 0), sh = this.wp[s + '_UpperArm'], y = .06 + .05 * Math.sin(a) * (.5 + w), wr = sh.clone().addScaledVector(R, k * .43).addScaledVector(U, y).addScaledVector(F, .17 + .05 * Math.cos(a)), eb = v().copy(F).multiplyScalar(-.6).addScaledVector(U, -.6); if (bx > 0) this.boxArm(sh, U, R, B1, k, wr, eb, bx, .014 * Math.sin(19 * t + 2.4 * k) + .018 * Math.sin(3.1 * t + k), lean); if (dk > 0) this.dartArm(sh, U, R, B1, k, wr, eb, dk, .02 * Math.sin(a * 2.2)); if (this.me) wr.copy(sh).addScaledVector(R, k * (.17 + .05 * Math.sin(a * .5))).addScaledVector(U, -.02 + .10 * Math.sin(a * .7) * (.5 + w)).addScaledVector(F, .47 + .06 * Math.cos(a * .6)); if (this.me) this.arm(s, wr, eb, v().subVectors(wr, sh).normalize().addScaledVector(U, .3 * (1 - dk)).normalize(), F); else { limb.frame(T1, ref); limb.arm(this, s, wr, { turn: lerp(lerp(.35 + .2 * Math.sin(a * .8), .85, bx), .25, dk), bend: .14 + .16 * Math.sin(a - 1.1) * w * (1 - bx) * (1 - dk), out: .1 * bx }); }
      const l = t * (.5 + .5 * w) + (k > 0 ? 3.1 : 0), an = hip.clone().addScaledVector(U, -.79 + .02 * Math.sin(l)).addScaledVector(R, k * (.19 + .04 * w)).addScaledVector(F, -.16 + .07 * Math.sin(l)); if (bx > 0) this.boxLeg(hip, U, R, B1, k, an, bx, .012 * Math.sin(17 * t - k) + .02 * Math.sin(2.7 * t + k), lean); if (dk > 0) this.dartLeg(hip, U, R, B1, k, an, dk, .01 * Math.sin(l * 2)); this.leg(s, an, v().copy(F).addScaledVector(R, k * .5 * (1 - .8 * dk)), v().copy(U).multiplyScalar(-.75 - .25 * dk).addScaledVector(F, .35 - .25 * dk), v().copy(F).addScaledVector(U, .3)); if (!this.me) { limb.frame(U, F); limb.leg(this, s, an, { point: lerp(.66 + .12 * Math.sin(l + 1), 1, dk), out: .12 * bx }); } }
  }
  // ---- landed out of the sky: a fist, a knee and a foot in the ground, the other arm swung up behind; then up on one knee, and
  // standing. Measured from the point on the ground below the rider: forward, up, sideways. Three poses in a row ----
  down(b, O) {
    const w=b.free,t=w.t,u=w.up,look=w.gaze,press=w.sink;
    const F=v(-Math.sin(w.yaw),0,-Math.cos(w.yaw)),R=v(-F.z,0,F.x),U=v(0,1,0);
    const G=b.p.clone().sub(O).addScaledVector(U,-.55);
    const D=(f,y,r=0)=>v().addScaledVector(F,f).addScaledVector(R,r).setY(y);
    const ground=(f,r)=>{
      const x=b.p.x+F.x*f+R.x*r,z=b.p.z+F.z*f+R.z*r;
      return land(x,z,b.p.y)-O.y-G.y;
    };
    const point=(f,h,r)=>D(f,h+ground(f,r),r).add(G);
    const load=ss(0,.31,u),drive=ss(.16,.865,u),stand=ss(.36,.95,u);
    const step=ss(.31,.69,u),close=ss(.70,.94,u);
    const extend=1-ss(0,.145,t),settle=Math.sin(Math.PI*ss(.76,.99,u));
    const breath=.005*Math.sin(t*3.8)*ss(.38,.76,t);
    // Rotate the pelvis about the planted knee, then transfer weight
    // onto the leading leg before lifting the trailing boot.
    const kneeF=-.042,kneeR=.132,kneeY=ground(kneeF,kneeR)+.115;
    const lean=.128+.09*press-.026*look-.068*extend;
    const low=kneeY+Math.sqrt(this.len.R[2]**2-lean*lean)+.002;
    const hipF=lerp(kneeF-lean+.046,.128,load)-.128*stand;
    const hipH=lerp(low+.078*extend+.006*load,this.rp.Pelvis.y-.012,drive)+breath-.018*settle;
    const hip=D(hipF,hipH,.025-.159*load+.134*stand).add(G);
    const tilt=lerp(15+6*look-10*press+13*extend,89,ss(.04,.88,u))-.04*settle;
    const a=tilt*Math.PI/180,pel=lerp(.99,1.56,drive);
    const aim=lerp(-.87+.76*look-.15*press,-.045,stand);
    const contact=point(.5,.024,.15);
    // On a downhill slope reach the lower ground by folding at the hip.
    // Keep a little elbow travel in reserve rather than stretching the arm.
    const fold=1-ss(.025,.22,u);
    let pitch=a;
    for(let pass=0;pass<3;pass++){
      const spine=D(Math.cos(pitch),Math.sin(pitch));
      const front=D(Math.sin(pitch),-Math.cos(pitch)).applyAxisAngle(spine,(.60-.1*look+.045*press)*(1-ss(.01,.68,u)));
      this.torso(hip,D(Math.cos(pel),Math.sin(pel)),spine,front,
        D(-Math.sin(aim),Math.cos(aim)),D(Math.cos(aim),Math.sin(aim)));
      if(!fold||pass===2)break;
      const over=this.wp.R_UpperArm.distanceTo(contact)-(this.len.R[0]+this.len.R[1]+.083-.028*press+.13*extend);
      if(over<.002)break;
      pitch-=Math.min(.30,over*2.22)*fold;
    }

    // Desired sole orientation relative to the actual bind foot. Its
    // ankle-to-toe axis already points down, even when the sole is flat.
    const plant=(s,f,r,pitch,lift,pole)=>{
      const slope=Math.atan2(ground(f+.10,r)-ground(f-.10,r),.2);
      const angle=slope-pitch;
      const height=this.build.ankle*Math.cos(pitch)+.24*Math.sin(pitch);
      const ankle=point(f,height+lift,r);
      const rot=new T.Quaternion().setFromAxisAngle(R,angle)
        .multiply(new T.Quaternion().setFromAxisAngle(U,w.yaw+Math.PI+(s==='L'?-.105:.19)));
      const toe=v().subVectors(this.rp[s+'_Toe0'],this.rp[s+'_Foot']).applyQuaternion(rot);
      this.leg(s,ankle,pole,toe,U.clone().applyQuaternion(rot));
    };
    plant('L',.208-.208*close,-.224+.102*close,0,.057*Math.sin(Math.PI*close),D(1,.14,-.16));
    const toeAngle=1.08*(1-ss(.34,.68,u));
    plant('R',-.424+.41*step,kneeR-.011*step,toeAngle,.109*Math.sin(Math.PI*step),
      D(1,-.89*(1-step),.028+.085*step));

    // Solve through the knuckles. The second IK link includes the fist,
    // so the wrist stays on the elbow-to-contact axis throughout release.
    const release=ss(.015,.32,u),follow=ss(.12,.81,u),rest=ss(.59,.99,u);
    const reach=D(.46-.37*stand,.12+.36*load+.405*drive,.244+.066*load-.054*rest).add(G);
    const target=contact.lerp(reach,release).addScaledVector(U,.15*extend);
    const pole=D(-.68,.14,.73-.35*stand);
    const right=ik(this.wp.R_UpperArm,target,this.len.R[0],this.len.R[1]+.104,pole);
    const fist=v().subVectors(right.end,right.mid).normalize();
    this.arm('R',right.end.addScaledVector(fist,-.104),pole,fist,D(1,.1,-.18));
    // The left arm is swept back and out, almost straight. Elbow and thumb go where they end up when a hanging arm is simply
    // swung there, so shoulder, elbow and wrist never twist against each other.
    const left=this.wp.L_UpperArm.clone().add(D(-.43+.55*follow-.086*rest,
      .20-.13*press-.11*look-.70*follow,-.33+.278*follow));
    const swing=new T.Quaternion().setFromUnitVectors(v(0,-1,0),v().subVectors(left,this.wp.L_UpperArm).normalize());
    this.arm('L',left,F.clone().negate().addScaledVector(R,-.35).applyQuaternion(swing),F,U);
    const fore=v().subVectors(this.wp.L_Hand,this.wp.L_Forearm).normalize();
    this.set('L_Hand',fore,F.clone().addScaledVector(R,-.25*(1-follow)).applyQuaternion(swing.setFromUnitVectors(v(0,-1,0),fore)));

    // Reset from the cached grip every frame before tightening the fingers.
    // The walking clip otherwise opens both hands even during contact.
    this.hands(0);
    if(this.moves && this.fist){
      for(let i=0;i<this.moves.fingers.length;i++){
        const name=this.moves.fingers[i],bone=this.B[name];
        if(!bone||!this.fist[name])continue;
        bone.quaternion.copy(this.fist[name]).slerp(this.moves.ease[i],rest);
      }
      const hd=v().subVectors(this.rp.R_Finger2,this.rp.R_Hand).normalize();
      const axis=v().subVectors(this.rp.R_Finger1,this.rp.R_Finger4).normalize();
      axis.addScaledVector(hd,-hd.dot(axis)).normalize();
      for(let i=1;i<=4;i++)this.curl('R_Finger'+i,axis,18*(1-rest));
      // the thumb lies folded over the fingers, on both hands
      this.curl('R_Finger0',hd,20*(1-rest));this.curl('R_Finger0',axis,40*(1-rest));this.curl('R_Finger01',axis,36*(1-rest));this.curl('R_Finger02',axis,30*(1-rest));
      const h2=v().subVectors(this.rp.L_Finger2,this.rp.L_Hand).normalize(),a2=v().subVectors(this.rp.L_Finger4,this.rp.L_Finger1).normalize();a2.addScaledVector(h2,-h2.dot(a2)).normalize();
      // the left fist is the exact mirror of the right one
      for(let i=1;i<=4;i++)this.curl('L_Finger'+i,a2,18*(1-rest));
      this.curl('L_Finger0',h2,-20*(1-rest));this.curl('L_Finger0',a2,40*(1-rest));this.curl('L_Finger01',a2,36*(1-rest));this.curl('L_Finger02',a2,30*(1-rest));
      this.loose=rest;
    }
  }
  // how much of his armour he wears, 0: only his sleeping clothes, 1: everything (story, the fall out of the dream)
  wear(k) {
    // The same entry point is also called with the wingsuit pack.
    if (k?.isObject3D) { const D = k;  const w = this.wp, up = v().subVectors(w.Neck, w.Pelvis).normalize(), x = v().subVectors(w.R_UpperArm, w.L_UpperArm); x.addScaledVector(up, -x.dot(up)).normalize(); const z = up.clone().negate(), y = v().crossVectors(z, x); D.quaternion.setFromRotationMatrix(m4.makeBasis(x, y, z)); D.position.copy(w.Neck).addScaledVector(up, -.20).addScaledVector(y, .13);  return; }
    this.worn = clamp(k, 0, 1);
    this.gear.dressDream(this, this.worn);
    this.showHead(this.worn>0&&this.worn<.85);
  }
  // asleep in his bed (story.js)
  bed(b, O) { sleep(this, b, O, SU.uT.value); }
  // ---- on foot: walk, run, jump, or stand and breathe. The feet follow the ground they are over ----
  foot(b, O, dt) {
    const M = this.moves, w = b.free, B = this.B, air = w.airK || 0, sp = Math.abs(w.sp), back = w.sp < 0, F = v(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)), R = v(Math.cos(w.yaw), 0, -Math.sin(w.yaw)), U = v(0, 1, 0), G = b.p.clone().sub(O).addScaledVector(U, -.55), go = clamp(sp / 1.4, 0, 1), run = ss(2.4, 6, sp);
    const q = M.pose(sp, w.ph / 6.28318, SU.uT.value, air), face = new T.Quaternion().setFromAxisAngle(U, w.yaw + (w.whirl || 0) + Math.PI), tip = new T.Quaternion().setFromAxisAngle(R, -(w.push * .09 + (back ? -.05 : 0) + .24 * ss(10, 25, sp) * (1 - .6 * air))).premultiply(new T.Quaternion().setFromAxisAngle(F, w.turn * lerp(.03, .15, run) * go));
    // how the ground lies under each foot, compared with the ground under the middle
    const gy = P => clamp(land(P.x + O.x, P.z + O.z, b.p.y) - O.y - G.y, -.45, .45) * (1 - air), hip = M.pos.clone().multiplyScalar(this.build.hip); hip.applyQuaternion(face);
    // head and shoulders turn to what you look at
    { let a = w.fp ? 0 : Math.atan2(Math.sin(w.cy - w.yaw), Math.cos(w.cy - w.yaw)); if (Math.abs(a) > 2.1) a = 0; const e = 1 - Math.exp(-dt * 4.5); this.hx = lerp(this.hx || 0, clamp(a, -1.15, 1.15) * (1 - .45 * run), e); this.hy = lerp(this.hy || 0, w.fp ? 0 : clamp((w.cp + .13) * .8, -.45, .45), e); } const tq = new T.Quaternion();
    const set = drop => { this.wq.Pelvis = face.clone().multiply(q[0]).premultiply(tip); this.wp.Pelvis = v().copy(hip).applyQuaternion(tip).add(G).addScaledVector(U, drop); const P = B.Pelvis; P.position.copy(P.parent.worldToLocal(this.wp.Pelvis.clone())); P.quaternion.copy(P.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(this.wq.Pelvis)); for (let i = 1; i < M.bones.length; i++) { const n = M.bones[i], b = B[n]; if (!b) continue; b.quaternion.copy(q[i]); this.at(n); this.wq[n] = this.wq[b.parent.name].clone().multiply(q[i]); const tw = TURN[n] || 0, tb = TWIST[n]; if (tw || tb) { if (tb && (w.tw || w.tp)) this.wq[n].premultiply(tq.setFromAxisAngle(R, -(w.tp || 0) * tb[1])).premultiply(tq.setFromAxisAngle(U, (w.tw || 0) * tb[0])); this.wq[n].premultiply(tq.setFromAxisAngle(R, this.hy * tw)).premultiply(tq.setFromAxisAngle(U, this.hx * tw)); b.quaternion.copy(tq.copy(this.wq[b.parent.name]).invert().multiply(this.wq[n])); } } };
    set(0); const lo = Math.min(gy(this.wp.L_Foot), gy(this.wp.R_Foot), 0); w.drop = lerp(w.drop || 0, lo * .85, 1 - Math.exp(-dt * 14)); w.drop -= w.low || 0; set(w.drop);
    for (const s of ['L', 'R']) {
      const an = this.wp[s + '_Foot'], up = Math.max(0, an.y - w.drop - G.y - this.build.ankle - .008), g = gy(an), want = v().copy(an).addScaledVector(U, g - w.drop + Math.max(0, -up)), kn = this.wp[s + '_Calf'], foot = this.wq[s + '_Foot'].clone(), toe = this.wq[s + '_Toe0'].clone(), pole = v().subVectors(kn, v().lerpVectors(this.wp[s + '_Thigh'], an, .5)); if (pole.lengthSq() < 1e-5) pole.copy(F); pole.addScaledVector(F, .05);
      // a foot on the ground lies along the slope
      const on = (1 - ss(.02, .14, up)) * (1 - air), d = .12, n = v(land(want.x + O.x - d, want.z + O.z, b.p.y) - land(want.x + O.x + d, want.z + O.z, b.p.y), 2 * d, land(want.x + O.x, want.z + O.z - d, b.p.y) - land(want.x + O.x, want.z + O.z + d, b.p.y)).normalize(), tilt = new T.Quaternion().setFromUnitVectors(U, n), lie = new T.Quaternion().slerp(tilt, on);
      // the ball of a foot that carries weight stays where it was put down while the heel lifts off. In the air again, the foot swings back into the recorded step
      { const L = (this.foots ||= {})[s] ||= { off: v(), at: v(), on: false, x: null }, T0 = this.wp[s + '_Toe0'], X = v().subVectors(T0, an).applyQuaternion(lie).add(want), hi = T0.y - G.y - w.drop, x = v().subVectors(T0, G).dot(F) * (back ? -1 : 1), push = L.x === null ? 0 : (L.x - x) / Math.max(dt, .002), hold = air < .05 && hi < (L.on ? .075 : .045) && (sp < .25 || push > sp * (L.on ? .30 : .42)); L.x = x; X.add(O);
        if (hold && !L.on) { L.at.copy(X).add(L.off); L.on = true; } if (L.on) { L.off.subVectors(L.at, X).setY(0); if (!hold || L.off.length() > .30 + .03 * sp) L.on = false; if (L.off.lengthSq() > 2) L.off.set(0, 0, 0); }          // put into another place: no leg reaches back for the old one
         if (!L.on) L.off.multiplyScalar(Math.exp(-dt * 12)); if (this.pin !== false) want.add(L.off); }
      const r = ik(this.wp[s + '_Thigh'], want, this.len[s][2], this.len[s][3], pole.normalize()); this.set(s + '_Thigh', v().subVectors(r.mid, this.wp[s + '_Thigh']), r.pole); this.wp[s + '_Calf'] = r.mid; this.set(s + '_Calf', v().subVectors(r.end, r.mid), r.pole); this.wp[s + '_Foot'] = r.end;
      const qf = lie.clone().multiply(foot);
      this.wq[s + '_Foot'] = qf; B[s + '_Foot'].quaternion.copy(this.wq[s + '_Calf'].clone().invert().multiply(qf)); if (B[s + '_Toe0']) { this.at(s + '_Toe0'); this.wq[s + '_Toe0'] = new T.Quaternion().slerp(tilt, on).multiply(toe); B[s + '_Toe0'].quaternion.copy(qf.clone().invert().multiply(this.wq[s + '_Toe0'])); }
      this.J['kn' + s] = r.mid; this.J['an' + s] = r.end; this.J['el' + s] = this.wp[s + '_Forearm']; this.J['ha' + s] = this.wp[s + '_Hand'];
    }
    w.drop += w.low || 0; if (w.act) { const S0 = this.gear.sword; if (S0 && this.gear.out) { S0.matrix.copy(this.gear.home); S0.matrixWorldNeedsUpdate = true; } this.gear.out = false; this.blade = null; if (w.act.u < 1) swing(this, w, O, w.act, (x, z) => land(x + O.x, z + O.z, b.p.y) - O.y, SIZE); } else { soar(this, w, b, O, dt); stance(this, w, b, O); }
  }
  // hands hold a grip on a machine and hang loose on foot. gr, gl: the right or left one is closed round a hilt or a bow
  hands(k, gr = 0, gl = 0) { const g0 = this.grips ||= [0, 0]; if (!this.moves || Math.abs(k - (this.loose || 0)) < .002 && Math.abs(gr - g0[0]) < .002 && Math.abs(gl - g0[1]) < .002) return; this.loose = k; g0[0] = gr; g0[1] = gl; this.moves.fingers.forEach((n, i) => { const b = this.B[n]; if (!b) return; this.fist ||= {}; this.fist[n] ||= b.quaternion.clone(); b.quaternion.copy(this.fist[n]).slerp(this.moves.ease[i], k * (1 - (n[0] === 'R' ? gr : gl))); }); }
  // ---- wingsuit: chest down, arms and legs out, cloth stretched between them ----
  wings() {
    const g=new T.BufferGeometry(),ix=[],uv=[],n=this.wn=16;
    this.sail={F:v(),U:v(),R:v(),root:v(),edge:v(),point:v(),empty:new Float32Array(32)};
    for(let panel=0;panel<3;panel++)for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const o=uv.length/2;
      uv.push(i/n,j/n+panel*2);
      if(i<n&&j<n)ix.push(o,o+1,o+n+1,o+1,o+n+2,o+n+1);
    }
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(uv.length*1.5),3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
    this.wing=new T.Mesh(g,patch(new T.MeshLambertMaterial({side:T.DoubleSide}),{
      key:'wing',mask:true,uniforms:LOOK,vhead:'varying vec2 vQ;',
      begin:'vec3 transformed=position; vQ=uv;',fhead:LOOKG+'varying vec2 vQ;',
      color:`
        bool tail=vQ.y>3.;
        float x=vQ.x,y=mod(vQ.y,2.),s=tail?abs(2.*x-1.):x;
        float tip=s+.22*y-.18*y*y;
        float slash=abs(tip-.71+.23*y);
        vec3 fabric=mix(uR1*.64,uR2,smoothstep(.28,.32,tip));
        if(tip>.84||y<.081)fabric=uR1*.74;
        if(slash<.043||abs(y-.084)<.014||abs(s-.94)<.026)fabric=uR3;
        float seam=abs(fract(x*8.+.5)-.5);
        float aa=fwidth(seam);
        fabric*=.63+.37*smoothstep(.014,.074+aa,seam);
        fabric+=vec3(.07,.054,.033)*(1.-smoothstep(.013,.036+aa,abs(seam-.09)))*(1.-smoothstep(.04,.21,aa));
        vec2 crest=(vec2(s,y)-vec2(.50,.41))*vec2(.86,1.28);
        float stamp=abs(length(crest)-.117);
        if(!tail&&stamp<.019&&(crest.y<.0||abs(crest.x)>.047))fabric=mix(uR3,vec3(.93,.54,.12),.52);
        diffuseColor.rgb=fabric*(.76+.24*smoothstep(.0,.25,s));`,
      light:'outgoingLight+=diffuseColor.rgb*(.19+.17*max(0.,dot(normal,normalize(vViewPosition))));'
    }));
    this.wing.frustumCulled=false;this.wing.visible=false;this.hold.add(this.wing);
  }
  // head first like a hero: arms swept back beside the hips, legs together, one knee a little bent. F: towards the head, U: out of the back
  dartArm(sh, F, R, U, k, wrist, elbow, dk, sway) { wrist.lerp(v().copy(sh).addScaledVector(F, -.49).addScaledVector(R, k * (.15 + sway * .5)).addScaledVector(U, .10 + sway * .4), dk); elbow.lerp(v().copy(U).multiplyScalar(.75).addScaledVector(R, k * .8).addScaledVector(F, .1), dk); }
  dartLeg(hip, F, R, U, k, ankle, dk, sway) { ankle.lerp(v().copy(hip).addScaledVector(F, k > 0 ? -.80 : -.895).addScaledVector(R, k * .075).addScaledVector(U, (k > 0 ? .20 : .05) + sway * .5), dk); }
  // flat on the air: belly down, hips lowest, arms out and bent upwards at the elbows, knees apart and heels up. w: how much of it, turn: one arm lower, the other higher
  boxArm(sh, F, R, U, k, wrist, elbow, w, sway, turn) { wrist.lerp(v().copy(sh).addScaledVector(R, k * .40).addScaledVector(F, .20 + sway).addScaledVector(U, .13 + sway * 1.4 + .13 * k * turn), w); elbow.lerp(v().copy(R).multiplyScalar(k * .75).addScaledVector(F, -.62).addScaledVector(U, -.18), w); }
  boxLeg(hip, F, R, U, k, ankle, w, sway, turn) { ankle.lerp(v().copy(hip).addScaledVector(F, -.66).addScaledVector(R, k * (.27 + sway)).addScaledVector(U, .36 + sway * 1.2 - .06 * k * turn), w); }
  fly(b, O) {
    const q=this.me||b.q,S=b.suit,A=this.sail,P=S.pose||A.empty,t=S.t;
    const F=A.F.set(0,0,-1).applyQuaternion(q),U=A.U.set(0,1,0).applyQuaternion(q),R=A.R.set(1,0,0).applyQuaternion(q);
    const open=ss(.19,.53,t),snap=Math.exp(-((t-.49)**2)/.009);
    const pressure=ss(23,114,S.sp),search=(1-pressure)*Math.sin(3.8*t)*.032;
    const turn=P[0],flare=clamp(-P[12],0,1),burn=S.burn||0;
    const tuck=(1-open)*Math.sin(Math.min(1,t/.54)*Math.PI);
    const twist=.25*P[1]+.085*(P[1]-P[5])+.43*tuck;
    const hip=this.hipAt.clone().sub(O).addScaledVector(U,.065*snap-.036*flare);
    const chest=F.clone().addScaledVector(R,.15*P[4]+search)
      .addScaledVector(U,.13+.26*flare-.1*P[12]+.16*snap-.79*tuck).normalize();
    const ref=v().crossVectors(chest,R).normalize().applyAxisAngle(chest,twist);
    const head=F.clone().addScaledVector(R,.54*turn+search).addScaledVector(U,-.09-.36*P[8]).normalize();
    const pelvis=F.clone().addScaledVector(R,-.18*P[5]).addScaledVector(U,-.13-.14*flare+.6*tuck).normalize();
    const fold=ss(0,1,S.dk||0),hk=ss(0,1,S.hk||0),dk=fold*hk,bk=this.me?0:fold*(1-hk); if(bk>0){ const w=.02*Math.sin(t*1.7)+.012*Math.sin(t*4.3); hip.addScaledVector(U,-.05*bk); pelvis.lerp(v().copy(F).addScaledVector(U,.06+w),bk).normalize(); chest.lerp(v().copy(F).addScaledVector(U,.26+w).addScaledVector(R,.10*turn),bk).normalize(); ref.crossVectors(chest,R).normalize(); head.lerp(v().copy(F).addScaledVector(U,.34).addScaledVector(R,.40*turn),bk).normalize(); } if(dk>0){ const bend=.10*Math.sin(t*1.1); pelvis.lerp(v().copy(F).addScaledVector(U,-.03),dk).normalize(); chest.lerp(v().copy(F).addScaledVector(U,.07).addScaledVector(R,.05*bend),dk).normalize(); ref.crossVectors(chest,R).normalize().applyAxisAngle(chest,twist*(1-.8*dk)); head.lerp(v().copy(F).addScaledVector(U,.10).addScaledVector(R,.35*turn),dk).normalize(); }
    this.torso(hip,pelvis,chest,ref,U.clone().addScaledVector(F,.45+.32*P[8]),head);
    A.load=.63+.26*pressure+.27*flare+.5*snap;
    A.flutter=.004+pressure*.013;
    for(let i=0;i<2;i++){
      const s=i?'R':'L',k=i?1:-1,inside=Math.max(0,k*P[2]),outside=Math.max(0,-k*P[2]);
      const dive=ss(.1,1,P[10]),sh=this.wp[s+'_UpperArm'];
      const tremor=(Math.sin(23*t+2*k)+.48*Math.sin(37*t-k))*(.004+.011*pressure);
      const sweep=-.145-.37*dive+.14*flare+.18*burn-.17*inside+.084*outside-.22*tuck;
      const wrist=sh.clone().addScaledVector(F,this.me?.51:sweep)
        .addScaledVector(R,k*(this.me?.22:lerp(.17,.582-.32*dive-.135*inside+.03*outside,open)))
        .addScaledVector(U,.046-.19*k*P[3]+.07*pressure+.082*snap+tremor+k*search);
      const elbow=U.clone().addScaledVector(F,-.55-.52*inside).addScaledVector(R,k*.23); if(!this.me){ const shake=.014*Math.sin(19*t+2.4*k)+.018*Math.sin(3.1*t+k); if(bk>0) this.boxArm(sh,F,R,U,k,wrist,elbow,bk,shake,turn); if(dk>0) this.dartArm(sh,F,R,U,k,wrist,elbow,dk,tremor+turn*k*.05); }
      const hand=v().subVectors(wrist,sh).normalize().addScaledVector(U,-.13+tremor*2);
      this.arm(s,wrist,elbow,hand,F.clone().addScaledVector(U,.31));
      // Let each wrist follow its actual forearm, even in a tucked dive.
      this.set(s+'_Hand',v().subVectors(this.J['ha'+s],this.J['el'+s]).normalize()
        .addScaledVector(U,tremor*3-.065),F.clone().addScaledVector(U,.3));
      const legDive=ss(.10,.99,P[14]);
      const span=lerp(.124,.348+.09*flare-.235*legDive,open);
      const ankle=hip.clone().addScaledVector(F,-.855-.053*legDive+.235*tuck+.065*inside)
        .addScaledVector(R,k*span-.161*P[6]+k*search*.63)
        .addScaledVector(U,.09+.13*k*P[6]+.085*pressure+.32*tuck-.038*flare-tremor); if(bk>0) this.boxLeg(hip,F,R,U,k,ankle,bk,.012*Math.sin(17*t-k)+.02*Math.sin(2.7*t+k),turn); if(dk>0) this.dartLeg(hip,F,R,U,k,ankle,dk,tremor);
      this.leg(s,ankle,U.clone().negate().addScaledVector(R,k*.18),
        F.clone().negate().addScaledVector(R,k*.18-.27*P[7]).addScaledVector(U,.21+.11*P[15]-tremor*2),
        U.clone().negate().addScaledVector(R,.35*P[7]));
    }
  }
  cloth(q, a, c) {
    const A=this.sail,n=this.wn,geo=this.wing.geometry,P=geo.attributes.position;
    const U=A.U.set(0,1,0).applyQuaternion(q),R=A.R.set(1,0,0).applyQuaternion(q);
    const hip=this.wp.Pelvis,t=SU.uT.value,load=A.load||.7,flutter=A.flutter||.01;
    // Stow the cape before the shoulder fabric unfolds.
    if(this.cape)this.cape.k=0;
    let idx=0;
    for(let panel=0;panel<3;panel++){
      const tail=panel===2,s=panel?'R':'L',k=panel?1:-1;
      const shoulder=this.wp[s+'_UpperArm'],el=this.J['el'+s],hand=this.J['ha'+s];
      const knee=this.J['kn'+s],ankle=this.J['an'+s];
      for(let j=0;j<=n;j++){
        const y=j/n,z=y*c;
        for(let i=0;i<=n;i++){
          const x=i/n,r=x*a,p=A.point,edge=A.edge;
          if(tail){
            const left=z<.5?A.root.lerpVectors(this.wp.L_Thigh,this.J.knL,z*2):A.root.lerpVectors(this.J.knL,this.J.anL,z*2-1);
            if(z<.5)edge.lerpVectors(this.wp.R_Thigh,this.J.knR,z*2);
            else edge.lerpVectors(this.J.knR,this.J.anR,z*2-1);
            p.lerpVectors(left,edge,x);
          }else{
            if(r<.5)p.lerpVectors(shoulder,el,2*r);
            else p.lerpVectors(el,hand,2*r-1);
            edge.copy(hip).addScaledVector(R,k*.097);
            if(r<.6)edge.lerp(knee,r/.6);
            else edge.lerpVectors(knee,ankle,(r-.6)*1.92);
            p.lerp(edge,y*(.35+.65*a));
            p.addScaledVector(R,k*Math.sin(y*Math.PI)*r*.147*a);
          }
          const filled=tail?c:a,arc=Math.sin(Math.PI*x),cell=Math.sin(Math.PI*8*x);
          const puff=arc*Math.sin(Math.PI*y)*.103+.022*cell*cell*Math.sin(Math.PI*y);
          const lip=.037*arc*Math.sin(Math.PI*Math.min(1,y*5));
          const edgeWave=(tail?arc*y:r*Math.sin(Math.PI*y))*Math.sin(t*21-11*y+6*x+panel);
          p.addScaledVector(U,filled*(load*(puff+lip)+edgeWave*(flutter+.081*(1-filled))));
          P.setXYZ(idx++,p.x,p.y,p.z);
        }
      }
    }
    P.needsUpdate=true;geo.computeVertexNormals();
  }
  // ---- loose body: 15 points, fixed bone lengths, hits the hill ----
  startRag(b, O) {
    const w = (n) => this.wp[n].clone().add(O), P = {}; const add = (k, p, m, r) => P[k] = { p: p.clone(), o: p.clone(), m, r };
    add('pel', w('Pelvis'), 1.6, .13); add('che', w('Neck'), 1.5, .13); add('head', w('Head').addScaledVector(v(0, 1, 0).applyQuaternion(this.wq.Head.clone().multiply(this.S.Head.clone().invert())), .12), .8, .12);
    for (const s of ['L', 'R']) { add('sh' + s, w(s + '_UpperArm'), .9, .09); add('el' + s, this.J['el' + s].clone().add(O), .5, .06); add('ha' + s, this.J['ha' + s].clone().add(O), .35, .06); add('hp' + s, w(s + '_Thigh'), 1.3, .11); add('kn' + s, this.J['kn' + s].clone().add(O), .8, .08); add('an' + s, this.J['an' + s].clone().add(O), .5, .08); }
    const C = [], c = (a, d, k = 1) => C.push([P[a], P[d], P[a].p.distanceTo(P[d].p), k]), core = ['pel', 'che', 'shL', 'shR', 'hpL', 'hpR']; core.forEach((a, i) => core.slice(i + 1).forEach(d => c(a, d))); c('head', 'che'); c('head', 'shL', .35); c('head', 'shR', .35);
    for (const s of ['L', 'R']) { c('sh' + s, 'el' + s); c('el' + s, 'ha' + s); c('hp' + s, 'kn' + s); c('kn' + s, 'an' + s); } const min = []; for (const s of ['L', 'R']) { min.push([P['sh' + s], P['ha' + s], .22]); min.push([P['hp' + s], P['an' + s], .34]); min.push([P['el' + s], P.pel, .16]); } min.push([P.knL, P.knR, .16], [P.anL, P.anR, .14], [P.head, P.pel, .45], [P.knL, P.che, .28], [P.knR, P.che, .28]);
    const h = 1 / 120, vv = b.hip.v.clone().lerp(b.chest.v, .5); for (const k in P) { const s = (k[0] === 's' || k === 'che' || k === 'head' || k[0] === 'e' || k.startsWith('ha')) ? b.chest.v : b.hip.v, tw = v((Math.random() - .5), (Math.random() - .3), (Math.random() - .5)).multiplyScalar(vv.length() * .09); P[k].o.copy(P[k].p).addScaledVector(s, -h).addScaledVector(tw, -h); }
    this.rag = { P, C, min, t: 0, h };
  }
  ragdoll(b, O, dt) {
    if (!this.rag) { if (!this.wp.Head || !this.J.elL) return; this.startRag(b, this.O0 || O); } const R = this.rag, n = v(), d = v(); R.t += Math.min(dt, .05);
    while (R.t >= R.h) { R.t -= R.h; for (const k in R.P) { const a = R.P[k]; d.subVectors(a.p, a.o).multiplyScalar(.9992); a.o.copy(a.p); a.p.add(d); a.p.y -= 15 * R.h * R.h; }
      for (let i = 0; i < 7; i++) { for (const [a, c, L, k] of R.C) { d.subVectors(c.p, a.p); const l = d.length() || 1e-5, f = (l - L) / l * k / (a.m + c.m); a.p.addScaledVector(d, f * c.m); c.p.addScaledVector(d, -f * a.m); } for (const [a, c, L] of R.min) { d.subVectors(c.p, a.p); const l = d.length() || 1e-5; if (l < L) { const f = (l - L) / l * .5; a.p.addScaledVector(d, f); c.p.addScaledVector(d, -f); } }
        for (const k in R.P) { const a = R.P[k], y = land(a.p.x, a.p.z, a.p.y + .6) + a.r - a.p.y; if (y > 0) { normal(a.p.x, a.p.z, .3, n); a.p.addScaledVector(n, y * n.y); if (y > .6) a.o.addScaledVector(n, y * n.y);   /* deep inside the hill: lift it out, never shoot it out */ if (!i) { d.subVectors(a.p, a.o); const vn = d.dot(n); a.o.addScaledVector(n, vn * (vn < 0 ? 1.18 : 0)).add(d.addScaledVector(n, -vn).multiplyScalar(.055)); } } } } }
    const p = k => R.P[k].p.clone().sub(O), hip = p('hpL').add(p('hpR')).multiplyScalar(.5), T_ = v().subVectors(p('che'), hip).normalize(), rt = v().subVectors(p('shR'), p('shL')).normalize(), rh = v().subVectors(p('hpR'), p('hpL')).normalize(), ref = v().crossVectors(T_, rt).normalize(), hu = v().subVectors(p('head'), p('che')).normalize(); this.torso(hip, T_, T_, ref, hu, ref); this.ragHip = R.P.pel.p; this.ragV = v().subVectors(R.P.pel.p, R.P.pel.o).multiplyScalar(120);
    for (const s of ['L', 'R']) { const sh = p('sh' + s), el = p('el' + s), ha = p('ha' + s), hp = p('hp' + s), kn = p('kn' + s), an = p('an' + s); const ep = v().subVectors(el, sh.clone().add(ha).multiplyScalar(.5)).addScaledVector(ref, -.05), kp = v().subVectors(kn, hp.clone().add(an).multiplyScalar(.5)).addScaledVector(ref, .08); const fa = v().subVectors(ha, el).normalize(), sn = v().subVectors(an, kn).normalize();
      this.arm(s, ha, ep, fa, rt.clone().multiplyScalar(s === 'L' ? 1 : -1).addScaledVector(ref, .5)); this.leg(s, an, kp, v().crossVectors(sn, rh).negate().addScaledVector(sn, .5), sn.clone().negate()); }
  }
}
