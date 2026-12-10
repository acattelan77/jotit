export const GEMMA = Object.freeze({
  id: "gemma3-1b-it-q4f16_1-MLC",
  label: "Gemma 3 1B · 4-bit · local",
  model: "https://huggingface.co/mlc-ai/gemma3-1b-it-q4f16_1-MLC/resolve/0f6103ed635931ff91a95db543365f0a77cbfb7d/",
  downloadMB: 601,
  librarySHA256: "2b51f4ed1839fb766c9642c11bedd86ab87b30160300f03242be6e5b0042c49d",
  librarySource: "https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/5b7251f3bdce957be2a7bf73a6f6c560d9874df4/web-llm-models/v0_2_87/base/gemma3-1b-it-q4f16_1_cs512-webgpu.wasm",
});
export function gemmaAppConfig(base) {
  return { cacheBackend: "cache", model_list: [{
    model_id: GEMMA.id, model: GEMMA.model,
    model_lib: new URL("./gemma3-1b.wasm", base).href,
    required_features: ["shader-f16"],
    overrides: { context_window_size: 4096, sliding_window_size: -1 },
    integrity: { model_lib: "sha256-" + btoa(String.fromCharCode(...GEMMA.librarySHA256.match(/../g).map(byte => parseInt(byte, 16)))) },
  }] };
}
