import { Capacitor, registerPlugin } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

(function bootNativeUpdater() {
  const root = window.MultiAI || (window.MultiAI = {});
  const RELEASE_API = 'https://vodaivungzvo-cell.github.io/multi-AI/ota/latest.json';
  const VERSION_KEY = 'multi-ai-ota-applied-version';
  const LocalOtaBridge = registerPlugin('LocalOtaBridge');
  const state = root.nativeUpdater = {
    provider: 'github-pages', state: Capacitor.isNativePlatform() ? 'checking' : 'web',
    availableVersion: null, currentVersion: null, downloadPage: null, localFile: false,
    downloadPercent: 0, lastError: null, checkForUpdates, installUpdate, importLocalZip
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
    async function importLocalZip() {
    if (!Capacitor.isNativePlatform()) throw new Error('Nhập ZIP OTA chỉ khả dụng trong APK Android.');
    const versionInput = document.getElementById('ota-local-version');
    const version = String(versionInput?.value || '').trim();
    if (!/^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
      throw new Error('Hãy nhập phiên bản OTA dạng 1.0.123 trước khi chọn ZIP.');
    }
    try {
      state.state = 'checking'; publish('Đang mở bộ chọn file OTA…');
      const picked = await LocalOtaBridge.pickZip();
      if (!picked?.url) throw new Error('Không nhận được file OTA.');
      pendingAssetUrl = picked.url;
      state.availableVersion = version;
      state.localFile = true;
      state.lastError = null;
      state.state = 'available';
      publish('Đã nhận ' + (picked.fileName || 'file OTA') + ' (' + Math.round((picked.size || 0) / 1024 / 1024 * 10) / 10 + ' MB). Sẵn sàng xác minh và cài bản ' + version + '.');
      return { available: true, version, local: true };
    } catch (error) {
      state.state = 'error'; state.lastError = String(error?.message || error);
      publish('Không nhập được ZIP OTA: ' + state.lastError);
      throw error;
    }
  }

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
          nativeVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(candidate) ? candidate : '';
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
        state.localFile = false; publish('Có bản OTA ' + version + '. Bạn có thể tải và cài khi sẵn sàng.');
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
        if (state.localFile) { try { await LocalOtaBridge.stopServing(); } catch (_) {} }
        state.state = 'installing'; publish('Đã tải xong. Đang áp dụng bản cập nhật…');
        localStorage.setItem(VERSION_KEY, state.availableVersion);
        await CapacitorUpdater.set({ id: bundle.id });
        return { ok: true, version: state.availableVersion };
      } catch (error) {
        if (state.localFile) { try { await LocalOtaBridge.stopServing(); } catch (_) {} }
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
    state.state = 'ready'; publish('Ứng dụng đã sẵn sàng. Không tự kiểm tra hay tự cài cập nhật. Hãy nhấn “Kiểm tra cập nhật” khi bạn muốn.');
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
