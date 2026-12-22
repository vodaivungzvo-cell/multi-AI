# Local AI Engine — Phase 1

This directory contains the Rust-first foundation for the existing Multi-AI application.

## Architecture

- `local-ai-core`: platform-neutral Rust library; no model runtime, network client, or provider key handling.
- `bridge.js`: versioned browser integration seam exposed as `window.MultiAI.localEngine`.
- Android/Linux can call the same core through a future native FFI adapter.
- The browser build will use a future WASM adapter. The core API stays independent of browser APIs.

## Phase 1 scope

Implemented:
- conservative low-memory configuration defaults (192 MiB engine accounting budget, 48 MiB headroom, 16 MiB cache budget, one concurrent task, 512-token initial context target);
- atomic memory reservations released by RAII;
- bounded priority scheduler with queue and concurrency limits;
- safe model path and identifier validation;
- platform/architecture capability reporting;
- versioned browser bridge for Multi-AI.

Not implemented yet:
- model loading or inference;
- GGUF/ONNX parsing;
- tokenizer or KV cache;
- Android JNI and WebAssembly bindings;
- actual total-RAM detection and OS memory-pressure callbacks.

The memory values are conservative starting budgets for engine-owned allocations, not a guarantee that a 2 GB phone can run a particular model. The next phase must measure real process memory on target devices and tune the budget accordingly.

## Build and test

From this directory:

```sh
cargo fmt --all -- --check
cargo test --workspace
cargo check --workspace --target wasm32-unknown-unknown
cargo check --workspace --target aarch64-linux-android
```

## Browser API

The bridge is loaded by the existing app and exposed as `window.MultiAI.localEngine`.

- `getStatus()`: reports `foundation-only` until a runtime adapter is registered.
- `initialize(adapter)`: registers an adapter implementing `getStatus()` and `handleRequest(message)`, with protocol version 1.
- `request(message)`: forwards a versioned request or returns `ENGINE_NOT_READY`.

The bridge does not make network requests and never reads or stores API keys. Existing cloud providers and team-agent flows remain separate and unchanged.
