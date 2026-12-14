import type { Film } from './filmFrames';

export type Ctx = CanvasRenderingContext2D;
export type Layer = HTMLCanvasElement;
type Point = [number,number];
export type FilmPainter = (ctx:Ctx,phase:number,opacity:number)=>void;
const ink='#17151d', yellow='#ffcf39', coral='#ff5143';
const pine='#103e35', cream='#faf2d9', orange='#e65b30';
const sans='"Segoe UI","Microsoft YaHei",sans-serif', mono='"Cascadia Mono",Consolas,monospace';
export const pad=(n:number)=>String(n).padStart(2,'0');
export const clamp=(t:number)=>Math.min(1,Math.max(0,t));
export const ease=(t:number,a=0,b=1)=>.5-.5*Math.cos(Math.PI*clamp((t-a)/(b-a)));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

function surface(w:number,h:number) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const c=canvas.getContext('2d');
  if (!c) throw Error('当前设备无法绘制画面。');
  return c;
}
export function preparePhoto(image:HTMLImageElement,filter:string) {
  const w=image.naturalWidth,h=image.naturalHeight;
  const scale=Math.min(1,1680/Math.max(w,h),Math.sqrt(1440000/(w*h)));
  const c=surface(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
  c.filter=filter; c.drawImage(image,0,0,c.canvas.width,c.canvas.height);
  return c.canvas;
}
export function box(c:Ctx,color:string,x:number,y:number,w:number,h:number) {
  c.fillStyle=color; c.fillRect(x,y,w,h);
}
export function line(c:Ctx,color:string,width:number,a:number,b:number,x:number,y:number) {
  c.strokeStyle=color; c.lineWidth=width;
  c.beginPath(); c.moveTo(a,b); c.lineTo(x,y); c.stroke();
}
export function dot(c:Ctx,color:string,x:number,y:number,r:number) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=color; c.fill();
}
export function polygon(c:Ctx,points:Point[],fill?:string) {
  c.beginPath(); c.moveTo(...points[0]);
  for (let i=1;i<points.length;i++) c.lineTo(...points[i]);
  c.closePath();
  if (fill) { c.fillStyle=fill; c.fill(); }
}
const mutedText = new WeakSet<Ctx>();
export const copyHidden=(ctx:Ctx)=>mutedText.has(ctx);
export function withoutCopy(ctx:Ctx,paint:FilmPainter,phase:number) {
  mutedText.add(ctx);
  try { paint(ctx,phase,1); }
  finally { mutedText.delete(ctx); }
}

export function print(c:Ctx,s:string,x:number,y:number,size:number,color:string,font=mono) {
  if (copyHidden(c)) return;
  c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=color;
  c.font='bold '+size+'px '+font; c.fillText(s,x,y);
}
// Fit one or two lines without changing the content of short titles, even in portrait.
function headline(c:Ctx,text:string,y:number,space:number,color:string,font:string) {
  const chars=Array.from(text.slice(0,220).replace(/\s+/g,' '));
  let size=68;
  while (size>38) {
    c.font='bold '+size+'px '+font;
    if (c.measureText(chars.join('')).width<=space) break;
    size-=3;
  }
  const lines=[''];
  for (const ch of chars) {
    if (c.measureText(lines.at(-1)+ch).width>space) {
      if (lines.length===2) {
        lines[1]=Array.from(lines[1]).slice(0,-2).join('')+'…'; break;
      }
      lines.push(ch);
    } else lines[lines.length-1]+=ch;
  }
  lines.forEach((s,i)=>print(c,s,c.canvas.width/2,y+(i-(lines.length-1)/2)*size*1.21,size,color,font));
}
function photo(c:Ctx,image:Layer,x:number,y:number,w:number,h:number,zoom=1,pan=.5,tilt=.5) {
  if (w<1 || h<1) return;
  const k=Math.max(w/image.width,h/image.height)*zoom;
  const iw=image.width*k, ih=image.height*k;
  c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
  c.drawImage(image,x+(w-iw)*pan,y+(h-ih)*tilt,iw,ih);
  c.restore();
}
export function shade(c:Ctx,w:number,h:number,top:string,bottom:string) {
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,top); g.addColorStop(.45,'#00000000'); g.addColorStop(1,bottom);
  c.fillStyle=g; c.fillRect(0,0,w,h);
}

