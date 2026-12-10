// Explicit maintainer-only download. Normal builds verify the committed WASM offline.
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { WRITING_MODEL } from "../editor/writing-model-config.mjs";
const response = await fetch(WRITING_MODEL.librarySource);
if (!response.ok) throw new Error(`Runtime download failed: ${response.status}`);
const data = new Uint8Array(await response.arrayBuffer());
if (createHash("sha256").update(data).digest("hex") !== WRITING_MODEL.librarySHA256) throw new Error("Runtime checksum mismatch.");
await mkdir(new URL("../editor/dist/", import.meta.url), { recursive: true });
await writeFile(new URL("../editor/dist/smollm3-3b.wasm", import.meta.url), data);
console.log(`Verified SmolLM3 runtime: ${data.length} bytes.`);
