// Usage: node scripts/verify-film.mjs (optionally set LUMINA_BROWSER to an executable).
// Vite's in-memory build + an isolated context: no real albums, browser profile, server or external requests.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'vite';
import { build as bundle } from 'esbuild';
import { createCanvas } from '@napi-rs/canvas';
import { chromium } from 'playwright-core';

const browsers = process.env.LUMINA_BROWSER ? [process.env.LUMINA_BROWSER] : [
  process.env.ProgramFiles && path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(file => file && existsSync(file));
assert.ok(browsers.length, '请设置 LUMINA_BROWSER');
const root = fileURLToPath(new URL('..', import.meta.url));
const { output } = await build({
  root, configFile:false, publicDir:false, logLevel:'error', define:{ __LUMINA_VERSION_CODE__:'1' },
  build:{ write:false, minify:false },
});
const files = new Map(output.map(item => ['/'+item.fileName, item.type === 'chunk' ? item.code : item.source]));
const art = createCanvas(2,2).encodeSync('webp',70); // ThemePanel preloads built-in demo thumbnails.
const origin = 'http://127.0.0.1:49123';
const button = (page,name) => page.getByRole('button',{name,exact:typeof name === 'string'});
const filmButton = page => button(page,/拾光短片/);
const generate = page => button(page,'生成短片');
const consent = page => page.getByRole('checkbox',{name:/不继承.*锁/});

async function studio(browser, { mode='normal', width=1366, count=3, lock=true, places=false, repeat=false }={}) {
  const context = await browser.newContext({viewport:{width,height:width<500 ? 844 : 850},serviceWorkers:'block'});
  const outside = [], errors = [], downloads = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) { outside.push(url.href.slice(0,80)); return route.abort(); }
    if (url.pathname === '/seed') return route.fulfill({contentType:'text/html',body:'<!doctype html><title>seed</title>'});
    if (/^\/art\/\d+-(full|thumb)\.webp$/.test(url.pathname)) return route.fulfill({contentType:'image/webp',body:art});
    const file = url.pathname === '/' ? '/index.html' : url.pathname;
    const body = files.get(file);
    if (body === undefined) { errors.push('Unexpected request: '+file); return route.abort(); }
    return route.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html', body });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('download', file => downloads.push(file.suggestedFilename()));
  page.setDefaultTimeout(9000);
  await page.goto(origin+'/seed');
  await page.evaluate(async ({ count, lock, places, repeat }) => {
    const pictures = ['#dc2727','#26ba49','#214ee1'].slice(0,count).map((color,i) => {
      const canvas = document.createElement('canvas');
      canvas.width = i === 1 ? 300 : 600; canvas.height = i === 1 ? 600 : 360;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0,0,canvas.width,canvas.height);
      const src = canvas.toDataURL('image/png');
      return { id:'photo'+i, src, thumb:src, width:canvas.width, height:canvas.height, color,
        title:'PRIVATE-file'+i, place:'PRIVATE-place', date:'', caption:'PRIVATE-caption', secret:'PRIVATE-secret',
        camera:{ model:'PRIVATE-device', focal:'', aperture:'', shutter:'', iso:'', note:'PRIVATE-note' } };
    });
    if (places) pictures[1].place='PRIVATE-second-place';
    if (repeat) pictures[2].src=pictures[2].thumb=pictures[0].src;
    const album = { id:'film-test', name:'PRIVATE-album', theme:'wedding-cinema', photos:pictures,
      coverId:pictures.at(-1)?.id || '', updatedAt:Date.now(),
      story:{ title:'今天有风', subtitle:'', signature:'晚安，小岛', intro:'', ending:'', startDate:'', eventDate:'',
        nameA:'', nameB:'', from:'', to:'', location:'PRIVATE-town', weather:'', institution:'', serialNo:'', honor:'',
        lock, password:'581736', hint:'PRIVATE-hint' },
      atmosphere:{ music:'local', audio:'data:audio/wav;base64,QUJD', audioName:'PRIVATE-audio', filter:'original',
        accent:'#dba975', font:'serif', effect:'none', slideshow:true, grain:false } };
    await new Promise((resolve,reject) => {
      const req = indexedDB.open('lumina-atelier',1);
      req.onupgradeneeded = () => req.result.createObjectStore('albums',{keyPath:'id'});
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const tx = req.result.transaction('albums','readwrite'); tx.objectStore('albums').put(album);
        tx.oncomplete = () => { req.result.close(); resolve(); }; tx.onabort = () => reject(tx.error);
      };
    });
  },{count,lock,places,repeat});
  await page.addInitScript(mode => {
    const audit = window.filmAudit = { text:new Set(), tracks:[], attempts:[] };
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function(text,...rest) {
      audit.text.add(text); return fill.call(this,text,...rest);
    };
    const capture = HTMLCanvasElement.prototype.captureStream;
    HTMLCanvasElement.prototype.captureStream = function(...args) {
      const stream = capture.apply(this,args); audit.tracks.push(...stream.getTracks()); return stream;
    };
    if (mode === 'unsupported') { window.MediaRecorder = undefined; return; }
    const Recorder = window.MediaRecorder;
    window.MediaRecorder = class extends Recorder {
      constructor(stream,opts) {
        audit.attempts.push(opts.mimeType);
        if (mode === 'fallback' && opts.mimeType.startsWith('video/mp4')) throw new DOMException('Simulated codec failure','NotSupportedError');
        super(stream,opts);
        if (stream.getAudioTracks().length) throw new Error('Unexpected audio');
      }
    };
  },mode);
  await page.goto(origin);
  const open = async () => {
    await button(page,'导出作品').click();
    assert.equal(await filmButton(page).count(),1,'导出中心应有拾光短片入口');
    await filmButton(page).click();
  };
  await open();
  const fits = async () => assert.ok(await page.locator('.export-modal').evaluate(el =>
    el.scrollWidth <= el.clientWidth+1 && el.getBoundingClientRect().width <= innerWidth &&
    el.getBoundingClientRect().height <= innerHeight), '导出面板不应溢出');
  const finish = async (expectedDownloads=[]) => {
    assert.deepEqual(downloads,expectedDownloads);
    assert.deepEqual(outside,[]); assert.deepEqual(errors,[]);
    assert.ok(await page.evaluate(() => window.filmAudit.tracks.every(t => t.kind === 'video' && t.readyState === 'ended')));
    await context.close();
  };
  return {page,open,fits,finish};
}

