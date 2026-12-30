// Dev tools, for friends who want to see a later part of the story at once: behind a password, a list of all missions to jump into.
// Before the first jump the player's real progress is put aside; "My own progress" brings it back exactly as it was.
const nap = ms => new Promise(r => setTimeout(r, ms)), KEPT = 'dev_kept';
const NAMES = ['Granny Pim', 'Three big jumps', 'Find Granny again', 'First flight', 'Race: Swipe', 'The fisherman', 'Runaway ideas', 'The trader', 'Catch Popup', 'Desert rally', 'Clock keeper', 'Stolen hours', 'The stargazer', 'Through a portal', 'Free a village', 'King Scroll', 'The end'];
const OPENING = 0, FIGHT = 100, ENDING = 101, OWN = -1, MORE = [[OPENING, 'Opening film'], [FIGHT, 'Final fight'], [ENDING, 'Ending film'], [OWN, 'My own progress']];
// what he owns when a mission begins, how many digits he knows, and the mission whose camp it starts from
const HAS = n => { const h = {}; if (n > 3) h.wings = 1; if (n > 5) h.long = 1; if (n > 7) h.boat = 1; if (n > 9) h.buggy = 1; if (n > 10) h.long2 = 1; if (n > 12) h.time = h.jet = 1; if (n > 13) h.gates = 1; if (n > 14) h.green = 1; return h; };
const CODE = n => n > 15 ? 6 : n > 12 ? 5 : n > 10 ? 4 : n > 7 ? 3 : n > 5 ? 2 : n > 4 ? 1 : 0;
const FROM = { 2: 1, 3: 1, 4: 1, 7: 6, 9: 8, 10: 8, 12: 11, 14: 13 };
// only this number of the password is in here. Worked out by hand, because a browser lends its own way to secure pages only
const mix = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let k = 0; k < 500; k++) for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i) + k; a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); a ^= b >>> 13; b ^= a >>> 16; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const WORD = '16wl36u1ra9p6z';

