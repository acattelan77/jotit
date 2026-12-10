import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { createDocument, decodeFile, detectLanguage, encodeFile, fenceLanguage, ensureWriteAccess, isDirty,
  MAX_FILE_BYTES, NEW_FILE_TYPES, newFileName, untitledFileName, readHandle, writeDocument } from "../editor/documents.mjs";
import { createEditorStore, createSessionWriter } from "../editor/storage.mjs";

const bytes = text => new TextEncoder().encode(text);
function fileHandle(text, { failWrite = false, failClose = false } = {}) {
  let contents = bytes(text), writes = 0, aborted = false;
  return {
    name: "example.txt",
    get contents() { return contents; },
    get writes() { return writes; },
    get aborted() { return aborted; },
    set contents(value) { contents = value; },
    getFile: async () => ({ name: "example.txt", size: contents.length, arrayBuffer: async () => contents.buffer }),
    createWritable: async () => {
      let pending;
      return {
        write: async value => { writes++; if (failWrite) throw new Error("Disk full"); pending = value; },
        close: async () => { if (failClose) throw new Error("Commit failed"); contents = pending; },
        abort: async () => { aborted = true; },
      };
    },
  };
}

describe("text file fidelity", () => {
  for (const text of ["", "hello", " a\t \n\n", "\uFEFFα\r\n日本語 👋\r\n", "\uFEFF\uFEFFtwo BOM characters", "a\r\nb"]) {
    it(`preserves UTF-8 bytes for ${JSON.stringify(text)}`, () => {
      assert.deepEqual(encodeFile(decodeFile(bytes(text))), bytes(text));
    });
  }
  it("rejects malformed UTF-8, binary, mixed and CR-only endings without converting them", () => {
    for (const input of [new Uint8Array([0xff, 0xfe, 0x41]), bytes("a\0b"), bytes("a\r\nb\nc"), bytes("a\rb")]) {
      assert.throws(() => decodeFile(input));
    }
  });
  it("bounds file input before decoding", () => {
    assert.throws(() => decodeFile(new Uint8Array(MAX_FILE_BYTES + 1)), /10 MB/);
  });
  it("detects common languages without interpreting file contents", () => {
    assert.equal(detectLanguage("file.TSX"), "typescript");
    assert.equal(detectLanguage("README.md"), "markdown");
    assert.equal(detectLanguage("unknown.xyz"), "text");
    assert.equal(detectLanguage("deploy.sh"), "shell");
    assert.equal(detectLanguage(".zshrc"), "shell");
    assert.equal(detectLanguage("pom.xml"), "xml");
    assert.equal(detectLanguage("icon.svg"), "xml");
    assert.equal(detectLanguage("main.c"), "cpp");
    assert.equal(detectLanguage("Cargo.toml"), "toml");
    assert.equal(detectLanguage("settings.ini"), "ini");
    assert.equal(detectLanguage("Dockerfile"), "dockerfile");
    assert.equal(detectLanguage("README"), "text");
  });
  it("maps Markdown fence tags to bundled languages", () => {
    assert.equal(fenceLanguage("js"), "javascript");
    assert.equal(fenceLanguage("Python"), "python");
    assert.equal(fenceLanguage("tsx"), "typescript");
    assert.equal(fenceLanguage("yml"), "yaml");
    assert.equal(fenceLanguage("json {.wide}"), "json");
    assert.equal(fenceLanguage("sql title=query"), "sql");
    assert.equal(fenceLanguage("bash"), "shell");
    assert.equal(fenceLanguage("console"), "shell");
    assert.equal(fenceLanguage("xml"), "xml");
    assert.equal(fenceLanguage("c++"), "cpp");
    assert.equal(fenceLanguage("rust"), "rust");
    assert.equal(fenceLanguage("golang"), "go");
    assert.equal(fenceLanguage("docker"), "dockerfile");
    for (const tag of ["", "text", "md", "markdown", "haskell", undefined]) assert.equal(fenceLanguage(tag), null);
  });
});