async function inspectMovie(page) {
  return page.locator('.export-modal video').evaluate(async video => {
    const ctx = document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.canvas.width=48; ctx.canvas.height=48;
    const samples=[];
    video.muted=true; video.playbackRate=3;
    await new Promise((resolve,reject) => {
      const timer=setTimeout(() => reject(Error('解码超时')),14000);
      video.onended=()=>{clearTimeout(timer);resolve()};
      video.onerror=()=>reject(Error('视频解码失败'));
      function sample(_,info) {
        ctx.drawImage(video,0,0,48,48);
        samples.push([info.mediaTime,...ctx.getImageData(24,20,1,1).data.slice(0,3)]);
        if (!video.ended) video.requestVideoFrameCallback(sample);
      }
      video.requestVideoFrameCallback(sample);
      video.play().catch(reject);
    });
    return { width:video.videoWidth, height:video.videoHeight, duration:video.currentTime, samples,
      text:[...window.filmAudit.text], attempts:window.filmAudit.attempts, audio:video.webkitAudioDecodedByteCount };
  });
}

async function record(browser, fallback) {
  const {page,finish,fits} = await studio(browser, fallback ? {mode:'fallback',width:390,lock:false} : {});
  await fits();
  assert.equal(await page.getByLabel('每张时长').inputValue(),'4.5');
  await page.getByLabel('每张时长').selectOption('6');
  await page.getByText(/22 秒/).first().waitFor();
  await page.getByLabel('每张时长').selectOption('3');
  if (fallback) await page.getByLabel('短片画幅').selectOption('landscape');
  else {
    assert.equal(await generate(page).isDisabled(),true);
    await consent(page).check();
    await button(page,/互动网页/).first().click();
    await filmButton(page).click();
    assert.equal(await consent(page).isChecked(),false,'切走再返回应重新确认');
    await consent(page).check();
    await page.getByLabel('每张时长').selectOption('3');
  }
  await page.getByText(/13 秒/).first().waitFor();
  if (process.env.LUMINA_FILM_SCREENSHOTS) await page.locator('.export-modal').screenshot({path:path.join(process.env.LUMINA_FILM_SCREENSHOTS,fallback?'mobile.png':'desktop.png')});
  await generate(page).click();
  await button(page,'取消生成').waitFor();
  const save = button(page,/保存 (MP4|WebM)/);
  await page.locator('.export-modal video,.export-modal [role=alert]').first().waitFor({timeout:55000});
  assert.equal(await page.locator('.export-modal [role=alert]').count(),0,await page.locator('.export-modal').innerText());
  await fits();
  const report = await inspectMovie(page);
  const { width,height,duration,samples,attempts,text,audio } = report;
  assert.deepEqual([width,height],fallback ? [1280,720] : [720,1280]);
  assert.ok(Math.abs(duration-13) < 0.9,'时长异常：'+duration);
  assert.equal(audio,0);
  assert.ok(text.join('').includes('今天有风') && text.join('').includes('晚安，小岛'),JSON.stringify(text));
  assert.doesNotMatch(text.join(''),/PRIVATE|581736/);
  const colors=[];
  for (const [expected,time] of [[2,1],[0,3.5],[1,6.5],[2,9.5]]) {
    const sample = samples.find(([t]) => Math.abs(t-time)<.45);
    assert.ok(sample,'缺少 '+time+' 秒的画面');
    const rgb = sample.slice(1); colors.push(rgb);
    assert.ok(rgb[expected] >= Math.max(...rgb.filter((_,i)=>i!==expected))+15,'画面顺序不符 '+JSON.stringify(sample));
  }
  assert.ok(samples.some(([t])=>t>12.1),'缺少片尾');
  const [file] = await Promise.all([page.waitForEvent('download'),save.click()]);
  const data = await readFile(await file.path()), name = file.suggestedFilename();
  assert.doesNotMatch(name,/PRIVATE|581736/);
  const mp4 = data.toString('ascii',4,8)==='ftyp';
  if (fallback) {
    assert.equal(mp4,false,'强制 MP4 初始化失败后应使用 WebM');
    assert.ok(attempts.some(t=>t.startsWith('video/mp4')));
    assert.ok(attempts.some(t=>t.startsWith('video/webm')));
  } else if (process.env.LUMINA_REQUIRE_MP4 === '1') assert.ok(mp4,'本次要求实测 MP4');
  if (mp4) {
    assert.match(name,/\.mp4$/); assert.ok(data.includes('avc1')); assert.ok(!data.includes('soun'));
  } else {
    assert.match(name,/\.webm$/); assert.equal(data.readUInt32BE(0),0x1a45dfa3);
    assert.ok(data.includes('webm')); assert.ok(!data.includes('A_OPUS'));
  }
  assert.ok(!data.includes('PRIVATE'));
  console.log(JSON.stringify({name,width,height,duration,bytes:data.length,decoded:samples.length,colors,attempts}));
  await finish([name]);
}

