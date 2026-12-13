// Usage: node scripts/verify-film-samples.mjs (optionally set LUMINA_BROWSER to an executable).
// Vite's in-memory build + an isolated context: no real albums, browser profile, server or external requests.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'vite';
import { chromium } from 'playwright-core';

const browsers = process.env.LUMINA_BROWSER ? [process.env.LUMINA_BROWSER] : [
  process.env.ProgramFiles && path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(file => file && existsSync(file));
assert.ok(browsers.length, '请设置 LUMINA_BROWSER');
const root = fileURLToPath(new URL('..', import.meta.url));

const entry=`
import { createRoot } from 'react-dom/client';
import { blankAlbum } from './model';
import { ExportModal } from './components/ExportModal';
import { sampleCut, storyboard } from './utils/filmFrames';
import './studio.css';
const host=createRoot(document.getElementById('root'));
let album, script;
const mount=()=>host.render(<ExportModal album={album} initialFilm sampleFilm={script} close={()=>host.render(null)} notify={()=>{}}/>);
window.showFilm=({theme,images,title='今天从这一页开始',signature='等下一次相见',cover=0,scenes,allowSave=false,locked=false})=>{
  album=blankAlbum();
  album.theme=theme;
  album.photos=images.map((p,i)=>({id:'p'+i,src:p.src,thumb:p.src,place:p.place||'',title:'PRIVATE-name',secret:'PRIVATE-secret',caption:'PRIVATE-CAPTION',clip:{src:'PRIVATE-MOVIE'}}));
  album.coverId=album.photos[cover].id;
  Object.assign(album.story,{title,signature,lock:locked,password:'194082',location:'PRIVATE-town'});
  script={cut:sampleCut(theme),scenes,allowSave};
  mount();
  const plan=storyboard(album,'landscape',4.5,script.cut,script);
  return {cut:script.cut,seconds:plan.seconds,shots:plan.shots.map(({start,length,heading,line})=>({start,length,heading,line}))};
};
window.journey=(theme,count,repeated=false)=>{
  album=blankAlbum();
  album.theme=theme;
  const swatches=['#ed3f5e','#31a76e','#5059db','#ef8820','#684293','#27adc3'];
  album.photos=Array.from({length:count},(_,i)=>{
    const canvas=document.createElement('canvas'); canvas.width=960; canvas.height=600;
    const c=canvas.getContext('2d');
    for(let j=0;j<6;j++){
      c.fillStyle=swatches[(j+(repeated?0:i))%6];c.fillRect(160*j,0,160,600);
    }
    c.fillStyle='#f6d69a';c.beginPath();c.arc(345,247,100,0,Math.PI*2);c.fill();
    c.fillStyle='#101724';c.fillRect(0,375,650,70);
    const src=canvas.toDataURL();
    return {id:'photo'+i,width:960,height:600,src,thumb:src,title:'PRIVATE-head',place:'',
      caption:'PRIVATE-line',secret:'PRIVATE-message',clip:{src:'PRIVATE-motion'}};
  });
  album.coverId=album.photos[0]?.id;
  Object.assign(album.story,{title:'出发',signature:'我们',lock:true,password:'194082',location:'PRIVATE-town'});
  script=undefined;
  mount();
  const plan=storyboard(album,'portrait',3);
  return {cut:plan.cut,route:plan.route,seconds:plan.seconds,shots:plan.shots.map(({start,length,label})=>({start,length,label}))};
};
window.replaceScript=()=>{script={...script,allowSave:false,scenes:script.scenes.map(x=>({...x,heading:'重新编排'}))};mount()};
window.synthetic=(theme,allowSave=false)=>window.showFilm({theme,allowSave,locked:true,
  images:['#8f2442','#1c8865','#284abb','#e98721'].map((color,i)=>{
    const cn=document.createElement('canvas');cn.width=i===1?420:900;cn.height=600;
    const c=cn.getContext('2d');c.fillStyle=color;c.fillRect(0,0,cn.width,cn.height);
    c.fillStyle='#fadcb4';c.beginPath();c.arc(cn.width*.37,cn.height*.4,85,0,Math.PI*2);c.fill();
    c.fillStyle='#142027';c.fillRect(cn.width*.44,cn.height*.63,cn.width*.46,110);
    return {src:cn.toDataURL(),place:i<2?'PRIVATE-A':'PRIVATE-B'};
  }),
  scenes:[2,0,1,3].map((n,i)=>({photoId:'p'+n,heading:['第一场雨','风经过衣角','两页相邻','记住此刻'][i],
    line:'只给这本样册的第'+(i+1)+'句。',kind:['chapter','detail','spread','reveal'][i],
    seconds:[2.1,1.6,2.35,1.85][i],focus:[.38,.43]})),
});
`;
const {output}=await build({
  root,configFile:false,publicDir:false,logLevel:'error',define:{__LUMINA_VERSION_CODE__:'1'},
  build:{write:false,minify:false},
  plugins:[{name:'sample-fixture',enforce:'pre',transform(_,id){
    if(id.replaceAll('\\','/').endsWith('/src/main.tsx')) return entry;
  }}],
});
const files=new Map(output.map(x=>['/'+x.fileName,x.type==='chunk'?x.code:x.source]));
const origin='http://127.0.0.1:49124';
const button=(page,name)=>page.getByRole('button',{name,exact:typeof name==='string'});
async function lab(browser,width=1280) {
  const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  const errors=[],downloads=[];
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    const name=url.pathname==='/'?'/index.html':url.pathname;
    if (url.origin!==origin || !files.has(name)) {errors.push(url.origin+' '+name);return route.abort();}
    return route.fulfill({contentType:name.endsWith('js')?'text/javascript':name.endsWith('css')?'text/css':'text/html',body:files.get(name)});
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('download',file=>downloads.push(file.suggestedFilename()));
  await page.addInitScript(()=>{
    window.drawn=new Set();
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...rest){window.drawn.add(text);return fill.call(this,text,...rest)};
  });
  page.setDefaultTimeout(9500);
  await page.goto(origin);
  await page.waitForFunction(()=>typeof window.synthetic==='function');
  const done=async(n=0)=>{
    assert.deepEqual(errors,[]);assert.equal(downloads.length,n);
    const text=await page.evaluate(()=>[...window.drawn].join(''));
    assert.doesNotMatch(text,/PRIVATE|194082/);
    await context.close();
  };
  return {page,done};
}
async function scrub(page,time) {
  await page.getByLabel('浏览分镜').fill(String(time));
  await page.waitForFunction(t=>Math.abs(Number(document.querySelector('.film-monitor canvas')?.dataset.time)-t)<.04,time);
  return page.locator('.film-monitor canvas').evaluate(node=>{
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    c.canvas.width=48;c.canvas.height=40;c.drawImage(node,0,0,48,40);
    return [...c.getImageData(3,6,42,25).data].filter((_,i)=>i%4!==3);
  });
}
const genres=['wedding-cinema','graduation-diploma','kyoto-minimal','travel-passport','editorial-gallery'];
async function permissions(browser) {
  const {page,done}=await lab(browser,360);
  const plan=await page.evaluate(()=>window.synthetic('wedding-cinema'));
  await page.locator('dialog[open]').waitFor();
  assert.equal(await page.locator('.export-grid').count(),0,'展示样册不得从弹窗导出 HTML、工程包或私人资料');
  assert.match(await page.locator('#export-title').innerText(),/示例短片/);
  assert.match(await page.locator('.film-copy').innerText(),/对白为创作/);
  assert.equal(await button(page,/生成短片|保存 |下载/).count(),0);
  await button(page,'暂停预览').click();
  assert.equal(Number(await page.getByLabel('浏览分镜').getAttribute('max')),plan.seconds);
  for (const shot of plan.shots.slice(1,-1)) {
    await scrub(page,Math.round((shot.start+shot.length*.58)*20)/20);
    const drawn=await page.evaluate(()=>[...window.drawn].join(''));
    assert.ok(drawn.includes(shot.heading) && drawn.includes(shot.line),'样片专属文字应进入画面');
  }
  assert.ok(await page.locator('dialog').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
  await done();
}
async function decodedFrames(page,data,times) {
  return page.evaluate(async ({b64,times,mp4})=>{
    const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    c.canvas.width=48; c.canvas.height=40;
    const video=document.createElement('video');
    const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],
      {type:mp4?'video/mp4':'video/webm'}));
    const results=times.map(()=>null);
    video.muted=true; video.playsInline=true; video.src=url; video.defaultPlaybackRate=2; video.playbackRate=2;
    try {
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('下载成片解码超时')),35000);
        video.onended=()=>{clearTimeout(timer);resolve();};
        video.onerror=()=>reject(Error('下载成片无法解码'));
        function frame(_,info) {
          times.forEach((target,i)=>{
            const distance=Math.abs(info.mediaTime-target);
            if (distance>.28 || (results[i] && results[i].distance<=distance)) return;
            c.drawImage(video,0,0,48,40);
            results[i]={distance,time:info.mediaTime,
              pixels:[...c.getImageData(3,6,42,25).data].filter((_,j)=>j%4!==3)};
          });
          if (!video.ended) video.requestVideoFrameCallback(frame);
        }
        video.requestVideoFrameCallback(frame); video.play().catch(reject);
      });
      return {results,duration:video.currentTime,width:video.videoWidth,height:video.videoHeight,audio:video.webkitAudioDecodedByteCount};
    } finally { video.pause(); video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); }
  },{b64:data.toString('base64'),times,mp4:data.toString('ascii',4,8)==='ftyp'});
}

