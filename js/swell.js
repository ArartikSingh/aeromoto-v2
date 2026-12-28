// One spectrum in metres and seconds, shared by flotation, wake and GLSL.
// Each row is wave number X/Z, angular frequency, amplitude and phase.
const waves=[
  [.047,-.073,.98,.285,.67],
  [-.039,-.149,1.37,.114,2.3],
  [.193,-.182,1.86,.046,4.7]
];
export function swell(x,z,t,wet,out){
  let y=0,dx=0,dz=0,vy=0;
  const f=Math.max(0,Math.min(1,(wet-.19)/.55)),gain=f*f*(3-2*f);
  for(let i=0;i<waves.length;i++){
    const w=waves[i],p=x*w[0]+z*w[1]-t*w[2]+w[4],amp=w[3]*gain;
    y+=amp*Math.sin(p);
    if(out){const g=amp*Math.cos(p);dx+=w[0]*g;dz+=w[1]*g;vy-=w[2]*g;}
  }
  if(out){out.x=dx;out.z=dz;out.y=vy;}
  return y;
}
export const swellGLSL=`
vec3 seaMotion(vec2 w,float wet,float dist){
  vec3 m=vec3(0.);
  ${waves.map(([x,z,r,a,p])=>`{
    vec2 k=vec2(${x},${z});
    float phase=dot(w,k)-uT*${r}+${p};
    m+=${a}*vec3(sin(phase),k*cos(phase));
  }`).join('\n')}
  return m*smoothstep(.19,.74,wet)*(1.-smoothstep(180.,650.,dist));
}`;
