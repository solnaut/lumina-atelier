// Synthetic only: never reads a saved album. Run with node scripts/verify-journeys.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { createCanvas } from '@napi-rs/canvas';
import { chromium } from 'playwright-core';

const ids=['night-radio','mist-notebook'];
const root=path.dirname(import.meta.dirname);
const bundle=await build({
  stdin:{contents:"export { themes } from './src/templates'; export { themeIds } from './src/model'; export { compileAlbum } from './src/templates/shared/htmlShell'; export { projectJSON, importProject } from './src/utils/project'",resolveDir:root},
  bundle:true,write:false,format:'esm',platform:'node',target:'node20',
  plugins:[{name:'journey-scripts',setup(api){
    api.onResolve({filter:/\.js\?raw$/},a=>({path:path.resolve(a.resolveDir,a.path.slice(0,-4)),namespace:'raw'}));
    api.onLoad({filter:/.*/,namespace:'raw'},a=>({contents:fs.readFileSync(a.path,'utf8'),loader:'text'}));
  }}],
});
const {themes,themeIds,compileAlbum,projectJSON,importProject}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
assert.deepEqual(themes.filter(t=>t.category==='旅行纪实').map(t=>t.id).sort(),[...ids,'field-atlas','travel-passport'].sort(),'旅行板块需要四种不同的成品路线');
assert.equal(themes.length,21);
assert.deepEqual(themes.map(t=>t.id).sort(),[...themeIds].sort());
const browserPath=[process.env.LUMINA_BROWSER,
  process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)']&&path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(p=>p&&fs.existsSync(p));
const shots=Array.from({length:10},(_,i)=>{
  const width=i%2?240:480,height=i%2?420:270,c=createCanvas(width,height),ctx=c.getContext('2d');
  ctx.fillStyle=['#136164','#d95d58','#ecbb44','#416ebd'][i%4];ctx.fillRect(0,0,width,height);
  ctx.fillStyle='#ffffef';ctx.fillRect(30,60,width-60,20);
  return {id:'shot-'+i,title:'镜头_'+i,place:i===1?'海边':'',caption:i===3?'回声'.repeat(130):'原作　'+i+' <晴天>',width,height,src:c.toDataURL('image/png')};
});
async function render(theme,n){
  const data={format:'lumina-project',version:1,album:{theme,photos:shots.slice(0,n),coverId:'shot-0',name:'测试画册',
    story:{title:'沿河走',subtitle:'不设终点',intro:'我在小桥旁等你',ending:'下次再去。'},atmosphere:{music:'off'}}};
  const restore=raw=>importProject(new File([raw],'fixture.lumina.json'));
  const album=await restore(JSON.stringify(data)),again=await restore(projectJSON(album));
  assert.equal(again.theme,theme);
  assert.deepEqual(again.photos.map(p=>p.title),shots.slice(0,n).map(p=>p.title));
  const html=await compileAlbum(again);
  assert.equal((html.match(/<section [^>]*data-trip-scene="/g)||[]).length,Math.min(n,3));
  assert.deepEqual([...html.matchAll(/<img [^>]*data-picture="(\d+)"/g)].map(m=>+m[1]),Array.from({length:n},(_,i)=>i));
  assert.ok(!html.includes('<晴天>'));
  return html;
}
const ready=new Map();
for(const id of ids){
  for(let n=0;n<=10;n++)ready.set(id+n,await render(id,n));
}
const browser=await chromium.launch({executablePath:browserPath,headless:true,args:['--disable-background-networking','--no-first-run']});
try{
  for(const [width,height] of [[320,600],[844,390],[1360,920]]){
    const errors=[],p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:width===320?'reduce':'no-preference'});
    p.setDefaultTimeout(4000);
    p.on('pageerror',err=>errors.push(err.message));
    await p.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()});
    for(const id of ids){
      for(const n of [0,1,2,5,6]){
        await p.goto('about:blank');await p.setContent(ready.get(id+n));
        const trip=p.locator('[data-trip]'),panels=trip.locator('[data-trip-scene]'),nav=trip.locator('[data-trip-go]');
        const sceneIndex=i=>n===2?i*2:Math.floor(3*i/n);
        const groups=Array.from({length:n},(_,i)=>sceneIndex(i));
        const all=[...new Set(groups)];
        assert.deepEqual(await panels.evaluateAll(els=>els.flatMap(s=>Array(s.querySelectorAll('[data-picture]').length).fill(+s.dataset.tripScene))),groups);
        assert.equal(await nav.count(),n>1?all.length:0);
        if(n<2)continue;
        const visible=()=>trip.locator('[data-trip-scene]:visible').evaluateAll(xs=>xs.map(el=>+el.dataset.tripScene));
        for(const [i,g] of all.entries()){
          await nav.nth(i).tap();assert.deepEqual(await visible(),[g]);
          assert.equal(await nav.nth(i).getAttribute('aria-pressed'),'true');
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'横向溢出 '+id+' '+width);
          const frame=trip.locator('[data-trip-scene]:visible [data-open-photo]').first();
          await frame.click();assert.equal(await p.locator('dialog[data-viewer][open]').count(),1);
          assert.equal(await p.locator('[data-view-title]').textContent(),'镜头_'+groups.indexOf(g));
          await p.keyboard.press('Escape');
        }
        await nav.last().press('Home');assert.deepEqual(await visible(),[0]);
        await nav.first().press('ArrowRight');assert.deepEqual(await visible(),[all[1]]);
        await trip.locator('[data-trip-all]').click();assert.deepEqual(await visible(),all);
        await trip.locator('[data-trip-all]').click();assert.deepEqual(await visible(),[all[1]]);
        if(n===6){
          if(id==='night-radio'){
            const dial=trip.locator('[data-trip-dial]');await dial.press('End');assert.deepEqual(await visible(),[2]);
            await dial.press('Home');assert.deepEqual(await visible(),[0]);
          }else{
            const inspect=trip.locator('[data-trip-inspect]');await inspect.click();assert.equal(await inspect.getAttribute('aria-pressed'),'true');
            await nav.first().click();
          }
          await panels.first().evaluate(el=>{
            const t=(type,x)=>{const a=new Touch({identifier:9,target:el,clientX:x,clientY:50});el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchstart'?[a]:[],changedTouches:[a]}))};
            t('touchstart',225);t('touchend',64);
          });
          assert.deepEqual(await visible(),[1]);
          assert.equal(await trip.locator('img').evaluateAll(els=>els.every(im=>im.complete&&im.naturalWidth>0)),true);
        }
      }
    }
    assert.deepEqual(errors,[]);await p.close();
    console.log('两款旅行模板：键盘、触控、逐幕、展开、大图与横向边界通过',width,height);
  }
}finally{await browser.close()}
