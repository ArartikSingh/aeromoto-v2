// The world is drawn smaller than the screen and then brought up to its full size here. Step one looks at the twelve dots round every
// place, finds which way an edge runs there and stretches along it, never across, so outlines stay thin and smooth. Step two sharpens
// just as far as the neighbours allow, so nothing gets a bright rim. Every picture is worked out on its own: nothing from the picture
// before, so rain, grass and sparks cannot smear.
// Both steps follow the method of AMD FidelityFX Super Resolution 1.0 (EASU and RCAS), used under this licence:
/*! Copyright (c) 2021 Advanced Micro Devices, Inc. All rights reserved.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.  IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE. */
import * as T from '../vendor/three.module.min.js';
const VS = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', M = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
// one: phones do both steps in a single pass
export class Sharp {
  constructor(one) {
    this.on = true; this.one = one; this.k = .6; this.smooth = one;
    this.grow = M(`precision highp float; uniform sampler2D tC; uniform vec2 uS,uI; uniform float uK,uF;
      float lu(vec3 c){ return c.g+.5*(c.r+c.b); }
      vec3 at(ivec2 p){ return texelFetch(tC,clamp(p,ivec2(0),ivec2(uI)-1),0).rgb; }
      // one of the four dots round the place: which way does the brightness run there, and is it a real edge or a thin line
      void look(inout vec2 dir,inout float len,float w,float a,float b,float c,float d,float e){ float x=d-b,lx=clamp(abs(x)/max(max(abs(d-c),abs(c-b)),1e-5),0.,1.),y=e-a,ly=clamp(abs(y)/max(max(abs(e-c),abs(c-a)),1e-5),0.,1.); dir+=vec2(x,y)*w; len+=(lx*lx+ly*ly)*w; }
      void tap(inout vec3 sum,inout float wt,vec2 o,vec2 dir,vec2 len,float lob,float clp,vec3 c){ vec2 v=vec2(dot(o,dir),dot(o,vec2(-dir.y,dir.x)))*len; float d=min(dot(v,v),clp),b=.4*d-1.,a=lob*d-1.; b*=b; a*=a; b=1.5625*b-.5625; float w=b*a; sum+=c*w; wt+=w; }
      void main(){ vec2 p=gl_FragCoord.xy*uS-.5,f0=floor(p); p-=f0; ivec2 i=ivec2(f0);
        vec3 f=at(i),g=at(i+ivec2(1,0)),j=at(i+ivec2(0,1)),k=at(i+ivec2(1,1));
        { vec3 q=max(max(f,g),max(j,k))-min(min(f,g),min(j,k)); if(uF>0.&&max(q.r,max(q.g,q.b))<uF){ gl_FragColor=vec4(mix(mix(f,g,p.x),mix(j,k,p.x),p.y),1.); return; } }          // plain sky, smooth cloud, open road: nothing to find there, the four dots around it say it all
        vec3 b=at(i+ivec2(0,-1)),c=at(i+ivec2(1,-1)),e=at(i+ivec2(-1,0)),h=at(i+ivec2(2,0)),m=at(i+ivec2(-1,1)),l=at(i+ivec2(2,1)),n=at(i+ivec2(0,2)),o=at(i+ivec2(1,2));
        float F=lu(f),G=lu(g),J=lu(j),K=lu(k); vec2 dir=vec2(0.); float len=0.;
        look(dir,len,(1.-p.x)*(1.-p.y),lu(b),lu(e),F,G,J); look(dir,len,p.x*(1.-p.y),lu(c),F,G,lu(h),K); look(dir,len,(1.-p.x)*p.y,F,lu(m),J,K,lu(n)); look(dir,len,p.x*p.y,G,J,K,lu(l),lu(o));
        float r=dot(dir,dir); if(r<1./32768.) dir=vec2(1.,0.); else dir*=inversesqrt(r); len*=.5; len*=len; float st=1./max(abs(dir.x),abs(dir.y)); vec2 l2=vec2(1.+(st-1.)*len,1.-.5*len); float lob=.5-.29*len,clp=1./lob;
        vec3 s=vec3(0.); float w=0.;
        tap(s,w,vec2(0.,-1.)-p,dir,l2,lob,clp,b); tap(s,w,vec2(1.,-1.)-p,dir,l2,lob,clp,c); tap(s,w,vec2(-1.,1.)-p,dir,l2,lob,clp,m); tap(s,w,vec2(0.,1.)-p,dir,l2,lob,clp,j); tap(s,w,-p,dir,l2,lob,clp,f); tap(s,w,vec2(-1.,0.)-p,dir,l2,lob,clp,e);
        tap(s,w,vec2(1.,1.)-p,dir,l2,lob,clp,k); tap(s,w,vec2(2.,1.)-p,dir,l2,lob,clp,l); tap(s,w,vec2(2.,0.)-p,dir,l2,lob,clp,h); tap(s,w,vec2(1.,0.)-p,dir,l2,lob,clp,g); tap(s,w,vec2(1.,2.)-p,dir,l2,lob,clp,o); tap(s,w,vec2(0.,2.)-p,dir,l2,lob,clp,n);
        vec3 lo=min(min(f,g),min(j,k)),hi=max(max(f,g),max(j,k)),x=clamp(s/w,lo,hi);
        if(uK>0.){ vec3 soft=(b+c+e+h+m+l+n+o+2.*(f+g+j+k))/16.,LO=min(min(min(b,c),min(e,h)),min(min(m,l),min(n,o))),HI=max(max(max(b,c),max(e,h)),max(max(m,l),max(n,o))); x=clamp(x+(x-soft)*uK,min(lo,LO),max(hi,HI)); }
        gl_FragColor=vec4(x,1.); }`, { tC: { value: null }, uS: { value: new T.Vector2() }, uI: { value: new T.Vector2() }, uK: { value: 0 }, uF: { value: .0125 } });
    // smooth edges for phones, on the finished small picture: which way does a step run, how far away does it end on both sides, and how much of the neighbour belongs into this dot
    this.edge = M(`precision highp float; uniform sampler2D tC; uniform vec2 uP; float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); } float L(vec2 p){ return lu(texture2D(tC,p).rgb); }
      void main(){ vec2 v=gl_FragCoord.xy*uP; vec3 c=texture2D(tC,v).rgb; float m=lu(c),n=L(v+vec2(0.,uP.y)),s=L(v-vec2(0.,uP.y)),e=L(v+vec2(uP.x,0.)),w=L(v-vec2(uP.x,0.)),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),d=hi-lo;
        if(d<max(.045,hi*.11)){ gl_FragColor=vec4(c,1.); return; }
        float ne=L(v+uP),nw=L(v+vec2(-uP.x,uP.y)),se=L(v+vec2(uP.x,-uP.y)),sw=L(v-uP);
        bool flat1=abs(n+s-2.*m)*2.+abs(ne+se-2.*e)+abs(nw+sw-2.*w)>=abs(e+w-2.*m)*2.+abs(ne+nw-2.*n)+abs(se+sw-2.*s);        // the step runs sideways
        vec2 up=flat1?vec2(0.,uP.y):vec2(uP.x,0.),al=flat1?vec2(uP.x,0.):vec2(0.,uP.y); float a=flat1?n:e,b=flat1?s:w; if(abs(b-m)>abs(a-m)){ up=-up; a=b; } float g=abs(a-m)*.25,mid=(a+m)*.5; vec2 q=v+up*.5; float l0=0.,l1=0.,d0=8.,d1=8.; bool e0=false,e1=false;
        const float ST[6]=float[6](1.,2.,3.,4.5,6.5,10.);
        for(int i=0;i<6;i++){ if(!e0){ l0=L(q-al*ST[i])-mid; if(abs(l0)>=g){ e0=true; d0=ST[i]; } } if(!e1){ l1=L(q+al*ST[i])-mid; if(abs(l1)>=g){ e1=true; d1=ST[i]; } } if(e0&&e1) break; }
        bool near0=d0<d1; float dd=min(d0,d1),far1=d0+d1,shift=((near0?l0:l1)<0.)!=(m-mid<0.)?.5-dd/far1:0.; if(!e0&&!e1) shift=0.;
        float av=((n+s+e+w)*2.+ne+nw+se+sw)/12.,k=clamp(abs(av-m)/d,0.,1.); k=k*k*(3.-2.*k); shift=max(shift,k*k*.62);
        gl_FragColor=vec4(texture2D(tC,v+up*shift).rgb,1.); }`, { tC: { value: null }, uP: { value: new T.Vector2() } });
    // Phones: smooth edges, the step up to the size of the screen and the sharpening, all in one go. Measured on an iPhone 15 Pro Max, the two steps above
    // took a fifth of the whole picture's time. Works on the small picture but at the places of the screen's own dots, so nothing in between has to be stored
    this.last = M(`precision highp float; uniform sampler2D tC; uniform vec2 uO,uP; uniform float uK; float lu(vec3 c){ return dot(c,vec3(.299,.587,.114)); } float L(vec2 p){ return lu(texture2D(tC,p).rgb); }
      void main(){ vec2 v=gl_FragCoord.xy*uO; vec3 c=texture2D(tC,v).rgb; float m=lu(c),n=L(v+vec2(0.,uP.y)),s=L(v-vec2(0.,uP.y)),e=L(v+vec2(uP.x,0.)),w=L(v-vec2(uP.x,0.)),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),d=hi-lo;
        if(d<.012){ gl_FragColor=vec4(c,1.); return; }          // plain sky, open road: done
        float av=(n+s+e+w)*.25,cr=clamp(m+(m-av)*uK,lo,hi)-m;
        if(d<max(.055,hi*.13)){ gl_FragColor=vec4(c+cr,1.); return; }          // grass and small things: only sharpened
        float ne=L(v+uP),nw=L(v+vec2(-uP.x,uP.y)),se=L(v+vec2(uP.x,-uP.y)),sw=L(v-uP);
        bool flat1=abs(n+s-2.*m)*2.+abs(ne+se-2.*e)+abs(nw+sw-2.*w)>=abs(e+w-2.*m)*2.+abs(ne+nw-2.*n)+abs(se+sw-2.*s);        // the step runs sideways
        vec2 up=flat1?vec2(0.,uP.y):vec2(uP.x,0.),al=flat1?vec2(uP.x,0.):vec2(0.,uP.y); float a=flat1?n:e,b=flat1?s:w; if(abs(b-m)>abs(a-m)){ up=-up; a=b; } float g=abs(a-m)*.25,mid=(a+m)*.5; vec2 q=v+up*.5; float l0=0.,l1=0.,d0=8.,d1=8.; bool e0=false,e1=false;
        const float ST[4]=float[4](1.,2.5,4.5,8.);
        for(int i=0;i<4;i++){ if(!e0){ l0=L(q-al*ST[i])-mid; if(abs(l0)>=g){ e0=true; d0=ST[i]; } } if(!e1){ l1=L(q+al*ST[i])-mid; if(abs(l1)>=g){ e1=true; d1=ST[i]; } } if(e0&&e1) break; }
        bool near0=d0<d1; float dd=min(d0,d1),far1=d0+d1,shift=((near0?l0:l1)<0.)!=(m-mid<0.)?.5-dd/far1:0.; if(!e0&&!e1) shift=0.;
        float a2=((n+s+e+w)*2.+ne+nw+se+sw)/12.,k=clamp(abs(a2-m)/d,0.,1.); k=k*k*(3.-2.*k); shift=max(shift,k*k*.62);
        gl_FragColor=vec4(texture2D(tC,v+up*shift).rgb+cr*(1.-min(1.,shift*3.)),1.); }`, { tC: { value: null }, uO: { value: new T.Vector2() }, uP: { value: new T.Vector2() }, uK: { value: .55 } });
    this.quick = one; this.crisp = M(`precision highp float; uniform sampler2D tC; uniform vec2 uI; uniform float uK; vec3 at(ivec2 p){ return texelFetch(tC,clamp(p,ivec2(0),ivec2(uI)-1),0).rgb; }
      void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec3 e=at(p),b=at(p+ivec2(0,-1)),d=at(p+ivec2(-1,0)),f=at(p+ivec2(1,0)),h=at(p+ivec2(0,1)); vec3 lo=min(min(b,d),min(f,h)),hi=max(max(b,d),max(f,h));
        vec3 q=max(-min(lo,e)/max(4.*hi,vec3(1e-4)),(1.-max(hi,e))/min(4.*lo-4.,vec3(-1e-4))); float lobe=max(-.1875,min(max(q.r,max(q.g,q.b)),0.))*uK;
        gl_FragColor=vec4((lobe*(b+d+f+h)+e)/(4.*lobe+1.),1.); }`, { tC: { value: null }, uI: { value: new T.Vector2() }, uK: { value: 0 } });
  }
  free() { this.low?.dispose(); this.mid?.dispose(); this.soft?.dispose(); this.low = this.mid = this.soft = null; }
  // w, h: how large the world is drawn. W, H: the screen
  size(w, h, W, H) { this.free(); this.w = w; this.h = h; this.W = W; this.H = H; const o = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }; this.low = new T.WebGLRenderTarget(w, h, { ...o, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); if (this.smooth && !this.quick) this.soft = new T.WebGLRenderTarget(w, h, o); if (!this.one) this.mid = new T.WebGLRenderTarget(W, H, o); }
  run(pass) {
    const g = this.grow.uniforms, c = this.crisp.uniforms; let from = this.low; if (this.quick) { const l = this.last.uniforms; l.tC.value = from.texture; l.uO.value.set(1 / this.W, 1 / this.H); l.uP.value.set(1 / this.w, 1 / this.h); return pass(this.last, null); } if (this.soft) { const e = this.edge.uniforms; e.tC.value = from.texture; e.uP.value.set(1 / this.w, 1 / this.h); pass(this.edge, this.soft); from = this.soft; } g.tC.value = from.texture; g.uS.value.set(this.w / this.W, this.h / this.H); g.uI.value.set(this.w, this.h); g.uK.value = this.one ? this.k : 0; if (this.one) return pass(this.grow, null);
    pass(this.grow, this.mid); c.tC.value = this.mid.texture; c.uI.value.set(this.W, this.H); c.uK.value = this.k; pass(this.crisp, null);
  }
}
