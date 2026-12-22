# AI Team Studio — Creative Studio backend

This repository contains the static GitHub Pages app and an optional Cloudflare Worker API.

## What is included

- Image generation through the Gemini generateContent image response.
- Video generation through Gemini Veo long-running operations.
- Text-to-speech through Gemini TTS.
- Browser-side exports for Markdown, TXT, HTML, JSON, CSV, PDF, DOCX, XLSX and PPTX.
- Existing single-agent and multi-agent chat remain available.

## Deploy the backend

1. Create a Cloudflare account and a Worker named `ai-team-studio-api`.
2. Install Wrangler locally: `npm install -g wrangler`, then `wrangler login`.
3. From the repository's `worker` folder, run:
   ```sh
   wrangler secret put GEMINI_API_KEY
   wrangler secret put STUDIO_ACCESS_TOKEN
   wrangler deploy
   ```
   Paste your Gemini API key only into the secret prompt. Never commit it to Git.
4. In Cloudflare Worker settings, set `ALLOWED_ORIGIN` to the exact Pages origin:
   `https://vodaivungzvo-cell.github.io`
5. Open the app → Studio → Kết nối and paste the Worker URL. Save, then test the image/TTS tools.

The Worker intentionally has no public API-key input route. It reads the provider key from `GEMINI_API_KEY` and requires a separate private `STUDIO_ACCESS_TOKEN` for image, video, TTS and file-proxy routes. Enter this access token only in Studio > Ket noi settings. The health check is public and does not reveal secrets.

## Optional GitHub Actions deployment

Add these GitHub repository secrets under Settings → Secrets and variables → Actions:
- `CLOUDFLARE_API_TOKEN`: token with permission to edit/deploy Workers.
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID.
- `GEMINI_API_KEY`: your Gemini API key.
- `STUDIO_ACCESS_TOKEN`: a long, random private token you create and keep secret.

Then `.github/workflows/deploy-worker.yml` deploys the Worker and provisions the two Worker secrets automatically when the required GitHub secrets are present. Never paste these values into chat or commit them to files.

## Important notes

- Model availability, billing, regional availability and quotas are controlled by Google. Veo access is not guaranteed for every API account.
- Audio tool currently creates spoken narration (TTS), not music.
- The browser-only mode uses the Gemini key already stored in this browser's localStorage. Prefer the Worker for a shared public website.
- The Worker has strict origin checks and validates model names and prompt sizes. Set the exact public site origin; do not use `*` for a public deployment.
- This is a starter backend, not an unlimited free AI service. Provider usage may incur charges.
