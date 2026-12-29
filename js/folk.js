// People, and what is left of them: villagers, guards, kings and the dead. Bodies are built here, their walking is the same
// recorded walking the rider uses (moves.js). All poses are worked out once and kept in one small picture, so that a whole
// crowd is moved by the graphics chip in a few calls.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, LITE, patch } from './shared.js';
import { PIXGLSL, SADDLE, pixelBody, pixelLooks } from './pixels.js';
import { Sprites } from './sprites.js';
const PI = Math.PI, v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
// ---- the skeleton: who hangs on whom, and how long (cm) ----
const PAR = { Pelvis: null, Spine: 'Pelvis', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck' }, OFF = { Pelvis: [0, 0, 0], Spine: [12.03, -.16, 0], Spine1: [15.3, 0, 0], Spine2: [15.3, 0, 0], Neck: [19.9, 1.56, 0], Head: [6.9, 0, 0] }, LEG = .94, ARM = .95;
for (const [s, k] of [['L_', 1], ['R_', -1]]) { Object.assign(PAR, { [s + 'Clavicle']: 'Neck', [s + 'UpperArm']: s + 'Clavicle', [s + 'Forearm']: s + 'UpperArm', [s + 'Hand']: s + 'Forearm', [s + 'Thigh']: 'Spine', [s + 'Calf']: s + 'Thigh', [s + 'Foot']: s + 'Calf', [s + 'Toe0']: s + 'Foot' }); Object.assign(OFF, { [s + 'Clavicle']: [-6.2, .71, 7.28 * k], [s + 'UpperArm']: [14.1, 0, 0], [s + 'Forearm']: [28.6 * ARM, 0, 0], [s + 'Hand']: [27.1 * ARM, 0, 0], [s + 'Thigh']: [-12, -.37, 8.84 * k], [s + 'Calf']: [39.9 * LEG, 0, 0], [s + 'Foot']: [39.7 * LEG, 0, 0], [s + 'Toe0']: [10.2, 13.6, 0] }); }
const X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1), q0 = new T.Quaternion(), qa = (a, r) => new T.Quaternion().setFromAxisAngle(a, r);
export class Poses {
  constructor(moves) {
    this.B = moves.bones; this.M = moves; this.at = Object.fromEntries(this.B.map((n, i) => [n, i])); this.rows = []; this.clips = {}; this.sit0 = null;
    // the pose everybody is modelled in: standing, arms a little away from the body
    const st = this.take('idle', 0); st.pos.set(0, st.pos.y, 0); this.rest = this.fk(st, { L_UpperArm: [[Z, .20]], R_UpperArm: [[Z, -.20]], L_Forearm: [[Z, .04]], R_Forearm: [[Z, -.04]] }); this.inv = this.B.map(n => { const w = this.rest[n]; return new T.Matrix4().compose(w.p, w.q, v(1, 1, 1)).invert(); });
    this.make();
    const W = this.B.length * 3, H = this.rows.length, d = new Float32Array(W * H * 4); this.rows.forEach((r, y) => d.set(r, y * W * 4)); this.tex = new T.DataTexture(d, W, H, T.RGBAFormat, T.FloatType); this.tex.minFilter = this.tex.magFilter = T.NearestFilter; this.tex.needsUpdate = true; this.rows = null;
  }
  // one moment of a recording. k: 0 to 1 through it
  take(name, k) { const M = this.M, c = M.c.find(c => c.n === name), q = this.B.map(() => new T.Quaternion()), pos = v(); M.sample(c, k, q, pos, 1); return { q, pos }; }
  mix(a, b, k) { return { q: a.q.map((q, i) => q.clone().slerp(b.q[i], k)), pos: a.pos.clone().lerp(b.pos, k) }; }
  // where every bone is. bend: { bone: [[axis in the world, angle], …] } turns it, and all that hangs on it, on top. root: moves the whole body
  fk(p, bend = {}, root = null) {
    const W = {}; this.B.forEach((n, i) => { const P = PAR[n], o = OFF[n]; let q, w; if (!P) { q = p.q[i].clone(); w = p.pos.clone(); w.y *= LEG * 1.0; } else { const u = W[P]; q = u.q.clone().multiply(p.q[i]); w = v(o[0], o[1], o[2]).multiplyScalar(.01).applyQuaternion(u.q).add(u.p); } for (const [a, r] of bend[n] || []) q.premultiply(q0.setFromAxisAngle(a, r)); W[n] = { p: w, q }; });
    if (root) for (const n of this.B) root(W[n]); return W;
  }
  put(W) { const o = new Float32Array(this.B.length * 12), m = new T.Matrix4(); this.B.forEach((n, i) => { m.compose(W[n].p, W[n].q, v(1, 1, 1)).multiply(this.inv[i]); const e = m.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[i * 12 + r * 4 + c] = e[r + c * 4]; }); return this.rows.push(o) - 1; }
  clip(name, N, time, loop, f) { const a = this.rows.length; for (let i = 0; i < N; i++) this.put(f(loop ? i / N : i / (N - 1))); this.clips[name] = { a, N, time, loop }; }
  make() {
    const S = Math.sin, C = Math.cos, TAU = PI * 2, idle = k => this.take('idle', k), walk = k => this.take('walk', k), arm = (up, out = 0, tw = 0) => s => [[X, -up], [Z, out * s], [Y, tw * s]];
    this.clip('idle', 24, 9, true, k => this.fk(idle(k))); this.clip('walk', 24, 1.07, true, k => this.fk(walk(k))); this.clip('jog', 16, .77, true, k => this.fk(this.take('jog', k)));
    // talking with the hands: first one, then both
    this.clip('talk', 28, 4.2, true, k => { const a = TAU * k, up = .55 + .45 * S(a) ** 2, nod = .07 * S(a * 3); return this.fk(idle(k), { R_UpperArm: [[X, -.42 * up], [Z, -.20]], R_Forearm: [[X, -1.25 * up - .18 * S(a * 3)], [Y, .35 * S(a * 2)]], L_UpperArm: [[X, -.12]], L_Forearm: [[X, -.55 * (.5 + .5 * S(a + 2)) ]], Head: [[X, nod], [Y, .16 * S(a * 2 + 1)]], Spine1: [[Y, .07 * S(a)]] }); });
    this.clip('tell', 28, 3.6, true, k => { const a = TAU * k, u = .5 + .5 * S(a); return this.fk(idle(k), { R_UpperArm: [[X, -.55], [Z, -.35 * u]], R_Forearm: [[X, -1.05 - .25 * S(a * 2)], [Y, -.5 * u]], L_UpperArm: [[X, -.55], [Z, .35 * u]], L_Forearm: [[X, -1.05 - .25 * S(a * 2 + .6)], [Y, .5 * u]], Head: [[X, -.06 + .06 * S(a * 2)], [Z, .07 * S(a)]], Spine1: [[X, .05 * S(a * 2)]] }); });
    this.clip('wave', 20, 1.5, true, k => { const a = TAU * k; return this.fk(idle(k), { R_UpperArm: [[X, -.35], [Z, -2.25]], R_Forearm: [[Z, -.25 + .55 * S(a * 2)]], Head: [[Z, .08], [X, -.08]], Spine1: [[Z, .05]] }); });
    this.clip('cheer', 20, .95, true, k => { const a = TAU * k, j = Math.max(0, S(a)), c = Math.max(0, -S(a)); return this.fk(idle(k), { R_UpperArm: [[X, -.3], [Z, -2.5 + .35 * c]], L_UpperArm: [[X, -.3], [Z, 2.5 - .35 * c]], R_Forearm: [[Z, .35 * S(a * 2)]], L_Forearm: [[Z, -.35 * S(a * 2)]], Head: [[X, -.2]], L_Thigh: [[X, -.45 * c]], R_Thigh: [[X, -.45 * c]], L_Calf: [[X, .85 * c - .45 * c + .25 * j]], R_Calf: [[X, .85 * c - .45 * c + .25 * j]] }, w => { w.p.y += .22 * j - .10 * c; }); });
    this.clip('bow', 20, 1.7, false, k => { const b = S(PI * k); return this.fk(idle(k), { Spine: [[X, .45 * b]], Spine1: [[X, .32 * b]], L_Thigh: [[X, -.45 * b]], R_Thigh: [[X, -.45 * b]], R_UpperArm: [[X, -.2 * b]], R_Forearm: [[X, -1.5 * b], [Y, .9 * b]], Head: [[X, .22 * b]] }); });
    this.clip('hammer', 18, 1.15, true, k => { const u = k < .55 ? ss(0, .55, k) : 1 - ss(.55, .72, k) ; return this.fk(idle(k), { Spine: [[X, .28 - .22 * u]], L_Thigh: [[X, -.28 + .22 * u]], R_Thigh: [[X, -.28 + .22 * u]], R_UpperArm: [[X, -.75 - 1.5 * u], [Z, -.15]], R_Forearm: [[X, -.55 - 1.0 * u]], L_UpperArm: [[X, -.6], [Z, -.1]], L_Forearm: [[X, -.9]], Head: [[X, .22]] }); });
    this.clip('sit', 24, 6, true, k => { const a = TAU * k; return this.fk(idle(k), { Spine: [[X, -.06]], L_Thigh: [[X, -1.5], [Z, .16]], R_Thigh: [[X, -1.5], [Z, -.16]], L_Calf: [[X, 0], [Z, 0]], R_Calf: [[X, 0]], L_UpperArm: [[X, -.45], [Z, .24]], R_UpperArm: [[X, -.45], [Z, -.24]], L_Forearm: [[X, -1.1]], R_Forearm: [[X, -1.1 - .3 * Math.max(0, S(a))], [Y, .3 * S(a)]], Head: [[Y, .22 * S(a + .5)], [X, .05]] }, w => { w.p.y -= .36; }); });
    this.clip('guard', 24, 7, true, k => this.fk(idle(k), { R_UpperArm: [[X, -.55], [Z, -.28]], R_Forearm: [[X, -.95], [Y, -.2]], Head: [[Y, .35 * S(TAU * k)]] }));
    const rod = { R_UpperArm: [[X, -.55], [Z, -.28]], R_Forearm: [[X, -.95], [Y, -.2]] };
    this.clip('tellG', 28, 3.6, true, k => { const a = TAU * k, u = .5 + .5 * S(a); return this.fk(idle(k), { ...rod, L_UpperArm: [[X, -.55], [Z, .35 * u]], L_Forearm: [[X, -1.05 - .25 * S(a * 2 + .6)], [Y, .5 * u]], Head: [[X, -.05 + .06 * S(a * 2)], [Y, .14 * S(a)]], Spine1: [[X, .04 * S(a * 2)]] }); });
    this.clip('waveG', 20, 1.5, true, k => { const a = TAU * k; return this.fk(idle(k), { ...rod, L_UpperArm: [[X, -.35], [Z, 2.2]], L_Forearm: [[Z, .25 - .5 * S(a * 2)]], Head: [[Z, -.08], [X, -.06]] }); });
    // out of the way: a flat dive to the front, arms first, a slide in the sand, and up again
    this.clip('leap', 26, 1.3, false, k => { const a = ss(.02, .20, k) * (1 - ss(.68, .97, k)), f = ss(0, .10, k) * (1 - ss(.30, .42, k)), low = ss(.22, .40, k) * (1 - ss(.66, .95, k)), kn = ss(.62, .78, k) * (1 - ss(.82, 1, k)), r = qa(X, 1.44 * a); return this.fk(idle(0), { R_UpperArm: [[X, -2.75 * a], [Z, -.16 * a]], L_UpperArm: [[X, -2.75 * a], [Z, .16 * a]], Head: [[X, -.55 * a]], L_Thigh: [[X, -.9 * kn]], R_Thigh: [[X, .22 * f - .5 * kn]], L_Calf: [[X, .5 * f + 1.1 * kn]], R_Calf: [[X, .8 * f + 1.2 * kn]] }, w => { w.p.y -= .9; w.p.applyQuaternion(r); w.q.premultiply(r); w.p.y += .9 + .42 * f - .73 * low - .12 * kn; }); });
    // ---- the dead on motorbikes: hands on the bar, knees at the tank. A = in the air, T = shaking a fist, H = has been bumped ----
    { const ry = SADDLE - this.rest.Pelvis.p.y, sit = (o = {}) => { const L = .42 + (o.lean || 0), up = o.up || 0, b = { Spine: [[X, L * .6], [Z, o.roll || 0]], Spine2: [[X, L * .4]], Head: [[X, .10 - L + (o.nod || 0)], [Y, o.look || 0]] }; for (const [s, k] of [['L_', 1], ['R_', -1]]) { b[s + 'Thigh'] = [[X, -L * .6 - 1.18 + up], [Z, .24 * k - (o.roll || 0)]]; b[s + 'Calf'] = [[X, 1.42 - up * 1.3], [Z, -.12 * k]]; b[s + 'Foot'] = [[X, -.24]]; b[s + 'UpperArm'] = [[X, -L - .92 + (o.arm || 0)], [Z, .26 * k]]; b[s + 'Forearm'] = [[X, -.28 - (o.bend || 0)], [Z, -.16 * k]]; } if (o.fist !== undefined) { b.L_UpperArm = [[X, -.4 - L], [Z, 2.15]]; b.L_Forearm = [[Z, .35 + .5 * o.fist]]; } return this.fk(idle(0), b, w => { w.p.y += ry + (o.y || 0); }); };
      this.clip('goon', 12, .62, true, k => sit({ y: .018 * S(TAU * k * 2), lean: .04 * S(TAU * k), nod: .07 * S(TAU * k * 2 + 1), look: .10 * S(TAU * k) })); this.clip('goonA', 10, .5, true, k => sit({ lean: -.12 + .05 * S(TAU * k), arm: .10, nod: -.18, up: .16, y: .02 })); this.clip('goonT', 14, .7, true, k => sit({ fist: S(TAU * k * 2), look: .5, lean: -.10, nod: .08 * S(TAU * k * 2) })); this.clip('goonH', 12, .5, true, k => sit({ roll: .34 * S(TAU * k), nod: .35 * S(TAU * k * 2), lean: .2, look: .4 * S(TAU * k + 1) })); }
    // ---- the dead ----
    // Bake once. The spine pitches independently of the planted legs.
    const pulse=(a,b,c,k)=>ss(a,b,k)*(1-ss(b,c,k));
    const pose=(base,{lean=.29,roll=0,twist=0,nod=0,tilt=.14,left=.36,right=.58,
      spread=.15,elbow=.19,down=0,side=0,advance=0,knee=.16,turn=0,fall=0,claw=.34}={})=>{
      const bend={Spine:[[X,lean*.61],[Z,roll]],Spine2:[[X,lean*.39],[Y,twist]],
        Head:[[X,nod-lean*.57],[Z,tilt],[Y,-twist*.52]],L_Clavicle:[[Z,-.22]],R_Clavicle:[[Z,.064]]};
      for(const k of [-1,1]){
        const s=k>0?'L_':'R_';
        bend[s+'UpperArm']=arm(lean+(k>0?left:right),spread,.04)(k);
        bend[s+'Forearm']=[[X,-elbow*(k>0?1:.72)]];
        bend[s+'Hand']=[[X,claw],[Z,k*.19]];
        bend[s+'Thigh']=[[X,-lean*.61-knee*.52],[Z,-roll]];
        bend[s+'Calf']=[[X,knee]];
        bend[s+'Foot']=[[X,-knee*.48]];
      }
      const rot=qa(Y,turn).multiply(qa(X,fall));
      return this.fk(base,bend,w=>{
        if(turn||fall){w.p.y-=.84;w.p.applyQuaternion(rot);w.p.y+=.84;w.q.premultiply(rot);}
        w.p.x+=side;w.p.y-=down;w.p.z+=advance;
      });
    };
    const clip=(name,N,time,loop,fn)=>{
      this.clip(name,N,time,loop,fn);
      // The mushroom carrier folds over its hips even during a reaction.
      this.clip('_h_'+name,N,time,loop,k=>{
        const W=fn(k),pivot=W.Spine.p.clone(),rot=qa(X,.71);
        for(const n of this.B){
          if(n==='Pelvis'||/Thigh|Calf|Foot|Toe/.test(n))continue;
          W[n].p.sub(pivot).applyQuaternion(rot).add(pivot);W[n].q.premultiply(rot);
        }
        W.Head.q.premultiply(qa(X,-.58));return W;
      });
    };
    for(const [name,time] of [['dead1',2.1],['dead2',2.7],['gauntW',2.42],['bruteW',1.68],['rush',.74]]){
      const stomp=name==='bruteW',run=name==='rush',long=name==='gauntW',lurch=name==='dead2';
      clip(name,32,time,true,k=>{
        const u=run?k:lurch?.5*ss(0,.68,k)+.5*ss(.68,1,k):k-.045*S(TAU*k);
        const a=TAU*u,w=S(a),catchStep=pulse(.52,.725,.91,k),load=Math.pow(Math.abs(C(a)),8);
        const base=run?this.take('jog',u):this.mix(walk(u),idle(0),long?.14:.32);
        if(name==='dead1'){
          const drag=walk(.65+.055*S(a));
          for(const bone of ['R_Thigh','R_Calf','R_Foot'])base.q[this.at[bone]].slerp(drag.q[this.at[bone]],.69);
        }
        return pose(base,{lean:run?.64:stomp?.31+.12*load:lurch?.23+.52*catchStep:.34+.095*C(a),
          roll:.084+w*(stomp?.2:.13),twist:w*(stomp?.46:.21),side:-w*(stomp?.105:.062),
          down:stomp?.085*load:lurch?.10*catchStep:.016+.02*S(2*a),knee:stomp?.31:.14,
          left:run?-.71+.32*w:stomp?.24-.63*w:long?.19-.37*w:.81+.32*w,
          right:run?-.71-.32*w:stomp?.31+.63*w:long?.34+.42*w:1.11+.25*C(a),
          spread:stomp?.43:.12,tilt:long?-.36+.2*w:.26-.17*w,nod:.11*S(2*a)-.41*catchStep});
      });
    }
    clip('sway',46,4.6,true,k=>{
      const a=k*TAU,t=pulse(.59,.63,.72,k)-pulse(.69,.71,.8,k)*.54;
      return pose(idle(k),{lean:.41+.09*C(a),roll:.14*S(a),tilt:.46*C(a)+.35*t,
        nod:.24+.32*S(a)-.51*t,twist:.21*C(a),right:.12+.35*t,left:.06,side:-.064*S(a)});
    });
    for(const [name,time] of [['grab',.95],['bruteS',1.28],['scream',1.65]]){
      const slam=name==='bruteS',cry=name==='scream';
      clip(name,30,time,false,k=>{
        const wind=pulse(0,.36,.54,k),strike=ss(.37,.56,k)*(1-ss(.69,1,k)),shout=pulse(.06,.41,.97,k);
        const lift=cry?.24+.43*shout:.47+(slam?2.29:.41)*wind+(slam?.12:.94)*strike;
        return pose(idle(0),{lean:cry?.5-.85*shout:.26-.56*wind+(slam?1.02:.5)*strike,
          left:lift,right:lift+.074,spread:cry?.21+1.05*shout:.2+.43*wind-.22*strike,
          elbow:.24+.73*wind-.22*strike,claw:.28-.55*strike,advance:.29*strike-.13*wind,
          down:(slam?.34:.115)*strike,knee:.16+(slam?1.45:.42)*strike,
          tilt:cry?.14*S(k*47)*shout:.14*(1-strike),nod:cry?-.95*shout:-.3*wind+.12*strike});
      });
    }
    for(const [name,time] of [['hit',.5],['spin',.82],['fly',.94],['stun',1.34]]){
      clip(name,26,time,false,k=>{
        const b=pulse(0,.19,1,k),air=name==='fly'?S(PI*k):0,stun=name==='stun',spin=name==='spin';
        const j=stun?S(k*PI*5)*S(PI*k):b;
        return pose(idle(0),{lean:.25-(stun?-.34:.81)*b,twist:.59*j,roll:-.28*j,side:.116*j,
          turn:spin?TAU*ss(0,.92,k):0,fall:-.86*air,down:.08*b-.21*air,tilt:.38*j,
          nod:stun?.58*b:-.62*b,left:.42+.56*j,right:.7-.6*j,spread:.19+1.12*b,knee:.15+.62*air});
      });
    }
    for(const dir of [-1,1])clip(dir<0?'fallB':'fallF',24,dir<0?.72:.8,false,k=>{
      const f=ss(.07,.87,k),bounce=.053*pulse(.865,.922,1,k),b=S(PI*k);
      return pose(idle(0),{lean:.19*(1-f),fall:dir*(PI*.5*f-bounce),down:.68*f-bounce,
        advance:dir*.64*f,twist:.09*b,knee:.14+.69*b,tilt:.54*f,nod:-.17*f,
        left:dir>0?2.97*f:.3*(1-f),right:.24*(1-f),spread:.18+.94*f,elbow:.19*(1-f)});
    });
    clip('rise',38,1.9,false,k=>{
      const u=.47*ss(0,.29,k)+.33*ss(.29,.64,k)+.20*ss(.68,1,k),pull=1-u;
      return pose(idle(0),{down:2.04*pull,roll:.27*S(13*k)*pull,lean:.32+.58*pulse(.27,.69,.99,k),
        left:.56+2.34*pull,right:.81+1.82*pull,elbow:.22+.83*pulse(.21,.39,.68,k),nod:-.31*pull,claw:.55*S(22*k)*pull});
    });
    // Pull the chest forward between alternating planted hands. Legs trail flat.
    const crawl=(k,reach=0)=>{const a=k*TAU,w=S(a);
      const W=pose(idle(0),{fall:1.51,down:.668+.019*C(2*a),lean:-.36-.16*reach,
        roll:.046*w,twist:.14*w,nod:-1.02,tilt:.08,side:.064*w,knee:.05,elbow:.36,
        left:1.36+.51*w,right:1.36-.53*w+1.24*reach,spread:.37,advance:.08*S(2*a)+.24*reach,claw:-.65});
      for(const side of [-1,1]){
        const key=side>0?'L_':'R_',A=W[key+'UpperArm'],E=W[key+'Forearm'],H=W[key+'Hand'];
        const t=side*w,grab=side<0?reach:0;
        const target=v(side*(.35+.045*t),.092+.115*Math.max(0,side*C(a))+.07*grab,.63+.26*t+.76*grab);
        const axis=target.sub(A.p),len=cl(axis.length(),.105,.527);
        axis.normalize();
        const bend=v(side,.48,-.45);bend.addScaledVector(axis,-bend.dot(axis)).normalize();
        const along=(.2717**2-.25745**2+len*len)/(2*len);
        const elbow=A.p.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,.2717**2-along**2)));
        const wrist=A.p.clone().addScaledVector(axis,len);
        const align=(bone,dir)=>bone.q.premultiply(new T.Quaternion().setFromUnitVectors(X.clone().applyQuaternion(bone.q),dir.normalize()));
        align(A,elbow.clone().sub(A.p));align(E,wrist.clone().sub(elbow));align(H,v(side*.12,-.21,1));
        E.p.copy(elbow);H.p.copy(wrist);
      }
      return W;
    };
    this.clip('crawlW',30,1.53,true,k=>crawl(k));
    this.clip('crawlG',22,.86,false,k=>crawl(.08,pulse(.17,.54,.96,k)));
    for(const name of ['hit','fallB','fallF','spin','fly','stun','scream']){
      const {time}=this.clips[name],falling=name==='fallB'||name==='fallF';
      this.clip('_c_'+name,18,time,false,k=>{
        const u=ss(0,.84,k),shock=pulse(0,.22,1,k),W=crawl(.11*shock);
        const rotation=qa(Y,name==='spin'?TAU*u:0).multiply(qa(Z,falling?u*.97:.32*shock));
        for(const bone of this.B){
          const w=W[bone];
          w.p.y-=.19;w.p.applyQuaternion(rotation);w.q.premultiply(rotation);
          w.p.y+=.19+(name==='fly'?.59:.073)*shock-(falling?.15*u:0);
          w.p.z-=.17*shock;
        }
        return W;
      });
    }
    this.clip('_crawlIdle',24,4.6,true,k=>crawl(.04*S(k*TAU)));
    this.clip('_crawlRise',28,1.9,false,k=>{const W=crawl(k);for(const n of this.B)W[n].p.y-=(1-ss(.02,.95,k))*.95;return W;});

  }
  // the two rows to mix for a clip at the time t (seconds). Gives [row, row, how far between them]
  row(name, t, o) { const c = this.clips[name]; let x = t / c.time * (c.loop ? c.N : c.N - 1); if (c.loop) { x = ((x % c.N) + c.N) % c.N; const i = Math.floor(x); o[0] = c.a + i; o[1] = c.a + (i + 1) % c.N; o[2] = x - i; } else { x = cl(x, 0, c.N - 1); const i = Math.min(c.N - 2, Math.floor(x)); o[0] = c.a + i; o[1] = c.a + i + 1; o[2] = x - i; } return o; }
}

