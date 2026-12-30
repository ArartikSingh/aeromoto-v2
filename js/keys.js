// Every control can be put on another key, mouse button or controller button. The game goes on asking for the keys and buttons it was
// written with; here, right at the door, what the player pressed is turned into those. One control does the same job everywhere, and two
// controls never share a key: whoever loses its key gets the other one in return.
const names = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', CapsLock: 'Caps', Backspace: 'Backspace', Tab: 'Tab', Mouse0: 'Click', Mouse1: 'Middle-click', Mouse2: 'Right-click', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '<', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', PageUp: 'Page up', PageDown: 'Page down' };
const buttons = ['A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'], sticks = { s0: 'Left stick', s1: 'Right stick' };
// Esc always gives the mouse back, Enter always answers. Ctrl, Alt and the like belong to the browser: Ctrl with W would close the game
const FIXED = /^(Escape|Enter|NumpadEnter|Control.*|Alt.*|Meta.*|OS.*|ContextMenu|Fn.*|F\d+|Unidentified|)$/, MENU = /^(Arrow.*|Enter|NumpadEnter|Escape|Tab|Space)$/;
const one = c => c === 'ShiftRight' ? 'ShiftLeft' : c, NONE = { value: 0, pressed: false };

export class Keys {
  // store: what is remembered between two visits
  constructor(store) {
    this.store = store; this.h = null; this.down = new Map(); this.wait = null; this.kind = ''; this.map = null;
    const old = store.get('keys', null) || {}, ok = (o, f) => Object.fromEntries(Object.entries(o || {}).filter(([a, b]) => f(a) && f(b)));
    this.kb = ok(old.kb, c => typeof c === 'string' && c.length < 24 && !FIXED.test(c)); this.gp = ok(old.gp, i => +i >= 0 && +i < 16); this.swap = !!old.swap; this.turn();
    navigator.keyboard?.getLayoutMap?.().then(m => { this.map = m; this.paint(); }).catch(() => { });
    addEventListener('keydown', e => this.key(e, true), true); addEventListener('keyup', e => this.key(e, false), true); addEventListener('blur', () => { this.down.clear(); });
    addEventListener('pointerdown', e => { this.kind = e.pointerType; }, true); addEventListener('mousedown', e => this.mouse(e, true), true); addEventListener('mouseup', e => this.mouse(e, false), true);
    for (const n of ['click', 'auxclick', 'contextmenu']) addEventListener(n, e => { if (performance.now() - (this.quiet ?? -1e9) < 700) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);        // the click that was just chosen as a control must not press anything as well
  }
  // h: live() may the player steer now, menu() is something open that is moved through with arrows, grip() does the game hold the mouse, click(i, on), el
  use(h) { this.h = h; this.paint(); }
  // the same lists the other way round: from what is pressed to what the game asks for
  turn() { this.back = {}; for (const [job, k] of Object.entries(this.kb)) this.back[k] = job; this.padded = this.swap || Object.keys(this.gp).length > 0; }
  // '' for a key whose job has moved elsewhere
  job(k) { return this.back[k] ?? (this.kb[k] ? '' : k); }
  at(kind, job) { return kind === 'gp' ? /^s/.test(job) ? this.swap ? job === 's0' ? 's1' : 's0' : job : this.gp[job] ?? +job : this.kb[job] || job; }
  name(k) { return names[k] || this.map?.get?.(k)?.toUpperCase() || k.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/([a-z])([A-Z])/g, '$1 $2'); }
  say(kind, job) { const k = this.at(kind, job); return kind === 'gp' ? sticks[k] || buttons[k] || 'Button ' + k : this.name(k); }
  key(e, on) {
    if (e.ours) return; const raw = one(e.code || ''), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); }, W = this.wait;
    if (W && on) { stop(); if (e.repeat) return; if (raw === 'Escape') return this.done(null); if (W.kind !== 'kb') return; return FIXED.test(raw) ? W.no() : this.done(raw); }
    if (!on && this.eaten === raw) { this.eaten = null; return stop(); }
    if (!on && this.down.has(raw)) { const j = this.down.get(raw); this.down.delete(raw); return this.pass(e, j, false, stop); }
    const h = this.h; if (on && h?.paused() && this.job(raw) === 'KeyP' && !MENU.test(raw)) return this.pass(e, 'KeyP', true, stop); if (!on || !h?.live() || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) || h.menu() && MENU.test(raw) || FIXED.test(raw)) return;
    const j = this.job(raw); this.down.set(raw, j); this.pass(e, j, true, stop);
  }
  pass(e, j, on, stop) { if (/^Mouse/.test(j)) { stop(); if (!e.repeat) this.h.click(+j[5], on); } else if (j !== e.code) Object.defineProperty(e, 'code', { value: j, configurable: true }); }
  mouse(e, on) {
    const k = 'Mouse' + e.button, W = this.wait, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (W && on) { if (W.kind !== 'kb' || this.kind === 'touch' || !e.button && !W.el.contains(e.target)) return this.done(null); stop(); this.quiet = performance.now(); return this.done(k); }
    const h = this.h; let j; if (!on) { if (!this.down.has(k)) return; j = this.down.get(k); this.down.delete(k); } else { if (this.kind !== 'mouse' || !h?.live() || h.menu() || e.target !== h.el || !h.grip()) return; j = this.job(k); this.down.set(k, j); }
    if (/^Mouse/.test(j)) return h.click(+j[5], on); if (!j) return; const q = new KeyboardEvent(on ? 'keydown' : 'keyup', { code: j, bubbles: true, cancelable: true }); q.ours = true; h.el.dispatchEvent(q);
  }
  // the controller as the game knows it
  pad(g) {
    if (!g || !this.padded) return g; const B = g.buttons, A = g.axes, b = []; const from = new Set(Object.values(this.gp));
    for (let i = 0; i < 16; i++) { const k = this.gp[i] ?? (from.has(i) ? -1 : i); b.push(B[k] || NONE); } return { buttons: b, axes: this.swap ? [A[2] || 0, A[3] || 0, A[0] || 0, A[1] || 0] : A, id: g.id, index: g.index, mapping: g.mapping };
  }
  // waiting for a new key or button. yes(): it has one now, no(): this key cannot be taken, end(): nothing changed
  ask(kind, job, h) { this.stop(); this.wait = { kind, job, idle: false, ...h, t: setTimeout(() => this.done(null), 8000) }; }
  stop() { if (this.wait) this.done(null); }
  done(k) {
    const W = this.wait; if (!W) return; clearTimeout(W.t); this.wait = null; this.eaten = W.kind === 'kb' && k && !/^Mouse/.test(k) ? k : null; if (k === null) return W.end();
    if (/^s/.test(W.job)) this.swap = k !== W.job; else { const M = W.kind === 'gp' ? this.gp : this.kb, now = this.at(W.kind, W.job), free = x => W.kind === 'gp' ? +x : x; if (k !== now) { const put = (j, x) => { if (free(j) === x) delete M[j]; else M[j] = x; }; const other = W.kind === 'gp' ? this.owner(k) : this.job(k); put(W.job, k); if (other !== '' && other !== free(W.job)) put(other, now); } }
    this.save(); W.yes();
  }
  owner(i) { const e = Object.entries(this.gp).find(([, b]) => b === i); return e ? +e[0] : this.gp[i] === undefined ? i : ''; }
  // once a picture while a menu is up. True: the controller is busy being asked, the menu must not listen
  listen(g) {
    const W = this.wait; if (!W || W.kind !== 'gp') return false; const B = g.buttons, k = B.findIndex((b, i) => i < 16 && b.value > .5), A = g.axes, L = Math.hypot(A[0] || 0, A[1] || 0) > .6, R = Math.hypot(A[2] || 0, A[3] || 0) > .6;
    if (!W.idle) { W.idle = k < 0 && !L && !R; return true; } if (/^s/.test(W.job)) { if (L || R) this.done(L ? 's0' : 's1'); else if (k >= 0) this.done(null); } else if (k >= 0) this.done(k); return true;
  }
  reset(kind) { this.stop(); if (kind === 'gp') { this.gp = {}; this.swap = false; } else this.kb = {}; this.save(); }
  changed(kind) { return kind === 'gp' ? this.padded : Object.keys(this.kb).length > 0; }
  save() { this.turn(); this.down.clear(); this.store.set('keys', { kb: this.kb, gp: this.gp, swap: this.swap }); this.paint(); }
  // the little key signs of the display
  paint() { for (const e of document.querySelectorAll('[data-key]')) e.textContent = this.say('kb', e.dataset.key); for (const e of document.querySelectorAll('[data-but]')) e.textContent = this.say('gp', e.dataset.but); this.told?.(); }
}
// for texts anywhere in the game: the key on a keyboard, the button on a controller
let all = null; export const keys = store => all ||= new Keys(store);
export const kb = c => all ? all.say('kb', c) : names[c] || c.replace('Key', ''), gp = i => all ? all.say('gp', i) : buttons[i];
