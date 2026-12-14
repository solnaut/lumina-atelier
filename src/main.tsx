import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Aperture, Clapperboard, ArrowUpRight, ChevronDown, CircleCheck, FolderClosed, Plus, Maximize, Minimize, Monitor, RotateCcw, ShieldCheck, Smartphone } from 'lucide-react';
import { newId, passwordOK } from './model';
import type { Album, ThemeId } from './model';
import { themeMap } from './templates';
import { compileAlbum } from './templates/shared/htmlShell';
import { layoutHint, ThemePanel } from './components/ThemePanel';
import { PhotoPanel } from './components/Editors';
import { FinishingPanel } from './components/FinishingPanel';
import { displayAlbum, freshAlbum } from './utils/writing';
import { ExportModal } from './components/ExportModal';
import { LibraryModal } from './components/LibraryModal';
import { AppUpdater } from './components/AppUpdater';
import { createDemo, preloadDemoArt } from './utils/demoContent';
import type { DemoId } from './utils/demoContent';
import { importProject } from './utils/project';
import { useLibrary } from './utils/useLibrary';
import { isAndroid } from './utils/nativeApp';
import { stopAudition } from './utils/musicPlayback';
import './studio.css';
import './miniatures.css';

import './workflow.css';

const steps={themes:'选模板',photos:'传照片',finish:'看成品'} as const;
type Step=keyof typeof steps;

function Preview({ album, full, toggle, film }: { film:()=>void; album: Album; full: boolean; toggle: () => void }) {
  const [html,setHTML] = useState(''), [problem,setProblem] = useState('');
  const [device,setDevice] = useState<'desktop'|'mobile'>('desktop');
  const [restart,setRestart] = useState(0);
  const theme = themeMap[album.theme];
  useEffect(() => {
    let stale = false;
    const update = setTimeout(() => {
      const incomplete = album.story.lock && !passwordOK(album.story.password);
      void compileAlbum(album,{includeLock:!incomplete,includeAudio:!incomplete}).then(value => {
        if (stale) return;
        setHTML(value);
        setProblem(incomplete ? '请在「更多」补全彩蛋锁密码。' : '');
      }).catch(error => {
        if (!stale) setProblem(error instanceof Error ? error.message : '无法渲染预览。');
      });
    }, html ? 170 : 0);
    return () => { stale = true; clearTimeout(update); };
  }, [album]);

  return <main className={'stage stage-'+device} aria-label="作品预览">
    <div className="stage-toolbar">
      <div className="stage-title"><span className="preview-dot"></span><div><strong>{theme.title}</strong><small>{album.photos.length} 张 · 成品预览</small></div></div>
      <div className="stage-actions">
        <div className="device-switch" aria-label="预览设备">
          <button type="button" aria-label="桌面" aria-pressed={device==='desktop'} onClick={() => setDevice('desktop')}><Monitor size={15}/><span>桌面</span></button>
          <button type="button" aria-label="手机" aria-pressed={device==='mobile'} onClick={() => setDevice('mobile')}><Smartphone size={15}/><span>手机</span></button>
        </div>
        <div className="stage-tools"><button type="button" className="icon-button" onClick={() => setRestart(value => value+1)} title="重新播放预览" aria-label="重新播放预览"><RotateCcw size={15}/></button>
          <button type="button" className="icon-button" onClick={toggle} title={full?'恢复工作台':'展开专注预览'} aria-label={full?'恢复工作台':'展开专注预览'}>{full?<Minimize size={15}/>:<Maximize size={15}/>}</button></div>
      </div>
    </div>
    <div className="stage-canvas">
      <div className="preview-frame">
        {html ? <iframe key={restart} title="画册实时预览" sandbox="allow-scripts allow-forms" srcDoc={html}/>
          : <div className="frame-wait"><Aperture size={29} strokeWidth={1.1}/><span>正在装裱画册…</span></div>}
        {problem && <div className="preview-problem" role="status">{problem}</div>}
      </div>
    </div>
    <div className="stage-foot"><span><ShieldCheck size={13}/> 本地离线预览</span><button type="button" className="film-shortcut" onClick={film}><Clapperboard size={13}/>预览短片</button><span>{album.atmosphere.music==='off'||album.atmosphere.musicVolume===0?'无音乐':'已配乐'} · {album.photos.length} 张</span></div>
  </main>;
}

