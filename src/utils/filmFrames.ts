import { coverOf, filters, hexColor, safeImage } from '../model';
import type { Album, ThemeId } from '../model';
import { makeCut, preparePhoto, withoutCopy } from './filmCuts';
import { essayCut, paintCredits, paintStoryNote, isEssay } from './filmEditorial';
import type { FilmPainter } from './filmCuts';
import { themeMap } from '../templates';
import { travelCut } from './filmJourneyScenes';
import { routeFor, travelAct, travelGroups, travelKind, travelLengths, travelStyles } from './filmJourneys';
import { filmScripts, filmCredits } from './filmScripts';
import type { FilmCredit } from './filmScripts';
import { fonts } from '../templates/shared/baseCss';

export type FilmShape = 'portrait' | 'landscape';
export type FilmTempo = 3 | 4.5 | 6;
export class FilmFrameError extends Error {}

export const filmCuts = {
  vows: { name:'写给你的信', detail:'请柬展开，誓言与特写交替，最后合起信封。' },
  yearbook: { name:'毕业年鉴', detail:'翻过装订线、照片墙和留白，同窗合照落在扉页。' },
  journal: { name:'私藏手记', detail:'纸胶带、即时相片与手写笔记，把细节收进一页。' },
  voyage: { name:'窗外一站', detail:'从车窗到明信片，沿途的风景在票根上相遇。' },
  editorial: { name:'光影特刊', detail:'杂志跨页、对焦取景与整版大图，让照片自己讲述。' },

  duet: { name:'时差双屏', detail:'相邻照片两两对照，扫线交替揭开；单张用局部特写。' },
  comic: { name:'漫格跳切', detail:'三张一页，按顺序撞入斜切画格，最后合成整页。' },
  atlas: { name:'旅行站签', detail:'按地点归站，空白按张分站。线路是示意图，只显示站号。' },
  cinema: { name:'经典光影', detail:'通用剪法，完整保留原图，缓推叠化。' },
} as const;
export type FilmCut = keyof typeof filmCuts;
export function defaultCut(theme:ThemeId):FilmCut {
  if (theme==='night-radio') return 'voyage';
  if (theme==='mist-notebook') return 'journal';
  if (theme==='photo-duet') return 'duet';
  if (theme==='comic-studio') return 'comic';
  if (theme==='field-atlas' || theme==='travel-passport') return 'atlas';
  return 'cinema';
}

export type SampleScene = {
  photoId:string; heading?:string; line?:string; seconds?:number;
  kind?:'reveal'|'spread'|'detail'|'chapter'; focus?:[number,number];
};
export type SampleFilm = { cut:FilmCut; scenes?:SampleScene[]; closing?:string; repriseId?:string; credits?:FilmCredit[]; allowSave?:boolean };
export function sampleCut(theme:ThemeId):FilmCut {
  switch (theme) {
    case 'wedding-cinema': case 'oriental-romance': case 'time-capsule': return 'vows';
    case 'graduation-diploma': case 'honor-certificate': return 'yearbook';
    case 'pocket-memory-os': case 'polaroid-desk': case 'kyoto-minimal':
    case 'magic-book': case 'vinyl-record': return 'journal';
    case 'mist-notebook': return 'journal';
    case 'night-radio': case 'travel-passport': return 'voyage';
    case 'photo-duet': return 'duet';
    case 'comic-studio': return 'comic';
    case 'field-atlas': return 'atlas';
    default: return 'editorial';
  }
}
// Called by the sample gallery only. Normal projects never opt in, even if
// their title or theme happens to match a gallery story.
export function sampleStory(album:Album):SampleFilm {
  const cut=sampleCut(album.theme), script=filmScripts[album.theme];
  if (!script || script.title!==album.story.title || script.shots.length!==album.photos.length ||
      script.shots.some(([heading],i)=>album.photos[i].title!==heading)) {
    return {cut,scenes:[],allowSave:false};
  }
  return {
    cut,allowSave:false,closing:script.closing,credits:filmCredits[album.theme],
    repriseId:album.theme==='mist-notebook' ? album.photos[3].id : undefined,
    scenes:script.shots.map(([heading,kind,seconds,line,x,y],i)=>({
      photoId:album.photos[i].id,heading,line,kind,seconds,focus:[x,y],
    })),
  };
}

