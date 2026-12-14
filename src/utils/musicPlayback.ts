/// <reference types="vite/client" />
import { safeAudio, scenes } from '../model';
import type { Atmosphere } from '../model';
import { isSong } from './musicCatalog';
import { legacyLoop } from './musicLegacy';
import { readAudio } from './images';

type Key = Atmosphere['music'];
export type MusicScore = { key: Exclude<Key,'off'>; volume: number; local?: string };
export const musicVolume = (mood: Atmosphere) => typeof mood.musicVolume==='number' && Number.isFinite(mood.musicVolume)
  ? Math.max(0,Math.min(1,mood.musicVolume)) : .65;
export const scoreLabel = (key: Key) => key==='local' ? '本地音乐' : key==='off' ? '不配乐' : scenes[key];

export function scoreFor(mood: Atmosphere, allowLocal=false): MusicScore | undefined {
  const { music:key } = mood;
  const volume = musicVolume(mood);
  if (!volume || key==='off') return;
  if (key==='local') return allowLocal && safeAudio(mood.audio) ? {key,volume,local:mood.audio} : undefined;
  if (Object.hasOwn(scenes,key)) return {key,volume};
}

async function encoded(score: MusicScore) {
  const key = score.key;
  if (key==='local') {
    if (!safeAudio(score.local)) throw new Error('请重新选择本地音乐。');
    return score.local;
  }
  if (!isSong(key)) return '';
  // The portable hosts use nosniff and serve JS (not audio assets). Keep an
  // independent lazy module per track, with no CDN or absolute-root lookup.
  const files = import.meta.glob<string>('../music/*.ogg',{ query:'?inline', import:'default' });
  const song = await files['../music/'+key+'.ogg']?.();
  if (!song?.startsWith('data:') || !song.includes(';base64,')) throw new Error('配乐加载失败，请稍后重试或选择不配乐。');
  return 'data:audio/ogg;base64,'+song.slice(song.indexOf(',')+1);
}

export async function packSound(mood: Atmosphere, includeAudio?: boolean) {
  const score = scoreFor(mood,includeAudio!==false);
  return {
    music: score?.key ?? 'off', audio: score ? await encoded(score) : '',
    musicVolume: musicVolume(mood), musicLabel: score ? scoreLabel(score.key) : '',
  };
}

async function decode(context: BaseAudioContext, url: string) {
  try {
    const raw = atob(url.slice(url.indexOf(',')+1));
    const bytes = new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) bytes[i] = raw.charCodeAt(i);
    const b = await context.decodeAudioData(bytes.buffer);
    if (!b.length || !Number.isFinite(b.duration)) throw new Error();
    return b;
  } catch {
    throw new Error('这段配乐无法解码，请换一首或选择不配乐。');
  }
}

export async function importMusic(file: File) {
  if (!file.size || file.size>16*1024*1024) throw new Error('请选取不超过 16 MiB 的非空音乐文件。');
  const url = await readAudio(file);
  if (!safeAudio(url)) throw new Error('请选择 MP3、M4A、OGG 或 WAV 音频。');
  const b = await decode(new OfflineAudioContext(1,1,16000),url);
  if (b.duration>600) throw new Error('音乐过长，请截取 10 分钟以内的片段。');
  return url;
}

// Call during a click. Never route the recording graph to the speakers.
export async function openScore(score: MusicScore, signal: AbortSignal) {
  signal.throwIfAborted();
  const context = new AudioContext({sampleRate:48000});
  let current: AudioBufferSourceNode | undefined;
  const stop = () => {
    current?.stop(); current?.disconnect(); current=undefined;
  };
  const close = () => {
    stop();
    if (context.state!=='closed') void context.close().catch(()=>{});
    signal.removeEventListener('abort',close);
  };
  signal.addEventListener('abort',close,{once:true});
  let timer=0;
  try {
    await Promise.race([
      context.resume(),
      new Promise<never>((_,fail)=>{timer=window.setTimeout(()=>fail(new Error('请允许播放声音后再试。')),5000);}),
    ]);
    clearTimeout(timer);
    signal.throwIfAborted();
    const url = await encoded(score);
    signal.throwIfAborted();
    const buffer = url ? await decode(context,url) : legacyLoop(context,score.key as keyof typeof scenes);
    signal.throwIfAborted();
    const mix = context.createGain();
    function start(destination: AudioNode=context.destination, duration=Infinity, offset=0) {
      signal.throwIfAborted();
      if (current) throw new Error('请停止当前配乐后再试。');
      mix.disconnect(); mix.gain.cancelScheduledValues(context.currentTime);
      const node = context.createBufferSource();
      node.buffer=buffer; node.loop=true;
      const now=context.currentTime, remaining=duration-offset;
      const fadeIn=Math.min(.55,duration/4), fadeOut=Math.min(1.2,duration/5);
      const value=score.volume;
      mix.gain.setValueAtTime(value*Math.max(0,Math.min(1,offset/fadeIn,remaining/fadeOut)),now);
      if (offset<fadeIn) mix.gain.linearRampToValueAtTime(value,now+fadeIn-offset);
      if (Number.isFinite(remaining)) {
        if (remaining>fadeOut) mix.gain.setValueAtTime(value,now+remaining-fadeOut);
        mix.gain.linearRampToValueAtTime(0,now+Math.max(0,remaining));
      }
      node.connect(mix).connect(destination);
      node.start(now,offset%buffer.duration);
      if (Number.isFinite(remaining)) node.stop(now+Math.max(0,remaining));
      current=node;
      return node;
    }
    return { context, start, stop, close, setVolume(value:number) {
      const time=context.currentTime;
      mix.gain.cancelScheduledValues(time);
      mix.gain.setTargetAtTime(value,time,.025);
    }};
  } catch (error) { clearTimeout(timer); close(); throw error; }
}

let audition: AbortController | undefined;
export function stopAudition() {
  audition?.abort(); audition=undefined;
  // The preview uses an opaque, sandboxed srcdoc origin. Send only an idempotent
  // stop signal to this studio's own frame, never a title, URL or song choice.
  document.querySelector<HTMLIFrameElement>('iframe[title="画册实时预览"]')
    ?.contentWindow?.postMessage('lumina:stop-background','*');
}
export function beginAudition(score: MusicScore, stopped: ()=>void, failure: (reason:unknown)=>void) {
  stopAudition();
  const control = audition = new AbortController();
  const {signal} = control;
  const cancel=()=>control.abort();
  signal.addEventListener('abort',()=>{
    if (audition===control) audition=undefined;
    stopped();
  },{once:true});
  window.addEventListener('pagehide',cancel,{signal});
  window.addEventListener('blur',cancel,{signal});
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) cancel(); },{signal});
  let bus: Awaited<ReturnType<typeof openScore>> | undefined;
  let volume=score.volume;
  void openScore(score,signal).then(engine=>{
    if (signal.aborted) return;
    bus=engine;
    const node=engine.start();
    if (volume!==score.volume) engine.setVolume(volume);
    node.addEventListener('ended',cancel,{once:true});
  }).catch(error=>{ if(!signal.aborted) { cancel(); failure(error); } });
  return { cancel, setVolume(value:number) { volume=value; bus?.setVolume(value); } };
}
