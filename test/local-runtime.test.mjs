import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("the retained editor ships without AI permissions, dependencies or model executables", () => {
  const manifest = JSON.parse(read("manifest.json")), pkg = JSON.parse(read("package.json"));
  assert.deepEqual(manifest.permissions, ["sidePanel", "storage", "downloads", "tabs", "scripting", "contextMenus"]);
  const scriptPolicy = manifest.content_security_policy.extension_pages.split(";").find(item => item.trim().startsWith("script-src "));
  assert.equal(scriptPolicy.trim(), "script-src 'self'");
  assert.ok(Object.keys(manifest.commands).every(key => !key.startsWith("writing-")));
  assert.ok(Object.keys(pkg.dependencies).every(key => !key.startsWith("@mlc-ai/")));
  assert.deepEqual(readdirSync(new URL("../editor/dist/", import.meta.url)).sort(), [
    "THIRD_PARTY_NOTICES.txt", "folder-worker.js", "note-editor.js", "workspace.js",
  ]);
  for (const filename of ["workspace.js", "note-editor.js", "folder-worker.js", "THIRD_PARTY_NOTICES.txt"]) {
    assert.doesNotMatch(read(`editor/dist/${filename}`), /@mlc-ai|huggingface\.co|SmolLM|WRITING_HOST_ENSURE|RUN_WRITING_COMMAND/);
  }
});
