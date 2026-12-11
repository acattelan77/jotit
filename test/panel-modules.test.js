const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const NoteUtils = require("../lib/note-utils.js");
const importPanelModule = (name) =>
  import(pathToFileURL(path.resolve(__dirname, `../panel/${name}`)).href);

describe("panel date/time module", () => {
  it("rejects rolled-over dates instead of silently normalizing them", async () => {
    const { parseDateValue } = await importPanelModule("date-time.mjs");
    assert.equal(parseDateValue("2026-02-31T10:00"), null);
    assert.equal(parseDateValue("2026-07-11T25:00"), null);
    assert.equal(
      parseDateValue("2026-07-11T10:30")?.getMinutes(),
      30
    );
  });

  it("builds stable local frontmatter parts", async () => {
    const { toLocalDateTimeParts } = await importPanelModule("date-time.mjs");
    assert.deepEqual(toLocalDateTimeParts("2026-07-11T09:05"), {
      date: "2026-07-11",
      time: "09:05",
      datetime: "2026-07-11T09:05",
    });
  });
});

describe("panel state module", () => {
  it("creates isolated state for each panel document", async () => {
    const { createPanelState } = await importPanelModule("state.mjs");
    const first = createPanelState();
    const second = createPanelState();
    first.library.selectedIds.add("note-1");
    first.page.history.push({ url: "https://example.com/" });
    first.storage.refreshed.titleLockEnabled = true;
    assert.equal(second.library.selectedIds.size, 0);
    assert.deepEqual(second.page.history, []);
    assert.deepEqual(second.storage.refreshed, {});
  });

  it("resets title auto-fill guards for a new note", async () => {
    const {
      createPanelState,
      resetTitleTrackingForNewNote,
    } = await importPanelModule("state.mjs");
    const state = createPanelState();
    Object.assign(state.title, {
      lastAutomatic: "Old page",
      currentPage: "Old page",
      userEdited: true,
      lastTabId: 7,
      lastTabUrl: "https://example.com/old",
    });

    resetTitleTrackingForNewNote(state);

    assert.deepEqual(state.title, {
      lastAutomatic: "",
      currentPage: "",
      userEdited: false,
      lastTabId: null,
      lastTabUrl: "",
      locked: false,
    });
  });
});

describe("panel storage module", () => {
  it("wraps callback storage and exposes debounce cancellation", async () => {
    const { createStorage, debounce } = await importPanelModule("storage.mjs");
    const values = {};
    const area = {
      get(keys, callback) {
        const selected = {};
        for (const key of Array.isArray(keys) ? keys : [keys]) {
          if (key in values) selected[key] = values[key];
        }
        callback(selected);
      },
      set(data, callback) {
        Object.assign(values, data);
        callback();
      },
      remove(key, callback) {
        delete values[key];
        callback();
      },
    };
    const storage = createStorage(area);
    await storage.set({ draft: 1 });
    assert.deepEqual(await storage.get("draft"), { draft: 1 });
    await storage.remove("draft");
    assert.deepEqual(await storage.get("draft"), {});

    let called = 0;
    const pending = new Map();
    let nextId = 0;
    const debounced = debounce(() => called += 1, 10, {
      setTimeout(fn) {
        nextId += 1;
        pending.set(nextId, fn);
        return nextId;
      },
      clearTimeout(id) {
        pending.delete(id);
      },
    });
    debounced();
    debounced.cancel();
    pending.forEach((fn) => fn());
    assert.equal(called, 0);
  });
});

describe("panel export service", () => {
  it("builds frontmatter and rewrites embedded images deterministically", async () => {
    const { createExportService } = await importPanelModule(
      "export-service.mjs"
    );
    const service = createExportService({
      noteUtils: NoteUtils,
      normalizePageHistory: (entries) => entries || [],
      chromeApi: { downloads: {}, runtime: {} },
      fetchImpl: async () => {
        throw new Error("unexpected fetch");
      },
    });
    const prepared = await service.prepareNoteExport({
      meetingName: "Review",
      meetingDate: "2026-07-11T09:05",
      notes: "Screenshot\n\n![Image](data:image/png;base64,aGk=)",
      pageHistory: [
        { title: "Example", url: "https://example.com/", visitedAt: 1 },
      ],
    });

    assert.equal(prepared.hasAttachments, true);
    assert.equal(prepared.exportData.attachments.length, 1);
    assert.match(prepared.exportData.markdown, /pages_visited:/);
    assert.match(
      prepared.exportData.markdown,
      /attachments\/2026-07-11-h09-05-review-image-1\.png/
    );
  });
});

