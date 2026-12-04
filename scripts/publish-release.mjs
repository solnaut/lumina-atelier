import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { androidGradle, apps, assetNames, mirrors, releaseRoot, repository, verifyInstaller, versionPattern, versions } from './release-files.mjs';
import { readJSON, root, run, writeJSON } from './native-tools.mjs';

const { values } = parseArgs({ options: { version: { type: 'string' }, notes: { type: 'string' } } });
const current = versions();
const version = values.version ?? current.version;
const notes = values.notes ?? '发布拾光画册工坊 Windows 和 Android 版本。';
const tag = 'v' + version;
assert(versionPattern.test(version) && version.split('.').every(part => Number.isSafeInteger(Number(part))), 'Use --version x.y.z');
const git = (...args) => run('git', args, { capture: true }).stdout.trimEnd();
assert.equal(git('branch', '--show-current'), 'main', 'Publish from main.');
assert.match(git('remote', 'get-url', 'origin'), /^https:\/\/github\.com\/solnaut\/lumina-atelier(?:\.git)?$|^git@github\.com:solnaut\/lumina-atelier(?:\.git)?$/i);
assert.equal(git('status', '--porcelain'), '', 'Commit the changes you want to publish before running release:publish.');
const versionChanged = version !== current.version;
const versionCode = current.versionCode + Number(versionChanged);
const versionFiles = ['package.json', 'package-lock.json', 'src-tauri/tauri.conf.json', 'src-tauri/Cargo.toml', 'src-tauri/Cargo.lock', androidGradle];
const versionWrites = new Map();
let versionCommitted = false;

function writeVersionFile(file, content) {
  const path = join(root, file);
  const previous = versionWrites.get(path)?.previous ?? readFileSync(path, 'utf8');
  writeFileSync(path, content);
  versionWrites.set(path, { previous, content });
}

function replaceVersion(file, pattern, replacement) {
  const path = join(root, file);
  const source = readFileSync(path, 'utf8');
  assert.match(source, pattern, 'Missing version field in ' + file);
  writeVersionFile(file, source.replace(pattern, replacement));
}

if (versionChanged) {
  const incoming = version.split('.').map(Number);
  const previous = current.version.split('.').map(Number);
  const change = incoming.findIndex((part, index) => part !== previous[index]);
  assert(incoming[change] > previous[change] && versionCode <= 2_100_000_000, 'The release version must increase.');
  process.on('exit', () => {
    if (versionCommitted) return;
    for (const [path, { previous, content }] of versionWrites) {
      if (existsSync(path) && readFileSync(path, 'utf8') === content) writeFileSync(path, previous);
    }
  });
  for (const file of ['package.json', 'package-lock.json', 'src-tauri/tauri.conf.json']) {
    const data = readJSON(file);
    data.version = version;
    if (file === 'package-lock.json') data.packages[''].version = version;
    writeVersionFile(file, JSON.stringify(data, null, 2) + '\n');
  }
  replaceVersion('src-tauri/Cargo.toml', /^version = "[^"]+"/m, 'version = "' + version + '"');
  replaceVersion('src-tauri/Cargo.lock', /(\[\[package\]\]\r?\nname = "lumina-atelier"\r?\nversion = )"[^"]+"/,
    (_, prefix) => prefix + '"' + version + '"');
  replaceVersion(androidGradle, /versionName "[^"]+"/, 'versionName "' + version + '"');
  replaceVersion(androidGradle, /versionCode \d+/, 'versionCode ' + versionCode);
  assert.deepEqual(versions(), { version, versionCode });
}

assert(process.env.npm_execpath, 'Run this script through npm run release:publish.');
for (const script of ['build:desktop', 'build:android']) {
  run(process.execPath, [process.env.npm_execpath, 'run', script]);
}

