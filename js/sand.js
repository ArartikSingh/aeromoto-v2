// Two bounded batches. Keep contacts in world space through origin changes.
import * as T from '../vendor/three.module.min.js';
import { U, LITE, SKY } from './shared.js';
import { height, dirt, sandAt, world } from './terrain.js';

const slots = LITE ? 144 : 240, clouds = LITE ? 34 : 64, life = .95;
const right = new T.Vector3(), wheel = new T.Vector3(), body = new T.Vector3();
const uniform = { ...U, sandBody: { value: body }, sandWidth: { value: 0 } };
const clamp = x => Math.max(0, Math.min(1,x));
let tracks, plume, scene, last, seed, time = 0, mark = 0, puff = 0;
const prints = Array.from({length:slots}, () => ({ t:-100, left:[], right:[] }));
const dust = Array.from({length:clouds}, () => ({ t:-100 }));

function batch(count, cloud) {
  const g = new T.BufferGeometry(), indices = [];
  const pos = new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  const data = new T.BufferAttribute(new Float32Array(count*16),4).setUsage(T.DynamicDrawUsage);
  for(let i=0;i<count*4;i+=4) indices.push(i,i+1,i+2,i+2,i+1,i+3);
  const seeds = new Float32Array(count*4); for(let i=0;i<seeds.length;i++) seeds[i]=(Math.floor(i/4)*.618034)%1;
  g.setIndex(indices); g.setAttribute('position',pos); g.setAttribute('aDust',data); g.setAttribute('aSeed',new T.BufferAttribute(seeds,1));
  const mat = new T.ShaderMaterial({
    uniforms:uniform, transparent:true, depthWrite:false, side:T.DoubleSide,
    polygonOffset:!cloud, polygonOffsetFactor:-1, polygonOffsetUnits:-2,
    blending:T.CustomBlending, blendSrc:T.SrcAlphaFactor, blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneFactor,
    vertexShader:`#define VERT
      ${SKY}
      attribute vec4 aDust; attribute float aSeed;
      uniform vec3 sandBody;
      varying vec3 vDust,vGap; varying float vSeed;
      void main(){
        vec3 p=position;
        p.y+=dropY(p.xz-uCam.xz);
        vec4 eye=viewMatrix*vec4(p,1.);
        vDust=aDust.xyz; vSeed=aSeed;
        ${cloud ? `
          eye.xy+=aDust.xy*aDust.w*vec2(1.,.66);
          vec3 rider=(viewMatrix*vec4(sandBody,1.)).xyz;
          vGap=vec3(eye.xy*rider.z/min(-.1,eye.z)-rider.xy,-eye.z);
        ` : 'vGap=vec3(0.);'}
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`uniform float uNight,sandWidth; uniform sampler2D uNoise; varying float vSeed;
      uniform vec3 uSunC;
      varying vec3 vDust,vGap;
      void main(){
        ${cloud ? `
          float rim=max(0.,1.-dot(vDust.xy,vDust.xy));
          // thin out in front of the machine with a square-ish soft mask, never a round hole
          vec2 guard=abs(vGap.xy-vec2(0.,.30))/vec2(sandWidth,1.25); guard*=guard; guard*=guard;
          float clearBody=.10+.90*smoothstep(.55,2.6,guard.x+guard.y);
          // billows eat into the soft edge, so a puff looks like blown sand and not like a ball
          vec2 nq=vDust.xy*.085+vec2(vSeed*7.3,vSeed*3.1);
          float curl=texture2D(uNoise,nq).r*.62+texture2D(uNoise,nq*2.7+.37).g*.38;
          float body=smoothstep(.0,.50,rim*1.25-.42+(curl-.5)*1.5);
          float alpha=body*vDust.z*clearBody*smoothstep(.5,2.2,vGap.z);
          vec3 color=mix(vec3(.30,.175,.082),vec3(1.62,1.34,.95),smoothstep(.15,.85,.46+.42*vDust.y-.10*vDust.x+(curl-.5)*2.2));
          gl_FragColor=vec4(color*(.17+.30*uSunC),alpha);
        ` : `
          float x=vDust.x;
          float cut=1.-smoothstep(.14,.76,abs(x));
          float lip=1.-smoothstep(.0,.29,abs(x-.63));
          vec3 color=mix(vec3(.083,.044,.027),vec3(.94,.73,.49),lip);
          gl_FragColor=vec4(color*(1.-.82*uNight),(.47*cut+.27*lip)*vDust.z);
        `}
      }`
  });
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false; mesh.visible=false; mesh.renderOrder=cloud?5:4;
  scene.add(mesh);
  return {mesh,pos,data,g};
}
function finish(batch,n) {
  batch.mesh.visible=n>0;
  batch.g.setDrawRange(0,n/4*6);
  if(n) batch.pos.needsUpdate=batch.data.needsUpdate=true;
}
function footprint(out,x,z,r,width) {
  for(let j=0;j<2;j++){
    const d=j?width:-width, X=x+r.x*d, Z=z+r.z*d;
    out[j*3]=X; out[j*3+1]=height(X,Z)+.026; out[j*3+2]=Z;
  }
}
function sample(b,buggy,speed) {
  const gap=last?Math.hypot(wheel.x-last.x,wheel.z-last.z):Infinity;
  if(gap<.82 && last.buggy===buggy) return;
  const s=prints[mark++%slots];
  s.id=mark-1; s.x=wheel.x; s.z=wheel.z; s.t=time; s.buggy=buggy;
  s.prev=gap<7 && last.buggy===buggy && time-last.t<.42 ? last : null;
  const spread=buggy ? .84:0;
  footprint(s.left,s.x-spread*right.x,s.z-spread*right.z,right,buggy ? .29:.17);
  if(buggy) footprint(s.right,s.x+spread*right.x,s.z+spread*right.z,right,.29);
  last=s;
  const slip=clamp(Math.abs(b.slipYaw())*2.4), power=clamp((speed-3)/54);
  const c=dust[puff++%clouds], side=Math.sin(puff*2.4)*(spread+.17);
  c.id=puff; c.t=time; c.x=s.x+right.x*side; c.z=s.z+right.z*side; c.y=height(c.x,c.z);
  c.strength=clamp(power*.95+slip*.55)*clamp((speed-3)/9);
  c.width=(buggy?.86:.58)+c.strength*.42+slip*.45;
  // thrown sand keeps most of the wheel's speed at first and spreads to both sides, so the cloud hangs behind you
  const out=(puff%2?1:-1)*(.8+4.2*Math.abs(Math.sin(puff*1.7)))*(.5+c.strength), keep=.80+.05*slip;
  c.vx=b.vel.x*keep+right.x*out; c.vy=b.vel.y*keep+.7+(2.3+2.2*slip)*c.strength*Math.abs(Math.cos(puff*2.9)); c.vz=b.vel.z*keep+right.z*out;
}
export function updateSand(near,b,org,dt) {
  if(scene!==near) {
    scene=near; tracks=batch(slots*2,false); plume=batch(clouds,true);
  }
  time+=dt;
  if(seed!==world.seed || (last && Math.hypot(b.p.x-last.x,b.p.z-last.z)>250)){
    seed=world.seed; last=null;
    for(const s of prints) s.t=-100;
    for(const c of dust) c.t=-100;
  }
  const buggy=b.kind==='buggy', speed=Math.hypot(b.vel.x,b.vel.z);
  let active=b.sand>.55 && b.grounded && !b.crashed && !b.suit && !b.aboard &&
    !b.inside && (buggy || b.kind==='bike') && speed>3;
  if(active){
    right.set(1,0,0).applyQuaternion(b.q).setY(0).normalize();
    wheel.set(0,-.48,buggy?1.95:1.25).applyQuaternion(b.q).add(b.p);
    const surface=dirt(wheel.x,wheel.z);
    active=surface>=0 && surface<.95 && sandAt(wheel.x,wheel.z)>.55;
  }
  if(active) sample(b,buggy,speed);
  else last=null;
  if(!last && !tracks.mesh.visible && !plume.mesh.visible) return;
  let n=0;
  for(const s of prints){
    const age=time-s.t;
    if(!s.prev || age>=5 || time-s.prev.t>=5 || s.prev.t>s.t) continue;
    const alpha=clamp((5-age)*.8)*clamp((slots-1-(mark-1-s.id))/16);
    for(let lane=0;lane<=(s.buggy?1:0);lane++){
      for(let k=0;k<2;k++){
        const q=k?s:s.prev, edge=lane?q.right:q.left;
        for(let j=0;j<6;j+=3){
          tracks.pos.setXYZ(n,edge[j]-org.x,edge[j+1]-org.y,edge[j+2]-org.z);
          tracks.data.setXYZW(n++,j?1:-1,0,alpha,0);
        }
      }
    }
  }
  finish(tracks,n);
  body.copy(b.p).sub(org);
  uniform.sandWidth.value=buggy?1.65:.83;
  n=0;
  for(const c of dust){
    const age=time-c.t;
    if(age>=life) continue;
    const fade=clamp((life-age)*2.6)*clamp((clouds-(puff-c.id))/8)*clamp(age*14+.25);
    const width=c.width*(.42+2.1*Math.sqrt(age)), go=(1-Math.exp(-1.5*age))/1.5;
    for(let j=0;j<4;j++){
      plume.pos.setXYZ(n,c.x-org.x+go*c.vx,c.y-org.y+.02+width*.34+go*c.vy-1.6*age*age,c.z-org.z+go*c.vz);
      plume.data.setXYZW(n++,j%2?1:-1,j<2?-1:1,.80*c.strength*fade,width);
    }
  }
  finish(plume,n);
}
