import { brand, detail, emptyChapter, folio, icon, pad, paragraphs, photoTitle, textIf } from './shared/parts';
import { dateLabel } from '../model';
import type { Theme } from './shared/parts';

const reel = '<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="60" cy="60" r="55"/><circle cx="60" cy="60" r="47"/><circle cx="60" cy="60" r="7"/><circle cx="60" cy="33" r="14"/><circle cx="87" cy="60" r="14"/><circle cx="60" cy="87" r="14"/><circle cx="33" cy="60" r="14"/></svg>';
export default {
  id:'film-darkroom', title:'胶片暗房', full:'35mm 故事胶卷', english:'PORTRA 400', category:'摄影纪实', accent:'#d49258',
  render: v => {
    const { story,photos } = v.album;
    return `<div class="film">
      <header class="film-head">${brand}<span>35 MM / SILVER HALIDE</span><time>${v.date}</time></header>
      <section class="film-hero"><div><small>闸门开启 / FRAME ADVANCE</small><h1>${v.title}</h1>${textIf(v.subtitle,'film-sub')}</div><div class="film-reel">${reel}</div></section>
      <section aria-label="胶卷照片">
        <div class="film-toolbar"><div><button type="button" data-film-mode="strip" aria-pressed="true">${icon('image')} 胶卷穿梭</button><button type="button" data-film-mode="sheet" aria-pressed="false">${icon('grid')} 接触印相</button></div>
        <div><button type="button" data-film-step="-1" aria-label="向左浏览">${icon('left')}</button><button type="button" data-film-step="1" aria-label="向右浏览">${icon('right')}</button></div></div>
        <div class="film-frames" data-film data-mode="strip" tabindex="0">${photos.map((p,i)=>`<article class="film-cell">
          <div class="film-sleeve"><div class="film-code"><span>PORTRA 400</span><span>${pad(i+1)}A ▷</span></div>
          <div class="film-img">${v.viewPhoto(i)}<time>${dateLabel(p.date)}</time></div>
          <div class="film-code"><span>${pad(i+1)}A</span><span>135 / C-41</span></div></div>
          <div class="film-caption"><small>${detail(p)}</small><h2>${photoTitle(p,i)}</h2>${paragraphs(p.caption)}</div></article>`).join('') || emptyChapter}</div>
      </section>
      <footer class="film-footer">${folio('Development notes','显影笔记')}${paragraphs(story.intro)}${paragraphs(story.ending)}${textIf(v.mark,'film-sub')}</footer>
    </div>`;
  },
  css: `
:root{--paper:#171617;--ink:#ede4d6;color-scheme:dark}.film{padding:0 clamp(12px,4vw,60px) 2rem;min-height:100svh;background:radial-gradient(ellipse at right top,#3e2c24,#171617 63%)}.film-head{height:56px;display:flex;justify-content:space-between;align-items:center;gap:.45rem;border-bottom:1px solid #e8c99d49;color:var(--accent);font:10px var(--mono);letter-spacing:.17em}.film-hero{display:grid;grid-template-columns:1.3fr .35fr;padding:clamp(1.7rem,6vw,5rem) 0 1.75rem;align-items:end;gap:.4rem}.film-hero small,.film-sub{font:12px var(--mono);color:var(--accent);letter-spacing:.17em}.film-hero h1{font-size:clamp(2.15rem,7.5vw,7rem);margin:.5rem 0}.film-reel svg{width:min(100%,147px);display:block;margin-left:auto;rotate:-12deg;color:#d4a67d94}.film-toolbar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px}.film-toolbar>div{display:flex;gap:4px}.film-toolbar button{display:inline-flex;align-items:center;justify-content:center;gap:.35em;padding:.42rem .56rem;border:1px solid #b3805a7c;background:#26201c;font:11px var(--sans);color:#f0d4b4;white-space:nowrap}.film-toolbar button:disabled{opacity:.35}.film-toolbar button[aria-pressed=true]{background:#bf8557;color:#1b1612}.film-toolbar svg{width:15px;height:15px}.film-frames[data-mode=strip]{display:flex;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-color:#805940 #282321;padding-bottom:10px}.film-cell{min-width:0}.film-frames[data-mode=strip] .film-cell{flex:0 0 min(63vw,665px);scroll-snap-align:start;padding-right:3px}.film-sleeve{background:#30251f;color:#e3aa65;position:relative;padding:11px 12px;border-block:2px solid #6b5041}.film-sleeve::before,.film-sleeve::after{content:"";display:block;height:8px;background:repeating-linear-gradient(90deg,#100f0e 0 14px,transparent 14px 25px);mask:linear-gradient(90deg,#000 97%,transparent);border-radius:2px;box-shadow:0 1px 0 #c18a4d39}.film-code{display:flex;justify-content:space-between;gap:5px;padding:4px 0;font:9px var(--mono);letter-spacing:.12em}.film-img{position:relative;border:1px solid #c7773d95}.film-img::after{content:"";position:absolute;inset:0;pointer-events:none;background-image:var(--grain);opacity:.38;mix-blend-mode:screen}.film-img .view-photo{aspect-ratio:1.5}.film-img time{position:absolute;bottom:8px;left:12px;color:#ffae65;text-shadow:0 0 5px #c15d23;font:clamp(10px,1.8vw,15px) var(--mono);pointer-events:none}.film-caption{padding:.65rem .45rem .4rem}.film-caption small{font:10px var(--mono);color:var(--accent)}.film-caption h2{margin:.25rem 0;font-size:clamp(1rem,3.4vw,1.8rem)}.film-caption .prose{color:#cbbda9;font-size:.87rem}.film-frames[data-mode=sheet]{display:grid;gap:.75rem;grid-template-columns:repeat(3,minmax(0,1fr));background:#292524;border:1px solid #6c5141;padding:.75rem}.film-frames[data-mode=sheet] .film-sleeve{padding:7px}.film-frames[data-mode=sheet] .film-caption h2{font-size:.95rem}.film-footer{margin:clamp(1.5rem,6vw,5rem) 0 0;max-width:650px}.film-footer .folio{color:var(--accent)}.film-footer>*+*{margin-top:.85rem}
@media(max-width:520px){.film-head>span:nth-child(2){display:none}.film-frames[data-mode=strip] .film-cell{flex-basis:83vw}.film-frames[data-mode=sheet]{grid-template-columns:repeat(2,minmax(0,1fr));padding:5px;gap:5px}.film-hero small,.film-sub{font-size:10px}}
`,
} satisfies Theme;
