import { dateValue } from '../model';
import { brand, detail, emptyChapter, icon, pad, paragraphs, photoTitle, textIf } from './shared/parts';
import type { Theme } from './shared/parts';

export default {
  id:'photo-duet', title:'时差照相馆', full:'两张一组 · 拖动看变化', english:'DUET', category:'摄影纪实', accent:'#f2b56f',
  render: v => {
    const { story,photos } = v.album;
    const notes = (i:number, label:string) => {
      const photo = photos[i];
      return `<div class="duet-note"><button type="button" data-open-photo="${i}">
        <b>${label}</b><span>${photoTitle(photo,i)}</span>${icon('expand')}</button>
        <small>${detail(photo)}</small>${paragraphs(photo.caption)}</div>`;
    };
    const pairs = [];
    for (let i=0; i<photos.length; i+=2) {
      const a = photos[i], b = photos[i+1], number = pad(i/2+1);
      if (!b) {
        pairs.push(`<section class="duet-solo"><h2>${number}　单幅</h2>${v.viewPhoto(i)}
          <h3>${photoTitle(a,i)}</h3><small>${detail(a)}</small>${paragraphs(a.caption)}</section>`);
        break;
      }
      const aspect = a.width/a.height, other = b.width/b.height;
      const ratio = Math.max(.66,Math.min(2.2,Math.sqrt(aspect*other)));
      const split = Math.max(aspect,other) / Math.min(aspect,other) > 1.55;
      const first = dateValue(a.date).slice(0,10), second = dateValue(b.date).slice(0,10);
      const days = first && second ? Math.abs(Date.parse(second)-Date.parse(first))/86400000 : null;
      const interval = days===null ? '' : days===0 ? '同一天' : '相隔 '+days+' 天';
      pairs.push(`<section class="duet-pair" data-duet data-layout="${split?'split':'slide'}">
        <div class="duet-tools"><h2>${number}　对照 <span>${interval}</span></h2>
          <div role="group" aria-label="第 ${number} 组对照方式">
            <button type="button" data-duet-mode="slide" aria-pressed="${!split}">叠影</button>
            <button type="button" data-duet-mode="split" aria-pressed="${split}">并排</button>
          </div>
        </div>
        <div class="duet-frame" style="--ratio:${ratio.toFixed(3)}">
          <div class="duet-left">${v.image(i)}</div><div class="duet-right">${v.image(i+1)}</div>
          <span class="duet-axis" aria-hidden="true"><span>‹　›</span></span>
          <input data-duet-slider type="range" min="0" max="100" value="50" aria-label="第 ${number} 组分界线：左右拖动对照" aria-valuetext="左幅 50%，右幅 50%">
        </div>
        <div class="duet-scale" aria-hidden="true"><span>A</span><i></i><span>B</span></div>
        <div class="duet-notes">${notes(i,'A')}${notes(i+1,'B')}</div>
      </section>`);
    }
    return `<main class="duet"><header class="duet-head">${brand}<span>DUET　/　时差照相馆</span></header>
      <div class="duet-title"><div><h1>${v.title}</h1>${textIf(v.subtitle,'duet-sub')}</div>
        <div class="duet-meter" aria-hidden="true"><i></i><i></i></div></div>
      ${paragraphs(story.intro,'prose duet-intro')}
      ${photos.length>1?'<p class="duet-hint">叠影时拖动分界线，点下方标题查看完整照片。</p>':''}
      ${pairs.join('') || emptyChapter}
      <footer>${paragraphs(story.ending)}${textIf(v.mark,'duet-mark')}</footer></main>`;
  },
  css:`
:root{--paper:#10181a;--ink:#f6f0e1;color-scheme:dark}
.duet{max-width:1240px;min-height:100svh;margin:auto;padding:0 clamp(14px,5vw,66px) 6rem;overflow-wrap:anywhere}
.duet-head,.duet-title,.duet-tools,.duet-scale{display:flex;justify-content:space-between;align-items:center;gap:12px}
.duet-head{border-bottom:1px solid #435354;min-height:52px;color:#c0d2cd;font:11px var(--mono);letter-spacing:.08em}
.duet-title{padding:clamp(18px,3vw,36px) 0 12px}
.duet-title h1{text-wrap:balance;font-size:clamp(1.84rem,5.2vw,4.35rem);letter-spacing:.03em;line-height:1.12}
.duet-sub{margin-top:10px;color:#e2ddd0;font-size:clamp(.92rem,1.7vw,1.2rem)}
.duet-meter{width:clamp(54px,9vw,100px);flex:none;display:flex}
.duet-meter i{display:block;width:62%;aspect-ratio:1;border:1px solid var(--accent);border-radius:50%;background:repeating-linear-gradient(-50deg,transparent 0 4px,#fff1c636 4px 5px)}
.duet-meter i+i{margin-left:-24%;background:#80bfbb42;border-color:#9ecbca}
.duet-intro{max-width:48em;color:#c2ceca;line-height:1.8}
.duet-hint{margin-top:14px;color:#a8bdb9;font:13px/1.6 var(--sans)}
.duet-pair,.duet-solo{border-top:1px solid #435354;margin-top:clamp(16px,3vw,38px);padding-top:14px}
.duet h2{font:600 13px var(--mono);letter-spacing:.08em;color:#d6dfdb}
.duet-tools{margin-bottom:13px}
.duet-tools h2 span{color:#edc795;font-weight:400;letter-spacing:0}
.duet-tools>div{display:flex;background:#1b2728;border:1px solid #425556;border-radius:100px;padding:3px}
.duet-tools button{min-height:38px;min-width:68px;border:0;background:none;border-radius:100px;font:600 13px var(--sans)}
.duet-tools button[aria-pressed="true"]{background:#e9e5d8;color:#142122}
.duet-frame{--cut:50%;position:relative;isolation:isolate;overflow:hidden;width:min(100%,calc(68svh * var(--ratio)));aspect-ratio:var(--ratio);margin:auto;background:#090e10;border-radius:3px}
.duet-frame:focus-within{outline:3px solid #ffcf8c;outline-offset:4px}
.duet-left,.duet-right{position:absolute;inset:0;background:#090e10}
.duet-left{z-index:1;clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
.duet-axis{position:absolute;top:0;bottom:0;left:var(--cut);z-index:2;width:2px;translate:-50% 0;background:#fffce8;box-shadow:0 0 8px #0007;pointer-events:none}
.duet-axis span{display:grid;place-items:center;position:absolute;top:50%;left:50%;translate:-50% -50%;width:46px;height:46px;border:1px solid #fffde6;border-radius:50%;background:#112124d9;color:#fff9eb;font:22px/1 var(--sans);white-space:nowrap}
.duet-frame input{position:absolute;z-index:3;inset:0 auto 0 -18px;margin:0;width:calc(100% + 36px);height:100%;opacity:0;cursor:ew-resize;touch-action:pan-y;appearance:none}
.duet-frame input::-webkit-slider-thumb{appearance:none;width:36px;height:44px}
.duet-frame input::-moz-range-thumb{width:36px;height:44px}
.duet-pair[data-layout="split"] .duet-frame{width:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));aspect-ratio:auto;gap:4px;background:none}
.duet-pair[data-layout="split"] .duet-frame>div{position:relative;clip-path:none;height:clamp(180px,min(52vw,64svh),540px)}
.duet-pair[data-layout="split"] .album-photo,.duet-solo .album-photo{object-fit:contain}
.duet-pair[data-layout="split"] :is(.duet-axis,input){display:none}
.duet-scale{margin:8px 0 6px;font:11px var(--mono);color:#b8c5c3}
.duet-scale i{flex:1;height:7px;background:repeating-linear-gradient(90deg,#91a29d77 0 1px,transparent 1px 10px)}
.duet-notes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(12px,4vw,50px)}
.duet-note button{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 0;border:0;background:none;text-align:left;font-size:clamp(1rem,2vw,1.4rem);line-height:1.35}
.duet-note b{font:600 12px var(--mono);color:#142122;background:#edc795;padding:4px 6px}
.duet-note+.duet-note b{background:#a5d1cc}
.duet-note svg{flex:none;width:15px;color:#bacbc8}
.duet small{display:block;color:#acbeb9;font:12px/1.5 var(--mono)}
.duet .prose{font-size:clamp(.9rem,1.6vw,1.08rem);color:#d5dbd5;margin-top:.45rem}
.duet-solo .view-photo{height:min(70svh,680px);margin:1.2rem 0;background:#0b1213}
.duet-solo h3{font-size:1.5rem;margin-bottom:.5rem}
@media(max-height:560px){.duet-head{min-height:34px}.duet-title{padding-block:9px 6px}.duet-title h1{font-size:1.65rem}.duet-sub{margin-top:4px}.duet-meter{width:49px}.duet-hint{margin-top:4px;font-size:12px}.duet-pair,.duet-solo{margin-top:8px;padding-top:6px}.duet-tools{margin-bottom:6px}.duet [data-story-note] summary{cursor:pointer;font:13px/32px var(--sans);color:#f1cf95}}
.duet footer{margin-top:48px;padding-top:24px;border-top:1px solid #435354;max-width:720px}
.duet-mark{margin-top:18px;font:1.16rem var(--hand)}
@media(max-width:520px){.duet-head{font-size:9px;letter-spacing:0}.duet-note button{gap:5px}.duet-note svg{width:13px}.duet-pair[data-layout="split"] .duet-frame>div{height:58vw}.duet-solo .view-photo{height:min(62svh,106vw)}}
`,
} satisfies Theme;
