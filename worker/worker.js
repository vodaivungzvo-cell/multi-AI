const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const ALLOWED_MODELS = /^(gemini-[a-z0-9.-]+|veo-[a-z0-9.-]+)$/i;

function cors(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
  const ok = allowed.includes("*") || allowed.includes(origin);
  return {
    "access-control-allow-origin": ok ? (allowed.includes("*") ? "*" : origin) : "null",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  };
}
function json(data, status, headers) {
  return new Response(JSON.stringify(data), { status: status || 200, headers: { ...JSON_HEADERS, ...headers } });
}
function validModel(model) { return typeof model === "string" && ALLOWED_MODELS.test(model) && model.length < 100; }
async function geminiFetch(env, path, init = {}) {
  if (!env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY secret");
  const url = "https://generativelanguage.googleapis.com/v1beta/" + path + (path.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(env.GEMINI_API_KEY);
  return fetch(url, init);
}
export default {
  async fetch(request, env) {
    const headers = cors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
    if (origin && !allowed.includes("*") && !allowed.includes(origin)) return json({ error: "Origin not allowed" }, 403, headers);
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return json({ ok: true, service: "AI Team Studio Worker", version: "1.0.0" }, 200, headers);
      }
      if (!env.STUDIO_ACCESS_TOKEN) return json({ error: "Worker access token is not configured" }, 503, headers);
      if (request.headers.get("Authorization") !== "Bearer " + env.STUDIO_ACCESS_TOKEN) return json({ error: "Unauthorized" }, 401, headers);
      if (url.pathname === "/api/image" && request.method === "POST") {
        const body = await request.json();
        if (!validModel(body.model) || !body.model.startsWith("gemini-")) return json({ error: "Invalid image model" }, 400, headers);
        if (typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 12000) return json({ error: "Prompt must be 1-12000 characters" }, 400, headers);
        const upstream = await geminiFetch(env, "models/" + encodeURIComponent(body.model) + ":generateContent", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify(body.body || { contents: [{ parts: [{ text: body.prompt }] }], generationConfig: { responseModalities: ["TEXT", "IMAGE"] } })
        });
        const data = await upstream.json().catch(() => ({}));
        return json(data, upstream.status, headers);
      }
      if (url.pathname === "/api/tts" && request.method === "POST") {
        const body = await request.json();
        if (!validModel(body.model) || !body.model.startsWith("gemini-")) return json({ error: "Invalid TTS model" }, 400, headers);
        const contents = body.body?.contents;
        const text = contents?.[0]?.parts?.[0]?.text;
        if (typeof text !== "string" || !text.trim() || text.length > 12000) return json({ error: "Text must be 1-12000 characters" }, 400, headers);
        const upstream = await geminiFetch(env, "models/" + encodeURIComponent(body.model) + ":generateContent", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body.body)
        });
        const data = await upstream.json().catch(() => ({}));
        return json(data, upstream.status, headers);
      }
      if (url.pathname === "/api/video" && request.method === "POST") {
        const body = await request.json();
        if (!validModel(body.model) || !body.model.startsWith("veo-")) return json({ error: "Invalid Veo model" }, 400, headers);
        if (typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 4000) return json({ error: "Prompt must be 1-4000 characters" }, 400, headers);
        const upstream = await geminiFetch(env, "models/" + encodeURIComponent(body.model) + ":predictLongRunning", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ instances: [{ prompt: body.prompt }], parameters: { aspectRatio: body.aspectRatio === "9:16" ? "9:16" : "16:9" } })
        });
        const data = await upstream.json().catch(() => ({}));
        return json(data, upstream.status, headers);
      }
      if (url.pathname === "/api/video/status" && request.method === "GET") {
        const name = url.searchParams.get("name") || "";
        if (!/^models\/veo-[a-z0-9.-]+\/operations\/[A-Za-z0-9_-]+$/i.test(name)) return json({ error: "Invalid operation name" }, 400, headers);
        const upstream = await geminiFetch(env, name);
        const data = await upstream.json().catch(() => ({}));
        if (!upstream.ok) return json(data, upstream.status, headers);
        const uri = data.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri || data.response?.generatedVideos?.[0]?.video?.uri;
        if (data.done && uri) data.videoUrl = new URL("/api/video/file?uri=" + encodeURIComponent(uri), url.origin).toString();
        return json(data, 200, headers);
      }
      if (url.pathname === "/api/video/file" && request.method === "GET") {
        const uri = url.searchParams.get("uri") || "";
        let parsed;
        try { parsed = new URL(uri); } catch { return json({ error: "Invalid video URI" }, 400, headers); }
        if (parsed.protocol !== "https:" || parsed.hostname !== "generativelanguage.googleapis.com") return json({ error: "Video host not allowed" }, 403, headers);
        const upstream = await fetch(uri + (uri.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(env.GEMINI_API_KEY), {
          headers: request.headers.has("Range") ? { range: request.headers.get("Range") } : {}
        });
        const outHeaders = new Headers(headers);
        outHeaders.set("content-type", upstream.headers.get("content-type") || "video/mp4");
        outHeaders.set("cache-control", "private, max-age=300");
        const range = upstream.headers.get("content-range"); if (range) outHeaders.set("content-range", range);
        return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
      }
      return json({ error: "Not found" }, 404, headers);
    } catch (error) {
      return json({ error: error?.message || "Unexpected worker error" }, 500, headers);
    }
  }
};
