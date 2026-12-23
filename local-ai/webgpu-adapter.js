/* Browser-local inference adapter. WebLLM caches model artifacts in browser storage. */
(function (global) {
  'use strict';

  const PROTOCOL_VERSION = 1;
  const DEVICE_RAM = Number(global.navigator && global.navigator.deviceMemory || 0);
  const DEVICE_THREADS = Number(global.navigator && global.navigator.hardwareConcurrency || 4);
  const RUST_PROFILE = global.MultiAI?.localEngine?.getPerformanceProfile?.() || null;
  const LOW_MEMORY_MODE = RUST_PROFILE?.tier === 'low' || (DEVICE_RAM > 0 && DEVICE_RAM <= 4) || DEVICE_THREADS <= 4 || global.localStorage.getItem('multi-ai-low-memory-mode') === '1';
  const DEFAULT_MODEL = LOW_MEMORY_MODE ? 'SmolLM2-360M-Instruct-q4f16_1-MLC' : 'Qwen2-0.5B-Instruct-q4f16_1-MLC';
  const MAX_OUTPUT_TOKENS = Number(RUST_PROFILE?.maxOutputTokens) || (LOW_MEMORY_MODE ? 64 : 128);
  const MODEL_PREF_KEY = 'multi-ai-local-model-v1';
  const CUSTOM_MODELS_KEY = 'multi-ai-local-custom-models-v1';
  const LOCAL_PREF_KEY = 'multi-ai-local-preferences-v2';
  function preferredContextWindow() {
    try {
      const prefs = JSON.parse(global.localStorage.getItem(LOCAL_PREF_KEY) || '{}');
      const requested = Number(prefs.contextWindow || RUST_PROFILE?.contextWindow || (LOW_MEMORY_MODE ? 1024 : 2048));
      return Math.max(512, Math.min(LOW_MEMORY_MODE ? 1024 : 2048, requested || 1024));
    } catch (_) { return Number(RUST_PROFILE?.contextWindow) || (LOW_MEMORY_MODE ? 1024 : 2048); }
  }
  const SUPPORTED_MODELS = new Set([
    'Qwen2-0.5B-Instruct-q4f16_1-MLC',
    'SmolLM2-360M-Instruct-q4f16_1-MLC',
    'SmolLM2-360M-Instruct-q4f32_1-MLC',
    'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    'Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC',
    'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    'Qwen3-0.6B-q4f16_1-MLC',
    'gemma3-1b-it-q4f16_1-MLC',
    'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    'Qwen2.5-3B-Instruct-q4f16_1-MLC',
    'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    'SmolLM2-1.7B-Instruct-q4f16_1-MLC',
    'SmolLM2-135M-Instruct-q0f32-MLC',
    'Qwen2-1.5B-Instruct-q4f16_1-MLC',
    'Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC',
    'Qwen2.5-Math-1.5B-Instruct-q4f16_1-MLC',
    'Qwen3-1.7B-q4f16_1-MLC',
    'gemma-2-2b-it-q4f16_1-MLC'
  ]);

  let engine = null;
  let modelId = DEFAULT_MODEL;
  let state = 'not-loaded';
  let progress = { progress: 0, text: 'Chưa tải mô hình.' };
  let lastError = null;
  let loadPromise = null;
  let loadingModel = null;
  let inferenceBusy = false;
  let engineWorker = null;
  let idleUnloadTimer = null;
  let suspensionPromise = null;
  const IDLE_UNLOAD_MS = Number(RUST_PROFILE?.idleUnloadMs) || (LOW_MEMORY_MODE ? 45000 : 90000);

  function clearIdleUnload() {
    if (idleUnloadTimer) global.clearTimeout(idleUnloadTimer);
    idleUnloadTimer = null;
  }

  function scheduleIdleUnload() {
    clearIdleUnload();
    if (!engine || inferenceBusy) return;
    idleUnloadTimer = global.setTimeout(async function () {
      idleUnloadTimer = null;
      if (!engine || inferenceBusy) return;
      await suspend();
    }, IDLE_UNLOAD_MS);
  }

  function publish(type) {
    global.dispatchEvent(new CustomEvent(type || 'multi-ai:local-engine-status', { detail: getStatus() }));
  }

  function getStatus() {
    return {
      protocolVersion: PROTOCOL_VERSION,
      state,
      inferenceAvailable: !!engine,
      runtime: 'webllm-webgpu',
      model: loadingModel || modelId,
      loadedModel: engine ? modelId : null,
      webgpuAvailable: !!(global.navigator && global.navigator.gpu),
      progress,
      lastError,
      warning: LOW_MEMORY_MODE ? 'Chế độ tiết kiệm RAM đang bật: model nhỏ, ngữ cảnh ngắn, chỉ xử lý một yêu cầu mỗi lần.' : 'Cần trình duyệt hỗ trợ WebGPU và đủ bộ nhớ. Lần tải đầu cần Internet.'
    };
  }

  async function unloadCurrentEngine() {
    clearIdleUnload();
    const previous = engine;
    const worker = engineWorker;
    engine = null;
    engineWorker = null;
    if (previous && typeof previous.unload === 'function') {
      try { await previous.unload(); } catch (_) {}
    }
    if (worker) {
      try { worker.terminate(); } catch (_) {}
    }
  }

  async function load(options) {
    const requestedModel = options && options.model || DEFAULT_MODEL;
    if (typeof requestedModel !== 'string' || requestedModel.length > 140 || !/^[A-Za-z0-9._-]+$/.test(requestedModel)) {
      throw new Error('Model ID không hợp lệ.');
    }
    if (engine && modelId === requestedModel) return getStatus();

    if (loadPromise) {
      if (loadingModel === requestedModel) return loadPromise;
      const activeLoad = loadPromise;
      try { await activeLoad; } catch (_) {}
      return load(options);
    }

    loadingModel = requestedModel;
    loadPromise = (async function () {
      if (!global.navigator || !global.navigator.gpu) {
        state = 'unsupported';
        lastError = 'Trình duyệt này chưa cung cấp WebGPU.';
        progress = { progress: 0, text: 'Thiết bị chưa hỗ trợ WebGPU.' };
        publish();
        throw new Error(lastError);
      }

      state = 'loading';
      lastError = null;
      progress = { progress: 0, text: 'Đang khởi tạo WebGPU…' };
      publish();

      try {
        await unloadCurrentEngine();
        const webllm = await import('https://esm.sh/@mlc-ai/web-llm@0.2.89');
        const create = webllm.CreateWebWorkerMLCEngine;
        if (typeof create !== 'function') {
          throw new Error('Phiên bản WebLLM không hỗ trợ Web Worker. Không chạy suy luận trên luồng giao diện để tránh treo ứng dụng.');
        }

        const registry = webllm.prebuiltAppConfig && webllm.prebuiltAppConfig.model_list;
        let customRecord = null;
        try {
          const imported = JSON.parse(global.localStorage.getItem(CUSTOM_MODELS_KEY) || '[]');
          customRecord = Array.isArray(imported) ? imported.find(item => item && item.model_id === requestedModel) : null;
        } catch (_) {}
        if (customRecord) {
          for (const key of ['model', 'model_lib']) {
            const url = new URL(String(customRecord[key] || ''));
            if (url.protocol !== 'https:') throw new Error('Model ngoài chỉ được tải từ HTTPS.');
          }
          if (!String(customRecord.model_lib).toLowerCase().includes('.wasm')) {
            throw new Error('model_lib phải là tệp WASM được biên dịch cho MLC/WebLLM.');
          }
          if (!Array.isArray(registry)) throw new Error('Phiên bản WebLLM hiện tại không hỗ trợ registry model tùy chỉnh.');
          if (!registry.some(item => item.model_id === requestedModel)) {
            registry.push({
              model: String(customRecord.model),
              model_id: String(customRecord.model_id),
              model_lib: String(customRecord.model_lib),
              vram_required_MB: Number(customRecord.vram_required_MB) || 2048,
              low_resource_required: !!customRecord.low_resource_required,
              overrides: { ...(customRecord.overrides && typeof customRecord.overrides === 'object' ? customRecord.overrides : {}), context_window_size: preferredContextWindow() }
            });
          }
        }
        if (!SUPPORTED_MODELS.has(requestedModel) && !customRecord) {
          throw new Error('Model ngoài chưa được nhập cấu hình MLC/WebLLM.');
        }
        if (Array.isArray(registry)) {
          const selectedRecord = registry.find(item => item.model_id === requestedModel);
          if (selectedRecord && LOW_MEMORY_MODE) {
            selectedRecord.overrides = { ...(selectedRecord.overrides || {}), context_window_size: preferredContextWindow() };
          }
        }
        if (Array.isArray(registry) && !registry.some(item => item.model_id === requestedModel)) {
          throw new Error('Model ID không có trong registry WebLLM hiện tại. Hãy kiểm tra phiên bản hoặc cấu hình model.');
        }

        try {
          global.localStorage.setItem(MODEL_PREF_KEY, requestedModel);
          if (global.navigator.storage && global.navigator.storage.persist) {
            await global.navigator.storage.persist();
          }
        } catch (_) {}

        const worker = new Worker(new URL('./local-ai/webgpu-worker.js', global.document.baseURI), {
          type: 'module',
          name: 'multi-ai-local-inference'
        });
        let createdEngine;
        try {
          createdEngine = await create(worker, requestedModel, {
            initProgressCallback: function (next) {
              progress = {
                progress: Math.max(0, Math.min(1, Number(next && next.progress || 0))),
                text: String(next && next.text || 'Đang tải dữ liệu mô hình…')
              };
              publish('multi-ai:local-engine-progress');
            }
          });
        } catch (workerError) {
          try { worker.terminate(); } catch (_) {}
          throw workerError;
        }
        engineWorker = worker;
        engine = createdEngine;
        modelId = requestedModel;
        state = 'ready';
        progress = { progress: 1, text: 'Mô hình đã sẵn sàng.' };
        try {
          if (global.navigator.storage && global.navigator.storage.persist) {
            await global.navigator.storage.persist();
          }
        } catch (_) {}
        publish();
        scheduleIdleUnload();
        return getStatus();
      } catch (error) {
        await unloadCurrentEngine();
        state = 'error';
        const rawError = String(error && error.message || error);
        lastError = /GPUBuffer|external Instance reference|device lost|device was lost/i.test(rawError)
          ? 'GPU_RESET: GPU đã bị đặt lại. Đóng tác vụ nặng khác rồi tải lại mô hình.'
          : rawError;
        progress = { progress: 0, text: 'Tải mô hình thất bại.' };
        publish();
        throw new Error(lastError);
      }
    })();

    try {
      return await loadPromise;
    } finally {
      loadPromise = null;
      loadingModel = null;
    }
  }

  async function suspend() {
    if (inferenceBusy) return { ok: false, code: 'INFERENCE_BUSY', message: 'Đang tạo phản hồi; sẽ giải phóng GPU sau khi hoàn tất.' };
    if (suspensionPromise) return suspensionPromise;
    suspensionPromise = (async function () {
      if (loadPromise) { try { await loadPromise; } catch (_) {} }
      if (inferenceBusy) return { ok: false, code: 'INFERENCE_BUSY', message: 'Đang tạo phản hồi; sẽ giải phóng GPU sau khi hoàn tất.' };
      state = 'suspended';
      progress = { progress: 0, text: 'Đang giải phóng GPU; model vẫn nằm trong bộ nhớ đệm.' };
      publish();
      await unloadCurrentEngine();
      progress = { progress: 0, text: 'GPU đã được giải phóng. Model vẫn nằm trong bộ nhớ đệm.' };
      publish();
      return { ok: true, status: getStatus() };
    })();
    try { return await suspensionPromise; }
    finally { suspensionPromise = null; }
  }

  async function handleRequest(request) {
    if (!engine && state === 'suspended') {
      try {
        if (suspensionPromise) await suspensionPromise;
        await load({ model: modelId });
      } catch (error) {
        return { ok: false, code: 'MODEL_RELOAD_FAILED', status: getStatus(), message: 'Không thể đánh thức model từ bộ nhớ đệm: ' + String(error && error.message || error) };
      }
    }
    if (!engine) {
      return { ok: false, code: 'MODEL_NOT_LOADED', status: getStatus(), message: 'Hãy tải mô hình cục bộ trước.' };
    }
    const messages = Array.isArray(request && request.messages) ? request.messages : null;
    const historyLimit = Number(RUST_PROFILE?.historyMessages) || (LOW_MEMORY_MODE ? 4 : 8);
    if (!messages || messages.length === 0 || messages.length > historyLimit + 1) {
      return { ok: false, code: 'INVALID_MESSAGES', message: 'Lịch sử vượt giới hạn an toàn của thiết bị (' + historyLimit + ' lượt).' };
    }

    const safeMessages = [];
    let totalChars = 0;
    for (const item of messages) {
      if (!item || !['system', 'user', 'assistant'].includes(item.role) || typeof item.content !== 'string') {
        return { ok: false, code: 'INVALID_MESSAGE', message: 'Vai trò hoặc nội dung tin nhắn không hợp lệ.' };
      }
      totalChars += item.content.length;
      const promptLimit = Number(RUST_PROFILE?.maxPromptChars) || (LOW_MEMORY_MODE ? 2800 : 7000);
      if (item.content.length > promptLimit || totalChars > promptLimit) {
        return { ok: false, code: 'PROMPT_TOO_LARGE', message: 'Nội dung quá dài với cấu hình Local AI tốc độ cao. Hãy rút gọn lịch sử hoặc dùng mô hình lớn hơn.' };
      }
      safeMessages.push({ role: item.role, content: item.content });
    }

    if (inferenceBusy) {
      return { ok: false, code: 'INFERENCE_BUSY', message: 'AI Local đang xử lý yêu cầu trước đó. Vui lòng chờ một chút.' };
    }

    const requestedTokens = Number(request.maxTokens || MAX_OUTPUT_TOKENS);
    const maxTokens = Math.max(32, Math.min(MAX_OUTPUT_TOKENS,
      Number.isFinite(requestedTokens) ? requestedTokens : 96));

    inferenceBusy = true;
    clearIdleUnload();
    try {
      const stream = await engine.chat.completions.create({
        messages: safeMessages,
        temperature: Math.max(0, Math.min(1, Number(request.temperature ?? 0.35))),
        max_tokens: maxTokens,
        stream: true
      });

      let content = '';
      let pendingDelta = '';
      let lastEmit = Date.now();
      for await (const chunk of stream) {
        const delta = chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
        if (delta && typeof delta.content === 'string') {
          content += delta.content;
          pendingDelta += delta.content;
          if (typeof request.onToken === 'function' &&
              (pendingDelta.length >= 8 || Date.now() - lastEmit >= 120)) {
            request.onToken(pendingDelta, content);
            pendingDelta = '';
            lastEmit = Date.now();
          }
        }
      }
      if (pendingDelta && typeof request.onToken === 'function') request.onToken(pendingDelta, content);
      return { ok: true, requestId: request.requestId, model: modelId, content };
    } catch (error) {
      const message = String(error && error.message || error);
      if (/GPUBuffer|external Instance reference|device lost|device was lost/i.test(message)) {
        await unloadCurrentEngine();
        state = 'error';
        lastError = 'GPU_RESET: GPU bị đặt lại khi đang tạo phản hồi. Hãy tải lại mô hình.';
        progress = { progress: 0, text: 'GPU đã bị đặt lại.' };
        publish();
        return { ok: false, code: 'GPU_DEVICE_LOST', message: lastError };
      }
      return { ok: false, code: 'INFERENCE_FAILED', message };
    } finally {
      inferenceBusy = false;
      scheduleIdleUnload();
    }
  }

  global.MultiAI = global.MultiAI || {};
  global.MultiAI.createWebGpuLocalAdapter = function () {
    return { getStatus, load, handleRequest, suspend, getLastError: function () { return lastError; } };
  };
  if (global.document) {
    global.document.addEventListener('visibilitychange', () => {
      if (global.document.hidden) {
        clearIdleUnload();
        idleUnloadTimer = global.setTimeout(() => suspend().catch(() => {}), 8000);
      } else if (engine) scheduleIdleUnload();
    });
    global.addEventListener('pagehide', () => { if (!inferenceBusy) suspend().catch(() => {}); });
  }
})(window);
