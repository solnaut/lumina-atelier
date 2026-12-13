import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Aperture, Clapperboard, ArrowUpRight, BookOpenText, ChevronDown, CircleCheck, FolderClosed, Grid2X2, Images, LockKeyhole, Maximize, Minimize, Monitor, RotateCcw, ShieldCheck, SlidersHorizontal, Smartphone } from 'lucide-react';
import { blankAlbum, passwordOK } from './model';
import type { Album } from './model';
import { themes, themeMap } from './templates';
import { compileAlbum } from './templates/shared/htmlShell';
import { ThemePanel } from './components/ThemePanel';
import { MoodPanel, PhotoPanel, StoryPanel } from './components/Editors';
import { ExportModal } from './components/ExportModal';
import { LibraryModal } from './components/LibraryModal';
import { AppUpdater } from './components/AppUpdater';
import { createDemo, preloadDemoArt } from './utils/demoContent';
import type { DemoId } from './utils/demoContent';
import { importProject } from './utils/project';
import { useLibrary } from './utils/useLibrary';
import { isAndroid } from './utils/nativeApp';
import './studio.css';
import './miniatures.css';

const tabs = [
  { id:'themes', label:'方案', glyph:Grid2X2 },
  { id:'photos', label:'照片', glyph:Images },
  { id:'story', label:'故事', glyph:BookOpenText },
  { id:'mood', label:'氛围', glyph:SlidersHorizontal },
] as const;

function Preview({ album, full, toggle, film }: { film:()=>void; album: Album; full: boolean; toggle: () => void }) {
  const [html,setHTML] = useState(''), [problem,setProblem] = useState('');
  const [device,setDevice] = useState<'desktop'|'mobile'>('desktop');
  const [restart,setRestart] = useState(0);
  const theme = themeMap[album.theme];
  useEffect(() => {
    let stale = false;
    const update = setTimeout(() => {
      const incomplete = album.story.lock && !passwordOK(album.story.password);
      void compileAlbum(album,{includeLock:!incomplete}).then(value => {
        if (stale) return;
        setHTML(value);
        setProblem(incomplete ? '请在故事面板补全彩蛋锁密码。' : '');
      }).catch(error => {
        if (!stale) setProblem(error instanceof Error ? error.message : '无法渲染预览。');
      });
    }, html ? 170 : 0);
    return () => { stale = true; clearTimeout(update); };
  }, [album]);

  return <main className={'stage stage-'+device} aria-label="作品预览">
    <div className="stage-toolbar">
      <div className="stage-title"><span className="preview-dot"></span><div><strong>实时预览</strong><small>{theme.title} / {theme.full}</small></div></div>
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
        <div className="frame-bar"><div className="frame-lights" aria-hidden="true"><span></span><span></span><span></span></div>
          <span className="frame-label"><LockKeyhole size={11}/>{album.story.title || album.name}</span><span className="frame-file">HTML</span></div>
        {html ? <iframe key={restart} title="画册实时预览" sandbox="allow-scripts allow-forms" srcDoc={html}/>
          : <div className="frame-wait"><Aperture size={29} strokeWidth={1.1}/><span>正在装裱画册…</span></div>}
        {problem && <div className="preview-problem" role="status">{problem}</div>}
      </div>
    </div>
    <div className="stage-foot"><span><ShieldCheck size={13}/> 本地离线预览</span><button type="button" className="film-shortcut" onClick={film}><Clapperboard size={13}/>预览短片</button><span>{device==='mobile'?'390 px · 手机视窗':'桌面视窗'} <i></i> {album.photos.length} 张照片</span></div>
  </main>;
}

function App() {
  const [toast,setToast] = useState('');
  const [tab,setTab] = useState<typeof tabs[number]['id']>('themes');
  const [modal,setModal] = useState<'library'|'export'|'film'|null>(null);
  const [full,setFull] = useState(false);
  const library = useLibrary(setToast);
  const {album} = library;
  useEffect(() => {
    if (!toast) return;
    const timer=setTimeout(() => setToast(''),4600);
    return () => clearTimeout(timer);
  },[toast]);
  async function create(kind?: DemoId) {
    if (kind) await preloadDemoArt();
    await library.add(kind ? createDemo(kind) : blankAlbum());
    setTab('themes');
  }
  const edit = (update: (value: Album) => Album) => { if (album) library.commit(album.id,update); };
  const theme = album ? themeMap[album.theme] : themes[0];
  return <div className={'atelier' + (isAndroid ? ' is-android' : '')}>
    <header className="topbar">
      <div className="identity"><div className="brand-icon"><Aperture size={23} strokeWidth={1.45}/></div><div><strong>拾光画册工坊</strong><span>LUMINA ATELIER</span></div></div>
      <div className="top-divider"></div>
      <button className="album-picker" type="button" disabled={!album} onClick={() => setModal('library')} aria-label="打开本地作品库">
        <FolderClosed size={16} strokeWidth={1.6}/><span>{album?.name || '本地作品库'}</span><ChevronDown size={13}/></button>
      <div className="top-spacer"></div>
      <span className="save-state" role="status"><CircleCheck size={14}/>{library.saved}</span>
      <button type="button" className="primary export-action" disabled={!album} onClick={() => setModal('export')}>导出作品 <ArrowUpRight size={17}/></button>
    </header>
    {album ? <div className={'workspace'+(full?' focus-mode':'')}>
      {!full && <aside className="editor" aria-label="策展编辑面板">
        <div className="editor-head"><span className="kicker">THE WORKBENCH</span><h1>策展工作台</h1></div>
        <div className="editor-tabs" aria-label="编辑标签">{tabs.map(item =>
          <button type="button" key={item.id} aria-pressed={tab===item.id} onClick={() => setTab(item.id)}><item.glyph size={16} strokeWidth={1.65}/><span>{item.label}</span></button>
        )}</div>
        <div className="editor-scroll" key={tab}>
          {tab==='themes' && <ThemePanel album={album} onTheme={id => edit(item => ({...item,theme:id}))}/>}
          {tab==='photos' && <PhotoPanel key={album.id} album={album} edit={edit} notify={setToast}/>}
          {tab==='story' && <StoryPanel album={album} edit={edit}/>}
          {tab==='mood' && <MoodPanel album={album} edit={edit} notify={setToast} themeAccent={theme.accent}/>}
        </div>
      </aside>}
      <Preview film={()=>setModal('film')} key={album.id} album={album} full={full} toggle={() => setFull(value => !value)}/>
    </div> : <main className="workbench-loading"><Aperture size={40} strokeWidth={1.2}/><p>{library.ready?'请选择一本画册':library.saved}</p></main>}
    <AppUpdater/>
    {album && (modal==='export'||modal==='film') && <ExportModal initialFilm={modal==='film'} album={album} close={() => setModal(null)} notify={setToast}/>}
    {album && modal==='library' && <LibraryModal albums={library.albums} active={album} close={() => setModal(null)} open={library.open} create={create} copy={library.copy}
      rename={(item,name) => library.commit(item.id,value => ({...value,name}))} remove={library.remove} import={async file => {await library.add(await importProject(file));setTab('themes');setToast('工程包已恢复到作品库');}}/>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>;
}

createRoot(document.getElementById('root')!).render(<App/>);
