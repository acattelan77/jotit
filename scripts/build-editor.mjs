import { build } from "esbuild";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
await mkdir(path.join(root, "editor/dist"), { recursive: true });
const result = await build({
  absWorkingDir: root, entryPoints: ["editor/workspace.mjs", "editor/note-editor.mjs", "editor/folder-worker.mjs"],
  outdir: "editor/dist", bundle: true, format: "esm", target: "chrome116",
  minify: true, legalComments: "eof", metafile: true,
});
const packages = [...new Set(Object.keys(result.metafile.inputs).filter(file => file.startsWith("node_modules/"))
  .map(file => file.split("/").slice(1, file.split("/")[1].startsWith("@") ? 3 : 2).join("/")))].sort();
let notices = "Jot it editor third party notices\n\nThese packages are included in the offline editor bundles.\n\n";
for (const name of packages) {
  const directory = path.join(root, "node_modules", name);
  const metadata = JSON.parse(await readFile(path.join(directory, "package.json"), "utf8"));
  let license;
  for (const filename of ["LICENSE", "LICENSE.txt", "LICENSE.md", "LICENSE-MIT"]) {
    try { license = await readFile(path.join(directory, filename), "utf8"); break; } catch {}
  }
  if (!license) throw new Error(`Missing license text for ${name}`);
  notices += `${name} ${metadata.version} (${metadata.license})\n${license.replace(/\r\n/g, "\n").trim()}\n\n`;
}
await writeFile(path.join(root, "editor/dist/THIRD_PARTY_NOTICES.txt"), notices);
console.log(`Built offline editor with notices for ${packages.length} packages.`);

// Remove superseded generated files so a release cannot retain the old model runtime.
for (const filename of ["gemma-worker.js", "gemma3-1b.wasm", "GEMMA_RUNTIME_NOTICE.txt", "writing-worker.js", "smollm3-3b.wasm", "WRITING_RUNTIME_NOTICE.txt"]) await rm(path.join(root, "editor/dist", filename), { force: true });
