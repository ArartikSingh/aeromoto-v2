// Survey coordinates are (u, v, height). Local forward is +v.
// Consecutive deck chords meet at their centreline, including on the helix.
const {sin,cos,PI,hypot,atan2}=Math;
export const RELIC=[];
// The road as it is driven and drawn: every corner of the plan, uphill or sideways, is rounded off, and the foot comes up from deep
// under the grass, so that it meets it wherever the ground really lies. n: pieces to a corner. Neighbours share the slanted line between them (m0, m1), so the surface has no steps at all.
function rounded(w,points,n){
  const P=points.map(p=>[p[0],p[1],p[2]]),out=[],last=P.length-1,dir=i=>{const a=P[i],b=P[i+1],l=hypot(b[0]-a[0],b[1]-a[1]);return{l,x:(b[0]-a[0])/l,z:(b[1]-a[1])/l,h:(b[2]-a[2])/l};};
  const bow=(a,c,b)=>{for(let i=0;i<=n;i++){const t=i/n,p=(1-t)*(1-t),q=2*t*(1-t),r=t*t;out.push([0,1,2].map(k=>p*a[k]+q*c[k]+r*b[k]));}},on=(p,d,r)=>[p[0]+d.x*r,p[1]+d.z*r,p[2]+d.h*r];
  {const d=dir(0),r=Math.min(16,d.l*.45);if(P[0][2]<1){const a=.17;bow([P[0][0]-d.x*14,P[0][1]-d.z*14,P[0][2]-14*a],P[0],on(P[0],d,r));}else out.push(P[0]);}const low=out.length>1?out.length:0;
  let kick=0;for(let i=1;i<last;i++){const a=dir(i-1),b=dir(i),turn=a.x*b.x+a.z*b.z<.999,r=Math.min(a.l*.46,b.l*.46,turn?20:b.h>a.h?14:8);if(i===last-1)kick=out.length+n;bow(on(P[i],a,-r),P[i],on(P[i],b,r));}
  out.push(P[last]);const boost=points[last][3]||0,D=[];
  for(let i=1;i<out.length;i++){const[x,z,h0]=out[i-1],[X,Z,h1]=out[i],d=hypot(X-x,Z-z);if(d<.02)continue;const a=atan2(X-x,Z-z);D.push({t:'top',u:(x+X)/2,v:(z+Z)/2,a,s:sin(a),c:cos(a),w,d,h0,h1,p:1,boost:i>kick?boost:0,foot:i<low?1:0,m0:0,m1:0});}
  for(let i=1;i<D.length;i++)D[i-1].m1=-(D[i].m0=Math.tan((D[i-1].a-D[i].a)/2));
  return D;
}
function site(id,R,tall,build){
  const solid=[],decks=[],way=[],mid=[];
  const box=(u,v,w,d,y1,y0=-14,a=0)=>solid.push({u,v,a,w,d,r:0,y0,y1});
  const drum=(u,v,r,y1,y0=-14)=>solid.push({u,v,a:0,w:0,d:0,r,y0,y1});
  const road=(w,...points)=>{
    way.push(...rounded(w,points,5));mid.push(...rounded(w,points,2));
    for(let i=1;i<points.length;i++){
      const [x,z,h0]=points[i-1],[X,Z,h1,boost=0]=points[i];
      decks.push({t:'top',u:(x+X)/2,v:(z+Z)/2,a:atan2(X-x,Z-z),w,d:hypot(X-x,Z-z),h0,h1,p:1,boost});
    }
  };
  build(road,box,drum);
  // not drawn: the tops of its walls, for whoever falls on them where no road runs
  const caps=solid.filter(s=>(s.r?s.r*2:Math.min(s.w,s.d))>5).map(s=>({t:'cap',u:s.u,v:s.v,a:s.a,w:s.r?s.r*1.7:s.w,d:s.r?s.r*1.7:s.d,h0:s.y1,h1:s.y1,p:1,boost:0}));
  RELIC.push({id,R,tall,solid,decks,caps,way,mid});
}
site('ring',98,64,(road,box)=>{
  // Split halo. The launch ends just before the plane of the aperture.
  for(const k of [-1,1]){
    box(k*65,0,15,19,26);
    box(k*53,6,17,16,43,24);
  }
  box(-16,11,50,15,64,43);
  road(16,[0,-92,0],[0,-52,9],[0,-23,17],[0,-7,23,1]);
});
site('hand',135,68,(road,box,drum)=>{
  box(0,9,49,46,33);
  for(const k of [-1,1]){
    drum(k*21,-25,7,28);
    drum(k*32,12,7,44);
    drum(k*13,34,6,63);
    drum(k*26,29,6,54);
  }
  road(18,[0,-129,0],[0,-85,12],[0,-20,36],[0,1,38],[0,26,38],[0,46,46,1]);
});
site('dish',100,23,(road,box,drum)=>{
  drum(0,0,14,3);
  const rim=[];
  for(let i=0;i<=14;i++){
    const a=PI-i*PI/8,x=42*sin(a),z=42*cos(a);
    rim.push([x,z,16+.13*x+.043*z+(i===14?6:0),i===14?1:0]);
    if(i%2===0)drum(x,z,4,13+.13*x+.043*z);
  }
  road(11,[0,-94,0],...rim);
});
site('spine',128,58,(road,box,drum)=>{
  for(let i=0;i<11;i++)for(const k of [-1,1])drum(k*30,i*17-85,4.6,21);
  road(14,[0,-120,0],[0,-70,9],[0,-28,17],[0,51,18],[0,91,26],[0,112,35,1]);
});
site('drill',118,49,(road,box)=>{
  for(let i=0;i<6;i++)box(0,-50+i*20,28,20,6+i*5);
  road(18,[0,-106,0],[0,-60,12],[0,38,36.5],[0,60,46,1]);
});
site('walker',122,45,(road,box,drum)=>{
  for(const k of [-1,1])for(const l of [-1,1]){
    drum(k*39,l*29,8,15);
    drum(k*32,l*24,7,30,11);
  }
  box(0,0,57,56,35,23);
  road(19,[0,-116,0],[0,-28,36],[0,28,36],[0,49,44,1]);
});
site('mast',116,219,(road,box,drum)=>{
  const path=[[0,-110,0]];
  for(let i=0;i<=16;i++){
    const a=i*PI/4;
    path.push([62*sin(a),-62*cos(a),12+12*i,i===16?1:0]);
  }
  drum(-6,0,16,86);drum(-15,0,15,156,86);drum(-23,0,14,218,156);
  for(let i=0;i<7;i++)drum(-3-i*3,0,27-i,26+i*30,19+i*30);
  road(16,...path);
});
site('pods',71,14,(road,box,drum)=>{
  for(let i=0;i<10;i++){
    const k=i%2?1:-1;
    drum(k*(13+8*sin(i*4)**2),-36+i*8,3.6+i%3,5+i*1.01);
  }
  road(10,[0,-64,0],[0,-23,5],[0,18,8],[0,39,14,1]);
});
site('skull',118,67,(road,box)=>{
  // The lower route passes through the left orbit. A separate outside
  // ascent climbs onto the brow without closing the throat.
  for(const k of [-1,1]){
    box(k*21,-21,8,56,19);
    box(k*29,19,11,36,34);
  }
  box(0,22,6,29,36);
  box(0,-22,42,53,25,15);
  box(0,22,55,34,39,31);
  road(13,[-12,-67,0],[-12,-12,5],[-12,17,15],[-12,43,22,1]);
  road(12,[12,-114,0],[12,-48,26],[12,8,39.5],[12,37,40],[12,56,48,1]);
});
site('block',137,62,(road,box)=>{
  for(let i=0;i<6;i++)for(const k of [-1,1])
    box(k*25,-50+i*20,29,20,24+4.25*i);
  box(0,0,21,120,23,13);
  const end=27+120*Math.tan(PI/15);
  road(21,[0,-128,0],[0,-60,27],[0,60,end],[0,79,end+7,1]);
});
site('skeleton',158,70,(road,box,drum)=>{
  for(let i=0;i<10;i++)for(const k of [-1,1])drum(k*42,i*23-103.5,5,28);
  road(15,[0,-152,0],[0,-105,19],[0,-40,47],[0,8,63],[0,55,53],[0,104,41],[0,126,50,1]);
});
