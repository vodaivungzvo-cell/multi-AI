/* Stable browser-side seam between Multi-AI and the Rust/WASM engine.
 * Phase 1 intentionally reports foundation-only until a compiled adapter is loaded.
 */
(function (global) {
  'use strict';

  const VERSION = 1;
  const root = global.MultiAI || (global.MultiAI = {});
  let adapter = null;
  let wasmModule = null;

  function status() {
    if (adapter) return adapter.getStatus();
    if (wasmModule) {
      try { return JSON.parse(wasmModule.local_ai_status_json()); } catch (_) {}
    }
    return {
      protocolVersion: VERSION,
      state: 'foundation-only',
      inferenceAvailable: false,
      message: 'Rust core scaffold is installed; inference backend is not integrated yet.'
    };
  }

  async function initialize(candidate) {
    if (!candidate || typeof candidate.getStatus !== 'function' ||
        typeof candidate.handleRequest !== 'function') {
      throw new TypeError('Local AI adapter must implement getStatus() and handleRequest().');
    }
    const info = candidate.getStatus();
    if (!info || info.protocolVersion !== VERSION) {
      throw new Error('Local AI adapter protocol version mismatch.');
    }
    adapter = candidate;
    global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: status() }));
    return status();
  }

  async function loadWasmCore() {
    if (wasmModule) return status();
    try {
      const module = await import('./pkg/local_ai_core.js');
      await module.default();
      wasmModule = module;
      const info = status();
      global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: info }));
      return info;
    } catch (error) {
      return {
        protocolVersion: VERSION,
        state: 'foundation-only',
        inferenceAvailable: false,
        message: 'Rust WASM bundle is not available yet.',
        error: String(error && error.message || error)
      };
    }
  }

  function validateModelPath(path) {
    return !!(wasmModule && typeof path === 'string' &&
      wasmModule.local_ai_validate_model_path(path));
  }

  function getDefaultMemoryBudgetBytes() {
    return wasmModule ? wasmModule.local_ai_memory_budget_bytes() : 0;
  }

  async function request(message) {
    if (!adapter) {
      return {
        ok: false,
        code: 'ENGINE_NOT_READY',
        status: status(),
        message: 'Local AI Engine foundation is present, but no inference runtime is loaded.'
      };
    }
    if (!message || typeof message !== 'object' || !Number.isSafeInteger(message.requestId)) {
      throw new TypeError('A request object with a safe integer requestId is required.');
    }
    return adapter.handleRequest(message);
  }

  root.localEngine = Object.freeze({
    protocolVersion: VERSION,
    getStatus: status,
    initialize,
    loadWasmCore,
    validateModelPath,
    getDefaultMemoryBudgetBytes,
    request
  });

  global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: status() }));
  loadWasmCore().catch(() => {});
})(window);
