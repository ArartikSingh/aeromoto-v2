// Kestrel. A broken sun stamped into the nape, shoulder and sword guard.
// All dimensions are in the unscaled bind pose used by the other outfits.
import * as T from '../vendor/three.module.min.js';
import { LITE } from './shared.js';
import { M, HC, around } from './gear.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const up=()=>V(0,1,0),back=()=>V(0,0,-1);
const pi=Math.PI, pow=(a,b)=>Math.sign(a)*Math.abs(a)**b;
const range=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
const arc=(n=14)=>range(LITE?n:n*2,-pi,pi);
const rim=[-1,-.86,-.27,0,.27,.86,1];

// A bevelled ribbon with a turned under lip. Each section returns a point
// on the face, its local normal and the thickness of the rim.
function flange(K,bone,slot,rows,section){
  K.sheet([...rim,1.01,0,-1.01,-1],rows,bone,slot,(u,t,i)=>{
    const d=Math.max(-1,Math.min(1,u)),[p,n,h]=section(d,t);
    return p.addScaledVector(n,i>6&&i<10?-h:h*(.67-.67*d*d));
  });
}
function pin(K,bone,origin,normal,radius){
  const n=normal.clone().normalize(),x=V().crossVectors(up(),n).normalize(),y=V().crossVectors(n,x);
  const at=(a,r,h)=>origin.clone().addScaledVector(x,Math.cos(a)*radius*r)
    .addScaledVector(y,Math.sin(a)*radius*r).addScaledVector(n,h*radius);
  const profile=[[0,-.25],[.9,-.25],[1,.06],[.91,.2],[.66,.2],[.59,.1],[0,.1]];
  K.sheet(arc(),range(6,0,6),bone,M.iron,(a,j)=>at(a,...profile[j]));
  K.sheet(range(LITE?15:30,-1.13*pi,.46*pi),[.69,.84],bone,M.fire,(a,r)=>at(a,r,.214));
  K.sheet(arc(8),[.43,.35,0],bone,M.brass,(a,r)=>at(a,r,.16+.36*(.43-r)));
}

export function kestrelHelmet(K){
  const bone='Head',o=HC.clone().add(V(0,.003,-.008));
  // Broad temples, short flat crown, sharp cheek break and undercut nape.
  const rows=[[-.133,.074,.104],[-.121,.105,.128],[-.068,.129,.153],
    [-.015,.137,.169],[.066,.134,.166],[.113,.114,.142],
    [.139,.082,.104],[.149,.046,.059],[.151,0,0]];
  const surface=(a,j,r=0)=>{
    const [y,w,d]=rows[j],c=Math.cos(a);
    return o.clone().add(V((w+r)*pow(Math.sin(a),.81),y+.022*Math.max(0,-c)*(1-j/8),
      (d+r)*pow(c,.85)-.014*j/8));
  };
  K.sheet(arc(26),range(8,0,8),bone,M.iron,(a,j)=>surface(a,j));
  K.sheet(arc(22),range(4,4,8),bone,M.silver,(a,j)=>surface(a,j,.004));
  for(const [r,h] of [[.096,-.134],[.088,-.155]]){
    K.sheet(arc(18),arc(8),bone,M.rubber,(a,t)=>o.clone().add(V(
      Math.sin(a)*(r+.016*Math.cos(t)),h+.019*Math.sin(t),Math.cos(a)*(r*1.16+.016*Math.cos(t))-.006)));
  }
  const visor=(a,t,h)=>{
    const c=Math.cos(a);
    return o.clone().add(V(.143*pow(Math.sin(a),.81),.012+.027*(1-c)+.034*t-.021*Math.exp(-a*a*13),
      .18*pow(c,.85))).addScaledVector(V(Math.sin(a),0,c),h);
  };
  const sweep=range(LITE?24:44,-1.39,1.39);
  K.sheet(sweep,[-1,-.83,0,.85,1],bone,M.glass,(a,t)=>visor(a,t,.006*(1-t*t)));
  K.sheet(sweep,[-.14,.12],bone,M.fire,(a,t)=>visor(a,t*(1-.48*Math.abs(a)),.008));
  flange(K,bone,M.silver,sweep,(u,a)=>[visor(a,1.17+u*.38,.011),V(Math.sin(a),.23,Math.cos(a)),.008]);
  for(const d of [-1,1]){
    // Cheek shield and three deep exhaust slots.
    const cheek=(t,u)=>o.clone().add(V(d*(.015+.119*t),-.078+.045*t+u*(.053-.017*t),
      .19-.102*t*t+.019*(1-t)-.023*u*u));
    const normal=t=>V(d*t,.06,1-t).normalize();
    flange(K,bone,M.silver,range(9),(u,t)=>[cheek(t,u),normal(t),.013]);
    for(let j=0;j<3;j++){
      K.sheet([-.032,.032],[-.55,.58],bone,M.iron,(u,v)=>{
        const t=.38+.17*j+u+.064*v;
        return cheek(t,v).addScaledVector(normal(t),.011);
      });
    }
    // Swept temple vanes, with an ember line below the leading edge.
    for(let j=0;j<2;j++){
      const quill=(u,t)=>o.clone().add(V(d*(.129+t*.052+.012*j),
        .038+.132*t*t-.056*j+.04*u*(1-t),.03-(.293-.044*j)*t));
      flange(K,bone,j?M.iron:M.silver,range(8),(u,t)=>[quill(u,t),V(d,0,0),.009*(1-t)]);
      if(!j)K.sheet([-.66,-.47],range(7),bone,M.fire,(u,t)=>quill(u,t).add(V(d*.01*(1-t),0,0)));
    }
    pin(K,bone,o.clone().add(V(d*.149,.022,-.014)),V(d,0,0),.042);
    flange(K,bone,M.iron,range(11),(u,t)=>{
      const a=.21+2.79*t,n=V(0,Math.sin(a),Math.cos(a));
      return [o.clone().add(V(d*(.046+.024*t)+u*.016,.155*Math.sin(a),.172*Math.cos(a)-.006)),n,.007];
    });
  }
  flange(K,bone,M.brass,range(6),(u,t)=>[o.clone().add(V(u*.024*(1-.68*t),-.034-.105*t,.2-.014*t)),V(0,0,1),.01]);
  for(let j=0;j<3;j++)flange(K,bone,j===2?M.iron:M.silver,range(13,-1,1),(u,t)=>{
    const a=pi+.99*t;
    return [surface(a,3,.011+.005*j).add(V(0,-.027*j+.018*u+.035*Math.abs(t),0)),
      V(Math.sin(a),.11,Math.cos(a)),.009];
  });
  pin(K,bone,o.clone().add(V(0,.013,-.194)),back(),.054);
}

