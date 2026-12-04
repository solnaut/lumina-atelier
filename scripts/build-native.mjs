import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { apps, assetNames, verifyInstaller, versions } from './release-files.mjs';
import { devPath, npmTool, root, run, signingSettings, toolsEnv, windows } from './native-tools.mjs';

const platform = process.argv[2];
const { version } = versions();
const names = assetNames(version);
const signing = signingSettings();
const webEnv = { ...toolsEnv, VITE_BASE_PATH: './', VITE_OUT_DIR: 'dist' };
mkdirSync(apps, { recursive: true });

function findInstaller(directory, suffix) {
  const files = readdirSync(directory).filter(name => name.endsWith(suffix) && name.includes('_' + version + '_x64'));
  assert.equal(files.length, 1, 'Expected one ' + suffix + ' installer for ' + version + ' in ' + directory);
  return join(directory, files[0]);
}

function desktop() {
  assert(windows, 'Windows NSIS and WiX installers must be built on Windows.');
  assert(signing.tauriKey && signing.tauriPassword !== undefined, 'Tauri signing is missing. Run npm run setup:signing first.');
  const target = join(root, 'src-tauri', 'target');
  const cache = process.env.LUMINA_TAURI_CACHE ?? devPath('tauri-cache');
  const localTools = join(target, '.tauri');
  mkdirSync(target, { recursive: true });
  if (cache && existsSync(cache) && !existsSync(localTools)) symlinkSync(cache, localTools, 'junction');
  const env = {
    ...webEnv,
    CARGO_TARGET_DIR: target,
    TAURI_SIGNING_PRIVATE_KEY: signing.tauriKey,
    TAURI_SIGNING_PRIVATE_KEY_PASSWORD: signing.tauriPassword,
  };
  delete env.TAURI_BUNDLE_DEBUG;
  npmTool('@tauri-apps/cli', 'tauri', ['build', '--ci', '--target', 'x86_64-pc-windows-msvc', '--', '--locked'], { env });
  const bundles = join(target, 'x86_64-pc-windows-msvc', 'release', 'bundle');
  for (const [kind, suffix] of [['nsis', '-setup.exe'], ['msi', '.msi']]) {
    const from = findInstaller(join(bundles, kind), suffix);
    const to = join(apps, names[kind]);
    verifyInstaller(from);
    copyFileSync(from, to);
    copyFileSync(from + '.sig', to + '.sig');
    const size = statSync(to).size;
    console.log(names[kind] + ' (' + size + ' bytes), updater signature verified');
  }
}

function android() {
  assert(signing.androidKeystore && signing.androidAlias && signing.androidPassword, 'Android signing is missing. Run npm run setup:signing first.');
  const sdk = toolsEnv.ANDROID_HOME || toolsEnv.ANDROID_SDK_ROOT;
  assert(sdk && toolsEnv.JAVA_HOME, 'Set ANDROID_HOME and JAVA_HOME (JDK 21).');
  const java = join(toolsEnv.JAVA_HOME, 'bin', windows ? 'java.exe' : 'java');
  const buildTools = join(sdk, 'build-tools', process.env.LUMINA_ANDROID_BUILD_TOOLS ?? '37.0.0');
  const zipalign = join(buildTools, windows ? 'zipalign.exe' : 'zipalign');
  const signer = join(buildTools, 'lib', 'apksigner.jar');
  assert(existsSync(zipalign) && existsSync(signer), 'Android build-tools not found at ' + buildTools);

  assert(process.env.npm_execpath, 'Run this command through npm run build:android.');
  run(process.execPath, [process.env.npm_execpath, 'run', 'build'], { env: webEnv });
  npmTool('@capacitor/cli', 'cap', ['sync', 'android'], { env: webEnv });
  const gradleFlags = ['--no-daemon', 'assembleRelease'];
  if (process.env.LUMINA_GRADLE_ONLINE === '1') {
    const proxy = toolsEnv.HTTPS_PROXY || toolsEnv.HTTP_PROXY;
    if (proxy) {
      const parsed = new URL(proxy);
      assert(/^[\w.:-]+$/.test(parsed.hostname) && /^\d+$/.test(parsed.port), 'Gradle needs an explicit proxy host and port.');
      for (const protocol of ['http', 'https']) {
        gradleFlags.push('-D' + protocol + '.proxyHost=' + parsed.hostname, '-D' + protocol + '.proxyPort=' + parsed.port);
      }
    }
  } else {
    gradleFlags.push('--offline');
  }
  const cwd = join(root, 'android');
  const env = { ...toolsEnv, ANDROID_HOME: sdk };
  if (windows) run(process.env.ComSpec ?? 'cmd.exe', ['/d', '/c', '.\\gradlew.bat', ...gradleFlags], { cwd, env });
  else run('sh', ['./gradlew', ...gradleFlags], { cwd, env });

  const output = join(cwd, 'app', 'build', 'outputs', 'apk', 'release');
  const unsigned = join(output, 'app-release-unsigned.apk');
  const aligned = join(output, 'app-release-aligned.apk');
  const staged = join(output, names.apk);
  try {
    run(zipalign, ['-P', '16', '-f', '4', unsigned, aligned]);
    run(java, ['-jar', signer, 'sign', '--ks', signing.androidKeystore, '--ks-type', 'PKCS12',
      '--ks-key-alias', signing.androidAlias, '--ks-pass', 'env:LUMINA_ANDROID_STORE_PASSWORD',
      '--out', staged, aligned], { env: { ...toolsEnv, LUMINA_ANDROID_STORE_PASSWORD: signing.androidPassword } });
    run(zipalign, ['-c', '-P', '16', '4', staged]);
    run(java, ['-jar', signer, 'verify', '--verbose', '--print-certs', staged]);
    copyFileSync(staged, join(apps, names.apk));
    console.log(names.apk + ' (' + statSync(staged).size + ' bytes), APK alignment and signature verified');
  } finally {
    rmSync(aligned, { force: true });
    rmSync(staged, { force: true });
    rmSync(staged + '.idsig', { force: true });
  }
}

if (platform === 'desktop') desktop();
else if (platform === 'android') android();
else throw new Error('Expected desktop or android.');
