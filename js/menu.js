// The front page (Endless on the left over the running game, Story on the right), the controls page that the pause menu shares,
// the tabs of the pause menu, and moving through all of it with arrow keys or a controller.
const KEYS = {
  kb: ['Keyboard', [
    ['Riding', [['W', 'gas'], ['S', 'brake, then reverse'], ['A D', 'steer'], ['Space', 'in a turn: drift'], ['Space', 'straight on: hold, let go to pop'], ['Shift', 'nitro'], ['E', 'get off when you are slow, and back on'], ['B', 'sand buggy, in the desert'], ['R', 'put the bike back on its wheels']]],
    ['In the air', [['↑ ↓', 'flips'], ['A D', 'whip'], ['J K L I', 'tricks'], ['E', 'eject and fly the wingsuit'], ['Space', 'in the wingsuit: free fall, push forward to dive'], ['↑ ↓', 'in the wingsuit: dive and climb']]],
    ['On foot', [['W', 'walk. With the sword drawn: jog'], ['Shift', 'hold: sprint. Double tap: dash'], ['Shift', 'double tap and hold: super sprint'], ['Space', 'jump. Hold it in a super sprint: super jumps'], ['Space', 'again in the air: wingsuit'], ['E', 'on the bike, in the air too'], ['J K', 'sword, light and heavy'], ['Click', 'sword. Hold it: heavy'], ['L', 'hold for the bow, let go to shoot'], ['Right-click', 'the bow too'], ['I', 'duck away'], ['F', 'talk, take, give']]],
    ['View and world', [['C', 'camera: close, far, first person'], ['Mouse', 'look around'], ['Q', 'green world, once you have been there'], ['T', 'change the sky'], ['N', 'next weather'], ['Z', 'let it ride itself'], ['G', 'riding help'], ['H', 'hide the display'], ['M', 'sound'], ['Esc', 'pause, and your mouse is free']]]]],
  gp: ['Controller', [
    ['Riding', [['R2', 'gas'], ['L2', 'brake, then reverse'], ['Left stick', 'steer'], ['A / B', 'in a turn: drift'], ['A', 'straight on: hold, let go to pop'], ['R1', 'nitro'], ['L1', 'get off when you are slow, and back on'], ['D-pad down', 'sand buggy, green world']]],
    ['In the air', [['Left stick', 'flips and whips'], ['X Y B', 'tricks'], ['L1', 'eject and fly the wingsuit'], ['A', 'in the wingsuit: free fall']]],
    ['On foot', [['Left stick', 'walk. With the sword drawn: jog'], ['R1', 'hold: sprint. Double tap: dash'], ['R1', 'double tap and hold: super sprint'], ['A', 'jump. Hold it in a super sprint: super jumps'], ['A', 'again in the air: wingsuit'], ['L1', 'on the bike, in the air too'], ['X Y', 'sword, light and heavy'], ['R2', 'hold for the bow, let go to shoot'], ['B', 'duck away'], ['A', 'talk, take, give']]],
    ['View and menus', [['Right stick', 'look around'], ['Select', 'camera: close, far, first person'], ['Start', 'pause'], ['D-pad', 'move through a menu'], ['A', 'choose'], ['B', 'back']]]]],
  tt: ['Touch', [
    ['Riding', [['Drag left', 'steer. The gas is automatic'], ['Pull down', 'brake, then reverse'], ['Drift', 'hold it in a turn'], ['Pop', 'hold it straight on, let go to jump'], ['Nitro', 'hold it']]],
    ['In the air', [['Drag left', 'flip and fly'], ['Trick', 'hold it'], ['Eject', 'fly the wingsuit']]],
    ['On foot', [['Dash', 'hold: sprint. Double tap: dash'], ['Dash', 'double tap and hold: super sprint, for as long as you push the stick'], ['Jump', 'hold it in a super sprint: super jumps'], ['Jump', 'again in the air: wingsuit'], ['Ride', 'on the bike, in the air too'], ['Sword, Bow', 'fight. Hold the bow to aim']]],
    ['View', [['Drag right', 'look around'], ['View', 'camera: close, far, first person']]],
    ['Controller', [['First', 'tap the screen once, then press one of its buttons']]]]] };

