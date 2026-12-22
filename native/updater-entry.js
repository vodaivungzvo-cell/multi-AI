import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

(function bootNativeUpdater() {
  const root = window.MultiAI || (window.MultiAI = {});
  const RELEASE_API = 'https://vodaivungzvo-cell.github.io/multi-AI/ota/latest.json';
  const VERSION_KEY = 'multi-ai-ota-applied-version';

  const state = root.nativeUpdater = {
    provider: 'github-pages',
    state: Capacitor.isNativePlatform() ? 'checking' : 'web',
    availableVersion: null,
    currentVersion: null,
    downloadUrl: null,
    downloadPercent: 0,
    lastError: null,
    checkForUpdates,
    installUpdate
  };
  let pendingAssetUrl = null;
  let checking = null;
  let installing = null;

  function publish(message) {
    const detail = { ...state, message: message || '' };
    window.dispatchEvent(new CustomEvent('multi-ai:ota-state', { detail }));
    const label = document.getElementById('ota-status');
    if (label) label.textContent = message || state.lastError || state.state;
    const install = document.getElementById('ota-install-button');
    if (install) install.disabled = state.state !== 'available' && state.state !== 'downloaded';
    const check = document.getElementById('ota-check-button');
    if (check) check.disabled = state.state === 'checking' || state.state === 'downloading' || state.state === 'installing';
    const pct = document.getElementById('ota-progress');
    if (pct) pct.textContent = Math.round(state.downloadPercent || 0) + '%';
    const link = document.getElementById('ota-download-link');
    if (link) { link.href = state.downloadUrl || '#'; link.hidden = !state.downloadUrl; }
  }

  async function checkForUpdates() {
    if (!Capacitor.isNativePlatform()) {
      state.state = 'web';
      publish('Bản web tự cập nhật qua GitHub Pages; OTA APK chỉ hoạt động trong ứng dụng Android.');
      return { available: false, native: false };
    }
    if (checking) return checking;
    checking = (async () => {
      state.state = 'checking';
      state.lastError = null;
      publish('Đang kiểm tra phiên bản mới…');
      try {
        const response = await fetch(RELEASE_API + '?v=' + Date.now(), { cache: 'no-store' });
        if (response.status === 404) {
          state.state = 'up-to-date';
          publish('Chưa có gói OTA nào được phát hành.');
          return { available: false };
        }
        if (!response.ok) throw new Error('GitHub trả về HTTP ' + response.status);
        const release = await response.json();
        const version = String(release.version || '');
        const downloadUrl = String(release.url || '');
        if (!/^https:\/\/vodaivungzvo-cell\.github\.io\/multi-AI\/ota\/MultiAI-OTA\.zip(?:\?.*)?$/i.test(downloadUrl)) {
          throw new Error('Địa chỉ OTA trên GitHub Pages không hợp lệ.');
        }
        if (!/^ota-[A-Za-z0-9._-]+$/.test(version)) throw new Error('Mã phiên bản OTA không hợp lệ.');
        const asset = { browser_download_url: downloadUrl };
        state.currentVersion = localStorage.getItem(VERSION_KEY) || 'Bản tích hợp';
        if (localStorage.getItem(VERSION_KEY) === version) {
          state.state = 'up-to-date';
          state.availableVersion = version;
          state.downloadUrl = downloadUrl;
          publish('Ứng dụng đã ở phiên bản mới nhất (' + version + ').');
          return { available: false, version };
        }
        pendingAssetUrl = asset.browser_download_url;
        state.downloadUrl = downloadUrl;
        state.availableVersion = version;
        state.state = 'available';
        publish('Có bản cập nhật ' + version + '. Bạn có thể tải và cài ngay.');
        return { available: true, version };
      } catch (error) {
        state.state = 'error';
        state.downloadUrl = null;
        state.lastError = String(error && error.message || error);
        publish('Không kiểm tra được cập nhật: ' + state.lastError);
        throw error;
      } finally {
        checking = null;
      }
    })();
    return checking;
  }

  async function installUpdate() {
    if (!Capacitor.isNativePlatform()) throw new Error('OTA APK chỉ hỗ trợ trong ứng dụng Android.');
    if (installing) return installing;
    if (!pendingAssetUrl || !state.availableVersion) {
      const result = await checkForUpdates();
      if (!result.available) return result;
    }
    installing = (async () => {
      const previousVersion = localStorage.getItem(VERSION_KEY);
      try {
        state.state = 'downloading';
        state.downloadPercent = 0;
        publish('Đang tải gói cập nhật…');
        const bundle = await CapacitorUpdater.download({
          url: pendingAssetUrl,
          version: state.availableVersion
        });
        state.state = 'installing';
        publish('Đã tải xong. Đang kích hoạt bản cập nhật…');
        localStorage.setItem(VERSION_KEY, state.availableVersion);
        await CapacitorUpdater.set(bundle);
        return { ok: true, version: state.availableVersion };
      } catch (error) {
        if (previousVersion) localStorage.setItem(VERSION_KEY, previousVersion);
        else localStorage.removeItem(VERSION_KEY);
        state.state = 'error';
        state.lastError = String(error && error.message || error);
        publish('Cập nhật thất bại; bản đang dùng vẫn được giữ nguyên. ' + state.lastError);
        throw error;
      } finally {
        installing = null;
      }
    })();
    return installing;
  }

  if (!Capacitor.isNativePlatform()) {
    publish('Bản web tự cập nhật qua GitHub Pages.');
    return;
  }

  // Confirm the current bundle immediately so Capgo's rollback guard is safe.
  CapacitorUpdater.notifyAppReady()
    .then(() => {
      state.state = 'ready';
      publish('Ứng dụng đã sẵn sàng. Đang kiểm tra cập nhật nền…');
      window.setTimeout(() => checkForUpdates().catch(() => {}), 1800);
    })
    .catch((error) => {
      state.state = 'error';
      state.lastError = String(error?.message || error);
      publish('Không xác nhận được trạng thái ứng dụng: ' + state.lastError);
    });

  CapacitorUpdater.addListener('downloadProgress', (event) => {
    state.downloadPercent = Math.max(0, Math.min(100, Number(event?.percent) || 0));
    publish('Đang tải bản cập nhật… ' + Math.round(state.downloadPercent) + '%');
  }).catch(() => {});
  window.addEventListener('multi-ai:ota-state', event => {
    const progress = document.getElementById('ota-progress-bar');
    if (progress) progress.style.width = (event.detail.downloadPercent || 0) + '%';
  });
})();
