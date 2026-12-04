import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const name = '拾光画册工坊.exe';
const original = path.join(root, name);
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

async function powershell(script) {
  const encoded = Buffer.from("$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = [Text.Encoding]::UTF8;\n" + script, 'utf16le');
  const { stdout } = await promisify(execFile)('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-EncodedCommand', encoded.toString('base64'),
  ], { windowsHide: true, timeout: 15000 });
  return JSON.parse(stdout);
}

const psString = value => "'" + value.replaceAll("'", "''") + "'";

function inspectExecutable(exe) {
  const pe = exe.readUInt32LE(0x3c);
  const optional = pe + 24;
  assert.equal(exe.toString('ascii', 0, 2), 'MZ');
  assert.equal(exe.readUInt32LE(pe), 0x4550);
  assert.equal(exe.readUInt16LE(optional + 68), 2, 'Windows GUI subsystem');
  const magic = exe.readUInt16LE(optional);
  assert.ok([0x10b, 0x20b].includes(magic));
  const sectionTable = optional + exe.readUInt16LE(pe + 20);
  function fileOffset(rva) {
    for (let index = 0; index < exe.readUInt16LE(pe + 6); index++) {
      const entry = sectionTable + index * 40;
      const first = exe.readUInt32LE(entry + 12);
      if (rva >= first && rva < first + exe.readUInt32LE(entry + 16))
        return exe.readUInt32LE(entry + 20) + rva - first;
    }
    throw new Error('无法定位 PE 资源地址 ' + rva);
  }

  const resources = fileOffset(exe.readUInt32LE(optional + (magic === 0x10b ? 96 : 112) + 16));
  function entries(relative) {
    const start = resources + relative;
    const count = exe.readUInt16LE(start + 12) + exe.readUInt16LE(start + 14);
    const children = new Map();
    for (let index = 0; index < count; index++) {
      const entry = start + 16 + index * 8;
      children.set(exe.readUInt32LE(entry), exe.readUInt32LE(entry + 4) & 0x7fffffff);
    }
    return children;
  }
  function resourceData(languageDirectory) {
    const data = resources + entries(languageDirectory).values().next().value;
    const offset = fileOffset(exe.readUInt32LE(data));
    return exe.subarray(offset, offset + exe.readUInt32LE(data + 4));
  }

  const types = entries(0);
  const frames = entries(types.get(3));
  const groups = entries(types.get(14));
  assert.equal(groups.size, 1);
  assert.equal(frames.size, 6);
  const group = resourceData(groups.values().next().value);
  assert.equal(group.readUInt16LE(2), 1);
  assert.equal(group.readUInt16LE(4), 6);
  const sizes = [];
  for (let index = 0; index < frames.size; index++) {
    const entry = 6 + index * 14;
    const size = group[entry] || 256;
    assert.equal(group[entry + 1] || 256, size);
    sizes.push(size);
    const png = resourceData(frames.get(group.readUInt16LE(entry + 12)));
    assert.equal(png.length, group.readUInt32LE(entry + 8));
    assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    let offset = 8;
    let last;
    while (offset < png.length) {
      last = png.toString('ascii', offset + 4, offset + 8);
      assert.ok(!['tEXt', 'iTXt', 'zTXt', 'eXIf'].includes(last), 'ICO PNG 附加块 ' + last);
      offset += png.readUInt32BE(offset) + 12;
    }
    assert.equal(offset, png.length);
    assert.equal(last, 'IEND');
  }
  assert.deepEqual(sizes, [16, 32, 48, 64, 128, 256]);

  const binary = exe.toString('latin1');
  for (const pieces of [
    ['open', 'ai'], ['chat', 'gpt'], ['code', 'x'], ['clau', 'de'],
    ['anth', 'ropic'], ['gemi', 'ni'], ['anti', 'gravity'],
  ]) {
    const marker = pieces.join('');
    assert.doesNotMatch(binary, new RegExp(marker + '|' + [...marker].join('\\x00') + '\\x00', 'i'));
  }
}

async function verifyVersion() {
  const version = await powershell(`
    $file = Get-Item -LiteralPath ${psString(original)}
    $info = $file.VersionInfo
    @{
      title = $info.FileDescription; product = $info.ProductName
      description = $info.Comments; company = $info.CompanyName
      fileVersion = $info.FileVersion; version = [Reflection.AssemblyName]::GetAssemblyName($file.FullName).Version.ToString()
    } | ConvertTo-Json -Compress
  `);
  assert.deepEqual(version, {
    title: '拾光画册工坊', product: '拾光画册工坊 · Lumina Atelier',
    description: '离线多风格照片故事创作工坊', company: 'Lumina Atelier',
    fileVersion: '1.0.0.0', version: '1.0.0.0',
  });
}

