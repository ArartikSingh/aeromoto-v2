// One timeline per letter. The last letter settles by 650 ms.
const motions = {
  haunt: ['#a8e66a',`
    0%{transform:translateY(1.2em) rotate(calc(var(--dir)*24deg));clip-path:inset(0 0 100% 0)}
    14%{transform:translateY(.36em) rotate(calc(var(--dir)*-11deg));clip-path:inset(-30% -30% 34% -30%)}
    20%{transform:translateY(.42em) rotate(calc(var(--dir)*7deg));clip-path:inset(-30% -30% 40% -30%)}
    30%,72%{transform:rotate(calc(var(--dir)*2.4deg));clip-path:inset(-30%)}
    51%{transform:translateY(.03em) rotate(calc(var(--dir)*-2.4deg));clip-path:inset(-30%)}
    100%{transform:translateY(1.3em) rotate(calc(var(--dir)*-18deg));clip-path:inset(0 0 100% 0)}`],
  home: ['#ffd84a',`
    0%{transform:translateY(-1.4em) scale(.4);opacity:0}
    12%{transform:translateY(.10em) scale(1.12,.86);opacity:1}
    18%{transform:translateY(-.12em) scale(.96,1.07)}
    25%,78%{transform:none;opacity:1}
    86%{transform:translateY(.05em) scale(1.06,.92);opacity:1}
    100%{transform:translateY(-1.5em) scale(.6);opacity:0}`],
  old: ['#8fe8a4',`
    0%{transform:scaleY(0) skewX(-18deg);transform-origin:50% 100%;opacity:0}
    16%{transform:scaleY(1.16) skewX(9deg);transform-origin:50% 100%;opacity:1}
    26%,76%{transform:none;transform-origin:50% 100%;opacity:1}
    100%{transform:scaleY(.1) skewX(22deg);transform-origin:50% 100%;opacity:0}`],
  grey: ['#f2f4f8',`
    0%{filter:blur(.24em);opacity:0;transform:scale(1.24)}
    26%,72%{filter:blur(0);opacity:1;transform:none}
    100%{filter:blur(.30em);opacity:0;transform:scale(.90)}`],
  desert: ['#ffcc61',`
    0%{transform:translate(-5em,var(--drift)) skewX(-55deg) scaleX(2);opacity:0}
    12%{transform:translate(.17em,-.06em) skewX(18deg);opacity:1}
    20%,75%{transform:none;opacity:1}
    83%{transform:translate(-.08em,.06em) skewX(-14deg)}
    100%{transform:translate(5em,var(--drift)) scaleX(2.2) skewX(-40deg);opacity:0}`],
  water: ['#50e8ff',`
    0%{transform:translateY(.93em);clip-path:inset(0 0 100% 0)}
    14%{transform:translateY(-.12em);clip-path:inset(-20%)}
    25%,56%,76%{transform:translateY(.026em);clip-path:inset(-20%)}
    40%,66%{transform:translateY(-.044em)}
    84%{transform:translateY(-.11em)}
    100%{transform:translateY(1em) scaleX(1.24);clip-path:inset(0 0 100% 0)}`],
  forest: ['#85f6b6',`
    0%{transform:scale(.23,0) rotate(var(--lean))}
    13%{transform:scale(.92,1.13)}
    20%,76%{transform:none;opacity:1}
    88%{transform:rotate(var(--lean)) scaleY(.95)}
    100%{transform:rotate(calc(6 * var(--lean))) scaleY(.06);opacity:0}`],
  snow: ['#bcf6ff',`
    0%{clip-path:polygon(0 0,0 0,0 0,0 0,0 0)}
    12%{clip-path:polygon(0 0,100% 0,92% 42%,35% 78%,0 49%)}
    20%,77%{clip-path:polygon(-20% -20%,120% -20%,120% 120%,50% 120%,-20% 120%);transform:none;opacity:1}
    83%{transform:rotate(var(--lean))}
    100%{transform:translate(var(--drift),.85em) rotate(calc(7 * var(--lean))) scale(.2);opacity:0}`],
  grass: ['#ccff61',`
    0%{transform:scaleY(0) skewX(35deg)}
    12%{transform:scaleY(1.12) skewX(-12deg)}
    21%,54%{transform:skewX(6deg)}
    37%,70%{transform:skewX(-6deg)}
    79%{transform:skewX(3deg);opacity:1}
    100%{transform:skewX(-68deg) scaleY(0);opacity:0}`],
  city: ['#ffd653',`
    0%{clip-path:inset(102% -10% -10%);animation-timing-function:steps(6)}
    18%,74%{clip-path:inset(-10%);opacity:1}
    79%{opacity:.38}
    81%{opacity:1;clip-path:inset(-10%);animation-timing-function:steps(6)}
    100%{clip-path:inset(-10% -10% 101%);opacity:0}`],
  castle: ['#ffcf5a',`
    0%{transform:translateY(-1.5em);clip-path:inset(120% -10% -10%);opacity:0;animation-timing-function:cubic-bezier(.5,0,.9,.4)}
    11%{transform:translateY(.05em);clip-path:inset(-20%);opacity:1}
    14%{transform:translateY(-.06em) scaleY(1.03)}
    18%,78%{transform:none;opacity:1;clip-path:inset(-20%)}
    100%{transform:translateY(-.9em);clip-path:inset(100% -10% -10%);opacity:0}`],
  peak: ['#ff9755',`
    0%,4%{transform:translateY(.69em) scaleY(.1);opacity:0}
    10%{transform:translateY(-.12em);opacity:1}
    13%{transform:scale(1.12,.8)}
    17%,79%{transform:none;opacity:1}
    84%{transform:translateY(.08em) rotate(4deg)}
    88%{transform:translateY(-.05em) rotate(-4deg)}
    100%{transform:translateY(.22em) scale(1.25,.04);opacity:0}`],
  neon: ['#ff4fc3',`
    0%{transform:perspective(3em) translateY(1.5em) rotateX(76deg) scale(1.5);opacity:0}
    13%{transform:perspective(3em) translateY(-.06em) rotateX(-9deg);opacity:1}
    19%,77%{transform:none;opacity:1}
    81%{opacity:.25}
    84%{transform:none;opacity:1}
    100%{transform:scale(1.9,.02);opacity:0}`],
  lava: ['#ff7a1c',`
    0%{transform:translateY(1.1em) scaleY(.2);clip-path:inset(0 -20% 100%);opacity:0}
    14%{transform:translateY(-.1em) scaleY(1.14);clip-path:inset(-20%);opacity:1}
    21%{transform:none}
    40%{transform:translateY(.018em) rotate(.6deg)}
    60%{transform:translateY(-.014em) rotate(-.6deg)}
    77%{transform:none;opacity:1;clip-path:inset(-20%)}
    100%{transform:translateY(1em) scaleY(.4);clip-path:inset(0 -20% 100%);opacity:0}`],
  storm: ['#d8ecff',`
    0%{transform:translate(1.6em,-1.4em) skewX(-32deg);opacity:0}
    8%{transform:none;opacity:1}
    11%{opacity:.15}
    14%{opacity:1}
    17%{opacity:.4}
    20%,76%{transform:none;opacity:1}
    100%{transform:translate(-2.4em,.6em) skewX(-38deg);opacity:0}`],
  sky: ['#ffef9e',`
    0%{transform:translate(-56vw,.25em) rotate(-7deg)}
    15%{transform:translate(.18em,-.04em)}
    20%,75%{transform:none;opacity:1}
    81%{transform:translate(-.12em,.04em)}
    100%{transform:translate(60vw,-.58em) rotate(-6deg);opacity:0}`],
  universe: ['var(--c,#ffe600)',`
    0%{transform:rotate(-14deg) scale(1.4);opacity:0}
    10%{transform:scale(.85);opacity:1}
    18%,78%{transform:none;opacity:1}
    84%{transform:scale(1.18)}
    100%{transform:scale(.14) rotate(16deg);opacity:0}`],
  space: ['#b8adff',`
    0%{transform:translateX(var(--ray)) scale(5,.035);opacity:0}
    10%{transform:translateX(0) scale(1.5,.13);opacity:1}
    16%{transform:scale(.95,1.1)}
    21%,76%{transform:none;opacity:1}
    86%{transform:scale(1.7,.08)}
    100%{transform:translateX(var(--ray)) scale(9,.012);opacity:0}`],
  tess: ['#ffbd50',`
    0%{transform:perspective(5em) translateZ(-9em) rotateY(88deg);opacity:0}
    16%{transform:perspective(5em) rotateY(-12deg);opacity:1}
    20%,75%{transform:none;opacity:1}
    100%{transform:perspective(5em) translateZ(3em) rotateY(-90deg);opacity:0}`]
};

