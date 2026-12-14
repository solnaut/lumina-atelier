import { dateLabel, dateValue } from '../model';
import { brand, e, emptyChapter, pad, paragraphs } from './shared/parts';
import type { Theme } from './shared/parts';
import { ceremonyCss, closingLetter, memoryCard } from './shared/ceremonyParts';

const theme: Theme = {
  id:'time-capsule',title:'时光胶囊',full:'未来启封与星图时间轴',english:'TIME CAPSULE',category:'创意互动',accent:'#4db8b0',
  render: v => {
    const { story, photos } = v.album;
    const unset=v.album.writing&&!story.startDate&&!story.eventDate?' hidden':'';
    const points = photos.map((_,i) => [
      Number((8 + 84*(i+.5)/photos.length).toFixed(2)),
      Number((50 + 32*Math.sin(i*1.77+.65)).toFixed(2)),
    ]);
    return `<main class="ceremony capsule">
      <header class="ceremony-header">${brand}<span class="ceremony-kicker">PRIVATE ARCHIVE / 时光档案</span></header>
      <section class="capsule-chamber" data-capsule>
        <div class="capsule-door capsule-door-left" aria-hidden="true"></div><div class="capsule-door capsule-door-right" aria-hidden="true"></div>
        <div class="capsule-center"><div class="capsule-ring" aria-hidden="true"><span>✧</span></div>
          <span class="ceremony-kicker">${e(story.serialNo || 'CAPSULE–001')}</span><h1>${v.title}</h1><p>${v.subtitle}</p>
          <dl class="capsule-dates"${unset}><div><dt>封存</dt><dd>${dateLabel(story.startDate) || '—'}</dd></div><div><dt>启封</dt><dd>${dateLabel(story.eventDate) || '—'}</dd></div></dl>
          <div class="capsule-clock" data-capsule-clock${unset} data-target="${e(dateValue(story.eventDate))}" data-start="${e(dateValue(story.startDate))}">
            <span data-capsule-clock-label>启封计时</span><div>${['天','时','分','秒'].map(unit => '<span><b>00</b> '+unit+'</span>').join('')}</div></div>
          <button type="button" class="ceremony-action" data-capsule-open aria-expanded="false">启封时光胶囊</button>
          <div data-capsule-message hidden>${paragraphs(story.intro)}</div>
        </div>
      </section>
      <section class="memory-section capsule-archive" data-capsule-archive hidden>
        <div class="capsule-archive-header"><div><span class="ceremony-kicker">MEMORY COORDINATES</span><h2>胶囊档案</h2></div>
          <div class="ceremony-controls"><button type="button" data-capsule-view="timeline" aria-pressed="true">星轨时间轴</button>
          <button type="button" data-capsule-view="starmap" aria-pressed="false">记忆星图</button></div></div>
        <div class="capsule-map" data-capsule-map hidden>
          ${points.length ? '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+points.map(p => p.join(',')).join(' ')+'" fill="none" stroke="#87d9cf" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>' : emptyChapter}
          ${points.map(([x,y],i) => `<button type="button" data-capsule-star="${i}" style="--sx:${x}%;--sy:${y}%" aria-label="定位 ${e(photos[i].title || '回忆 '+pad(i+1))}" aria-pressed="false"><span>✦</span><small>${pad(i+1)}</small></button>`).join('')}
        </div>
        <div class="capsule-timeline" data-capsule-timeline>${photos.map((photo,i) => memoryCard(v,photo,i,'写给未来的密语')).join('') || emptyChapter}</div>
        ${closingLetter(v,'留给未来的信')}
      </section>
    </main>`;
  },
  css:ceremonyCss+`
  :root{--paper:#081b23;--ink:#ddfaf3;--card:#112f39;color-scheme:dark}
  .theme-time-capsule{background:radial-gradient(ellipse at 15% 0%,#244049,#0a1822 63%)}
  .capsule-chamber{position:relative;isolation:isolate;overflow:hidden;border:1px solid #72cfc34f;border-radius:18px;min-height:410px;display:grid;place-items:center;text-align:center;padding:clamp(15px,4vw,42px);background:radial-gradient(ellipse at 50% 40%,#154b52,#0b1b28 76%);box-shadow:0 18px 65px #0009,inset 0 0 25px #89e8d327}
  .capsule-door{position:absolute;inset-block:0;width:50%;pointer-events:none;z-index:-1;transition:transform .95s cubic-bezier(.16,.69,.26,1);background:repeating-linear-gradient(0deg,#77c5bf14 0 1px,transparent 1px 40px),linear-gradient(115deg,#233b47,#0e232e 65%,#365761);box-shadow:inset 0 0 20px #04141d}
  .capsule-door-left{left:0;border-right:1px solid #84ebd969}.capsule-door-right{right:0;border-left:1px solid #84ebd969}.capsule-chamber.is-open .capsule-door-left{transform:translateX(-102%)}.capsule-chamber.is-open .capsule-door-right{transform:translateX(102%)}
  .capsule-center{min-width:0;width:min(100%,670px);display:grid;justify-items:center;gap:.6rem}.capsule-ring{width:clamp(74px,14vw,122px);aspect-ratio:1;border:2px solid #b1fff0;border-radius:50%;display:grid;place-items:center;background:radial-gradient(#8af2dc42,transparent 66%);box-shadow:0 0 22px #81f5d48f,inset 0 0 16px #6fe0c9ae;animation:capsule-ring 3.5s ease-in-out infinite}
  .capsule-ring span{font:clamp(39px,6vw,59px)/1 Georgia;text-shadow:0 0 14px #afffea}.capsule-chamber.is-open .capsule-ring{animation:capsule-unseal .9s ease-out}
  @keyframes capsule-ring{50%{box-shadow:0 0 40px #9cf8d6b0,inset 0 0 23px #6fe0c9ae}}@keyframes capsule-unseal{from{box-shadow:0 0 0 0 #afffea}to{box-shadow:0 0 0 53px #afffea00}}
  .capsule-dates{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 28px;text-align:center;margin:.35rem 0;font:.85rem var(--mono)}
  .capsule-dates dt{color:#9bc9c6;margin-bottom:2px}.capsule-dates dd{margin:0}.capsule-clock{font:.76rem var(--mono);color:#a7d1d3}.capsule-clock>div{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin:.35em 0}
  .capsule-clock>div span{padding:5px;border:1px solid #8ffbe044;border-radius:3px;background:#0c1b2a}.capsule-clock b{color:#e1ffef;font-size:clamp(.89rem,3vw,1.25rem)}
  .capsule-archive-header{display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap;margin-bottom:18px}
  .capsule-timeline{display:grid;gap:14px;border-left:1px solid #94f5d6;margin:0 0 0 12px;padding-left:clamp(14px,3vw,32px);box-shadow:-8px 0 18px -16px #9df6dc}
  .capsule-timeline .memory-card{position:relative;display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1fr);min-width:0}.capsule-timeline .memory-card.is-highlighted{outline:2px solid #9dffdf;box-shadow:0 0 22px #81e9cb6e}
  .capsule-map{position:relative;margin-bottom:22px;height:clamp(190px,32vw,295px);overflow:hidden;border:1px solid #77c6c374;border-radius:10px;background:radial-gradient(ellipse at 60% 24%,#2f4667,transparent 70%),radial-gradient(circle,#b5fdeb65 1px,transparent 2px) 6px 4px/31px 27px,#08161f}
  .capsule-map svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.capsule-map button{position:absolute;left:var(--sx);top:var(--sy);translate:-50% -50%;min-width:29px;min-height:39px;display:grid;place-items:center;padding:0 4px;border:0;color:#e2fff4;background:#0d2939c9;border-radius:20px;text-shadow:0 0 10px #a6eddb}
  .capsule-map button[aria-pressed="true"]{background:#8edecb;color:#15293a}.capsule-map small{font:.61rem var(--mono)}.capsule-map .empty-chapter{padding:22px}
  @media(max-width:660px){.capsule-timeline .memory-card{grid-template-columns:minmax(0,1fr)}}
`,
};
export default theme;
