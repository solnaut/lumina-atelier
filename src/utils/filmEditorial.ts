import type { Film, FilmCut } from './filmFrames';
import { copyHidden, box, clamp, dot, ease, line, mix, pad, polygon, print, shade } from './filmCuts';
import type { Ctx, FilmPainter, Layer } from './filmCuts';

type Area=[number,number,number,number];
type Shot=Film['shots'][number];
type Scene={c:Ctx; film:Film; s:Shot; i:number; w:number; h:number; wide:boolean; t:number;
  img?:Layer; past?:Layer; first:boolean; end:boolean};
const ivory='#fff8e9', ink='#1b2024', gold='#c49c5f', mist='#f3eedf';
const sans='"Microsoft YaHei","PingFang SC","Segoe UI",sans-serif';
const hand='"KaiTi","Kaiti SC","STKaiti",serif';
const serif='"Songti SC","SimSun",Georgia,serif';
const mono='"Cascadia Mono",Consolas,monospace';

export const isEssay=(cut:FilmCut)=>['vows','yearbook','journal','voyage','editorial'].includes(cut);

function ring(c:Ctx,x:number,y:number,r:number,color:string,weight=2,progress=1) {
  c.beginPath(); c.arc(x,y,r,-Math.PI/2,2*Math.PI*progress-Math.PI/2);
  c.strokeStyle=color; c.lineWidth=weight; c.stroke();
}
function stroke(c:Ctx,color:string,weight:number,[x,y,w,h]:Area) {
  c.strokeStyle=color; c.lineWidth=weight; c.strokeRect(x,y,w,h);
}

// Wrap in drawing space, not at an arbitrary character count. Keep short Chinese
// captions completely inside their box, shrink long ones, and avoid orphan punctuation.
function words(c:Ctx,message:string,[x,y,w,h]:Area,size:number,fg:string,font=serif,lines=2,left=false) {
  if (copyHidden(c)) return;
  if (!message) return;
  const chars=Array.from(message.replace(/\s+/g,' ').slice(0,260));
  let result:string[]=[];
  const min=Math.min(size,21);
  const target=size;
  for (;size>=min;size--) {
    c.font='600 '+size+'px '+font;
    result=[''];
    for (const ch of chars) {
      const last=result.length-1;
      if (c.measureText(result[last]+ch).width<=w) result[last]+=ch;
      else {
        if (result.length>=lines) { result.push(''); break; }
        let lead='';
        if ('，。!！?？、：；」）’”'.includes(ch)) {
          const prev=Array.from(result[last]); lead=prev.pop() || ''; result[last]=prev.join('');
        }
        result.push(lead+ch);
      }
    }
    // A modest reduction is preferable to a single orphan character under a title.
    if (result.length===2 && lines===2 && Array.from(result[1]).length<=2 &&
        size>min && c.measureText(message).width*target*.8<=w*size) continue;
    if (result.length<=lines && size*1.31*result.length<=h) break;
  }
  size=Math.max(min,size);
  if (result.length>lines) {
    result.length=lines;
    const last=Array.from(result[lines-1]);
    while (last.length && c.measureText(last.join('')+'…').width>w) last.pop();
    result[lines-1]=last.join('')+'…';
  }
  c.fillStyle=fg; c.textAlign=left?'left':'center'; c.textBaseline='middle';
  const step=Math.min(h/result.length,size*1.31);
  result.forEach((row,j)=>c.fillText(row,left?x:x+w/2,y+h/2+step*(j-(result.length-1)/2),w));
}

function inscription(v:Scene,[x,y,w,h]:Area,color:string,font=serif,left=false) {
  const {s,c,t}=v;
  c.save();
  const intro=ease(t,0,.17);
  c.globalAlpha*=.25+.75*intro; c.translate(0,16*(1-intro));
  if (s.text) words(c,s.text,[x,y,w,h],60,color,font,2,left);
  else if (s.heading || s.line) {
    const title=s.heading ? h*(s.line?.43:1) : 0;
    words(c,s.heading,[x,y,w,title],41,color,font,1,left);
    words(c,s.line,[x,y+title,w,h-title],29,color,sans,2,left);
  } else {
    const n=pad(v.i)+'   /   '+pad(v.film.shots.length-2);
    words(c,n,[x,y,w,h],26,color,mono,1,left);
  }
  c.restore();
}