async function interruption(browser) {
  const {page,finish,open} = await studio(browser,{lock:false,width:390});
  const start = async () => {
    await generate(page).click();
    await button(page,'取消生成').waitFor();
    await page.waitForFunction(()=>window.filmAudit.tracks.some(t=>t.readyState==='live'));
  };
  await start();
  await button(page,'取消生成').click();
  await generate(page).waitFor();
  assert.equal(await page.locator('.export-modal video').count(),0);
  await start();
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange')); delete document.hidden;
  });
  await page.getByText(/后台/).first().waitFor();
  await page.waitForFunction(()=>window.filmAudit.tracks.every(t=>t.readyState==='ended'));
  await start();
  const reload = page.waitForEvent('dialog',{timeout:6000}).then(async dialog => {
    assert.equal(dialog.type(),'beforeunload'); await dialog.accept();
  });
  await Promise.all([reload,page.reload()]);
  await open();
  assert.equal(await page.locator('.export-modal video').count(),0,'刷新后不应残留未完成短片');
  await finish();
}
async function unavailable(browser) {
  const {page,finish} = await studio(browser,{mode:'unsupported',lock:false});
  assert.equal(await generate(page).isDisabled(),true);
  await page.getByText(/不支持.*互动网页/).first().waitFor();
  await startPreview(page).click();
  await page.waitForFunction(()=>Number(document.querySelector('.film-monitor canvas')?.dataset.time)>.2);
  await button(page,'暂停预览').click();
  await button(page,/互动网页/).first().click();
  const [file] = await Promise.all([page.waitForEvent('download'),button(page,'下载互动网页').click()]);
  assert.match((await readFile(await file.path(),'utf8')),/data-cinema-open[^>]*>.*轮播.*<\/button>/);
  await finish([file.suggestedFilename()]);
  const empty = await studio(browser,{count:0,lock:false,width:360});
  assert.equal(await generate(empty.page).isDisabled(),true);
  await empty.fits(); await empty.finish();
}