// Minimal in-memory stand-in for FileSystemDirectoryHandle.
const createFakeDirectory = (name = "root") => {
  const files = new Map();
  const directories = new Map();
  const notFound = () =>
    Object.assign(new Error("not found"), { name: "NotFoundError" });
  return {
    name,
    files,
    directories,
    async getFileHandle(filename, { create = false } = {}) {
      if (!files.has(filename) && !create) throw notFound();
      return {
        async createWritable() {
          return {
            async write(blob) {
              files.set(filename, blob);
            },
            async close() {},
          };
        },
      };
    },
    async getDirectoryHandle(dirname, { create = false } = {}) {
      if (!directories.has(dirname)) {
        if (!create) throw notFound();
        directories.set(dirname, createFakeDirectory(dirname));
      }
      return directories.get(dirname);
    },
  };
};

describe("panel export service: remembered save folder writes", () => {
  const createService = async () => {
    let pending = Promise.resolve();
    // Chrome provides Web Locks; CI Node versions do not all expose them.
    const locks = { request(name, write) {
      assert.equal(name, "jotit-note-export");
      const operation = pending.then(write);
      pending = operation.catch(() => {});
      return operation;
    } };
    const { createExportService } = await importPanelModule(
      "export-service.mjs"
    );
    return createExportService({
      noteUtils: NoteUtils,
      locks,
      normalizePageHistory: (entries) => entries || [],
      chromeApi: { downloads: {}, runtime: {} },
      fetchImpl: async () => {
        throw new Error("unexpected fetch");
      },
    });
  };

  it("writes a plain note at the folder root and uniquifies repeats", async () => {
    const service = await createService();
    const prepared = await service.prepareNoteExport({
      meetingName: "Review",
      meetingDate: "2026-07-11T09:05",
      notes: "Plain text",
      pageHistory: [],
    });
    const folder = createFakeDirectory("_inbox");

    const first = await service.writeNoteToDirectory(folder, prepared);
    const second = await service.writeNoteToDirectory(folder, prepared);

    assert.equal(first, prepared.downloadFilename);
    assert.equal(
      second,
      prepared.downloadFilename.replace(/\.md$/, " (1).md")
    );
    assert.equal(folder.files.size, 2);
    assert.equal(folder.directories.size, 0);
  });

  it("writes notes with images into their own folder with attachments", async () => {
    const service = await createService();
    const prepared = await service.prepareNoteExport({
      meetingName: "Review",
      meetingDate: "2026-07-11T09:05",
      notes: "![Image](data:image/png;base64,aGk=)",
      pageHistory: [],
    });
    const folder = createFakeDirectory("_inbox");

    const written = await service.writeNoteToDirectory(folder, prepared);

    assert.equal(written, prepared.noteDownloadFilename);
    const noteFolder = folder.directories.get(prepared.exportRoot);
    assert.ok(noteFolder.files.has(prepared.downloadFilename));
    assert.equal(noteFolder.directories.get("attachments").files.size, 1);
  });

  for (const useSubfolder of [true, false]) {
    it(`preserves both image revisions and resolves their actual attachment paths (subfolder=${useSubfolder})`, async () => {
      const service = await createService();
      const note = notes => ({ meetingName: "Revisions", meetingDate: "2026-07-11T09:05", notes, pageHistory: [] });
      const first = await service.prepareNoteExport(note("First ![one](data:image/png;base64,YQ==)"), { forceFolder: true });
      const second = await service.prepareNoteExport(note("Second ![two](data:image/png;base64,Yg==)"), { forceFolder: true });
      const folder = createFakeDirectory();
      const paths = await Promise.all([
        service.writeNoteToDirectory(folder, first, { useSubfolder }),
        service.writeNoteToDirectory(folder, second, { useSubfolder }),
      ]);
      assert.notEqual(paths[0], paths[1]);
      const target = useSubfolder ? folder.directories.get(first.exportRoot) : folder;
      const texts = await Promise.all(paths.map(file => target.files.get(file.split("/").pop()).text()));
      assert.match(texts[0], /First/);
      assert.match(texts[1], /Second/);
      const images = texts.map(text => decodeURIComponent(/!\[[^\]]*\]\(([^)]+)\)/.exec(text)[1]).split("/").pop());
      assert.notEqual(images[0], images[1]);
      const attachments = target.directories.get("attachments").files;
      assert.equal(await attachments.get(images[0]).text(), "a");
      assert.equal(await attachments.get(images[1]).text(), "b");
      assert.equal(first.exportData.markdown.includes("%281%29"), false, "preparation stays reusable and unchanged");
    });
    it(`keeps text revisions with the same filename (subfolder=${useSubfolder})`, async () => {
      const service = await createService(), folder = createFakeDirectory();
      const prepare = notes => service.prepareNoteExport({ meetingName: "Text", meetingDate: "2026-07-11T09:05", notes, pageHistory: [] }, { forceFolder: true });
      const first = await prepare("First version"), second = await prepare("Second version");
      const firstPath = await service.writeNoteToDirectory(folder, first, { useSubfolder });
      const secondPath = await service.writeNoteToDirectory(folder, second, { useSubfolder });
      const target = useSubfolder ? folder.directories.get(first.exportRoot) : folder;
      assert.notEqual(firstPath, secondPath);
      assert.match(await target.files.get(firstPath.split("/").pop()).text(), /First version/);
      assert.match(await target.files.get(secondPath.split("/").pop()).text(), /Second version/);
    });
  }
  it("keeps earlier files and does not publish Markdown when a new attachment write fails", async () => {
    const service = await createService(), folder = createFakeDirectory();
    const note = notes => ({ meetingName: "Failure", meetingDate: "2026-07-11T09:05", notes, pageHistory: [] });
    const first = await service.prepareNoteExport(note("![one](data:image/png;base64,YQ==)"));
    const second = await service.prepareNoteExport(note("![two](data:image/png;base64,Yg==)"));
    await service.writeNoteToDirectory(folder, first);
    const target = folder.directories.get(first.exportRoot), attachments = target.directories.get("attachments");
    const original = target.files.get(first.downloadFilename), originalImage = [...attachments.files.values()][0];
    const getFileHandle = attachments.getFileHandle;
    let aborted = false;
    attachments.getFileHandle = async (name, options) => options?.create ? {
      createWritable: async () => ({ write: async () => { throw new Error("Disk full"); }, abort: async () => { aborted = true; } }),
    } : getFileHandle(name, options);
    await assert.rejects(service.writeNoteToDirectory(folder, second), /Disk full/);
    assert.equal(aborted, true);
    assert.equal(target.files.size, 1);
    assert.equal(target.files.get(first.downloadFilename), original);
    assert.equal(await originalImage.text(), "a");
  });
});