const css = `
.am-place{position:absolute;inset:0;overflow:hidden;pointer-events:none;isolation:isolate}
.am-place .am-live{position:absolute;width:1px;height:1px;clip-path:inset(100%);overflow:hidden}
.am-place .am-banner{position:absolute;top:max(calc(env(safe-area-inset-top) + 58px),10.5%);left:50%;
  width:max-content;transform:translateX(-50%) scaleX(var(--fit,1));text-align:center;
  font:900 min(clamp(30px,4.6vw,68px),7.4vh)/1 var(--slab);text-transform:uppercase;white-space:pre}
.am-place .am-caption{display:block;font:800 max(10px,.29em)/1.25 var(--body,sans-serif);letter-spacing:.18em;
  color:white;text-shadow:0 1px 2px #090f26,0 0 4px #090f26;animation:am-fade 2240ms both}
.am-place .am-type{position:relative;display:flex;justify-content:center;transform:skewX(-7deg);isolation:isolate}
.am-place .am-glyph{position:relative;display:block;transform-origin:50% 92%;color:var(--tone);
  -webkit-text-stroke:.084em #140e2b;paint-order:stroke fill;text-shadow:0 .065em #140e2b,0 .1em .1em #10062770;
  animation:var(--move) 2240ms var(--lag) both}
.am-place .am-glyph::before,.am-place .am-glyph::after{position:absolute;pointer-events:none}
.am-place .am-glyph::after{content:attr(data-l);inset:0;color:transparent;-webkit-text-stroke:0;
  background:linear-gradient(white 16%,#ffffff99 40%,transparent 72%);background-clip:text;text-shadow:none}
.am-place[data-scene=city] .am-glyph::after{background:repeating-linear-gradient(0deg,#fff 0 .065em,#180f3d77 .067em .115em);
  background-clip:text;animation:am-floors 2240ms var(--lag) steps(7) both}
.am-place[data-scene=water] .am-type::after,.am-place[data-scene=sky] .am-type::before{
  content:'';position:absolute;inset:auto -6% 4%;height:.052em;background:white;box-shadow:0 .055em var(--tone),0 .09em .04em #15336c;
  border-radius:100%;animation:am-line 2380ms both}
.am-place[data-scene=sky] .am-type::before{bottom:43%;z-index:-1;right:calc(-1.25em - 4%);left:95%}
.am-place[data-scene=sky] .am-type::after{content:'';position:absolute;left:calc(100% + 1.1em);top:23%;width:1.05em;height:.63em;
  background:linear-gradient(#fff 53%,#18234d 54%);clip-path:polygon(0 20%,14% 19%,23% 40%,47% 39%,30% 0,44% 0,71% 39%,91% 42%,100% 51%,95% 58%,71% 61%,43% 100%,31% 100%,47% 61%,0 56%,9% 48%);
  animation:am-sky 2240ms both}
.am-place[data-scene=sky] .am-type::before{animation:am-sky 2240ms both}
.am-place[data-scene=forest] .am-glyph::before,.am-place[data-scene=grass] .am-glyph::before{
  content:'';width:.23em;height:.14em;border-radius:100% 0;top:.035em;right:.04em;background:var(--tone);box-shadow:0 0 0 .027em #133327;transform:rotate(-21deg)}
.am-place[data-scene=grass] .am-glyph::before{height:.26em;width:.09em;transform:rotate(32deg)}
.am-place[data-scene=snow] .am-glyph::after{background:linear-gradient(125deg,white 47%,#4b8bbc 48% 51%,transparent 52%);background-clip:text;
  animation:am-break 2240ms var(--lag) both}
.am-place:is([data-scene=universe],[data-scene=tess]) .am-glyph::before,
.am-place:is([data-scene=universe],[data-scene=tess]) .am-glyph::after{
  content:attr(data-l);inset:0;color:var(--a,#00d9ff);background:none;text-shadow:none;-webkit-text-stroke:.02em currentColor;
  animation:am-register 2240ms var(--lag) both;--dir:1}
.am-place:is([data-scene=universe],[data-scene=tess]) .am-glyph::after{color:var(--b,#ff1f8f);--dir:-1}
.am-place[data-scene=tess] .am-glyph:is(.am-glyph)::before,.am-place[data-scene=tess] .am-glyph:is(.am-glyph)::after{
  animation-name:am-fold;color:#ffdc82;-webkit-text-fill-color:transparent}
.am-place[data-scene=space] .am-glyph{transform-origin:center;text-shadow:0 .06em #1a0c44,0 0 .17em #8d6bff}
.am-place[data-scene=neon] .am-glyph{-webkit-text-stroke:.07em #1d0638;text-shadow:0 0 .10em #ff3fc0,0 0 .34em #c81fd0b0}
.am-place[data-scene=neon] .am-glyph::after{background:linear-gradient(#1a2b9c 14%,#39c6ff 34%,#f6fdff 49%,#3b0a5c 51%,#e0269f 63%,#ffb25a 86%);background-clip:text;-webkit-background-clip:text}
.am-place[data-scene=neon] .am-type::after{content:'';position:absolute;z-index:-1;inset:104% 3% auto;height:.05em;border-radius:1em;background:#8ff2ff;box-shadow:0 0 .12em #35d6ff,0 0 .4em #1fa8ff;animation:am-line 2240ms both}
.am-place[data-scene=lava] .am-glyph{-webkit-text-stroke:.09em #1c0710;text-shadow:0 .05em #1c0710,0 0 .3em #ff4a0a}
.am-place[data-scene=lava] .am-glyph::after{background:linear-gradient(#5b1420 12%,#b3230c 38%,#ff7a12 60%,#ffe27a 88%);background-clip:text;-webkit-background-clip:text}
.am-place .am-mote{position:absolute;top:85%;height:.085em;width:.085em;border-radius:50%;background:var(--tone);
  box-shadow:0 0 .035em #2b1838;animation:am-sand 2240ms var(--lag) both}
.am-place[data-scene=peak] .am-mote{animation-name:am-dust;background:#ffe5be;border-radius:28%}
.am-place[data-scene=forest] .am-mote,.am-place[data-scene=snow] .am-mote{top:11%;animation-name:am-leaf;width:.18em;height:.105em;border-radius:100% 0}
.am-place[data-scene=snow] .am-mote{width:.12em;height:.12em;border-radius:0;background:#fff}
@keyframes am-fade{0%,100%{opacity:0}15%,80%{opacity:1}}
@keyframes am-line{0%,100%{transform:scaleX(0)}15%,84%{transform:scaleX(1)}}
@keyframes am-floors{0%,100%{clip-path:inset(100% 0 0)}20%,69%{clip-path:inset(0)}}
@keyframes am-break{0%,69%{opacity:.3;transform:none}80%{opacity:1;transform:none}100%{transform:translate(.3em,.32em);opacity:0}}
@keyframes am-register{0%,100%{transform:translate(calc(var(--dir)*.62em),calc(var(--dir)*.23em));opacity:1}
  18%,75%{transform:none;opacity:0}}
@keyframes am-fold{0%,100%{transform:perspective(4em) translateZ(2.6em) rotateY(calc(var(--dir)*65deg));opacity:.85}
  21%,76%{transform:none;opacity:0}}
@keyframes am-sand{0%{opacity:0;transform:translate(-4em,var(--rise))}9%,82%{opacity:1}20%,72%{opacity:0;transform:none}
  100%{opacity:0;transform:translate(4em,var(--rise))}}
@keyframes am-dust{0%,8%,75%{opacity:0;transform:none}14%,82%{opacity:1;transform:none}
  37%,100%{opacity:0;transform:translate(var(--dx),var(--rise)) scale(2)}}
@keyframes am-leaf{0%,72%{opacity:0;transform:none}79%{opacity:1}100%{opacity:0;transform:translate(var(--dx),1.08em) rotate(235deg)}}
@media(max-height:520px){.am-place .am-banner{top:max(47px,11%);font-size:min(30px,6.6vh)}.am-place .am-caption{display:none}}
@media(prefers-reduced-motion:reduce){
  .am-place .am-banner *,.am-place .am-banner *::before,.am-place .am-banner *::after{animation:none!important}
  .am-place .am-mote,.am-place .am-glyph::before,.am-place .am-glyph::after,.am-place .am-type::before,.am-place .am-type::after{display:none}
  .am-place .am-type{transform:none;animation:am-fade 2200ms both!important}
  .am-place .am-caption{animation:am-fade 2200ms both!important}
}
`+Object.entries(motions).map(([kind,[,frames]])=>'@keyframes am-'+kind+'{'+frames+'}').join('');

