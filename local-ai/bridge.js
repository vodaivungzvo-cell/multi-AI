/* Stable browser-side seam between Multi-AI and the Rust/WASM engine. */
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
      runtime: 'rust-wasm',
      message: 'Rust core đã tải; chưa có runtime suy luận được khởi tạo.'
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
    if (!info || info.protocolVersion !== VERSION) {
      throw new Error('Local AI adapter protocol version mismatch.');
    }
    adapter = candidate;
    publishStatus();
    return status();
  }

  async function initializeWebGpu(options) {
    if (!global.MultiAI || typeof global.MultiAI.createWebGpuLocalAdapter !== 'function') {
      await import('./webgpu-adapter.js');
    }
    const candidate = global.MultiAI.createWebGpuLocalAdapter();
    await candidate.load(options || {});
    await initialize(candidate);
    return status();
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
      return {
        protocolVersion: VERSION,
        state: 'foundation-only',
        inferenceAvailable: false,
        message: 'Rust WASM bundle chưa có sẵn.',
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
    if (!message || typeof message !== 'object' || !Number.isSafeInteger(message.requestId)) {
      throw new TypeError('A request object with a safe integer requestId is required.');
    }
    if (!adapter) {
      return {
        ok: false,
        code: 'ENGINE_NOT_READY',
        status: status(),
        message: 'Chưa khởi tạo runtime AI cục bộ.'
      };
    }
    return adapter.handleRequest(message);
  }

  root.localEngine = Object.freeze({
    protocolVersion: VERSION,
    getStatus: status,
    initialize,
    initializeWebGpu,
    loadWasmCore,
    validateModelPath,
    getDefaultMemoryBudgetBytes,
    request
  });

  global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: status() }));
  loadWasmCore().catch(() => {});\n  // Restore the last selected model after app restart. WebLLM reuses its browser model cache.\n  try {\n    if (global.localStorage.getItem('multi-ai-local-model-v1')) {\n      global.setTimeout(() => initializeWebGpu({ model: global.localStorage.getItem('multi-ai-local-model-v1') }).catch(error => {\n        global.dispatchEvent(new CustomEvent('multi-ai:local-engine-restore-error', { detail: { message: String(error && error.message || error) } }));\n      }), 250);\n    }\n  } catch (_) {}
})(window);
