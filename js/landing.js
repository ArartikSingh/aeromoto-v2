// The landing on the top of the hill. Both ways into the game share it: the story ends its dream with it (opening.js), Endless begins with it (entry.js).
// The camera leaves him in the last second of the fall, is down before him, he comes out of the sky into its picture, kneels, rises against the sun, and his bike comes out of thin air.
import * as T from '../vendor/three.module.min.js';
import { sit } from './mounting.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, S = Math.sin, ease = x => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); };
export const REST = 3.4, TOP = 92;           // how long until he stands. How far up he lands
let stage = null;
export class Landing {
  // A: the game's own hooks (main.js), Te: the land (terrain.js)
  constructor(A, Te) { this.A = A; this.Te = Te; this.on = false; this.bits = 0; this.song = ''; this.mark = 0; this.from = null; }
  // the white or black in front of the picture and the button. There is one of each, whoever runs asks for it
  stage() {
    if (!stage) { const st = document.createElement('style'), e = document.createElement('div'), b = document.createElement('button'); st.textContent = `#filmveil{position:fixed;inset:0;z-index:55;pointer-events:none;opacity:0}#filmskip{position:fixed;right:max(20px,env(safe-area-inset-right));top:max(16px,env(safe-area-inset-top));z-index:59;min-height:44px;padding:0 18px;background:rgba(18,6,31,.72);color:#fff;border:0;font:600 16px/1 system-ui;cursor:pointer}#filmskip:focus-visible{outline:3px solid #ffe600;outline-offset:2px}.film #hud,.film #menu,.film .tb,.film #pad{opacity:0!important;pointer-events:none!important}`; e.id = 'filmveil'; b.id = 'filmskip'; b.type = 'button'; b.textContent = 'Skip'; b.hidden = true; b.addEventListener('click', () => this.A.film?.skip()); document.body.append(st, e, b); stage = { e, b }; }
    this.veil = stage.e; this.btn = stage.b;
  }
  shade(col, a) { this.veil.style.background = col; this.veil.style.opacity = a.toFixed(3); }
  // the very top of the hill: grass, the whole world below and the sun straight ahead
  top() { return [this.Te.summitX(TOP) - 13, TOP]; }
  // Behind the picture of the bedroom his bike stands on the hill for a moment, he on it: that is how it will wait for him, and how he will get on
  ready(dt) { const A = this.A, B = A.bike, R = A.rider(); if ((this.mark += dt) < .45 || !B.grounded && this.mark < 2) return; const P = this.bike = { p: R.base(B), at: B.p.clone(), q: B.q.clone(), yaw: this.k0[2], t: 0, on: false, v: null, seat: null, born: true }; P.seat = sit(R, P); const x = this.at[0] + this.k0[0], z = this.at[1] + this.k0[1], d = v(x - P.at.x, this.Te.height(x, z) - this.Te.height(P.at.x, P.at.z), z - P.at.z); P.p.add(d); P.at.add(d); this.float(); }          // it has rolled a little: back to its place. float(): and now he may fall
  float() { const A = this.A, B = A.bike; this.body = B.free = { kind: 'bed', mode: 'story', t: 0, wild: 0, x: 0, y: 0, vx: 0, vy: 0, bank: 0, dk: 0, box: 0, grip: 1, look: v(0, 0, -1), move: (dt, b) => { b.p.copy(this.P); b.vel.set(0, 0, 0); for (const o of [b.hip, b.chest]) { o.p.copy(this.P); o.v.set(0, 0, 0); } b.q.identity(); } };
  }
  rel(p) { return p.clone().sub(this.A.ground().org); }
  // no tree between him, his bike and the sun
  weed() { const A = this.A, G = A.ground(), [x, z] = this.at; for (const q of [...G.near]) if (!q.house && Math.abs(q.x - x + .3 * (q.z - z) * (q.z < z ? -1 : 0)) < 9 + .10 * Math.max(0, z - q.z) && q.z < z + 7 && q.z > z - 64) G.smash(q); }
  bring() { const A = this.A, h = A.trip.h, P = this.bike, F = A.fx(); this.come = true; P.t = 0; P.born = true; A.trip.park = P; A.trip.wait = true; A.rider().keep = 1; const p = P.at.clone(); A.snd.play('magic', .7, .9); A.snd.play('chime', .5, .8); h.ring?.(p.clone().setY(p.y - .35), v(0, 1, 0), 6, .7, 1); for (let i = 0; i < 12; i++) F.add(6, p.clone().add(v(S(i * 2.4) * .9, .1 * (i % 6), Math.cos(i * 2.4) * .9)), v(0, 2.2, 0), .10, 1.1, 1, 2); }
  // the last second of the fall: the camera leaves him, is down before him, and he comes out of the sky into its picture
  meet() {
    const A = this.A, B = A.bike, [x, z] = this.at, y = this.Te.height(x, z) + .55, t = (B.p.y - y) / Math.max(20, -B.vel.y), W = 1.5; if (!B.suit || t > W) { this.from = null; return; } if (!this.from) this.from = { o: A.cam().position.clone().add(A.ground().org).sub(B.p), f: A.cam().fov, q: A.cam().quaternion.clone() };
    const q = 1 - cl(t / W), k = ease(q * 1.12), S0 = this.frame(0, v(x, y, z)), tilt = ss(.55, 1, q), eye = B.p.clone().add(this.from.o).lerp(S0.eye, k), out = 17 * S(Math.PI * cl(q * 1.12)) ** 2; eye.x += S(.92) * out; eye.z += Math.cos(.92) * out;      // round him in a wide bow: never straight over or under him, there the picture would flip
    eye.y = Math.max(eye.y, this.Te.height(eye.x, eye.z) + .3); const at = B.p.clone().lerp(S0.at, tilt); A.spy = { at, off: [eye.x - at.x, eye.y - at.y, eye.z - at.z], fov: mix(this.from.f, S0.fov, ss(0, 1, q)), roll: 0, turn: this.from.q, k: ss(0, .36, q) };
  }
  // the camera of the landing: low behind him, against the sun. While he kneels the sun stands over his shoulder, he rises in front of it, and it comes out again on his other side. t: seconds since he hit the ground
  shot(t) { const { eye, at, fov } = this.frame(t, this.A.bike.p); this.A.spy = { at, off: [eye.x - at.x, eye.y - at.y, eye.z - at.z], fov, roll: 0 }; }
  frame(t, p) {
    const tall = innerWidth < innerHeight, a = ease((t - .15) / 3.6), b = ease((t - REST - .1) / 2.5), g = p.y - .55, th = mix(mix(.92, .20, a), -.10, b), d = mix(mix(tall ? 3.3 : 2.7, 3.2, a), 3.9, b), y = mix(mix(.60, .78, a), 2.45, b), eye = v(p.x + S(th) * d + .45 * b, g + y, p.z + Math.cos(th) * d); eye.y = Math.max(eye.y, this.Te.height(eye.x, eye.z) + .3);
    const at = v(p.x + mix(mix(-.25, .10, a), .45, b), g + mix(mix(1.05, 1.55, a), .95, b), p.z - mix(mix(.4, 1.2, a), 4.5, b)); return { eye, at, fov: mix(tall ? 66 : 50, tall ? 84 : 64, b) };
  }
}
