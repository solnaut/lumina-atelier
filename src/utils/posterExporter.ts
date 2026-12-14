import { coverOf, dateLabel, filters, people } from '../model';
import type { Album, Photo } from '../model';
import { fonts } from '../templates/shared/baseCss';
import { themeMap } from '../templates';
import { loadImage } from './images';

export const posterLayouts = {
  classic: '典藏画报长图', instant: '拍立得精选拼图', film: '35mm 胶片故事条', diploma: '鎏金证书奖状',
} as const;
export type PosterLayout = keyof typeof posterLayouts;

function lines(ctx: CanvasRenderingContext2D, text: string, width: number, maximum: number) {
  const result: string[] = [];
  let line = '';
  for (const char of text) {
    if (char === '\n' || ctx.measureText(line + char).width > width) {
      result.push(line);
      line = char === '\n' ? '' : char;
    } else line += char;
    if (result.length === maximum) break;
  }
  if (result.length < maximum) result.push(line);
  else {
    let last = result[maximum - 1];
    while (last && ctx.measureText(last + '…').width > width) last = last.slice(0,-1);
    result[maximum - 1] = last + '…';
  }
  return result;
}

async function drawPhoto(ctx: CanvasRenderingContext2D, photo: Photo, x: number, y: number, width: number, height: number, filter: string) {
  const image = await loadImage(photo.src);
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const cropWidth = width / scale, cropHeight = height / scale;
  ctx.save();
  ctx.filter = filter;
  ctx.drawImage(image, (image.naturalWidth-cropWidth)/2, (image.naturalHeight-cropHeight)/2, cropWidth, cropHeight, x, y, width, height);
  ctx.restore();
}

async function cleanPng(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const parts: Uint8Array<ArrayBuffer>[] = [bytes.slice(0,8)];
  for (let position = 8; position + 12 <= bytes.length;) {
    const end = position + 12 + view.getUint32(position);
    if (end > bytes.length) throw new Error('PNG 编码不完整。');
    const type = String.fromCharCode(...bytes.subarray(position+4, position+8));
    if (!['tEXt','iTXt','zTXt','eXIf'].includes(type)) parts.push(bytes.slice(position,end));
    position = end;
  }
  return new Blob(parts, { type: 'image/png' });
}

async function encodePoster(canvas: HTMLCanvasElement) {
  const png = await new Promise<Blob>((resolve,reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('无法生成海报。')), 'image/png'));
  return cleanPng(png);
}

async function renderDiploma(album: Album) {
  const { story, atmosphere } = album;
  const width = 1000, height = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = width*2; canvas.height = height*2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2,2);
  const gold = '#a57931', dark = '#392919';
  const paper = ctx.createLinearGradient(80,50,900,1180);
  paper.addColorStop(0,'#fff8e2'); paper.addColorStop(.48,'#fffdf4'); paper.addColorStop(1,'#ecdbb4');
  ctx.fillStyle = paper; ctx.fillRect(0,0,width,height);
  ctx.strokeStyle = gold; ctx.lineWidth = 5; ctx.strokeRect(33,33,width-66,height-66);
  ctx.lineWidth = 1.5; ctx.strokeRect(46,46,width-92,height-92);
  for (const [x,y,sx,sy] of [[56,56,1,1],[944,56,-1,1],[944,1184,-1,-1],[56,1184,1,-1]]) {
    ctx.save(); ctx.translate(x,y); ctx.scale(sx,sy);
    for (let i=0;i<4;i++) {
      ctx.beginPath(); ctx.moveTo(0,30+i*14); ctx.quadraticCurveTo(25+i*5,25+i*5,30+i*14,0); ctx.stroke();
    }
    ctx.restore();
  }
  function text(value: string, y: number, size: number, color: string, count = 1, maximum = 790) {
    if (album.hideCopy || !value) return;
    ctx.fillStyle = color; ctx.font = size+'px '+fonts[atmosphere.font]; ctx.textAlign = 'center';
    lines(ctx,value,maximum,count).forEach((line,i) => ctx.fillText(line,width/2,y+i*size*1.16));
  }
  text('L U M I N A   A T E L I E R',109,21,gold);
  text(story.institution || story.location || '拾光纪念馆',172,33,dark,2);
  text(story.title || album.name,280,61,dark,2);
  text(people(story),443,38,dark);
  text(story.honor || story.subtitle,493,26,gold);
  const cover = coverOf(album);
  if (cover) {
    if(album.hideCopy){
      await drawPhoto(ctx,cover,84,84,width-168,height-168,filters[atmosphere.filter][1]);
      return encodePoster(canvas);
    }
    ctx.strokeStyle = gold; ctx.lineWidth = 2; ctx.strokeRect(263,535,474,330);
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(270,542,460,316);
    await drawPhoto(ctx,cover,280,552,440,296,filters[atmosphere.filter][1]);
  }
  text(story.intro,cover ? 916 : 642,23,dark,3);
  text(story.serialNo || 'NO. LUMINA–001',1053,19,gold,1,455);
  text([story.signature,dateLabel(story.eventDate || story.startDate)].filter(Boolean).join(' · '),1100,21,dark,1,500);
  ctx.save(); ctx.translate(814,1058); ctx.rotate(-.14);
  ctx.strokeStyle = '#a73129'; ctx.fillStyle = '#a73129';
  for (const radius of [66,58]) {
    ctx.lineWidth = radius===66 ? 4 : 1;
    ctx.beginPath(); ctx.arc(0,0,radius,0,2*Math.PI); ctx.stroke();
  }
  ctx.font = '37px '+fonts.serif; ctx.textAlign = 'center'; ctx.fillText('印',0,13);
  ctx.font = '13px Georgia'; ctx.fillText('LUMINA',0,34); ctx.restore();
  return encodePoster(canvas);
}