type Kind=NonNullable<SampleScene['kind']>;
interface Shot {
  src:string; text:string; label:string; start:number; length:number;
  section:number; part:number; parts:number;
  kind:Kind; heading:string; line:string; focus:[number,number];
}
const choreography:Partial<Record<FilmCut,Kind[]>>={
  vows:['chapter','detail','spread','reveal','detail'],
  yearbook:['reveal','spread','chapter','detail','reveal'],
  journal:['chapter','spread','detail','reveal','spread'],
  voyage:['reveal','chapter','detail','spread','reveal'],
  editorial:['chapter','reveal','spread','detail','reveal'],
};
const beat:Record<Kind,number>={chapter:3.6,reveal:3.2,spread:4.1,detail:2.7};
const safeCopy=(value?:string)=>typeof value==='string' ? value.slice(0,320).replace(/[\s\u0000-\u001f\u202a-\u202e]+/g,' ').trim() : '';
const point=(n?:number)=>typeof n==='number' && Number.isFinite(n) ? Math.max(0,Math.min(1,n)) : .5;
const center=(p?:SampleScene):[number,number]=>[point(p?.focus?.[0]),point(p?.focus?.[1])];
const round=(n:number)=>Math.round(n*20)/20;

// Only an explicit in-memory gallery script may supply captions. Never infer them
// from a private album, a file name or a serialized project. A mismatched photo ID
// cancels the whole sample rather than combining a stale script and a new picture.
export function storyboard(album:Album,shape:FilmShape,tempo:FilmTempo,cut=defaultCut(album.theme),sample?:SampleFilm) {
  const {atmosphere,photos,story,theme}=album, wide=shape==='landscape';
  const directed=!!sample, hideCopy=!directed && album.hideCopy===true;
  if (sample) cut=sample.cut;
  const byId=new Map(photos.map(p=>[p.id,p]));
  const script=sample?.scenes;
  const reprise=sample?.repriseId ? script?.find(s=>s.photoId===sample.repriseId) : undefined;
  const invalidScript=!!(sample && (!Object.hasOwn(filmCuts,cut) || (sample.repriseId && !reprise) || (script &&
    (!script.length || script.some(scene=>!byId.has(scene.photoId))))));
  const frames=invalidScript ? [] : script ? script.map(scene=>byId.get(scene.photoId)!) : photos;
  const route=routeFor(theme,cut);
  const groups:number[][]=route ? travelGroups(frames.length) : [];
  const lengths=route ? travelLengths(route,groups,tempo) : [];
  if (cut==='atlas') {
    const stops=new Map<string,number[]>();
    frames.forEach(({place},i)=>{
      const key=typeof place==='string' ? place.trim() : '';
      let stop=key ? stops.get(key) : undefined;
      // A sample director's order wins over the default location sort.
      if (!stop || (directed && stop!==groups.at(-1))) {
        stop=[]; groups.push(stop);
        if (key) stops.set(key,stop);
      }
      stop.push(i);
    });
  } else if (!route) {
    const size=cut==='duet' ? 2 : cut==='comic' ? 3 : 1;
    for (let i=0;i<frames.length;i+=size) groups.push(frames.slice(i,i+size).map((_,j)=>i+j));
  }
  const intro=directed ? (cut==='vows' ? 2.6 : cut==='editorial' ? 1.9 : 2.2) : 2;
  const closing=safeCopy(sample?.closing);
  const credits=sample?.credits || [];
  const creditSeconds=credits.length ? Math.max(4,2+credits.length) : 0;
  const outro=round((closing ? 3.1 : directed ? (cut==='vows' ? 2.4 : 2.1) : 2)+creditSeconds);
  const cover=coverOf(album), opening=script?.find(scene=>scene.photoId===cover?.id);
  const shots:Shot[]=[{
    src:invalidScript ? '' : cover?.src || '', text:hideCopy ? '' : story.title.trim() || '拾光画册', label:hideCopy?'开场':'封面',
    start:0,length:intro,section:-1,part:0,parts:1,
    heading:'',line:'',kind:'reveal',focus:center(opening),
  }];
  let cursor=intro;
  groups.forEach((group,section)=>group.forEach((i,part)=>{
    const n=section+1,pos=(part+1)+'/'+group.length,scene=script?.[i];
    const act=route ? travelAct(i,frames.length) : section;
    const preset=choreography[cut];
    const kind=scene?.kind && Object.hasOwn(beat,scene.kind) ? scene.kind
      : route ? travelKind(route,act,part) : preset?.[i%preset.length] || 'reveal';
    const heading=safeCopy(scene?.heading), line=safeCopy(scene?.line);
    const base=typeof scene?.seconds==='number' && Number.isFinite(scene.seconds) ? scene.seconds : beat[kind];
    const length=directed ? round(Math.max(1.3,Math.min(8,base*tempo/4.5))) : lengths[i] ?? tempo;
    const label=route ? ['第一幕','第二幕','第三幕'][act]+' · '+(heading || travelStyles[route].acts[act]+' '+pos)
      : heading || (cut==='duet' ? '对照 '+n+' · '+pos : cut==='comic' ? '第 '+n+' 页 · '+pos
      : cut==='atlas' ? '第 '+n+' 站 · '+pos : '照片 '+n+' / '+frames.length);
    shots.push({src:frames[i].src,text:'',label,start:cursor,length,section:act,part,parts:group.length,kind,heading,line,focus:center(scene)});
    cursor=round(cursor+length);
  }));
  shots.push({
    src:hideCopy ? frames.at(-1)?.src || '' : route==='mist' && reprise && !invalidScript ? byId.get(reprise.photoId)!.src : '',
    text:hideCopy ? '' : closing || story.signature.trim() || '未完待续',label:hideCopy?'尾声':creditSeconds?'落款 · 图像鸣谢':'落款',
    start:cursor,length:outro,section:groups.length,part:0,parts:1,
    heading:'',line:closing?safeCopy(story.signature):'',kind:'chapter',focus:center(reprise)});
  return {
    cut,theme,route,directed,hideCopy,invalidScript,shots,credits,creditSeconds,sections:groups.length,seconds:round(cursor+outro),
    tempo,width:wide ? 1280 : 720,height:wide ? 720 : 1280,
    font:fonts[atmosphere.font],filter:filters[atmosphere.filter][1],
    accent:hexColor(atmosphere.accent) ? atmosphere.accent : themeMap[theme].accent,
  };
}
export type Film=ReturnType<typeof storyboard>;
export function shotAt(film:Film,t:number) {
  let i=0,end=film.shots.length;
  while (i+1<end) {
    const mid=(i+end)>>1;
    if (film.shots[mid].start>t) end=mid;
    else i=mid;
  }
  return i;
}

