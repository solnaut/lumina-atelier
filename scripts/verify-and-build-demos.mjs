import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { Script } from 'node:vm';
import { build } from 'esbuild';
import { parse } from 'parse5';
import { painter, root } from './build-art.mjs';
import { checkBrowser } from './verify-browser.mjs';
import { checkCuratedModel } from './verify-curated.mjs';

async function loadVerificationSource(contents) {
  const bundle = await build({
    stdin:{contents,resolveDir:root,sourcefile:'verify-entry.ts'},
    bundle:true,write:false,format:'esm',platform:'node',target:'node20',
    plugins:[{name:'verify-inline-scripts',setup(builder) {
      builder.onResolve({filter:/\.js\?raw$/},args => ({
        path:path.resolve(args.resolveDir,args.path.slice(0,-4)), namespace:'inline-runtime',
      }));
      builder.onLoad({filter:/.+/,namespace:'inline-runtime'},async args => ({
        contents:await readFile(args.path,'utf8'),loader:'text',
      }));
    }}],
  });
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
}

const { compileAlbum, createDemo, themes, blankAlbum, projectJSON, importProject, printDocument } =
  await loadVerificationSource("export { compileAlbum } from './src/templates/shared/htmlShell'; export { themes } from './src/templates'; export { createDemo } from './src/utils/demoContent'; export { blankAlbum } from './src/model'; export { projectJSON, importProject } from './src/utils/project'; export { printDocument } from './src/utils/printExporter';");

