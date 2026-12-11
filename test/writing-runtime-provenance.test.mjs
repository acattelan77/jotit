import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { runtimeNotice } from "../scripts/wasm/runtime-notice.mjs";
import { WRITING_MODEL } from "../editor/writing-model-config.mjs";

const read = file => readFile(new URL(`../${file}`, import.meta.url));
const inputs = JSON.parse(await read("scripts/wasm/inputs.json"));
const licenses = (await read("scripts/wasm/THIRD_PARTY_NOTICES.txt")).toString();
const wasm = await read("editor/dist/smollm3-3b.wasm");
const data = { inputs, licenses, wasm, model: WRITING_MODEL };

test("packaged WASM and licence notice match the recorded source build", async () => {
  const receipt = JSON.parse(await read("docs/evaluations/source-built-writing-wasm.json"));
  assert.equal(receipt.inputs_sha256, createHash("sha256").update(await read("scripts/wasm/inputs.json")).digest("hex"));
  assert.equal(receipt.output.sha256, WRITING_MODEL.librarySHA256);
  assert.equal(receipt.output.bytes, wasm.length);
  await WebAssembly.compile(wasm);
  assert.equal((await read("editor/dist/WRITING_RUNTIME_NOTICE.txt")).toString(), runtimeNotice(data));
  for (const name of ["LLVM libcxx", "LLVM libcxxabi", "LLVM compiler-rt", "musl libc", "dlmalloc", "Apache TVM FFI NOTICE"]) {
    assert.ok(licenses.includes(name), `${name} notice must accompany the WASM`);
  }
});

test("offline editor builds reject changed binary or licence evidence", () => {
  assert.throws(() => runtimeNotice({ ...data, wasm: Buffer.concat([wasm, Buffer.from([0])]) }), /pinned checksum/);
  assert.throws(() => runtimeNotice({ ...data, licenses: licenses + "changed" }), /licence bundle checksum/);
  const missing = { ...inputs, license_inputs: [...inputs.license_inputs, { name: "Missing", source: "missing/LICENSE" }] };
  assert.throws(() => runtimeNotice({ ...data, inputs: missing }), /Missing runtime notice/);
});
