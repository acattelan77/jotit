import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EditorState } from "@codemirror/state";
import { bookmarks, toggleBookmark, nextBookmark, normalizeBookmarks } from "../editor/bookmarks.mjs";
import { fuzzyScore, rankItems, rememberRecentFolder } from "../editor/navigation.mjs";
import { inspectDisk, createDiskMonitor } from "../editor/disk-changes.mjs";
import { indexFolder } from "../editor/folder-files.mjs";
import { createEditorStore } from "../editor/storage.mjs";
import { IDBFactory } from "fake-indexeddb";

const bytes = value => new TextEncoder().encode(value);
function diskDocument(text = "original") {
  let contents = bytes(text), permission = "granted", removed = false, reads = 0;
  const handle = {
    queryPermission: async () => permission,
    requestPermission: () => { throw new Error("An automatic check must never prompt"); },
    getFile: async () => {
      reads++;
      if (removed) throw new DOMException("Missing", "NotFoundError");
      return { size: contents.length, arrayBuffer: async () => contents.buffer };
    },
  };
  return { doc: { id: "file", handle, baseline: contents, text, savedText: text },
    set contents(value) { contents = bytes(value); }, set permission(value) { permission = value; },
    set removed(value) { removed = value; }, get reads() { return reads; } };
}

describe("Quick Open ranking and filename indexing", () => {
  it("ranks exact and prefix filenames ahead of fuzzy paths", () => {
    const items = ["lib/helper-map.js", "src/home.js.bak", "src/home.js", "src/hm.js"].map(label => ({ label }));
    assert.equal(rankItems(items, "home.js")[0].label, "src/home.js");
    assert.equal(fuzzyScore("src/home.js", "zz"), -Infinity);
    assert.equal(rankItems(items, "hmjs")[0].label, "src/hm.js");
  });
  it("matches command keywords and preserves order on empty queries", () => {
    const items = [{ label: "Quick Open", keywords: "navigate filename" }, { label: "New document" }];
    assert.deepEqual(rankItems(items, ""), items);
    assert.deepEqual(rankItems(items, "filename"), [items[0]]);
    assert.equal(rankItems(Array.from({ length: 100 }, (_, i) => ({ label: `file${i}` })), "").length, 80);
  });
  it("indexes names without opening contents and respects exclusions", async () => {
    const file = name => ({ name, kind: "file", getFile() { throw new Error("must not read file contents"); } });
    const directory = (name, children) => ({ name, kind: "directory", async *entries() { for (const child of children) yield [child.name, child]; } });
    const root = directory("p", [directory("src", [file("one.js")]), directory("node_modules", [file("skip.js")])]);
    assert.deepEqual((await indexFolder({ root })).entries.map(entry => entry.path), ["src/one.js"]);
  });
});

describe("recent folder history", () => {
  const handle = (name, identity) => ({ name, identity, isSameEntry: async other => identity === other.identity });
  it("deduplicates identity but keeps distinct folders with the same name", async () => {
    const first = handle("project", 1), second = handle("project", 2);
    const a = await rememberRecentFolder([], first, ".git", 1);
    const b = await rememberRecentFolder(a, second, "dist", 2);
    const c = await rememberRecentFolder(b, first, "build", 3);
    assert.equal(c.length, 2); assert.equal(c[0].id, a[0].id);
    assert.equal(c[0].excluded, "build"); assert.equal(c[0].lastOpened, 3);
  });
  it("bounds history to the ten most recent folders", async () => {
    let history = [];
    for (let i = 0; i < 12; i++) history = await rememberRecentFolder(history, handle(`p${i}`, i), "", i);
    assert.equal(history.length, 10); assert.equal(history[0].name, "p11"); assert.equal(history.at(-1).name, "p2");
  });
  it("stores history independently of the current folder and recovery session", async () => {
    const store = createEditorStore(new IDBFactory());
    await store.save({ version: 1, documents: [{ id: "kept", text: "draft" }] });
    await store.saveFolder({ name: "current" }); await store.saveRecentFolders([{ id: "recent", name: "folder" }]);
    await store.saveRecentFolders([]);
    assert.equal((await store.load()).documents[0].text, "draft");
    assert.equal((await store.loadFolder()).name, "current");
  });
});