function node(tag,cls,parent){
  const el=document.createElement(tag);
  el.className=cls;
  parent.appendChild(el);
  return el;
}

export class Titles {
  constructor(parent){
    if(!document.getElementById('am-place-css')){
      const style=document.createElement('style');
      style.id='am-place-css';
      style.textContent=css;
      document.head.appendChild(style);
    }
    this.root=node('div','am-place',parent);
    this.live=node('span','am-live',this.root);
    this.live.setAttribute('role','status');
    this.live.setAttribute('aria-atomic','true');
    this.timer=0;
  }
  show(kind,name,small=''){
    this.hide();
    if(!name||document.body.classList.contains('bare'))return;
    if(!Object.hasOwn(motions,kind))kind='universe';
    const root=this.root;
    root.dataset.scene=kind;
    this.live.textContent=[small,name].filter(Boolean).join(' ');
    const banner=this.banner=node('div','am-banner',root);
    banner.setAttribute('aria-hidden','true');
    banner.style.setProperty('--tone',motions[kind][0]);
    banner.style.setProperty('--move','am-'+kind);
    if(small)node('span','am-caption',banner).textContent=small;
    const line=node('div','am-type',banner);
    const letters=Array.from(name.toUpperCase());
    letters.forEach((letter,i)=>{
      const el=node('span','am-glyph',line);
      el.textContent=letter;
      el.dataset.l=letter;
      const progress=i/Math.max(1,letters.length-1);
      const lag=kind==='sky'?1-progress:kind==='space'?Math.abs(2*progress-1):progress;
      el.style.setProperty('--lag',Math.round(184*lag)+'ms');
      el.style.setProperty('--ray',(progress<.5?-8:8)+'em');
      el.style.setProperty('--lean',(i%2?9:-11)+'deg');
      el.style.setProperty('--drift',Math.sin(i*17+2)*.62+'em');
    });
    if(['desert','forest','peak','snow'].includes(kind)){
      for(let i=0;i<14;i++){
        const dot=node('i','am-mote',line);
        dot.style.left=(i*37%99)+'%';
        dot.style.setProperty('--lag',(i*53%180)+'ms');
        dot.style.setProperty('--dx',Math.sin(i*12.3)*1.4+'em');
        dot.style.setProperty('--rise',(-.22-(i*17%11)*.07)+'em');
      }
    }
    const fit=()=>banner.style.setProperty('--fit',Math.min(1,
      root.clientWidth*(kind==='sky'?.64:.91)/Math.max(1,banner.offsetWidth)));
    fit();
    this.clear();
    if(typeof ResizeObserver!=='undefined'){
      this.observer=new ResizeObserver(fit);
      this.observer.observe(root);
    }
    this.timer=setTimeout(()=>this.hide(),2450);
  }
  // Finds a free height: below the objective card, the race position and the
  // score lines wherever the name would run into them. The words that follow
  // (hud.js slam) go below the name.
  clear(){
    const b=this.banner,top=this.root.getBoundingClientRect().top;
    const taken=['task','pos','feed'].map(id=>document.getElementById(id)).filter(e=>e&&(e.id==='feed'?e.childElementCount:e.classList.contains('on')))
      .map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height).sort((p,q)=>p.top-q.top);
    for(const r of taken){
      const q=b.getBoundingClientRect();
      if(q.left<r.right+8&&q.right>r.left-8&&q.top<r.bottom+4&&q.bottom>r.top-4)b.style.top=Math.round(r.bottom-top+10)+'px';
    }
    this.root.parentElement.style.setProperty('--under',Math.round(b.getBoundingClientRect().bottom-top+8)+'px');
  }
  hide(){
    this.root.parentElement.style.removeProperty('--under');
    clearTimeout(this.timer);
    this.observer?.disconnect();
    this.observer=null;
    this.banner?.remove();
    this.banner=null;
    this.live.textContent='';
  }
}
