import type { Theme } from './shared/parts';
import { journey, journeyCss } from './shared/journey';

const signal=`<div class="radio-signal" aria-hidden="true">
  <svg viewBox="0 0 125 48" fill="none" stroke="currentColor" stroke-width="2.2">
    <path d="M0 24h10l4-8 5 16 4-8h8l5-16 6 32 5-17h9l6-21 7 44 6-23h9l4-10 5 22 5-11h8l5-6 4 12 4-6h9"/>
  </svg><span>RADIO · 夜行</span></div>`;
export default {
  id:'night-radio', title:'夜行电台', full:'拨动频标 · 城市夜行三幕', english:'NIGHT FM', category:'旅行纪实', accent:'#fc855e',
  render:v=>journey(v,{channel:'radio',scenes:['街口','霓虹','归途'],chapters:['ON AIR','NEON MIX','LAST CALL'],ornament:signal}),
  css:journeyCss+`
:root{--paper:#0d1822;--ink:#fdf1d7}
.theme-night-radio{background:radial-gradient(ellipse at 30% -20%,#304257,transparent 65svh),#0d1822}
.trip-radio{--signal:#ffa080;--water:#77e3cb;--glow:#ffc860;--edge:#4e636c}
.trip-radio .trip-head{position:relative;border-top:3px solid var(--signal);padding-top:16px}
.trip-radio .trip-headline{align-items:flex-start}
.trip-radio .trip-head h1{font-weight:600;letter-spacing:.025em}
.trip-radio .trip-subtitle,.trip-radio .trip-where,.trip-radio .trip-actions{color:#becfda}
.trip-radio .trip-route,.trip-radio summary{color:var(--water)}
.radio-signal{color:var(--signal);text-align:center;width:clamp(68px,14%,146px);flex:none}
.radio-signal svg{display:block;width:100%;margin-bottom:5px}
.radio-signal span{display:block;font:600 clamp(9px,1.1vw,13px)/1.3 var(--mono);letter-spacing:.08em;white-space:nowrap}
.trip-radio .trip-controls{margin-top:8px}
.trip-radio .trip-stations{padding:6px 6px 0;background:#192934;border:1px solid var(--edge);border-bottom:none;border-radius:9px 9px 0 0}
.trip-radio .trip-stations button{border-color:#485963;color:#e6e5db;background:#1b2d3a}
.trip-radio .trip-stations button[aria-pressed=true]{border-color:var(--signal);color:#222127;background:var(--signal);box-shadow:0 2px 9px #ff602344}
.trip-radio[data-scene="1"]{--signal:#7de8d8}
.trip-radio[data-scene="2"]{--signal:#ffd372}
.trip-radio .trip-tuner{gap:12px;border:1px solid var(--edge);border-top:0;padding:3px 16px 4px;background:#192934;border-radius:0 0 9px 9px;color:var(--signal);font:600 12px/1 var(--mono)}
.trip-tuner input{appearance:none;border-radius:2px;height:40px;min-width:0;flex:1;cursor:ew-resize;margin:0;background:transparent}
.trip-tuner input::-webkit-slider-runnable-track{height:13px;background:repeating-linear-gradient(90deg,#9eb0b7 0 1px,transparent 1px 7px) left bottom / 100% 52% no-repeat,repeating-linear-gradient(90deg,#d8e6e9 0 1px,transparent 1px 35px);border-bottom:1px solid #a1afbc}
.trip-tuner input::-moz-range-track{height:12px;background:repeating-linear-gradient(90deg,#9eb0b7 0 1px,transparent 1px 7px);border-bottom:1px solid #a1afbc}
.trip-tuner input::-webkit-slider-thumb{appearance:none;width:13px;height:24px;background:var(--signal);margin-top:-6px;border-radius:2px;box-shadow:0 0 9px var(--signal);border:2px solid #30434a}
.trip-tuner input::-moz-range-thumb{width:12px;height:22px;background:var(--signal);border-radius:2px;border:2px solid #30434a}
.trip-radio .trip-actions button{color:var(--signal)}
.trip-radio .trip-scene-head{justify-content:flex-start;gap:12px;margin-top:7px}
.trip-radio .trip-scene-head::before{content:'';width:9px;height:9px;background:currentColor;border-radius:50%;box-shadow:0 0 10px currentColor}
.trip-radio .trip-scene-head::after{height:15px;content:'';flex:1;background:repeating-linear-gradient(90deg,currentColor 0 2px,transparent 2px 5px);clip-path:polygon(0 37%,10% 5%,20% 42%,30% 12%,40% 43%,55% 20%,63% 39%,80% 6%,95% 40%,100% 40%,100% 65%,95% 65%,80% 100%,63% 60%,55% 80%,40% 55%,30% 90%,20% 60%,10% 94%,0 62%);opacity:.8}
.trip-radio .trip-scene{--tint:#ff9c78;color:var(--tint)}
.trip-radio .act-1{--tint:#80e3d8}
.trip-radio .act-2{--tint:#ffda7d}
.trip-radio .trip-line span{border:1px solid currentColor;padding:2px 5px;color:var(--tint);border-radius:3px}
.trip-radio figcaption{color:var(--ink)}
.trip-radio .prose{color:#d7e3ea}
.trip-radio .trip-turn{border-color:var(--edge)}
.trip-radio .trip-turn button,.trip-radio .trip-signature{color:var(--signal)}
.trip-radio .act-0 .trip-shots{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}
.trip-radio .act-0 .trip-figure{background:#152635;border:1px solid var(--edge);border-radius:7px;overflow:hidden}
.trip-radio .act-0 .trip-figure .view-photo{aspect-ratio:1.38}
.trip-radio .act-0 .trip-lead .view-photo{aspect-ratio:1.65}
.trip-radio .act-0 .trip-figure figcaption{padding:16px;background:linear-gradient(90deg,#24303b ,#152635);border-top:2px solid var(--tint)}
.trip-radio .act-0 .trip-shots .trip-lead:only-child{grid-column:1/-1}
.trip-radio .act-1 .trip-shots{grid-template-columns:minmax(0,.84fr) minmax(0,1.1fr);gap:clamp(10px,2.6vw,28px);align-items:start;padding:7px 3px}
.trip-radio .act-1 .view-photo{border-radius:3px;aspect-ratio:1.17;outline:1px solid var(--tint);outline-offset:3px;box-shadow:0 0 16px #65f8e63d}
.trip-radio .act-1 .is-portrait .view-photo{aspect-ratio:.82}
.trip-radio .act-1 .trip-figure:nth-child(even){margin-top:clamp(24px,4vw,55px);--tint:#ff99b0}
.trip-radio .act-1 .trip-line{align-items:center}
.trip-radio .act-1 .trip-line h3{color:var(--tint);text-shadow:0 0 11px #74dadc36}
.trip-radio .act-1 figcaption{padding-top:20px}
.trip-radio .act-1.trip-solo .trip-shots{grid-template-columns:minmax(0,1fr)}
.trip-radio .act-2 .trip-shots{gap:14px;position:relative;background:linear-gradient(180deg,#38444c,#192126 54%,#202934);border-top:2px solid #6f7a80;border-bottom:2px solid #465863;border-radius:8px;padding:clamp(14px,2vw,22px) 14px 8px}
.trip-radio .act-2 .view-photo{border-radius:24px;aspect-ratio:1.86;border:6px solid #0d151a;box-shadow:0 0 0 1px #7f8d97,inset 0 0 3px #000}
.trip-radio .act-2 figcaption{margin-top:16px;padding-top:12px;border-top:6px solid var(--tint)}
.trip-radio .act-2.trip-solo .trip-lead{grid-column:1/-1}
@media(max-width:640px){
  .trip-radio .trip-head{padding-top:12px}
  .trip-radio .trip-subtitle{font-size:12px;margin-top:5px}
  .trip-radio .trip-head details{margin-top:2px}
  .trip-radio summary{line-height:28px}
  .trip-radio .trip-controls{margin-top:4px}
  .trip-radio .trip-stations{padding:5px 5px 0}
  .trip-radio .trip-tuner{padding:0 12px}
  .trip-radio .trip-scene-head{margin-top:0}
  .trip-radio .act-0 .trip-shots{grid-template-columns:minmax(0,1fr)}
  .trip-radio .act-0 .trip-lead .view-photo{aspect-ratio:1.62}
  .trip-radio .act-0 .trip-figure figcaption{padding:12px}
  .trip-radio .act-1 .trip-shots{grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}
  .trip-radio .act-1 .view-photo,.trip-radio .act-1 .is-portrait .view-photo{aspect-ratio:.88}
  .trip-radio .act-1 .trip-line{gap:6px}
  .trip-radio .act-1 .trip-figure:nth-child(even){margin-top:13px}
  .trip-radio .act-1 figcaption{padding-top:13px}
  .trip-radio .act-1 .trip-line h3{font-size:16px}
  .trip-radio .act-1 figcaption .prose,.trip-radio .act-2 figcaption .prose{font-size:13px;line-height:1.65}
  .trip-radio .act-2 .trip-shots{grid-template-columns:1fr;gap:10px;padding:11px}
  .trip-radio .act-2 .trip-figure{display:contents}
  .trip-radio .act-2 .view-photo{aspect-ratio:2.26;border-radius:19px;border-width:4px}
  .trip-radio .act-2 .trip-figure:nth-child(1) .view-photo{grid-row:1}
  .trip-radio .act-2 .trip-figure:nth-child(2) .view-photo{grid-row:2}
  .trip-radio .act-2 figcaption{margin-top:0}
}
@media(prefers-reduced-motion:no-preference){
 .trip-radio:not([data-expanded="true"]) .act-0 .view-photo img{animation:radio-arrive .68s ease-out}
 .trip-radio:not([data-expanded="true"]) .act-1 .view-photo{animation:radio-light .38s ease-out both}
 .trip-radio:not([data-expanded="true"]) .act-1 .trip-figure:nth-child(even) .view-photo{animation-delay:.11s}
 .trip-radio:not([data-expanded="true"]) .act-2 .view-photo img{animation:radio-track .65s cubic-bezier(.18,.68,.3,1)}
 .trip-radio .radio-signal path{stroke-dasharray:260;animation:radio-trace 1.1s ease-out both}
 .trip-radio .trip-head,.trip-radio .radio-signal,.trip-radio .trip-stations button{transition:color .25s,border-color .25s,background-color .25s}
}
@keyframes radio-arrive{from{transform:scale(1.08);opacity:.4}}
@keyframes radio-light{from{clip-path:inset(0 0 85% 0);opacity:.32}to{clip-path:inset(0);opacity:1}}
@keyframes radio-track{from{transform:scale(1.15) translateX(6%);opacity:.35}}
@keyframes radio-trace{from{stroke-dashoffset:260}to{stroke-dashoffset:0}}
`,
} satisfies Theme;
