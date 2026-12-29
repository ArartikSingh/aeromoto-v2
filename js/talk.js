// The talk box: pixel letters typed one by one at the bottom of the picture, with the speaker's name on a plate and a small
// pixel portrait whose mouth moves. Everything is drawn dot by dot on a small canvas that the page enlarges without smoothing.
import { KINDS } from './folk.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), R1 = Math.random;

// ---- the letters: 5 columns each, one bit per dot, the lowest bit on top. From the space to z ----
const F5 = ('0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0000070000 001c224100 0041221c00 2a1c7f1c2a 08083e0808 0080603000 0808080808 0000606000 2010080402 ' +
  '3e5149453e 00427f4000 7249494946 2141494d33 1814127f10 2745454539 3c4a494931 4121110907 3649494936 464949291e 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3e415d594e ' +
  '7c1211127c 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901 3e41415173 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f021c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 2649494932 ' +
  '03017f0103 3f4040403f 1f2040201f 3f4038403f 6314081463 0304780403 6159494d43 007f414100 0204081020 0041417f00 0402010204 4040404040 0003070800 ' +
  '2054547840 7f28444438 3844444428 384444287f 3854545418 00087e0902 18a4a49c78 7f08040478 00447d4000 2040403d00 7f10284400 00417f4000 7c04780478 7c08040478 3844444438 fc18242418 18242418fc 7c08040408 4854545424 04043f4424 3c4040207c 1c2040201c 3c4030403c 4428102844 4c9090907c 4464544c44').split(' ');
const GL = F5.map((s, n) => { const c = [0, 2, 4, 6, 8].map(i => parseInt(s.slice(i, i + 2), 16)); if (!n) return [0, 0, 0]; while (c.length > 1 && !c[0]) c.shift(); while (c.length > 1 && !c[c.length - 1]) c.pop(); return c; });
const glyph = ch => GL[ch.charCodeAt(0) - 32] || GL[31], wide = s => { let w = 0; for (const c of s) w += glyph(c).length + 1; return w - 1; };
export { wide, letter };
function letter(x, ch, X, Y, col) { const g = glyph(ch); x.fillStyle = col; for (let i = 0; i < g.length; i++) for (let b = 0; b < 8; b++) if (g[i] >> b & 1) x.fillRect(X + i, Y + b, 1, 1); return g.length + 1; }
function text(x, s, X, Y, col) { for (const c of s) X += letter(x, c, X, Y, col); return X; }
function wrap(s, w) { const L = []; let l = ''; for (const q of s.split(' ')) { const t = l ? l + ' ' + q : q; if (wide(t) > w && l) { L.push(l); l = q; } else l = t; } if (l) L.push(l); return L; }