// Motion uses the director's normalized focal point. Extremely mismatched source
// ratios get a complete print on top of a tinted surround, not a crop of a face.
function photo(c:Ctx,img:Layer,region:Area,focus:[number,number],motion:number,detail=false) {
  const [x,y,w,h]=region;
  if (w<1 || h<1) return;
  const expand=Math.max(w/img.width,h/img.height);
  const fit=Math.min(w/img.width,h/img.height);
  const scale=expand*(1+(detail?.115:.04)*motion);
  const iw=img.width*scale, ih=img.height*scale;
  const dx=Math.min(0,Math.max(w-iw,w*.5-iw*focus[0])),dy=Math.min(0,Math.max(h-ih,h*.5-ih*focus[1]));
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  c.drawImage(img,x+dx,y+dy,iw,ih);
  if (fit/expand<(detail?.38:.58)) {
    box(c,'#1014159c',x,y,w,h);
    const k=fit*(1+.024*motion);
    c.drawImage(img,x+(w-img.width*k)/2,y+(h-img.height*k)/2,img.width*k,img.height*k);
  }
  c.restore();
}
function still(v:Scene,area:Area,detail=false,other=false) {
  const focus=other && v.past ? v.film.shots[v.i-1].focus : v.s.focus;
  const layer=other && v.past || v.img;
  if (layer) photo(v.c,layer,area,focus,ease(other?1-v.t:v.t),detail);
}
function darkBand(v:Scene,color=ivory) {
  const {c,w,h,wide}=v;
  shade(c,w,h,'#080e1744','#080d17e6');
  inscription(v,[w*.08,h-(wide?189:238),w*.84,132],color,serif,true);
}

// A short, soft edge of paper between scenes, never an all-white flash.
function pass(c:Ctx,w:number,h:number,t:number,color:string) {
  if (t>=.16) return;
  c.save(); c.globalAlpha=.45*(1-ease(t,0,.16));
  const x=w*ease(t,0,.16);
  polygon(c,[[x-140,0],[x+130,0],[x+30,h],[x-250,h]],color);
  c.restore();
}

