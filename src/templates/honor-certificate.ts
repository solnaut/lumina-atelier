import { brand, e, emptyChapter, paragraphs } from './shared/parts';
import type { Theme } from './shared/parts';
import { ceremonyCss, coverButton, filigree, memoryCard } from './shared/ceremonyParts';
import { coverOf } from '../model';

const theme: Theme = {
  id:'honor-certificate',title:'荣誉典藏证',full:'3D 全息防伪证书与奖状',english:'HONOR AWARD',category:'证书票券',accent:'#b8893f',
  render: v => {
    const { story, photos } = v.album;
    const cover = coverOf(v.album);
    return `<main class="ceremony honors" data-certificate data-paper="ivory">
      <header class="ceremony-header">${brand}<div class="ceremony-controls" aria-label="证书纸色">
        <button type="button" data-cert-paper="ivory" aria-pressed="true">典雅象牙白</button>
        <button type="button" data-cert-paper="obsidian" aria-pressed="false">鎏金曜石黑</button>
        <button type="button" data-cert-paper="emerald" aria-pressed="false">学院松石绿</button>
      </div></header>
      <div data-tilt><section class="honor-certificate" data-tilt-surface>
        <div class="honor-corners" aria-hidden="true">${filigree.repeat(4)}</div>
        <span class="ceremony-kicker">${e(story.institution || story.location || '拾光纪念馆')}</span>
        <h1>${v.title}</h1><div class="honor-emblem">${coverButton(v)}</div>
        <p class="honor-recipient">${v.duo || '荣誉得主'}</p>
        <p class="honor-name">${e(story.honor) || v.subtitle}</p>${paragraphs(story.intro)}
        <footer class="honor-footer"><div><small>${e(story.serialNo || 'NO. LUMINA–001')}</small><p>${v.mark}${v.date ? ' · '+v.date : ''}</p></div>
          <div class="honor-check"><button type="button" data-cert-verify aria-pressed="false"><span>✦</span>核验封印</button><output data-cert-status aria-live="polite"></output></div>
        </footer>
      </section></div>
      <section class="memory-section"><span class="ceremony-kicker">MEMORABLE MOMENTS</span><h2>高光时刻附页</h2>
        <div class="memory-grid">${photos.map((p,i) => p === cover ? '' : memoryCard(v,p,i,'打开纪念私语')).join('') || emptyChapter}</div></section>
    </main>`;
  },
  css:ceremonyCss+`
  :root{--paper:#ece0ca;--ink:#382c24;--card:#fdf7e9}
  .theme-honor-certificate{background:radial-gradient(ellipse at 55% 12%,#fff6df,#dfcfb8 73%)}
  .honors{max-width:980px}.honor-certificate{position:relative;isolation:isolate;min-width:0;display:grid;justify-items:center;gap:.58rem;border:9px double #b8893f;padding:clamp(20px,5vw,58px);text-align:center;background:radial-gradient(ellipse at 18% 5%,#fffdf2,#f3e4bd);color:#38261b;box-shadow:0 24px 54px #49302049, inset 0 0 0 6px #ae8c3b29}
  .honor-certificate::before{content:"";position:absolute;z-index:-1;inset:8px;border:1px solid #ad824f9e;background:repeating-radial-gradient(ellipse at 50% 45%,#d7a93b12 0 1px,transparent 3px 8px)}
  .honor-certificate::after{mix-blend-mode:screen;background:conic-gradient(from 86deg at var(--mx,50%) var(--my,50%),transparent,#e8c66680,transparent 27%,#a9e5ed80,transparent 56%,#f6baed76,transparent 77%)}
  [data-paper="obsidian"] .honor-certificate{background:radial-gradient(ellipse at 18% 5%,#463d35,#17171d);color:#ffe4aa}
  [data-paper="emerald"] .honor-certificate{background:radial-gradient(ellipse at 18% 5%,#35675e,#142d2a);color:#fff0c1}
  .honor-corners{position:absolute;inset:12px;pointer-events:none;color:#b8893f}.honor-corners svg{position:absolute;width:clamp(32px,10%,76px);height:auto}
  .honor-corners svg:nth-child(1){left:0;top:0}.honor-corners svg:nth-child(2){right:0;top:0;transform:rotate(90deg)}.honor-corners svg:nth-child(3){right:0;bottom:0;transform:rotate(180deg)}.honor-corners svg:nth-child(4){left:0;bottom:0;transform:rotate(270deg)}
  .honor-emblem{width:clamp(75px,18%,145px);aspect-ratio:1;border:5px double #bd8c46;border-radius:50%;overflow:hidden;background:#b8893f2d}.honor-emblem>button{height:100%}.honor-emblem .empty-image{min-height:0}
  .honor-recipient{font-size:clamp(1.15rem,3vw,1.8rem)}.honor-name{font-weight:bold}.honor-footer{width:100%;display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;text-align:start;gap:12px;margin-top:7px}
  .honor-footer>div{min-width:0}.honor-check{text-align:center;min-width:84px}.honor-check button{display:grid;justify-items:center;border:2px double #f8cf77;border-radius:50%;width:81px;height:81px;margin:auto;background:conic-gradient(#bf8138,#fff2a7,#b98540,#eecc81,#bf8138);color:#322017;line-height:1.05;font-size:.73rem;padding:10px 4px;box-shadow:0 4px 15px #62381857}
  .honor-check button{position:relative;isolation:isolate;margin:0 auto 8px}.honor-check button::after{content:"";position:absolute;z-index:-1;left:20px;right:20px;top:83%;height:22px;background:linear-gradient(90deg,#c19140,#efc76d,#8e6028);clip-path:polygon(0 0,100% 0,100% 100%,76% 76%,51% 100%,26% 76%,0 100%);pointer-events:none}
  .honor-check button span{font-size:1.55rem}.honor-check output{display:block;min-height:18px;margin-top:4px;font:.73rem var(--sans)}
  .honor-check [aria-pressed="true"]{animation:verify-wave .64s ease-out}@keyframes verify-wave{0%{box-shadow:0 0 0 0 #dbb74caa}100%{box-shadow:0 0 0 24px #dbb74c00}}
`,
};
export default theme;
