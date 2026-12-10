export const WRITING_MODEL = Object.freeze({
  id: "SmolLM3-3B-q4f16_1-MLC",
  label: "SmolLM3 3B · 4-bit · local",
  model: "https://huggingface.co/mlc-ai/SmolLM3-3B-q4f16_1-MLC/resolve/f7d3b5969099d8b4ed0f8c9fc5fb2fc71ad00df0/",
  downloadMB: 1750,
  librarySHA256: "30edb32fe3793a6c8bb19441b0f14c93d6b65d08fd92b532afd34f80e946c2c9",
  librarySource: "https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/5b7251f3bdce957be2a7bf73a6f6c560d9874df4/web-llm-models/v0_2_87/base/SmolLM3-3B-q4f16_1_cs1k-webgpu.wasm",
});
export function writingAppConfig(base) {
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return { cacheBackend: "cache", model_list: [{
    model_id: WRITING_MODEL.id, model: WRITING_MODEL.model,
    model_lib: new URL("./smollm3-3b.wasm", base).href,
    required_features: ["shader-f16"],
    overrides: { context_window_size: 4096, conv_config: {
      // Native non-thinking template used in the matched benchmark (ADR-0025).
      system_template: `<|im_start|>system\n## Metadata\n\nKnowledge Cutoff Date: June 2025\nToday Date: ${today}\nReasoning Mode: /no_think\n\n## Custom Instructions\n\n{system_message}\n\n<|im_end|>\n`,
      system_message: "You are a helpful AI assistant named SmolLM, trained by Hugging Face.",
      role_templates: { user: "{user_message}", assistant: "<think>\n\n</think>\n{assistant_message}", tool: "{tool_message}" },
    } },
    integrity: { model_lib: "sha256-" + btoa(String.fromCharCode(...WRITING_MODEL.librarySHA256.match(/../g).map(byte => parseInt(byte, 16)))) },
  }] };
}
export function modelDataFile(file) {
  return /^(?:mlc-chat-config\.json|tensor-cache\.json|tokenizer\.(?:json|model)|added_tokens\.json|tokenizer_config\.json|params_shard_(?:[0-9]|[1-4][0-9]|5[0-6])\.bin)$/.test(file);
}
export function reviewedModelText(raw) {
  // Only the empty protocol prefix is safe to remove. Substantive reasoning
  // and commentary remain visible; unfinished output is rejected separately.
  return typeof raw === "string" ? raw.replace(/^\s*<think>\s*<\/think>\s*/, "") : raw;
}
