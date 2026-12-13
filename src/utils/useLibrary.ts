import { useEffect, useRef, useState } from 'react';
import { blankAlbum, defaults, emptyStory, newId } from '../model';
import type { Album } from '../model';
import { createDemo, preloadDemoArt } from './demoContent';
import { deleteAlbum, listAlbums, saveAlbum } from './db';

export function useLibrary(notify: (message: string) => void) {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [active, setActive] = useState('');
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState('读取作品库');
  const live = useRef<Album[]>([]);
  const pending = useRef(new Map<string, Album>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const writes = useRef(0);

  function show(next: Album[]) { live.current = next; setAlbums(next); }
  function select(id: string) {
    setActive(id);
    try { localStorage.setItem('lumina-active', id); } catch { /* 本地浏览器可能禁用会话偏好。 */ }
  }
  function enqueue<T>(operation: () => Promise<T>) {
    const run = queue.current.catch(() => undefined).then(operation);
    queue.current = run;
    return run;
  }
  function markSavedIfIdle() {
    if (pending.current.size === 0 && writes.current === 0) setSaved('已保存至本机');
  }
  function flush() {
    clearTimeout(timer.current);
    const batch = [...pending.current.values()];
    if (!batch.length) return;
    pending.current.clear();
    writes.current++;
    void enqueue(async () => {
      let failed = false;
      for (const album of batch) {
        // A retry may already be queued behind a successful deletion.
        if (!live.current.some(item => item.id === album.id)) continue;
        try { await saveAlbum(album); }
        catch {
          // Each commit creates a new snapshot, even if two edits share a timestamp.
          if (!live.current.includes(album)) continue;
          pending.current.set(album.id, album);
          failed = true;
        }
      }
      if (failed) throw new Error('本地保存失败。可先下载工程包备份。');
    }).finally(() => { writes.current--; })
      .then(markSavedIfIdle)
      .catch((error: Error) => { setSaved('本地保存失败'); notify(error.message); });
  }
  function commit(id: string, edit: (album: Album) => Album) {
    const current = live.current.find(item => item.id === id);
    if (!current) return;
    const next = { ...edit(current), updatedAt: Date.now() };
    show(live.current.map(item => item.id === id ? next : item));
    pending.current.set(id, next);
    setSaved('正在保存…');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 330);
  }

  async function add(album: Album) {
    flush();
    await enqueue(() => saveAlbum(album));
    show([album, ...live.current]);
    select(album.id);
    markSavedIfIdle();
  }
  async function remove(album: Album) {
    if (live.current.length === 1) await add(blankAlbum());
    flush();
    await enqueue(() => deleteAlbum(album.id));
    pending.current.delete(album.id);
    markSavedIfIdle();
    const next = live.current.filter(item => item.id !== album.id);
    show(next);
    if (active === album.id) select(next[0].id);
  }
  const copy = (album: Album) => add({ ...album, id: newId(), name: album.name + ' · 副本', updatedAt: Date.now() });
  function open(id: string) { flush(); select(id); }

  useEffect(() => {
    let mounted = true;
    const initialize = async () => {
      const loaded = (await listAlbums()).map(album => {
        const { story, atmosphere } = album;
        return {
          ...album,
          story: {
            ...story, institution:story.institution ?? emptyStory.institution,
            honor:story.honor ?? emptyStory.honor, serialNo:story.serialNo ?? emptyStory.serialNo,
          },
          atmosphere: {
            ...atmosphere, effect:atmosphere.effect ?? defaults.effect, slideshow:atmosphere.slideshow ?? defaults.slideshow,
          },
        };
      }).sort((a,b) => b.updatedAt-a.updatedAt);
      if (!loaded.length) {
        await preloadDemoArt();
        loaded.push(createDemo('vows'));
        await saveAlbum(loaded[0]);
      }
      if (!mounted) return;
      let selected = '';
      try { selected = localStorage.getItem('lumina-active') ?? ''; } catch { /* 可继续读取作品。 */ }
      show(loaded);
      select(loaded.find(album => album.id === selected)?.id ?? loaded[0].id);
      setReady(true); setSaved('已保存至本机');
    };
    void initialize().catch(error => {
      if (!mounted) return;
      setSaved('作品库读取失败'); notify(error instanceof Error ? error.message : '无法打开本地作品库。');
    });
    const visible = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pagehide', flush);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);
  return { albums, album: albums.find(item => item.id === active), ready, saved, commit, add, remove, copy, open };
}
