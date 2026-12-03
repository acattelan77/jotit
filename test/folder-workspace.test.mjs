import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { compileSearch, findMatches, replaceText, scanFolder, listDirectory, directoryAccess } from "../editor/folder-files.mjs";
import { applyReplacement, restoreReplacement } from "../editor/replacements.mjs";
import { createEditorStore } from "../editor/storage.mjs";
import { transformText } from "../editor/text-tools.mjs";

const bytes = text => new TextEncoder().encode(text);
function file(name, text, fail = false) {
  let data = bytes(text), writes = 0;
  return {
    name, kind: "file", get data() { return data; }, set data(value) { data = value; }, get writes() { return writes; },
    getFile: async () => ({ size: data.length, arrayBuffer: async () => data.buffer }),
    createWritable: async () => {
      let next;
      return { write: async value => { if (fail) throw new Error("Disk full"); next = value; },
        close: async () => { writes++; data = next; }, abort: async () => {} };
    },
  };
}
function directory(name, children) {
  return { name, kind: "directory", async *entries() { for (const child of children) yield [child.name, child]; } };
}
function journal() {
  const saved = new Map();
  return { saved, putBatch: async batch => {
    saved.set(batch.id, { ...batch, entries: batch.entries.map(entry => ({ ...entry, before: entry.before.slice(), after: entry.after.slice() })) });
  } };
}
function plan() {
  const a = file("a.txt", "\uFEFFcat\r\n"), b = file("b.txt", "cat");
  return { root: directory("project", [a, b]), entries: [a, b].map(handle => ({ path: handle.name, handle,
    before: handle.data.slice(), after: bytes(handle === a ? "\uFEFFdog\r\n" : "dog"), count: 1 })) };
}

describe("folder search and replacement previews", () => {
  it("escapes literal regex punctuation and treats literal replacement dollars literally", () => {
    const pattern = compileSearch({ query: "a.b$" });
    assert.equal(findMatches("a.b$ axb$", pattern).count, 1);
    assert.equal(replaceText("a.b$", pattern, "$&", false), "$&");
  });
  it("supports regex capture replacement, Unicode offsets, multiline and zero-width matches", () => {
    const pattern = compileSearch({ query: "^(猫)(.*)$", regex: true, caseSensitive: true });
    const text = "hi\n猫 two\n猫 three";
    assert.equal(findMatches(text, pattern).matches[1].line, 3);
    assert.equal(replaceText(text, pattern, "$2 $1", true), "hi\n two 猫\n three 猫");
    assert.equal(findMatches("👋x", compileSearch({ query: "(?=.)", regex: true })).count, 2);
  });
  it("rejects invalid regex and empty queries before scanning", () => {
    assert.throws(() => compileSearch({ query: "[", regex: true }), /Invalid/);
    assert.throws(() => compileSearch({ query: "" }), /Enter/);
  });
  it("walks nested files, applies exclusions/filter, and skips binary and invalid UTF-8", async () => {
    const root = directory("project", [directory("src", [file("one.txt", "cat\nCAT"), file("two.json", "cat")]),
      directory("node_modules", [file("skip.txt", "cat")]), file("binary.txt", "\0cat")]);
    const results = [];
    const output = await scanFolder({ root, options: { query: "cat", filter: ".txt" } }, event => { if (event.type === "results") results.push(event); });
    assert.deepEqual(results.map(item => item.path), ["src/one.txt"]);
    assert.equal(output.stats.matches, 2);
    assert.equal(output.stats.skipped, 1);
  });
  it("previews byte-preserving changes without writing files", async () => {
    const handle = file("a.txt", "\uFEFFcat\r\nCAT\r\n");
    const output = await scanFolder({ root: directory("p", [handle]), preview: true, options: { query: "cat", replacement: "dog" } });
    assert.deepEqual(output.entries[0].before, handle.data);
    assert.deepEqual(output.entries[0].after, bytes("\uFEFFdog\r\ndog\r\n"));
    assert.equal(handle.writes, 0);
  });
  it("bounds replacement expansion before any file writes", async () => {
    const handle = file("a.txt", "x");
    await assert.rejects(scanFolder({ root: directory("p", [handle]), preview: true, options: { query: "x", replacement: "a".repeat(11 * 1024 * 1024) } }), /limit/);
    assert.equal(handle.writes, 0);
  });
  it("sorts directories before files and excludes named directories", async () => {
    const items = await listDirectory(directory("p", [file("b", ""), directory("z", []), directory(".git", [])]), new Set([".git"]));
    assert.deepEqual(items.map(item => item.name), ["z", "b"]);
  });
  it("reports denied folder access", async () => {
    await assert.rejects(directoryAccess({ name: "p", queryPermission: async () => "prompt", requestPermission: async () => "denied" }), /denied/);
  });
});

