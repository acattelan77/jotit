import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { validateSnippet, validateSnippets, templateFilename } from "../editor/snippets.mjs";
import { createEditorStore } from "../editor/storage.mjs";
describe("local snippets and templates", () => {
  it("loads editable built-ins once and preserves an explicitly empty library", () => {
    const first = validateSnippets(undefined); first[0].name = "changed";
    assert.notEqual(validateSnippets(undefined)[0].name, "changed");
    assert.deepEqual(validateSnippets({ version: 1, items: [] }), []);
  });
  it("rejects malformed, oversized and duplicate records without accepting executable fields", () => {
    const base = validateSnippets(undefined)[0];
    for (const change of [{ name: "" }, { body: "x".repeat(65_537) }, { language: "__proto__" }, { kind: "script" }]) assert.throws(() => validateSnippet({ ...base, ...change }));
    assert.throws(() => validateSnippets({ version: 1, items: [base, base] }), /duplicate/);
    assert.equal(validateSnippet({ ...base, run: "ignored" }).run, undefined);
  });
  it("persists exact placeholder text and type independently of the recovery session", async () => {
    const store = createEditorStore(new IDBFactory()), item = { id: "custom", name: "Letter", kind: "template", language: "markdown", body: "Dear ${1:Name},\n\n${0}" };
    await store.saveSnippets({ version: 1, items: [item] });
    assert.deepEqual(validateSnippets(await store.loadSnippets()), [item]);
    assert.equal(await store.load(), undefined);
  });
  it("assigns language-appropriate, safe template names", () => {
    assert.equal(templateFilename("Meeting / notes", "markdown"), "Meeting - notes.md");
    assert.equal(templateFilename("Script", "python"), "Script.py");
  });
});