function readStill(src: string, signal: AbortSignal) {
  return new Promise<HTMLImageElement>((resolve,reject) => {
    signal.throwIfAborted();
    const failed = () => reject(new FilmFrameError('有照片无法读取，请检查照片后重试。'));
    if (!safeImage(src)) { failed(); return; }
    const image = new Image();
    const abort = () => { clear(); image.removeAttribute('src'); reject(signal.reason); };
    const clear = () => {
      signal.removeEventListener('abort',abort); clearTimeout(timer);
      image.onload = image.onerror = null;
    };
    const timer = setTimeout(() => { clear(); failed(); },12000);
    signal.addEventListener('abort',abort,{once:true});
    image.onload = () => { clear(); resolve(image); };
    image.onerror = () => { clear(); failed(); };
    image.src = src;
  });
}

// Bound the amount of text work even for a long imported story. Keep whole code points.
function lettering(ctx: CanvasRenderingContext2D, text: string, y: number, width: number, font: string) {
  const chars = Array.from(text.slice(0,240).replace(/\s+/g,' '));
  const lines = [''];
  const size = 55;
  ctx.font = '500 '+size+'px '+font;
  for (const ch of chars) {
    const i = lines.length-1;
    if (ctx.measureText(lines[i]+ch).width <= width) lines[i] += ch;
    else if (i < 1) lines.push(ch);
    else {
      const last = Array.from(lines[i]);
      while (last.length && ctx.measureText(last.join('')+'…').width>width) last.pop();
      lines[i] = last.join('')+'…'; break;
    }
  }
  ctx.fillStyle = '#fff7e6';
  lines.forEach((line,i) => ctx.fillText(line,ctx.canvas.width/2,y+(i-(lines.length-1)/2)*size*1.36));
}

