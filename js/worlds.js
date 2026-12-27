// THE RECIPE BOOK. Worlds are generated from this file: change a number or add an entry and the generator does the rest.
// Colours are linear light, 0..1. Every arch wall you ride through moves you on to the next universe in the list.
export const RULES = {
  cityEvery: [5200, 5600],      // one city per this many metres (across, downhill)
  cityChance: .84,
  arches: true,                 // a wall of arches between every two rows of cities
  laneGap: 140, jumpGap: 430,   // metres between riding lines, and between ramps on a line
  ramps: { none: .16, small: .34, medium: .66, big: .90 },   // cumulative odds; whatever is left is a MEGA ramp
  balloonEvery: 1150, balloonChance: .62,
  mountains: 520,               // peak height in metres
};
// One biome, one set of colours. fields: eight shades of GREEN (grass is green everywhere); bloom: the single flower colour; wall: main wall, second wall, accent.
export const UNIVERSES = [
  { name: 'Emerald', fields: [[0.031,0.204,0.012],[0.038,0.249,0.015],[0.047,0.309,0.019],[0.034,0.225,0.014],[0.042,0.278,0.017],[0.028,0.183,0.011],[0.051,0.335,0.020],[0.036,0.236,0.014]], leaf: [.27, .52, .18], zen: [1, 1, 1], mid: [1, 1, 1], hor: [1, 1, 1], sea: [[.004, .060, .230], [.010, .420, .520]], glass: [[.03,.28,.66],[.07,.42,.78]], wall: [[.86,.81,.70],[.60,.24,.11],[.95,.70,.05]], roof: [[.62,.15,.06],[.46,.10,.04]], rock: [.60,.40,.22], bloom: [.95,.70,.05], ink: [[0, .72, 1], [1, .02, .42], [1, .82, 0]] },
  { name: 'Bubblegum', fields: [[0.028,0.204,0.035],[0.034,0.249,0.043],[0.042,0.309,0.053],[0.031,0.225,0.039],[0.038,0.278,0.048],[0.025,0.183,0.032],[0.046,0.335,0.058],[0.032,0.236,0.041]], leaf: [.85, .20, .42], zen: [2.6, .60, 1.35], mid: [2.6, .66, 1.05], hor: [1.32, .56, .92], sea: [[.030, .080, .330], [.050, .520, .620]], glass: [[.34,.07,.58],[.50,.14,.72]], wall: [[.90,.78,.82],[.42,.10,.34],[.10,.62,.70]], roof: [[.36,.06,.40],[.27,.04,.31]], rock: [.55,.20,.32], bloom: [.95,.88,.92], ink: [[1, .10, .60], [0, .85, .95], [1, .95, .20]] },
  { name: 'Ultraviolet', fields: [[0.016,0.160,0.047],[0.019,0.195,0.057],[0.024,0.242,0.071],[0.017,0.176,0.052],[0.021,0.217,0.064],[0.014,0.143,0.042],[0.026,0.262,0.077],[0.018,0.184,0.054]], leaf: [.30, .14, .75], zen: [2.4, .30, 1.15], mid: [2.5, .42, 1.1], hor: [1.0, .46, 1.18], sea: [[.030, .020, .200], [.020, .480, .560]], glass: [[.03,.36,.46],[.06,.52,.60]], wall: [[.62,.56,.84],[.20,.11,.46],[.10,.80,.72]], roof: [[.05,.32,.44],[.03,.24,.34]], rock: [.24,.17,.44], bloom: [.10,.80,.78], ink: [[.45, .10, 1], [.10, 1, .75], [1, .15, .55]] },
  { name: 'Tangerine', fields: [[0.048,0.195,0.009],[0.059,0.237,0.011],[0.073,0.295,0.014],[0.053,0.215,0.010],[0.066,0.265,0.013],[0.043,0.175,0.008],[0.079,0.320,0.015],[0.056,0.225,0.011]], leaf: [.95, .30, .04], zen: [1.0, .95, .95], mid: [1.9, .98, .62], hor: [1.42, .70, .30], sea: [[.010, .080, .180], [.040, .440, .420]], glass: [[.03,.20,.40],[.06,.30,.52]], wall: [[.88,.70,.46],[.56,.19,.07],[.05,.40,.60]], roof: [[.40,.08,.04],[.30,.06,.03]], rock: [.60,.22,.09], bloom: [.98,.86,.30], ink: [[1, .32, 0], [.05, .45, 1], [1, .90, .10]] },
  { name: 'Glacier', fields: [[0.023,0.199,0.066],[0.028,0.242,0.081],[0.035,0.301,0.100],[0.026,0.219,0.073],[0.032,0.270,0.090],[0.021,0.178,0.059],[0.038,0.326,0.109],[0.027,0.230,0.077]], leaf: [.40, .85, .90], zen: [.5, 1.2, 1.05], mid: [.55, 1.25, 1.02], hor: [.62, 1.04, 1.08], sea: [[.004, .050, .180], [.060, .560, .640]], glass: [[.04,.36,.68],[.08,.50,.80]], wall: [[.86,.92,.96],[.24,.42,.60],[.95,.30,.46]], roof: [[.06,.19,.44],[.04,.14,.34]], rock: [.42,.55,.68], bloom: [.96,.98,1.], ink: [[.10, .90, 1], [1, .20, .50], [.95, 1, .60]] },
  { name: 'Acid', fields: [[0.051,0.234,0.008],[0.063,0.285,0.009],[0.078,0.354,0.012],[0.057,0.258,0.009],[0.070,0.318,0.011],[0.046,0.210,0.007],[0.084,0.384,0.013],[0.059,0.270,0.009]], leaf: [.70, .95, .05], zen: [2.6, .45, 1.2], mid: [1.5, 1.2, .7], hor: [.92, 1.12, .55], sea: [[.060, .020, .180], [.560, .080, .440]], glass: [[.24,.05,.44],[.36,.09,.58]], wall: [[.84,.86,.62],[.30,.09,.40],[.92,.16,.60]], roof: [[.46,.05,.34],[.34,.04,.26]], rock: [.40,.36,.15], bloom: [.92,.16,.60], ink: [[.72, 1, 0], [1, 0, .72], [0, .80, 1]] },
];
// Stunt effects. Every clean landing deals the next one; pattern picks the trail drawn in trails.js.
export const DECKS = [
  { name: 'Paint', pattern: 0 }, { name: 'Lightning', pattern: 1 }, { name: 'Flame', pattern: 3 }, { name: 'Glitch', pattern: 4 }, { name: 'Stars', pattern: 5 },
];
const A = ['Azure', 'Halo', 'Prisma', 'Vista', 'Nimbus', 'Cobalt', 'Lumen', 'Crystal', 'Mirage', 'Aero', 'Zenith', 'Opal', 'Solar', 'Neon', 'Echo', 'Indigo'], B = ['City', 'Heights', 'Bay', 'Towers', 'Point', 'Springs', 'Harbour', 'Square'];
const D = ['Golden', 'Amber', 'Mirage', 'Saffron', 'Sunstone', 'Oasis', 'Falcon', 'Pearl'], E = ['Sands', 'Dunes', 'Oasis', 'Spires', 'Sail', 'Marina'], P = ['Skyline', 'Cloudbreak', 'Horizon', 'Halo', 'Everview', 'Bluebird', 'Longview', 'Stratos'], Q = ['Peak', 'Summit', 'Ridge', 'Lookout', 'Crest'], of = (L, k) => L[k * L.length | 0];
export const cityName = (a, b, sand) => sand ? of(D, a) + ' ' + of(E, b) : of(A, a) + ' ' + of(B, b), peakName = (a, b) => of(P, a) + ' ' + of(Q, b);
export const wallName = n => ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'][n - 1] ? ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'][n - 1] + ' Arches' : 'Arches ' + n;
