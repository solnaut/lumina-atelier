import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';

const featured = ['photo-duet','comic-studio','field-atlas'];
const classic = ['orbit-3d','honor-certificate'];

// Synthetic landscape, portrait and panorama. No imported library or user media.
function fixture(theme) {
  const places = [' 松林 ','河湾','松林','  ','河湾'];
  const photos = [[560,360],[550,360],[260,420],[640,310],[300,390]].map(([width,height],i) => {
    const canvas = createCanvas(width,height), c = canvas.getContext('2d');
    c.fillStyle = ['#bcd7ca','#67869e','#f1c598','#eb9682','#b7c9ec'][i];
    c.fillRect(0,0,width,height);
    c.fillStyle = '#ffe6a6';
    c.beginPath(); c.arc(width*(.23+i*.12),height*.32,height*.13,0,2*Math.PI); c.fill();
    c.fillStyle = i%2?'#31425a':'#2d5e58';
    c.beginPath(); c.moveTo(0,height*.85); c.lineTo(width*.65,height*.46);
    c.lineTo(width,height*.68); c.lineTo(width,height); c.lineTo(0,height); c.fill();
    const src = canvas.toDataURL('image/png');
    return {id:'frame-'+i,src,width,height,place:places[i],title:'镜头 '+(i+1),
      date:'2026-09-0'+(i+1),caption:i===2?'长文'.repeat(180):'改天再来，看看这里的风。'};
  });
  return {format:'lumina-project',version:1,album:{
    name:'沿岸日记',theme,photos,coverId:'frame-1',
    story:{title:'沿岸的五天',subtitle:'走到海边，再走回来',intro:'记录几处停留。',ending:'下一站，回家。',signature:'旅人'},
    atmosphere:{music:'off',grain:false},
  }};
}

export async function checkCuratedModel({themes,projectJSON,importProject,compileAlbum}) {
  const ids = themes.map(theme => theme.id);
  assert.deepEqual(featured.filter(id => !ids.includes(id)),[],'三种叙事模板均须注册');
  assert.equal(new Set(ids).size,ids.length,'主题 ID 不得重叠');
  const restore = raw => importProject(new File([raw],'sample.lumina.json'));
  for (const id of [...featured,...classic]) {
    const album = await restore(JSON.stringify(fixture(id)));
    const reopened = await restore(projectJSON(album));
    assert.equal(reopened.theme,id);
    assert.equal(reopened.photos.findIndex(p=>p.id===reopened.coverId),1);
    const html = await compileAlbum(reopened);
    assert.ok(html.includes('class="theme-'+id+'"'));
    if (!featured.includes(id)) continue;
    if (id==='photo-duet') {
      assert.ok(html.includes('相隔 1 天'),'成对照片须显示由拍摄日期算出的间隔');
      const same = reopened.photos.slice(0,2).map(p=>({...p,date:'2026-02-14'}));
      assert.ok((await compileAlbum({...reopened,photos:same})).includes('同一天'));
      same[1].date = '';
      assert.ok(!(await compileAlbum({...reopened,photos:same})).includes('同一天'));
    }
    for (const n of [0,1,3,5]) {
      const shots = reopened.photos.slice(0,n);
      const rendered = await compileAlbum({...reopened,photos:shots});
      const indices = [...rendered.matchAll(/<img [^>]*data-picture="(\d+)"/g)].map(m=>Number(m[1]));
      assert.deepEqual([...new Set(indices)].sort((a,b)=>a-b),shots.map((_,i)=>i),id+' 不丢照片');
      if (n<2) assert.doesNotMatch(rendered,/<(?:input|button) [^>]*data-(?:duet-slider|comic-next|atlas-filter)/);
    }
  }
}