describe("panel export service: Downloads collisions", () => {
  const fixture = async ({ interrupted = false, pending = false } = {}) => {
    const { createExportService } = await importPanelModule("export-service.mjs");
    const files = new Map(), blobs = new Map(), items = new Map(), calls = [];
    let sequence = 0;
    const searched = new Set();
    const service = createExportService({ noteUtils: NoteUtils, normalizePageHistory: entries => entries || [],
      urlApi: { createObjectURL(blob) { const url = `blob:${++sequence}`; blobs.set(url, blob); return url; }, revokeObjectURL() {} },
      chromeApi: { runtime: {}, downloads: {
        download(options, callback) {
          calls.push(options);
          let filename = options.filename, suffix = 0;
          while (files.has(filename)) filename = options.filename.replace(/(\.[^.]*)$/, ` (${++suffix})$1`);
          files.set(filename, blobs.get(options.url));
          const id = ++sequence;
          items.set(id, { filename: `C:\\Downloads\\${filename.replaceAll("/", "\\")}`, state: interrupted ? "interrupted" : "complete" });
          callback(id);
        },
        search({ id }, callback) {
          const item = items.get(id);
          if (pending && !searched.has(id)) { searched.add(id); callback([{ ...item, state: "in_progress", filename: "" }]); }
          else callback([item]);
        },
      } },
    });
    return { service, files, calls, searched };
  };
  it("uses Chrome's final image filenames in Markdown and never overwrites an earlier download", async () => {
    const { service, files, calls } = await fixture();
    const prepare = notes => service.prepareNoteExport({ meetingName: "Images", meetingDate: "2026-07-11T09:05", notes, pageHistory: [] });
    const first = await prepare("![one](data:image/png;base64,YQ==)");
    const second = await prepare("![two](data:image/png;base64,Yg==)");
    await service.downloadNote(first, { saveAs: false, conflictAction: "uniquify" });
    await service.downloadNote(second, { saveAs: false, conflictAction: "uniquify" });
    const markdown = [...files].filter(([name]) => name.endsWith(".md"));
    assert.equal(markdown.length, 2);
    for (const [index, [filename, blob]] of markdown.entries()) {
      const text = await blob.text();
      const relative = decodeURIComponent(/!\[[^\]]*\]\(([^)]+)\)/.exec(text)[1]);
      const image = filename.slice(0, filename.lastIndexOf("/") + 1) + relative;
      assert.equal(await files.get(image).text(), index ? "b" : "a");
    }
    assert.ok(calls.every(call => call.conflictAction === "uniquify"));
    assert.ok(calls[0].filename.endsWith(".png"), "attachments are written before Markdown");
  });
  it("does not export Markdown pointing at an interrupted image download", async () => {
    const { service, files } = await fixture({ interrupted: true });
    const prepared = await service.prepareNoteExport({ meetingName: "Interrupted", meetingDate: "2026-07-11T09:05", notes: "![one](data:image/png;base64,YQ==)", pageHistory: [] });
    await assert.rejects(service.downloadNote(prepared, { saveAs: false }), /Image download failed/);
    assert.equal([...files.keys()].some(name => name.endsWith(".md")), false);
  });
  it("waits for Chrome to finalize an attachment before exporting its reference", async () => {
    const { service, searched, files } = await fixture({ pending: true });
    const prepared = await service.prepareNoteExport({ meetingName: "Pending", meetingDate: "2026-07-11T09:05", notes: "![one](data:image/png;base64,YQ==)", pageHistory: [] });
    await service.downloadNote(prepared, { saveAs: false });
    assert.equal(searched.size, 1);
    assert.equal([...files.keys()].filter(name => name.endsWith(".md")).length, 1);
  });
});

