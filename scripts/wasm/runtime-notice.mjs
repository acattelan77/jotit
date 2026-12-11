import { createHash } from "node:crypto";

export function runtimeNotice({ inputs, licenses, wasm, model }) {
  const hash = data => createHash("sha256").update(data).digest("hex");
  if (hash(wasm) !== model.librarySHA256) throw new Error("SmolLM3 WASM does not match its pinned checksum.");
  if (hash(licenses) !== inputs.notices_sha256) throw new Error("Writing runtime licence bundle checksum mismatch.");
  if (!inputs.sources.length || !inputs.license_inputs.length) throw new Error("Missing writing runtime source/licence inputs.");
  for (const entry of inputs.license_inputs) {
    if (!licenses.includes(`Source: ${entry.source}\n`)) throw new Error(`Missing runtime notice: ${entry.name}`);
  }
  return `SmolLM3 3B local runtime\n\nSource-built WebGPU WASM; see scripts/wasm/README.md and inputs.json in the source repository.\nSHA256 ${model.librarySHA256}\nModel configuration SHA256 ${inputs.model.config_sha256}\nEmscripten ${inputs.tools.emscripten}; LLVM ${inputs.tools.llvm}\n\n` +
    inputs.sources.map(source => `${source.name}: ${source.repository} @ ${source.revision} (${source.license})\n`).join("") +
    `\nModel weights/tokenizer are not bundled. Existing optional SmolLM3 model data: ${model.model}\nOriginal model: https://huggingface.co/HuggingFaceTB/SmolLM3-3B (Apache-2.0)\n\n${licenses}`;
}
