import { brand, e, emptyChapter, pad, paragraphs } from './shared/parts';
import type { Theme } from './shared/parts';
import { ceremonyCss, closingLetter } from './shared/ceremonyParts';

const theme: Theme = {
  id:'holo-collector',title:'幻彩收藏卡',full:'3D 全息闪卡与盲盒开包',english:'HOLO DECK',category:'潮玩收藏',accent:'#7c6cf6',
  render: v => {
    const { story, photos } = v.album;
    return `<main class="ceremony holo" data-holo data-foil="prism">
      <header class="ceremony-header">${brand}<div class="ceremony-controls" aria-label="闪卡镀膜">
        <button type="button" data-holo-foil="prism" aria-pressed="true">棱镜极光</button>
        <button type="button" data-holo-foil="gold" aria-pressed="false">暗金浮雕</button>
        <button type="button" data-holo-foil="nebula" aria-pressed="false">星云幻彩</button>
      </div></header>
      <section class="holo-pack" data-pack>
        <div class="pack-edge" aria-hidden="true"></div><span class="ceremony-kicker">MEMORY BOOSTER / ${pad(photos.length)} 张藏卡</span>
        <div class="pack-gem" aria-hidden="true">✦</div><h1>${v.title}</h1><small>${e(story.serialNo || 'DECK–001')}</small>
        <button class="ceremony-action" type="button" data-pack-rip aria-expanded="false">拆开纪念卡包</button>
        <button class="ceremony-action" type="button" data-pack-reset hidden>重置卡包</button>
      </section>
      <section class="memory-section" data-pack-collection hidden><span class="ceremony-kicker">COLLECTIBLE DECK</span><h2>纪念卡收藏</h2>
        <div class="holo-deck">${photos.map((photo,i) => {
          const rarity = i%7 === 0 ? 'UR' : i%3 === 0 ? 'SSR' : 'SR';
          const specs = [photo.camera.model,photo.camera.focal,photo.camera.aperture,photo.camera.shutter,photo.camera.iso ? 'ISO '+photo.camera.iso : ''].filter(Boolean);
          const title = e(photo.title || '纪念卡 '+pad(i+1));
          return `<article class="holo-card" data-holo-card data-tilt style="--deal:${Math.min(i,12)*55}ms">
            <div class="holo-shell" data-tilt-surface><div class="holo-inner">
              <button type="button" class="holo-front holo-face" data-holo-flip aria-label="翻转 ${title}" aria-pressed="false">
                <span class="holo-rank">${rarity}</span><span class="holo-picture">${v.image(i)}</span>
                <span class="holo-caption"><small>${pad(i+1)} / LUMINA</small><strong>${title}</strong><small>点击翻面</small></span>
              </button>
              <div class="holo-back holo-face" data-holo-back inert><span class="holo-rank">${rarity}</span>
                <h3>${title}</h3><div class="holo-spec">${specs.map(spec => '<small>'+e(spec)+'</small>').join('')}</div>
                ${paragraphs(photo.secret || photo.caption)}${photo.camera.note ? '<small>'+e(photo.camera.note)+'</small>' : ''}
                <div class="ceremony-controls"><button type="button" data-holo-flip aria-label="翻回 ${title}" aria-pressed="true">翻回正面</button><button type="button" data-open-photo="${i}">放大查看</button></div>
              </div>
            </div></div></article>`;
        }).join('') || emptyChapter}</div>
      </section>${closingLetter(v,'收藏手记')}
    </main>`;
  },
  css:ceremonyCss+`
  :root{--paper:#151127;--ink:#f1e9ff;--card:#302659;color-scheme:dark;--foil:conic-gradient(from 35deg,#9c68dd,#cadcf7,#4caaab,#f6ce87,#bf9bf4,#624295,#9c68dd)}
  .theme-holo-collector{background:radial-gradient(ellipse at 50% -18%,#554772,transparent 56%),radial-gradient(ellipse at 0 55%,#403361,transparent 52%),#171124}
  [data-foil="gold"]{--foil:conic-gradient(#a16d30,#f8d890,#805129,#f1c078,#433033,#a16d30)}
  [data-foil="nebula"]{--foil:conic-gradient(#404fad,#cd65d4,#423569,#5bb1d1,#d69aba,#404fad)}
  .holo-pack{position:relative;isolation:isolate;display:grid;justify-items:center;gap:10px;max-width:460px;margin:auto;border:2px solid #decfff99;border-radius:8px;padding:44px clamp(14px,4vw,32px) 35px;text-align:center;color:#fff3ff;background:radial-gradient(ellipse at 50% 68%,#211830f2 9%,#25173484 73%),var(--foil);box-shadow:0 16px 70px #ae8cf053,inset 0 0 0 6px #f5dfff28}
  .pack-edge{position:absolute;top:0;inset-inline:0;height:20px;border-bottom:2px dashed #f2dcf691;border-radius:7px 7px 0 0;background:repeating-linear-gradient(91deg,#ffffff50 0 1px,#11092270 2px 5px),var(--foil);transition:transform .55s ease-in,opacity .5s;transform-origin:left center}
  .holo-pack.is-open .pack-edge{transform:translateY(-32px) rotate(-8deg);opacity:0}.holo-pack .ceremony-action{background:#171024;color:#f7edff}.pack-gem{font:68px/1 Georgia,serif;color:#ffe7ff;text-shadow:0 0 23px #e7b1ff}
  .holo-deck{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,224px),1fr));gap:clamp(12px,3vw,24px);align-items:start}
  .holo-card{min-width:0;max-width:340px;width:100%;justify-self:center;animation:deal-card .53s cubic-bezier(.2,.7,.29,1.35) var(--deal) both;perspective:1000px}
  @keyframes deal-card{from{opacity:0;transform:translateY(28px) rotate(-5deg) scale(.88)}to{opacity:1;transform:none}}
  .holo-shell{border-radius:12px;position:relative;padding:5px;background:var(--foil);box-shadow:0 12px 25px #0706197e}
  .holo-shell::after{mix-blend-mode:screen;background:repeating-linear-gradient(120deg,#fbdaef16 0 4px,transparent 4px 12px),conic-gradient(from 50deg at var(--mx,50%) var(--my,50%),#ffb5ef88,transparent 18%,#82ffdc88,transparent 45%,#e4d2ff99,transparent 69%,#ffb5ef88)}
  .holo-inner{display:grid;transform-style:preserve-3d;transition:transform .62s cubic-bezier(.22,.71,.32,1);min-width:0}.holo-card.flipped .holo-inner{transform:rotateY(180deg)}
  .holo-face{position:relative;min-width:0;grid-area:1/1;display:flex;flex-direction:column;gap:8px;backface-visibility:hidden;border:1px solid #d5bdff77;border-radius:9px;text-align:start;padding:11px;background:#211a39;color:#f2e8ff;overflow-wrap:anywhere}
  .holo-rank{position:absolute;z-index:1;top:15px;right:15px;padding:3px 6px;border:1px solid #ffedc492;background:#2b1f46;color:#fff3b7;border-radius:3px;font:700 12px var(--mono)}
  .holo-picture{display:block;width:100%;aspect-ratio:4/4.3;overflow:hidden;border-radius:5px}.holo-caption>*{display:block}.holo-caption strong{font-size:1.12rem}
  .holo-back{transform:rotateY(180deg);justify-content:center;overflow:auto;background:repeating-linear-gradient(60deg,#d6b7ff19 0 1px,transparent 2px 14px),radial-gradient(ellipse at 45% 40%,#544181,#231637 80%);padding:44px 13px 13px}.holo-spec{display:flex;flex-wrap:wrap;gap:4px}.holo-spec small{font: .7rem var(--mono);border:1px solid #b8a0e482;padding:3px 5px}
`,
};
export default theme;
