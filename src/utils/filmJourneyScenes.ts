import type { Film } from './filmFrames';
import type { FilmPainter, Layer, Ctx } from './filmCuts';
import { box, dot, ease, line, mix, pad, polygon, print } from './filmCuts';
import type { Scene } from './filmEditorial';
import { travelStyles } from './filmJourneys';
import { inscription, ring, still } from './filmEditorial';

type Rect=[number,number,number,number];
const cream='#fff7df',night='#0b0c1c',lime='#a7f4d3',gold='#ffd359',coral='#ff7257';
const paper='#f1f1df',pine='#203f37',rust='#a24c2f';
const sans='"Microsoft YaHei","PingFang SC",sans-serif';
const brush='"KaiTi","STKaiti",serif';

// Intentional crops for the echo panels, not a stretch of the image. The main
// prints use the same focal point and contain fallback as the other film cuts.
function fragment(v:Scene,area:Rect,x:number,y:number,zoom=1,old=false) {
  const {c}=v, img=old && v.past ? v.past : v.img;
  if (!img) return;
  const [left,top,w,h]=area;
  const scale=Math.max(w/img.width,h/img.height)*zoom;
  const width=img.width*scale,height=img.height*scale;
  const dx=Math.min(0,Math.max(w-width,w/2-width*x));
  const dy=Math.min(0,Math.max(h-height,h/2-height*y));
  c.save(); c.beginPath(); c.rect(left,top,w,h); c.clip();
  c.drawImage(img,left+dx,top+dy,width,height); c.restore();
}

function roundPrint(v:Scene,x:number,y:number,r:number,zoom=1,fx=v.s.focus[0],fy=v.s.focus[1]) {
  const {c}=v;
  c.save(); c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.clip();
  fragment(v,[x-r,y-r,r*2,r*2],fx,fy,zoom); c.restore();
}

function shadeBottom(c:Ctx,w:number,h:number) {
  const g=c.createLinearGradient(0,h*.5,0,h);
  g.addColorStop(0,'#060b1600');g.addColorStop(1,'#060b16fa');
  c.fillStyle=g;c.fillRect(0,h*.5,w,h*.5);
}

// One signal passes through every frame. Two knocks open the broadcast and
// return as the answer. The ticks are graphic marks, not a simulated soundtrack.
function signal(v:Scene,x:number,y:number,size:number,color:string) {
  const {c,t}=v;
  for(const [j,shift] of [-.6,.6].entries()) {
    const px=x+shift*size,k=ease(t,j*.17,j*.17+.43);
    dot(c,color,px,y,size*.23);
    c.save(); c.globalAlpha*=1-k;
    ring(c,px,y,size*(.27+1.2*k),color,3); c.restore();
  }
}

function tuner(v:Scene,act:number,y:number) {
  const {c,w,t}=v;
  const start=w*.088,end=w*.912,span=end-start;
  const accent=[coral,lime,gold][act];
  line(c,'#98a39e',1.5,start,y,end,y);
  const pos=(act+(v.s.part+t)/v.s.parts)/3;
  const dial=start+span*pos;
  for (let j=0;j<=60;j++) {
    const x=start+span*j/60;
    const tick=j%20===0 ? 20 : j%5===0 ? 12 : 5;
    line(c,x<=dial?accent:'#818797',2,x,y-tick,x,y);
  }
  line(c,accent,4,dial,y-24,dial,y+8);
  dot(c,accent,dial,y-28,6);
}

