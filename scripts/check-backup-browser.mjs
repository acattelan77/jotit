import { waitForAsync } from "./editor-browser-controls.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { RUNTIME_PATHS } from "./package-release.mjs";

const root = path.resolve(import.meta.dirname, "..");
const temporary = await mkdtemp(path.join(os.tmpdir(), "jotit-backup-"));
const extension = path.join(temporary, "extension"), otherExtension = path.join(temporary, "other-extension");
const source = process.env.JOTIT_EXTENSION_PATH || root;
const fixtures = [{ id: "old-note", title: '<img src=x onerror="bad()">',
  meetingDate: "2026-12-10T12:30", notes: "  Old note\n\n![image](data:image/png;base64,aGk=)  \n\n",
  createdAt: 100, updatedAt: 200, pinned: true,
  pageHistory: [{ url: "https://example.org/", title: "A page", visitedAt: 100 }] }];
const savedDraft = { meetingName: "Older active draft", meetingDate: "2026-12-10T12:30",
  notes: "Unlinked draft  \n\n", pageHistory: [], pageUrl: "", cursorOffset: 3,
  editorFocused: false, libraryEntryId: null };
let context;
const errors = [], requests = [];
async function copyRuntime(destination) {
  for (const file of RUNTIME_PATHS) await cp(path.join(source, file), path.join(destination, file), { recursive: true });
}
async function launch(directory, profile) {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--no-sandbox", `--disable-extensions-except=${directory}`, `--load-extension=${directory}`],
    viewport: { width: 360, height: 800 },
  });
  context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  return { worker, origin: `chrome-extension://${new URL(worker.url()).hostname}` };
}
try {
  await copyRuntime(extension);
  const manifestPath = path.join(extension, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  // Exercise a version update at the same path/profile, with the established
  // v1 note schema. This is not a claim to run every historical release binary.
  await writeFile(manifestPath, JSON.stringify({ ...manifest, version: "1.99.0" }));
  const first = await launch(extension, path.join(temporary, "profile"));
  await first.worker.evaluate(async ({ notes, draft }) => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.open("jotit-library", 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore("notes", { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt");
      };
      request.onsuccess = () => {
        const db = request.result, tx = db.transaction("notes", "readwrite");
        for (const note of notes) tx.objectStore("notes").put(note);
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
    });
    await chrome.storage.local.set({ noteDraft: draft });
  }, { notes: fixtures, draft: savedDraft });
  await context.close(); context = null;
  await writeFile(manifestPath, JSON.stringify(manifest));
  const upgraded = await launch(extension, path.join(temporary, "profile"));
  assert.equal(upgraded.origin, first.origin, "same installation retains its identity");
  assert.deepEqual(await upgraded.worker.evaluate(async () => (await chrome.storage.local.get("noteDraft")).noteDraft), savedDraft);
  const panel = await context.newPage();
  panel.on("pageerror", error => errors.push(error.message));
  await panel.goto(`${upgraded.origin}/sidepanel.html`);
  await panel.waitForSelector("#notes:not([inert]) .cm-content");
  assert.deepEqual(await panel.evaluate(() => NoteLibrary.getEntry("old-note")), fixtures[0], "version update preserves note bytes and metadata");
  const liveDraft = "Latest live draft  \n\n";
  await panel.locator("#notes .cm-content").fill(liveDraft);
  // An earlier flush can reject (for example on disk-full). Backup must
  // still capture live text instead of inheriting that rejected save queue.
  await panel.evaluate(() => {
    window.originalPutEntry = NoteLibrary.putEntry;
    NoteLibrary.putEntry = async () => { throw new Error("Simulated quota failure"); };
  });
  await panel.click("#clearBtn");
  await panel.waitForFunction(() => document.getElementById("statusMessage").textContent.includes("Your note is kept open"));
  await panel.evaluate(() => { NoteLibrary.putEntry = window.originalPutEntry; });
  await panel.click("#libraryToggleBtn");
  // Substitute only the native download dialog; Blob generation and its
  // bytes come from the real backup button, library and current draft.
  await panel.evaluate(() => {
    window.backupText = null;
    chrome.downloads.download = (options, callback) => {
      fetch(options.url).then(response => response.text()).then(text => {
        window.backupText = text; callback(1);
      });
    };
  });
  await panel.click("#noteBackupBtn");
  await panel.waitForFunction(() => window.backupText !== null);
  const text = await panel.evaluate(() => window.backupText), backup = JSON.parse(text);
  assert.deepEqual(backup.notes.find(note => note.id === "old-note"), fixtures[0]);
  assert.equal(backup.draft.notes, liveDraft);
  await context.close(); context = null;

  // Different unpacked path => different identity. A portable file restores
  // across that boundary without reading the first installation's storage.
  await copyRuntime(otherExtension);
  const other = await launch(otherExtension, path.join(temporary, "other-profile"));
  assert.notEqual(other.origin, upgraded.origin);
  const target = await context.newPage();
  target.on("pageerror", error => errors.push(error.message));
  await target.goto(`${other.origin}/sidepanel.html`);
  await target.waitForSelector("#notes:not([inert]) .cm-content");
  const notes = target.locator("#notes .cm-content");
  await notes.fill("Keep my current note");
  await waitForAsync(target, async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes === "Keep my current note");
  await target.evaluate(note => NoteLibrary.putEntry({ ...note, notes: "Local conflicting version" }), fixtures[0]);
  await target.click("#libraryToggleBtn");
  const entries = () => target.evaluate(() => NoteLibrary.listEntries());
  const file = { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) };
  const preview = async () => {
    await target.locator("#noteRestoreInput").setInputFiles(file);
    await target.locator("#noteRestoreDialog[open]").waitFor();
  };
  const before = await entries();
  await preview(); await target.click("#noteRestoreCancel");
  assert.deepEqual(await entries(), before, "cancel changes no library entries");
  await preview(); await target.click("#noteRestoreConfirm");
  await target.locator("#noteRestoreDialog").waitFor({ state: "hidden" });
  const restored = await entries();
  assert.equal(restored.find(note => note.id === "old-note").notes, "Local conflicting version");
  const imported = restored.find(note => note.id !== "old-note" && note.notes === fixtures[0].notes);
  assert.deepEqual({ ...imported, id: "old-note" }, fixtures[0]);
  assert.equal(await target.evaluate(async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes), "Keep my current note");
  assert.equal(await target.locator("#libraryList img").count(), 0, "imported titles remain text");
  await preview(); await target.click("#noteRestoreConfirm");
  await target.locator("#noteRestoreDialog").waitFor({ state: "hidden" });
  assert.equal((await entries()).length, restored.length, "a repeated restore adds no duplicates");
  await preview(); await target.locator("#noteRestoreOpenDraft").check();
  await target.click("#noteRestoreConfirm");
  await target.locator("#noteRestoreDialog").waitFor({ state: "hidden" });
  assert.equal((await target.locator("#notes .cm-line").allTextContents()).join("\n"), liveDraft);
  assert.equal(await target.evaluate(async () => (await chrome.storage.local.get("noteDraft")).noteDraft.notes), liveDraft);
  assert.ok((await entries()).some(note => note.notes === "Keep my current note"), "opening backed-up draft preserves the local note");
  const count = (await entries()).length;
  await target.click("#libraryToggleBtn");
  await target.locator("#noteRestoreInput").setInputFiles({ ...file,
    buffer: Buffer.from(JSON.stringify({ ...backup, schemaVersion: 999 })) });
  await target.waitForFunction(() => document.getElementById("statusMessage").textContent.includes("unsupported format or version"));
  assert.equal((await entries()).length, count);
  assert.equal(await target.locator("#noteRestoreDialog").isVisible(), false);
  await target.setViewportSize({ width: 280, height: 640 });
  await preview();
  assert.equal(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    document.getElementById("noteRestoreDialog").scrollWidth <= document.getElementById("noteRestoreDialog").clientWidth), true);
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, [], "backup/restore never uses the network");
  console.log("Backup checks passed: same-ID version update, cross-ID portable restore, exact images/metadata, cancel, conflict copies, repeated restore, protected current draft, invalid version, safe titles, 280px and no network.");
} finally {
  await context?.close();
  await rm(temporary, { recursive: true, force: true });
}
