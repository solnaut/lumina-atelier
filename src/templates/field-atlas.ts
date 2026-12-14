import { brand, e, emptyChapter, pad, paragraphs, photoTitle, textIf } from './shared/parts';
import type { Theme } from './shared/parts';
import { dateLabel } from '../model';

const compass = `<svg viewBox="0 0 104 104" fill="none" stroke="currentColor" aria-hidden="true">
  <circle cx="52" cy="52" r="50"/><circle cx="52" cy="52" r="42" stroke-width="5" stroke-dasharray="1 5.59"/>
  <path d="M52 16v72M16 52h72M27 27l50 50M27 77l50-50" opacity=".4"/>
  <g transform="rotate(25 52 52)"><path d="M52 16 43 52h18z" fill="#b44d2d"/><path d="M52 88 43 52h18z" fill="#f6efd9"/></g>
  <circle cx="52" cy="52" r="4" fill="currentColor"/></svg>`;

export default {
  id:'field-atlas', title:'风物采集册', full:'按地点成章 · 自由选站', english:'ATLAS', category:'旅行纪实', accent:'#af502a',
  render: v => {
    const { photos,story } = v.album;
    const groups = new Map<string,number[]>();
    photos.forEach((photo,index) => {
      const key = photo.place.trim();
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key)!.push(index);
    });
    const stops = Array.from(groups,([place,indices]) => ({ name:e(place || (v.album.writing?'沿途拾遗':'未标地点')), indices }));
    const route = [story.from,story.to].filter(Boolean).map(e).join('　→　');
    const index = stops.length>1 ? `<nav class="atlas-route" aria-label="按站浏览">
      <button type="button" data-atlas-filter="all" aria-pressed="true"><b>◎</b><span>全部站点</span><small>${photos.length} 张</small></button>
      ${stops.map(({name,indices},i)=>`<button type="button" data-atlas-filter="${i}" aria-pressed="false">
        <b>${pad(i+1)}</b><span>${name}</span><small>${indices.length} 张</small></button>`).join('')}
    </nav>`:'';
    const chapters = stops.map(({name,indices},i)=>`<section class="atlas-chapter" data-atlas-chapter="${i}">
      <header><div><small>STOP　${pad(i+1)}</small><h2>${name}</h2></div><span>${indices.length} 张</span></header>
      <div class="atlas-specimens">${indices.map((original,position) => {
        const p=photos[original];
        return `<article class="atlas-card${position===0?' atlas-lead':''}">
          ${v.viewPhoto(original)}
          <div class="atlas-copy"><small>NO. ${pad(original+1)}　${dateLabel(p.date)}</small>
            <h3>${photoTitle(p,original)}</h3>${paragraphs(p.caption)}</div>
        </article>`;
      }).join('')}</div>
    </section>`).join('');
    return `<main class="atlas" data-atlas>
      <header class="atlas-head">${brand}<span>FIELD NOTES　/　风物采集册</span></header>
      <section class="atlas-jacket"><div>${textIf(route,'atlas-route-name')}<h1>${v.title}</h1>
        ${textIf(v.subtitle,'atlas-sub')}${paragraphs(story.intro)}</div>
        <div class="atlas-compass">${compass}<small>${pad(stops.length)} 站 · ${pad(photos.length)} 张</small></div>
      </section>
      <div class="atlas-body">${index}<div class="atlas-chapters">${chapters || emptyChapter}</div></div>
      <footer>${paragraphs(story.ending)}${textIf(v.mark,'atlas-mark')}</footer>
    </main>`;
  },
  css:`
:root{--paper:#efecdb;--ink:#243f34}
.theme-field-atlas{background:linear-gradient(#3f675309 1px,transparent 1px),linear-gradient(90deg,#3f675309 1px,transparent 1px),var(--paper);background-size:24px 24px}
.atlas{max-width:1340px;min-height:100svh;margin:auto;padding:0 clamp(14px,4.5vw,72px) 6rem;overflow-wrap:anywhere}
.atlas-head,.atlas-chapter header{display:flex;justify-content:space-between;align-items:center;gap:10px}
.atlas-head{min-height:53px;border-bottom:1px solid #657766;font:11px var(--mono);letter-spacing:.07em}
.atlas-jacket{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:18px;overflow:hidden;padding:clamp(22px,4vw,54px) clamp(15px,4vw,56px);background:#193f35;color:#fffae7;margin:18px 0 28px;border-radius:4px;box-shadow:0 4px 0 #afa88a}
.atlas-jacket::after{content:"";position:absolute;inset:0;z-index:-1;background:repeating-radial-gradient(ellipse 31% 86% at 85% 58%,transparent 0 12px,#f0f8c717 13px 14px);mask-image:linear-gradient(90deg,transparent 30%,black)}
.atlas-route-name{font:600 13px/1.4 var(--sans);letter-spacing:.05em;margin-bottom:12px;color:#ecdaaf}
.atlas-jacket h1{text-wrap:balance;font-size:clamp(1.6rem,5vw,4.6rem);letter-spacing:.03em}
.atlas-sub{font:clamp(.92rem,1.8vw,1.18rem)/1.65 var(--hand);margin-top:10px;color:#f0e3be}
.atlas-jacket .prose{margin-top:10px;max-width:48em;font-size:.92rem;color:#dbe7cd}
.atlas-compass{display:grid;justify-items:center;gap:10px;color:#f2dcae}
.atlas-compass svg{width:clamp(68px,10vw,125px);display:block}
.atlas-compass small{font:11px var(--mono);white-space:nowrap}
.atlas-body{display:flex;align-items:flex-start;gap:clamp(18px,3.2vw,52px)}
.atlas-route{display:flex;flex-direction:column;flex:0 0 clamp(175px,21%,240px);position:sticky;top:12px;max-height:calc(100svh - 84px);overflow:auto;padding:4px;scrollbar-width:thin}
.atlas-route button{display:grid;position:relative;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;text-align:left;gap:9px;padding:10px 8px;min-height:46px;flex:none;background:transparent;border:1px solid transparent;border-radius:4px;font:600 .92rem/1.45 var(--sans)}
.atlas-route button:hover{background:#264a3810}
.atlas-route button[aria-pressed="true"]{color:#fffbed;background:#244938}
.atlas-route button:focus-visible,.atlas-card button:focus-visible{outline:3px solid #b34c26;outline-offset:1px}
.atlas-route b{position:relative;z-index:1;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#f5f0da;border:1px solid #617264;color:#294b39;font:600 12px var(--mono)}
.atlas-route button[aria-pressed="true"] b{background:#f4d28b;border-color:#f4d28b}
.atlas-route button:not(:last-child)::before{content:"";position:absolute;top:50%;bottom:calc(-50% - 2px);left:21px;border-left:1px dashed #8a9274}
.atlas-route small{font:11px var(--mono);white-space:nowrap}
.atlas-chapters{flex:1;min-width:0}
.atlas-chapter{padding-bottom:38px;scroll-margin-top:20px}
.atlas-chapter header{align-items:flex-end;border-bottom:2px solid #445f49;padding:0 0 10px;margin-bottom:16px}
.atlas-chapter header small,.atlas-copy small{display:block;color:#7e4029;font:600 12px/1.55 var(--mono);letter-spacing:.07em}
.atlas-chapter h2{font-size:clamp(1.6rem,3.4vw,2.5rem);margin-top:3px}
.atlas-chapter header>span{flex:none;border:1px solid;padding:4px 10px;color:#8c4526;rotate:-4deg;font:600 13px var(--mono)}
.atlas-specimens{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(12px,2vw,22px)}
.atlas-card{padding:10px;border:1px solid #b2b397;background:#fffef3;box-shadow:0 2px 4px #34382012}
.atlas-card .view-photo{aspect-ratio:1.35}
.atlas-copy{padding:12px 5px 4px}
.atlas-copy h3{margin-top:5px;font-size:clamp(1.12rem,2vw,1.58rem)}
.atlas-copy .prose{font-size:.95rem;margin-top:8px;color:#3e5648}
.atlas-lead{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:12px;align-items:center}
.atlas-lead .view-photo{aspect-ratio:1.42}
.atlas-lead .atlas-copy{padding:10px}
.atlas-lead .atlas-copy::before{content:"";display:block;width:36px;border-top:4px solid var(--accent);margin-bottom:18px}
.atlas footer{padding-top:20px;border-top:1px solid #657766;text-align:right}
.atlas-mark{margin-top:14px;font:1.15rem var(--hand)}
@media(max-width:880px){.atlas-body{display:block}.atlas-route{position:relative;top:auto;flex-direction:row;max-height:none;gap:7px;overflow:auto;margin-bottom:20px}.atlas-route button{max-width:min(72vw,280px);border-color:#b9b897}.atlas-route button::before{display:none}.atlas-route span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
@media(max-width:600px){.atlas-head{font-size:9px;letter-spacing:0}.atlas-jacket{gap:10px;margin:12px 0 18px}.atlas-compass svg{width:56px}.atlas-compass small{font-size:9px}.atlas-specimens{grid-template-columns:minmax(0,1fr)}.atlas-lead{display:block}.atlas-lead .atlas-copy::before{display:none}.atlas-lead .atlas-copy{padding:12px 5px 4px}}
@media(max-height:560px){.atlas-head{min-height:32px}.atlas-jacket{margin-block:8px 10px;padding:10px 14px}.atlas-jacket h1{font-size:1.5rem}.atlas-route-name{margin-bottom:5px}.atlas-sub{margin-top:4px}.atlas-compass svg{width:52px}.atlas-route{margin-bottom:7px}.atlas-chapter header{margin-bottom:8px;padding-bottom:5px}.atlas-chapter h2{font-size:1.3rem}.atlas [data-story-note] summary{cursor:pointer;font:13px/32px var(--sans);color:#f5da98}}
`,
} satisfies Theme;
