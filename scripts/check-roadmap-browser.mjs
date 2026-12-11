import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { clickControl, selectControl, waitForAsync } from "./editor-browser-controls.mjs";
const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-roadmap-"));
const errors = [], requests = [];
async function launch() {
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
    ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
    viewport: { width: 1280, height: 900 },
  });
  context.on("page", page => { page.on("pageerror", error => errors.push(error.message)); page.on("console", event => { if (event.type() === "error") errors.push(event.text()); }); });
  context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  return context;
}
let context = await launch(), page = await context.newPage();
const replaceText = async (locator, text) => {
  await locator.press("ControlOrMeta+a");
  await locator.evaluate((element, value) => { const clipboardData = new DataTransfer(); clipboardData.setData("text/plain", value); element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })); }, text);
};
try {
  if (process.env.JOTIT_TEST_CPU_RATE) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.JOTIT_TEST_CPU_RATE) });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  await page.goto(`chrome-extension://${new URL(worker.url()).hostname}/editor.html`);
  await page.waitForSelector("#editor .cm-content");
  let content = page.locator("#editor .cm-content");
  await replaceText(content, '# Preview\n\n**bold** and ==highlight==\n\n| A | B |\n|---|---|\n| one | two |\n\n<script>window.previewExecuted=true</script>\n\n![remote](https://example.com/tracker.png)\n\n[safe](https://example.com)\n');
  await clickControl(page, "#togglePreview");
  await page.waitForSelector("#previewContent table");
  assert.equal(await page.locator("#previewContent h1").textContent(), "Preview");
  assert.equal(await page.locator("#previewContent strong").textContent(), "bold");
  assert.equal(await page.locator("#previewContent mark").textContent(), "highlight");
  assert.equal(await page.locator("#previewContent script, #previewContent img").count(), 0);
  assert.equal(await page.evaluate(() => window.previewExecuted), undefined);
  assert.match(await page.locator("#previewContent").textContent(), /<script>/);
  await content.press("ControlOrMeta+End"); await page.keyboard.insertText("\n## Live update\n");
  await page.waitForFunction(() => document.getElementById("previewContent").textContent.includes("Live update"));
  // Drag the actual separator, including its pointer capture outside the divider.
  const divider = page.locator("#previewDivider"), source = page.locator("#sourcePanes");
  const beforeDrag = await source.boundingBox(), grip = await divider.boundingBox();
  const sourceText = await content.innerText();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + 80); await page.mouse.down();
  await page.mouse.move(grip.x + 180, grip.y + 80, { steps: 8 }); await page.mouse.up();
  assert.ok((await source.boundingBox()).width > beforeDrag.width + 150);
  assert.equal(await content.innerText(), sourceText);
  assert.equal(await page.locator(".is-resizing").count(), 0);
  await divider.press("Home"); assert.equal(await divider.getAttribute("aria-valuenow"), "20");
  await divider.press("End"); assert.equal(await divider.getAttribute("aria-valuenow"), "80");
  await divider.press("Enter"); assert.equal(await divider.getAttribute("aria-valuenow"), "50");
  await divider.press("ArrowLeft"); assert.equal(await divider.getAttribute("aria-valuenow"), "48");
  await divider.press("Shift+ArrowRight"); assert.equal(await divider.getAttribute("aria-valuenow"), "58");
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await page.reload(); await page.waitForSelector("#previewContent h2");
  assert.equal(await page.getAttribute("#togglePreview", "aria-pressed"), "true");
  assert.equal(await page.getAttribute("#previewDivider", "aria-valuenow"), "58");
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/roadmap-preview.png") });
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.waitForFunction(wide => document.getElementById("previewDivider").hidden === !wide, width > 800);
    assert.equal(await page.locator("#previewDivider").isVisible(), width > 800);
  }
  await clickControl(page, "#togglePreview");
  assert.equal(await page.locator("#markdownPreview").isVisible(), false);
  const waitSaved = () => page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  const text = async () => (await content.locator(".cm-line").allTextContents()).join("\n");
  const waitEditorFocus = () => page.waitForFunction(() => document.activeElement?.matches("#editor .cm-content"));
  // Snippet placeholders, local CRUD, template isolation and reload.
  await replaceText(content, "");
  await clickControl(page, "#openSnippets"); await page.waitForSelector("#snippetDialog[open]"); await page.waitForSelector("#snippetDialog[open]");
  const initialViewport = page.viewportSize();
  for (const width of [1000, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    const spacing = await page.evaluate(() => {
      const list = document.getElementById("snippetList").getBoundingClientRect();
      const button = document.getElementById("snippetNew").getBoundingClientRect();
      return { gap: button.top - list.bottom, left: button.left - list.left, width: button.width - list.width };
    });
    assert.ok(Math.abs(spacing.gap - 12) < 1, "New item has a 12px gap below Saved items");
    assert.ok(Math.abs(spacing.left) < 1 && Math.abs(spacing.width) < 1, "List and creation button align");
    await page.screenshot({ animations: "disabled", path: path.join(root, `artifacts/snippet-spacing-${width}.png`) });
  }
  await page.setViewportSize(initialViewport);
  await clickControl(page, "#snippetNew");
  await page.fill("#snippetName", "Greeting");
  await page.fill("#snippetBody", "Hello ${1:name}, ${2:message}!${0}");
  await clickControl(page, "#snippetInsert");
  await page.waitForSelector("#snippetDialog[open]", { state: "hidden" });
  await waitEditorFocus();
  await page.keyboard.insertText("Alessandro"); await page.keyboard.press("Tab"); await page.keyboard.insertText("welcome"); await page.keyboard.press("Tab");
  assert.equal(await text(), "Hello Alessandro, welcome!");
  await waitSaved(); await page.reload(); await page.waitForSelector("#editor .cm-content");
  await clickControl(page, "#openSnippets"); await page.waitForSelector("#snippetDialog[open]");
  assert.equal(await page.locator("#snippetList [role=option]").filter({ hasText: "Greeting" }).count(), 1);
  await page.locator('#snippetList [role=option][data-value="meeting"]').click(); await clickControl(page, "#snippetInsert");
  await page.waitForFunction(() => document.querySelectorAll("[role=tab]").length === 2);
  await waitEditorFocus();
  await page.keyboard.insertText("Planning");
  assert.match(await text(), /^# Planning/);
  await page.getByRole("tab", { name: "Untitled 1.md", exact: true }).click();
  assert.equal(await text(), "Hello Alessandro, welcome!");
  // Every transform is one undo item; malformed input changes nothing.
  await replaceText(content, "hello world");
  await selectControl(page, "#textTool", "pascal"); await clickControl(page, "#applyTextTool");
  assert.equal(await text(), "HelloWorld");
  await content.press("ControlOrMeta+z"); assert.equal(await text(), "hello world");
  await replaceText(content, "name,amount\nAlessandro,001\n");
  await selectControl(page, "#textTool", "csv-markdown"); await clickControl(page, "#applyTextTool");
  assert.match(await text(), /\| Alessandro \| 001 \|/);
  await replaceText(content, "%not-an-escape");
  await selectControl(page, "#textTool", "url-decode"); await clickControl(page, "#applyTextTool");
  assert.equal(await text(), "%not-an-escape");
  assert.equal(await page.locator("#message.error").isVisible(), true);
  // A recorded edit survives reload and plays as one undoable change.
  await replaceText(content, "base"); await content.press("ControlOrMeta+End");
  await clickControl(page, "#recordMacro");
  await page.waitForSelector("#macroState:not([hidden])");
  await waitEditorFocus();
  await page.keyboard.type("!abc");
  await clickControl(page, "#recordMacro");
  await page.waitForSelector("#macroState", { state: "hidden" });
  await clickControl(page, "#openMacros"); await page.waitForSelector("#macroDialog[open]"); await page.waitForSelector("#macroDialog[open]");
  await page.fill("#macroName", "Append marker"); await clickControl(page, "#macroRename");
  await waitForAsync(page, async () => {
    const db = await new Promise(resolve => { const r = indexedDB.open("jotit-editor"); r.onsuccess = () => resolve(r.result); });
    const value = await new Promise(resolve => { const r = db.transaction("state").objectStore("state").get("macros"); r.onsuccess = () => resolve(r.result); }); db.close();
    return value?.items?.[0]?.name === "Append marker";
  });
  await clickControl(page, "#macroClose"); await waitSaved(); await page.reload(); await page.waitForSelector("#editor .cm-content");
  await replaceText(content, "other"); await content.press("ControlOrMeta+End");
  await clickControl(page, "#openMacros"); await page.waitForSelector("#macroDialog[open]"); await clickControl(page, "#macroPlay");
  await waitEditorFocus();
  assert.equal(await text(), "other!abc");
  await content.press("ControlOrMeta+z"); assert.equal(await text(), "other");
  // Save the current workspace, including two folders, and create an independent empty project.
  await replaceText(content, "Loose workspace preserved"); await waitSaved();
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]");
  page.once("dialog", dialog => dialog.accept("Research"));
  await clickControl(page, "#projectCapture");
  await page.waitForFunction(() => document.getElementById("activeProjectName")?.textContent === "Research" && !document.getElementById("projectButton").disabled);
  assert.equal(await text(), "Loose workspace preserved");
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    window.fixtureFolders = await Promise.all(["Sources", "Drafts"].map(name => root.getDirectoryHandle(name, { create: true })));
    for (const [i, folder] of fixtureFolders.entries()) { const writer = await (await folder.getFileHandle(`file-${i}.md`, { create: true })).createWritable(); await writer.write(`Folder ${i}`); await writer.close(); }
    window.showDirectoryPicker = async () => fixtureFolders.shift();
  });
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]");
  await clickControl(page, "#projectAddFolder");
  await page.waitForFunction(() => document.getElementById("projectFolders").options.length === 1 && !document.getElementById("projectAddFolder").disabled);
  await clickControl(page, "#projectAddFolder");
  await page.waitForFunction(() => document.getElementById("projectFolders").options.length === 2 && !document.getElementById("projectAddFolder").disabled);
  await clickControl(page, "#projectClose");
  await page.selectOption("#projectFolder", { label: "Sources" });
  await page.waitForFunction(() => document.getElementById("folderName").textContent === "Sources" && !document.getElementById("projectButton").disabled);
  await page.getByRole("button", { name: "file-0.md", exact: true }).click();
  await page.waitForFunction(() => !document.getElementById("projectButton").disabled && document.querySelector('[role=tab][aria-selected=true]')?.textContent === "file-0.md");
  await page.selectOption("#language", "markdown"); await clickControl(page, "#togglePreview");
  await clickControl(page, "#toggleSplit");
  await page.waitForSelector("#secondaryEditor .cm-content");
  await page.locator("#previewDivider").press("Home");
  for (const pane of ["#primaryPane", "#secondaryPane"]) assert.ok((await page.locator(pane).boundingBox()).width >= 139, "Both source panes retain useful minimum widths");
  await page.locator("#previewDivider").dblclick();
  assert.equal(await page.getAttribute("#previewDivider", "aria-valuenow"), "50");
  await page.locator("#previewDivider").press("Shift+ArrowRight");
  await page.locator("#previewDivider").press("ArrowLeft");
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-resizable-preview-split.png") });
  await clickControl(page, "#toggleSplit");
  await replaceText(content, "# Research edits"); await page.locator("#previewDivider").press("ArrowLeft"); await waitSaved();
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]");
  page.once("dialog", dialog => dialog.accept("Writing"));
  await clickControl(page, "#projectNew");
  await page.waitForFunction(() => document.getElementById("activeProjectName")?.textContent === "Writing" && !document.getElementById("projectButton").disabled);
  assert.equal(await text(), ""); assert.equal(await page.locator("#folderSidebar").isVisible(), false);
  await replaceText(content, "Writing only"); await waitSaved();
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]"); await page.locator("#projectList [role=option]").filter({ hasText: /^Research( · open)?$/ }).click(); await clickControl(page, "#projectOpen");
  await page.waitForFunction(() => document.getElementById("activeProjectName")?.textContent === "Research" && !document.getElementById("projectButton").disabled);
  assert.equal(await text(), "# Research edits");
  assert.equal(await page.textContent("#folderName"), "Sources");
  assert.equal(await page.locator("#markdownPreview").isVisible(), true);
  assert.equal(await page.getAttribute("#previewDivider", "aria-valuenow"), "56", "Each project restores its divider preference");
  // A failed switch transaction leaves the editor and target snapshots untouched.
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]"); await page.locator("#projectList [role=option]").filter({ hasText: /^Writing( · open)?$/ }).click();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    window.restoreProjectPut = () => { IDBObjectStore.prototype.put = original; };
    IDBObjectStore.prototype.put = function(value, key) { if (key === "session" && value.projectId !== document.getElementById("projectList").value) return original.call(this, value, key); if (key === "session") throw new DOMException("Project quota failure", "QuotaExceededError"); return original.call(this, value, key); };
  });
  await clickControl(page, "#projectOpen");
  await page.waitForFunction(() => document.getElementById("projectMessage").textContent.includes("Project quota failure"));
  assert.equal(await text(), "# Research edits"); assert.equal(await page.textContent("#activeProjectName"), "Research");
  await page.evaluate(() => window.restoreProjectPut());
  await clickControl(page, "#projectClose");
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]"); await page.locator('#projectList [role=option][data-value=""]').click(); await clickControl(page, "#projectOpen");
  await page.waitForFunction(() => document.getElementById("activeProjectName")?.textContent === "Projects" && !document.getElementById("projectButton").disabled);
  assert.equal(await text(), "Loose workspace preserved");
  // Shutdown/relaunch retains every local library and both named workspaces.
  const origin = `chrome-extension://${new URL(page.url()).hostname}`;
  await waitSaved(); await context.close(); context = await launch();
  page = context.pages().find(candidate => candidate.url().startsWith(`${origin}/editor.html`)) || await context.newPage();
  await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content"); content = page.locator("#editor .cm-content");
  assert.equal(await text(), "Loose workspace preserved");
  await clickControl(page, "#openMacros"); await page.waitForSelector("#macroDialog[open]"); assert.match(await page.locator("#macroList").textContent(), /Append marker/); await clickControl(page, "#macroClose");
  await clickControl(page, "#openSnippets"); await page.waitForSelector("#snippetDialog[open]"); assert.match(await page.locator("#snippetList").textContent(), /Greeting/);
  // ADR-0035: design-system list rows, one tab stop, arrow keys and Home/End move the selection and fire change.
  assert.equal(await page.locator("#snippetList").getAttribute("role"), "listbox");
  assert.equal(await page.locator("#snippetList select, #macroList select, #projectList select").count(), 0);
  await page.locator("#snippetList").focus();
  await page.keyboard.press("End");
  const lastSnippet = await page.locator("#snippetList [role=option]").last();
  assert.equal(await lastSnippet.getAttribute("aria-selected"), "true");
  assert.equal(await page.locator("#snippetList").getAttribute("aria-activedescendant"), await lastSnippet.getAttribute("id"));
  assert.match(await lastSnippet.textContent(), new RegExp(await page.inputValue("#snippetName")));
  await page.keyboard.press("Home");
  assert.equal(await page.locator("#snippetList [role=option]").first().getAttribute("aria-selected"), "true");
  await clickControl(page, "#snippetClose");
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]"); await page.locator("#projectList [role=option]").filter({ hasText: /^Writing( · open)?$/ }).click(); await clickControl(page, "#projectOpen");
  await page.waitForFunction(() => document.getElementById("activeProjectName")?.textContent === "Writing" && !document.getElementById("projectButton").disabled);
  assert.equal(await text(), "Writing only");
  // Reopening a project does not request revoked native folder permissions.
  await page.addInitScript(() => { window.projectPrompts = 0; FileSystemDirectoryHandle.prototype.queryPermission = async () => "prompt"; FileSystemDirectoryHandle.prototype.requestPermission = async () => { window.projectPrompts++; return "denied"; }; });
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]"); await page.locator("#projectList [role=option]").filter({ hasText: /^Research( · open)?$/ }).click(); await clickControl(page, "#projectOpen");
  await page.waitForSelector("#reconnectFolder:not([hidden])");
  assert.equal(await text(), "# Research edits"); assert.equal(await page.evaluate(() => projectPrompts), 0);
  await clickControl(page, "#reconnectFolder");
  await page.waitForFunction(() => document.getElementById("message").textContent.includes("denied"));
  assert.equal(await page.evaluate(() => projectPrompts), 1); assert.equal(await text(), "# Research edits");
  await clickControl(page, "#projectButton"); await page.waitForSelector("#projectDialog[open]");
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/roadmap-projects.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/roadmap-projects-dark.png") });
  await page.setViewportSize({ width: 375, height: 900 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById("projectDialog").scrollWidth <= document.getElementById("projectDialog").clientWidth), true);
  console.log("Roadmap features passed: safe offline preview, draggable/keyboard divider and per-project widths, persistent snippets/Tab placeholders, isolated templates, rich tools/undo/errors, saved macros/playback/undo, grouped folders, named/loose workspace recovery and failed-switch rollback, full browser restart and revoked permissions.");
  assert.deepEqual(errors, [], "No console, runtime or CSP errors");
  assert.deepEqual(requests, [], "Roadmap features make no network requests");

} catch (error) {
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/roadmap-failure.png"), fullPage: true }).catch(() => {});
  throw error;
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
