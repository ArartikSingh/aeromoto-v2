// Lines are dealt like cards: nothing is said twice before everything in its pack has been heard, and that is remembered between
// rides. A pack is kept as one short string: one letter for every card already dealt, the newest at the end.
const A = 48, R1 = Math.random;
export class Deck {
  // box(): the object the packs are kept in (one per world), rnd: 0..1
  constructor(box, rnd = R1) { this.box = box; this.rnd = rnd; }
  used(name, n) { const s = this.box()[name]; return typeof s === 'string' ? [...s].map(c => c.charCodeAt(0) - A).filter(i => i >= 0 && i < n) : []; }
  put(name, L) { this.box()[name] = String.fromCharCode(...L.map(i => i + A)); }
  // the number of a card out of n
  deal(name, n) { return this.from([[name, n]]).i; }
  // several packs at once, [name, how many cards, weight]: only when all of them are used up are they shuffled again, and the last few
  // cards stay out, so that nobody repeats himself right after it
  from(P) {
    P = P.filter(p => p[1] > 0); if (!P.length) return null; let L = P.map(([name, n, w = 1]) => ({ name, n, w, u: this.used(name, n) })); if (L.every(p => p.u.length >= p.n)) for (const p of L) { p.u = p.u.slice(p.n > 1 ? -Math.max(1, Math.min(9, Math.floor(p.n / 3))) : p.n); this.put(p.name, p.u); }
    L = L.filter(p => p.u.length < p.n); let r = this.rnd() * L.reduce((a, p) => a + p.w * (p.n - p.u.length), 0), q = L[L.length - 1]; for (const p of L) { r -= p.w * (p.n - p.u.length); if (r < 0) { q = p; break; } }
    const free = []; for (let i = 0; i < q.n; i++) if (!q.u.includes(i)) free.push(i); const i = free[Math.min(free.length - 1, Math.floor(this.rnd() * free.length))]; q.u.push(i); this.put(q.name, q.u); return { name: q.name, i };
  }
  // the card itself, out of one list or several: line('go', LIST) or line([['a', LIST], ['b', LIST2, 3]])
  line(name, list) { const P = Array.isArray(name) ? name.filter(p => p[1]?.length) : [[name, list]], c = this.from(P.map(([n, l, w]) => [n, l.length, w])); return c && P.find(p => p[0] === c.name)[1][c.i]; }
}
// the last few of something: kinds of errands, places, things. Newest first
export const recent = (L, x, n) => { const o = [x, ...(L || []).filter(q => q !== x)]; o.length = Math.min(o.length, n); return o; };
