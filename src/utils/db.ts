import type { Album } from '../model';

let connection: Promise<IDBDatabase> | undefined;
function database() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('lumina-atelier', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('albums', { keyPath: 'id' });
    request.onsuccess = () => {
      request.result.onversionchange = () => { request.result.close(); connection = undefined; };
      resolve(request.result);
    };
    request.onerror = () => { connection = undefined; reject(request.error); };
    request.onblocked = () => { connection = undefined; reject(new Error('请关闭其他工坊标签页后重试。')); };
  });
  return connection;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await database();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('albums', mode);
    const request = action(tx.objectStore('albums'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error ?? request.error ?? new Error('本地写入已中断。'));
  });
}

export const listAlbums = (): Promise<Album[]> => run('readonly', store => store.getAll());
export const saveAlbum = (album: Album) => run('readwrite', store => store.put(album));
export const deleteAlbum = (id: string) => run('readwrite', store => store.delete(id));
