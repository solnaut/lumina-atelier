// Real app bundle + in-memory test context, never reads a personal library.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { createCanvas } from '@napi-rs/canvas';
import { chromium } from 'playwright-core';

const root=path.dirname(import.meta.dirname),origin='http://127.0.0.1:49387';
const browserPath=[process.env.LUMINA_BROWSER,process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
 process.env['ProgramFiles(x86)']&&path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
 '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(x=>x&&fs.existsSync(x));
const output=(await build({root,configFile:false,base:'./',publicDir:false,logLevel:'error',define:{__LUMINA_VERSION_CODE__:'1'},build:{write:false}})).output;
const files=new Map(output.map(o=>['/'+o.fileName,o.type==='chunk'?o.code:Buffer.from(o.source)]));
const browser=await chromium.launch({executablePath:browserPath,headless:true,args:['--disable-background-networking']});
const proof=process.env.LUMINA_FLOW_PROOFS;
const images=['#b74831','#28696e','#7566b2'].map((color,index)=>{
 const c=createCanvas(640,480),ctx=c.getContext('2d');
 ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#ffdf9c';
 ctx.beginPath();ctx.arc(135+index*125,164+index*40,93,0,Math.PI*2);ctx.fill();
 return {name:'NEVER_SHOW_FILENAME_'+index+'.png',mimeType:'image/png',buffer:c.encodeSync('png')};
});
const snap=async(page,label)=>{if(proof)await page.screenshot({path:path.join(proof,label+'.jpg'),quality:90})};
const active=page=>page.evaluate(async()=>new Promise((ok,bad)=>{
 const q=indexedDB.open('lumina-atelier',1);q.onerror=()=>bad(q.error);
 q.onsuccess=()=>{const db=q.result,r=db.transaction('albums').objectStore('albums').getAll();
 r.onsuccess=()=>{db.close();ok({rows:r.result,album:r.result.find(x=>x.id===localStorage.getItem('lumina-active'))})}};
}));
const by=(p,n)=>p.getByRole('button',{name:n,exact:true});
async function check(width){
 const context=await browser.newContext({viewport:{width,height:width>740?900:844},hasTouch:width<=740,reducedMotion:'reduce',acceptDownloads:true,serviceWorkers:'block'});
 const errors=[],outside=[];
 await context.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){outside.push(u.origin);return route.abort()}
   const f=u.pathname==='/'?'/index.html':u.pathname;
   if(/^\/art\//.test(f))return route.fulfill({contentType:'image/png',body:images[0].buffer});
   if(!files.has(f)){errors.push(f);return route.abort()}
   return route.fulfill({contentType:f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.webp')?'image/webp':'text/html',body:files.get(f)});
 });
 const p=await context.newPage();p.setDefaultTimeout(7500);
 p.on('pageerror',e=>errors.push(e.message));
 const button=n=>by(p,n),click=n=>button(n).click(),find=q=>p.locator(q);
 const downloaded=async name=>{const [d]=await Promise.all([p.waitForEvent('download'),click(name)]);return fs.readFileSync(await d.path())};
 const saved=()=>p.waitForFunction(()=>document.querySelector('.save-state')?.textContent.includes('已保存'));
 const iframeBox=()=>find('.preview-frame iframe').boundingBox();
 const frame=p.frameLocator('.preview-frame iframe');
 const title=text=>frame.getByRole('heading',{name:text,exact:true,level:1}).waitFor();
 const widthOK=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&Array.from(document.querySelectorAll('.editor-scroll,.topbar,.finish-tools,.workflow-steps,.theme-grid')).every(e=>e.scrollWidth<=e.clientWidth+1)),'No horizontal overflow '+width);
 await p.goto(origin);
 await find('.theme-card').first().waitFor();
 const initial=await active(p);
 assert.equal(initial.rows.length,1);assert.equal(initial.album.photos.length,0,'Fresh workspace must not contain an auto-created wedding demo');
 assert.equal(initial.album.story.title,'');assert.equal(initial.album.atmosphere.music,'off');
 assert.equal(await find('.theme-card').count(),19);
 assert.equal(await find('iframe').count(),0,'No phantom work on the blank shelf');
 await snap(p,'start-'+width);await widthOK();
 if(width===390){
  const rows=await find('.category-filters button').evaluateAll(items=>new Set(items.map(el=>el.getBoundingClientRect().top)).size);
  assert.ok(rows<=2,'Mobile filters use at most two rows');
  await p.evaluate(()=>{const f=document.createElement('footer');f.className='native-updater';f.textContent='Test';document.querySelector('.atelier').append(f)});
  assert.ok(await find('.native-updater').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1),'Updater footer stays within the app viewport');
  await p.evaluate(()=>document.querySelector('.native-updater').remove());
 }
 await find('[data-trip-collection]').click();await find('[data-theme="night-radio"]').click();
 assert.equal(await find('[data-step="photos"]').getAttribute('aria-current'),'step');
 assert.equal(await find('.upload-zone').count(),1);
 assert.ok(await find('.upload-zone').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight));
 assert.ok(await find('.upload-zone').evaluate(e=>e===document.activeElement),'Focus reaches the first action after choosing a template');
 await snap(p,'add-'+width);
 await find('.photo-panel input[type=file]').setInputFiles(images);
 await title('今晚，沿着灯走');await saved();
 assert.equal(await find('[data-step="finish"]').getAttribute('aria-current'),'step');
 assert.equal(await find('.preview-frame iframe').count(),1);await widthOK();
 assert.equal(await frame.locator('[data-trip-scene]').count(),3);
 for(const n of ['文案','音乐','画面','更多'])assert.ok(await button(n).evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight&&e.getBoundingClientRect().height>=40),n+' should be in reach');
 const own=await active(p);
 assert.equal(own.album.photos.length,3);assert.equal(own.album.story.title,'');
 const html=await find('.preview-frame iframe').getAttribute('srcdoc');
 assert.ok(own.album.photos.every(photo=>html.includes(photo.src)));assert.doesNotMatch(html,/NEVER_SHOW_FILENAME|暮春之约|新宿，听见请回答|许知春/);
 await snap(p,'finish-'+width);
 if(width<741){assert.ok((await find('.preview-frame iframe').boundingBox()).height>=450,'Mobile should initially prioritize the photo, not the tools');await click('文案')}
 await find('[data-voice="1"]').click();await title('夜间采样');
 await click('用这版接着写');
 const titleInput=p.getByLabel('画册标题',{exact:true});
 assert.equal(await titleInput.inputValue(),'夜间采样');
 await titleInput.fill('PRIVATE_HEADING');
 await p.getByLabel(/^开篇寄语/).fill('PRIVATE_NOTE');
 await title('PRIVATE_HEADING');
 await click('模板文案');await title('夜间采样');
 await click('自己写');assert.equal(await titleInput.inputValue(),'PRIVATE_HEADING');
 await click('不显示文字');await frame.locator('body[data-quiet]').waitFor({state:'attached'});await saved();await p.reload();
 await frame.locator('body[data-quiet]').waitFor({state:'attached'});
 assert.equal((await active(p)).album.story.title,'PRIVATE_HEADING');
 await click('导出作品');await p.getByLabel('图像画质').selectOption('original');
 const quiet=(await downloaded('下载互动网页')).toString('utf8');
 assert.doesNotMatch(quiet,/PRIVATE_|NEVER_SHOW_FILENAME|夜间采样|今晚，沿着灯走/);
 assert.equal(quiet===await find('.preview-frame iframe').getAttribute('srcdoc'),true,'HTML must match preview');
 await click('导出作品');await find('[data-format="json"]').click();
 const project=await downloaded('下载工程包'),backup=JSON.parse(project).album;
 assert.equal(backup.writing.mode,'none');assert.equal(backup.story.title,'PRIVATE_HEADING');assert.equal(backup.photos.length,3);
 await click('打开本地作品库');await find('.library-modal input[type=file]').setInputFiles({name:'local.lumina.json',mimeType:'application/json',buffer:project});
 await find('.library-modal').waitFor({state:'hidden'});
 await frame.locator('body[data-quiet]').waitFor({state:'attached'});
 assert.equal(await find('.finish-panel').count(),1,'Restoring or switching albums must not duplicate editors');
 if(width<741)await click('文案');
 await click('自己写');await title('PRIVATE_HEADING');
 await click('模板文案');await title('夜间采样');await click('保留原稿，另存后改');
 if(width<741)await click('文案');
 await titleInput.waitFor();assert.equal(await titleInput.inputValue(),'夜间采样');
 const copied=await active(p);
 assert.equal(copied.rows.length,3);
 assert.ok(copied.rows.filter(x=>x.story.title==='PRIVATE_HEADING').length===2,'Existing words must never be overwritten');
 await click('音乐');await widthOK();
 assert.equal(await find('[data-music-id]').count(),18,'13 licensed tracks, 4 classic soundscapes and no music');
 assert.equal(await find('[data-music-id="off"]').getAttribute('aria-pressed'),'true');
 await find('[data-music-id="chills"]').click();
 await p.waitForFunction(()=>document.querySelector('.preview-frame iframe')?.srcdoc.includes('data:audio/ogg;base64,'));
 if(width===390){
  const all=await frame.locator('[data-trip-all]').boundingBox(),sound=await frame.locator('.audio-toggle').boundingBox();
  const viewer=await iframeBox();
  const gap=await frame.locator('#album').evaluate(e=>innerHeight-e.getBoundingClientRect().height);
  assert.ok(gap>=45||all.y+all.height<sound.y||all.y>sound.y+sound.height,'Player controls should not cover the chapter controls on short previews');
  assert.ok(sound.y+sound.height<=viewer.y+viewer.height+1);
 }
 await find('[data-music-id="off"]').click();
 await p.waitForFunction(()=>!document.querySelector('.preview-frame iframe')?.srcdoc.includes('data:audio/ogg;base64,'));
 if(width===390){
  assert.ok((await find('.finishing-scroll').boundingBox()).height>300,'Give options room when a phone tool is open');
  await p.setViewportSize({width:340,height:460});
  assert.ok(await find('[data-tool="music"]').evaluate(b=>b.getAttribute('aria-pressed')==='true'&&b.getBoundingClientRect().bottom<innerHeight),'The active tool must stay visible above a small keyboard');
  await widthOK();await p.setViewportSize({width,height:844});
 }
 await snap(p,'music-'+width);
 await click('画面');await p.getByLabel('动态氛围特效').selectOption('petals');
 await click('更多');await p.getByRole('switch',{name:'开启纪念日彩蛋锁'}).check();await p.getByLabel('纪念日密码').fill('8912');
 await frame.locator('[data-gate]').waitFor();
 await click('文案');await click('不显示文字');await frame.locator('body[data-quiet]').waitFor({state:'attached'});
 await frame.locator('[data-gate]').waitFor();
 await frame.locator('input[type=password]').fill('8912');await frame.locator('[data-gate] button').click();
 await frame.locator('[data-trip-go="1"]').click();
 await saved();await p.reload();await frame.locator('[data-gate]').waitFor();
 await find('[data-step="photos"]').click();
 assert.equal(await find('.photo-row').count(),3);await find('.photo-detail-trigger').first().click();
 await p.getByLabel(/^配文/).fill('PRIVATE_PHOTO');
 await button('下移').click();await saved();
 assert.equal((await active(p)).album.photos[1].caption,'PRIVATE_PHOTO');
 await find('[data-step="themes"]').click();await find('[data-theme="mist-notebook"]').click();
 await find('[data-step="finish"]').click();
 if(width<741)await click('文案');
 await click('模板文案');await click('更多');await p.getByRole('switch',{name:'开启纪念日彩蛋锁'}).uncheck();
 await frame.locator('body.theme-mist-notebook').waitFor({state:'attached'});
 await saved();const final=await active(p);
 assert.deepEqual(final.album.photos.map(x=>x.src),[own.album.photos[1].src,own.album.photos[0].src,own.album.photos[2].src]);
 assert.equal(final.album.story.title,'夜间采样');assert.equal(final.album.photos[1].caption,'PRIVATE_PHOTO');
 await p.reload();await frame.locator('body.theme-mist-notebook').waitFor({state:'attached'});
 assert.ok((await find('.preview-frame iframe').getAttribute('srcdoc')).includes('PRIVATE_PHOTO'),'Author caption is present after re-theme and reload');
 await click('打开本地作品库');await find('.library-demos').getByRole('button',{name:/暮春之约/}).click();
 await frame.locator('.cinema-hero').waitFor();
 await find('[data-step="photos"]').click();assert.equal(await find('.photo-panel input[type=file]').count(),0,'An inherited practice album must not silently merge private uploads');
 await click('用自己的照片做一本');
 await find('.photo-panel input[type=file]').setInputFiles(images.slice(0,1));
 await title('从此有了我们');await saved();
 const wedding=await active(p);
 assert.equal(wedding.album.photos.length,1);assert.equal(wedding.album.story.nameA,'');
 assert.doesNotMatch(await find('.preview-frame iframe').getAttribute('srcdoc'),/暮春之约|许知春|林时序|NEVER_SHOW_FILENAME/);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('Workflow',width,'passed: fresh / 0 typing / 3 files / voice and draft / opt out / exact HTML / restore / safe copy / lock / reorder / retheme');
 await context.close();
}
try{for(const w of [390,1380])await check(w)}finally{await browser.close()}