export class Menu {
  constructor(h) {
    this.h = h; const $ = this.$ = id => document.getElementById(id), B = document.body.classList, on = (id, f) => $(id).onclick = f; this.B = B; this.dir = ''; this.rep = 0; this.held = true;
    $('hel').src = h.pic; this.kind = null; this.cover($('hev'), h.film);
    // the controls page: one list per way of playing
    for (const k in KEYS) { const b = document.createElement('button'); b.className = 'tab'; b.textContent = KEYS[k][0]; b.onclick = () => this.keys(k); b.dataset.k = k; $('ctabs').append(b); }
    on('bctl', () => this.open('ctl')); on('cdone', () => this.back()); on('bmore', () => this.open(B.contains('more') ? '' : 'more'));
    for (const b of document.querySelectorAll('#ptabs .tab')) b.onclick = () => b.dataset.p === 'ctl' ? this.open('ctl') : this.page(b.dataset.p);
    for (const b of document.querySelectorAll('#ctop .tab:not([data-p=ctl])')) b.onclick = () => { this.open(''); this.page(b.dataset.p); this.tabOf(b.dataset.p)?.focus({ preventScroll: true }); };
    $('menu').addEventListener('click', e => { if (B.contains('more') && e.target.closest('.half')) { e.stopPropagation(); this.open(''); } }, true);
    addEventListener('pointerdown', () => B.remove('nav'), true); addEventListener('pointermove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) B.remove('nav'); });
    addEventListener('keydown', e => { if (!this.live()) return; const d = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' }[e.code]; if (d) { e.preventDefault(); this.move(d); } else if (e.code === 'Escape' && !h.playing()) this.back(); });
    this.page('ride');
  }
  live() { return this.B.contains('ready') && (!this.h.playing() || this.h.paused()); }
  tabOf(p) { return document.querySelector(`#ptabs .tab[data-p=${p}]`); }
  // 'ctl' the controls page, 'more' the small extra list, 'dev' the dev tools (dev.js), '' none of them
  open(what) {
    const B = this.B, was = ['ctl', 'more', 'dev'].find(c => B.contains(c)); for (const c of ['ctl', 'more', 'dev']) B.toggle(c, what === c); this.$('bmore').setAttribute('aria-expanded', what === 'more');
    if (what === 'ctl') { this.keys(B.contains('pad') ? 'gp' : B.contains('touch') ? 'tt' : 'kb'); this.$('clist').scrollTop = 0; if (B.contains('nav')) this.$('cdone').focus({ preventScroll: true }); }
    else if (what === 'more') { if (B.contains('nav')) [...document.querySelectorAll('#more button')].find(b => !b.hidden)?.focus(); }
    else if (what === 'dev') this.dev.show();
    else if (was && B.contains('nav')) (this.h.paused() ? was === 'dev' ? this.$('pdev') : this.tabOf('ride') : this.$(was === 'ctl' ? 'bctl' : 'bmore')).focus({ preventScroll: true });
  }
  back() { const B = this.B; if (B.contains('dev')) this.dev.back(); else if (B.contains('ctl') || B.contains('more')) this.open(''); else if (B.contains('garage')) this.h.garage(false); else if (this.h.paused()) this.h.resume(); }
  shut() { this.B.remove('ctl', 'more', 'dev'); this.held = true;        /* the press that paused the game must not end the pause again */ this.page('ride'); }
  page(p) { this.$('pause').dataset.page = p; for (const b of document.querySelectorAll('#ptabs .tab')) b.setAttribute('aria-pressed', b.dataset.p === p); }
  keys(k) {
    for (const b of this.$('ctabs').children) b.setAttribute('aria-pressed', b.dataset.k === k); if (this.kind === k) return; this.kind = k; const L = this.$('clist'); L.textContent = '';
    for (const [name, rows] of KEYS[k][1]) { const s = document.createElement('section'), t = document.createElement('h3'), dl = document.createElement('dl'); t.textContent = name; s.append(t, dl);
      for (const [key, what] of rows) { const a = document.createElement('dt'), d = document.createElement('dd'); for (const q of k === 'kb' ? key.split(' ') : key.length < 7 && !key.includes('/') && / /.test(key) && k === 'gp' ? key.split(' ') : [key]) { const e = document.createElement('kbd'); e.textContent = q; a.append(e); } d.textContent = what; dl.append(a, d); } L.append(s); }
  }
  // everything that can be chosen right now
  list() { const B = this.B, root = B.contains('dev') ? '#dev' : B.contains('ctl') ? '#ctl' : B.contains('garage') ? '#garage' : B.contains('more') ? '#more' : this.h.paused() ? '#pause' : '#menu'; return [...document.querySelectorAll(root + ' button,' + root + ' input' + (root === '#more' ? ',#bmore' : ''))].filter(b => !b.disabled && b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden'); }
  // the Story cover: the grass moves. Fetched once the game is up, plays only while the front page is showing, and wherever a
  // phone will not play it by itself (low battery) the still picture under it simply stays
  cover(V, src) {
    // while he rides nothing of the cover may be left behind the picture: hidden layers that go on moving cost a phone a great deal
    { const B = this.B, S = this.$('shot'); let t = 0; const clear = () => { if (!B.contains('play')) { clearTimeout(t); t = 0; S.classList.remove('off'); } else t ||= setTimeout(() => S.classList.add('off'), 750); }; new MutationObserver(clear).observe(document.body, { attributes: true, attributeFilter: ['class'] }); clear(); }
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; let got = 0, rest = 0; V.muted = true; V.addEventListener('playing', () => V.classList.add('on'));
    const look = async () => { const B = this.B, on = B.contains('ready') && !B.contains('play') && !B.contains('garage'); clearTimeout(rest); if (!on) { if (got === 2) rest = setTimeout(() => V.pause(), 700); return; }
      if (!got) { got = 1; try { const r = await fetch(src); if (!r.ok) throw 0; V.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })); got = 2; } catch { got = 0; return; } if (B.contains('play')) return; } if (got === 2 && V.paused) V.play().catch(() => { }); };
    new MutationObserver(look).observe(document.body, { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', () => document.hidden || look()); look();
  }
  first() { const B = this.B; return B.contains('dev') ? this.dev.first() : this.$(B.contains('ctl') ? 'cdone' : B.contains('garage') ? 'gdone' : this.h.paused() ? 'resume' : 'bstory'); }
  move(d) {
    this.B.add('nav'); const L = this.list(), now = document.activeElement; if (!L.includes(now)) return this.first()?.focus({ preventScroll: true }); if (now.type === 'range' && (d === 'l' || d === 'r')) { now.value = +now.value + (d === 'l' ? -1 : 1) * now.step; now.dispatchEvent(new Event('input')); return; } const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = mid(now); let best = null, bs = 1e9;
    for (const e of L) { if (e === now) continue; const [a, b] = mid(e), dx = a - x, dy = b - y, along = d === 'l' ? -dx : d === 'r' ? dx : d === 'u' ? -dy : dy, off = Math.abs(d === 'l' || d === 'r' ? dy : dx); if (along < 4) continue; const s = along + off * (d === 'l' || d === 'r' ? 3 : 1.1); if (s < bs) { bs = s; best = e; } }
    best?.focus({ preventScroll: true }); best?.scrollIntoView({ block: 'nearest' }); if (!best && this.B.contains('ctl') && (d === 'u' || d === 'd')) this.$('clist').scrollBy(0, d === 'd' ? 120 : -120);
  }
  // the controller, once a frame while a menu is up. Says true when it used the press
  pad(g, now) {
    if (!g) return; const b = i => g.buttons[i]?.value > .5, x = g.axes[0] || 0, y = g.axes[1] || 0, d = b(12) || y < -.6 ? 'u' : b(13) || y > .6 ? 'd' : b(14) || x < -.6 ? 'l' : b(15) || x > .6 ? 'r' : ''; const any = [0, 1, 2, 9].some(b);
    if (d !== this.dir) { this.dir = d; this.rep = now + 380; if (d) this.move(d); } else if (d && now > this.rep) { this.rep = now + 130; this.move(d); }
    if (this.B.contains('ctl')) { const r = g.axes[3] || 0; if (Math.abs(r) > .2) this.$('clist').scrollBy(0, r * 14); }
    if (!any) { this.held = false; return; } if (this.held) return; this.held = true;
    if (b(1)) return this.back(); if (b(9)) return this.h.paused() ? this.h.resume() : this.first()?.click();
    if (b(2)) { if (!this.h.paused() && !['ctl', 'more', 'dev', 'garage'].some(c => this.B.contains(c))) this.$('ride').click(); return; }
    const L = this.list(), e = document.activeElement; this.B.add('nav'); (L.includes(e) ? e : this.first())?.click();
  }
}
