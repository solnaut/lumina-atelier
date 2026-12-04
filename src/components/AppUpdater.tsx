import { useEffect, useRef, useState } from 'react';
import { appVersion, checkForUpdate, installDesktop, openAndroidLink } from '../utils/appUpdater';
import type { AppUpdate } from '../utils/appUpdater';
import { isAndroid, isDesktop } from '../utils/nativeApp';
import './AppUpdater.css';

export function AppUpdater() {
  return isAndroid || isDesktop ? <NativeUpdater/> : null;
}

function NativeUpdater() {
  const pending = useRef(false);
  const current = useRef<AppUpdate | null>(null);
  const [update, setUpdate] = useState<AppUpdate | null>(null);
  const [visible, setVisible] = useState(false);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [panelStatus, setPanelStatus] = useState('');

  async function check(manual: boolean) {
    if (pending.current) return;
    pending.current = true;
    setChecking(true);
    if (manual) setStatus('正在检查更新…');
    try {
      const next = await checkForUpdate();
      if (current.current?.kind === 'desktop') void current.current.update.close().catch(() => {});
      current.current = next;
      setUpdate(next);
      setPanelStatus('');
      setVisible(Boolean(next));
      if (manual) setStatus(next ? '发现新版' : '已是最新版本');
    } catch {
      if (manual) setStatus('暂时连不上更新服务。可开启代理后重试，或稍后再试。');
    } finally {
      pending.current = false;
      setChecking(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void check(false), 3000);
    return () => window.clearTimeout(timer);
  }, []);

  async function install() {
    if (!update || installing || checking) return;
    setPanelStatus('');
    if (update.kind === 'android') {
      await openLink(update.links[0].url, true);
      return;
    }
    setProgress(null);
    setInstalling(true);
    try {
      await installDesktop(update.update, setProgress);
    } catch {
      setPanelStatus('更新未完成。请检查网络后重新检查更新。');
      setInstalling(false);
    }
  }

  async function openLink(url: string, file = false) {
    try {
      await openAndroidLink(url);
      setPanelStatus(file ? '下载将在浏览器中开始。下载后打开 APK 并按系统提示安装。' : '');
    } catch {
      setPanelStatus('无法打开下载地址。请尝试备用线路或发布页。');
    }
  }

  return <footer className="native-updater">
    {status && <span className="update-feedback" role="status">{status}</span>}
    <span className="update-version">v{appVersion}</span>
    <button type="button" className="update-check" aria-expanded={visible} disabled={installing || checking}
      onClick={() => void check(true)}>{checking ? '检查中…' : '检查更新'}</button>
    {visible && update && <section className="update-card" aria-label="应用更新">
      <h2>发现新版本</h2>
      <p className="update-versions">v{appVersion} → <strong>v{update.version}</strong></p>
      {update.notes && <p className="update-notes">{update.notes}</p>}
      {installing && <label className="update-progress">
        {progress === 100 ? '正在安装…' : progress === null ? '正在下载…' : '下载中 · ' + progress + '%'}
        <progress max={100} value={progress ?? undefined}/>
      </label>}
      {panelStatus && <p className="update-panel-status" role="status">{panelStatus}</p>}
      {update.kind === 'android' && <div className="update-links">
        {update.links.slice(1).map(link =>
          <button type="button" key={link.url} onClick={() => void openLink(link.url, true)}>{link.label}</button>)}
        <button type="button" onClick={() => void openLink(update.releasePageUrl)}>发布页</button>
      </div>}
      <div className="update-actions">
        <button type="button" className="secondary" disabled={installing} onClick={() => setVisible(false)}>稍后</button>
        <button type="button" className="primary" disabled={installing || checking} onClick={() => void install()}>
          {update.kind === 'desktop' ? '立即更新并重启' : '一键下载新版 APK'}
        </button>
      </div>
    </section>}
  </footer>;
}
