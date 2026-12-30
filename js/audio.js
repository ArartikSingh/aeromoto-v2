// Sound: the songs of the worlds (SONGS) and real recordings only (sfx/, see CREDITS.md). Nothing is synthesised.
const ONCE = ['land', 'smash', 'tinkle', 'whoosh', 'jet', 'bird', 'wing', 'wood', 'wreck', 'splash', 'bounce', 'chute', 'ignite', 'rev', 'hiss', 'cheer', 'boom', 'crash', 'blow', 'groan', 'tree', 'chair', 'cloth', 'planks', 'stone', 'plates', 'clang', 'pane', 'slash1', 'slash2', 'slash3', 'blade', 'thud', 'unsheath', 'twang', 'draw', 'moan1', 'moan2', 'moan3', 'snarl', 'ouch', 'tick', 'chime', 'magic', 'pickup'];
const GAP = { land: .3, splash: .4, wreck: 1, smash: .15, bird: .07, wing: .3, wood: .09, whoosh: .12, tinkle: .1, ignite: .5, rev: 1, hiss: .5, cheer: 2, crash: .4, blow: .25, boom: 3, groan: 1.2, tree: .09, chair: .10, cloth: .09, planks: .16, stone: .14, plates: .2, clang: .12, pane: .15, slash1: .05, slash2: .05, slash3: .1, blade: .04, thud: .04, moan1: 1.2, moan2: .7, moan3: 1.5, snarl: .5, ouch: .3, tick: .03, chime: 1, magic: 2, unsheath: .4 };
// Loops: length in seconds of one seamless turn (the files run on a little so any decoder delay is harmless); engines also carry the note they were recorded at.
const LOOP = { eng1: [1.89456, 22], eng2: [.66422, 48], eng3: [.88277, 97], eng4: [.95671, 150], wind: [5.5], flap: [3.4], burn: [4.6], roll: [2.8], water: [4.2], squeal: [2.75], traffic: [12], shore: [20] };
// Which song belongs to which world: file, loudness (they are mastered differently), how softly it comes in, where in the song it starts.
// The hill has a playlist: hill0, hill1, hill2 and so on, one after another. To add a song, put the file into music/ and one more entry here.
// The space song has 61 beats a minute. When the two worlds appear it jumps, on the beat, to the place from where its peak runs right into the last explosion
const SONGS = { hill0: ['music/journey.mp3', .62, 1.2, 0], hill1: ['music/filaments.mp3', .62, 1.2, 0], bliss: ['music/magic.mp3', 1, 1.6, 0], night: ['music/home.mp3', .72, .7, 0], space: ['music/solitude.mp3', .56, .8, 0], clash: ['music/solitude.mp3', .56, .06, 139.67] };
const HILL = Object.keys(SONGS).filter(k => k.startsWith('hill')), BEAT = 60 / 61, ON = 80.64, TAIL = 18;
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, up = (x, a, b) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Breaking glass is quiet and muffled, as if heard through the helmet: loudness, and everything above this pitch is taken off
const SOFT = { blow: [1.35, 430], smash: [.5, 1100], tinkle: [.45, 3000] };
const PHONE = /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent);
// a moment of nothing. On a phone every player is woken by the first tap with this, and gets its song only when that is due: five songs loading at once cost a ride dearly
const hush = () => { const n = 1600, b = new Uint8Array(44 + n), d = new DataView(b.buffer), t = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0)); t(0, 'RIFF'); d.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); t(36, 'data'); d.setUint32(40, n, true); b.fill(128, 44); return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); };
export class Sound {
  constructor() { this.on = false; this.muted = false; this.buf = {}; this.last = {}; this.raw = {}; for (const n of [...ONCE, ...Object.keys(LOOP)]) this.raw[n] = fetch(`sfx/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); }
  start() {
    if (this.on) return; const C = new (window.AudioContext || window.webkitAudioContext)(); C.resume(); this.wire(C);
    this.mus = C.createGain(); this.mus.connect(this.master); this.now = this.heard = ''; this.held = false; this.no = 0; this.fresh = true; this.songs = {}; const none = PHONE && hush();
    // phones only allow a song that was started by a tap: every song starts here, silent, and rests until its world comes
    for (const [k, [file, , , from]] of Object.entries(SONGS)) {
      const el = new Audio(none || file), g = C.createGain(), lp = C.createBiquadFilter(), list = HILL.length > 1 && HILL.includes(k); g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = .5; el.loop = !list; el.preload = 'auto'; C.createMediaElementSource(el).connect(g); g.connect(lp); lp.connect(this.mus);
      const s = this.songs[k] = { el, due: none ? file : '', g: g.gain, f: lp.frequency, off: 0, held: false }; el.play().then(() => { if (this.now !== k) { el.pause(); el.currentTime = from; } }).catch(() => { });
      if (list) el.addEventListener('timeupdate', () => { if (this.now === k && !s.due && el.duration - el.currentTime < 45) this.prime(HILL[(this.no + 1) % HILL.length]); if (this.now === k && !s.due && !s.off && el.duration - el.currentTime < TAIL) { this.no++; this.next = true; this.music('hill'); } });          // the next song of the hill, before this one has quite run out
    }
  }
  // gives a player its song, if it does not have it yet
  prime(k) { const s = this.songs?.[k]; if (!s?.due) return; s.el.src = s.due; s.due = ''; s.el.currentTime = SONGS[k][3]; }
  // the recordings are unpacked while the menu is up, one after another, not at the moment the ride begins
  async early() { if (this.dec || !window.OfflineAudioContext) return; this.dec = {}; const O = new OfflineAudioContext(1, 1, 48000); for (const n in this.raw) { if (this.on) return; const b = await this.raw[n]; if (b && !this.on) await (this.dec[n] = O.decodeAudioData(b.slice(0)).catch(() => null)); } }
  wire(C) {
    for (const n of ['pointerdown', 'touchend', 'keydown']) addEventListener(n, () => this.watch(true), { passive: true });
    this.c = C; this.on = true; this.master = C.createGain(); this.master.gain.value = this.muted ? 0 : .8; this.master.connect(C.destination); this.all = C.createGain(); this.all.connect(this.master);
    const L = this.fx = C.createDynamicsCompressor(); L.threshold.value = -9; L.ratio.value = 10; L.attack.value = .002; L.release.value = .12; L.connect(this.all);
    const G = this.g = {}, tone = (type, f) => { const q = C.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = .5; q.connect(this.bed); return q; };
    this.bed = C.createGain(); this.bed.gain.value = 1; this.bed.connect(this.all); this.f = { eng: tone('lowpass', 900), air: tone('lowpass', 600), burn: tone('lowpass', 1200), roll: tone('lowpass', 1500), water: tone('lowpass', 3000), squeal: tone('lowpass', 3200), traffic: tone('lowpass', 2600), shore: tone('lowpass', 5200), gale: tone('bandpass', 400) }; this.f.gale.Q.value = 1.1;
    for (const n in LOOP) { const g = G[n] = { v: C.createGain(), s: null, to: {} }; g.v.gain.value = 0; g.v.connect(n.startsWith('eng') ? this.f.eng : n === 'wind' || n === 'flap' ? this.f.air : this.f[n]); }
    { const g = G.gale = { v: C.createGain(), s: null }; g.v.gain.value = 0; g.v.connect(this.f.gale); }        // the second wind in the golden rooms: the same recording, from another place in it, thin and high
    { const g = G.rain = { v: C.createGain(), s: null }, q = C.createBiquadFilter(); q.type = 'highpass'; q.frequency.value = 1500; q.Q.value = .4; g.v.gain.value = 0; g.v.connect(q); q.connect(this.bed); }        // rain: the running water recording without its low part
    return this.ready = Promise.all(Object.keys(this.raw).map(n => this.raw[n].then(async b => b && (await this.dec?.[n] || C.decodeAudioData(b.slice(0)))).then(b => { if (!b) return; this.buf[n] = b; const l = LOOP[n]; if (!l) return; const s = G[n].s = C.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .1; s.loopEnd = .1 + l[0]; s.connect(G[n].v); s.start(0, .1); if (n === 'wind') { const s2 = G.gale.s = C.createBufferSource(); s2.buffer = b; s2.loop = true; s2.loopStart = .1; s2.loopEnd = .1 + l[0]; s2.connect(G.gale.v); s2.start(0, 2.9); } if (n === 'water') { const s2 = G.rain.s = C.createBufferSource(); s2.buffer = b; s2.loop = true; s2.loopStart = .1; s2.loopEnd = .1 + l[0]; s2.playbackRate.value = 1.45; s2.connect(G.rain.v); s2.start(0, 1.7); } }).catch(() => { })));
  }
  // how loud the music and everything else should be, how many seconds it takes, and when it starts. The music goes first
  hush(mus, fx, secs, wait = 0) { if (!this.on) return; const t = this.c.currentTime, go = (p, v, w) => { if (!p) return; const now = p.value; p.cancelScheduledValues(t); p.setValueAtTime(now, t); p.setTargetAtTime(v, t + w, secs / 3); if (!v) p.linearRampToValueAtTime(0, t + w + secs * 2.5); }; if (mus !== null) go(this.mus?.gain, mus, wait * .1); go(this.all.gain, fx, wait); }
  get song() { return (this.songs?.[this.now] || this.songs?.hill0)?.el; }
  // Every world has its song. Where one gives way to another a muffled explosion swallows the old song, and the new one opens up out of it.
  // On the hill the music goes on where it was when you left; every other song begins with its first note
  music(k) {
    if (!this.on || !this.songs) return; if (k === 'hill') k = HILL[this.no % HILL.length]; if (k === this.now) return this.watch();
    const was = this.now, old = this.songs[was], s = this.songs[k], jump = was === 'space' && k === 'clash', first = this.fresh, over = s && !jump && !first && this.heard && this.heard !== k; this.now = k; if (k) { this.heard = k; this.fresh = false; } clearTimeout(this.turn);
    const go = () => {
      if (this.now !== k) return; const t = this.c.currentTime, set = (p, v) => { p.cancelScheduledValues(t); p.setValueAtTime(v, t); }, end = jump ? .5 : over ? 2.4 : 6; if (over) this.thud(t);
      if (old) { set(old.g, old.g.value); old.g.linearRampToValueAtTime(0, t + end); if (over) { set(old.f, 9000); old.f.exponentialRampToValueAtTime(240, t + .7); } this.rest(was, end * 1000 + 400); }
      if (!s) return; this.prime(k); if (k === 'space') this.prime('clash'); s.done = false; const [, loud, soft, from] = SONGS[k], w = jump ? 0 : over ? .5 : .3, hill = HILL.includes(k); clearTimeout(s.off); s.off = 0; set(this.mus.gain, 1); set(s.g, 0); set(s.f, over ? 260 : 20000); if (over) { s.f.setValueAtTime(260, t + w); s.f.exponentialRampToValueAtTime(20000, t + w + 3); }
      if (hill ? first || this.next : Math.abs(s.el.currentTime - from) > .02) s.el.currentTime = from; this.next = false; this.roll(s); s.g.setTargetAtTime(loud, t + w, soft);
    };
    if (jump) { const two = BEAT * 2, x = (((ON - old.el.currentTime) % two) + two) % two; this.turn = setTimeout(go, Math.max(0, x * 1000 - 25)); } else go();
  }
  // an explosion as if from behind a wall: the recording of two worlds colliding, slower, with everything bright taken off
  thud(t) {
    const b = this.buf.crash; if (!b) return; const C = this.c, s = C.createBufferSource(), g = C.createGain(), f = C.createBiquadFilter(), f2 = C.createBiquadFilter(); s.buffer = b; s.playbackRate.value = .8; f.type = f2.type = 'lowpass'; f.Q.value = f2.Q.value = .6;
    for (const p of [f.frequency, f2.frequency]) { p.setValueAtTime(620, t); p.exponentialRampToValueAtTime(130, t + 2.6); } g.gain.setValueAtTime(1.5, t); g.gain.setValueAtTime(1.5, t + 1.2); g.gain.exponentialRampToValueAtTime(.001, t + 5.5); s.connect(f).connect(f2).connect(g).connect(this.master); s.start(t); s.stop(t + 5.6); this.thuds = (this.thuds || 0) + 1;
  }
  // the last explosion takes the music with it: down at once, then duller and further away until nothing is left
  decay(secs = 6) {
    const s = this.songs?.[this.now]; if (!s) return; s.done = true; const t = this.c.currentTime, v = Math.max(s.g.value, .001); s.g.cancelScheduledValues(t); s.g.setValueAtTime(v, t); s.g.exponentialRampToValueAtTime(v * .45, t + .15); s.g.exponentialRampToValueAtTime(.0008, t + secs); s.g.setValueAtTime(0, t + secs + .02);
    s.f.cancelScheduledValues(t); s.f.setValueAtTime(20000, t); s.f.exponentialRampToValueAtTime(5000, t + .3); s.f.exponentialRampToValueAtTime(220, t + secs * .85); this.rest(this.now, secs * 1000 + 400, true);
  }
  // a song that could not be loaded, or that the browser did not let start, is not lost: it is tried again, every second or so and at the next tap or key
  watch(now) {
    const n = performance.now(), s = this.songs?.[this.now]; if (!s || this.held || s.done || s.off || !now && n - (this.seen || 0) < 1500) return; this.seen = n; const e = s.el, from = SONGS[this.now][3]; if (this.c.state !== 'running') this.c.resume();
    if (e.ended) return; if (!now) { s.still = !e.paused && e.currentTime === s.at ? (s.still || 0) + 1 : 0; s.at = e.currentTime; } const bad = e.error || e.networkState === 3; /* a song that only comes slowly is given its time */ if ((bad || s.still > 13) && n - (s.anew ?? -1e9) > (bad ? 4000 : 25000)) { const at = e.currentTime || from; s.still = 0; s.anew = n; e.load(); e.currentTime = at; e.play().catch(() => { }); } else if (e.paused) e.play().catch(() => { });
  }
  roll(s) { if (this.held) s.held = true; else s.el.play().catch(() => { }); }
  rest(k, ms, sure) { const s = this.songs[k]; clearTimeout(s.off); s.off = setTimeout(() => { s.off = 0; if (sure || this.now !== k) { s.el.pause(); s.held = false; if (!HILL.includes(k)) s.el.currentTime = SONGS[k][3]; } }, ms); }
  mute(m) { this.muted = m; if (this.on) this.master.gain.setTargetAtTime(m ? 0 : .8, this.c.currentTime, .05); }
  pause(p) { if (!this.on) return; this.held = !!p; if (p) this.c.suspend(); else this.c.resume(); for (const [k, s] of Object.entries(this.songs || {})) { if (p) { s.held = !s.el.paused && (k === this.now || !!s.off); s.el.pause(); } else if (s.held) { s.held = false; this.roll(s); } } }
  // the last great blast rings out on its own way to the speakers, past the silence; this ends it early (back to the menu)
  cut() { if (!this.big) return; const [s, g] = this.big, t = this.c.currentTime; this.big = null; g.gain.setTargetAtTime(0, t, .08); try { s.stop(t + .5); } catch { } }
  // name, loudness 0..1, speed (1 = as recorded), delay in seconds. Each play differs a little so repeats don't sound like a machine.
  play(n, k = 1, rate = 1, wait = 0) {
    const b = this.on && this.buf[n]; if (!b || k <= .01) return; const C = this.c, t = (this.at ?? C.currentTime) + wait; if (t - (this.last[n] ?? -9) < (GAP[n] ?? .06)) return; this.last[n] = t;
    const s = C.createBufferSource(), g = C.createGain(); s.buffer = b; s.playbackRate.value = rate * (n === 'jet' || n === 'boom' ? 1 : .94 + Math.random() * .12); g.gain.value = Math.min(1, k) * (SOFT[n]?.[0] ?? 1); let to = n === 'boom' ? this.master : this.fx; if (SOFT[n]) { const f = C.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = SOFT[n][1]; f.Q.value = .5; f.connect(to); to = f; } s.connect(g).connect(to); s.start(t); if (n === 'boom') this.big = [s, g];
  }
  to(p, v, k, o, id) { if (Math.abs((o[id] ?? -1) - v) < .004 * (Math.abs(v) + .02)) return; o[id] = v; p.setTargetAtTime(v, this.at ?? this.c.currentTime, k); }
  // The ride, about forty times a second. s: kind, v (m/s), rpm, load, boost, ground, suit, crash, inside, slip, rough, sand, snow, wet, jet (0..1 near the airliner), squeal (0..1, tyres sliding on a road), slow (1 = normal time)
  drive(dt, s) {
    if (!this.on || (this.tick = (this.tick || 0) + dt) < .024) return; this.tick = 0; const G = this.g, F = this.f, T = this.o ||= {}, sl = .5 + .5 * s.slow, air = !s.ground, ride = !s.suit && !s.crash, L = s.load;
    /* engine: one note, carried by whichever recordings lie nearest to it. It drops on every gear change and screams on nitro. */
    const car = s.kind === 'buggy', eng = ride; let f = (car ? 17 + 62 * s.rpm : 19 + 96 * s.rpm ** 1.15) * (1 + (s.boost ? .20 : 0) + (air ? .05 * L : 0)); f *= sl;
    let e = eng ? (.15 + .27 * L + (s.boost ? .10 : 0)) * (s.inside ? 1.2 : 1) : 0, sum = 0; const w = {}; for (const n of ['eng1', 'eng2', 'eng3', 'eng4']) { const d = Math.abs(Math.log2(f / LOOP[n][1])); w[n] = Math.max(0, 1 - d / 1.05) ** 1.4; sum += w[n] * w[n]; }
    for (const n in w) { this.to(G[n].v.gain, e * w[n] / Math.sqrt(sum || 1), .035, T, n); if (G[n].s) this.to(G[n].s.playbackRate, cl(f / LOOP[n][1], .35, 2.6), .03, T, n + 'r'); }
    this.to(F.eng.frequency, (650 + 3600 * L * (.4 + .6 * s.rpm) + (s.boost ? 2600 : 0)) * sl, .06, T, 'fe');
    if (this.was && !s.boost && ride) this.play('hiss', .2, .9); this.was = s.boost && ride;
    /* nitro: a rocket burning for as long as the button really gives power */
    this.to(G.burn.v.gain, Math.max(s.boost && ride ? .62 : 0, .30 * s.jet), s.boost ? .05 : .22, T, 'burn'); this.to(F.burn.frequency, (s.boost ? 3800 : 700) * sl, s.boost ? .12 : .3, T, 'fb'); if (G.burn.s) this.to(G.burn.s.playbackRate, (s.boost ? 1.15 : .7) * sl, .1, T, 'rb');
    /* wind: silent on the ground until really fast, then only as much as the speed earns. rise (0..1): the long pull through the golden rooms, louder, brighter and higher until it lets go */
    const ri = s.rise || 0, wi = ri ? .02 + .86 * ri ** 1.7 : s.fall ? .34 * up(s.fall, 20, 110) : s.crash ? 0 : s.suit ? .20 + .42 * up(s.v, 30, 110) : air ? .34 * up(s.v, 38, 125) : .13 * up(s.v, 70, 130); const gw = s.crash ? .5 * (s.blow || 0) : s.blow || 0; this.to(G.wind.v.gain, Math.max(wi, .62 * gw), .22, T, 'wind'); this.to(G.rain.v.gain, .13 * (s.rain || 0) * (s.inside ? .25 : 1), .5, T, 'rain'); this.to(F.air.frequency, ri ? 240 * 26 ** ri : (380 + 1900 * Math.max(up(s.v, 30, 130), .45 * gw)) * sl, .2, T, 'fw'); if (G.wind.s) this.to(G.wind.s.playbackRate, ri ? .55 + 1.75 * ri * ri : (.85 + .5 * up(s.v, 30, 130)) * sl, .2, T, 'rw');
    this.to(G.gale.v.gain, ri ? 1.15 * up(ri, .12, 1) ** 1.3 : 0, ri ? .25 : .10, T, 'gale'); this.to(F.gale.frequency, 420 * 11 ** ri, .2, T, 'fga'); if (G.gale.s) this.to(G.gale.s.playbackRate, .62 + 2.3 * ri ** 2.2, .2, T, 'rga');
    this.to(G.flap.v.gain, s.suit ? .18 + .34 * up(s.v, 40, 110) : 0, .1, T, 'flap'); if (G.flap.s) this.to(G.flap.s.playbackRate, (.9 + .6 * up(s.v, 30, 110)) * sl, .15, T, 'rf');
    /* tyres on dirt, sand or snow, or ski and floats on water */
    const on = s.ground && !s.suit, go = up(s.v, 3, 60), sk = cl(s.slip * 2.2); this.to(G.roll.v.gain, on && s.kind !== 'aqua' ? (s.crash ? .5 : 1) * go * (s.road ? .07 : s.inside ? .10 : .26 + .30 * sk + .10 * cl(s.rough / 6)) : 0, .05, T, 'roll');
    this.to(F.roll.frequency, (s.sand > .5 ? 900 : s.snow > .5 ? 1300 : 2100) * (.6 + .5 * go + .5 * sk) * sl, .1, T, 'fr'); if (G.roll.s) this.to(G.roll.s.playbackRate, (.75 + .7 * go) * (s.sand > .5 ? .8 : 1) * sl, .08, T, 'rr');
    this.to(G.water.v.gain, on && s.kind === 'aqua' ? .16 + .5 * go + .3 * sk : on && s.road ? .13 * go : 0, .07, T, 'water'); if (G.water.s) this.to(G.water.s.playbackRate, (.8 + .7 * go) * sl, .1, T, 'rwa'); this.to(F.water.frequency, (1400 + 4200 * go) * sl, .1, T, 'fwa');
    /* between the two colliding worlds the traffic loses its mind: horns and brakes, a little way off and never in front of the music. Its horns sink in pitch as the ground closes in */
    const mad = cl(s.traffic || 0); this.to(G.shore.v.gain, .55 * cl(s.shore || 0), .5, T, 'shore'); this.to(G.traffic.v.gain, .62 * mad, mad ? .5 : .12, T, 'traffic'); this.to(F.traffic.frequency, (1500 + 2100 * mad) * sl, .3, T, 'ftr'); if (G.traffic.s) this.to(G.traffic.s.playbackRate, (1.04 - .12 * mad) * sl, .3, T, 'rtr');
    /* the drift car's tyres: they cry louder and higher the further the tail hangs out */
    const sq = cl(s.squeal || 0); this.to(G.squeal.v.gain, .50 * sq ** 1.3, sq ? .05 : .12, T, 'squeal'); this.to(F.squeal.frequency, (1500 + 4200 * sq) * sl, .08, T, 'fsq'); if (G.squeal.s) this.to(G.squeal.s.playbackRate, (.80 + .26 * sq + .08 * up(s.v, 15, 60)) * sl, .06, T, 'rsq');
  }
}
