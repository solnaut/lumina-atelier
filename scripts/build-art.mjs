import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { build } from 'esbuild';

export const root = fileURLToPath(new URL('../', import.meta.url));

export async function loadSource(entries) {
  const result = await build({
    absWorkingDir: root, bundle: true, write: false, format: 'esm', platform: 'node', target: 'node20',
    stdin: { contents: entries, resolveDir: root, sourcefile: 'entry.ts' },
    plugins: [{
      name: 'inline-script-source',
      setup(builder) {
        builder.onResolve({ filter: /\.js\?raw$/ }, args => ({
          path: fileURLToPath(new URL(args.path.replace(/\?raw$/, ''), 'file:///' + args.resolveDir.replaceAll('\\','/').replace(/^\//,'') + '/')),
        }));
        builder.onLoad({ filter: /[\\/]shared[\\/](sound|interactions|stages|runtime)\.js$/ }, async args => {
          const { readFile } = await import('node:fs/promises');
          return { contents: await readFile(args.path, 'utf8'), loader: 'text' };
        });
      },
    }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
}

export const painter = (width, height) => {
  const art = createCanvas(width, height);
  return { context: art.getContext('2d'), encode: quality => 'data:image/webp;base64,' + art.encodeSync('webp',Math.round(quality * 100)).toString('base64') };
};

export async function prepareArt() {
  const { createDemo } = await loadSource("export { createDemo } from './src/utils/demoContent.ts'");
  const art = new Map();
  for (const id of ['coast', 'vows']) for (const photo of createDemo(id, painter).photos) {
    const index = Number(photo.id.split('-')[1]);
    art.set(index, { index, src: photo.src, thumb: photo.thumb });
  }
  const folder = new URL('../public/art/', import.meta.url);
  await mkdir(folder, { recursive:true });
  for (const { index, src, thumb } of art.values()) {
    const save = (variant, data) => writeFile(new URL(index + '-' + variant + '.webp',folder), Buffer.from(data.split(',')[1], 'base64'));
    await Promise.all([save('full',src),save('thumb',thumb)]);
  }
  console.log('已绘制并封装 ' + art.size + ' 幅离线示例图。');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await prepareArt();
