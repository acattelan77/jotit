// Opt-in local comparison. Generated extension, model caches and raw results stay in artifacts/.
import { chromium } from "playwright-core";
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { MODELS, BINARY_REVISION, modelURL } from "./benchmarks/writing-models.mjs";
import { CASES } from "./benchmarks/writing-cases.mjs";
import { HOLDOUT_CASES } from "./benchmarks/writing-holdout.mjs";
// BENCH_SET=real: the openly licensed real-text set (docs/evaluations/writing-real-text/).
const realSet = path.resolve(import.meta.dirname, "../docs/evaluations/writing-real-text/set.json");
const dataset = process.env.BENCH_SET === "holdout" ? HOLDOUT_CASES
  : process.env.BENCH_SET === "real" ? JSON.parse(await readFile(realSet, "utf8")).cases.map(({ id, action, language, input, reference }) => ({ id, action, language, input, reference }))
  : CASES;
const root = path.resolve(import.meta.dirname, ".."), dir = path.join(root, "artifacts/writing-model-benchmark"), extension = path.join(dir, "extension");
await mkdir(extension, { recursive: true });
const selectedKeys = process.env.BENCH_MODELS ? process.env.BENCH_MODELS.split(",") : process.env.BENCH_MODEL ? [process.env.BENCH_MODEL] : ["qwen", "smol"];
const chosen = selectedKeys.map(key => { const model = MODELS.find(model => model.key === key); if (!model) throw new Error("Unknown benchmark model: " + key); return model; });
const expectedHashes = { gemma: "2b51f4ed1839fb766c9642c11bedd86ab87b30160300f03242be6e5b0042c49d", qwen: "f3b3c89c5040e600982320307bf15431d6db3f2b719f1d42240df808a1803fd3", smol: "30edb32fe3793a6c8bb19441b0f14c93d6b65d08fd92b532afd34f80e946c2c9" };
for (const model of chosen) {
  let data;
  try { data = await readFile(path.join(extension, model.library)); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    const url = `https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/${BINARY_REVISION}/web-llm-models/v0_2_87/base/${model.library}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Benchmark runtime download failed: ${response.status}`);
    data = new Uint8Array(await response.arrayBuffer());
    if (createHash("sha256").update(data).digest("hex") !== expectedHashes[model.key]) throw new Error("Runtime download checksum mismatch");
    await writeFile(path.join(extension, model.library), data);
  }
  if (createHash("sha256").update(data).digest("hex") !== expectedHashes[model.key]) throw new Error("Benchmark WASM hash mismatch: " + model.key);
}
await build({ absWorkingDir: root, entryPoints: ["scripts/benchmarks/writing-worker.mjs"], outfile: path.join(extension, "worker.js"), bundle: true, format: "esm", platform: "browser", target: "chrome116", minify: true });
await writeFile(path.join(extension, "manifest.json"), JSON.stringify({ manifest_version: 3, name: "Jot it writing benchmark (isolated)", version: "0.0.1", background: { service_worker: "background.js" }, permissions: ["storage"], host_permissions: ["https://huggingface.co/*", "https://*.hf.co/*"], content_security_policy: { extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; connect-src 'self' https://huggingface.co https://*.hf.co" } }));
await writeFile(path.join(extension, "background.js"), "chrome.runtime.onInstalled.addListener(() => {});\n");
await writeFile(path.join(extension, "bench.html"), '<!doctype html><meta charset="utf-8"><title>Local writing benchmark</title><p>Isolated synthetic-text benchmark.</p><script src="page.js"></script>');
await writeFile(path.join(extension, "page.js"), `let worker, sequence=0; const pending=new Map();
window.restartWorker=()=>{worker?.terminate(); worker=new Worker('./worker.js',{type:'module'});worker.onmessage=({data})=>{const p=pending.get(data.id);if(!p)return;if(data.progress){window.progress=data.progress;return;}pending.delete(data.id);data.error?p.reject(new Error(data.error)):p.resolve(data.result);};worker.onerror=e=>{for(const p of pending.values())p.reject(new Error(e.message));pending.clear();};};
window.call=(command,payload={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});worker.postMessage({id,command,payload});}); restartWorker();`);
const context = await chromium.launchPersistentContext(path.join(dir, "profile"), {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
const page = await context.newPage(), requests = [], errors = [];
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push({ url: request.url().split("?")[0], method: request.method(), body: request.postData() }); });
page.on("pageerror", error => errors.push(error.message));
page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
const repeats = Number(process.env.BENCH_REPEATS || 2), file = path.join(dir, `results-${chosen.map(m => m.key).join("-")}${process.env.BENCH_SET && process.env.BENCH_SET !== "core" ? "-" + process.env.BENCH_SET : ""}.json`);
const results = { date: new Date().toISOString().slice(0, 10), runtime: "WebLLM 0.2.89", parameters: { temperature: 0, repetition_penalty: 1.05, seed: 42, max_tokens: 1536, context_window_size: 4096, resetChatBeforeEachRequest: true, thinking: false, enable_thinking: "false for Qwen/Smol; Gemma native non-reasoning", templateVersion: "native-nonthinking-v2", emptyThinkingPrefixStrippedForReview: true }, models: chosen, repeats, dataset: process.env.BENCH_SET || "core", environment: {}, runs: [], requests, errors };
results.reproducibility = {};
for (const name of [...(process.env.BENCH_SET === "real" ? ["docs/evaluations/writing-real-text/set.json"] : []), "editor/writing-proposals.mjs", "scripts/benchmarks/writing-models.mjs", "scripts/benchmarks/writing-cases.mjs", "scripts/benchmarks/writing-holdout.mjs", "scripts/benchmarks/writing-worker.mjs"]) results.reproducibility[name] = createHash("sha256").update(await readFile(path.join(root, name))).digest("hex");
const save = () => writeFile(file, JSON.stringify(results, null, 2));
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  await page.goto(`chrome-extension://${new URL(worker.url()).hostname}/bench.html`); await page.waitForFunction(() => window.call);
  results.environment = await page.evaluate(async () => { const a=await navigator.gpu?.requestAdapter(); return { userAgent: navigator.userAgent, webgpu:!!a, f16:a?.features.has('shader-f16'), vendor:a?.info.vendor, architecture:a?.info.architecture, device:a?.info.device, description:a?.info.description }; });
  console.log("ENVIRONMENT", JSON.stringify(results.environment));
  for (const model of chosen) {
    await page.evaluate(() => restartWorker());
    const progressLog = setInterval(async () => { try { console.log(model.key, "LOAD", await page.evaluate(() => window.progress?.text)); } catch {} }, 15_000);
    try {
      results[model.key] = { load: await page.evaluate(key => call("load", { model: key, download: true }), model.key) };
    } finally { clearInterval(progressLog); }
    console.log(model.key, "LOADED", JSON.stringify(results[model.key])); await save();
    await context.setOffline(true);
    // One excluded warm-up initializes kernels before measured cases.
    const warmup = await page.evaluate(() => call("generate", { action: "proofread", language: "en", text: "Anna check the report." }));
    results[model.key].warmup = warmup;
    console.log(model.key, "WARMUP", JSON.stringify(warmup));
    for (let repeat=1; repeat<=repeats; repeat++) for (const sample of dataset) {
      const count = requests.length, start = Date.now(); let response;
      try { response=await page.evaluate(sample=>call("generate", { action:sample.action, language:sample.language, text:sample.input }),sample); }
      catch(error) { response={error:error.message}; }
      const run={model:model.key,repeat,...sample,...response,wallMs:Date.now()-start,networkRequests:requests.length-count};
      results.runs.push(run); await save(); console.log("RESULT",JSON.stringify(run));
    }
    await page.evaluate(() => call("unload"));
    await context.setOffline(false);
  }
  console.log("FINISHED",results.runs.length,"runs",file);
} finally { await save(); await context.close(); }