export async function renderPoster(album: Album, layout: PosterLayout): Promise<Blob> {
  if (layout === 'diploma') return renderDiploma(album);
  const { story, photos, atmosphere } = album;
  const width = 1000, margin = 64, dark = layout === 'film';
  const paper = dark ? '#191717' : layout === 'instant' ? '#b89a77' : '#f1e6d3';
  const ink = dark ? '#f3e2c8' : '#30271f';
  const accent = atmosphere.accent || (dark ? '#dc995e' : themeMap[album.theme].accent);
  const filter = filters[atmosphere.filter][1];
  const columns = layout === 'film' ? 1 : 2;
  const row = layout === 'film' ? 435 : layout === 'instant' ? 390 : 344;
  const hero = layout === 'classic' && photos.length ? 480 : 0;
  const top=album.hideCopy?52:267;
  const height = top + hero + Math.ceil(photos.length / columns) * row + (album.hideCopy?52:116);
  if (height * 2 > 30000 || width * height * 4 > 65e6) throw new Error('照片较多，超出单张海报尺寸。可复制作品，分册导出海报。');
  const canvas = document.createElement('canvas');
  canvas.width = width * 2; canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const font = fonts[atmosphere.font];
  const text = (value: string, x: number, y: number, size: number, color = ink, family = font, max = width - margin * 2, count = 1) => {
    if (album.hideCopy) return;
    ctx.fillStyle = color; ctx.font = size + 'px ' + family;
    lines(ctx,value,max,count).forEach((line,i) => ctx.fillText(line,x,y+i*size*1.16));
  };
  ctx.fillStyle = paper; ctx.fillRect(0,0,width,height);
  if (atmosphere.grain || layout !== 'classic') {
    for (let i = 0; i < 16200; i++) {
      ctx.fillStyle = i % 2 ? '#1b110e18' : '#ffffff1a';
      ctx.fillRect((i * 419.23) % width, (i * 122.6137) % height, 1 + i % 3, 1);
    }
  }
  ctx.strokeStyle = accent; ctx.lineWidth = 1; ctx.strokeRect(20,20,width-40,height-40);
  text('L U M I N A   A T E L I E R', margin, 73, 15, accent, 'Georgia');
  text(story.title || album.name, margin, 132, 50, ink, font, width - margin*2, 2);
  text(story.subtitle, margin, 215, 22, ink);
  text([people(story), dateLabel(story.eventDate || story.startDate), story.location].filter(Boolean).join('  ·  '), margin, 249, 16, accent);
  if (hero) {
    await drawPhoto(ctx, coverOf(album)!, margin, top, width-margin*2, hero-18, filter);
    ctx.strokeStyle = accent; ctx.strokeRect(margin-4,top-4,width-margin*2+8,hero-10);
  }
  if (!photos.length) text('此处留给你的第一张照片。', margin, 313, 20, accent);
  for (const [i, photo] of photos.entries()) {
    const boxWidth = (width-margin*2-20*(columns-1))/columns, x = margin + (i%columns)*(boxWidth+20);
    const y = top + hero + Math.floor(i/columns)*row;
    ctx.save();
    ctx.translate(x,y);
    if (layout === 'instant') {
      ctx.translate(boxWidth/2, row/2); ctx.rotate((i%2 ? 1 : -1) * .027); ctx.translate(-boxWidth/2,-row/2);
      ctx.shadowColor = '#39251760'; ctx.shadowBlur = 13; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#f9edda'; ctx.fillRect(9,9,boxWidth-18,row-29); ctx.shadowColor = 'transparent';
      await drawPhoto(ctx,photo,22,23,boxWidth-44,row-103,filter);
      ctx.fillStyle = '#ead1a1b8'; ctx.fillRect(boxWidth/2-36,5,72,19);
      text(photo.title,24,row-54,22,'#442c23',fonts.handwritten,boxWidth-49);
    } else if (layout === 'film') {
      ctx.fillStyle = '#352a24'; ctx.fillRect(0,2,boxWidth,row-38);
      for (let hole=12;hole<boxWidth-17;hole+=31) {
        ctx.fillStyle='#100e0e'; ctx.fillRect(hole,11,18,8); ctx.fillRect(hole,row-54,18,8);
      }
      text('PORTRA 400 / ' + String(i+1).padStart(2,'0') + 'A',15,39,12,accent,'monospace');
      await drawPhoto(ctx,photo,13,46,boxWidth-26,row-111,filter);
      text(dateLabel(photo.date),30,row-79,17,'#ffae6a','monospace');
      text(photo.title,8,row-11,20,ink,font,boxWidth-10);
    } else {
      await drawPhoto(ctx,photo,0,0,boxWidth,boxWidth*.56,filter);
      text(photo.title,0,boxWidth*.56+30,23,ink,font,boxWidth);
      text(photo.caption,0,boxWidth*.56+54,17,ink,font,boxWidth,2);
    }
    ctx.restore();
  }
  if(album.hideCopy)return encodePoster(canvas);
  ctx.beginPath(); ctx.moveTo(margin,height-81); ctx.lineTo(width-margin,height-81); ctx.stroke();
  text(story.signature || '拾光画册工坊', margin,height-47,19,accent,fonts.handwritten);
  return encodePoster(canvas);
}
