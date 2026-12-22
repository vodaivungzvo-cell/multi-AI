# Local AI Engine — runtime integration

## What is integrated

- Rust core: bounded conversations, memory accounting, task scheduling, configuration and safe model-path validation.
- Browser bridge: `window.MultiAI.localEngine` is the stable integration API.
- Optional WebGPU inference adapter powered by WebLLM. It is opt-in; it does not download a model or allocate GPU memory at app startup.
- Default model: `Qwen2-0.5B-Instruct-q4f16_1-MLC`; output is capped at 512 tokens and prompts are bounded.
- The first model load requires a connection. WebLLM manages its own model cache; offline reuse depends on browser storage, model-cache support and whether all runtime modules are available offline.

## Start local inference in the browser

The user must explicitly start the model after opening the app:

```js
await window.MultiAI.localEngine.initializeWebGpu();
const result = await window.MultiAI.localEngine.request({
  requestId: Date.now(),
  messages: [{ role: 'user', content: 'Xin chào!' }],
  maxTokens: 256
});
```

Listen for `multi-ai:local-engine-status` and `multi-ai:local-engine-progress` to update the UI.

## Device limits

WebGPU support varies by browser, Android version and GPU driver. A 0.5B model may still exceed available GPU/system memory on low-end phones. Do not auto-load it on startup; let the user opt in and handle allocation failures. The browser adapter is not a replacement for a native Android llama.cpp/ExecuTorch backend.

## Native Android next step

The same bridge contract should be implemented by a JNI adapter backed by a native inference runtime. Keep model files in app-private storage, verify checksums, use memory-mapped GGUF where supported, and enforce the Rust engine memory budget. Native Android inference is not claimed as complete by this browser adapter.

## Security

- No API keys are accepted by the local adapter.
- Provider calls remain in the existing cloud adapters and are never cached by the service worker.
- Requests accept only system/user/assistant roles, with message-count and byte limits.