// One continuous invitation: an opening gate, paired portraits, a close-up
// through the veil and a folded envelope. The Chinese ceremony folds in red.
function vows(v:Scene) {
  const {w,h,c,s,film,first,end,t,wide}=v;
  const oriental=film.theme==='oriental-romance', capsule=film.theme==='time-capsule';
  const lacquer=oriental?'#84251f':capsule?'#183454':'#613b44';
  const paper=oriental?'#fff0cb':'#faf3e9',edge=oriental?'#e6bb6e':'#dac196';
  const seal=(x:number,y:number,r:number)=>{
    if (oriental) {
      dot(c,lacquer,x,y,r); ring(c,x,y,r-4,edge);
      print(c,'囍',x,y,r*1.15,edge,serif);
    } else if (capsule) {
      ring(c,x,y,r,edge); line(c,edge,2,x,y,x+r*.28,y-r*.56); line(c,edge,2,x,y,x+r*.53,y+r*.17);
      dot(c,edge,x,y,4);
    } else {
      ring(c,x-r*.39,y,r*.68,edge,4,ease(t,0,.45));
      ring(c,x+r*.39,y,r*.68,edge,4,ease(t,.05,.58));
    }
  };
  box(c,paper,0,0,w,h);
  if (end) {
    const fold=ease(t,0,.6);
    polygon(c,[[0,0],[w,0],[w,h*.15],[w/2,h*(.16+.2*fold)],[0,h*.15]],lacquer);
    polygon(c,[[0,h],[w*.5,h*.72],[w,h]],lacquer);
    line(c,gold,2,0,h*.72,w/2,h*.87); line(c,gold,2,w,h*.72,w/2,h*.87);
    dot(c,lacquer,w*.5,h*.337,55); seal(w*.5,h*.337,40);
    inscription(v,[w*.1,h*.55-90,w*.8,180],lacquer,hand);
    return;
  }
  if (first) {
    still(v,[0,0,w,h]); box(c,'#180f1673',0,0,w,h);
    const gate=w*(.43-.37*ease(t,0,.46));
    for (const right of [false,true]) {
      box(c,lacquer,right?w-gate:0,0,gate,h);
      box(c,edge,right?w-gate+8:gate-10,0,2,h);
    }
    seal(w*.5,h*.285,48);
    inscription(v,[w*.11,h*.5-100,w*.78,200],ivory,film.font);
    print(c,oriental?'良  辰  吉  日':capsule?'T I M E    C A P S U L E':'L E T T E R S    /    I    D O',w*.5,h*.72,22,ivory,serif);
    return;
  }
  if (s.kind==='detail' || s.kind==='reveal') {
    still(v,[0,0,w,h],s.kind==='detail');
    const curtain=w*.16*(1-ease(t,0,.35));
    box(c,'#fffcf496',0,0,curtain,h); box(c,'#fffcf496',w-curtain,0,curtain,h);
    darkBand(v); seal(w*.86,h*.15,37);
    return;
  }
  if (s.kind==='spread' && v.past) {
    const top=h*.07,ph=h*(wide?.615:.665),margin=w*.055,gap=17;
    const offset=(1-ease(t,.02,.28))*65;
    for (const k of [0,1]) {
      const fw=w*.5-margin-gap/2;
      const x=margin+(fw+gap)*k,y=top+(k?offset:-offset);
      still(v,[x,y,fw,ph],false,k===0);
      stroke(c,edge,2,[x-5,y-5,fw+10,ph+10]);
    }
    dot(c,lacquer,w/2,top+ph*.52,49); seal(w/2,top+ph*.52,36);
    inscription(v,[margin,h*.75,w-2*margin,h*.2],lacquer,hand);
    return;
  }
  const x=wide?w*.045:w*.09, y=h*.055,pw=wide?w*.53:w*.82,ph=wide?h*.89:h*.635;
  const r=Math.min(pw/2,ph*.49);
  c.save();
  c.beginPath(); c.moveTo(x,y+ph); c.lineTo(x,y+r);
  c.arcTo(x,y,x+r,y,r); c.lineTo(x+pw-r,y); c.arcTo(x+pw,y,x+pw,y+r,r);
  c.lineTo(x+pw,y+ph); c.closePath(); c.clip();
  still(v,[x,y,pw,ph]); c.restore();
  const mid=wide?w*.78:w*.5;
  seal(mid,wide?h*.28:h*.72,wide?43:30);
  inscription(v,wide?[w*.616,h*.37,w*.335,h*.32]:[w*.085,h*.762,w*.83,h*.18],lacquer,hand);
  line(c,gold,2,mid-36,wide?h*.74:h*.94,mid+36,wide?h*.74:h*.94);
}

// The binding and registration rules stay fixed while prints roll in and out.
function yearbook(v:Scene) {
  const {w,h,c,s,film,first,end,t,wide,i}=v;
  const blue='#173449', paper='#f4f0de',rust='#c14c2b';
  box(c,paper,0,0,w,h);
  for (let y=34;y<h;y+=34) line(c,'#4583872c',1,0,y,w,y);
  const margin=wide?65:53;
  box(c,blue,0,0,margin,h);
  for (let y=46;y<h;y+=78) {
    dot(c,'#0c2030',margin-20,y,10); line(c,'#becfc4',6,margin-20,y,margin+17,y);
  }
  if (first) {
    const off=74*(1-ease(t,.02,.36));
    still(v,[margin+24,36+off,w-margin-54,h*.56]);
    box(c,blue,margin,h*.61,w-margin,h*.39);
    print(c,'Y E A R B O O K    /    '+pad(film.shots.length-2),w*.5+20,h*.67,21,'#f0ba74');
    inscription(v,[margin+38,h*.695,w-margin-76,h*.235],ivory,serif);
    return;
  }
  if (end) {
    const x=(w+margin)/2;
    stroke(c,blue,3,[margin+30,30,w-margin-60,h-60]);
    ring(c,x,h*.29,59,blue,3,ease(t,0,.4));
    print(c,film.theme==='honor-certificate'?'荣':'毕',x,h*.29,57,blue,hand);
    inscription(v,[margin+42,h*.415,w-margin-84,h*.27],blue,hand);
    line(c,rust,4,w*.25,h*.712,mix(w*.25,w*.8,ease(t,.1,.62)),h*.688);
    return;
  }
  if (s.kind==='reveal') {
    still(v,[margin,0,w-margin,h]);
    const band=s.focus[1]>.6?0:h*.72;
    box(c,blue,margin,band,w-margin,h*.28);
    inscription(v,[margin+34,band+h*.047,w-margin-68,h*.19],ivory,sans,true);
    return;
  }
  const left=margin+34, right=w-36;
  const top=wide?92:113;
  print(c,'C L A S S    /    A R C H I V E',left+155,top*.50,18,blue);
  print(c,pad(i),right-45,top*.5,48,rust,mono);
  line(c,blue,3,left,top-9,right,top-9);
  const height=h*(wide?.555:.575);
  if (s.kind==='spread' && v.past) {
    const split=wide?.40:.5;
    const splitX=left+(right-left)*split;
    still(v,[left,top+16,splitX-left-10,height-12],false,true);
    const drop=80*(1-ease(t,.03,.31));
    still(v,[splitX+10,top+drop+16,right-splitX-10,height-12]);
    box(c,rust,splitX-35,top+height*.5,70,38);
    print(c,'&',splitX,top+height*.5+19,25,ivory,serif);
  } else {
    const col=wide?w*.19:0;
    still(v,[left,top+15,right-left-col,height],s.kind==='detail');
    if (wide) {
      print(c,pad(i),right-col*.45,top+height*.40,128,blue,serif);
      print(c,'/    '+pad(film.shots.length-2),right-col*.46,top+height*.66,29,rust);
    }
  }
  inscription(v,[left,h*.737,right-left,h*.20],blue,hand,true);
  const underline=right-175;
  line(c,rust,3,underline,h*.953,mix(underline,right,ease(t,.13,.55)),h*.938);
}