const names = assetNames(version);
const pubDate = new Date().toISOString();
const assetUrl = name => releaseRoot + '/download/' + tag + '/' + name;
const nsisSignature = verifyInstaller(join(apps, names.nsis));
const msiSignature = verifyInstaller(join(apps, names.msi));
const feeds = new Map();
for (const [index, filename] of ['latest.json', 'latest-ghproxy.json', 'latest-isteed.json'].entries()) {
  const prefix = index === 0 ? '' : mirrors[index - 1];
  const nsis = { url: prefix + assetUrl(names.nsis), signature: nsisSignature };
  const msi = { url: prefix + assetUrl(names.msi), signature: msiSignature };
  feeds.set(filename, { version, notes, pub_date: pubDate, platforms: {
    'windows-x86_64': nsis,
    'windows-x86_64-nsis': nsis,
    'windows-x86_64-msi': msi,
  } });
}
const apk = readFileSync(join(apps, names.apk));
feeds.set('android-latest.json', {
  version, versionCode, pubDate, notes, sha256: createHash('sha256').update(apk).digest('hex'),
  url: assetUrl(names.apk), mirrorUrls: mirrors.map(prefix => prefix + assetUrl(names.apk)),
  releasePageUrl: releaseRoot + '/tag/' + tag,
});
const installers = [names.nsis, names.nsis + '.sig', names.msi, names.msi + '.sig', names.apk];
const files = [...installers, ...feeds.keys()];
for (const [filename, content] of feeds) {
  const urls = 'platforms' in content ? Object.values(content.platforms).map(item => item.url) : [content.url, ...content.mirrorUrls];
  for (const url of urls) {
    const direct = mirrors.reduce((value, prefix) => value.startsWith(prefix) ? value.slice(prefix.length) : value, url);
    assert(installers.some(name => direct === assetUrl(name) && existsSync(join(apps, name))), 'Invalid asset URL ' + url);
  }
  writeJSON(join('release', 'apps', filename), content);
}
const notesFile = join(apps, '..', 'notes-' + tag + '.md');
writeFileSync(notesFile, notes + '\n');

if (versionChanged) {
  assert(git('status', '--porcelain').split(/\r?\n/).every(line => versionFiles.includes(line.slice(3))), 'Other files were changed during the build.');
  run('git', ['commit', '-m', 'Release ' + tag, '--', ...versionFiles]);
  versionCommitted = true;
}
assert.equal(git('status', '--porcelain'), '', 'The build changed the working tree.');
const head = git('rev-parse', 'HEAD');
const refs = git('ls-remote', 'origin', 'refs/tags/' + tag, 'refs/tags/' + tag + '^{}');
if (refs) {
  const tagCommit = refs.split('\n').at(-1).split(/\s/)[0];
  assert.equal(tagCommit, head, tag + ' already points to another commit.');
}
run('git', ['push', 'origin', 'main']);

const gh = (args, options) => run('gh', args.concat(['--repo', repository]), options);
const existing = gh(['release', 'view', tag, '--json', 'isDraft'], { capture: true, allowFailure: true });
if (existing.status !== 0) {
  assert.match(existing.stderr, /release not found/i, 'Could not query the GitHub Release.');
  gh(['release', 'create', tag, '--draft', '--target', head, '--title', '拾光画册工坊 ' + tag,
    '--notes-file', notesFile, ...files.map(name => join(apps, name))]);
} else {
  gh(['release', 'upload', tag, ...files.map(name => join(apps, name)), '--clobber']);
}
const uploaded = () => JSON.parse(gh(['release', 'view', tag, '--json', 'assets,isDraft,url'], { capture: true }).stdout);
const draft = uploaded();
for (const name of files) {
  const asset = draft.assets.find(item => item.name === name);
  assert(asset, 'Missing GitHub Release asset ' + name);
  const file = join(apps, name);
  assert.equal(asset.size, statSync(file).size, 'Uploaded asset size differs for ' + name);
  if (asset.digest) assert.equal(asset.digest, 'sha256:' + createHash('sha256').update(readFileSync(file)).digest('hex'));
}
gh(['release', 'edit', tag, '--draft=false', '--latest', '--notes-file', notesFile]);
const published = uploaded();
assert.equal(published.isDraft, false);
for (const name of files) assert.equal(published.assets.find(item => item.name === name)?.url, assetUrl(name));
console.log('Published ' + head + ' at ' + published.url);
