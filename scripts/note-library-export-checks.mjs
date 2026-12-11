import assert from "node:assert/strict";
import { waitForAsync } from "./editor-browser-controls.mjs";

export async function checkNoteDeletionAndExports(context, origin) {
  const panel = await context.newPage();
  for (const page of context.pages()) if (page !== panel) await page.close();
  await panel.goto(`${origin}/sidepanel.html`);
  const ready = () => panel.waitForSelector("#notes:not([inert]) .cm-content");
  await ready();
  await panel.evaluate(async () => {
    for (const entry of await NoteLibrary.listEntries()) await NoteLibrary.deleteEntry(entry.id);
    await chrome.storage.local.remove("noteDraft");
  });
  await panel.reload(); await ready();
  const editor = panel.locator("#notes .cm-content");
  const sourceText = () => editor.evaluate(element => {
    const copy = element.cloneNode(true);
    copy.querySelectorAll(".cm-placeholder").forEach(node => node.remove());
    return [...copy.querySelectorAll(".cm-line")].map(line => line.textContent).join("\n");
  });
  const expectEmpty = async () => {
    await panel.waitForSelector("#notes .cm-placeholder");
    assert.equal(await sourceText(), "");
  };
  const draft = () => panel.evaluate(async () => (await chrome.storage.local.get("noteDraft")).noteDraft);
  const seed = async (id, title) => panel.evaluate(async ({ id, title }) => {
    await NoteLibrary.putEntry({ id, title, notes: title, meetingDate: "2026-12-11T12:00", pageHistory: [], createdAt: 1, updatedAt: 1 });
  }, { id, title });
  const write = async (title, body) => {
    await panel.locator("#meetingName").fill(title);
    await editor.fill(body);
    await waitForAsync(panel, async body => {
      const { noteDraft } = await chrome.storage.local.get("noteDraft");
      return noteDraft?.notes === body && (await NoteLibrary.getEntry(noteDraft.libraryEntryId))?.notes === body;
    }, body);
    return (await draft()).libraryEntryId;
  };
  const library = async () => {
    if (!await panel.locator("#libraryView").isVisible()) await panel.click("#libraryToggleBtn");
    await panel.waitForSelector(".library-row");
  };
  const remove = async (id, accept = true) => {
    panel.once("dialog", dialog => accept ? dialog.accept() : dialog.dismiss());
    await panel.locator(`.library-row[data-id="${id}"] .library-row__delete`).click({ force: true });
  };
  const settled = () => panel.waitForFunction(() => !document.querySelector("main.panel").inert);

  // Cancel and unrelated deletion must preserve the open note and draft.
  const active = await write("Active", "Keep this active note");
  await seed("unrelated", "Remove another note");
  await library(); await remove(active, false);
  assert.equal((await draft()).libraryEntryId, active);
  await remove("unrelated");
  await waitForAsync(panel, async () => !await NoteLibrary.getEntry("unrelated"));
  await settled();
  assert.equal((await draft()).notes, "Keep this active note");
  await panel.click("#libraryToggleBtn");

  // Hold a real pending autosave, then delete while it is in flight.
  await panel.evaluate(() => {
    const put = NoteLibrary.putEntry;
    window.releaseSave = null;
    NoteLibrary.putEntry = async entry => {
      NoteLibrary.putEntry = put;
      await new Promise(resolve => { window.releaseSave = resolve; });
      return put(entry);
    };
  });
  await editor.fill("Pending edit before deletion");
  await panel.waitForFunction(() => Boolean(window.releaseSave));
  await library(); await remove(active);
  await panel.waitForFunction(() => document.querySelector("main.panel").inert);
  await panel.evaluate(() => window.releaseSave());
  await waitForAsync(panel, async id => !await NoteLibrary.getEntry(id), active);
  await settled();
  assert.equal(await draft(), undefined);
  await panel.click("#clearBtn");
  await expectEmpty();
  await write("Replacement", "A new note after deletion");
  await panel.reload(); await ready();
  assert.equal(await editor.innerText(), "A new note after deletion");
  assert.equal(await panel.evaluate(id => NoteLibrary.getEntry(id), active), null);

  // Bulk deletion including the active note clears the same state, not the survivor.
  const bulkActive = (await draft()).libraryEntryId;
  await seed("bulk-other", "Delete in bulk");
  await seed("survivor", "Keep this saved note");
  await library();
  await panel.click("#libraryMultiSelectBtn");
  for (const id of [bulkActive, "bulk-other"]) await panel.locator(`.library-row[data-id="${id}"] input[type=checkbox]`).check();
  panel.once("dialog", dialog => dialog.accept());
  await panel.click("#libraryBulkDeleteBtn");
  await waitForAsync(panel, async id => !await NoteLibrary.getEntry(id) && !await NoteLibrary.getEntry("bulk-other"), bulkActive);
  await settled();
  assert.equal(await draft(), undefined);
  assert.equal((await panel.evaluate(() => NoteLibrary.getEntry("survivor"))).notes, "Keep this saved note");
  await panel.reload(); await ready();
  await expectEmpty();
  await panel.click("#clearBtn");
  const failureId = await write("Failure", "Keep this on deletion failure");
  await library();
  await panel.evaluate(() => {
    window.originalDelete = NoteLibrary.deleteEntry;
    NoteLibrary.deleteEntry = async () => { throw new Error("Simulated deletion failure"); };
  });
  await remove(failureId);
  await panel.waitForFunction(() => document.getElementById("statusMessage").textContent.includes("Couldn't remove"));
  await settled();
  assert.equal((await draft()).notes, "Keep this on deletion failure");
  assert.equal((await panel.evaluate(id => NoteLibrary.getEntry(id), failureId)).notes, "Keep this on deletion failure");
  await panel.evaluate(() => { NoteLibrary.deleteEntry = window.originalDelete; });
  await panel.click("#clearBtn");
  await expectEmpty();

  // Only OS pickers/Downloads are substituted. Directory reads, writes and
  // byte comparisons below use real browser-private FileSystem handles.
  await panel.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    window.exportDirectory = await root.getDirectoryHandle("collision-regressions", { create: true });
    window.showDirectoryPicker = async () => exportDirectory;
    window.snapshotExports = async () => {
      const files = {};
      const walk = async (directory, prefix = "") => {
        for await (const [name, handle] of directory.entries()) {
          if (handle.kind === "directory") await walk(handle, `${prefix}${name}/`);
          else files[prefix + name] = await (await handle.getFile()).text();
        }
      };
      await walk(exportDirectory);
      return files;
    };
  });
  const saveAs = async () => {
    const before = await panel.evaluate(() => snapshotExports());
    await panel.click("#saveAsBtn");
    await waitForAsync(panel, async count => Object.keys(await snapshotExports()).filter(name => name.endsWith(".md")).length > count,
      Object.keys(before).filter(name => name.endsWith(".md")).length);
    const after = await panel.evaluate(() => snapshotExports());
    for (const [name, bytes] of Object.entries(before)) assert.equal(after[name], bytes, `preserve ${name}`);
    return after;
  };
  await write("Text export", "First text revision");
  await saveAs();
  await write("Text export", "Second text revision");
  await saveAs();
  await write("Image export", "First image ![one](data:image/png;base64,YQ==)");
  await saveAs();
  await write("Image export", "Second image ![two](data:image/png;base64,Yg==)");
  await saveAs();
  await library();
  const exportAll = async (downloads = false) => {
    const snapshot = () => panel.evaluate(downloads => downloads ? Object.fromEntries(downloadFiles) : snapshotExports(), downloads);
    const before = await snapshot();
    await panel.click("#libraryExportAllBtn");
    await panel.waitForFunction(() => /^Exported \d+ of \d+ notes/.test(document.getElementById("statusMessage").textContent));
    const after = await snapshot();
    for (const [name, bytes] of Object.entries(before)) assert.equal(after[name], bytes, `bulk export preserves ${name}`);
    assert.ok(Object.keys(after).length > Object.keys(before).length);
    // Clear just the toast so the next check awaits a new completed export.
    await panel.evaluate(() => { document.getElementById("statusMessage").textContent = ""; });
  };
  await exportAll(); await exportAll();
  const files = await panel.evaluate(() => snapshotExports());
  for (const [name, text] of Object.entries(files).filter(([name]) => name.endsWith(".md"))) {
    for (const match of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      const target = name.slice(0, name.lastIndexOf("/") + 1) + decodeURIComponent(match[1]);
      assert.equal(files[target], text.includes("First image") ? "a" : "b", `image link resolves in ${name}`);
    }
  }

  // Exercise Save, per-row Save, Save As fallback and Export all fallback with
  // Downloads collision suffixes. The actual generated Blob bytes are retained.
  await panel.evaluate(() => {
    window.showDirectoryPicker = undefined;
    window.downloadFiles = new Map(); window.downloadItems = new Map(); window.downloadSequence = 0;
    chrome.downloads.download = (options, callback) => {
      if (options.conflictAction !== "uniquify") throw new Error("An export requested overwrite");
      fetch(options.url).then(response => response.text()).then(text => {
        let filename = options.filename, suffix = 0;
        while (downloadFiles.has(filename)) filename = options.filename.replace(/(\.[^.]*)$/, ` (${++suffix})$1`);
        downloadFiles.set(filename, text);
        const id = ++downloadSequence;
        downloadItems.set(id, { filename: `/Downloads/${filename}`, state: "complete" });
        callback(id);
      });
    };
    chrome.downloads.search = ({ id }, callback) => callback([downloadItems.get(id)]);
  });
  await panel.click("#libraryToggleBtn");
  const downloadSave = async selector => {
    const before = await panel.evaluate(() => Object.fromEntries(downloadFiles));
    const action = panel.locator(selector);
    // Row actions are revealed on hover; force-click skips that UI precondition.
    if (selector.includes(".library-row__save")) await action.locator("..").hover();
    await action.click();
    await waitForAsync(panel, async count => [...downloadFiles.keys()].filter(name => name.endsWith(".md")).length > count,
      Object.keys(before).filter(name => name.endsWith(".md")).length);
    const after = await panel.evaluate(() => Object.fromEntries(downloadFiles));
    for (const [name, bytes] of Object.entries(before)) assert.equal(after[name], bytes);
  };
  await downloadSave("#saveBtn");
  await write("Image export", "Third image ![three](data:image/png;base64,Yw==)");
  await downloadSave("#saveBtn");
  await downloadSave("#saveAsBtn");
  await library();
  const imageId = (await draft()).libraryEntryId;
  await downloadSave(`.library-row[data-id="${imageId}"] .library-row__save`);
  await exportAll(true); await exportAll(true);
  const downloaded = await panel.evaluate(() => Object.fromEntries(downloadFiles));
  for (const [name, text] of Object.entries(downloaded).filter(([name]) => name.endsWith(".md"))) {
    for (const match of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      const target = name.slice(0, name.lastIndexOf("/") + 1) + decodeURIComponent(match[1]);
      assert.equal(downloaded[target], text.includes("Second image") ? "b" : "c", `Downloads image link resolves in ${name}`);
    }
  }
  console.log("Note deletion/export regressions passed: cancel, unrelated/active/bulk deletion, pending autosave, failure rollback, reload/New note; Save As, Save, row and bulk export collisions with preserved files and resolved image bytes.");
}
