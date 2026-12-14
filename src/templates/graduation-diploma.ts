import { brand, e, emptyChapter, paragraphs } from './shared/parts';
import type { Theme } from './shared/parts';
import { ceremonyCss, closingLetter, coverButton, crest, memoryCard } from './shared/ceremonyParts';

const theme: Theme = {
  id:'graduation-diploma',title:'鎏金毕业礼',full:'精装毕业证书与青春纪念册',english:'DIPLOMA',category:'毕业纪念',accent:'#c79a4b',
  render: v => {
    const { story, photos } = v.album;
    const institution = e(story.institution || story.location || (v.album.writing?'毕业纪念':'拾光学院'));
    const serial = e(story.serialNo || (v.album.writing?'CLASS BOOK':'NO. 2026-LUMINA'));
    return `<main class="ceremony diploma">
      <header class="ceremony-header">${brand}<span class="ceremony-kicker">COMMENCEMENT / 毕业纪念</span></header>
      <div class="diploma-stage" data-diploma-folder>
        <div class="diploma-binding">
          <section class="diploma-leaf diploma-left" data-diploma-portrait inert>
            <div class="diploma-mat">${coverButton(v)}</div><p>${v.duo || '毕业生'}</p><small>${serial}${v.date ? ' · '+v.date : ''}</small>
          </section>
          <button type="button" class="diploma-jacket" data-diploma-open aria-expanded="false">
            <span class="jacket-face">${crest}<b>${institution}</b><span>GRADUATION DIPLOMA</span><small>展开毕业证夹</small></span>
            <span class="jacket-back" aria-hidden="true"></span>
          </button>
        </div>
        <section class="diploma-leaf diploma-right">
          <span class="ceremony-kicker">${institution}</span><h1>${v.title}</h1>
          <div class="diploma-message" data-diploma-message hidden>
            <p class="diploma-honor">${e(story.honor) || v.subtitle}</p>${paragraphs(story.intro)}
            <div class="diploma-issue"><div><small>${v.date}</small><p>${v.mark}</p></div><div class="diploma-stamp" data-stamp aria-hidden="true"><span>毕业纪念</span><b>印</b><span>LUMINA</span></div></div>
            <div class="ceremony-controls"><button type="button" data-stamp-btn aria-pressed="false">加盖校印</button><button type="button" data-celebrate-btn>抛帽庆祝</button><button type="button" data-diploma-close>合上证夹</button></div>
          </div>
          <p class="diploma-closed-note">${v.subtitle || '毕业证书与青春纪念册'}</p>
        </section>
      </div>
      <section class="memory-section"><span class="ceremony-kicker">YEARBOOK CHAPTERS</span><h2>青春纪念墙</h2>
        <div class="memory-grid">${photos.map((photo,i) => memoryCard(v,photo,i)).join('') || emptyChapter}</div></section>
      ${closingLetter(v,'毕业长信')}
    </main>`;
  },
  css: ceremonyCss + `
  :root{--paper:#eae2d0;--ink:#20283a;--card:#fcf8ed}
  .theme-graduation-diploma{background:radial-gradient(ellipse at 15% 5%,#fff9eb,transparent 52%),#e4d9c3}
  .diploma-stage{display:grid;grid-template-columns:minmax(0, .92fr) minmax(0,1.08fr);border:7px solid #202c44;border-radius:9px;box-shadow:0 26px 55px #29211f45;perspective:1700px;background:#202c44}
  .diploma-binding{position:relative;display:grid;min-width:0;transform-style:preserve-3d}
  .diploma-leaf{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:400px;padding:clamp(17px,4vw,43px);background:repeating-linear-gradient(129deg,#bb964708 0px,#bb964708 1px,transparent 2px,transparent 7px),radial-gradient(ellipse at 50% 30%,#fffdf2,#f0e1c1);border:5px double #ad823b}
  .diploma-left{background-color:#ede1c6;border-radius:4px 0 0 4px;box-shadow:inset -15px 0 32px #4e2c2329}
  .diploma-right{border-radius:0 4px 4px 0;box-shadow:inset 15px 0 30px #4e2c2324;gap:.65rem}
  .diploma-jacket{position:absolute;inset:0;width:100%;height:100%;border:0;padding:0;border-radius:4px;transform-origin:left center;transform-style:preserve-3d;transition:transform .85s cubic-bezier(.2,.7,.2,1);color:#efd49b;z-index:2;background:none}
  .jacket-face,.jacket-back{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:15px;border:6px double #b18b4b;box-shadow:inset 0 0 24px #0b1123;backface-visibility:hidden;border-radius:4px;background:repeating-linear-gradient(135deg,#ffffff08 0px,transparent 2px,transparent 5px),radial-gradient(ellipse at 27% 20%,#354466,#121828 75%)}
  .jacket-face span,.jacket-face small{font:600 .67rem var(--sans);letter-spacing:.17em}.jacket-face b{font-size:clamp(1rem,3vw,1.45rem)}
  .jacket-back{transform:rotateY(180deg);background:linear-gradient(155deg,#303c56,#141b29)}
  .diploma-stage.is-open .diploma-jacket{transform:rotateY(-171deg);pointer-events:none}
  .diploma-stage.is-open .diploma-closed-note{display:none}
  .diploma-mat{width:min(100%,210px);position:relative;padding:8px;background:#fffaf0;border:1px solid #a68144;margin-bottom:.7rem}
  .diploma-mat::after{content:"";position:absolute;inset:1px;pointer-events:none;background:linear-gradient(135deg,#8a5c29 12px,transparent 13px) top left,linear-gradient(225deg,#8a5c29 12px,transparent 13px) top right,linear-gradient(45deg,#8a5c29 12px,transparent 13px) bottom left,linear-gradient(315deg,#8a5c29 12px,transparent 13px) bottom right;background-size:21px 21px;background-repeat:no-repeat}
  .diploma-mat .view-photo{aspect-ratio:4/5}.diploma-honor{font-weight:bold;color:#714f24;margin-bottom:.5em}
  .diploma-message{width:100%}.diploma-issue{display:flex;align-items:center;justify-content:space-between;text-align:left;gap:.7rem;margin:.8rem 0}.diploma-issue>div:first-child{min-width:0}
  .diploma-stamp{display:grid;place-content:center;flex:0 0 70px;height:70px;text-align:center;border:4px double currentColor;color:#8f2625;border-radius:50%;opacity:.19;transform:rotate(-13deg);font:9px/1.1 var(--sans)}
  .diploma-stamp b{font:25px/.95 var(--serif)}.diploma-stamp.stamped{opacity:.9;animation:seal-strike .38s ease-out}
  @keyframes seal-strike{0%{transform:scale(1.7) rotate(-22deg);opacity:.18}68%{transform:scale(.92) rotate(-10deg)}}
  .diploma-stage button{overflow-wrap:anywhere}
  @media(max-width:660px){.diploma-stage{grid-template-columns:minmax(0,1fr)}.diploma-stage.is-open .diploma-jacket{transform:rotateY(-91deg)}.diploma-leaf{min-height:0;border-radius:3px}.diploma-left{min-height:234px}.diploma-mat{max-width:122px}.diploma-right{padding:17px}.diploma-message .prose{font-size:.94rem}.jacket-face b{max-width:240px}}
`,
};
export default theme;
