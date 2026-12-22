import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';

(function bootNativeUpdater() {
  if (!Capacitor.isNativePlatform()) return;

  const root = window.MultiAI || (window.MultiAI = {});
  root.isNativeShell = true;
  root.nativeUpdater = {
    provider: 'capgo',
    state: 'checking',
    lastError: null
  };

  // Must be called immediately so a healthy bundle is not rolled back.
  CapacitorUpdater.notifyAppReady()
    .then(() => {
      root.nativeUpdater.state = 'ready';
      window.dispatchEvent(new CustomEvent('multi-ai:updater-ready'));
    })
    .catch((error) => {
      root.nativeUpdater.state = 'error';
      root.nativeUpdater.lastError = String(error?.message || error);
      window.dispatchEvent(new CustomEvent('multi-ai:updater-error', {
        detail: { message: root.nativeUpdater.lastError }
      }));
    });

  CapacitorUpdater.addListener('downloadProgress', (event) => {
    window.dispatchEvent(new CustomEvent('multi-ai:ota-progress', {
      detail: { percent: Number(event?.percent) || 0 }
    }));
  }).catch(() => {});
})();
