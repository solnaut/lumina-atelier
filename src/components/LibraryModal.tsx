import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Copy, FileUp, FolderOpen, PencilLine, Plus, Trash2, X } from 'lucide-react';
import { coverOf } from '../model';
import type { Album } from '../model';
import { themeMap } from '../templates';
import type { DemoId } from '../utils/demoContent';

type Operation = () => Promise<unknown>;
export function LibraryModal(props: {
  albums: Album[]; active: Album; close: () => void; open: (id: string) => void;
  create: (kind?: DemoId) => Promise<unknown>; copy: (album: Album) => Promise<unknown>;
  rename: (album: Album,name: string) => void; remove: (album: Album) => Promise<unknown>;
  import: (file: File) => Promise<unknown>;
}) {
  const dialog = useRef<HTMLDialogElement>(null), importFile = useRef<HTMLInputElement>(null);
  const [busy,setBusy] = useState(false), [error,setError] = useState('');
  const [rename,setRename] = useState<Album>(), [name,setName] = useState('');
  const [remove,setRemove] = useState<Album>();
  useEffect(() => { dialog.current?.showModal(); }, []);
  async function run(operation: Operation, done = props.close) {
    setBusy(true);setError('');
    try { await operation(); done(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : '操作未完成，请重试。'); }
    finally { setBusy(false); }
  }
  return <dialog className="modal library-modal" ref={dialog} aria-labelledby="library-title"
    onCancel={event => { event.preventDefault(); if (!busy) props.close(); }}>
    <div className="modal-head"><div><span className="kicker">PRIVATE COLLECTION</span><h2 id="library-title">本地作品库</h2></div>
      <button className="icon-button" onClick={props.close} disabled={busy} aria-label="关闭作品库"><X size={18}/></button></div>
    <div className="library-actions"><button className="primary" type="button" onClick={() => void run(() => props.create())} disabled={busy}><Plus size={15}/> 空白作品</button>
      <button className="secondary" type="button" onClick={() => importFile.current?.click()} disabled={busy}><FileUp size={15}/> 导入工程</button></div>
    <input hidden type="file" ref={importFile} accept=".json,.lumina.json" onChange={event => {
      const file=event.target.files?.[0]; if (file) void run(() => props.import(file)); event.target.value='';
    }}/>
    <div className="library-demos"><span className="kicker">从示例开始</span>
      <div><button type="button" onClick={() => void run(() => props.create('coast'))} disabled={busy}><span>阿那亚的夏末海风<small>三周年情侣旅行</small></span><ArrowUpRight size={15}/></button>
        <button type="button" onClick={() => void run(() => props.create('vows'))} disabled={busy}><span>暮春之约<small>婚恋典藏纪念</small></span><ArrowUpRight size={15}/></button>
        <button type="button" onClick={() => void run(() => props.create('grad'))} disabled={busy}><span>盛夏毕业礼<small>2026 届青春纪念</small></span><ArrowUpRight size={15}/></button></div>
    </div>
    <div className="section-label library-label"><h3>我的画册</h3><span>{props.albums.length} 本</span></div>
    <div className="library-list">
      {props.albums.map(album => <div key={album.id} className={'library-row'+(props.active.id===album.id?' current':'')}>
        <button type="button" className="library-open" onClick={() => {props.open(album.id);props.close();}} disabled={busy} title="打开作品">
          <span className="library-cover">{coverOf(album) ? <img src={coverOf(album)!.thumb} alt=""/> : <BookOpen size={17}/>}</span>
          <span><strong>{album.name}</strong><small>{themeMap[album.theme].title} · {album.photos.length} 张照片</small></span><FolderOpen size={15}/>
        </button>
        <button type="button" className="icon-button" aria-label={'重命名 '+album.name} title="重命名" disabled={busy}
          onClick={() => {setRename(album);setName(album.name);setRemove(undefined);}}><PencilLine size={15}/></button>
        <button type="button" className="icon-button" aria-label={'复制 '+album.name} title="复制" disabled={busy}
          onClick={() => void run(() => props.copy(album))}><Copy size={15}/></button>
        <button type="button" className="icon-button danger" aria-label={'删除 '+album.name} title="删除" disabled={busy}
          onClick={() => {setRemove(album);setRename(undefined);}}><Trash2 size={15}/></button>
      </div>)}
    </div>
    {rename && <form className="library-confirm" onSubmit={event => {event.preventDefault();if(name.trim()) {props.rename(rename,name.trim());setRename(undefined);}}}>
      <label className="field"><span>作品名称</span><input autoFocus aria-label="作品名称" value={name} maxLength={96} onChange={event => setName(event.target.value)}/></label>
      <button type="button" className="secondary" onClick={() => setRename(undefined)}>取消</button><button className="primary" type="submit" disabled={!name.trim()}>保存名称</button>
    </form>}
    {remove && <div className="library-confirm"><p>删除《{remove.name}》？</p><button className="secondary" type="button" onClick={() => setRemove(undefined)} disabled={busy}>取消</button>
      <button className="danger-btn" type="button" onClick={() => void run(() => props.remove(remove), () => setRemove(undefined))} disabled={busy}>确认删除</button></div>}
    {error && <p className="error" role="alert">{error}</p>}
    {busy && <p className="panel-note" role="status">正在写入本地作品库…</p>}
  </dialog>;
}