// DUET. Two clocks run in opposite directions. The boundary reveals the second
// exposure, sweeps it full-frame, then returns to a paired print for the last beat.
function duet(c:Ctx,film:Film,index:number,layers:Layer[],phase:number) {
  const {width:w,height:h,shots,sections,font}=film, wide=w>h;
  const s=shots[index], t=(s.part+phase)/s.parts;
  const warm='#ffe3b3', cool='#b7dff3', dark='#0e1b2b';
  box(c,dark,0,0,w,h);
  if (s.text) {
    if (layers.length) {
      photo(c,layers[0],0,0,w,h,1.15-.12*ease(t));
      box(c,dark+'86',0,0,w,h);
    }
    const pivot=w*(.38+.25*ease(t));
    box(c,'#75aec92b',0,0,pivot,h); box(c,'#f7a06528',pivot,0,w-pivot,h);
    line(c,warm,2,pivot,0,pivot,h*.315);
    line(c,warm,2,pivot,h*.69,pivot,h);
    dot(c,warm,pivot,h*.315,5); dot(c,warm,pivot,h*.69,5);
    print(c,index?'A F T E R  /  I M A G E':'D O U B L E  /  E X P O S U R E',w/2,h*.372,20,cool);
    headline(c,s.text,h*.5+22*(1-ease(t,0,.44)),w*.86,'#fffaf1',font);
    print(c,index?'◇  F I N  ◇':pad(sections)+'    /    D I P T Y C H',w/2,h*.63,20,warm);
    return;
  }
  const edge=(1-.52*ease(t,.08,.35)+.1*ease(t,.35,.46)-.58*ease(t,.46,.61)+.5*ease(t,.66,.83));
  const a=Math.round((wide?w:h)*edge), b=(wide?w:h)-a;
  const first=layers[0], second=layers[1] || first;
  const [ax,ay]=shots[index-s.part].focus,[bx,by]=shots[index-s.part+s.parts-1].focus;
  photo(c,first,0,0,wide?a:w,wide?h:a,1+.1*t,clamp(ax-.02+.06*t),ay);
  photo(c,second,wide?a:0,wide?0:a,wide?b:w,wide?h:b,(layers[1]?1.15:1.7)-.12*t,clamp(bx+.06-.06*t),by);
  shade(c,w,h,'#08152ac7','#071426cb');
  if (wide) {
    line(c,warm,4,a,0,a,h); dot(c,warm,a,h/2,15); dot(c,dark,a,h/2,9);
  } else {
    line(c,warm,4,0,a,w,a); dot(c,warm,w/2,a,15); dot(c,dark,w/2,a,9);
  }
  if (a>112) {
    box(c,cool,34,34,54,54); print(c,'A',61,61,30,dark);
  }
  if (b>112) {
    const y=wide?34:h-118;
    box(c,warm,w-88,y,54,54); print(c,layers[1]?'B':'×',w-61,y+27,30,dark);
  }
  print(c,'D U O    '+pad(s.section+1)+'   /   '+pad(sections),w/2,60,19,cream);
  const n=40;
  for (let i=0;i<=n;i++) {
    const x=w*(.12+.76*i/n);
    line(c,i/n<t?warm:'#ffffff88',2,x,h-34,x,h-(i%5?41:50));
  }
  const x=w*(.12+.76*t);
  polygon(c,[[x-7,h-59],[x+7,h-59],[x,h-51]],warm);
}

