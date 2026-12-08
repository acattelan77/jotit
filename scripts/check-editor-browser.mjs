import { clickControl, selectControl } from "./editor-browser-controls.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-browser-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(),
  headless: true,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 1280, height: 900 },
});
const errors = [], requests = [];
context.on("page", page => {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
});
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
const expectText = async (locator, text) => {
  await locator.page().waitForFunction(({ selector, text }) => document.querySelector(selector)?.textContent.includes(text), { selector: await locator.evaluate(el => `#${el.id}`), text });
};
try {
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  const page = await context.newPage();
  await page.goto(`${origin}/editor.html`);
  await page.waitForSelector(".cm-content");
  const content = page.locator(".cm-content");
  assert.equal(await page.locator("#workspaceFormatting").isVisible(), false);
  assert.match(await content.evaluate(element => getComputedStyle(element).fontFamily), /^"?Roboto\b/);
  await content.fill("const answer = 42;\n");
  await selectControl(page, "#language", "javascript");
  assert.match(await content.evaluate(element => getComputedStyle(element).fontFamily), /monospace/);
  await page.waitForFunction(() => document.querySelector(".cm-line span"));
  await clickControl(page, "#wrap");
  await selectControl(page, "#indent", "4");
  await clickControl(page, "#newDocument");
  await content.fill("# Notes\n\n```js\nconst fenced = 1;\n```\n\n```bash\nexport PATH\n```\n\n```haskell\nlet plain = 2\n```\n");
  await selectControl(page, "#language", "markdown");
  assert.match(await content.evaluate(element => getComputedStyle(element).fontFamily), /^"?Roboto\b/);
  // Fenced js/bash are tokenised (keywords get coloured spans); unknown tags stay plain text.
  for (const keyword of ["const", "export"]) await page.waitForFunction(word => [...document.querySelectorAll(".cm-line span")]
    .some(span => span.textContent === word && getComputedStyle(span).color !== getComputedStyle(span.closest(".cm-line")).color), keyword);
  assert.equal(await page.locator(".cm-line span", { hasText: /^let$/ }).count(), 0);
  // Overwriting coloured text makes Chrome try an inline style, which the CSP check would flag.
  await selectControl(page, "#language", "text");
  await content.fill("second document");
  await page.getByRole("tab").first().click();
  assert.match(await content.innerText(), /const answer/);
  await content.press("ControlOrMeta+End");
  await page.keyboard.type("// comment");
  await content.press("ControlOrMeta+z");
  assert.doesNotMatch(await content.innerText(), /comment/);
  await clickControl(page, "#find");
  await page.waitForSelector(".cm-search");
  await page.locator(".cm-search input[name=search]").fill("ans[a-z]+");
  await page.locator(".cm-search input[name=re]").check();
  await page.locator(".cm-search input[name=replace]").fill("result");
  await page.getByRole("button", { name: "replace all", exact: true }).click();
  assert.match(await content.innerText(), /const result/);
  await content.press("Escape");
  await page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  await page.reload();
  await page.waitForSelector(".cm-content");
  assert.match(await content.innerText(), /const result/);
  assert.equal(await page.getByRole("tab").count(), 2);
  assert.equal(await page.inputValue("#language"), "javascript");
  assert.equal(await page.inputValue("#indent"), "4");
  assert.equal(await page.getAttribute("#wrap", "aria-pressed"), "true");
  const duplicate = await context.newPage();
  await duplicate.goto(`${origin}/editor.html`);
  await expectText(duplicate.locator("#message"), "already open");
  assert.equal(await duplicate.locator(".cm-content").count(), 0);
  await duplicate.close();
  await page.bringToFront();

  // Use real browser FileSystemFileHandles in the origin's private filesystem.
  // Only the OS picker is substituted; getFile/createWritable/IndexedDB are real.
  await page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    window.testFile = await directory.getFileHandle("fidelity.txt", { create: true });
    const writer = await window.testFile.createWritable();
    await writer.write(new TextEncoder().encode("\uFEFFalpha\r\nbeta\r\n"));
    await writer.close();
    window.showOpenFilePicker = async () => [window.testFile];
  });
  await clickControl(page, "#openFile");
  await expectText(page.locator("#fileStatus"), "Saved to file");
  assert.match(await page.textContent("#encoding"), /BOM · CRLF/);
  await content.press("ControlOrMeta+End");
  await page.keyboard.type("gamma");
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Saved fidelity.txt");
  assert.deepEqual(await page.evaluate(async () => Array.from(new Uint8Array(await (await testFile.getFile()).arrayBuffer()))), Array.from(new TextEncoder().encode("\uFEFFalpha\r\nbeta\r\ngamma")));
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" mine");
  await page.evaluate(async () => {
    const writer = await testFile.createWritable(); await writer.write("externally changed"); await writer.close();
  });
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "changed on disk");
  assert.equal(await page.evaluate(async () => (await testFile.getFile()).text()), "externally changed");
  assert.match(await content.innerText(), /mine/);
  await page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    window.copyFile = await directory.getFileHandle("copy.txt", { create: true });
    window.showSaveFilePicker = async () => window.copyFile;
  });
  await clickControl(page, "#saveAs");
  await expectText(page.locator("#message"), "Saved copy.txt");
  await page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  await page.reload();
  await page.waitForSelector(".cm-content");
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" restored");
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Saved copy.txt");
  // Restored handles write through the real filesystem API. Denial/failure is
  // injected at the browser API boundary to exercise the actual UI error path.
  await page.evaluate(() => {
    window.originalQuery = FileSystemFileHandle.prototype.queryPermission;
    window.originalRequest = FileSystemFileHandle.prototype.requestPermission;
    FileSystemFileHandle.prototype.queryPermission = async () => "prompt";
    FileSystemFileHandle.prototype.requestPermission = async () => "denied";
  });
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" unsaved");
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "denied");
  assert.match(await page.textContent("#fileStatus"), /Unsaved/);
  assert.deepEqual(await page.evaluate(async () => {
    const handle = await (await navigator.storage.getDirectory()).getFileHandle("copy.txt");
    return Array.from(new Uint8Array(await (await handle.getFile()).arrayBuffer()));
  }), Array.from(new TextEncoder().encode("\uFEFFalpha\r\nbeta\r\ngamma mine restored")));
  await page.evaluate(() => {
    FileSystemFileHandle.prototype.queryPermission = window.originalQuery;
    FileSystemFileHandle.prototype.requestPermission = window.originalRequest;
    window.originalWrite = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable = async () => { throw new DOMException("Disk full", "QuotaExceededError"); };
  });
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Disk full");
  assert.match(await page.textContent("#fileStatus"), /Unsaved/);
  await page.evaluate(() => { FileSystemFileHandle.prototype.createWritable = window.originalWrite; });
  await clickControl(page, "#saveFile");
  await expectText(page.locator("#message"), "Saved copy.txt");
  await content.press("ControlOrMeta+a");
  await clickControl(page, "#createNote");
  await expectText(page.locator("#message"), "note library");
  assert.match(await page.evaluate(async () => (await NoteLibrary.listEntries())[0].notes), /gamma mine/);

  const panel = await context.newPage();
  await panel.goto(`${origin}/sidepanel.html`);
  const note = panel.getByRole("textbox", { name: "Notes" });
  await panel.setViewportSize({ width: 320, height: 720 });
  await note.fill("A note copied to the editor");
  assert.match(await note.evaluate(element => getComputedStyle(element).fontFamily), /^"?Roboto\b/);
  assert.equal(await panel.locator("#noteFormatting button").count(), 9);
  const formattingBar = await panel.locator("#noteFormatting").boundingBox();
  const metadata = await panel.locator("#metaSection").boundingBox();
  const editor = await panel.locator("#notes").boundingBox();
  assert.ok(metadata.y + metadata.height <= formattingBar.y, "Formatting follows the note title and date");
  assert.equal(formattingBar.y + formattingBar.height, editor.y, "Formatting sits directly above the writing area");
  assert.equal(await panel.evaluate(() => document.documentElement.scrollWidth), 320);
  const titleSize = await panel.locator("#meetingName").evaluate(element => getComputedStyle(element).fontSize);
  await panel.getByRole("button", { name: "Zoom in text", exact: true }).click();
  assert.ok(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize) > 14));
  assert.equal(await panel.locator("#meetingName").evaluate(element => getComputedStyle(element).fontSize), titleSize);
  await page.waitForFunction(() => document.documentElement.dataset.editorZoom === "110");
  await page.getByRole("button", { name: "Zoom out text", exact: true }).click();
  await panel.waitForFunction(() => document.documentElement.dataset.editorZoom === "100");
  await panel.getByRole("button", { name: "Zoom out text", exact: true }).click();
  assert.ok(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize) < 14));
  await note.press("ControlOrMeta+a");
  await panel.getByRole("button", { name: "Bold", exact: true }).click();
  assert.match(await note.innerText(), /\*\*A note copied to the editor\*\*/);
  await panel.waitForFunction(async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes.startsWith("**A note copied"));
  await panel.reload();
  await panel.waitForFunction(() => document.querySelector("#notes .cm-content")?.textContent.includes("**A note copied"));
  await panel.waitForFunction(() => document.documentElement.dataset.editorZoom === "90");
  await panel.getByRole("button", { name: "Reset text zoom to 100% (currently 90%)" }).click();
  assert.equal(await note.evaluate(element => getComputedStyle(element).fontSize), "14px");
  await panel.evaluate(() => {
    chrome.downloads.download = (options, callback) => {
      fetch(options.url).then(response => response.text()).then(text => {
        window.noteExport = { filename: options.filename, saveAs: options.saveAs, text };
        callback(1);
      });
    };
  });
  const noteMenu = panel.getByLabel("Note menu", { exact: true });
  await noteMenu.press("ArrowDown");
  assert.equal(await panel.locator("#clearBtn").evaluate(element => element === document.activeElement), true);
  const menuBounds = await panel.locator("#moreMenu .menu-panel").boundingBox();
  assert.ok(menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= 320);
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await panel.screenshot({ animations: "disabled", path: path.join(root, "artifacts/sidebar-menu.png") });
  await panel.click("#saveBtn");
  await panel.waitForFunction(() => window.noteExport);
  const exported = await panel.evaluate(() => window.noteExport);
  assert.match(exported.filename, /\.md$/);
  assert.equal(exported.saveAs, false);
  assert.match(exported.text, /\*\*A note copied to the editor\*\*/);
  await noteMenu.click();
  await panel.click("#editNoteAsTextBtn");
  await panel.waitForFunction(() => !document.getElementById("moreMenu").open);
  await page.waitForFunction(() => Array.from(document.querySelectorAll(".cm-line")).some(line => line.textContent.includes("A note copied")));
  assert.equal(context.pages().filter(item => item.url() === `${origin}/editor.html`).length, 1);
  assert.equal(await page.locator("#workspaceFormatting").isVisible(), true);
  await note.evaluate(async element => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([blob], "clipboard.png", { type: blob.type }));
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  });
  await panel.waitForSelector("#notes .note-image img");
  await panel.waitForFunction(async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes.includes("![clipboard.png](data:image/png;base64,"));
  await note.press("ControlOrMeta+z");
  await panel.waitForSelector("#notes .note-image img", { state: "detached" });
  await page.setViewportSize({ width: 375, height: 800 });
  assert.equal(await page.evaluate(() => document.querySelector(".actions").scrollWidth <= document.querySelector(".actions").clientWidth), true);
  await page.setViewportSize({ width: 1280, height: 900 });
  await content.press("ControlOrMeta+End");
  await page.getByRole("button", { name: "Insert timestamp", exact: true }).click();
  assert.match(await content.innerText(), /\d{2}:\d{2} —/);
  await content.press("ControlOrMeta+z");
  assert.doesNotMatch(await content.innerText(), /\d{2}:\d{2} —/);
  await page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  await page.reload();
  await page.waitForSelector(".cm-content");
  assert.match(await content.innerText(), /A note copied/);
  await page.getByRole("button", { name: /Close .*\.md/ }).click();
  await page.waitForSelector("#closeDialog[open]");
  await page.getByRole("button", { name: "Keep open" }).click();
  assert.match(await content.innerText(), /A note copied/);
  await page.getByRole("button", { name: /Close .*\.md/ }).click();
  await page.getByRole("button", { name: "Discard and close" }).click();
  await page.waitForFunction(() => !document.querySelector("#closeDialog").open && !document.querySelector("#saveFile").disabled);
  await page.getByRole("tab").first().click();
  await page.emulateMedia({ colorScheme: "dark" });
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-dark.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-light.png"), fullPage: true });
  await page.setViewportSize({ width: 480, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await panel.setViewportSize({ width: 380, height: 850 });
  assert.equal(await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

  // Large-file layout stays virtualized; the recovery copy contains all lines.
  await page.evaluate(async () => {
    const directory = await navigator.storage.getDirectory();
    const largeFile = await directory.getFileHandle("large.txt", { create: true });
    const writer = await largeFile.createWritable();
    await writer.write("large file line\n".repeat(50_000)); await writer.close();
    window.showOpenFilePicker = async () => [largeFile];
  });
  await clickControl(page, "#openFile");
  await page.waitForFunction(() => document.querySelector("[role=tab][aria-selected=true]")?.textContent === "large.txt");
  assert.ok(await page.locator(".cm-line").count() < 500, "Large file renders a bounded viewport");
  await content.press("ControlOrMeta+End");
  await page.keyboard.type("end of file");
  await page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  const recoveredLargeFile = await page.evaluate(async () => {
    const { createEditorStore } = await import("./editor/storage.mjs");
    const session = await createEditorStore().load();
    return session.documents.find(doc => doc.name === "large.txt").text;
  });
  assert.equal(recoveredLargeFile, "large file line\n".repeat(50_000) + "end of file");
  await page.reload();
  await page.waitForSelector(".cm-content");
  await page.waitForFunction(() => document.querySelector(".cm-scroller").scrollTop > 100_000);
  await expectText(page.locator("#position"), "Ln 50001");
  // Selection replacement applies at both cursors, including non-Latin text.
  await clickControl(page, "#newDocument");
  await content.fill("one\ntwo");
  await content.press("ControlOrMeta+Home");
  await content.press("ControlOrMeta+Alt+ArrowDown");
  await page.keyboard.insertText("日本語 ");
  assert.equal(await content.innerText(), "日本語 one\n日本語 two");
  await page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  await page.evaluate(() => {
    window.originalTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (this.name === "jotit-editor" && args[1] === "readwrite") throw new DOMException("Quota exceeded", "QuotaExceededError");
      return window.originalTransaction.apply(this, args);
    };
  });
  await content.press("Escape");
  await content.press("ControlOrMeta+End");
  await page.keyboard.type(" kept");
  await expectText(page.locator("#recoveryStatus"), "failed");
  assert.match(await content.innerText(), /kept/);
  await page.evaluate(() => { IDBDatabase.prototype.transaction = window.originalTransaction; });
  await page.keyboard.type(" safely");
  await page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  assert.deepEqual(errors, [], "No page errors or CSP violations");
  assert.deepEqual(requests, [], "Editor and notes make no HTTP requests");
  console.log("Chromium extension checks passed: editing, syntax, undo, tabs, search/replace, recovery, single workspace, file fidelity/conflicts/Save as, note bridge, close dialog, responsive layout and offline/CSP.");
} catch (error) {
  console.error("Browser errors:", errors);
  throw error;
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