export async function checkCuratedBrowser(browser,url) {
  const page = await browser.newPage({viewport:{width:1280,height:880},acceptDownloads:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const frame = page.frameLocator('iframe');
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('request', r=>{ if (/^https?:/i.test(r.url()) && !r.url().startsWith(url)) errors.push(r.url()); });
  const click = name => page.getByRole('button',{name,exact:true}).click();
  const open = async data => {
    await click('打开本地作品库');
    await page.locator('.library-modal input[type=file]').setInputFiles({
      name:'sample.lumina.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data)),
    });
    await page.locator('.library-modal').waitFor({state:'hidden'});
    await frame.locator('body.theme-'+data.album.theme+' h1').waitFor();
  };
  const exportPage = async () => {
    await click('导出作品');
    await page.getByLabel('图像画质').selectOption('original');
    const [file] = await Promise.all([page.waitForEvent('download'),click('下载互动网页')]);
    const html = await readFile(await file.path(),'utf8');
    assert.equal(html===await page.locator('iframe').getAttribute('srcdoc'),true,'未加锁原画质 HTML 应与预览一致');
  };
  try {
    await page.goto(url);
    await page.locator('.theme-card').first().waitFor();
    const cards = await page.locator('.theme-card').evaluateAll(els=>els.map(el=>el.dataset.theme));
    assert.deepEqual(cards.slice(0,3),featured);
    assert.ok(classic.every(id=>!cards.includes(id)));
    await click('本期精选');
    assert.equal(await page.locator('.theme-card').count(),3);
    await open(fixture('photo-duet'));
    assert.equal(await frame.locator('[data-duet]').count(),2);
    const slider = frame.locator('[data-duet-slider]').first();
    await slider.scrollIntoViewIfNeeded();
    const box = await slider.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*.78,box.y+box.height/2,{steps:8});
    await page.mouse.up();
    const cut = Number(await slider.inputValue());
    assert.ok(cut>65 && cut<90,'拖动应改变分界线');
    await slider.press('ArrowLeft');
    assert.equal(Number(await slider.inputValue()),cut-1);
    await frame.locator('[data-duet-mode="split"]').first().click();
    assert.equal(await slider.isVisible(),false);
    await frame.locator('[data-duet-mode="slide"]').first().click();
    assert.equal(await slider.isVisible(),true);
    assert.equal(await frame.locator('[data-duet]').last().getAttribute('data-layout'),'split');
    await frame.locator('[data-open-photo="4"]').click();
    await frame.locator('[data-viewer][open]').waitFor();
    assert.equal(await frame.locator('[data-view-title]').textContent(),'镜头 5');
    await page.keyboard.press('Escape');
    await exportPage();

    await page.locator('.theme-card[data-theme="comic-studio"]').click();
    const panels = frame.locator('[data-comic-panel]:visible');
    await frame.locator('[data-comic-next]').waitFor();
    assert.equal(await panels.count(),1);
    await frame.locator('[data-comic-next]').click();
    assert.equal(await panels.count(),2);
    await frame.locator('[data-comic-all]').click();
    assert.equal(await panels.count(),5);
    assert.ok((await panels.nth(2).innerText()).includes('长文'.repeat(180)));
    assert.ok(await frame.locator('[data-comic-end]').isVisible());
    await exportPage();

    await page.locator('.theme-card[data-theme="field-atlas"]').click();
    const stops = frame.locator('[data-atlas-chapter]');
    await stops.first().waitFor();
    assert.equal(await stops.count(),3);
    assert.deepEqual(await stops.first().locator('[data-open-photo]').evaluateAll(els=>els.map(el=>el.dataset.openPhoto)),['0','2']);
    await frame.locator('[data-atlas-filter="2"]').click();
    assert.equal(await frame.locator('[data-atlas-chapter]:visible').count(),1);
    await frame.locator('[data-open-photo="3"]').click();
    assert.equal(await frame.locator('[data-view-title]').textContent(),'镜头 4');
    await page.keyboard.press('Escape');
    await frame.locator('[data-atlas-filter="all"]').click();
    assert.equal(await frame.locator('[data-atlas-chapter]:visible').count(),3);
    await exportPage();

    for (const id of classic) {
      await open(fixture(id));
      await page.locator('.theme-legacy').waitFor();
      await exportPage();
    }
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

export async function checkCuratedFile(page,id) {
  if (!featured.includes(id)) return;
  for (const [width,height] of [[844,390],[360,410]]) {
    await page.setViewportSize({width,height});
    const note = page.locator('[data-story-note]');
    await note.waitFor();
    assert.equal(await note.evaluate(el=>el.open),false);
    await note.locator('summary').click();
    assert.equal(await note.evaluate(el=>el.open),true);
    await note.locator('summary').click();
    await page.evaluate(()=>scrollTo(0,0));
    const first = page.locator('main [data-picture]').first();
    assert.ok((await first.boundingBox()).y < height-55,id+' 短屏首屏必须露出照片');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-story-note]').waitFor({state:'detached'});
  const title = page.locator('h1');
  await title.evaluate(el=>{el.textContent='沿岸'.repeat(40);});
  const box = await title.boundingBox();
  assert.ok(box.x>=0 && box.x+box.width<=391,id+' 长标题不得被裁切');
}
