import { FilmFrameError, prepareSequence } from './filmFrames';
import type { Film } from './filmFrames';

const formats = [
  { label:'MP4', suffix:'.mp4', type:'video/mp4', mime:'video/mp4;codecs=avc1' },
  { label:'MP4', suffix:'.mp4', type:'video/mp4', mime:'video/mp4;codecs=avc1.42001f' },
  { label:'WebM', suffix:'.webm', type:'video/webm', mime:'video/webm;codecs=vp8' },
] as const;
type Format = typeof formats[number];
export type Movie = { format:Format; file:Blob };
export type FilmProgress = { message:string; fraction:number };
export const filmBitrate=3_000_000;
const fps=24;

export function filmFormats() {
  if (typeof MediaRecorder !== 'function' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return [];
  return formats.filter(format => {
    try { return MediaRecorder.isTypeSupported(format.mime); }
    catch { return false; }
  });
}

function capture(canvas: HTMLCanvasElement, format: Format, signal: AbortSignal, seconds: number,
  draw: (t:number)=>void): Promise<Blob> {
  return new Promise((resolve,reject) => {
    signal.throwIfAborted();
    const stream=canvas.captureStream(fps); // No system capture, microphone or audio track.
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
      stream.getTracks().forEach(track=>track.stop());
      if (error || !bytes || !stopping) reject(error || new Error('编码器没有输出完整短片'));
      else resolve(new Blob(chunks,{type:format.type}));
    }
    signal.addEventListener('abort',abort,{once:true});
    try {
      recorder=new MediaRecorder(stream,{mimeType:format.mime,videoBitsPerSecond:filmBitrate});
      recorder.ondataavailable=({data})=>{
        if (!data.size) return;
        if (data.type && data.type.split(';')[0].toLowerCase()!==format.type) { finish(new Error('视频封装不匹配')); return; }
        bytes+=data.size;
        if (bytes>128*1024*1024) { finish(new FilmFrameError('短片超过 128 MB，请加快节奏或分册导出。')); return; }
        chunks.push(data);
      };
      recorder.onerror=()=>finish(new Error('编码失败'));
      recorder.onstop=()=>finish();
      draw(0); recorder.start(1000);
      const start=performance.now();
      let lastFrame=-1;
      function tick() {
        if (done || !recorder) return;
        try {
          const t=(performance.now()-start)/1000;
          const frame=Math.floor(t*fps);
          if (frame-lastFrame>fps) throw new FilmFrameError('画面停顿过久，请保持窗口在前台并重试。');
          if (t>=seconds) {
            stopping=true; recorder.stop(); return;
          }
          if (frame!==lastFrame) { draw(t); lastFrame=frame; }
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
  await new Promise<void>((resolve,reject)=>{
    signal.throwIfAborted();
    const video=document.createElement('video');
    const url=URL.createObjectURL(file);
    const abort=()=>end(signal.reason);
    const failed=()=>end(new Error('短片回放校验失败'));
    const timer=setTimeout(failed,8000);
    function end(error?:unknown) {
      clearTimeout(timer); signal.removeEventListener('abort',abort);
      video.onloadeddata=video.onerror=null;
      video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url);
      if (error) reject(error); else resolve();
    }
    signal.addEventListener('abort',abort,{once:true});
    video.muted=true; video.playsInline=true; video.preload='auto';
    video.onloadeddata=()=>{
      // A streaming WebM can report Infinity until its last frame is decoded.
      const lengthOK=!expected || (format.type==='video/webm' && video.duration===Infinity)
        || Math.abs(video.duration-expected)<.9;
      if (lengthOK && video.videoWidth===film.width && video.videoHeight===film.height) end();
      else failed();
    };
    video.onerror=failed; video.src=url;
  });
}

export async function renderFilm(canvas: HTMLCanvasElement, film: Film, signal: AbortSignal,
  progress: (event:FilmProgress)=>void): Promise<Movie> {
  const ctx=canvas.getContext('2d',{alpha:false});
  if (!ctx || film.shots.length<3) throw new FilmFrameError('请先加入照片。');
  const probe=document.createElement('canvas'); probe.width=film.width; probe.height=film.height;
  const test=probe.getContext('2d',{alpha:false});
  if (!test) throw new FilmFrameError('无法绘制短片，可改用互动网页。');
  let attemptedMP4=false;
  for (const format of filmFormats()) {
    if (attemptedMP4 && format.label==='MP4') continue;
    signal.throwIfAborted();
    const name=format.label;
    progress({message:name==='WebM' ? '改用 WebM，正在试录…' : '正在试录 MP4…',fraction:0});
    try {
      // Test the selected resolution with non-private synthetic frames, not the user's album.
      const sample=await capture(probe,format,signal,1.15,t=>{
        test.fillStyle='#17161a'; test.fillRect(0,0,film.width,film.height);
        test.fillStyle='#e9ceb0'; test.fillRect(t*film.width*.8,0,24,film.height);
      });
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
      });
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
  throw new Error('此设备未能生成可播放的短片。可改用互动网页，或在新版 Chrome、Edge 里重试。');
}
