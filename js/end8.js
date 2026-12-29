import {put,disc,line,head,ss,RATE,MOVE} from './film8.js';

function dream(F,g,i,x,y,f){
  g.save();g.translate(Math.round(x),Math.round(y));
  const b=(...a)=>put(g,...a),d=(...a)=>disc(g,...a);
  if(i===1||i===5)g.drawImage(i===1?F.things.castle:F.things.planet,-10,-10,20,21);
  if(i===0||i===3){
    if(!i){
      line(g,-6,2,1,-3,'K',2);line(g,3,-5,6,3,'K',2);
      b(-5,-2,8,3,'R');b(-6,-3,5,1,'K');b(-3,-6,4,4,'b');
      d(0,-8,3,'K');d(0,-8,2,'W');b(0,-9,3,2,'n');b(0,-5,5,1,'S');
    }else{
      b(-10,-1,21,5,'K');b(-6,-4,12,4,'K');b(-5,-3,9,2,'c');b(0,-3,1,2,'n');
      b(-9,-1,19,4,'R');b(-9,-1,19,1,'W');b(7,0,3,1,'Y');b(-10,-4,2,5,'K');b(-11,-5,5,1,'K');
    }
    for(const X of [-6,6]){d(X,3,3,'K');d(X,3,1,'w');}
  }
  if(i===2){
    for(let j=0;j<17;j++){
      const X=4*Math.sin(j*.29+f*.54),r=4-(j>>2);
      d(X,8-j,r+1,'K');d(X,8-j,r,'v');if(!(j%3))b(X+r-1,8-j,2,2,'m');
    }
    d(0,9,9,'b',2);b(-6,7,10,1,'W');
  }
  if(i===4){
    g.drawImage(F.things.tower,-3,-14,16,19);
    for(const a of [-1,1]){b(a*4-2,4,4,6,'n');b(a*7-2,0,4,6,'p');}
    b(-6,-2,13,8,'n');b(-5,-7,9,7,'K');b(-4,-6,7,5,'p');b(-2,-4,6,1,'Y');b(-3,0,7,2,'v');
  }
  g.restore();
}
function morning(F,g,x,y,s,f,zoom){
  g.save();g.beginPath();g.rect(x,y,58,44);g.clip();g.translate(x,y);
  for(const [h,c] of [[0,'b'],[9,'c'],[26,'w'],[32,'S'],[38,'O']])put(g,0,h,58,44-h,c);
  disc(g,43,29,8,'Y');disc(g,43,29,6,'W');
  for(const [X,Y] of [[7,8],[33,5],[13,30],[51,17]]){
    const u=X+Math.floor(s*1.3)-5;
    disc(g,u,Y,6,'W',2);disc(g,u+4,Y-2,3,'W');put(g,u-8,Y+1,20,2,'W');
  }
  for(let j=0;j<10;j++){
    const h=3+(j*13%9);
    put(g,6*j,44-h,6,h,'v');put(g,6*j,44-h,1,h,'m');
  }
  if(s>=3.4)for(let i=0;i<6;i++){
    const X=70-(s-3.4)*69+i*21;
    if(X>-12&&X<71)dream(F,g,i,X,19+5*Math.sin(f*.38+i*1.4),f);
  }
  if(zoom<.33){put(g,28,0,2,44,'t');put(g,0,20,58,1,'t');}
  g.restore();
}
function handset(g,x,y,flip){
  const w=Math.max(2,Math.round(14*Math.abs(Math.cos(flip*Math.PI)))),h=Math.round(20-17*ss(.58,1,flip));
  put(g,x-w/2,y-h,w,h,'K');
  if(flip>=.5||w<10){if(w>4)put(g,x-w/2+1,y-h+1,w-2,1,'n');return;}
  const b=(X,Y,W,H,c)=>put(g,x+X,y-h+Y,W,H,c);
  b(-6,1,12,18,'p');b(-4,5,8,6,'l');b(-5,4,10,2,'Y');
  for(const X of [-5,-1,3])b(X,2,2,3,'Y');
  b(-4,7,8,2,'K');b(-3,7,2,1,'W');b(1,7,2,1,'W');b(-2,10,4,1,'K');
  b(-5,13,2,1,'W');b(-4,12,1,6,'W');b(-5,17,3,1,'W');
  b(0,12,2,2,'W');b(3,16,2,2,'W');line(g,x,y-3,x+4,y-8,'W');
}
export function end8(F,g,s){
  s=Math.floor(s*MOVE+.001)/MOVE;
  const f=Math.floor(s*RATE),zoom=ss(4.28,6,s),sit=ss(3.4,4.08,s);
  const W=Math.max(170,F.W),H=Math.ceil(F.H*W/F.W),cx=W>>1,fy=Math.round(H*(F.tall?.60:.76)),top=fy-25;
  const wx=cx+4,wy=fy-92,fit=F.W/W,k=fit*Math.pow(Math.max(F.W/54,F.H/36)/fit,zoom);
  g.save();g.imageSmoothingEnabled=false;
  put(g,0,0,F.W,F.H,'n');
  g.translate(F.W/2,F.H/2);g.scale(k,k);
  g.translate(-Math.round(cx+33*zoom),-Math.round(H/2*(1-zoom)+(wy+20)*zoom));
  const room=Object.create(F);Object.assign(room,{W,H,cx,f});
  F.bed.call(room,g,0);
  // Replace the opening phone and arm with the same quilt pattern.
  const br=f%16<8?0:1;
  put(g,cx-29,top-24,32,22,'n');
  for(let i=0;i<32;i++){
    const h=Math.round(9+(7+br)*Math.exp(-((i/80-.16)**2)*34)+5*Math.exp(-((i/80-.55)**2)*60));
    for(let j=0;j<h+10;j++){
      const a=j+(h>>1),diamond=Math.abs((i&7)-3.5)+Math.abs((a&7)-3.5);
      put(g,cx-29+i,top+4-h+j,1,1,!j?'e':!(i%8)||!(a%8)?'n':((i>>3)+(a>>3))&1?diamond<2.6?'Y':'u':'b');
    }
  }
  g.save();g.globalAlpha=.17;put(g,0,0,W,H,'O');
  g.globalAlpha=.14;
  for(let j=0;j<90;j++)put(g,wx-j*1.17,wy+43+j,58+j*.4,1,'Y');
  g.restore();
  morning(F,g,wx,wy,s,f,zoom);
  if(s>3.4){
    put(g,cx-46,top-18,18,17,'n');disc(g,cx-41,top-2,12,'w',5);disc(g,cx-41,top-3,11,'W',4);
    const X=cx-37+18*sit,Y=top-9-22*sit;
    line(g,cx-27,top-8,X-5,Y+2,'u',10);
    line(g,cx-26,top-9,X-4,Y+2,'b',7);
    line(g,X-3,Y+9,cx-14,top-14,'u',5);put(g,cx-12,top-14,5,4,'S');
    g.save();g.translate(Math.round(X),Math.round(Y));g.rotate((sit-1)*Math.PI/2);
    head(sit<.3?'shut':'up',sit>.84?'grin':'flat',2).forEach((row,j)=>row.forEach((c,i)=>{if(c!=='.')put(g,i-8,j-8,1,1,c);}));
    g.restore();
  }
  const reach=ss(2,2.57,s)-ss(3.02,3.4,s),flip=ss(2.58,3.07,s);
  const x=cx-68+(s<2.45?[0,-1,1,0][f%4]:0),y=fy-22-(s<2.45?[0,3,5,1][f%4]:Math.round(4*Math.sin(flip*Math.PI)));
  put(g,cx-78,fy-43,19,21,'n');
  handset(g,x,y,flip);
  if(reach>0){
    const X=cx-26-38*reach,Y=top-10-16*Math.sin(reach*Math.PI)+8*flip*reach;
    line(g,cx-26,top-10,X,Y,'K',6);line(g,cx-25,top-9,X+1,Y+1,'b',4);
    put(g,X-3,Y,6,5,'S');put(g,X-4,Y+1,3,2,'S');put(g,X-1,Y+4,5,1,'s');
  }
  g.restore();
}
