// No real library, live service or external downloads. Run with: node scripts/verify-showcase.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'vite';
import { chromium } from 'playwright-core';
const ids=["photo-duet","comic-studio","field-atlas","wedding-cinema","oriental-romance","polaroid-desk","editorial-gallery","travel-passport","film-darkroom","pocket-memory-os","kyoto-minimal","vintage-gazette","graduation-diploma","vinyl-record","magic-book","holo-collector","time-capsule","night-radio","mist-notebook"];
const legacy=['orbit-3d','honor-certificate'];
const root=path.dirname(import.meta.dirname), origin='http://127.0.0.1:49392';
const catalogue=path.join(root,'src/showcase/works');

const browserPath=[
 process.env.LUMINA_BROWSER,
 process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
 process.env['ProgramFiles(x86)']&&path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
 '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find(p=>p&&fs.existsSync(p));
assert.ok(browserPath,'请设置 LUMINA_BROWSER。');
const extracted=await build({root,configFile:false,publicDir:false,base:'./',logLevel:'error',
 define:{__LUMINA_VERSION_CODE__:'1'},build:{write:false,minify:true}});
const files=new Map(extracted.output.map(o=>['/'+o.fileName,o.type==='chunk'?o.code:o.source]));
const sourcePages=new Set(),all=new Set(),titles=new Set(),subtitles=new Set(),manifests=new Map();
const hash=b=>createHash('sha256').update(b).digest('hex');
{
 assert.deepEqual(fs.readdirSync(catalogue).sort(),[...ids].sort());
 for(const id of ids){
  const folder=path.join(catalogue,id),m=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json'),'utf8'));
  assert.equal(m.id,id);assert.ok(m.photos.length>=3&&m.photos.length<=6,id);
  assert.ok(m.title&&m.subtitle&&m.intro&&m.ending&&m.signature,id);
  assert.ok(!titles.has(m.title)&&!subtitles.has(m.subtitle),id);titles.add(m.title);subtitles.add(m.subtitle);
  assert.ok(Number.isInteger(m.cover)&&m.photos[m.cover]);
  for(const p of m.photos){
   assert.match(p.file,/^[A-Za-z0-9_-]+\.(webp|jpe?g)$/);assert.ok(p.title&&p.caption&&p.author&&p.workTitle&&p.license,id);
   assert.match(p.license,/^(CC0 1\.0|CC BY 2\.0|Public domain(?: \(NASA\))?)$/i);
   for(const key of ['sourceUrl','licenseUrl','authorUrl','originalUrl'])if(key==='sourceUrl'||key==='licenseUrl'||p[key]){
    const u=new URL(p[key]);assert.equal(u.protocol,'https:');assert.ok(!u.username&&!u.password);
    assert.ok(!u.hostname.endsWith('.invalid')&&!/TEST|Synthetic/i.test(p.author+p.license));
   }
   assert.ok(!sourcePages.has(p.sourceUrl),'Duplicate source page '+id);sourcePages.add(p.sourceUrl);
   const data=fs.readFileSync(path.join(folder,p.file)),h=hash(data);
   for(const marker of ['EXIF','Exif\0\0','GPSLatitude','<x:xmpmeta'])assert.ok(!data.includes(marker),'Unexpected photo metadata '+id);assert.ok(!all.has(h),'Repeated still '+id+' '+p.file);all.add(h);
   assert.ok(data.length<=1800*1024,'Oversize: '+id);
  }
  manifests.set(id,m);
 }
 console.log('Catalogue',titles.size,'titles;',all.size,'distinct images;','actual editions');
}
const browser=await chromium.launch({executablePath:browserPath,headless:true,args:['--disable-background-networking']});
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function snapshot(page){
 return page.evaluate(async()=>{
  const albums=await new Promise((ok,bad)=>{const q=indexedDB.open('lumina-atelier',1);q.onerror=()=>bad(q.error);q.onsuccess=()=>{
   const db=q.result,r=db.transaction('albums').objectStore('albums').getAll();r.onsuccess=()=>{db.close();ok(r.result)};r.onerror=()=>bad(r.error);
  }});
  const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v))))).join('.');
  return {albums:await digest(albums),local:await digest({...localStorage}),writes:window.audit.slice()};
 });
}
async function waitShell(page){
 await page.locator('.theme-card').first().waitFor();
 assert.deepEqual(await page.locator('.theme-card').evaluateAll(a=>a.map(x=>x.dataset.theme)),ids);
 assert.equal(await page.locator('[data-open-sample]').count(),ids.length,'需给每一款提供一键看成品入口');
}
async function run(width){
 const context=await browser.newContext({hasTouch:width===390,viewport:{width,height:width<600?846:850},reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:false});
 const errors=[],outside=[],downloads=[],requested=[];
 let broken=false;
 await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin){outside.push(u.origin);return route.abort()}
   if(u.pathname==='/seed')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>test</title>'});
   const rel=u.pathname==='/'?'/index.html':u.pathname;
   const data=files.get(rel);if(data===undefined){errors.push('unknown asset '+rel);return route.abort()}
   const img=/\.(webp|jpe?g)$/i.test(rel);
   if(img){requested.push(rel);if(broken)return route.fulfill({status:503,body:'offline'});}
   const contentType=img?(rel.endsWith('webp')?'image/webp':'image/jpeg'):rel.endsWith('js')?'text/javascript':rel.endsWith('css')?'text/css':'text/html';
   return route.fulfill({body:typeof data==='string'?data:Buffer.from(data),contentType});
 });
 const p=await context.newPage();p.setDefaultTimeout(8500);p.on('pageerror',e=>errors.push(e.message));p.on('download',d=>downloads.push(d.suggestedFilename()));
 await p.goto(origin+'/seed');
 await p.evaluate(async theme=>{
  const c=document.createElement('canvas');c.width=80;c.height=60;c.getContext('2d').fillRect(0,0,80,60);const src=c.toDataURL();
  const a={id:'existing-synthetic',name:'PRIVATE_MARKER',theme,coverId:'only',updatedAt:1700000000000,
   story:{title:'PRIVATE_MARKER',subtitle:'',nameA:'',nameB:'',signature:'',startDate:'',eventDate:'',location:'',from:'',to:'',intro:'',ending:'',weather:'',institution:'',honor:'',serialNo:'',lock:false,password:'',hint:''},
   photos:[{id:'only',title:'PRIVATE_MARKER',date:'',caption:'',place:'',secret:'',src,thumb:src,width:80,height:60,color:'#112233',camera:{model:'',focal:'',aperture:'',shutter:'',iso:'',note:''}}],
   atmosphere:{filter:'original',font:'serif',accent:'',grain:false,music:'off',audio:'',audioName:'',effect:'none',slideshow:true}};
  localStorage.setItem('lumina-active',a.id);
  await new Promise((ok,bad)=>{const req=indexedDB.open('lumina-atelier',1);req.onupgradeneeded=()=>req.result.createObjectStore('albums',{keyPath:'id'});req.onerror=()=>bad(req.error);req.onsuccess=()=>{
    const tx=req.result.transaction('albums','readwrite');tx.objectStore('albums').put(a);tx.oncomplete=()=>{req.result.close();ok()};tx.onerror=()=>bad(tx.error)}});
 },legacy[width<600?1:0]);
 await p.addInitScript(()=>{
  if(window!==top)return;
  window.audit=[];
  for(const [proto,names] of [[IDBObjectStore.prototype,['put','add','delete','clear']],[Storage.prototype,['setItem','clear','removeItem']]])for(const key of names){
    const native=proto[key];proto[key]=function(...args){window.audit.push(key);return native.apply(this,args)};
  }
 });
 await p.goto(origin);await waitShell(p);
 await p.locator('.theme-legacy').waitFor();
 if(process.env.LUMINA_SAMPLE_PROOFS)await p.locator('.theme-grid').screenshot({path:path.join(process.env.LUMINA_SAMPLE_PROOFS,'shelf-'+width+'.jpg'),quality:88});
 const before=await snapshot(p);assert.equal(requested.length,0,'读者尚未选样册，不应预取全尺寸照片');
 const d=p.locator('.sample-room[open]'),frame=d.frameLocator('iframe');
 const trigger=id=>p.locator('[data-open-sample="'+id+'"]');

 const journeyIds=['night-radio','mist-notebook','travel-passport','field-atlas'];
 const route=p.locator('[data-trip-collection]');
 assert.equal(await route.count(),1,'旅行集合需从全部方案直接进入');
 await route.click();
 assert.deepEqual(await p.locator('.theme-card').evaluateAll(xs=>xs.map(el=>el.dataset.theme)),journeyIds);
 assert.equal(await p.locator('.trip-choice').count(),4);
 const proof=process.env.LUMINA_SAMPLE_PROOFS;
 if(proof)await p.locator('.theme-grid').screenshot({path:path.join(proof,'journey-shelf-'+width+'.jpg'),quality:92});
 await trigger('night-radio').click();
 for(const id of journeyIds){
  await frame.locator('body.theme-'+id).waitFor({state:'attached'});
  assert.equal(await d.getAttribute('data-sample'),id);
  if(id==='night-radio'||id==='mist-notebook'){
   const m=manifests.get(id);assert.equal(m.photos.length,6);
   for(const scene of [0,1,2]){
    await frame.locator('[data-trip-go]').nth(scene).click();
    const act=frame.locator('[data-trip-scene]:visible');
    assert.equal(await act.count(),1);
    assert.equal(await act.getAttribute('data-trip-scene'),String(scene));
    assert.deepEqual(await act.locator('[data-picture]').evaluateAll(els=>els.map(x=>+x.dataset.picture)),[2*scene,2*scene+1]);
    assert.ok(await act.evaluate(node=>node.scrollWidth<=node.clientWidth+3),'Scene overflows: '+id+' '+width);
    if(width===390){
      const cropped=await act.locator('.view-glyph').evaluateAll(nodes=>nodes.filter(icon=>{
        const s=icon.getBoundingClientRect(),frame=icon.closest('button');
        if(s.top<0||s.bottom>icon.ownerDocument.documentElement.clientHeight)return false;
        return [[.19,.19],[.81,.19],[.19,.81],[.81,.81]].some(([x,y])=>
          !frame.contains(icon.ownerDocument.elementFromPoint(s.left+x*s.width,s.top+y*s.height)));
      }).length);
      assert.equal(cropped,0,'放大图标应完整留在取景框内 '+id+' 0'+(scene+1));
    }
    if(proof){
     await frame.locator('body').evaluate(async n=>{
       await n.ownerDocument.fonts.ready;
       await Promise.all([...n.querySelectorAll('[data-picture]')].map(img=>img.decode()));
       await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
     });
     await p.screenshot({path:path.join(proof,id+'-act-'+scene+'-'+width+'.png'),animations:'disabled'});
    }
   }
  }
  await button(d,'下一套样册').click();
 }
 await frame.locator('body.theme-night-radio').waitFor({state:'attached'});
 await button(d,'返回工作台').click();
 await d.waitFor({state:'detached'});assert.deepEqual(await snapshot(p),before);
 await button(p,'全部').click();await waitShell(p);
 console.log('旅行纪实：4 套连续翻阅、6 幕真实构图和只读状态通过',width);
 for(const [i,id] of ids.entries()){
  const m=manifests.get(id);
  await trigger(id).click();await d.waitFor();
  await frame.locator('body.theme-'+id).waitFor({state:'attached'});
  assert.equal(await d.getAttribute('data-sample'),id);assert.ok((await d.innerText()).includes(m.title));
  assert.ok(!((await d.locator('iframe').getAttribute('srcdoc')).includes('PRIVATE_MARKER')));
  const raw=await frame.locator('#album-data').evaluate(n=>JSON.parse(n.textContent).photos.map(p=>({title:p.title,caption:p.caption,src:p.src.slice(0,18)})));
  assert.deepEqual(raw.map(p=>p.title),m.photos.map(p=>p.title));assert.ok(raw.every(x=>x.src.startsWith('data:image/')));
  assert.deepEqual(raw.map(p=>p.caption),m.photos.map(p=>p.caption));
  assert.ok(await d.evaluate(x=>x.scrollWidth<=x.clientWidth+2),'dialog overflows: '+id);
  assert.ok(await frame.locator('body').evaluate(x=>x.ownerDocument.documentElement.scrollWidth<=x.ownerDocument.documentElement.clientWidth+3),'iframe overflows: '+id);
  if(id==='wedding-cinema' && width<=430){
    const visible=await frame.locator('.cinema-hero>.cover-art').evaluate(async image=>{
      await image.decode();
      const [x]=getComputedStyle(image).objectPosition.split(' ').map(n=>parseFloat(n)/100);
      const natural=image.naturalWidth*Math.max(image.width/image.naturalWidth,image.height/image.naturalHeight);
      const dx=(natural-image.width)*x;
      return [.65,.88].map(p=>(p*natural-dx)/image.width);
    });
    assert.ok(visible[0]>.08&&visible[1]<.97,'Both wedding subjects must fit the portrait crop: '+JSON.stringify(visible));
  }

  if(id==='oriental-romance'){
    await frame.locator('[data-curtain-open]').click();
    await frame.locator('[data-curtain].is-open').waitFor({state:'attached'});
    if(width<=430){
      const pos=await frame.locator('.red-frame>.album-photo').evaluate(img=>{
        const k=parseFloat(getComputedStyle(img).objectPosition)/100;
        const nw=img.naturalWidth*Math.max(img.width/img.naturalWidth,img.height/img.naturalHeight);
        return (.31*nw-(nw-img.width)*k)/img.width;
      });
      assert.ok(pos>.18&&pos<.82,'The figure in the sedan chair must be visible.');
    }
  }
  if(id==='comic-studio')await frame.locator('[data-comic-all]').click();

  if(process.env.LUMINA_SAMPLE_PROOFS){
    await frame.locator('body').evaluate(async body=>{
      await body.ownerDocument.fonts.ready;
      const imgs=[...body.querySelectorAll('img[src]')];
      await Promise.all(imgs.map(i=>i.decode().catch(()=>{})));
      await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    });
    await p.waitForTimeout(230);
  }
  if(process.env.LUMINA_SAMPLE_PROOFS)await p.screenshot({path:path.join(process.env.LUMINA_SAMPLE_PROOFS,id+'-'+width+'.jpg'),quality:83,animations:'disabled'});

  assert.ok((await d.locator('.sample-info').innerText()).includes('公开图库'),id+' missing context');
  if(['wedding-cinema','oriental-romance','graduation-diploma'].includes(id)){
   assert.match(await d.locator('.sample-info').innerText(),/人名与对白为演示情节/);
  }
  const byline=d.locator('.sample-by');
  assert.ok((await byline.innerText()).includes(m.photos[m.cover].author),'cover attribution '+id);
  await byline.click();await d.locator('[data-photo-credit]').nth(m.cover).waitFor();
  await button(d,'查看画册').click();
  await button(d,'看样片').click();
  const movie=p.locator('dialog[data-film-sample="yes"][open]');
  await movie.waitFor();assert.equal(await movie.locator('[data-format],.film-playback').count(),0);
  assert.equal(await movie.getByRole('button',{name:/保存|生成|下载/}).count(),0);
  assert.equal(await movie.locator('.sample-title strong').textContent(),m.title);
  assert.ok(!((await movie.innerText()).includes('PRIVATE_MARKER')));
  await movie.locator('.film-monitor canvas').waitFor();
  await p.waitForFunction(()=>Number(document.querySelector('[data-film-sample] canvas')?.dataset.time)>.1);
  await button(movie,'暂停预览').click();
  const scrub=movie.getByLabel('浏览分镜');
  const duration=Number(await scrub.getAttribute('max'));
  assert.ok(duration>=8 && duration<65,id+' duration '+duration);
  if(width<600)await movie.getByLabel('短片画幅').selectOption('portrait');
  else await movie.getByLabel('短片画幅').selectOption('landscape');
  const ask=async t=>{
   const seconds=Math.round(t*20)/20;
   await scrub.fill(String(seconds));
   await p.waitForFunction(n=>Math.abs(Number(document.querySelector('[data-film-sample] canvas')?.dataset.time)-n)<.07,seconds);
   return await scrub.getAttribute('aria-valuetext');
  };
  if(id==='night-radio'||id==='mist-notebook'){
    const labels=['第一幕','第二幕','第三幕'];
    for(const [j,fraction] of [.15,.27,.395,.51,.67,.815].entries()){
      const label=await ask(duration*fraction);
      assert.ok(label.startsWith(labels[Math.floor(j/2)]+' · '+m.photos[j].title+' '),id+' wrong act or photo '+label);
    }
  }
  const mid=await ask(duration*.43);
  const prefix=id==='night-radio'||id==='mist-notebook'?'第二幕 · ':'';
  assert.ok(m.photos.some(row=>mid.startsWith(prefix+row.title+' ')),id+' unexpected shot '+mid);
  assert.ok(await movie.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'film overflow: '+id);
  if(process.env.LUMINA_SAMPLE_PROOFS)await movie.locator('.film-monitor canvas').screenshot({path:path.join(process.env.LUMINA_SAMPLE_PROOFS,'film-'+id+'-'+width+'.jpg'),quality:82});
  const end=await ask(duration-.6);
  assert.ok(end.startsWith('落款'),id+' ending '+end);
  if(m.photos.some(row=>row.license.startsWith('CC BY ')))assert.match(end,/图像鸣谢/,'CC BY credits '+id);
  if(i===1)await p.keyboard.press('Escape');else await button(movie,'返回样册').click();await movie.waitFor({state:'detached'});await d.waitFor();
  assert.ok(await d.locator('iframe').isVisible());
  console.log('Verified',width,id,m.photos.length,duration,mid);

  await button(d,'照片与署名').click();
  assert.equal(await d.locator('[data-photo-credit]').count(),m.photos.length);
  for(const [j,row] of m.photos.entries()){
    const card=d.locator('[data-photo-credit]').nth(j);assert.ok((await card.innerText()).includes(row.author));
    assert.ok((await card.innerText()).includes(row.workTitle),id+' work title');
    const links=await card.locator('a').evaluateAll(el=>el.map(x=>x.href));
    assert.ok([row.sourceUrl,row.licenseUrl].every(u=>links.includes(new URL(u).href)),id);
  }
  await button(d,'查看画册').click();
  if(i===0){await button(d,'下一套样册').click();await frame.locator('body.theme-'+ids[1]).waitFor({state:'attached'});await button(d,'上一套样册').click();await frame.locator('body.theme-'+id).waitFor({state:'attached'});}
  if(i===1)await p.keyboard.press('Escape');else await button(d,'返回工作台').click();
  await d.waitFor({state:'detached'});assert.deepEqual(await snapshot(p),before,'样册不能持久化或修改当前作品');
  if(i===0||i===ids.length-1)console.log(width,id,'checked');
 }

 // Hold an outstanding response while navigating and closing. Never show an
 // earlier selection, reopen a modal, or apply an album if a read finishes late.
 // Pause the resolved fetch, not the server route; Chromium may have already
 // cancelled that route when a user switches books.
 await p.evaluate(()=>{
   const native=window.fetch;
   const gate=new Promise(done=>{window.releaseSampleRead=done});
   window.fetch=async function(resource,init){
     const pending=native.call(this,resource,init);
     if(!/\.(webp|jpe?g)(\?.*)?$/.test(String(resource)))return pending;
     window.fetch=native;
     const bytes=await (await pending).arrayBuffer();
     window.pausedSampleRead=true;await gate;
     return new Response(bytes,{headers:{'Content-Type':'image/webp'}});
   };
 });
 await trigger(ids[0]).click();await p.waitForFunction(()=>window.pausedSampleRead===true);
 await button(d,'下一套样册').click();
 await frame.locator('body.theme-'+ids[1]).waitFor({state:'attached'});
 await button(d,'返回工作台').click();await p.evaluate(()=>window.releaseSampleRead());
 await d.waitFor({state:'detached'});assert.deepEqual(await snapshot(p),before);

 broken=true;await trigger(ids[0]).click();await d.getByRole('alert').waitFor();assert.equal(await d.locator('iframe').count(),0);
 broken=false;await button(d,'重新载入').click();await frame.locator('body.theme-'+ids[0]).waitFor({state:'attached'});
 await button(d,'返回工作台').click();await d.waitFor({state:'detached'});
 await p.waitForTimeout(720);assert.deepEqual(await snapshot(p),before);
 assert.deepEqual([errors,outside,downloads],[[],[],[]]);
 await p.reload();await waitShell(p);assert.equal(await d.count(),0);await p.locator('.theme-legacy').waitFor();
 console.log(width,'all 19 true renderers, credits, clean storage, retry & offline passed',requested.length,'local still reads');
 await context.close();
}
try{await run(1380);await run(390)}finally{await browser.close()}
