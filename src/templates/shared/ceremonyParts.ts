import { coverOf, dateLabel } from '../../model';
import type { Photo } from '../../model';
import { e, pad, paragraphs } from './parts';
import type { View } from './parts';

export const crest = '<svg viewBox="0 0 96 98" width="84" height="86" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M48 8 75 19v29c0 17-15 30-27 38-12-8-27-21-27-38V19L48 8Z"/><path d="m48 15 21 8v25c0 13-11 24-21 31-10-7-21-18-21-31V23l21-8Z"/><path d="m32 40 16-9 16 9-16 9-16-9Zm5 4v10c6 4 15 4 22 0V44m5-3v13M9 43c0 19 9 31 22 37M87 43c0 19-9 31-22 37M9 52l-4-8m8 18-7-4m13 13-8-1m76-18 4-8m-8 18 7-4M77 71l8-1M41 91h14"/></svg>';
export const filigree = '<svg viewBox="0 0 84 84" width="76" height="76" fill="none" stroke="currentColor" stroke-width=".8" aria-hidden="true"><path d="M4 78V4h74M9 67V9h58M15 50c0-32 14-19 9-12-6 8-14-5-9-13 8-11 21-12 29-9 8 4 0 15-7 11-7-4 0-12 13-12M10 71C22 20 33 25 71 10M11 34C30 10 37 18 56 11M13 61C27 47 18 34 30 29c7-3 11 5 6 9-5 5-11-3-5-7"/><path d="M2 2h22L2 24zM19 13l5 6-6 6-5-6z"/></svg>';

export const photoMeta = (photo: Photo) => [dateLabel(photo.date), photo.place].filter(Boolean).map(e).join(' · ');
export const coverButton = (view: View, className = '') => {
  const index = view.album.photos.indexOf(coverOf(view.album));
  return index < 0 ? view.cover() : view.viewPhoto(index,className);
};
export const memoryCard = (view: View, photo: Photo, index: number, secretLabel = '展开同学赠言') =>
  `<article class="memory-card" data-memory="${index}">
    ${view.viewPhoto(index)}<div class="memory-copy"><small>${pad(index+1)} · ${photoMeta(photo)}</small>
    <h3>${e(photo.title || '纪念照 '+pad(index+1))}</h3>${paragraphs(photo.caption)}
    ${photo.secret ? '<details><summary>'+secretLabel+'</summary>'+paragraphs(photo.secret)+'</details>' : ''}</div></article>`;
export const closingLetter = (view: View, label: string) => `<section class="ceremony-letter"><h2>${label}</h2>
  ${paragraphs(view.album.story.ending)}${view.mark ? '<p class="ceremony-sign">'+view.mark+'</p>' : ''}</section>`;

export const ceremonyCss = `
.ceremony{width:min(1120px,100%);margin:auto;padding:clamp(16px,4vw,54px) clamp(14px,4vw,52px) 100px;overflow-wrap:anywhere}
.ceremony .ceremony-header{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:clamp(18px,4vw,35px);border-bottom:1px solid color-mix(in srgb,currentColor 30%,transparent);padding-bottom:13px}
.ceremony-kicker,.ceremony small,.ceremony-controls{font-family:var(--sans);letter-spacing:.1em}
.ceremony-kicker,.ceremony small{font-size:.74rem}.ceremony-kicker{opacity:.8}
.ceremony-controls{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
.ceremony-controls button,.ceremony-action{min-height:39px;max-width:100%;border:1px solid color-mix(in srgb,currentColor 45%,transparent);border-radius:3px;background:transparent;padding:.44rem .77rem;color:inherit;font:600 .79rem/1.25 var(--sans);letter-spacing:.02em}
.ceremony-controls button[aria-pressed="true"],.ceremony-action:hover{background:var(--accent);color:#151118;border-color:transparent}
.ceremony h1{font-size:clamp(1.6rem,5.1vw,3.8rem);text-wrap:balance}
.ceremony .memory-section{margin-top:clamp(32px,6vw,72px)}
.memory-section>h2{font-size:clamp(1.4rem,3vw,2.3rem);margin:.3em 0 .7em}
.memory-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,218px),1fr));gap:16px}
.memory-card{min-width:0;background:var(--card, #fffcf0);border:1px solid color-mix(in srgb,var(--accent) 30%,transparent);border-radius:4px;overflow:hidden}
.memory-card .view-photo{aspect-ratio:4/3}.memory-copy{padding:14px 16px 17px}
.memory-copy h3{margin:.35em 0 .55em;font-size:1.25rem}.memory-copy details{margin-top:.7em;border-top:1px solid color-mix(in srgb,currentColor 22%,transparent);padding-top:.55em}
.memory-copy summary{cursor:pointer;font:600 .82rem/1.4 var(--sans);margin-bottom:.3em}
.ceremony-letter{margin:clamp(32px,6vw,72px) auto 0;max-width:680px;border-block:1px solid color-mix(in srgb,currentColor 24%,transparent);padding:clamp(18px,4vw,38px)}
.ceremony-letter h2{margin-bottom:.55em}.ceremony-sign{text-align:right;font-family:var(--hand);margin-top:1em}
[data-tilt-surface]{transform:perspective(1100px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .24s ease-out}
[data-tilt-surface]::after{content:"";position:absolute;inset:0;z-index:3;border-radius:inherit;pointer-events:none;opacity:var(--glare,0);background:radial-gradient(ellipse at var(--mx,50%) var(--my,50%),#fff9,transparent 56%);mix-blend-mode:soft-light;transition:opacity .24s}
`;
