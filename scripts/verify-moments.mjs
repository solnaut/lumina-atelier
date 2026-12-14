// Usage: node scripts/verify-moments.mjs (optionally set LUMINA_BROWSER to an executable).
// LUMINA_LONG_MOMENT=1 also records a genuine 31s over-limit clip; LUMINA_ALL_THEMES=1 checks every template.
// Vite's in-memory build + an isolated context: no real albums, browser profile, server or external requests.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile, writeFile, unlink } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'vite';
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

const size = 1024*1024;
const photo = i => {
  const c=createCanvas(320,240), ctx=c.getContext('2d');
  ctx.fillStyle=['#363fa3','#3c8270','#8d5480'][i]; ctx.fillRect(0,0,c.width,c.height);
  const src='data:image/png;base64,'+c.encodeSync('png').toString('base64');
  return { id:'p'+i, src, thumb:src, width:c.width,height:c.height, title:'画面'+(i+1), caption:'', date:'', secret:'', camera:{} };
};
const old = { format:'lumina-project', version:1, album:{
  name:'测试画册', theme:'wedding-cinema', story:{ title:'合成风景',signature:'黄昏' }, atmosphere:{music:'off'}, coverId:'p0',
  photos:[0,1,2].map(photo),
} };
const download = async (page,name) => {
  const [d] = await Promise.all([page.waitForEvent('download'),button(page,name).click()]);
  return readFile(await d.path());
};

async function synthetic(page,format,seconds=1.5) {
  const base64 = await page.evaluate(async ({format,seconds})=>{
    const mimeType = format==='mp4' ? 'video/mp4;codecs=avc1' : 'video/webm;codecs=vp8,opus';
    for (let attempt=0;attempt<2;attempt++) {
      const canvas=document.createElement('canvas'); canvas.width=320; canvas.height=180;
      const ctx=canvas.getContext('2d'), stream=canvas.captureStream(15);
      let audio;
      try {
        if (format==='webm') {
          audio=new AudioContext();
          const oscillator=audio.createOscillator(), target=audio.createMediaStreamDestination();
          oscillator.connect(target); oscillator.start();
          stream.addTrack(target.stream.getAudioTracks()[0]); await audio.resume();
        }
        const recorder=new MediaRecorder(stream,{mimeType});
        const chunks=[];
        recorder.ondataavailable=e=>chunks.push(e.data);
        const stopped=new Promise((ok,no)=>{recorder.onstop=ok; recorder.onerror=no;});
        recorder.start();
        const start=performance.now();
        while (performance.now()-start<seconds*1000) {
          ctx.fillStyle=format==='mp4' ? '#d13b18' : '#40bb32'; ctx.fillRect(0,0,320,180);
          ctx.fillStyle='#fff';ctx.fillRect((performance.now()-start)/8%320,6,12,12);
          await new Promise(done=>setTimeout(done,70));
        }
        recorder.stop(); await stopped;
        const data=new Blob(chunks); if (!data.size) continue;
        const bytes=new Uint8Array(await data.arrayBuffer());
        let text=''; for(let i=0;i<bytes.length;i+=8192) text+=String.fromCharCode(...bytes.subarray(i,i+8192));
        return btoa(text);
      } finally { stream.getTracks().forEach(track=>track.stop()); await audio?.close(); }
    }
    throw Error('没有录得可用测试视频：'+mimeType);
  },{format,seconds});
  return {name:'PRIVATE-RAW.'+format,mimeType:'video/'+format,buffer:Buffer.from(base64,'base64')};
}

