import { brand, e, emptyChapter, pad, paragraphs } from './shared/parts';
import type { Theme } from './shared/parts';
import { ceremonyCss, closingLetter, coverButton, photoMeta } from './shared/ceremonyParts';

const theme: Theme = {
  id:'vinyl-record',title:'黑胶留声机',full:'旋转唱片与歌词故事集',english:'VINYL LP',category:'创意互动',accent:'#d4824b',
  render: v => {
    const { story, photos } = v.album;
    return `<main class="ceremony vinyl">
      <header class="ceremony-header">${brand}<span class="ceremony-kicker">SIDE A / 33⅓ RPM</span></header>
      <div class="turntable" data-turntable>
        <div class="vinyl-sleeve-tilt" data-tilt><section class="vinyl-sleeve" data-tilt-surface>
          ${coverButton(v,'vinyl-cover')}<div class="vinyl-sleeve-copy"><small>${e(story.institution || 'LUMINA RECORDS')}</small>
          <h1>${v.title}</h1><p>${v.subtitle}</p><small>${e(story.serialNo || 'LP–001')}</small></div>
        </section></div>
        <section class="vinyl-console" aria-label="黑胶唱机">
          <div class="vinyl-deck"><div class="vinyl-disc" data-vinyl>${photos.length ? v.image(0,'vinyl-label') : '<span class="vinyl-label"></span>'}<i></i></div>
            <div class="vinyl-arm" data-vinyl-arm aria-hidden="true"></div></div>
          <div class="vinyl-toolbar"><div class="ceremony-controls">
            <button type="button" data-track-step="-1" aria-label="上一首"${photos.length<2 ? ' disabled' : ''}>‹</button>
            <button type="button" data-vinyl-toggle aria-pressed="false">开始播放</button>
            <button type="button" data-track-step="1" aria-label="下一首"${photos.length<2 ? ' disabled' : ''}>›</button>
          </div><span class="vinyl-eq" data-eq aria-hidden="true">${'<i></i>'.repeat(5)}</span></div>
        </section>
      </div>
      <section class="memory-section vinyl-list"><div><span class="ceremony-kicker">TRACKLIST</span><h2>专辑曲目</h2>
        <div class="vinyl-tracks">${photos.map((photo,i) => `<button type="button" data-track-item="${i}" aria-pressed="${i===0}"><span>${pad(i+1)}</span>${e(photo.title || '曲目 '+pad(i+1))}</button>`).join('') || emptyChapter}</div></div>
        <div><span class="ceremony-kicker">LYRIC BOOK</span><h2>歌词故事集</h2>
          ${photos.map((photo,i) => `<article class="vinyl-lyric" data-track-lyric="${i}"${i ? ' hidden' : ''}>${v.viewPhoto(i)}<div class="memory-copy"><small>${photoMeta(photo)}</small>
            <h3>${e(photo.title || '曲目 '+pad(i+1))}</h3>${paragraphs(photo.caption)}${photo.secret ? '<details><summary>翻看内页私语</summary>'+paragraphs(photo.secret)+'</details>' : ''}</div></article>`).join('') || '<p>加入照片后，每张照片都会成为一首曲目。</p>'}</div>
      </section>${closingLetter(v,'唱片附记')}
    </main>`;
  },
  css:ceremonyCss+`
  :root{--paper:#161414;--ink:#f4ded0;--card:#2b2220;color-scheme:dark}
  .theme-vinyl-record{background:radial-gradient(ellipse at 72% 4%,#453029,#171416 62%)}
  .turntable{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:clamp(12px,3vw,32px);align-items:start}
  .vinyl-sleeve{position:relative;isolation:isolate;min-width:0;aspect-ratio:1;display:grid;align-items:end;min-height:245px;background:#342520;box-shadow:0 24px 45px #0007;border:1px solid #e5a77d65}
  .vinyl-sleeve>button,.vinyl-sleeve>.empty-image{position:absolute;inset:0;height:100%}
  .vinyl-sleeve-copy{position:relative;pointer-events:none;padding:clamp(12px,3vw,32px);background:linear-gradient(transparent,#1f1617ef 30%);color:#fff0d2}.vinyl-sleeve h1{font-size:clamp(1.6rem,4.5vw,3.25rem);margin:.18em 0}
  .vinyl-console{min-width:0;border:1px solid #e2ad7654;border-radius:10px;padding:clamp(9px,2.2vw,24px);background:repeating-linear-gradient(3deg,#64423555 0px,#452e2822 2px,#25191930 8px),linear-gradient(140deg,#82563e,#3c2627);box-shadow:0 24px 45px #0008,inset 0 0 0 3px #1b111975;color:#f5dab8}
  .vinyl-deck{position:relative;display:grid;place-items:center;background:#231e20;border:2px solid #26191d;border-radius:6px;aspect-ratio:1.14/1;overflow:hidden}
  .vinyl-disc{width:79%;aspect-ratio:1;border-radius:50%;display:grid;place-items:center;position:relative;background:conic-gradient(from 20deg,#232329,#0a0a0f 12%,#362e35 30%,#08080e 43%,#27262c 55%,#08080e 72%,#312730 88%,#232329);box-shadow:0 7px 13px #000c;animation:vinyl-spin 3s linear infinite paused}
  .vinyl-disc::before{content:"";position:absolute;inset:4%;border-radius:50%;background:repeating-radial-gradient(circle,#d0acb726 0 1px,transparent 1px 4px,#0008 4px 5px)}
  .vinyl-disc.playing{animation-play-state:running}.vinyl-label{z-index:1;width:33%;height:auto;aspect-ratio:1;object-fit:cover;border:2px solid #ffda9d;border-radius:50%;background:#ad6543}
  .vinyl-disc i{position:absolute;z-index:2;width:3%;aspect-ratio:1;border-radius:50%;background:#e3d3bd;box-shadow:0 0 0 2px #222}
  @keyframes vinyl-spin{to{transform:rotate(360deg)}}
  .vinyl-arm{position:absolute;top:12%;right:9%;width:11px;height:69%;background:linear-gradient(90deg,#4d4543,#f7dac6 50%,#635858 78%);border-radius:6px;transform-origin:50% 10%;transform:rotate(-5deg);transition:transform .75s;box-shadow:3px 5px 9px #0009}
  .vinyl-arm::before,.vinyl-arm::after{content:"";position:absolute;left:50%;translate:-50% 0}.vinyl-arm::before{top:0;width:24px;height:24px;border:4px double #b09485;background:#4e484a;border-radius:50%}.vinyl-arm::after{bottom:0;width:16px;height:24px;border-radius:3px;background:linear-gradient(#e8ab7b 30%,#583c3f 30%)}
  .vinyl-arm.playing{transform:rotate(33deg)}.vinyl-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px}
  .vinyl-eq{display:flex;align-items:end;gap:4px;height:23px}.vinyl-eq i{width:3px;height:100%;border-radius:9px;background:#f1b174;transform-origin:bottom;transform:scaleY(.18);animation:vinyl-level .72s ease-in-out infinite alternate paused}
  .vinyl-eq.playing i{animation-play-state:running}.vinyl-eq i:nth-child(2n){animation-delay:-.28s}.vinyl-eq i:nth-child(3n){animation-delay:-.49s}@keyframes vinyl-level{to{transform:scaleY(.88)}}
  .vinyl-list{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(18px,4vw,50px)}.vinyl-list h2{margin:.3em 0 .7em}
  .vinyl-tracks button{display:flex;width:100%;gap:.7em;padding:.8em;background:none;text-align:left;border:0;border-bottom:1px solid #d7a88346;overflow-wrap:anywhere}.vinyl-tracks button[aria-pressed="true"]{background:#89583f;color:#fff1d4}.vinyl-tracks span{font:.8em var(--mono);align-self:center}
  .vinyl-lyric{min-width:0;border:1px solid #ad735850;background:#2a2120}.vinyl-lyric .view-photo{aspect-ratio:16/9}
  @media(max-width:660px){.turntable,.vinyl-list{grid-template-columns:minmax(0,1fr)}.vinyl-sleeve{width:min(100%,410px);margin:auto}.vinyl-console{width:min(100%,470px);margin:auto}}
`,
};
export default theme;
