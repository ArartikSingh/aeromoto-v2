// Errands: who has something to ask, what is under way, where it leads, and what is said. People and places are the ones of the
// world itself, so every errand leads to somebody who really stands there. Kept between rides.
import * as T from '../vendor/three.module.min.js';
import { wildsNear, castlesNear, height } from './terrain.js';
import { WILD, outWild, inWild } from './wildmap.js';
import { KINDS } from './folk.js';
import { court } from './court.js';
import { MEN, WOMEN, KINGS, QUEENS, ITEM, GOODS, CHAT, AFTER, STATUE, TALE, WEIRD } from './tales.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), $ = id => document.getElementById(id), hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }, at = (L, r) => L[Math.floor(r * L.length) % L.length], R1 = Math.random, pick = L => at(L, R1());
const PAY = { free: 15000, colour: 15000, crown: 12000, bring: 5000, fetch: 8000, oath: 25000 }, LABEL = { free: 'A village freed', colour: 'Colour brought back', crown: 'Crown returned', bring: 'Delivered', fetch: 'Brought back', oath: 'Word kept' }, MAX = 4;
const plan = c => c.kind === 'castle' ? court(c) : WILD[c.k], kindOf = (r, i) => r === 'woman' && i % 3 === 2 ? 'granny' : r;
export class Quests {
  // h: the helpers of saga.js, S: the saga itself
  constructor(h, S) { this.h = h; this.S = S; this.all = h.store.get('tales', {}); this.t = 0; this.sig = 0; this.label = null; }
  get own() { const k = 's' + this.h.seed(); return this.all[k] ||= { act: [], n: {}, sum: 0 }; }
  keep() { this.h.store.set('tales', this.all); }
  get act() { return this.own.act; }
  get world() { const w = this.h.trip()?.where; return w === 'bliss' || w === 'grow' ? 'green' : w === 'earth' ? 'hill' : ''; }

  // ---- who is who ----
  name(id, kind) { const r = hash(this.h.seed() + '*' + id), w = KINDS[kind]?.woman; return kind === 'king' ? 'King ' + at(KINGS, r) : kind === 'queen' ? 'Queen ' + at(QUEENS, r) : kind === 'granny' ? 'Granny ' + at(WOMEN, r) : at(w ? WOMEN : MEN, r); }
  plate(m) { const n = this.name(m.id, m.kind); return /elder|priest|smith|baker|guard|farmer/.test(m.kind) ? `${n} the ${m.kind}` : n; }
  ref(c, i) { const f = plan(c).folk[i], kind = kindOf(f.role, i), p = outWild(c, f.u, f.v), id = c.id + ':' + i; return { id, n: this.name(id, kind), p: c.name, x: p.x, z: p.z, k: kind }; }
  refOf(m) { return { id: m.id, n: this.name(m.id, m.kind), p: m.site.c.name, x: m.home.x, z: m.home.z, k: m.kind }; }
  say(m, pages, ch) { this.S.fight.quiet = true; const c = m?.site?.c; return this.S.talk.say(m, m ? this.plate(m) : 'The stone', pages, ch, c?.kind || 'grey'); }
  // everybody has something to say about how those zombies look: one more page, always the same for the same person and errand
  odd(m, pages, how, no = 0) { const L = this.world === 'hill' ? WEIRD.hill : WEIRD[how]; if (!L || pages.length > 3 && how !== 'ask') return pages; const mem = this.said ||= {}; let k = Math.floor(hash(m.id + how + no) * L.length); for (let i = 0; i < L.length && mem[how]?.includes((k + i) % L.length); i++) if (i === L.length - 1) mem[how] = []; while (mem[how]?.includes(k % L.length)) k++; k %= L.length; (mem[how] ||= []).push(k); return [...pages, L[k]]; }
  fill(L, o) { return [].concat(L).map(s => s.replace(/\{(\w)\}/g, (_, k, i) => { const x = o[k] ?? ''; return i > 0 && !/[.!?] $/.test(s.slice(0, i)) ? x.replace(/^The /, 'the ') : x; })); }