function request(port, target, method = 'GET', host = '127.0.0.1:' + port) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1', port, method, path: target, headers: { Host: host },
      agent: false, timeout: 3000,
    }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('timeout', () => req.destroy(new Error('HTTP 验收请求超时 ' + target)));
    req.on('error', reject);
    req.end();
  });
}

async function* distFiles(directory = dist, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    const relative = prefix + entry.name;
    if (entry.isDirectory()) yield* distFiles(file, relative + '/');
    else if (entry.isFile()) yield [file, relative];
  }
}

function checkHeaders(response) {
  assert.equal(response.headers['x-content-type-options'], 'nosniff');
  assert.equal(response.headers['x-lumina-atelier-desktop'], '1');
  assert.equal(response.headers.connection, 'close');
}

async function verifyHttp(status) {
  const { port, pid, files } = status;
  const health = await request(port, '/__lumina_health');
  assert.equal(health.status, 200);
  assert.deepEqual(JSON.parse(health.body), { ok: true, pid, port, files });
  checkHeaders(health);
  const homepage = await readFile(path.join(dist, 'index.html'));
  assert.deepEqual((await request(port, '/')).body, homepage);
  let count = 0;
  for await (const [file, relative] of distFiles()) {
    const target = '/' + relative.split('/').map(encodeURIComponent).join('/');
    const data = await readFile(file);
    for (const method of ['GET', 'HEAD']) {
      const response = await request(port, target, method);
      assert.equal(response.status, 200, target);
      assert.equal(response.headers['content-type'], mime[path.extname(relative)] ?? 'application/octet-stream', target);
      assert.equal(Number(response.headers['content-length']), data.length, target);
      assert.equal(response.headers['cache-control'],
        relative.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache', target);
      checkHeaders(response);
      assert.deepEqual(response.body, method === 'HEAD' ? Buffer.alloc(0) : data, method + ' ' + target);
    }
    count++;
  }
  assert.equal(count, files);
  for (const target of ['/../package.json', '/..%2Fpackage.json', '/%00', '/%5C', '/%3A', '/%GG', '/%C0%AF']) {
    const response = await request(port, target);
    assert.equal(response.status, 400, target);
    checkHeaders(response);
  }
  assert.equal((await request(port, '/missing')).status, 404);
  assert.equal((await request(port, '/', 'GET', 'unrelated.invalid')).status, 400);
  const post = await request(port, '/', 'POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
  assert.equal((await request(port, '/__lumina_shutdown?token=' + status.token)).status, 405);
  assert.equal((await request(port, '/__lumina_shutdown?token=invalid', 'POST')).status, 403);
  assert.equal((await request(port, '/__lumina_health')).status, 200);
  console.log(`内存服务通过 ${count} 个文件的逐字节 GET、HEAD、MIME、缓存和路径校验。`);
}

async function verifyStudio(url) {
  const paths = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const browserPath = [process.env.LUMINA_BROWSER, ...[
    'Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe',
  ].flatMap(relative => paths.map(base => path.join(base, relative)))].find(file => file && existsSync(file));
  const browser = await chromium.launch({
    executablePath: browserPath, headless: true, args: ['--disable-background-networking', '--no-first-run'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, acceptDownloads: true });
    const consoleErrors = [], pageErrors = [], remoteRequests = [];
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.route(/^https?:\/\//i, route => {
      if (route.request().url().startsWith(url)) return route.continue();
      remoteRequests.push(route.request().url());
      return route.abort();
    });
    await page.addInitScript(() => {
      const open = window.open;
      window.open = (...args) => {
        const popup = open.apply(window, args);
        if (popup && !args[0]) popup.print = () => { popup.document.documentElement.dataset.testPrint = 'ready'; };
        return popup;
      };
    });
    page.setDefaultTimeout(12000);
    await page.goto(url);
    assert.match(await page.title(), /拾光画册工坊/);
    const frame = page.frameLocator('iframe');
    assert.equal(await frame.locator('h1').textContent(), '暮春之约');
    assert.equal(await page.locator('.theme-card').count(),16);
    const theme = page.locator('.theme-card[data-theme="film-darkroom"]');
    await theme.click();
    await frame.locator('[data-film]').waitFor();
    assert.equal(await theme.getAttribute('aria-pressed'), 'true');

    const exportMenu = () => page.getByRole('button', { name: '导出作品', exact: true }).click();
    await exportMenu();
    await page.getByLabel('图像画质').selectOption('original');
    const [web] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: '下载互动网页' }).click(),
    ]);
    assert.match(web.suggestedFilename(), /\.html$/);
    assert.equal(await readFile(await web.path(), 'utf8'), await page.locator('iframe').getAttribute('srcdoc'));
    await exportMenu();
    await page.getByRole('button', { name: /高清海报/ }).click();
    const [image] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: '下载高清海报' }).click(),
    ]);
    assert.match(image.suggestedFilename(), /\.png$/);
    const png = await readFile(await image.path());
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(16), 2000);
    assert.ok(png.readUInt32BE(20) > 1000);

    await page.getByRole('button', { name: '故事', exact: true }).click();
    await page.getByRole('switch', { name: '开启纪念日彩蛋锁' }).check();
    await page.getByLabel('纪念日密码').fill('0418');
    await frame.locator('input[type=password]').fill('0418');
    await frame.locator('button[type=submit]').click();
    await frame.locator('[data-film]').waitFor();

    await exportMenu();
    await page.getByRole('button', { name: /工程包/ }).click();
    const [project] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: '下载工程包' }).click(),
    ]);
    assert.match(project.suggestedFilename(), /\.lumina\.json$/);
    const { album } = JSON.parse(await readFile(await project.path(), 'utf8'));
    assert.equal(album.story.password, '0418');
    assert.equal(album.theme, 'film-darkroom');

    await exportMenu();
    await page.getByRole('button', { name: /纪念画册/ }).click();
    const [print] = await Promise.all([
      page.waitForEvent('popup'), page.getByRole('button', { name: '打开打印画册' }).click(),
    ]);
    await print.locator('html[data-test-print="ready"]').waitFor();
    const pdf = await print.pdf({ printBackground: true, preferCSSPageSize: true });
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length, album.photos.length + 2);
    await print.close();
    await page.getByRole('button',{name:'打开本地作品库'}).click();
    await page.getByRole('button',{name:/盛夏毕业礼/}).click();
    await frame.locator('[data-diploma-open]').click();
    await frame.locator('[data-stamp-btn]').click();
    await frame.locator('[data-stamp].stamped').waitFor();
    await frame.locator('[data-cinema-open]').click();
    await frame.locator('[data-cinema-show][open]').waitFor();
    await frame.locator('[data-cinema-close]').click();
    assert.deepEqual(remoteRequests, []);
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(pageErrors, []);
    console.log(`Playwright 通过 16 套风格、毕业示例盖章与放映、HTML、2× PNG（2000 × ${png.readUInt32BE(20)}）、密码锁、工程 JSON 和 A4 PDF，无外部请求或浏览器错误。`);
  } finally { await browser.close(); }
}

