// The painted clouds as bodies: how thick every one of the eight pictures is at each of its points, worked out from the picture itself.
// Above 0: half the thickness there, in half widths of the cloud. Below 0: how far it is to the cloud. So the solid cloud has exactly the outline of the painted one.
const W = 1024, H = 320, CW = 256, CH = 160, PX = 128, R = .30, st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// distance to the nearest point that is set, squared (Felzenszwalb), one line
function line(f, n, d, v, z) { let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e9; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const e = q - v[k]; d[q] = e * e + f[v[k]]; } }
function dist(on, w, h) { const g = new Float32Array(w * h), n = Math.max(w, h), f = new Float32Array(n), d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1); for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = on(x, y) ? 0 : 1e7; line(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; line(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); } return g; }
function soft(a, w, h, r) { const b = new Float32Array(w * h), k = 1 / (2 * r + 1), at = (i, n) => i < 0 ? 0 : i >= n ? n - 1 : i; for (let y = 0; y < h; y++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * w + at(i, w)]; for (let x = 0; x < w; x++) { b[y * w + x] = s * k; s += a[y * w + at(x + r + 1, w)] - a[y * w + at(x - r, w)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += b[at(i, h) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += b[at(y + r + 1, h) * w + x] - b[at(y - r, h) * w + x]; } } return a; }
// px: the atlas, 1024 x 320, r g b a
export function build(px) {
  const out = new Float32Array(W * H), n = CW * CH;
  for (let c = 0; c < 8; c++) {
    const x0 = (c % 4) * CW, y0 = (c >> 2) * CH, at = (x, y) => ((y0 + y) * W + x0 + x) * 4, on = new Uint8Array(n), nx = new Float32Array(n), ny = new Float32Array(n);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x, k = at(x, y), r = px[k] / 255, g = px[k + 1] / 255, b = px[k + 2] / 255, a = px[k + 3] / 255; on[i] = st(.015, .79, a) * st(0, .34, g * 1.6 + a * .5) > .5 && x > 4 && x < CW - 5 && y > 4 && y < CH - 5 ? 1 : 0; if (on[i]) { nx[i] = r - b; ny[i] = g - .5 * (r + b); } }
    const I = dist((x, y) => !on[y * CW + x], CW, CH), O = dist((x, y) => on[y * CW + x], CW, CH), hull = new Float32Array(n);
    for (let i = 0; i < n; i++) { const d = Math.min(R, I[i] / PX); hull[i] = on[i] ? Math.sqrt(d * (2 * R - d)) : 0; } soft(soft(hull, CW, CH, 3), CW, CH, 3);
    // the heaps on it: the light in the picture tells which way every spot faces
    const lx = soft(nx.slice(), CW, CH, 11), ly = soft(ny.slice(), CW, CH, 11), dv = new Float32Array(n), h = new Float32Array(n); for (let i = 0; i < n; i++) { nx[i] = on[i] ? -(nx[i] - lx[i]) * 1.5 : 0; ny[i] = on[i] ? (ny[i] - ly[i]) * 1.5 : 0; }
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) { const i = y * CW + x; dv[i] = (nx[i + 1] - nx[i - 1] + ny[i + CW] - ny[i - CW]) * .5; }
    for (let q = 0; q < 44; q++) for (let y = 1; y < CH - 1; y++) for (let x = 1 + (y + q & 1); x < CW - 1; x += 2) { const i = y * CW + x; if (on[i]) h[i] += 1.6 * ((h[i - 1] + h[i + 1] + h[i - CW] + h[i + CW] - dv[i]) * .25 - h[i]); }
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const i = y * CW + x, d = I[i] / PX; out[(y0 + y) * W + x0 + x] = on[i] ? Math.max(.004, Math.min(hull[i], Math.sqrt(d * (2 * R)) + .004) + Math.max(-.05, Math.min(.05, h[i] / PX)) * st(0, .07, d)) : -O[i] / PX; }
  }
  return out;
}
export function pixels(img) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; }
// the thickness for cloud picture t (0..7) at x (-1..1, mirrored by f) and y, both in half widths from its middle
export function thick(S, t, f, x, y) { const X = ((t % 4) + Math.min(.98, Math.max(-.98, x * f)) * .5 + .5) * CW, Y = ((t >> 2) + .5 - Math.min(.98, Math.max(-.98, y * 1.6)) * .5) * CH; return S[Math.min(H - 1, Y | 0) * W + Math.min(W - 1, X | 0)] - Math.max(0, Math.abs(x) - .98) - Math.max(0, Math.abs(y) - .6125); }
export const SW = W, SH = H;