// Overlapping breast scales with a central keel. The lower lames move
// with the abdomen instead of bridging the pelvis and shoulders.
export function mantle(K,S,body,torso){
  for(let row=0;row<3;row++){
    const bone=row===2?'Spine1':'Spine2';
    // Measured on the chest itself, so the plates lie flat on the jacket.
    const turn=t=>t*(.82-.07*row),normal=t=>V(Math.sin(turn(t)),0,Math.cos(turn(t)));
    const scale=(u,t)=>{
      const o=V(0,1.322-.058*row+.044*u+.024*Math.abs(t),0),d=normal(t);
      return o.addScaledVector(d,body.out(torso,o,d)+.021-.002*row+.003*u);
    };
    flange(K,bone,row===0?M.silver:M.iron,range(14,-1,1),(u,t)=>[scale(u,t),normal(t),.008]);
    K.sheet([-.78,-.66],range(14,-1,1),bone,row?M.brass:M.fire,(u,t)=>scale(u,t).addScaledVector(normal(t),.009));
  }
  {const o=V(.002,1.320,0),d=V(0,0,1);pin(K,'Spine2',o.addScaledVector(d,body.out(torso,o,d)+.031),d,.028);}
  for(const d of [-1,1]){
    const bone=d>0?'L_UpperArm':'R_UpperArm';
    const center=V(d*S.sh.x,S.sh.y,S.sh.z);
    // Left pauldron sweeps upward behind the head. Right stays low for
    // clearance when reaching across the body.
    const large=d>0;
    for(let j=0;j<(large?3:2);j++){
      const cap=(u,t)=>{
        const a=t*1.47,fall=1-Math.cos(a);
        const dome=j?0:Math.max(0,-u)**2,radius=.090+.008*j+.026*u-.040*dome;
        return center.clone().add(V(d*(radius*Math.cos(a)-.030+.008*j),
          .097-.041*j-.036*u-.066*fall+(large?.022:0)*Math.max(0,-t),
          .104*Math.sin(a)*(1+.12*u-.62*dome)-.024));
      };
      const n=t=>V(d*Math.cos(t*1.47),.89,Math.sin(t*1.47)).normalize();
      flange(K,bone,j===0?M.silver:M.iron,range(LITE?10:18,-1,1),(u,t)=>[cap(u,t),n(t),.008]);
      K.sheet([.71,.9],range(10,-1,1),bone,j===1?M.fire:M.brass,(u,t)=>cap(u,t).addScaledVector(n(t),.005));
    }
    if(large){
      pin(K,bone,center.clone().add(V(.112,.012,-.024)),V(1,.2,0),.030);
    }
    // Long split hip guards on the thigh bones; an angled hem avoids
    // the kneecap when tucked on the bike.
    const thigh=d>0?'L_Thigh':'R_Thigh';
    const tasset=(u,t)=>{
      const a=1.58+u*1.05;
      return V(d*(.088+(.098+.016*t)*Math.sin(a)),
        .954-t*(.257+.079*u+.03*d),(.135+.015*t)*Math.cos(a)-.036*t);
    };
    flange(K,thigh,M.leather,range(8),(u,t)=>[tasset(u,t),V(d,0,-u),.01]);
    for(let j=0;j<3;j++){
      flange(K,thigh,j?M.iron:M.silver,range(5),(u,t)=>{
        const n=V(d,0,-u).normalize();
        return [tasset(u*.86,.04+j*.19+.25*t).addScaledVector(n,.014-.005*t),n,.006];
      });
    }
    K.sheet([.78,.88],range(8),thigh,M.brass,(u,t)=>tasset(u,t).add(V(d*.009,0,-.005)));
  }
}

