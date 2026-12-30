// Everything the other worlds need is made BEFORE the ride, never during it: in the menu between two pictures, and whatever is left when
// a ride is started at full speed behind the loading screen (main.js, gate()). Whoever makes something big in pieces waits with rest() after each piece.
export const load = { riding: () => false, full: false, n: 0 };
let last = 0; const wait = ms => new Promise(ok => setTimeout(ok, ms));
// lets the screen show one more picture. A hidden page gets none, so it does not wait for one
export const breathe = () => new Promise(ok => { let d = 0; const go = () => { if (!d) { d = 1; ok(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 80); });
// ms: how long to wait where somebody is riding after all (trying things out)
export async function rest(ms) { load.n++; if (load.riding()) return wait(ms); if (load.full) { if (performance.now() - last < 45) return; await breathe(); last = performance.now(); return; } return breathe(); }
