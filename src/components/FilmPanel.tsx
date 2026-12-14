import { openScore, scoreFor, scoreLabel } from '../utils/musicPlayback';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Clapperboard, Download, Maximize2, Minimize2, Pause, Play, Square } from 'lucide-react';
import type { Album } from '../model';
import { themeMap } from '../templates';
import { routeFor, travelStyles } from '../utils/filmJourneys';
import { defaultCut, filmCuts, prepareSequence, shotAt, storyboard } from '../utils/filmFrames';
import type { FilmShape, FilmTempo, FilmCut, SampleFilm } from '../utils/filmFrames';
import { filmBitrate, filmFormats, renderFilm } from '../utils/filmRecorder';
import type { FilmProgress, Movie } from '../utils/filmRecorder';
import { download, exportName, sizeLabel } from '../utils/download';
import { isAndroid, isDesktop } from '../utils/nativeApp';
import './FilmPanel.css';

type Props = {
  album:Album; sampleFilm?:SampleFilm; autoplay?:boolean; notify:(text:string)=>void; close:()=>void;
  busy:boolean; setBusy:(busy:boolean)=>void; abortRef:RefObject<AbortController|null>;
};

function Playback({ file, audible }: { file:Blob; audible:boolean }) {
  const player=useRef<HTMLVideoElement>(null);
  useLayoutEffect(()=>{
    const url=URL.createObjectURL(file);
    const node=player.current!;
    node.src=url;
    return ()=>{ node.pause(); node.removeAttribute('src'); node.load(); URL.revokeObjectURL(url); };
  },[file]);
  return <video ref={player} className="film-playback" aria-label="短片回放" controls muted={!audible} playsInline/>;
}

function clock(t:number) {
  return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
}

// An edit can finish while this dialog is open. Discard every result, permission
// and in-flight frame with the previous snapshot, not merely the previous album id.
export function FilmPanel(props:Props) {
  const [snapshot,setSnapshot]=useState({album:props.album,sample:props.sampleFilm,version:0});
  if (snapshot.album!==props.album || snapshot.sample!==props.sampleFilm) {
    setSnapshot({album:props.album,sample:props.sampleFilm,version:snapshot.version+1});
    return null;
  }
  return <FilmWorkspace key={snapshot.version} {...props}/>;
}