// COMIC. Each page begins as a splash. The first panel retracts to make room
// for a second, then the third cuts diagonally across the page. Nothing is a clip.
function inkPaper() {
  const c=surface(18,18);
  box(c,yellow,0,0,18,18); dot(c,'#9f480249',5,5,3.2); dot(c,'#9f480249',14,14,3.2);
  return c.canvas;
}
function burst(c:Ctx,x:number,y:number,r:number,turn:number) {
  const points:Point[]=[];
  for (let i=0;i<26;i++) {
    const a=i*Math.PI/13+turn;
    const size=i%2 ? r*.63 : r*(1+.1*Math.sin(7*a));
    points.push([x+Math.cos(a)*size,y+Math.sin(a)*size]);
  }
  polygon(c,points,coral); c.strokeStyle=ink; c.lineWidth=6; c.stroke();
}
function comic(c:Ctx,film:Film,index:number,layers:Layer[],phase:number,paper:Layer) {
  const {width:w,height:h,shots,sections,font}=film, wide=w>h;
  const s=shots[index], u=s.part+phase;
  const bg=c.createPattern(paper,'repeat');
  c.fillStyle=bg || yellow; c.fillRect(0,0,w,h);
  const launch=ease(phase,0,.23);
  if (s.text) {
    if (layers[0]) {
      c.save();
      polygon(c,[[24,36],[w-28,18],[w-38,h*.76],[30,h*.9]],ink); c.clip();
      photo(c,layers[0],0,0,w,h,1.15-.14*ease(phase));
      c.restore();
    } else {
      burst(c,w*.5,h*.5,Math.min(w,h)*.55,phase*.14);
    }
    c.save(); c.translate(w*.5,h*.54); c.rotate(-.077);
    c.translate(-w*.5,-h*.5); c.translate((1-launch)*-w*.19,0);
    box(c,ink,30,h*.5-89,w-46,218);
    box(c,'#fff9ee',28,h*.5-104,w-60,213);
    box(c,ink,28,h*.5-104,w-60,7); box(c,ink,28,h*.5-104,7,218);
    box(c,coral,62,h*.5-139,209,59);
    print(c,index?'THE END':'ISSUE  01',166,h*.5-109,30,ink);
    headline(c,s.text,h*.5+8,w*.82,ink,font);
    c.restore();
    burst(c,w*.83,h*.78,79+7*ease(phase),phase*.2);
    print(c,index?'!!':'!',w*.83,h*.78,62,'white',sans);
    return;
  }
  const second=s.parts>1 ? ease(u,.81,1.18) : 0;
  const third=s.parts>2 ? ease(u,1.84,2.19) : 0;
  const left=27,right=w-30,top=70,bottom=h-31;
  const X=mix(right+25,w*.55,wide?second:third), Y=mix(bottom+25,h*(wide?.445:.47),wide?third:second);
  const dx=(wide?second:third)*44, dy=(wide?third:second)*26;
  // A small bleed lets the incoming panel travel in from off-page with no black gaps.
  const panel=(i:number,pts:Point[])=>{
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys),pw=Math.max(...xs)-x,ph=Math.max(...ys)-y;
    if (pw<12 || ph<12) return;
    c.save(); c.translate(5,7); polygon(c,pts,ink); c.restore();
    c.save(); polygon(c,pts); c.clip();
    const age=clamp(u-i), zoom=1+.15*(1-ease(age,0,.29))+.065*age;
    const [fx,fy]=shots[index-s.part+i].focus;
    photo(c,layers[i],x,y,pw,ph,zoom,clamp(fx+.05-.1*age),wide && i===2 ? clamp(fy+.15*ease(age)) : fy);
    c.restore();
    polygon(c,pts); c.strokeStyle=ink; c.lineWidth=9; c.stroke();
    if (pw>175 && ph>108) {
      const nx=pts[0][0]+44, ny=pts[0][1]+33;
      box(c,ink,nx-44,ny-33,88,66);
      print(c,pad(index-s.part+i),nx,ny-1,30,'#fff8eb');
    }
  };
  const X1=Math.min(right,X+dx-12), X2=Math.min(right,X-dx-12);
  const Y1=Math.min(bottom,Y+dy-13), Y2=Math.min(bottom,Y-dy-13);
  if (wide) {
    panel(0,[[left,top],[X1,top],[X2,(Y1+Y2)/2],[left,Y1]]);
    if (second>.025 && X+dx+12<right-6) panel(1,[[X+dx+12,top],[right,top],[right,Y2],[X-dx+12,(Y1+Y2)/2]]);
    if (third>.025) panel(2,[[left,Y+dy+13],[right,Y-dy+13],[right,bottom],[left,bottom]]);
  } else {
    panel(0,[[left,top],[right,top],[right,Y2],[left,Y1]]);
    if (second>.025) panel(1,[[left,Y+dy+13],[X1,mix(Y-dy,Y,third)+13],[X2,bottom],[left,bottom]]);
    if (third>.025 && X+dx+12<right-6) panel(2,[[X+dx+12,Y+13],[right,Y-dy+13],[right,bottom],[X-dx+12,bottom]]);
  }
  print(c,'S T O R Y B O A R D',148,34,21,ink);
  print(c,'PAGE   '+pad(s.section+1)+' / '+pad(sections),w-134,34,21,ink);
  const pulse=1-ease(phase,.12,.44);
  if (pulse>0) {
    c.save(); c.globalAlpha=pulse;
    for (let i=0;i<14;i++) {
      const y=h*(.14+.062*i), len=(i%3+1)*43*pulse;
      const x=i%2?0:w, tip=x+(i%2?len:-len);
      polygon(c,[[x,y-8],[tip,y+(h/2-y)*.17],[x,y+7]],ink);
    }
    c.restore();
  }
  if (phase>.14 && s.part===s.parts-1) {
    const bx=wide?w*.82:w*.76, by=wide?h*.68:h*.55;
    const size=ease(phase,.14,.30);
    c.save(); c.translate(bx,by); c.scale(size,size); c.rotate(.13);
    burst(c,0,0,64,-.15*phase); print(c,'!',0,0,60,'white',sans); c.restore();
  }
}

