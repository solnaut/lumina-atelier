// Standalone regression: deterministic directed cuts, strictly separate from user albums.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import { build as bundle } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const {outputFiles}=await bundle({
  stdin:{resolveDir:root,contents:"export {themeIds,blankAlbum} from './src/model';export * from './src/utils/filmFrames';"},
  bundle:true,write:false,platform:'node',format:'esm',target:'node20',
});
const lib=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const {storyboard,sampleCut,defaultCut,shotAt,filmCuts,themeIds,blankAlbum}=lib;
assert.equal(typeof lib.sampleStory,'function','样片应有精确绑定的题材台本');
const styles=['vows','yearbook','journal','voyage','editorial'];
for (const cut of styles) assert.ok(filmCuts[cut],cut+' needs a real renderer');
const themes=['wedding-cinema','graduation-diploma','kyoto-minimal','travel-passport','editorial-gallery'];
const album=blankAlbum();
album.photos=['FIRST','SECOND','THIRD','FIRST'].map((src,i)=>({
  id:'p'+i,src,thumb:src,place:'PRIVATE-TOWN',date:'PRIVATE-DATE',caption:'PRIVATE-NOTE',
  title:'PRIVATE-FILE',secret:'PRIVATE-SECRET',clip:{src:'PRIVATE-CLIP',durationMs:1200},
}));
album.name='PRIVATE-NAME';
album.story.lock=true; album.story.password='739124'; album.story.location='PRIVATE-LOCATION';
album.atmosphere.audio='PRIVATE-AUDIO';
const scenes=[2,0,1,3].map((n,i)=>({
  photoId:'p'+n, heading:'镜头 '+i, line:'只属于样片的旁白 '+i, kind:['chapter','detail','spread','reveal'][i],
  seconds:[2.5,1.7,3.2,2.1][i],focus:[.7,.25], title:'PRIVATE-JUNK',
}));
const before=JSON.stringify(album);
assert.equal(lib.sampleStory(album).allowSave,false);
assert.equal(lib.sampleStory(album).scenes.length,0,'未匹配的个人作品不得带出样片文案');
// These two theme defaults are arrangements within the nine existing film cuts.
// Missing places, duplicate bytes and skipped acts may never erase a picture.
for (const [theme,route,mode] of [['night-radio','radio','voyage'],['mist-notebook','mist','journal']]) {
  assert.equal(defaultCut(theme),mode,theme+' 需要专属默认编排');
  assert.equal(sampleCut(theme),mode);
  for (const n of [0,1,2,3,4,5,6,7,8,14,50]) {
    const photos=Array.from({length:n},(_,i)=>({...album.photos[i%4],id:'id'+i,place:i%3?undefined:'PRIVATE'}));
    const item={...album,theme,photos};
    for (const tempo of [3,4.5,6]) {
      const plan=storyboard(item,'landscape',tempo);
      assert.equal(plan.route,route);
      assert.equal(plan.sections,Math.min(n,3));
      assert.equal(plan.seconds,4+n*tempo);
      const scenes=plan.shots.slice(1,-1);
      assert.deepEqual(scenes.map(s=>s.src),photos.map(p=>p.src));
      assert.deepEqual(scenes.map(s=>s.section),photos.map((_,i)=>n===2?2*i:Math.floor(i*3/n)));
      for(const [i,s] of scenes.entries()) {
        assert.equal(s.parts,scenes.filter(other=>other.section===s.section).length);
        assert.equal(s.part,scenes.slice(0,i).filter(other=>other.section===s.section).length);
        assert.equal(s.heading+s.line+s.text,'');
        assert.ok(s.length>1.3 && s.length<=9);
        assert.ok(Math.abs(s.start+s.length-plan.shots[i+2].start)<.001);
        assert.ok(s.label.includes(['第一幕','第二幕','第三幕'][s.section]));
      }
      if (n>=2)assert.ok(new Set(scenes.map(s=>s.length)).size>1,'节奏不应逐帧等长');
      assert.doesNotMatch(JSON.stringify(plan),/PRIVATE|739124/);
      assert.equal(storyboard(item,'portrait',tempo,'cinema').route,undefined);
      assert.equal(storyboard(item,'portrait',tempo,'atlas').shots.length,n+2);
    }
  }
}
const day=storyboard({...album,theme:'mist-notebook'},'portrait',4.5);
const night=storyboard({...album,theme:'night-radio'},'portrait',4.5);
assert.notDeepEqual(day.shots.map(s=>s.start),night.shots.map(s=>s.start),'两条三幕时间线应不同');
const names=new Set();
for (const [i,cut] of styles.entries()) assert.equal(sampleCut(themes[i]),cut);
for (const theme of themeIds) {
  const cut=sampleCut(theme);
  names.add(cut);
  for (const shape of ['portrait','landscape']) {
    const script={cut,scenes};
    const draft={...album,theme};
    const personal=storyboard({...draft,sampleFilm:script},shape,4.5);
    assert.equal(personal.cut,defaultCut(theme),'untrusted projects cannot introduce sample metadata');
    assert.doesNotMatch(JSON.stringify(personal),/样片的旁白|PRIVATE|739124/);
    const plan=storyboard(draft,shape,4.5,cut,script);
    assert.equal(plan.cut,cut); assert.ok(plan.directed);
    const body=plan.shots.slice(1,-1);
    assert.deepEqual(body.map(s=>s.src),['THIRD','FIRST','SECOND','FIRST']);
    assert.deepEqual(body.map(s=>s.heading),scenes.map(s=>s.heading));
    assert.deepEqual(body.map(s=>s.line),scenes.map(s=>s.line));
    assert.deepEqual(body.map(s=>s.kind),scenes.map(s=>s.kind));
    assert.deepEqual(body.map(s=>s.length),scenes.map(s=>s.seconds));
    assert.deepEqual(body[2].focus,[.7,.25]);
    assert.doesNotMatch(JSON.stringify(plan),/PRIVATE|739124/);
    for (const [j,shot] of plan.shots.entries()) {
      assert.equal(shotAt(plan,shot.start+.01),j);
      if (j) assert.equal(shotAt(plan,shot.start-.01),j-1);
      assert.ok(Math.abs(shot.start+shot.length-(plan.shots[j+1]?.start ?? plan.seconds))<.001);
    }
    assert.equal(shotAt(plan,plan.seconds),plan.shots.length-1);
    assert.ok(storyboard(draft,shape,3,cut,script).seconds<plan.seconds);
    assert.ok(storyboard(draft,shape,6,cut,script).seconds>plan.seconds);
    const stale=storyboard(draft,shape,4.5,cut,{cut,scenes:[{photoId:'gone',line:'old line'}]});
    assert.ok(stale.invalidScript && stale.shots.length===2,'stale script must not play a different picture');
  }
}
assert.equal(JSON.stringify(album),before);
assert.ok(names.size>=8);
console.log('通过：21 种主题 × 2 画幅，定制镜头、重新排序、毫秒边界、个人相册隔离和失配拒绝。');

