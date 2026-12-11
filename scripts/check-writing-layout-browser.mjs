import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { clickControl, createNewFile, waitForAsync } from "./editor-browser-controls.mjs";

const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-writing-layout-"));
const errors = [], requests = [];
async function launch() {
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
    ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
    viewport: { width: 1600, height: 1000 },
  });
  context.on("page", page => {
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
  });
  context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
  return context;
}
let context = await launch(), page;
const preferred = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--writing-page-width").trim());
const text = () => page.locator("#editor .cm-line").allTextContents().then(lines => lines.join("\n"));
const savedWidth = value => waitForAsync(page, async value => (await chrome.storage.local.get("editorWritingWidth")).editorWritingWidth === value, value);
const setPreset = async value => {
  await clickControl(page, "#writingWidth"); await page.waitForSelector("#writingWidthDialog[open]");
  await page.selectOption("#writingWidthPreset", String(value)); await page.click("#writingWidthDone"); await savedWidth(value);
};
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  page = await context.newPage(); await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content");
  const content = page.locator("#editor .cm-content");
  const prose = "# A comfortable place to write\n\n" + "A centered page keeps a comfortable line length and leaves space around the note. ".repeat(12);
  await content.fill(prose);
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  assert.equal(await preferred(), "816px");
  assert.equal(await page.locator("#editor .cm-lineWrapping").count(), 1);
  const geometry = await page.evaluate(() => {
    const r = document.querySelector("#editor .cm-editor").getBoundingClientRect();
    const line = document.querySelector("#editor .cm-line").getBoundingClientRect();
    const number = [...document.querySelectorAll("#editor .cm-lineNumbers .cm-gutterElement")].find(e => e.textContent === "1").getBoundingClientRect();
    return { width: r.width, center: (r.left + r.right) / 2, lineTop: line.top, numberTop: number.top };
  });
  assert.equal(geometry.width, 816); assert.equal(geometry.center, 800);
  assert.ok(Math.abs(geometry.lineTop - geometry.numberTop) < 2, "Gutters stay aligned with the text");
  await mkdir(path.join(root, "artifacts/writing-width"), { recursive: true });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-width/standard.png") });
  // Width reconfiguration leaves source, caret and undo history intact.
  await content.press("ControlOrMeta+End"); await page.keyboard.insertText(" ADDED");
  const before = await page.textContent("#position");
  await setPreset(640); assert.equal(await page.textContent("#position"), before);
  await content.focus(); await content.press("ControlOrMeta+z"); assert.equal(await text(), prose);
  // A real pointer gesture is persisted once and can resize from either edge.
  const right = page.locator("#primaryPane .writing-width-handle--right"), left = page.locator("#primaryPane .writing-width-handle--left");
  const box = await right.boundingBox(); await page.mouse.move(box.x + 12, box.y + 14); await page.mouse.down();
  await page.mouse.move(box.x + 92, box.y + 14, { steps: 8 }); await page.mouse.up(); await savedWidth(800);
  await left.focus(); await left.press("ArrowRight"); await savedWidth(808);
  await left.press("Enter"); await savedWidth(816);
  await clickControl(page, "#writingWidth"); await page.waitForSelector("#writingWidthDialog[open]");
  await page.locator("#writingWidthRange").press("ArrowRight"); await savedWidth(824);
  assert.equal(await page.inputValue("#writingWidthPreset"), "custom");
  await page.click("#writingWidthReset"); await savedWidth(816); await page.click("#writingWidthDone");
  await setPreset("full");
  assert.equal(await page.locator("#editor .cm-lineWrapping").count(), 0, "Full width restores the document's own wrap preference");
  assert.ok((await page.locator("#editor .cm-editor").boundingBox()).width > 1400);
  await setPreset(1040);
  for (const width of [375, 700, 1600]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await preferred(), "1040px", "Auto-fit does not rewrite the preferred width");
    assert.ok((await page.locator("#editor .cm-editor").boundingBox()).width <= Math.min(1040, width));
  }
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-width/dark.png") });
  await page.emulateMedia({ colorScheme: "light" });
  // Mixed split panes keep code full-width and prose wrapped within its pane.
  await createNewFile(page, "javascript", "layout.js"); await content.fill("const unchanged = 1;");
  assert.equal(await page.locator("#primaryPane .writing-ruler").isVisible(), false);
  assert.equal(await page.locator("#editor .cm-lineWrapping").count(), 0);
  await page.getByRole("tab", { name: "Untitled 1.md", exact: true }).click();
  await clickControl(page, "#toggleSplit");
  assert.equal(await page.locator("#primaryPane .writing-ruler").isVisible(), true);
  assert.equal(await page.locator("#secondaryPane .writing-ruler").isVisible(), false);
  await clickControl(page, "#togglePreview"); await page.waitForSelector("#previewContent h1");
  assert.equal(await page.locator("#previewDivider").isVisible(), true);
  assert.equal(await text(), prose);
  await page.screenshot({ animations: "disabled", path: path.join(root, "artifacts/writing-width/split-preview.png") });
  await clickControl(page, "#togglePreview"); await clickControl(page, "#toggleSplit");
  // Actual profile restart retains width and exact recovered note contents.
  await page.waitForFunction(() => document.documentElement.dataset.recoveryState === "saved");
  await context.close(); context = await launch(); page = await context.newPage();
  await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content");
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--writing-page-width").trim() === "1040px");
  assert.equal(await text(), prose);
  // An old asynchronous preference read must not undo a new user choice.
  await page.addInitScript(() => {
    let held = false; const get = chrome.storage.local.get.bind(chrome.storage.local);
    chrome.storage.local.get = (...args) => {
      if (args[0] === "editorWritingWidth" && !held) {
        held = true; return new Promise(resolve => { window.releaseWidthRead = () => resolve({ editorWritingWidth: 1040 }); });
      }
      return get(...args);
    };
  });
  await page.reload(); await page.waitForSelector("#editor .cm-content");
  await setPreset(640); await page.evaluate(async () => { window.releaseWidthRead(); await Promise.resolve(); });
  assert.equal(await preferred(), "640px");
  await page.evaluate(() => {
    const set = chrome.storage.local.set.bind(chrome.storage.local);
    window.restoreWidthStorage = () => { chrome.storage.local.set = set; };
    chrome.storage.local.set = value => Object.hasOwn(value, "editorWritingWidth") ? Promise.reject(new Error("Width storage failure")) : set(value);
  });
  await clickControl(page, "#writingWidth"); await page.waitForSelector("#writingWidthDialog[open]");
  await page.selectOption("#writingWidthPreset", "1040");
  await page.waitForFunction(() => document.getElementById("message").textContent.includes("Couldn't remember writing width"));
  await page.click("#writingWidthDone"); await page.evaluate(() => window.restoreWidthStorage());
  await setPreset(640);
  await page.evaluate(() => chrome.storage.local.remove("editorWritingWidth"));
  await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--writing-page-width").trim() === "816px");
  assert.equal(await text(), prose);
  assert.deepEqual(errors, [], "No console, runtime or CSP errors"); assert.deepEqual(requests, [], "No network calls");
  console.log("Writing layout passed: centered default page, wrapping/gutters, presets, real ruler drag/keys, unchanged text/caret/undo, auto-fit, mixed split/preview, profile restart and stale preference protection, offline/CSP.");
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
