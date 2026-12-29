// Errands: who has something to ask, what is under way, where it leads, and what is said. People and places are the ones of the
// world itself, so every errand leads to somebody who really stands there. Kept between rides. The older kinds (free, colour, crown,
// oath, bring, fetch) live here, the younger ones in errands.js; every word is dealt by deck.js, so that nothing repeats soon.
import * as T from '../vendor/three.module.min.js';
import { wildsNear, castlesNear, height } from './terrain.js';
import { WILD, outWild } from './wildmap.js';
import { KINDS } from './folk.js';
import { court } from './court.js';
import { Deck, recent } from './deck.js';
import { KIND, Lights, WORD, far, at, the } from './errands.js';
import { MEN, WOMEN, KINGS, QUEENS, ITEM, GOODS, LIKE, SOURCE, CHAT, ANY, HERE, AFTER, STATUE, TALE, WEIRD, LATER, NO, FOUND, THING, ECHO } from './tales.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = id => document.getElementById(id), hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }, R1 = Math.random;
const PAY = { free: 15000, colour: 15000, crown: 12000, bring: 5000, fetch: 8000, oath: 25000 }, LABEL = { free: 'A village freed', colour: 'Colour brought back', crown: 'Crown returned', bring: 'Delivered', fetch: 'Brought back', oath: 'Word kept' }, MAX = 4;
// how gladly who asks for what
const GLAD = { main: { free: 4, colour: 2.4, crown: 2.4, oath: 3, hunt: 2, look: 2, hot: 1.6, catch: 1.6, jump: 1.4, echo: 1, riddle: 1, bring: 1, fetch: 1 }, folk: { bring: 1.6, fetch: 1.8, hot: 1.8, catch: 1.8, jump: 1.8, echo: 1.8, look: 1.4, hunt: 1.6, riddle: 1.3 }, kid: { fetch: 1.4, hot: .8, catch: 2.4, jump: 2.4, echo: 1.4, look: 1.4, riddle: 1.8, bring: 1 } };
const plan = c => c.kind === 'castle' ? court(c) : WILD[c.k], kindOf = (r, i) => r === 'woman' && i % 3 === 2 ? 'granny' : r, spun = e => ({ x: e.x, z: e.z, yaw: e.yaw, c: Math.cos(e.yaw), s: Math.sin(e.yaw) });
export class Quests {
  // h: the helpers of saga.js, S: the saga itself
  constructor(h, S) { this.h = h; this.S = S; this.all = h.store.get('tales', {}); this.t = 0; this.sig = 0; this.label = null; this.deck = new Deck(() => this.own.d); this.lights = new Lights(S.near); }
  get own() { const k = 's' + this.h.seed(); if (this.ok === k && this.all[k]) return this.all[k]; const o = this.all[k] ||= { act: [], n: {}, sum: 0 }; o.n ||= {}; o.d ||= {}; o.of ||= {}; o.k ||= []; o.act = (o.act || []).filter(e => e && e.from && TALE[e.t]); this.ok = k; return o; }
  keep() { this.h.store.set('tales', this.all); }
  get act() { return this.own.act; }
  get world() { const w = this.h.trip()?.where; return w === 'bliss' || w === 'grow' ? 'green' : w === 'earth' ? 'hill' : ''; }

  // ---- who is who ----
  name(id, kind) { const r = hash(this.h.seed() + '*' + id), w = KINDS[kind]?.woman; return kind === 'king' ? 'King ' + at(KINGS, r) : kind === 'queen' ? 'Queen ' + at(QUEENS, r) : kind === 'granny' ? 'Granny ' + at(WOMEN, r) : at(w ? WOMEN : MEN, r); }
  plate(m) { const n = this.name(m.id, m.kind); return /elder|priest|smith|baker|guard|farmer/.test(m.kind) ? `${n} the ${m.kind}` : n; }
  ref(c, i) { const f = plan(c).folk[i], kind = kindOf(f.role, i), p = outWild(c, f.u, f.v), id = c.id + ':' + i; return { id, n: this.name(id, kind), p: c.name, x: p.x, z: p.z, k: kind }; }
  refOf(m) { return { id: m.id, n: this.name(m.id, m.kind), p: m.site.c.name, x: m.home.x, z: m.home.z, k: m.kind }; }
  // where somebody stands right now, if his place is there
  man(q) { return this.S.wilds.sites?.get(q.id.slice(0, q.id.lastIndexOf(':')))?.men.find(m => m.id === q.id); }
  say(m, pages, ch) { this.S.fight.quiet = true; const c = m?.site?.c; return this.S.talk.say(m, m ? this.plate(m) : 'The stone', pages, ch, c?.kind || 'grey'); }

