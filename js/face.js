// His head: a real anime head with a face that blinks, frowns, grins, shouts and talks, and black hair that moves in the wind.
// Made in Blender from a free model (CC0, see CREDITS.md): tools/head/. One mesh, one picture, one draw call.
import * as T from '../vendor/three.module.min.js';
import { patch } from './shared.js';

let DATA = null, MAP = null;
export const give = (json, map) => { DATA = json; MAP = map; map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = 8; map.needsUpdate = true; };
const raw = (s, K) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i); return new K(u.buffer); };
export const MOODS = ['blink', 'alert', 'mad', 'joy', 'talk'];

export function faceHead(r) {
  if (!DATA) return null; const D = DATA, g = new T.BufferGeometry(), f3 = (s, n) => { const q = raw(s, Int16Array), a = new Float32Array(n * 3); for (let i = 0; i < q.length; i++) a[i] = q[i] / 1000; return a; };
  const nor = raw(D.nor, Int8Array), kind = raw(D.kind, Uint8Array), sway = raw(D.sway, Uint8Array), k2 = new Float32Array(D.n * 2); for (let i = 0; i < D.n; i++) { k2[2 * i] = kind[i]; k2[2 * i + 1] = sway[i] / 255; }
  g.setAttribute('position', new T.BufferAttribute(f3(D.pos, D.n), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(nor, x => x / 127), 3)); g.setAttribute('uv', new T.BufferAttribute(raw(D.uv, Uint16Array), 2, true)); g.setAttribute('aKind', new T.BufferAttribute(k2, 2)); g.setIndex(new T.BufferAttribute(raw(D.idx, Uint16Array), 1));
  g.morphTargetsRelative = true; g.morphAttributes.position = MOODS.map(k => new T.BufferAttribute(f3(D.morph[k], D.n), 3));
  const u = { uWind: { value: new T.Vector3() }, uGust: { value: 0 }, uChest: { value: new T.Matrix4() } }, state = { wind: u.uWind.value, chest: u.uChest.value, rest: new T.Matrix4() }, mat = patch(new T.MeshLambertMaterial({ map: MAP, side: T.DoubleSide, alphaTest: .5 }), {
    key: 'face2', mask: true, uniforms: u,
    vhead: 'attribute vec2 aKind; varying float vKind; uniform vec3 uWind; uniform float uGust; uniform mat4 uChest;',
    // the tips give way to the wind, the roots stay where they are
    normal: 'vec3 objectNormal=aKind.x<.5?normalize(mix(normal,mat3(uChest)*normal,aKind.y)):normal;',
    begin: `vec3 transformed=position; vKind=aKind.x;
      if(aKind.x<.5) transformed=mix(transformed,(uChest*vec4(position,1.)).xyz,aKind.y);
      else if(aKind.y>0.){ float s=aKind.y*aKind.y,ph=position.x*.35+position.y*.22+position.z*.31; float w=length(uWind); vec3 d=uWind*(1.+.34*sin(uT*(9.+w*1.6)+ph)+.2*sin(uT*(17.+w)+ph*2.3)); d+=vec3(.30*sin(uT*1.9+ph),0.,.22*sin(uT*1.4+ph)); float n0=max(0.,-dot(d,normalize(normal))); transformed+=s*(d+normalize(normal)*n0*.8); }`,
    fhead: 'varying float vKind;',
    light: `vec3 nf=inverseTransformDirection(normal,viewMatrix),sightF=normalize(vViewPosition);
      float hairK=step(.5,vKind)*step(vKind,1.5),flatK=step(1.5,vKind),nlF=dot(nf,uSun),nvF=abs(dot(normal,sightF));
      float litF=mix(smoothstep(-.01,.07,nlF),1.,flatK*.62);
      vec3 shadeF=mix(vec3(.60,.42,.47),vec3(.50,.49,.56),hairK);
      vec3 dayF=(.66+.20*min(uAmb,vec3(1.4))+.17*min(uSunC,vec3(1.5)))*(1.-.32*uNight);
      vec3 cF=diffuseColor.rgb*mix(shadeF,vec3(1.),litF)*dayF+.03*min(outgoingLight,vec3(2.));
      vec3 upF=inverseTransformDirection(reflect(-sightF,normal),viewMatrix); cF+=hairK*vec3(.040,.040,.046)*smoothstep(.62,.80,upF.y)*(1.-smoothstep(.86,.95,upF.y))*dayF;
      cF+=(1.-flatK)*(1.-smoothstep(.16,.26,nvF))*(1.-smoothstep(.05,.13,nlF))*mix(vec3(.30,.075,.035),vec3(.035,.032,.045),hairK);
      float farF=1.-smoothstep(4.,16.,length(vViewPosition)),penF=clamp(fwidth(nvF)*.9,.03,.22);
      outgoingLight=mix(cF,vec3(.012,.006,.016),(1.-flatK)*(1.-smoothstep(.03,.05+penF,nvF))*farF*.92);`
  });
  const m = new T.Mesh(g, mat); m.name = 'Dawn'; m.morphTargetInfluences = MOODS.map(() => 0); m.quaternion.copy(r.rq.Head).invert(); m.frustumCulled = false; m.castShadow = true;
  // each mood is a number from 0 to 1, written the way the painted head had them: head.userData.expression.blink.value = 1
  MOODS.forEach((k, i) => state[k] = { get value() { return m.morphTargetInfluences[i]; }, set value(x) { m.morphTargetInfluences[i] = x; } }); m.userData.expression = state; r.B.Head.add(m);
  // where the head sits above the chest when he stands straight; the lower neck keeps to the chest
  const cm = new T.Vector3(.01, .01, .01); state.rest.compose(r.rp.Spine2, r.rq.Spine2, cm).invert().multiply(new T.Matrix4().compose(r.rp.Head, new T.Quaternion(), cm)); return m;
}
