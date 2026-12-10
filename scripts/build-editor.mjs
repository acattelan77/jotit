import { build } from "esbuild";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
await mkdir(path.join(root, "editor/dist"), { recursive: true });
const result = await build({
  absWorkingDir: root, entryPoints: ["editor/workspace.mjs", "editor/note-editor.mjs", "editor/folder-worker.mjs", "editor/writing-worker.mjs"],
  outdir: "editor/dist", bundle: true, format: "esm", target: "chrome116",
  minify: true, legalComments: "eof", metafile: true,
});
const packages = [...new Set(Object.keys(result.metafile.inputs).filter(file => file.startsWith("node_modules/"))
  .map(file => file.split("/").slice(1, file.split("/")[1].startsWith("@") ? 3 : 2).join("/")))].sort();
// WebLLM ships its inference dependencies prebundled inside lib/index.js.
for (const name of ["@mlc-ai/web-runtime", "@mlc-ai/web-tokenizers", "@mlc-ai/web-xgrammar", "loglevel", "tslib"]) if (!packages.includes(name)) packages.push(name);
packages.sort();
const { createHash } = await import("node:crypto");
const { WRITING_MODEL } = await import("../editor/writing-model-config.mjs");
const modelWasm = await readFile(path.join(root, "editor/dist/smollm3-3b.wasm"));
if (createHash("sha256").update(modelWasm).digest("hex") !== WRITING_MODEL.librarySHA256) throw new Error("SmolLM3 WASM does not match its pinned checksum.");
let notices = "Jot it editor third party notices\n\nThese packages are included in the offline editor bundles.\n\n";
for (const name of packages) {
  const directory = path.join(root, "node_modules", name);
  const metadata = JSON.parse(await readFile(path.join(directory, "package.json"), "utf8"));
  let license;
  for (const filename of ["LICENSE", "LICENSE.txt", "LICENSE.md", "LICENSE-MIT"]) {
    try { license = await readFile(path.join(directory, filename), "utf8"); break; } catch {}
  }
  // These prebundled packages omit the license file in their npm tarballs.
  if (!license && ["@mlc-ai/web-runtime", "@mlc-ai/web-tokenizers", "@mlc-ai/web-xgrammar"].includes(name)) license = await readFile(path.join(root, "node_modules/@mlc-ai/web-llm/LICENSE"), "utf8");
  if (!license) throw new Error(`Missing license text for ${name}`);
  notices += `${name} ${metadata.version} (${metadata.license})\n${license.replace(/\r\n/g, "\n").trim()}\n\n`;
}
await writeFile(path.join(root, "editor/dist/THIRD_PARTY_NOTICES.txt"), notices);
console.log(`Built offline editor with notices for ${packages.length} packages.`);

await writeFile(path.join(root, "editor/dist/WRITING_RUNTIME_NOTICE.txt"), `SmolLM3 3B local runtime\n\nCompiled WebGPU WASM from ${WRITING_MODEL.librarySource}\nSHA256 ${WRITING_MODEL.librarySHA256}\n\nThe MLC compiled runtime is distributed under Apache-2.0.\n${await readFile(path.join(root, "node_modules/@mlc-ai/web-llm/LICENSE"), "utf8")}\nSmolLM3 model weights are not bundled. Optional model downloads are licensed Apache-2.0: https://huggingface.co/HuggingFaceTB/SmolLM3-3B\nModel data: ${WRITING_MODEL.model}\n`);

// Remove superseded generated files so a release cannot retain the old model runtime.
for (const filename of ["gemma-worker.js", "gemma3-1b.wasm", "GEMMA_RUNTIME_NOTICE.txt"]) await rm(path.join(root, "editor/dist", filename), { force: true });
