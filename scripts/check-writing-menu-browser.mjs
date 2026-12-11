import { waitForAsync } from "./editor-browser-controls.mjs";
// Right-click writing commands and the side-panel review (ADR-0031), with the
// fake writing worker inside the real offscreen host. Chrome's native context
// menu cannot be opened headless, so the checks send the same messages the
// service worker sends after a menu click; the menu items themselves are
// covered by test/writing-commands.test.mjs.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fakeWritingExtension, installFakeControls } from "./fixtures/fake-writing-extension.mjs";

const root = path.resolve(import.meta.dirname, "..");
const extensionRoot = await fakeWritingExtension(process.env.JOTIT_EXTENSION_PATH || root);
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-writing-menu-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 360, height: 720 },
});
const errors = [], requests = [];
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  const broadcast = message => worker.evaluate(message => new Promise(resolve => chrome.runtime.sendMessage(message, () => resolve(chrome.runtime.lastError?.message || ""))), message);
  const panel = await context.newPage();
  panel.on("pageerror", error => errors.push(error.message));
  panel.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
  await panel.goto(`${origin}/sidepanel.html`);
  await panel.waitForSelector("#notes .cm-content");
  await installFakeControls(panel);
  const notes = panel.getByRole("textbox", { name: "Notes", exact: true });
  const noteText = async () => (await panel.locator("#notes .cm-line").allTextContents()).join("\n");
  const dialog = panel.locator("#writingReviewDialog");
  const settled = () => panel.waitForFunction(() => document.getElementById("writingReviewDialog").getAttribute("aria-busy") === "false" && document.getElementById("writingReviewStatus").textContent && !/Checking|Loading|Generating/.test(document.getElementById("writingReviewStatus").textContent));
  await notes.fill("Anna check the report.");
  assert.equal(await panel.evaluate(() => offscreenOpen()), false, "No model host before a writing command");

  // Keyboard or palette command in the panel: whole note, first use.
  await broadcast({ type: "RUN_PANEL_COMMAND", command: "writing-proofread" });
  await dialog.waitFor({ state: "visible" }); await settled();
  assert.equal(await panel.textContent("#writingReviewTitle"), "Proofread");
  assert.equal(await panel.locator("#writingReviewBadge").isVisible(), true, "Experimental label until the evaluation passes");
  assert.match(await panel.textContent("#writingReviewScope"), /Whole note/);
  assert.equal(await panel.locator("#writingReviewDownload").isVisible(), true, "First use offers the download instead of failing");
  assert.match(await panel.textContent("#writingReviewDownload"), /1\.75 GB/);
  assert.deepEqual((await panel.evaluate(() => fakeCall("__fake_get"))).commands.map(item => item.command), ["status"], "Nothing downloads without a click");
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await panel.screenshot({ path: path.join(root, "artifacts/writing-panel-download.png") });
  await panel.evaluate(() => fakeCall("__fake_set", { output: "Anna checks the report." }));
  await panel.locator("#writingReviewDownload").click(); await settled();
  assert.equal(await panel.locator("#writingReviewDiff").isVisible(), true);
  assert.equal(await panel.locator("#writingReviewDiff del").first().textContent(), "check");
  assert.equal(await panel.locator("#writingReviewDiff ins").first().textContent(), "checks");
  assert.equal(await panel.locator("#writingReviewCopy").isVisible(), false);
  assert.equal(await noteText(), "Anna check the report.", "Generation never changes the note");
  await panel.screenshot({ path: path.join(root, "artifacts/writing-panel-review.png") });
  await panel.locator("#writingReviewAccept").click();
  assert.equal(await dialog.isVisible(), false);
  assert.equal(await noteText(), "Anna checks the report.");
  await notes.press("ControlOrMeta+z");
  assert.equal(await noteText(), "Anna check the report.", "One undo restores the original");

  // Right-click inside the panel on a selection: only the selected passage.
  await notes.fill("Keep this.\nQuesto e un testo con erori.\nKeep that.");
  await notes.press("ControlOrMeta+Home"); await notes.press("ArrowDown"); await notes.press("Home"); await notes.press("Shift+End");
  await panel.evaluate(() => fakeCall("__fake_set", { output: "Questo è un testo con errori." }));
  await panel.bringToFront();
  await broadcast({ type: "RUN_WRITING_COMMAND", action: "proofread", pageUrl: `${origin}/sidepanel.html` });
  await dialog.waitFor({ state: "visible" }); await settled();
  assert.match(await panel.textContent("#writingReviewScope"), /Selected text/);
  assert.equal(await panel.inputValue("#writingReviewLanguage"), "it", "Italian detected from the passage");
  const last = (await panel.evaluate(() => fakeCall("__fake_get"))).commands.at(-1);
  assert.deepEqual([last.command, last.payload.text, last.payload.language], ["generate", "Questo e un testo con erori.", "it"]);
  await panel.locator("#writingReviewAccept").click();
  assert.equal(await noteText(), "Keep this.\nQuesto è un testo con errori.\nKeep that.");

  // Experimental help for Shorten, then Close keeps the note.
  await panel.evaluate(() => fakeCall("__fake_set", { output: "Changed." }));
  await broadcast({ type: "RUN_PANEL_COMMAND", command: "writing-shorten" });
  await dialog.waitFor({ state: "visible" }); await settled();
  assert.match(await panel.textContent("#writingReviewHelp"), /Shorten is experimental/);
  const kept = await noteText();
  await panel.locator("#writingReviewClose").click();
  assert.equal(await noteText(), kept);

  // Web page selection: review and copy only, and nothing goes back to a page.
  await panel.evaluate(() => fakeCall("__fake_set", { output: "Short summary of the article." }));
  await broadcast({ type: "CONTEXT_MENU_SELECTION", text: "A long paragraph from the article that says the same thing twice, twice.", url: "https://example.org/article", title: "Article", action: "shorten", queuedAt: Date.now() });
  await dialog.waitFor({ state: "visible" }); await settled();
  assert.match(await panel.textContent("#writingReviewScope"), /from example\.org.*not changed/);
  assert.equal(await panel.locator("#writingReviewAccept").isVisible(), false, "No replacement for page text");
  assert.equal(await panel.locator("#writingReviewCopy").isEnabled(), true);
  assert.equal(await panel.textContent("#writingReviewDiff"), "Short summary of the article.", "Shorten shows the clean suggestion first");
  await panel.locator("#writingReviewShowChanges").check();
  assert.ok(await panel.locator("#writingReviewDiff del").count() > 0, "Show changes switches to the word diff");
  await panel.screenshot({ path: path.join(root, "artifacts/writing-panel-page.png") });
  await panel.locator("#writingReviewAddToNote").click();
  // Added at the cursor, like Send selection, with the page as source.
  assert.match(await noteText(), /\n\nShort summary of the article\.\n\n<https:\/\/example\.org\/article>\n/);
  // A duplicate delivery of the same click does not open a second review.
  await broadcast({ type: "CONTEXT_MENU_SELECTION", text: "A long paragraph from the article that says the same thing twice, twice.", url: "https://example.org/article", title: "Article", action: "shorten", queuedAt: Date.now() });
  await panel.waitForTimeout(200);
  assert.equal(await dialog.isVisible(), false);

  // Narrow panel: the review fits at 280px.
  await panel.setViewportSize({ width: 280, height: 640 });
  await broadcast({ type: "RUN_PANEL_COMMAND", command: "writing-reorganize" });
  await dialog.waitFor({ state: "visible" }); await settled();
  assert.equal(await panel.evaluate(() => { const d = document.getElementById("writingReviewDialog"); return document.documentElement.scrollWidth <= innerWidth && d.scrollWidth <= d.clientWidth; }), true);
  await panel.emulateMedia({ colorScheme: "dark" });
  await panel.screenshot({ path: path.join(root, "artifacts/writing-panel-review-dark.png") });
  await panel.emulateMedia({ colorScheme: "light" });
  await panel.locator("#writingReviewClose").click();

  // The editor runs the same command on its selection and, with the shared
  // model already loaded for the panel, generates without another load.
  const editor = await context.newPage();
  editor.on("pageerror", error => errors.push(error.message));
  await editor.goto(`${origin}/editor.html`); await editor.waitForSelector("#editor .cm-content");
  await editor.locator("#editor .cm-content").fill("Maria check the figures.");
  await panel.evaluate(() => fakeCall("__fake_set", { output: "Maria checks the figures." }));
  await editor.bringToFront();
  await broadcast({ type: "RUN_WRITING_COMMAND", action: "proofread", pageUrl: `${origin}/editor.html` });
  await editor.waitForFunction(() => !document.getElementById("writingReview").hidden, null, { timeout: 10_000 });
  assert.equal(await editor.inputValue("#writingAction"), "proofread");
  assert.equal(await panel.locator("#writingReviewDialog").isVisible(), false, "Only the right-clicked page runs the command");
  const loads = (await panel.evaluate(() => fakeCall("__fake_get"))).commands.filter(item => item.command === "load").length;
  assert.equal(loads, 1, "One model load serves the panel and the editor");
  await editor.locator("#writingAccept").click();
  assert.equal((await editor.locator("#editor .cm-line").allTextContents()).join("\n"), "Maria checks the figures.");

  // Only the worker consumes the durable queue, after the panel restores
  // its draft and registers. Both pending clicks arrive exactly once.
  await worker.evaluate(async () => {
    await chrome.storage.session.set({ pendingContextMenuSelections: [
      { text: "Queued first passage", url: "https://example.org/first", queuedAt: Date.now() },
      { text: "Queued second passage", url: "https://example.org/second", queuedAt: Date.now() },
    ] });
  });
  await panel.reload();
  await panel.waitForFunction(() => document.getElementById("notes").textContent.includes("Queued second passage"));
  const restored = await noteText();
  for (const text of ["Queued first passage", "Queued second passage"]) {
    assert.equal(restored.split(text).length - 1, 1, "queued click inserted once");
  }
  await waitForAsync(panel, async () => {
    const stored = await chrome.storage.session.get("pendingContextMenuSelections");
    return stored.pendingContextMenuSelections?.length === 0;
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(requests, [], "No network requests");
  console.log("Writing menu checks passed: offscreen host shared by panel and editor, download on first use, word diff, accept and undo, selection scope, Italian detection, page review-and-copy, dedupe, 280px layout, focused-page routing and no network.");
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); await rm(extensionRoot, { recursive: true, force: true }); }
