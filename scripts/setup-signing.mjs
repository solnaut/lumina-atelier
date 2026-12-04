import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { npmTool, readJSON, root, run, signingFile, toolsEnv, windows, writeJSON } from './native-tools.mjs';

if (!signingFile) throw new Error('Set LUMINA_SIGNING_CONFIG to a private location outside the repository.');
const configFile = 'src-tauri/tauri.conf.json';
const config = readJSON(configFile);
const directory = dirname(signingFile);
const local = existsSync(signingFile) ? JSON.parse(readFileSync(signingFile, 'utf8')) : {};
const androidKeystore = local.androidKeystore ?? join(directory, 'android-release.p12');
const tauriKey = local.tauriKey ?? join(directory, 'tauri-updater.key');
for (const file of [signingFile, androidKeystore, tauriKey]) {
  const location = relative(root, file);
  if (!isAbsolute(location) && !/^\.\.[\\/]/.test(location)) {
    throw new Error('Signing credentials must be stored outside the repository.');
  }
}
if (config.plugins.updater.pubkey && !existsSync(tauriKey)) {
  throw new Error('Restore the existing Tauri signing key before using this release configuration.');
}
const androidAlias = local.androidAlias ?? process.env.LUMINA_ANDROID_KEY_ALIAS ?? 'lumina-atelier';
if (existsSync(androidKeystore) && !(local.androidPassword || process.env.LUMINA_ANDROID_STORE_PASSWORD)) {
  throw new Error('The Android keystore exists. Set LUMINA_ANDROID_STORE_PASSWORD to its existing password.');
}
const androidPassword = local.androidPassword ?? process.env.LUMINA_ANDROID_STORE_PASSWORD ?? randomBytes(32).toString('base64url');
const tauriPassword = local.tauriPassword ?? process.env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD ?? '';
mkdirSync(directory, { recursive: true, mode: 0o700 });
if (!existsSync(signingFile)) {
  writeFileSync(signingFile, JSON.stringify({ androidKeystore, androidAlias, androidPassword, tauriKey, tauriPassword }, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
}
if (!existsSync(androidKeystore)) {
  const tool = 'keytool' + (windows ? '.exe' : '');
  const keytool = toolsEnv.JAVA_HOME ? join(toolsEnv.JAVA_HOME, 'bin', tool) : tool;
  run(keytool, ['-genkeypair', '-keystore', androidKeystore, '-alias', androidAlias, '-storetype', 'PKCS12', '-keyalg', 'RSA',
    '-keysize', '3072', '-validity', '10000', '-dname', 'CN=Lumina Atelier, O=Solnaut',
    '-storepass:env', 'LUMINA_ANDROID_STORE_PASSWORD'], { env: { ...toolsEnv, LUMINA_ANDROID_STORE_PASSWORD: androidPassword } });
}
if (!existsSync(tauriKey)) {
  const args = ['signer', 'generate', '--ci', '--write-keys', tauriKey];
  if (tauriPassword) args.push('--password', tauriPassword);
  npmTool('@tauri-apps/cli', 'tauri', args, { quiet: true });
}
const pubkey = readFileSync(tauriKey + '.pub', 'utf8').trim();
if (config.plugins.updater.pubkey && config.plugins.updater.pubkey !== pubkey) {
  throw new Error('The existing Tauri public key differs from the application configuration.');
}
if (!config.plugins.updater.pubkey) {
  config.plugins.updater.pubkey = pubkey;
  writeJSON(configFile, config);
}
console.log('Local signing is ready.');
