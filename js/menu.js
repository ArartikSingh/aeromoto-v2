// The front page (Endless on the left over the running game, Story on the right), the controls page that the pause menu shares,
// the tabs of the pause menu, and moving through all of it with arrow keys or a controller.
// What stands before a job: names of keys as the browser calls them, 'b' and a number for a button of the controller, 's' for its sticks: these can
// be changed (keys.js). Anything after a '!' is only a word and stays as it is.
const KEYS = {
  kb: ['Keyboard and mouse', [
    ['Riding', [['KeyW', 'gas'], ['KeyS', 'brake, then reverse'], ['KeyA KeyD', 'steer'], ['Space', 'in a turn: drift'], ['Space', 'straight on: hold, let go to pop'], ['ShiftLeft', 'nitro'], ['KeyE', 'get off when you are slow, and back on'], ['KeyB', 'sand buggy, in the desert'], ['KeyR', 'put the bike back on its wheels']]],
    ['In the air', [['ArrowUp ArrowDown', 'flips'], ['KeyA KeyD', 'whip'], ['ArrowLeft ArrowRight', 'whip or steer, more gently'], ['KeyJ KeyK KeyL KeyI', 'tricks'], ['KeyE', 'eject and fly the wingsuit'], ['Space', 'in the wingsuit: free fall, push forward to dive'], ['ArrowUp ArrowDown', 'in the wingsuit: dive and climb']]],
    ['On foot', [['KeyW', 'walk. With the sword drawn: jog'], ['ShiftLeft', 'hold: sprint. Double tap: dash'], ['ShiftLeft', 'double tap and hold: super sprint'], ['Space', 'jump. Hold it in a super sprint: super jumps'], ['Space', 'again in the air: wingsuit'], ['KeyE', 'on the bike, in the air too'], ['KeyJ KeyK', 'sword, light and heavy'], ['Mouse0', 'sword. Hold it: heavy'], ['KeyL', 'hold for the bow, let go to shoot'], ['Mouse2', 'the bow too'], ['KeyI', 'duck away'], ['KeyF', 'talk, take, give']]],
    ['View and world', [['KeyC', 'camera: close, far, first person'], ['KeyV', 'first person'], ['!Mouse', 'look around'], ['KeyQ', 'green world, once you have been there'], ['KeyT', 'change the sky'], ['KeyN', 'next weather'], ['KeyZ', 'let it ride itself'], ['KeyG', 'riding help'], ['KeyX', 'comic look'], ['KeyF', 'pixel art, while you ride'], ['KeyH', 'hide the display'], ['KeyM', 'sound'], ['KeyP', 'pause'], ['!Esc', 'pause, and your mouse is free']]]]],
  gp: ['Controller', [
    ['Riding', [['b7', 'gas'], ['b6', 'brake, then reverse'], ['s0', 'steer'], ['b0 b1', 'in a turn: drift'], ['b0', 'straight on: hold, let go to pop'], ['b5', 'nitro'], ['b4', 'get off when you are slow, and back on'], ['b13', 'sand buggy, green world']]],
    ['In the air', [['s0', 'flips and whips'], ['b14 b15', 'whips too'], ['b2 b3 b1 b12', 'tricks'], ['b4', 'eject and fly the wingsuit'], ['b0', 'in the wingsuit: free fall']]],
    ['On foot', [['s0', 'walk. With the sword drawn: jog'], ['b5', 'hold: sprint. Double tap: dash'], ['b5', 'double tap and hold: super sprint'], ['b0', 'jump. Hold it in a super sprint: super jumps'], ['b0', 'again in the air: wingsuit'], ['b4', 'on the bike, in the air too'], ['b2 b3', 'sword, light and heavy'], ['b7 b6', 'hold for the bow, let go to shoot'], ['b1', 'duck away'], ['b0', 'talk, take, give']]],
    ['View and menus', [['s1', 'look around'], ['b11', 'look back'], ['b8', 'camera: close, far, first person'], ['b9', 'pause'], ['!D-pad', 'move through a menu'], ['!A', 'choose'], ['!B', 'back']]]]],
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
    on('bctl', () => this.open('ctl')); on('cdone', () => this.back()); on('creset', () => { h.keys.reset(this.kind); this.keys(this.kind, true); }); h.keys.told = () => this.kind && this.kind !== 'tt' && this.keys(this.kind, true); on('bmore', () => this.open(B.contains('more') ? '' : 'more'));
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
    this.h.keys.stop();
    const B = this.B, was = ['ctl', 'more', 'dev'].find(c => B.contains(c)); for (const c of ['ctl', 'more', 'dev']) B.toggle(c, what === c); this.$('bmore').setAttribute('aria-expanded', what === 'more');
    if (what === 'ctl') { this.keys(B.contains('pad') ? 'gp' : B.contains('touch') ? 'tt' : 'kb'); this.$('clist').scrollTop = 0; if (B.contains('nav')) this.$('cdone').focus({ preventScroll: true }); }
    else if (what === 'more') { if (B.contains('nav')) [...document.querySelectorAll('#more button')].find(b => !b.hidden)?.focus(); }
    else if (what === 'dev') this.dev.show();
    else if (was && B.contains('nav')) (this.h.paused() ? was === 'dev' ? this.$('pdev') : this.tabOf('ride') : this.$(was === 'ctl' ? 'bctl' : 'bmore')).focus({ preventScroll: true });
  }
  back() { const B = this.B; this.h.keys.stop(); if (B.contains('dev')) this.dev.back(); else if (B.contains('ctl') || B.contains('more')) this.open(''); else if (B.contains('garage')) this.h.garage(false); else if (this.h.paused()) this.h.resume(); }
  shut() { this.B.remove('ctl', 'more', 'dev'); this.held = true;        /* the press that paused the game must not end the pause again */ this.page('ride'); }
  page(p) { this.$('pause').dataset.page = p; for (const b of document.querySelectorAll('#ptabs .tab')) b.setAttribute('aria-pressed', b.dataset.p === p); }
  keys(k, again) {
    const Y = this.h.keys; for (const b of this.$('ctabs').children) b.setAttribute('aria-pressed', b.dataset.k === k); if (this.kind === k && !again) return; const at = again ? [...document.querySelectorAll('#clist .key')].indexOf(document.activeElement) : -1, top = this.$('clist').scrollTop; Y.stop(); this.kind = k; this.$('creset').hidden = k === 'tt' || !Y.changed(k); this.said(k); const L = this.$('clist'), C = document.createElement('div'); L.textContent = ''; L.append(C);
    for (const [name, rows] of KEYS[k][1]) { const s = document.createElement('section'), t = document.createElement('h3'), dl = document.createElement('dl'); t.textContent = name; s.append(t, dl);
      for (const [key, what] of rows) { const a = document.createElement('dt'), d = document.createElement('dd'); for (const q of k === 'tt' ? ['!' + key] : key[0] === '!' ? [key] : key.split(' ')) { if (q[0] === '!') { const e = document.createElement('kbd'); e.textContent = q.slice(1); a.append(e); } else a.append(this.sign(k, k === 'gp' && q[0] === 'b' ? q.slice(1) : q, what)); } d.textContent = what; dl.append(a, d); } C.append(s); }
    if (again) { L.scrollTop = top; if (at >= 0) document.querySelectorAll('#clist .key')[at]?.focus({ preventScroll: true }); }
  }
  // the line above the list
  said(k, text) { this.$('csay').textContent = text ?? (k === 'tt' ? '' : k === 'gp' ? 'Choose a button to change it. The same button does all the jobs it stands next to.' : 'Click a key to change it. The same key does all the jobs it stands next to.'); }
  // one key or button that can be changed: choose it, then press the new one
  sign(kind, job, what) {
    const Y = this.h.keys, e = document.createElement('button'), was = Y.say(kind, job), stick = job[0] === 's'; e.className = 'key'; e.textContent = was; e.setAttribute('aria-label', `${was}: ${what}. Change`); if (Y.at(kind, job) != job) e.classList.add('own');
    e.onclick = () => { this.said(kind, kind === 'gp' ? stick ? 'Now move the stick you want.' : 'Now press the button you want.' : 'Now press the key or mouse button you want. Esc leaves it as it was.'); Y.ask(kind, job, { el: e, yes: () => { this.said(kind, `Changed to ${Y.say(kind, job)}.`); }, no: () => this.said(kind, 'That key belongs to the browser or the menus. Try another one.'), end: () => { e.classList.remove('wait'); e.textContent = was; this.said(kind); } }); e.classList.add('wait'); e.textContent = stick ? 'Move it' : 'Press it'; };
    return e;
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
    if (!g) return; if (this.h.keys.listen(g)) { this.held = true; this.dir = 'x'; this.rep = now + 600; return; } const b = i => g.buttons[i]?.value > .5, x = g.axes[0] || 0, y = g.axes[1] || 0, d = b(12) || y < -.6 ? 'u' : b(13) || y > .6 ? 'd' : b(14) || x < -.6 ? 'l' : b(15) || x > .6 ? 'r' : ''; const any = [0, 1, 2, 9].some(b);
    if (d !== this.dir) { this.dir = d; this.rep = now + 380; if (d) this.move(d); } else if (d && now > this.rep) { this.rep = now + 130; this.move(d); }
    if (this.B.contains('ctl')) { const r = g.axes[3] || 0; if (Math.abs(r) > .2) this.$('clist').scrollBy(0, r * 14); }
    if (!any) { this.held = false; return; } if (this.held) return; this.held = true;
    if (b(1)) return this.back(); if (b(9)) return this.h.paused() ? this.h.resume() : this.first()?.click();
    if (b(2)) { if (!this.h.paused() && !['ctl', 'more', 'dev', 'garage'].some(c => this.B.contains(c))) this.$('ride').click(); return; }
    const L = this.list(), e = document.activeElement; this.B.add('nav'); (L.includes(e) ? e : this.first())?.click();
  }
}
