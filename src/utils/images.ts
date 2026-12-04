import { parse } from 'exifr';
import { emptyCamera, fileDate, newId } from './imageDates';
import type { Photo } from '../model';

export const qualities = {
  light: { label: '微信轻享', max: 1280, quality: .78 },
  high: { label: '高清收藏', max: 1920, quality: .88 },
  original: { label: '原图典藏（存储画质）', max: Infinity, quality: 1 },
} as const;
export type Quality = keyof typeof qualities;
export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('这张图像无法解码。'));
    image.src = src;
  });
}

export function scaled(image: CanvasImageSource, width: number, height: number, max: number) {
  const size = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * size));
  canvas.height = Math.max(1, Math.round(height * size));
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function encode(canvas: HTMLCanvasElement, quality: number) {
  const webp = canvas.toDataURL('image/webp', quality);
  return webp.startsWith('data:image/webp;') ? webp : canvas.toDataURL('image/jpeg', quality);
}

export function photoColor(image: CanvasImageSource, width: number, height: number) {
  const canvas = scaled(image, width, height, 36);
  const rgb = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
  const bins = new Map<number, { weight: number; color: number[] }>();
  for (let i = 0; i < rgb.length; i += 4) {
    const rgbPixel = [rgb[i], rgb[i + 1], rgb[i + 2]];
    const light = Math.max(...rgbPixel);
    const saturation = light - Math.min(...rgbPixel);
    if (light < 25 || (light > 226 && saturation < 18)) continue;
    const key = rgbPixel.reduce((value, channel) => value * 8 + (channel >> 5), 0);
    const weight = 1 + saturation / 76;
    const bin = bins.get(key) ?? { weight: 0, color: [0, 0, 0] };
    bin.weight += weight;
    rgbPixel.forEach((channel, index) => { bin.color[index] += channel * weight; });
    bins.set(key, bin);
  }
  const best = [...bins.values()].sort((a, b) => b.weight - a.weight)[0];
  return best ? '#' + best.color.map(value => Math.round(value / best.weight).toString(16).padStart(2, '0')).join('') : '#b9a68d';
}

export async function preparePhoto(file: File): Promise<Photo> {
  const exifPromise = parse(file, { pick: ['DateTimeOriginal', 'CreateDate', 'Model', 'FocalLength', 'FNumber', 'ExposureTime', 'ISO'] }).catch(() => undefined);
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const width = image.naturalWidth, height = image.naturalHeight;
    const stored = scaled(image, width, height, 2200);
    const thumb = scaled(image, width, height, 360);
    const exif = await exifPromise;
    const exposure = Number(exif?.ExposureTime);
    const title = file.name.replace(/\.[^.]+$/, '');
    return {
      id: newId(), title, src: encode(stored, .94), thumb: encode(thumb, .81),
      width: stored.width, height: stored.height, color: photoColor(thumb, thumb.width, thumb.height),
      date: fileDate(exif?.DateTimeOriginal ?? exif?.CreateDate), place: '', caption: '', secret: '',
      camera: {
        ...emptyCamera, model: typeof exif?.Model === 'string' ? exif.Model : '',
        focal: exif?.FocalLength ? exif.FocalLength + ' mm' : '',
        aperture: exif?.FNumber ? 'ƒ/' + exif.FNumber : '',
        shutter: exposure > 0 ? (exposure < 1 ? '1/' + Math.round(1 / exposure) : String(exposure)) + ' s' : '',
        iso: exif?.ISO ? String(exif.ISO) : '',
      },
    };
  } finally { URL.revokeObjectURL(url); }
}

const imageCache = new WeakMap<Photo, Map<Quality, Promise<Photo>>>();
export function compressPhoto(photo: Photo, quality: Quality) {
  if (quality === 'original') return Promise.resolve(photo);
  let cache = imageCache.get(photo);
  if (!cache) { cache = new Map(); imageCache.set(photo, cache); }
  const found = cache.get(quality);
  if (found) return found;
  const pending = (async () => {
    const image = await loadImage(photo.src);
    const { max, quality: factor } = qualities[quality];
    const canvas = scaled(image, image.naturalWidth, image.naturalHeight, max);
    return { ...photo, src: encode(canvas, factor),
      width: canvas.width, height: canvas.height };
  })();
  cache.set(quality, pending);
  pending.catch(() => cache.delete(quality));
  return pending;
}

export function readAudio(file: File) {
  const extensions: Record<string, string> = { mp3: 'mpeg', m4a: 'mp4', ogg: 'ogg', wav: 'wav' };
  const mime = extensions[file.name.split('.').pop()?.toLowerCase() ?? ''];
  if (!mime) return Promise.reject(new Error('请选择 MP3、M4A、OGG 或 WAV 音频。'));
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('音频读取失败。'));
    reader.readAsDataURL(file.slice(0, file.size, 'audio/' + mime));
  });
}