function nightRadio(v:Scene) {
  const {c,w,h,t,s,i,first,end,wide}=v;
  const [fx,fy]=s.focus;
  const k=ease(t), lights=[coral,lime,gold];
  box(c,night,0,0,w,h);
  if (first || end) {
    if (first) {
      const aperture=mix(.072,.95,ease(t,0,.54));
      c.save();c.beginPath();c.rect(0,h*(1-aperture)*.5,w,h*aperture);c.clip();
      still(v,[0,0,w,h]);
      box(c,'#10082277',0,0,w,h);shadeBottom(c,w,h);c.restore();
    } else {
      const sweep=ease(t,0,.54);
      line(c,gold,5,0,h*.33,w*.444*sweep,h*.33);
      line(c,gold,5,w,h*.33,w*(1-.444*sweep),h*.33);
    }
    signal(v,w*.5,h*.33,39,end?gold:coral);
    inscription(v,[w*.08,h*.401,w*.84,h*.265],cream,sans);
    print(c,first?'N I G H T    /    R A D I O':'O F F    A I R',w*.5,h*.73,23,end?gold:lime);
    return;
  }
  const act=s.section, accent=lights[act], short=!!(s.line||s.heading);
  const top=h*.105, floor=h*(short?.708:.805), height=floor-top;
  const mx=w*.055, width=w-2*mx;
  if (act===0 && s.part%2===0) {
    // Street entrance: the black wings open, then the crossing walks in.
    const shutter=(1-ease(t,0,.44))*width*.28;
    const mirror=width*(wide?.218:.188), split=mx+mirror;
    c.save(); c.beginPath(); c.rect(mx+shutter,top,width-2*shutter,height); c.clip();
    still(v,[split+8,top,w-mx-split-8,height]);
    // A narrow reverse view runs against the direction of the main camera.
    c.save();c.translate(2*mx+mirror,0);c.scale(-1,1);
    fragment(v,[mx,top,mirror-7,height],fx-.11*k,fy,1.24);c.restore();
    box(c,'#71172a70',mx,top,mirror-7,height);
    line(c,coral,3,split,top,split,floor);c.restore();
    for(let j=0;j<5;j++){
      const x=mx+22+j*32;
      const rise=ease(t,.10+j*.05,.27+j*.05)*32;
      polygon(c,[[x,floor],[x+17,floor],[x+35,floor-rise],[x+18,floor-rise]],cream);
    }
  } else if (act===0) {
    // The train above and the footsteps below arrive on different beats.
    const gap=8, horizon=top+height*.49;
    for(let j=0;j<2;j++){
      const offset=(1-ease(t,j*.16,.29+j*.16))*(j?-.42:.42)*width;
      const rect:Rect=j?[mx+offset,horizon+gap,width,floor-horizon-gap]:[mx+offset,top,width,horizon-top-gap];
      fragment(v,rect,fx+(k-.5)*(j?.13:-.13),fy+(j?.19:-.29),1.08);
    }
    line(c,accent,4,mx,horizon,mx+width*ease(t,0,.6),horizon);
  } else if (act===1 && (s.kind!=='spread'||!v.past)) {
    // Three vertical exposures of the same street. Edge strips travel in
    // opposite directions while the uninterrupted centre pushes into depth.
    const a=wide?.283:.157, middle=w*(1-a*2);
    for(const side of [0,1]) {
      const offset=(1-ease(t,.06*side,.34+.06*side))*height*.28*(side?-1:1);
      const x=side?w-w*a:0;
      fragment(v,[x,top+offset,w*a,height],side?.76:.24,fy+(k-.5)*(side?.36:-.36),1.54);
      box(c,side?'#12439177':'#7117616d',x,top+offset,w*a,height);
    }
    box(c,night,w*a-11,top,middle+22,height);
    still(v,[w*a,top,middle,height],true);
    for(const x of [w*a-6,w*(1-a)+6]) line(c,lime,3,x,top,x,floor);
    box(c,night,0,0,w,top);box(c,night,0,floor,w,h-floor);
  } else if (act===1) {
    const seam=mx+width*mix(.48,.255,ease(t,0,.46));
    const old=v.film.shots[i-1].focus;
    fragment(v,[mx,top,seam-mx-7,height],old[0],old[1],1.18,true);
    still(v,[seam+9,top,w-mx-seam-9,height]);
    box(c,coral,seam-2,top,4,height*ease(t,0,.46));
    signal(v,seam,top+height*.6,26,cream);
  } else if (s.part<s.parts-1) {
    // Leave a quiet interval beside the platform.
    const gap=w*(wide?.22:.12);
    still(v,[gap,top,w-gap-mx,height]);
    const y=top+height*.61;
    line(c,'#6d6560',2,0,y,gap+24,y);
    dot(c,gold,gap*ease(t,0,.63),y,7);
    ring(c,gap,y,17,gold,2,ease(t,0,.63));
  } else {
    // The station light becomes a stripe, crossed by two passing mullions.
    const breakY=top+height*.794;
    still(v,[0,top,w,breakY-top-6]);
    fragment(v,[0,breakY+5,w,floor-breakY-5],.3+.4*k,fy+.09,1.47);
    box(c,'#4224124f',0,breakY+5,w,floor-breakY-5);
    for(const offset of [0,.28]){
      const x=w*(1.5*t-offset-.11);
      box(c,'#161725ca',x,top,16,height);
    }
    const y=breakY;
    line(c,gold,7,0,y,w*ease(t,0,.78),y);
    dot(c,cream,w*ease(t,0,.78),y,9);
  }
  if(short)print(c,travelStyles.radio.acts[act],w*.5,top*.52,25,cream,sans);
  const marker=w*.088;
  signal(v,marker,top*.52,21,accent);
  print(c,'CH  '+pad(act+1),marker+83,top*.52,22,accent);
  print(c,pad(i)+' / '+pad(v.film.shots.length-2),w*.91-48,top*.52,21,cream);
  if(short) inscription(v,[w*.088,floor+h*.008,w*.824,h*.169],cream,sans,true);
  tuner(v,act,h*.94);
}