  // ---- what is there to do from here ----
  towns(m) { const c = m.site.c, W = this.S.wilds, L = this.world === 'green' ? wildsNear(c.x, c.z, 9000).filter(q => q.kind === 'village' && W.state(q).clean) : castlesNear(c.x, c.z, 9500); return L.filter(q => q.id !== c.id).sort((a, b) => far(a, c) - far(b, c)); }
  // the same person always asks the same thing until it is done
  offer(m) {
    if (m.grey || m.pop < 1 || this.act.length >= MAX || this.act.some(e => e.from.id === m.id)) return null; const O = this.own, n = O.n[m.id] || 0, c = m.site.c, r = hash(this.h.seed() + m.id + '#' + n), W = this.S.wilds, green = this.world === 'green', main = /elder|king|queen/.test(m.kind); if (!this.world) return null; if (!main && (n > 1 || r > .36)) return null; if (main && n > 8) return null;
    const has = t => this.act.some(e => e.t === t), taken = q => this.act.some(e => e.c === q.id), from = this.refOf(m), near = green ? wildsNear(c.x, c.z, 9000).sort((a, b) => far(a, c) - far(b, c)) : [], O1 = [];
    if (green && main) { const bad = near.find(q => q.kind === 'village' && !W.state(q).clean && !taken(q)), old = near.find(q => q.kind === 'ruin' && W.state(q).relic && !taken(q)), pale = near.find(q => q.kind === 'grey' && !(W.state(q).life > 0) && !taken(q)); if (bad) O1.push(() => this.site('free', from, bad)); if (pale) O1.push(() => ({ ...this.site('colour', from, pale), item: 'jar' })); if (old) O1.push(() => ({ ...this.site('crown', from, old) })); }
    if (!green && m.kind === 'king' && !has('oath') && r < .45) O1.push(() => ({ t: 'oath', from, c: 0, step: 0 }));
    if (O1.length) return O1[(n + Math.floor(hash(m.id) * 3)) % O1.length]();
    const L = this.towns(m).slice(0, 4); if (!L.length) return null; const to = at(L, hash(m.id + n + 'to')), F = plan(to).folk, goods = GOODS[m.kind] || ['letter'], item = at(goods, hash(m.id + n + 'it')); if (r * 7.3 % 1 < .4 || m.kind === 'child') {
      const src = { potion: /priest|granny|elder/, book: /priest|elder|granny|queen/, flower: /farmer|girl|woman/, bread: /baker/ }, it = at(Object.keys(src), hash(m.id + n + 'f')), i = F.findIndex((f, j) => src[it].test(kindOf(f.role, j))); if (i >= 0) return { t: 'fetch', item: it, from, to: this.ref(to, i), c: to.id, step: 0 }; }
    const like = { letter: /king|queen|woman|man/, bread: /woman|granny|child|king/, hammer: /smith|farmer|man/, book: /priest|elder|queen/, potion: /granny|guard|farmer/, flower: /woman|girl|queen/ }[item], C = F.map((f, j) => j).filter(j => like.test(kindOf(F[j].role, j))), i = C.length ? at(C, hash(m.id + n + 'who')) : 0; return { t: 'bring', item, from, to: this.ref(to, i), c: to.id, step: 0 };
  }
  site(t, from, c) { return { t, from, c: c.id, p: c.name, x: c.x, z: c.z, k: c.k, yaw: c.yaw, step: 0 }; }
  // who is waiting for this errand's next step?
  person(e) { return e.t === 'bring' || e.t === 'free' && e.step === 1 ? e.to : e.t === 'fetch' ? e.step ? e.from : e.to : (e.t === 'crown' || e.t === 'oath') && e.step ? e.from : null; }
  // where the mark points
  goal() {
    const L = this.act, w = this.world; if (!w) return null; if (!L.length) return this.spot(); if (this.gT > this.t && this.g) return this.aim(this.g); this.gT = this.t + .4; this.g = null; const e = L[L.length - 1 - (this.sel || 0) % L.length]; const q = this.person(e); let g = null;
    if ((e.w || 'green') !== w && e.t !== 'oath' || e.t === 'oath' && (e.step ? w !== 'hill' : true)) return this.spot(); if (q) g = { x: q.x, z: q.z, name: `${q.n}, ${q.p}` }; else if (e.t === 'crown') { const c = { x: e.x, z: e.z, yaw: e.yaw, c: Math.cos(e.yaw), s: Math.sin(e.yaw) }, r = WILD[e.k].relic, p = outWild(c, r.u, r.v); g = { x: p.x, z: p.z, name: 'The crown, ' + e.p }; } else if (e.t === 'colour') { const c = { x: e.x, z: e.z, yaw: e.yaw, c: Math.cos(e.yaw), s: Math.sin(e.yaw) }, p = outWild(c, 0, -8); g = { x: p.x, z: p.z, name: 'The bowl, ' + e.p }; } else { g = { x: e.x, z: e.z, name: 'Free ' + e.p }; const s = this.S.wilds.here; if (s?.c.id === e.c) { const p = this.h.bike.p, N = s.c.st.nests.map((n, i) => n > 0 ? s.nestAt(i) : null).filter(Boolean).sort((a, b) => far(a, p) - far(b, p))[0]; if (N) g = { x: N.x, z: N.z, name: 'Close the tear', k: N.x | 0 }; } }
    g.id = 'e' + (e.no || 0) + e.step + (g.k || ''); g.kind = 'errand'; g.y = height(g.x, g.z); this.g = g; return this.aim(g);
  }
  // nothing under way: the nearest place worth a visit in the green world, and in a haunted one the nearest rot
  spot() {
    if (this.world !== 'green' || !this.S.ready) return null; const p = this.h.bike.p, W = this.S.wilds, H = W.here; if (this.sT > this.t) return this.sp && this.aim(this.sp); this.sT = this.t + .8; let g = null;
    if (H) { if (!H.c.st.clean && H.c.kind !== 'grey') { const N = H.c.st.nests.map((n, i) => n > 0 ? H.nestAt(i) : null).filter(Boolean).sort((a, b) => far(a, p) - far(b, p))[0]; if (N) g = { x: N.x, z: N.z, name: 'Close the tear', id: 'n' + (N.x | 0) }; } }
    else { const b = this.h.bike, V = b.vel, s = Math.hypot(V.x, V.z), was = this.sp?.town; let m = 1e9; for (const c of wildsNear(p.x, p.z, 6500)) { const st = W.state(c), done = c.kind === 'grey' ? st.life > 0 : st.clean, seen = this.S.seen?.[c.id]; if (done && seen) continue; const d = far(c, p), k = d * (s > 6 ? 1 + .95 * (1 - ((c.x - p.x) * V.x + (c.z - p.z) * V.z) / (s * Math.max(d, 1))) : 1) + (c.kind === 'village' ? 0 : 900) + (seen ? 2500 : 0) - (c.id === was ? 700 : 0); if (k < m) { m = k; g = { x: c.x, z: c.z, name: c.name, id: 's' + c.id, town: c.id, spot: true }; } } }
    if (g) { g.kind = 'errand'; g.y = height(g.x, g.z); } this.sp = g; return g && this.aim(g);
  }
  aim(g) { const p = this.h.bike.p; g.d = Math.hypot(g.x - p.x, g.z - p.z); g.from = this.gf?.id === g.id ? this.gf.d : (this.gf = { id: g.id, d: Math.max(g.d, 300) }).d; return g; }

