// Paints the map of the land for the current universe: fields, woods, roads and towns, from the same data the trees,
// houses and physics use. One tile, 8192 m across, repeated. Night lights go in the second picture.
import * as T from '../vendor/three.module.min.js';
import { map, CN, TILE, HOUSE, hash } from './terrain.js';
import { U, LITE, PRO } from './shared.js';
export class Bake {
  constructor(R, size = PRO ? 3072 : LITE ? 2048 : 4096) {
    this.R = R; const rt = c => { const t = new T.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, colorSpace: c, anisotropy: PRO ? 8 : LITE ? 3 : 16 }); return t; }; this.land = rt(T.SRGBColorSpace); this.lights = rt(T.NoColorSpace);
    this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.sc = new T.Scene().add(this.q); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const n = TILE / HOUSE;
    const tex = (d, w, h, f, ty, fl) => { const t = new T.DataTexture(d, w, h, f, ty); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = fl; return t; };
    this.cls = tex(new Uint8Array(CN * CN * 4), CN, CN, T.RGBAFormat, T.UnsignedByteType, T.LinearFilter); this.hs = tex(new Uint8Array(n * n * 4), n, n, T.RGBAFormat, T.UnsignedByteType, T.NearestFilter); this.rd = tex(new Float32Array(1024 * 7 * 4), 1024, 7, T.RGBAFormat, T.FloatType, T.NearestFilter);
    this.m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uNoise: U.uNoise, uCls: { value: this.cls }, uHs: { value: this.hs }, uRd: { value: this.rd }, uP: { value: Array.from({ length: 8 }, () => new T.Vector3()) }, uLf: { value: new T.Vector3() }, uBl: { value: new T.Vector3() }, uRf: { value: new T.Vector3() }, uW: { value: 0 }, uSeed: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
      varying vec2 v; uniform sampler2D uNoise,uCls,uHs,uRd; uniform vec3 uP[8],uLf,uBl,uRf; uniform float uW,uSeed; const float N=38.;
      vec3 h3(vec2 p){ p=mod(p,N)+uSeed; vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
      void main(){ vec4 c=texture2D(uCls,v); vec4 n0=texture2D(uNoise,v*4.),n1=texture2D(uNoise,v*16.),n2=texture2D(uNoise,v*64.); vec2 p=v*N+(texture2D(uNoise,v*3.).rg-.5)*1.1, g=floor(p); float a=9.,b=9.; vec2 id; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=g+vec2(i,j); vec3 h=h3(o); vec2 d=p-o-.12-h.xy*.76; float q=max(abs(d.x*.85+d.y*.32),abs(d.y*.95-d.x*.28)); if(q<a){ b=a; a=q; id=o; } else b=min(b,q); }
        vec3 h=h3(id+7.); vec3 f=uP[int(h.x*7.99)]; int fi=int(h.x*7.99); vec3 f2=mix(uP[(fi+3)%8],f*1.45,.5); float an=h.y*3.14; vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*(v*8192.); q+=(n1.rg-.5)*7.; float kd=fract(h.z*7.3+h.x*3.1);
        /* one colour per biome: ploughed rows, mown stripes or plain meadow, all in shades of it */
        if(kd<.36){ float r=fract(q.x/19.); f=mix(f,f*.62,smoothstep(.46,.50,r)*smoothstep(1.,.96,r)*.75); }
        else if(kd<.62){ float r=fract(q.x/44.); f=mix(f,f2,smoothstep(.48,.52,r)*smoothstep(1.,.96,r)*.80); }
        else { f=mix(f,f2,smoothstep(.50,.56,n1.g*.7+n2.r*.35)*.7); f=mix(f,uBl*.7,smoothstep(.72,.75,n1.b*.6+n2.g*.45)*.10); }
        f*=.84+.32*n1.r+.12*(n2.b-.5); float hedge=smoothstep(.040,.018,b-a)*step(.34,n0.g); f=mix(f,uP[5]*.42,hedge*.85);
        vec3 fo=uP[5]*(.55+.60*smoothstep(.35,.75,n2.g))*(.8+.5*n1.b); f=mix(f,fo,smoothstep(.25,.45,c.r+(n1.g-.5)*.35)); float li=0.;
        float tw=c.g; vec2 hc=v*${n}.; vec2 hf=fract(hc)-.5; vec4 hh=texelFetch(uHs,ivec2(mod(hc,${n}.)),0); f=mix(f,mix(uP[2],vec3(.42,.44,.46),.45)*(.8+.3*n1.r),smoothstep(.25,.5,tw)); float st=smoothstep(.40,.44,max(abs(hf.x),abs(hf.y)))*smoothstep(.3,.5,tw); f=mix(f,vec3(.50,.50,.52),st); li=max(li,st*.30*step(.6,n2.a));
        if(hh.a>.5){ vec2 q=abs(hf)*${HOUSE}.; float hx=step(q.x,hh.r*20.)*step(q.y,hh.g*20.); vec3 rf=uRf*(hh.b<.5?1.:.76); f=mix(f,rf,hx); li=max(li,hx*.9); }
        vec2 w=v*8192.; for(int r=0;r<7;r++){ bool vt=r<4; float t=vt?w.y:w.x,o=vt?w.x:w.y; vec4 k=texelFetch(uRd,ivec2(int(mod(t/8.,1024.)),r),0); float d=o-mix(k.r,k.g,fract(t/8.)); d=abs(d-8192.*floor(d/8192.+.5)); float W=k.b; f=mix(f,uP[5]*.5,smoothstep(W+5.,W+2.,d)*.5); f=mix(f,vec3(.72,.70,.68),smoothstep(W+1.5,W-1.5,d)); li=max(li,smoothstep(W+2.,W-2.,d)*.35); }
        gl_FragColor=uW<.5?vec4(f,1.):vec4(vec3(li),1.); }` });
    this.data();
  }
  data() {                            // hand the generator's maps to the painter
    const c = this.cls.image.data, h = this.hs.image.data, r = this.rd.image.data, n = TILE / HOUSE; for (let i = 0; i < CN * CN; i++) { c[i * 4] = map.forest[i] * 255; c[i * 4 + 1] = map.town[i] * 255; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, d = map.town[(j * 2 + 1) * CN + i * 2 + 1], on = hash(i, j, 58) <= d * .62 && d > 0; h[k] = (11 + 6 * hash(i, j, 59)) / 40 * 255; h[k + 1] = (10 + 5 * hash(i, j, 60)) / 40 * 255; h[k + 2] = hash(i, j, 62) * 255; h[k + 3] = on ? 255 : 0; }
    map.roads.forEach((R, j) => { for (let i = 0; i < 1024; i++) r.set([R.L[i], R.L[i + 1], R.w, 0], (j * 1024 + i) * 4); }); this.cls.needsUpdate = this.hs.needsUpdate = this.rd.needsUpdate = true;
  }
  paint(un, seed) {
    const u = this.m.uniforms, R = this.R, old = R.getRenderTarget(); un.fields.forEach((f, i) => u.uP.value[i].set(...f)); u.uLf.value.set(...un.leaf); u.uBl.value.set(...un.bloom); u.uRf.value.set(...un.roof[0]); u.uSeed.value = seed % 97; this.q.material = this.m; u.uW.value = 0; R.setRenderTarget(this.land); R.render(this.sc, this.cam); if (!this.lit) { u.uW.value = 1; R.setRenderTarget(this.lights); R.render(this.sc, this.cam); this.lit = true; } R.setRenderTarget(old); U.uLandT.value = this.land.texture; U.uLights.value = this.lights.texture;
  }
}
