import { CapacitorHttp } from '@capacitor/core';
import { version } from '../../package.json';
import { androidFiles, isDesktop } from './nativeApp';
import type { Update } from '@tauri-apps/plugin-updater';

declare const __LUMINA_VERSION_CODE__: number;
export const appVersion = version;
const releaseRoot = 'https://github.com/solnaut/lumina-atelier/releases';
const channels = [
  { label: 'GitHub 直连', prefix: '' },
  { label: '备用线路 1', prefix: 'https://gh-proxy.com/' },
  { label: '备用线路 2', prefix: 'https://cors.isteed.cc/' },
];

export type AndroidLink = { label: string; url: string };
export type AppUpdate =
  | { kind: 'desktop'; version: string; notes: string; update: Update }
  | { kind: 'android'; version: string; notes: string; links: AndroidLink[]; releasePageUrl: string };

function compareVersions(left: string, right: string) {
  const a = left.split('.').map(Number), b = right.split('.').map(Number);
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

type AndroidManifest = {
  version: string; versionCode: number; pubDate: string; notes: string; url: string;
  mirrorUrls: string[]; releasePageUrl: string; sha256: string;
};

export function parseAndroidUpdate(value: unknown): AndroidManifest {
  const data = (typeof value === 'string' ? JSON.parse(value) : value) as Partial<AndroidManifest> | null;
  if (!data || typeof data.version !== 'string' || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(data.version)
      || data.version.split('.').some(part => !Number.isSafeInteger(Number(part)))
      || typeof data.versionCode !== 'number' || !Number.isSafeInteger(data.versionCode)
      || data.versionCode < 1 || data.versionCode > 2_100_000_000
      || typeof data.pubDate !== 'string' || !Number.isFinite(Date.parse(data.pubDate))
      || typeof data.notes !== 'string' || typeof data.sha256 !== 'string'
      || !/^[a-f\d]{64}$/i.test(data.sha256)) {
    throw new Error('Android 更新清单格式无效');
  }
  const tag = 'v' + data.version;
  const expected = releaseRoot + '/download/' + tag + '/lumina-atelier-' + data.version + '-android.apk';
  if (data.url !== expected || data.releasePageUrl !== releaseRoot + '/tag/' + tag
      || !Array.isArray(data.mirrorUrls)
      || !channels.slice(1).every((channel, index) => data.mirrorUrls?.[index] === channel.prefix + expected)) {
    throw new Error('Android 更新清单的下载地址无效');
  }
  return data as AndroidManifest;
}

export async function checkForUpdate(): Promise<AppUpdate | null> {
  if (isDesktop) {
    const { check } = await import('@tauri-apps/plugin-updater');
    const update = await check({ timeout: 8000 });
    return update ? { kind: 'desktop', version: update.version, notes: update.body || '', update } : null;
  }

  for (const [index, channel] of channels.entries()) {
    try {
      const response = await CapacitorHttp.get({
        url: channel.prefix + releaseRoot + '/latest/download/android-latest.json',
        connectTimeout: 8000, readTimeout: 8000, responseType: 'text',
      });
      if (response.status !== 200) continue;
      const data = parseAndroidUpdate(response.data);
      const versionOrder = compareVersions(data.version, appVersion);
      if (versionOrder <= 0) return null;
      if (data.versionCode <= __LUMINA_VERSION_CODE__) continue;
      const links = [data.url, ...data.mirrorUrls].slice(0, channels.length)
        .map((url, i) => ({ label: channels[i].label, url }));
      const [preferred] = links.splice(index, 1);
      return { kind: 'android', version: data.version, notes: data.notes, links: [preferred, ...links], releasePageUrl: data.releasePageUrl };
    } catch {
      // A mirror can return HTML or a network error. Try the next line.
    }
  }
  throw new Error('暂时无法连接更新服务');
}

export async function installDesktop(update: Update, onProgress: (progress: number | null) => void) {
  let total = 0, received = 0;
  await update.downloadAndInstall(event => {
    if (event.event === 'Started') total = event.data.contentLength || 0;
    if (event.event === 'Progress') received += event.data.chunkLength;
    onProgress(event.event === 'Finished' ? 100 : total ? Math.min(100, Math.round(received / total * 100)) : null);
  });
  const { relaunch } = await import('@tauri-apps/plugin-process');
  await relaunch();
}

export async function openAndroidLink(url: string) {
  await androidFiles.openExternal({ url });
}
