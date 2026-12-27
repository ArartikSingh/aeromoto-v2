// Pixel art: the whole game as a small painted picture. The scene is drawn small and shown in big square pixels, in the
// very colours it always has. Only the light is laid down in broad, soft-edged steps, so faces read as flat patches and
// nothing flickers from one picture to the next.
import * as T from '../vendor/three.module.min.js';
import { U, LITE } from './shared.js';
export class Pixel {
  constructor() {
    this.on = false; const v = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
    this.m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: v, uniforms: { tC: { value: null }, uP: { value: new T.Vector2() } }, fragmentShader: `varying vec2 v; uniform sampler2D tC; uniform vec2 uP; void main(){
      vec3 x=(texture2D(tC,v+uP*vec2(-1.,-1.))+texture2D(tC,v+uP*vec2(1.,-1.))+texture2D(tC,v+uP*vec2(-1.,1.))+texture2D(tC,v+uP*vec2(1.,1.))).rgb*.25;
      float l=dot(x,vec3(.3,.59,.11)),s=l*13.,f=floor(s),q=(f+smoothstep(.22,.78,s-f))/13.; x*=mix(1.,q/max(l,.02),.85*smoothstep(.02,.10,l));
      gl_FragColor=vec4(x,1.); }` });
  }
  // the size of the small picture for this window: about 208 pixels along the short side, every one the same whole size
  fit(W, H, dpr) { const cell = Math.max(1, Math.round(Math.min(W, H) * dpr / (LITE ? 190 : 208))); return { cell, w: Math.ceil(W * dpr / cell), h: Math.ceil(H * dpr / cell), css: cell / dpr, k: LITE ? 2 : 3 }; }
  set(on) { this.on = on; U.uPix.value = on ? 1 : 0; }
}