// The desk changes with the object collected: a record sleeve, folded notebook,
// or a small photo in a conversation. No contacts or dates come from the album.
function journal(v:Scene) {
  const {w,h,c,s,film,first,end,t,wide,i}=v;
  const record=film.theme==='vinyl-record', phone=film.theme==='pocket-memory-os';
  const book=film.theme==='magic-book', quiet=film.theme==='kyoto-minimal';
  const bg=record?'#183642':phone?'#dce8eb':quiet?'#e8e9db':'#eee1c6';
  const text=record?ivory:phone?'#15394e':'#3b392e';
  const accent=record?'#ffbd66':phone?'#197366':'#a9563f';
  box(c,bg,0,0,w,h);
  if (!record && !phone && !quiet) {
    for (let x=0;x<w;x+=38) line(c,'#95774023',1,x,0,x,h);
    for (let y=0;y<h;y+=38) line(c,'#95774023',1,0,y,w,y);
  }
  if (book) {
    box(c,'#fff9ee',w*.035,h*.045,w*.93,h*.91);
    line(c,'#58483255',4,w*.5,h*.045,w*.5,h*.96);
    box(c,'#a8553c',w*.8,0,39,132);
  }
  const disc=(x:number,y:number,r:number)=>{
    dot(c,'#17181a',x,y,r);
    for (let j=1;j<17;j++) ring(c,x,y,r*(.41+.034*j),'#e7d5b22c',1.7);
    dot(c,accent,x,y,r*.37); dot(c,bg,x,y,r*.061);
    const a=t*Math.PI*1.7;
    line(c,ink,4,x+Math.cos(a)*r*.13,y+Math.sin(a)*r*.13,x+Math.cos(a)*r*.32,y+Math.sin(a)*r*.32);
  };
  if (end) {
    if (record) disc(w*.5,h*.32,116);
    else {
      line(c,accent,4,w*.33,h*.33,w*.67,h*.33);
      dot(c,accent,w*.5,h*.33,11);
    }
    inscription(v,[w*.11,h*.425,w*.78,h*.25],text,hand);
    print(c,record?'SIDE  B  /  FIN':'•    •    •',w*.5,h*.78,27,accent);
    return;
  }
  if (phone) {
    const margin=w*.095;
    box(c,'#163748',margin-14,h*.054,w-2*margin+28,h*.857);
    still(v,[margin,h*.075,w-2*margin,h*.607],s.kind==='detail');
    const y=h*.64+43*(1-ease(t,.02,.26));
    c.beginPath(); c.roundRect(w*.18,y,w*.75,h*.235,24); c.fillStyle='#eefbed'; c.fill();
    polygon(c,[[w*.89,y+44],[w*.96,y+47],[w*.89,y+61]],'#eefbed');
    inscription(v,[w*.22,y+h*.017,w*.665,h*.2],text,sans,true);
    return;
  }
  if (!first && s.kind==='detail' && !record) {
    still(v,[0,0,w,h],true);
    const offset=mix(34,0,ease(t,0,.23));
    box(c,'#fff8e8ed',w*.08,h*.696+offset,w*.84,h*.232);
    inscription(v,[w*.112,h*.72+offset,w*.776,h*.188],text,hand,true);
    return;
  }
  const printCard=([x,y,pw,ph]:Area,turn:number,old=false)=>{
    c.save(); c.translate(x+pw/2,y+ph/2+36*(1-ease(t,0,.29)));
    c.rotate(turn); c.translate(-pw/2,-ph/2);
    box(c,'#2a2b2235',6,8,pw,ph); box(c,'#fffdf6',0,0,pw,ph);
    still(v,[12,12,pw-24,ph-42],false,old);
    if (!record && !quiet) box(c,'#d2ab6abf',pw*.31,-12,pw*.38,29);
    c.restore();
  };
  if (wide && s.kind!=='spread') {
    if (record) disc(w*.496,h*.46,h*.365);
    const width=record?w*.396:w*.5;
    printCard([w*.065,h*.105,width,h*.78],quiet?0:-.054);
    const lx=record?w*.706:w*.61, span=w*.945-lx;
    inscription(v,[lx,h*.345,span,h*.315],text,hand,true);
    line(c,accent,3,lx,h*.713,lx+span*ease(t,.02,.47),h*.71);
  } else {
    if (record) disc(w*.545,h*.313,Math.min(w*.39,h*.292));
    if (s.kind==='spread' && v.past) {
      printCard([w*.062,h*.094,w*.467,h*.53],-.073,true);
      printCard([w*.471,h*.158,w*.462,h*.551],.076);
    } else printCard([w*.11,h*(record?.19:.073),w*.78,h*(record?.49:.61)],quiet?0:-.036);
    inscription(v,[w*.083,h*.738,w*.834,h*.193],text,hand);
  }
  print(c,record?'SIDE  A  /  '+pad(i):first?'P R O L O G U E':'N O T E    '+pad(i),w*.5,h*.046,18,accent,mono);
}

