// The coast of the green world: a long beach on the right of the hill you land on, and behind it a sea without an end.
// Pure functions of position, no three.js. The drawing uses the same formula (SHORE below), so the water lies where you see it.
// coast.x/z: a point of the waterline, nx/nz: the way out to sea, w: how far inland the land already bends down to it.
export const coast = { on: false, x: 0, z: 0, nx: 1, nz: 0, w: 850 };
// lev: out on the water the endless slope is taken out of the picture, so that the sea lies level in every direction. k: how far, z: seen from where
export const lev = { k: 0, g: 0, z: 0, m: 0, a: 0 };          // g: slope taken out, a: the same as an angle for a vehicle, m: 1 on a vehicle
const G = .19, sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
// yaw: the way you look when you arrive. The coast runs along with it and leans a little into the picture
export function setCoast(x, z, yaw, D = 1000, a = .12) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw), c = Math.cos(a), s = Math.sin(a), nx = rx * c + fx * s, nz = rz * c + fz * s;
  Object.assign(coast, { on: true, nx, nz, x: x + nx * D, z: z + nz * D, w: D - 4 });
  const w0 = bays(alongShore(x, z)); coast.x += nx * w0; coast.z += nz * w0;           // the bays never come nearer to where you land than that
}
export const noCoast = () => { coast.on = false; };
const bays = u => 70 * Math.sin(u * .00164 + .8) + 38 * Math.sin(u * .00429 + 2.1) + 11 * Math.sin(u * .01408 + .5);
// which way the waterline runs there, as an angle against the straight line
export const shoreTurn = u => Math.atan(.1148 * Math.cos(u * .00164 + .8) + .16302 * Math.cos(u * .00429 + 2.1) + .15488 * Math.cos(u * .01408 + .5));
export const alongShore = (x, z) => (z - coast.z) * coast.nx - (x - coast.x) * coast.nz;
// how far out at sea (+) or inland (-) a place is, in metres
export const shoreS = (x, z) => coast.on ? (x - coast.x) * coast.nx + (z - coast.z) * coast.nz + bays(alongShore(x, z)) : -1e9;
// the place at s metres out, u metres along
export function shorePoint(u, s) { const q = s - bays(u); return { x: coast.x + coast.nx * q - coast.nz * u, z: coast.z + coast.nz * q + coast.nx * u }; }
export const shoreP = s => { const q = (-s - 122) / 17; return 6.4 * sm(-6, 118, -s) + 2.4 * Math.exp(-q * q); };       // the beach: from the water up to a low dune
// the way down to it: the hill bends over close beside you and runs out flat into the beach, so nothing stands before the view
export const shoreM = s => { let t = (s + coast.w) / (coast.w - 140); if (t <= 0) return 0; if (t >= 1) return 1; t = 1 - (Math.sqrt(t * t + .000144) - .012) / .988072; return 1 - t * Math.sqrt(t); };
// how level the world is drawn: on the hill not at all, on the beach and at sea fully
export const levelAt = s => sm(-960, -280, s);
export const shoreWet = s => sm(-16, 44, s), shoreSand = s => sm(-168, -128, s);
export const OPEN = 60;            // from here on there is only water
// ---- floating ramps: a long way up, a short way down, soft sides, so that from no direction you hit a wall ----
export const CELL = 460, RAMPS = [240, 3700]; const rnd = (i, j, k) => { const x = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); }; export { rnd as shoreRnd };
const nearIsle = (u, s) => { for (const k of [-1, 0, 1]) { const I = isleIn(Math.floor(u / 1900) + k); if (I && Math.hypot(I.u - u, I.s - s) < I.R + 190) return true; } return false; };
const floats = new Map();
export function floatIn(i, j) {          // the ramp of one cell, if it has one. u along the shore, s out to sea, a: which way it throws you
  const key = i * 4001 + j; let r = floats.get(key); if (r !== undefined) return r; r = null; const s = (j + .5) * CELL + 120 * (rnd(i, j, 2) - .5);
  if (s > RAMPS[0] && s < RAMPS[1] && rnd(i, j, 1) < .62 && !nearIsle((i + .5) * CELL, s)) { const H = 8 + 9 * rnd(i, j, 3), a = Math.floor(rnd(i, j, 5) * 4) * Math.PI / 2 + .5 * (rnd(i, j, 6) - .5); r = { i, j, u: (i + .5) * CELL + 150 * (rnd(i, j, 4) - .5), s, a, c: Math.cos(a), n: Math.sin(a), H, L: H * 3.3, W: 9, key }; }
  if (floats.size > 900) floats.clear(); floats.set(key, r); return r;
}
export const floatShape = (v, w, H, L, W) => {      // v: along it, 0 at the lip; w: across
  const p = v > 0 ? 1 - v / (H * 1.5) : v > -L ? (t => t < .8 ? t * t * .625 / .6 : (t - .4) / .6)(1 + v / L) : 0; if (p <= 0) return 0; const side = 1 - sm(W, W + 5, Math.abs(w)); return H * p * side;
};
// ---- small islands ----
export const ISLE = r => r >= 1 ? 0 : 1 - sm(.18, 1, r); ISLE.every = 1900;          // height at r (0 middle, 1 edge), and one for each stretch of coast
export const isleIn = i => rnd(i, 9, 91) < .8 ? { i, u: (i + .25 + .5 * rnd(i, 1, 91)) * ISLE.every, s: 900 + 1300 * rnd(i, 2, 91), R: 62 + 40 * rnd(i, 3, 91), H: 9 + 5 * rnd(i, 4, 91) } : null;
export function isleAt(x, z, s) { if (s < 780 || s > 2320) return 0; const u = alongShore(x, z), i = Math.floor(u / ISLE.every); const I = isleIn(i); if (!I) return 0; const c = shorePoint(I.u, I.s), d = Math.hypot(x - c.x, z - c.z); return d < I.R ? I.H * ISLE(d / I.R) : 0; }
// ---- piers: a deck on posts straight out from the beach, a wide part, a platform for the big wheel, and a ramp at the end ----
export const PIER = { every: 2400, from: -620, half: 6, wide: 13, h: 5.9, s0: -98, w0: 42, w1: 122, up: 182, s1: 246, rise: 15, wheel: { d0: 6, d1: 46, s0: 134, s1: 160 } };
export const pierDeck = s => PIER.h + (s > PIER.up ? PIER.rise * ((s - PIER.up) / (PIER.s1 - PIER.up)) ** 1.8 : 0);
const pq = { d: 0, s: 0 };
function onPier(x, z) { if (!coast.on) return false; const s = shoreS(x, z); if (s < PIER.s0 - 30 || s > PIER.s1 + 30) return false; const u = alongShore(x, z), c = PIER.from + Math.round((u - PIER.from) / PIER.every) * PIER.every, d = u - c, q = s - bays(u) + bays(c), a = Math.abs(d), W = PIER.wheel; pq.d = d; pq.s = q; return q > PIER.s0 && q < PIER.s1 && (a < PIER.half || a < PIER.wide && q > PIER.w0 && q < PIER.w1) || d > W.d0 - 1 && d < W.d1 && q > W.s0 && q < W.s1; }
// the deck under (or just above) y, or nothing
export function pierTop(x, z, y) { if (!onPier(x, z)) return -1e9; const t = G * z + pierDeck(pq.s); return y > t - 2.4 ? t : -1e9; }
export const pierUp = (x, z) => onPier(x, z) && pq.s > PIER.up + 2 && Math.abs(pq.d) < PIER.half;          // on the ramp at the end
export function pierSlope(x, z, out) { onPier(x, z); const k = pq.s > PIER.up ? PIER.rise * 1.8 / (PIER.s1 - PIER.up) * ((pq.s - PIER.up) / (PIER.s1 - PIER.up)) ** .8 : 0; return out.set(-coast.nx * k, 1, -coast.nz * k - G).normalize(); }
export function afloat(x, z, s) {
  const I = isleAt(x, z, s); if (I > 0) return I; if (s < RAMPS[0] - 80 || s > RAMPS[1] + 80) return 0; const u = alongShore(x, z), i = Math.floor(u / CELL), j = Math.floor(s / CELL); let h = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const r = floatIn(a, b); if (!r) continue; const du = u - r.u, ds = s - r.s; if (Math.abs(du) > 70 || Math.abs(ds) > 70) continue; const k = floatShape(du * r.c + ds * r.n, -du * r.n + ds * r.c, r.H, r.L, r.W); if (k > h) h = k; } return h;
}
export { G as SLOPE, sm };