const attack = '</sCrIpT><img src="https://outside.invalid/p" onerror="alert(7)"> & \' <b>图片</b> \u2028';
const walk = function* (node) { yield node; for (const child of node.childNodes ?? []) yield* walk(child); };
function inspect(html, { interactive = true } = {}) {
  const errors = [];
  const doc = parse(html, { onParseError: error => errors.push(error.code) });
  assert.deepEqual(errors, []);
  const elements = [...walk(doc)].filter(node => node.tagName);
  assert.equal(elements.filter(el => el.tagName === 'html').length,1);
  assert.equal(elements.filter(el => el.tagName === 'h1').length,1);
  const scripts = elements.filter(el => el.tagName === 'script');
  assert.equal(scripts.length, interactive ? 2 : 0);
  for (const element of elements) {
    for (const { name,value } of element.attrs) {
      assert.ok(!name.startsWith('on'), '不应有内联事件属性');
      assert.ok(!['srcdoc','srcset','ping','action','formaction'].includes(name));
      if (['src','href','poster','xlink:href'].includes(name)) assert.match(value,/^data:(image|audio)\//i);
    }
    assert.ok(!['iframe','object','embed','link'].includes(element.tagName));
  }
  const css = elements.find(el => el.tagName === 'style').childNodes[0].value;
  assert.doesNotMatch(css, /@import|https?:\/\//i);
  for (const [, url] of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) assert.match(url,/^data:image\/svg\+xml,/);
  if (!interactive) return;
  const csp = elements.find(el => el.tagName==='meta' && el.attrs.some(attr => attr.name==='http-equiv'));
  assert.equal(csp?.attrs.find(attr => attr.name==='content')?.value,
    "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'");
  const data = JSON.parse(scripts[0].childNodes[0].value);
  const executable = scripts[1].childNodes[0].value;
  const presentation = [...walk(doc)].filter(node => node.nodeName==='#text' && node.parentNode!==scripts[0])
    .map(node => node.value).join('\n');
  assert.doesNotMatch(presentation, /openai|chatgpt|codex|anthropic|antigravity/i);
  assert.doesNotMatch(executable, /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/);
  new Script(executable);
  return data;
}

await checkCuratedModel({themes,projectJSON,importProject,compileAlbum});
const wedding = createDemo('vows',painter), coast = createDemo('coast',painter);
const graduation = createDemo('grad',painter);
assert.equal(graduation.theme,'graduation-diploma');
assert.equal(graduation.photos.length,5);
const pictures = [...new Map([...coast.photos,...wedding.photos].map(photo=>[photo.id,photo])).values()];
assert.equal(pictures.length,8);
for (const photo of pictures) {
  for (const source of [photo.src, photo.thumb]) {
    const webp = Buffer.from(source.split(',')[1],'base64');
    assert.equal(webp.subarray(0,4).toString(),'RIFF');
    for (let i=12; i+8<=webp.length;) {
      const name=webp.subarray(i,i+4).toString(), count=webp.readUInt32LE(i+4);
      assert.ok(!['EXIF','XMP '].includes(name));
      i+=8+count+(count%2);
    }
  }
}
const allFiles = new Map();
const blankFiles = new Map();
const expectedEffects = {
  'wedding-cinema':'petals','oriental-romance':'petals','polaroid-desk':'none','editorial-gallery':'bokeh',
  'travel-passport':'none','orbit-3d':'stardust','film-darkroom':'none','pocket-memory-os':'none',
  'kyoto-minimal':'petals','vintage-gazette':'none','graduation-diploma':'confetti','honor-certificate':'stardust',
  'vinyl-record':'bokeh','magic-book':'stardust','holo-collector':'stardust','time-capsule':'aurora',
  'photo-duet':'none','comic-studio':'none','field-atlas':'none','night-radio':'none','mist-notebook':'none',
};
assert.deepEqual(themes.map(theme=>theme.id).sort(),Object.keys(expectedEffects).sort());
const work = await mkdtemp(path.join(tmpdir(),'lumina-verify-'));
const paths = [];
async function fixture(filename, html) {
  const file = path.join(work,filename);
  await writeFile(file,html,'utf8');
  paths.push(file);
  return file;
}
let server;
try {
  const restored = await importProject(new File([projectJSON(wedding)],'sample.lumina.json'));
  assert.deepEqual(restored.story,wedding.story);
  assert.deepEqual(restored.photos.map(({id,...photo})=>photo),wedding.photos.map(({id,...photo})=>photo));
  assert.equal(restored.coverId,restored.photos[0].id);
  await assert.rejects(() => importProject(new File(['{}'],'bad.json')));
  const old = JSON.parse(projectJSON(wedding));
  for (const key of ['institution','honor','serialNo']) delete old.album.story[key];
  for (const key of ['effect','slideshow']) delete old.album.atmosphere[key];
  const legacy = await importProject(new File([JSON.stringify(old)],'v1.lumina.json'));
  for (const key of ['institution','honor','serialNo']) assert.equal(legacy.story[key],'');
  assert.equal(legacy.atmosphere.effect,'auto');
  assert.equal(legacy.atmosphere.slideshow,true);
  const modern = {...graduation,atmosphere:{...graduation.atmosphere,slideshow:false}};
  const modernRestored = await importProject(new File([projectJSON(modern)],'sample.lumina.json'));
  assert.deepEqual(modernRestored.atmosphere,modern.atmosphere);
  assert.deepEqual(modernRestored.story,modern.story);
  assert.equal(inspect(await compileAlbum(modern)).slideshow,false);
  assert.equal(inspect(printDocument(wedding),{interactive:false}), undefined);
  for (const theme of themes) {
    const fixtureAlbum = {
      ...wedding, theme:theme.id, photos:pictures, coverId:wedding.coverId,
      story:{ ...wedding.story, title:'安全字符测试 ' + attack, subtitle:attack, intro:attack, ending:attack,
        location:attack, from:attack, to:attack, nameA:attack, signature:attack,
        institution:attack, honor:attack, serialNo:attack },
    };
    fixtureAlbum.photos = pictures.map((p,i)=>i === 0 ? { ...p,title:attack,caption:attack,secret:attack,place:attack,camera:{...p.camera,note:attack} } : p);
    const escaped = await compileAlbum(fixtureAlbum);
    const escapedData = inspect(escaped);
    assert.equal(escapedData.photos[0].title,attack);
    assert.equal(escapedData.photos[0].camera.note,attack);
    assert.ok(escaped.includes('&lt;/sCrIpT&gt;'));
    assert.ok(escaped.includes('\\u003c/sCrIpT\\u003e'));
    assert.ok(!escaped.includes('<img src="https://outside.invalid/p"'));
    assert.equal(escapedData.photos.length,pictures.length);

    const page = await compileAlbum({ ...wedding, theme:theme.id, photos:pictures });
    const data = inspect(page);
    assert.equal(data.photos.length,8);
    assert.equal(data.music,'piano');
    assert.equal(data.fx,expectedEffects[theme.id]);
    assert.equal(data.slideshow,true);
    assert.ok(page.includes('暮春之约'));
    assert.ok(page.includes('翻') || page.includes('LUMINA'));
    allFiles.set(theme.id,await fixture(theme.id + '.html',page));
    const blank = { ...blankAlbum(), theme:theme.id };
    const blankHTML = await compileAlbum(blank);
    assert.equal(inspect(blankHTML).photos.length,0);
    assert.ok(![...walk(parse(blankHTML))].some(node => node.attrs?.some(attr => attr.name === 'data-cinema-open')));
    blankFiles.set(theme.id,await fixture(theme.id + '-blank.html',blankHTML));
    console.log('模板通过 ' + theme.id);
  }

  const locked = { ...wedding, story:{ ...wedding.story, lock:true, password:'0418', hint:'月日四位数 ' + attack } };
  const lockedHTML = await compileAlbum(locked);
  const encrypted = inspect(lockedHTML);
  assert.deepEqual(Object.keys(encrypted).sort(), ['ciphertext','iv','salt']);
  assert.ok(!lockedHTML.includes(wedding.photos[0].src) && !lockedHTML.includes(wedding.story.title));
  assert.equal(inspect(await compileAlbum(locked,{includeLock:false})).photos.length,wedding.photos.length);
  await assert.rejects(() => compileAlbum({...locked,story:{...locked.story,password:'a'}}));
  const secureFile = await fixture('password.html',lockedHTML);
  const localAudio = 'data:audio/wav;base64,UklGRhQAAABXQVZFZm10IBAAAAABAAEAgD4AAA==';
  const localMusic = {...coast,atmosphere:{...coast.atmosphere,music:'local',audio:localAudio}};
  assert.equal(inspect(await compileAlbum(localMusic)).audio,localAudio);
  const dropped = inspect(await compileAlbum(localMusic,{includeAudio:false}));
  assert.equal(dropped.audio,'');
  assert.equal(dropped.music,'off');

  const out = path.join(root,'demo-exports');
  await mkdir(out,{ recursive:true });
  const demos = [
    { file:path.join(out,'挚爱典藏-婚恋电影画卷示例.html'), html:await compileAlbum(wedding) },
    { file:path.join(out,'心动手机-恋爱互动盒示例.html'), html:await compileAlbum({...coast,theme:'pocket-memory-os'}) },
    { file:path.join(out,'鎏金毕业礼-毕业证书与纪念册示例.html'), html:await compileAlbum(graduation) },
  ];
  for (const demo of demos) {
    inspect(demo.html);
    await writeFile(demo.file,demo.html,'utf8');
  }

  server = spawn(process.execPath,['serve.mjs','--no-open','--port','0'],{ cwd:root,stdio:['ignore','pipe','pipe'],windowsHide:true });
  const url = await new Promise((resolve,reject) => {
    let output='';
    const timeout = setTimeout(() => reject(new Error('本地服务启动超时。' + output)),9000);
    const report = chunk => {
      output+=chunk;
      const match=output.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if(match) { clearTimeout(timeout); resolve(match[0]); }
    };
    server.stdout.on('data',report);
    server.stderr.on('data',report);
    server.once('error',error => {clearTimeout(timeout);reject(error);});
    server.once('exit',code => {clearTimeout(timeout);reject(new Error('本地服务退出 ' + code + ' ' + output));});
  });
  const response = await fetch(url);
  assert.equal(response.status,200);
  assert.match(await response.text(),/拾光画册工坊/);
  assert.equal((await fetch(url,{method:'HEAD'})).status,200);
  assert.equal((await fetch(new URL('不存在',url))).status,404);
  console.log('本地启动通过 HTTP 200 / HEAD 200 / 缺失文件 404');
  await checkBrowser({url, allFiles, blankFiles, secureFile, demos});
  for (const demo of demos) console.log('示例成品 ' + path.basename(demo.file) + ' · ' + Buffer.byteLength(demo.html).toLocaleString('en') + ' bytes');
} finally {
  if (server && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server,'exit');
    server.kill('SIGTERM');
    await stopped;
    console.log('本地冒烟服务已退出。');
  }
  await Promise.all(paths.map(file => rm(file,{force:true})));
  await rmdir(work);
}