const cuts = ['photo-duet','comic-studio','field-atlas'];
const selector = page => page.getByLabel('短片剪法');
const timeline = page => page.getByLabel('浏览分镜');
const startPreview = page => button(page,'播放全片');
async function seek(page,time) {
  const scrub = timeline(page);
  await scrub.fill(String(time));
  await page.waitForFunction(t=>Math.abs(Number(document.querySelector('.film-monitor canvas')?.dataset.time)-t)<.04,time);
}
async function pixels(page) {
  return page.locator('.film-monitor canvas').evaluate(canvas=>{
    // Ignore the title bands. Render an interior sampling grid of the actual photographic composition.
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    c.canvas.width=40; c.canvas.height=30;
    c.drawImage(canvas,0,0,40,30);
    return [...c.getImageData(2,5,36,20).data].filter((_,i)=>i%4!==3);
  });
}
function difference(a,b) {
  return a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length;
}
async function themeComparison(browser) {
  const {page,finish,open,fits}=await studio(browser,{lock:false});
  const frames = [];
  for (const theme of cuts) {
    await button(page,'取消').click();
    await page.locator('[data-theme="'+theme+'"]').click();
    await open(); await fits();
    assert.ok(await page.locator('.film-room').evaluate(el=>el.clientWidth>700),'工作台应提供宽屏预览');
    await page.getByLabel('每张时长').selectOption('3');
    await seek(page,6.8);
    frames.push(await pixels(page));
  }
  const delta=frames.map((frame,i)=>difference(frame,frames[(i+1)%3]));
  console.log('三组主题内景 RGB 平均差值',delta.map(n=>n.toFixed(2)));
  assert.ok(delta.every(n=>n>23),'固定同一强调色，切换三种精选风格后，非文字区不应仍是同一构图');
  await finish();
}

