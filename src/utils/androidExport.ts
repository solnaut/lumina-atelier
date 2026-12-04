import { androidFiles } from './nativeApp';

const chunkSize = 512 * 1024;

function encode(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function stageFile<T>(file: Blob, useFile: (cacheName: string) => Promise<T>, extension = '.export') {
  const cacheName = 'lumina-' + crypto.randomUUID() + extension;
  try {
    for (let offset = 0; offset < file.size; offset += chunkSize) {
      const data = await encode(file.slice(offset, offset + chunkSize));
      await androidFiles.stageChunk({ cacheName, data, append: offset > 0 });
    }
    return await useFile(cacheName);
  } finally {
    await androidFiles.removeStagedFile({ cacheName }).catch(() => {});
  }
}

export async function saveAndroidFile(file: Blob, name: string) {
  const result = await stageFile(file, cacheName => androidFiles.saveFile({ cacheName, name, type: file.type.split(';')[0] }));
  return result.saved;
}

export async function printAndroidAlbum(html: string, name: string) {
  await stageFile(new Blob([html], { type: 'text/html;charset=utf-8' }), cacheName => androidFiles.printAlbum({ cacheName, name }), '.html');
}
