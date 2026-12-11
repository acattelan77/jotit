import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fakeWritingExtension } from "../scripts/fixtures/fake-writing-extension.mjs";

test("writing browser fixture works with a runtime-only package outside the checkout", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "jotit-runtime-fixture-"));
  let target;
  try {
    await mkdir(path.join(root, "editor/dist"), { recursive: true });
    await writeFile(path.join(root, "editor/dist/writing-worker.js"), "real runtime worker");
    await writeFile(path.join(root, "manifest.json"), '{"version":"2.0.0"}');
    target = await fakeWritingExtension(root);
    assert.equal(await readFile(path.join(target, "manifest.json"), "utf8"), '{"version":"2.0.0"}');
    assert.deepEqual(await readFile(path.join(target, "editor/dist/writing-worker.js")),
      await readFile(new URL("../scripts/fixtures/fake-writing-worker.js", import.meta.url)));
    assert.equal(await readFile(path.join(root, "editor/dist/writing-worker.js"), "utf8"), "real runtime worker");
    await assert.rejects(stat(path.join(target, "scripts")), { code: "ENOENT" });
  } finally {
    await rm(root, { recursive: true, force: true });
    if (target) await rm(target, { recursive: true, force: true });
  }
});