export function greaves(K,S){
  const first=K.p.length/3,index=K.i.length;
  const A=around(S.elbow,S.wrist,S.back.clone().negate());
  const C=around(S.knee,S.ankle,V(0,0,1));
  // Sliding scales overlap towards the wrist and ankle. The bright ridge
  // faces outwards so it remains visible when the hands grip the bars.
  for(const [bone,axis,r,count] of [['L_Forearm',A,.069,3],['L_Calf',C,.089,3]]){
    const leg=axis===C;
    for(let j=0;j<count;j++){
      const section=(u,t)=>{
        const along=(leg?.22:.15)+j*(leg?.182:.193)+t*(leg?.226:.245)-.038*Math.abs(u);
        const {o,d}=axis.at(u*1.14+(leg?-.28:0),along);
        const radius=r-(leg?.006:.009)*j+.012*(1-t)-.014*Math.abs(u);
        return [o.addScaledVector(d,radius),d,.006];
      };
      flange(K,bone,j===0?M.silver:M.iron,range(4),section);
      K.sheet([.74,.9],range(6,-1,1),bone,j===1?M.fire:M.brass,(t,u)=>{
        const [o,d]=section(u,t);return o.addScaledVector(d,.006);
      });
    }
    const {o,d}=axis.at(leg?-.28:0,leg?.31:.22);
    pin(K,bone,o.addScaledVector(d,r+.010),d,.019);
  }
  // Curved sabaton and a bronze strip across the toe.
  const toe=(u,t)=>{
    const a=u*1.34;
    return [V(.144+.018*t+Math.sin(a)*(.064-.019*t*t),
      .032+Math.cos(a)*(.077-.038*t*t),.122+.095*t-.021*u*u),
      V(Math.sin(a),Math.cos(a),t*.58),.006];
  };
  flange(K,'L_Foot',M.iron,range(5),toe);
  K.sheet([.72,.84],range(8,-1,1),'L_Foot',M.brass,(t,u)=>{
    const [o,d]=toe(u,t);return o.addScaledVector(d,.006);
  });
  K.mirror(first,index);
}

// Sunblade. A chisel point, an exposed hot channel and two hooked quillons.
export function sunblade(K,at,n){
  const bone='Spine2',g=.775;
  const stations=[0,.054,.11,.18,.46,.62,.69,.735,g];
  const width=[0,.032,.053,.051,.046,.048,.055,.058,.047];
  const bias=[-.043,-.021,0,0,0,0,0,0,0];
  for(const face of [1,-1]){
    const point=(u,j,h)=>at(stations[j],bias[j]+u*width[j],face*h*Math.min(1,j*.7));
    K.sheet([-1,-.73,-.24,-.17,0,.17,.24,.73,1],stations,bone,M.blade,(u,t,i,j)=>{
      const a=Math.abs(u);return point(u,j,a===1?0:a>.7?.007:a>.2?.012:.006);
    },face<0);
    K.sheet([-.13,.13],stations,bone,M.fire,(u,t,i,j)=>point(u*(j===1?.3:1),j,.0068));
    for(const d of [-1,1]){
      K.sheet([.73,.99],stations,bone,M.silver,(u,t,i,j)=>point(d*u,j,.0006+.026*(1-u)));
    }
  }
  for(const d of [-1,1]){
    const hook=(u,t)=>{
      const r=.021*(1-t*t)+.001;
      return at(g+.004+.019*Math.sin(pi*t)-t*t*(d>0?.091:.054)+r*u,
        d*(.015+.132*t-.031*t**4),.012*(1-t*t));
    };
    flange(K,bone,M.iron,range(LITE?9:18),(u,t)=>[hook(u,t),n,.016*(1-.7*t)]);
    K.sheet([.62,.9],range(10),bone,M.brass,(u,t)=>hook(u,t).addScaledVector(n,.008*(1-.7*t)));
  }
  pin(K,bone,at(g,0,.021),n,.048);
  K.sheet(arc(10),range(24),bone,M.grip,(a,t)=>{
    const r=.016+.002*Math.cos(t*16*pi);
    return at(g+.019+t*.175,Math.cos(a)*r,Math.sin(a)*r);
  });
  for(const s of [.804,.954,.981]){
    K.sheet(arc(10),[-1,-.65,.65,1],bone,M.brass,(a,t)=>{
      const r=(s>.97?.026:.019)-.004*t*t;
      return at(s+.009*t,Math.cos(a)*r,Math.sin(a)*r);
    });
  }
  pin(K,bone,at(.98,0,.013),n,.023);
  for(const s of [.36,.645]){
    K.sheet(arc(12),[-1,-.8,.8,1],bone,M.leather,(a,t)=>
      at(s+t*.017,pow(Math.cos(a),.53)*.056,pow(Math.sin(a),.53)*(.019-.004*t*t)));
  }
}
