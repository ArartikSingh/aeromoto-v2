import * as T from '../vendor/three.module.min.js';
import {patch,U} from './shared.js';
import {turned} from './scroll.js';

// A single reusable 112 x 112 cel. Coordinates grow down from the crown.
const palette=[0,0x150e23,0x392046,0x732243,0xc3223f,0xff5340,0xbf642b,0xffbc39,0xffef8e,0x436349,0x8db451,0xd0df73,0xa46a53,0xffcb87,0xfff2c6,0xffffff,0x565373,0x29283e];
const W=112,H=112;
export class KingCel{
  constructor(near){
    this.data=new Uint8Array(W*H*4);
    this.map=new T.DataTexture(this.data,W,H);
    this.map.colorSpace=T.SRGBColorSpace;
    this.map.magFilter=this.map.minFilter=T.NearestFilter;
    const m=patch(new T.MeshBasicMaterial({map:this.map,alphaTest:.5,side:T.DoubleSide}),{
      key:'kingOnFoot',ink:true,uniforms:this.u={tilt:{value:0},hit:{value:0}},
      vhead:'uniform float tilt;',fhead:'uniform float hit;',
      begin:`vec3 transformed=position;
        transformed.x+=position.y*tilt;
        transformed=transformed*mat3(viewMatrix);`,
      light:'outgoingLight=mix(outgoingLight*(1.08-.20*uNight),vec3(1.6),hit);',
      // near ones stay sharp however fast he goes
      frag:s=>s.replace(/}\s*$/,' if(length(vRel)<140.) gl_FragColor.a=.315; }')
    });
    this.g=new T.Mesh(new T.PlaneGeometry(9,9).translate(0,4.5,0),m);
    near.add(this.g);this.hide();
  }
  rect(x,y,w,h,k){
    const rgb=palette[k],a=this.data;
    x=Math.round(x)+56;y=Math.round(y);
    for(let j=Math.max(0,y);j<Math.min(H,y+h);j++)for(let i=Math.max(0,x);i<Math.min(W,x+w);i++){
      const p=((111-j)*W+(this.flip?111-i:i))*4;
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

  hide(){this.g.visible=false;this.beat=-1;}
  draw(dt,s){
    if(!s)return this.hide();
    const cam=U.uCam.value,a=Math.atan2(s.p.x-cam.x,s.p.z-cam.z)-s.yaw;
    const v=turned(Math.atan2(Math.sin(a),Math.cos(a))*4/Math.PI,this.view),f=Math.floor(s.t*18);
    this.g.visible=true;this.g.position.copy(s.p);
    this.g.scale.setScalar((s.size??1)*(s.mood==='beaten'?.58:1));
    this.u.hit.value=s.hit||0;
    if(f===this.beat&&v===this.view&&this.mood===s.mood)return;
    this.beat=f;this.view=v;this.flip=v>0;this.mood=s.mood;
    this.paint(f,Math.abs(v),s.mood);
  }
  paint(f,view,mood){
    this.data.fill(0);
    const side=view===2,rear=view>2,dx=side?10:view%2?5:0;
    const run=mood==='walk',lost=mood==='beaten',rage=mood==='rage',dizzy=mood==='dizzy',
      beam=mood==='beam',hurt=mood==='hurt',taunt=beam||rage||hurt,leap=mood==='leap',
      swipe=mood==='swipe',cast=mood==='throw';
    const sec=f/18,ramp=(start,len)=>Math.max(0,Math.min(1,(sec-start)/len)),
      cut=ramp(.5,.17),toss=ramp(.32,.18),step=run?Math.sin(f*.49):0,
      land=leap?ramp(.94,.12):0,fold=leap?ramp(0,.34)-ramp(.39,.1)+land:0,
      bob=Math.round(run?-4*Math.abs(step):2*Math.sin(f*.29)),
      t=Math.round(dizzy?6*Math.sin(f*.4):hurt?-6:swipe?7-14*cut:rage?(f%3-1)*2:0),
      x=t+dx+(lost?6:0),y=32+bob+Math.round(16*fold)+(lost?25:dizzy?19:hurt?6:0),
      bottom=Math.min(101,y+46),hem=Math.min(110,y+60);
    this.u.tilt.value=hurt?-.065:0;
    for(const d of [-1,1]){
      const bx=Math.round(d*((side?5:13)+(lost?10:0))+step*d*10);
      const foot=111-Math.round(9*Math.max(0,d*step)+(leap&&sec>.4?9*(1-land):0));
      this.rect(bx-6,foot-26,13,25,1);this.rect(bx-4,foot-24,9,19,2);
      this.rect(bx-5,foot-13,11,3,7);
      this.rect(bx-8+(dx?3:d*3),foot-9,17,10,1);this.rect(bx-6+(dx?3:d*3),foot-7,13,5,16);
      this.rect(bx-6+(dx?3:d*3),foot-3,13,2,2);
    }
    // Bell-shaped velvet folds with a double gold hem.
    for(let j=y+8;j<=hem;j++){
      const u=(j-y-8)/(hem-y-8),w=Math.round((side?15:20)+u*(10+fold*7)),cx=Math.round(t*(1-u));
      this.rect(cx-w-2,j,2*w+5,1,1);
      if(j>hem-2)continue;
      this.rect(cx-w,j,2*w+1,1,3);
      for(let i=-2;i<=2;i++)this.rect(cx+Math.round(w*i*.38)-3,j,7,1,i===1?5:4);
      if(j>hem-8)this.rect(cx-w,j,2*w+1,1,j===hem-7?8:j===hem-3?6:7);
    }
    this.oval(t,y+16,25,11,1);this.oval(t,y+16,23,9,14);
    for(let i=-18;i<=18;i+=6)this.rect(t+i,y+18-i*i/65,2,3,12);
    if(rage)for(let i=-4;i<=4;i++){
      const h=10+(f*5+i*i*3)%13;
      this.line(x+i*3,y-12,x+i*4,y-12-h,5,5);this.line(x+i*3,y-12,x+i*4,y-8-h,8,3);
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
    for(let j=top;j<bottom;j++){
      const k=(j+(lost?0:f*(run?2:1)))%9;
      end=Math.round((rear?t:x+(side?15:dx?4:0))+2*Math.sin(j*.26-f*.31)-(side?.29:0)*(j-top));
      const w=side?6:rear?14:10;
      this.rect(end-w-1,j,2*w+3,1,1);this.rect(end-w,j,2*w+1,1,13);this.rect(end-w+2,j,2*w-4,1,14);
      if(k===1||k===4||k===6)this.rect(end-w+3,j,2*w-(k===4?9:6),1,k===1?4:12);
    }
    this.rect(end-12,bottom-1,25,6,1);this.rect(end-11,bottom,23,4,12);this.rect(end-10,bottom,20,2,14);
    if(rear){this.oval(t,y+24,11,11,1);this.oval(t,y+24,10,10,7);this.oval(t,y+24,8,8,4);this.rect(t-1,y+18,3,7,14);this.rect(t-1,y+27,3,3,14);}

    if(dizzy)for(let i=0;i<3;i++){
      const a=f*.32+i*2.094,X=26*Math.cos(a),Y=y-31+6*Math.sin(a);
      this.rect(X-5,Y-1,11,3,7);this.rect(X-1,Y-5,3,11,8);this.rect(X,Y,2,2,15);
    }
    // The free fist winds back, then cuts in front of the receipt.
    const reach=swipe?Math.round(-30-14*ramp(0,.5)+84*cut):cast?Math.round(-31+59*toss):-30;
    const handY=swipe?y+23-12*Math.sin(cut*Math.PI):cast?y-10+34*toss:y+32+step*9;
    const arm=(d,X,Y)=>{
      const sx=t+d*18,sy=y+18;
      for(const [w,c] of [[16,1],[12,3],[8,4],[3,5]])this.line(sx-w/2,sy-w/2,X-w/2,Y-w/2,c,w);
      this.oval(X,Y,9,9,1);this.oval(X,Y,7,7,10);this.rect(X-5,Y-5,10,3,11);
      for(let j=-4;j<5;j+=4)this.rect(X+j,Y+1,1,5,9);
      this.rect(X-7,Y+5,15,4,6);this.rect(X-6,Y+5,13,2,8);
    };
    arm(-1,reach,Math.min(100,handY));
    if(swipe&&cut>0&&sec<.78)for(let j=0;j<3;j++)
      this.line(reach-8,handY+j*4,-44+j*7,y+13+j*6,j===1?8:5,2);
    if(cast&&sec<.49){this.oval(reach,handY-9,8,8,1);this.oval(reach,handY-9,6,6,5);this.rect(reach-1,handY-13,3,6,15);}
    const px=lost?24:beam?36:33,py=beam?31+Math.sin(f):lost?y+20:y+29-step*6;
    if(!lost){
      this.rect(px-3,py-16,7,34,1);this.rect(px-1,py-16,3,32,7);
      this.oval(px,py+15,4,4,6);this.oval(px,py+15,2,2,8);
    }
    arm(1,px,py);
    if(!lost){
      if(beam)for(let j=-2;j<=2;j++)this.line(px+j*4,py-17,px+j*9,0,7,3);
      this.rect(px-10,py-29,21,28,1);this.rect(px-8,py-27,17,24,7);
      this.rect(px-7,py-26,15,22,beam?15:17);
      if(beam){
        for(let i=-1;i<=1;i+=2)this.line(px+i*7,py-16,px+i*19,py-17+f%4,8,3);
        this.rect(px-2,0,5,py-5,15);
      }else for(let j=0;j<4;j++)this.rect(px-5,py-24+(j*5+40-f%20)%20,10-j,2,j===1?5:14);
      this.oval(px-6,py-5-f%10,3,4,9);this.oval(px-6,py-6-f%10,2,3,11);
    }else{
      for(let j=0;j<4;j++)this.rect(px-6+j*4,py-11+j%2,3,9,11);
      if(!rear)this.rect(x+(side?9:1),y+1,3,2,15);
    }
    this.map.needsUpdate=true;
  }
}
