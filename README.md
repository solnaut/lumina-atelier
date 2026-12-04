# 拾光画册工坊 · Lumina Atelier

## 开始使用

### Windows 与 Android 下载和更新

在 [GitHub 最新发布](https://github.com/solnaut/lumina-atelier/releases/latest) 下载安装包。

- **Windows 10/11 x64** 通常选择 `-setup.exe`，也可使用 `.msi`。电脑已有 WebView2 时可离线安装。缺少 WebView2 的电脑首次安装需要联网。
- **Android 8.0 及以上**下载 `-android.apk`。首次安装时按系统提示允许浏览器或文件管理器安装应用。
- 安装后编辑、预览和导出画册可离线进行。程序启动后会后台检查更新，也可以点界面里的「检查更新」。Windows 可下载安装并重启，Android 将在浏览器打开 APK 下载地址，下载完按系统提示覆盖安装。更新优先访问 GitHub，备用线路的可用性随网络变化。
- 已安装版本中的作品保存在当前设备。旧便携版或网页版的作品可先导出 `.lumina.json`，再导入新版作品库。

### 原有便携版

在 Windows 10/11 推荐直接双击 `拾光画册工坊.exe`。单文件包含工作室资源，离线运行无需安装 Node.js。工坊优先用 Edge 或 Chrome 打开独立窗口，作品保存在当前 Windows 用户的浏览器配置目录中。

修改源码后，在本目录运行以下命令重新构建并打包。

```powershell
npm install
npx tsc --noEmit
npm run build
npm run build:exe
npm run verify:exe
npm run verify
```

开发时也可双击「启动拾光工坊.bat」打开 `dist/`。批处理和桌面程序使用各自的端口与作品库。迁移到桌面程序、另一台电脑或浏览器时，先从原作品库的导出中心下载 `.lumina.json`，再在新作品库里选择「导入工程」。

## 打包和发布

Windows 需要 Rust MSVC、Visual Studio C++ 工具链和 Windows SDK。Android 需要 JDK 21、Android SDK 37 和 Build Tools 37.0.0。本机自动使用 `D:\software\DevTools` 下的工具和缓存，也可用 `LUMINA_DEVTOOLS` 或相应工具链环境变量指定路径。

```powershell
npm ci
npm run setup:signing
npm run build:desktop
npm run build:android
npm run release:publish -- --version 1.0.1 --notes "更新说明"
```

- 签名初始化只需执行一次。保存并备份同一份 Android 签名证书和 Tauri 更新密钥。默认签名配置位于 `D:\software\DevTools\keystores\lumina-atelier\signing.local.json`，也可通过 `LUMINA_SIGNING_CONFIG` 指定。构建时支持 `LUMINA_ANDROID_KEYSTORE`、`LUMINA_ANDROID_KEY_ALIAS`、`LUMINA_ANDROID_STORE_PASSWORD`、`TAURI_SIGNING_PRIVATE_KEY` 和 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` 覆盖当地配置。
- 安装包和更新清单位于 `release/apps/`。Android 构建默认复用离线缓存，补充 Gradle 依赖时可在当前终端设置 `LUMINA_GRADLE_ONLINE=1`。
- 先提交本次更新，再从干净的 `main` 运行发布命令。指定更高的 `--version` 时脚本同步两端版本、递增 Android 版本号并提交版本变更。省略该选项时沿用当前版本。GitHub CLI 需登录并有发布权限。脚本构建验签、推送 `main`，再上传安装包和清单并设为最新发布。

## 分享与归档

- **互动网页**是一份独立 HTML，可在支持本地 HTML 的浏览器中打开。背景音需要点按播放。开启彩蛋锁时，照片与故事正文会用密码加密。数字密码的搜索空间有限，适合纪念日互动。
- **高清海报**提供三种版式，导出 2 倍像素尺寸 PNG。
- **纪念画册**会打开 A4 排印版，在系统打印窗口选择「另存为 PDF」。
- **工程包**保留续编所需的照片、故事和音频，包含彩蛋锁配置。上传照片以最长边 2200 px 的存储版本保留，原图典藏档沿用存储版本。
- **示例成品**位于 `demo-exports/`，可离线打开。默认作品库会放入《暮春之约》，另一本旅行示例可在作品库新建。