const nativeCode = `
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class LuminaWindows {
  public delegate bool Callback(IntPtr hwnd, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(Callback callback, IntPtr data);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out int pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int length);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetTopWindow(IntPtr hwnd);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint command);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd, uint message, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int command);
  public static List<object> Find(int[] pids) {
    var windows = new List<object>();
    EnumWindows(delegate(IntPtr hwnd, IntPtr data) {
      int pid;
      GetWindowThreadProcessId(hwnd, out pid);
      if (Array.IndexOf(pids,pid) >= 0 && IsWindowVisible(hwnd)) {
        var text = new StringBuilder(512);
        if (GetWindowText(hwnd,text,text.Capacity) > 0)
          windows.Add(new {hwnd=hwnd.ToInt64(), pid=pid, title=text.ToString(), minimized=IsIconic(hwnd),
            foreground=GetForegroundWindow()==hwnd});
      }
      return true;
    }, IntPtr.Zero);
    return windows;
  }
  public static IntPtr FirstVisibleWindow(int[] pids, IntPtr foreground) {
    for (IntPtr hwnd = GetTopWindow(IntPtr.Zero); hwnd != IntPtr.Zero; hwnd = GetWindow(hwnd, 2)) {
      int pid;
      GetWindowThreadProcessId(hwnd, out pid);
      if (IsWindowVisible(hwnd) && !IsIconic(hwnd) && (hwnd == foreground || Array.IndexOf(pids, pid) >= 0))
        return hwnd;
    }
    return IntPtr.Zero;
  }
}
`;

