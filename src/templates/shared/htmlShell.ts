import { packSound } from '../../utils/musicPlayback';
import { effects, filters, hexColor, passwordOK, safeImage } from '../../model';
import type { Album, Effect, ThemeId } from '../../model';
import type { ClipGrants } from '../../utils/moments';
import { checkedClip, clipBytes, grantsMatch } from '../../utils/moments';
import momentRuntime from './moments.js?raw';
import { themeMap } from '..';
import { quietCss } from './quiet';
import { brand, e, icon, makeView, safeJSON } from './parts';
import { baseCss, fonts } from './baseCss';
import sound from './sound.js?raw';
import interactions from './interactions.js?raw';
import stages from './stages.js?raw';
import fxRuntime from './fx.js?raw';
import ceremonies from './ceremonies.js?raw';
import runtime from './runtime.js?raw';

export type HTMLOptions = { includeAudio?: boolean; includeLock?: boolean; clipGrants?: ClipGrants };

const momentStyle = `
.moments-launch{position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(15px,env(safe-area-inset-bottom));z-index:21;display:flex;align-items:center;gap:7px;min-height:44px;padding:0 14px;background:#211d1bee;color:#fff1df;border:1px solid #fff5;border-radius:25px;font-size:13px}
.viewer .moment-bar{display:flex;align-items:center;justify-content:space-between;gap:7px;flex-wrap:wrap;padding:.55rem .8rem;font-size:12px;background:#27221f}
.viewer .moment-bar button{width:auto;height:auto;min-height:36px;padding:5px 10px;border-color:#fff5;border-radius:20px}
.viewer .moment-bar [data-moment-play]{background:#e6c89e;color:#211d1b}
.viewer-frame video{display:block;width:100%;height:min(60dvh,650px);object-fit:contain;touch-action:auto}
`;
const viewer = `<dialog class="viewer" data-viewer aria-label="照片灯箱"><div class="viewer-header"><span>LUMINA / PHOTO VIEWER</span><span data-view-index aria-live="polite"></span><button type="button" data-view-close aria-label="关闭灯箱">${icon('close')}</button></div>
<div class="viewer-frame"><img alt="放大照片"><button type="button" class="viewer-prev" data-view-step="-1" aria-label="上一张照片">${icon('left')}</button><button type="button" class="viewer-next" data-view-step="1" aria-label="下一张照片">${icon('right')}</button></div>
<div class="viewer-copy"><h2 data-view-title></h2><p data-view-detail></p><p data-view-caption></p><dl class="camera" data-view-camera></dl></div></dialog>`;
const audioButton = `<button type="button" class="audio-toggle" data-audio-toggle aria-label="播放背景音乐" aria-pressed="false">${icon('music')}</button>`;
const audioStatus = '<output class="audio-status" data-audio-status aria-live="polite" hidden></output>';
const cinema = `<button type="button" class="cinema-toggle" data-cinema-open aria-label="开启照片轮播" title="照片轮播"><span style="font:600 12px var(--sans);white-space:nowrap">轮播</span></button>
<dialog class="cinema-show" data-cinema-show aria-label="照片轮播">
  <div class="cinema-screen" data-cinema-screen></div>
  <progress max="1" value="0" data-cinema-progress aria-label="当前照片放映进度"></progress>
  <button type="button" data-cinema-close aria-label="关闭照片轮播">${icon('close')}</button>
  <div class="cinema-hud"><div class="cinema-caption"><span data-cinema-index></span><h2 data-cinema-title></h2>
    <p data-cinema-detail></p><p data-cinema-caption></p></div>
    <div class="cinema-controls"><button type="button" data-cinema-step="-1" aria-label="放映上一张">${icon('left')}</button>
      <button type="button" data-cinema-play>暂停</button><button type="button" data-cinema-step="1" aria-label="放映下一张">${icon('right')}</button>
      <label>节奏 <select data-cinema-tempo><option value="6000">慢享 6 秒</option><option value="4500" selected>标准 4.5 秒</option><option value="3000">轻快 3 秒</option></select></label></div></div>
</dialog>`;
const themeEffects: Partial<Record<ThemeId, Exclude<Effect, 'auto'>>> = {
  'graduation-diploma':'confetti', 'honor-certificate':'stardust', 'holo-collector':'stardust',
  'orbit-3d':'stardust', 'magic-book':'stardust', 'wedding-cinema':'petals', 'oriental-romance':'petals',
  'kyoto-minimal':'petals', 'time-capsule':'aurora', 'vinyl-record':'bokeh', 'editorial-gallery':'bokeh',
};
const js = [sound, interactions, stages, fxRuntime, ceremonies, runtime].join('\n').replace(/<\/script/gi, '<\\/script');

function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(binary);
}

