// Explicit maintainer-only download. Normal builds verify the committed WASM offline.
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { GEMMA } from "../editor/gemma-config.mjs";
const response = await fetch(GEMMA.librarySource);
if (!response.ok) throw new Error(`Runtime download failed: ${response.status}`);
const data = new Uint8Array(await response.arrayBuffer());
if (createHash("sha256").update(data).digest("hex") !== GEMMA.librarySHA256) throw new Error("Runtime checksum mismatch.");
await mkdir(new URL("../editor/dist/", import.meta.url), { recursive: true });
await writeFile(new URL("../editor/dist/gemma3-1b.wasm", import.meta.url), data);
console.log(`Verified Gemma runtime: ${data.length} bytes.`);
