import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const windows = process.platform === 'win32';
const devTools = process.env.LUMINA_DEVTOOLS ?? (windows && existsSync('D:/software/DevTools') ? 'D:/software/DevTools' : '');
export const devPath = name => devTools ? join(devTools, name) : undefined;
export const toolsEnv = { ...process.env };
for (const [name, directory] of Object.entries({
  JAVA_HOME: 'jdk-21', ANDROID_HOME: 'android-sdk', GRADLE_USER_HOME: 'gradle-home',
  ANDROID_USER_HOME: 'android-user-home', CARGO_HOME: 'cargo', RUSTUP_HOME: 'rustup',
})) {
  const path = devPath(directory);
  if (!toolsEnv[name] && path && existsSync(path)) toolsEnv[name] = path;
}
const binPaths = [toolsEnv.JAVA_HOME, toolsEnv.CARGO_HOME].filter(Boolean).map(path => join(path, 'bin'));
const pathKey = Object.keys(toolsEnv).find(key => key.toLowerCase() === 'path') || 'PATH';
toolsEnv[pathKey] = [...binPaths, toolsEnv[pathKey]].filter(Boolean).join(windows ? ';' : ':');

export const readJSON = path => JSON.parse(readFileSync(join(root, path), 'utf8'));
export const writeJSON = (path, data) => writeFileSync(join(root, path), JSON.stringify(data, null, 2) + '\n');

export function run(command, args, { cwd = root, env = toolsEnv, capture = false, quiet = false, allowFailure = false } = {}) {
  const stdio = quiet ? ['ignore', 'ignore', 'pipe'] : capture ? ['ignore', 'pipe', 'pipe'] : 'inherit';
  const result = spawnSync(command, args, { cwd, env, stdio, encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    const detail = result.stderr?.trim();
    throw new Error(command + ' failed (' + (result.status ?? result.signal) + ')' + (detail ? '\n' + detail : ''));
  }
  return capture || allowFailure ? result : undefined;
}

export function npmTool(name, bin, args, options) {
  const folder = join(root, 'node_modules', name);
  const manifest = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
  const script = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin[bin];
  return run(process.execPath, [join(folder, script), ...args], options);
}

export const signingFile = process.env.LUMINA_SIGNING_CONFIG ?? (devTools
  ? join(devTools, 'keystores', 'lumina-atelier', 'signing.local.json')
  : undefined);

export function signingSettings() {
  const local = signingFile && existsSync(signingFile) ? JSON.parse(readFileSync(signingFile, 'utf8')) : {};
  return {
    androidKeystore: process.env.LUMINA_ANDROID_KEYSTORE ?? local.androidKeystore,
    androidAlias: process.env.LUMINA_ANDROID_KEY_ALIAS ?? local.androidAlias,
    androidPassword: process.env.LUMINA_ANDROID_STORE_PASSWORD ?? local.androidPassword,
    tauriKey: process.env.TAURI_SIGNING_PRIVATE_KEY ?? local.tauriKey,
    tauriPassword: process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD ?? local.tauriPassword,
  };
}
