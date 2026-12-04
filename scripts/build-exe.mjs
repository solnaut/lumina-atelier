import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { createCanvas } from '@napi-rs/canvas';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const compilerDir = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319');
const compiler = path.join(compilerDir, 'csc.exe');
const output = path.join(root, '拾光画册工坊.exe');

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ink = canvas.getContext('2d');
  ink.scale(size / 40, size / 40);
  const ground = ink.createLinearGradient(0, 0, 40, 40);
  ground.addColorStop(0, '#151619');
  ground.addColorStop(1, '#0d0e11');
  ink.fillStyle = ground;
  ink.beginPath();
  ink.roundRect(0, 0, 40, 40, 8);
  ink.fill();
  ink.strokeStyle = '#d4b483';
  ink.lineWidth = size <= 32 ? 2 : 1.35;
  ink.lineJoin = 'round';
  ink.beginPath();
  ink.arc(20, 20, 12, 0, 2 * Math.PI);
  ink.stroke();
  ink.beginPath();
  ink.moveTo(14, 14);
  for (const [x, y] of [[26, 14], [32, 20], [26, 26], [14, 26], [8, 20]]) ink.lineTo(x, y);
  ink.closePath();
  ink.stroke();

  const png = canvas.encodeSync('png');
  const chunks = [png.subarray(0, 8)];
  for (let offset = 8; offset < png.length;) {
    const end = offset + png.readUInt32BE(offset) + 12;
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (!['tEXt', 'iTXt', 'zTXt', 'eXIf'].includes(type)) chunks.push(png.subarray(offset, end));
    offset = end;
  }
  return Buffer.concat(chunks);
}

function iconFile() {
  const sizes = [16, 32, 48, 64, 128, 256];
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  const frames = sizes.map((size, index) => {
    const png = drawIcon(size);
    const entry = 6 + index * 16;
    header[entry] = header[entry + 1] = size % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
    return png;
  });
  return Buffer.concat([header, ...frames]);
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

function* filesIn(directory, prefix = '') {
  const entries = readdirSync(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name < b.name ? -1 : Number(a.name > b.name))) {
    const file = path.join(directory, entry.name);
    const name = prefix + entry.name;
    if (entry.isDirectory()) yield* filesIn(file, name + '/');
    else if (entry.isFile()) yield [file, name];
    else throw new Error('构建目录包含非常规文件 ' + name);
  }
}

function zipFile() {
  const contents = [], directory = [];
  let offset = 0;
  for (const [file, name] of filesIn(dist)) {
    const filename = Buffer.from(name);
    const raw = readFileSync(file);
    const compressed = deflateRawSync(raw, { level: 9 });
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0x0021, 12);
    local.writeUInt32LE(crc32(raw), 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(filename.length, 26);
    contents.push(local, filename, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 30);
    central.writeUInt32LE(offset, 42);
    directory.push(central, filename);
    offset += local.length + filename.length + compressed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(directory.length / 2, 8);
  end.writeUInt16LE(directory.length / 2, 10);
  end.writeUInt32LE(directory.reduce((total, entry) => total + entry.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...contents, ...directory, end]);
}

if (!existsSync(path.join(dist, 'index.html'))) throw new Error('找不到 dist/index.html，请先运行 npm run build。');
if (!existsSync(compiler)) throw new Error('找不到 Windows 自带的 .NET Framework C# 编译器。');

const work = mkdtempSync(path.join(root, '.desktop-build-'));
try {
  const icon = path.join(work, 'lumina.ico');
  const zip = path.join(work, 'dist.zip');
  const executable = path.join(work, path.basename(output));
  writeFileSync(icon, iconFile());
  writeFileSync(zip, zipFile());
  execFileSync(compiler, [
    '-nologo', '-target:winexe', '-codepage:65001', '-optimize+', '-platform:anycpu',
    '-out:' + executable, '-win32icon:' + icon, '-resource:' + zip + ',lumina.dist.zip',
    ...['System', 'System.Core', 'System.Drawing', 'System.Windows.Forms', 'System.IO.Compression',
      'System.Web.Extensions'].map(name => '-r:' + path.join(compilerDir, name + '.dll')),
    path.join(root, 'desktop', 'LuminaLauncher.cs'),
  ], { cwd: compilerDir, stdio: 'inherit', windowsHide: true, timeout: 30000 });
  renameSync(executable, output);
  console.log(path.basename(output) + ' · ' + statSync(output).size.toLocaleString('en') + ' bytes');
} finally {
  rmSync(work, { recursive: true, force: true });
}
