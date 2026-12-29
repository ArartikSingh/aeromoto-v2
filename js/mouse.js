// On a computer the game holds the mouse while you play: moving it turns the view, nothing has to be pressed or dragged.
// Esc gives the mouse back and pauses. In films and menus it is always free. Where a browser does not hand it over at all, the pointer is
// hidden and followed over the picture, and at the left and right edge the view keeps turning.
export class Mouse {
  // h: el, want(): may the game hold it now?, look(dx, dy) in points, lost(): the player took it back with Esc or by leaving the window
  constructor(h, pc) {
    this.h = h; this.pc = pc; this.on = false; this.no = false; this.asked = 0; this.fails = 0; this.mine = false; this.lostAt = -1e9; this.first = false; this.last = -1e9; this.edge = 0; this.was = false; if (!pc) return; const d = document, el = h.el;
    d.addEventListener('pointerlockchange', () => {
      const on = d.pointerLockElement === el; if (on === this.on) return; this.on = on; this.asked = 0;
      if (on) { this.no = false; this.fails = 0; this.first = true; this.mine = false; if (!h.want()) this.free(); }
      else if (!this.mine) { this.lostAt = performance.now(); if (h.want()) h.lost(); }
    });
    d.addEventListener('pointerlockerror', () => this.fail());
    // a browser only hands the mouse over right after a click or a key
    const ask = e => { if (!e.isTrusted || this.on || e.code === 'Escape') return; setTimeout(() => this.take(), 0); if (e.type === 'pointerdown' && e.target === el && !this.no && h.want()) e.stopImmediatePropagation(); };
    for (const n of ['pointerdown', 'click', 'keydown']) addEventListener(n, ask, true);
    addEventListener('mousemove', e => {
      if (!this.on && !(this.no && e.target === el)) { this.edge = 0; return; } if (!h.want()) return; if (this.first) { this.first = false; return; }
      const c = x => Math.max(-160, Math.min(160, x || 0)), x = c(e.movementX), y = c(e.movementY); if (this.no) this.edge = e.clientX < 26 ? -1 : e.clientX > innerWidth - 26 ? 1 : 0; if (x || y) h.look(x, y);
    });
    d.addEventListener('mouseleave', () => { if (!this.no) this.edge = 0; });
  }
  // Esc may arrive as a key as well: then it has done its work already
  get justLost() { return performance.now() - this.lostAt < 350; }
  take() {
    const now = performance.now(); if (this.on || now - this.asked < 250 || this.no && now - this.last < 20000 || !document.hasFocus()) return; if (!this.h.want() && !this.h.soon()) return; this.asked = this.last = now; this.mine = false;
    try { const p = this.h.el.requestPointerLock(); p?.catch?.(x => { if (/WrongDocument|NotSupported/.test(x?.name)) this.fails += 3; }); } catch { this.fail(); }
  }
  // right after Esc a browser says no for about a second: try again a few times, then do without
  fail() { this.asked = 0; if (this.on) return; const early = performance.now() - this.lostAt < 2600; if (!early && ++this.fails > 3) { this.no = true; return; } clearTimeout(this.again); this.again = setTimeout(() => this.h.want() && this.take(), 400); }
  free() { this.mine = true; if (document.pointerLockElement) document.exitPointerLock(); }
  // once a picture, also while a menu is up
  step(raw) {
    if (!this.pc) return; const w = this.h.want(); if (w !== this.was) { this.was = w; this.edge = 0; if (!w && this.on) this.free(); else if (w && !this.on && this.mine) this.take(); }
    const hide = w && (this.on || this.no); if (hide !== this.hid) { this.hid = hide; this.h.el.classList.toggle('held', hide); }
    if (w && this.no && this.edge) this.h.look(this.edge * raw * 620, 0);
  }
}
