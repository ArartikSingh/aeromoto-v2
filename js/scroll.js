import * as T from '../vendor/three.module.min.js';
import {patch,U} from './shared.js';

// A single reusable 96 x 80 cel. Coordinates grow down from the crown.
const palette=[0,0x150e23,0x392046,0x732243,0xc3223f,0xff5340,0xbf642b,0xffbc39,0xffef8e,0x436349,0x8db451,0xd0df73,0xa46a53,0xffcb87,0xfff2c6,0xffffff,0x565373,0x29283e];
const W=96,H=80;
// Which of the eight sides is seen. The last one stays until the next is clearly nearer: he must not flicker between two.
export function turned(q,was){
  const v=Math.round(q);if(was===undefined)return v;
  const d=q-was;return Math.abs(d-8*Math.round(d/8))<.66?was:v;
}
export class Scroll{
  constructor(near){
    this.data=new Uint8Array(W*H*4);
    this.map=new T.DataTexture(this.data,W,H);
    this.map.colorSpace=T.SRGBColorSpace;
    this.map.magFilter=this.map.minFilter=T.NearestFilter;
    const m=patch(new T.MeshBasicMaterial({map:this.map,alphaTest:.5,side:T.DoubleSide}),{
      key:'scrollCel',ink:true,uniforms:this.u={tilt:{value:0},hit:{value:0}},
      vhead:'uniform float tilt;',fhead:'uniform float hit;',
      begin:`vec3 transformed=position;
        transformed.x+=position.y*tilt;
        transformed=transformed*mat3(viewMatrix);`,
      light:'outgoingLight=mix(outgoingLight*(1.08-.20*uNight),vec3(1.,.66,.33),hit);',
      // near ones stay sharp however fast he goes
      frag:s=>s.replace(/}\s*$/,' if(length(vRel)<140.) gl_FragColor.a=.315; }')
    });
    this.g=new T.Mesh(new T.PlaneGeometry(6,5).translate(0,2.5,0),m);
    near.add(this.g);this.hide();this.dist=this.time=0;
  }
  rect(x,y,w,h,k){
    const rgb=palette[k],a=this.data;
    x=Math.round(x)+48;y=Math.round(y);
    for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++){
      const p=((79-j)*W+(this.flip?95-i:i))*4;
      a[p]=rgb>>16;a[p+1]=rgb>>8;a[p+2]=rgb;a[p+3]=255;
    }
  }
  oval(x,y,w,h,c){
    for(let i=-h;i<=h;i++){const b=Math.round(w*Math.sqrt(1-i*i/(h*h)));this.rect(x-b,y+i,b*2+1,1,c);}
  }
  line(x,y,X,Y,k,w=1){
    const n=Math.max(Math.abs(X-x),Math.abs(Y-y),1);
    for(let i=0;i<=n;i++)this.rect(x+(X-x)*i/n,y+(Y-y)*i/n,w,w,k);
  }
  wheel(x){
    this.oval(x,69,11,10,1);this.oval(x,69,9,8,16);this.oval(x,69,8,7,17);
    for(let j=0;j<6;j++){
      const a=j*1.047+this.dist*2;
      this.line(x,69,x+7*Math.cos(a),69+6*Math.sin(a),6,2);
    }
    this.oval(x,69,4,4,1);this.oval(x,69,3,3,7);this.rect(x-1,68,3,3,4);
  }
  draw(f,view,mood){
    this.data.fill(0);
    const side=view===2,rear=view>2,run=mood==='ride',lost=mood==='beaten',taunt=mood==='taunt';
    const dx=view===0||view===4?0:side?11:6;
    const bob=Math.round(Math.sin(f*.55)*(run?2:1)),y=24+bob+(lost?11:0),x=dx+(lost?4:0);
    const t=-dx-1;
    if(!lost&&(run||taunt))for(let j=0;j<3;j++){
      const a=dx?-25:-14+j*14,b=dx?50+j*6:64;
      const l=8+(f*7+j*5)%14;
      this.line(a,b,a-(dx?l:0),b+(dx?2:l),4,5);this.line(a,b+1,a-(dx?l*.7:0),b+(dx?2:l*.7),7,3);
    }
    // Velvet throne, split crown finials and brass chassis
    for(const d of [-1,1]){
      const a=t+d*(side?6:20);
      this.rect(a-4,22,9,41,1);this.rect(a-2,23,5,38,6);this.rect(a-2,23,2,38,8);
      this.line(a,26,a+d*4,12,1,4);this.line(a+1,25,a+d*4+1,13,7,2);
    }
    this.rect(t-17,21,35,40,1);this.rect(t-15,23,31,36,3);
    for(let j=-12;j<=12;j+=6)this.rect(t+j,25,3,29,4);
    this.rect(-29,55,59,14,1);this.rect(-27,57,55,6,6);this.rect(-27,58,55,2,8);
    this.rect(-24,63,49,3,3);
    for(const d of [-1,1])this.wheel(d*(side?19:17));
    if(!rear){
      this.oval(dx,44,16,15,2);this.oval(dx,42,14,14,4);
      for(const d of [-1,1]){
        if(side&&d===1)continue;
        const a=side?1:dx+d*14,b=taunt&&d<0?y-10:49+bob;
        this.line(a-3,y+13,a+d*8-3,b,1,8);this.line(a-2,y+13,a+d*8-2,b,4,5);
        this.oval(a+d*8,b,6,6,1);this.oval(a+d*8,b,4,4,10);
        if(b<40){this.rect(a+d*8-2,b-9,4,9,1);this.rect(a+d*8-1,b-8,2,9,11);}
        else this.rect(a+d*8-4,b+4,9,3,7);
      }
    }
    for(const d of [-1,1]){
      const a=x+d*(side?8:13);
      for(let j=0;j<=12;j++){
        const q=a+d*Math.round(15*Math.sin(j*.144)),b=y-3-Math.round(j*j*.116),w=6-Math.floor(j*.44);
        this.rect(q-w,b-w,w*2+1,w*2+1,1);
      }
      for(let j=0;j<=12;j++){
        const q=a+d*Math.round(15*Math.sin(j*.144)),b=y-3-Math.round(j*j*.116),w=6-Math.floor(j*.44);
        this.rect(q-w+1,b-w+1,w*2-1,w*2-1,j%4===1?12:14);
      }
    }
    this.oval(x,y,17,14,1);this.oval(x,y,15,12,rear?2:9);
    if(!rear){
      this.oval(x+2,y-1,13,10,10);
      for(const d of [-1,1]){
        if(side&&d<0)continue;
        const a=x+(side?10:d*7)+(dx&&!side?3:0);
        this.oval(a,y,6,4,1);this.rect(a-3,y-1,7,lost?1:4,7);
        if(!lost)this.rect(a+1,y-1,2,4,15);
        this.line(a-d*5-1,y-1,a+d*5-1,y-6,1,3);
      }
      const mouth=x+(side?15:dx?4:0);
      this.rect(mouth-8,y+5,17,taunt?9:6,1);
      for(let j=-6;j<=6;j+=4)this.rect(mouth+j,y+5,2,3,14);
      this.oval(mouth,y+3,3,2,11);
    }
    for(let j=-2;j<=2;j++){
      const a=x+j*6,b=y-22+Math.abs(j)*2;
      this.line(a-2,y-9,a+j-2,b,1,5);this.line(a-1,y-10,a+j-1,b+1,7,3);this.rect(a+j-1,b+1,2,2,8);
    }
    this.rect(x-16,y-13,33,6,1);this.rect(x-15,y-12,31,4,7);this.rect(x-14,y-12,28,1,8);
    this.oval(x,y-11,4,4,6);this.oval(x,y-11,3,3,4);this.rect(x-1,y-13,2,2,15);
    // Endless receipt, with a rolled hem. The back carries the royal seal.
    let end=0;
    const top=rear?y+8:y+(taunt?14:10);
    for(let j=top;j<68;j++){
      const k=(j+(lost?0:f*(run?2:1)))%9;
      end=Math.round((rear?t:x+(side?15:dx?4:0))+2*Math.sin(j*.26-f*.31)-(side?.29:0)*(j-top));
      const w=side?6:rear?14:10;
      this.rect(end-w-1,j,2*w+3,1,1);this.rect(end-w,j,2*w+1,1,13);this.rect(end-w+2,j,2*w-4,1,14);
      if(k===1||k===4||k===6)this.rect(end-w+3,j,2*w-(k===4?9:6),1,k===1?4:12);
    }
    this.rect(end-12,67,25,6,1);this.rect(end-11,68,23,4,12);this.rect(end-10,68,20,2,14);
    if(rear){this.oval(t,47,11,11,1);this.oval(t,47,10,10,7);this.oval(t,47,8,8,4);this.rect(t-1,41,3,7,14);this.rect(t-1,50,3,3,14);}
    this.map.needsUpdate=true;
  }
  update(dt,s){
    if(!s)return this.hide();
    this.g.position.copy(s.p);this.g.visible=true;
    this.time+=dt;this.dist+=dt*(s.speed||0);
    const f=Math.floor((s.t??this.time)*18),cam=U.uCam.value;
    const a=Math.atan2(s.p.x-cam.x,s.p.z-cam.z)-(s.yaw||0);
    const v=turned(Math.atan2(Math.sin(a),Math.cos(a))*4/Math.PI,this.view);
    this.u.tilt.value=(s.lean||0)*-.46+(s.pitch||0)*Math.sin(a);
    if(f===this.beat&&v===this.view&&s.mood===this.mood)return;
    this.beat=f;this.view=v;this.mood=s.mood;this.flip=v>0;
    this.u.hit.value=s.mood==='hurt'?(f%3?.78:.18):0;
    this.draw(f,Math.abs(v),s.mood);
  }
  hide(){this.g.visible=false;this.beat=-1;}
}
