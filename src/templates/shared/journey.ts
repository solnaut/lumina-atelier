import { detail, emptyChapter, e, pad, paragraphs, photoTitle, textIf } from './parts';
import type { View } from './parts';
import { travelAct, travelGroups } from '../../utils/filmJourneys';

type TravelEdition = {
  channel:'radio'|'notebook';
  scenes:readonly [string,string,string];
  chapters:readonly [string,string,string];
  ornament:string;
};

// The order is the author's. Don't infer weather, places or times from the photos.
export function journey(view:View,edition:TravelEdition){
  const {story,photos}=view.album;
  const n=photos.length, radio=edition.channel==='radio';
  const acts=travelGroups(n).map(shots=>({shots,i:travelAct(shots[0],n)}));
  const route=[story.from,story.to].filter(Boolean).map(e).join(' → ');
  const panel=({shots,i}:typeof acts[number])=>`<section class="trip-scene act-${i}${shots.length===1?' trip-solo':''}" data-trip-scene="${i}" aria-labelledby="trip-name-${i}">
    <div class="trip-scene-head"><h2 id="trip-name-${i}">${edition.scenes[i]}</h2><span>${edition.chapters[i]}</span>
    ${!radio&&i===1?'<button type="button" data-trip-inspect aria-pressed="false">近观细节</button>':''}</div>
    <div class="trip-shots">${shots.map((idx,order)=>{
      const p=photos[idx];
      return `<figure class="trip-figure${order===0?' trip-lead':''}${p.height>p.width?' is-portrait':''}">
        ${view.viewPhoto(idx)}
        <figcaption><div class="trip-line"><span>${pad(idx+1)}</span><h3>${photoTitle(p,idx)}</h3></div>
          ${textIf(detail(p),'trip-where')}${paragraphs(p.caption)}
        </figcaption>
      </figure>`;
    }).join('')}</div>
  </section>`;
  const navigator=acts.length>1?`<nav class="trip-controls" aria-label="切换场景">
    <div class="trip-stations">${acts.map(({i},j)=>`<button type="button" data-trip-go="${i}" aria-pressed="${j===0}"><small>${pad(j+1)}</small>${edition.scenes[i]}</button>`).join('')}</div>
    ${radio?`<label class="trip-tuner"><span>调频</span><input type="range" min="0" step="1" max="${acts.length-1}" value="0" data-trip-dial aria-label="电台调频" aria-valuetext="${edition.scenes[0]}"><span>FM</span></label>`:''}
    <div class="trip-actions"><span role="status" aria-live="polite" data-trip-position>第一幕</span>
      <button type="button" data-trip-all aria-pressed="false">展开全册</button>
    </div>
  </nav>`:'';
  return `<main class="trip trip-${edition.channel}" data-trip="${edition.channel}">
    <header class="trip-head">
      <div class="trip-headline"><div>${textIf(route,'trip-route')}<h1>${view.title}</h1>${textIf(view.subtitle,'trip-subtitle')}</div>${edition.ornament}</div>
      ${story.intro?`<details><summary>读序言</summary>${paragraphs(story.intro)}</details>`:''}
    </header>
    ${navigator}
    <div class="trip-stage">${acts.map(panel).join('')||emptyChapter}</div>
    ${acts.length>1?`<div class="trip-turn"><button type="button" data-trip-step="-1">← 上一幕</button><button type="button" data-trip-step="1">下一幕 →</button></div>`:''}
    <footer>${paragraphs(story.ending)}${textIf(view.mark,'trip-signature')}</footer>
  </main>`;
}

export const journeyCss=`
.trip{max-width:1210px;padding:clamp(12px,3vw,36px) clamp(12px,4vw,50px) 90px;margin:auto;min-height:100svh;overflow-wrap:anywhere}
.trip-headline,.trip-scene-head,.trip-turn,.trip-actions,.trip-line,.trip-tuner{display:flex;align-items:center;justify-content:space-between;gap:10px}
.trip-headline>div,.trip h3,.trip-figure{min-width:0}
.trip-head h1{font-size:clamp(26px,4.2vw,54px);text-wrap:balance;letter-spacing:.03em}
.trip-route,.trip-subtitle{font:clamp(13px,1.7vw,17px)/1.5 var(--sans)}
.trip-route{margin-bottom:6px}
.trip-subtitle{margin-top:8px}
.trip summary{cursor:pointer;font:13px/34px var(--sans);width:fit-content}
.trip details .prose{max-width:58em;margin-bottom:8px}
.trip-controls{scroll-margin-top:8px;position:relative;margin:12px 0 0}
.trip-stations{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;gap:5px}
.trip-controls button,.trip-turn button,.trip-scene-head button{min-height:42px;font:600 14px/1.3 var(--sans);background:transparent;border:1px solid currentColor;padding:6px 10px;border-radius:4px}
.trip-stations button{min-width:0;display:flex;align-items:center;justify-content:center;gap:8px}
.trip-stations small,.trip-line span{font:600 12px var(--mono)}
.trip-actions{font:12px/1.2 var(--sans);padding:2px 0}
.trip-actions button{border:0;font-size:13px;text-decoration:underline;text-underline-offset:4px;padding:0 4px;min-height:36px}
.trip-scene{margin-bottom:18px}
.trip-scene-head{margin:0 0 14px;justify-content:flex-start}
.trip-scene-head h2{font-size:clamp(20px,3.3vw,34px)}
.trip-scene-head span{font:11px var(--mono);letter-spacing:.12em;line-height:1.4}
.trip-scene-head button{margin-left:auto;flex:none}
.trip-line{justify-content:flex-start;align-items:baseline}
.trip-line h3{font-size:clamp(18px,2.4vw,26px)}
.trip figcaption .prose,.trip footer,.trip-head .prose{font-size:clamp(14px,1.55vw,18px);line-height:1.75}
.trip-where{font:12px/1.6 var(--sans);margin-top:6px}
.trip figcaption .prose{margin-top:6px}
.trip-shots{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(10px,2vw,24px)}
.trip .view-photo{aspect-ratio:1.46;touch-action:pan-y pinch-zoom}
.trip .view-photo img{object-position:center}
.trip figcaption{padding:14px 0}
.trip-turn{border-top:1px solid;padding:14px 0}
.trip-turn button{padding-inline:16px}
.trip footer{text-align:right;padding:20px 0}
.trip-signature{margin-top:12px;font:1.2rem var(--hand)}
.trip button:focus-visible,.trip summary:focus-visible,.trip input:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
@media(max-width:640px){.trip-shots{grid-template-columns:minmax(0,1fr)}.trip-stations button{font-size:13px;padding:6px 2px;gap:4px}.trip-stations small{font-size:10px}.trip-scene-head{margin-bottom:10px}.trip-scene-head span{font-size:10px;letter-spacing:.03em}.trip-scene-head button{min-height:36px;font-size:12px}.trip h1{font-size:clamp(22px,7.3vw,36px)}}
@media(max-width:350px){.trip-stations small,.trip-scene-head:has(button) span{display:none}}
@media(max-height:520px){.trip{padding-top:8px}.trip h1{font-size:24px}.trip-controls{margin-top:5px}.trip-subtitle{margin-top:4px}.trip-head details{font-size:12px}.trip-head summary{line-height:26px}.trip-actions button{min-height:32px}.trip-scene-head{margin-bottom:8px}.trip-scene-head h2{font-size:20px}}
@media print{.trip .trip-controls,.trip .trip-turn,.trip .trip-scene-head button{display:none}.trip .trip-scene[hidden]{display:block!important}.trip-figure{break-inside:avoid}}
`;
