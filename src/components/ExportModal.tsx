import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, FileCode2, FolderArchive, Image, Printer, X } from 'lucide-react';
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

const formats = [
  { id: 'html', label: '互动网页', suffix: '.html', glyph: FileCode2, description: '照片、版式和互动都在一份文件里。下载后可直接在浏览器中打开。' },
  { id: 'png', label: '高清海报', suffix: '.png', glyph: Image, description: '以 2 倍像素尺寸绘制，适合保存、分享或冲印。' },
  { id: 'pdf', label: '纪念画册', suffix: '.pdf', glyph: Printer, description: '按 A4 分页排版。在打印窗口选择「另存为 PDF」。' },
  { id: 'json', label: '工程包', suffix: '.lumina.json', glyph: FolderArchive, description: '保留照片、音频和编辑设置，可在作品库重新导入。' },
] as const;
type Format = typeof formats[number];

export function ExportModal({ album, close, notify }: { album: Album; close: () => void; notify: (text: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [format, setFormat] = useState<Format>(formats[0]);
  const [quality, setQuality] = useState<Quality>('high');
  const [audio, setAudio] = useState(true);
  const [lock, setLock] = useState(album.story.lock);
  const [layout, setLayout] = useState<PosterLayout>('classic');
  const [html, setHtml] = useState<Blob | null>(null);
  const [estimate, setEstimate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    let stale = false;
    setHtml(null); setError(''); setEstimate('');
    if (format.id === 'html') {
      if (album.story.lock && lock && !passwordOK(album.story.password)) {
        setError('请在故事面板填写 4–8 位数字密码，或关闭本次彩蛋锁。');
      } else {
        const build = async () => {
          const photos = [];
          for (const photo of album.photos) {
            if (stale) return;
            photos.push(await compressPhoto(photo, quality));
          }
          if (stale) return;
          const page = await compileAlbum({ ...album, photos }, { includeAudio: audio, includeLock: lock });
          if (stale) return;
          const file = new Blob([page], { type: 'text/html;charset=utf-8' });
          setHtml(file); setEstimate(sizeLabel(file.size));
        };
        void build().catch(reason => { if (!stale) setError(reason instanceof Error ? reason.message : '网页打包失败。'); });
      }
    }
    return () => { stale = true; };
  }, [album, format, quality, audio, lock]);

  async function submit() {
    const title = album.story.title || album.name;
    setError('');
    setBusy(true);
    try {
      let saved = false;
      if (format.id === 'html' && html) saved = await download(html, exportName(title, '.html'));
      if (format.id === 'png') saved = await download(await renderPoster(album, layout), exportName(title + ' · ' + posterLayouts[layout], '.png'));
      if (format.id === 'pdf') {
        await openPrint(album);
        saved = true;
      }
      if (format.id === 'json') saved = await download(new Blob([projectJSON(album)], { type: 'application/json;charset=utf-8' }), exportName(title, '.lumina.json'));
      if (!saved) return;
      notify(format.id === 'pdf' ? '打印版画册已打开' : (isAndroid || isDesktop ? '已保存 · ' : '已发起下载 · ') + format.label);
      close();
    } catch (reason) { setError(reason instanceof Error ? reason.message : '导出失败，请重试。'); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="modal export-modal" onCancel={event => { event.preventDefault(); if (!busy) close(); }} aria-labelledby="export-title">
    <div className="modal-head"><div><span className="kicker">FINISHING ROOM</span><h2 id="export-title">导出作品</h2></div>
      <button className="icon-button" type="button" onClick={close} disabled={busy} aria-label="关闭"><X size={18}/></button></div>
    <div className="export-grid" aria-label="导出格式">
      {formats.map(option => <button key={option.id} className={option.id === format.id ? 'chosen' : ''} type="button" onClick={() => setFormat(option)} disabled={busy} aria-pressed={option.id === format.id}>
        <option.glyph size={20} strokeWidth={1.5}/><span>{option.label}<small>{option.suffix}</small></span>
      </button>)}
    </div>
    <div className="export-settings">
      <p>{format.description}</p>
      {format.id === 'html' && <>
        <label className="field"><span>图像画质</span><select value={quality} onChange={event => setQuality(event.target.value as Quality)}>
          {Object.entries(qualities).map(([key, value]) => <option key={key} value={key}>{value.label}{Number.isFinite(value.max) ? ' · ' + value.max + ' px' : ''}</option>)}
        </select></label>
        <div className="export-checks">
          <label><input type="checkbox" checked={audio} disabled={album.atmosphere.music !== 'local' || !album.atmosphere.audio} onChange={event => setAudio(event.target.checked)}/>内嵌本地音频</label>
          <label><input type="checkbox" checked={lock} disabled={!album.story.lock} onChange={event => setLock(event.target.checked)}/>保留纪念日彩蛋锁</label>
        </div>
        <div className="export-estimate" aria-live="polite"><span>单文件体积</span><b>{estimate || (error ? '—' : '计算中…')}</b></div>
      </>}
      {format.id === 'png' && <label className="field"><span>海报版式</span><select value={layout} onChange={event => setLayout(event.target.value as PosterLayout)}>
        {Object.entries(posterLayouts).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
      </select></label>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
    <div className="modal-foot"><button className="secondary" type="button" onClick={close} disabled={busy}>取消</button>
      <button className="primary" type="button" onClick={() => void submit()} disabled={busy || (format.id === 'html' && !html)}>
        {format.id === 'pdf' ? <ArrowUpRight size={16}/> : <Download size={16}/>}
        {busy ? '正在导出…' : format.id === 'pdf' ? '打开打印画册' : '下载' + format.label}
      </button></div>
  </dialog>;
}
