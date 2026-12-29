// Airborne poses, ground contact and sprint.
import * as T from '../vendor/three.module.min.js';
import { surf } from './terrain.js';
import { N, ARM, LEG, THUMB, wish, hop, follow } from './leappose.js';
const vec=()=>new T.Vector3(),U=vec().set(0,1,0),mix=(a,b,t)=>a+(b-a)*t;
function ease(a,b,x){const u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u);}
const sides=['L','R'],chain=['Pelvis','Spine','Spine1','Spine2','Neck','Head'];
for(const s of sides)for(const n of ['Clavicle','UpperArm','Forearm','Hand','Thigh','Calf','Foot'])chain.push(s+'_'+n);
const upper=chain.filter(n=>!/(Thigh|Calf|Foot)$/.test(n));
function cache(){
  const pose={};
  for(const n of chain)pose[n]=new T.Quaternion();
  return {pose,F:vec(),R:vec(),up:vec(),head:vec(),chest:vec(),face:vec(),hip:vec(),old:vec(),
    L:vec(),Rfoot:vec(),at:vec(),pole:vec(),dir:vec(),ref:vec(),last:99,bank:0,front:1};
}
function save(r,c){
  c.old.copy(r.wp.Pelvis);
  for(const n of chain)c.pose[n].copy(r.B[n].quaternion);
}
function blend(r,c,k,bones=chain){
  if(k>=1)return;
  const root=r.B.Pelvis;
  r.wp.Pelvis.lerpVectors(c.old,c.hip,k);
  root.position.copy(root.parent.worldToLocal(c.at.copy(r.wp.Pelvis)));
  for(const n of bones){
    const bone=r.B[n],parent=bone.parent;
    bone.quaternion.slerp(c.pose[n],1-k);
    if(n==='Pelvis')parent.getWorldQuaternion(r.wq[n]).multiply(bone.quaternion);
    else {r.at(n);r.wq[n].multiplyQuaternions(r.wq[parent.name],bone.quaternion);}
  }
  for(const s of sides){
    r.J['el'+s]=r.wp[s+'_Forearm'];r.J['ha'+s]=r.wp[s+'_Hand'];
    r.J['kn'+s]=r.wp[s+'_Calf'];r.J['an'+s]=r.wp[s+'_Foot'];
  }
}
// Construct two actual segments before the IK solve. Their difference gives
// a stable elbow pole even when the hand swings through the vertical.
function arm(r,c,s,k,a,bend,spread,flare){
  const {F,R,pole,dir,ref,at}=c,l=r.len[s],b=a+bend;
  pole.copy(F).multiplyScalar(Math.sin(a)*Math.cos(spread))
    .addScaledVector(U,-Math.cos(a)*Math.cos(spread)).addScaledVector(R,k*Math.sin(spread));
  dir.copy(F).multiplyScalar(Math.sin(b)*Math.cos(flare))
    .addScaledVector(U,-Math.cos(b)*Math.cos(flare)).addScaledVector(R,k*Math.sin(flare));
  at.copy(r.wp[s+'_UpperArm']).addScaledVector(pole,l[0]).addScaledVector(dir,l[1]);
  ref.copy(F).multiplyScalar(Math.cos(b)).addScaledVector(U,Math.sin(b));
  r.arm(s,at,pole,dir,ref);
}
// Scratch space is shared only during the synchronous solve. Never assign
// these quaternions to a bone: the rig keeps its own world transforms.
const turn=new T.Quaternion(),q1=turn.clone(),tilt=turn.clone(),qp=turn.clone(),
  qc=turn.clone(),qh=turn.clone(),q=turn.clone(),cu=vec(),cf=vec(),foot=vec(),bend=vec();