function mad(a,b) { return a.reduce((sum,n,i)=>sum+Math.abs(n-b[i]),0)/a.length; }
function timepoints(plan) {
  return plan.shots.map((s,i)=>Math.round((s.start+(i===plan.shots.length-1?1.75:s.length*.56))*20)/20);
}
async function compareMovie(page,bytes,plan,preview,wide) {
  assert.equal(bytes.toString('ascii',4,8),'ftyp'); assert.ok(bytes.includes('avc1'));
  assert.ok(!bytes.includes('soun') && !bytes.includes('PRIVATE'));
  const report=await decodedFrames(page,bytes,timepoints(plan));
  assert.equal(report.audio,0); assert.ok(Math.abs(report.duration-plan.seconds)<.9);
  assert.deepEqual([report.width,report.height],wide?[1280,720]:[720,1280]);
  const error=report.results.map((f,i)=>{
    assert.ok(f,'缺分镜 '+i);
    return +mad(preview[i],f.pixels).toFixed(1);
  });
  assert.ok(Math.max(...error)<18,JSON.stringify(error));
  console.log(JSON.stringify({cut:plan.cut,seconds:report.duration,bytes:bytes.length,previewMAD:error}));
  return report;
}

async function reviewBrowser(browser,record) {
  const studies=[];
  await permissions(browser);
  for (const [n,theme] of genres.entries()) {
    const {page,done}=await lab(browser,n%2===0?1366:390);
    const plan=await page.evaluate(({theme,record})=>window.synthetic(theme,record),{theme,record});
    await button(page,'暂停预览').click();
    const wide=n%2===0;
    await page.getByLabel('短片画幅').selectOption(wide?'landscape':'portrait');
    const preview=[];
    for (const t of timepoints(plan)) preview.push(await scrub(page,t));
    studies.push(preview);
    const text=await page.evaluate(()=>[...window.drawn].join(''));
    assert.doesNotMatch(text,/PRIVATE|194082/);
    for (const s of plan.shots.slice(1,-1)) {
      assert.ok(text.includes(s.heading),s.heading);
      assert.ok(text.includes(s.line),s.line);
    }
    if (!record) { await done();continue; }
    const recordButton=button(page,'生成短片');
    assert.ok(await recordButton.isDisabled());
    await page.getByRole('checkbox',{name:/不继承.*锁/}).check();
    await recordButton.click();
    await page.locator('.export-modal video,.export-modal [role=alert]').first().waitFor({timeout:65000});
    assert.equal(await page.locator('.export-modal [role=alert]').count(),0,await page.locator('.export-modal').innerText());
    const save=button(page,'保存 MP4');
    await save.waitFor();
    if (!n) {
      // Force a late change to the same album's script, not the album itself.
      const b64=await page.locator('.film-playback').evaluate(async v=>{
        const bytes=new Uint8Array(await (await fetch(v.src)).arrayBuffer());
        let str='';
        for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384));
        return btoa(str);
      });
      await compareMovie(page,Buffer.from(b64,'base64'),plan,preview,wide);
      await page.evaluate(()=>window.replaceScript());
      await button(page,'返回样册').waitFor();
      assert.equal(await save.count(),0);assert.equal(await page.locator('.film-playback').count(),0);
      await done();
    } else {
      const [download]=await Promise.all([page.waitForEvent('download'),save.click()]);
      assert.doesNotMatch(download.suggestedFilename(),/PRIVATE|194082/);
      await compareMovie(page,await readFile(await download.path()),plan,preview,wide);
      await done(1);
    }
  }
  const differences=[];
  for (const [i,a] of studies.entries()) for(const b of studies.slice(i+1)) {
    const delta=a.slice(1,-1).reduce((sum,f,j)=>sum+mad(f,b[j+1]),0)/4;
    differences.push(+delta.toFixed(1));
  }
  console.log('五类正文构图差异',differences);
  assert.ok(differences.every(v=>v>19));
}
// The same photograph is intentional: differences must be edits, not other subjects.
async function travel(browser,record,wide) {
  const studies=[];
  for(const [theme,mode,key] of [['night-radio','voyage','夜行编排'],['mist-notebook','journal','山雾编排']]) {
    const {page,done}=await lab(browser,wide?1300:390);
    const show=async (n,same=false)=>{
      const plan=await page.evaluate(args=>window.journey(...args),[theme,n,same]);
      if (!n) { await page.getByText(/先在「照片」/).waitFor(); return plan; }
      await button(page,'暂停预览').click();
      const choice=page.getByLabel('短片剪法');
      assert.equal(await choice.inputValue(),mode);
      assert.equal(await choice.locator('option').count(),9);
      assert.ok((await choice.locator('option:checked').innerText()).includes(key));
      await page.getByLabel('平均每张时长').selectOption('3');
      await page.getByLabel('短片画幅').selectOption(wide?'landscape':'portrait');
      assert.equal(Number(await page.getByLabel('浏览分镜').getAttribute('max')),plan.seconds);
      return plan;
    };
    await show(0);
    for(const n of [1,2]) {
      const sparse=await show(n);
      for(const t of timepoints(sparse))await scrub(page,t);
      assert.equal(await page.locator('.export-modal [role=alert]').count(),0);
    }
    const repeated=await show(6,true);
    const f=[];
    for (const t of timepoints(repeated).slice(1,-1)) f.push(await scrub(page,t));
    const deltas=[mad(f[0],f[1]),mad(f[2],f[3]),mad(f[4],f[5])];
    console.log(theme,'同图换景',deltas.map(d=>d.toFixed(1)));
    assert.ok(deltas.every(d=>d>10),'每一幕的两个构图都必须明显不同');
    studies.push(f);
    const plan=await show(6);
    const preview=[];
    for(const [j,t] of timepoints(plan).entries()) {
      preview.push(await scrub(page,t));
      if(j===0 || j===plan.shots.length-1)continue;
      assert.match(await page.locator('.film-screen .film-metrics').innerText(),new RegExp(['第一幕','第二幕','第三幕'][Math.floor((j-1)/2)]));
    }
    const drawn=await page.evaluate(()=>[...window.drawn].join(''));
    assert.doesNotMatch(drawn,/PRIVATE|194082|新宿|蛛网|听见了|接通信号|停下来/);
    assert.ok(drawn.includes(theme==='night-radio'?'N I G H T    /    R A D I O':'FIELD    /    NOTES'),'不应回落到通用车窗或手记');
    const selector=page.getByLabel('短片剪法');
    await selector.selectOption('cinema');
    await page.getByText('每张时长',{exact:true}).waitFor();
    assert.ok(!(await page.locator('.film-metrics').allInnerTexts()).join('').includes(key));
    await selector.selectOption(mode);
    if(!record) { await done();continue; }
    const generate=button(page,'生成短片');
    assert.ok(await generate.isDisabled());
    await page.getByRole('checkbox',{name:/不继承.*锁/}).check();
    await generate.click();
    const save=button(page,'保存 MP4');
    await save.waitFor({timeout:75000});
    const [file]=await Promise.all([page.waitForEvent('download'),save.click()]);
    assert.ok(file.suggestedFilename().includes(key));
    await compareMovie(page,await readFile(await file.path()),plan,preview,wide);
    await done(1);
  }
  const differences=studies[0].map((f,i)=>mad(f,studies[1][i]));
  console.log('同图跨主题六个画面之差',differences.map(x=>x.toFixed(1)));
  assert.ok(differences.every(v=>v>18),'两种行程在相同照片上不应复用版式');
}

for (const [i,executablePath] of browsers.entries()) {
  const browser=await chromium.launch({executablePath,headless:true});
  try {
    console.log(browser.version());
    const record=process.env.LUMINA_SAMPLE_PREVIEW!=='1' && (i===0 || process.env.LUMINA_SAMPLE_BOTH==='1');
    if(process.env.LUMINA_JOURNEYS_ONLY!=='1')await reviewBrowser(browser,record);
    await travel(browser,record,i===0 && process.env.LUMINA_PORTRAIT!=='1');
  } finally { await browser.close(); }
}
