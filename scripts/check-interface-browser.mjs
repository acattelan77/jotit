import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createNewFile, clickControl, waitForAsync } from "./editor-browser-controls.mjs";

const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-interface-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 1440, height: 960 },
});
const errors = [], requests = [];
context.on("page", page => {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
});
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
const page = await context.newPage();
try {
  if (process.env.JOTIT_TEST_CPU_RATE) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.JOTIT_TEST_CPU_RATE) });
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  await page.goto(`chrome-extension://${new URL(worker.url()).hostname}/editor.html`);
  await page.waitForSelector("#editor .cm-content");
  const content = page.locator("#editor .cm-content");
  assert.equal(await page.locator("#primaryLabel").isVisible(), false, "Do not repeat a scratch filename below its tab");
  assert.equal(await page.locator(".icon-button").evaluateAll(buttons => buttons.every(button => button.getAttribute("aria-label") && button.title && button.querySelector('svg[aria-hidden="true"]'))), true);
  assert.equal(await page.locator("#openLibrary").evaluate(button => button.closest("#fileMenu") !== null), true);
  assert.equal(await page.locator("#workspaceFormatting").evaluate(button => button.closest(".document-toolbar") !== null), true);
  assert.equal(await page.locator("#saveFile").evaluate(button => button.closest(".workspace-footer") !== null), true);
  assert.equal(await page.locator("#saveAs").isVisible(), true);
  await clickControl(page, "#openLibrary");
  await page.waitForFunction(() => document.getElementById("navigationStatus").textContent.includes("No saved notes yet"));
  await page.keyboard.press("Escape");
  const fileSummary = page.locator("#fileMenu > summary");
  await fileSummary.focus(); await fileSummary.press("ArrowDown");
  assert.equal(await page.locator("#newDocument").evaluate(element => element === document.activeElement), true);
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator("#openFile").evaluate(element => element === document.activeElement), true);
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator("#openLibrary").evaluate(element => element === document.activeElement), true);
  await page.keyboard.press("Escape");
  assert.equal(await fileSummary.evaluate(element => element === document.activeElement && !element.parentElement.open), true);
  await fileSummary.click(); await page.locator("#editMenu > summary").click();
  assert.equal(await page.locator(".action-menu[open]").count(), 1);
  assert.equal(await page.locator("#editMenu").evaluate(element => element.open), true);
  await content.click(); assert.equal(await page.locator(".action-menu[open]").count(), 0);
  // Mirrored menu actions must follow the actual operation's disabled state.
  await page.evaluate(() => { window.showOpenFilePicker = () => new Promise(resolve => { window.finishPicker = resolve; }); });
  await clickControl(page, "#openFile"); await page.waitForFunction(() => document.getElementById("openFile").disabled);
  await fileSummary.click();
  assert.equal(await page.locator("#openFile").isDisabled(), true);
  assert.equal(await page.locator('[data-command="saveFile"]').isDisabled(), true);
  await page.evaluate(() => window.finishPicker([]));
  await page.waitForFunction(() => !document.getElementById("openFile").disabled);
  await page.keyboard.press("Escape");
  await page.evaluate(() => { window.showOpenFilePicker = () => { window.menuPickerActivation = navigator.userActivation.isActive; return Promise.resolve([]); }; });
  await fileSummary.click(); await page.locator("#openFile").click();
  assert.equal(await page.evaluate(() => window.menuPickerActivation), true, "Menu mirrors retain native picker activation");
  assert.equal(await page.locator(".action-menu[open]").count(), 0);
  await page.waitForFunction(() => !document.getElementById("openFile").disabled);
  assert.equal(await page.locator('.actions #newDocument, .actions #openFile, .actions #openLibrary').evaluateAll(buttons => buttons.every(button => button.closest("#fileMenu"))), true);
  const initialTabs = await page.getByRole("tab").count();
  await clickControl(page, "#newDocument");
  assert.equal(await page.inputValue("#newDocumentType"), "markdown");
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-new-file.png") });
  await page.setViewportSize({ width: 320, height: 900 });
  const dialogBounds = await page.locator("#newDocumentDialog").boundingBox();
  assert.ok(dialogBounds.x >= 0 && dialogBounds.x + dialogBounds.width <= 320);
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.fill("#newDocumentName", "draft.md");
  await page.selectOption("#newDocumentType", "json");
  assert.equal(await page.inputValue("#newDocumentName"), "draft.json");
  await page.fill("#newDocumentName", "bad/name");
  await page.locator('#newDocumentForm button[type="submit"]').click();
  assert.match(await page.textContent("#newDocumentError"), /file name/);
  assert.equal(await page.getByRole("tab").count(), initialTabs);
  await page.keyboard.press("Escape");
  assert.equal(await page.getByRole("tab").count(), initialTabs);
  for (const [type, name, filename, language] of [["json", "settings", "settings.json", "json"], ["text", "notes", "notes.txt", "text"], ["csv", "data", "data.csv", "text"], ["dockerfile", "Dockerfile", "Dockerfile", "dockerfile"], ["markdown", "writing", "writing.md", "markdown"]]) {
    await createNewFile(page, type, name);
    assert.equal(await page.locator('[role=tab][aria-selected=true]').textContent(), filename);
    assert.equal(await page.inputValue("#language"), language);
    assert.equal((await content.locator(".cm-line").allTextContents()).join("\n"), "");
    assert.equal(await page.locator("#workspaceFormatting").isVisible(), type === "markdown");
  }
  await page.evaluate(() => {
    window.showSaveFilePicker = options => { window.createdSuggestedName = options.suggestedName; throw new DOMException("Cancelled", "AbortError"); };
  });
  await clickControl(page, "#saveAs");
  await page.waitForFunction(() => !document.getElementById("saveAs").disabled);
  assert.equal(await page.evaluate(() => window.createdSuggestedName), "writing.md");
  await page.evaluate(async () => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("jotit-workspace", { create: true });
    const src = await root.getDirectoryHandle("src", { create: true });
    const code = `import { createWorkspace } from './workspace.js';

// A little space to think. Everything stays on your device.
const preferences = {
  theme: 'system',
  autosave: true,
  indentation: 2,
};

export function startEditor(container) {
  const workspace = createWorkspace({
    container,
    ...preferences,
  });

  workspace.on('document:change', document => {
    console.log('Ready to write:', document.name);
  });

  return workspace;
}
`;
    for (const [directory, name, text] of [[root, "README.md", "# A place for your ideas\n\nNotes, code, and everything in between.\n"], [root, "settings.json", '{\n  "theme": "system",\n  "wordWrap": true\n}\n'], [src, "main.js", code]]) {
      const handle = await directory.getFileHandle(name, { create: true }), writer = await handle.createWritable();
      await writer.write(text); await writer.close();
    }
    window.showDirectoryPicker = () => { window.folderActivation = navigator.userActivation.isActive; return Promise.resolve(root); };
  });
  await clickControl(page, "#toggleExplorer");
  await page.waitForFunction(() => document.getElementById("folderName").textContent === "jotit-workspace" && !document.getElementById("openFile").disabled);
  assert.equal(await page.evaluate(() => window.folderActivation), true);
  await page.locator("#fileTree button", { hasText: "README.md" }).click();
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "README.md" && !document.getElementById("openFile").disabled);
  await page.locator("#fileTree button", { hasText: "settings.json" }).click();
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "settings.json" && !document.getElementById("openFile").disabled);
  await page.locator("#fileTree summary").filter({ hasText: /^src$/ }).click();
  await page.locator("#fileTree button", { hasText: "main.js" }).click();
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "main.js" && !document.getElementById("openFile").disabled);
  await content.press("ControlOrMeta+Home"); await content.press("ArrowDown"); await content.press("ArrowDown");
  await clickControl(page, "#toggleBookmark");
  await page.locator("#editMenu > summary").click();
  assert.equal(await page.locator('[data-command="toggleBookmark"]').getAttribute("aria-pressed"), "true");
  await page.locator('[data-command="toggleBookmark"]').click();
  assert.equal(await page.locator("#toggleBookmark").getAttribute("aria-pressed"), "false");
  assert.equal(await page.locator(".action-menu[open]").count(), 0);
  const text = await content.innerText();
  await clickControl(page, "#toggleExplorer"); assert.equal(await page.locator("#folderSidebar").isVisible(), false);
  assert.equal(await content.innerText(), text);
  await clickControl(page, "#toggleExplorer"); assert.equal(await page.locator("#folderSidebar").isVisible(), true);
  await content.press("ControlOrMeta+End"); await page.keyboard.insertText("\n// Your next idea starts here.\n");
  await page.waitForFunction(() => document.querySelector('.document-tab:has([aria-selected=true])').classList.contains("is-dirty"));
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-ui-light.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-ui-dark.png"), fullPage: true });
  // ADR-0035: menus live in the header (one row from 1100px), the Files toggle starts the tab strip.
  assert.equal(await page.locator(".workspace-header #fileMenu, .workspace-header #toolsMenu").count(), 2);
  assert.equal(await page.locator(".tab-strip > #toggleExplorer + #tabs").count(), 1);
  for (const width of [320, 375, 390, 480, 768, 1280, 2048]) {
    await page.setViewportSize({ width, height: 960 });
    const [brandBox, menuBox, notesBox] = await page.evaluate(() => ["brand", "action-menu", "header-actions"].map(name => document.querySelector(`.workspace-header .${name}`).getBoundingClientRect().toJSON()));
    assert.ok(notesBox.top < brandBox.bottom, `Header actions share the brand row at ${width}px`);
    if (width >= 1100) assert.ok(menuBox.top < brandBox.bottom, `Menus share the header row at ${width}px`);
    else assert.ok(menuBox.top >= brandBox.bottom, `Menus take a second header row at ${width}px`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector(".actions").scrollWidth <= document.querySelector(".actions").clientWidth), true, `No toolbar/page overflow at ${width}px`);
    assert.ok((await content.boundingBox()).height >= 200, `Writing area remains useful at ${width}px`);
    await page.waitForFunction(() => {
      const bounds = document.getElementById("tabs").getBoundingClientRect(), selected = document.querySelector('.document-tab:has([aria-selected=true])').getBoundingClientRect();
      return selected.left >= bounds.left - 1 && selected.right <= bounds.right + 1;
    });
    await page.locator("#toolsMenu > summary").click();
    const bounds = await page.locator("#toolsMenu .menu-panel").boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, `Tools stays on screen at ${width}px`);
    await page.keyboard.press("Escape");
    if (width === 480) await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-ui-narrow.png"), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 960 }); await page.emulateMedia({ colorScheme: "light" });
  await fileSummary.click();
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-ui-menu.png"), fullPage: true });
  await page.keyboard.press("Escape");
  await createNewFile(page);
  await page.waitForFunction(() => /Untitled \d+\.md$/.test(document.querySelector('[role="tab"][aria-selected="true"]')?.textContent));
  assert.equal(await page.locator("#workspaceFormatting").isVisible(), true);
  await content.focus(); await page.keyboard.insertText("# Project notes\n\n- Keep navigation above the document\n- Keep file actions below it\n");
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-first-editor-markdown-light.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-first-editor-markdown-dark.png"), fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(async () => {
    await NoteLibrary.putEntry({ id: "library-ui-note", title: "Project notes", notes: "# Project notes\n\nSearchable body marker.\n",
      meetingDate: "2026-12-10T11:00", createdAt: 1, updatedAt: 1, pinned: true, pageHistory: [] });
  });
  await clickControl(page, "#openLibrary");
  await page.waitForFunction(() => document.getElementById("navigationResults").textContent.includes("Project notes"));
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/editor-library.png"), fullPage: true });
  await page.locator("#navigationQuery").fill("body marker");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('[role=tab][aria-selected=true]')?.textContent === "Project notes.md" && !document.getElementById("openLibrary").disabled);
  assert.equal(await page.inputValue("#language"), "markdown");
  assert.match(await content.innerText(), /Searchable body marker/);
  const libraryTabCount = await page.getByRole("tab").count();
  await clickControl(page, "#openLibrary");
  await page.waitForFunction(() => document.getElementById("navigationResults").textContent.includes("Project notes"));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.getElementById("openLibrary").disabled);
  assert.equal(await page.getByRole("tab").count(), libraryTabCount);
  await content.press("ControlOrMeta+End");
  await page.keyboard.insertText("Continued from Library.");
  await waitForAsync(page, async () => (await NoteLibrary.getEntry("library-ui-note")).notes.endsWith("Continued from Library."));
  await page.evaluate(() => { window.originalListEntries = NoteLibrary.listEntries; NoteLibrary.listEntries = async () => { throw new Error("Library unavailable"); }; });
  await clickControl(page, "#openLibrary");
  await page.waitForFunction(() => document.getElementById("navigationStatus").textContent.includes("Library unavailable"));
  await page.keyboard.press("Escape");
  assert.match(await content.innerText(), /Continued from Library/);
  await page.evaluate(() => { NoteLibrary.listEntries = window.originalListEntries; });
  const sidebar = await context.newPage();
  await sidebar.setViewportSize({ width: 380, height: 720 });
  await sidebar.goto(`chrome-extension://${new URL(worker.url()).hostname}/sidepanel.html`);
  await sidebar.waitForSelector("#notes .cm-content");
  for (const width of [320, 380, 390, 520]) {
    await sidebar.setViewportSize({ width, height: 720 });
    await sidebar.locator("#openDatePicker").click();
    const picker = await sidebar.locator("#datePicker").boundingBox();
    assert.ok(picker.x >= 0 && picker.x + picker.width <= width && picker.y + picker.height <= 720);
    await sidebar.keyboard.press("Escape");
    assert.equal(await sidebar.locator("#openDatePicker").evaluate(e => e === document.activeElement), true);
  }
  await sidebar.setViewportSize({ width: 380, height: 720 });
  await sidebar.locator("#meetingName").fill("Project notes");
  await sidebar.getByRole("textbox", { name: "Notes", exact: true }).fill("# Next steps\n\n- Review the layout\n- Keep the same note in sync\n");
  await sidebar.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-first-sidebar-light.png") });
  await sidebar.emulateMedia({ colorScheme: "dark" });
  await sidebar.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-first-sidebar-dark.png") });
  await waitForAsync(sidebar, async () => (await chrome.storage.local.get("noteDraft")).noteDraft?.notes.includes("Keep the same note in sync"));
  await sidebar.close();
  const detached = await context.newPage();
  await detached.setViewportSize({ width: 380, height: 720 });
  await detached.goto(`chrome-extension://${new URL(worker.url()).hostname}/sidepanel.html?standalone=1`);
  await detached.waitForSelector("#notes .cm-content");
  assert.equal(await detached.locator(".standalone-brand").isVisible(), true);
  assert.equal(await detached.locator("#attachWindow").isVisible(), true);
  assert.equal(await detached.locator("#openWindow").isVisible(), false);
  assert.equal(await detached.locator("#saveBtn").isVisible(), true);
  assert.match(await detached.getByRole("textbox", { name: "Notes", exact: true }).innerText(), /Keep the same note in sync/);
  const detachedFooter = await detached.locator("#panelFileActions").boundingBox();
  assert.ok(detachedFooter.y + detachedFooter.height <= 720);
  assert.equal(await detached.locator(".standalone-brand").count(), 1);
  await detached.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-first-detached.png") });
  await detached.close();
  assert.deepEqual(errors, [], "No console, page or CSP errors"); assert.deepEqual(requests, [], "No HTTP requests");
  console.log("Interface flows passed: menu keyboard/focus/dismissal, disabled action mirrors, file types/names/cancellation, picker activation, bookmark synchronization, explorer toggle, icons, and 320–2048px layouts.");
} catch (error) {
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/interface-failure.png"), fullPage: true }).catch(() => {});
  throw error;
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
