// The younger kinds of errands: against the clock, a jump to be seen, things that flew away, a message through three mouths, a
// riddle, something to look at, blockheads to put down. quests.js asks each kind the same few questions:
// make(Q, m, from, r): is there such an errand here? · who(e): who waits for the next step · place(Q, e): where the mark points
// task(Q, e): what the display says · begin · update · event · hand(Q, m, e, o): {pages, pay, label} when it is done, null when it goes on
import { height, seaAt, castlesNear, giantsNear, giantHere, wildsNear, wildHere, castleAt, towerAt, cityMask, jumpsNear, lane, laneX } from './terrain.js';
import { RELIC } from './relicmap.js';
import { PLANS } from './castlemap.js';
import { ITEM, LIKE, TALE, ECHO, THING, RIDDLE, SIGHT } from './tales.js';
export const far = (a, c) => Math.hypot(a.x - c.x, a.z - c.z), at = (L, r) => L[Math.floor(r * L.length) % L.length], the = s => /^the /.test(s) ? s : 'the ' + s.replace(/^an? /, '');
export const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen'];
const R1 = Math.random, clock = s => { s = Math.max(0, Math.ceil(s)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; }, mix = L => { L = [...L]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R1() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
const HOT = { baker: ['pie', 'soup'], granny: ['soup', 'candle'], priest: ['candle', 'soup'], farmer: ['egg', 'soup'], king: ['ice', 'pie'], queen: ['ice', 'news'], woman: ['news', 'soup'], man: ['news', 'pie'], girl: ['egg', 'news'], child: ['egg', 'pie'], smith: ['candle', 'pie'], guard: ['news', 'soup'], elder: ['candle', 'egg'] };
const AGE = { soup: 'Before it is cold', pie: 'Before it is cold', ice: 'Before it melts', egg: 'Before it hatches', candle: 'Before it goes out', news: 'Before everybody knows' }, LATE = { soup: 'The soup is cold', pie: 'The pie is cold', ice: 'The ice is water now', egg: 'It has hatched', candle: 'The flame is out', news: 'Everybody knows by now' };
const FLOWN = { king: ['ideas', 'jokes'], queen: ['ideas', 'dreams'], elder: ['ideas', 'dreams'], smith: ['ideas', 'bugs'], priest: ['wishes', 'bugs'], child: ['wishes', 'dreams'], girl: ['wishes', 'bugs'], granny: ['dreams', 'jokes'], woman: ['dreams', 'wishes'], baker: ['ideas', 'jokes'], farmer: ['bugs', 'wishes'], man: ['jokes', 'bugs'], guard: ['jokes', 'dreams'] };
// where the way up a giant begins
const foot = c => { const d = RELIC[c.k].decks.find(d => d.h0 === 0), u = d ? d.u - Math.sin(d.a) * d.d / 2 : 0, v = d ? d.v - Math.cos(d.a) * d.d / 2 : 0; return { x: c.x + (u * c.c - v * c.s) * c.m, z: c.z - (u * c.s + v * c.c) * c.m }; };
const back = e => ({ title: `Go back to ${e.from.n}`, sub: e.from.p, prog: 1 });
const air = (x, z) => cityMask(x, z) < .01 && !castleAt(x, z) && !towerAt(x, z);

export const KIND = {
  // ---- against the clock ----
  hot: {
    make(Q, m, from, r) {
      const c = m.site.c, all = Q.towns(m), down = Q.world === 'hill' ? all.filter(q => q.z < c.z) : all, L = Q.fresh(down.length ? down : all).slice(0, 4); if (!L.length) return null; const to = at(L, r('to')), item = at(Q.other(HOT[m.kind] || HOT.man), r('it')), d = far(to, c); return { t: 'hot', item, from, to: Q.taker(to, LIKE[item], r('who')), c: to.id, step: 0, lim: Math.round(35 + d / 45) };
    },
    who: e => e.to, begin(Q, e) { e.left = e.lim; },
    task: (Q, e) => ({ title: `Bring ${the(ITEM[e.item])} to ${e.to.n}`, sub: e.cold ? `${LATE[e.item]}. Still: ${e.to.p}` : `${AGE[e.item]}: ${clock(e.left)}`, prog: e.cold ? 0 : Math.max(0, e.left / e.lim) }),
    update(Q, e, dt) {
      if (e.cold || Q.S.talk.open || !Q.h.playing()) return; const was = e.left; e.left = Math.max(0, (e.left ?? e.lim) - dt); if (Math.floor(was / 5) !== Math.floor(e.left / 5)) Q.keep(); if (e.left < 10 && Math.ceil(was) !== Math.ceil(e.left)) Q.h.snd.play('tick', .5, e.left < 4 ? 1.5 : 1);
      if (e.left <= 0) { e.cold = 1; Q.gT = 0; Q.keep(); Q.h.snd.play('hiss', .4); Q.h.note('Too late', LATE[e.item]); }
    },
    hand(Q, m, e, o) { const k = e.cold ? 0 : e.left / e.lim, X = TALE.hot; return { pages: Q.line(e.cold ? 'cold' : 'done', e, e.cold ? X.cold : X.done, o), pay: e.cold ? 1500 : 6000 + 100 * Math.round(40 * k), label: e.cold ? 'Better late than never' : 'In time' }; },
  },
  // ---- somebody wants to see something ----
  jump: {
    make(Q, m, from, r) {
      const c = m.site.c, v = r('v') < .38 ? 'flip' : 'air'; let p, k = 1;
      if (Q.world === 'green') { const G = giantsNear(c.x, c.z, 3200).filter(g => RELIC[g.k].decks.some(d => d.boost)).sort((a, b) => far(a, c) - far(b, c)).slice(0, 3); if (!G.length) return null; const g = at(G, r('at')); p = { ...foot(g), name: 'The way up, ' + g.name }; k = 3; }
      else { const J = jumpsNear(c.x, c.z - 1700, 1500).filter(j => j.H > 10).sort((a, b) => far(a, c) - far(b, c)).slice(0, 4); if (!J.length) return null; const j = at(J, r('at')); p = { x: j.x, z: j.z, name: 'A good ramp' }; k = 4 + Math.floor(r('k') * 3); }
      return { t: 'jump', v, k: v === 'flip' ? 1 : k, from, x: Math.round(p.x), z: Math.round(p.z), name: p.name, c: 0, step: 0, best: 0 };
    },
    who: e => e.step ? e.from : null, place: (Q, e) => ({ x: e.x, z: e.z, name: e.name }),
    task: (Q, e) => e.step ? { ...back(e), sub: 'Everybody saw it' } : e.v === 'flip' ? { title: 'Land a flip', sub: `${e.from.n} is watching`, prog: 0 } : { title: `Stay in the air for ${e.k} seconds`, sub: e.best ? `Best so far: ${e.best.toFixed(1)}` : `${e.from.n} is watching`, prog: Math.min(1, e.best / e.k) },
    event(Q, e, x) {
      if (e.step || x.t !== 'touch' || Q.h.bike.crashed) return; const h = Q.h, ok = e.v === 'flip' ? Math.abs(x.flips || 0) >= 1 : x.air >= e.k; e.best = Math.max(e.best || 0, Math.round(10 * (x.air || 0)) / 10); Q.gT = 0;
      if (ok) { e.step = 1; Q.keep(); h.snd.play('cheer', .5, 1.1); h.snd.play('chime', .5); h.note('They saw it', `${e.from.n} threw a hat`); } else if (x.air > 1.6 && Q.t - (e.nt ?? -9) > 8) { e.nt = Q.t; h.note('Not quite', e.v === 'flip' ? 'All the way round, please' : `${x.air.toFixed(1)} of ${e.k} seconds`); }
    },
    hand: (Q, m, e, o) => ({ pages: Q.line('done', e, TALE.jump.done, o), pay: e.v === 'flip' ? 6000 : 1500 * e.k, label: 'Seen and believed' }),
  },
  // ---- what flew away ----
  catch: {
    make(Q, m, from, r) { const v = at(FLOWN[m.kind] || ['ideas', 'wishes'], r('v')), n = 5 + Math.floor(r('n') * 4), c = m.site.c; return { t: 'catch', v, k: n, from, at: [Math.round(c.x), Math.round(c.z), Math.round(c.R || 120)], c: 0, step: 0, got: 0 }; },
    who: e => e.step ? e.from : null,
    begin(Q, e) {
      const [X, Z, R] = e.at, L = []; if (Q.world === 'hill') this.lay(e, L, X, Z - 640, e.k); else { const a0 = R1() * 6.28; for (let i = 0; L.length < e.k && i < 90; i++) { const a = a0 + i * .74, r = R + 36 + 12 * i, x = X + Math.sin(a) * r, z = Z + Math.cos(a) * r; if (seaAt(x, z) < .05 && !wildHere(x, z, 8) && !giantHere(x, z, 6)) L.push([Math.round(x), Math.round(z)]); } } e.P = L; e.k = L.length; e.got = 0; Q.fly = null;
    },
    // a string of them along a riding line, down the hill from (x, z)
    lay(e, L, x, z, n) { let i = lane(x, z).i; for (let j = 0; L.length < n && j < 60; j++) { const Z = z - 130 * j, X = laneX(i, Z) + 13 * Math.sin(j * .9); if (air(X, Z)) L.push([Math.round(X), Math.round(Z)]); else if (j % 9 === 8) i += L.length & 1 ? 1 : -1; } while (L.length < n) L.push([Math.round(x), Math.round(z - 90 * L.length)]); },
    left: e => (e.P || []).map((p, i) => ({ x: p[0], z: p[1], i })).filter(p => !(e.got >> p.i & 1)),
    place(Q, e) { const p = Q.h.bike.p, V = Q.h.bike.vel, hill = Q.world === 'hill', L = this.left(e).sort((a, b) => (far(a, p) + (hill && a.z > p.z + 20 ? 900 : 0)) - (far(b, p) + (hill && b.z > p.z + 20 ? 900 : 0)))[0]; return L && { x: L.x, z: L.z, name: `A lost ${THING[e.v][1]}`, k: L.i + 1 }; },
    task(Q, e) { const n = e.k - this.left(e).length; return e.step ? { ...back(e), title: `Bring the ${THING[e.v][0]} to ${e.from.n}` } : { title: `Catch the ${THING[e.v][0]}`, sub: `${n} of ${e.k}`, prog: n / e.k }; },
    // the ones left behind up the hill flutter on ahead of him. They like speed: they rise to a bike that comes close
    update(Q, e, dt) {
      if (e.step) return; const h = Q.h, b = h.bike, p = b.p, o = this.o ||= { x: p.x, y: p.y, z: p.z }, foot = b.free?.kind === 'foot', r = foot ? 3.4 : 11, F = this.list(Q, e); let L = this.left(e);
      if (Q.world === 'hill' && L.length && b.vel.z < -8 && !b.crashed && L.every(q => q.z > p.z + 260)) { const N = []; this.lay(e, N, p.x, p.z - 620, L.length); L.forEach((q, j) => { e.P[q.i] = N[j]; F[q.i].y = F[q.i].g = null; F[q.i].x = N[j][0]; F[q.i].z = N[j][1]; }); L = this.left(e); Q.gT = 0; Q.keep(); h.note('Further down', `The ${THING[e.v][0]} fluttered ahead`); }
      const X = p.x - o.x, Y = p.y - o.y, Z = p.z - o.z, l2 = X * X + Y * Y + Z * Z, jump = l2 > 1600;
      for (const q of L) { const f = F[q.i], D = Math.hypot(f.x - p.x, f.z - p.z); if (D > 150) continue; let y = this.y(f); if (!foot && !b.crashed) { const g = f.g ??= y; y = f.y += (Math.min(g + 260, Math.max(g, p.y + .6)) - y) * Math.min(1, dt * 7); if (D < 48) { const k = Math.min(1, dt * 3.4); f.x += (p.x - f.x) * k; f.z += (p.z - f.z) * k; } } if (D > 40 + r) continue; const t = jump || l2 < 1e-6 ? 1 : Math.min(1, Math.max(0, ((f.x - o.x) * X + (y - o.y) * Y + (f.z - o.z) * Z) / l2)), a = jump ? p : { x: o.x + X * t, y: o.y + Y * t, z: o.z + Z * t }; if (Math.hypot(f.x - a.x, f.z - a.z) > r || Math.abs(y - a.y) > (foot ? 4.5 : 11)) continue; e.got |= 1 << q.i; f.on = true; Q.gT = 0; const n = e.k - this.left(e).length; Q.keep(); h.snd.play('pickup', .7, .9 + .06 * n); h.snd.play('chime', .35, .8 + .09 * n); h.add(250, 5, null); h.fx()?.add(6, b.p.clone(), b.vel.clone().multiplyScalar(.8), .12, .6, 8, 5); if (n === e.k) { e.step = 1; Q.keep(); h.snd.play('magic', .6); h.note('All of them', `Bring the ${THING[e.v][0]} to ${e.from.n}`); } }
      o.x = p.x; o.y = p.y; o.z = p.z;
    },
    y: f => f.y ??= height(f.x, f.z) + 2.3,
    list(Q, e) { if (Q.fly?.no !== e.no) { Q.fly = Object.assign((e.P || []).map((p, i) => ({ x: p[0], z: p[1], y: null, got: e.got >> i & 1 ? 1 : 0, on: false })), { no: e.no }); } return Q.fly; },
    hand: (Q, m, e, o) => { Q.fly = null; return { pages: Q.line('done', e, TALE.catch.done, o), pay: 900 * e.k, label: 'All caught' }; },
  },
  // ---- a message through three mouths ----
  echo: {
    make(Q, m, from, r) { const c = m.site.c, F = m.site.P.folk, L = F.map((f, i) => i).filter(i => c.id + ':' + i !== m.id && !Q.act.some(e => Q.person(e)?.id === c.id + ':' + i)); if (L.length < 3) return null; const P = []; for (let j = 0; j < 3; j++) P.push(L.splice(Math.floor(r('p' + j) * L.length) % L.length, 1)[0]); return { t: 'echo', i: Q.deck.deal('echo', ECHO.length), from, P: P.map(i => Q.ref(c, i)), c: 0, step: 0 }; },
    who: e => e.P[Math.min(2, e.step)],
    task: (Q, e) => ({ title: `Tell ${e.P[Math.min(2, e.step)].n}`, sub: `'${ECHO[e.i % ECHO.length][Math.min(2, e.step)]}'`, prog: e.step / 3 }),
    async hand(Q, m, e, o) {
      const M = ECHO[e.i % ECHO.length], k = Math.min(2, e.step); if (k === 2) return { pages: [`'${M[3]}'`, M[4], M[5]], pay: 5000, label: 'Message delivered' }; Object.assign(o, { m: M[k + 1], n: e.P[k + 1].n }); e.step = k + 1; Q.gT = 0; Q.keep(); Q.h.snd.play('pickup', .4); await Q.say(m, Q.line('mid', e, TALE.echo.mid, o)); return null;
    },
  },
  // ---- a riddle: no way to go, only an answer to find ----
  riddle: {
    make: (Q, m, from) => ({ t: 'riddle', from, c: 0, step: 0 }), who: () => null, task: () => ({ title: 'A riddle', sub: '', prog: 0 }),
    // true when he has given an answer, whichever
    async quiz(Q, m, o) {
      const i = Q.deck.deal('riddle', RIDDLE.length), { q, a } = RIDDLE[i], L = mix(a), r = await Q.say(m, Q.fill(q.join(' '), o), L); if (r < 0 || r === undefined) return false; const ok = L[r] === a[0], e = { t: 'riddle', from: Q.refOf(m) }; o.i = a[0]; if (!ok) Q.h.snd.play('thud', .4, 1.3); await Q.say(m, Q.odd(m, Q.line(ok ? 'right' : 'wrong', e, ok ? TALE.riddle.right : TALE.riddle.wrong, o), 'done')); Q.pay(e, m, ok ? 2500 : 300, ok ? 'Riddle solved' : 'A brave try'); return true;
    },
  },
  // ---- eyes on loan ----
  look: {
    make(Q, m, from, r) {
      const c = m.site.c; if (Q.world === 'green') { const O = Q.own.g || '', L = giantsNear(c.x, c.z, 3600).sort((a, b) => far(a, c) - far(b, c)).slice(0, 7), N = L.filter(g => !O.includes(g.kind)), g = at((N.length ? N : L).slice(0, 4), r('at')); if (!g) return null; return { t: 'look', v: g.kind, from, x: Math.round(g.x), z: Math.round(g.z), R: Math.round(g.R * 1.1 + 16), name: 'Something big', c: 0, step: 0 }; }
      const all = castlesNear(c.x, c.z, 9500).filter(q => q.id !== c.id).sort((a, b) => far(a, c) - far(b, c)), L = Q.fresh(all).slice(0, 4), q = at(L, r('at')); return q ? { t: 'look', v: PLANS[q.k].id, from, p: q.name, x: Math.round(q.x), z: Math.round(q.z), R: 210, name: q.name, c: q.id, step: 0 } : null;
    },
    who: e => e.step ? e.from : null, place: (Q, e) => ({ x: e.x, z: e.z, name: e.name }), begin(Q, e) { if (!e.p) Q.own.g = [e.v, ...(Q.own.g || '').split(' ')].slice(0, 6).join(' ').trim(); },
    task: (Q, e) => e.step ? { ...back(e), sub: 'Tell them what you saw' } : { title: e.p ? `Look at ${e.p}` : 'Look at the big thing', sub: `${e.from.n} wants to know everything`, prog: 0 },
    update(Q, e) { const p = Q.h.bike.p; if (e.step || !Q.h.playing() || Math.hypot(e.x - p.x, e.z - p.z) > e.R) return; e.step = 1; Q.gT = 0; Q.keep(); Q.h.snd.play('chime', .5); Q.h.note('Take a good look', `${e.from.n} will ask about it`); },
    text: (e, n) => `Tell ${n} about it`,
    async hand(Q, m, e, o) {
      const X = TALE.look, W = Object.keys(SIGHT).slice(e.p ? 11 : 0, e.p ? 17 : 11), A = mix([SIGHT[e.v], ...mix(W.filter(k => k !== e.v)).slice(0, 2).map(k => SIGHT[k])]), r = await Q.say(m, Q.line('back', e, X.back, o), A); if (r < 0 || r === undefined) return null; const ok = A[r] === SIGHT[e.v]; return { pages: Q.line(ok ? 'done' : 'wrong', e, ok ? X.done : X.wrong, o), pay: ok ? 6000 : 1500, label: ok ? 'Eyes on loan' : 'Nice try' };
    },
  },
  // ---- blockheads to put down, anywhere ----
  hunt: {
    make(Q, m, from, r) { if (Q.world !== 'green' || !this.near(Q, m.site.c)) return null; return { t: 'hunt', k: 6 + 2 * Math.floor(r('k') * 5), from, c: 0, step: 0, n: 0 }; },
    near: (Q, p) => wildsNear(p.x, p.z, 6500).filter(q => q.kind !== 'grey' && !Q.S.wilds.state(q).clean).sort((a, b) => far(a, p) - far(b, p))[0],
    who: e => e.step ? e.from : null,
    place(Q, e) { const p = Q.h.bike.p, H = Q.S.wilds.here; if (H && !H.c.st.clean) { const z = H.dead.filter(z => z.hp > 0).sort((a, b) => far(a, p) - far(b, p))[0]; if (z) return { x: z.x, z: z.z, name: 'Blockhead', k: 'z' }; } const c = this.near(Q, p); return c ? { x: c.x, z: c.z, name: c.name, k: c.id } : null; },
    task: (Q, e) => e.step ? { ...back(e), sub: 'Tell them how it sounded' } : { title: `Put down ${e.k} blockheads`, sub: `${e.n} of ${e.k}`, prog: e.n / e.k },
    felled(Q, e, n) { if (e.step) return; e.n = Math.min(e.k, e.n + n); Q.gT = 0; if (e.n >= e.k) { e.step = 1; Q.h.snd.play('chime', .6); Q.h.note('That is enough', `${e.from.n} can sleep again`); } Q.keep(); },
    hand: (Q, m, e, o) => ({ pages: Q.line('done', e, TALE.hunt.done, o), pay: 700 * e.k, label: 'Blockheads down' }),
  },
};
// the lights with the wings, drawn by the pickup painter of camp.js. Made the first time something flies away
export class Lights {
  constructor(near) { this.near = near; this.L = null; }
  update(Q, dt) {
    const e = Q.world && Q.act.find(e => e.t === 'catch' && !e.step && e.P && (e.w || 'green') === Q.world) || (Q.fly?.some(f => f.on && f.got < 1) ? { no: Q.fly.no, P: null } : null); if (!e && !this.on) return; if (!this.L) { this.L = {}; import('./camp.js').then(m => { this.L.I = new m.Ideas(this.near); }).catch(err => console.warn('lights', err)); } const I = this.L.I; if (!I) return;
    const p = Q.h.bike.p, O = this.O ||= []; O.length = 0; if (e) for (const [i, f] of (e.P ? KIND.catch.list(Q, e) : Q.fly).entries()) { if (f.on && f.got < 1) f.got = Math.min(1, f.got + dt * 2.6); if (f.got >= 1 || Math.hypot(f.x - p.x, f.z - p.z) > 2600) continue; const w = this.W ||= []; const q = w[i] ||= {}; q.x = f.x; q.z = f.z; q.y = KIND.catch.y(f) + .45 * Math.sin(Q.t * 1.7 + i * 2); q.got = f.got; O.push(q); }
    this.on = O.length > 0; I.mesh.visible = this.on; I.update(dt, Q.h.org(), O);
  }
}
