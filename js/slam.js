import * as T from '../vendor/three.module.min.js';
import { patch, U, SKY, LITE, keepAlpha } from './shared.js';

// A connected ribbon for each fracture. The outer edges are reserved for
// spill light so the dark central cut can remain after the bloom is gone.
function fractures(random){
  const points=[],indices=[],uv=[];
  function split(x,z,angle,length,count,width,branch){
    const start=points.length/3;
    let dir=angle;
    for(let i=0;i<=count;i++){
      const k=i/count;
      const w=width*(1-.9*k)*(.79+.37*random());
      const nx=-Math.sin(dir)*w,nz=Math.cos(dir)*w;
      const j=start+2*i;
      points.push(x-nx,0,z-nz,x+nx,0,z+nz);
      uv.push(-1,k,1,k);
      if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
      dir=angle+(random()-.5)*1.26;
      const step=length/count*(.85+.57*random());
      x+=step*Math.cos(dir);
      z+=step*Math.sin(dir);
    }
    if(branch)return;
    for(let i=0;i<3;i++){
      const j=3*(start+2*(3+i*5+Math.floor(random()*3)));
      const side=(i===1?-1:1);
      split((points[j]+points[j+3])*.5,(points[j+2]+points[j+5])*.5,
        angle+side*(.55+random()*.65),1.25+random()*1.57,7,.143,true);
    }
  }
  for(let i=0;i<13;i++)split(0,0,(i+.4*random())*Math.PI*2/13,7.1+random()*1.68,21,.28,false);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}

// A fixed, terrain-fitted disc. Only the illuminated strip moves.
function wave(){
  const g=new T.RingGeometry(.001,46,56,40);
  g.rotateX(-Math.PI/2);
  // More terrain samples under the broken rim, fewer on the distant wave.
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const j=Math.floor(i/57),r=j<=12?.001+j*.145:1.741+(j-12)*1.58;
    const a=i%57*Math.PI/28;
    p.setXYZ(i,r*Math.cos(a),0,-r*Math.sin(a));
  }
  return g;
}
function trace(geometry,uniforms,ring){
  const mat=new T.ShaderMaterial({
    uniforms,...keepAlpha,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`#define VERT
    ${SKY}
    varying vec2 ground,strip;
    uniform float age;
    void main(){
      ground=position.xz;
      strip=uv;
      vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      ${ring?`
        float a=atan(ground.y,ground.x);
        float r=length(ground)+.09*sin(7.*a)+.064*cos(11.*a);
        p.y+=.117*max(0.,1.-abs(r-1.23)*4.)*smoothstep(.01,.17,age)*(1.-smoothstep(4.,6.,age));
      `:''}
      p.y+=dropY(p.xz-uCam.xz);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    varying vec2 ground,strip;
    uniform float age;
    void main(){
      float r=length(ground);
      float pixel=max(.002,fwidth(r));
      ${ring?`
        float a=atan(ground.y,ground.x);
        float chip=.09*sin(7.*a)+.064*cos(11.*a);
        float edge=r+chip+.048*sin(a*24.+r*2.);
        float crust=1.-smoothstep(1.31,1.45,edge);
        float progress=clamp(age/.79,0.,1.);
        float front=43.*progress*(1.58-.58*progress);
        float delta=front-r-chip*min(2.,front*.23);
        float aa=min(.44,pixel*.55);
        float brush=.12+.11*sin(a*14.+.6)+.05*sin(a*39.);
        float line=(1.-smoothstep(.01,.08+aa+max(0.,brush),abs(delta)))*.29/(.29+aa);
        float wake=step(.0,delta)*(1.-smoothstep(.0,1.05,delta))*.38;
        float pulse=(line+wake)*(1.-smoothstep(.39,.79,age));
        float alpha=crust*smoothstep(.0,.12,age)*(1.-smoothstep(4.,6.,age));
        if(alpha+pulse<.004)discard;
        float slab=floor(a*8.91);
        float h=fract(sin(slab*34.61)*131.76);
        vec3 earth=mix(vec3(.038,.013,.006),vec3(.16,.062,.023),smoothstep(.35,1.13,edge));
        if(edge>.88+.17*h)earth=mix(vec3(.078,.026,.006),vec3(.37,.154,.044),h);
        if(edge>1.15+.1*h)earth=mix(vec3(.11,.17,.018),vec3(.43,.32,.066),h);
        vec3 light=mix(vec3(1.26,.5,.08),vec3(3.,2.74,1.66),line);
        gl_FragColor=vec4(mix(earth,light,min(1.,pulse)),max(alpha,min(1.,pulse)));
      `:`
        float lag=r/36.;
        float since=age-lag;
        float span=abs(strip.x);
        float aa=min(.62,.53*fwidth(strip.x));
        if(since<0.)discard;
        float cut=1.-smoothstep(.073,.174+aa,span);
        float pulse=exp(-since*19.);
        float heat=(1.-smoothstep(.0,2.5,age))*(.64+.14*cos(12.*strip.y+age*4.));
        float shine=heat*(.66+1.7*pulse);
        float halo=exp(-3.9*span)*(1.-smoothstep(.62,1.,span));
        float alpha=max(cut*.93,halo*min(1.,shine))*(1.-smoothstep(6.5,9.,age));
        vec3 color=vec3(.018,.009,.004)+shine*
          (vec3(2.03,.67,.061)*halo+vec3(3.81,3.4,2.21)*cut);
        gl_FragColor=vec4(color,alpha);
      `}
    }`
  });
  return new T.Mesh(geometry,mat);
}

