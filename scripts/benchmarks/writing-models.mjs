export const BINARY_REVISION = "5b7251f3bdce957be2a7bf73a6f6c560d9874df4";
export const MODELS = [
  { key: "gemma", label: "Gemma 3 1B", id: "gemma3-1b-it-q4f16_1-MLC", revision: "0f6103ed635931ff91a95db543365f0a77cbfb7d", library: "gemma3-1b-it-q4f16_1_cs512-webgpu.wasm", overrides: { context_window_size: 4096, sliding_window_size: -1 } },
  { key: "qwen", label: "Qwen3.5 2B", id: "Qwen3.5-2B-q4f16_1-MLC", revision: "dd74e9c8a20c4546df85c844103bff87b6dcacad", library: "Qwen3.5-2B-q4f16_1_cs1k-webgpu.wasm",
    overrides: { context_window_size: 4096, max_history_size: 1, conv_config: { stop_token_ids: [248046, 248044] } } },
  { key: "smol", label: "SmolLM3 3B", id: "SmolLM3-3B-q4f16_1-MLC", revision: "f7d3b5969099d8b4ed0f8c9fc5fb2fc71ad00df0", library: "SmolLM3-3B-q4f16_1_cs1k-webgpu.wasm", overrides: { context_window_size: 4096, conv_config: { system_template: "<|im_start|>system\n## Metadata\n\nKnowledge Cutoff Date: June 2025\nToday Date: 10 December 2026\nReasoning Mode: /no_think\n\n## Custom Instructions\n\n{system_message}\n\n<|im_end|>\n", system_message: "You are a helpful AI assistant named SmolLM, trained by Hugging Face.", role_templates: { user: "{user_message}", assistant: "<think>\n\n</think>\n{assistant_message}", tool: "{tool_message}" } } } },
];
export const modelURL = model => `https://huggingface.co/mlc-ai/${model.id}/resolve/${model.revision}/`;
