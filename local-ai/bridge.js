/* Stable browser-side seam between Multi-AI and the local inference adapter. */
(function (global) {
  'use strict';
  const VERSION = 1;
  const root = global.MultiAI || (global.MultiAI = {});
  let adapter = null;
  let wasmModule = null;
  let restoreStarted = false;

  function status() {
    if (adapter) return adapter.getStatus();
    if (wasmModule) {
      try { return JSON.parse(wasmModule.local_ai_status_json()); } catch (_) {}
    }
    return {
      protocolVersion: VERSION, state: 'not-loaded', inferenceAvailable: false,
      runtime: 'webllm-webgpu', message: 'Chưa khởi tạo mô hình Local.'
    };
  }
  function publishStatus() {
    global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: status() }));
  }
  async function initialize(candidate) {
    if (!candidate || typeof candidate.getStatus !== 'function' ||
        typeof candidate.handleRequest !== 'function') {
      throw new TypeError('Local AI adapter must implement getStatus() and handleRequest().');
    }
    const info = candidate.getStatus();
    if (!info || info.protocolVersion !== VERSION) throw new Error('Local AI adapter protocol version mismatch.');
    adapter = candidate;
    publishStatus();
    return status();
  }
  async function initializeWebGpu(options) {
    if (!global.MultiAI || typeof global.MultiAI.createWebGpuLocalAdapter !== 'function') {
      await import('./webgpu-adapter.js');
    }
    const candidate = adapter && typeof adapter.load === 'function'
      ? adapter
      : global.MultiAI.createWebGpuLocalAdapter();
    adapter = candidate; // Reuse one engine adapter so model switches unload the previous GPU context.
    publishStatus();
    try {
      await candidate.load(options || {});
      publishStatus();
      return status();
    } catch (error) {
      publishStatus();
      throw error;
    }
  }
  async function loadWasmCore() {
    if (wasmModule) return status();
    try {
      const module = await import('./pkg/local_ai_core.js');
      await module.default();
      wasmModule = module;
      publishStatus();
      return status();
    } catch (error) {
      return { protocolVersion: VERSION, state: 'foundation-only', inferenceAvailable: false,
        message: 'Rust WASM bundle chưa có sẵn.', error: String(error && error.message || error) };
    }
  }
  function validateModelPath(path) {
    return !!(wasmModule && typeof path === 'string' && wasmModule.local_ai_validate_model_path(path));
  }
  function getDefaultMemoryBudgetBytes() {
    return wasmModule ? wasmModule.local_ai_memory_budget_bytes() : 0;
  }
  async function request(message) {
    if (!message || typeof message !== 'object' || !Number.isSafeInteger(message.requestId)) {
      throw new TypeError('A request object with a safe integer requestId is required.');
    }
    if (!adapter) return { ok: false, code: 'ENGINE_NOT_READY', status: status(),
      message: 'Chưa khởi tạo runtime AI cục bộ.' };
    return adapter.handleRequest(message);
  }
  root.localEngine = Object.freeze({
    protocolVersion: VERSION, getStatus: status, initialize, initializeWebGpu,
    loadWasmCore, validateModelPath, getDefaultMemoryBudgetBytes, request,
    getPerformanceProfile: () => {
      if (!wasmModule || typeof wasmModule.local_ai_performance_profile_json !== 'function') return null;
      try {
        return JSON.parse(wasmModule.local_ai_performance_profile_json(
          Number(global.navigator && global.navigator.deviceMemory || 0),
          Number(global.navigator && global.navigator.hardwareConcurrency || 4)
        ));
      } catch (_) { return null; }
    },
    suspend: async () => adapter && typeof adapter.suspend === 'function' ? adapter.suspend() : status(),
    applyKeyboardKey: (prefix, selected, suffix, key) => wasmModule
      ? wasmModule.local_ai_keyboard_edit(prefix, selected, suffix, key)
      : null
  });
  global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: status() }));
  loadWasmCore().catch(() => {});
  function restoreSavedModel() {
    if (restoreStarted) return;
    restoreStarted = true;
    try {
      // Do not reserve GPU memory when the user has Local Mode switched off.
      if (global.localStorage.getItem('multi-ai-local-mode') !== '1') return;
      const model = global.localStorage.getItem('multi-ai-local-model-v1');
      if (model) initializeWebGpu({ model }).catch(error => {
        global.dispatchEvent(new CustomEvent('multi-ai:local-engine-restore-error', {
          detail: { message: String(error && error.message || error) }
        }));
      });
    } catch (_) {}
  }
  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', () => global.setTimeout(restoreSavedModel, 300), { once: true });
  } else {
    global.setTimeout(restoreSavedModel, 300);
  }
})(window);
