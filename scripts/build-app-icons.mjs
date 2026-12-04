import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const source = await readFile('index.html', 'utf8');
const data = source.match(/href="data:image\/svg\+xml,([^"]+)"/)?.[1];
if (!data) throw new Error('index.html 中缺少工坊图标。');
const svg = decodeURIComponent(data).replace('<svg ', '<svg width="1024" height="1024" ');
const image = await loadImage(Buffer.from(svg));
const render = (source, size, inset = 0) => {
  const canvas = createCanvas(size, size);
  canvas.getContext('2d').drawImage(source, inset, inset, size - inset * 2, size - inset * 2);
  return canvas.toBuffer('image/png');
};

await mkdir('assets', { recursive: true });
const png = render(image, 1024);
await writeFile('assets/app-icon.png', png);
const cli = JSON.parse(await readFile('node_modules/@tauri-apps/cli/package.json', 'utf8'));
const result = spawnSync(process.execPath, ['node_modules/@tauri-apps/cli/' + cli.bin.tauri, 'icon', 'assets/app-icon.png'], { stdio: 'inherit' });
if (result.error || result.status !== 0) throw result.error ?? new Error('Tauri 图标生成失败。');

const res = 'android/app/src/main/res';
const master = await loadImage(png);
for (const [density, size] of Object.entries({ mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 })) {
  const dir = res + '/mipmap-' + density;
  await mkdir(dir, { recursive: true });
  await writeFile(dir + '/ic_launcher.png', render(master, size));
  await writeFile(dir + '/ic_launcher_round.png', render(master, size));
  const adaptive = size * 2.25;
  await writeFile(dir + '/ic_launcher_foreground.png', render(master, adaptive, adaptive * .21));
}