// ---- bodies ----
const SKIN = 0, HAIR = 1, C1 = 2, C2 = 3, HIDE = 4, IRON = 5, WHITE = 6, DARK = 7, GOLD = 8, GLOW = 9, STRAW = 10, WOOD = 11;
class Body {
  constructor(poses, low) { Object.assign(this, { P: [], K: [], I: [], R: poses.rest, ix: poses.at, low }); }
  p(n) { return this.R[n].p.clone(); }
  // rings of points laid along a line, joined to a skin. ring: { p, a, b, d?, f?, w: [bone, bone, share of the second], s: slot, o: shade, q: 2 round … 4 square }
  loft(rings, n = this.low ? 6 : 10, caps = [1, 1]) {
    const base = [], put = (p, r) => { this.P.push(p.x, p.y, p.z); const [a, b = a, w = 0] = r.w; this.K.push(this.ix[a], this.ix[b], w, r.s + .98 * cl(r.o ?? 1, 0, 1)); return this.P.length / 3 - 1; };
    rings.forEach((r, i) => { const A = rings[Math.max(0, i - 1)].p, B = rings[Math.min(rings.length - 1, i + 1)].p, d = (r.d || v().subVectors(B, A)).clone().normalize(), f = (r.f || Z).clone(); f.addScaledVector(d, -f.dot(d)); if (f.lengthSq() < 1e-4) f.set(0, 0, 1).addScaledVector(d, -d.z); f.normalize(); const s = v().crossVectors(d, f), row = []; for (let k = 0; k < n; k++) { const t = k / n * PI * 2, c = Math.cos(t), e = Math.sin(t), g = r.q ? 1 / (Math.abs(c) ** r.q + Math.abs(e) ** r.q) ** (1 / r.q) : 1, x = e * g * r.a, z = c * g * (c > 0 ? r.b : r.c ?? r.b); row.push(put(r.p.clone().addScaledVector(s, x).addScaledVector(f, z + (r.bump ? r.bump(c, e) : 0)), r)); } base.push(row); });
    for (let i = 0; i < base.length - 1; i++) for (let k = 0; k < n; k++) { const a = base[i][k], b = base[i][(k + 1) % n], c = base[i + 1][k], d = base[i + 1][(k + 1) % n]; this.I.push(a, b, c, b, d, c); }
    for (const [e, on, i] of [[0, caps[0], 0], [1, caps[1], base.length - 1]]) if (on) { const m = put(rings[i].p.clone(), rings[i]); for (let k = 0; k < n; k++) { const a = base[i][k], b = base[i][(k + 1) % n]; if (e) this.I.push(a, b, m); else this.I.push(b, a, m); } } return this;
  }
  // a flat piece of cloth or leaf of anything: rows of points, seen from both sides
  sheet(rows, w, s, o = 1) { const at = rows.map((R, j) => R.map((p, i) => { this.P.push(p.x, p.y, p.z); const [a, b = a, k = 0] = w(j / (rows.length - 1), i / (R.length - 1)); this.K.push(this.ix[a], this.ix[b], k, s + .98 * o * (.75 + .25 * (1 - j / rows.length))); return this.P.length / 3 - 1; })); for (let j = 0; j < at.length - 1; j++) for (let i = 0; i < at[j].length - 1; i++) { const a = at[j][i], b = at[j][i + 1], c = at[j + 1][i], d = at[j + 1][i + 1]; this.I.push(a, c, b, b, c, d); } return this; }
  ball(p, a, b, c, w, s, o = 1, n) { const L = []; const m = this.low ? 3 : 5; for (let i = 0; i <= m; i++) { const t = -PI / 2 + PI * i / m, r = Math.max(.02, Math.cos(t)); L.push({ p: p.clone().add(v(0, Math.sin(t) * b, 0)), a: a * r, b: c * r, d: Y, w: [w], s, o }); } return this.loft(L, n, [0, 0]); }
  limb(from, to, r0, r1, w0, w1, s, o = {}) { const A = this.p(from), B = this.p(to), n = this.low ? 2 : 4, L = []; for (let i = 0; i <= n; i++) { const t = i / n; L.push({ p: A.clone().lerp(B, t), a: lerp(r0, r1, t) * (1 + (o.belly || 0) * Math.sin(PI * t)), b: lerp(r0, r1, t) * (1 + (o.belly || 0) * Math.sin(PI * t)), w: t < .5 ? [w0, o.prev || w0, (o.prev ? .5 : 0) * (1 - t * 2)] : [w0, w1, .5 * (t * 2 - 1)], s, o: o.o ?? 1 }); } return this.loft(L, undefined, [0, o.cap ? 1 : 0]); }
  done(name) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setIndex(this.I); g.computeVertexNormals(); g.setAttribute('aB', new T.Float32BufferAttribute(this.K, 4)); g.name = name; return g; }
}
// o: which clothes, hair and hat. dead: torn, hollow, with glowing eyes
function build(poses, o, low) {
  const B = new Body(poses, low), R = poses.rest, hip = B.p('Pelvis'), n = low ? 7 : 12, fat = o.fat || 1, wo = o.woman ? 1 : 0, dead = o.dead ? 1 : 0, sh = (B.p('L_UpperArm').y + B.p('R_UpperArm').y) / 2, nk = B.p('Neck'), y = t => lerp(hip.y - .06, sh + .015, t), mid = (t, z = 0) => v(0, y(t), lerp(hip.z, nk.z - .01, t) + z), tw = t => t < .28 ? ['Pelvis', 'Spine', t / .28 * .6] : t < .55 ? ['Spine', 'Spine1', (t - .28) / .27 * .7] : ['Spine1', 'Spine2', Math.min(1, (t - .55) / .25)];
  // trunk
  const T1 = [[0, .172, .128], [.16, .170 - .004 * wo, .124], [.34, .150 - .022 * wo, .110], [.52, .160 - .012 * wo, .116], [.70, .186 - .016 * wo, .128 + .014 * wo], [.86, .206 - .018 * wo, .120], [.98, .212 - .018 * wo, .106], [1.055, .188 - .016 * wo, .094], [1.115, .118, .082], [1.17, .062, .062]]; B.loft(T1.map(([t, a, b]) => ({ p: mid(t, wo && t > .6 && t < .8 ? .010 : 0), a: a * fat, b: b * fat * (1 + (o.belly || 0) * Math.sin(PI * cl(t * 1.5, 0, 1))), c: b * fat, q: 2.5, w: tw(t), s: o.vest && t > .30 ? C2 : C1, o: .62 + .38 * ss(0, .25, Math.abs(t - .30)) })), n, [0, 0]);
  // belt
  if (!o.robe || o.sash) B.loft([.225, .30].map(t => ({ p: mid(t), a: (.166 - .008 * wo) * fat, b: .122 * fat * (1 + (o.belly || 0) * .7), c: .122 * fat, q: 2.5, w: tw(t), s: o.sash ? C2 : HIDE })), n, [0, 0]); if (!low) B.loft([-.01, .012].map(z => ({ p: mid(.262, .125 * fat * (1 + (o.belly || 0) * .7) + z), a: .026, b: .022, d: Z, f: Y, q: 4, w: ['Spine'], s: GOLD })), 8, [0, 1]);
  // skirt of the tunic, dress or robe: it swings with the legs
  { const len = o.robe ? .74 : o.dress ? .66 : o.coat ? .42 : .24, m = low ? 3 : o.robe || o.dress ? 7 : 4, L = []; for (let i = 0; i <= m; i++) { const t = i / m, h = y(.22) - len * t - .02, wide = (o.robe || o.dress ? .160 + (o.dress ? .19 : .13) * t ** .8 : .168 + .075 * t) * fat; L.push({ p: v(0, h, lerp(hip.z, R.L_Foot.p.z + .02, t * .5)), a: wide, b: wide * .82, d: Y, q: 2.2, w: ['Pelvis'], s: !low && i === m && !dead ? C2 : C1, o: 1 - .30 * (1 - t) * .8, bump: low ? null : (c, e) => .012 * t * Math.sin(Math.atan2(e, c) * 7 + 1) }); } const k0 = B.K.length; B.loft(L.reverse(), low ? 8 : 16, [0, 0]);
    for (let i = k0; i < B.K.length; i += 4) { const j = i / 4, px = B.P[j * 3], py = B.P[j * 3 + 1], down = ss(y(.2), y(.2) - .5, py), side = px > 0 ? 'L_' : 'R_', near = Math.abs(px) / .16; B.K[i] = B.ix.Pelvis; B.K[i + 1] = B.ix[side + (py < R.L_Calf.p.y ? 'Calf' : 'Thigh')]; B.K[i + 2] = (o.robe || o.dress ? .42 : .62) * down * cl(near, .25, 1) + .12; } }
  if (o.apron) { const J = low ? 4 : 11, N1 = low ? 4 : 8, bz = t => { let i = 0; while (i < T1.length - 2 && t > T1[i + 1][0]) i++; const [a, , b] = T1[i], [c, , d] = T1[i + 1], k = cl((t - a) / (c - a), 0, 1); return [lerp(T1[i][1], T1[i + 1][1], k) * fat, lerp(b, d, k) * fat * (1 + (o.belly || 0) * Math.sin(PI * cl(t * 1.5, 0, 1)))]; }, sk = o.dress ? .19 : .075, sl = o.dress ? .66 : .24; B.sheet(Array.from({ length: J + 1 }, (_, j) => { const h = lerp(.80, -.62, j / J), under = Math.max(0, (.22 - h) * (y(1) - y(0)) / sl), [aw, ab] = bz(Math.max(0, h)), W = h < .22 ? Math.max(aw, ((o.dress ? .160 : .168) + sk * Math.min(1, under) ** .8) * fat) : aw, D = h < .22 ? Math.max(ab, W * .82) : ab; return Array.from({ length: N1 + 1 }, (_, i, f = (i / N1 - .5) * 2, a = f * (h > .34 ? .62 : .98)) => v(Math.sin(a) * W * 1.06, y(h), lerp(hip.z, h > 0 ? nk.z - .01 : R.L_Foot.p.z + .02, h > 0 ? h : Math.min(1, under) * .5) + Math.cos(a) * D * 1.06 + .014)); }), t => t < .5 ? ['Spine1', 'Spine', t / .5] : ['Pelvis', 'Pelvis', 0], o.apron === 2 ? HIDE : WHITE); }
  // legs and boots
  for (const s of ['L_', 'R_']) { const k = s === 'L_' ? 1 : -1, ft = B.p(s + 'Foot'), to = B.p(s + 'Toe0'); if (!o.robe) { B.limb(s + 'Thigh', s + 'Calf', .088 * fat, .062, s + 'Thigh', s + 'Calf', o.dress ? SKIN : C2, { belly: .06, o: .8 }); B.limb(s + 'Calf', s + 'Foot', .062, .046, s + 'Calf', s + 'Foot', o.barefoot ? SKIN : o.boots === 0 ? C2 : HIDE, { prev: s + 'Thigh', belly: .16 }); if (!low && !o.barefoot && o.boots !== 0) B.loft([.42, .47].map(t => ({ p: B.p(s + 'Calf').lerp(ft, t), a: .074, b: .078, w: [s + 'Calf'], s: HIDE, o: .7 })), 10, [0, 0]); }
    const F = v().subVectors(to, ft).setY(0).normalize(), sole = .012, g = o.barefoot ? .9 : 1.06, fl = t => ft.clone().addScaledVector(F, t).setY(0); B.loft([[-.075, .034, .032, .05], [-.03, .043, .046, .062], [.045, .046, .040, .052], [.125, .050, .028, .036], [.185, .036, .018, .024]].map(([z, a, b, h]) => ({ p: fl(z * g).setY(sole + h * .75), a: a * g, b: h * .78 * g, d: F, f: Y, q: 2.6, w: z > .1 ? [s + 'Foot', s + 'Toe0', .7] : [s + 'Foot'], s: o.barefoot ? SKIN : HIDE, o: .85 })), low ? 5 : 9, [1, 1]); }
  // arms and hands
  for (const s of ['L_', 'R_']) { const k = s === 'L_' ? 1 : -1, sl = o.sleeve ?? 1; B.ball(B.p(s + 'UpperArm').add(v(-.026 * k, -.006, 0)), .076 * fat, .072, .078, s + 'UpperArm', o.vest && !o.bare ? C1 : o.bare ? SKIN : C1, .95, low ? 6 : 10); B.limb(s + 'UpperArm', s + 'Forearm', .062 * (.7 + .3 * fat), .048, s + 'UpperArm', s + 'Forearm', o.bare ? SKIN : C1, { belly: .08 }); const wide = o.robe && !dead ? 1.75 : 1; B.limb(s + 'Forearm', s + 'Hand', .048, .034 * wide + (sl > .5 ? .004 : 0), s + 'Forearm', s + 'Hand', sl > .5 ? C1 : SKIN, { prev: s + 'UpperArm', belly: .10 });
    if (sl > .5 && !low) B.loft([.86, 1.0].map(t => ({ p: B.p(s + 'Forearm').lerp(B.p(s + 'Hand'), t), a: .044 * wide, b: .044 * wide, w: [s + 'Forearm'], s: o.robe ? C2 : HIDE })), 10, [0, 0]);
    const h = B.p(s + 'Hand'), d = v(1, 0, 0).applyQuaternion(R[s + 'Hand'].q), side = v(0, 0, 1); B.loft([[0, .026, .022], [.035, .030, .040], [.085, .026, .044], [.135, .020, .036], [.172, .012, .022]].map(([t, a, b]) => ({ p: h.clone().addScaledVector(d, t), a, b, d, f: side, q: 2.6, w: [s + 'Hand'], s: SKIN, o: 1 - t })), low ? 5 : 8, [0, 1]); if (!low) B.loft([[.03, .012], [.065, .014], [.10, .009]].map(([t, r]) => ({ p: h.clone().addScaledVector(d, t).addScaledVector(side, .034 + t * .35), a: r, b: r, w: [s + 'Hand'], s: SKIN })), 6, [0, 1]); }
  // head: jaw, cheeks, brow, crown
  const H = B.p('Head'), hd = o.head || 1.30, c = H.clone().add(v(0, .082 * hd, .022)), hp = (h, z = 0) => v(c.x, c.y + h * hd, c.z + z * hd), hw = ['Head'], jaw = dead ? .012 : 0; B.loft([[nk.y - .03, .058, .056], [H.y + .01, .052, .054]].map(([h, a, b]) => ({ p: v(0, h, lerp(nk.z, H.z, .5) + .006), a, b, d: Y, w: ['Neck', 'Head', .5], s: SKIN, o: .62 })), low ? 6 : 10, [0, 0]);
  B.loft([[-.112 - jaw, .030, .034, .020, .030], [-.098 - jaw, .050, .056, .040, .014], [-.060, .069, .076, .070, .006], [-.015, .079, .088, .088, 0], [.030, .083, .090, .098, 0], [.075, .080, .086, .098, -.002], [.112, .064, .068, .080, -.006], [.136, .036, .040, .048, -.010], [.144, .008, .010, .012, -.012]].map(([h, a, b, bk, z]) => ({ p: hp(h, z), a: a * hd, b: b * hd, c: bk * hd, d: Y, q: 2.25, w: hw, s: SKIN, o: h < -.07 ? .72 : 1 })), low ? 8 : 14, [1, 0]);
  if (!low) { // nose, ears, eyes, brows, mouth
    B.loft([[.030, .008, .006], [.004, .012, .016], [-.020, .017, .024], [-.031, .012, .012]].map(([h, a, b]) => ({ p: hp(h, .083 + b * .4), a: a * hd, b: b * hd, d: Y, w: hw, s: SKIN, o: .92 })), 7, [1, 1]); for (const k of [1, -1]) { B.ball(hp(.004, -.004).add(v(.083 * hd * k, 0, 0)), .012, .026, .018, 'Head', SKIN, .8, 6);
      const e = hp(.022, .0835).add(v(.034 * hd * k, 0, -.004)), disc = (p, a, b, s, z) => { const f = v(.30 * k, .02, 1).normalize(), x = v().crossVectors(Y, f).normalize(), y1 = v().crossVectors(f, x), P = p.clone().addScaledVector(f, z), L = []; const i0 = B.P.length / 3; for (let i = 0; i <= 9; i++) { const t = i / 9 * PI * 2, q = i ? P.clone().addScaledVector(x, Math.cos(t) * a).addScaledVector(y1, Math.sin(t) * b) : P; B.P.push(q.x, q.y, q.z); B.K.push(B.ix.Head, B.ix.Head, 0, s + .97); if (i > 1) L.push(i0, i0 + i - 1, i0 + i); } L.push(i0, i0 + 9, i0 + 1); B.I.push(...L); };
      if (dead) { disc(e, .021, .017, DARK, .001); disc(e, .011, .011, GLOW, .004); } else { disc(e, .0185, .0205, WHITE, .001); disc(e.clone().add(v(-.002 * k, -.001, 0)), .0125, .0165, DARK, .004); disc(e.clone().add(v(.004, .007, 0)), .0042, .0046, WHITE, .0068); }
      B.loft([-1, 0, 1].map(t => ({ p: hp(.055 + (dead ? -.012 * t * k : .006 * (1 - t * t)), .086 - .010 * Math.abs(t * k + 1) * .5).add(v((.034 + .021 * t) * hd * k, 0, -.004 - .006 * (t * 1 + 1))), a: .0062, b: .0050, w: hw, s: o.bald && !o.beard ? HIDE : HAIR })), 5, [1, 1]); }
    if (dead) B.ball(hp(-.066, .066), .024, .021, .014, 'Head', DARK, 1, 8); else if (!o.beard) B.loft([-1, -.4, .4, 1].map(t => ({ p: hp(-.060 + .013 * t * t, .077 - .010 * t * t).add(v(.026 * hd * t, 0, .002)), a: .0058, b: .0040, w: hw, s: DARK, o: .7 })), 5, [1, 1]);
  }
  // hair: a cap that leaves the face free, and what hangs down
  const cap = (g, lowF, lowB, s, m = low ? 4 : 7) => { const N = low ? 8 : 14, rows = []; for (let j = 0; j <= m; j++) { const row = []; for (let i = 0; i <= N; i++) { const t = i / N * PI * 2 + PI, f = Math.cos(t), lo = lerp(lowB, lowF, ss(-.15, .62, f)), h = lerp(.150, lo, (j / m) ** 1.25), r = j ? Math.sqrt(Math.max(0, 1 - Math.max(0, h - .02) ** 2 / .0177)) : 0; const bk = f > 0 ? .092 : .102, tuck = h < -.02 ? 1 - (-.02 - h) * (o.long ? -.4 : 1.6) : 1; row.push(hp(h, 0).add(v(Math.sin(t) * (.085 + g) * r * hd * tuck, 0, f * (bk + g) * r * hd * tuck - .002))); } rows.push(row); } const a = B.I.length; B.sheet(rows, () => hw, s); for (let i = a; i < B.I.length; i += 3) [B.I[i + 1], B.I[i + 2]] = [B.I[i + 2], B.I[i + 1]]; };
  if (!o.bald && o.hat !== 'hood') cap(.012, .072, o.long ? -.20 : o.woman ? -.10 : -.055, HAIR); if (o.bald && o.beard) cap(.006, .02, -.05, HAIR);
  if (o.bun) B.ball(hp(.09, -.105), .046, .042, .042, 'Head', HAIR, .9, low ? 6 : 9); if (o.tails) for (const k of [1, -1]) B.loft([[0, .020], [-.05, .030], [-.12, .026], [-.18, .008]].map(([h, r]) => ({ p: hp(h, -.03).add(v(k * (.098 - h * .12), 0, 0)), a: r, b: r, w: hw, s: HAIR })), low ? 5 : 8, [1, 1]);
  if (o.beard) { const l = o.beard; B.loft([[-.020, .070, .070, 0], [-.062, .064, .062, .018], [-.105, .054, .046, .030], [-.105 - .10 * l, .040, .030, .040], [-.105 - .19 * l, .012, .010, .046]].map(([h, a, b, z]) => ({ p: hp(h, z + .012), a: a * hd, b: b * hd, c: .018, d: Y, w: h < -.16 ? ['Head', 'Spine2', .25] : hw, s: HAIR, o: .9 })), low ? 6 : 12, [0, 1]); if (!low) for (const k of [1, -1]) B.loft([[0, .010], [.5, .012], [1, .004]].map(([t, r]) => ({ p: hp(-.038 - .016 * t, .092 - .022 * t).add(v(k * (.004 + .046 * t), 0, 0)), a: r, b: r, w: hw, s: HAIR })), 6, [1, 1]); }
  // hats and signs of office
  const ring = (h, a, b = a, z = 0) => ({ p: hp(h, z), a: a * hd, b: b * hd, d: Y, w: hw }), N = low ? 9 : 18;
  if (o.hat === 'straw') { B.loft([{ ...ring(.082, .215, .215), s: STRAW }, { ...ring(.094, .220, .220), s: STRAW }, { ...ring(.104, .108, .112), s: STRAW, o: .7 }, { ...ring(.176, .092, .096), s: STRAW }, { ...ring(.190, .060, .062), s: STRAW }], N, [1, 1]); if (!low) B.loft([{ ...ring(.106, .112, .116), s: C2 }, { ...ring(.128, .107, .111), s: C2 }], N, [0, 0]); }
  if (o.hat === 'cook') B.loft([{ ...ring(.070, .098, .106), s: WHITE }, { ...ring(.125, .100, .108), s: WHITE, o: .85 }, { ...ring(.150, .135, .140), s: WHITE }, { ...ring(.205, .130, .134), s: WHITE }, { ...ring(.232, .070, .072), s: WHITE }], N, [0, 1]);
  if (o.hat === 'scarf') { cap(.022, .062, -.09, C2); B.loft([[0, .022], [-.05, .030], [-.11, .010]].map(([h, r]) => ({ p: hp(-.075 + h, -.095), a: r * 1.4, b: r, w: hw, s: C2 })), 7, [1, 1]); }
  if (o.hat === 'point') B.loft([{ ...ring(.072, .200, .205), s: C1 }, { ...ring(.082, .205, .210), s: C1 }, { ...ring(.092, .106, .114), s: C2 }, { ...ring(.125, .098, .104), s: C2 }, { ...ring(.128, .094, .100), s: C1 }, { ...ring(.24, .056, .058, -.012), s: C1 }, { ...ring(.33, .026, .026, -.036), s: C1 }, { ...ring(.385, .008, .008, -.075), s: C1 }], N, [1, 1]);
  if (o.hat === 'hood') { cap(.024, .072, -.14, C2); B.loft([{ p: v(0, nk.y - .015, nk.z), a: .150, b: .120, d: Y, w: ['Spine2'], s: C2, o: .8 }, { p: v(0, nk.y + .035, nk.z + .004), a: .085, b: .085, d: Y, w: ['Neck'], s: C2 }], N, [0, 0]); }
  if (o.hat === 'helm') { cap(.020, .055, -.085, IRON); B.loft([{ ...ring(.150, .012, .100), s: IRON }, { ...ring(.176, .007, .080), s: GOLD }], 10, [0, 1]); B.loft([[.062, .012], [-.034, .010]].map(([h, a]) => ({ p: hp(h, .112), a, b: .007, d: Y, w: hw, s: IRON })), 6, [1, 1]); }
  if (o.hat === 'crown') { const m = low ? 10 : 20, r = [.100, .110], rows = [.076, .104, .15].map((h, j) => Array.from({ length: m + 1 }, (_, i) => { const t = i / m * PI * 2, up = j === 2 ? (i % 2 ? .006 : -.034) : 0; return hp(h + up, 0).add(v(Math.sin(t) * (r[0] + .012 * j) * hd, 0, Math.cos(t) * (r[1] + .012 * j) * hd)); })); B.sheet(rows, () => hw, GOLD); B.loft([{ ...ring(.074, .106, .116), s: GOLD }, { ...ring(.084, .110, .120), s: GOLD }, { ...ring(.092, .106, .116), s: GOLD }], N, [0, 0]); if (!low) for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2; B.ball(hp(.110, 0).add(v(Math.sin(t) * .116 * hd, 0, Math.cos(t) * .127 * hd)), .010, .013, .010, 'Head', i % 2 ? C2 : GLOW, 1, 6); } }
  if (o.cape) { const m = low ? 3 : 9, L = low ? 2 : 8; B.sheet(Array.from({ length: L + 1 }, (_, j) => Array.from({ length: m + 1 }, (_, i, f = (i / m - .5) * 2, t = j / L) => v(f * lerp(.185, .31, t ** .8), sh + .02 - t * 1.16, -.10 - .13 * t ** .7 + .055 * f * f - .02 * Math.cos(f * 9) * t))), t => t < .3 ? ['Spine2', 'Spine', t / .3] : ['Pelvis', 'Pelvis', 0], C2); if (o.fur) B.loft([[-.02, .205, .150], [.02, .180, .140], [.05, .120, .110]].map(([h, a, b]) => ({ p: v(0, sh + h, nk.z - .012), a, b, d: Y, q: 2.4, w: ['Spine2'], s: WHITE, bump: low ? null : (c, e) => .008 * Math.sin(Math.atan2(e, c) * 13) })), N, [0, 0]); }
  if (o.pads) for (const s of ['L_', 'R_']) B.ball(B.p(s + 'UpperArm').add(v(0, .022, 0)), .092, .066, .092, s + 'UpperArm', IRON, 1, low ? 6 : 10);
  if (o.mail) B.loft([.50, .60, .72, .84].map((t, i) => ({ p: mid(t, .004), a: [.166, .176, .186, .182][i], b: [.124, .134, .138, .122][i], q: 2.6, w: tw(t), s: IRON, o: .9 })), n, [0, 0]);
  // what they hold: a spear, a hammer, a loaf on a board, a staff
  const hold = (s, L) => { const h = B.p(s + 'Hand').addScaledVector(v(1, 0, 0).applyQuaternion(R[s + 'Hand'].q), .075).add(v(0, 0, .02)), d = v(0, 0, 1); for (const [a, b, r0, r1, slot] of L) B.loft([a, b].map((t, i) => ({ p: h.clone().addScaledVector(d, t), a: i ? r1 : r0, b: i ? r1 : r0, d, f: Y, w: [s + 'Hand'], s: slot })), low ? 4 : 7, [1, 1]); };
  if (o.tool === 'spear') hold('R_', [[-.95, 1.15, .016, .016, WOOD], [1.13, 1.18, .026, .040, IRON], [1.18, 1.46, .040, .002, IRON]]); if (o.tool === 'hammer') { hold('R_', [[-.10, .34, .015, .015, WOOD]]); const h = B.p('R_Hand').addScaledVector(v(1, 0, 0).applyQuaternion(R.R_Hand.q), .075).add(v(0, 0, .36)); B.loft([-.085, .085].map(t => ({ p: h.clone().add(v(0, t, 0)), a: .042, b: .042, d: Y, q: 4, w: ['R_Hand'], s: IRON })), 8, [1, 1]); } if (o.tool === 'staff') { hold('R_', [[-1.0, .72, .017, .020, WOOD]]); B.ball(B.p('R_Hand').addScaledVector(v(1, 0, 0).applyQuaternion(R.R_Hand.q), .075).add(v(0, 0, .80)), .05, .05, .06, 'R_Hand', GLOW, 1, low ? 6 : 9); }
  // rags: strips hanging off the dead
  if (dead && !low) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .17, h = y(.18 + .5 * ((i * 7 % 9) / 9)), L = .16 + .14 * ((i * 5 % 9) / 9), sx = Math.sin(a) * r, sz = Math.cos(a) * r * .75; B.sheet([0, .5, 1].map(t => [-1, 1].map(k => v(sx * (1 + .25 * t) + Math.cos(a) * k * .035 * (1 - t * .8), h - L * t, sz * (1 + .25 * t) - Math.sin(a) * k * .035 * (1 - t * .8)))), () => [h > y(.5) ? 'Spine1' : 'Pelvis'], i % 2 ? C1 : C2, .8); }
  return B;
}
// The blight. Same rest matrices as the villagers, separate silhouettes
// and a small fixed cost for the things that still identify each person.
function blighted(poses,kind,low){
  const B=new Body(poses,low),n=low?5:9,arm=low?4:7;
  const brute=kind==='brute',bride=kind==='deadw',gaunt=kind==='gaunt',husk=kind==='husk',crawl=kind==='crawl';
  const girth=brute?1.42:gaunt?.72:husk?1.12:bride?.89:1;
  const add=(p,x,y,z)=>p.clone().add(v(x,y,z)),head=B.p('Head'),hp=(...a)=>add(head,...a);
  const form=(bone,slot,rows,N=n,caps=[0,0])=>B.loft(rows.map(([p,a,b=a,o=1])=>({p,a,b,o,s:slot,d:Y,w:[bone]})),N,caps);
  const rod=(bone,slot,a,b,r,R,k=low?3:5)=>{
    const f=Math.abs(a.z-b.z)>Math.abs(a.y-b.y)?Y:Z;
    B.loft([{p:a,a:r,b:r,w:[bone],s:slot,f},{p:b,a:R,b:R,w:[bone],s:slot,f}],k,[0,0]);
  };
  const flap=(bone,slot,a,b,c,d,o=1)=>B.sheet([[a,b],[c,d]],()=>[bone],slot,o);
  const cap=(bone,p,r,lit=false)=>{
    const top=add(p,r*.29,r*.84,0);
    if(!low)rod(bone,WOOD,p,top,r*.23,r*.14,4);
    form(bone,lit?GLOW:STRAW,[[top,r,r*.87,.56],[add(top,0,r*.42,0),r*.78,r*.71],[add(top,r*.18,r*.69,0),.003]],low?4:7,[1,0]);
  };
  const trunk=[[.78,.16,.113,'Pelvis'],[.98,.126,.087,'Spine'],[1.12,.117,.089,'Spine1'],[1.27,.189,.125,'Spine2'],[1.37,.207,.098,'Spine2'],[1.456,.056,.059,'Neck']];
  B.loft(trunk.map(([y,a,b,bone],i)=>({p:v(i===4?-.021:0,y,-.015),a:a*girth,b:b*girth,w:[bone],s:C1,o:[.54,.87,.65,1,.86,.58][i],bump:c=>.009*Math.sin(c*11+i)})),n,[1,0]);
  rod('Neck',SKIN,B.p('Neck'),head,.061,.057);
  const skull=[[-.055,.066,.067],[-.006,.088,.089],[.036,.092,.084],[.077,.101,.106],[.126,.084,.091],[.154,.037,.045]];
  form('Head',SKIN,skull.filter((_,i)=>!low||i!==1&&i!==4).map(([y,a,b])=>[hp(0,y,0),a,b,y<.04?.67:1]),low?6:11,[1,1]);
  form('Head',DARK,[[hp(0,-.105,.049),.043,.034],[hp(0,-.032,.058),.055,.031]],low?4:8);
  form('Head',SKIN,[[hp(.012,-.126,.037),.032,.023],[hp(.009,-.093,.052),.057,.047]],low?4:8,[1,1]);
  for(const k of [-1,1]){
    const s=k>0?'L_':'R_',th=s+'Thigh',cal=s+'Calf',ft=s+'Foot',up=s+'UpperArm',el=s+'Forearm',ha=s+'Hand';
    const eye=hp(k*.041,.028,.082);
    if(!low){
      B.ball(eye,.041,.034,.016,'Head',DARK,.5,7);
      rod('Head',SKIN,hp(k*.009,.049,.105),hp(k*.087,.067,.052),.016,.011);
      rod('Head',SKIN,hp(.002,.039,.089),hp(-.003,-.012,.111),.009,.014);
    }
    const iris=add(eye,0,0,.018);
    flap('Head',GLOW,add(iris,-.012,.009,0),add(iris,.012,.013,0),add(iris,-.007,-.012,0),add(iris,.009,-.008,0));
    const drop=k>0?-.051:.014;
    for(const [a,b,r,R,slot] of [[th,cal,.081,.052,C2],[cal,ft,.059,.034,HIDE],[up,el,.068,.038,k>0?C1:SKIN],[el,ha,.049,.029,SKIN]]){
      const A=B.p(a),D=B.p(b),limb=a===up||a===el;
      if(a===up)A.y+=drop;
      const F=limb&&brute?1.68:gaunt?.78:1;
      const rows=(low?[0,1]:[0,.32,.8,1]).map(t=>{
        const radius=lerp(r,R,t)*F*(1+.21*Math.sin(t*PI*1.35));
        return {p:A.clone().lerp(D,t),a:radius,b:radius,w:[a,b,ss(.72,1,t)*.5],s:slot,o:.62+.36*Math.sin(t*PI)};
      });
      B.loft(rows,arm,[0,0]);
    }
    const foot=B.p(ft);
    form(ft,HIDE,[[add(foot,0,-.087,.065),.059,.119],[add(foot,0,-.022,.04),.062,.108],[add(foot,0,.046,0),.038,.052]],low?4:7,[1,0]);
    const hand=B.p(ha),L=gaunt?1.69:brute?1.46:crawl?1.34:1;
    const finger=(x,y,z)=>add(hand,k*(x+.26*y)*L,-y*L,z*L);
    rod(ha,SKIN,hand,finger(0,.118,0),.032*L,.046*L,arm);
    if(!low)for(let j=-2;j<=2;j++){
      const t=j*.022,len=j===-2?.13:.195-.009*Math.abs(j);
      const a=finger(t*.78,j===-2?.054:.102,0),b=finger(t*1.42,len,.019),c=finger(t*1.52,len+.041,.059);
      rod(ha,SKIN,a,b,.014*L,.01*L,4);rod(ha,HAIR,b,c,.011*L,.004,4);
    }
    if(!low){
      B.ball(add(B.p(up),0,drop,0),.088*girth,.083,.088,up,k===1?C2:C1,.93,7);
      for(let i=0;i<4;i++){
        const y=1.185+i*.042;
        rod('Spine2',C1,v(.022*k,y,.112*girth),v(k*(.13+i*.013)*girth,y+.036,.050*girth),.012,.018);
      }
      rod('Spine2',SKIN,v(k*.013,1.368,.093),v(k*.174,1.41+drop,.046),.012,.021);
    }
  }
  // Individual strips leave daylight between the torn panels.
  for(let i=0;i<(low?7:15);i++){
    const a=i*2*PI/(low?7:15),len=(bride?.55:.21)+.14*Math.sin(i*7.4)**2;
    const p=(s,t)=>v(Math.sin(a+s)*(.15+t*(bride?.19:.083))*girth,.951-len*t,Math.cos(a+s)*(.128+.074*t)*girth-.015);
    const side=Math.sin(a)>0?'L_':'R_',width=low?.43:.23;
    B.sheet([[p(-width,0),p(width,0)],[p(-width*.86,.65),p(width,.57)],[p(-width,.87),p(.028,1)]],
      t=>['Pelvis',side+'Thigh',t*.51],i%4?C1:C2,.85);
  }
  if(!low){
    for(let j=0;j<4;j++){
      let a=v(.13*girth,.89,.086);
      for(let i=1;i<=7;i++){
        const t=i/7,b=v((.1+.04*Math.sin(i*1.44+j)+j*.016)*girth,.89+t*.51,.088+.032*Math.cos(j+t*4));
        rod(i<4?'Spine':'Spine2',j===1?12:WOOD,a,b,.017,.01,4);a=b;
      }
    }
    for(let i=0;i<3;i++)cap('Spine2',v(.145*girth+i*.027,1.37,-.013),.056-i*.01,i===1);
    form('Spine2',GLOW,[[v(.046,1.248,.12*girth),.002],[v(.034,1.291,.12*girth),.019],[v(.054,1.347,.102*girth),.003]],6);
  }
  if(kind==='dead'){
    form('Head',STRAW,[[hp(0,.083,-.023),.237,.191],[hp(0,.106,-.016),.117,.123],[hp(.02,.206,-.028),.081,.083]],low?6:13,[0,1]);
    flap('Spine1',13,v(-.12,1.32,.12),v(.05,1.32,.12),v(-.155,.853,.142),v(.08,.78,.158));
  }
  if(kind==='deadw'){
    form('Head',13,[[hp(0,.07,-.021),.117,.113],[hp(0,.162,-.026),.083,.085]],low?6:12,[0,1]);
    for(let i=-3;i<=3;i++){
      const a=i*.49,pt=(j,t)=>hp(Math.sin(a+j)*(.114+.24*t),.124-t*(.62+.18*Math.cos(i*4)),-Math.cos(a+j)*(.125+.16*t)-.08*t);
      B.sheet([[pt(-.27,0),pt(.27,0)],[pt(-.27,.45),pt(.27,.45)],[pt(-.24,1),pt(.09,.82)]],
        t=>['Head','Spine2',t*.85],i%3?13:C2);
      if(!low)cap('Head',pt(.05,.015),.036,i===-2);
    }
  }
  if(kind==='brute'){
    form('Head',IRON,[[hp(0,.051,0),.164,.148],[hp(0,.103,0),.129,.138],[hp(0,.196,-.025),.051,.077]],low?7:12,[0,1]);
    for(const k of [-1,1]){
      const bone=k>0?'L_UpperArm':'R_UpperArm',p=B.p(bone);
      form(bone,IRON,[[add(p,k*.075,-.092,0),.143,.165],[add(p,k*.063,.04,0),.163,.172],[add(p,0,.139,0),.048,.061]],low?5:10);
      for(let i=0;i<(low?2:5);i++)rod(bone,WOOD,add(p,k*.114,0,0),add(p,k*(.32-.034*i),.21+.041*i,.102-i*.062),.052,.004);
      if(!low){
        const hand=k>0?'L_Hand':'R_Hand';
        B.ball(add(B.p(hand),k*.032,-.13,0),.105,.134,.106,hand,HIDE,.85,9);
      }
    }
  }
  if(kind==='gaunt'){
    for(let i=0;i<6;i++){
      const k=i%2?1:-1,j=i>>1,a=hp(k*.073,.076,-.032),b=hp(k*(.122+j*.081),.37-j*.065,.085-.09*j);
      const c=add(b,.042*k,.149-.024*j,-.032);
      rod('Head',WOOD,a,b,.031,.014);rod('Head',WOOD,b,c,.015,.001);
      rod('Head',HAIR,b,add(b,k*.115,.076,.012),.012,.002);
      if(!low)rod('Head',WOOD,a.clone().lerp(b,.64),add(b,-k*.043,.031,.09),.015,.001);
    }
    form('Neck',C2,[[v(0,1.381,0),.132,.13],[v(0,1.47,0),.105,.1]]);
    flap('Spine2',C2,v(-.08,1.44,-.11),v(.08,1.41,-.11),v(-.29,.94,-.23),v(-.2,.85,-.23));
  }
  if(kind==='husk'){
    form('Spine2',12,[[v(0,1.035,-.126),.112,.15],[v(0,1.315,-.198),.291,.246],[v(.04,1.58,-.15),.14,.108]],low?6:12,[1,1]);
    for(let j=0;j<(low?4:14);j++){
      const a=j*2.4,r=j<4?.145:.088;
      cap('Spine2',v(Math.sin(a)*.21,1.51-(j%4)*.087,-.245+Math.cos(a)*.149),r,j%3!==1);
    }
  }
  if(kind==='crawl'){
    for(let i=0;i<8;i++){
      const k=i%2?1:-1,p=v(k*.12,1.29-i*.027,-.061);
      rod('Spine1',WOOD,p,add(p,k*.24,-.29,-.13),.046,.002);
      if(!low)rod('Spine1',12,p,add(p,k*.167,-.48,-.146),.032,.006);
    }
    form('Head',C2,[[hp(0,.053,0),.112,.12],[hp(0,.11,0),.1,.118]]);
    flap('Head',C2,hp(.069,.08,-.05),hp(.106,.1,0),hp(.18,-.17,-.13),hp(.199,-.16,-.116));
  }
  // Kind-specific silhouettes
  return B;
}
export const KINDS = {
  crawl: {dead:1},
  husk: {dead:1},
  gaunt: {dead:1},
  man: { vest: 1, hat: null }, farmer: { hat: 'straw', beard: .25, sleeve: 0 }, woman: { woman: 1, dress: 1, apron: 1, bun: 1, fat: .96 }, granny: { woman: 1, dress: 1, hat: 'scarf', fat: 1.08 }, girl: { woman: 1, dress: 1, tails: 1, head: 1.62, fat: .92 }, child: { hat: 'hood', head: 1.66, fat: .95 }, elder: { robe: 1, sash: 1, beard: 1.2, bald: 0, hat: 'point', tool: 'staff', fat: 1.02 }, priest: { robe: 1, sash: 1, bald: 1, beard: .5, fat: 1.06 }, smith: { bare: 1, sleeve: 0, apron: 2, bald: 1, beard: .7, fat: 1.16, tool: 'hammer' }, baker: { apron: 1, hat: 'cook', fat: 1.2, belly: .35, beard: .02 }, guard: { mail: 1, pads: 1, hat: 'helm', cape: 1, tool: 'spear', coat: 1 }, king: { robe: 1, sash: 1, beard: .8, hat: 'crown', cape: 1, fur: 1, fat: 1.14, belly: .2 }, queen: { woman: 1, dress: 1, hat: 'crown', cape: 1, fur: 1, long: 1 },
  goon: { dead: 1 }, goonp: { dead: 1 }, goong: { dead: 1 },
  dead: { dead: 1, vest: 1, sleeve: 0, barefoot: 1, fat: .88 }, deadw: { dead: 1, woman: 1, dress: 1, long: 1, sleeve: 0, barefoot: 1, fat: .84 }, brute: { dead: 1, bare: 1, sleeve: 0, bald: 1, fat: 1.34, belly: .3, head: 1.05 },
};
const HEAD = `attribute vec4 aB,iP,iA,iC,iM; uniform highp sampler2D uBones; varying vec4 vKf; varying vec3 vP0,vFc; varying vec4 vMi;
void fetchB(float b,out vec4 a,out vec4 c,out vec4 d){ int x=int(b+.5)*3; ivec2 r=ivec2(iA.xy+.5); a=mix(texelFetch(uBones,ivec2(x,r.x),0),texelFetch(uBones,ivec2(x,r.y),0),iA.z); c=mix(texelFetch(uBones,ivec2(x+1,r.x),0),texelFetch(uBones,ivec2(x+1,r.y),0),iA.z); d=mix(texelFetch(uBones,ivec2(x+2,r.x),0),texelFetch(uBones,ivec2(x+2,r.y),0),iA.z); }
vec3 un24(float f){ vec3 c=vec3(floor(f/65536.),floor(mod(f,65536.)/256.),mod(f,256.))/255.; return c*c; }`;
const BONES = `vec4 ba,bb,bc; fetchB(aB.x,ba,bb,bc); if(aB.z>.004){ vec4 ca,cb,cc; fetchB(aB.y,ca,cb,cc); ba=mix(ba,ca,aB.z); bb=mix(bb,cb,aB.z); bc=mix(bc,cc,aB.z); } float cyw=cos(iP.w),syw=sin(iP.w);`;
const PLACE = `vec4 p4=vec4(position,1.);
  if(iM.w<-.5){
    float dice=iA.w-.5,slot=floor(aB.w);
    if(slot>9.5||slot==5.){
      float top=smoothstep(1.34,1.72,position.y);
      p4.x+=dice*top*.061;
      p4.y+=top*dice*(position.x*.53+.043);
    }
    if(slot>1.5&&slot<3.5&&position.y<.95){
      p4.y+=dice*.13*sin(position.x*24.+position.z*18.)*smoothstep(.0,.29,.95-position.y);
    }
  }
   vec3 pp=vec3(dot(ba,p4),dot(bb,p4),dot(bc,p4))*vec3(iM.y,iM.x,iM.y); vec3 transformed=vec3(-pp.x*cyw-pp.z*syw,pp.y,pp.x*syw-pp.z*cyw)+iP.xyz;`;