// A sketched horizon, not recorded elevation data. Its line reappears on the
// last page when the tiny observation is recalled.
function contours(c:Ctx,x:number,y:number,w:number,h:number,t:number) {
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  for(let j=0;j<10;j++) {
    c.beginPath();
    for(let k=0;k<=50;k++){
      const u=k/50;
      const wave=.18*Math.cos(7*u+.8*t)+.09*Math.sin(15*u+.07*j)+.04*Math.cos(21*u);
      c.lineTo(x+w*u,y+h*(.22+wave+.081*j));
    }
    c.strokeStyle=j===3?'#617b6f88':'#617b6f33';c.lineWidth=j===3?2:1.4;c.stroke();
  }
  c.restore();
}

function observation(v:Scene) {
  const {c,w,h,t,s,i,first,end,wide}=v;
  const [fx,fy]=s.focus, ink=pine;
  const k=ease(t), mx=w*.064, span=w-2*mx;
  box(c,paper,0,0,w,h);
  if (first) {
    const top=h*.096;
    const tall=h*mix(.31,.542,ease(t,0,.61));
    contours(c,0,top*.73,w,h*.55,t);
    still(v,[mx,top,span,tall],wide);
    line(c,rust,3,mx,top+tall+10,mx+span*ease(t,0,.69),top+tall+10);
    print(c,'FIELD    /    NOTES',w*.5,h*.051,21,ink);
    inscription(v,[mx,h*.681,span,h*.237],ink,brush);
    return;
  }
  if (end) {
    contours(c,0,h*.105,w,h*.317,t);
    const r=Math.min(w,h)*mix(.08,.117,ease(t,0,.52));
    if(v.img)roundPrint(v,w*.5,h*.291,r,1.34);
    else dot(c,'#e1a65e',w*.5,h*.291,r*.72);
    ring(c,w*.5,h*.291,r+11,rust,2,ease(t,0,.59));
    inscription(v,[w*.105,h*.459,w*.79,h*.28],ink,brush);
    line(c,rust,3,w*.393,h*.799,w*.607,h*.799);
    return;
  }
  const act=s.section, short=!!(s.heading||s.line);
  const top=h*.115, floor=h*(short?.695:.863),height=floor-top;
  const label=(left=mx,right=w-mx)=>{
    if(short)inscription(v,[left,h*.729,right-left,h*.213],ink,brush,true);
    else line(c,rust,2,left,h*.915,right,h*.915);
  };
  const note=()=>{
    if(short)print(c,travelStyles.mist.acts[act],w*.5,h*.058,27,ink,brush);
    print(c,'FIELD  '+pad(act+1),mx+57,h*.058,22,ink);
    print(c,pad(i)+' / '+pad(v.film.shots.length-2),w-mx-45,h*.058,21,rust);
    line(c,'#80978a',1.3,mx,h*.087,w-mx,h*.087);
  };
  if (act===0 && s.part%2===0) {
    // Open from the narrow horizon to the path, without losing the far edge.
    const inset=(1-ease(t,0,.51))*height*.26;
    contours(c,0,top,w,height,t);
    c.save(); c.beginPath(); c.rect(mx,top+inset,span,height-2*inset); c.clip();
    still(v,[mx,top,span,height],wide);c.restore();
    for(let j=0;j<=12;j++){
      const y=top+j*height/12;
      line(c,ink,1.7,mx-(j%4?10:22),y,mx-4,y);
    }
    note();label();
  } else if (act===0) {
    // Text and a contact print share a folded notebook margin.
    const edge=wide?w*.655:w*.82;
    const y=top+height*.66;
    const rad=Math.min(w,h)*(wide?.145:.137);
    contours(c,edge-29,top,w-edge+29,height,t);
    still(v,[mx,top,edge-mx,height]);
    const x=wide?w*.789:w*.746;
    dot(c,paper,x,y,rad+12);roundPrint(v,x,y,rad,1.53,fx-.14,fy+.16-k*.12);
    ring(c,x,y,rad+7,rust,2,ease(t,0,.52));
    note();label();
  } else if (act===1 && (s.kind!=='spread'||!v.past)) {
    // The upper veil clears gradually. The scene never invents a weather readout.
    still(v,[0,0,w,h],true);
    const lip=h*mix(.66,.30,k);
    const veil=c.createLinearGradient(0,0,0,lip);
    veil.addColorStop(0,'#edf1e4c2');veil.addColorStop(1,'#edf1e400');
    c.fillStyle=veil;c.fillRect(0,0,w,lip);
    box(c,paper,0,0,w,h*.10);note();
    if(short) {
      box(c,'#f5f3e4ef',mx-9,h*.708,span+18,h*.233);
      inscription(v,[mx+18,h*.721,span-36,h*.199],ink,brush,true);
    }
  } else if (act===1) {
    // The previous vista folds away under the loupe; the web fills its lens.
    const r=Math.min(height*.464,span*.426);
    const x=w*(wide?.626:.5)+r*.18*(1-ease(t,0,.5)),cy=top+height*.50;
    still(v,[mx,top,wide?span*.532:span,height],false,true);
    box(c,'#e4ebd4aa',mx,top,wide?span*.532:span,height);
    contours(c,w*.61,top,w*.38,height,t);
    line(c,ink,16,x+r*.58,cy+r*.58,x+r*1.06,cy+r*1.06);
    dot(c,paper,x,cy,r+8);
    roundPrint(v,x,cy,r,1.08+.21*k);
    ring(c,x,cy,r+9,ink,4);ring(c,x,cy,r+15,rust,2,ease(t,0,.65));
    note();label();
  } else if (s.part<s.parts-1) {
    const x=wide?w*.43:w*.52,cy=top+height*.5;
    const r=Math.min(height*.48,span*.452)*mix(.68,1,ease(t,0,.63));
    contours(c,0,top,w,height,t);
    roundPrint(v,x,cy,r,1.05);
    ring(c,x,cy,r+10,'#c98f48',3,ease(t,0,.66));
    const ray=x+r+10;
    line(c,rust,2,ray,cy,w-mx,cy);dot(c,rust,mix(ray,w-mx,k),cy,6);
    note();label();
  } else {
    // No notebook border in the last exposure. Pull out to a full landscape.
    still({...v,t:1-t},[0,0,w,h]);
    shadeBottom(c,w,h);
    const edge=h*.084*(1-ease(t,0,.45));
    box(c,paper,0,0,w,edge);box(c,paper,0,h-edge,w,edge);
    if(short)inscription(v,[mx,h*.709,span,h*.21],cream,brush,true);
    const y=h*.938;
    line(c,'#fbe1b4',2,mx,y,mx+span*ease(t,.04,.78),y);
    dot(c,'#ffd389',mx+span*ease(t,.04,.78),y,8);
  }
}

export function travelCut(film:Film,i:number,img?:Layer,past?:Layer):FilmPainter {
  const {width:w,height:h,shots}=film;
  const render=film.route==='radio'?nightRadio:observation;
  return (c,t)=>{
    c.save();
    render({c,w,h,t,s:shots[i],img,past,film,i,wide:w>h,first:i===0,end:i===shots.length-1});
    c.restore();
  };
}
