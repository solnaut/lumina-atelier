import { useEffect, useRef, useState } from 'react';
import { Film, Play, X } from 'lucide-react';
import type { MomentClip, Photo } from '../model';
import { clipBytes, readClip } from '../utils/moments';
import { sizeLabel } from '../utils/download';
import './MomentCard.css';

const label=(clip:MomentClip)=>(clip.durationMs/1000).toFixed(1)+' 秒 · '+sizeLabel(clipBytes(clip));
const release=(node:HTMLVideoElement)=>{
  node.onerror=null; node.pause(); node.removeAttribute('src'); node.load();
};

function MomentPreview({photo,clip}:{photo:Photo;clip:MomentClip}) {
  const player=useRef<HTMLVideoElement>(null);
  const [playing,setPlaying]=useState(false);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const video=player.current!;
    const stop=()=>{ release(video); setPlaying(false); };
    const hide=()=>{ if (document.hidden) stop(); };
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',stop);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',stop); release(video);
    };
  },[]);
  function play() {
    const video=player.current!;
    const fail=()=>{
      if (video.onerror!==fail) return;
      release(video); setPlaying(false); setFailed(true);
    };
    video.onerror=fail; video.muted=true; video.src=clip.src;
    setFailed(false); setPlaying(true);
    void video.play().catch(fail);
  }
  return <>
    <div className="moment-screen">
      <video ref={player} hidden={!playing} muted controls playsInline preload="none" poster={photo.thumb} aria-label="动态瞬间预览"/>
      {!playing && <button type="button" aria-label="播放动态瞬间" onClick={play}>
        <img src={photo.thumb} alt=""/><span><Play size={15}/>点播 · {label(clip)}</span>
      </button>}
    </div>
    {failed && <p className="error" role="alert">本机无法播放此视频，已保留原视频和照片。可换用 H.264 MP4。</p>}
  </>;
}

export function MomentCard({photo,photos,change}:{photo:Photo;photos:Photo[];change:(clip?:MomentClip)=>void}) {
  const input=useRef<HTMLInputElement>(null);
  const task=useRef<AbortController|null>(null);
  const [error,setError]=useState('');
  const [checking,setChecking]=useState(false);
  const [revision,setRevision]=useState(0);
  useEffect(()=>()=>task.current?.abort(),[]);
  async function upload(file?:File) {
    if (!file || task.current) return;
    const controller=new AbortController();
    task.current=controller;
    setChecking(true); setError('');
    const used=photos.reduce((sum,p)=>sum+(p!==photo && p.clip ? clipBytes(p.clip) : 0),0);
    try {
      const clip=await readClip(file,used,controller.signal);
      if (!controller.signal.aborted) {
        change(clip); setRevision(value=>value+1);
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : '视频未能加入。');
    } finally {
      task.current=null;
      if (!controller.signal.aborted) setChecking(false);
    }
  }
  return <section className="moment-card" aria-label="动态瞬间">
    <div className="moment-heading"><Film size={15}/>动态瞬间 <small>MP4 / WebM</small></div>
    {photo.clip && <MomentPreview key={revision} clip={photo.clip} photo={photo}/>}
    <p>每段最多 30 秒、8 MiB，全册最多 16 MiB。网页默认只展示照片。</p>
    <input ref={input} hidden type="file" accept="video/mp4,video/webm,.mp4,.webm" disabled={checking}
      onChange={event=>{void upload(event.target.files?.[0]);event.target.value='';}}/>
    <div className="moment-actions">
      <button type="button" className="secondary" disabled={checking} onClick={()=>input.current?.click()}>
        {checking ? '正在检查视频…' : photo.clip ? '替换视频' : '添加动态瞬间'}</button>
      {photo.clip && <button type="button" className="subtle danger" disabled={checking}
        onClick={()=>{setError('');change();}}><X size={13}/>移除视频</button>}
    </div>
    {error && <p role="alert" className="error">{error}{photo.clip ? ' 原视频未更改。' : ''}</p>}
  </section>;
}

export function MomentOptions({photos,selected,disabled,change}:{
  photos:Photo[];selected:readonly string[];disabled:boolean;change:(ids:string[])=>void;
}) {
  if (!photos.some(photo=>photo.clip)) return null;
  return <fieldset className="moment-options" data-moment-options disabled={disabled}>
    <legend>动态瞬间 · 已选 {selected.length} 段</legend>
    <p>{disabled ? '这本画册开启了彩蛋锁。保留锁后才能加入视频。'
      : '只打包勾选的视频原件，默认静音点播。关闭背景音乐不会移除视频原声或可能含拍摄位置的媒体元数据。'}</p>
    <div>{photos.map((photo,i)=>photo.clip && <label key={photo.id}>
      <input type="checkbox" checked={selected.includes(photo.id)} onChange={event=>change(event.target.checked
        ? [...selected,photo.id] : selected.filter(id=>id!==photo.id))}/>
      <img src={photo.thumb} alt=""/>
      <span>第 {i+1} 张 · {photo.title || '未命名照片'}<small>{label(photo.clip)}</small></span>
    </label>)}</div>
  </fieldset>;
}