// Each still is composed once. Playback and encoding only move or dissolve these canvases.
async function classicShot(film: Film, index: number, signal: AbortSignal) {
  const { width:w, height:h, shots, filter, accent, font } = film;
  const { src, text } = shots[index];
  const last = shots.length-1;
  const canvas = document.createElement('canvas'); canvas.width=w; canvas.height=h;
  const c = canvas.getContext('2d',{alpha:false});
  if (!c) throw new FilmFrameError('当前设备无法绘制短片，可先导出互动网页。');
  c.fillStyle='#151618'; c.fillRect(0,0,w,h);
  c.textAlign='center'; c.textBaseline='middle';
  const line = (y:number, length:number) => { c.fillStyle=accent; c.fillRect((w-length)/2,y,length,2); };
  const type = (s:string,y:number) => {
    if (film.hideCopy) return;
    c.fillStyle='#f5e8d4'; c.font='18px Georgia, serif'; c.fillText(s,w/2,y);
  };
  if (index === last && !film.hideCopy) {
    const glow = c.createRadialGradient(w*.5,h*.48,1,w*.5,h*.48,h*.78);
    glow.addColorStop(0,accent+'38'); glow.addColorStop(1,'#121315');
    c.fillStyle=glow; c.fillRect(0,0,w,h);
    type('T H E    E N D',h*.5-132); line(h*.5-93,56);
    lettering(c,text,h*.5,w*.78,font);
    line(h*.5+93,56); type('L U M I N A    /    A T E L I E R',h*.5+134);
    return canvas;
  }
  const image = await readStill(src,signal);
  signal.throwIfAborted();
  const iw=image.naturalWidth, ih=image.naturalHeight;
  const paint = (scale:number) => c.drawImage(image,(w-iw*scale)/2,(h-ih*scale)/2,iw*scale,ih*scale);
  c.save();
  c.filter=filter;
  if (film.hideCopy && (index===0 || index===last)) {
    paint(Math.max(w/iw,h/ih));
    c.restore();
    c.fillStyle='#161a2033'; c.fillRect(0,0,w,h);
    line(h*.91,86);
  } else if (index === 0) {
    paint(Math.max(w/iw,h/ih));
    c.restore();
    const veil=c.createLinearGradient(0,0,0,h);
    veil.addColorStop(0,'#08090c59'); veil.addColorStop(.43,'#08090c54'); veil.addColorStop(1,'#08090cfa');
    c.fillStyle=veil; c.fillRect(0,0,w,h);
    type('L U M I N A    /    S T O R Y',h*.1);
    line(h*.70-102,80); lettering(c,text,h*.70,w*.8,font);
    type(String(shots.length-2).padStart(2,'0')+'    F R A M E S',h*.70+105);
  } else {
    // A soft surround uses the photo itself. Keep the entire foreground in frame,
    // including panoramas and vertical images on a horizontal stage.
    c.save();
    c.filter='blur(32px)'; c.globalAlpha=.29;
    paint(Math.max(w/iw,h/ih)*1.17); c.restore();
    const scale=Math.min(w*.90/iw,h*.78/ih);
    const x=(w-iw*scale)/2, y=(h-ih*scale)/2;
    c.fillStyle='#f0e3ca'; c.fillRect(x-3,y-3,w-2*x+6,h-2*y+6);
    paint(scale); c.restore();
    const number=String(index).padStart(2,'0');
    type(number+'    /    '+String(last-1).padStart(2,'0'),h*.948);
    line(h*.058,62);
  }
  return canvas;
}