describe("safe explicit file saves", () => {
  it("opens clean and saves CRLF/BOM without adding note metadata", async () => {
    const handle = fileHandle("\uFEFFone\r\ntwo\r\n");
    const doc = await readHandle(handle);
    assert.equal(isDirty(doc), false);
    doc.text += "three\n";
    await writeDocument(doc, handle);
    assert.deepEqual(handle.contents, bytes("\uFEFFone\r\ntwo\r\nthree\r\n"));
    assert.equal(isDirty(doc), false);
  });
  it("refuses an external modification even when the file size is unchanged", async () => {
    const handle = fileHandle("first");
    const doc = await readHandle(handle);
    handle.contents = bytes("other");
    doc.text = "mine";
    await assert.rejects(writeDocument(doc, handle), /changed on disk/);
    assert.equal(handle.writes, 0);
    assert.equal(doc.savedText, "first");
  });
  for (const failure of ["failWrite", "failClose"]) {
    it(`keeps document dirty and aborts when ${failure} occurs`, async () => {
      const handle = fileHandle("original", { [failure]: true });
      const doc = await readHandle(handle);
      doc.text = "changed";
      await assert.rejects(writeDocument(doc, handle));
      assert.equal(isDirty(doc), true);
      assert.equal(doc.savedText, "original");
      assert.equal(handle.aborted, true);
      assert.deepEqual(handle.contents, bytes("original"));
    });
  }
  it("does not mark concurrent edits as saved", async () => {
    const handle = fileHandle("original");
    const doc = await readHandle(handle);
    doc.text = "save this";
    const original = handle.createWritable;
    handle.createWritable = async () => { doc.text = "new edits"; return original(); };
    await writeDocument(doc, handle);
    assert.equal(doc.savedText, "save this");
    assert.equal(doc.text, "new edits");
    assert.equal(isDirty(doc), true);
    assert.deepEqual(handle.contents, bytes("save this"));
  });
  it("denied permission cannot be mistaken for a successful save", async () => {
    let requested = false;
    await assert.rejects(ensureWriteAccess({ queryPermission: async () => "prompt", requestPermission: async () => { requested = true; return "denied"; } }), /denied/);
    assert.equal(requested, true);
  });
  it("does not request permission again when already granted", async () => {
    await ensureWriteAccess({ queryPermission: async () => "granted", requestPermission: () => { throw new Error("unexpected prompt"); } });
  });
});

describe("workspace recovery", () => {
  it("restores exact text, saved baseline, active document and selection", async () => {
    const store = createEditorStore(new IDBFactory());
    const doc = createDocument({ text: "α\n  b\n", savedText: "old", selection: { ranges: [{ anchor: 2, head: 4 }], main: 0 } });
    const session = { version: 1, documents: [doc], activeId: doc.id };
    await store.save(session);
    assert.deepEqual(await store.load(), session);
  });
  it("retains inbound note copies until explicitly acknowledged", async () => {
    const store = createEditorStore(new IDBFactory());
    const incoming = { id: "source", text: "**note**", name: "Note.md" };
    await store.enqueue(incoming);
    assert.deepEqual(await store.pending(), [incoming]);
    await store.acknowledge(incoming.id);
    assert.deepEqual(await store.pending(), []);
  });
  it("snapshots queued writes and recovers after a failed transaction", async () => {
    const written = [];
    let calls = 0;
    const write = createSessionWriter({ save: async value => {
      if (++calls === 1) throw new Error("Quota exceeded");
      written.push(value);
    } });
    const value = { documents: [createDocument({ text: "snapshot" })] };
    const first = write(value);
    const second = write(value);
    value.documents[0].text = "later";
    await assert.rejects(first, /Quota/);
    await second;
    assert.equal(written[0].documents[0].text, "snapshot");
  });
});

describe("new file choices", () => {
  it("creates names with the selected extension and uses an available language", () => {
    for (const type of NEW_FILE_TYPES) {
      const name = newFileName(type.extension ? "example" : "Dockerfile", type.id);
      assert.equal(name, type.extension ? `example.${type.extension}` : "Dockerfile");
      assert.equal(detectLanguage(name), type.language);
      assert.equal(newFileName(name.toUpperCase(), type.id), name.toUpperCase());
    }
    assert.equal(newFileName(" plan ", "json"), "plan.json");
  });
  it("rejects paths, empty names, unsupported types and names over the limit", () => {
    for (const name of ["", " ", ".", "..", "../a", "a/b", "a\\b", "a:b", "a\u0000b", "a".repeat(180)]) assert.throws(() => newFileName(name, "json"));
    assert.throws(() => newFileName("example", "unsupported"));
    assert.equal(newFileName("a".repeat(175), "json").length, 180);
  });
  it("avoids collisions without changing existing documents", () => {
    const docs = [{ name: "UNTITLED 1.MD" }, { name: "Untitled 3.md" }, { name: "Dockerfile" }];
    assert.equal(untitledFileName("markdown", docs), "Untitled 2.md");
    assert.equal(untitledFileName("json", docs), "Untitled 1.json");
    assert.equal(untitledFileName("dockerfile", docs), "Dockerfile 2");
    assert.equal(docs.length, 3);
  });
});
