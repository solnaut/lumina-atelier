import { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { scenes } from '../model';
import type { Album, Atmosphere } from '../model';
import { isSong, licensedSongs, songKeys } from '../utils/musicCatalog';
import { beginAudition, importMusic, musicVolume, scoreFor, scoreLabel, stopAudition } from '../utils/musicPlayback';
import './MusicChooser.css';

type Props = { album: Album; onChange: (patch:Partial<Atmosphere>)=>void; notify: (text:string)=>void };
type Choice = Atmosphere['music'];
const groups = ['全部','城市','温柔','轻快','电影','声景','本地'] as const;
const soundscapes = ['box','piano','sea','campus'] as const;
const tones = ['#a68ad3','#e17887','#ecb078','#7ab6a2','#87afe3','#df9169','#91c477','#cca978'];

export function MusicChooser({album,onChange,notify}:Props) {
  const mood=album.atmosphere, choice=mood.music, level=musicVolume(mood);
  const [group,setGroup]=useState<typeof groups[number]>('全部');
  const [playing,setPlaying]=useState<Choice>();
  const [pending,setPending]=useState(false);
  const [message,setMessage]=useState('');
  const audition=useRef<ReturnType<typeof beginAudition> | undefined>(undefined);
  const generation=useRef(0);
  const file=useRef<HTMLInputElement>(null);
  useEffect(()=>{
    setMessage(''); setPending(false);
    return ()=>{generation.current++; audition.current?.cancel();};
  },[album.id,mood.audio,choice]);

  function choose(key: Choice) {
    generation.current++; setPending(false); setMessage(''); stopAudition();
    onChange({music:key,...(key!=='off' && !level ? { musicVolume:.65 } : {})});
  }
  function listen(key: Choice) {
    if (playing===key) { stopAudition(); return; }
    const score=scoreFor({...mood,music:key},true);
    if (!score) { setMessage('请先调高音量。'); return; }
    setMessage('');
    audition.current=beginAudition(score,()=>setPlaying(undefined),
      reason=>setMessage(reason instanceof Error ? reason.message : '试听失败，请换一首。'));
    setPlaying(key);
  }
  function volume(value:number) {
    if (!value) stopAudition(); else audition.current?.setVolume(value);
    onChange({musicVolume:value});
  }
  async function add(file?:File) {
    if (!file) return;
    const run=++generation.current;
    stopAudition(); setPending(true); setMessage('');
    try {
      const audio=await importMusic(file);
      if (run!==generation.current) return;
      setGroup('本地');
      onChange({music:'local',audio,audioName:file.name,...(!level ? {musicVolume:.65} : {})});
      notify('已选本地音乐。分享前仍需单独确认。');
    } catch(reason) {
      if (run===generation.current) setMessage(reason instanceof Error ? reason.message : '导入失败，原配乐已保留。');
    } finally { if (run===generation.current) setPending(false); }
  }
  function row(key: Choice,index:number) {
    const song=isSong(key) ? licensedSongs[key] : undefined;
    const name=scoreLabel(key), selected=choice===key, live=playing===key;
    return <div className={'music-line'+(selected?' picked':'')+(live?' listening':'')} key={key}>
      <button type="button" className="music-listen" data-audition={key} aria-pressed={live}
        aria-label={live?'停止试听'+name:'试听'+name} onClick={()=>listen(key)} disabled={!level}>
        <i aria-hidden="true" style={{color:tones[index%tones.length]}}>{live?<Pause size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}</i>
      </button>
      <button type="button" className="music-use" aria-pressed={selected} data-music-id={key} onClick={()=>choose(key)}>
        <span><b>{name}</b><small>{song?song.tag+' · '+song.artist:key==='local'?mood.audioName:'经典声景'}</small></span>
        {selected?<Check size={17} aria-label="已选"/>:<em>选用</em>}
      </button>
    </div>;
  }
  const visible=[...songKeys,...soundscapes].filter(key=>group==='全部'||(isSong(key)?licensedSongs[key].group===group:group==='声景'));
  return <section className="music-desk" aria-label="音乐选择">
    <div className="music-head">
      <button type="button" className="music-preview" aria-label={playing?'停止试听':'试听当前配乐'} disabled={!level || (!playing && choice==='off')} onClick={()=>playing?stopAudition():listen(choice)}>
        {playing?<Pause size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}
      </button>
      <label><select aria-label="声景" value={choice} onChange={e=>choose(e.target.value as Choice)}>
        <option value="off">静音</option>
        {mood.audio && <option value="local">本地音乐</option>}
        {Object.entries(scenes).map(([key,name])=><option key={key} value={key}>{name}</option>)}
      </select></label>
      <button type="button" className="music-off" data-music-id="off" aria-pressed={choice==='off'} onClick={()=>choose('off')}>
        <VolumeX size={15}/> 不配乐
      </button>
    </div>
    <label className="music-volume"><Volume2 size={16}/><span>音量</span>
      <input aria-label="配乐音量" type="range" min="0" max="100" step="1" value={Math.round(100*level)} onChange={e=>volume(+e.target.value/100)}/>
      <output>{Math.round(level*100)}%</output>
    </label>
    {!level && <p className="music-note">音量为零，网页与短片将不含配乐。</p>}
    <div className="music-tabs">{groups.map(x=><button type="button" key={x} aria-pressed={group===x} onClick={()=>setGroup(x)}>{x}</button>)}</div>
    <div className="music-now" role="status">{playing
      ? <button type="button" onClick={stopAudition}><Pause size={13}/> 停止试听 · {scoreLabel(playing)}</button>
      : group==='本地'?'只保存在当前工程，不上传。':songKeys.length+' 首音乐 · '+soundscapes.length+' 种声景，点唱片试听。'}</div>
    <input ref={file} type="file" hidden accept=".mp3,.m4a,.ogg,.wav" onChange={e=>{void add(e.target.files?.[0]);e.target.value='';}}/>
    {group==='本地' && <><button type="button" className="music-import sound-upload" onClick={()=>file.current?.click()}
      onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void add(e.dataTransfer.files[0]);}}>
      <Upload size={15}/><span>{pending?'正在检查音频…':mood.audioName || '选择本地音乐'}</span>{mood.audio && <em>替换</em>}
    </button>
    {mood.audio && row('local',3)}
    {mood.audio && <button type="button" className="music-remove" onClick={()=>{
      generation.current++; stopAudition(); onChange({audio:'',audioName:'',music:choice==='local'?'off':choice});
    }}><X size={13}/> 移除本地音频</button>}
    <p className="music-note">仅导入有权使用的音乐。MP3、M4A、OGG、WAV，最多 16 MiB、10 分钟。分享时另行确认。</p></>}
    {message && <p role="alert" className="error">{message}</p>}
    {visible.map(key=>row(key,[...songKeys,...soundscapes].indexOf(key)))}
    <details className="music-credits">
      <summary>曲目出处与许可</summary>
      <p>内置曲目来自 OpenGameArt，原作者以 CC0 1.0 发布。中文名为选曲标签，音频已节选、均衡音量并转为循环片段。曲名点开查看来源。</p>
      <p>The Cynic Project / cynicmusic.com / pixelsphere.org</p>
      {songKeys.map(key=>{const item=licensedSongs[key];return <p key={key}>{item.name} · <a href={'https://opengameart.org/content/'+key} target="_blank" rel="noreferrer">{item.title}</a> / {item.artist}</p>;})}
    </details>
  </section>;
}
