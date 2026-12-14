import { coverOf, dateLabel, filters, people } from '../model';
import type { Album, Photo } from '../model';
import { e, paragraphs } from '../templates/shared/parts';
import { fonts } from '../templates/shared/baseCss';
import { isAndroid } from './nativeApp';

const image = (photo: Photo | undefined, label = '') => photo
  ? '<img src="' + e(photo.src) + '" alt="' + e(photo.title || label) + '">' : '';
const header = '<header><span>LUMINA ATELIER</span><span>拾光纪念画册</span></header>';
const pageNumber = (page: number, total: number) => '<footer>' + String(page).padStart(2, '0') + ' / ' + String(total).padStart(2, '0') + '</footer>';

export function printDocument(album: Album) {
  const { story, photos, atmosphere } = album;
  const title = e(story.title || album.name), dates = dateLabel(story.eventDate || story.startDate);
  const byline = [people(story), story.location, dates].filter(Boolean).map(e).join(' · ');
  const ceremony = [story.institution, story.honor, story.serialNo].filter(Boolean).map(e);
  const total = photos.length + 2;
  const quietPages=album.hideCopy?photos.map((photo,i)=>'<section class="page"><div class="plate">'+image(photo,'照片 '+(i+1))+'</div></section>').join(''):'';
  const cover = '<section class="page cover">' + header + '<div class="cover-copy"><small>PRIVATE ALBUM / 私人收藏</small><h1>' + title
    + '</h1><p>' + e(story.subtitle) + '</p>' + (ceremony.length ? '<p class="cover-ceremony">' + ceremony.join(' · ') + '</p>' : '')
    + '</div><div class="plate">' + image(coverOf(album), '封面') + '</div><div class="byline">'
    + byline + '</div>' + pageNumber(1, total) + '</section>';
  const body = photos.map((p, i) => '<section class="page">' + header + '<div class="plate">' + image(p) + '</div><div class="photo-copy"><small>'
    + [dateLabel(p.date), p.place].filter(Boolean).map(e).join(' · ') + '</small><h2>' + e(p.title || '照片 ' + (i + 1))
    + '</h2>' + paragraphs(p.caption) + '</div>' + pageNumber(i + 2, total) + '</section>').join('');
  const ending = '<section class="page closing">' + header + '<div><small>COLOPHON / 写在最后</small><h2>' + title + '</h2>'
    + paragraphs(story.intro) + paragraphs(story.ending) + '<div class="sign">' + e(story.signature || people(story)) + '</div></div>'
    + pageNumber(total, total) + '</section>';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · 纪念画册</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#dcd5cb;color:#2e2823;font:12pt/1.64 ${fonts[atmosphere.font]};overflow-wrap:anywhere}
.page{position:relative;background:#fffdf8;width:min(100%,210mm);min-height:297mm;display:flex;flex-direction:column;gap:5mm;padding:16mm 17mm 14mm;margin:8mm auto;break-after:page}.page:last-child{break-after:auto}
header,footer{font:9pt/1.35 Georgia,serif;letter-spacing:.17em;display:flex;justify-content:space-between;color:#745b47;padding-bottom:3mm;border-bottom:.25mm solid #b9a890}
footer{padding:3mm 0 0;border-bottom:0;border-top:.25mm solid #b9a890;margin-top:auto;justify-content:flex-end}
h1,h2,p{margin:0}h1{font-size:39pt;line-height:1.12;margin:3mm 0}h2{font-size:24pt;line-height:1.18;margin:1.6mm 0 2mm}small{font:9pt Georgia,serif;letter-spacing:.11em;color:#765c45}.cover-copy{padding:6mm 0 2mm}
.plate{height:151mm;padding:3mm;border:.25mm solid #c7b59e;display:grid;place-items:center;background:#f6f0e8}.cover .plate{height:142mm}.plate img{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;min-height:0;min-width:0;filter:${filters[atmosphere.filter][1]}}
.byline{letter-spacing:.13em;font-size:10pt;color:#765c45}.photo-copy{break-inside:auto}.closing>div{margin:auto 0;padding:8mm 0}.closing .prose+.prose{margin-top:6mm}.prose{white-space:pre-line}.prose p+p{margin-top:.75em}.sign{margin-top:12mm;text-align:right;font:15pt ${fonts.handwritten}}
.cover-ceremony{color:#765c45;font-size:10pt;letter-spacing:.08em;margin-top:3mm}
[data-quiet] .plate{height:260mm;border:0;padding:0;background:none}
.print-actions{position:sticky;top:0;z-index:2;display:flex;justify-content:center;background:#2e2823;padding:.65rem}.print-actions button{background:#f0dfc1;color:#201812;border:0;padding:.55rem .85rem;cursor:pointer;font:13px system-ui}
@media print{html,body{background:#fffdf8;print-color-adjust:exact;-webkit-print-color-adjust:exact}.print-actions{display:none}.page{margin:0;width:210mm}}
@media screen and (max-width:650px){.page{padding:1rem;min-height:0;gap:1rem;margin:0 auto .6rem}.plate,.cover .plate{height:min(61vw,142mm)}h1{font-size:24pt}}
</style></head><body${album.hideCopy?' data-quiet':''}><div class="print-actions"><button type="button" id="print">打印 / 另存为 PDF</button></div>${album.hideCopy?quietPages:cover+body+ending}</body></html>`;
}

export async function openPrint(album: Album) {
  if (isAndroid) {
    const { printAndroidAlbum } = await import('./androidExport');
    await printAndroidAlbum(printDocument(album), album.story.title || album.name);
    return;
  }
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('浏览器拦截了打印窗口，请允许后重试。');
  popup.opener = null;
  try {
    popup.document.open();
    popup.document.write(printDocument(album));
    popup.document.close();
    popup.document.getElementById('print')!.addEventListener('click', () => popup.print());
    void Promise.allSettled(Array.from(popup.document.images, img => img.decode())).then(() => {
      if (!popup.closed) popup.print();
    });
  } catch (error) {
    popup.close();
    throw error;
  }
}
