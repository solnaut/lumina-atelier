import type { Theme } from './shared/parts';
import { journey, journeyCss } from './shared/journey';

const trail=`<div class="mist-mark" aria-hidden="true">
  <svg viewBox="0 0 100 78" fill="none" stroke="currentColor" stroke-width="2">
    <path d="M6 56 30 19l20 37H6Zm36-10L60 11l32 45H50M18 38l12-5 10 4M5 61h89"/>
    <circle cx="78" cy="18" r="7"/><path d="M20 68h60" stroke-dasharray="2 3"/>
  </svg><span>FIELD NOTES</span></div>`;
export default {
  id:'mist-notebook', title:'山雾观测簿', full:'山径远望 · 近观标本 · 暮色折页', english:'FIELD NOTES', category:'旅行纪实', accent:'#9a431c',
  render:v=>journey(v,{channel:'notebook',scenes:['望山','入微','小憩'],chapters:['WIDE VIEW','DETAIL','AFTERGLOW'],ornament:trail}),
  css:journeyCss+`
:root{--paper:#f0edda;--ink:#1c3934}
.theme-mist-notebook{background:linear-gradient(#5370640c 1px,transparent 1px),linear-gradient(90deg,#5370640c 1px,transparent 1px),#efecda;background-size:20px 20px}
.trip-notebook{--pine:#24483f;--clay:#963e1e;--line:#a1a68f;--page:#fffef4}
.trip-notebook .trip-head{border-top:1px solid var(--pine);padding-top:16px;position:relative}
.trip-notebook .trip-head::before{content:'';width:110px;height:4px;background:var(--pine);position:absolute;top:0;left:0}
.trip-notebook .trip-head h1{font-weight:600;letter-spacing:.1em}
.trip-notebook .trip-subtitle,.trip-notebook .trip-where{color:#4c6257}
.trip-notebook .trip-route,.trip-notebook summary{color:var(--clay)}
.mist-mark{color:var(--clay);width:clamp(58px,11vw,94px);flex:none;text-align:center;rotate:5deg;border:2px double currentColor;padding:3px 5px}
.mist-mark svg{width:100%;display:block}
.mist-mark span{display:block;font:600 clamp(7px,1vw,11px)/1.15 var(--mono);white-space:nowrap}
.trip-notebook .trip-stations{border-bottom:2px solid var(--pine);gap:7px}
.trip-notebook .trip-stations button{background:#e4e2cd;border-radius:7px 7px 0 0;border:1px solid var(--line);border-bottom:0}
.trip-notebook .trip-stations button[aria-pressed=true]{color:var(--page);background:var(--pine);border-color:var(--pine)}
.trip-notebook .trip-actions button,.trip-notebook .trip-scene-head span,.trip-notebook .trip-line span{color:var(--clay)}
.trip-notebook .trip-scene-head h2{font-weight:600;letter-spacing:.07em}
.trip-notebook .trip-scene-head::before{content:'';width:15px;height:15px;flex:none;background:var(--clay);clip-path:polygon(50% 0,100% 100%,0 100%)}
.trip-notebook .act-1 .trip-scene-head::before{clip-path:circle(50%)}
.trip-notebook .act-2 .trip-scene-head::before{clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)}
.trip-notebook .trip-line span{flex:none;font-weight:600;border-bottom:1px solid currentColor}
.trip-notebook .trip-line h3{font-weight:600}
.trip-notebook .trip-turn{border-color:var(--line)}
.trip-notebook .trip-turn button{background:var(--page);border-color:var(--pine)}
.trip-notebook .trip-signature{color:var(--clay)}
.trip-notebook .act-0 .trip-shots{grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);align-items:start}
.trip-notebook .act-0 .trip-figure{background:var(--page);padding:9px;border:1px solid #9c9e853d;box-shadow:2px 4px 5px #574f3020;position:relative}
.trip-notebook .act-0 .trip-lead{rotate:-.5deg}
.trip-notebook .act-0 .trip-figure::before{content:'';position:absolute;top:-8px;right:12%;width:20%;height:23px;z-index:1;rotate:3deg;background:#dbc48cbb;pointer-events:none}
.trip-notebook .act-0 .trip-lead .view-photo{aspect-ratio:1.65}
.trip-notebook .act-0 .trip-figure:not(.trip-lead) .view-photo{aspect-ratio:1.13}
.trip-notebook .act-0.trip-solo .trip-lead{grid-column:1/-1}
.trip-notebook .act-0 figcaption{padding:13px 7px 6px}
.trip-notebook .act-1 .trip-scene-head button{border-color:#b67e57;font-size:13px;color:var(--clay);border-radius:20px}
.trip-notebook .act-1.inspecting .trip-scene-head button{background:var(--clay);border-color:var(--clay);color:white}
.trip-notebook .act-1 .trip-shots{padding:clamp(14px,2.6vw,30px);background:radial-gradient(#49594c25 .9px,transparent 1px) 0 0 / 6px 6px,#fbf9ec;border-block:1px solid var(--line);gap:clamp(14px,4vw,50px)}
.trip-notebook .act-1 .view-photo{aspect-ratio:1;width:min(96%,340px);margin:5px auto 16px;border-radius:50%;border:5px solid #efeedc;box-shadow:0 0 0 1px #4b6154,0 0 0 5px #f5f2df,0 0 0 6px #acb3a0}
.trip-notebook .act-1 .view-photo::after{content:'';position:absolute;inset:0;background:linear-gradient(#fffefa,#fffefa) center 0 / 1px 9% no-repeat,linear-gradient(#fffefa,#fffefa) center bottom / 1px 9% no-repeat,linear-gradient(#fffefa,#fffefa) left center / 9% 1px no-repeat,linear-gradient(#fffefa,#fffefa) right center / 9% 1px no-repeat;pointer-events:none}
.trip-notebook .act-1 .view-glyph{bottom:12%;right:12%}
.trip-notebook .act-1 .trip-figure{min-width:0}
.trip-notebook .act-1.inspecting .view-photo img{transform:scale(1.65)}
.trip-notebook .act-1 .trip-figure:nth-child(even){margin-top:clamp(14px,3vw,42px)}
.trip-notebook .act-1.trip-solo .trip-lead{grid-column:1/-1}
.trip-notebook .act-1 figcaption{border-top:1px solid #a7ae9e;padding:12px 0 0}
.trip-notebook .act-2 .trip-shots{gap:0;isolation:isolate;position:relative;box-shadow:0 8px 12px #55432a19;perspective:1200px}
.trip-notebook .act-2 .trip-figure{padding:clamp(12px,2.5vw,32px);background:linear-gradient(90deg,transparent 89%,#76501920),#fff8e4;border-block:1px solid #ad99764a;border-right:1px solid #a48e6a4d}
.trip-notebook .act-2 .trip-figure:nth-child(even){background:linear-gradient(90deg,#7650191c,transparent 12%),#fff9ed;border-right:none}
.trip-notebook .act-2 .view-photo{aspect-ratio:1.35;border-radius:45% 45% 2px 2px}
.trip-notebook .act-2 .view-photo img{object-position:50% 47%}
.trip-notebook .act-2 .trip-figure:nth-child(even) .view-photo{border-radius:2px 2px 45% 45%}
.trip-notebook .act-2 .trip-figure:nth-child(even) .view-glyph{top:10px;bottom:auto}
.trip-notebook .act-2.trip-solo .trip-lead{grid-column:1/-1}
.trip-notebook .act-2 figcaption{padding-bottom:0}
@media(max-width:640px){
  .trip-notebook .trip-head{padding-top:12px}
  .trip-notebook .trip-controls{margin-top:4px}
  .trip-notebook .trip-subtitle{font-size:12px}
  .trip-notebook summary{line-height:29px}
  .trip-notebook .act-0 .trip-shots{grid-template-columns:minmax(0,1fr);gap:18px;padding-top:6px}
  .trip-notebook .act-0 .trip-lead .view-photo{aspect-ratio:1.56}
  .trip-notebook .act-1 .trip-shots,.trip-notebook .act-2 .trip-shots{grid-template-columns:repeat(2,minmax(0,1fr))}
  .trip-notebook .act-1 .trip-shots{padding:14px 11px;gap:15px}
  .trip-notebook .act-1 .view-photo{border-width:3px}
  .trip-notebook .act-1 .view-glyph{width:26px;height:26px}
  .trip-notebook .act-1 .trip-line,.trip-notebook .act-2 .trip-line{gap:6px}
  .trip-notebook .act-1 .trip-line h3,.trip-notebook .act-2 .trip-line h3{font-size:16px}
  .trip-notebook .act-1 .trip-line span,.trip-notebook .act-2 .trip-line span{font-size:10px}
  .trip-notebook .act-1 figcaption .prose,.trip-notebook .act-2 figcaption .prose{font-size:13px;line-height:1.72}
  .trip-notebook .act-2 .view-photo{aspect-ratio:.76}
  .trip-notebook .act-2 .trip-figure{padding:10px}
}
@media(max-width:340px){.trip-notebook .act-1 .trip-line span,.trip-notebook .act-2 .trip-line span{display:none}}
@media(prefers-reduced-motion:no-preference){
 .trip-notebook:not([data-expanded="true"]) .act-0 .view-photo img{animation:mist-open .8s ease-out}
 .trip-notebook:not([data-expanded="true"]) .act-1 .view-photo{animation:mist-focus .6s ease-out}
 .trip-notebook .act-1 .view-photo img{transition:transform .65s ease}
 .trip-notebook:not([data-expanded="true"]) .act-2 .trip-figure:nth-child(even){transform-origin:left;animation:mist-fold .65s ease-out}
}
@keyframes mist-open{from{transform:scale(1.08);opacity:.45}}
@keyframes mist-focus{from{clip-path:circle(10%);opacity:.5}to{clip-path:circle(80%);opacity:1}}
@keyframes mist-fold{from{transform:rotateY(-28deg);opacity:.35}to{transform:rotateY(0);opacity:1}}
`,
} satisfies Theme;