async function desktopState(profile) {
  return powershell(`
    Add-Type -TypeDefinition @'
${nativeCode}
'@
    $profile = ([IO.DirectoryInfo]${psString(profile)}).FullName
    $browsers = @(Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe' OR Name = 'chrome.exe'")
    $scoped = [Collections.Generic.HashSet[int]]::new()
    foreach ($browser in $browsers) {
      if ($browser.CommandLine -and $browser.CommandLine.IndexOf($profile, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
        $null = $scoped.Add($browser.ProcessId)
      }
    }
    do {
      $count = $scoped.Count
      foreach ($browser in $browsers) {
        if ($scoped.Contains($browser.ParentProcessId)) { $null = $scoped.Add($browser.ProcessId) }
      }
    } while ($count -ne $scoped.Count)
    $foreground = [LuminaWindows]::GetForegroundWindow()
    @{
      foregroundHwnd = $foreground.ToInt64()
      firstVisibleHwnd = [LuminaWindows]::FirstVisibleWindow([int[]]@($scoped), $foreground).ToInt64()
      processes = @($browsers | Where-Object { $scoped.Contains($_.ProcessId) } | ForEach-Object {
        @{pid = $_.ProcessId; name = $_.Name}
      })
      windows = @([LuminaWindows]::Find([int[]]@($scoped)))
    } | ConvertTo-Json -Depth 4 -Compress
  `);
}

async function windowCommand(window, command) {
  assert.ok(Number.isSafeInteger(window.hwnd) && window.hwnd > 0);
  const call = command === 'minimize'
    ? `[LuminaWindows]::ShowWindowAsync([IntPtr]${window.hwnd}, 6)`
    : `[LuminaWindows]::PostMessage([IntPtr]${window.hwnd}, 16, [IntPtr]::Zero, [IntPtr]::Zero)`;
  assert.equal(await powershell(`
    Add-Type -TypeDefinition @'
${nativeCode}
'@
    (${call}) | ConvertTo-Json -Compress
  `), true, 'Win32 ' + command);
}

async function waitFor(action, label, timeout = 10000) {
  const end = Date.now() + timeout;
  do {
    const value = await action();
    if (value) return value;
    await pause(120);
  } while (Date.now() < end);
  throw new Error('等待超时 ' + label);
}

const running = child => child.exitCode === null && child.signalCode === null;

async function awaitExit(child, timeout = 8000) {
  await waitFor(() => !running(child), '进程退出 ' + child.pid, timeout);
  assert.equal(child.exitCode, 0);
}