function clods(random,uniforms){
  const g=new T.InstancedBufferGeometry();
  // A wedge of soil and two asymmetric blades in each instance.
  g.setAttribute('position',new T.Float32BufferAttribute([
    -1,0,-.6, .8,-.1,-.53, .67,0,.76, -.51,.24,.31, .12,-1.,.12,
    -.64,0,.07, -.08,0,.21, -.97,2.13,.35,
    .01,0,.1, .49,0,-.27, .99,1.65,-.45
  ],3));
  g.setIndex([0,1,2,2,3,0,0,4,1,1,4,2,2,4,3,3,4,0,5,6,7,8,9,10]);
  const count=g.instanceCount=LITE?57:92;
  const flights=new Float32Array(count*4);
  for(let i=0;i<count;i++){
    const a=(i+random())*2*Math.PI/count,dist=.96+random()*4.8;
    flights.set([Math.cos(a)*dist,Math.sin(a)*dist,.43+random()*.65,.032+random()*.094],4*i);
  }
  g.setAttribute('flight',new T.InstancedBufferAttribute(flights,4));
  g.setAttribute('floorY',new T.InstancedBufferAttribute(new Float32Array(count*2),2));
  const material=patch(new T.MeshBasicMaterial({side:T.DoubleSide}),{
    key:'slam-turf',uniforms,soft:true,
    vhead:'uniform float age; attribute vec4 flight; attribute vec2 floorY; varying vec3 turf;',
    begin:`
      float u=clamp((age-flight.w*.4)/flight.z,0.,1.);
      float spin=flight.x+u*(7.+flight.y);
      float size=flight.w*smoothstep(.0,.034,u)*(1.-smoothstep(.85,1.,u));
      vec3 transformed=position*size;
      transformed.xy=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*transformed.xy;
      transformed.zy=mat2(cos(u*7.),sin(u*7.),-sin(u*7.),cos(u*7.))*transformed.zy;
      transformed.xz+=flight.xy*mix(.1,1.,u);
      transformed.y+=mix(floorY.x,floorY.y,u)+4.55*flight.z*flight.z*u*(1.-u);
      // Collapse the silhouette before a chunk approaches the lens.
      vec3 centre=vec3(flight.x*mix(.1,1.,u),transformed.y-position.y*size,flight.y*mix(.1,1.,u));
      float farEnough=smoothstep(1.58,3.6,length((modelViewMatrix*vec4(centre,1.)).xyz));
      transformed=mix(centre,transformed,farEnough);
      turf=mix(vec3(.105,.044,.014),vec3(.14,.43,.034),step(5.,float(gl_VertexID)));
      turf*=.67+.31*(position.y+.7);
      turf+=vec3(.61,.27,.043)*exp(-age*7.);
    `,
    fhead:'varying vec3 turf;',color:'diffuseColor.rgb=turf;'
  });
  return new T.Mesh(g,material);
}

export class Slam {
  constructor(scene){
    let seed=391;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    this.anchor=new T.Vector3();
    this.origin=new T.Vector3();
    this.age={value:9};
    const uniforms={...U,age:this.age};
    this.m=[trace(fractures(random),uniforms,false),trace(wave(),uniforms,true),clods(random,uniforms)];
    for(const m of this.m){
      m.visible=false;
      m.frustumCulled=false;
      scene.add(m);
    }
    this.m[0].renderOrder=5;
    this.m[1].renderOrder=4;
  }
  hit(p,height){
    this.anchor.copy(p);
    this.age.value=0;
    for(let i=0;i<2;i++){
      const a=this.m[i].geometry.attributes.position;
      for(let j=0;j<a.count;j++){
        a.setY(j,height(p.x+a.getX(j),p.z+a.getZ(j))-p.y+.037-i*.019);
      }
      a.needsUpdate=true;
      this.m[i].geometry.computeBoundingSphere();
    }
    const {flight,floorY}=this.m[2].geometry.attributes;
    for(let j=0;j<flight.count;j++){
      const x=flight.getX(j),z=flight.getY(j);
      floorY.setXY(j,height(p.x+x*.1,p.z+z*.1)-p.y+.05,height(p.x+x,p.z+z)-p.y+.05);
    }
    floorY.needsUpdate=true;
    for(const m of this.m)m.visible=true;
    this.step(0,this.origin);
  }
  step(dt,org){
    if(org)this.origin.copy(org);
    if(this.age.value>=9)return;
    const t=this.age.value+=dt;
    if(t>=9){this.hide();return;}
    this.m[1].visible=t<6;
    this.m[1].geometry.setDrawRange(0,56*6*(t<.8?40:12));
    this.m[2].visible=t<1.16;
    for(let i=0;i<this.m.length;i++)this.m[i].position.copy(this.anchor).sub(this.origin);
  }
  hide(){
    this.age.value=9;
    for(const m of this.m)m.visible=false;
  }
}
