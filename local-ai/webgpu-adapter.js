/* Optional browser-local inference adapter.
 * Uses WebLLM/WebGPU only after an explicit user action. Model assets are
 * downloaded by WebLLM on first use and may be reused from its browser cache.
 * No provider API key is read or stored here.
 */
(function (global) {
  'use strict';

  const PROTOCOL_VERSION = 1;
  const DEFAULT_MODEL = 'Qwen2-0.5B-Instruct-q4f16_1-MLC';
  const MAX_OUTPUT_TOKENS = 256;\n  const MODEL_PREF_KEY = 'multi-ai-local-model-v1';
  let engine = null;
  let state = 'not-loaded';
  let progress = { progress: 0, text: 'Chưa tải mô hình.' };
  let lastError = null;

  function getStatus() {
    return {
      protocolVersion: PROTOCOL_VERSION,
      state,
      inferenceAvailable: !!engine,
      runtime: 'webllm-webgpu',
      model: engine ? DEFAULT_MODEL : null,
      webgpuAvailable: !!(global.navigator && global.navigator.gpu),
      progress,
      warning: 'Cần trình duyệt hỗ trợ WebGPU và bộ nhớ đủ lớn. Lần đầu tải mô hình cần Internet.'
    };
  }

  async function load(options) {
    if (engine) return getStatus();
    if (!global.navigator || !global.navigator.gpu) {
      state = 'unsupported';
      throw new Error('Thiết bị/trình duyệt chưa hỗ trợ WebGPU. Hãy dùng Android/WebView mới hoặc runtime native.');
    }
    state = 'loading';
    lastError = null;
    try {
      const model = options && options.model || DEFAULT_MODEL;\n      try { if (global.navigator.storage && global.navigator.storage.persist) await global.navigator.storage.persist(); } catch (_) {}
      const moduleUrl = 'https://esm.sh/@mlc-ai/web-llm';
      const webllm = await import(moduleUrl);
      const create = webllm.CreateMLCEngine || webllm.createMLCEngine;
      if (typeof create !== 'function') throw new Error('Không tìm thấy WebLLM engine entry point.');
      try { global.localStorage.setItem('multi-ai-local-model-v1', model); } catch (_) {}\n      engine = await create(model, {
        initProgressCallback: (next) => {
          progress = {
            progress: Number(next && next.progress || 0),
            text: String(next && next.text || 'Đang chuẩn bị mô hình.')
          };
          global.dispatchEvent(new CustomEvent('multi-ai:local-engine-progress', { detail: progress }));
        }
      });
      try { if (global.navigator.storage && global.navigator.storage.persist) await global.navigator.storage.persist(); } catch (_) {}\n      state = 'ready';
      progress = { progress: 1, text: 'Mô hình đã sẵn sàng.' };
      return getStatus();
    } catch (error) {
      engine = null;
      state = 'error';
      lastError = String(error && error.message || error);
      throw error;
    }
  }

  async function handleRequest(request) {
    if (!engine) {
      return { ok: false, code: 'MODEL_NOT_LOADED', status: getStatus(), message: 'Hãy tải mô hình cục bộ trước.' };
    }
    const messages = Array.isArray(request && request.messages) ? request.messages : null;
    if (!messages || messages.length === 0 || messages.length > 32) {
      return { ok: false, code: 'INVALID_MESSAGES', message: 'Cần từ 1 đến 32 tin nhắn.' };
    }
    const safeMessages = [];
    let totalChars = 0;
    for (const item of messages) {
      if (!item || !['system', 'user', 'assistant'].includes(item.role) || typeof item.content !== 'string') {
        return { ok: false, code: 'INVALID_MESSAGE', message: 'Vai trò hoặc nội dung tin nhắn không hợp lệ.' };
      }
      totalChars += item.content.length;
      if (item.content.length > 12000 || totalChars > 24000) {
        return { ok: false, code: 'PROMPT_TOO_LARGE', message: 'Nội dung vượt giới hạn an toàn của thiết bị.' };
      }
      safeMessages.push({ role: item.role, content: item.content });
    }
    const requested = Number(request.maxTokens || 256);
    const maxTokens = Math.max(32, Math.min(MAX_OUTPUT_TOKENS, Number.isFinite(requested) ? requested : 256));
    try {
      const stream = await engine.chat.completions.create({
        messages: safeMessages,
        temperature: Math.max(0, Math.min(1, Number(request.temperature ?? 0.35))),
        max_tokens: maxTokens,
        stream: true,
        
      });
      let content = '';
      let usage = null;
      for await (const chunk of stream) {
        const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
        if (delta && typeof delta.content === 'string') {
          content += delta.content;
          if (typeof request.onToken === 'function') request.onToken(delta.content, content);
        }
        if (chunk.usage) usage = chunk.usage;
      }
      return { ok: true, requestId: request.requestId, model: DEFAULT_MODEL, content, usage };
    } catch (error) {
      return { ok: false, code: 'INFERENCE_FAILED', message: String(error && error.message || error) };
    }
  }

  global.MultiAI = global.MultiAI || {};
  global.MultiAI.createWebGpuLocalAdapter = function () {
    return { getStatus, load, handleRequest, getLastError: () => lastError };
  };
})(window);