// ATLAS. The route is diagrammatic and strictly ordinal. The rail follows the
// viewer through the film, and a new station only arrives when its group changes.
function compass(c:Ctx,x:number,y:number,r:number,turn:number) {
  c.save(); c.translate(x,y);
  dot(c,cream,0,0,r); dot(c,pine,0,0,r-3); dot(c,cream,0,0,r-5);
  for (let i=0;i<24;i++) {
    line(c,pine,i%6?1:2,0,r-7,0,r-(i%6?12:17)); c.rotate(Math.PI/12);
  }
  c.rotate(turn);
  polygon(c,[[-r*.18,0],[0,-r*.75],[r*.18,0]],orange);
  polygon(c,[[-r*.18,0],[0,r*.75],[r*.18,0]],pine);
  dot(c,cream,0,0,4); c.restore();
}
function topoPaper(w:number,h:number) {
  const c=surface(w,h);
  box(c,cream,0,0,w,h);
  for (let i=0;i<w;i+=42) line(c,'#53674423',1,i,0,i,h);
  for (let i=0;i<h;i+=42) line(c,'#53674423',1,0,i,w,i);
  for (const [x,y] of [[.03,.22],[.82,.8],[.95,.01],[.15,.9]]) {
    c.strokeStyle='#78936a44'; c.lineWidth=1.5;
    for (let i=1;i<20;i++) {
      c.beginPath(); c.ellipse(w*x,h*y,16*i,26*i,-.45+i*.014,0,2*Math.PI); c.stroke();
    }
  }
  return c.canvas;
}
function atlas(c:Ctx,film:Film,index:number,layers:Layer[],phase:number,paper:Layer) {
  const {width:w,height:h,shots,sections,font}=film, wide=w>h;
  const s=shots[index], stop=s.section;
  c.drawImage(paper,0,0);
  if (s.text) {
    if (layers[0]) {
      photo(c,layers[0],0,0,w,h,1.06+.06*phase,.43+.14*phase);
      box(c,pine+'66',0,0,w,h);
    }
    const mid=h*.54;
    box(c,pine,0,mid-123,w,246);
    line(c,cream,2,0,mid-114,w,mid-114); line(c,cream,2,0,mid+114,w,mid+114);
    const y=mid-127;
    compass(c,w/2,y,59,-1.1+1.65*ease(phase,0,.75));
    headline(c,s.text,mid+3,w*.85,cream,font);
    print(c,index?'E N D   O F   L I N E':'F I E L D   N O T E S    /    '+pad(sections),w/2,mid+83,19,cream);
    const x=mix(0,w,ease(phase,0,.87));
    line(c,orange,7,0,mid+122,x,mid+122); dot(c,orange,x,mid+122,14);
    return;
  }
  const arrival=s.part===0 ? ease(phase,.14,.47) : 1;
  const span=wide ? w : h;
  const rail=span*mix(.345,.125,arrival);
  const extent=wide?h:w;
  const z=s.part===0 ? ease(phase,.02,.37) : 1;
  const focus=stop-(stop?1-z:0);
  // A moving window keeps stop numbers legible on long trips.
  const step=extent*.205;
  const point=(at:number):Point=>{
    const offset=rail*(.5+.20*(1-arrival)*Math.sin(at*2.65));
    const along=extent/2+(at-focus)*step;
    return wide?[offset,along]:[along,h-offset];
  };
  const start=Math.floor(focus)-3,end=start+7;
  for (let i=start;i<end;i++) {
    const [x,y]=point(i), [a,b]=point(i+1);
    line(c,'#184f4966',5,x,y,a,b);
    const f=clamp(focus-i);
    if (f) line(c,orange,6,x,y,mix(x,a,f),mix(y,b,f));
  }
  for (let i=start;i<=end;i++) {
    if (i<0 || i>=sections) continue;
    const [x,y]=point(i);
    const r=mix(23,36,1-clamp(Math.abs(i-focus)));
    dot(c,cream,x,y,r+4); dot(c,i===stop?orange:pine,x,y,r);
    print(c,pad(i+1),x,y,Math.round(r*.83),cream);
  }
  const left=Math.floor(focus), f=focus-left;
  const [px,py]=point(left), [qx,qy]=point(left+1);
  if (z<1) dot(c,orange,mix(px,qx,f),mix(py,qy,f),11);
  const x=wide?rail:0, pw=w-x, ph=wide?h:h-rail;
  box(c,pine,x-8,0,pw+8,ph+8);
  photo(c,layers[0],x,0,pw,ph,1.11-.09*ease(phase),clamp(s.focus[0]-.06+.12*phase),s.focus[1]);
  c.save(); c.beginPath(); c.rect(x,0,pw,ph); c.clip();
  shade(c,w,ph,'#00000000','#0a2928b0'); c.restore();
  const tx=x+27, ty=ph-113+29*(1-ease(phase,0,.26));
  box(c,cream,tx,ty,250,83); box(c,orange,tx,ty,10,83);
  print(c,'S T O P   '+pad(stop+1),tx+130,ty+26,26,pine);
  print(c,'FRAME    '+pad(s.part+1)+' / '+pad(s.parts),tx+130,ty+58,18,pine);
  compass(c,w-83,76,47,.34+.6*(1-arrival)+Math.sin(phase*4)*.10);
}

export function makeCut(film:Film,index:number,layers:Layer[]):FilmPainter {
  const paper=film.cut==='comic' ? inkPaper() : film.cut==='atlas' ? topoPaper(film.width,film.height) : null;
  return (ctx,t)=>{
    ctx.save();
    if (film.cut==='duet') duet(ctx,film,index,layers,t);
    if (film.cut==='comic') comic(ctx,film,index,layers,t,paper!);
    if (film.cut==='atlas') atlas(ctx,film,index,layers,t,paper!);
    ctx.restore();
  };
}