async function run(browser) {
  const width=1366;
  const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  const errors=[], outside=[], allowedFiles=new Set();
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if (allowedFiles.has(url.href)) return route.continue();
    if (url.origin!==origin) { outside.push(url.href.slice(0,100)); return route.abort(); }
    if (/^\/art\/\d+-(full|thumb)\.webp$/.test(url.pathname)) return route.fulfill({contentType:'image/webp',body:art});
    const file=url.pathname==='/'?'/index.html':url.pathname, body=files.get(file);
    if(body===undefined){errors.push(file);return route.abort();}
    return route.fulfill({contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html',body});
  });
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await context.addInitScript(()=>{window.print=()=>document.documentElement.dataset.didPrint='yes';});
  const page=await context.newPage(); page.setDefaultTimeout(18000);
  const shot=async(locator,name)=>{
    if (process.env.LUMINA_MOMENT_SCREENSHOTS) await locator.screenshot({path:path.join(process.env.LUMINA_MOMENT_SCREENSHOTS,name+'.png')});
  };
  await page.goto(origin);
  const restore = async (data,invalid=false)=>{
    await button(page,'打开本地作品库').click();
    await page.locator('.library-modal input[type="file"]').setInputFiles({
      name:'legacy.lumina.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data)),
    });
    if (invalid) {
      await page.locator('.library-modal [role=alert]').waitFor();
      await page.keyboard.press('Escape');
    }
    await page.locator('.library-modal').waitFor({state:'detached'});
  };
  const rows=page.locator('.photo-row');
  async function openPhoto(index) {
    await button(page,'传照片').click();
    const trigger=rows.nth(index).locator('.photo-detail-trigger');
    if (await trigger.getAttribute('aria-expanded')!=='true') await trigger.click();
  }
  const upload=async (file,error)=>{
    const card=page.locator('.moment-card');
    await card.locator('input[type=file]').setInputFiles(file);
    if (error) await card.getByRole('alert').filter({hasText:error}).waitFor();
    else await button(page,'替换视频').waitFor();
  };
  const exportPanel=()=>button(page,'导出作品').click();
  const checkboxes=page.locator('[data-moment-options] input[type=checkbox]');
  const backup = async ()=>{
    await exportPanel();
    await button(page,/工程包/).click();
    await page.getByText(/仅供.*备份.*勿.*分享/).waitFor();
    return JSON.parse((await download(page,'下载工程包')).toString('utf8'));
  };
  const asHTML=async()=> (await download(page,'下载互动网页')).toString('utf8');
  const poster=async()=>{
    await exportPanel(); await button(page,/高清海报/).click();
    return download(page,'下载高清海报');
  };
  const privateAlbum=structuredClone(old);
  Object.assign(privateAlbum.album.story,{lock:true,password:'5937'});
  privateAlbum.album.atmosphere.audio='data:audio/wav;base64,QUJD';
  await restore(privateAlbum); await exportPanel();
  const clearAudio=await page.locator('.export-modal').getByText(/不含本地背景音频/).count();
  const [lockedFile]=await Promise.all([page.waitForEvent('download'),button(page,'下载互动网页').click()]);
  assert.deepEqual({name:lockedFile.suggestedFilename(),clearAudio},{name:'拾光画册 · 待拆封.html',clearAudio:1},
    '加锁成品的文件名应隐藏标题，背景音频提示不能误指视频原声');
  await restore(old); const stillPoster=await poster(); await openPhoto(0);
  assert.equal(await button(page,'添加动态瞬间').count(),1,'旧画册的照片应有动态瞬间入口');
  const mp4=await synthetic(page,'mp4'), webm=await synthetic(page,'webm');
  console.log('合成 MP4 / WebM：',mp4.buffer.length,webm.buffer.length);
  assert.ok(webm.buffer.includes('A_OPUS'),'WebM 测试视频必须真实带有音轨');
  await upload(mp4);
  await shot(page.locator('.moment-card'),'editor');
  const editorVideo = page.locator('.moment-card video');
  assert.equal(await editorVideo.getAttribute('src'),null);
  await button(page,'播放动态瞬间').click();
  await page.waitForFunction(()=>document.querySelector('.moment-card video')?.currentTime>0);
  assert.ok(await editorVideo.evaluate(v=>v.muted && v.videoWidth===320 && v.videoHeight===180));
  await upload({...mp4,buffer:Buffer.from('not a movie')},/MP4|损坏/);
  await upload({...mp4,buffer:Buffer.alloc(8*size+1)},/8 MiB/);
  if (process.env.LUMINA_LONG_MOMENT==='1') {
    const long=await synthetic(page,'mp4',31.2);
    await upload(long,/30 秒/);
    console.log('实测 31 秒 MP4 被拒，旧视频保留');
  }
  await openPhoto(1); await upload(webm);
  const project=await backup(), originals=[mp4,webm].map(x=>'data:'+x.mimeType+';base64,'+x.buffer.toString('base64'));
  assert.deepEqual(project.album.photos.slice(0,2).map(p=>p.clip.src),originals);
  assert.ok(project.album.photos.slice(0,2).every(p=>p.clip.durationMs>0&&p.clip.durationMs<=30000));
  assert.ok(!JSON.stringify(project).includes('PRIVATE-RAW'));
  await page.getByText('已保存至本机',{exact:true}).first().waitFor();
  await page.reload();
  assert.deepEqual((await backup()).album.photos.slice(0,2).map(p=>p.clip.src),originals,'重启后应可续编');
  assert.ok((await poster()).equals(stillPoster),'添加动态瞬间不应改变静态海报');
  await exportPanel(); await button(page,/纪念画册/).click();
  const [print]=await Promise.all([page.waitForEvent('popup'),button(page,'打开打印画册').click()]);
  await print.locator('html[data-did-print=yes]').waitFor();
  assert.equal(await print.locator('.page').count(),5);
  assert.doesNotMatch(await print.content(),/data:video\/|<video/i);
  await print.close();
  // Finish replacing a video *after* the previous one has been checked in the export dialog.
  await restore(project); await openPhoto(0);
  await page.evaluate(()=>{
    const read=FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL=function(file) {
      if (!file.type.startsWith('video/')) return read.call(this,file);
      FileReader.prototype.readAsDataURL=read;
      window.finishReplacement=()=>read.call(this,file);
    };
  });
  const clipInput=page.locator('.moment-card input[type=file]');
  await clipInput.setInputFiles(webm);
  await page.waitForFunction(()=>typeof window.finishReplacement==='function');
  await exportPanel(); await checkboxes.first().check();
  await page.waitForFunction(()=>!document.querySelector('.export-modal .modal-foot .primary').disabled);
  await page.evaluate(()=>window.finishReplacement());
  await page.waitForFunction(()=>document.querySelector('.moment-card .moment-actions').textContent.includes('替换视频'));
  assert.ok(!(await checkboxes.first().isChecked()),'同一照片换了视频，不能继承旧勾选');
  const afterReplacement=await asHTML();
  assert.ok(!originals.some(src=>afterReplacement.includes(src)),'未重新确认时不能带出旧片或新片');
  // Reattaching identical bytes to the same photo must not revive consent either.
  await exportPanel(); await checkboxes.first().check();
  await page.evaluate(()=>document.querySelector('.moment-card .danger').click());
  await page.waitForFunction(()=>document.querySelectorAll('[data-moment-options] input').length===1);
  await clipInput.setInputFiles(webm);
  await page.waitForFunction(()=>document.querySelectorAll('[data-moment-options] input').length===2);
  assert.ok(!(await checkboxes.first().isChecked()),'移除再添加同一视频后也要重新确认');
  assert.doesNotMatch(await asHTML(),/data:video\//);
  await exportPanel(); await checkboxes.first().check(); await button(page,'取消').click();
  await button(page,'移除视频').click(); await upload(mp4);
  await exportPanel(); assert.ok(!(await checkboxes.first().isChecked()),'关闭后重加不得继承上次勾选');
  assert.doesNotMatch(await asHTML(),/data:video\//);
  console.log('通过：迟到替换、同一弹框移除重加、关闭后重加均撤销勾选，旧打包结果不可下载。');
  await restore(project); await openPhoto(1);
  await button(page,'移除视频').click();
  assert.equal(await button(page,'添加动态瞬间').count(),1);
  const reduced=await backup();
  assert.ok(!reduced.album.photos[1].clip);
  await restore(project);
  await exportPanel();
  assert.equal(await checkboxes.count(),2);
  assert.ok(!(await checkboxes.first().isChecked()));
  const plain=await asHTML();
  assert.doesNotMatch(plain,/data:video\/|data-moments-open=/);
  assert.ok(!plain.includes(originals[1].slice(30,130)));
  await exportPanel(); await checkboxes.first().check();
  await page.getByText(/关闭背景音乐.*原声.*元数据/).first().waitFor();
  await page.setViewportSize({width:360,height:800});
  const panel=page.locator('.export-modal');
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await shot(panel,'export-mobile');
  await page.setViewportSize({width:1366,height:850});
  await button(page,/高清海报/).click(); await button(page,/互动网页/).first().click();
  assert.ok(!(await checkboxes.first().isChecked()));
  await checkboxes.first().check();
  const selected=await asHTML();
  assert.ok(selected.includes(originals[0]) && !selected.includes(originals[1]));
  assert.equal(selected.split(originals[0]).length,2);
  assert.doesNotMatch(selected,/PRIVATE-RAW/);
  const playback=async(html,{locked=false,multiple=false,noCodec=false,small=false}={})=>{
    const p=await context.newPage();
    p.setDefaultTimeout(10000);
    if(noCodec) await p.addInitScript(()=>{HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('codec','NotSupportedError'));});
    if(small) await p.setViewportSize({width:390,height:844});
    const dir=tmpdir();
    const file=path.join(dir,'moment-'+crypto.randomUUID()+'.html'), url=pathToFileURL(file).href;
    allowedFiles.add(url);
    try {
      await writeFile(file,html,{flag:'wx'}); await p.goto(url);
      if(locked){
        assert.doesNotMatch(html,/data:video\/(mp4|webm);base64,/);
        assert.equal(await p.locator('video,[data-moments-open]').count(),0);
        await p.locator('input[type=password]').fill('1111'); await p.locator('form button').click();
        await p.getByText(/密码不匹配/).waitFor();
        assert.equal(await p.locator('video,[data-moments-open]').count(),0);
        await p.locator('input[type=password]').fill('5937'); await p.locator('form button').click();
      }
      await p.locator('[data-moments-open]').click();
      if (!locked && !noCodec) await shot(p.locator('[data-viewer]'),'viewer');
      const v=p.locator('[data-viewer] video');
      assert.equal(await v.getAttribute('src'),null);
      await p.locator('[data-moment-play]').click();
      if(noCodec){
        await p.getByText(/无法播放.*照片/).first().waitFor();
        assert.ok(await p.locator('.viewer-frame img').isVisible());
      } else {
        await p.waitForFunction(()=>document.querySelector('[data-viewer] video')?.currentTime>0);
        assert.ok(await v.evaluate(v=>v.muted && v.videoWidth===320 && v.videoHeight===180));
        assert.equal(await v.getAttribute('src'),originals[0]);
        if (!locked && !noCodec) await shot(p.locator('[data-viewer]'),'movie');
        if(multiple){
          await p.locator('[data-moment-next]').click();
          assert.equal(await v.getAttribute('src'),null);
          assert.ok(await v.evaluate(el=>el.paused));
          await p.locator('[data-moment-play]').click();
          await p.waitForFunction(()=>document.querySelector('[data-viewer] video')?.currentTime>0);
          assert.equal(await v.getAttribute('src'),originals[1]);
          assert.ok(await v.evaluate(el=>el.muted));
          await p.evaluate(()=>{
            Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange')); delete document.hidden;
          });
          assert.equal(await v.getAttribute('src'),null);
        }
      }
      assert.ok(await p.locator('[data-viewer]').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await p.locator('[data-view-close]').click();
      await p.waitForFunction(()=>!document.querySelector('[data-viewer] video')?.hasAttribute('src'));
    } finally { await p.close(); allowedFiles.delete(url); await unlink(file); }
  };
  await playback(selected);
  await playback(selected,{noCodec:true});
  const themes=['photo-duet','comic-studio','field-atlas','time-capsule'];
  if(process.env.LUMINA_ALL_THEMES==='1') themes.push('oriental-romance','polaroid-desk','editorial-gallery','travel-passport',
    'orbit-3d','film-darkroom','pocket-memory-os','kyoto-minimal','vintage-gazette','graduation-diploma','honor-certificate',
    'vinyl-record','magic-book','holo-collector','night-radio','mist-notebook');
  for (const theme of themes) {
    const locked=structuredClone(project);
    locked.album.theme=theme; Object.assign(locked.album.story,{lock:true,password:'5937'});
    await restore(locked); await exportPanel();
    await checkboxes.first().check();
    const lock=page.getByLabel('保留纪念日彩蛋锁'); await lock.uncheck();
    assert.equal(await checkboxes.first().isChecked(),false);
    assert.equal(await checkboxes.first().isDisabled(),true);
    await lock.check();
    await checkboxes.first().check();await checkboxes.last().check();
    const html=await asHTML();
    assert.ok(!originals.some(src=>html.includes(src)));
    await playback(html,{locked:true,multiple:true,small:theme!=='comic-studio'});
    console.log('离线锁前/解锁后与两段点播：',theme);
  }
  for (const invalid of ['https://example.invalid/clip.mp4','data:video/mp4;base64,AAAA','javascript:alert(1)']) {
    const bad=structuredClone(project); bad.album.photos[0].clip.src=invalid;
    await restore(bad,true);
  }
  const oversized=structuredClone(project); oversized.album.photos[0].clip.durationMs=30001;
  await restore(oversized,true);
  const padded=Buffer.alloc(8*size);
  mp4.buffer.copy(padded); padded.writeUInt32BE(padded.length-mp4.buffer.length,mp4.buffer.length);
  padded.write('free',mp4.buffer.length+4,'ascii');
  await restore(old);
  for (const n of [0,1]) { await openPhoto(n);await upload({...mp4,buffer:padded}); }
  await openPhoto(2); await upload(webm,/16 MiB/);
  await openPhoto(0); await upload(webm);
  const latest=await backup();
  assert.equal(latest.album.photos[0].clip.src,originals[1]);
  assert.equal(latest.album.photos[2].clip,undefined);
  assert.deepEqual(outside,[]); assert.deepEqual(errors,[]);
  await context.close();
  console.log('通过：旧工程、静默默认、逐段选择、坏片替换、额度、无远程请求、缺解码器回退和离线 HTML。');
}

for(const executablePath of browsers) {
  const browser=await chromium.launch({executablePath,headless:true});
  try { console.log(path.basename(executablePath),browser.version()); await run(browser); }
  finally { await browser.close(); }
}
