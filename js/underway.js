// The line through the underworld: where you land under the crater, the long valley beside the lava, the rivers you have to
// jump and the throat of the volcano that throws you out again. x right, y up, z towards you; the ride goes to -z.
export const STEP = 8, W = 26;                       // metres between two points, half the width of the ground you can ride on
export const N = 556, LAND = 26, THROAT = 502;       // points: the landing slope ends, the throat begins
// lava rivers across the way: first and last point of the gap. The ground in front of each rises into a ramp of rock
export const RIVERS = [[92, 97], [148, 155], [206, 214], [262, 272], [312, 322], [366, 377], [418, 429], [474, 486]];
// ramps of rock you can take or leave: point of the lip, middle (metres from the centre, + is right), half width, length in points, height
export const ROCKS = [[52, -9, 7, 6, 6], [70, 11, 7, 6, 7], [122, -12, 8, 7, 9], [134, 10, 7, 6, 7], [178, 0, 9, 8, 11], [190, -15, 7, 6, 7], [236, 13, 8, 7, 10], [248, -10, 8, 7, 9], [292, 0, 10, 8, 12], [338, -13, 8, 7, 9], [348, 12, 8, 7, 10], [396, 0, 10, 8, 12], [404, -17, 6, 6, 7], [446, 14, 8, 7, 10], [456, -8, 9, 8, 12]];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export function line() {
  const P = new Float32Array(3 * N); let x = 0, y = 0, z = 0;
  for (let i = 0; i < N; i++) {
    P[3 * i] = x; P[3 * i + 1] = y; P[3 * i + 2] = z;
    const k = ss(20, 60, i) * (1 - ss(THROAT - 34, THROAT - 4, i)), a = k * (.42 * Math.sin((i - 20) * .043) + .20 * Math.sin((i - 20) * .101));
    let g = -1.5 * (1 - ss(0, LAND, i)) - .085; g += 1.35 * ss(THROAT, THROAT + 34, i);
    for (const [r] of RIVERS) g += .52 * ss(r - 9, r - 1, i) * (i < r ? 1 : 0); for (const [r, e] of RIVERS) if (i >= r && i < e + 6) g -= .52 * 5.0 / (e + 6 - r);
    x += Math.sin(a) * STEP; z -= Math.cos(a) * STEP; y += g * STEP;
  }
  return P;
}
// how high the rock stands above the line at point s, lat metres to the right of the middle
export function rock(s, lat) {
  let h = 0; for (const [e, c, w, l, H] of ROCKS) if (s > e - l && s < e) { const u = (s - e + l) / l, d = Math.abs(lat - c); if (d < w + 3) h = Math.max(h, H * u * u * (1 - ss(w, w + 3, d))); } return h;
}
export const river = s => RIVERS.some(([a, b]) => s > a && s < b);
