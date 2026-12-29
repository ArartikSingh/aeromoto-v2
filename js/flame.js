// A painted jet for each exhaust, in one batch. The tip follows the projected
// exhaust axis, with a downward lick when viewed straight into the pipe.
import * as T from '../vendor/three.module.min.js';
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), M = new T.Matrix4(), Q = new T.Quaternion(), P = v(), S = v(), A = v(), B = v(), BACK = v(0, 0, 1), GOLD = new T.Color(1, .48, .12), RED = new T.Color(0xff1808);
// where the pipes end, how they point and how thick the flame is, seen from the middle of each machine
export const PIPES = {
  bike: [{ p: [.20, -.02, .98], d: [.26, -.03, 1], w: .56, l: 2.3 }], aqua: [{ p: [.20, -.02, .98], d: [.26, -.03, 1], w: .56, l: 2.3 }],
  buggy: [{ p: [-.42, .10, 1.72], d: [-.04, .10, 1], w: .66, l: 2.1 }, { p: [.42, .10, 1.72], d: [.04, .10, 1], w: .66, l: 2.1 }],
  boat: [{ p: [-.50, .10, 4.15], d: [0, .04, 1], w: 1.0, l: 4.6 }, { p: [.50, .10, 4.15], d: [0, .04, 1], w: 1.0, l: 4.6 }],
  suit: [{ p: [-.17, .16, .42], d: [0, .02, 1], w: .34, l: 1.5 }, { p: [.17, .16, .42], d: [0, .02, 1], w: .34, l: 1.5 }],
  drift: [{ p: [-.55, -.26, 2.30], d: [0, .06, 1], w: .62, l: 2.0 }, { p: [.55, -.26, 2.30], d: [0, .06, 1], w: .62, l: 2.0 }],
};

const vertexShader = `
  attribute vec4 aF;
  varying vec2 sheet;
  varying vec4 fire;
  void main(){
    mat4 mv = viewMatrix * modelMatrix * instanceMatrix;
    vec3 base = mv[3].xyz, jet = mv[2].xyz;
    float depth = max(.01,-base.z);
    // Measure in the plane through the nozzle, so the rider's offset in the
    // frame is included in foreshortening. Don't let the tip cross the lens.
    vec2 axis = jet.xy + base.xy * (jet.z/depth);
    float face = 1.-smoothstep(.05,.52,length(axis)/aF.y);
    float width = aF.z;
    vec2 flick = vec2(.32*aF.w,-1.);
    axis += flick * face * min(.46*aF.y,1.72*width);
    vec2 along = length(axis)>.001 ? normalize(axis) : normalize(flick);
    float span = max(length(axis),face*min(.36*aF.y,1.42*width));
    vec2 across = vec2(-along.y,along.x);
    float z = uv.y*1.12-.032;
    sheet = vec2(uv.x*2.-1.,z);
    fire = aF;
    vec3 point = base;
    point.xy += along*span*z + across*sheet.x*width*.72;
    point.z += z*clamp(jet.z,-depth*.75,depth*.47);
    // Correct for perspective when the eye isn't on the centreline.
    point.xy -= base.xy*((point.z-base.z)/depth);
    gl_Position=projectionMatrix*vec4(point,1.);
    if(base.z>-.12) gl_Position=vec4(2.,2.,2.,1.);
  }`;