async function readStatus(child, statusFile) {
  const status = await waitFor(async () => {
    try { return JSON.parse(await readFile(statusFile, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
      if (child.startError) throw child.startError;
      if (!running(child)) throw new Error('启动进程已退出 ' + child.exitCode);
    }
  }, '启动状态文件');
  assert.ok(!status.error, status.error);
  assert.equal(status.pid, child.pid);
  assert.match(status.token, /^[a-f0-9]{64}$/);
  assert.equal(status.url, 'http://127.0.0.1:' + status.port + '/');
  return status;
}

async function verifyReleased(port) {
  await assert.rejects(request(port, '/__lumina_health'), { code: 'ECONNREFUSED' });
  const probe = net.createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}

async function reserveDefaultPort() {
  const reservation = net.createServer();
  try {
    await new Promise((resolve, reject) => {
      reservation.once('error', reject);
      reservation.listen(48722, '127.0.0.1', resolve);
    });
  } catch (error) {
    if (error.code !== 'EADDRINUSE' && error.code !== 'EACCES') throw error;
  }
  return reservation;
}

inspectExecutable(await readFile(original));
await verifyVersion();
console.log('PE 为 Windows GUI，版本属性正确，6 帧内置 PNG 图标和二进制标识检查通过。');

const work = await mkdtemp(path.join(tmpdir(), 'lumina-desktop-test-'));
const isolated = path.join(work, '单文件 运行');
const standalone = path.join(isolated, name);
const profile = path.join(work, '窗口 配置');
const jobs = [];
let reservation;
function launch(statusFile, ...args) {
  const child = spawn(standalone, ['--status-file', statusFile, ...args], {
    cwd: isolated, stdio: 'ignore', windowsHide: false,
  });
  child.on('error', error => { child.startError = error; });
  const job = { child, status: null };
  jobs.push(job);
  return job;
}

try {
  await mkdir(isolated);
  await copyFile(original, standalone);
  assert.deepEqual(await readdir(isolated), [name]);
  const headlessFile = path.join(work, 'headless.json');
  const headless = launch(headlessFile, '--headless-test', '--profile-dir', path.join(work, '无窗口配置'), '--port', '0');
  headless.status = await readStatus(headless.child, headlessFile);
  await verifyHttp(headless.status);
  await verifyStudio(headless.status.url);
  const shutdown = await request(headless.status.port, '/__lumina_shutdown?token=' + headless.status.token, 'POST');
  assert.equal(shutdown.status, 204);
  checkHeaders(shutdown);
  await awaitExit(headless.child);
  await verifyReleased(headless.status.port);
  assert.deepEqual(await readdir(isolated), [name]);
  console.log('临时目录仅含 EXE，令牌关闭成功且端口可立即重新绑定。');

  reservation = await reserveDefaultPort();
  const appFile = path.join(work, 'window.json');
  const app = launch(appFile, '--profile-dir', profile);
  app.status = await readStatus(app.child, appFile);
  assert.notEqual(app.status.port, 48722, '默认端口占用时应切换');
  assert.equal(Number(await readFile(path.join(profile, 'desktop-port.txt'), 'utf8')), app.status.port);
  let observed;
  const appWindow = await waitFor(async () => {
    if (!running(app.child)) throw new Error('独立应用提前退出 ' + app.child.exitCode);
    observed = await desktopState(profile);
    return observed.windows.find(window => window.title.includes('拾光画册工坊'));
  }, '拾光画册工坊独立窗口', 20000).catch(error => {
    throw new Error(error.message + '\n窗口与进程状态 ' + JSON.stringify(observed));
  });
  await windowCommand(appWindow, 'minimize');
  await waitFor(async () => (await desktopState(profile)).windows.some(window =>
    window.hwnd === appWindow.hwnd && window.minimized), '窗口最小化');
  const duplicateFile = path.join(work, 'duplicate.json');
  const duplicate = launch(duplicateFile, '--profile-dir', profile);
  await awaitExit(duplicate.child, 5000);
  assert.ok(!existsSync(duplicateFile), '第二实例不应启动 HTTP 服务');
  let wakeState;
  const restored = await waitFor(async () => {
    wakeState = await desktopState(profile);
    return wakeState.windows.find(window =>
      window.hwnd === appWindow.hwnd && !window.minimized && (wakeState.foregroundHwnd === 0 || window.foreground));
  }, '重复启动恢复原窗口并置于前台').catch(error => {
    throw new Error(error.message + '\n恢复后的窗口状态 ' + JSON.stringify(wakeState));
  });
  const health = await request(app.status.port, '/__lumina_health');
  assert.equal(JSON.parse(health.body).pid, app.child.pid);
  const beforeClose = await desktopState(profile);
  assert.equal(beforeClose.windows.filter(window => window.title.includes('拾光画册工坊')).length, 1);
  assert.ok(beforeClose.processes.some(process => process.pid === restored.pid));
  await windowCommand(restored, 'close');
  await awaitExit(app.child);
  await waitFor(async () => (await desktopState(profile)).processes.length === 0, '独立浏览器进程全部退出');
  await verifyReleased(app.status.port);
  assert.deepEqual(await readdir(isolated), [name]);
  const browserName = beforeClose.processes.find(process => process.pid === restored.pid).name;
  console.log(`独立 ${browserName} 窗口无首次向导，重复启动恢复前台，WM_CLOSE 后启动器和浏览器均退出。`);

  if (reservation.listening) await new Promise(resolve => reservation.close(resolve));
  const reopenFile = path.join(work, 'reopen.json');
  const reopen = launch(reopenFile, '--headless-test', '--profile-dir', profile);
  reopen.status = await readStatus(reopen.child, reopenFile);
  assert.equal(reopen.status.port, app.status.port);
  assert.equal((await request(reopen.status.port, '/__lumina_shutdown?token=' + reopen.status.token, 'POST')).status, 204);
  await awaitExit(reopen.child);
  await verifyReleased(reopen.status.port);
  console.log(`默认端口占用时切换到 ${app.status.port}，重启保持同一端口。`);
} finally {
  if (reservation?.listening) await new Promise(resolve => reservation.close(resolve));
  for (const { child, status } of jobs) {
    if (!running(child)) continue;
    if (status) {
      await request(status.port, '/__lumina_shutdown?token=' + status.token, 'POST').catch(() => {});
      await awaitExit(child, 6000).catch(() => {});
    }
    if (running(child)) {
      child.kill();
      await waitFor(() => !running(child), '测试启动器清理');
    }
  }
  if (existsSync(profile)) {
    const { processes } = await desktopState(profile);
    for (const { pid } of processes) {
      try { process.kill(pid); } catch (error) { if (error.code !== 'ESRCH') throw error; }
    }
  }
  await rm(work, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
}
