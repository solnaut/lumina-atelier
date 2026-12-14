import { stopAudition, musicVolume, scoreLabel } from '../utils/musicPlayback';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Download, FileCode2, FolderArchive, Image, Printer, Clapperboard, X } from 'lucide-react';
import { grantClips, grantsMatch } from '../utils/moments';
import type { ClipGrants } from '../utils/moments';
import { MomentOptions } from './MomentCard';
import { FilmPanel } from './FilmPanel';
import type { SampleFilm } from '../utils/filmFrames';
import { passwordOK } from '../model';
import type { Album } from '../model';
import { compileAlbum } from '../templates/shared/htmlShell';
import { compressPhoto, qualities } from '../utils/images';
import type { Quality } from '../utils/images';
import { posterLayouts, renderPoster } from '../utils/posterExporter';
import type { PosterLayout } from '../utils/posterExporter';
import { openPrint } from '../utils/printExporter';
import { projectJSON } from '../utils/project';
import { download, exportName, sizeLabel } from '../utils/download';
import { isAndroid, isDesktop } from '../utils/nativeApp';

const noClips: ClipGrants = new Map();
const formats = [
  { id: 'html', label: '互动网页', suffix: '.html', glyph: FileCode2, description: '照片、版式和互动都在一份文件里。下载后可直接在浏览器中打开。' },
  { id: 'png', label: '高清海报', suffix: '.png', glyph: Image, description: '以 2 倍像素尺寸绘制，适合保存、分享或冲印。' },
  { id: 'pdf', label: '纪念画册', suffix: '.pdf', glyph: Printer, description: '按 A4 分页排版。在打印窗口选择「另存为 PDF」。' },
  { id: 'json', label: '工程包', suffix: '.lumina.json', glyph: FolderArchive, description: '保留照片、音频和编辑设置，可在作品库重新导入。' },
  { id: 'film', label: '拾光短片', suffix: '配乐可选 · 9:16 / 16:9', glyph: Clapperboard, description: '' },
] as const;
type Format = typeof formats[number];

