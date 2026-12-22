# AI Team Studio — Rust-first Multi-AI

A mobile-first Multi-AI workspace being migrated incrementally to a Rust core.

## Current architecture

- Existing web UI and cloud-provider adapters remain available during migration.
- `local-ai/` contains the platform-neutral Rust core and browser bridge.
- `local-ai-core` is the shared domain/runtime foundation for Android, Linux and WebAssembly.
- `local-ai/bridge.js` is a narrow compatibility boundary; inference is not enabled until a real backend is installed.
- `service-worker.js` provides an offline-first application shell. It caches static UI assets and browser libraries, but deliberately does not cache provider/API responses.
- `manifest.webmanifest` makes the web app installable on supported browsers.

## Offline behavior

After the app has been opened once while online and the service worker has installed:
- the app shell and cached UI libraries can open without a network connection;
- local chat history and local-only tools remain available subject to browser storage;
- cloud model calls, image/video generation, provider authentication and remote file operations require a connection;
- first installation and uncached third-party libraries still require Internet access.

Offline support is not the same as offline AI inference. Local inference will be enabled only after a compatible model runtime and a device-specific memory budget are integrated.

## Rust WebAssembly build

Install the Rust stable toolchain and the `wasm32-unknown-unknown` target:

```sh
rustup target add wasm32-unknown-unknown
cargo test --manifest-path local-ai/Cargo.toml --workspace
cargo build --manifest-path local-ai/Cargo.toml --release --target wasm32-unknown-unknown -p local-ai-core
cargo install wasm-bindgen-cli --locked
wasm-bindgen --target web --out-dir local-ai/pkg --out-name local_ai_core local-ai/target/wasm32-unknown-unknown/release/local_ai_core.wasm
```

The generated `local-ai/pkg/` directory is a build artifact. GitHub Pages builds it before deployment.

## Development checks

```sh
cargo fmt --manifest-path local-ai/Cargo.toml --all -- --check
cargo test --manifest-path local-ai/Cargo.toml --workspace
node --check service-worker.js
node --check local-ai/bridge.js
node --check worker/worker.js
```

## Migration principles

1. Preserve existing chat, team-agent, API-provider and creative-studio behavior while replacing internals behind stable interfaces.
2. Move deterministic business logic and state transitions into Rust modules first.
3. Keep platform adapters thin: WASM for browsers, JNI/FFI for Android and native Rust for Linux.
4. Keep cloud networking in provider adapters; never persist API secrets in the service-worker cache.
5. Measure memory, startup time, bundle size and responsiveness on low-end devices before raising resource limits.


## Local inference status

An opt-in browser-local inference adapter is available through WebGPU/WebLLM. It must be started explicitly with `window.MultiAI.localEngine.initializeWebGpu()`; the first model download needs Internet and compatible WebGPU hardware. Low-memory Android devices may not be able to load this model. A native Android inference backend is still a separate required phase; the browser adapter does not claim native/offline Android inference.


## Android APK (32-bit and 64-bit)

The repository now includes a Capacitor 8 Android shell and a GitHub Actions matrix build:
- `armeabi-v7a`: 32-bit ARM debug APK.
- `arm64-v8a`: 64-bit ARM debug APK.

Run **Actions → Build Multi-AI Android APKs → Run workflow** or push a code change to `main`. Download the two APKs from the workflow's Artifacts section. These are installable debug builds for testing, not Play Store-signed release packages.

The Android project is generated during CI from `capacitor.config.json`; no generated Gradle project is committed. Web assets are staged into `www/` and bundled into the APK. The same staged bundle is deployed to GitHub Pages.

## OTA web updates

The app includes `@capgo/capacitor-updater` and calls `notifyAppReady()` on native startup so a failed web bundle can roll back. OTA can update HTML, CSS, JavaScript and web assets; native Kotlin/Java, Capacitor plugins, permissions and native configuration still require a new APK.

To enable automatic OTA publishing:
1. Create the app `com.vodaivungzvo.multiai` in the Capgo dashboard.
2. Add a GitHub Actions repository secret named `CAPGO_TOKEN`.
3. Push a web-layer change to `main` or run **Publish Multi-AI OTA Web Update** manually.

Without that secret and the Capgo app registration, APK builds and GitHub Pages deployment still run, but OTA bundles are not published. Do not place the API token in source code.


Native Android builds deliberately skip registering the PWA service worker. Capgo owns the native WebView bundle cache and rollback path, avoiding stale service-worker assets overriding OTA releases. The browser/PWA deployment continues to use the service worker for offline caching.


## Mobile UI and built-in chat keyboard

The mobile layout supports horizontal navigation scrolling, safe-area insets, and a vertically stable composer. The in-app keyboard is scoped to the chat composer and can be configured (number row, Vietnamese accented characters, Enter behavior) from its keyboard settings. It does not replace Android's system keyboard in other apps.

## Rust keyboard core

The Unicode-safe text edit operation is implemented in `local-ai/crates/local-ai-core/src/keyboard.rs` and exposed to WebAssembly. The JavaScript UI calls the Rust function when the WASM module is ready and uses a local fallback during startup. This is an incremental Rust migration: the existing HTML/CSS view and WebLLM inference runtime remain separate.
