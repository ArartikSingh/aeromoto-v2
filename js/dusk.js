// The look of the drift world: a night out of a 1980s arcade cabinet. One sky for everything, so the road, the cars, the bay and
// the haze between the towers all carry the same light. The great striped sun is also the way in: it stands at the end of the
// sea tunnel, fills the picture, and sinks to its place behind the city while the world is drawn round you.
export const SUN = { az: .055, el: .040, r: .178 };         // where it comes to rest: to the right (radians), above the horizon, size
export const DUSK = `
uniform vec4 sunN; uniform float hz,clockN;                 // sunN: x azimuth, y elevation, z tan of its radius, w brightness; hz: 1 once there is a horizon
vec3 neonOf(float id){ float j=mod(id,6.); return j<1.?vec3(1.95,.09,.60):j<2.?vec3(.03,1.30,1.95):j<3.?vec3(1.95,.66,.10):j<4.?vec3(.80,.10,1.95):j<5.?vec3(.06,1.55,.95):vec3(1.70,1.25,.95); }
vec2 onSun(vec3 d){ float c=cos(sunN.x),s=sin(sunN.x),ce=cos(sunN.y),se=sin(sunN.y); vec3 f=vec3(s*ce,se,-c*ce),x=vec3(c,0.,s),y=cross(x,f); float z=dot(d,f); return z>.02?vec2(dot(d,x),dot(d,y))/z/sunN.z:vec2(99.); }
// the disc: yellow above, hot pink below, cut into bars that grow wider towards the bottom and slowly sink
vec4 disc(vec2 q){ float l=length(q),a=max(fwidth(l),.002),t=(.66-q.y)/1.30,k=t*8.-clockN*.10,w=.10+clamp(t,0.,1.)*.62,f=fract(k),b=fwidth(k)+.001; float cut=t<0.?0.:smoothstep(0.,b,f)*(1.-smoothstep(w-b,w,f));
  vec3 c=mix(vec3(1.10,.022,.26),vec3(1.22,.20,.045),smoothstep(-.80,.10,q.y)); c=mix(c,vec3(1.25,.66,.085),smoothstep(0.,.95,q.y)); return vec4(c*sunN.w,(1.-smoothstep(1.-a,1.+a,l))*(1.-cut)); }
// the colours of the evening by height, warm on the side of the sun
vec3 dusk(vec3 d){ float y=max(d.y,0.),side=dot(normalize(d.xz+vec2(1e-5)),vec2(sin(sunN.x),-cos(sunN.x))),w=smoothstep(-.35,1.,side); w*=w;
  vec3 a=mix(vec3(.72,.15,.085),vec3(.40,.026,.165),smoothstep(0.,.085,y)); a=mix(a,vec3(.115,.010,.155),smoothstep(.05,.24,y)); a=mix(a,vec3(.016,.007,.068),smoothstep(.17,.48,y));
  vec3 b=mix(vec3(.115,.013,.125),vec3(.034,.008,.090),smoothstep(0.,.20,y)); b=mix(b,vec3(.009,.005,.045),smoothstep(.12,.50,y)); vec3 c=mix(b,a,w); return mix(c,vec3(.003,.002,.018),smoothstep(.42,.95,y)); }
// the same sky as a wet road or a polished car throws it back: soft, with the sun drawn out into a column
vec3 glossy(vec3 d,float rough){ vec3 c=dusk(vec3(d.x,abs(d.y)*.85+.015,d.z)); vec2 q=onSun(normalize(vec3(d.x,max(.02,d.y),d.z))); float x=q.x; c+=vec3(1.35,.24,.19)*exp(-x*x*(1.3-rough*.6))*exp(-max(0.,q.y)*(.75-rough*.35))*step(-90.,-q.x)*.95; return c*sunN.w; }
vec3 hazeOf(vec3 r){ vec3 d=normalize(vec3(r.x,0.,r.z)+vec3(1e-5)); return dusk(vec3(d.x,.055,d.z))*vec3(.42,.50,.66)*sunN.w; }
`;
