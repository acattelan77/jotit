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
  assert.ok(!rows.includes("Heading"), "proposed keys stay out of the list until confirmed");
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

  await page.goto(`${base}/editor.html`);
  await page.waitForSelector("#editor .cm-content");
  await page.evaluate(() => document.getElementById("openShortcuts").click());
  await page.waitForSelector("#shortcutDialog[open] .shortcut-row");
  const workspaceRows = await page.locator(".shortcut-row dt").allTextContents();
  assert.ok(workspaceRows.includes("Quick Open") && workspaceRows.includes("Save file"));
  await page.getByRole("button", { name: "Test keys" }).click();
  await page.keyboard.press("F2");
  assert.equal(await page.locator(".probe-row.is-received").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Shortcut dialog and key test checks passed.");
} finally {
  await context.close();
  await rm(profile, { recursive: true, force: true });
}
