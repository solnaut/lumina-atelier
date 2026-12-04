import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { chromium } from 'playwright-core';

const browserPath = [
  process.env.LUMINA_BROWSER,
  process.env.ProgramFiles && path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(file => file && existsSync(file));
const screenshots = process.env.LUMINA_SCREENSHOT_DIR;
const fileURL = file => pathToFileURL(file).href;
const downloadBuffer = async download => readFile(await download.path());
const check = async (page, selector, value) => page.waitForFunction(
  ({selector,value}) => document.querySelector(selector)?.textContent?.includes(value),{selector,value}
);
const shown = (page,selector) => page.locator(selector).waitFor({state:'visible'});
const attrs = async (page,selector,attribute,value) => page.waitForFunction(
  ({selector,attribute,value}) => document.querySelector(selector)?.getAttribute(attribute) === value,{selector,attribute,value}
);
const shot = async (page,name) => {
  if (screenshots) await page.screenshot({path:path.join(screenshots,name + '.png'),animations:'disabled'});
};

async function touchDrag(page, x, y, dx, dy) {
  const protocol = await page.context().newCDPSession(page);
  const input = (type, touchPoints) => protocol.send('Input.dispatchTouchEvent', {type,touchPoints});
  try {
    await input('touchStart', [{x,y}]);
    for (let i=1; i<=5; i++) await input('touchMove', [{x:x+dx*i/5,y:y+dy*i/5}]);
    await input('touchEnd', []);
  } finally { await protocol.detach(); }
}

function exifJPEG() {
  const art=createCanvas(2400,900);
  const ctx=art.getContext('2d'), gradient=ctx.createLinearGradient(0,0,2400,900);
  gradient.addColorStop(0,'#5a735f'); gradient.addColorStop(1,'#cc9766');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,2400,900);
  const jpeg=art.encodeSync('jpeg',85), tiff=Buffer.alloc(218);
  tiff.write('II');tiff.writeUInt16LE(42,2);tiff.writeUInt32LE(8,4);
  const entry=(offset,tag,type,count,value) => {
    tiff.writeUInt16LE(tag,offset);tiff.writeUInt16LE(type,offset+2);
    tiff.writeUInt32LE(count,offset+4);tiff.writeUInt32LE(value,offset+8);
  };
  tiff.writeUInt16LE(2,8);
  entry(10,0x0110,2,10,135);tiff.write('Lumina 35\0',135);
  entry(22,0x8769,4,1,44);
  tiff.writeUInt16LE(5,44);
  entry(46,0x829a,5,1,160);tiff.writeUInt32LE(1,160);tiff.writeUInt32LE(125,164);
  entry(58,0x829d,5,1,168);tiff.writeUInt32LE(28,168);tiff.writeUInt32LE(10,172);
  entry(70,0x8827,3,1,200);
  entry(82,0x9003,2,20,176);tiff.write('2026:02:04 14:35:02\0',176);
  entry(94,0x920a,5,1,196);tiff.writeUInt32LE(35,196);tiff.writeUInt32LE(1,200);
  const app=Buffer.from([255,225,0,0]);app.writeUInt16BE(2+6+tiff.length,2);
  return Buffer.concat([jpeg.subarray(0,2),app,Buffer.from('Exif\0\0'),tiff,jpeg.subarray(2)]);
}
function wave() {
  const pcm=Buffer.alloc(44+1600);
  pcm.write('RIFF');pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8);
  pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);
  pcm.writeUInt32LE(8000,24);pcm.writeUInt32LE(16000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);
  pcm.write('data',36);pcm.writeUInt32LE(1600,40);
  return pcm;
}