async function encrypt(payload: object, password: string) {
  if (!crypto.subtle) throw new Error('请通过双击启动脚本提供的本地地址使用密码锁。');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const seed = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, seed,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt'],
  );
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(payload)));
  return { salt: base64(salt), iv: base64(iv), ciphertext: base64(new Uint8Array(ciphertext)) };
}

export async function compileAlbum(album: Album, options: HTMLOptions = {}) {
  const theme = themeMap[album.theme];
  const { atmosphere, story } = album;
  const lock = options.includeLock !== false && story.lock;
  if (lock && !passwordOK(story.password)) throw new Error('开启彩蛋锁后，请填写 4–8 位数字密码。');
  // The editable project keeps an unused recording; a shared page must not.
  const { music, audio, musicVolume, musicLabel } = await packSound(atmosphere,options.includeAudio);
  if (story.lock && !lock && music==='local') throw new Error('分享本地音乐时，请保留画册的彩蛋锁。');
  const effect = Object.hasOwn(effects,atmosphere.effect) ? atmosphere.effect : 'auto';
  const fx = effect === 'auto' ? (themeEffects[theme.id] ?? 'none') : effect;
  const slideshow = atmosphere.slideshow !== false;
  const selected = options.clipGrants;
  if (selected && !grantsMatch(album.photos,selected)) throw new Error('动态瞬间已更换，请重新勾选。');
  let used = 0, firstMoment = -1, count = 0;
  const sources = album.photos.map((p,i) => {
    if (!p.clip || !selected?.has(p.id)) return '';
    if (story.lock && !lock) throw new Error('分享动态瞬间时，请保留画册的彩蛋锁。');
    const clip = checkedClip(p.clip,used);
    used += clipBytes(clip);
    if (count===0) firstMoment = i;
    count++;
    return clip.src;
  });
  // Never hand raw video fields to a theme, even when the user elects to share a clip.
  const stills = album.photos.map(({clip,...photo}) => photo);
  const moments = count ? `<button type="button" class="moments-launch" data-moments-open data-open-photo="${firstMoment}">${icon('play')}动态瞬间 · ${count}</button>` : '';
  const markup = theme.render(makeView({ ...album, photos:stills })) + moments + viewer + (music === 'off' ? '' : audioButton) + audioStatus
    + `<canvas class="fx-canvas" data-fx="${e(fx)}" aria-hidden="true"></canvas>`
    + (slideshow && album.photos.length ? cinema : '');
  const payload = {
    photos: stills.map((p,i) => ({ ...(sources[i] ? {clip:sources[i]} : {}), src: safeImage(p.src) ? p.src : '', title: p.title, date: p.date, place: p.place, caption: p.caption, camera: p.camera })),
    music, audio, musicVolume, musicLabel, fx, slideshow,
  };
  const data = lock ? await encrypt({ ...payload, markup }, story.password) : payload;
  const accent = hexColor(atmosphere.accent) ? atmosphere.accent : theme.accent;
  const photoFilter = atmosphere.filter === 'original' ? 'brightness(1)' : filters[atmosphere.filter][1];
  const css = baseCss + theme.css + (album.hideCopy ? quietCss : '') + (count ? momentStyle : '') + `
/* A phone editor leaves little vertical room above its tools. The player gets
   a separate strip here so it cannot sit on top of a chapter or reveal button. */
@media screen and (max-height:350px) {
  #album:has(>.cinema-toggle,>.audio-toggle,>.moments-launch){max-height:calc(100dvh - 50px - env(safe-area-inset-bottom));overflow-y:auto;overscroll-behavior:contain}
  #album :is(.audio-toggle,.cinema-toggle,.moments-launch){bottom:calc(3px + env(safe-area-inset-bottom))}
  #album:not(:has(>.audio-toggle))>.cinema-toggle{right:max(15px,env(safe-area-inset-right))}
}
:root{--accent:${accent};--voice:${fonts[atmosphere.font]};--photo-filter:${photoFilter}}
`;
  const gate = lock ? `<section class="gate" data-gate><form autocomplete="off">${brand}<h1>这是一封留给你的信</h1>
    ${story.hint ? '<p>' + e(story.hint) + '</p>' : ''}<label for="anniversary-key">纪念日密码</label><input id="anniversary-key" type="password" inputmode="numeric" pattern="[0-9]{4,8}" maxlength="8" required><button type="submit">${icon('lock')} 拆封画册</button><output aria-live="polite"></output></form></section>` : '';
  const title = e(lock ? '一封留给你的信 · 拾光画册' : (story.title || album.name));
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'"><title>${title}</title><style>${css}</style></head>
<body class="theme-${theme.id}"${album.hideCopy ? ' data-quiet' : ''}><div id="album"${atmosphere.grain ? ' class="texture-on"' : ''}>${lock ? '' : markup}</div>${gate}<script id="album-data" type="application/json">${safeJSON(data)}</script><script>${count ? momentRuntime : ''}
${js}</script></body></html>`;
}