const SLOTS = `vec3 slotC(float s,vec3 skin,vec3 hair,vec3 a,vec3 b){ return s<.5?skin:s<1.5?hair:s<2.5?a:s<3.5?b:s<4.5?vec3(.135,.070,.036):s<5.5?vec3(.36,.39,.44):s<6.5?vec3(.80,.78,.72):s<7.5?vec3(.018,.014,.020):s<8.5?vec3(.86,.52,.10):s<9.5?vec3(.55,1.,.28):s<10.5?vec3(.74,.54,.20):vec3(.24,.13,.060); }`;
export class Crowd {
  constructor(near, moves) {
    this.poses = new Poses(moves); const u = this.u = { uBones: { value: this.poses.tex } }; this.sets = {}; this.g = new T.Group(); near.add(this.g); this.org = v();
    this.mat = patch(new T.MeshLambertMaterial({ side: T.DoubleSide }), { key: 'folk', ink: true, uniforms: u, vhead: HEAD + SLOTS + 'varying vec3 vCol;', normal: BONES + 'vec3 n3=vec3(dot(ba.xyz,normal),dot(bb.xyz,normal),dot(bc.xyz,normal)); vec3 objectNormal=vec3(-n3.x*cyw-n3.z*syw,n3.y,n3.x*syw-n3.z*cyw);',
      begin: PLACE + 'float sl=floor(aB.w); vKf=vec4(sl,fract(aB.w)/.98,iA.w,0.); vP0=position; vMi=iM; vCol=slotC(sl,un24(iC.x),un24(iC.y),un24(iC.z),un24(iC.w));',
      fhead: 'varying vec4 vKf,vMi; varying vec3 vP0,vCol;', color: `float fd=vMi.z; if(fd>.001){ float n=texture2D(uNoise,vP0.xy*.9+vP0.z*.37).r*.6+texture2D(uNoise,vP0.zy*2.7+.3).g*.4; if(n<fd*1.05-.02) discard; if(n<fd*1.05+.05) vMiE=1.; } diffuseColor.rgb=vCol*(.42+.58*vKf.y); { float w=texture2D(uNoise,vP0.xy*1.7+vP0.z*.8).g; if(vKf.x>1.5&&vKf.x<3.5) diffuseColor.rgb*=.80+.40*w; if(vMi.w<-.5){
        float dye=vKf.z;
        if(vKf.x>11.5&&vKf.x<12.5)diffuseColor.rgb=vec3(.15,.188,.057);
        if(vKf.x>12.5){diffuseColor.rgb=mix(vec3(.18,.11,.096),vec3(.52,.43,.32),dye);if(w>.74-dye*.12)discard;}
        if(vKf.x<.5)diffuseColor.rgb*=.67+.49*w;
        if(vKf.x>1.5&&vKf.x<3.5&&vP0.y<.92&&w>.86-dye*.16) discard;
        if(vKf.x>9.5&&vKf.x<11.5)diffuseColor.rgb*=vec3(.51,.4,.36);
        if(vKf.x>4.5&&vKf.x<5.5)diffuseColor.rgb*=mix(vec3(.23,.22,.32),vec3(.73,.48,.31),w);
        if(vKf.x>10.5&&vKf.x<11.5)diffuseColor.rgb*=.56+.55*w;
      } }`,
      light: `outgoingLight+=diffuseColor.rgb*(uAmb*.24+uNight*.10); { float rm=1.-abs(dot(normalize(vViewPosition),normal)); outgoingLight+=(diffuseColor.rgb*.5+.03)*rm*rm*rm*(uSunC*.30+uAmb*.25); } if(vKf.x>8.5&&vKf.x<9.5) outgoingLight=vMi.w<-.5?mix(vec3(2.5,.55,.042),vec3(.91,1.86,.12),smoothstep(.33,.89,vKf.z)):vec3(.45,1.1,1.5); outgoingLight=mix(outgoingLight,vec3(1.6,1.55,1.4),clamp(abs(vMi.w)-1.,0.,1.)); if(vMiE>.5) outgoingLight=vec3(.65,1.6,.40);`,
      frag: s => s.replace('void main() {', 'float vMiE=0.; void main() {') });
    this.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); this.depth.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <begin_vertex>', BONES + PLACE); }; this.depth.customProgramCacheKey = () => 'folk';
    this.o = [0, 0, 0]; this.sheet = new Sprites(near, this.poses, HEAD + SLOTS + PIXGLSL, BONES);
  }
  set(kind) { let s = this.sets[kind]; if (s) return s; const dead = KINDS[kind].dead, B = dead ? pixelBody(this.poses, kind, false) : build(this.poses, KINDS[kind], LITE); return this.sets[kind] = this.sheet.body(B.done(kind), !!dead, dead ? LITE ? 60 : 130 : 40); }
  // build all bodies bit by bit while nothing else goes on
  *parts() { for (const k in KINDS) { this.set(k); yield; } }
  begin(org, cam) { this.org.copy(org); this.sheet.begin(this.org, cam || this.org); }
  // e: { kind, x, y, z (feet), yaw, clip, t, tall, wide, col: [skin, hair, cloth, cloth], fade, flash, grey }
  draw(e) { this.sheet.put(e, this.set(e.kind), this.rows, this.o); }
  rows = (e, o) => { let c = e.clip; const C = this.poses.clips; if (e.kind === 'crawl') c = C['_c_' + c] ? '_c_' + c : c === 'rise' ? '_crawlRise' : c === 'grab' || c === 'crawlG' ? 'crawlG' : /^(dead1|dead2|rush|crawlW)$/.test(c) ? 'crawlW' : '_crawlIdle'; const r = this.poses.row(c, e.t, o); if (e.pix || r[2] < .5) { if (r[2] >= .5) r[0] = r[1]; r[1] = r[0]; } else r[0] = r[1]; r[2] = 0; return r; };
  end() { this.sheet.end(); }
}
// change from one clip to another without a jump
const ROD = { idle: 'guard', talk: 'tellG', tell: 'tellG', wave: 'waveG', cheer: 'waveG' };
export function act(e, clip, fast = .2) { if (KINDS[e.kind].tool && KINDS[e.kind].tool !== 'hammer') clip = ROD[clip] || clip; if (e.clip === clip) return; e.from = e.row; e.fk = e.row === undefined ? 1 : 0; e.fv = 1 / fast; e.clip = clip; e.t = 0; }
export function tick(e, dt, rate = 1) { e.t += dt * rate; if (e.fk < 1) e.fk = Math.min(1, e.fk + dt * e.fv); if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 5); }
const hex = s => parseInt(s, 16), pick = (L, r) => L[Math.floor(r * L.length) % L.length];
const SKINS = ['f6cfae', 'e9b48c', 'c98d62', '9c6440', '6e452c'], HAIRS = ['2b1c14', '5a3418', '8d5524', 'c98f3a', '1a1a22', 'a13d1c'], GREY = ['e8e4da', 'cfcac0'], CLOTH = ['c8452f', '2f7fb8', '3f9b57', 'e0a526', '8a4fa8', 'd96a8c', '3a8f94', 'e07b32', '6b7f3a', 'f0e2c0'], ROT = ['aea194','8b788b','a99784','716679','b5aba2','796353'], RAGS = ['4a4238', '5a4f63', '3d4a4a', '6b5a44', '54362f', '3a3f55'];
// what somebody looks like: always the same for the same dice throw
export function looks(kind, r) { const f = n => { const x = Math.sin(r * 917.3 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; if (KINDS[kind]?.dead) return pixelLooks(kind, r); if (0) return { col: [hex(pick(ROT, f(1))), hex(pick(['372839','584338','302635','645647'], f(2))), hex(pick(RAGS, f(3))), hex(pick(RAGS, f(4)))], tall: (kind === 'gaunt' ? 1.24 : kind === 'husk' ? 0.94 : kind === 'crawl' ? 0.93 : kind === 'brute' ? 1.36 : .95) + .1 * f(5), wide: (kind === 'gaunt' ? 0.85 : kind === 'husk' ? 1.15 : kind === 'crawl' ? 1.03 : kind === 'brute' ? 1.42 : 1) * (.94 + .12 * f(6)), dead: true };
  const old = /elder|priest|granny/.test(kind), kid = /child|girl/.test(kind), c = pick(CLOTH, f(3)); let d = pick(CLOTH, f(4)); if (d === c) d = 'f0e2c0'; const C = { king: ['a3182c', '5b1f7a'], queen: ['5a2a86', 'c22a4a'], guard: ['39507a', 'b3262e'], elder: ['3b4f9a', 'e0a526'], priest: ['f0e9d8', 'b3862a'], smith: ['4c5a6a', '43342a'] }[kind] || [c, d]; return { col: [hex(pick(SKINS, f(1))), hex(old || kind === 'king' ? pick(GREY, f(2)) : pick(HAIRS, f(2))), hex(C[0]), hex(C[1])], tall: kid ? .64 + .08 * f(5) : kind === 'king' ? 1.08 : .95 + .11 * f(5), wide: kid ? .74 : .96 + .1 * f(6), dead: false }; }
