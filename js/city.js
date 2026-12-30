// Glass cities. From far away a tower is one shiny shell; close up it has real floors, lights, desks and a ramp at the
// end of every floor, and the glass breaks where you go through it. Positions come from terrain.js, like everything else.
import * as T from '../vendor/three.module.min.js';
import { U, SKY, SPLIT, LITE, keepAlpha } from './shared.js';
import { wave, grown, citiesNear, FH, RH, RR, hash, height } from './terrain.js';
const HOLES = 8, MAXT = LITE ? 5200 : 8000;
export class City {
  constructor(near, far) {
    this.near = near; this.far = far; this.anchor = new T.Vector3(1e9, 0, 0); this.holes = Array.from({ length: HOLES }, () => new T.Vector4(0, 0, 0, 0)); this.hw = Array.from({ length: HOLES }, () => ({ p: new T.Vector3(), t: -9, r: 0, ax: 0 })); this.hi = 0; this.spin = new Set();
    const holes = this.holes; this.u = { ...U, uCO: { value: new T.Vector3() }, uHole: { value: this.holes }, uHoleN: { get value() { return holes.some(h => h.w > 0) ? 1 : 0; } }, uHax: { value: Array.from({ length: HOLES }, () => new T.Vector2()) } }; this.bounds = new Float32Array(Math.ceil(MAXT/32)*4); this.shell(); this.inside();
  }
  shell() {
    this.aP = new T.InstancedBufferAttribute(new Float32Array(MAXT * 4), 4);
    this.aS = new T.InstancedBufferAttribute(new Float32Array(MAXT * 4), 4);
    // Both near passes share instance data. At several kilometres, the rounded
    // bevel is subpixel. Collapse it smoothly before the far scene takes over.
    const shellGeometry = segments => {
      const points = [], radius = segments ? .085 : 0;
      for (const [sx, sz, a0] of [[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]]) {
        for (let i = 0; i <= segments; i++) {
          const a = (a0 + i / (segments || 1) * 90) * Math.PI / 180;
          const nx = Math.cos(a), nz = Math.sin(a);
          points.push([sx*(.5-radius)+nx*radius, sz*(.5-radius)+nz*radius, nx, nz]);
        }
      }
      const P = [], N = [], I = [], count = points.length;
      for (let i = 0; i < count; i++) {
        const a = points[i], b = points[(i+1)%count], o = P.length/3;
        P.push(a[0],0,a[1], b[0],0,b[1], b[0],1,b[1], a[0],1,a[1]);
        if (segments) N.push(a[2],0,a[3], b[2],0,b[3], b[2],0,b[3], a[2],0,a[3]);
        else for (let k=0; k<4; k++) N.push(b[1]-a[1],0,a[0]-b[0]);
        I.push(o,o+2,o+1, o,o+3,o+2);
      }
      const o = P.length/3;
      P.push(0,1,0); N.push(0,1,0);
      for (const a of points) { P.push(a[0],1,a[1]); N.push(0,1,0); }
      for (let i=0; i<count; i++) I.push(o,o+1+(i+1)%count,o+1+i);
      const g = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      g.setIndex(I);
      g.setAttribute('aP', this.aP); g.setAttribute('aS', this.aS);
      g.instanceCount = 0;
      return g;
    };
    const close = shellGeometry(LITE ? 2 : 4), g = this.g = shellGeometry(0);
    const V = `#define VERT\n${SKY} invariant gl_Position;
#ifdef NEAR_SHELL
      uniform vec4 uHole[${HOLES}]; uniform float uHoleN;
#endif
      attribute vec4 aP,aS; uniform vec3 uCO; varying vec3 vL,vN,vR,vT,vS; flat varying float vKK; void main(){ vS=aS.xyz; vKK=aS.w; vN=normal; vec3 w=position*aS.xyz; float gk=aP.w>1.5?(uWave>1e6?0.:1.-smoothstep(0.,.8,growK((uCO+aP.xyz).xz-uCam.xz+uCW))):aP.w>.5?1.:spring((uCO+aP.xyz).xz-uCam.xz+uCW); w.y*=gk;
      #ifdef NEAR_SHELL
        vec3 centre=uCO+aP.xyz-uCam;
        centre.y+=.5*aS.y+dropY(centre.xz);
        w.xz=mix(w.xz,.5*sign(position.xz)*aS.xz,smoothstep(2500.,4150.,length(centre)));
      #endif
       vL=w; vT=uCO+aP.xyz+w; vec3 q=vT; q.y+=uLev.y*w.z+dropY(q.xz-uCam.xz); vR=q-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); if(gk<.002) gl_Position=vec4(3.,3.,3.,1.);
      #if defined(NEAR_SHELL) && !defined(ALL)
        /* looking for holes in every dot is dear: only the few houses that have one right now are drawn that way, all the others without */
        bool hit=false; if(uHoleN>.5) for(int i=0;i<${HOLES};i++){ vec4 H=uHole[i]; vec2 d=abs(H.xz-(uCO+aP.xyz).xz)-.5*aS.xz; if(H.w>0.&&max(d.x,d.y)<H.w*2.6+8.) hit=true; }
        #ifdef HOLED
        if(!hit) gl_Position=vec4(3.,3.,3.,1.);
        #else
        if(hit) gl_Position=vec4(3.,3.,3.,1.);
        #endif
      #endif
      }`;
    const F = `${SKY} uniform vec3 uGl1,uGl2; uniform vec4 uHole[${HOLES}]; uniform float uHoleN; uniform vec2 uHax[${HOLES}]; varying vec3 vL,vN,vR,vT,vS; flat varying float vKK; float h1(float x){ x=fract(x*.1031+.137); x*=x+33.33; x*=x+x; return fract(x); }
      uniform vec3 uLeaf,uW1,uW2,uW3;
      void main(){ float vK=fract(vKK),ds=step(1.,vKK); vec3 W1=mix(uW1,vec3(.92,.80,.60),ds),W2=mix(uW2,vec3(.66,.40,.17),ds),W3=mix(uW3,vec3(1.,.66,.16),ds),G1=mix(uGl1,vec3(.03,.27,.40),ds),G2=mix(uGl2,vec3(.30,.58,.66),ds); float D=length(vR); ${'KEEP'} vec3 n=normalize(vN),vd=vR/D; float yr=vS.y-vL.y; bool side=n.y<.5; float a=abs(n.x)>.7?vL.z:vL.x; float fl=yr/${FH}.; float fy=fract(fl),fi=floor(fl); float style=fract(vK*7.3); float mw=style<.34?6.:style<.67?9.5:14.; float fx=fract(a/mw+.5);
        float nr=1.-smoothstep(500.,2600.,D),lw=mix(.18,.045,nr); float frame=max(step(1.-.070,fy)+step(fy,.03),step(fx,lw*8./mw)*step(.2,1.)); frame=clamp(frame,0.,1.); if(!side) frame=1.;
        ${'HOLE'}
        // Facade coordinates in metres. The floor joint stays at the breakable slab.
        float width=abs(n.x)>.7?vS.z:vS.x;
        float u=a/width, edge=abs(u), y=clamp(vL.y/vS.y,0.,1.);
        float scheme=floor(fract(vK*7.77+.13)*4.);
        float pitch=scheme<1.?9.:scheme<2.?13.:scheme<3.?18.:7.;
        float bay=a/pitch+.5, col=floor(bay);
        vec2 cell=abs(fract(vec2(bay,fl))-.5);
        vec2 aa=clamp(fwidth(vec2(bay,fl))*.55,.002,.24);
        vec2 joints=smoothstep(vec2(.46,.425)-aa,vec2(.49,.495)+aa,cell);
        float detail=1.-smoothstep(1100.,3600.,D);
        float key=h1(col*2.7+fi*19.7+vK*71.);
        float group=h1(floor(col*.5)*4.5+floor(fi*.5)*13.+vK*82.);
        vec3 refl=reflect(vd,n);
        float horizon=smoothstep(-.20,.28,refl.y+.10*y);
        vec3 sky=skyBase(normalize(refl+vec3(0.,.095,0.)));
        float sweep=fract(u*.78+y*1.35+refl.x*.48+vK*2.);
        float sheen=smoothstep(.42,.47,sweep)*(1.-smoothstep(.61,.66,sweep))
                   +.65*smoothstep(.69,.71,sweep)*(1.-smoothstep(.73,.75,sweep));
        float sun=clamp(dot(n,uSun)*.65+.45,0.,1.);
        vec3 pale=mix(vec3(.72,.86,.95),W1,.35), bronze=mix(pale,W3,.77);
        vec3 metal=mix(pale,bronze,max(ds,step(2.5,scheme)))*(.13+uAmb*.36+sun*uSunC*.34);
        vec3 dark=mix(G1*.12,vec3(.009,.022,.052),.70);
        vec3 c=mix(dark,mix(G1,G2,y),.16+.30*y+.20*sun);
        c*=.68+.25*group+.20*key*detail;
        c+=sky*(.045+.32*horizon+.22*sheen)*(.45+.55*y);
        float sunG=exp2(131.*(dot(refl,uSun)-1.)); c+=uSunC*.92*sunG;
        // Fins, porcelain ribbons, diagonal trusses, or paired fluted piers.
        float trim=0., recess=0.;
        if(scheme<1.){
          trim=smoothstep(.365,.402,edge)*(1.-smoothstep(.435,.46,edge));
          recess=step(.78,fract(fl*.2));
        }else if(scheme<2.){
          float ribbon=fract(fl*.25+u*.32);
          trim=smoothstep(.75,.79,ribbon)*(1.-smoothstep(.93,.96,ribbon));
          recess=step(.66,ribbon);
        }else if(scheme<3.){
          float truss=abs(abs(fract(fl/9.+.5)-.5)-edge);
          trim=1.-smoothstep(.012,.031,truss); recess=1.-smoothstep(.03,.058,truss);
        }else{
          float flute=abs(fract(u*4.+.5)-.5);
          trim=smoothstep(.32,.42,flute); recess=smoothstep(.21,.36,flute);
        }
        float floorBar=joints.y*detail, mullion=joints.x*detail;
        float frameLine=max(floorBar,mullion*.70);
        c*=1.-.51*recess;
        vec3 warm=mix(vec3(1.05,.34,.05),vec3(1.1,.62,.20),key);
        float room=h1(col*2.7+floor(fl*2.)*19.7+vK*71.);
        float shade=1.-smoothstep(.29,.43,abs(fract(fl*2.)-.5));
        float office=smoothstep(.53,.65,group*.27+room*.73)*(1.-frameLine)*shade;
        c=mix(c,c*.21+uMid*.12+warm*office*(.27+.68*group)*detail,uNight);
        c=mix(c,dark*(.50+sun),frameLine*.83);
        c=mix(c,metal,trim*.90);
        float crown=1.-smoothstep(10.,12.,yr);
        float rail=1.-smoothstep(1.1,2.9,abs(yr-4.));
        float spine=smoothstep(.405,.427,edge)*(1.-smoothstep(.454,.475,edge));
        c=mix(c,dark,crown*.83);
        c+=mix(metal,mix(uA,vec3(1.,.65,.21),ds),uNight)*(rail+spine*.75)*(.74+1.18*uNight);
        if(!side){
          vec2 pad=abs(vL.xz/vS.xz);
          c=mix(dark,metal*.38,step(.03,fract((a+vL.z)*.10)));
          c+=mix(vec3(.84,.93,1.),uA,uNight)*(1.-smoothstep(.005,.015,abs(max(pad.x,pad.y)-.46)));
          c+=uB*(1.-smoothstep(.8,1.6,abs(length(vL.xz)-15.)));
        }
        // the glass clears as you come closer: first you make out the rooms, then you look straight in at the real floors
        ${'ROOMS'} ${'CRACK'} ${'OUT'} }`;
    const ROOMS = `
        float facing=clamp(-dot(vd,n),0.,1.), clear=0.; bool pane=side&&gl_FrontFacing&&(1.-frameLine)*(1.-trim)*(1.-crown)>.5&&max(abs(n.x),abs(n.z))>.995;
        if(pane){ float far1=1.-smoothstep(${LITE ?'200.,620.':'260.,980.'},D);
          clear=(1.-smoothstep(62.,150.,D))*(1.-smoothstep(2.3,3.2,abs(vT.y-uCam.y)/${FH}.));
          if(far1>.01){ float rw=13., along=abs(n.x)>.7?vd.z:vd.x, inn=max(facing,.02), pa=mod(a,rw), py=(1.-fy)*${FH}., id=floor(a/rw)*3.1+fi*17.7+vK*71., h=h1(id), hb=h1(id+5.);
            float tb=15./inn, ts=((along>0.?rw:0.)-pa)/(abs(along)<1e-4?1e-4:along), tv=((vd.y>0.?${FH}.:0.)-py)/(abs(vd.y)<1e-4?1e-4:vd.y), tt=min(tb,min(ts,tv)); vec3 hit=vec3(pa+along*tt,py+vd.y*tt,inn*tt);
            vec3 wall=mix(vec3(.62,.66,.72),mix(W1,G2,.4),.35+.3*hb), rm=wall*.52;
            if(tt==tv){ if(vd.y>0.){ vec2 lp=abs(fract(vec2(hit.x/4.3,hit.z/3.6))-.5); rm=wall*.55+vec3(1.5,1.42,1.25)*step(lp.x,.36)*step(lp.y,.13)*(.55+.6*hb); } else rm=mix(G1*.8+.05,wall*.30,step(.5,fract((floor(hit.x/2.)+floor(hit.z/2.))*.5))); }
            else if(tt==tb){ rm=wall*.62; float dr=step(abs(hit.x-3.2-6.*h),.9)*step(hit.y,${FH}.*.58); rm=mix(rm,wall*.28,dr); float pic=step(abs(hit.x-9.6+4.*hb),1.3)*step(abs(hit.y-${FH}.*.52),.75); rm=mix(rm,h<.4?W3*.8:h<.7?uA*.6:uB*.55,pic); }
            ${LITE ? '' : `for(int k=0;k<2;k++){ float zf=k==0?3.6:8.2, tf=zf/inn; if(tf<tt){ vec2 f=vec2(pa+along*tf,py+vd.y*tf); float ds1=h1(id+float(k)*9.), cx=2.4+ds1*3.+(f.x>rw*.5?6.:0.); if(abs(f.x-cx)<1.6&&f.y<1.25&&f.y>0.){ rm=mix(vec3(.95,.62,.22),W2,.3)*.42; break; } if(abs(f.x-cx)<.75&&f.y>=1.25&&f.y<2.35){ rm=mix(uA,vec3(.8,.95,1.),.5)*.95; break; } if(ds1>.62&&abs(f.x-rw*.5)<.85&&f.y<3.1&&f.y>0.){ rm=vec3(.06,.36,.09); break; } } }`}
            float lit=mix(step(.10,h),step(.42,h),uNight), sunIn=clamp(-dot(n,uSun)*-1.,0.,1.); rm*=(uAmb*.62+uSunC*(.10+.16*sunIn)+vec3(.20,.18,.15)*lit*(1.+1.5*uNight))*(1.1-.022*hit.z); if(h>.90) rm=mix(rm,wall*.40,step(.5,fract(py*3.1)));   /* some rooms have their blinds down */
            c=mix(c,rm+sky*(.05+.25*pow(1.-facing,3.))+uSunC*.6*sunG,far1*(.20+.72*smoothstep(.12,.62,facing))); } }
        float see=pane?clear*(.55+.45*smoothstep(.05,.5,facing)):0.;`;
    const HOLE = `float cr=0.;
#ifdef HOLED
        for(int i=0;i<${HOLES};i++){ vec4 H=uHole[i]; if(H.w<=0.) continue; vec3 q=vT-H.xyz; float d=length(q); if(d>H.w*2.6) continue; float an=atan(q.y,abs(n.x)>.7?q.z:q.x); float sg=floor(an*3.2),j=mix(h1(sg+float(i)),h1(sg+1.+float(i)),fract(an*3.2)); float R=H.w*(.66+.5*j); if(d<R) discard; float ray=abs(fract(an*4.77+j)-.5); cr=max(cr,(1.-smoothstep(R,R*1.9,d))*(step(ray,.05)+step(d,R*1.10))); }
#endif
        if(!gl_FrontFacing&&side&&frame<.5) discard;`;
    // Which wall is in front? A wall with holes and clear panes cannot tell the graphics chip that it hides what stands behind it, so every wall of the
    // city was worked out in full, seen or not: on an iPhone more than half the time of the whole picture. So a first pass, almost free, only leaves
    // how far away the nearest wall is and makes all the holes; the walls themselves are then worked out once for every dot, and only the ones you see
    const FRONT = `${SKY} uniform vec4 uHole[${HOLES}]; uniform float uHoleN; varying vec3 vL,vN,vR,vT,vS; flat varying float vKK; float h1(float x){ x=fract(x*.1031+.137); x*=x+33.33; x*=x+x; return fract(x); }
      void main(){ float D=length(vR); if(D>=${SPLIT}.) discard; float vK=fract(vKK); vec3 n=normalize(vN); float yr=vS.y-vL.y; bool side=n.y<.5; float a=abs(n.x)>.7?vL.z:vL.x; float fl=yr/${FH}.; float fy=fract(fl); float style=fract(vK*7.3); float mw=style<.34?6.:style<.67?9.5:14.; float fx=fract(a/mw+.5);
        float nr=1.-smoothstep(500.,2600.,D),lw=mix(.18,.045,nr); float frame=max(step(1.-.070,fy)+step(fy,.03),step(fx,lw*8./mw)); frame=clamp(frame,0.,1.); if(!side) frame=1.;
        ${HOLE}
        float width=abs(n.x)>.7?vS.z:vS.x, u=a/width, edge=abs(u), scheme=floor(fract(vK*7.77+.13)*4.), pitch=scheme<1.?9.:scheme<2.?13.:scheme<3.?18.:7., bay=a/pitch+.5; vec2 aa=clamp(fwidth(vec2(bay,fl))*.55,.002,.24);
        if(D<150.&&side&&gl_FrontFacing&&abs(vT.y-uCam.y)<3.2*${FH}.&&max(abs(n.x),abs(n.z))>.995){
          vec2 cell=abs(fract(vec2(bay,fl))-.5), joints=smoothstep(vec2(.46,.425)-aa,vec2(.49,.495)+aa,cell); float trim=0.;
          if(scheme<1.) trim=smoothstep(.365,.402,edge)*(1.-smoothstep(.435,.46,edge)); else if(scheme<2.){ float ribbon=fract(fl*.25+u*.32); trim=smoothstep(.75,.79,ribbon)*(1.-smoothstep(.93,.96,ribbon)); } else if(scheme<3.) trim=1.-smoothstep(.012,.031,abs(abs(fract(fl/9.+.5)-.5)-edge)); else trim=smoothstep(.32,.42,abs(fract(u*4.+.5)-.5));
          float crown=1.-smoothstep(10.,12.,yr);
          if((1.-max(joints.y,joints.x*.70))*(1.-trim)*(1.-crown)>.5&&(1.-smoothstep(62.,150.,D))*(1.-smoothstep(2.3,3.2,abs(vT.y-uCam.y)/${FH}.))*(.55+.45*smoothstep(.05,.5,clamp(-dot(vR/D,n),0.,1.)))>.002) discard; }
        gl_FragColor=vec4(0.); }`;
    // glass: the same near shell once more, only the panes you can already see through, laid over what is behind them
    const mk = (near, glass, holed) => new T.ShaderMaterial({ uniforms: this.u, side: near && !glass ? T.DoubleSide : T.FrontSide, ...(glass ? { ...keepAlpha, depthWrite: false } : near ? { depthFunc: T.EqualDepth, depthWrite: false } : {}), defines: near ? { NEAR_SHELL: 1, ...(glass ? { HOLED: 1, ALL: 1 } : holed ? { HOLED: 1 } : {}) } : {}, vertexShader: V, fragmentShader: F.replace('ROOMS', near ? ROOMS : '').replace('OUT', glass ? 'if(see<=.002) discard; gl_FragColor=vec4(hazed(c,vR,uHaze),1.-.86*see);' : near ? 'gl_FragColor=vec4(hazed(c,vR,uHaze),.5);' : 'gl_FragColor=vec4(hazed(c,vR,uHaze),.5);') .replace('KEEP', near && !glass ? '' : glass ? `if(D>=150. || abs(vT.y-uCam.y)>=3.2*${FH}.) discard;` : `if(D<${SPLIT}.) discard;`).replace('HOLE', !near ? '' : glass ? HOLE : HOLE.replaceAll('discard', '{ }')).replace('CRACK', near ? 'if(!gl_FrontFacing) c*=.55; c=mix(c,vec3(1.)*(.9+uNight),clamp(cr,0.,1.));' : '') });
    this.nearM = new T.Mesh(close, mk(true)); this.farM = new T.Mesh(g, mk(false)); this.glassM = new T.Mesh(close, mk(true, true)); this.glassM.renderOrder = 5; for (const [s, m] of [[this.near, this.nearM], [this.near, this.glassM], [this.far, this.farM]]) { m.frustumCulled = false; s.add(m); }
const first = holed => { const m = new T.Mesh(close, new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, colorWrite: false, defines: { NEAR_SHELL: 1, ...(holed ? { HOLED: 1 } : {}) }, vertexShader: V, fragmentShader: FRONT })); m.frustumCulled = false; m.renderOrder = -.5; return m; };          // before everything else: then the graphics chip knows early what it can leave out
    this.frontM = first(false); this.nearH = new T.Mesh(close, mk(true, false, true)); this.frontH = first(true); this.nearH.frustumCulled = false; this.nearM.renderOrder = this.nearH.renderOrder = .5; this.nearM.add(this.frontM, this.nearH); this.nearH.add(this.frontH); this.nearH.visible = false;
    // The transparent pass is exactly zero beyond 150 m. Trim whole batches
    // by their horizontal extent, also for the second camera at a portal.
    // Compact the distant batch only when a block enters or leaves the view.
    // Run before Three uploads attributes, including when portals change the camera.
    this.farP=new T.InstancedBufferAttribute(new Float32Array(MAXT*4),4).setUsage(T.DynamicDrawUsage);
    this.farS=new T.InstancedBufferAttribute(new Float32Array(MAXT*4),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('aP',this.farP); g.setAttribute('aS',this.farS);
    this.mask=new Uint8Array(this.bounds.length/4);
    this.clip=new T.Matrix4(); this.frustum=new T.Frustum();
    const previous=this.far.onBeforeRender, city=this;
    this.far.onBeforeRender=function(renderer,scene,camera,target){
      previous.call(this,renderer,scene,camera,target);
      if(city.farM.visible) city.selectFar(camera);
    };
    this.glassM.onBeforeRender = () => this.trim(this.glassM.geometry,150);
    for (const m of [this.nearM, this.frontM, this.nearH, this.frontH]) m.onBeforeRender = () => this.trim(close,SPLIT);
  }
  selectFar(cam) {
    const n=this.total;
    if(!n) return;
    const a=this.bounds, o=this.u.uCO.value, mask=this.mask;
    const planes=this.frustum.setFromProjectionMatrix(this.clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)).planes;
    // A block is an infinite vertical column. Intersect the allowed y intervals
    // of all six planes, so curvature, growth and earthquakes cannot clip a roof.
    let changed=false;
    for(let i=0;i<n;i+=32){
      const b=i>>>5, k=b*4;
      let lo=-Infinity, hi=Infinity;
      for(let j=0;j<6;j++){
        const plane=planes[j], v=plane.normal;
        const d=plane.constant+2+v.x*(o.x+a[k+(v.x<0?0:1)])+v.z*(o.z+a[k+(v.z<0?2:3)]);
        if(v.y>0) lo=Math.max(lo,-d/v.y);
        else if(v.y<0) hi=Math.min(hi,-d/v.y);
        else if(d<0){ lo=1; hi=0; }
        if(lo>hi) break;
      }
      const keep=lo<=hi?1:0;
      if(mask[b]!==keep){ mask[b]=keep; changed=true; }
    }
    if(!changed) return;
    let out=0;
    const p=this.farP.array, s=this.farS.array, srcP=this.aP.array, srcS=this.aS.array;
    for(let i=0;i<n;i+=32) if(mask[i>>>5]){
      const end=Math.min(n,i+32)*4;
      for(let j=i*4;j<end;j++,out++){ p[out]=srcP[j]; s[out]=srcS[j]; }
    }
    this.g.instanceCount=out/4;
    if(out){
      this.farP.clearUpdateRanges(); this.farS.clearUpdateRanges();
      this.farP.addUpdateRange(0,out); this.farS.addUpdateRange(0,out);
      this.farP.needsUpdate=this.farS.needsUpdate=true;
    }
  }
  trim(g,range) {
    const a=this.bounds, o=this.u.uCO.value, x=U.uCam.value.x-o.x, z=U.uCam.value.z-o.z;
    let n=this.nearCount || 0;
    while(n){
      const block=(n-1)>>>5, k=block*4;
      const dx=Math.max(0,a[k]-x,x-a[k+1]), dz=Math.max(0,a[k+2]-z,z-a[k+3]);
      if(dx*dx+dz*dz<=(range+1)*(range+1)) break;
      n=block*32;
    }
    g.instanceCount=n;
  }
  // floors: a slab whose last quarter sweeps up into the ramp; lights underneath, running arrows on top
  inside() {
    const S = 10, P = [], N = [], I = [], K = [], prof = [[-.5, 0]]; for (let i = 0; i <= S; i++) prof.push([.25 + .25 * i / S, (i / S) ** 2]); const quad = (a, b, c, d, n, k) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { N.push(...n); K.push(k); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (let i = 0; i < prof.length - 1; i++) { const [w0, h0] = prof[i], [w1, h1] = prof[i + 1], s = (h1 - h0) / (w1 - w0) * .07, l = Math.hypot(1, s); quad([-.5, h0, -w0], [.5, h0, -w0], [.5, h1, -w1], [-.5, h1, -w1], [0, 1 / l, s / l], 0); quad([-.5, h0 - .09, -w0], [-.5, h1 - .09, -w1], [.5, h1 - .09, -w1], [.5, h0 - .09, -w0], [0, -1, 0], 1); for (const x of [-.5, .5]) quad([x, h0 - .09, -w0], [x, h0, -w0], [x, h1, -w1], [x, h1 - .09, -w1], [Math.sign(x), 0, 0], 2); }
    quad([-.5, 1, -.5], [.5, 1, -.5], [.5, .91, -.5], [-.5, .91, -.5], [0, 0, -1], 2); quad([-.5, 0, .5], [-.5, -.09, .5], [.5, -.09, .5], [.5, 0, .5], [0, 0, 1], 2);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1)); g.setIndex(I); this.sP = new T.InstancedBufferAttribute(new Float32Array(400 * 4), 4).setUsage(T.DynamicDrawUsage); this.sS = new T.InstancedBufferAttribute(new Float32Array(400 * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('aP', this.sP); g.setAttribute('aS', this.sS); g.instanceCount = 0; this.sg = g;
    const VV = b => `#define VERT\n${SKY} attribute vec4 aP,aS; uniform vec3 uCO; varying vec3 vL,vN,vR,vS; varying float vK; ${b}`, end = 'vec3 q=uCO+aP.xyz+w; q.y+=uLev.y*w.z+dropY(q.xz-uCam.xz); vR=q-uCam; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }';
    const m = new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, vertexShader: VV(`attribute float aK; varying float vQ; void main(){ vS=aS.xyz; vK=aS.w; vQ=aK; vN=normal; vec3 w=position*aS.xyz; vL=w; ${end}`), fragmentShader: `${SKY} uniform vec3 uGl2; varying vec3 vL,vN,vR,vS; varying float vK,vQ; void main(){ float roof=step(.95,vK); vec3 c; vec3 amb=uAmb*.75+uSunC*.16+vec3(.16)*(1.-roof); float x=vL.x,w=-vL.z/vS.z;
        if(vQ<.5){ vec2 t=vL.xz/4.; vec2 f=abs(fract(t)-.5); vec3 cp=(uGl2*.55+.05); c=mix(cp,cp*.74,step(.5,fract((floor(t.x)+floor(t.y))*.5))); c=mix(c,cp*1.5+.10,step(.478,max(f.x,f.y))); float av=abs(x)/9.,ch=fract((vL.z+av*9.)/14.+uT*1.7); if(abs(x)<9.) c=mix(mix(uA,vec3(1.),step(.5,ch)),uB,step(.86,av)); if(w>.25&&abs(x)<vS.x*.42){ ch=fract((vL.z+abs(x)*.5)/9.+uT*2.2); c=mix(uC,uB,step(.5,ch)); } c*=amb*.92+uSunC*toonN(uSun.y)*(.10+.6*roof)+.06; c+=c*uNight*.8; }
        else if(vQ<1.5){ vec2 t=fract(vL.xz/vec2(9.,7.))-.5; float p=step(abs(t.x),.36)*step(abs(t.y),.12); c=mix(mix(vec3(.40,.47,.58),uGl2*.6+.08,.45)*amb,vec3(1.4,1.5,1.6),p); c=mix(c,uA*2.,p*step(.8,fract(floor(vL.z/7.)*.37+vK))); }
        else c=vec3(.92)*amb*1.3+uA*uNight; gl_FragColor=vec4(hazed(c,vR,uHaze),.5); }` });
    this.slabs = new T.Mesh(g, m); this.slabs.frustumCulled = false; this.near.add(this.slabs);
    // columns, desks, screens, plants
    const bx = new T.BoxGeometry(1, 1, 1); bx.translate(0, .5, 0); const pg = new T.InstancedBufferGeometry(); pg.index = bx.index; for (const k of ['position', 'normal']) pg.setAttribute(k, bx.attributes[k]); this.pP = new T.InstancedBufferAttribute(new Float32Array(3000 * 4), 4).setUsage(T.DynamicDrawUsage); this.pS = new T.InstancedBufferAttribute(new Float32Array(3000 * 4), 4).setUsage(T.DynamicDrawUsage); pg.setAttribute('aP', this.pP); pg.setAttribute('aS', this.pS); pg.instanceCount = 0; this.pg = pg;
    this.props = new T.Mesh(pg, new T.ShaderMaterial({ uniforms: this.u, vertexShader: VV(`void main(){ vS=aS.xyz; vK=aS.w; vN=normal; vec3 w=position*aS.xyz; vL=position; ${end}`), fragmentShader: `${SKY} uniform vec3 uGl2; varying vec3 vL,vN,vR,vS; varying float vK; void main(){ vec3 c=vK<.5?mix(vec3(.84,.88,.93),uGl2*.7+.2,.35):vK<1.5?vec3(.95,.62,.22):vK<2.5?mix(uA,vec3(.75,.95,1.),smoothstep(.3,.8,vL.y+vL.x*.4)):vec3(.10,.62,.12); float l=.62+.30*vN.y+.16*vN.z+.10*vN.x; c*=l*(uAmb*.8+uSunC*.22+.28); if(vK>1.5&&vK<2.5) c+=uA*.5; if(vK<.5) c=mix(c,uB*(1.+uNight),step(abs(vL.y-.2),.02)); gl_FragColor=vec4(hazed(c,vR,uHaze),.5); }` })); this.props.frustumCulled = false; this.near.add(this.props); this.items = [];
  }
  build(x, z) {                         // every tower within 25 km
    this.anchor.set(Math.round(x / 64) * 64, 0, Math.round(z / 64) * 64); this.anchor.y = Math.round(.19 * z / 64) * 64; const A = this.anchor; let n = 0; const cs = citiesNear(x, z, 26000).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    let nearCount = 0;
    for (const c of cs) for (const t of [...c.T, ...c.X]) {
      if (!t || n >= MAXT) continue;
      // 2400 m of camera travel plus half the bounding diagonal.
      const radius = SPLIT + 2400 + .5 * Math.hypot(t.W, t.D);
      if ((t.x-A.x)**2 + (t.z-A.z)**2 <= radius*radius) nearCount = n+1;
      this.aP.setXYZW(n, t.x - A.x, t.base - A.y, t.z - A.z, c.dream ? 2 : wave.keep?.has(c) ? 1 : 0); this.aS.setXYZW(n++, t.W, t.roof - t.base, t.D, t.k); }
    const bounds=this.bounds, p=this.aP.array, size=this.aS.array;
    for(let i=0;i<n;i++){
      const k=(i>>>5)*4, j=i*4;
      if(!(i&31)){ bounds[k]=bounds[k+2]=Infinity; bounds[k+1]=bounds[k+3]=-Infinity; }
      bounds[k]=Math.min(bounds[k],p[j]-.5*size[j]); bounds[k+1]=Math.max(bounds[k+1],p[j]+.5*size[j]);
      bounds[k+2]=Math.min(bounds[k+2],p[j+2]-.5*size[j+2]); bounds[k+3]=Math.max(bounds[k+3],p[j+2]+.5*size[j+2]);
    }
    this.nearCount=this.nearM.geometry.instanceCount=nearCount;
    this.total=n; this.mask.fill(2); this.g.instanceCount=0; this.aP.needsUpdate = this.aS.needsUpdate = true; this.fk = null;
  }
  floors(b) {                           // floors and furniture near the rider
    const A = this.anchor, y = b.p.y, k0 = Math.round(y / FH), key = Math.round(b.p.x / 30) + '_' + Math.round(b.p.z / 40) + '_' + k0; if (key === this.fk) return; this.fk = key; let n = 0, m = 0; this.items = []; const add = (x, y, z, w, h, d, k) => { if (m >= 3000) return; this.pP.setXYZW(m, x - A.x, y - A.y, z - A.z, 0); this.pS.setXYZW(m, w, h, d, k); if (k) this.items.push({ i: m, x, y, z, r: Math.max(w, d) * .5 }); m++; };
    for (const c of citiesNear(b.p.x, b.p.z, 2600)) for (const t of [...c.T, ...c.X]) { if (!t || wave.r < 1e6 && (c.dream ? grown(t.x, t.z) > .02 : !wave.keep?.has(c) && grown(t.x, t.z) < .98)) continue; const d = Math.hypot(Math.max(0, Math.abs(t.x - b.p.x) - t.W / 2), Math.max(0, Math.abs(t.z - b.p.z) - t.D / 2)); if (d > 900 || n > 390) continue; this.sP.setXYZW(n, t.x - A.x, t.roof - A.y + .06, t.z - A.z, 0); this.sS.setXYZW(n++, t.W * .96, RR, t.D, 1); if (d > 330) continue; const near = Math.round((t.roof - y) / FH), R = d < 160 ? 4 : 2;
      for (let k = Math.max(1, near - R); k <= near + R; k++) { const fy = t.roof - k * FH; if (fy < t.base - 4 || n > 390) continue; this.sP.setXYZW(n, t.x - A.x, fy - A.y, t.z - A.z, 0); this.sS.setXYZW(n++, t.W * .985, RH, t.D * .99, hash(k, t.q * 7 + t.r, 97) * .9); if (d > 200 || t.W < 60 || Math.abs(k - near) > 1) continue;
        for (const s of [-1, 1]) for (let j = 0; j < 6; j++) add(t.x + s * (t.W / 2 - 7), fy, t.z + t.D / 2 - 10 - j * (t.D - 34) / 6, 1.8, FH - .9, 1.8, 0); for (const s of [-1, 1]) for (let j = 0; j < 9; j++) for (let q = 0; q < 2; q++) { const h = hash(j * 4 + q + (s > 0 ? 2 : 0), k * 31 + t.q * 5 + t.r * 77, 98); if (h < .3) continue; const X = t.x + s * (13.5 + q * 6.5 + h), Z = t.z + t.D / 2 - 12 - j * (t.D * .70 - 14) / 9; if (h > .86) { add(X, fy, Z, .8, 3.4, .8, 3); continue; } add(X, fy, Z, 3.4, 1.15, 1.7, 1); add(X, fy + 1.15, Z - .3, 1.7, 1.05, .14, 2); } } }
    this.slabs.visible=n>0; this.props.visible=m>0; this.sg.instanceCount = n; this.pg.instanceCount = m; this.sP.needsUpdate = this.sS.needsUpdate = this.pP.needsUpdate = this.pS.needsUpdate = true;
  }
  // break the glass at a point; axis says which way the wall faces
  hole(p, r) { const h = this.hw[this.hi++ % HOLES]; h.p.copy(p); h.t = U.uT.value; h.r = r; }
  hits(p, r) { const o = []; for (const q of this.items) if (!q.off && Math.abs(q.y - p.y) < 3 && Math.hypot(q.x - p.x, q.z - p.z) < r + q.r) { q.off = true; o.push(q); this.pS.setXYZW(q.i, 0, 0, 0, 0); } if (o.length) this.pS.needsUpdate = true; return o; }
  update(b, org, wx, wz) {
    if ((wx-this.anchor.x)**2+(wz-this.anchor.z)**2 > 2400*2400) this.build(wx, wz); const A = this.anchor; this.u.uCO.value.set(A.x - org.x, A.y - org.y, A.z - org.z); this.floors(b); const t = U.uT.value; this.hw.forEach((h, i) => { const a = t - h.t, k = h.r && a < 14 ? Math.min(1, a / .07 + .25) : 0; this.holes[i].set(h.p.x - org.x, h.p.y - org.y, h.p.z - org.z, h.r * k); }); this.nearH.visible = this.holes.some(h => h.w > 0);
  }
}
