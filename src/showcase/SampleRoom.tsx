import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExportModal } from '../components/ExportModal';
import { sampleStory } from '../utils/filmFrames';
import type { SampleFilm } from '../utils/filmFrames';
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Clapperboard, Images, RotateCcw } from 'lucide-react';
import { themeMap } from '../templates';
import { guide, openExhibit, swatch } from './catalogue';
import type { Edition, Exhibit } from './catalogue';
import './showcase.css';

type Props={books:Edition[]; initial:Edition; close:()=>void};

function Source({url,label}:{url?:string;label:string}){
  if(!url||!/^https:\/\/[a-z0-9]/i.test(url))return <span>{label}</span>;
  return <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{label}<ArrowUpRight size={12}/></a>;
}
function Credits({book,edition,photo}:{book:Edition;edition?:Exhibit;photo:number}){
  const pane=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const item=pane.current?.querySelector<HTMLElement>('[data-photo-credit="'+photo+'"]');
    if(!item){pane.current?.focus({preventScroll:true});return}
    item.scrollIntoView({block:'center'});item.focus({preventScroll:true});
  },[photo]);
  return <section ref={pane} className="sample-provenance" aria-label="图片出处" tabIndex={0}>
    <h3>照片与署名</h3>
    <p>公开图库素材，故事为示例编排。图片已缩放、转码，版面与影片会按构图裁切。仅在点击外部链接时访问来源网站。</p>
    <ol>{book.photos.map((p,i)=><li key={p.file} tabIndex={-1} data-photo-credit={i}>
      <img src={edition?.album.photos[i].src || swatch(book,i)} alt={p.title}/>
      <div><h4>{String(i+1).padStart(2,'0')}　{p.title}</h4><p>{p.caption}</p>
        {p.workTitle && <small>{p.workTitle}</small>}
        <div className="sample-sources"><Source url={p.authorUrl} label={p.author}/><Source url={p.licenseUrl} label={p.license}/>
          <Source url={p.sourceUrl} label="作品页"/>{p.originalUrl&&<Source url={p.originalUrl} label="原图"/>}</div>
        {p.institution&&<small>{p.institution}</small>}
        {p.creditLine&&<small>{p.creditLine}</small>}
        {p.changes&&<small>{p.changes}</small>}
      </div>
    </li>)}</ol>
  </section>;
}

function Work({book}:{book:Edition}){
  const [edition,show]=useState<Exhibit>();
  const [failed,fail]=useState(false);
  const [retry,load]=useState(0);
  const [source,setSource]=useState<number>();
  const [movie,setMovie]=useState<SampleFilm>();
  const play=useRef<HTMLButtonElement>(null);
  const credits=source!==undefined;
  const attribution=book.photos[book.cover].author;
  const fictional=['wedding-cinema','oriental-romance','graduation-diploma','pocket-memory-os','polaroid-desk'].includes(book.id);
  useEffect(()=>{
    const task=new AbortController();
    void openExhibit(book,task.signal).then(result=>{if(!task.signal.aborted)show(result);})
      .catch(()=>{if(!task.signal.aborted)fail(true);});
    return ()=>task.abort();
  },[book,retry]);
  return <>
    <div className="sample-stage">
      {edition ? <iframe hidden={credits} title={book.title+' · 互动样册'} sandbox="allow-scripts allow-forms" srcDoc={edition.page}/>
        : !credits && (failed? <div className="sample-wait" role="alert"><b>这套样册暂时没能打开</b><span>本地素材可能不完整。你的作品没有改动。</span>
          <button type="button" onClick={()=>{fail(false);load(n=>n+1)}}><RotateCcw size={15}/>重新载入</button></div>
          :<div className="sample-wait" role="status"><img alt="" src={swatch(book,book.cover)}/><span>正在打开《{book.title}》…</span></div>)}
      {credits&&<Credits book={book} edition={edition} photo={source}/>}
    </div>
    <aside className="sample-card" aria-label="样册说明">
      <div className="sample-intro">
        <div className="sample-byline"><span>{themeMap[book.id].title}</span><span>{book.photos.length} 张</span></div>
        <h2 id="sample-title">{book.title}</h2><p>{book.subtitle}</p>
      </div>
      <div className="sample-guide"><blockquote>{book.intro}</blockquote><h3>从这里开始</h3><p>{guide[book.id]}</p></div>
      <div className="sample-details">
        <div className="sample-strip">{book.photos.map((p,i)=>
          <button key={p.file} type="button" onClick={()=>setSource(i)} aria-label={'查看署名：'+p.title}>
            <img alt="" src={swatch(book,i)}/>
          </button>)}</div>
        <button className="sample-by" type="button" title={attribution} onClick={()=>setSource(book.cover)}>
          <span>封面图 · {attribution}</span><ArrowUpRight size={13}/>
        </button>
        <p className="sample-info">公开图库 · {fictional?'人名与对白为演示情节':'故事为示例编排'}<span>只读，不存入作品库</span></p>
        <div className="sample-actions">
          <button type="button" ref={play} className="sample-film" disabled={!edition} onClick={()=>{if(edition)setMovie(sampleStory(edition.album))}}><Clapperboard size={15}/>看样片</button>
          <button type="button" className="sample-credit" onClick={()=>setSource(credits?undefined:-1)}><Images size={15}/>{credits?'查看画册':'照片与署名'}</button>
        </div>
      </div>
    </aside>
    {movie&&edition&&createPortal(<ExportModal initialFilm sampleFilm={movie} album={edition.album} notify={()=>{}}
      close={()=>{setMovie(undefined);requestAnimationFrame(()=>play.current?.focus({preventScroll:true}))}}/>,document.body)}
  </>;
}

export function SampleRoom({books,initial,close}:Props){
  const dialog=useRef<HTMLDialogElement>(null);
  const [chosen,setChosen]=useState(initial);
  const i=books.indexOf(chosen);
  const step=(n:number)=>setChosen(books[(i+n+books.length)%books.length]);
  useLayoutEffect(()=>{
    const node=dialog.current!, previous=document.activeElement;
    node.showModal();
    return ()=>{node.close();if(previous instanceof HTMLElement)previous.focus({preventScroll:true});};
  },[]);
  return <dialog ref={dialog} className="sample-room" data-sample={chosen.id} aria-labelledby="sample-title"
    onCancel={event=>{if(event.target===event.currentTarget){event.preventDefault();close()}}}>
    <header className="sample-top">
      <button type="button" onClick={close}><ArrowLeft size={16}/>返回工作台</button>
      <span className="sample-label">成品样册 <em>只读</em></span>
      <nav aria-label="切换成品样册">
        <button type="button" aria-label="上一套样册" onClick={()=>step(-1)}><ChevronLeft size={17}/></button>
        <span aria-live="polite">{String(i+1).padStart(2,'0')} / {String(books.length).padStart(2,'0')}</span>
        <button type="button" aria-label="下一套样册" onClick={()=>step(1)}><ChevronRight size={17}/></button>
      </nav>
    </header>
    <Work key={chosen.id} book={chosen}/>
  </dialog>;
}