// A tickets-and-windows travel film. The rails pass the moving carriage;
// arrival opens out into a postcard with a perforated paper edge.
function voyage(v:Scene) {
  const {c,w,h,s,t,wide,end,first,i}=v;
  const ocean='#123f46',chalk='#fff6d8',sun='#ed7842';
  box(c,ocean,0,0,w,h);
  if (end) {
    const x=w*.09,pw=w*.82;
    box(c,chalk,x,h*.27,pw,h*.46);
    for (let y=h*.29;y<h*.72;y+=28) {
      dot(c,ocean,x,y,6); dot(c,ocean,x+pw,y,6);
    }
    inscription(v,[x+40,h*.36,pw-80,h*.27],ocean,hand);
    line(c,sun,4,x+33,h*.68,x+pw-33,h*.68);
    dot(c,ocean,mix(x+33,x+pw-33,ease(t,0,.77)),h*.68,11);
    return;
  }
  if (first || s.kind==='reveal') {
    const margin=(first?.18:.095)*h*(1-ease(t,.03,.48));
    c.save(); c.beginPath(); c.roundRect(0,margin,w,h-2*margin,margin*.32); c.clip();
    still(v,[0,0,w,h]);
    const pillar=w*(1.38*t-.22);
    box(c,'#052d38b0',pillar,0,20,h); box(c,'#ffefd655',pillar+20,0,4,h);
    c.restore();
    shade(c,w,h,'#0a243a66','#041b23ed');
    inscription(v,[w*.075,h*.63,w*.85,h*.25],chalk,serif,true);
    const x=w*.08;
    line(c,chalk,2,x,h*.895,w-x,h*.895);
    dot(c,sun,mix(x,w-x,ease(t)),h*.895,10);
    return;
  }
  if (s.kind==='spread' && v.past) {
    const split=(wide?w:h)*(.43+.092*ease(t));
    if (wide) {
      still(v,[28,28,split-36,h*.68],false,true);
      still(v,[split+6,28,w-split-34,h*.68]);
    } else {
      still(v,[28,28,w-56,split*.8-26],false,true);
      still(v,[28,split*.8+14,w-56,h*.715-split*.8]);
    }
    inscription(v,[w*.08,h*.751,w*.84,h*.19],chalk,sans,true);
  } else if (s.kind==='chapter') {
    const offset=(1-ease(t,0,.25))*67;
    box(c,chalk,0,0,w,h);
    if (wide) {
      still(v,[20,20,w*.615,h-40]);
      for (let y=37;y<h;y+=25) dot(c,ocean,w*.665,y,2.5);
      print(c,'PASS  /  '+pad(i),w*.82,h*.26,24,sun);
      inscription(v,[w*.702,h*.36,w*.248,h*.32],ocean,serif,true);
      box(c,sun,w*.7,h*.735+offset,w*.25,6);
    } else {
      still(v,[25,25,w-50,h*.63]);
      for (let x=29;x<w;x+=25) dot(c,ocean,x,h*.69,2.4);
      print(c,'PASS   /   '+pad(i),w*.5,h*.732,24,sun);
      inscription(v,[w*.09,h*.76,w*.82,h*.174],ocean);
    }
  } else {
    still(v,[0,0,w,h],true); darkBand(v);
    c.save(); c.translate(w*.81,h*.15); c.rotate(-.14);
    ring(c,0,0,63,chalk,3); ring(c,0,0,50,chalk);
    print(c,pad(i),0,0,44,chalk); c.restore();
  }
}