function FilmWorkspace({album,notify,close,busy,setBusy,abortRef,autoplay,sampleFilm}:Props) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [shape,setShape]=useState<FilmShape>(()=>sampleFilm && album.photos.some(p=>p.width>=p.height) ? 'landscape' : 'portrait');
  const [tempo,setTempo]=useState<FilmTempo>(4.5);
  const [cut,setCut]=useState<FilmCut>(()=>sampleFilm?.cut || defaultCut(album.theme));
  // Gallery previews never inherit a private score. Local tracks require a fresh,
  // explicit grant on each open and on each change to the album snapshot.
  const selection=useMemo(()=>sampleFilm ? undefined : scoreFor(album.atmosphere,true),[album,sampleFilm]);
  const [include,setInclude]=useState(!!selection && selection.key!=='local');
  const score=include ? selection : undefined;
  const [cursor,setCursor]=useState({at:0,playing:Boolean(autoplay && !score)});
  const [time,setTime]=useState(0);
  const [focused,setFocused]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const [movie,setMovie]=useState<Movie|null>(null);
  const [progress,setProgress]=useState<FilmProgress|null>(null);
  const [error,setError]=useState('');
  const formats=useMemo(()=>filmFormats(!!score),[score]);
  const film=useMemo(()=>storyboard(album,shape,tempo,cut,sampleFilm),[album,shape,tempo,cut,sampleFilm]);
  const previewOnly=!!sampleFilm && sampleFilm.allowSave!==true;
  const authorized=!previewOnly && !film.invalidScript && (!album.story.lock || confirmed);
  const count=film.shots.length-2;
  const blocked=film.invalidScript ? '样片与分镜不匹配，请重新打开样册。' : !count ? '先在「照片」里加入至少一张照片。' : !formats.length && !previewOnly
    ? score ? '此设备不能录制带配乐的短片。请关闭本次配乐，或改选「互动网页」。'
      : '此设备可预览，但不支持录制短片。可改选「互动网页」分享照片。' : '';
  const status=formats.some(item=>item.label==='MP4') ? '优先 MP4，无法录制时改用 WebM。' : '本机使用 WebM 格式。';
  const shot=film.shots[shotAt(film,time)];
  const styleFor=(chosen:FilmCut)=>{
    const route=routeFor(album.theme,chosen);
    return route ? travelStyles[route] : filmCuts[chosen] || filmCuts.cinema;
  };
  const style=styleFor(cut);
  function jump(at:number,playing=false) {
    setTime(at); setCursor({at,playing}); setError('');
  }

  useLayoutEffect(()=>()=>abortRef.current?.abort(),[abortRef]);
  useLayoutEffect(()=>{
    if (busy || movie || !count) return;
    const node=canvas.current;
    const ctx=node?.getContext('2d',{alpha:false});
    if (!node || !ctx) return;
    const controller=new AbortController();
    const {signal}=controller;
    let frame=0, t=cursor.at;
    const stop=()=>{ controller.abort(); cancelAnimationFrame(frame); };
    const pause=()=>{ if (cursor.playing) { stop(); setCursor({at:t,playing:false}); } };
    const visibility=()=>{ if (document.hidden) pause(); };
    const failed=(reason:unknown)=>{
      if (signal.aborted) return;
      stop();
      if (cursor.playing) setCursor({at:t,playing:false});
      setError(reason instanceof Error ? reason.message : '无法预览短片。');
    };
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    delete node.dataset.time;
    const audio=cursor.playing && score ? openScore(score,signal) : undefined;
    void Promise.all([prepareSequence(film,signal,t),audio]).then(([draw,sound])=>{
      if (signal.aborted || abortRef.current) return;
      let last=performance.now(), anchor=0;
      const paint=()=>{
        draw(ctx,t); node.dataset.time=t.toFixed(3); setTime(t);
      };
      const step=(now:number)=>{
        if (signal.aborted || abortRef.current) return;
        try {
          if (now-last>=1000/30-1) {
            t=Math.min(film.seconds,sound ? cursor.at+sound.context.currentTime-anchor : t+Math.min(150,now-last)/1000);
            last=now; paint();
          }
          if (t>=film.seconds) setCursor({at:t,playing:false});
          else frame=requestAnimationFrame(step);
        } catch(reason) { failed(reason); }
      };
      paint();
      if (cursor.playing) {
        if (document.hidden) pause();
        else {
          if (sound) {
            anchor=sound.context.currentTime;
            sound.start(sound.context.destination,film.seconds,t);
          }
          frame=requestAnimationFrame(step);
        }
      }
    }).catch(failed);
    return ()=>{
      stop(); document.removeEventListener('visibilitychange',visibility); window.removeEventListener('pagehide',pause);
    };
  },[film,cursor,busy,movie,count,abortRef,score]);

  async function record() {
    if (busy || abortRef.current || blocked || !authorized || !canvas.current) return;
    const task=new AbortController();
    abortRef.current=task;
    jump(0); setFocused(false); setBusy(true);
    setProgress({message:'准备分镜…',fraction:0});
    const leave=()=>task.abort(new Error('窗口已转到后台，生成已停止。请留在前台重新生成。'));
    const hidden=()=>{ if (document.hidden) leave(); };
    const warn=(event:BeforeUnloadEvent)=>{ event.preventDefault(); event.returnValue=true; };
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',leave);
    window.addEventListener('beforeunload',warn);
    try {
      hidden();
      const result=await renderFilm(canvas.current,film,task.signal,setProgress,score);
      if (!task.signal.aborted) setMovie(result);
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name==='AbortError')) {
        setError(reason instanceof Error ? reason.message : '生成失败。可改用互动网页。');
      }
    } finally {
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',leave);
      window.removeEventListener('beforeunload',warn);
      if (abortRef.current===task) { abortRef.current=null; setBusy(false); setProgress(null); }
    }
  }

  async function save() {
    if (!movie || busy || !authorized) return;
    setBusy(true); setError('');
    try {
      const saved=await download(movie.file,exportName('拾光短片 · '+style.name,movie.format.suffix));
      if (!saved) return;
      notify((isDesktop || isAndroid ? '已保存 · ' : '已发起下载 · ')+'拾光短片 '+movie.format.label);
      close();
    } catch { setError('保存失败。短片已保留，可再次保存。'); }
    finally { setBusy(false); }
  }

  return <>
    <div className="export-settings film-settings">
      {blocked && <p role="status">{blocked}</p>}
      {movie ? <>
        <Playback file={movie.file} audible={!!score}/>
        <div className="film-metrics"><b>{style.name} · {movie.format.label} · {sizeLabel(movie.file.size)}</b>
          <span>{film.width} × {film.height} · {score ? scoreLabel(score.key) : '静音'}</span></div>
      </> : count>0 && <>
        <div className="film-metrics"><b>{themeMap[album.theme].title} / {style.name}</b>
          <span>{sampleFilm?'导演分镜':cut===defaultCut(album.theme)?'画册推荐':'本次自选'} · {film.width} × {film.height}</span>
        </div>
        <div className={focused?'film-editor film-focus':'film-editor'}>
          <div className="film-screen">
            <div className="film-monitor"><canvas key={cut+'-'+shape+'-'+tempo} ref={canvas} width={film.width} height={film.height}
              aria-label="短片分镜预览"/></div>
            {progress ? <div className="film-meter">
              <div className="film-metrics"><span role="status">{progress.message}</span><b>{Math.floor(progress.fraction*100)}%</b></div>
              <progress aria-label="短片生成进度" max="1" value={progress.fraction}/>
              <p>正在本机生成，请保持窗口在前台。</p>
            </div> : <>
              <div className="film-scrub">
                <button className="film-play" type="button" onClick={()=>jump(time>=film.seconds?0:time,!cursor.playing)}
                  aria-label={cursor.playing?'暂停预览':'播放全片'}>
                  {cursor.playing?<Pause size={14}/>:<Play size={14}/>}
                  {cursor.playing?'暂停':time>=film.seconds?'重播':'播放'}
                </button>
                <input type="range" aria-label="浏览分镜" aria-valuetext={shot.label+' '+clock(time)} min={0} max={film.seconds} step={.05}
                  value={time} onChange={event=>jump(Number(event.target.value))}/>
                <span>{clock(time)} / {clock(film.seconds)}</span>
                <button className="film-resize" type="button" aria-expanded={focused}
                  aria-label={focused?'收起预览':'放大预览'} title={focused?'收起预览':'放大预览'} onClick={()=>setFocused(!focused)}>
                  {focused?<Minimize2 size={16}/>:<Maximize2 size={16}/>}
                </button>
              </div>
              <div className="film-metrics"><span>{shot.label}</span><span>{count} 张照片 · 含片头片尾</span></div>
            </>}
          </div>
          <div className="film-options">
            {sampleFilm ? <div className="film-choice sample-title"><small>放映中 · {style.name}</small>
              <strong>{album.story.title}</strong></div> : <label className="field film-choice"><span>短片剪法</span>
              <select disabled={busy} value={cut} onChange={event=>{setCut(event.target.value as FilmCut);jump(0,cursor.playing);}}>
                {Object.keys(filmCuts).map(key=><option key={key} value={key}>
                  {styleFor(key as FilmCut).name}{key===defaultCut(album.theme)?' · 画册推荐':''}
                </option>)}
              </select>
            </label>}
            <p className="film-choice">{style.detail}</p>
            <label className="field"><span>短片画幅</span>
              <select disabled={busy} value={shape} onChange={event=>{setShape(event.target.value as FilmShape);jump(0,cursor.playing);}}>
                <option value="portrait">竖屏 9:16</option><option value="landscape">横屏 16:9</option>
              </select>
            </label>
            <label className="field"><span>{sampleFilm?'叙事节奏':film.route?'平均每张时长':'每张时长'}</span>
              <select disabled={busy} value={tempo} onChange={event=>{setTempo(Number(event.target.value) as FilmTempo);jump(0,cursor.playing);}}>
                {sampleFilm ? <>
                  <option value="3">快剪</option><option value="4.5">原定节奏</option><option value="6">舒展</option>
                </> : <>
                  <option value="3">轻快 3 秒</option><option value="4.5">标准 4.5 秒</option><option value="6">慢享 6 秒</option>
                </>}
              </select>
            </label>
            {!sampleFilm && selection && <label className="film-choice film-music">
              <input type="checkbox" data-film-music checked={include} disabled={busy}
                onChange={event=>{jump(0);setInclude(event.target.checked);}}/>
              <span>{selection.key==='local' ? '我有权使用，并同意将本地音乐录入本次短片' : '加入配乐 · '+scoreLabel(selection.key)}
                {' · '+Math.round(selection.volume*100)+'%'}</span>
            </label>}
            <div className="film-duration film-choice"><b>{film.seconds} 秒</b><span>{previewOnly?'静音 · 仅供预览':(score ? '带配乐' : '静音')+' · 约 '+sizeLabel(film.seconds*(filmBitrate+(score?128000:0))/8)}</span></div>
            {!blocked && !previewOnly && <span className="film-choice">本机生成，耗时约等于片长。{status}</span>}
          </div>
        </div>
      </>}
      {!!count && !progress && <p className="film-copy">{sampleFilm ?
        '公开图像编排。故事对白为创作，不代表图中人物的真实经历。图源见样册，不会改动你的作品。' :
        (film.hideCopy ? '无字短片。' : '只用静态照片、画册标题和落款。')+
        (score ? '配乐会跟随片长循环、淡入淡出。' : '未加入配乐。')+
        '不含动态瞬间原片、私语、地点字段或照片文件名。'}</p>}
      {!blocked && !previewOnly && album.story.lock && <label className="film-lock"><input type="checkbox" checked={confirmed}
        disabled={busy} onChange={event=>setConfirmed(event.target.checked)}/>
        我确认：短片不继承彩蛋锁，拿到文件的人无需密码就能观看。</label>}
      {error && <p role="alert" className="error">{error}</p>}
    </div>
    <div className="modal-foot film-actions">
      {previewOnly ? <button className="secondary" type="button" onClick={close}>返回样册</button> :
        progress ? <button className="secondary" type="button" onClick={()=>abortRef.current?.abort()}><Square size={13}/>取消生成</button>
        : movie ? <>
          <button className="secondary" type="button" disabled={busy} onClick={()=>{setMovie(null);setError('');}}>重新制作</button>
          <button className="primary" type="button" disabled={busy || !authorized} onClick={()=>void save()}>
            <Download size={16}/>{busy ? '正在保存…' : '保存 '+movie.format.label}</button>
        </> : <>
          <button className="secondary" type="button" onClick={close}>取消</button>
          <button className="primary" type="button" disabled={Boolean(blocked) || !authorized || busy} onClick={()=>void record()}>
            <Clapperboard size={16}/>生成短片</button>
        </>}
    </div>
  </>;
}
