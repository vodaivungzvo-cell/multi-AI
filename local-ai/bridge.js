/* Stable browser-side seam between Multi-AI and the Rust/WASM engine.
 * Phase 1 intentionally reports foundation-only until a compiled adapter is loaded.
 */
(function (global) {
  'use strict';

  const VERSION = 1;
  const root = global.MultiAI || (global.MultiAI = {});
  let adapter = null;

  function status() {
    if (!adapter) {
      return {
        protocolVersion: VERSION,
        state: 'foundation-only',
        inferenceAvailable: false,
        message: 'Rust core scaffold is installed; inference backend is not integrated yet.'
      };
    }
    return adapter.getStatus();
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
    request
  });

  global.dispatchEvent(new CustomEvent('multi-ai:local-engine-status', { detail: status() }));
})(window);