function App() {
  const [toast,setToast]=useState('');
  const [view,setView]=useState<{id:string;step:Step}>();
  const [modal,setModal]=useState<'library'|'export'|'film'|null>(null);
  const [full,setFull]=useState(false);
  const [creating,setCreating]=useState(false);
  const [practiceEdit,setPracticeEdit]=useState('');
  const library=useLibrary(setToast);
  const {album}=library;
  const shown=useMemo(()=>album&&displayAlbum(album),[album]);
  const hasPhotos=!!album?.photos.length;
  useEffect(()=>{if(modal)stopAudition()},[modal]);
  const theme=album&&themeMap[album.theme];
  const step:Step=album&&view?.id===album.id ? view.step : hasPhotos&&album?.writing?'finish':'themes';
  const focus=useRef<HTMLDivElement>(null);
  const focusNext=useRef(false);
  const practice=hasPhotos&&album!.photos.every(p=>p.camera.note==='示例参数'&&/^photo-\d+$/.test(p.id));
  useEffect(()=>{
    if(!toast)return;
    const timer=setTimeout(()=>setToast(''),4600);
    return ()=>clearTimeout(timer);
  },[toast]);
  useEffect(()=>{
    if(!focusNext.current||modal)return;
    focusNext.current=false;
    const target=focus.current?.querySelector<HTMLElement>('[data-entry],.photo-panel .upload-zone,.finish-tools button,.theme-panel h2');
    target?.focus({preventScroll:true});
  },[step,album?.id,modal]);
  function go(to:Step,id=album?.id){
    if(!id)return;
    focusNext.current=step!==to||id!==album?.id;
    setView({id,step:to});setFull(false);
    if(to!=='photos'||id!==album?.id)setPracticeEdit('');
  }
  async function create(kind?:DemoId,chosen?:ThemeId) {
    if(kind)await preloadDemoArt();
    const next=kind?createDemo(kind):freshAlbum(chosen);
    if(!kind){
      const base=chosen?themeMap[chosen].title:'未命名画册';
      let number=1;next.name=base;
      while(library.albums.some(old=>old.name===next.name))next.name=base+' '+(++number);
    }
    await library.add(next);
    go(kind?'finish':chosen?'photos':'themes',next.id);
  }
  async function newWork(chosen?:ThemeId){
    if(creating)return;
    if(album&&!hasPhotos&&!album.story.title&&album.writing?.mode==='template'&&!chosen){
      go('themes');return;
    }
    setCreating(true);
    try{await create(undefined,chosen)}
    catch(reason){setToast(reason instanceof Error?reason.message:'新建未完成，原作已保留。')}
    finally{setCreating(false)}
  }
  async function fork(item:Album){
    const next={...item,id:newId(),name:item.name+' · 改写',updatedAt:Date.now()};
    await library.add(next);
    go('finish',next.id);
    setToast('原稿已保留，正在编辑改写副本');
  }
  const edit=(update:(value:Album)=>Album)=>{if(album)library.commit(album.id,update)};
  function choose(id:ThemeId){
    if(!album)return;
    if(practice){void newWork(id);return}
    if(album.theme!==id||!hasPhotos){
      edit(item=>({...item,theme:id,name:!hasPhotos&&item.name==='我的第一本画册'?themeMap[id].title:item.name}));
    }
    if(!hasPhotos)go('photos');
    else if(album.writing||window.matchMedia('(max-width:740px)').matches)go('finish');
  }

  return <div className={'atelier quickbook'+(isAndroid?' is-android':'')}>
    <header className="topbar">
      <div className="identity"><div className="brand-icon"><Aperture size={22} strokeWidth={1.45}/></div><div><strong>拾光画册工坊</strong><span>LUMINA ATELIER</span></div></div>
      <div className="top-divider"/>
      <button className="album-picker" type="button" disabled={!album} onClick={()=>setModal('library')} aria-label="打开本地作品库">
        <FolderClosed size={16}/><span>作品库<b>{album?' / '+album.name:''}</b></span><ChevronDown size={13}/></button>
      {hasPhotos&&<button type="button" className="create-work" onClick={()=>void newWork()} disabled={creating}><Plus size={15}/>新建</button>}
      <div className="top-spacer"/>
      <span className="save-state" role="status"><CircleCheck size={14}/>{library.saved}</span>
      {album&&(hasPhotos||!album.writing)&&<button type="button" className="primary export-action" onClick={()=>setModal('export')}>导出作品 <ArrowUpRight size={17}/></button>}
    </header>
    {album&&shown&&theme?<div className={'work-area'+(full?' is-full':'')} ref={focus}>
      {!full&&<nav className="workflow-steps" aria-label="制作步骤">
        {(Object.keys(steps) as Step[]).map((key,index)=><button key={key} type="button" aria-label={steps[key]} data-step={key}
          disabled={key==='finish'&&!hasPhotos} aria-current={step===key?'step':undefined}
          onClick={()=>go(key)}><span aria-hidden="true">{index+1}</span>{steps[key]}</button>)}
      </nav>}
      <div className={'workspace flow-'+step+(hasPhotos?' has-photos':' is-new')+(full?' focus-mode':'')}>
        {!full&&<aside className="editor" aria-label="画册制作" key={'edit-'+album.id}>
          {practice&&<div className="practice-notice"><span>这是练习示例，含示例照片和文字。</span>
            <button disabled={creating} className="secondary" type="button" onClick={()=>void newWork(album.theme)}>用自己的照片做一本</button></div>}
          {step==='finish'&&hasPhotos?<FinishingPanel album={album} edit={edit} notify={setToast} fork={fork}/>:
            <div className="editor-scroll" key={step}>
              {step==='themes'?<ThemePanel album={album} onTheme={choose} practice={practice}/>:
                practice&&practiceEdit!==album.id?<div className="practice-choice">
                  <p>如需改动示例本身，可以继续练习。添加的照片将和示例内容放在一起。</p>
                  <button type="button" className="secondary" data-entry onClick={()=>setPracticeEdit(album.id)}>继续编辑这个示例</button>
                </div>:<>
                <div className="upload-heading"><small>{theme.title}</small>
                  <h2>{hasPhotos?'整理照片':'把你的照片放进来'}</h2>
                  <p>{hasPhotos?layoutHint(album):'选好照片就能看成品，不用先写字。'}</p>
                </div>
                <PhotoPanel key={album.id} album={album.writing?.mode==='template'?shown:album} edit={edit} notify={setToast} onFirst={()=>go('finish')}/>
                {!hasPhotos&&<p className="upload-hint">{layoutHint(album)||'一张就能开始，之后随时可以加照片、换模板。'}</p>}
              </>}
            </div>}
        </aside>}
        {hasPhotos&&<Preview film={()=>setModal('film')} key={album.id} album={shown} full={full} toggle={()=>setFull(value=>!value)}/>}
      </div>
    </div>:<main className="workbench-loading"><Aperture size={40} strokeWidth={1.2}/><p>{library.ready?'请选择一本画册':library.saved}</p></main>}
    <AppUpdater/>
    {album&&shown&&(modal==='export'||modal==='film')&&<ExportModal initialFilm={modal==='film'} album={shown} sourceAlbum={album} close={()=>setModal(null)} notify={setToast}/>}
    {album&&modal==='library'&&<LibraryModal albums={library.albums} active={album} close={()=>setModal(null)}
      open={id=>{library.open(id);setView(undefined);setFull(false)}} create={create}
      copy={async item=>{await library.copy(item);setView(undefined);setFull(false)}}
      rename={(item,name)=>library.commit(item.id,value=>({...value,name}))} remove={library.remove}
      import={async file=>{await library.add(await importProject(file));setView(undefined);setFull(false);setToast('工程包已恢复到作品库')}}/>}
    {toast&&<div className="toast" role="status">{toast}</div>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
