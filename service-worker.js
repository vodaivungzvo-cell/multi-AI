/* Offline-first shell. Cloud API requests are deliberately never cached. */
const VERSION = "multi-ai-shell-v20";
const SHELL_CACHE = VERSION;
const RUNTIME_CACHE = "multi-ai-runtime-v20";
const SHELL_FILES = [
  "./",
  "./index.html",
  "./keyboard-ui.js",
  "./manifest.webmanifest",
  "./offline.html",
  "./icons/app-icon.svg",
  "./local-ai/bridge.js",
  "./local-ai/webgpu-adapter.js",
  "./local-ai/webgpu-worker.js",
  "./local-ai/local-ui.js",
  "./redesign.css"
];
const OPTIONAL_CDN = [
  "https://cdn.tailwindcss.com",
  "https://cdn.jsdelivr.net/npm/marked/marked.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css",
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL_FILES);
    const runtime = await caches.open(RUNTIME_CACHE);
    await Promise.allSettled(OPTIONAL_CDN.map(async url => {
      try {
        const response = await fetch(new Request(url, { mode: "no-cors", credentials: "omit" }));
        if (response && (response.ok || response.type === "opaque")) {
          await runtime.put(url, response);
        }
      } catch (_) {
        // Optional CDN assets may be unavailable during installation.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("multi-ai-") && key !== SHELL_CACHE && key !== RUNTIME_CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put("./index.html", response.clone());
        }
        return response;
      } catch (_) {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match(request)) ||
          (await cache.match("./index.html")) ||
          (await cache.match("./offline.html"));
      }
    })());
    return;
  }

  // Keep API/provider traffic network-only; cache only static same-origin assets
  // and browser libraries requested as scripts, styles, fonts or images.
  const isWasmAsset = sameOrigin && url.pathname.includes("/local-ai/pkg/");
  if (sameOrigin && !isWasmAsset && !["script", "style", "font", "image"].includes(request.destination)) return;
  if (!sameOrigin && !["script", "style", "font", "image"].includes(request.destination)) return;

  event.respondWith((async () => {
    const cache = await caches.open(RUNTIME_CACHE);
    const cached = await cache.match(request, { ignoreSearch: false });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && (response.ok || response.type === "opaque")) {
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  })());
});
