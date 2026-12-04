import assert from 'node:assert/strict';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readJSON, root } from './native-tools.mjs';

export const repository = 'solnaut/lumina-atelier';
export const releaseRoot = 'https://github.com/' + repository + '/releases';
export const mirrors = ['https://gh-proxy.com/', 'https://cors.isteed.cc/'];
export const apps = join(root, 'release', 'apps');
export const androidGradle = 'android/app/build.gradle';
export const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function versions() {
  const { version } = readJSON('package.json');
  const gradle = readFileSync(join(root, androidGradle), 'utf8');
  const versionCode = Number(gradle.match(/^\s*versionCode\s+(\d+)\s*$/m)?.[1]);
  assert(versionPattern.test(version) && Number.isSafeInteger(versionCode) && versionCode > 0 && versionCode <= 2_100_000_000);
  assert.equal(gradle.match(/versionName "([^"]+)"/)?.[1], version, 'Android version must match package.json');
  assert.equal(readJSON('src-tauri/tauri.conf.json').version, version, 'Tauri version must match package.json');
  assert.equal(readFileSync(join(root, 'src-tauri/Cargo.toml'), 'utf8').match(/^version = "([^"]+)"/m)?.[1], version);
  return { version, versionCode };
}

export function assetNames(version) {
  const prefix = 'lumina-atelier-' + version;
  return { nsis: prefix + '-windows-x64-setup.exe', msi: prefix + '-windows-x64.msi', apk: prefix + '-android.apk' };
}

export function verifyInstaller(file) {
  // Tauri wraps the Minisign public key and signature documents in base64.
  const { pubkey } = readJSON('src-tauri/tauri.conf.json').plugins.updater;
  const publicKeyLine = Buffer.from(pubkey, 'base64').toString('utf8').trim().split(/\r?\n/)[1];
  const signature = readFileSync(file + '.sig', 'utf8').trim();
  const [, signatureLine, comment, globalLine] = Buffer.from(signature, 'base64').toString('utf8').trimEnd().split(/\r?\n/);
  const publicBytes = Buffer.from(publicKeyLine, 'base64');
  const signatureBytes = Buffer.from(signatureLine, 'base64');
  assert.equal(publicBytes.length, 42);
  assert.equal(signatureBytes.length, 74);
  assert(publicBytes.subarray(2, 10).equals(signatureBytes.subarray(2, 10)), 'Installer was signed with a different key.');
  assert.equal(signatureBytes.subarray(0, 2).toString(), 'ED', 'Expected a hashed Minisign signature.');
  const key = createPublicKey({
    key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), publicBytes.subarray(10)]),
    format: 'der', type: 'spki',
  });
  const digest = createHash('blake2b512').update(readFileSync(file)).digest();
  const signed = signatureBytes.subarray(10);
  assert(verify(null, digest, key, signed), 'Installer signature did not verify: ' + file);
  const prefix = 'trusted comment: ';
  assert(comment.startsWith(prefix));
  const trusted = Buffer.concat([signed, Buffer.from(comment.slice(prefix.length))]);
  assert(verify(null, trusted, key, Buffer.from(globalLine, 'base64')), 'Installer trusted comment did not verify: ' + file);
  return signature;
}
