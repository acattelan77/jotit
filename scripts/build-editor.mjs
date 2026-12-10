import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
await mkdir(path.join(root, "editor/dist"), { recursive: true });
const result = await build({
  absWorkingDir: root, entryPoints: ["editor/workspace.mjs", "editor/note-editor.mjs", "editor/folder-worker.mjs", "editor/gemma-worker.mjs"],
  outdir: "editor/dist", bundle: true, format: "esm", target: "chrome116",
  minify: true, legalComments: "eof", metafile: true,
});
const packages = [...new Set(Object.keys(result.metafile.inputs).filter(file => file.startsWith("node_modules/"))
  .map(file => file.split("/").slice(1, file.split("/")[1].startsWith("@") ? 3 : 2).join("/")))].sort();
// WebLLM ships its inference dependencies prebundled inside lib/index.js.
for (const name of ["@mlc-ai/web-runtime", "@mlc-ai/web-tokenizers", "@mlc-ai/web-xgrammar", "loglevel", "tslib"]) if (!packages.includes(name)) packages.push(name);
packages.sort();
const { createHash } = await import("node:crypto");
const { GEMMA } = await import("../editor/gemma-config.mjs");
const modelWasm = await readFile(path.join(root, "editor/dist/gemma3-1b.wasm"));
if (createHash("sha256").update(modelWasm).digest("hex") !== GEMMA.librarySHA256) throw new Error("Gemma WASM does not match its pinned checksum.");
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

await writeFile(path.join(root, "editor/dist/GEMMA_RUNTIME_NOTICE.txt"), `Gemma 3 1B local runtime\n\nCompiled WebGPU WASM from ${GEMMA.librarySource}\nSHA256 ${GEMMA.librarySHA256}\n\nThe MLC compiled runtime is distributed under Apache-2.0.\n${await readFile(path.join(root, "node_modules/@mlc-ai/web-llm/LICENSE"), "utf8")}\nGemma model weights are not bundled. Optional downloads remain subject to the Gemma Terms of Use: https://ai.google.dev/gemma/terms\nModel data: ${GEMMA.model}\n`);
