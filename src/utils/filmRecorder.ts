import { openScore } from './musicPlayback';
import type { MusicScore } from './musicPlayback';
import { FilmFrameError, prepareSequence } from './filmFrames';
import type { Film } from './filmFrames';

const formats = [
  { label:'MP4', suffix:'.mp4', type:'video/mp4', mime:'video/mp4;codecs=avc1' },
  { label:'MP4', suffix:'.mp4', type:'video/mp4', mime:'video/mp4;codecs=avc1.42001f' },
  { label:'WebM', suffix:'.webm', type:'video/webm', mime:'video/webm;codecs=vp8' },
] as const;
const scored = [
  { ...formats[0], mime:formats[0].mime+',mp4a.40.2' },
  { ...formats[1], mime:formats[1].mime+',mp4a.40.2' },
  { ...formats[2], mime:formats[2].mime+',opus' },
] as const;
type Format = (typeof formats | typeof scored)[number];
type Bus = Awaited<ReturnType<typeof openScore>>;
export type Movie = { format:Format; file:Blob };
export type FilmProgress = { message:string; fraction:number };
export const filmBitrate=3_000_000;
const fps=24;

export function filmFormats(withMusic=false) {
  if (typeof MediaRecorder !== 'function' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return [];
  return (withMusic ? scored : formats).filter(format => {
    try { return MediaRecorder.isTypeSupported(format.mime); }
    catch { return false; }
  });
}

function capture(canvas: HTMLCanvasElement, format: Format, signal: AbortSignal, seconds: number,
  draw: (t:number)=>void, bus?:Bus, test=false): Promise<Blob> {
  return new Promise((resolve,reject) => {
    signal.throwIfAborted();
    if (bus) draw(0);
    // Only our synthetic probe or the selected score can enter the stream.
    const stream=canvas.captureStream(fps);
    let destination: MediaStreamAudioDestinationNode | undefined;
    let tone: OscillatorNode | undefined;
    let recorder: MediaRecorder | undefined, raf=0, done=false, stopping=false, bytes=0;
    const chunks: Blob[]=[];
    const abort=()=>finish(signal.reason);
    const timer=setTimeout(()=>finish(new Error('录制超时')),seconds*1000+8000);
    function finish(error?: unknown) {
      if (done) return;
      done=true;
      clearTimeout(timer); cancelAnimationFrame(raf);
      signal.removeEventListener('abort',abort);
      if (recorder) {
        recorder.onstop=recorder.ondataavailable=recorder.onerror=null;
        if (recorder.state!=='inactive') recorder.stop();
      }
      if (test) tone?.stop(); else bus?.stop();
      tone?.disconnect(); destination?.disconnect();
      stream.getTracks().forEach(track=>track.stop());
      if (error || !bytes || !stopping) reject(error || new Error('编码器没有输出完整短片'));
      else resolve(new Blob(chunks,{type:format.type}));
    }
    signal.addEventListener('abort',abort,{once:true});
    try {
      if (bus) {
        destination=bus.context.createMediaStreamDestination();
        const audio=destination.stream.getAudioTracks()[0];
        if (!audio) throw new Error('配乐轨道不可用。');
        stream.addTrack(audio);
      }
      recorder=new MediaRecorder(stream,{mimeType:format.mime,videoBitsPerSecond:filmBitrate,
        ...(bus ? {audioBitsPerSecond:128000} : {})});
      recorder.ondataavailable=({data})=>{
        if (!data.size) return;
        if (data.type && data.type.split(';')[0].toLowerCase()!==format.type) { finish(new Error('视频封装不匹配')); return; }
        bytes+=data.size;
        if (bytes>128*1024*1024) { finish(new FilmFrameError('短片超过 128 MB，请加快节奏或分册导出。')); return; }
        chunks.push(data);
      };
      recorder.onerror=()=>finish(new Error('编码失败'));
      recorder.onstop=()=>finish();
      draw(0); recorder.start(bus ? 4000 : 1000);
      if (destination && bus) {
        if (test) {
          tone=bus.context.createOscillator();
          tone.connect(destination);
          tone.start();
        } else bus.start(destination,seconds);
      }
      const start=performance.now();
      const audioStart=bus?.context.currentTime ?? 0;
      let lastFrame=-1;
      function tick() {
        if (done || !recorder) return;
        try {
          const t=bus ? bus.context.currentTime-audioStart : (performance.now()-start)/1000;
          const frame=Math.floor(t*fps);
          if (frame-lastFrame>fps) throw new FilmFrameError('画面停顿过久，请保持窗口在前台并重试。');
          if (t>=seconds+(bus ? .045 : 0)) {
            stopping=true; recorder.stop(); return;
          }
          if (frame!==lastFrame) { draw(Math.min(t,seconds)); lastFrame=frame; }
          raf=requestAnimationFrame(tick);
        } catch (error) { finish(error); }
      }
      tick();
    } catch (error) { finish(error); }
  });
}

// isTypeSupported() is advisory. Confirm the actual container and decode a frame before offering a save.
async function verify(file: Blob, format: Format, film: Film, signal: AbortSignal, expected?: number) {
  const header = new Uint8Array(await file.slice(0,64).arrayBuffer());
  const text = String.fromCharCode(...header);
  const valid = format.type==='video/mp4' ? text.slice(4,8)==='ftyp'
    : text.startsWith('\x1a\x45\xdf\xa3') && text.includes('webm');
  if (!valid) throw new Error('视频文件头不匹配');
  const scored = format.mime.includes(',');
  if (scored) {
    const tags=new TextDecoder('latin1').decode(await file.slice(0,65536).arrayBuffer());
    const audio=format.label==='MP4' ? tags.includes('soun') && tags.includes('mp4a') : tags.includes('A_OPUS');
    if (!audio) throw new Error('短片没有正确写入配乐。');
  }
  await new Promise<void>((resolve,reject)=>{
    signal.throwIfAborted();
    const video=document.createElement('video');
    const url=URL.createObjectURL(file);
    const abort=()=>end(signal.reason);
    const failed=()=>end(new Error('短片回放校验失败'));
    const timer=setTimeout(failed,8000);
    function end(error?:unknown) {
      clearTimeout(timer); signal.removeEventListener('abort',abort);
      video.onloadeddata=video.onerror=video.ontimeupdate=video.onended=null;
      video.pause();
      video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url);
      if (error) reject(error); else resolve();
    }
    signal.addEventListener('abort',abort,{once:true});
    video.muted=true; video.playsInline=true; video.preload='auto';
    video.onloadeddata=()=>{
      // A streaming WebM can report Infinity until its last frame is decoded.
      const lengthOK=!expected || (format.type==='video/webm' && video.duration===Infinity)
        || Math.abs(video.duration-expected)<.9;
      if (!lengthOK || video.videoWidth!==film.width || video.videoHeight!==film.height) { failed(); return; }
      // Probe actual sound decoding, muted. Don't hold an entire long film as PCM.
      if (scored && 'webkitAudioDecodedByteCount' in video) {
        const check=()=>{ if (Number(video.webkitAudioDecodedByteCount)>0) end(); };
        video.ontimeupdate=check; video.onended=failed;
        void video.play().then(check,failed);
      } else end();
    };
    video.onerror=failed; video.src=url;
  });
}