// ---- the portraits ----
const N = 46, rgb = n => [n >> 16 & 255, n >> 8 & 255, n & 255], mixc = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k), css = c => `rgb(${c.map(q => q | 0).join()})`, INK = [18, 6, 31];
const IRON = [148, 164, 184], GOLD = [246, 186, 52], STRAW = [232, 190, 92], WHITE = [246, 244, 236], WOOD = [122, 74, 38];
function portrait(x, X, Y, m, open, blink, sky) {
  const K = KINDS[m.kind] || {}, [skin, hair, c1, c2] = m.col.map(rgb).map(c => m.grey ? mixc(Array(3).fill(c[0] * .3 + c[1] * .56 + c[2] * .14), [150, 156, 170], .25) : c), g = new Array(N * N).fill(null), kid = /child|girl/.test(m.kind), old = /elder|granny|priest/.test(m.kind);
  const put = (i, j, c) => { if (i >= 0 && j >= 0 && i < N && j < N) g[j * N + i] = c; }, tone = (c, k) => k > .42 ? mixc(c, [40, 18, 74], .34) : k < -.62 ? mixc(c, [255, 250, 225], .30) : c;
  const el = (cx, cy, rx, ry, c, o = {}) => { for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) { const a = (i + .5 - cx) / rx, b = (j + .5 - cy) / ry; if (a * a + b * b > 1 || o.top !== undefined && j < o.top || o.low !== undefined && j > o.low) continue; put(i, j, o.flat ? c : tone(c, a * .55 + b * .75)); } }, box = (i, j, w, h, c) => { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) put(i + a, j + b, c); };
  const cx = 23, cy = kid ? 25 : 22, rx = kid ? 11 : 10, ry = kid ? 11 : 11.5, dark = c => mixc(c, INK, .42);
  // behind: long hair, tails, a fur collar and the shoulders
  if (K.woman && !K.tails && K.hat !== 'scarf' && K.hat !== 'hood') el(cx, cy + 4, rx + 3.5, ry + 3, dark(hair)); if (K.tails) for (const k of [-1, 1]) { el(cx + k * (rx + 4), cy + 5, 3.6, 7, hair); box(cx + k * (rx + 2) - 1, cy - 1, 3, 2, c2); }
  el(cx, 49, kid ? 15 : K.woman ? 17 : 20, kid ? 12 : 14, c1); if (K.vest || K.apron) { el(cx, 50, 10, 15, c2, { top: 38 }); } if (K.cape) for (const k of [-1, 1]) el(cx + k * 16, 48, 9, 14, c2); if (K.fur || K.cape && K.hat === 'crown') { el(cx, 38, 15, 4.5, WHITE); for (const a of [-11, -5, 6, 11]) box(cx + a, 38 + (a & 1), 1, 2, INK); } if (K.mail || K.pads) for (const k of [-1, 1]) el(cx + k * 16, 39, 7.5, 6, IRON);
  box(cx - 4, cy + 8, 8, 9, tone(skin, .6)); if (!kid && !K.fur && !(K.cape && K.hat === 'crown')) { for (let i = 0; i < 5; i++) box(cx - 5 + i, 37 + i, 10 - 2 * i, 1, i > 2 ? WHITE : tone(skin, .6)); }
  // the head
  for (const k of [-1, 1]) if (!/scarf|hood|helm/.test(K.hat || '')) el(cx + k * rx, cy + 2, 2.4, 3.2, skin); el(cx, cy, rx, ry, skin); el(cx, cy + 5, rx - 1.5, ry - 4.5, skin);
  for (const k of [-1, 1]) el(cx + k * (rx - 3.6), cy + 4.5, 2, 1.4, mixc(skin, [235, 84, 84], .34), { flat: true });
  // hair and beards
  const bald = K.bald; if (!bald && !/hood|helm|scarf/.test(K.hat || '')) { el(cx, cy - 4, rx + 1.4, ry - 3.5, hair, { low: cy - 5 }); for (let i = 0; i < 7; i++) box(cx - 9 + i * 3, cy - 5, 2, i % 3 === 1 ? 3 : 2, tone(hair, .2)); box(cx - rx - 1, cy - 6, 2, K.woman ? 13 : 7, hair); box(cx + rx - 1, cy - 6, 2, K.woman ? 13 : 7, tone(hair, .6)); if (K.bun) el(cx, cy - ry - 2, 4.6, 3.8, hair); }
  if (K.beard) { const l = K.beard > .5 ? 10 : 5; el(cx, cy + 7 + l * .35, rx - .6, 4 + l * .72, hair, { top: cy + 4 }); box(cx - 5, cy + 4, 10, 2, hair); }
  // eyes, brows, nose, mouth
  for (const k of [-1, 1]) { const ex = cx + (k < 0 ? -6 : 3); if (blink) box(ex, cy + 1, 3, 1, INK); else { box(ex, cy - 1, 3, 4, WHITE); box(ex + (k < 0 ? 1 : 0), cy - 1, 2, 4, INK); box(ex + (k < 0 ? 1 : 0), cy - 1, 1, 1, WHITE); } box(ex - (k < 0 ? 1 : 0), cy - 4 + (old ? 0 : 0), 4, old ? 2 : 1, old ? hair : dark(hair)); }
  box(cx - 1, cy + 3, 2, 2, tone(skin, .6)); const my = cy + 7; if (open) { box(cx - 2, my, 5, 3, [92, 20, 34]); box(cx - 1, my + 2, 3, 1, [226, 92, 96]); } else { box(cx - 2, my + 1, 4, 1, [120, 40, 44]); put(cx - 3, my, [120, 40, 44]); put(cx + 2, my, [120, 40, 44]); }
  // hats
  const hy = cy - 7; if (K.hat === 'straw') { el(cx, hy, 19, 3.6, STRAW); el(cx, hy - 3, 9.5, 7, STRAW, { low: hy }); box(cx - 9, hy - 2, 18, 2, c2); }
  if (K.hat === 'cook') { box(cx - 9, hy - 3, 18, 5, WHITE); for (const a of [-7, 0, 7]) el(cx + a, hy - 6, 6.5, 5.5, WHITE); }
  if (K.hat === 'point') { el(cx, hy + 1, 17, 3, c1); for (let i = 0; i < 15; i++) { const w = 9 - i * .62; box(Math.round(cx - w + i * i * .035), hy - i, Math.max(1, Math.round(w * 2)), 1, i > 0 && i < 3 ? c2 : tone(c1, i & 1 ? .1 : 0)); } }
  if (K.hat === 'scarf' || K.hat === 'hood') { const c = c2; for (let j = -15; j < 13; j++) for (let i = -15; i < 15; i++) { const a = i / 13, b = j / 14.5; if (a * a + b * b > 1) continue; const p = (i + .5) / (rx - .5), q = (j - 1.5) / (ry - 1); if (p * p + q * q < 1) continue; put(cx + i, cy + j, tone(c, a * .55 + b * .75)); } }
  if (K.hat === 'helm') { el(cx, hy + 2, rx + 2, 9, IRON, { low: hy + 3 }); box(cx - 1, hy + 2, 2, 9, IRON); box(cx - 1, hy - 9, 2, 5, GOLD); box(cx - rx - 2, hy + 3, 3, 9, IRON); box(cx + rx - 1, hy + 3, 3, 9, tone(IRON, .6)); }
  if (K.hat === 'crown') { box(cx - 10, hy - 1, 20, 4, GOLD); for (const a of [-10, -5, 0, 4, 8]) { box(cx + a, hy - 5, 2, 4, GOLD); put(cx + a, hy - 6, [255, 236, 150]); } box(cx - 1, hy, 2, 2, [220, 30, 60]); box(cx - 7, hy, 2, 2, [40, 120, 230]); box(cx + 5, hy, 2, 2, [40, 120, 230]); }
  // onto the canvas: the place behind, a dark line round the figure, then the figure
  for (let j = 0; j < N; j++) { x.fillStyle = sky[j < N * .62 + 3 * Math.sin(X + j) * 0 ? (j < 14 ? 0 : 1) : 2]; x.fillRect(X, Y + j, N, 1); } x.fillStyle = sky[2]; for (let i = 0; i < N; i++) { const h = Math.round(3 + 2.5 * Math.sin(i * .16 + 1)); x.fillRect(X + i, Y + 28 - h, 1, h + 2); }
  x.fillStyle = css(INK); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!g[j * N + i] && (i > 0 && g[j * N + i - 1] || i < N - 1 && g[j * N + i + 1] || j < N - 1 && g[(j + 1) * N + i] || j > 0 && g[(j - 1) * N + i])) x.fillRect(X + i, Y + j, 1, 1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = g[j * N + i]; if (c) { x.fillStyle = css(c); x.fillRect(X + i, Y + j, 1, 1); } }
}

