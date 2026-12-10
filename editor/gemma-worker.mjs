import { MLCEngine, hasModelInCache, deleteModelAllInfoInCache } from "@mlc-ai/web-llm";
import { GEMMA, gemmaAppConfig } from "./gemma-config.mjs";
import { writingMessages, validateWritingResult, groupingRequest, renderGrouping } from "./writing-proposals.mjs";
const appConfig = gemmaAppConfig(import.meta.url), nativeFetch = globalThis.fetch.bind(globalThis);
let engine, networkAllowed = false, running = false;
// Model data may be fetched only during an explicit download. Prompts never enter URLs or bodies.
globalThis.fetch = async (input, options) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  const local = url.href === appConfig.model_list[0].model_lib;
  const file = url.href.startsWith(GEMMA.model) ? url.href.slice(GEMMA.model.length) : "";
  const allowed = /^(?:mlc-chat-config\.json|tensor-cache\.json|tokenizer\.(?:json|model)|added_tokens\.json|tokenizer_config\.json|params_shard_(?:[0-9]|1[0-4])\.bin)$/.test(file);
  const method = options?.method || input?.method || "GET";
  if (method !== "GET" || options?.body || (!local && (!networkAllowed || !allowed))) return Promise.reject(new Error("Model data is not available locally. Use Download model to restore the cache."));
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await nativeFetch(input, { ...options, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!response.ok) throw new Error(`Model download failed (${response.status}). Retry Download model.`);
      return response;
    } catch (error) {
      if (attempt >= 2 || !networkAllowed || options?.signal?.aborted) throw error;
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
};
// Cache.add performs its own fetch; route it through the same explicit-download gate.
Cache.prototype.add = async function(input) {
  const response = await globalThis.fetch(input);
  await this.put(input, response);
};
Cache.prototype.addAll = async function(inputs) { await Promise.all(inputs.map(input => this.add(input))); };
self.onmessage = async ({ data: { id, command, payload } }) => {
  if (running) { self.postMessage({ id, error: "The local model is busy." }); return; }
  running = true;
  try {
    let result;
    if (command === "status") result = { cached: await hasModelInCache(GEMMA.id, appConfig), ready: Boolean(engine) };
    else if (command === "load") {
      const adapter = await navigator.gpu?.requestAdapter();
      if (!adapter?.features.has("shader-f16")) throw new Error("This local model needs WebGPU with shader-f16 support. Ordinary editing remains available.");
      networkAllowed = payload.download === true;
      engine = new MLCEngine({ appConfig, logLevel: "WARN", initProgressCallback: progress => self.postMessage({ id, progress: { progress: progress.progress, text: progress.text } }) });
      await engine.reload(GEMMA.id);
      result = { cached: true, ready: true };
    } else if (command === "generate") {
      if (!engine) throw new Error("Load the local model first.");
      const start = performance.now();
      const grouping = payload.action === "reorganize" ? groupingRequest(payload.language, payload.text) : null;
      const completion = await engine.chat.completions.create({
        messages: grouping?.messages || writingMessages(payload.action, payload.language, payload.text),
        ...(grouping ? { response_format: { type: "json_object", schema: JSON.stringify(grouping.schema) } } : {}),
        temperature: 0, repetition_penalty: 1.05, max_tokens: 1536, seed: 42, stream: false,
      });
      const choice = completion.choices[0];
      const output = validateWritingResult(choice?.message.content, choice?.finish_reason);
      result = { text: grouping ? renderGrouping(grouping.blocks, output, payload.language) : output, elapsedMs: Math.round(performance.now() - start), usage: completion.usage };
    } else if (command === "remove") {
      await engine?.unload(); engine = null;
      await deleteModelAllInfoInCache(GEMMA.id, appConfig);
      result = { cached: false, ready: false };
    } else throw new Error("Unknown local writing operation.");
    self.postMessage({ id, result });
  } catch (error) {
    if (command === "load") { await engine?.unload().catch(() => {}); engine = null; }
    self.postMessage({ id, error: error.message || String(error) });
  } finally { running = false; networkAllowed = false; }
};
