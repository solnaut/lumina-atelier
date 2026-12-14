import { brand, e, icon, pad, paragraphs } from './shared/parts';
import type { Theme } from './shared/parts';
import { ceremonyCss, coverButton, photoMeta } from './shared/ceremonyParts';

const theme: Theme = {
  id:'magic-book',title:'立体精装翻书',full:'3D 硬壳双页翻动立体画册',english:'FOLIO BOOK',category:'艺术展览',accent:'#9b6b43',
  render: v => {
    const { story, photos } = v.album;
    const sheets=photos.length+(v.album.hideCopy?1:2);
    return `<main class="ceremony folio-book">
      <header class="ceremony-header">${brand}<span class="ceremony-kicker">HARDCOVER FOLIO / 私人藏书</span></header>
      <section data-book tabindex="0" aria-label="立体画册，使用左右方向键翻页">
        <div class="book-stack" data-book-stack>
          <article class="book-sheet book-cover" data-book-sheet>
            <div class="book-face book-cover-photo">${coverButton(v)}</div>
            <div class="book-face book-cover-type"><small>PRIVATE EDITION</small><h1>${v.title}</h1><p>${v.subtitle}</p>${paragraphs(story.intro)}<small>${v.mark}</small></div></article>
          ${photos.map((p,i) => `<article class="book-sheet" data-book-sheet hidden>
            <div class="book-face book-image">${v.viewPhoto(i)}</div><div class="book-face book-text"><small>${photoMeta(p)}</small>
              <h2>${e(p.title || '纪念照 '+pad(i+1))}</h2>${paragraphs(p.caption)}
              ${p.secret ? '<details><summary>翻开页角私语</summary>'+paragraphs(p.secret)+'</details>' : ''}</div>
          </article>`).join('')}
          ${v.album.hideCopy?'':`<article class="book-sheet book-colophon" data-book-sheet hidden><div class="book-face"><span class="ceremony-kicker">COLOPHON</span><h2>写在最后</h2></div>
            <div class="book-face book-text">${paragraphs(story.ending)}<p class="ceremony-sign">${v.mark}</p></div></article>`}
        </div>
        <div class="book-toolbar ceremony-controls">
          <button type="button" data-book-step="-1" aria-label="上一页" disabled>${icon('left')}</button>
          <output data-book-page-num aria-live="polite">01 / ${pad(sheets)}</output>
          <button type="button" data-book-step="1" aria-label="下一页"${sheets<2?' disabled':''}>${icon('right')}</button>
          <button type="button" data-book-auto aria-pressed="false">自动翻阅</button>
        </div>
        <div class="book-dots" aria-label="画册页码">${Array.from({length:sheets},(_,i) => `<button type="button" data-book-jump="${i}" aria-label="跳到第 ${i+1} 页" aria-pressed="${i===0}"></button>`).join('')}</div>
      </section>
    </main>`;
  },
  css:ceremonyCss+`
  :root{--paper:#ddd0b9;--ink:#38281d}
  .theme-magic-book{background:radial-gradient(ellipse at 40% 15%,#fff6de,#d5bea2 75%)}
  [data-book]{touch-action:pan-y}.book-stack{position:relative;min-width:0;perspective:1500px;isolation:isolate;background:#473125;border:7px solid #493023;border-radius:6px 9px 9px 6px;box-shadow:0 20px 45px #30231655,0 6px 0 #815a41}
  .book-sheet{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));min-height:380px;position:relative;border-radius:3px;background:#f3e8ce}
  .book-face{min-width:0;padding:clamp(14px,4vw,49px);align-content:center;background:linear-gradient(90deg,#ba8b5824,transparent 8% 94%,#6f4e3032),#fff7e3}
  .book-face:nth-child(2){background:linear-gradient(90deg,#6f4e303d,transparent 7% 95%,#a0774b3e),#fcf1d7}
  .book-image .view-photo{aspect-ratio:4/3;box-shadow:0 4px 14px #45332162}.book-text h2{margin:.35em 0 .5em}.book-text details{margin-top:1em}.book-text summary{cursor:pointer}.book-text .prose + .prose{margin-top:.55em}
  .book-cover .book-face{color:#f9daa8;background:repeating-linear-gradient(94deg,#d8b58816 0 1px,transparent 2px 4px),radial-gradient(ellipse at 37% 15%,#79614a,#392920);box-shadow:inset 0 0 0 7px #755233,inset 0 0 0 8px #bf9869}
  .book-cover-photo .view-photo{aspect-ratio:4/3;border:4px double #c69c62}.book-cover-type h1{margin:.25em 0}.book-cover-type .prose{margin:.6em 0}
  .book-colophon .book-face:first-child{text-align:center}.book-colophon h2{margin-top:.5em}
  .book-sheet.turning{position:absolute;inset:0;z-index:2;pointer-events:none;transform-origin:50% 50%;backface-visibility:hidden;animation:book-forward .66s ease-in-out both}
  .book-sheet.turning.backward{animation-name:book-backward}
  @keyframes book-forward{0%{transform:rotateY(0deg);filter:brightness(1)}55%{filter:brightness(.67)}100%{transform:rotateY(-180deg);filter:brightness(.9)}}
  @keyframes book-backward{0%{transform:rotateY(0deg);filter:brightness(1)}55%{filter:brightness(.67)}100%{transform:rotateY(180deg);filter:brightness(.9)}}
  .book-toolbar{justify-content:center;margin:24px 0 8px}.book-toolbar output{padding:0 8px;font-family:var(--mono)}
  .book-dots{display:flex;flex-wrap:wrap;justify-content:center;max-width:470px;margin:auto;padding:4px;gap:2px}.book-dots button{display:grid;place-items:center;width:25px;height:25px;background:none;border:0;padding:0}.book-dots button::before{content:"";width:8px;height:8px;border-radius:50%;border:1px solid #72513b}.book-dots button[aria-pressed="true"]::before{background:#72513b}
  @media(max-width:660px){.book-sheet{grid-template-columns:minmax(0,1fr);min-height:0}.book-face{padding:16px}.book-cover-type{padding:20px}.book-sheet.turning{transform-origin:left center;overflow:hidden}.book-colophon{min-height:225px}}
`,
};
export default theme;