// Decode the exact downloaded bytes, not a canvas or the browser's poster. Capture the
// media timestamp nearest each composition beat; codec padding is allowed for WebM.
async function decodedFrames(page,data,times) {
  return page.evaluate(async ({b64,times,mp4})=>{
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    c.canvas.width=40; c.canvas.height=30;
    const video=document.createElement('video');
    const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],
      {type:mp4?'video/mp4':'video/webm'}));
    const results=times.map(()=>null);
    video.muted=true; video.playsInline=true; video.playbackRate=2; video.src=url;
    try {
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('下载成片解码超时')),22000);
        video.onended=()=>{clearTimeout(timer);resolve();};
        video.onerror=()=>reject(Error('下载成片无法解码'));
        function frame(_,info) {
          times.forEach((target,i)=>{
            const distance=Math.abs(info.mediaTime-target);
            if (distance>.28 || (results[i] && results[i].distance<=distance)) return;
            c.drawImage(video,0,0,40,30);
            results[i]={distance,time:info.mediaTime,
              pixels:[...c.getImageData(2,5,36,20).data].filter((_,j)=>j%4!==3)};
          });
          if (!video.ended) video.requestVideoFrameCallback(frame);
        }
        video.requestVideoFrameCallback(frame); video.play().catch(reject);
      });
      return {results,duration:video.currentTime,width:video.videoWidth,height:video.videoHeight,audio:video.webkitAudioDecodedByteCount};
    } finally { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
  },{b64:data.toString('base64'),times,mp4:data.toString('ascii',4,8)==='ftyp'});
}
function coverage(frame) {
  const counts=[0,0,0];
  for (let i=0;i<frame.length;i+=3) {
    const rgb=frame.slice(i,i+3);
    for (let j=0;j<3;j++) if (rgb[j]>Math.max(rgb[(j+1)%3],rgb[(j+2)%3])+60) counts[j]++;
  }
  return counts.map(n=>Math.round(300*n/frame.length));
}
async function exportedCuts(browser,wide) {
  const {page,finish,fits}=await studio(browser,{lock:false,width:wide?1366:360,places:true});
  const times=[.95,2.5,4.4,6.8,8.45,9.6,10.75,12.4];
  const downloads=[], frames=[];
  await button(page,'取消').click();
  for (const [i,theme] of cuts.entries()) {
    const cut=['duet','comic','atlas'][i];
    await page.locator('[data-step="themes"]').click();
    await page.locator('[data-theme="'+theme+'"]').click();
    await page.locator('[data-step="finish"]').click();
    await button(page,'预览短片').click();
    await button(page,'暂停预览').waitFor();
    assert.equal(await selector(page).inputValue(),cut);
    assert.equal(await page.locator('.film-playback').count(),0);
    assert.equal(await button(page,/保存 (MP4|WebM)/).count(),0);
    await page.waitForFunction(()=>Number(document.querySelector('.film-monitor canvas')?.dataset.time)>.3);
    await button(page,'暂停预览').click();
    await page.getByLabel('每张时长').selectOption('3');
    if (wide) await page.getByLabel('短片画幅').selectOption('landscape');
    await fits();
    if (process.env.LUMINA_FILM_SCREENSHOTS) await page.locator('.export-modal').screenshot({path:path.join(process.env.LUMINA_FILM_SCREENSHOTS,cut+(wide?'-wide':'-tall')+'.png')});
    const preview=[];
    for (const t of times) { await seek(page,t); preview.push(await pixels(page)); }
    if (i===0) {
      await seek(page,11.8);
      await startPreview(page).click();
      await page.getByText('重播',{exact:true}).waitFor();
      await startPreview(page).click();
      await page.waitForFunction(()=>Number(document.querySelector('.film-monitor canvas')?.dataset.time)<1);
      await button(page,'暂停预览').click();
    }
    await generate(page).click();
    await page.locator('.export-modal video,.export-modal [role=alert]').first().waitFor({timeout:55000});
    assert.equal(await page.locator('.export-modal [role=alert]').count(),0,await page.locator('.export-modal').innerText());
    await fits();
    const [file]=await Promise.all([page.waitForEvent('download'),button(page,/保存 (MP4|WebM)/).click()]);
    const data=await readFile(await file.path()), name=file.suggestedFilename();
    assert.ok(!data.includes('PRIVATE') && !data.includes('soun') && !data.includes('A_OPUS'));
    assert.doesNotMatch(name,/PRIVATE|581736/);
    if (process.env.LUMINA_REQUIRE_MP4==='1') {
      assert.equal(data.toString('ascii',4,8),'ftyp'); assert.ok(data.includes('avc1'));
    }
    assert.ok(!downloads.includes(name)); downloads.push(name);
    const report=await decodedFrames(page,data,times);
    assert.ok(Math.abs(report.duration-13)<.9);
    assert.deepEqual([report.width,report.height],wide?[1280,720]:[720,1280]);
    assert.equal(report.audio,0);
    const delta=report.results.map((actual,j)=>{
      assert.ok(actual,'缺帧 '+times[j]); return +difference(preview[j],actual.pixels).toFixed(1);
    });
    const color=report.results.map(actual=>coverage(actual.pixels));
    console.log(JSON.stringify({theme,name,seconds:report.duration,previewMAD:delta,coverage:color,bytes:data.length}));
    assert.ok(delta.every(v=>v<25) && delta.reduce((a,b)=>a+b)/delta.length<11,'预览与下载的构图差异过大');
    assert.ok(color[1][0]>45,'首张照片顺序');
    if (cut==='duet') {
      assert.ok(color[2][0]>25 && color[2][1]>25 && color[3][0]>25 && color[3][1]>25,'双屏应同时出现 A/B');
      assert.ok(color[6][2]>60,'奇数末张应独立展示');
    } else if (cut==='comic') {
      assert.ok(color[2][1]<8 && color[3][1]>25 && color[3][2]<8,'第二格的出场时机');
      assert.ok(color[6].every(n=>n>12),'同一页应同时保留三格');
    } else {
      assert.ok(color[3][2]>65 && color[6][1]>65,'分散在第一、三张的同地点照片必须先同站出现');
    }
    frames.push(report.results.map(x=>x.pixels));
  }
  assert.doesNotMatch(await page.evaluate(()=>[...window.filmAudit.text].join('')),/PRIVATE|581736/);
  const pairwise=frames.map((set,i)=>{
    const deltas=set.slice(1,-1).map((f,j)=>difference(f,frames[(i+1)%3][j+1]));
    return +(deltas.reduce((a,b)=>a+b,0)/deltas.length).toFixed(1);
  });
  console.log('下载成片正文构图两两差值',pairwise);
  assert.ok(pairwise.every(value=>value>25));
  await finish(downloads);
}