describe("panel save folder access", () => {
  const createHandle = ({ query, request }) => ({
    name: "_inbox",
    requested: 0,
    async queryPermission() {
      return query;
    },
    async requestPermission() {
      this.requested += 1;
      if (request instanceof Error) throw request;
      return request;
    },
  });

  it("returns the folder without prompting when access is already granted", async () => {
    const { ensureFolderAccess } = await importPanelModule("save-folder.mjs");
    const handle = createHandle({ query: "granted", request: "denied" });
    assert.equal(await ensureFolderAccess(handle), handle);
    assert.equal(handle.requested, 0);
  });

  it("asks for access and returns the folder when the user allows it", async () => {
    const { ensureFolderAccess } = await importPanelModule("save-folder.mjs");
    const handle = createHandle({ query: "prompt", request: "granted" });
    assert.equal(await ensureFolderAccess(handle), handle);
    assert.equal(handle.requested, 1);
  });

  it("reports a denied prompt instead of falling back to Downloads", async () => {
    const { ensureFolderAccess } = await importPanelModule("save-folder.mjs");
    const handle = createHandle({ query: "prompt", request: "denied" });
    await assert.rejects(ensureFolderAccess(handle), {
      name: "SaveFolderAccessError",
      code: "permission-denied",
    });
  });

  it("asks for a click when there is no user gesture to prompt with", async () => {
    const { ensureFolderAccess } = await importPanelModule("save-folder.mjs");
    const securityError = Object.assign(new Error("no gesture"), {
      name: "SecurityError",
    });
    const handle = createHandle({ query: "prompt", request: securityError });
    await assert.rejects(ensureFolderAccess(handle), {
      code: "permission-needed",
      message: 'Click Save to allow access to "_inbox".',
    });
  });
});

describe("panel export service: optional page access (ADR-0026)", () => {
  const createService = async (fetchImpl) => {
    const { createExportService } = await importPanelModule(
      "export-service.mjs"
    );
    return createExportService({
      noteUtils: NoteUtils,
      normalizePageHistory: (entries) => entries || [],
      chromeApi: { downloads: {}, runtime: {} },
      fetchImpl,
    });
  };
  const note = (notes) => ({
    meetingName: "Web images",
    meetingDate: "2026-12-10T09:00",
    notes,
    pageHistory: [],
  });

  it("keeps an unreachable web image as its link instead of failing", async () => {
    let calls = 0;
    const service = await createService(async () => {
      calls += 1;
      throw new TypeError("Failed to fetch");
    });
    const src = "https://example.com/a.png";
    const prepared = await service.prepareNoteExport(
      note(`One ![A](${src})\n\nTwo ![B](${src})`)
    );
    assert.equal(calls, 1, "a refused URL is not retried within one export");
    assert.equal(prepared.hasAttachments, false);
    assert.equal(prepared.exportData.remoteImagesKept, 2);
    assert.match(prepared.exportData.markdown, /!\[A\]\(https:\/\/example\.com\/a\.png\)/);
    assert.match(prepared.exportData.markdown, /!\[B\]\(https:\/\/example\.com\/a\.png\)/);
  });

  it("keeps a web image whose host answers with an error status", async () => {
    const service = await createService(async () => ({
      ok: false,
      status: 403,
      headers: { get: () => null },
    }));
    const prepared = await service.prepareNoteExport(
      note("![C](https://example.com/c.png)")
    );
    assert.equal(prepared.exportData.remoteImagesKept, 1);
    assert.equal(prepared.exportData.attachments.length, 0);
  });

  it("still rejects a reachable file that is not a supported image", async () => {
    const service = await createService(async () => ({
      ok: true,
      status: 200,
      headers: { get: (name) => (name === "content-type" ? "text/html" : null) },
    }));
    await assert.rejects(
      service.prepareNoteExport(note("![D](https://example.com/d.png)")),
      /not a supported image/
    );
  });
});