async function fileTests(context, {allFiles,secureFile,demos}) {
  const page=await context.newPage();
  const live = [];
  page.on('request',request => { if (/^https?:/i.test(request.url())) live.push(request.url()); });
  const errors=[];
  page.on('pageerror',error => errors.push(error.message));
  page.on('console',message=>{ if (message.type()==='error') errors.push(message.text()); });
  await context.setOffline(true);
  for (const [id, file] of allFiles) {
    await page.setViewportSize({width:1280,height:880});
    await page.goto(fileURL(file));
    await check(page,'h1','暮春之约');
    await page.waitForFunction(() => [...document.images].some(image=>image.complete && image.naturalWidth>0));
    await shot(page,id);
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth + 1);
    if (id==='wedding-cinema') {
      await page.locator('[data-envelope]').click();
      await shown(page,'[data-envelope-letter]');
      await page.locator('[data-open-photo]').first().click();
      await shown(page,'dialog[open]');
      await check(page,'[data-view-camera]','焦段');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Escape');
    } else if (id==='oriental-romance') {
      await page.locator('[data-curtain-open]').click();
      await shown(page,'[data-curtain].is-open');
    } else if (id==='polaroid-desk') {
      await page.locator('[data-desk-layout="grid"]').click();
      await attrs(page,'[data-desk-layout="grid"]','aria-pressed','true');
      await page.locator('.instant-front').first().click();
      await shown(page,'.instant.flipped');
      await page.locator('.instant-back').first().click();
      const first=page.locator('.instant-front').first();
      const box=await first.boundingBox(), tile=page.locator('[data-instant]').first();
      const before=await tile.evaluate(el=>el.style.getPropertyValue('--x'));
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width/2+62,box.y+box.height/2+24,{steps:8});
      await page.mouse.up();
      assert.notEqual(await tile.evaluate(el=>el.style.getPropertyValue('--x')),before);
      await page.locator('[data-desk-layout="grid"]').click();
      await first.scrollIntoViewIfNeeded();
      const touchBox=await first.boundingBox();
      const touchStart=await tile.evaluate(el=>el.style.getPropertyValue('--x'));
      await touchDrag(page,touchBox.x+touchBox.width/2,touchBox.y+touchBox.height/2,45,12);
      assert.notEqual(await tile.evaluate(el=>el.style.getPropertyValue('--x')),touchStart);
      await page.locator('[data-desk-layout="scatter"]').click();
      await attrs(page,'[data-desk-layout="scatter"]','aria-pressed','true');
    } else if (id==='editorial-gallery') {
      await page.locator('[data-gallery]').dispatchEvent('wheel',{deltaY:380,bubbles:true,cancelable:true});
      await page.waitForFunction(() => document.querySelector('[data-gallery]').scrollLeft > 30);
      await page.waitForFunction(() => document.querySelector('[data-gallery-current]').textContent !== 'I');
      await page.locator('[data-gallery-step="-1"]').click();
      await check(page,'[data-gallery-current]','I');
    } else if (id==='orbit-3d') {
      await page.locator('[data-orbit]').focus();
      await page.keyboard.press('ArrowRight');
      await check(page,'[data-orbit-number]','02');
      await page.locator('[data-orbit]').dispatchEvent('wheel',{deltaY:100,bubbles:true,cancelable:true});
      await page.waitForFunction(() => document.querySelector('[data-orbit-number]').textContent !== '02');
      const number=await page.locator('[data-orbit-number]').textContent();
      await page.locator('[data-orbit-auto]').click();
      await attrs(page,'[data-orbit-auto]','aria-pressed','true');
      await page.waitForFunction(number => document.querySelector('[data-orbit-number]').textContent!==number,number);
      await page.locator('[data-orbit-auto]').click();
    } else if (id==='film-darkroom') {
      await page.locator('[data-film-mode="sheet"]').click();
      await attrs(page,'[data-film]','data-mode','sheet');
      await page.locator('[data-film-mode="strip"]').click();
      await attrs(page,'[data-film]','data-mode','strip');
    } else if (id==='pocket-memory-os') {
      await shot(page,'pocket-mobile');
      const lock=page.locator('[data-phone-lock]');
      await lock.scrollIntoViewIfNeeded();
      const screen=await lock.boundingBox();
      await touchDrag(page,screen.x+screen.width/2,screen.y+screen.height*.66,0,-82);
      await shown(page,'[data-phone-home]');
      for (const [app,label] of [['album','相册'],['letter','情书信箱'],['dates','纪念日'],['music','音乐盒']]) {
        await page.locator('[data-phone-app="'+app+'"]').click();
        await check(page,'[data-phone-label]',label);
        await shown(page,'[data-phone-page="'+app+'"]');
        if (app==='album') {
          await page.locator('[data-phone-page="album"] [data-open-photo]').first().click();
          await shown(page,'dialog[open]');
          await page.locator('[data-view-close]').click();
        }
        if (app==='music') {
          for (const scene of ['box','piano','sea']) {
            const target='[data-sound-scene="'+scene+'"]';
            await page.locator(target).click();
            await attrs(page,target,'aria-pressed','true');
          }
          await page.locator('[data-sound-scene="sea"]').click();
          await attrs(page,'[data-sound-scene="sea"]','aria-pressed','false');
          assert.equal(await page.locator('[data-audio-status]').isVisible(),false);
        }
        await page.locator('[data-phone-back]').click();
      }
    } else if (id==='vintage-gazette') {
      await page.locator('[data-ink-button]').click();
      await attrs(page,'[data-gazette]','data-ink','color');
      await page.locator('[data-ink-button]').click();
      await attrs(page,'[data-gazette]','data-ink','mono');
    }
  }
  await page.goto(fileURL(secureFile));
  await shown(page,'[data-gate]');
  await page.locator('input[type=password]').fill('9999');
  await page.locator('button[type=submit]').click();
  await check(page,'output','密码不匹配');
  await page.locator('input[type=password]').fill('0418');
  await page.locator('button[type=submit]').click();
  await check(page,'#album h1','暮春之约');
  for (const {file} of demos) {
    await page.goto(fileURL(file));
    await shown(page,'#album h1');
    await page.waitForFunction(() => [...document.images].some(image=>image.complete && image.naturalWidth>0));
  }
  assert.deepEqual(live,[],'离线样本不应发起 HTTP 请求');
  assert.deepEqual(errors,[],'离线样本不应有浏览器错误');
}