  // ---- words ----
  fill(L, o) { return [].concat(L).map(s => s.replace(/\{(\w)\}/g, (_, k, i) => { const x = String(o[k] ?? ''); return k === 'm' ? x : !i || /[.!?]'? $/.test(s.slice(0, i)) ? x.charAt(0).toUpperCase() + x.slice(1) : x.replace(/^The /, 'the '); })); }
  // one more line about something, never the one of last time. X: a list, or lists by thing
  line(how, e, X, o) { const by = !Array.isArray(X), k = e.v || e.item; if (by) X = X[k] || Object.values(X)[0]; return this.fill(this.deck.line(`${e.t}.${how}${by ? '.' + k : ''}`, X), o); }
  // what stands for {h} {a} {q}: this place, somebody from here, a place near by
  about(m) { const s = m.site, L = (s.men || []).filter(q => q.id !== m.id && !q.grey && !(q.pop < 1)), a = L.length ? L[Math.floor(R1() * L.length)] : null, Q = this.near(m), q = Q.length ? Q[Math.floor(R1() * Math.min(3, Q.length))].name : 'the next valley'; return { h: s.c.name, a: a ? this.name(a.id, a.kind) : 'my neighbour', q }; }
  near(m) { return this.towns(m); }
  // everybody has something to say about how those zombies look: one more page
  odd(m, pages, how) { const hill = this.world === 'hill', L = hill ? WEIRD.hill : WEIRD[how]; if (!L || pages.length > 3 && how !== 'ask' || R1() > (hill ? .5 : { go: .6, wait: .7 }[how] ?? 1)) return pages; return [...pages, this.deck.line('w.' + (hill ? 'hill' : how), L)]; }
  // the joke stands before the last page, so that the question stays the last thing asked
  gossip(m, pages) { const L = this.odd(m, pages, 'ask'), j = L.length > pages.length ? L.pop() : null; if (j) L.splice(Math.max(1, L.length - 1), 0, j); return L; }
  words(e) { const to = e.t === 'echo' ? e.P[Math.min(2, e.step)] : e.to; return { n: to?.n || e.from.n, p: e.p || to?.p || e.from.p, i: e.item ? ITEM[e.item] : 'it', j: e.item ? the(ITEM[e.item]) : 'it', k: WORD[e.k] || String(e.k ?? ''), w: THING[e.v]?.[0] || 'things', m: e.t === 'echo' ? ECHO[e.i % ECHO.length][Math.min(2, e.step)] : '' }; }

  // ---- what is there to do from here ----
  towns(m) { const c = m.site.c, W = this.S.wilds, L = this.world === 'green' ? wildsNear(c.x, c.z, 9000).filter(q => q.kind === 'village' && W.state(q).clean) : castlesNear(c.x, c.z, 9500); return L.filter(q => q.id !== c.id).sort((a, b) => far(a, c) - far(b, c)); }
  // rather not where he has just been sent, rather not the same thing again
  fresh(L) { const P = this.own.p || [], N = L.filter(q => !P.includes(q.id)); return N.length ? N : L; }
  other(L) { const P = this.own.i || [], N = L.filter(q => !P.includes(q)); return N.length ? N : L; }
  taker(c, like, r) { const F = plan(c).folk, C = F.map((f, j) => j).filter(j => like.test(kindOf(F[j].role, j))); return this.ref(c, C.length ? at(C, r) : Math.floor(r * F.length) % F.length); }
  // does he have something to ask? Cheap, for the sign over his head
  asks(m) { if (m.grey || m.pop < 1 || !this.world || this.act.length >= MAX || this.act.some(e => e.from.id === m.id)) return false; const n = this.own.n[m.id] || 0; return /elder|king|queen/.test(m.kind) ? n < 60 : n < 5 && hash(this.h.seed() + m.id + '#' + n) <= .38; }
  // what he asks for. The same person asks the same thing until it is done; the next one asks for something else than the last three
  offer(m) {
    if (!this.asks(m)) return null; const O = this.own, n = O.n[m.id] || 0, mem = O.of[m.id]; if (mem && mem.n === n && mem.w === this.world && this.still(mem.q, m)) return mem.q; const main = /elder|king|queen/.test(m.kind), key = this.h.seed() + m.id + '#' + n, r = s => hash(key + s), G = GLAD[main ? 'main' : /child|girl/.test(m.kind) ? 'kid' : 'folk'];
    const L = Object.keys(G).map(t => ({ t, k: Math.pow(r('kind' + t), 1 / G[t]), old: O.k.indexOf(t) })).sort((a, b) => b.k - a.k), late = L.filter(q => q.old >= 0 && q.old < 3).sort((a, b) => b.old - a.old), order = [...L.filter(q => q.old < 0 || q.old > 5), ...L.filter(q => q.old > 2 && q.old < 6), ...late];
    for (const { t } of order) { const q = this.make(t, m, r); if (!q) continue; O.of[m.id] = { n, w: this.world, q, no: O.on = (O.on || 0) + 1 }; O.k = recent(O.k, t, 7); if (q.item) O.i = recent(O.i, q.item, 7); if (q.c) O.p = recent(O.p, q.c, 3); const K = Object.keys(O.of); if (K.length > 16) delete O.of[K.sort((a, b) => O.of[a].no - O.of[b].no)[0]]; this.keep(); return q; } return null;
  }
  // an offer nobody took: does it still make sense?
  still(q, m) { if (this.act.some(e => e.t === q.t && (q.c ? e.c === q.c : KIND[q.t] || q.t === 'oath'))) return false; if (!/free|colour|crown/.test(q.t)) return true; const c = wildsNear(q.x, q.z, 60).find(c => c.id === q.c), s = c && this.S.wilds.state(c); return !!s && (q.t === 'free' ? !s.clean : q.t === 'crown' ? s.relic : !(s.life > 0)); }
  make(t, m, r) {
    const from = this.refOf(m), c = m.site.c, green = this.world === 'green', W = this.S.wilds, has = this.act.some(e => e.t === t); if (KIND[t]) return has ? null : KIND[t].make(this, m, from, r);
    if (t === 'oath') return green || m.kind !== 'king' || has ? null : { t, from, c: 0, step: 0 };
    if (/free|colour|crown/.test(t)) { if (!green) return null; const q = wildsNear(c.x, c.z, 9000).filter(q => !this.act.some(e => e.c === q.id) && (t === 'free' ? q.kind === 'village' && !W.state(q).clean : t === 'crown' ? q.kind === 'ruin' && W.state(q).relic : q.kind === 'grey' && !(W.state(q).life > 0))).sort((a, b) => far(a, c) - far(b, c))[0]; return q ? { ...this.site(t, from, q), ...(t === 'colour' ? { item: 'jar' } : {}) } : null; }
    const L = this.fresh(this.towns(m)).slice(0, 5); if (!L.length) return null; const to = at(L, r('to' + t));
    if (t === 'bring') { const item = at(this.other(GOODS[m.kind] || ['letter']), r('it')); return { t, item, from, to: this.taker(to, LIKE[item], r('who')), c: to.id, step: 0 }; }
    const F = plan(to).folk, can = Object.keys(SOURCE).filter(i => F.some((f, j) => SOURCE[i].test(kindOf(f.role, j)))); if (!can.length) return null; const item = at(this.other(can), r('f')); return { t, item, from, to: this.taker(to, SOURCE[item], r('who')), c: to.id, step: 0 };
  }
  site(t, from, c) { return { t, from, c: c.id, p: c.name, x: c.x, z: c.z, k: c.k, yaw: c.yaw, step: 0 }; }
  // who is waiting for this errand's next step?
  person(e) { return KIND[e.t] ? KIND[e.t].who(e) : e.t === 'bring' || e.t === 'free' && e.step === 1 ? e.to : e.t === 'fetch' ? e.step ? e.from : e.to : (e.t === 'crown' || e.t === 'oath') && e.step ? e.from : null; }
  here(e, w = this.world) { return e.t === 'oath' ? !e.step || w === 'hill' : (e.w || 'green') === w; }
  // the errand the mark belongs to: the newest one that can be done in this world (a word given to a king has no place: it comes last)
  get now() { const L = this.act, w = this.world, n = L.length; if (!n || !w) return null; let lost = null; for (let i = 0; i < n; i++) { const e = L[n - 1 - ((this.sel || 0) + i) % n]; if (!this.here(e, w)) continue; if (e.t !== 'oath' || e.step) return e; lost ||= e; } return lost; }
  // where an errand leads next: { x, z, name, k }, or null
  place(e) {
    const q = this.person(e); if (q) { const m = this.man(q); return { x: m?.x ?? q.x, z: m?.z ?? q.z, name: `${q.n}, ${q.p}` }; } if (KIND[e.t]) return KIND[e.t].place?.(this, e) || null;
    if (e.t === 'crown') { const r = WILD[e.k].relic, p = outWild(spun(e), r.u, r.v); return { x: p.x, z: p.z, name: 'The crown, ' + e.p }; } if (e.t === 'colour') { const p = outWild(spun(e), 0, -8); return { x: p.x, z: p.z, name: 'The bowl, ' + e.p }; } if (e.t !== 'free') return null;
    const s = this.S.wilds.here, N = s?.c.id === e.c && this.tear(s); return N ? { x: N.x, z: N.z, name: 'Close the tear', k: N.x | 0 } : { x: e.x, z: e.z, name: 'Free ' + e.p };
  }
  tear(s) { const p = this.h.bike.p; return s.c.st.nests.map((n, i) => n > 0 ? s.nestAt(i) : null).filter(Boolean).sort((a, b) => far(a, p) - far(b, p))[0]; }
  // what the display says about an errand: { title, sub, prog 0..1 }
  told(e) {
    if (KIND[e.t]) return KIND[e.t].task(this, e); const q = this.person(e), i = e.item && the(ITEM[e.item]);
    if (e.t === 'free') { if (e.step) return { title: `Talk to ${e.to.n}`, sub: `${e.p} is free`, prog: 1 }; const s = this.S.wilds.here, N = s?.c.id === e.c && s.c.st.nests, l = N ? N.filter(n => n > 0).length : 0; return { title: `Free ${e.p}`, sub: l ? `${l === 1 ? 'One tear' : l + ' tears'} left` : 'The dead have taken it', prog: N ? 1 - l / N.length : 0 }; }
    if (e.t === 'colour') return { title: 'Pour out the jar of colour', sub: `The bowl in ${e.p}`, prog: 0 }; if (e.t === 'crown') return e.step ? { title: `Bring the crown to ${e.from.n}`, sub: e.from.p, prog: .5 } : { title: 'Find the lost crown', sub: `On the altar in ${e.p}`, prog: 0 };
    if (e.t === 'oath') return e.step ? { title: `Go back to ${e.from.n}`, sub: `Your word is kept. ${e.from.p}`, prog: 1 } : { title: 'Free a village in the green world', sub: this.world === 'green' ? `You gave ${e.from.n} your word` : 'Through a portal, past the stars', prog: 0 };
    return e.t === 'fetch' && !e.step ? { title: `Get ${ITEM[e.item]} from ${q.n}`, sub: q.p, prog: 0 } : { title: `Bring ${i} to ${q.n}`, sub: q.p, prog: e.t === 'fetch' ? .5 : 0 };
  }
  // an errand is under way, but its place may not be in this world: what there is to say about it
  task() { const e = this.now; if (e) return this.told(e); const L = this.act, q = L[L.length - 1]; return q && this.world ? { ...this.told(q), sub: this.world === 'hill' ? 'In the green world, past the stars' : 'Back on the endless hill' } : null; }
  // where the mark points
  goal() {
    const own = this.h.story?.()?.goal(); if (own) return this.aim(own); const e = this.now; if (!e) return this.spot(); if (!(this.gT > this.t) || this.gE !== e) { this.gT = this.t + .4; this.gE = e; const g = this.place(e); if (g) { g.id = 'e' + (e.no || 0) + e.step + (g.k || ''); g.kind = 'errand'; g.y = height(g.x, g.z); Object.assign(g, this.told(e)); } this.g = g; } if (this.g) return this.aim(this.g);
    const s = this.spot(); return s && Object.assign(s, this.told(e));
  }
  // nothing under way: the nearest place worth a visit in the green world, and in a haunted one the nearest rot
  spot() {
    if (this.world !== 'green' || !this.S.ready) return null; const p = this.h.bike.p, W = this.S.wilds, H = W.here; if (this.sT > this.t) return this.sp && this.aim(this.sp); this.sT = this.t + .8; let g = null;
    if (H) { if (!H.c.st.clean && H.c.kind !== 'grey') { const N = this.tear(H), l = H.c.st.nests.filter(n => n > 0).length; if (N) g = { x: N.x, z: N.z, name: 'Close the tear', id: 'n' + (N.x | 0), title: `Free ${H.c.name}`, sub: `${l === 1 ? 'One tear' : l + ' tears'} left`, prog: 1 - l / H.c.st.nests.length }; } }
    else { const b = this.h.bike, V = b.vel, s = Math.hypot(V.x, V.z), was = this.sp?.town; let m = 1e9; for (const c of wildsNear(p.x, p.z, 6500)) { const st = W.state(c), done = c.kind === 'grey' ? st.life > 0 : st.clean, seen = this.S.seen?.[c.id]; if (done && seen) continue; const d = far(c, p), k = d * (s > 6 ? 1 + .95 * (1 - ((c.x - p.x) * V.x + (c.z - p.z) * V.z) / (s * Math.max(d, 1))) : 1) + (c.kind === 'village' ? 0 : 900) + (seen ? 2500 : 0) - (c.id === was ? 700 : 0); if (k < m) { m = k; g = { x: c.x, z: c.z, name: c.name, id: 's' + c.id, town: c.id, spot: true, title: `Ride to ${c.name}`, sub: c.kind === 'ruin' ? 'An old world under the leaves' : c.kind === 'grey' ? 'Somebody took its colours' : done ? 'People live there' : 'The dead have taken it' }; } } }
    if (g) { g.kind = 'errand'; g.y = height(g.x, g.z); } this.sp = g; return g && this.aim(g);
  }
  aim(g) { const p = this.h.bike.p; g.d = Math.hypot(g.x - p.x, g.z - p.z); g.from = this.gf?.id === g.id ? this.gf.d : (this.gf = { id: g.id, d: Math.max(g.d, 300) }).d; return g; }

  // ---- what lies within reach of his hand ----
  find() {
    const b = this.h.bike, w = b.free?.kind === 'foot' ? b.free : null; if (w && !w.jump) { const s = this.h.story?.()?.find(b.p); if (s) return s; } if (!w || w.jump || !this.S.ready || !this.world || this.S.fight.held) return null; const p = b.p, W = this.S.wilds; let best = null, m0 = 2.7;
    for (const s of W.sites.values()) { if (s.d > s.c.R + 20) continue; for (const m of s.men) { if (m.pop < 1) continue; const d = Math.hypot(m.x - p.x, m.z - p.z), y = Math.abs(m.y - (p.y - .55)); if (y > 1.8 || d > m0) continue; const e = this.waits(m), n = this.name(m.id, m.kind); m0 = d; best = { m, e, text: m.grey ? 'Look' : e && e.item && !(e.t === 'fetch' && !e.step) ? `Give ${n} ${the(ITEM[e.item])}` : e && KIND[e.t]?.text?.(e, n) || `Talk to ${n}` }; }
      const r = s.P.relic; if (!r) continue; const q = outWild(s.c, r.u, r.v), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 3.9) continue; if (s.c.kind === 'ruin' && s.c.st.relic && (!best || d < m0 + 1)) best = { crown: s, text: 'Take the crown' }; if (s.c.kind === 'grey' && !(s.c.st.life > 0)) { const e = this.act.find(e => e.t === 'colour'); best = { bowl: s, e, text: e ? 'Pour out the colour' : 'Look into the bowl' }; } }
    return best;
  }
  waits(m) { return this.act.find(e => this.person(e)?.id === m.id && this.here(e)); }
  touch() { const f = this.f; if (!f || this.S.talk.open || this.S.talk.last > performance.now() - 250) return false; if (f.talk) f.talk(); else if (f.m) this.meet(f.m, f.e); else if (f.crown) this.crown(f.crown); else if (f.bowl) f.e ? this.pour(f.bowl, f.e) : this.dry(); return true; }

  // ---- talking ----
  async meet(m, e) {
    if (m.grey) { await this.say(m, STATUE); return; } const o = this.about(m), h = this.h; if (e) return this.hand(m, e, o);
    const mine = this.act.find(q => q.from.id === m.id); if (mine) { Object.assign(o, this.words(mine)); await this.say(m, this.odd(m, this.line('wait', mine, TALE[mine.t].wait, o), 'wait')); return; }
    const q = this.offer(m); if (q) {
      const X = TALE[q.t], K = KIND[q.t]; Object.assign(o, this.words(q)); m.sign = 0; const pages = q.t === 'look' && q.p ? this.line('hill', { t: q.t }, X.hill, o) : this.line('ask', q, X.ask, o), r = await this.say(m, this.gossip(m, pages), [this.deck.line('yes.' + q.t, X.yes), this.deck.line('no', NO)]);
      if (r === 1) { await this.say(m, this.fill(this.deck.line('later', LATER), o)); this.keep(); return; } if (r !== 0) return; if (q.t === 'riddle') { if (await K.quiz(this, m, o)) delete this.own.of[m.id]; this.keep(); return; }
      delete this.own.of[m.id]; q.w = this.world; q.no = ++this.own.sum; this.act.push(q); this.sel = 0; this.gT = 0; K?.begin?.(this, q, m); this.keep(); h.snd.play('pickup', .5); m.once = 'bow'; m.t = 0; if (q.item && q.t !== 'fetch') h.note('You carry', ITEM[q.item]); if (q.t === 'crown' && this.own.crown) { q.step = 1; q.item = 'crown'; }
      Object.assign(o, this.words(q)); const go = this.line('go', q, X.go, o); await this.say(m, q.t === 'hot' ? go : this.odd(m, go, 'go')); return;
    }
    if (this.own.crown && /elder|king|queen/.test(m.kind)) { this.own.crown = 0; await this.say(m, this.fill(this.deck.line('found', FOUND), o)); this.pay({ t: 'crown' }, m); return; }
    // small talk: out of the packs of his trade, of anybody, of this world, and of a village that owes him everything
    const w = this.world === 'hill' ? 'hill' : 'green', k = CHAT[m.kind] ? m.kind : 'man', P = [['c.' + k, CHAT[k], 3.2], ['any', ANY], ['in.' + w, HERE[w], 1.4]]; if (m.site.c.st?.hero) P.push(['after', AFTER, 2.4]); const L = this.fill(this.deck.line(P), o); this.keep(); await this.say(m, L); m.wv = 1.4;
  }
  async hand(m, e, o) {
    const X = TALE[e.t], h = this.h, K = KIND[e.t]; Object.assign(o, this.words(e)); if (K) { const r = await K.hand(this, m, e, o); if (!r) { this.keep(); return; } this.drop(e); h.snd.play('pickup', .5); await this.say(m, this.odd(m, this.fill(r.pages, o), 'done')); this.pay(e, m, r.pay, r.label); return; }
    if (e.t === 'fetch' && !e.step) { o.n = e.from.n; await this.say(m, this.odd(m, this.line('give', e, X.give, o), 'done')); e.step = 1; this.gT = 0; this.keep(); h.snd.play('pickup', .6); h.note('You carry', ITEM[e.item]); m.once = 'bow'; m.t = 0; return; }
    if (e.t === 'crown') this.own.crown = 0; this.drop(e); h.snd.play('pickup', .5); await this.say(m, this.odd(m, this.line('done', e, X.done, o), e.t === 'free' ? 'free' : 'done')); this.pay(e, m);
  }
  drop(e) { const i = this.act.indexOf(e); if (i >= 0) this.act.splice(i, 1); this.gT = 0; this.g = null; }
  pay(e, m, n = PAY[e.t], label = LABEL[e.t]) { const h = this.h, O = this.own; if (e.from) O.n[e.from.id] = (O.n[e.from.id] || 0) + 1; O.done = (O.done || 0) + 1; this.keep(); h.snd.play('chime', .7); h.add(n, 30, label); h.slam(label, n.toLocaleString('en') + ' points', 'hot', 2200); m.joy = 3.5; const p = v(m.x, m.y + 1.6, m.z); h.fx()?.add(6, p, v(0, 3, 0), .14, .8, 10, 5); }

  // ---- things ----
  crown(s) { const c = s.c, h = this.h, w = outWild(c, s.P.relic.u, s.P.relic.v), p = v(w.x, c.y + s.P.relic.y + .5, w.z); c.st.relic = false; this.S.wilds.keep(c); h.snd.play('pickup', .8); h.snd.play('chime', .6, .8); h.fx()?.add(6, p, v(0, 3, 0), .16, .9, 16, 7); h.add(3000, 16); h.slam('The lost crown', 'Somebody will be glad to see it', 'hot', 2600); const e = this.act.find(e => e.t === 'crown' && e.c === c.id) || this.act.find(e => e.t === 'crown' && !e.step); if (e) { e.step = 1; e.item = 'crown'; } this.own.crown = 1; this.gT = 0; this.keep(); }
  pour(s, e) { const c = s.c, h = this.h, w = outWild(c, 0, -8), p = v(w.x, c.y + 1.9, w.z); c.st.life = .01; c.st.wave = 1; this.S.wilds.keep(c); this.drop(e); const O = this.own; O.n[e.from.id] = (O.n[e.from.id] || 0) + 1; this.keep(); h.snd.play('magic', 1); h.snd.play('whoosh', .8, .6); h.snd.play('chime', .7, .8); h.shake(.5); h.flash(.55); h.kick(1); for (let i = 0; i < 5; i++) h.fx()?.add([6, 8, 1, 6, 8][i], p, v(0, 7 + 2 * i, 0), .18, 2, 18, 11); h.add(PAY.colour, 40, LABEL.colour); setTimeout(() => h.slam('The colour returns', c.name + ' wakes up', 'hot', 3600), 900); setTimeout(() => h.snd.play('cheer', .7), 2300); }
  async dry() { const g = this.S.wilds.list.length ? wildsNear(this.h.bike.p.x, this.h.bike.p.z, 9000).filter(q => q.kind === 'village' && this.S.wilds.state(q).clean)[0] : null; await this.say(null, ['The bowl is dry. Letters are cut into the rim:', '"What was taken as light comes back as a gift. Ask the old ones where people still laugh."', ...(g ? [`People still laugh in ${g.name}.`] : [])]); }
  freed(s) { const c = s.c; c.st.hero = 1; for (const e of this.act) { if (e.t === 'free' && e.c === c.id) { const i = Math.max(0, s.P.folk.findIndex(f => f.role === 'elder')); e.to = this.ref(c, i); e.step = 1; } if (e.t === 'oath' && !e.step) { e.step = 1; setTimeout(() => this.h.note('Word kept', `${e.from.n} will want to hear this`), 4200); } } this.gT = 0; this.keep(); }
  // everything the bike does is told here too: { t: 'touch', air, flips ... }
  event(x) { if (this.world) for (const e of [...this.act]) if (this.here(e)) KIND[e.t]?.event?.(this, e, x); }
  // blockheads that fell since the last look: saga.js counts them in a row and starts again after a pause
  count() { const n = this.S.fight?.fell || 0, t = this.S.fellT || 0, was = this.fl ||= { n, t }, k = t > was.t + .001 ? n > was.n ? n - was.n : n : 0; was.n = n; was.t = t; return k; }

  update(dt) {
    this.t += dt; const T0 = this.S.talk; if (T0.open) { const b = this.h.bike; if (b.free?.kind !== 'foot' || !this.world) T0.end(-1, false); } this.S.fight.quiet = T0.open; this.f = T0.open || !this.h.playing() ? null : this.find(); const x = this.f?.text || null; if (x !== this.label) { this.label = x; $('ask3').classList.toggle('on', !!x); document.body.classList.toggle('near', !!x); if (x) $('askt3').textContent = x; }
    const fell = this.count(); if (this.world && this.act.length) for (const e of [...this.act]) { const K = KIND[e.t]; if (!K || !this.here(e)) continue; K.update?.(this, e, dt); if (fell) K.felled?.(this, e, fell); } this.lights.update(this, dt);
    if ((this.sig -= dt) < 0) { this.sig = .8; if (this.S.ready && this.world) for (const s of this.S.wilds.sites.values()) for (const m of s.men) { if (m.grey) { m.sign = 0; continue; } const e = this.waits(m); m.sign = e ? e.t === 'fetch' && !e.step ? 1 : e.item || 1 : this.asks(m) ? 1 : 0; } }
  }
}