const works=new URL('../src/showcase/works/',import.meta.url);
if (existsSync(works)) {
  const editions=themeIds.filter(id=>!['orbit-3d','honor-certificate'].includes(id));
  let count=0;
  for(const theme of editions) {
    const file=new URL(theme+'/manifest.json',works);
    const m=JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
    assert.equal(m.id,theme);
    const item=blankAlbum();
    item.theme=theme; item.story.title=m.title;
    item.photos=m.photos.map((p,i)=>({id:'p'+i,src:'fixture-'+i,title:p.title,place:p.place || ''}));
    item.coverId=item.photos[m.cover].id;
    const script=lib.sampleStory(item);
    assert.equal(script.allowSave,false);
    const directed=storyboard(item,'landscape',4.5,script.cut,script);
    assert.equal(directed.shots.at(-1).src,theme==='mist-notebook'?item.photos[3].src:'',theme+' 片尾回到观察对象');
    if(theme==='mist-notebook') {
      const stale=storyboard(item,'landscape',4.5,script.cut,{...script,repriseId:'missing'});
      assert.ok(stale.invalidScript && !stale.shots.at(-1).src);
    }
    assert.deepEqual(script.scenes.map(s=>s.heading),m.photos.map(p=>p.title),theme);
    assert.ok(script.scenes.every(s=>s.line && s.focus && s.kind && s.seconds>0));
    const by=m.photos.filter(p=>p.license==='CC BY 2.0');
    assert.equal(script.credits?.length || 0,by.length,theme+' 署名数量');
    for(const p of by) {
      assert.ok(script.credits.some(c=>c.source===p.sourceUrl && c.work.includes(p.author) && c.work.includes(p.workTitle)),theme+' 缺图像署名');
    }
    item.photos.reverse();
    assert.equal(lib.sampleStory(item).scenes.length,0,'不应把旧样片套在新顺序上');
    count+=m.photos.length;
  }
  console.log('展厅台本、顺序、片尾署名逐项匹配：',editions.length,'款，',count,'个镜头。');
}
