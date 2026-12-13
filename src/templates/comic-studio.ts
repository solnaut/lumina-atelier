import { brand, detail, emptyChapter, icon, pad, paragraphs, photoTitle, textIf } from './shared/parts';
import type { Theme } from './shared/parts';

export default {
  id:'comic-studio', title:'漫格放映社', full:'照片成格 · 配文化对白', english:'FRAME!', category:'创意互动', accent:'#ffc435',
  render: v => {
    const { story,photos } = v.album;
    const ratio = (i:number) => photos[i].width/photos[i].height;
    const panel = (i:number) => {
      const photo = photos[i], shape = ratio(i);
      const weight = Math.min(1.9,Math.max(.65,shape));
      const format = shape>1.55?'wide':shape<.86?'tall':'standard';
      return `<article data-comic-panel data-shape="${format}" style="--weight:${weight.toFixed(2)}">
        <div class="comic-shot">${v.viewPhoto(i)}<span aria-hidden="true">${pad(i+1)}</span></div>
        <div class="comic-copy"><h2>${photoTitle(photo,i)}</h2><small>${detail(photo)}</small>
          ${paragraphs(photo.caption,'prose comic-bubble')}</div></article>`;
    };
    // Keep original reading order. A panorama gets a whole strip; otherwise
    // adjacent frames divide a row in proportion to their aspect ratios.
    const rows = [];
    for (let i=0; i<photos.length;) {
      const paired = i+1<photos.length && ratio(i)<1.75 && ratio(i+1)<1.75;
      rows.push(`<div class="comic-row">${panel(i)}${paired?panel(i+1):''}</div>`);
      i+=paired?2:1;
    }
    return `<main class="comic" data-comic>
      <header class="comic-mast">${brand}<span>漫格放映社　/　${pad(photos.length)} 格</span></header>
      <div class="comic-name"><div><h1>${v.title}</h1>${textIf(v.subtitle,'comic-sub')}</div>
        <div class="comic-burst" aria-hidden="true"><i>FRAME!</i></div></div>
      ${paragraphs(story.intro,'prose comic-intro')}
      ${photos.length>1?`<nav class="comic-nav" aria-label="分镜阅读">
        <button type="button" data-comic-prev aria-label="返回上一格" disabled>${icon('left')}</button>
        <span data-comic-count aria-live="polite" aria-atomic="true">1 / ${photos.length}</span>
        <button type="button" data-comic-next>下一格 ${icon('right')}</button>
        <button type="button" data-comic-all>整篇展开</button>
      </nav>`:''}
      <div class="comic-pages">${rows.join('') || emptyChapter}</div>
      <footer data-comic-end>${paragraphs(story.ending)}${textIf(v.mark,'comic-byline')}
        <small>${photos.length?'完　/　FIN':'序　/　PROLOGUE'}</small></footer>
    </main>`;
  },
  css:`
:root{--paper:#fff6dd;--ink:#20222c}
.theme-comic-studio{background:radial-gradient(#48271626 .8px,transparent .85px) 0 0/5px 5px,var(--paper)}
.comic{max-width:1180px;margin:auto;min-height:100svh;padding:0 clamp(13px,4vw,56px) 6rem;overflow-wrap:anywhere}
.comic-mast{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:51px;font:700 12px var(--mono);border-bottom:3px solid}
.comic-name{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;margin:clamp(18px,3vw,32px) 0 18px}
.comic-name h1{font-size:clamp(2.15rem,6vw,5.7rem);font-weight:900;letter-spacing:.025em;line-height:1.16;text-shadow:2px 2px #fff8e5,4px 4px var(--accent);text-wrap:balance;font-style:italic}
.comic-sub{display:inline-block;margin-top:15px;padding:4px 10px;max-width:100%;color:#fff9e9;background:#22232d;font:600 clamp(.86rem,1.5vw,1.2rem)/1.45 var(--sans)}
.comic-burst{width:clamp(72px,14vw,158px);aspect-ratio:1.25;display:grid;place-items:center;rotate:9deg;background:#20222c;clip-path:polygon(0 55%,16% 43%,2% 11%,35% 22%,45% 0,56% 21%,90% 4%,80% 35%,100% 43%,83% 59%,100% 85%,68% 78%,56% 100%,43% 79%,12% 95%,22% 68%)}
.comic-burst i{font:italic 1000 clamp(12px,2.1vw,26px)/1 var(--sans);color:#ffed96;text-shadow:2px 2px #b33319;letter-spacing:-.05em}
.comic-intro{max-width:800px;margin-bottom:16px;font:clamp(1rem,1.7vw,1.24rem)/1.65 var(--voice)}
.comic-nav{position:sticky;top:0;z-index:8;display:flex;align-items:center;gap:8px;flex-wrap:wrap;border:2px solid #20222c;background:#fff6dd;padding:7px;box-shadow:3px 3px #20222c;font:700 .9rem var(--sans);margin-bottom:20px}
.comic-nav button{display:inline-flex;justify-content:center;align-items:center;gap:3px;min-height:42px;border:2px solid #20222c;background:#fffef9;padding:4px 12px;font:inherit}
.comic-nav [data-comic-prev]{min-width:42px;padding:4px}
.comic-nav [data-comic-count]{font:700 .88rem var(--mono);text-align:center;min-width:46px}
.comic-nav [data-comic-next]{background:#ffcf48}
.comic-nav [data-comic-all]{margin-left:auto;background:#20222c;color:#fff5dd}
.comic button:focus-visible{outline:3px solid #175aab;outline-offset:2px}
.comic-pages{display:grid;gap:clamp(15px,2.2vw,28px)}
.comic-row{display:flex;align-items:flex-start;gap:clamp(13px,2vw,26px);min-width:0}
.comic-row article{min-width:0;flex:var(--weight) 1 0;position:relative;scroll-margin-block:88px 24px;border:3px solid #20222c;box-shadow:5px 5px #20222c;background:#fffdf7}
.comic-shot{position:relative;overflow:hidden;border-bottom:3px solid #20222c;background:#20222c}
.comic-shot button{height:clamp(200px,38vw,440px);border:0;outline-offset:-5px}
.comic-shot .album-photo{object-position:center 44%}
.comic-shot span{position:absolute;top:0;left:0;padding:6px 12px;border:solid #20222c;border-width:0 2px 2px 0;background:#ffcd48;pointer-events:none;font:900 italic 18px/1 var(--mono)}
.comic-row article[data-shape="wide"] .view-photo{height:auto;aspect-ratio:var(--weight)}
.comic-row article[data-shape="tall"] .view-photo{height:clamp(270px,43vw,535px)}
.comic-row article[data-shape="tall"]:only-child{max-width:590px;margin-inline:auto}
.comic-copy{padding:clamp(12px,2vw,22px)}
.comic-copy h2{font-size:clamp(1.13rem,2.5vw,1.8rem);font-weight:800}
.comic-copy small{font:12px/1.4 var(--mono);color:#635d54}
.comic-bubble{position:relative;margin-top:18px;padding:12px 18px;background:#fff;border:2px solid #20222c;border-radius:19px;box-shadow:2px 3px #ffcc4b;font:clamp(.98rem,1.8vw,1.24rem)/1.65 var(--hand)}
.comic-bubble::before{content:"";position:absolute;top:-8px;left:30px;width:13px;height:13px;border:solid #20222c;border-width:2px 0 0 2px;background:#fff;rotate:45deg}
.comic-row:nth-child(even) .comic-bubble::before{left:auto;right:30px}
.comic footer{margin:34px auto 0;text-align:right;border-top:3px solid #20222c;padding:20px 4px}
.comic-byline{margin-top:10px;font:1.13rem var(--hand)}
.comic footer small{display:inline-block;margin-top:12px;background:#20222c;color:#fff6dd;padding:5px 10px;font:700 12px var(--mono)}
@media(max-width:600px){.comic-name h1{font-size:clamp(1.55rem,7.1vw,2.15rem)}.comic-row{display:grid;grid-template-columns:minmax(0,1fr);gap:15px}.comic-row article{width:100%}.comic-shot button,.comic-row article[data-shape="tall"] .view-photo{height:auto;aspect-ratio:var(--weight)}.comic-mast{font-size:10px}.comic-nav{gap:4px;font-size:.79rem;padding:5px}.comic-nav button{padding-inline:7px}.comic-nav [data-comic-count]{min-width:42px;font-size:.77rem}}
@media(max-height:560px){.comic-mast{min-height:33px}.comic-name{margin-block:8px}.comic-name h1{font-size:1.6rem}.comic-burst{width:64px}.comic-sub{margin-top:7px;padding:3px 7px}.comic-nav{margin-bottom:10px}.comic [data-story-note] summary{cursor:pointer;font:600 13px/34px var(--sans)}}
@media(max-height:420px){.comic-nav{position:relative}.comic-shot button,.comic-row article[data-shape] .view-photo{height:69svh;aspect-ratio:auto}.comic-shot .album-photo{object-fit:contain}}
`,
} satisfies Theme;
