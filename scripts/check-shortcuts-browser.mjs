import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

// Exercises the shortcuts dialog and key test in the panel and the workspace.
// Playwright key presses are synthetic: this proves the dialog logic, not that
// a key reaches the panel on real hardware (that is what the key test is for).
const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-shortcuts-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 400, height: 900 }, deviceScaleFactor: Number(process.env.SCALE || 1),
});
const errors = [];
context.on("page", page => {
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
});
const page = await context.newPage();
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const base = `chrome-extension://${new URL(worker.url()).hostname}`;
  await page.goto(`${base}/sidepanel.html`);
  await page.waitForSelector("#shortcutsBtn");
  await page.click("#shortcutsBtn");
  await page.waitForSelector("#shortcutDialog[open] .shortcut-row");
  const rows = await page.locator(".shortcut-row dt").allTextContents();
  assert.ok(rows.includes("Bold") && rows.includes("Export note"), "lists confirmed keys");
  assert.ok(rows.includes("Heading") && await page.locator(".shortcut-row kbd.is-new").count() > 5, "new keys are listed and marked");
  if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, "panel-shortcuts.png") });
  await page.getByRole("button", { name: "Test keys" }).click();
  await page.waitForSelector(".probe-row");
  const before = await page.locator("#notes .cm-content, #notes").first().evaluate(node => node.textContent);
  await page.keyboard.press("ControlOrMeta+Shift+P");
  await page.keyboard.press("ControlOrMeta+Alt+1");
  await page.keyboard.press("ControlOrMeta+B");
  await page.keyboard.press("ControlOrMeta+Shift+X");
  assert.equal(await page.locator(".probe-row.is-received").count(), 3);
  assert.match(await page.locator("#probeOther").textContent(), /X/);
  assert.equal(await page.locator("#notes .cm-content, #notes").first().evaluate(node => node.textContent), before, "nothing runs while testing");
  if (process.env.SHOT_DIR) await page.screenshot({ path: path.join(process.env.SHOT_DIR, "panel-key-test.png") });
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#shortcutDialog").evaluate(dialog => dialog.open), false);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "shortcutsBtn", "focus returns to the trigger");

  // close() queues its close event. A subsequent command can already have
  // moved focus by the time that event arrives; it must not steal it back.
  await page.click("#shortcutsBtn");
  await page.waitForSelector("#shortcutDialog[open] .shortcut-row");
  const afterClose = await page.evaluate(() => new Promise(resolve => {
    const dialog = document.getElementById("shortcutDialog");
    dialog.addEventListener("close", () => resolve(document.activeElement?.id), { once: true });
    dialog.close();
    document.getElementById("meetingName").focus();
  }));
  assert.equal(afterClose, "meetingName", "a queued close event preserves newer focus");

  // Panel bindings.
  const focused = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.className || "");
  const note = page.locator("#notes .cm-content");
  await page.keyboard.press("ControlOrMeta+Shift+1");
  assert.equal(await focused(), "meetingName", "Mod+Shift+1 goes to the title");
  await page.keyboard.press("ControlOrMeta+Shift+2");
  assert.match(await focused(), /cm-content/, "Mod+Shift+2 goes to the note");
  await page.keyboard.type("item");
  await page.keyboard.press("ControlOrMeta+Shift+8");
  assert.match(await note.textContent(), /^- item/, "Mod+Shift+8 makes a bullet");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("ControlOrMeta+E");
  assert.match(await note.textContent(), /`/, "Mod+E makes inline code");
  assert.equal(await page.locator('[data-format="ul"]').getAttribute("title"), process.platform === "darwin" ? "Bullet list (⇧⌘8)" : "Bullet list (Ctrl+Shift+8)");
  await page.keyboard.press("ControlOrMeta+/");
  await page.waitForSelector("#shortcutDialog[open]");
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+Shift+P");
  await page.waitForSelector("#navigationDialog[open]");
  assert.ok(await page.locator("#navigationResults kbd").count() > 3, "palette rows show keys");
  await page.keyboard.type("note title");
  await page.keyboard.press("Enter");
  assert.equal(await focused(), "meetingName", "palette runs Go to note title");

  // Date picker keys.
  await page.click("#openDatePicker");
  const month = await page.locator("#dateMonth").textContent();
  await page.keyboard.press("PageDown");
  assert.notEqual(await page.locator("#dateMonth").textContent(), month, "PageDown shows the next month");
  assert.match(await focused(), /date-picker__day/, "focus stays on a day");
  await page.keyboard.press("t");
  assert.equal(await page.locator("#dateMonth").textContent(), month, "T returns to today");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.getElementById("openDatePicker").getAttribute("aria-expanded") === "false");
  assert.equal(await focused(), "openDatePicker", "Enter closes the picker and returns focus");

  // Library list: one tab stop, arrows, pin, Escape.
  await page.evaluate(async () => {
    for (const [id, title, updatedAt] of [["a", "Alpha", 3], ["b", "Bravo", 2], ["c", "Charlie", 1]]) {
      await NoteLibrary.putEntry({ id, title, notes: `${title} body`, meetingDate: "", createdAt: updatedAt, updatedAt, pageHistory: [] });
    }
  });
  await page.click("#libraryToggleBtn");
  await page.waitForSelector(".library-row");
  assert.equal(await focused(), "librarySearch");
  await page.keyboard.press("ArrowDown");
  const rowTitle = () => page.evaluate(() => document.activeElement.closest(".library-row")?.querySelector(".library-row__title")?.textContent);
  const first = await rowTitle();
  assert.ok(first, "ArrowDown from search enters the list");
  await page.keyboard.press("ArrowDown");
  const second = await rowTitle();
  assert.notEqual(second, first, "ArrowDown moves to the next note");
  assert.equal(await page.locator(".library-row [tabindex='0']").count(), 1, "the list is one tab stop");
  await page.keyboard.press("p");
  await page.waitForFunction(title => document.querySelector(".library-row.is-pinned .library-row__title")?.textContent === title, second);
  assert.equal(await rowTitle(), second, "focus stays on the pinned note");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.getElementById("libraryView").hidden);

  await page.goto(`${base}/editor.html`);
  await page.waitForSelector("#editor .cm-content");
  await page.evaluate(() => document.getElementById("openShortcuts").click());
  await page.waitForSelector("#shortcutDialog[open] .shortcut-row");
  const workspaceRows = await page.locator(".shortcut-row dt").allTextContents();
  assert.ok(workspaceRows.includes("Quick Open") && workspaceRows.includes("Save file"));
  await page.getByRole("button", { name: "Test keys" }).click();
  await page.keyboard.press("F2");
  assert.equal(await page.locator(".probe-row.is-received").count(), 1);
  await page.keyboard.press("Escape");
  await page.locator("#editor .cm-content").click();
  await page.keyboard.press("ControlOrMeta+Shift+V");
  assert.equal(await page.locator("#togglePreview").getAttribute("aria-pressed"), "true", "Mod+Shift+V toggles preview");
  await page.keyboard.press("ControlOrMeta+Shift+V");
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("?");
  await page.waitForSelector("#shortcutDialog[open]");
  await page.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  console.log("Shortcut dialog and key test checks passed.");
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
