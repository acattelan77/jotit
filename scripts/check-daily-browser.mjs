import { clickControl } from "./editor-browser-controls.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-daily-"));
const errors = [], requests = [];
async function launch() {
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
    ignoreDefaultArgs: ["--disable-extensions"],
    args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
    viewport: { width: 1440, height: 1000 },
  });
  context.on("page", page => {
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
  });
  context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  return context;
}
let context = await launch(), page;
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  page = await context.newPage(); await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content");
  const content = () => page.locator("#editor .cm-content");
  const waitMessage = text => page.waitForFunction(text => document.querySelector("#message").textContent.includes(text), text);
  const waitRecovery = () => page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  const waitPalette = () => page.waitForSelector("#navigationDialog[open]");
  const choose = async query => {
    await page.fill("#navigationQuery", query); await page.locator("#navigationQuery").press("Enter");
  };
  const writeConfig = text => page.evaluate(async text => {
    const directory = await (await (await navigator.storage.getDirectory()).getDirectoryHandle("project-one")).getDirectoryHandle("src");
    const stream = await (await directory.getFileHandle("app-config.json", { create: true })).createWritable();
    await stream.write(text); await stream.close();
  }, text);
  await content().press("ControlOrMeta+p"); await waitPalette();
  await page.locator("#navigationQuery").press("Escape");
  assert.equal(await page.locator("#navigationDialog").isVisible(), false);
  const initialTabs = await page.getByRole("tab").count();
  await content().press("ControlOrMeta+Shift+P"); await waitPalette();
  assert.equal(await page.textContent("#navigationTitle"), "Commands"); await choose("New file");
  await page.waitForSelector("#newDocumentDialog[open]");
  assert.equal(await page.inputValue("#newDocumentType"), "markdown");
  await page.locator('#newDocumentForm button[type="submit"]').click();
  await page.waitForFunction(count => document.querySelectorAll("[role=tab]").length === count + 1, initialTabs);
  await page.evaluate(async () => {
    const base = await navigator.storage.getDirectory();
    window.one = await base.getDirectoryHandle("project-one", { create: true });
    window.two = await base.getDirectoryHandle("project-two", { create: true });
    const src = await one.getDirectoryHandle("src", { create: true });
    for (const [name, text] of [["app-config.json", '{"version":1}'], ["index.js", "one\ntwo\nthree"]]) {
      const handle = await src.getFileHandle(name, { create: true }), writer = await handle.createWritable();
      await writer.write(text); await writer.close();
    }
    window.showDirectoryPicker = () => { window.pickerHadActivation = navigator.userActivation.isActive; return Promise.resolve(one); };
  });
  await clickControl(page, "#commandPalette"); await waitPalette();
  // ADR-0035: grouped by menu with registry shortcuts when the query is empty; groups become detail text while filtering.
  const headings = await page.locator("#navigationResults .navigation-group").allTextContents();
  assert.deepEqual(headings.slice(0, 3), ["File", "Edit", "View"]);
  assert.ok(headings.includes("Tools") && headings.includes("Help"));
  assert.match(await page.locator("#navigationResults [role=option]").filter({ hasText: "Find and replace" }).locator("kbd").textContent(), /F$/);
  await page.fill("#navigationQuery", "split");
  assert.equal(await page.locator("#navigationResults .navigation-group").count(), 0);
  assert.equal(await page.locator("#navigationResults [role=option]").first().locator("small").textContent(), "View");
  await page.fill("#navigationQuery", "");
  await choose("Open folder");
  await page.waitForFunction(() => document.querySelector("#folderName").textContent === "project-one");
  assert.equal(await page.evaluate(() => pickerHadActivation), true);
  // Open one palette from another; a queued close event must not cancel the new one.
  await clickControl(page, "#commandPalette"); await waitPalette(); await choose("Quick Open"); await waitPalette();
  await page.waitForFunction(() => document.querySelector("#navigationResults").textContent.includes("src/app-config.json"));
  await choose("apcfg");
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "app-config.json" && !document.querySelector("#openFile").disabled);
  assert.equal(await content().innerText(), '{"version":1}');
  const count = await page.getByRole("tab").count();
  await clickControl(page, "#quickOpen"); await waitPalette(); await choose("app-config.json");
  await page.waitForFunction(() => !document.querySelector("#openFile").disabled);
  assert.equal(await page.getByRole("tab").count(), count);
  // Hold a filename worker before replying, then close Quick Open and verify cancellation.
  await clickControl(page, "#refreshFolder");
  await page.evaluate(() => {
    window.NativeWorker = Worker; window.stoppedIndexes = 0;
    window.Worker = class extends window.NativeWorker {
      postMessage(value) { if (value.action === "index") window.indexStarted = true; else super.postMessage(value); }
      terminate() { window.stoppedIndexes++; super.terminate(); }
    };
  });
  await clickControl(page, "#quickOpen"); await waitPalette(); await page.waitForFunction(() => window.indexStarted);
  await page.locator("#navigationQuery").press("Escape");
  // Native dialog close events run asynchronously after Escape.
  await page.waitForFunction(() => window.stoppedIndexes === 1);
  assert.equal(await page.evaluate(() => stoppedIndexes), 1);
  await page.evaluate(() => { window.Worker = window.NativeWorker; });
  await clickControl(page, "#quickOpen"); await waitPalette();
  await page.waitForFunction(() => document.querySelector("#navigationResults").textContent.includes("src/index.js")); await choose("index.js");
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "index.js");
  await content().press("ControlOrMeta+Home"); await content().press("ControlOrMeta+F2");
  assert.equal(await page.getAttribute("#toggleBookmark", "aria-pressed"), "true");
  assert.equal(await page.locator('.document-tab:has([aria-selected=true])').evaluate(el => el.classList.contains("is-dirty")), false);
  await content().press("ArrowDown"); await clickControl(page, "#toggleBookmark");
  await content().press("F2"); assert.match(await page.textContent("#position"), /Ln 1/);
  await content().press("Shift+F2"); assert.match(await page.textContent("#position"), /Ln 2/);
  await content().press("ControlOrMeta+Home"); await content().press("Enter");
  await clickControl(page, "#showBookmarks"); await waitPalette();
  assert.match(await page.textContent("#navigationResults"), /src\/index.js:2/);
  assert.match(await page.textContent("#navigationResults"), /src\/index.js:3/);
  await page.locator("#navigationQuery").press("Escape"); await waitRecovery(); await page.reload();
  await page.waitForSelector("#editor .cm-content");
  await clickControl(page, "#showBookmarks"); await waitPalette(); await choose("index.js:3");
  assert.match(await page.textContent("#position"), /Ln 3/);
  assert.equal(await page.locator(".cm-bookmark-gutter .bookmark-marker:visible").count(), 2);
  await page.evaluate(async () => {
    const two = await (await navigator.storage.getDirectory()).getDirectoryHandle("project-two");
    window.showDirectoryPicker = async () => two;
  });
  await clickControl(page, "#openFolder"); await page.waitForFunction(() => document.querySelector("#folderName").textContent === "project-two");
  await clickControl(page, "#recentFolders"); await waitPalette(); await page.waitForFunction(() => document.querySelector("#navigationResults").textContent.includes("project-one"));
  await choose("project-one"); await page.waitForFunction(() => document.querySelector("#folderName").textContent === "project-one");
  await clickControl(page, "#closeFolder");
  await clickControl(page, "#recentFolders"); await waitPalette(); await page.waitForFunction(() => document.querySelector("#navigationResults").textContent.includes("project-one"));
  await choose("project-one"); await page.waitForSelector("#folderSidebar:not([hidden])");
  // Clean external changes are offered, never reloaded silently.
  await page.getByRole("tab", { name: "app-config.json", exact: true }).click();
  await writeConfig("disk clean version"); await clickControl(page, "#checkDiskChanges");
  await page.waitForSelector("#diskBanner:not([hidden])");
  assert.equal(await content().innerText(), '{"version":1}');
  await clickControl(page, "#compareDisk"); await page.waitForSelector("#mergeView .cm-mergeView");
  assert.equal(await page.locator("#mergeView [contenteditable=true]").count(), 0);
  assert.match(await page.textContent("#mergeView"), /disk clean version/);
  await clickControl(page, "#closeComparison");
  const beforeReload = await page.getByRole("tab").count();
  await clickControl(page, "#reloadDisk"); await waitMessage("Reloaded app-config.json"); await waitRecovery();
  assert.equal(await page.getByRole("tab").count(), beforeReload);
  assert.equal(await content().innerText(), "disk clean version");
  // Dirty reload must preserve edits in a durable independent document first.
  await content().press("ControlOrMeta+a"); await page.keyboard.insertText("local unsaved");
  await writeConfig("disk next version"); await clickControl(page, "#checkDiskChanges");
  await page.waitForFunction(() => document.querySelector("#reloadDisk").textContent === "Keep edits & reload");
  await clickControl(page, "#reloadDisk"); await waitMessage("Previous edits are kept"); await waitRecovery();
  assert.equal(await content().innerText(), "disk next version");
  const copy = await page.evaluate(async () => {
    const { createEditorStore } = await import("./editor/storage.mjs");
    return (await createEditorStore().load()).documents.find(doc => doc.name.includes("local edits"));
  });
  assert.equal(copy.text, "local unsaved"); assert.equal(copy.handle, null);
  await content().press("ControlOrMeta+a"); await page.keyboard.insertText("local reload blocked");
  await writeConfig("disk third version"); await clickControl(page, "#checkDiskChanges");
  await page.waitForSelector("#diskBanner:not([hidden])");
  await page.evaluate(() => {
    window.originalTransaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (...args) {
      if (this.name === "jotit-editor" && args[1] === "readwrite") throw new DOMException("Quota exceeded", "QuotaExceededError");
      return window.originalTransaction.apply(this, args);
    };
  });
  await clickControl(page, "#reloadDisk"); await waitMessage("Reload canceled");
  assert.equal(await content().innerText(), "local reload blocked");
  await page.evaluate(() => { IDBDatabase.prototype.transaction = window.originalTransaction; });
  await content().press("End"); await page.keyboard.type(" kept"); await waitRecovery();
  await clickControl(page, "#keepLocalEdits"); await page.waitForSelector("#diskBanner[hidden]", { state: "attached" });
  await clickControl(page, "#saveFile"); await waitMessage("changed on disk");
  await clickControl(page, "#checkDiskChanges"); await page.waitForSelector("#diskBanner:not([hidden])");
  await page.evaluate(() => {
    window.originalQuery = FileSystemFileHandle.prototype.queryPermission;
    window.originalRequest = FileSystemFileHandle.prototype.requestPermission;
    window.filePrompts = 0;
    FileSystemFileHandle.prototype.queryPermission = async () => "prompt";
    FileSystemFileHandle.prototype.requestPermission = async () => { window.filePrompts++; return "denied"; };
  });
  await clickControl(page, "#checkDiskChanges"); await page.waitForSelector("#allowFileAccess:not([hidden])");
  assert.equal(await page.evaluate(() => filePrompts), 0);
  await clickControl(page, "#allowFileAccess"); await waitMessage("File access was denied");
  assert.equal(await page.evaluate(() => filePrompts), 1);
  await page.evaluate(() => { FileSystemFileHandle.prototype.queryPermission = window.originalQuery; FileSystemFileHandle.prototype.requestPermission = window.originalRequest; });
  await writeConfig("\0binary"); await clickControl(page, "#checkDiskChanges");
  await page.waitForFunction(() => document.querySelector("#diskNotice").textContent.includes("Binary"));
  assert.equal(await content().innerText(), "local reload blocked kept");
  await page.evaluate(async () => { const directory = await (await (await navigator.storage.getDirectory()).getDirectoryHandle("project-one")).getDirectoryHandle("src"); await directory.removeEntry("app-config.json"); });
  await clickControl(page, "#checkDiskChanges"); await page.waitForFunction(() => document.querySelector("#diskNotice").textContent.includes("missing"));
  assert.equal(await content().innerText(), "local reload blocked kept");
  await waitRecovery();
  // A real browser shutdown/relaunch, beyond a document reload, retains data.
  await context.close(); context = await launch();
  page = context.pages().find(candidate => candidate.url().startsWith(`${origin}/editor.html`)) || await context.newPage();
  await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content");
  assert.equal(await content().innerText(), "local reload blocked kept");
  await clickControl(page, "#recentFolders"); await waitPalette(); await page.waitForFunction(() => document.querySelector("#navigationResults").textContent.includes("project-two"));
  await page.locator("#navigationQuery").press("Escape");
  await clickControl(page, "#showBookmarks"); await waitPalette(); await choose("index.js:3");
  assert.match(await page.textContent("#position"), /Ln 3/);
  await clickControl(page, "#commandPalette"); await waitPalette(); await page.fill("#navigationQuery", "bookmark");
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/daily-workflows-light.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" }); await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/daily-workflows-dark.png"), fullPage: true });
  await page.setViewportSize({ width: 480, height: 900 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.locator("#navigationQuery").press("Escape"); await waitRecovery();
  assert.deepEqual(errors, [], "No console, page or CSP errors"); assert.deepEqual(requests, [], "No HTTP requests");
  console.log("Daily workflows passed: keyboard palettes, picker activation, filename index/cancel, bookmarks and recents, external compare/reload, dirty-copy/quota protection, permissions/missing/binary files, and full browser restart.");
} catch (error) {
  console.error("Browser errors:", errors);
  if (page && !page.isClosed()) { await mkdir(path.join(root, "artifacts"), { recursive: true }); await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/daily-failure.png"), fullPage: true }).catch(() => {}); }
  throw error;
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
