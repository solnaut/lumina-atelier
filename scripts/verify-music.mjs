// Build the real controls in memory; only deterministic fixture photos + tones.
// LUMINA_MUSIC_UI=1 skips real-time recordings. LUMINA_MUSIC_MOVIES=1 runs only
// those recordings. Set LUMINA_BROWSER to choose a browser with MP4/AAC and WebM.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
import {chromium} from 'playwright-core';

const browsers=process.env.LUMINA_BROWSER?[process.env.LUMINA_BROWSER]:[
  process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe'),
  process.env['ProgramFiles(x86)']&&path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(file=>file&&existsSync(file));
assert.ok(browsers.length,'请设置 LUMINA_BROWSER');
const root=fileURLToPath(new URL('..',import.meta.url));
const origin='http://127.0.0.1:49732';
const entry=`
import { createRoot } from 'react-dom/client';
import { blankAlbum, scenes } from './model';
import { ExportModal } from './components/ExportModal';
import { compileAlbum } from './templates/shared/htmlShell';
import { importProject, projectJSON } from './utils/project';
import { storyboard, filmCuts, prepareSequence } from './utils/filmFrames';
import './studio.css';
import { MusicChooser } from './components/MusicChooser';
const host=createRoot(document.getElementById('root'));
const canvas=document.createElement('canvas');canvas.width=800;canvas.height=500;
const c=canvas.getContext('2d');c.fillStyle='#168673';c.fillRect(0,0,800,500);
c.fillStyle='#fbb41d';c.fillRect(420,100,190,240);
const image=canvas.toDataURL();
let mode='panel',album=blankAlbum(),sourceAlbum;
album.theme='night-radio';
album.photos=[{id:'01',src:image,thumb:image,width:800,height:500,title:'PRIVATE-file',place:'PRIVATE-place',secret:'PRIVATE-secret',camera:{},caption:'PRIVATE-caption',date:''}];
Object.assign(album.story,{title:'PRIVATE-title',signature:'PRIVATE-signature'});
const notify=msg=>window.notice=msg;
function mount(){
 const close=()=>{mode='panel';mount()};
 host.render(mode==='panel'?<div className="editor" style={{width:'min(375px,100vw)',maxHeight:'100vh',overflow:'auto'}}><MusicChooser album={album} onChange={window.change} notify={notify}/></div>:<ExportModal album={album} sourceAlbum={sourceAlbum} initialFilm={mode==='movie'} close={close} notify={notify}/>);
}
window.change=patch=>{album={...album,atmosphere:{...album.atmosphere,...patch}};mount()};
window.openPane=path=>{mode=path;mount()};
window.setLock=value=>{album={...album,story:{...album.story,lock:value,password:'715640'}};mount()};
window.setBlank=()=>{sourceAlbum=album;album={...album,story:{...album.story,title:'',signature:''},hideCopy:true};mount()};
window.snapshot=()=>({key:album.atmosphere.music,volume:album.atmosphere.musicVolume,audio:album.atmosphere.audio,notice:window.notice});
window.roundtrip=async()=>{const restored=await importProject(new File([projectJSON(album)],'fixture.lumina.json'));return {key:restored.atmosphere.music,volume:restored.atmosphere.musicVolume,audio:restored.atmosphere.audio}};
window.exportHTML=async (allow,lock)=>compileAlbum(album,{includeAudio:allow,includeLock:lock});
window.sourceData=async music=>{
 const page=await compileAlbum({...album,atmosphere:{...album.atmosphere,music},story:{...album.story,lock:false}},{includeAudio:true});
 return JSON.parse(new DOMParser().parseFromString(page,'text/html').querySelector('#album-data').textContent).audio;
};
window.probeCopy=async()=>{
  const target=document.createElement('canvas');target.width=1280;target.height=720;
  const cc=target.getContext('2d',{willReadFrequently:true});
  let n=0;
  for(const [theme,cut] of [...Object.keys(filmCuts).map(k=>['wedding-cinema',k]),['night-radio','voyage'],['mist-notebook','journal']]){
    const plan=storyboard({...album,theme,hideCopy:true},'landscape',3,cut);
    if(JSON.stringify(plan).includes('PRIVATE'))return '计划泄漏：'+cut;
    for(const shot of plan.shots){
      const at=shot.start+shot.length*.55;
      window.rendered=[];
      const draw=await prepareSequence(plan,new AbortController().signal,at);
      draw(cc,at);
      if(window.rendered.length)return cut+' 不应保留字幕 '+window.rendered.join(',');
      const pixels=cc.getImageData(0,0,1280,720).data;
      let visible=0;for(let i=0;i<pixels.length;i+=160)if(pixels[i+1]>75&&pixels[i+1]>pixels[i]*1.35)visible++;
      if(!visible)return cut+' 无字时照片丢失';
      n++;
    }
  }
  return n;
};
window.trackKeys=Object.keys(scenes).filter(k=>!['piano','sea','campus','box'].includes(k));
mount();
`;
const {output}=await build({
  root,configFile:false,publicDir:false,logLevel:'error',define:{__LUMINA_VERSION_CODE__:'1'},
  build:{write:false,minify:false},
  plugins:[{name:'music-lab',enforce:'pre',transform(_,id){
    if(id.replaceAll('\\','/').endsWith('/src/main.tsx'))return entry;
  }}],
});
const files=new Map(output.map(x=>['/'+x.fileName,x.type==='chunk'?x.code:x.source]));
async function setup(browser,webm=false){
  const errors=[];
  const context=await browser.newContext({viewport:{width:1280,height:860},serviceWorkers:'block'});
  await context.route('**/*',r=>{
    const {origin:base,pathname}=new URL(r.request().url());
    const name=pathname==='/'?'/index.html':pathname;
    if(base!==origin||!files.has(name)){errors.push(r.request().url().slice(0,100));return r.abort()}
    return r.fulfill({body:files.get(name),contentType:name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html'});
  });
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(webm=>{
    window.rendered=[];window.live=new Set();window.starts=0;window.active=[];window.meters=[];
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(s,...a){window.rendered.push(s);return fill.call(this,s,...a)};
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...a){
      window.starts++;window.live.add(this);this.addEventListener('ended',()=>window.live.delete(this));return start.apply(this,a);
    };
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(target,...args){
      if(target===this.context.destination && this.context.createMediaStreamDestination){
        const meter=this.context.createAnalyser();meter.fftSize=2048;window.meters.push(meter);connect.call(this,meter);
      }
      return connect.call(this,target,...args);
    };
    window.activeAudio=()=>[...window.live].filter(x=>x.context.state==='running').length;
    window.amplitude=()=>Math.max(0,...window.meters.filter(x=>x.context.state==='running').map(m=>{
      const data=new Float32Array(m.fftSize);m.getFloatTimeDomainData(data);return Math.max(...data.map(Math.abs));
    }));
    if(webm){const r=MediaRecorder.isTypeSupported.bind(MediaRecorder);MediaRecorder.isTypeSupported=m=>!m.includes('mp4')&&r(m)}
    const capture=HTMLCanvasElement.prototype.captureStream;
    HTMLCanvasElement.prototype.captureStream=function(...args){const s=capture.apply(this,args);window.active.push(s);return s};
    navigator.mediaDevices.getUserMedia=()=>{throw Error('不允许录音')};
  },webm);
  await page.goto(origin);
  await page.waitForFunction(()=>Array.isArray(window.trackKeys));
  return {page,finish:async()=>{assert.deepEqual(errors,[]);await context.close()}};
}


function wave(freq=440) {
  const rate=16000;
  const data=Buffer.alloc(44+rate*2);
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8);data.writeUInt32LE(16,16);
  data.writeUInt16LE(1,20);data.writeUInt16LE(1,22);data.writeUInt32LE(rate,24);data.writeUInt32LE(rate*2,28);
  data.writeUInt16LE(2,32);data.writeUInt16LE(16,34);data.write('data',36);data.writeUInt32LE(rate*2,40);
  for(let i=0;i<rate;i++)data.writeInt16LE(Math.round(9200*Math.sin(2*Math.PI*(freq*i/rate+52*(i/rate)**2))),44+i*2);
  return data;
}
const tone=wave(), raw='data:audio/wav;base64,'+tone.toString('base64');
const localPick={name:'PRIVATE-recording.wav',mimeType:'audio/wav',buffer:tone};
const payload=html=>JSON.parse(html.match(/<script id="album-data" type="application\/json">([^<]+)<\/script>/)[1]);
const press=(page,name)=>page.getByRole('button',{name,exact:true}).click();
const role=(page,name)=>page.getByRole('button',{name,exact:true});
async function fetchDownload(page,name){
  const [download]=await Promise.all([page.waitForEvent('download'),press(page,name)]);
  return readFile(await download.path());
}
async function auditionAndPrivacy(browser){
  const {page,finish}=await setup(browser);
  const result=await page.evaluate(()=>window.probeCopy());
  assert.equal(result,33,'无字模式 '+result);
  const tracks=await page.evaluate(()=>window.trackKeys);
  assert.ok(tracks.length>=8,'至少八款经核验的独立配乐');
  const credits=await readFile(path.join(root,'src/music/CREDITS.md'),'utf8');
  for(const key of tracks) {
    const bytes=await readFile(path.join(root,'src/music/'+key+'.ogg'));
    const hash=createHash('sha256').update(bytes).digest('hex');
    assert.ok(credits.includes(hash)&&credits.includes('https://opengameart.org/content/'+key));
    assert.ok(bytes.includes('https://creativecommons.org/publicdomain/zero/1.0/'));
  }
  assert.equal(await page.evaluate(()=>window.starts),0,'不得自动播放');
  const select=page.getByLabel('声景',{exact:true});
  const play=k=>page.locator('[data-audition="'+k+'"]').click();
  const use=k=>page.locator('[data-music-id="'+k+'"]').click();
  const hear=()=>page.waitForFunction(()=>window.activeAudio()===1&&window.amplitude()>.0003);
  const stopped=()=>page.waitForFunction(()=>!window.activeAudio()&&!window.amplitude());
  const current=()=>page.evaluate(()=>window.snapshot());
  await page.setViewportSize({width:360,height:844});
  assert.ok((await page.locator('[data-audition]').first().boundingBox()).y<245,'首屏应可试听');
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),'选择器窄屏不溢出');
  for(const key of [...tracks,'sea','campus','piano','box']){
    await play(key); await hear();
    assert.equal((await current()).key,'off','试听不应更改选曲');
    await play(key); await stopped();
  }
  await page.evaluate(([a,b])=>{
    for(const k of [a,b,a,b])document.querySelector('[data-audition="'+k+'"]').click();
  },tracks);
  await hear();
  await use('off'); await stopped();
  await use(tracks[0]);
  await page.getByRole('slider',{name:'配乐音量'}).focus();
  await page.keyboard.press('Home');
  assert.equal((await current()).volume,0);
  const muted=payload(await page.evaluate(()=>window.exportHTML(false)));
  assert.equal(muted.music,'off');assert.equal(muted.audio,'');
  await page.keyboard.press('End');
  assert.equal((await current()).volume,1);
  const project=await page.evaluate(()=>window.roundtrip());
  assert.equal(project.volume,1);assert.equal(project.key,tracks[0]);
  const html=await page.evaluate(()=>window.exportHTML(false));
  const song=payload(html);
  assert.equal(song.music,tracks[0]);assert.equal(song.musicVolume,1);
  assert.ok(song.audio.startsWith('data:audio/ogg;base64,T2dnUw'));
  assert.equal(Buffer.compare(Buffer.from(song.audio.split(',')[1],'base64'),await readFile(path.join(root,'src/music/'+tracks[0]+'.ogg'))),0);
  for(const legacy of ['piano','box','sea','campus']){
    await select.selectOption(legacy);
    const old=await page.evaluate(()=>window.roundtrip());
    assert.equal(old.key,legacy);
  }
  const input=page.locator('input[accept=".mp3,.m4a,.ogg,.wav"]');
  await input.setInputFiles(localPick);
  await page.waitForFunction(()=>window.snapshot().key==='local');
  assert.ok((await current()).audio===raw);
  await play('local');await hear();
  await input.setInputFiles({...localPick,buffer:Buffer.from('broken')});
  await page.getByRole('alert').waitFor();
  assert.ok((await current()).audio===raw,'坏文件不得覆盖原曲');
  await stopped();
  await select.selectOption(tracks[1]);
  const safe=await page.evaluate(()=>window.exportHTML(true));
  assert.ok(!safe.includes(raw)&&!safe.includes('PRIVATE-recording'));
  assert.equal(payload(safe).music,tracks[1]);
  assert.ok((await page.evaluate(()=>window.roundtrip())).audio===raw,'草稿保留未选配乐');
  await select.selectOption('local');
  await page.evaluate(()=>window.openPane('html'));
  const box=page.getByLabel('内嵌本地音频');
  assert.ok(!(await box.isChecked()));
  const omitted=(await fetchDownload(page,'下载互动网页')).toString();
  assert.ok(!omitted.includes(raw)&&!omitted.includes('PRIVATE-recording'));
  assert.equal(payload(omitted).music,'off');
  await page.evaluate(()=>window.openPane('html'));await box.check();
  await page.evaluate(url=>window.change({audio:url}),raw.replace('UklG','QklG'));
  await page.waitForFunction(()=>!document.querySelector('.export-checks input').checked);
  await page.evaluate(url=>window.change({audio:url}),raw);
  assert.ok(!(await box.isChecked()),'同名新音频不能沿用旧授权');
  await box.check();
  const clear=(await fetchDownload(page,'下载互动网页')).toString();
  assert.ok(clear.includes(raw)&&!clear.includes('PRIVATE-recording'));
  await page.evaluate(()=>{window.setLock(true);window.openPane('html')});
  await box.check();
  await page.getByLabel('保留纪念日彩蛋锁').uncheck();
  assert.ok(await box.isDisabled()&&!(await box.isChecked()));
  assert.ok(await page.evaluate(async()=>{try{await window.exportHTML(true,false);return false}catch{return true}}));
  await page.getByLabel('保留纪念日彩蛋锁').check();
  await box.check();
  const sealed=(await fetchDownload(page,'下载互动网页')).toString();
  assert.ok(!sealed.includes(raw)&&!sealed.includes('PRIVATE-recording')&&!sealed.includes('PRIVATE-title'));
  const offline=async (source,locked)=>{
    const other=await page.context().newPage();
    await other.route(origin+'/book',r=>r.fulfill({contentType:'text/html',body:source}));
    await other.addInitScript(()=>{
      window.musicPlayers=[];
      const init=window.Audio;
      window.Audio=function(...args){const n=new init(...args);window.musicPlayers.push(n);return n};
    });
    await other.goto(origin+'/book');
    if(locked){
      assert.equal(await other.locator('[data-audio-toggle]').count(),0);
      await other.locator('#anniversary-key').fill('715640');await press(other,'拆封画册');
    }
    const toggle=other.locator('[data-audio-toggle]');await toggle.waitFor();
    assert.equal(await other.evaluate(()=>window.musicPlayers.length),0);
    await toggle.click();await other.waitForFunction(()=>window.musicPlayers[0]?.currentTime>.12);
    assert.equal(await other.evaluate(()=>window.musicPlayers[0].volume),1);
    await toggle.click();assert.ok(await other.evaluate(()=>window.musicPlayers[0].paused));
    await other.close();
  };
  await offline(html,false);await offline(sealed,true);
  await page.evaluate(()=>{window.setBlank();window.openPane('html')});
  await page.locator('[data-format="json"]').click();
  const backup=JSON.parse((await fetchDownload(page,'下载工程包')).toString());
  assert.equal(backup.album.story.title,'PRIVATE-title');
  assert.ok(backup.album.atmosphere.audio===raw);
  await finish();
  console.log('通过：33 个无字分镜、'+tracks.length+' 首配乐及 4 个旧声景试听/停止、音量、切歌与锁定网页、原工程包。');
}