const SKY = { village: ['#3fa9f5', '#8fd4ff', '#4fb83a'], grey: ['#7d8694', '#a4adb9', '#6a717c'], castle: ['#4a3a7a', '#6d5aa6', '#3a2d60'], ruin: ['#2f6f78', '#5fa8a0', '#2f6b3c'] };
const TOP = 13, H0 = 60;
export class Talk {
  // h: snd, soft(): a phone or a controller, pad(): a controller
  constructor(h) { this.h = h; this.e = document.getElementById('talk'); this.x = this.e?.getContext('2d'); this.open = false; this.who = null; this.t = 0; this.last = -9; if (this.e) this.e.addEventListener('pointerdown', e => { e.preventDefault(); this.tap(e); }); addEventListener('resize', () => this.open && this.size()); }
  // several pages, one after the other; choices under the last one. Gives back the number of the choice, or -1 if he walked away
  say(m, name, pages, choices = null, kind = 'village') {
    if (this.done) this.end(-1, true); this.who = m; this.name = name; this.kind = kind; this.pages = [].concat(pages); this.ch = choices; this.i = 0; this.pick = 0; this.voice = { child: 1.55, girl: 1.6, woman: 1.22, granny: 1.12, queen: 1.18, king: .72, smith: .78, elder: .84, priest: .9, guard: .82 }[m?.kind] || .98; const was = this.open; this.open = true; this.size(); if (!was) { this.e.classList.add('on'); this.h.snd.play('cloth', .22, 1.4); } this.page(); return new Promise(ok => this.done = ok);
  }
  size() { const s = this.s = Math.max(2, Math.min(4, Math.floor(innerWidth / 430))), w = this.w = Math.min(352, Math.floor(innerWidth / s) - 12); this.rows = this.ch ? this.ch.length : 0; this.up = this.rows ? this.rows * 12 + 9 : 0; this.e.width = w; this.e.height = this.up + TOP + H0; this.e.style.width = w * s + 'px'; this.e.style.height = (this.up + TOP + H0) * s + 'px'; if (this.lines) this.box(true); }
  page() { this.lines = wrap(this.pages[this.i], this.w - (this.who ? 70 : 22)); if (this.lines.length > 4) { const rest = this.lines.splice(4).join(' '); this.pages.splice(this.i, 1, this.lines.join(' '), rest); } this.all = this.lines.reduce((a, l) => a + l.length, 0); this.n = 0; this.wait = .10; this.mouth = false; this.asking = false; this.box(); }
  get typing() { return this.open && this.n < this.all; }
  // the whole box again; again: with the letters that are already there
  box(again) {
    const x = this.x, w = this.w, y = this.up + TOP; x.clearRect(0, 0, w, this.e.height); const f = (a, b, c, d, col) => { x.fillStyle = col; x.fillRect(a, b, c, d); };
    const frame = (X, Y, W, H) => { f(X + 2, Y, W - 4, H, '#12061f'); f(X, Y + 2, W, H - 4, '#12061f'); f(X + 1, Y + 1, W - 2, H - 2, '#12061f'); f(X + 3, Y + 2, W - 6, H - 4, '#fff8ea'); f(X + 2, Y + 3, W - 4, H - 6, '#fff8ea'); f(X + 4, Y + 3, W - 8, H - 6, '#241145'); f(X + 3, Y + 4, W - 6, H - 8, '#241145'); f(X + 4, Y + H - 9, W - 8, 5, '#1c0c38'); };
    frame(0, y, w, H0); const nw = wide(this.name) + 14; f(8, y - 9, nw, 14, '#12061f'); f(9, y - 8, nw - 2, 12, '#ffe600'); f(9, y + 2, nw - 2, 2, '#e0a800'); text(x, this.name, 15, y - 6, '#12061f'); this.tx = this.who ? 60 : 12; if (this.who) { f(7, y + 7, N + 2, N + 2, '#fff8ea'); this.face(); }
    if (again) { let n = this.n; this.lines.forEach((l, j) => { text(x, l.slice(0, Math.max(0, n)), this.tx, y + 9 + j * 11, '#fff8ea'); n -= l.length; }); if (this.asking) this.menu(); }
  }
  face() { if (!this.who) return; const k = this.who.grey ? 'grey' : this.kind; portrait(this.x, 8, this.up + TOP + 8, this.who, this.mouth, this.shut, SKY[k] || SKY.village); }
  menu() { const x = this.x, W = Math.max(...this.ch.map(wide)) + 32, X = this.w - W, H = this.rows * 12 + 9, f = (a, b, c, d, col) => { x.fillStyle = col; x.fillRect(a, b, c, d); }; this.mx = X; f(X, 0, W, H, '#12061f'); f(X + 2, 2, W - 4, H - 4, '#fff8ea'); f(X + 3, 3, W - 6, H - 6, '#241145'); this.ch.forEach((c, i) => { const on = i === this.pick, y = 5 + i * 12; if (on) f(X + 4, y - 1, W - 8, 11, '#ffe600'); text(x, c, X + 18, y + 1, on ? '#12061f' : '#fff8ea'); if (on) for (let k = 0; k < 4; k++) f(X + 8 + k, y + 1 + k, 1, 7 - 2 * k, '#12061f'); }); }
  update(dt) {
    if (!this.open) return; this.t += dt; const x = this.x, y = this.up + TOP; if (this.who && (this.bt = (this.bt ?? 2) - dt) < 0) { this.shut = !this.shut; this.bt = this.shut ? .12 : 1.6 + 3 * R1(); this.face(); }
    if (this.n < this.all) {
      this.wait -= dt * (this.fast ? 4 : 1); let c = 0; while (this.wait <= 0 && this.n < this.all && c++ < 6) { let k = this.n, j = 0; while (k >= this.lines[j].length) { k -= this.lines[j].length; j++; } const l = this.lines[j], ch = l[k]; letter(x, ch, this.tx + (k ? wide(l.slice(0, k)) + 1 : 0), y + 9 + j * 11, '#fff8ea'); this.n++; const end = this.n >= this.all || k === l.length - 1 && !/[.,!?]/.test(ch); this.wait += end ? .02 : /[.!?]/.test(ch) ? .20 : ch === ',' ? .10 : .024; if (ch !== ' ' && this.n % 3 === 1) this.h.snd.play('tick', .16, this.voice * (.95 + .10 * R1())); if (this.n % 4 === 0 || /[.!?,]/.test(ch)) { this.mouth = !/[.!?, ]/.test(ch) && !this.mouth; this.face(); } }
      if (this.n >= this.all) { this.mouth = false; this.face(); this.t = 0; if (this.ch && this.i === this.pages.length - 1) { this.asking = true; this.menu(); } }
    } else if (!this.asking) { const on = (this.t * 2.2 | 0) % 2 === 0; if (on !== this.blk) { this.blk = on; const X = this.w - 15, Y = y + H0 - 12; x.fillStyle = '#1c0c38'; x.fillRect(X, Y - 1, 8, 6); x.fillStyle = '#241145'; x.fillRect(X, Y - 2, 8, 4); if (on) { x.fillStyle = '#ffe600'; for (let k = 0; k < 4; k++) x.fillRect(X + k, Y - 1 + k, 7 - 2 * k, 1); } } }
  }
  tap(e) { if (!this.open) return; const r = this.e.getBoundingClientRect(), X = (e.clientX - r.left) / this.s, Y = (e.clientY - r.top) / this.s; if (this.asking) { if (Y < this.up && X > this.mx - 8) { this.pick = cl(Math.floor((Y - 4) / 12), 0, this.rows - 1); this.menu(); this.press('Enter'); } return; } this.press('Enter'); }
  press(c) {
    if (!this.open) return false; if (!this.done) return true; const move = c === 'ArrowUp' || c === 'KeyW' ? -1 : c === 'ArrowDown' || c === 'KeyS' ? 1 : 0; if (move && this.asking) { this.pick = (this.pick + move + this.rows) % this.rows; this.menu(); this.h.snd.play('tick', .3, 1.4); return true; }
    if (/^Digit[1-4]$/.test(c) && this.asking && +c[5] <= this.rows) { this.pick = +c[5] - 1; return this.press('Enter'); } if (c === 'Escape' || c === 'KeyQ') { this.end(-1); return true; }
    if (c === 'KeyF' || c === 'Enter' || c === 'Space' || c === 'KeyE') { if (this.n < this.all) { this.n = this.all; this.mouth = false; if (this.ch && this.i === this.pages.length - 1) this.asking = true; this.t = 0; this.blk = null; this.box(true); return true; } if (this.asking) { this.h.snd.play('tick', .4, 1.7); this.end(this.pick); return true; } if (++this.i < this.pages.length) { this.h.snd.play('tick', .3, 1.2); this.page(); return true; } this.end(0); return true; }
    return !/^Key[PM]$/.test(c);
  }
  // hold: the next thing is said right away, the box stays
  end(r, hold) { const d = this.done; this.done = null; this.asking = false; this.idle = true; if (d) d(r); if (hold) return; const off = () => { if (this.done || !this.open) return; this.open = false; this.who = null; this.lines = null; this.last = performance.now(); this.e.classList.remove('on'); }; if (r < 0) off(); else setTimeout(off, 0); }
}