async function controls(browser) {
  const {page,finish,fits}=await studio(browser,{width:360,lock:true,repeat:true});
  assert.equal(await selector(page).inputValue(),'cinema');
  await page.getByLabel('每张时长').selectOption('3');
  await selector(page).selectOption('duet');
  await seek(page,6.8);
  const pair=coverage(await pixels(page));
  assert.ok(pair[0]>25 && pair[1]>25,'第一组双屏');
  await seek(page,9.8);
  assert.ok(coverage(await pixels(page))[0]>65,'重复首图作为独立末张，不可被其它照片替换');
  await selector(page).selectOption('comic');
  assert.equal(await timeline(page).inputValue(),'0');
  await seek(page,10.3);
  const panels=coverage(await pixels(page));
  assert.ok(panels[0]>47 && panels[1]>12 && panels[2]<3,'同源图片可出现在多个格子');
  assert.ok(await generate(page).isDisabled(),'预览不代表同意导出未加锁影片');
  await fits();
  const before=await page.locator('.film-monitor').evaluate(el=>el.clientHeight);
  await button(page,'放大预览').click();
  const height=await page.locator('.film-monitor').evaluate(el=>el.clientHeight);
  assert.ok(height>before+70);
  assert.equal(await timeline(page).inputValue(),'10.3');
  await seek(page,0);
  await startPreview(page).click();
  // Real-time, uninterrupted preview. Verify we see every beat and the final frame,
  // not merely the first page repeated until the progress bar reaches the end.
  await page.waitForFunction(()=>{
    const n=document.querySelector('.film-monitor canvas');
    if (!n?.dataset.time) return false;
    const t=Number(n.dataset.time);
    const trace=window.filmAudit.seconds ||= new Set();
    trace.add(Math.floor(t));
    return t>=13;
  },null,{timeout:30000});
  assert.deepEqual(await page.evaluate(()=>[...window.filmAudit.seconds]),Array.from({length:14},(_,n)=>n));
  await page.getByText('重播',{exact:true}).waitFor();
  await button(page,'收起预览').click();
  await button(page,'取消').click();
  await page.locator('[data-theme="field-atlas"]').click();
  await page.locator('[data-step="finish"]').click();
  await button(page,'预览短片').click();
  assert.equal(await selector(page).inputValue(),'atlas');
  await button(page,'暂停预览').click();
  await fits();
  assert.ok(await generate(page).isDisabled());
  assert.ok(await page.evaluate(()=>!window.filmAudit.tracks.length),'预览绝不创建录制轨道');
  await finish();
}

