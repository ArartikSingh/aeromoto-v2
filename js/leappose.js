// Local right, forward, up. Angles are authored in degrees, measured from
// hanging straight down. The lead arm belongs to the trailing leg.
export const N=45,PEL=1,CHE=5,ARM=[9,15],LEG=[21,30],THUMB=[39,42];
const rad=Math.PI/180,cl=x=>Math.min(1,Math.max(0,x)),mix=(a,b,k)=>a+(b-a)*k;
function ease(a,b,x){const u=cl((x-a)/(b-a));return u*u*(3-2*u);}
// Beat, pelvis height, pelvis pitch, chest pitch, counter yaw, bank,
// then per side: upper arm, elbow flexion, upper/lower spread, thigh,
// knee flexion, toe pitch, knee spread. Negative time is grounded preload.
const stand=[
 [0,.76,24,41,5,1, -54,36,25,16, 43,84,0,10, -65,32,32,23, 45,86,0,12],
 [.13,1,12,3,9,-4, 26,55,43,28, 5,34,42,7, -22,64,39,28, 21,49,34,12],
 [.33,1,12,-5,15,-8, 54,58,54,33, 3,62,61,10, -17,56,62,48, 66,98,36,16],
 [.54,.99,16,14,5,-7, 8,53,68,50, 16,84,60,12, -48,46,57,43, 82,110,19,19],
 [.75,1,12,17,-14,8, -41,41,55,35, 8,39,32,9, 8,52,62,45, 40,54,13,13],
 [.89,1,9,15,-11,5, -46,33,48,30, 4,17,25,8, 2,46,52,32, 22,26,11,9],
 [1,.94,12,25,-8,4, -43,38,45,24, 13,23,19,9, -8,42,38,18, 23,37,10,8],
 [1.09,.66,28,47,-4,6, -69,30,33,25, 51,105,0,17, -40,36,24,14, 54,101,0,13],
 [1.23,.92,13,23,4,0, -12,36,18,9, 16,35,0,8, 12,40,16,3, 19,37,0,9],
 [1.4,1,4,6,0,0, -6,14,12,5, 7,14,0,5, -7,16,12,6, 7,14,0,5]
];
const run=[
 [0,.79,25,43,12,5, -42,87,21,8, 8,58,28,8, -74,62,36,22, 58,84,2,10],
 [.13,1,15,24,22,-6, 27,94,22,1, -29,26,63,10, -78,66,35,14, 76,102,22,11],
 [.32,1,19,9,29,-12, 47,89,38,6, -24,69,81,13, -79,56,44,32, 100,111,12,18],
 [.46,1,23,19,19,-9, 4,76,42,15, 1,104,75,13, -50,67,47,24, 94,104,10,17],
 [.55,1,27,28,6,-3, -32,67,45,22, 30,119,62,14, -4,78,41,16, 78,86,8,16],
 [.73,1,17,22,-22,10, -63,58,43,25, 85,108,24,16, 43,94,30,3, 0,58,59,12],
 [1,.95,15,29,-18,6, -65,60,28,14, 30,32,10,9, 19,86,21,1, -21,47,68,10],
 [1.09,.73,24,48,-8,4, -31,71,30,13, 47,78,0,10, -22,82,24,4, -14,89,69,10],
 [1.23,.94,18,26,16,-5, 22,85,21,3, -19,26,25,7, -63,60,27,12, 65,99,23,10],
 [1.4,1,14,22,19,-6, 28,89,22,2, -24,53,54,7, -68,57,25,12, 58,87,20,10]
];
const giant=[
 [-1,.93,16,31,9,4, -18,75,25,5, 22,40,0,9, -52,63,26,15, 30,46,0,9],
 [-.27,.47,40,68,13,6, -87,33,32,22, 53,120,7,17, -105,29,38,28, 69,119,0,22],
 [0,.67,32,55,17,3, -59,49,34,21, 34,91,13,13, -87,43,39,25, 60,106,5,19],
 [.17,1,16,10,19,-5, 57,57,39,26, -20,25,61,11, 6,57,48,34, 1,33,57,14],
 [.4,1,18,-20,20,-9, 135,29,34,19, -32,34,86,10, 117,37,53,32, 16,68,56,17],
 [.8,1,25,-6,9,-6, 112,41,56,32, -17,68,82,11, 58,45,71,52, 50,85,34,23],
 [1.35,1,14,17,-21,12, 9,55,65,48, 57,105,44,19, 97,50,41,24, -12,60,77,13],
 [2,1,22,4,-13,7, -46,67,45,33, 83,105,19,15, 62,62,48,14, 21,101,63,20],
 [2.54,.99,39,57,18,-12, -39,71,42,11, 66,134,56,21, 5,87,43,7, 106,126,18,20],
 [3,1,31,40,26,-10, 41,63,62,34, 12,101,78,17, -48,48,53,41, 82,103,36,22],
 [3.55,1,20,33,12,-6, 92,36,64,43, -13,44,78,13, -27,57,67,48, 36,70,44,17],
 [4,1,18,28,-13,9, -10,48,63,48, 17,65,51,12, 56,56,62,38, 44,71,32,18],
 [4.62,1,12,14,-21,8, -50,42,52,38, 53,48,9,12, 62,46,34,12, 23,39,22,12],
 [5,.96,15,33,-16,6, -72,30,52,38, 31,33,9,12, 21,42,35,14, 10,41,30,14],
 [5.12,.365,51,79,-27,20, -104,38,49,30, 84,112,0,27, -14,23,17,2, 37,124,30,19],
 [5.24,.46,46,73,-21,15, -86,34,41,27, 80,114,0,24, -9,25,18,5, 32,120,25,15],
 [5.49,.88,23,42,12,-4, 16,74,28,6, 12,54,17,11, -40,53,36,19, 54,76,0,12],
 [5.81,1,5,9,0,0, -12,23,14,6, 8,17,0,6, 0,27,12,4, 9,16,0,6]
];
// Bounded cubic tangents avoid overshooting a joint limit at a reversal.
function sample(keys,t,out){
  let i=0;
  while(i<keys.length-2&&keys[i+1][0]<t)i++;
  const a=keys[i],b=keys[i+1],prev=keys[i-1]||a,next=keys[i+2]||b;
  const span=b[0]-a[0],u=cl((t-a[0])/span),v=1-u;
  for(let j=1;j<a.length;j++){
    const d=b[j]-a[j],l=a[j]-prev[j],r=next[j]-b[j];
    const m=l*d>0?2*l*d/(l+d):0,n=r*d>0?2*r*d/(r+d):0;
    out[j]=a[j]+d*u*u*(1+2*v)+u*v*(v*m-u*n);
  }
}
const A=new Float32Array(22),B=new Float32Array(22);
function turn(p,i,lean,yaw,roll){
  const a=-lean*rad*.5,b=yaw*rad*.5,c=roll*rad*.5;
  const x=Math.sin(a),y=Math.sin(c),z=Math.sin(b),X=Math.cos(a),Y=Math.cos(c),Z=Math.cos(b);
  p[i]=Z*x*Y-z*X*y;p[i+1]=Z*X*y+z*x*Y;p[i+2]=z*X*Y+Z*x*y;p[i+3]=Z*X*Y-z*x*y;
}
function segment(p,i,k,pitch,width){
  const a=pitch*rad,b=width*rad;
  p[i]=k*Math.sin(b);p[i+1]=Math.sin(a)*Math.cos(b);p[i+2]=-Math.cos(a)*Math.cos(b);
}
function build(p,side){
  p[0]=A[1];
  turn(p,PEL,A[2],-.54*A[4]*side,-.36*A[5]*side);
  turn(p,CHE,A[3],A[4]*side,A[5]*side);
  for(let i=0;i<2;i++){
    const k=i?1:-1,j=k===side?6:14,a=ARM[i],l=LEG[i];
    segment(p,a,k,A[j],A[j+2]);segment(p,a+3,k,A[j]+A[j+1],A[j+3]);
    segment(p,THUMB[i],k,A[j]+A[j+1]+90,0);
    segment(p,l,k,A[j+4],A[j+7]);segment(p,l+3,k,A[j+4]-A[j+5],A[j+7]*.16);
    // Foot reference is ankle to toe, already inclined in the bind pose.
    segment(p,l+6,k,58-.65*A[j+6],5);
  }
  return p;
}
export function hop(s,p){
  const eta=s.v<0?cl(s.eta):1;
  const t=s.up?mix(Math.min(.96,s.t),1-eta,ease(0,-4,s.v)):1+s.hit;
  sample(stand,t,A);sample(run,t,B);
  const k=ease(.04,.94,s.run);
  for(let j=1;j<22;j++)A[j]=mix(A[j],B[j],k);
  if(s.up&&s.v<-7){
    const drop=ease(-7,-14,s.v)*ease(.08,.48,eta);
    A[8]+=26*drop;A[16]+=21*drop;A[6]+=24*drop*Math.sin(s.t*3);
  }
  return build(p,s.side);
}
export function wish(s,p){
  const t=s.coil!=null?s.coil-1:!s.up?5+s.hit:
    s.v<0?2.54+1.46*ease(0,-19,s.v):mix(Math.min(1.62,s.t),2.54,ease(13,0,s.v)*ease(.22,.78,s.t));
  sample(giant,t,A);
  if(s.up&&s.coil==null){
    // Keep the rising sweep. Phase the downward strokes from the apex
    // so a higher launch never changes which shoulder opens first.
    const rise=ease(1,2,s.t)*ease(16,25,s.v);
    const wave=Math.sin((s.t-.24)*3.15),alt=Math.cos(s.t*3.15);
    A[6]+=41*wave*rise;A[14]-=35*wave*rise;
    A[8]+=9*alt*rise;A[16]-=9*alt*rise;
    A[4]+=12*alt*rise;A[10]+=15*wave*rise;A[18]-=17*wave*rise;
    const fall=ease(-8,-20,s.v);
    if(fall){
      const phase=2.58*((s.fall??(-s.v/19))-1);
      const pull=Math.sin(phase),other=Math.sin(phase+2.53),turn=Math.sin(phase-.56);
      const split=.5+.5*Math.cos(phase*2-.72);
      A[6]+=fall*(43+64*pull); A[14]+=fall*(-24+63*other);
      A[8]+=fall*(-12-6*pull); A[16]+=fall*(-10-7*other);
      A[9]-=fall*(11+9*pull); A[17]-=fall*(8+8*other);
      A[4]+=fall*(13+27*turn); A[5]-=fall*(9+12*turn);
      A[10]+=fall*(8-26*turn); A[18]+=fall*(-12+24*turn);
      A[11]+=fall*13*other; A[19]+=fall*14*pull;
      A[13]+=fall*(20*split-6); A[21]+=fall*(17*split-10);
    }
    const reach=ease(.68,.035,s.eta)*ease(0,-6,s.v);
    if(reach){
      sample(giant,4+reach,B);
      for(let j=1;j<22;j++)A[j]=mix(A[j],B[j],ease(0,.62,reach));
    }
  }
  return build(p,s.side);
}
// Critically damped response with faster hips, delayed chest and softer wrists.
const rate=new Float32Array(N);
for(let i=0;i<N;i++)rate[i]=i===0?24:i<5?23:i<9?17:i<21?(i-9)%6<3?17:14:i<39?(i-21)%9<3?22:19:13;
export function follow(p,v,w,quick,dt){
  for(let i=0;i<N;){
    const n=i===0?1:i<9?4:3,k=rate[i]*quick,e=Math.exp(-k*dt);
    let dot=0;
    for(let j=i;j<i+n;j++)dot+=p[j]*w[j];
    const sign=n===4&&dot<0?-1:1;
    let len=0;
    for(let j=i;j<i+n;j++){
      const x=p[j]-sign*w[j],a=v[j]+k*x;
      p[j]=sign*w[j]+(x+a*dt)*e;v[j]=(v[j]-k*a*dt)*e;
      len+=p[j]*p[j];
    }
    if(n>1){
      const inv=1/Math.sqrt(len||1);
      for(let j=i;j<i+n;j++)p[j]*=inv;
    }
    i+=n;
  }
  return p;
}
