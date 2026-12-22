import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

(function bootNativeUpdater() {
  const root = window.MultiAI || (window.MultiAI = {});
  const RELEASE_API = 'https://vodaivungzvo-cell.github.io/multi-AI/ota/latest.json';
  const VERSION_KEY = 'multi-ai-ota-applied-version';
  const state = root.nativeUpdater = {
    provider: 'github-pages', state: Capacitor.isNativePlatform() ? 'checking' : 'web',
    availableVersion: null, currentVersion: null, downloadPage: null,
    downloadPercent: 0, lastError: null, checkForUpdates, installUpdate
  };
  let pendingAssetUrl = null, checking = null, installing = null;

  function publish(message) {
    window.dispatchEvent(new CustomEvent('multi-ai:ota-state', { detail: { ...state, message: message || '' } }));
    const label = document.getElementById('ota-status');
    if (label) label.textContent = message || state.lastError || state.state;
    const install = document.getElementById('ota-install-button');
    if (install) install.disabled = state.state !== 'available';
    const check = document.getElementById('ota-check-button');
    if (check) check.disabled = ['checking','downloading','installing'].includes(state.state);
    const pct = document.getElementById('ota-progress');
    if (pct) pct.textContent = Math.round(state.downloadPercent || 0) + '%';
    const link = document.getElementById('ota-download-link');
    if (link) { link.href = state.downloadPage || 'https://github.com/vodaivungzvo-cell/multi-AI/releases'; link.hidden = !state.downloadPage; }
    const direct = document.getElementById('ota-package-link');
    if (direct) { direct.href = pendingAssetUrl || '#'; direct.hidden = !pendingAssetUrl; }
  }

  async function checkForUpdates() {
    if (!Capacitor.isNativePlatform()) {
      state.state = 'web'; state.downloadPage = 'https://github.com/vodaivungzvo-cell/multi-AI/releases';
      publish('Đây là bản web. APK Android có tại trang tải GitHub Releases.');
      return { available: false, native: false, downloadPage: state.downloadPage };
    }
    if (checking) return checking;
    checking = (async () => {
      state.state = 'checking'; state.lastError = null;
      publish('Đang kiểm tra bản cập nhật mới nhất…');
      try {
        const response = await fetch(RELEASE_API + '?v=' + Date.now(), { cache: 'no-store' });
        if (response.status === 404) { state.state = 'up-to-date'; publish('Chưa có gói cập nhật nào được phát hành.'); return { available: false }; }
        if (!response.ok) throw new Error('Không đọc được thông tin cập nhật (HTTP ' + response.status + ').');
        const release = await response.json();
        const version = String(release.version || '');
        const downloadUrl = String(release.url || '');
        const downloadPage = String(release.downloadPage || 'https://github.com/vodaivungzvo-cell/multi-AI/releases');
        if (!/^https:\/\/vodaivungzvo-cell\.github\.io\/multi-AI\/ota\/MultiAI-OTA\.zip(?:\?.*)?$/i.test(downloadUrl)) throw new Error('Đường dẫn gói OTA không hợp lệ.');
        if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error('Phiên bản OTA không đúng định dạng.');
        if (!/^https:\/\/github\.com\/vodaivungzvo-cell\/multi-AI\/releases(?:\/.*)?$/i.test(downloadPage)) throw new Error('Đường dẫn tải APK không hợp lệ.');
        let nativeVersion = '';
        try {
          const current = await CapacitorUpdater.current();
          const candidate = String(current?.bundle?.version || '');
          nativeVersion = /^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?$/.test(candidate) ? candidate : '';
        } catch (_) {}
        const appliedVersion = localStorage.getItem(VERSION_KEY) || '';
        state.currentVersion = nativeVersion || appliedVersion || 'Bản tích hợp';
        state.downloadPage = downloadPage; state.availableVersion = version; pendingAssetUrl = downloadUrl;
        // Prefer the native bundle version; localStorage alone can survive a native rollback.
        const isApplied = nativeVersion ? nativeVersion === version : appliedVersion === version;
        if (isApplied) {
          state.state = 'up-to-date'; publish('Bạn đang dùng phiên bản mới nhất (' + version + ').');
          return { available: false, version, downloadPage };
        }
        state.state = 'available';
        publish('Có bản cập nhật ' + version + '! Có thể tải gói hoặc cài ngay trong ứng dụng.');
        return { available: true, version, downloadPage, url: downloadUrl };
      } catch (error) {
        state.state = 'error'; state.lastError = String(error?.message || error);
        publish('Kiểm tra cập nhật thất bại: ' + state.lastError); throw error;
      } finally { checking = null; }
    })();
    return checking;
  }

  async function installUpdate() {
    if (!Capacitor.isNativePlatform()) throw new Error('Cập nhật OTA chỉ áp dụng trong ứng dụng Android.');
    if (installing) return installing;
    if (!pendingAssetUrl || !state.availableVersion) { const found = await checkForUpdates(); if (!found.available) return found; }
    installing = (async () => {
      const previousVersion = localStorage.getItem(VERSION_KEY);
      try {
        state.state = 'downloading'; state.downloadPercent = 0; publish('Đang tải gói cập nhật…');
        const bundle = await CapacitorUpdater.download({ url: pendingAssetUrl, version: state.availableVersion });
        state.state = 'installing'; publish('Đã tải xong. Đang áp dụng bản cập nhật…');
        localStorage.setItem(VERSION_KEY, state.availableVersion);
        await CapacitorUpdater.set({ id: bundle.id });
        return { ok: true, version: state.availableVersion };
      } catch (error) {
        if (previousVersion) localStorage.setItem(VERSION_KEY, previousVersion); else localStorage.removeItem(VERSION_KEY);
        state.state = 'error'; state.lastError = String(error?.message || error);
        publish('Cập nhật thất bại; bản đang dùng vẫn được giữ nguyên. ' + state.lastError); throw error;
      } finally { installing = null; }
    })();
    return installing;
  }

  if (!Capacitor.isNativePlatform()) {
    state.downloadPage = 'https://github.com/vodaivungzvo-cell/multi-AI/releases';
    publish('Bản web đang hoạt động. APK Android có tại trang Releases.'); return;
  }
  CapacitorUpdater.notifyAppReady().then(() => {
    state.state = 'ready'; publish('Ứng dụng đã sẵn sàng. Đang kiểm tra cập nhật nền…');
    window.setTimeout(() => checkForUpdates().catch(() => {}), 1200);
  }).catch(error => {
    state.state = 'error'; state.lastError = String(error?.message || error);
    publish('Không xác nhận được ứng dụng: ' + state.lastError);
  });
  CapacitorUpdater.addListener('downloadProgress', event => {
    state.downloadPercent = Math.max(0, Math.min(100, Number(event?.percent) || 0));
    publish('Đang tải bản cập nhật… ' + Math.round(state.downloadPercent) + '%');
  }).catch(() => {});
  window.addEventListener('multi-ai:ota-state', event => {
    const bar = document.getElementById('ota-progress-bar');
    if (bar) bar.style.width = (event.detail.downloadPercent || 0) + '%';
  });
})();