async function checkPlans() {
  const {outputFiles}=await bundle({
    stdin:{resolveDir:root,contents:"export {themeIds,blankAlbum} from './src/model';export {storyboard,defaultCut,filmCuts} from './src/utils/filmFrames';"},
    bundle:true,write:false,platform:'node',format:'esm',target:'node20',
  });
  const {themeIds,blankAlbum,storyboard,defaultCut,filmCuts}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
  assert.equal(themeIds.length,21);
  assert.deepEqual(Object.keys(filmCuts).sort(),['atlas','cinema','comic','duet','editorial','journal','vows','voyage','yearbook']);
  const explicit={'night-radio':'voyage','mist-notebook':'journal','photo-duet':'duet','comic-studio':'comic','field-atlas':'atlas','travel-passport':'atlas'};
  const plans={};
  for (const theme of themeIds) {
    const album=blankAlbum();
    album.theme=theme; album.name='PRIVATE-album';
    album.photos=['R','G','B','R','Y'].map((src,i)=>({
      id:String(i),src,title:'PRIVATE-name',secret:'PRIVATE-secret',caption:'PRIVATE-caption',
      place:['PRIVATE-A','PRIVATE-B',' PRIVATE-A ','',''][i],clip:{src:'PRIVATE-movie',durationMs:2500},
    }));
    album.atmosphere.audio='PRIVATE-music';
    const expected=explicit[theme] || 'cinema';
    assert.equal(defaultCut(theme),expected); assert.equal(storyboard(album,'portrait',3).cut,expected);
    plans[expected]=(plans[expected]||0)+1;
    for (const cut of Object.keys(filmCuts)) {
      for (const shape of ['portrait','landscape']) for (const tempo of [3,4.5,6]) {
        const plan=storyboard(album,shape,tempo,cut);
        assert.equal(plan.cut,cut); assert.equal(plan.seconds,4+tempo*5);
        assert.equal(plan.shots.slice(1,-1).map(s=>s.src).join(''),cut==='atlas'?'RBGRY':'RGBRY');
        assert.equal(plan.sections,plan.route?3:({duet:3,comic:2,atlas:4})[cut]??5);
        assert.doesNotMatch(JSON.stringify(plan),/PRIVATE/,'分镜不可携带原始视频或私密字段');
      }
    }
  }
  console.log('21 主题默认映射',JSON.stringify(plans),'9 剪法 × 2 画幅 × 3 节奏均通过');
}

async function revocation(browser) {
  const {page,finish}=await studio(browser,{count:1,lock:true});
  await consent(page).check();
  await page.getByLabel('每张时长').selectOption('3');
  await generate(page).click();
  await button(page,/保存 (MP4|WebM)/).waitFor({timeout:38000});
  // Force the same React update that a late edit can cause behind an open modal.
  // A normal user would first close the modal, which must also discard the file.
  await page.locator('[data-theme="comic-studio"]').dispatchEvent('click');
  await generate(page).waitFor();
  assert.equal(await selector(page).inputValue(),'comic');
  assert.equal(await page.locator('.film-playback').count(),0);
  assert.equal(await button(page,/保存 (MP4|WebM)/).count(),0);
  assert.equal(await consent(page).isChecked(),false);
  assert.equal(await generate(page).isDisabled(),true);
  await finish();
  console.log('通过：已生成影片后模拟迟到换主题，回放、下载与锁确认全部撤销');
}

await checkPlans();
for (const [browserIndex,executablePath] of browsers.entries()) {
  const browser = await chromium.launch({executablePath,headless:true});
  try {
    console.log(path.basename(executablePath),browser.version());
    await themeComparison(browser);
    await controls(browser);
    if (process.env.LUMINA_UI_ONLY==='1') continue;
    await revocation(browser);
    await exportedCuts(browser,browserIndex===0 && process.env.LUMINA_PORTRAIT!=='1');
    if(process.env.LUMINA_STYLES_ONLY==='1') continue;
    await unavailable(browser);
    await interruption(browser);
    await record(browser,false);
    await record(browser,true);
    console.log('通过：实录/回放、两种画幅、加锁确认、无音轨、无外传、后台/取消/刷新、HTML 降级');
  } finally { await browser.close(); }
}
