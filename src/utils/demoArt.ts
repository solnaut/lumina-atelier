type Context = CanvasRenderingContext2D;

function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function paintScene(ctx: Context, width: number, height: number, scene: number) {
  const r = random(1294 + scene * 97);
  const w = 1000, h = height / width * w;
  ctx.save();
  ctx.scale(width / w, height / h);
  const gradient = (colors: string[], y = 0, stop = h) => {
    const paint = ctx.createLinearGradient(0, y, 0, stop);
    colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
    return paint;
  };
  const rect = (x: number, y: number, ww: number, hh: number, color: string | CanvasGradient) => {
    ctx.fillStyle = color; ctx.fillRect(x, y, ww, hh);
  };
  const ellipse = (x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, a = 0) => {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  };
  const line = (points: number[][], color: string, weight = 1) => {
    ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.stroke();
  };
  const shape = (points: number[][], color: string | CanvasGradient) => {
    ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  const glow = (x: number, y: number, size: number, color: string) => {
    const paint = ctx.createRadialGradient(x, y, 1, x, y, size);
    paint.addColorStop(0, color); paint.addColorStop(1, 'transparent');
    ellipse(x, y, size, size, paint);
  };
  const ridge = (y: number, size: number, color: string | CanvasGradient, phase = 0) => {
    const points = Array.from({ length: 185 }, (_, i) => {
      const x = i * 6;
      return [x, y - (Math.sin(x / 166 + phase) + .34 * Math.sin(x / 48 + phase * 2) + .11 * Math.cos(x / 21) + r() * .055) * size];
    });
    shape([...points, [1104, h], [0, h]], color);
  };
  if (scene === 0 || scene === 7) {
    const shore = h * (scene === 0 ? .61 : .55);
    rect(0, 0, w, h, gradient(scene === 0 ? ['#576b76', '#a89599', '#e5ac91', '#edc6aa'] : ['#476c77', '#849b9a', '#dbccaa']));
    const x = scene === 0 ? 686 : 302;
    glow(x, shore - h * .13, w * .32, '#ffcf9baa');
    ellipse(x, shore - h * .13, h * .079, h * .079, scene === 0 ? '#ffe0ac' : '#ffe1af');
    for (let i = 0; i < 170; i++) {
      const y = r() * shore;
      ellipse(r() * w, y, 8 + r() * 127, .25 + r() * 1.8, i % 2 ? '#f6c7ad22' : '#f4e0ca30', -.016);
    }
    rect(0, shore, w, h - shore, gradient(scene === 0 ? ['#79858c', '#4d6670', '#263c43'] : ['#769594', '#435e65', '#273e3a'], shore, h));
    for (let i = 0; i < 4300; i++) {
      const y = shore + r() ** 1.7 * (h - shore), spread = .23 + (y - shore) / h;
      const xp = i % 3 === 0 ? x + (r() - .5) * w * spread : w * r();
      const shade = i % 3 === 0 ? '#ffd3a266' : i % 2 === 0 ? '#cad2ca4c' : '#25394455';
      rect(xp, y, 1.5 + r() ** 2 * (8 + (y - shore) * .19), .2 + r() ** 2 * 1.3, shade);
    }
    if (scene === 0) {
      shape([[0,h*.79],[140,h*.84],[295,h*.94],[445,h],[0,h]], '#363835');
      for (let i = 0; i < 140; i++) {
        const x1 = r()*340, y1 = h*.84 + x1*h*.00037 + r()*44;
        ellipse(x1,y1,2+r()*12,.7+r()*3,'#ddbd9e7a');
      }
      const fx=w*.22, fy=h*.866;
      ellipse(fx,fy-41,6,7,'#313738'); ellipse(fx+13,fy-37,5,6,'#383a38');
      shape([[fx-4,fy-35],[fx+6,fy-35],[fx+11,fy-7],[fx-11,fy-6]], '#394146');
      shape([[fx+11,fy-32],[fx+18,fy-31],[fx+24,fy-6],[fx+8,fy-8]], '#e0c9a4');
      line([[fx-4,fy-8],[fx-5,fy+10],[fx-8,fy+15]],'#292f32',3);
      line([[fx+5,fy-8],[fx+7,fy+9],[fx+12,fy+13]],'#292f32',3);
      line([[fx+13,fy-7],[fx+13,fy+9],[fx+10,fy+14]],'#423b38',2);
      line([[fx+18,fy-7],[fx+20,fy+9],[fx+24,fy+13]],'#423b38',2);
    } else {
      ridge(h*.8, h*.25, '#53675b', 2);
      ridge(h*.94, h*.24, '#2e4941', 4.4);
      shape([[0,h*.9],[150,h*.86],[350,h*.92],[680,h*.89],[1000,h*.77],[1000,h],[0,h]], '#233e36');
      const road = (color: string, weight: number) => {
        ctx.beginPath(); ctx.moveTo(690,h*1.06); ctx.bezierCurveTo(830,h*.94,260,h*.9,494,h*.8);
        ctx.bezierCurveTo(549,h*.78,680,h*.78,690,h*.75); ctx.strokeStyle=color; ctx.lineWidth=weight; ctx.stroke();
      };
      road('#192f2a', 43); road('#9c9d83', 33);
      ctx.setLineDash([10,12]); road('#e9cc8c', 1.7); ctx.setLineDash([]);
      for(let i=0;i<600;i++) {const x1=r()*w, y1=h*(.87+r()*.13); if (x1 < 398 || x1 > 780) line([[x1,y1],[x1-4,y1-2-r()*11]],i%2?'#a59b5775':'#728554aa');}
    }
  }
  if (scene === 1) {
    rect(0,0,w,h,gradient(['#5d6953','#b2a681','#e3c58b','#656a49']));
    glow(690,h*.37,410,'#f6da92ba');
    for(let i=0;i<420;i++) {
      const x=r()*w,y=h*r(); glow(x,y,5+r()*27,i%3?'#eedca56b':'#8e9a6560');
    }
    for(let layer=0;layer<3;layer++) {
      const c=['#5f6551','#4e5944','#363f36'][layer];
      for(let i=0;i<13;i++) {
        const x=r()*w, le=(1+r()*15)*(layer+1), lean=(r()-.5)*115;
        shape([[x-le,h],[x+le,h],[x+lean+le*.2,-10],[x+lean-le*.5,-10]],c);
        for(let j=0;j<7;j++){const y=r()*h*.84, dx=(r()-.5)*180, xx=x+lean*(1-y/h);line([[xx,y+36],[xx+dx*.48,y],[xx+dx,y-28]],c,le*.3);}
      }
    }
    shape([[187,h],[423,h*.86],[533,h*.75],[546,h*.74],[535,h*.8],[487,h*.88],[628,h]],gradient(['#a29365','#caa97d'],h*.74,h));
    for(let i=0;i<2700;i++){
      const x=r()*w,y=h*(.57+.43*r());
      if(y>h*.75 && x>420-(y-h*.83)*1.2 && x<545+(y-h*.83)*.45) continue;
      const l=r()*(y/h)*17; line([[x,y],[x+(r()-.5)*12,y-l]],i%3?'#a9aa67a0':'#313e38a0',.65);
    }
  }
  if (scene === 2 || scene === 6) {
    rect(0,0,w,h,gradient(scene===2?['#181e36','#263b54','#80666c','#a08173']:['#202638','#443e57','#947266','#ba8972']));
    glow(scene===2?750:255,h*.35,350,scene===2?'#a6a8a06a':'#d0a17a98');
    if(scene===2) {
      for(let i=0;i<2050;i++) {
        const y=r()*h*.72,x=i%2?r()*w:(y/h*797+245+(r()-.5)*340);
        const a=r()**7;
        ellipse(x,y,.35+a*1.4,.35+a*1.4,i%4?'#ffe5bd'+Math.round((.16+a*.67)*255).toString(16).padStart(2,'0'):'#bfcde1af');
        if(a>.972){glow(x,y,11,'#e5e3c59a');line([[x-4,y],[x+4,y]],'#f3e7ca8f');}
      }
      ridge(h*.72,h*.17,'#38424b',2); ridge(h*.84,h*.14,'#283840',4); ridge(h*.94,h*.11,'#222d32',.5);
      const x=650,y=h*.88;
      glow(x,y,109,'#f2b87390');
      shape([[x-122,y+34],[x,y-76],[x+133,y+37]],'#b88152');
      shape([[x-67,y+30],[x,y-76],[x+63,y+39]],gradient(['#f0bd77','#f8d59b','#966344'],y-76,y+41));
      line([[x-147,y+45],[x,y-76],[x+154,y+50]],'#d1a878',1.2);
      line([[x-90,y+37],[x,y-76],[x-6,y+37]],'#f7d49d',1.3);
    } else {
      ridge(h*.62,h*.13,'#544f5c',1.1);
      rect(0,h*.76,w,h,gradient(['#51515a','#293841','#272e39'],h*.76,h));
      for(let i=0;i<90;i++){
        const x=r()*w, y=h*(.64+r()*.1), ww=4+r()*23, hh=7+r()**2*h*.145;
        rect(x,y-hh,ww,hh,'#32333f');
        for(let col=2;col<ww-1;col+=5)for(let row=4;row<hh-2;row+=7)if(r()<.53)rect(x+col,y-row,1.2+r()*2,1.6,i%4?'#f1ba75':'#c0babb');
        const y1=y-r()*hh*.8;
        glow(x+ww*.5,y1,4+r()*13,'#eaa46c87');
        for(let j=0;j<10;j++) rect(x+(r()-.5)*31,h*.77+r()**1.9*h*.21,1+r()*17,.4+r(),'#edbb845f');
      }
      line([[0,h*.743],[1000,h*.739]],'#e9b3798f',1);
      for(let i=0;i<520;i++)rect(r()*w,h*(.75+r()*.25),3+r()*45,.3+r()*.9,i%2?'#d2aea84d':'#171e318c');
    }
  }
  if (scene === 3) {
    rect(0,0,w,h,gradient(['#67564b','#94725a','#543831']));
    rect(w*.09,0,w*.67,h*.59,'#3b332e');
    rect(w*.127,0,w*.59,h*.55,gradient(['#d8ac7b','#eac495','#a78069'],0,h*.6));
    for(let i=0;i<56;i++) glow(w*(.12+r()*.60),h*.53*r(),7+r()*81,i%2?'#f9dba480':'#805a4f70');
    rect(w*.385,0,14,h*.55,'#493a32'); rect(w*.12,h*.31,w*.6,12,'#4b3a32');
    rect(0,h*.51,w,h*.49,gradient(['#94684f','#7f5544','#583e35'],h*.51,h));
    for(let i=0;i<330;i++){
      const y=h*(.52+r()*.48); line([[0,y],[w,y+(r()-.5)*11]],i%3?'#ce9b7040':'#422e2949',.3+r()*.75);
    }
    ctx.save();ctx.translate(w*.74,h*.78);ctx.rotate(-.25);
    rect(-125,-81,240,163,'#463a30');rect(-121,-79,234,155,'#d7b998');
    rect(-119,-77,228,149,'#ddd0ac');line([[0,-74],[2,72]],'#8f7862',1.5);
    for(let i=0;i<14;i++) {const y=-62+i*9;line([[-106,y],[-93+r()*93,y]],'#a39174',.6);line([[13,y],[36+r()*66,y]],'#a39174',.6);}
    ctx.restore();
    const x=w*.35,y=h*.72;
    ellipse(x+9,y+16,179,71,'#402d27a8');ellipse(x,y+4,157,59,'#c5a17f');ellipse(x,y,152,56,'#e9d2ac');ellipse(x,y+1,117,43,'#ad8d72');
    ellipse(x+113,y-31,37,21,'#e8cc9c',-.21);ellipse(x+116,y-31,22,11,'#987057',-.21);
    ellipse(x,y-18,106,54,'#cfb594');ellipse(x,y-43,114,44,'#f5e1c2');ellipse(x,y-44,105,38,'#9f6548');ellipse(x,y-44,96,34,'#bf8155');
    for(let i=0;i<7;i++) ellipse(x+6*Math.sin(i*.53),y-42+i*3,17+i*4,6,'#ecd0a6',-.18);
    line([[x-7,y-63],[x,y-45],[x+8,y-19]],'#f2dbb7',2);
  }
  if (scene === 4) {
    rect(0,0,w,h,gradient(['#776d75','#cc9592','#e2b395','#a5746b']));
    glow(569,h*.5,334,'#f8d0a3b0');
    shape([[0,h*.31],[410,h*.55],[454,h],[0,h]],'#705e5e');
    shape([[w,h*.28],[624,h*.55],[588,h],[w,h]],'#746260');
    for(let side of [-1,1])for(let i=0;i<13;i++){
      const x=520+side*(111+i*i*2.3), y=h*(.59-i*.021), ww=26+i*4.3, hh=h*(.10+i*.026);
      rect(x,y,ww,hh,i%3?'#8c7069':'#635758'); rect(x+5,y+9,ww*.44,hh*.27,'#e4a781');line([[x-12,y],[x+ww+10,y]],'#453e45',4);
      if(i%2===0)glow(x+11,y+22,21,'#f8b77aaa');
    }
    shape([[0,h],[474,h*.65],[563,h*.65],[w,h]],gradient(['#b59483','#967579'],h*.65,h));
    for(let i=0;i<48;i++){
      const y=h*(.66+r()*.34);
      line([[500-(y-h*.65)*1.18,y],[557+(y-h*.65)*1.35,y]],'#6b545752',.7);
    }
    for(let i=0;i<12;i++){
      const x=r()*w,y=h*r()*.42, dx=(r()-.5)*270;
      line([[x+(x<500?-230:230),y-42],[x,y],[x+dx,y+70]],'#57454b',2+r()*10);
      for(let j=0;j<102;j++){
        const angle=r()*Math.PI*2, d=r()*67;
        ellipse(x+Math.cos(angle)*d+dx*.38,y+37+Math.sin(angle)*d*.72,1+r()*9,1+r()*5,['#ecb2aaad','#cf8c8ec9','#f2c4b4cf','#ab747b9c'][j%4],angle);
      }
    }
    for(let i=0;i<200;i++){const x=r()*w,y=h*(.22+r()*.78);ellipse(x,y,1+r()*3.5,.8+r()*1.4,'#f2baa3a0',r()*3);}
  }
  if (scene === 5) {
    rect(0,0,w,h,gradient(['#987d71','#c6ab91','#e0cbb0','#a78775']));
    glow(710,h*.24,540,'#f1d7b0df');
    for(let i=0;i<21;i++){
      const x=i*54-65;
      line([[x,0],[x+26,h*.52],[x-44,h]],i%2?'#f1dfc26a':'#8b685e3e',16+r()*26);
    }
    for(let i=0;i<28;i++){
      const x=310+r()*405,y=h*(.23+r()*.49);
      const c=i%4===0?'#667058':'#78806a';
      line([[553,h*.87],[488+(x-488)*.35,y+(h*.87-y)*.39],[x,y]],c,1.5+r()*2.1);
      for(let j=0;j<3;j++) ellipse(x+r()*21-7,y+r()*25,9+r()*20,1+r()*4.5,i%2?'#6e765fbb':'#8c8f71d1',r()*3);
    }
    const fleurs=[[344,.47,49],[443,.40,57],[543,.48,69],[654,.40,39],[615,.58,53],[467,.59,43],[529,.32,44],[712,.52,28],[343,.59,31],[566,.67,31],[402,.54,35],[610,.30,32]];
    for(const [x,p,sz] of fleurs){
      const y=h*p;
      ellipse(x+7,y+8,sz,sz*.78,'#68504c5c',-.25);
      for(let i=0;i<43;i++) {
        const a=i*2.39996+r()*.27, d=sz*(1-i/46)*(.47+r()*.24);
        const px=x+Math.cos(a)*d, py=y+Math.sin(a)*d*.79;
        const petal=ctx.createLinearGradient(px-d*.4,py-d*.4,px+d*.4,py+d*.4);
        petal.addColorStop(0,i%4===0?'#edc7b2':'#f2ddc6');
        petal.addColorStop(.75,i%4===0?'#c79588':'#dcbca5');petal.addColorStop(1,'#a16f66');
        ellipse(px,py,sz*(.48-i*.007),sz*(.2-i*.0023),petal,a+1.12);
      }
    }
    for(let i=0;i<200;i++){
      const x=298+r()*435,y=h*(.21+r()*.42);if(r()<.45)ellipse(x,y,1+r()*2.6,1+r()*2,'#f2d8a4a9');
    }
    line([[509,h*.785],[576,h*.777]],'#e8d0aa',8);
    line([[551,h*.78],[616,h*.833],[660,h*.818]],'#eed4ae',7);
    line([[545,h*.779],[579,h*.87],[564,h*.908]],'#c8aa86',6);
  }
  const vignette=ctx.createRadialGradient(w*.51,h*.48,h*.25,w*.50,h*.47,Math.max(w,h)*.72);
  vignette.addColorStop(0,'transparent');vignette.addColorStop(1,'#2d23275c');
  rect(0,0,w,h,vignette);
  ctx.restore();
  const image=ctx.getImageData(0,0,width,height);
  for(let i=0;i<image.data.length;i+=4) {
    const n=(r()+r()-1)*10;
    image.data[i]+=n; image.data[i+1]+=n; image.data[i+2]+=n;
  }
  ctx.putImageData(image,0,0);
}
