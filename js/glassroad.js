// Distance-filtered light guides embedded in smoked glass. All widths are
// in road metres except the local ramp markings, which use normalised UVs.
export const GLASS = /* glsl */`
float glassStripe(float dx,float radius,float pixel){
  float aa=max(.0001,pixel*.58);
  return (1.-smoothstep(max(0.,radius-aa),radius+aa,abs(dx)))*min(1.,radius/aa);
}
vec4 glassRoad(float part,vec2 p,vec3 view,vec3 n,float D,out vec3 glow){
  float x=abs(p.x);
  vec2 px=max(fwidth(p),vec2(.00001));
  float grazing=1.-clamp(abs(dot(view,n)),0.,1.);
  float fresnel=grazing*grazing*grazing;
  vec3 cyan=vec3(.056,.82,1.32);
  vec3 pearl=vec3(.74,1.15,1.34);
  vec3 gold=vec3(1.36,.43,.069);
  vec3 violet=vec3(.47,.16,1.32);
  float sun=clamp(dot(reflect(view,n),uSun),0.,1.);
  float sheen=sun*sun; sheen*=sheen; sheen*=sheen; sheen*=sheen;
  vec3 glass=mix(vec3(.012,.049,.083),vec3(.076,.153,.204),fresnel)
            +uSunC*(.11*sheen+.26*sheen*sheen*sheen);
  vec3 refl=reflect(view,n);
  vec4 film=texture2D(uNoise,p*vec2(.21,.015));
  float veil=texture2D(uNoise,refl.xz*.63+refl.y*.23).g;
  glass+=mix(vec3(.012,.076,.112),vec3(.106,.038,.148),veil)*fresnel*veil;
  glass+=uSunC*sheen*sheen*film.b*.082;
  float pulse=fract((p.y-uT*54.)/112.);
  float wave=exp(-abs(pulse-.5)*14.)*(1.-smoothstep(5.,40.,px.y));
  float farFade=1.-smoothstep(270.,1250.,D);
  glow=vec3(0.);
  if(part>9.5){
    float edge=glassStripe(1.-x,.074,px.x);
    float y=p.y-.225*(1.-x);
    float arrow=glassStripe(fract(y*3.5+.5)-.5,.114,(px.y+.225*px.x)*3.5);
    float boost=.62+.38*cos(6.283185*(y-uT*1.92));
    glow=mix(cyan,gold,edge)*(.25+1.48*edge+arrow*(.54+boost))*(.47+.53*farFade);
    return vec4(glass+vec3(.041,.073,.144)+.34*arrow*pearl,.67+.27*edge);
  }
  float bar=glassStripe(fract(p.y/26.)-.5,.038,px.y/26.);
  if(part>1.5){
    vec3 guide=part<2.5?gold:mix(cyan,violet,.22);
    glow=guide*(.34+1.14*wave+.69*bar)*(.37+.63*farFade);
    return vec4(glass*.6+.25*guide+pearl*.24*bar,.79+.13*bar);
  }
  float laneDist=min(abs(x-7.5),abs(x-14.1));
  float lane=glassStripe(laneDist,.107,px.x);
  float edge=glassStripe(x-20.4,.175,px.x);
  float rail=glassStripe(x-21.7,.22,px.x);
  float dash=glassStripe(fract(p.y/18.)-.5,.29,px.y/18.);
  float guide=lane*(.36+.64*dash);
  float energy=wave*(.49+.51*cos(x*.47));
  float seam=glassStripe(fract(p.y/12.)-.5,.004,px.y/12.);
  // Pairs of fine traces step sideways around illuminated junctions.
  float fold=clamp(abs(fract(p.y/24.)-.5)*24.-7.,0.,1.18);
  float traceDist=abs(fract((x+fold)/3.31)-.5)*3.31;
  float circuit=glassStripe(traceDist,.028,px.x+px.y*.15);
  float node=glassStripe(traceDist,.098,px.x)*bar;
  float etch=(.18*circuit+.54*node+.1*seam)*(1.-smoothstep(38.,212.,D));
  float conduit=exp(-laneDist*3.4)+exp(-abs(x-20.4)*2.6);
  glow=(cyan*(etch+conduit*(.043+.32*energy)+guide*(.41+wave))+
        pearl*edge*(.62+.72*wave)+violet*rail*(.74+wave))*(.31+.69*farFade);
  float inset=glassStripe(laneDist-.23,.026,px.x);
  glow+=pearl*inset*.21*(1.-smoothstep(36.,160.,D));
  float line=clamp(guide+edge+rail,0.,1.);
  float alpha=.276+.43*fresnel+.11*etch;
  if(part>.5){
    glow*=.44;
    glass*=.49;
    alpha*=.78;
  }
  return vec4(glass+pearl*line*.43+vec3(.016,.035,.045)*conduit,mix(alpha,.93,line));
}
`;
