import { MLCEngine, hasModelInCache } from "@mlc-ai/web-llm";
import { MODELS, modelURL } from "./writing-models.mjs";
import { writingMessages, groupingRequest, renderGrouping, validateWritingResult } from "../../editor/writing-proposals.mjs";
let engine, selected, running = false, downloading = false;
const nativeFetch = fetch.bind(globalThis);
globalThis.fetch = async (input, options) => {
  const url = typeof input === "string" || input instanceof URL ? String(input) : input.url;
  const local = selected && url === new URL(selected.library, import.meta.url).href;
  const data = selected && url.startsWith(modelURL(selected)) && /^[a-zA-Z0-9_.-]+$/.test(url.slice(modelURL(selected).length));
  if ((options?.method || input?.method || "GET") !== "GET" || options?.body || (!local && !(downloading && data))) throw new Error("Benchmark inference cannot make external requests.");
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await nativeFetch(input, { ...options, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!response.ok) throw new Error(`Download HTTP ${response.status}`);
      return response;
    } catch (error) { if (attempt === 3 || !downloading) throw error; await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 1000)); }
  }
};
Cache.prototype.add = async function(input) { await this.put(input, await fetch(input)); };
Cache.prototype.addAll = async function(inputs) { await Promise.all(inputs.map(input => this.add(input))); };
self.onmessage = async ({ data: { id, command, payload } }) => {
  if (running) { self.postMessage({ id, error: "Busy" }); return; }
  running = true;
  try {
    let result;
    if (command === "load") {
      selected = MODELS.find(model => model.key === payload.model);
      const appConfig = { cacheBackend: "cache", model_list: [{ model_id: selected.id, model: modelURL(selected), model_lib: new URL(selected.library, import.meta.url).href, overrides: selected.overrides, required_features: ["shader-f16"] }] };
      const cached = await hasModelInCache(selected.id, appConfig), start = performance.now();
      downloading = payload.download === true;
      engine = new MLCEngine({ appConfig, logLevel: "WARN", initProgressCallback: progress => self.postMessage({ id, progress }) });
      await engine.reload(selected.id);
      result = { cachedBeforeLoad: cached, loadMs: Math.round(performance.now() - start) };
    } else if (command === "generate") {
      const grouping = payload.action === "reorganize" ? groupingRequest(payload.language, payload.text) : null;
      let messages = grouping?.messages || writingMessages(payload.action, payload.language, payload.text);
      // Each native chat template is configured for non-thinking in the model record.
      await engine.resetChat();
      const start = performance.now();
      const completion = await engine.chat.completions.create({ messages, ...(grouping ? { response_format: { type: "json_object", schema: JSON.stringify(grouping.schema) } } : {}), temperature: 0, repetition_penalty: 1.05, seed: 42, max_tokens: 1536, stream: false, ...(selected.key === "gemma" ? {} : { extra_body: { enable_thinking: false } }) });
      const choice = completion.choices[0], raw = choice?.message.content;
      let text, error, assignments;
      try {
        const valid = validateWritingResult(raw?.replace(/^\s*<think>\s*<\/think>\s*/, ""), choice?.finish_reason);
        if (grouping) { assignments = JSON.parse(valid).assignments; text = renderGrouping(grouping.blocks, valid, payload.language); }
        else text = valid;
      } catch (e) { error = e.message; }
      result = { text, raw, assignments, error, finishReason: choice?.finish_reason, usage: completion.usage, elapsedMs: Math.round(performance.now() - start) };
    } else if (command === "unload") { await engine?.unload(); engine = null; result = true; }
    else throw new Error("Unknown benchmark operation");
    self.postMessage({ id, result });
  } catch (error) { self.postMessage({ id, error: error.message, stack: error.stack }); }
  finally { running = false; downloading = false; }
};
