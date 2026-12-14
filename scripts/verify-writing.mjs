// No album DB or network: exercise projections, project restore and real album exports in memory.
import { strict as assert } from 'node:assert';
import { build } from 'esbuild';
import path from 'node:path';
const root=path.dirname(import.meta.dirname);
const out=await build({stdin:{contents:`
 export * from './src/model';
 export * from './src/utils/writing';
 export * from './src/utils/project';
 export { compileAlbum } from './src/templates/shared/htmlShell';
 export { printDocument } from './src/utils/printExporter';`,
 resolveDir:root,loader:'ts'},bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',loader:{'.js':'js'},
 plugins:[{name:'text',setup(b){
  b.onLoad({filter:/\.js\?raw$/},async({path:p})=>({contents:await (await import('node:fs/promises')).readFile(p.slice(0,-4),'utf8'),loader:'text'}));
  b.onLoad({filter:/\.js$/,namespace:'file'},async({path:p,suffix})=>suffix==='?raw'?{contents:await (await import('node:fs/promises')).readFile(p,'utf8'),loader:'text'}:undefined);
 }}]});
const app=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const {blankAlbum,freshAlbum,displayAlbum,templateWords,startFromWords,hasDraft,importProject,projectJSON,compileAlbum,printDocument,themeIds,emptyCamera}=app;
const src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X5zQAAAAASUVORK5CYII=';
const photo={id:'f1',title:'PRIVATE_TITLE',date:'2025-01-04',caption:'PRIVATE_LINE',secret:'PRIVATE_SECRET',place:'PRIVATE_PLACE',src,thumb:src,width:1,height:1,color:'#abcdef',camera:{...emptyCamera,note:'PRIVATE_CAMERA'}};
const restore=a=>importProject(new File([projectJSON(a)],'project.lumina.json'));
const old=blankAlbum('PRIVATE_NAME');old.story.title='PRIVATE_STORY';old.photos=[photo];old.coverId=photo.id;
assert.equal(displayAlbum(old),old,'Legacy drafts may not implicitly switch to new words');
assert.equal((await restore(old)).writing,undefined);
assert.equal(displayAlbum(await restore(old)).story.title,old.story.title);
const pair=new Set(),openings=new Set(),endings=new Set();
for(const theme of themeIds){
 const first=freshAlbum(theme);
 assert.equal(first.writing.mode,'template');assert.equal(first.atmosphere.music,'off');assert.equal(first.photos.length,0);
 first.photos=[{...photo,title:'',caption:'',secret:'',date:'',place:'',camera:emptyCamera}];
 for(const voice of [0,1]){
  first.writing.voice=voice;
  const source=structuredClone(first),visible=displayAlbum(first),words=templateWords(theme,voice);
  assert.deepEqual(first,source);
  assert.ok(words.label&&words.title&&words.subtitle&&words.intro&&words.ending);
  pair.add(words.title);openings.add(words.intro);endings.add(words.ending);
  assert.equal(visible.story.title,words.title);
  for(const k of ['nameA','nameB','location','from','to','weather','eventDate','startDate','signature','institution','serialNo'])assert.equal(visible.story[k],'',k+' must not be invented');
  assert.ok(visible.photos[0].title&&visible.photos[0].caption,'Template should supply a title and a caption without typing: '+theme);
  assert.equal(visible.photos[0].src,src);assert.equal(visible.photos[0].date,'');assert.equal(visible.photos[0].place,'');
  const html=await compileAlbum(visible);
  if(theme==='graduation-diploma')assert.doesNotMatch(html.match(/<div id="album"[\s\S]*?<script id="album-data"/)?.[0]??'',/NO\. 2026-LUMINA|拾光学院/,'No invented graduation year or school');
  if(theme==='time-capsule')assert.ok(html.includes('data-capsule-clock hidden'),'No setup nag inside the finished capsule');
  if(theme==='field-atlas')assert.ok(!html.includes('未标地点'),'Unknown locations should look intentional');
  assert.ok(html.includes(words.title),theme);assert.ok(!html.includes('PRIVATE_'));
  assert.ok(printDocument(visible).includes(words.title));assert.ok(!hasDraft(first));
  const entered=startFromWords(first);assert.equal(entered.writing.mode,'manual');assert.equal(entered.story.title,words.title);
  assert.equal(entered.photos[0].caption,visible.photos[0].caption,'Accepting the copy should preserve its photo line');
  const accepted=await restore(entered);accepted.writing={mode:'template',voice:voice===1?0:1};
  assert.notEqual(displayAlbum(accepted).photos[0].caption,entered.photos[0].caption,'New templates replace generated lines, never authored ones');
  accepted.photos[0].suggestedCaption=false;accepted.photos[0].caption='';
  assert.equal(displayAlbum(accepted).photos[0].caption,'','Deleting a suggestion must keep the caption blank');
  assert.equal(displayAlbum(entered).story.intro,words.intro);assert.equal(first.story.title,'');
 }
 const raw={...old,theme,writing:{mode:'template',voice:1},story:{...old.story,nameA:'PRIVATE_NAME',subtitle:'PRIVATE_SUBTITLE',intro:'PRIVATE_INTRO',hint:'PRIVATE_HINT',ending:'PRIVATE_END'}};
 assert.ok(hasDraft(raw));
 assert.notEqual(displayAlbum(raw).story.title,raw.story.title);
 assert.equal(displayAlbum(raw).photos[0].caption,photo.caption,'Hand-written captions are owned by the photo');
 const hidden={...raw,writing:{mode:'none',voice:1}}, output=displayAlbum(hidden);
 assert.ok(output.hideCopy);assert.equal(output.photos[0].src,src);
 const html=await compileAlbum(output),paper=printDocument(output);
 assert.ok(!html.includes('PRIVATE_')&&!html.includes('2025-01-04'),theme+' interactive export leaked text');
 assert.ok(!paper.includes('PRIVATE_')&&!paper.includes('2025-01-04'),theme+' print leaked text');
 if(theme==='magic-book')assert.ok(!html.includes('class="book-sheet book-colophon"'),'A silent book must not end on a blank sheet');
 assert.ok(html.includes('data-quiet')&&paper.includes('data-quiet'));assert.ok(!paper.includes('class="page closing"'));
 const edited=await restore(hidden);assert.deepEqual(edited.writing,hidden.writing);
 assert.equal(edited.story.title,raw.story.title);assert.equal(edited.photos[0].secret,photo.secret);
 edited.writing.mode='manual';assert.equal(displayAlbum(edited).story.title,raw.story.title);
}
assert.equal(pair.size,themeIds.length*2);assert.equal(openings.size,pair.size);assert.equal(endings.size,pair.size);
const lock={...old,story:{...old.story,lock:true,password:'1983',hint:'PRIVATE_HINT'},writing:{mode:'none',voice:0}};
const audioLock={...lock,atmosphere:{...lock.atmosphere,music:'local',audio:'data:audio/wav;base64,QUJD'}};
await assert.rejects(compileAlbum(audioLock,{includeLock:false,includeAudio:true}),/保留画册的彩蛋锁/);
const sealed=await compileAlbum(displayAlbum(lock));
assert.ok(sealed.includes('data-gate')&&!sealed.includes('PRIVATE_')&&!sealed.includes(src),'No lock bypass');
const restored=await restore({...old,writing:{mode:'rogue',voice:44}});
assert.equal(displayAlbum(restored).story.title,old.story.title);
console.log('Writing OK:',themeIds.length,'themes /',pair.size,'distinct voices, legacy restore, no-copy HTML and print, protected originals.');