describe("line bookmarks", () => {
  it("toggles whole lines without changing file contents", () => {
    let state = EditorState.create({ doc: "one\ntwo\nthree", extensions: [bookmarks] });
    state = state.update({ effects: toggleBookmark.of(5) }).state;
    assert.deepEqual(state.field(bookmarks), [4]); assert.equal(state.doc.toString(), "one\ntwo\nthree");
    state = state.update({ effects: toggleBookmark.of(6) }).state;
    assert.deepEqual(state.field(bookmarks), []);
  });
  it("follows content when lines are inserted before a bookmark", () => {
    let state = EditorState.create({ doc: "one\ntwo", extensions: [bookmarks] });
    state = state.update({ effects: toggleBookmark.of(4) }).state;
    state = state.update({ changes: { from: 4, insert: "new\n" } }).state;
    assert.deepEqual(state.field(bookmarks), [8]);
  });
  it("clamps and deduplicates restored positions and wraps navigation", () => {
    const doc = EditorState.create({ doc: "a\nb" }).doc;
    assert.deepEqual(normalizeBookmarks([-4, 1, 200, "bad", 3], doc), [0, 2]);
    assert.equal(nextBookmark([0, 4], 4, 1), 0);
    assert.equal(nextBookmark([0, 4], 0, -1), 4);
    assert.equal(nextBookmark([], 0, 1), null);
  });
});

describe("external disk observations", () => {
  it("detects byte changes of identical size without altering the buffer/baseline", async () => {
    const fixture = diskDocument("first"); fixture.contents = "other";
    const result = await inspectDisk(fixture.doc);
    assert.equal(result.status, "changed"); assert.equal(result.decoded.text, "other");
    assert.equal(fixture.doc.text, "first"); assert.deepEqual(fixture.doc.baseline, bytes("first"));
  });
  it("never prompts or reads without permission, and preserves missing files' buffers", async () => {
    const fixture = diskDocument(); fixture.permission = "prompt";
    assert.equal((await inspectDisk(fixture.doc)).status, "permission"); assert.equal(fixture.reads, 0);
    fixture.permission = "granted"; fixture.removed = true;
    assert.equal((await inspectDisk(fixture.doc)).status, "missing"); assert.equal(fixture.doc.text, "original");
  });
  it("rejects unsupported disk content instead of offering a lossy reload", async () => {
    const fixture = diskDocument(); fixture.contents = "\0binary";
    assert.equal((await inspectDisk(fixture.doc)).status, "unsupported");
  });
  it("dismisses only the observed disk version and notices the next change", async () => {
    const fixture = diskDocument(); fixture.contents = "changed";
    const monitor = createDiskMonitor({ getDocuments: () => [fixture.doc], isBusy: () => false, onUpdate() {} });
    await monitor.check(); monitor.dismiss(fixture.doc.id); await monitor.check();
    assert.equal(monitor.get(fixture.doc.id).dismissed, true);
    fixture.contents = "changed again"; await monitor.check();
    assert.notEqual(monitor.get(fixture.doc.id).dismissed, true);
    monitor.dismiss(fixture.doc.id); await monitor.check(true);
    assert.notEqual(monitor.get(fixture.doc.id).dismissed, true);
  });
  it("ignores an observation superseded by a concurrent save", async () => {
    const fixture = diskDocument();
    let resume;
    fixture.doc.handle.queryPermission = () => new Promise(resolve => { resume = resolve; });
    const monitor = createDiskMonitor({ getDocuments: () => [fixture.doc], isBusy: () => false, onUpdate() {} });
    const pending = monitor.check(); fixture.doc.baseline = bytes("saved"); resume("granted"); await pending;
    assert.equal(monitor.get(fixture.doc.id), undefined);
  });
  it("skips background checks during file mutations", async () => {
    const fixture = diskDocument();
    const monitor = createDiskMonitor({ getDocuments: () => [fixture.doc], isBusy: () => true, onUpdate() {} });
    await monitor.check(); assert.equal(fixture.reads, 0);
  });
});