async function studioTests(context,url) {
  await context.addInitScript(() => {
    const open=window.open;
    window.open=(...args)=>{
      const popup=open.apply(window,args);
      if (popup && !args[0]) popup.print=()=>{popup.document.documentElement.dataset.printReady='true';};
      return popup;
    };
  });
  const page=await context.newPage(), errors=[],outside=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{ if (message.type()==='error') errors.push(message.text()); });
  page.on('request',request=>{
    if (/^https?:/i.test(request.url()) && !request.url().startsWith(url)) outside.push(request.url());
  });
  await page.goto(url);
  const frame=page.frameLocator('iframe');
  await frame.locator('h1').waitFor();
  assert.equal(await frame.locator('h1').textContent(),'暮春之约');
  await shot(page,'workbench');
  await page.getByRole('button',{name:'手机',exact:true}).click();
  assert.equal(Math.round((await page.locator('iframe').boundingBox()).width),390);
  await page.getByRole('button',{name:'桌面',exact:true}).click();
  await page.locator('.category-filters').getByRole('button',{name:'旅行纪实'}).click();
  assert.equal(await page.locator('.theme-card').count(),1);
  await page.locator('.category-filters').getByRole('button',{name:'全部'}).click();
  assert.equal(await page.locator('.theme-card').count(),10);
  await page.getByRole('button',{name:'导出作品',exact:true}).click();
  await page.getByLabel('图像画质').selectOption('original');
  const exported = await Promise.all([
    page.waitForEvent('download'), page.getByRole('button',{name:'下载互动网页'}).click(),
  ]);
  const exact=(await downloadBuffer(exported[0])).toString('utf8');
  assert.equal(exact,await page.locator('iframe').getAttribute('srcdoc'));

  await page.getByRole('button',{name:'故事',exact:true}).click();
  await page.getByLabel('画册标题').fill('重开保留的画册');
  await check(page,'.save-state','已保存至本机');
  await page.reload();
  assert.equal(await frame.locator('h1').textContent(),'重开保留的画册');

  await page.getByRole('button',{name:'打开本地作品库'}).click();
  await page.getByRole('button',{name:/阿那亚的夏末海风/}).click();
  await frame.locator('.ticket').waitFor();
  await page.getByRole('button',{name:'照片',exact:true}).click();
  await page.locator('.photo-panel input[type=file]').setInputFiles({name:'EXIF测试.jpg',mimeType:'image/jpeg',buffer:exifJPEG()});
  await page.waitForFunction(() => document.querySelectorAll('.photo-row').length===6);
  assert.equal(await page.getByLabel('拍摄日期').inputValue(),'2026-02-04T14:35:02');
  await page.locator('.camera-details summary').click();
  assert.equal(await page.getByLabel('机型').inputValue(),'Lumina 35');
  assert.equal(await page.getByLabel('焦段').inputValue(),'35 mm');
  assert.equal(await page.getByLabel('快门').inputValue(),'1/125 s');
  assert.equal(await page.getByLabel('ISO',{exact:true}).inputValue(),'200');
  await page.getByRole('button',{name:'按时间排序'}).click();
  assert.match(await page.locator('.photo-row').first().textContent(),/EXIF测试/);
  await page.locator('.photo-row').first().getByRole('button',{name:'设为封面'}).click();

  await page.getByRole('button',{name:'氛围',exact:true}).click();
  await page.getByRole('button',{name:'提取封面主色'}).click();
  await page.locator('input[accept=".mp3,.m4a,.ogg,.wav"]').setInputFiles({name:'微风.wav',mimeType:'audio/wav',buffer:wave()});
  await page.waitForFunction(() => document.querySelector('.sound-upload')?.textContent.includes('微风.wav'));
  await frame.locator('[data-audio-toggle]').click();
  await frame.locator('[data-audio-toggle][aria-pressed="true"]').waitFor();

  await page.getByRole('button',{name:'故事',exact:true}).click();
  await page.getByRole('switch',{name:'开启纪念日彩蛋锁'}).check();
  await page.getByLabel('纪念日密码').fill('0823');
  await frame.locator('[data-gate]').waitFor();
  await frame.locator('input[type=password]').fill('0823');
  await frame.locator('button[type=submit]').click();
  await frame.locator('.ticket').waitFor();

  const openExport=()=>page.getByRole('button',{name:'导出作品',exact:true}).click();
  await openExport();
  await page.getByRole('button',{name:/工程包/}).click();
  const [project] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'下载工程包'}).click()]);
  const data=await downloadBuffer(project);
  const decoded=JSON.parse(data);
  assert.equal(decoded.album.photos[0].width,2200);
  assert.equal(decoded.album.story.password,'0823');
  await page.getByRole('button',{name:'打开本地作品库'}).click();
  await page.locator('.library-modal input[type=file]').setInputFiles({name:'旅程.lumina.json',mimeType:'application/json',buffer:data});
  await page.waitForFunction(() => !document.querySelector('.library-modal'));
  await frame.locator('[data-gate]').waitFor();

  for (const layout of ['classic','instant','film']) {
    await openExport();
    await page.getByRole('button',{name:/高清海报/}).click();
    await page.getByLabel('海报版式').selectOption(layout);
    const [poster]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'下载高清海报'}).click()]);
    const png=await downloadBuffer(poster);
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),2000);
    assert.ok(png.readUInt32BE(20)>1000);
    for(let i=8;i+12<=png.length;){
      const length=png.readUInt32BE(i),name=png.subarray(i+4,i+8).toString();
      assert.ok(!['tEXt','zTXt','iTXt','eXIf'].includes(name));
      i+=12+length;
    }
  }

  await openExport();
  await page.getByRole('button',{name:/纪念画册/}).click();
  const [print]=await Promise.all([page.waitForEvent('popup'),page.getByRole('button',{name:'打开打印画册'}).click()]);
  await print.locator('html[data-print-ready="true"]').waitFor();
  assert.equal(await print.locator('.page').count(),decoded.album.photos.length+2);
  const pdf = await print.pdf({printBackground:true,preferCSSPageSize:true});
  assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,decoded.album.photos.length+2);
  await print.close();
  await page.getByRole('button',{name:'打开本地作品库'}).click();
  await page.getByRole('button',{name:/复制 阿那亚/}).first().click();
  await page.getByRole('button',{name:'打开本地作品库'}).click();
  await page.getByRole('button',{name:/重命名 .*副本/}).click();
  await page.getByLabel('作品名称').fill('工作流核验副本');
  await page.getByRole('button',{name:'保存名称'}).click();
  await page.getByRole('button',{name:'删除 工作流核验副本'}).click();
  await page.getByRole('button',{name:'确认删除'}).click();
  await page.getByRole('button',{name:'空白作品'}).click();
  await frame.locator('.empty-chapter').waitFor();
  assert.equal(await frame.locator('h1').textContent(),'未命名画册');
  assert.deepEqual(outside,[]);
  assert.deepEqual(errors,[]);
}

export async function checkBrowser(input) {
  if (screenshots) await mkdir(screenshots,{recursive:true});
  const browser=await chromium.launch({executablePath:browserPath,headless:true,args:['--disable-background-networking','--no-first-run']});
  try {
    const files=await browser.newContext({viewport:{width:1280,height:880},hasTouch:true,reducedMotion:'reduce'});
    files.setDefaultTimeout(9000);
    await fileTests(files,input);
    await files.close();
    console.log('浏览器离线通过 10 套桌面/手机布局、主题互动、密码锁和 2 个 file:// 成品');
    const studio=await browser.newContext({viewport:{width:1440,height:930},acceptDownloads:true,reducedMotion:'reduce'});
    studio.setDefaultTimeout(10000);
    await studioTests(studio,input.url);
    await studio.close();
    console.log('工作台通过作品库、自动保存、EXIF/2200 px、音频、预览一致性、三种 PNG、A4 打印和工程包往返');
  } finally { await browser.close(); }
}
