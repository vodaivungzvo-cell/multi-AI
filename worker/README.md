# AI Team Studio — Creative Studio backend

Static GitHub Pages app plus an optional Cloudflare Worker for Gemini image/video/TTS requests.

## AI chat providers

The app's chat engine supports these OpenAI-compatible providers through the API Key settings panel:

| Provider | Default Base URL | Example model ID |
|---|---|---|
| Groq | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| Cloudflare Workers AI | `https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1` | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |
| NVIDIA NIM | `https://integrate.api.nvidia.com/v1` | `meta/llama-3.3-70b-instruct` |
| Eden AI | `https://api.edenai.run/v3` | `openai/gpt-4o-mini` |

For Cloudflare, replace `ACCOUNT_ID` in the Base URL with your Cloudflare account ID. For NVIDIA NIM, use the URL of your own NIM deployment if it differs from the hosted endpoint. Model IDs and availability depend on the provider and account. The app sends chat requests using the OpenAI-compatible `/chat/completions` format. Groq documents its compatible endpoint at `https://api.groq.com/openai/v1/chat/completions`; Cloudflare Workers AI uses `/accounts/{account_id}/ai/v1/chat/completions`; NVIDIA NIM exposes `/v1/chat/completions`; Eden AI uses `https://api.edenai.run/v3/chat/completions`.

Each provider key can be added under **Cài đặt → API Keys**, choose its provider, confirm the Base URL, enter the key, then assign a model ID to the Single/Lead/Worker configuration. The Test button uses a provider-appropriate sample model. These providers are optional: the app can continue using Gemini or OpenAI-compatible endpoints.

## Independent image output for teams

When the user asks for an image in Multi-Agent mode:
- Every Worker in the configured team is assigned exactly one independent SVG image task.
- The Lead creates one additional independent image while preparing the final response.
- The final Lead message collects the Workers' images and the Lead's own image. Thus a team of 5 agents (Lead + 4 Workers) returns 5 separate images; images are not merged into a collage.
- Each image card can be exported as SVG, PNG, JPG/JPEG, or WebP. Raster formats are rendered in the browser with Canvas.
- The final team response also offers **Ghép thành 1 PNG** to create a single contact sheet containing all team images, while keeping the original individual images available.

The built-in image tool creates self-contained SVG vector artwork from model-generated markup. It does not require a separate image-generation API, but it is not a photorealistic diffusion model. The model still needs a working chat provider to produce the SVG.

## Creative Studio backend

- Image generation through Gemini `generateContent`.
- Video generation through Gemini Veo long-running operations.
- Text-to-speech through Gemini TTS.
- Browser-side exports for Markdown, TXT, HTML, JSON, CSV, PDF, DOCX, XLSX and PPTX.

## Deploy the backend

1. Create a Cloudflare account and a Worker named `ai-team-studio-api`.
2. Install Wrangler locally: `npm install -g wrangler`, then `wrangler login`.
3. From the repository's `worker` folder, run:
   ```sh
   wrangler secret put GEMINI_API_KEY
   wrangler secret put STUDIO_ACCESS_TOKEN
   wrangler deploy
   ```
4. Set `ALLOWED_ORIGIN` to the exact Pages origin: `https://vodaivungzvo-cell.github.io`.
5. Open the app → Studio → Kết nối and enter the Worker URL and the same private access token.

The Worker reads Gemini credentials from server-side secrets and requires a separate private `STUDIO_ACCESS_TOKEN` for protected routes. Never commit API keys or access tokens to this public repository.

## Optional GitHub Actions deployment

Add these GitHub repository secrets under Settings → Secrets and variables → Actions:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- `GEMINI_API_KEY`
- `STUDIO_ACCESS_TOKEN`

Then the `.github/workflows/deploy-worker.yml` workflow can deploy the Worker and provision its secrets.

## Security and usage notes

- The four chat-provider API keys entered in the browser are stored in that browser's localStorage and sent directly to the selected provider. For a public/shared deployment, prefer a server-side proxy and do not share the browser profile or its local data.
- Provider usage may have quotas, regional restrictions, or charges. The app does not bypass provider limits or create free provider credits.
- Model IDs in this table are examples, not a guarantee that every account can access them.
- The audio tool currently creates spoken narration (TTS), not music.
- The Worker code has syntax validation but should be tested against your own live provider account before production use.
