import { Capacitor, registerPlugin } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

(function bootNativeUpdater() {
  const root = window.MultiAI || (window.MultiAI = {});
  const RELEASE_API = 'https://vodaivungzvo-cell.github.io/multi-AI/ota/latest.json';
  const VERSION_KEY = 'multi-ai-ota-applied-version';
  const LocalOtaBridge = registerPlugin('LocalOtaBridge');
  let pendingAssetUrl = null;
  let checking = null;
  let installing = null;

  const state = root.nativeUpdater = {
    provider: 'manual-github-pages',
    state: Capacitor.isNativePlatform() ? 'ready' : 'web',
    availableVersion: null,
    currentVersion: null,
    downloadPage: null,
    localFile: false,
    downloadPercent: 0,
    lastError: null,
    checkForUpdates,
    installUpdate,
    importLocalZip
  };

  function publish(message) {
    window.dispatchEvent(new CustomEvent('multi-ai:ota-state', {
      detail: { ...state, message: message || '' }
    }));
    const label = document.getElementById('ota-status');
    if (label) label.textContent = message || state.lastError || state.state;
    const install = document.getElementById('ota-install-button');
    if (install) install.disabled = state.state !== 'available';
    const check = document.getElementById('ota-check-button');
    if (check) check.disabled = ['checking', 'downloading', 'installing'].includes(state.state);
    const importButton = document.getElementById('ota-import-button');
    if (importButton) importButton.disabled = ['checking', 'downloading', 'installing'].includes(state.state);
    const pct = document.getElementById('ota-progress');
    if (pct) pct.textContent = Math.round(state.downloadPercent || 0) + '%';
    const link = document.getElementById('ota-download-link');
    if (link) {
      link.href = state.downloadPage || 'https://github.com/vodaivungzvo-cell/multi-AI/releases';
      link.hidden = !state.downloadPage;
    }
    const direct = document.getElementById('ota-package-link');
    if (direct) {
      direct.href = pendingAssetUrl && !state.localFile ? pendingAssetUrl : '#';
      direct.hidden = !pendingAssetUrl || state.localFile;
    }
  }

  async function loadReleaseLabels() {
    try {
      const response = await fetch('./release-info.json?v=' + Date.now(), { cache: 'no-store' });
      if (!response.ok) return;
      const info = await response.json();
      const appLabel = info.releaseType === 'APK'
        ? info.apkVersion
        : (info.otaVersion || info.apkVersion || 'Chưa xác định');
      const appNode = document.getElementById('app-version-label');
      if (appNode) appNode.textContent = appLabel || 'Chưa xác định';
      const otaNode = document.getElementById('ota-version-label');
      if (otaNode && info.otaVersion) otaNode.textContent = info.otaVersion;
    } catch (_) {}
  }

  async function checkForUpdates() {
    if (!Capacitor.isNativePlatform()) {
      state.state = 'web';
      state.downloadPage = 'https://github.com/vodaivungzvo-cell/multi-AI/releases';
      publish('Đây là bản web. APK Android có tại trang GitHub Releases.');
      return { available: false, native: false, downloadPage: state.downloadPage };
    }
    if (checking) return checking;
    checking = (async () => {
      state.state = 'checking';
      state.lastError = null;
      publish('Đang kiểm tra phiên bản OTA theo yêu cầu…');
      try {
        const response = await fetch(RELEASE_API + '?v=' + Date.now(), { cache: 'no-store' });
        if (!response.ok) throw new Error('Không đọc được thông tin OTA (HTTP ' + response.status + ').');
        const release = await response.json();
        const version = String(release.version || '');
        const downloadUrl = String(release.url || '');
        const downloadPage = String(release.downloadPage || 'https://github.com/vodaivungzvo-cell/multi-AI/releases');
        if (!/^https:\/\/vodaivungzvo-cell\.github\.io\/multi-AI\/ota\/MultiAI-OTA\.zip(?:\?.*)?$/i.test(downloadUrl)) {
          throw new Error('Đường dẫn gói OTA không hợp lệ.');
        }
        if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
          throw new Error('Phiên bản OTA không đúng định dạng.');
        }
        if (!/^https:\/\/github\.com\/vodaivungzvo-cell\/multi-AI\/releases(?:\/.*)?$/i.test(downloadPage)) {
          throw new Error('Đường dẫn trang tải không hợp lệ.');
        }
        let nativeVersion = '';
        try {
          const current = await CapacitorUpdater.current();
          const candidate = String(current?.bundle?.version || '');
          nativeVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(candidate) ? candidate : '';
        } catch (_) {}
        const appliedVersion = localStorage.getItem(VERSION_KEY) || '';
        state.currentVersion = nativeVersion || appliedVersion || 'Bản APK tích hợp';
        state.downloadPage = downloadPage;
        state.availableVersion = version;
        pendingAssetUrl = downloadUrl;
        state.localFile = false;
        const otaNode = document.getElementById('ota-version-label');
        if (otaNode) otaNode.textContent = String(release.label || ('OTA ' + version));
        const isApplied = nativeVersion ? nativeVersion === version : appliedVersion === version;
        if (isApplied) {
          state.state = 'up-to-date';
          publish('Bạn đang dùng OTA mới nhất (' + version + ').');
          return { available: false, version, downloadPage };
        }
        state.state = 'available';
        publish('Có bản OTA ' + version + '. Nhấn “Tải và cài cập nhật” nếu muốn nâng cấp.');
        return { available: true, version, downloadPage, url: downloadUrl };
      } catch (error) {
        state.state = 'error';
        state.lastError = String(error?.message || error);
        publish('Kiểm tra OTA thất bại: ' + state.lastError);
        throw error;
      } finally {
        checking = null;
      }
    })();
    return checking;
  }

  async function importLocalZip() {
    if (!Capacitor.isNativePlatform()) throw new Error('Nhập ZIP OTA chỉ khả dụng trong APK Android.');
    const versionInput = document.getElementById('ota-local-version');
    let version = String(versionInput?.value || '').trim();
    if (version && !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
      throw new Error('Phiên bản phải có dạng 1.0.123.');
    }
    try {
      state.state = 'checking';
      publish('Đang mở bộ chọn file OTA…');
      const picked = await LocalOtaBridge.pickZip();
      if (!picked?.url) throw new Error('Không nhận được file OTA.');
      version = String(picked.version || version).trim();
      if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
        await LocalOtaBridge.stopServing();
        throw new Error('ZIP chưa có phiên bản nhúng. Hãy nhập phiên bản dạng 1.0.123 rồi chọn lại file.');
      }
      if (versionInput) versionInput.value = version;
      pendingAssetUrl = picked.url;
      state.availableVersion = version;
      state.localFile = true;
      state.lastError = null;
      state.state = 'available';
      publish('Đã nhận ' + (picked.fileName || 'file OTA') + ' (' +
        Math.round((picked.size || 0) / 1024 / 1024 * 10) / 10 +
        ' MB). Đã kiểm tra cấu trúc ZIP. Sẵn sàng cài OTA ' + version + '.');
      return { available: true, version, local: true };
    } catch (error) {
      state.state = 'error';
      state.lastError = String(error?.message || error);
      publish('Không nhập được ZIP OTA: ' + state.lastError);
      throw error;
    }
  }

  async function installUpdate() {
    if (!Capacitor.isNativePlatform()) throw new Error('Cập nhật OTA chỉ áp dụng trong APK Android.');
    if (installing) return installing;
    if (!pendingAssetUrl || !state.availableVersion) {
      const found = await checkForUpdates();
      if (!found.available) return found;
    }
    installing = (async () => {
      const previousVersion = localStorage.getItem(VERSION_KEY);
      const wasLocal = state.localFile;
      try {
        state.state = 'downloading';
        state.downloadPercent = 0;
        publish('Đang tải và xác minh gói OTA…');
        const bundle = await CapacitorUpdater.download({
          url: pendingAssetUrl,
          version: state.availableVersion
        });
        if (wasLocal) {
          try { await LocalOtaBridge.stopServing(); } catch (_) {}
        }
        state.state = 'installing';
        publish('Đã tải và xác minh gói. Đang kích hoạt OTA…');
        localStorage.setItem(VERSION_KEY, state.availableVersion);
        await CapacitorUpdater.set({ id: bundle.id });
        return { ok: true, version: state.availableVersion };
      } catch (error) {
        if (wasLocal) {
          try { await LocalOtaBridge.stopServing(); } catch (_) {}
        }
        if (previousVersion) localStorage.setItem(VERSION_KEY, previousVersion);
        else localStorage.removeItem(VERSION_KEY);
        state.state = 'error';
        state.lastError = String(error?.message || error);
        publish('Cập nhật thất bại; bản đang dùng vẫn được giữ nguyên. ' + state.lastError);
        throw error;
      } finally {
        installing = null;
      }
    })();
    return installing;
  }

  loadReleaseLabels();
  if (!Capacitor.isNativePlatform()) {
    state.downloadPage = 'https://github.com/vodaivungzvo-cell/multi-AI/releases';
    publish('Bản web đang hoạt động. APK Android có tại trang GitHub Releases.');
    return;
  }

  // Manual-only policy: acknowledge the current bundle, but never check or install on startup.
  CapacitorUpdater.notifyAppReady().then(() => {
    state.state = 'ready';
    publish('Ứng dụng đã sẵn sàng. Không tự kiểm tra hoặc tự cài OTA khi mở app.');
  }).catch(error => {
    state.state = 'error';
    state.lastError = String(error?.message || error);
    publish('Không xác nhận được ứng dụng: ' + state.lastError);
  });

  CapacitorUpdater.addListener('downloadProgress', event => {
    state.downloadPercent = Math.max(0, Math.min(100, Number(event?.percent) || 0));
    publish('Đang tải bản OTA… ' + Math.round(state.downloadPercent) + '%');
    const bar = document.getElementById('ota-progress-bar');
    if (bar) bar.style.width = state.downloadPercent + '%';
  }).catch(() => {});
})();