function paintClassic(ctx: CanvasRenderingContext2D, shot: HTMLCanvasElement, phase: number, opacity=1) {
  const {width:w,height:h}=ctx.canvas;
  const zoom=1+.045*(1-Math.cos(Math.PI*Math.min(1,phase)))/2;
  ctx.globalAlpha=opacity;
  ctx.drawImage(shot,(1-zoom)*w/2,(1-zoom)*h/2,w*zoom,h*zoom);
  ctx.globalAlpha=1;
}


// A scene owns, at most, three bounded photo layers. Reuse them for adjacent panels,
// never cache the full album. Even identical image bytes can be distinct story beats.
function composer(film:Film,signal:AbortSignal) {
  let adjacent:{index:number;layer:HTMLCanvasElement} | undefined;
  async function still(src:string) {
    const image=await readStill(src,signal);
    signal.throwIfAborted();
    const layer=preparePhoto(image,film.filter);
    image.removeAttribute('src');
    return layer;
  }
  let page=-1;
  let layers: Promise<HTMLCanvasElement[]> | undefined;
  return async (index:number): Promise<FilmPainter> => {
    if (film.cut==='cinema' || (film.hideCopy && (index===0 || index===film.shots.length-1))) {
      const shot=await classicShot(film,index,signal);
      return (ctx,phase,opacity)=>paintClassic(ctx,shot,phase,opacity);
    }
    const shot=film.shots[index];
    if (isEssay(film.cut)) {
      const previous=adjacent?.index===index-1 ? adjacent.layer : undefined;
      const needsPair=index>1 && shot.kind==='spread' && !!shot.src;
      const [hero,companion]=await Promise.all([
        shot.src ? still(shot.src) : undefined,
        needsPair ? previous || still(film.shots[index-1].src) : undefined,
      ]);
      adjacent=hero ? {index,layer:hero} : undefined;
      return film.route ? travelCut(film,index,hero,companion) : essayCut(film,index,hero,companion);
    }
    const grouped=film.cut==='comic' || film.cut==='duet';
    const first=grouped ? index-shot.part : index;
    if (!layers || first!==page) {
      page=first;
      const sources=film.shots.slice(first,first+(grouped ? shot.parts : 1)).filter(s=>s.src);
      layers=Promise.all(sources.map(({src})=>still(src)));
    }
    return makeCut(film,index,await layers);
  };
}

// Preview, scrubbing and encoding share the exact same clock and render path.
// Seeking builds a new bounded window; advancing a frame never rereads the entire album.
export async function prepareSequence(film: Film, signal: AbortSignal, from=0) {
  const {shots}=film, compose=composer(film,signal);
  let index=shotAt(film,from);
  let current=await compose(index);
  let next=index+1<shots.length ? await compose(index+1) : undefined;
  let failure:unknown;
  return (ctx:CanvasRenderingContext2D,t:number)=>{
    if (failure) throw failure;
    if (index+1<shots.length && t>=shots[index+1].start) {
      if (!next) throw new FilmFrameError('照片未能及时载入，请关闭其他应用后重试。');
      index++; current=next; next=undefined;
      if (index+1<shots.length) void compose(index+1).then(value=>{next=value;},error=>{failure=error;});
    }
    const shot=shots[index], elapsed=t-shot.start;
    const end=index===shots.length-1, duration=shot.length-(end ? film.creditSeconds : 0);
    if (end && film.creditSeconds && elapsed>=duration) { paintCredits(ctx,film); return index; }
    const phase=elapsed/duration;
    if (film.hideCopy) withoutCopy(ctx,current,phase);
    else current(ctx,phase,1);
    if (film.directed && index===shots.length-1 && shot.line) paintStoryNote(ctx,film,index,phase);
    else if (film.directed && !isEssay(film.cut) && shot.heading+shot.line) paintStoryNote(ctx,film,index,phase);
    const remaining=shots[index+1]?.start-t;
    if (film.cut==='cinema' && next && remaining<.5) next(ctx,0,(1+Math.cos(remaining*2*Math.PI))/2);
    return index;
  };
}