const fragmentShader = `
  varying vec2 sheet;
  varying vec4 fire;
  uniform float tick;
  // Slivers peel away from opposite edges, shrink to a point and go dark.
  float flake(float x,float z,float age,float side){
    float dz=z-(.49+.57*age);
    float dx=x-side*(.49+.32*age)+side*dz*.94;
    // Retire the sliver while it still has a readable, tapered silhouette.
    if(age>.76)return -1.;
    return (.98-age*.76)*.091-abs(dx)-abs(dz)*.43;
  }
  void main(){
    float z=sheet.y,phase=tick*.74+fire.w*2.1;
    float flow=sin(11.*z-phase), curl=sin(21.*z-phase*1.47);
    float x=sheet.x*fire.w-z*(.13*flow+.068*curl);
    float swell=smoothstep(-.04,.24,z);
    float tail=smoothstep(.18,.96,z);
    float width=(.165+.46*swell)*(1.-.82*z);
    width+=.044*(flow+.52*curl)*swell;
    float heart=width-abs(x)-.15*tail;
    // Two unequal tapered tongues fork from the hot spine.
    float split=.53+.105*sin(phase*.71);
    float fork=.23-abs(x-.31-.17*z-.056*curl)-.72*abs(z-split);
    float lick=.194-abs(x+.33+.18*z+.058*flow)-.67*abs(z-.40+.086*flow);
    float edge=max(heart,max(fork,lick));
    float heat=heart+.024*flow-.072*z;
    float age=fract(tick*.079+fire.w*.21);
    float chip=max(flake(x,z,age,1.),flake(x,z,fract(age+.52),-1.));
    if(fwidth(sheet.y)>.022)chip=-1.;
    if(max(edge,chip)<0.||z<-.024)discard;
    vec3 c=vec3(1.12,.024,.006);
    if(edge>.042||chip>.014)c=vec3(2.18,.195,.008);
    if(heat>.084||fork>.142||lick>.132||chip>.048)c=vec3(2.75,1.13,.018);
    if(heat>.173-.106*(1.-swell)&&z<.64+.053*flow)c=vec3(3.15,2.64,.71);
    if(heat>.245-.138*(1.-swell)&&z<.45+.043*curl)c=vec3(3.8,3.47,2.71);
    gl_FragColor=vec4(c*fire.x,.31);
  }`;

export class Flame {
  constructor(near) {
    const g=new T.PlaneGeometry(1,1);
    this.a=new T.InstancedBufferAttribute(new Float32Array(8),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('aF',this.a);
    this.tick={value:0};
    const m=new T.ShaderMaterial({uniforms:{tick:this.tick},vertexShader,fragmentShader,
      transparent:true,blending:T.NoBlending,depthWrite:false,side:T.DoubleSide});
    m.forceSinglePass=true;
    this.m=new T.InstancedMesh(g,m,2);
    this.m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.m.frustumCulled=false;this.m.renderOrder=7;this.m.visible=false;
    near.add(this.m);
    this.was=false;this.t=0;this.age=0;this.k=0;this.kind='';
  }
  step(dt,on,kind,b,world,org,light){
    const pipes=PIPES[kind],go=!!pipes&&on>.12;
    this.t+=dt;
    const frame=this.tick.value=Math.floor(this.t*24);
    if(kind!==this.kind){this.kind=kind;this.was=false;this.k=0;}
    if(go!==this.was){this.age=0;this.was=go;}
    else this.age+=dt;
    const t=Math.floor(this.age*24)/24;
    if(go){
      // Ignition overshoot, recoil, then a much smaller standing flutter.
      this.k=(.77+.23*cl(on))*(1+.56*Math.exp(-t*11)*Math.cos(t*32));
    }else if(this.k>0){
      this.k=t<.083? .64-6*t : t<.125? .01 : t<.208? .54-6*(t-.125)
        : t<.25? .01 : t<.334? .31-3.6*(t-.25) : 0;
    }
    const k=this.k;
    this.m.visible=!!pipes&&k>.03;
    if(light)this.glow(light,k);
    if(!this.m.visible){this.m.count=0;return;}
    const speed=b.vel.length(),boat=kind==='boat',car=kind==='drift';
    B.copy(b.vel).multiplyScalar(-1/Math.max(speed,.1));
    this.m.count=pipes.length;
    for(let i=0;i<pipes.length;i++){
      const q=pipes[i],side=q.p[0]<0?-1:1;
      A.fromArray(q.d).applyQuaternion(b.q).normalize();
      if(speed>12)A.lerp(B,car?.16:.30).normalize();
      const ripple=Math.sin(frame*1.37+i*3)*.068+Math.sin(frame*.67+i)*.054;
      const l=q.l*k*(1+ripple*(car?1.65:1))*(1+Math.min(.29,speed/310))*(boat?1.16:car?.67:1);
      const w=q.w*(.35+.65*Math.min(1,k))*(boat?.77:car?1.21:1);
      world(P.fromArray(q.p),P).sub(org);
      this.m.setMatrixAt(i,M.compose(P,Q.setFromUnitVectors(BACK,A),S.set(w,w,l)));
      this.a.setXYZW(i,cl(.49+.55*k,0,1.12),l,w,side);
    }
    this.m.instanceMatrix.needsUpdate=this.a.needsUpdate=true;
  }
  glow(l,k){
    const f=cl(k)*(.91+.09*Math.sin(this.tick.value*1.37));
    l.color.copy(RED).lerp(GOLD,cl(f*1.6));l.userData.fire=26*f;
  }
}