const spine=['Spine','Spine1','Spine2'];
function world(c,i,o){
  const p=c.p;
  return o.copy(c.R).multiplyScalar(p[i]).addScaledVector(c.F,p[i+1]).addScaledVector(U,p[i+2]);
}
function own(c,d,i){
  const p=c.p;
  p[i]=d.dot(c.R);p[i+1]=d.dot(c.F);p[i+2]=d.y;
}
function seed(r,c,height){
  c.v.fill(0);c.bank=c.pin=0;c.p[0]=height;c.look=0;
  const {dir,F}=c;
  // The knee that is already advancing takes the first stride.
  const lead=dir.subVectors(r.wp.L_Calf,r.wp.R_Calf).dot(F);
  c.side=Math.abs(lead)>.04?Math.sign(lead):-(c.side||1);
  for(const [n,i] of [['Pelvis',1],['Spine2',5]]){
    q1.copy(turn).multiply(r.rq[n]).invert().premultiply(r.wq[n]);
    own(c,dir.set(q1.x,q1.y,q1.z),i);c.p[i+3]=q1.w;
  }
  sides.forEach((s,k)=>{
    const seg=(a,z,i)=>own(c,dir.subVectors(r.wp[s+z],r.wp[s+a]).normalize(),i);
    seg('_UpperArm','_Forearm',ARM[k]);seg('_Forearm','_Hand',ARM[k]+3);
    seg('_Thigh','_Calf',LEG[k]);seg('_Calf','_Foot',LEG[k]+3);
    if(r.wp[s+'_Toe0'])seg('_Foot','_Toe0',LEG[k]+6);else own(c,F,LEG[k]+6);
    own(c,dir.set(0,0,1).applyQuaternion(q1.copy(r.S[s+'_Hand']).invert().premultiply(r.wq[s+'_Hand'])),THUMB[k]);
  });
}
function local(c,i,out){
  const d=world(c,i,c.dir);
  return out.set(d.x,d.y,d.z,c.p[i+3]).normalize().premultiply(tilt);
}
function put(r,n,rotation){
  const W=r.wq[n].copy(rotation).multiply(turn).multiply(r.rq[n]);
  r.B[n].quaternion.copy(r.wq[r.B[n].parent.name]).invert().multiply(W);
}
function flight(r,w,b,O,dt,c,small){
  const j=w.lp,{F,R,hip,at,pole,dir,ref}=c,coil=w.coil>=0&&!w.jump,up=!!w.jump;
  const leg=(r.len.L[2]+r.len.L[3]+r.len.R[2]+r.len.R[3])/2,ank=r.build.ankle;
  const G=b.p.y-O.y-.55,delay=small&&up?Math.min(j.high,.31)*(1-ease(.035,.165,j.t)):0;
  turn.setFromAxisAngle(U,w.yaw+Math.PI);
  const p=c.p ||= new Float32Array(N),V=c.v ||= new Float32Array(N),want=c.w ||= new Float32Array(N);
  save(r,c);
  if(c.owner!==w||w.t-c.time>.09||!c.active){seed(r,c,(c.old.y-G-ank)/leg);if(c.s)c.s.fall=0;}
  else if(coil&&!c.coil)c.side=-c.side;
  c.owner=w;c.time=w.t;c.coil=coil;c.active=true;
  const S=c.s ||= {};
  S.coil=coil?w.coil:null;S.up=up;S.t=j.t;S.v=j.v;S.hit=j.hit;S.fell=j.fell||0;S.side=c.side;
  S.run=Math.min(1,Math.abs(j.run)/(small?6:22));
  const gravity=small?13:19;
  const predicted=(j.v+Math.sqrt(j.v*j.v+2*gravity*Math.max(0,j.high)))/gravity;
  S.eta=w.eta>0&&w.eta<9?mix(predicted,w.eta-.035,.55):predicted;
  S.fall=up&&j.v<0?Math.max(0,(S.fall||0)+dt):0;
  if(small)hop(S,want);else wish(S,want);
  const speed=coil?1.95:!up?mix(2,1.25,ease(.08,.24,j.hit)):
    small?1.62+.46*(1-ease(.04,.19,j.t)):1.05+.58*(1-ease(.15,.49,j.t))+.38*ease(.53,.1,S.eta);
  follow(p,V,want,speed,Math.min(dt,.05));
  c.bank+=((up?w.bank||0:0)-c.bank)*(1-Math.exp(-7*dt));
  tilt.setFromAxisAngle(F,.36*c.bank);
  local(c,1,qp);local(c,5,qc);
  c.pin+=((up?0:1)-c.pin)*(1-Math.exp(-(up?42:24)*dt));
  hip.copy(c.old);
  // Let the upper body recover first, then unload the hips into the stride.
  const settle=up||coil?0:small?
    .046*ease(.12,.20,j.hit)*(1-ease(.20,.34,j.hit)):
    .085*ease(.19,.29,j.hit)*(1-ease(.29,.58,j.hit));
  hip.y=G-delay+ank+p[0]*leg-settle;
  hip.addScaledVector(F,-.22*Math.max(0,.97-p[0]));
  const root=r.B.Pelvis;
  r.wp.Pelvis.copy(hip);root.position.copy(root.parent.worldToLocal(at.copy(hip)));
  r.wq.Pelvis.copy(qp).multiply(turn).multiply(r.rq.Pelvis);
  root.quaternion.copy(root.parent.getWorldQuaternion(q1)).invert().multiply(r.wq.Pelvis);
  for(let i=0;i<3;i++){
    const n=spine[i];r.at(n);put(r,n,q.copy(qp).slerp(qc,i===0?.26:i===1?.67:1));
  }
  cu.copy(U).applyQuaternion(qc);cf.copy(F).applyQuaternion(qc);
  const bent=Math.asin(Math.max(-1,Math.min(1,cu.dot(F))));
  const look=up?mix(-.11,.34,ease(6,-4,j.v))-.17*ease(.57,.1,S.eta):.055;
  c.look+=(look-c.look)*(1-Math.exp(-9*dt));
  qh.setFromAxisAngle(R,-Math.max(c.look,bent-.87)).premultiply(tilt).slerp(qc,.11);
  r.at('Neck');put(r,'Neck',q.copy(qc).slerp(qh,.53));r.at('Head');put(r,'Head',qh);
  for(let i=0;i<2;i++){
    const s=sides[i],k=i?1:-1,L=r.len[s];
    world(c,ARM[i],pole).applyQuaternion(tilt);world(c,ARM[i]+3,dir).applyQuaternion(tilt);
    const rise=.46*ease(-.32,.94,pole.dot(cu)),fore=.26*pole.dot(cf);
    r.at(s+'_Clavicle');
    put(r,s+'_Clavicle',q.setFromAxisAngle(cf,-k*rise).multiply(q1.setFromAxisAngle(cu,k*fore)).multiply(qc));
    r.at(s+'_UpperArm');
    at.copy(r.wp[s+'_UpperArm']).addScaledVector(pole,L[0]).addScaledVector(dir,L[1]);
    if(!small&&!up&&!coil&&k!==S.side&&j.hit<.32){
      const brace=ease(.05,.15,j.hit)*(1-ease(.21,.32,j.hit));
      const floor=surf(at.x+O.x,at.z+O.z,b.p.y+.4)-O.y;
      at.y=mix(at.y,floor+.115,brace);
    }
    bend.subVectors(pole,dir);
    world(c,THUMB[i],ref).applyQuaternion(tilt);
    r.arm(s,at,bend,dir,ref);
    if(!small&&!up&&!coil&&k!==S.side&&j.hit<.32){
      dir.subVectors(r.wp[s+'_Hand'],r.wp[s+'_Forearm']).normalize();
      r.set(s+'_Hand',dir,ref);
    }

    r.at(s+'_Thigh');
    world(c,LEG[i],pole).applyQuaternion(tilt);world(c,LEG[i]+3,dir).applyQuaternion(tilt);
    at.copy(r.wp[s+'_Thigh']).addScaledVector(pole,L[2]).addScaledVector(dir,L[3]);
    bend.subVectors(pole,dir).addScaledVector(F,.23).addScaledVector(R,k*.06);
    world(c,LEG[i]+6,foot).applyQuaternion(tilt);
    const down=Math.max(0,Math.min(1,-foot.y));
    // At a super sprint on a steep hill the ground ahead of the foot is no step to climb.
    const step=Math.abs(w.sp)>12?.24:.6,g=G+Math.max(-.6,Math.min(step,surf(at.x+O.x,at.z+O.z,b.p.y+.4)-O.y-G));
    const toeHeight=r.rp[s+'_Toe0'].distanceTo(r.rp[s+'_Foot'])*down;
    const low=g+Math.max(ank,toeHeight+.012);
    // Lead foot touches first. Keep the recovery leg free on the run out.
    const plant=coil?1:small&&k!==c.side?1-S.run:1;
    if(c.pin>.001&&g>G-.55)at.y=mix(at.y,low,c.pin*plant);
    at.y=Math.max(at.y,low);
    r.leg(s,at,bend,foot,ref.copy(U).addScaledVector(F,.25+3*down));
    const toe=r.B[s+'_Toe0'];
    if(toe){
      r.at(s+'_Toe0');
      const W=r.wq[s+'_Toe0'].copy(r.wq[s+'_Foot']).multiply(q1.copy(r.rq[s+'_Foot']).invert()).multiply(r.rq[s+'_Toe0']);
      toe.quaternion.copy(r.wq[s+'_Foot']).invert().multiply(W);
    }
  }
  const finish=small?.37-.09*S.run:.90-.46*S.run;
  const weight=coil||up?1:1-ease(small?.12:.16+.17*(1-S.run),finish,j.hit);
  blend(r,c,weight);
  // Joint interpolation sweeps an arc, which can lower a sole even if
  // both source poses are clear. Correct only the overlapping foot.
  if(weight<1)for(const s of sides){
    const n=s+'_Foot',toe=s+'_Toe0',a=r.wp[n];
    r.at(toe);
    const floor=surf(a.x+O.x,a.z+O.z,b.p.y+.4)-O.y;
    const lift=Math.max(floor+ank-a.y,floor-r.wp[toe].y);
    if(lift>.0001){
      at.copy(a);at.y+=lift;
      q.copy(r.wq[n]);
      dir.subVectors(r.wp[toe],a).normalize();
      pole.copy(F).addScaledVector(R,s==='L'?-.14:.14);
      r.leg(s,at,pole,dir,U);
      r.wq[n].copy(q);
      r.B[n].quaternion.copy(r.wq[s+'_Calf']).invert().multiply(q);
      r.at(toe);
    }
    r.wq[toe].multiplyQuaternions(r.wq[n],r.B[toe].quaternion);
  }
}
// Read the phase from the recorded knees so a change of stride length
// cannot put a hand and the knee on the same side out in front together.
function sprint(r,c,weight){
  const {F,R,hip,up,head,chest,face,at}=c;
  const drive=Math.tanh(2.3*at.subVectors(r.wp.R_Calf,r.wp.L_Calf).dot(F));
  save(r,c);
  hip.copy(c.old);
  up.copy(U).addScaledVector(F,.28).normalize();
  chest.copy(U).addScaledVector(F,.72).normalize();
  face.copy(F).addScaledVector(R,.14*drive).normalize();
  head.copy(U).addScaledVector(F,.045).normalize();
  const left=r.wp.L_Thigh,right=r.wp.R_Thigh;
  r.torso(hip,up,chest,face,head,F);
  r.wp.L_Thigh=left;r.wp.R_Thigh=right;
  // Keep the original pelvis and both leg chains, including the pinned toes.
  const root=r.B.Pelvis;
  root.quaternion.copy(c.pose.Pelvis);
  root.parent.getWorldQuaternion(r.wq.Pelvis).multiply(root.quaternion);
  r.B.Spine.quaternion.copy(r.wq.Pelvis).invert().multiply(r.wq.Spine);
  for(const n of upper)if(n!=='Pelvis')r.at(n);
  for(const s of sides){
    const k=s==='L'?-1:1,p=-k*drive;
    arm(r,c,s,k,-.52+1.04*p,1.56+.21*p,.22-.08*p,-.15);
  }
  blend(r,c,weight,upper);
}
export function soar(r,w,b,O,dt){
  const j=w.lp,air=!!(w.jump||j?.up);
  const big=j&&(w.coil>=0&&!w.jump||w.big&&(j.up||j.hit<.90-.46*Math.min(1,Math.abs(j.run)/22)));
  const small=!big&&j&&(w.jump||j.hit<.37&&j.t<9);
  const fast=!air&&w.super>0?ease(14,24,Math.abs(w.sp)):0;
  if(!big&&!small){
    if(r.soarPose)r.soarPose.active=false;
    if(!fast)return false;
  }
  const c=r.soarPose ||= cache();
  c.F.set(-Math.sin(w.yaw),0,-Math.cos(w.yaw));c.R.set(-c.F.z,0,c.F.x);
  if(fast)sprint(r,c,fast);
  if(big||small)flight(r,w,b,O,dt,c,!big);
  return true;
}