export async function renderFilm(canvas: HTMLCanvasElement, film: Film, signal: AbortSignal,
  progress: (event:FilmProgress)=>void, score?: MusicScore): Promise<Movie> {
  const ctx=canvas.getContext('2d',{alpha:false});
  if (!ctx || film.shots.length<3) throw new FilmFrameError('请先加入照片。');
  const probe=document.createElement('canvas'); probe.width=film.width; probe.height=film.height;
  const test=probe.getContext('2d',{alpha:false});
  if (!test) throw new FilmFrameError('无法绘制短片，可改用互动网页。');
  const bus=score ? await openScore(score,signal) : undefined;
  try {
    return await recordWithFallback(canvas,ctx,probe,test,film,signal,progress,bus);
  } finally { bus?.close(); }
}

async function recordWithFallback(canvas:HTMLCanvasElement,ctx:CanvasRenderingContext2D,
  probe:HTMLCanvasElement,test:CanvasRenderingContext2D,film:Film,signal:AbortSignal,
  progress:(event:FilmProgress)=>void,bus?:Bus):Promise<Movie> {
  let attemptedMP4=false;
  for (const format of filmFormats(!!bus)) {
    if (attemptedMP4 && format.label==='MP4') continue;
    signal.throwIfAborted();
    const name=format.label;
    progress({message:name==='WebM' ? '改用 WebM，正在试录…' : '正在试录 MP4…',fraction:0});
    try {
      // Test the selected resolution with non-private synthetic frames, not the user's album.
      const sample=await capture(probe,format,signal,bus ? 2.35 : 1.15,t=>{
        test.fillStyle='#17161a'; test.fillRect(0,0,film.width,film.height);
        test.fillStyle='#e9ceb0'; test.fillRect(t*film.width*.8,0,24,film.height);
      },bus,true);
      await verify(sample,format,film,signal);
      const sequence=await prepareSequence(film,signal);
      attemptedMP4=name==='MP4';
      let previous=-1;
      const file=await capture(canvas,format,signal,film.seconds,t=>{
        const index=sequence(ctx,t), step=Math.floor(t*5);
        if (step!==previous) {
          previous=step;
          progress({message:name+' · '+film.shots[index].label,fraction:t/film.seconds});
        }
      },bus);
      progress({message:'正在检查 '+name+' 回放…',fraction:1});
      await verify(file,format,film,signal,film.seconds);
      signal.throwIfAborted();
      return {format,file};
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof FilmFrameError) throw error;
      // The next available codec gets an independent recording. Never rename a failed MP4 as WebM.
    }
  }
  if (bus) throw new Error('未能生成带配乐的短片。请更换曲目或关闭本次配乐后重试，也可改用互动网页。');
  throw new Error('此设备未能生成可播放的短片。可改用互动网页，或在新版 Chrome、Edge 里重试。');
}
