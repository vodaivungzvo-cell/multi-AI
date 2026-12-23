/* Dedicated Web Worker for WebLLM: keep model compilation and inference off the UI thread. */
import { WebWorkerMLCEngineHandler } from "https://esm.sh/@mlc-ai/web-llm@0.2.89";

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (event) => {
  handler.onmessage(event);
};
