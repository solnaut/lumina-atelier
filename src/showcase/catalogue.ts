import framing from './sample-framing.css?raw';
import { defaults, emptyCamera, emptyStory, safeImage } from '../model';
import type { Album, Photo, Story, ThemeId } from '../model';
import { compileAlbum } from '../templates/shared/htmlShell';

export type EditionId = Exclude<ThemeId,'honor-certificate'|'orbit-3d'>;
export interface EditionPhoto {
  file:string; title:string; caption:string; place:string; date?:string;
  author:string; sourceUrl:string; license:string; licenseUrl:string;
  authorUrl?:string; originalUrl?:string; workTitle?:string; institution?:string;
  creditLine?:string; changes?:string;
  focus?:[number,number]; seconds?:number; line?:string;
}
export interface Edition extends Partial<Pick<Story,'nameA'|'nameB'|'location'|'startDate'|'eventDate'|'from'|'to'|'institution'|'honor'|'serialNo'|'weather'>> {
  id:EditionId; title:string; subtitle:string; intro:string; ending:string; signature:string;
  cover:number; photos:EditionPhoto[];
}
export type Exhibit = { album:Album; page:string };

// Vite fingerprints the photographs in the build. Only the small cover swatches
// travel with the shelf; the large stills are requested for one open work at a time.
const editions=import.meta.glob<Edition>('./works/*/manifest.json',{eager:true,import:'default'});
const swatches=import.meta.glob<string>('./works/*/thumbs/*.webp',{eager:true,import:'default',query:'?inline'});
const stills=import.meta.glob<string>('./works/*/*.{webp,jpg,jpeg}',{eager:true,import:'default',query:'?url&no-inline'});
const folder=(id:ThemeId)=>'./works/'+id+'/';
export const editionFor=(id:ThemeId):Edition|undefined=>editions[folder(id)+'manifest.json'];
export function swatch(book:Edition,i:number) {
  return swatches[folder(book.id)+'thumbs/'+book.photos[i].file.replace(/\.(?:jpeg|jpg)$/i,'.webp')];
}

export const guide:Record<EditionId,string>={
  'night-radio':'拨动调频刻度，或左右滑动，沿街灯一路回家。',
  'mist-notebook':'翻到「入微」，轻点近观细节，再翻到光里。',
  'photo-duet':'拖动照片中线，或切成并排，找出同一地点的变化。',
  'comic-studio':'从第一格开始，点「下一格」逐句揭晓，也可以整篇展开。',
  'field-atlas':'从站名进入一章，沿着地点在不同景色之间跳转。',
  'wedding-cinema':'轻点封面上的火漆信封，读一读两人的小声约定。',
  'oriental-romance':'轻启礼帘，再沿长卷往下看。',
  'polaroid-desk':'拖动桌面上的照片，翻过来读背面的留言。',
  'editorial-gallery':'横向拖动展墙，在两幅作品之间比较光影。',
  'travel-passport':'从起点的票根出发，沿虚线读完每张明信片。',
  'film-darkroom':'横向拉动底片，选一格放大看。',
  'pocket-memory-os':'打开小桌面上的不同应用，拼起同一天的故事。',
  'kyoto-minimal':'慢慢翻过留白，读照片旁边的短句。',
  'vintage-gazette':'先看今日头版，再切到彩印比较细节。',
  'graduation-diploma':'打开证夹，加盖校印，和大家一起抛帽。',
  'vinyl-record':'落下唱针，再点曲目切换封面和文字。',
  'magic-book':'点下一页，或开始自动翻阅，看跨页的两张图如何呼应。',
  'holo-collector':'拆开卡包，移动指针看卡面变光，还能换镀膜。',
  'time-capsule':'先启封，再从时间轴切到星图找回每个瞬间。',
};

async function readStill(book:Edition,p:EditionPhoto,i:number,signal:AbortSignal):Promise<Photo>{
  const resource=stills[folder(book.id)+p.file];
  if(!resource || !/^[\w-]+\.(webp|jpe?g)$/.test(p.file))throw Error('缺少照片');
  const url=new URL(resource,location.href);
  if(url.origin!==location.origin || url.protocol!==location.protocol)throw Error('不是本地照片');
  const response=await fetch(url,{signal,redirect:'error',credentials:'omit'});
  if(!response.ok)throw Error('无法读取照片');
  const data=await response.arrayBuffer();signal.throwIfAborted();
  const type=p.file.endsWith('.webp')?'image/webp':'image/jpeg';
  const src=await new Promise<string>((resolve,reject)=>{
    const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);
    r.readAsDataURL(new Blob([data],{type}));
  });
  signal.throwIfAborted();
  if(!safeImage(src))throw Error('未识别的格式');
  const img=new Image();img.src=src;await img.decode();signal.throwIfAborted();
  return {
    id:book.id+'-'+(i+1),src,thumb:swatch(book,i)||src,width:img.naturalWidth,height:img.naturalHeight,
    title:p.title,caption:p.caption,place:p.place||'',date:p.date||'',secret:'',camera:{...emptyCamera},color:'#85715e',
  };
}

// A standalone read-only model, never a copy of, or a mutation to, the open album.
// No library/DB, active id, clipboard, analytics, local storage or network fallbacks.
export async function openExhibit(book:Edition,signal:AbortSignal):Promise<Exhibit>{
  const photos=await Promise.all(book.photos.map((p,i)=>readStill(book,p,i,signal)));
  signal.throwIfAborted();
  const story={...emptyStory,title:book.title,subtitle:book.subtitle,intro:book.intro,ending:book.ending,signature:book.signature};
  const extras=['nameA','nameB','location','startDate','eventDate','from','to','institution','honor','serialNo','weather'] as const;
  for(const field of extras)story[field]=book[field]||'';
  const album:Album={
    id:'showcase-'+book.id,name:book.title,theme:book.id,updatedAt:0,story,photos,coverId:photos[book.cover].id,
    atmosphere:{...defaults,slideshow:false,music:book.id==='vinyl-record'?'piano':'off'},
  };
  // This art direction belongs to the chosen sample photograph, never the user's theme.
  const page=(await compileAlbum(album)).replace('</head>',()=>'<style>'+framing+'</style></head>');
  signal.throwIfAborted();return {album,page};
}
