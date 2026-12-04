import { coverOf, dateLabel, people } from '../../model';
import type { Album, Photo, ThemeId } from '../../model';

export const escapeHTML = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
export const safeJSON = (value: unknown) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,
  char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
export const e = escapeHTML;
export const pad = (number: number) => String(number).padStart(2, '0');
export const numerals = (n: number) => [['M',1000],['CM',900],['D',500],['CD',400],['C',100],['XC',90],
  ['L',50],['XL',40],['X',10],['IX',9],['V',5],['IV',4],['I',1]].map(([sign,value]) => {
    const count = Math.floor(n / Number(value));
    n %= Number(value);
    return String(sign).repeat(count);
  }).join('');

const paths = {
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  music: '<path d="M9 18V5l12-2v13"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 8v-4"/>',
  play: '<path d="m8 5 12 7-12 7z"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4m-7 8h6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  plane: '<path d="M2 16l20-5-9-2L9 3 6 4l2 6-6 4zm9-3 1 7 2 1 2-9"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  sparkle: '<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10z"/>',
  pin: '<path d="M20 10c0 6-8 11-8 11s-8-5-8-11a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
};

export function icon(name: keyof typeof paths) {
  return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
}

export const detailText = (photo: Photo) => [dateLabel(photo.date), photo.place].filter(Boolean).join(' · ');
export const detail = (photo: Photo) => e(detailText(photo));
export const photoTitle = (photo: Photo, i: number) => e(photo.title || '照片 ' + pad(i + 1));
export const folio = (en: string, cn: string) => '<div class="folio"><span>' + e(en) + '</span><span>' + e(cn) + '</span></div>';
export const paragraphs = (value: string, className = 'prose') => value ? '<div class="' + className + '">' +
  value.split(/\r?\n\s*\r?\n/).map(part => '<p>' + e(part) + '</p>').join('') + '</div>' : '';
export const brand = '<span class="album-brand">LUMINA <i>ATELIER</i></span>';

export interface View {
  album: Album; title: string; subtitle: string; duo: string; mark: string; date: string;
  image: (index: number, className?: string) => string;
  cover: (className?: string) => string;
  viewPhoto: (index: number, className?: string, label?: string) => string;
}

export interface Theme {
  id: ThemeId; title: string; full: string; category: string; english: string; accent: string; css: string;
  render: (view: View) => string;
}

export function makeView(album: Album): View {
  const title = e(album.story.title || album.name);
  const blank = '<span class="empty-image" aria-label="暂无照片">' + icon('image') + '</span>';
  const image: View['image'] = (index, className = '') => {
    const photo = album.photos[index];
    return photo ? '<img class="album-photo ' + className + '" data-picture="' + index + '" alt="' +
      e(photo.title || '照片 ' + pad(index + 1)) + '" width="' + Math.max(1, Math.round(photo.width)) +
      '" height="' + Math.max(1, Math.round(photo.height)) + '" draggable="false">' : blank;
  };
  const index = album.photos.indexOf(coverOf(album));
  return {
    album, title, image, cover: className => image(index, className),
    subtitle: e(album.story.subtitle), duo: e(people(album.story)), mark: e(album.story.signature || people(album.story)),
    date: dateLabel(album.story.eventDate || album.story.startDate),
    viewPhoto: (i, className = '', label = '') => '<button type="button" class="view-photo ' + className +
      '" data-open-photo="' + i + '" aria-label="' + e(label || '放大 ' + (album.photos[i]?.title || '照片 ' + pad(i + 1))) + '">' +
      image(i) + '<span class="view-glyph">' + icon('expand') + '</span></button>',
  };
}

export const textIf = (value: string, className: string) => value ? '<div class="' + className + '">' + value + '</div>' : '';
export const emptyChapter = '<p class="empty-chapter">此处留给你的第一张照片。</p>';
export const days = (date: string, mode: 'together' | 'until') => date
  ? '<b data-calendar="' + mode + '" data-date="' + e(date) + '">—</b>' : '';
