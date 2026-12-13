import type { MomentClip, Photo } from '../model';

// Grants live only in the open export dialog, never in the album or project.
// Check attachment identity AND bytes: neither a new card on this photo nor a mutated source inherits consent.
export type ClipGrants = ReadonlyMap<string,{original:MomentClip;src:string}>;
export function grantClips(photos:Photo[], ids:readonly string[]):ClipGrants {
  const chosen=new Set(ids);
  const result=new Map<string,{original:MomentClip;src:string}>();
  for (const photo of photos) {
    if (photo.clip && chosen.has(photo.id)) result.set(photo.id,{original:photo.clip,src:photo.clip.src});
  }
  return result;
}
export function grantsMatch(photos:Photo[],grants:ClipGrants) {
  if (!grants.size) return true;
  let matched=0;
  for (const photo of photos) {
    const grant=grants.get(photo.id);
    if (!grant) continue;
    if (photo.clip!==grant.original || photo.clip.src!==grant.src) return false;
    matched++;
  }
  return matched===grants.size;
}

const mebibyte=1024*1024, perFile=8*mebibyte, perAlbum=16*mebibyte;
const mp4='video/mp4', webm='video/webm';
const badFile='无法识别视频。请选择完整的 MP4 或 WebM 文件。';
const tooLong='每段视频不能超过 30 秒。';
const unreadable='本机无法解码或视频已损坏，请换用 H.264 MP4 或 VP8 WebM。';

function quota(bytes:number, used:number) {
  if (bytes<1) throw new Error(badFile);
  if (bytes>perFile) throw new Error('每段视频最多 8 MiB，请压缩后重试。');
  if (used+bytes>perAlbum) throw new Error('每册视频合计最多 16 MiB，请先移除其他视频。');
}
function container(head:string) {
  if (head.slice(4,8)==='ftyp' && head.length>=16 && head.slice(8,12)!=='qt  ') return mp4;
  if (head.startsWith('\x1a\x45\xdf\xa3') && head.includes('webm')) return webm;
  throw new Error(badFile);
}
export function clipBytes({src}:MomentClip) {
  return (src.length-src.indexOf(',')-1)/4*3 - (src.endsWith('==') ? 2 : src.endsWith('=') ? 1 : 0);
}

// Verify the data URL again at project import and at the public HTML boundary.
// Never trust a filename, supplied size or a URL from an editable JSON project.
export function checkedClip(raw:unknown, used=0):MomentClip {
  const {src,durationMs}=(raw || {}) as Partial<MomentClip>;
  if (typeof src!=='string' || !/^data:video\/(mp4|webm);base64,/.test(src)) throw new Error(badFile);
  if (typeof durationMs!=='number' || !Number.isInteger(durationMs) || durationMs<1 || durationMs>30000) throw new Error(tooLong);
  const clip={src,durationMs};
  quota(clipBytes(clip),used);
  const encoded=src.slice(src.indexOf(',')+1);
  if (encoded.length%4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error(badFile);
  const type=container(atob(encoded.slice(0,344)));
  if (!src.startsWith('data:'+type+';base64,')) throw new Error(badFile);
  return clip;
}

class MediaUnavailable extends Error {}

// loadedmetadata alone is insufficient: confirm a decodable video frame, not merely an audio stream.
// Recorder-produced WebM often has no duration header. Measure that case silently with a bounded clock.
function inspect(source:string, signal:AbortSignal):Promise<number> {
  return new Promise((resolve,reject)=>{
    if (signal.aborted) { reject(signal.reason); return; }
    const video=document.createElement('video');
    video.preload='auto'; video.muted=true; video.playsInline=true;
    let settled=false;
    const abort=()=>finish(signal.reason);
    const fail=()=>finish(new MediaUnavailable(unreadable));
    const timer=setTimeout(fail,12000);
    function finish(error?:unknown, durationMs?:number) {
      if (settled) return;
      settled=true; clearTimeout(timer); signal.removeEventListener('abort',abort);
      video.onerror=video.onloadeddata=video.onended=video.ontimeupdate=video.onloadedmetadata=null;
      video.pause(); video.removeAttribute('src'); video.load();
      if (error || !durationMs) reject(error || new MediaUnavailable(unreadable));
      else resolve(durationMs);
    }
    function measure(seconds:number) {
      if (seconds>30) finish(new Error(tooLong));
      else if (seconds>0 && Number.isFinite(seconds)) finish(undefined,Math.ceil(seconds*1000));
      else fail();
    }
    video.onerror=fail;
    video.onloadedmetadata=()=>{
      if (Number.isFinite(video.duration) && video.duration>30) finish(new Error(tooLong));
    };
    video.onloadeddata=()=>{
      if (!video.videoWidth || !video.videoHeight) { fail(); return; }
      if (Number.isFinite(video.duration)) { measure(video.duration); return; }
      video.ontimeupdate=()=>{ if (video.currentTime>30) finish(new Error(tooLong)); };
      video.onended=()=>measure(Number.isFinite(video.duration) ? video.duration : video.currentTime);
      try { video.playbackRate=6; void video.play().catch(fail); } catch { fail(); }
    };
    signal.addEventListener('abort',abort,{once:true});
    video.src=source;
  });
}

export async function restoreClip(raw:unknown, used:number) {
  const clip=checkedClip(raw,used);
  if (typeof document!=='undefined') {
    // Keep an otherwise valid local backup portable when this machine lacks the codec.
    try { clip.durationMs=await inspect(clip.src,new AbortController().signal); }
    catch (error) { if (!(error instanceof MediaUnavailable)) throw error; }
  }
  return clip;
}

export async function readClip(file:File, used:number, signal:AbortSignal):Promise<MomentClip> {
  quota(file.size,used);
  const head=String.fromCharCode(...new Uint8Array(await file.slice(0,256).arrayBuffer()));
  const type=container(head);
  const ext=file.name.split('.').pop()?.toLowerCase();
  if (ext!==type.split('/')[1] || (file.type && file.type!==type && file.type!=='application/octet-stream')) {
    throw new Error(badFile);
  }
  const original=file.slice(0,file.size,type);
  const url=URL.createObjectURL(original);
  let durationMs:number;
  try { durationMs=await inspect(url,signal); }
  finally { URL.revokeObjectURL(url); }
  const src=await new Promise<string>((resolve,reject)=>{
    if (signal.aborted) { reject(signal.reason); return; }
    const reader=new FileReader();
    const abort=()=>reader.abort();
    signal.addEventListener('abort',abort,{once:true});
    reader.onloadend=()=>{
      signal.removeEventListener('abort',abort);
      if (signal.aborted || !reader.result) reject(signal.reason || new Error('读取视频失败。'));
      else resolve(String(reader.result));
    };
    reader.readAsDataURL(original);
  });
  return {src,durationMs};
}