  // ---- what lies within reach of his hand ----
  find() {
    const b = this.h.bike, w = b.free?.kind === 'foot' ? b.free : null; if (!w || w.jump || !this.S.ready || !this.world || this.S.fight.held) return null; const p = b.p, W = this.S.wilds; let best = null, m0 = 2.7;
    for (const s of W.sites.values()) { if (s.d > s.c.R + 20) continue; for (const m of s.men) { if (m.pop < 1) continue; const d = Math.hypot(m.x - p.x, m.z - p.z), y = Math.abs(m.y - (p.y - .55)); if (y > 1.8 || d > m0) continue; const e = this.act.find(e => this.person(e)?.id === m.id); m0 = d; best = { m, e, text: m.grey ? 'Look' : e && e.item && !(e.t === 'fetch' && !e.step) ? `Give ${this.name(m.id, m.kind)} ${ITEM[e.item].replace(/^an? /, 'the ')}` : `Talk to ${this.name(m.id, m.kind)}` }; }
      const r = s.P.relic; if (!r) continue; const q = outWild(s.c, r.u, r.v), d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 3.9) continue; if (s.c.kind === 'ruin' && s.c.st.relic && (!best || d < m0 + 1)) best = { crown: s, text: 'Take the crown' }; if (s.c.kind === 'grey' && !(s.c.st.life > 0)) { const e = this.act.find(e => e.t === 'colour'); best = { bowl: s, e, text: e ? 'Pour out the colour' : 'Look into the bowl' }; } }
    return best;
  }
  touch() { const f = this.f; if (!f || this.S.talk.open || this.S.talk.last > performance.now() - 250) return false; if (f.m) this.meet(f.m, f.e); else if (f.crown) this.crown(f.crown); else if (f.bowl) f.e ? this.pour(f.bowl, f.e) : this.dry(); return true; }

  // ---- talking ----
  async meet(m, e) {
    const o = { h: m.site.c.name }; if (m.grey) { await this.say(m, STATUE); return; } const h = this.h; if (e) return this.hand(m, e, o);
    const mine = this.act.find(q => q.from.id === m.id); if (mine) { Object.assign(o, this.words(mine)); await this.say(m, this.odd(m, this.fill(pick(TALE[mine.t].wait.map(s => [s])), o), 'wait', R1())); return; }
    const q = this.offer(m); if (q) { const X = TALE[q.t], A = X.ask[q.item] && !Array.isArray(X.ask) ? X.ask[q.item] : X.ask; Object.assign(o, this.words(q)); m.sign = 0; const r = await this.say(m, this.gossip(m, q, this.fill(at(A, hash(m.id + q.t)), o)), [X.yes, X.no]);
      if (r === 0) { q.w = this.world; q.no = ++this.own.sum; this.act.push(q); this.sel = 0; this.gT = 0; this.keep(); h.snd.play('pickup', .5); m.once = 'bow'; m.t = 0; if (q.item && q.t !== 'fetch') h.note('You carry', ITEM[q.item]); if (q.t === 'crown' && this.own.crown) { q.step = 1; q.item = 'crown'; } await this.say(m, this.odd(m, this.fill(pick(X.go), o), 'go', q.no)); } else if (r === 1) await this.say(m, pick([['Another time, then.'], ['Fair enough. The hill is long, you will be back.'], ['I will be here. I am always here.']])); return; }
    if (this.own.crown && /elder|king|queen/.test(m.kind)) { this.own.crown = 0; await this.say(m, ['Where did you find that crown? We thought it was lost for good.', 'You bring it back without even being asked. That deserves a song.']); this.pay({ t: 'crown' }, m); return; }
    const c = m.site.c, L = CHAT[m.kind] || CHAT.man, k = m.chat = (m.chat ?? Math.floor(hash(m.id) * 9)) + 1; if (c.st?.hero && k % 3 === 0) await this.say(m, this.fill(at(AFTER, R1()), o)); else await this.say(m, L[k % L.length]); m.wv = 1.4;
  }
  // the joke stands before the last page, so that the question stays the last thing asked
  gossip(m, q, pages) { const L = this.odd(m, pages, 'ask', q.t), j = L.length > pages.length ? L.pop() : null; if (j) L.splice(Math.max(1, L.length - 1), 0, j); return L; }
  words(e) { return { n: e.to?.n || e.from.n, p: e.p || e.to?.p || e.from.p, i: e.item ? ITEM[e.item] : 'it' }; }
  async hand(m, e, o) {
    const X = TALE[e.t], h = this.h; Object.assign(o, this.words(e)); if (e.t === 'fetch' && !e.step) { o.n = e.from.n; await this.say(m, this.odd(m, this.fill(at(X.give[e.item], R1()), o), 'done', e.no)); e.step = 1; this.gT = 0; this.keep(); h.snd.play('pickup', .6); h.note('You carry', ITEM[e.item]); m.once = 'bow'; m.t = 0; return; }
    if (e.t === 'crown') this.own.crown = 0; this.act.splice(this.act.indexOf(e), 1); this.gT = 0; h.snd.play('pickup', .5); const D = Array.isArray(X.done) ? X.done : X.done[e.item]; await this.say(m, this.odd(m, this.fill(at(D, hash(m.id + (e.no || 0))), o), e.t === 'free' ? 'free' : 'done', e.no)); this.pay(e, m);
  }
  pay(e, m) { const h = this.h, O = this.own; if (e.from) O.n[e.from.id] = (O.n[e.from.id] || 0) + 1; O.done = (O.done || 0) + 1; this.keep(); h.snd.play('chime', .7); h.add(PAY[e.t], 30, LABEL[e.t]); h.slam(LABEL[e.t], PAY[e.t].toLocaleString('en') + ' points', 'hot', 2200); m.joy = 3.5; const p = v(m.x, m.y + 1.6, m.z); h.fx()?.add(6, p, v(0, 3, 0), .14, .8, 10, 5); }

  // ---- things ----
  crown(s) { const c = s.c, h = this.h, w = outWild(c, s.P.relic.u, s.P.relic.v), p = v(w.x, c.y + s.P.relic.y + .5, w.z); c.st.relic = false; this.S.wilds.keep(c); h.snd.play('pickup', .8); h.snd.play('chime', .6, .8); h.fx()?.add(6, p, v(0, 3, 0), .16, .9, 16, 7); h.add(3000, 16); h.slam('The lost crown', 'Somebody will be glad to see it', 'hot', 2600); const e = this.act.find(e => e.t === 'crown' && e.c === c.id) || this.act.find(e => e.t === 'crown' && !e.step); if (e) { e.step = 1; e.item = 'crown'; } this.own.crown = 1; this.gT = 0; this.keep(); }
  pour(s, e) { const c = s.c, h = this.h, w = outWild(c, 0, -8), p = v(w.x, c.y + 1.9, w.z); c.st.life = .01; c.st.wave = 1; this.S.wilds.keep(c); this.act.splice(this.act.indexOf(e), 1); this.gT = 0; const O = this.own; O.n[e.from.id] = (O.n[e.from.id] || 0) + 1; this.keep(); h.snd.play('magic', 1); h.snd.play('whoosh', .8, .6); h.snd.play('chime', .7, .8); h.shake(.5); h.flash(.55); h.kick(1); for (let i = 0; i < 5; i++) h.fx()?.add([6, 8, 1, 6, 8][i], p, v(0, 7 + 2 * i, 0), .18, 2, 18, 11); h.add(PAY.colour, 40, LABEL.colour); setTimeout(() => h.slam('The colour returns', c.name + ' wakes up', 'hot', 3600), 900); setTimeout(() => h.snd.play('cheer', .7), 2300); }
  async dry() { const g = this.S.wilds.list.length ? wildsNear(this.h.bike.p.x, this.h.bike.p.z, 9000).filter(q => q.kind === 'village' && this.S.wilds.state(q).clean)[0] : null; await this.say(null, ['The bowl is dry. Letters are cut into the rim:', '"What was taken as light comes back as a gift. Ask the old ones where people still laugh."', ...(g ? [`People still laugh in ${g.name}.`] : [])]); }
  freed(s) { const c = s.c; c.st.hero = 1; for (const e of this.act) { if (e.t === 'free' && e.c === c.id) { const i = Math.max(0, s.P.folk.findIndex(f => f.role === 'elder')); e.to = this.ref(c, i); e.step = 1; } if (e.t === 'oath' && !e.step) { e.step = 1; setTimeout(() => this.h.note('Word kept', `${e.from.n} will want to hear this`), 4200); } } this.gT = 0; this.keep(); }

  update(dt) {
    this.t += dt; const T0 = this.S.talk; if (T0.open) { const b = this.h.bike; if (b.free?.kind !== 'foot' || !this.world) T0.end(-1, false); } this.S.fight.quiet = T0.open; this.f = T0.open || !this.h.playing() ? null : this.find(); const x = this.f?.text || null; if (x !== this.label) { this.label = x; $('ask3').classList.toggle('on', !!x); document.body.classList.toggle('near', !!x); if (x) $('askt3').textContent = x; }
    if ((this.sig -= dt) < 0) { this.sig = .8; if (this.S.ready && this.world) for (const s of this.S.wilds.sites.values()) for (const m of s.men) { if (m.grey) { m.sign = 0; continue; } const e = this.act.find(e => this.person(e)?.id === m.id); m.sign = e ? e.t === 'fetch' && !e.step ? 1 : e.item || 1 : this.offer(m) ? 1 : 0; } }
  }
}
const far = (a, c) => Math.hypot(a.x - c.x, a.z - c.z);