export class Dev {
  // h: store, said(): the Story button tells anew where he is
  constructor(menu, h) {
    this.menu = menu; this.h = h; this.n = 0; const $ = this.$ = id => document.getElementById(id), L = $('devlist'), pw = $('devpw');
    const add = (k, name, no) => { const b = document.createElement('button'); b.className = 'opt'; b.dataset.n = k; if (no) { const i = document.createElement('b'); i.textContent = no; b.append(i, ' '); } b.append(name); b.onclick = () => this.jump(k); return b; };
    NAMES.forEach((x, i) => L.append(add(i + 1, x, i + 1))); const row = document.createElement('div'); row.id = 'devmore'; row.append(...MORE.map(x => add(...x))); L.append(row);
    $('mdev').onclick = $('pdev').onclick = () => menu.open('dev'); $('devback').onclick = () => this.back(); $('devgo').onclick = () => this.check(); pw.oninput = () => this.say(''); pw.onblur = () => scrollTo(0, 0);        // the phone keyboard leaves the page pushed up
    // while this page is up no key reaches the game: letters go into the field, arrows move, Esc goes back
    addEventListener('keydown', e => {
      if (!menu.B.contains('dev')) return; const typing = e.target === pw, up = e.code === 'ArrowUp', down = e.code === 'ArrowDown', arrow = e.code.startsWith('Arrow');
      if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) this.back(); } else if (typing && (e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) this.check(); } else if (typing ? up || down : arrow) { e.preventDefault(); menu.move(up ? 'u' : down ? 'd' : e.code === 'ArrowLeft' ? 'l' : 'r'); }
      e.stopImmediatePropagation();
    }, true);
  }
  get state() { return this.$('dev').dataset.s; }
  set state(s) { this.$('dev').dataset.s = s; }
  say(t) { this.$('devno').textContent = t; this.$('devpw').toggleAttribute('aria-invalid', !!t); }
  // called by the menu when the page opens
  show() {
    this.say(''); this.$('devpw').value = ''; this.state = this.h.store.get('dev', 0) === WORD ? 'list' : 'lock'; this.$('devlist').scrollTop = 0; this.focus();
  }
  // a phone would push its keyboard up at once, so there the field waits for a finger
  focus() { const B = this.menu.B; if (this.state === 'lock' ? !B.contains('touch') : B.contains('nav') || !B.contains('touch')) (this.state === 'lock' ? this.$('devpw') : this.$('devlist').querySelector('button')).focus({ preventScroll: true }); }
  first() { return this.$(this.state === 'lock' ? 'devpw' : 'devback'); }
  check() {
    const pw = this.$('devpw'), s = pw.value.trim().toLowerCase(); if (!s) return pw.focus(); if (mix(s) !== WORD) { this.say('Wrong password'); pw.focus(); pw.select(); return; }
    this.h.store.set('dev', WORD); pw.blur(); pw.value = ''; this.state = 'list'; this.focus();
  }
  // also while something is being made ready: then he simply does not go there. Not in the last moment, when he is already on his way
  back() { if (this.state === 'go') return; this.n++; this.menu.open(''); }

  async jump(k) {
    if (this.state !== 'list') return; const A = window.aero, S = A.story(), B = this.menu.B, my = ++this.n, last = k >= FIGHT, at = last ? 16 : k;
    try {
      if (B.contains('play')) A.toMenu(); this.menu.open('dev'); this.state = 'wait'; if (B.contains('nav')) this.$('devback').focus(); await nap(60);
      if (k !== OWN) { A.load.full = true; try { await A.worlds(); if (last) await S.lastFight(); } finally { A.load.full = false; } } if (my !== this.n) return; this.state = 'go';
      if (k === OWN) { if (!this.restore(S)) { this.state = 'list'; this.back(); return; } } else this.aside(S, k ? { step: at, n: 0, has: HAS(at), code: CODE(at), ck: 'hill', seed: S.own.seed } : { step: 0, n: 0, has: {} });
      A.tale(); for (let i = 0; S.busy || !S.on; i++) { if (i > 1500) throw new Error('the story did not start'); await nap(60); }
      if (last) await this.fight(S, k === ENDING); else if (k > 0) this.place(A, S, k); B.remove('dev');
    } catch (e) { console.warn('dev tools', e); if (my !== this.n) return; if (B.contains('play')) B.remove('dev'); else { this.menu.open('dev'); this.say('That did not work. Try again'); } }
  }
  // the real progress is kept once, before the first jump, and stays kept until he goes back to it
  aside(S, own) { const s = this.h.store; if (!this.kept && s.get(KEPT, null) === null) { this.kept = structuredClone(S.own); s.set(KEPT, S.own); } S.own = own; }
  // says whether there is a story to go on with
  restore(S) { const s = this.h.store, was = s.get(KEPT, null) || this.kept; if (was) { S.own = structuredClone(was); S.keep(); s.set(KEPT, null); this.kept = null; } this.h.said(); return S.begun; }
  place(A, S, k) {
    if (k === 15) { S.go(15); if (A.trip.where === 'earth') A.trip.drop(); return; }
    if (k > 1 && k < 17) { let c = null; if (FROM[k]) { S.go(FROM[k]); c = S.own.camp; S.own.has = HAS(k); if (c) A.startAt(c[0], c[1] + 60); } S.go(k);        /* the next place is looked for from where he is: the rally in the desert, not on the hill */ if (c && !S.own.camp) S.own.camp = c; S.locks(); }
    const c = S.own.camp; if (c && k > 1) A.startAt(c[0], c[1] + 250);
  }
  // the fight with the king; for the ending film it is won at once
  async fight(S, won) {
    S.go(16); S.locks(); await S.duel(); if (!won) return; const B = S.boss; while (!B.cut) await nap(60); await nap(700); B.cut.t = B.cut.T; while (B.cut) await nap(60); await nap(300); B.end(0, -1);
  }
}