async function mediaProof(page,webm,key,level,seconds) {
  const info=await page.evaluate(async({key,level,seconds})=>{
    const video=document.querySelector('.film-playback');
    if(!video)return {error:document.querySelector('[role=alert]')?.innerText||'未生成'};
    const bytes=await (await fetch(video.src)).arrayBuffer();
    const tags=new TextDecoder('latin1').decode(bytes.slice(0,65536));
    const mp4=tags.slice(4,8)==='ftyp';
    const out={mp4,audio:mp4?tags.includes('soun')&&tags.includes('mp4a'):tags.includes('A_OPUS'),
      secret:new TextDecoder('latin1').decode(bytes).includes('PRIVATE'),bytes:bytes.byteLength,
      width:video.videoWidth,height:video.videoHeight,played:!video.paused,videoSeconds:video.duration};
    if(!key)return out;
    const rate=8000,context=new OfflineAudioContext(1,rate,rate);
    async function mono(buffer) {
      const b=await context.decodeAudioData(buffer);
      const x=b.getChannelData(0),y=b.getChannelData(b.numberOfChannels-1);
      return Float32Array.from(x,(v,i)=>(v+y[i])/2);
    }
    let decoded;
    try {decoded=await mono(bytes)}catch(e){return {...out,error:'音轨无法解码 '+e.message}}
    const ref=async id=>mono(Uint8Array.from(atob((await window.sourceData(id)).split(',')[1]),v=>v.charCodeAt(0)).buffer);
    const source=await ref(key);
    const other=await ref(key===window.trackKeys[0]?window.trackKeys[2]:window.trackKeys[0]);
    const n=decoded.length;
    // Compare the actual decoded waveform, not a label or container metadata.
    // Search ±400 ms for AAC/Opus priming, then normalize across a three-second passage.
    function bestAlignment(signal){
      const a=Math.round(rate*1.08), b=a+rate*3;
      let best=-1,shift=0;
      for(let lag=-3200;lag<=3200;lag++){
        let xy=0,xx=0,yy=0;
        for(let i=a;i<b;i+=23){
          const x=signal[i%signal.length], y=decoded[i+lag];
          xy+=x*y;xx+=x*x;yy+=y*y;
        }
        const score=xy/Math.sqrt(Math.max(.00001,xx*yy));
        if(score>best){shift=lag;best=score;}
      }
      return {correlation:+best.toFixed(3),shift};
    }
    const {correlation,shift}=bestAlignment(source);
    function levelAt(a,b){
      let xx=0,yy=0;
      for(let i=Math.max(-shift,Math.floor(rate*a));i<Math.min(n-shift,Math.floor(rate*b));i++){
        xx+=source[i%source.length]**2;yy+=decoded[i+shift]**2;
      }
      return +Math.sqrt(yy/Math.max(xx,.00001)).toFixed(3);
    }
    return {...out,correlation,other:bestAlignment(other).correlation,lagMs:shift/8,
      gain:levelAt(1,4),head:levelAt(0,.13),tail:levelAt(seconds-.27,seconds-.06),seconds:n/rate};
  },{key,level,seconds});
  console.log(JSON.stringify({key:key||'silent',level,format:webm?'WebM':'MP4',...info}));
  assert.ok(!info.error,info.error);
  assert.equal(info.mp4,!webm);assert.equal(info.audio,!!key);assert.equal(info.secret,false);
  assert.equal(info.width,720);assert.equal(info.height,1280);assert.equal(info.played,false);
  if(key) {
    assert.ok(info.correlation>.72&&info.correlation-info.other>.45,'音轨与所选歌曲不符');
    assert.ok(Math.abs(info.gain-level)<.14,'导出音量未跟随滑杆');
    assert.ok(info.head<info.gain*.62&&info.tail<info.gain*.62,'开头/结尾应有淡变');
    assert.ok(Math.abs(info.seconds-seconds)<.45,'音轨与分镜时长偏差过大');
  }
  return info.bytes;
}
async function recording(browser){
 for(const webm of [false,true]){
  const {page,finish}=await setup(browser,webm);
  const panel=page.locator('[data-film-music]');
  const play=role(page,'播放全片'),pause=role(page,'暂停预览');
  const generate=role(page,'生成短片');
  const [a,,b]=await page.evaluate(()=>window.trackKeys);
  const key=webm?b:a, level=webm?.42:.78;
  const enter=async()=>{
    await page.evaluate(()=>window.openPane('movie'));
    await page.locator('canvas[aria-label="短片分镜预览"]').waitFor();
    await page.getByLabel('平均每张时长').selectOption('3');
  };
  const run=async(track,vol)=>{
    const seconds=await page.getByRole('slider',{name:'浏览分镜'}).evaluate(s=>Number(s.max));
    await generate.click();
    await page.waitForFunction(()=>document.querySelector('[role=alert]')||document.querySelector('.film-playback')?.readyState>=2,null,{timeout:55000});
    const length=await mediaProof(page,webm,track,vol,seconds);
    const save='保存 '+(webm?'WebM':'MP4');
    if (track==='local') {
      assert.ok(await role(page,save).isEnabled());
      await page.evaluate(url=>window.change({audio:url}),'data:audio/wav;base64,'+wave(660).toString('base64'));
      await panel.waitFor();
      assert.equal(await page.locator('.film-playback').count(),0,'换源后不得保存旧成品');
      assert.ok(!await panel.isChecked() && await generate.isDisabled(),'换源后须重新确认锁与配乐');
      await press(page,'取消');
    } else {
      const file=await fetchDownload(page,save);
      assert.equal(file.length,length);
    }
    await page.waitForFunction(()=>window.active.every(stream=>stream.getTracks().every(track=>track.readyState==='ended')));
  };
  await page.evaluate(({key,level,url})=>window.change({music:key,musicVolume:level,audio:url,audioName:'PRIVATE-audio'}),{key,level,url:raw});
  await enter();
  assert.ok(await panel.isChecked(),'已选曲目应出现在影片开关');
  assert.equal(await page.evaluate(()=>window.starts),0,'不能自动播放配乐');
  await play.click();await page.waitForFunction(()=>window.amplitude()>.001);
  await pause.click();await page.waitForFunction(()=>!window.activeAudio());
  if (!webm) {
    await generate.click();
    await press(page,'取消生成');
    await generate.waitFor();
    await page.waitForFunction(()=>window.active.every(stream=>stream.getTracks().every(track=>track.readyState==='ended')));
    assert.equal(await page.locator('.film-playback').count(),0);
  }
  await run(key,level);
  await page.evaluate(()=>{window.change({music:'local'});window.setLock(true)});
  await enter();
  const lock=page.getByRole('checkbox',{name:/不继承.*锁/});
  assert.ok(!await panel.isChecked()&&await generate.isDisabled(),'私有音乐默认不录入，加锁作品需要独立确认');
  await panel.check();await page.evaluate(url=>window.change({audio:url}),raw);
  await page.waitForFunction(()=>!document.querySelector('[data-film-music]')?.checked);
  assert.ok(!await panel.isChecked());
  await page.getByLabel('平均每张时长').selectOption('3');
  await lock.check();
  await run(null,0);
  if(!webm){
    await enter();await panel.check();assert.ok(await generate.isDisabled());await lock.check();
    await run('local',level);
  }
  await finish();
 }
}

for(const executablePath of browsers){
 const browser=await chromium.launch({executablePath,headless:true});
 try{
   console.log(browser.version());
   if (!process.env.LUMINA_MUSIC_MOVIES) await auditionAndPrivacy(browser);
   if(!process.env.LUMINA_MUSIC_UI)await recording(browser);
 }finally{await browser.close()}
}
