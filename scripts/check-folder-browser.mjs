import { clickControl, selectControl } from "./editor-browser-controls.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-folders-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 1440, height: 1000 },
});
const errors = [], requests = [];
context.on("page", page => {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
});
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  const page = await context.newPage();
  await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content");
  const content = page.locator("#editor .cm-content");
  const visibleText = async () => (await content.locator(".cm-line").allTextContents()).join("\n");
  const waitMessage = text => page.waitForFunction(text => document.querySelector("#message").textContent.includes(text), text);
  const waitRecovery = () => page.waitForFunction(() => document.querySelector("#recoveryStatus").textContent === "Saved locally for recovery");
  const diskText = name => page.evaluate(async name => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("project");
    const directory = name.includes("/") ? await root.getDirectoryHandle(name.split("/")[0]) : root;
    return (await (await directory.getFileHandle(name.split("/").at(-1))).getFile()).text();
  }, name);
  const writeDisk = (name, text) => page.evaluate(async ({ name, text }) => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("project");
    const directory = name.includes("/") ? await root.getDirectoryHandle(name.split("/")[0]) : root;
    const stream = await (await directory.getFileHandle(name.split("/").at(-1), { create: true })).createWritable();
    await stream.write(new TextEncoder().encode(text)); await stream.close();
  }, { name, text });
  await page.evaluate(async () => {
    window.fixture = await (await navigator.storage.getDirectory()).getDirectoryHandle("project", { create: true });
    for (const [name, text] of [["alpha.txt", "cat\none\ncat"], ["data.json", '{"n":9007199254740993}']]) {
      const handle = await fixture.getFileHandle(name, { create: true }), writer = await handle.createWritable();
      await writer.write(text); await writer.close();
    }
    for (const name of ["src", ".git", "node_modules"]) {
      const directory = await fixture.getDirectoryHandle(name, { create: true });
      const handle = await directory.getFileHandle("beta.txt", { create: true }), writer = await handle.createWritable();
      await writer.write(new TextEncoder().encode("\uFEFFcat\r\ncat\r\n")); await writer.close();
    }
    window.showDirectoryPicker = async () => fixture;
  });
  await clickControl(page, "#openFolder");
  await page.waitForSelector("#fileTree button");
  assert.equal(await page.locator("#fileTree summary").count(), 1);
  await page.locator("#fileTree summary").click();
  await page.getByRole("button", { name: "beta.txt", exact: true }).waitFor();
  await page.getByRole("button", { name: "alpha.txt", exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "alpha.txt" && !document.querySelector("#openFile").disabled);
  assert.equal(await content.innerText(), "cat\none\ncat");
  await clickControl(page, "#showSearch");
  await page.fill("#folderQuery", "cat");
  await clickControl(page, "#searchFolder");
  await page.waitForFunction(() => !document.querySelector("#searchFolder").disabled && document.querySelector("#folderProgress").textContent.includes("4 matches"));
  assert.equal(await page.locator("#folderResults button").count(), 4);
  await page.locator("#folderResults button").filter({ hasText: "src/beta.txt:2:" }).click();
  await page.waitForFunction(() => document.querySelector("#position").textContent.includes("Ln 2") && !document.querySelector("#openFile").disabled);
  // Preview refuses to overwrite an open, unsaved buffer.
  await page.getByRole("tab", { name: "alpha.txt", exact: true }).click();
  await content.press("ControlOrMeta+End"); await page.keyboard.type(" unsaved");
  await page.fill("#folderReplacement", "dog"); await clickControl(page, "#previewReplacement");
  await page.waitForSelector("#replacementDialog[open]");
  await clickControl(page, "#applyReplacement"); await waitMessage("unsaved editor changes");
  assert.equal(await diskText("alpha.txt"), "cat\none\ncat");
  await content.press("ControlOrMeta+z"); await waitRecovery();
  await clickControl(page, "#previewReplacement"); await page.waitForSelector("#replacementDialog[open]");
  assert.equal(await page.locator(".replacement-file").count(), 2);
  await page.getByRole("button", { name: "View full diff", exact: true }).first().click();
  await page.waitForSelector("#replacementDiffDialog[open] .cm-mergeView");
  assert.equal(await page.locator("#replacementDiff [contenteditable=true]").count(), 0);
  await clickControl(page, "#closeReplacementDiff");
  await page.locator('.replacement-file input[data-path="src/beta.txt"]').uncheck();
  await clickControl(page, "#applyReplacement"); await waitMessage("Updated 1 files");
  assert.equal(await diskText("alpha.txt"), "dog\none\ndog");
  assert.equal(await diskText("src/beta.txt"), "cat\r\ncat\r\n");
  assert.equal(await content.innerText(), "dog\none\ndog");
  await clickControl(page, "#openRecovery"); await page.waitForSelector("#recoveryDialog[open]");
  await page.getByRole("button", { name: "Restore originals", exact: true }).click(); await waitMessage("Original file contents restored");
  assert.equal(await diskText("alpha.txt"), "cat\none\ncat");
  // Stale previews reject the whole operation before any write.
  await clickControl(page, "#previewReplacement"); await page.waitForSelector("#replacementDialog[open]");
  await writeDisk("src/beta.txt", "external");
  await clickControl(page, "#applyReplacement"); await waitMessage("changed since the preview");
  assert.equal(await diskText("alpha.txt"), "cat\none\ncat");
  await writeDisk("src/beta.txt", "\uFEFFcat\r\ncat\r\n");
  // Inject failure on the last preview target so an earlier write needs recovery.
  await clickControl(page, "#previewReplacement"); await page.waitForSelector("#replacementDialog[open]");
  const lastPath = await page.locator(".replacement-file input").last().getAttribute("data-path");
  await page.evaluate(name => {
    window.originalWrite = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable = function (...args) {
      if (this.name === name) throw new DOMException("Disk full", "QuotaExceededError");
      return window.originalWrite.apply(this, args);
    };
  }, lastPath.split("/").at(-1));
  await clickControl(page, "#applyReplacement"); await waitMessage("Disk full");
  await page.evaluate(() => { FileSystemFileHandle.prototype.createWritable = window.originalWrite; });
  await waitRecovery(); await page.reload(); await page.waitForSelector("#editor .cm-content");
  await clickControl(page, "#openRecovery"); await page.waitForSelector("#recoveryDialog[open]");
  await page.getByRole("button", { name: "Restore originals", exact: true }).click(); await waitMessage("Original file contents restored");
  assert.equal(await diskText("alpha.txt"), "cat\none\ncat");
  assert.equal(await diskText("src/beta.txt"), "cat\r\ncat\r\n");
  // Worker cancellation remains responsive even for a catastrophic regex.
  await clickControl(page, "#showSearch");
  await writeDisk("slow.txt", "a".repeat(100_000) + "!");
  await page.fill("#filenameFilter", "slow.txt"); await page.fill("#folderQuery", "(a+)+$"); await page.check("#folderRegex");
  await clickControl(page, "#searchFolder"); await clickControl(page, "#cancelFolderSearch");
  assert.equal(await page.locator("#searchFolder").isEnabled(), true);
  await page.fill("#folderQuery", "["); await clickControl(page, "#searchFolder"); await waitMessage("Invalid regular expression");
  await page.fill("#folderQuery", "cat"); await page.uncheck("#folderRegex"); await page.fill("#filenameFilter", "");
  // Split panes edit independent buffers and route Save to the focused pane.
  await clickControl(page, "#newDocument"); const leftName = (await page.locator('[role=tab][aria-selected=true]').textContent()).replace(/^● /, "");
  await content.fill("left\nalpha");
  await clickControl(page, "#newDocument"); const rightName = (await page.locator('[role=tab][aria-selected=true]').textContent()).replace(/^● /, "");
  await content.fill("right\nbeta");
  await page.getByRole("tab", { name: leftName, exact: true }).click();
  await clickControl(page, "#toggleSplit");
  await page.selectOption("#secondaryDocument", { label: rightName });
  const rightContent = page.locator("#secondaryEditor .cm-content");
  await rightContent.fill("right edited\nbeta");
  assert.equal(await content.innerText(), "left\nalpha");
  await page.evaluate(async () => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("project");
    window.showSaveFilePicker = async () => root.getFileHandle("right.txt", { create: true });
  });
  await clickControl(page, "#saveAs"); await waitMessage("Saved right.txt");
  assert.equal(await diskText("right.txt"), "right edited\nbeta");
  await waitRecovery(); await page.reload(); await page.waitForSelector("#secondaryEditor .cm-content");
  assert.equal(await content.innerText(), "left\nalpha");
  assert.equal(await rightContent.innerText(), "right edited\nbeta");
  await page.waitForSelector("#folderName"); assert.equal(await page.textContent("#folderName"), "project");
  await clickControl(page, "#compareDocuments");
  await page.selectOption("#compareLeft", { label: leftName }); await page.selectOption("#compareRight", { label: "right.txt" });
  await page.waitForSelector("#mergeView .cm-changedLine");
  assert.equal(await page.locator("#mergeView [contenteditable=true]").count(), 0);
  await clickControl(page, "#closeComparison");
  await content.fill("b\na\nb\n");
  await selectControl(page, "#textTool", "deduplicate"); await clickControl(page, "#applyTextTool");
  assert.equal(await visibleText(), "b\na\n");
  await content.press("ControlOrMeta+z"); assert.equal(await visibleText(), "b\na\nb\n");
  await content.fill('{"n":9007199254740993,"n":1e100,"a":[1,2]}');
  await selectControl(page, "#textTool", "json"); await clickControl(page, "#applyTextTool");
  assert.match(await content.innerText(), /9007199254740993/); assert.match(await content.innerText(), /1e100/);
  await content.press("ControlOrMeta+a"); await page.keyboard.insertText("{ invalid");
  const invalidBefore = await content.innerText();
  await clickControl(page, "#applyTextTool"); await waitMessage("Invalid JSON"); assert.equal(await content.innerText(), invalidBefore);
  await content.fill("left pane ready");
  await page.emulateMedia({ colorScheme: "dark" }); await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/folder-workspace-dark.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/folder-workspace-light.png"), fullPage: true });
  await page.setViewportSize({ width: 480, height: 900 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await waitRecovery();
  assert.deepEqual(errors, [], "No console, page or CSP errors"); assert.deepEqual(requests, [], "No HTTP requests");
  console.log("Folder flows passed: tree/filter/exclusions, worker search/cancel, preview/full diff, selected replacements, dirty/stale protection, partial failure/recovery, split/save/restore, comparison, undoable tools and offline/CSP.");
} catch (error) {
  console.error("Browser errors:", errors);
  throw error;
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