export const SHORE = /* glsl */`
/* the coast of the green world (js/shore.js has the same). uCo: a point of the waterline and the way out to sea. uCo2: is there one, how far inland it reaches */
uniform vec4 uCo,uLev,uKr; uniform vec2 uCo2;
#ifdef HILL
#define uCo2 vec2(0.,850.)
#endif
 uniform vec3 uLevP;      /* uLev: how level the world is drawn, the slope that is taken out, and for vehicles: the sine they are turned by, the slope they are kept from */
float coBays(float u){ return 70.*sin(u*.00164+.8)+38.*sin(u*.00429+2.1)+11.*sin(u*.01408+.5); }
float coTurn(float u){ return .1148*cos(u*.00164+.8)+.16302*cos(u*.00429+2.1)+.15488*cos(u*.01408+.5); }
float coS(vec2 w){ if(uCo2.x<.5) return -1e5; vec2 p=w-uCo.xy; return dot(p,uCo.zw)+coBays(dot(p,vec2(-uCo.w,uCo.z))); }
float coP(float s){ float q=(-s-122.)/17.; return 6.4*smoothstep(-6.,118.,-s)+2.4*exp(-q*q); }
float coM(float s){ float t=clamp((s+uCo2.y)/(uCo2.y-140.),0.,1.); t=max(0.,1.-(sqrt(t*t+.000144)-.012)/.988072); return 1.-t*sqrt(t); }
float coWet(float s){ return smoothstep(-16.,44.,s); }
float coSand(float s){ return smoothstep(-168.,-128.,s); }
`;
