// Dares: small goals that run in the background of a ride. All of them count at once; the screen only suggests one that
// fits where you are. Each has three steps, kept between visits.
const m = x => x < 1000 ? `${x} m` : `${x / 1000} km`, many = (n, one, more = one + 's') => n === 1 ? `a ${one}` : `${n} ${more}`;
// id: [words, three goals, how it counts: 'max' best single value, 'sum' adds up over one ride], where: a place it makes sense in
const LIST = {
  air: [n => `Stay in the air for ${n} seconds`, [4, 7, 11], 'max'], flip: [n => n === 1 ? 'Land a backflip or frontflip' : `Land a ${['', '', 'double', 'triple'][n]} flip`, [1, 2, 3], 'max'],
  perfect: [n => `Make ${n} perfect landings`, [2, 6, 15], 'sum'], floor: [n => `Smash into ${many(n, 'skyscraper floor')}`, [1, 4, 10], 'sum', 'city'], speed: [n => `Reach ${n} km/h`, [450, 520, 600], 'max'],
  fly: [n => `Fly ${m(n)} in one wingsuit flight`, [600, 1500, 3000], 'max', 'suit'], birds: [n => `Touch ${n} birds in a row`, [3, 6, 12], 'max', 'suit'], trick: [n => `Land ${many(n, 'trick')}`, [1, 4, 10], 'sum'],
  surf: [n => `Ride on water for ${m(n)}`, [600, 2000, 5000], 'sum', 'water'], buggy: [n => `Drive the sand buggy for ${m(n)}`, [800, 3000, 8000], 'sum', 'desert'], trees: [n => `Knock down ${many(n, 'tree')}`, [5, 20, 60], 'sum', 'forest'],
  balloon: [n => `Bounce off ${many(n, 'balloon')}`, [1, 3, 6], 'sum'], cloud: [n => `Fly through ${many(n, 'cloud')}`, [2, 6, 15], 'sum'], jet: [n => n === 1 ? 'Land on an airliner' : `Land on ${n} airliners`, [1, 2, 4], 'sum'],
  high: [n => `Get ${n} m above the ground`, [150, 300, 500], 'max'], castle: [n => `Ride through ${many(n, 'castle')}`, [1, 3, 6], 'sum'], peak: [n => `Ride over ${many(n, 'summit')}`, [1, 2, 4], 'sum'], city: [n => `Reach ${many(n, 'city', 'cities')}`, [1, 3, 6], 'sum'], ride: [n => `Ride ${m(n)} without a wipeout`, [3000, 8000, 20000], 'max'],
}, IDS = Object.keys(LIST), FIRST = ['air', 'speed', 'floor', 'fly', 'flip', 'perfect'];
export class Dares {
  constructor(saved, save) { this.got = {}; for (const id of IDS) this.got[id] = Math.min(3, saved?.[id] | 0); this.save = save; this.total = IDS.length * 3; this.start(); }
  get done() { return IDS.reduce((a, id) => a + this.got[id], 0); }
  start() { this.n = {}; this.show = null; this.age = 0; this.queue = []; }
  goal(id) { return LIST[id][1][this.got[id]]; }
  // something happened: 'max' goals take the best value, 'sum' goals add up
  hit(id, x = 1) {
    const L = LIST[id]; if (!L) return; this.n[id] = L[2] === 'max' ? Math.max(this.n[id] || 0, x) : (this.n[id] || 0) + x;
    if (this.got[id] < 3 && this.n[id] >= this.goal(id)) { const text = L[0](this.goal(id)); this.got[id]++; this.save(this.got); this.queue.push({ text, step: this.got[id] }); if (this.show === id) { this.show = null; this.age = -2.5; } }
  }
  pick(place) {
    const open = IDS.filter(id => this.got[id] < 3 && id !== this.last); if (!open.length) return null; const fit = open.filter(id => LIST[id][3] && LIST[id][3] === place); if (fit.length) return fit[0];
    const free = open.filter(id => !LIST[id][3] || LIST[id][3] === 'city' || LIST[id][3] === 'suit'), low = Math.min(...free.map(id => this.got[id])), easy = free.filter(id => this.got[id] === low); return FIRST.find(id => easy.includes(id)) || easy[Math.random() * easy.length | 0] || open[0];
  }
  // returns what to print: null while there is nothing to suggest
  update(dt, place) {
    this.age += dt; if (this.age < 0) return null; const at = this.show && LIST[this.show][3], other = place && place !== this.place && IDS.some(id => LIST[id][3] === place && this.got[id] < 3); this.place = place;
    if (!this.show || this.age > 80 || other && at !== place || (at === 'water' || at === 'desert' || at === 'forest') && at !== place && this.age > 6) { this.last = this.show; this.show = this.pick(place); this.age = 0; if (!this.show) return null; }
    const id = this.show, g = this.goal(id); if (g === undefined) { this.show = null; return null; } return { id, text: LIST[id][0](g), k: Math.min(1, (this.n[id] || 0) / g) };
  }
}