// Documentary layouts use the source photograph at two scales: a detail, then
// the whole page. Newsprint and darkroom editions keep their own binding marks.
function editorial(v:Scene) {
  const {w,h,c,s,film,first,end,t,wide,i}=v;
  const news=film.theme==='vintage-gazette',darkroom=film.theme==='film-darkroom';
  const collector=film.theme==='holo-collector' || film.theme==='orbit-3d';
  const bg=news?'#eee6d2':darkroom?'#200f0b':collector?'#14112d':'#f8f7f3';
  const fg=darkroom||collector?ivory:ink;
  const accent=news?'#912f29':darkroom?'#ff9067':collector?'#83eccc':'#e5472b';
  box(c,bg,0,0,w,h);
  const mast=news?'拾 光 特 刊':darkroom?'NEGATIVE   /   35 MM':collector?'P R O O F   /   S E T':'PHOTO   /   ESSAY';
  if (end) {
    line(c,accent,11,w*.076,h*.315,mix(w*.08,w*.92,ease(t,0,.55)),h*.315);
    inscription(v,[w*.08,h*.38,w*.84,h*.25],fg,serif,true);
    line(c,fg,2,w*.08,h*.70,w*.92,h*.70);
    print(c,'END    /    '+pad(film.shots.length-2),w*.5,h*.776,24,fg);
    return;
  }
  if (first || s.kind==='detail') {
    still(v,[0,0,w,h],!first);
    const y=h*.676+38*(1-ease(t,0,.23));
    box(c,bg,0,y,w,h-y);
    box(c,accent,w*.087,y-9,w*.185,12);
    box(c,bg,w*.085,h*.077,279,54);
    print(c,mast,w*.085+139,h*.077+27,21,fg,news?serif:mono);
    inscription(v,[w*.088,y+10,w*.824,h*.239],fg,news?serif:sans,true);
    return;
  }
  if (collector) {
    const drift=w*.5*(1-ease(t,.1,.7));
    for (let j=0;j<22;j++) {
      line(c,'#9acbe241',2,w*.06,92,w*j/14+drift,h);
    }
    const x=w*.12,y=h*.085;
    stroke(c,accent,3,[x-11,y-11,w*.76+22,h*.596+22]);
    still(v,[x,y,w*.76,h*.596]);
    inscription(v,[w*.1,h*.73,w*.8,h*.2],fg,sans);
    return;
  }
  const gutter=wide?62:46;
  if (darkroom) {
    for (let y=0;y<h;y+=42) {
      box(c,'#f4b484',10,y+8,18,20); box(c,'#f4b484',w-28,y+8,18,20);
    }
  }
  const top=h*.145, fw=w-gutter*2, ph=h*.546;
  print(c,mast,gutter+142,top*.48,news?31:21,fg,news?serif:mono);
  print(c,'Nº   '+pad(i),w-gutter-68,top*.48,24,accent,mono);
  line(c,fg,news?6:2,gutter,top-16,w-gutter,top-16);
  if (news) line(c,fg,1,gutter,top-8,w-gutter,top-8);
  if (s.kind==='spread' && v.past) {
    const firstWidth=fw*(.316+.138*ease(t));
    still(v,[gutter,top,firstWidth-6,ph],false,true);
    still(v,[gutter+firstWidth+6,top,fw-firstWidth-6,ph]);
  } else if (s.kind==='reveal') {
    still(v,[gutter,top,fw,ph]);
    box(c,bg,gutter+fw*ease(t,0,.28),top,fw*(1-ease(t,0,.28)),ph);
  } else {
    still(v,[gutter,top,fw*.75,ph]);
    still(v,[gutter+fw*.765,top,fw*.235,ph*.68],true);
    print(c,pad(i),gutter+fw*.88,top+ph*.848,wide?104:67,fg,serif);
  }
  inscription(v,[gutter,h*.712,fw,h*.203],fg,news?serif:sans,true);
  line(c,fg,2,gutter,h*.939,w-gutter,h*.939);
  box(c,accent,gutter,h*.934,fw*ease(t)*.43,7);
}