export function ExportModal({ album, sourceAlbum, close, notify, initialFilm=false, sampleFilm }: { sourceAlbum?:Album; initialFilm?:boolean; sampleFilm?:SampleFilm; album: Album; close: () => void; notify: (text: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const filmAbort = useRef<AbortController | null>(null);
  const [chosen, setFormat] = useState<Format>(initialFilm ? formats.find(x=>x.id==='film')! : formats[0]);
  const format = sampleFilm ? formats.find(x=>x.id==='film')! : chosen;
  const [quality, setQuality] = useState<Quality>('high');
  const [soundConsent, setSoundConsent] = useState<Album | null>(null);
  const [lock, setLock] = useState(album.story.lock);
  const canEmbedAudio = album.atmosphere.music === 'local' && Boolean(album.atmosphere.audio)
    && musicVolume(album.atmosphere)>0 && (!album.story.lock || lock);
  const embedAudio = canEmbedAudio && soundConsent===album;
  useEffect(() => { if (soundConsent && !embedAudio) setSoundConsent(null); },[soundConsent,embedAudio]);
  const [consent, setConsent] = useState<{album:Album; grants:ClipGrants} | null>();
  const grants = consent?.album===album && grantsMatch(album.photos,consent.grants) ? consent.grants : noClips;
  // null keeps the revocation notice visible without retaining the old album or its grants.
  useEffect(() => { if (consent && grants===noClips) setConsent(null); },[consent,grants]);
  const [layout, setLayout] = useState<PosterLayout>('classic');
  // A delayed attachment replacement can finish with the dialog open. Invalidate both the
  // checkboxes and the download synchronously, before effects even run on this new snapshot.
  const request = useMemo(() => ({album,format,quality,embedAudio,lock,grants}),[album,format,quality,embedAudio,lock,grants]);
  const [built, setBuilt] = useState<{request:typeof request; file:Blob}>();
  const html = built?.request===request ? built.file : null;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { stopAudition(); dialog.current?.showModal(); }, []);
  useEffect(() => {
    let stale = false;
    setBuilt(undefined); setError('');
    if (format.id === 'html') {
      if (album.story.lock && lock && !passwordOK(album.story.password)) {
        setError('请在「更多」中填写 4–8 位数字密码，或关闭本次彩蛋锁。');
      } else {
        const build = async () => {
          const photos = [];
          for (const photo of album.photos) {
            if (stale) return;
            photos.push(await compressPhoto(photo, quality));
          }
          if (stale) return;
          const page = await compileAlbum({ ...album, photos }, { includeAudio: embedAudio, includeLock: lock, clipGrants: grants });
          if (stale) return;
          const file = new Blob([page], { type: 'text/html;charset=utf-8' });
          setBuilt({request,file});
        };
        void build().catch(reason => { if (!stale) setError(reason instanceof Error ? reason.message : '网页打包失败。'); });
      }
    }
    return () => { stale = true; };
  }, [request]);

  async function submit() {
    if (sampleFilm) return;
    const title = album.story.title || album.name;
    setError('');
    setBusy(true);
    try {
      let saved = false;
      if (format.id === 'html' && html) {
        if (!grantsMatch(album.photos,grants)) throw new Error('动态瞬间已更换，请重新勾选。');
        saved = await download(html, exportName(album.story.lock && lock ? '拾光画册 · 待拆封' : title, '.html'));
      }
      if (format.id === 'png') saved = await download(await renderPoster(album, layout), exportName(title + ' · ' + posterLayouts[layout], '.png'));
      if (format.id === 'pdf') {
        await openPrint(album);
        saved = true;
      }
      if (format.id === 'json') saved = await download(new Blob([projectJSON(sourceAlbum ?? album)], { type: 'application/json;charset=utf-8' }), exportName(title, '.lumina.json'));
      if (!saved) return;
      notify(format.id === 'pdf' ? '打印版画册已打开' : (isAndroid || isDesktop ? '已保存 · ' : '已发起下载 · ') + format.label);
      close();
    } catch (reason) { setError(reason instanceof Error ? reason.message : '导出失败，请重试。'); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} data-film-sample={sampleFilm?'yes':undefined} className={'modal export-modal'+(format.id==='film'?' film-room':'')} onCancel={event => { event.preventDefault(); if (!busy) close(); else filmAbort.current?.abort(); }} aria-labelledby="export-title">
    <div className="modal-head"><div><span className="kicker">{sampleFilm?'CURATED SCREENING':'FINISHING ROOM'}</span><h2 id="export-title">{sampleFilm?'示例短片':format.id==='film'?'拾光短片':'导出作品'}</h2></div>
      <button className="icon-button" type="button" onClick={close} disabled={busy} aria-label="关闭"><X size={18}/></button></div>
    {!sampleFilm && <div className="export-grid" aria-label="导出格式">
      {formats.map(option => <button key={option.id} data-format={option.id} className={option.id === format.id ? 'chosen' : ''} type="button" onClick={() => {
        if (format !== option) { setConsent(undefined); setSoundConsent(null); setFormat(option); }
      }} disabled={busy} aria-pressed={option.id === format.id}>
        <option.glyph size={20} strokeWidth={1.5}/><span>{option.label}<small>{option.suffix}</small></span>
      </button>)}
    </div>}
    {format.id === 'film' ? <FilmPanel sampleFilm={sampleFilm} autoplay={initialFilm || !!sampleFilm} album={album} close={close} notify={notify}
      busy={busy} setBusy={setBusy} abortRef={filmAbort}/> : <>
    <div className="export-settings">
      <p>{format.description}</p>
      {format.id === 'html' && <>
        <label className="field"><span>图像画质</span><select value={quality} onChange={event => setQuality(event.target.value as Quality)}>
          {Object.entries(qualities).map(([key, value]) => <option key={key} value={key}>{value.label}{Number.isFinite(value.max) ? ' · ' + value.max + ' px' : ''}</option>)}
        </select></label>
        <div className="export-checks">
          <label><input type="checkbox" checked={embedAudio} disabled={!canEmbedAudio} onChange={event => setSoundConsent(event.target.checked ? album : null)}/>内嵌本地音频</label>
          <label><input type="checkbox" checked={lock} disabled={!album.story.lock} onChange={event => {
            setConsent(undefined); setSoundConsent(null); setLock(event.target.checked);
          }}/>保留纪念日彩蛋锁</label>
        </div>
        {album.atmosphere.music!=='local' && album.atmosphere.music!=='off' && musicVolume(album.atmosphere)>0 &&
          <p>配乐 · {scoreLabel(album.atmosphere.music)}，接收者点播放才会响起。</p>}
        {embedAudio && <p>网页将包含本地音乐原文件及其元数据。请确认你有权分享这段音乐。</p>}
        {album.atmosphere.music==='local' && album.story.lock && !lock && <p>须保留彩蛋锁才能加入本地音乐。</p>}
        {album.atmosphere.audio && !embedAudio && <p>本次网页不含本地背景音频，工程包仍会保留这段配乐。</p>}
        {consent!==undefined && grants===noClips && <p role="status">画册已更新，动态瞬间的勾选已清空。请重新确认。</p>}
        <MomentOptions photos={album.photos} selected={[...grants.keys()]} disabled={album.story.lock && !lock}
          change={ids=>setConsent(ids.length ? {album,grants:grantClips(album.photos,ids)} : undefined)}/>
        <div className="export-estimate" aria-live="polite"><span>单文件体积</span><b>{html ? sizeLabel(html.size) : (error ? '—' : '计算中…')}</b></div>
      </>}
      {format.id === 'png' && <label className="field"><span>海报版式</span><select value={layout} onChange={event => setLayout(event.target.value as PosterLayout)}>
        {Object.entries(posterLayouts).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select></label>}
      {format.id === 'json' && <p className="error">工程包保留全部草稿，含未显示的文字、原媒体和锁密码。原视频、原声和媒体元数据均未加密。仅供本人续编备份，请勿用于分享。</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
    <div className="modal-foot"><button className="secondary" type="button" onClick={close} disabled={busy}>取消</button>
      <button className="primary" type="button" onClick={() => void submit()} disabled={busy || (format.id === 'html' && !html)}>
        {format.id === 'pdf' ? <ArrowUpRight size={16}/> : <Download size={16}/>}
        {busy ? '正在导出…' : format.id === 'pdf' ? '打开打印画册' : '下载' + format.label}
      </button></div>
    </>}
  </dialog>;
}
