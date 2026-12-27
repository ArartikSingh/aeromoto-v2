// The line of the road in space, for things that follow it: roadPath(d) is how far the middle of the road has moved
// sideways (x) and up (y) from where the rider is now, d metres along z. Negative d is ahead.
import * as T from '../vendor/three.module.min.js';
export const pathU = { uPX: { value: new T.Vector4() }, uPY: { value: new T.Vector4() }, uPB: { value: new T.Vector2() } };
export const PATH = `uniform vec4 uPX,uPY; uniform vec2 uPB; vec2 roadPath(float d){ vec2 a=uPX.xy+vec2(.00242,.00524)*d,b=uPY.xy+vec2(.0061,.0148)*d; return vec2(dot(uPX.zw,sin(a)),.085*d+dot(uPY.zw,sin(b)))-uPB; }`;
export function setPath(z) { const m = x => x % 6.283185307, X = pathU.uPX.value.set(m(z * .00242), m(z * .00524 + 1.3), 180, 30), Y = pathU.uPY.value.set(m(z * .0061 + .4), m(z * .0148 + 2.1), 13, 5); pathU.uPB.value.set(X.z * Math.sin(X.x) + X.w * Math.sin(X.y), Y.z * Math.sin(Y.x) + Y.w * Math.sin(Y.y)); }