export function paintStoryNote(c:Ctx,film:Film,i:number,t:number) {
  const s=film.shots[i], w=film.width, h=film.height;
  if (i===film.shots.length-1) {
    const pale=film.cut==='yearbook' || (film.cut==='journal' && film.theme!=='vinyl-record')
      || (film.cut==='editorial' && !['film-darkroom','holo-collector','orbit-3d'].includes(film.theme)) || film.cut==='comic' || film.cut==='atlas';
    words(c,s.line,[w*.08,h*.877,w*.84,h*.066],23,pale?ink:ivory,sans,1);
    return;
  }
  const high=film.cut==='atlas' && w<h;
  const y=high?h*.061:h-(w>h?171:226);
  c.save(); c.globalAlpha=ease(t,0,.16);
  const bg=film.cut==='comic'?'#161316f2':'#0d151ce0';
  const x=w*.072, width=w*.856;
  box(c,bg,x,y,width,138);
  box(c,film.cut==='comic'?'#ffcd2b':'#fff3d8',x,y,7,138);
  words(c,s.heading,[x+25,y+8,width-50,47],33,ivory,sans,1,true);
  words(c,s.line,[x+25,y+(s.heading?53:12),width-50,s.heading?76:110],27,ivory,sans,2,true);
  c.restore();
}

export function essayCut(film:Film,i:number,img?:Layer,past?:Layer):FilmPainter {
  const {width:w,height:h,cut,shots}=film;
  const render=cut==='vows'?vows:cut==='yearbook'?yearbook:cut==='journal'?journal:cut==='voyage'?voyage:editorial;
  return (c,t)=>{
    c.save();
    render({c,w,h,film,i,t,s:shots[i],wide:w>h,img,past,first:i===0,end:i===shots.length-1});
    if (i>0 && (cut==='yearbook'||cut==='journal')) pass(c,w,h,t,mist);
    c.restore();
  };
}

export function paintCredits(c:Ctx,film:Film) {
  const {width:w,height:h,credits}=film;
  c.save(); box(c,ink,0,0,w,h);
  const x=w*.074, span=w-2*x, titleY=h*.07;
  words(c,'图像鸣谢   /   PHOTOGRAPHS',[x,titleY,span,50],30,ivory,sans,1,true);
  const step=Math.min(h*.61/credits.length,h*.22);
  const top=h*.50-step*credits.length/2;
  credits.forEach((credit,i)=>{
    const y=top+i*step;
    line(c,'#bfa37d99',1,x,y,w-x,y);
    words(c,credit.work,[x,y+3,span,step*.43],24,ivory,sans,2,true);
    words(c,credit.source,[x,y+step*.43,span,step*.54],21,'#ded5bf',mono,3,true);
  });
  words(c,'CC BY 2.0   /   画面经裁切、缩放及排版',[x,h*.825,span,40],23,ivory,sans,1,true);
  words(c,'https://creativecommons.org/licenses/by/2.0/',[x,h*.879,span,40],21,'#ded5bf',mono,1,true);
  c.restore();
}

// Shared layout primitives keep the same focal-point and CJK margins in travel cuts.
export type { Scene };
export { still, ring, words, inscription, stroke };