describe("replacement recovery", () => {
  it("persists every original before the first write and restores exact bytes", async () => {
    const work = plan(), store = journal();
    const batch = await applyReplacement(work, { store, onProgress: () => {
      assert.equal(store.saved.size, 1);
      assert.deepEqual([...store.saved.values()][0].entries[0].before, bytes("\uFEFFcat\r\n"));
    } });
    assert.deepEqual(work.entries[0].handle.data, bytes("\uFEFFdog\r\n"));
    await restoreReplacement(batch, { store });
    assert.deepEqual(work.entries[0].handle.data, bytes("\uFEFFcat\r\n"));
    assert.equal(batch.status, "restored");
  });
  it("refuses stale previews before changing any other file", async () => {
    const work = plan(); work.entries[1].handle.data = bytes("new");
    await assert.rejects(applyReplacement(work, { store: journal() }), /preview/);
    assert.equal(work.entries[0].handle.writes, 0);
  });
  it("refuses unsaved buffers and failed backup writes without changing files", async () => {
    const work = plan();
    await assert.rejects(applyReplacement(work, { store: journal(), assertEditable: async () => { throw new Error("Unsaved buffer"); } }), /Unsaved/);
    await assert.rejects(applyReplacement(work, { store: { putBatch: async () => { throw new Error("Quota"); } } }), /Quota/);
    assert.equal(work.entries[0].handle.writes, 0);
  });
  it("retains recoverable originals after a partial disk failure", async () => {
    const work = plan(), store = journal();
    work.entries[1].handle = file("b.txt", "cat", true);
    await assert.rejects(applyReplacement(work, { store }), /Disk full/);
    const batch = [...store.saved.values()][0];
    assert.equal(batch.status, "incomplete");
    assert.equal(batch.entries[0].status, "applied");
    await restoreReplacement(batch, { store });
    assert.deepEqual(work.entries[0].handle.data, bytes("\uFEFFcat\r\n"));
  });
  it("does not overwrite later edits when restoring a batch", async () => {
    const work = plan(), store = journal(), batch = await applyReplacement(work, { store });
    work.entries[1].handle.data = bytes("external");
    await assert.rejects(restoreReplacement(batch, { store }), /changed after/);
    assert.deepEqual(work.entries[0].handle.data, bytes("\uFEFFdog\r\n"));
  });
  it("can cancel between files and restore the completed subset", async () => {
    const work = plan(), store = journal(), abort = new AbortController();
    await assert.rejects(applyReplacement(work, { store, signal: abort.signal, onProgress: () => abort.abort() }), /stopped/);
    assert.equal(work.entries[1].handle.writes, 0);
    await restoreReplacement([...store.saved.values()][0], { store });
    assert.deepEqual(work.entries[0].handle.data, bytes("\uFEFFcat\r\n"));
  });
  it("supports recovery after a write committed but its completion journal failed", async () => {
    const work = plan(), durable = journal();
    let failed = false;
    const store = { putBatch: async batch => {
      if (!failed && batch.entries[0].status === "applied") { failed = true; throw new Error("Storage failed"); }
      await durable.putBatch(batch);
    } };
    await assert.rejects(applyReplacement(work, { store }), /Storage failed/);
    await restoreReplacement([...durable.saved.values()][0], { store: durable });
    assert.deepEqual(work.entries[0].handle.data, bytes("\uFEFFcat\r\n"));
  });
});

describe("text tools", () => {
  it("sorts/deduplicates lines and preserves final newline choice", () => {
    assert.equal(transformText("b\na\nb\n", "sort"), "a\nb\nb\n");
    assert.equal(transformText("b\na\nb", "deduplicate"), "b\na");
    assert.equal(transformText("b  \n a\t\n", "trim"), "b\n a\n");
  });
  it("formats JSON without changing number literals, duplicate keys or string whitespace", () => {
    const input = '{"n":9007199254740993,"n":1e100,"s":"a  b","nested":[{},[]]}';
    const output = transformText(input, "json");
    assert.match(output, /9007199254740993/); assert.match(output, /1e100/);
    assert.equal((output.match(/"n":/g) || []).length, 2);
    assert.match(output, /"a  b"/); assert.deepEqual(JSON.parse(output), JSON.parse(input));
    assert.throws(() => transformText("{", "json"), /Invalid JSON/);
  });
  it("changes Unicode case without changing line structure", () => {
    assert.equal(transformText("café\n", "upper"), "CAFÉ\n");
    assert.equal(transformText("ABC\n", "lower"), "abc\n");
  });
});

it("upgrades v1 editor storage without losing sessions or pending notes", async () => {
  const indexedDB = new IDBFactory();
  await new Promise((resolve, reject) => {
    const request = indexedDB.open("jotit-editor", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state"); request.result.createObjectStore("inbox", { keyPath: "id" });
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, tx = db.transaction(["state", "inbox"], "readwrite");
      tx.objectStore("state").put({ version: 1, documents: [{ id: "old", text: "kept\n", savedText: "kept\n" }], activeId: "old" }, "session");
      tx.objectStore("inbox").put({ id: "pending", text: "note" });
      tx.oncomplete = () => { db.close(); resolve(); };
    };
  });
  const store = createEditorStore(indexedDB);
  assert.equal((await store.load()).version, 1);
  assert.equal((await store.load()).documents[0].text, "kept\n");
  assert.equal((await store.load()).activeId, "old");
  assert.equal((await store.pending())[0].id, "pending");
  assert.deepEqual(await store.batches(), []);
  await store.putBatch({ id: "batch", status: "prepared" });
  assert.equal((await store.batches())[0].status, "prepared");
});

it("keeps recovery bytes immutable while updating small progress records", async () => {
  const store = createEditorStore(new IDBFactory());
  const batch = { id: "immutable", status: "prepared", entries: [{ path: "a", before: bytes("original"), after: bytes("changed"), status: "pending" }] };
  await store.putBatch(batch);
  batch.status = "applied"; batch.entries[0].status = "applied";
  batch.entries[0].before[0] = 0;
  await store.putBatch(batch);
  const saved = (await store.batches())[0];
  assert.deepEqual(saved.entries[0].before, bytes("original"));
  assert.equal(saved.entries[0].status, "applied");
  assert.equal(saved.status, "applied");
  await store.deleteBatch(batch.id);
  assert.deepEqual(await store.batches(), []);
});
