import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { clickControl } from "./editor-browser-controls.mjs";
const root = path.resolve(import.meta.dirname, ".."), extensionRoot = process.env.JOTIT_EXTENSION_PATH || root;
const profile = await mkdtemp(path.join(os.tmpdir(), "jotit-writing-"));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${extensionRoot}`, `--load-extension=${extensionRoot}`],
  viewport: { width: 1440, height: 1000 },
});
// Deterministic protocol double tests UI safety separately from the opt-in real-model evaluation.
await context.addInitScript(() => {
  const NativeWorker = window.Worker;
  window.fakeWriting = { cached: false, output: "Corrected English text.", hold: false, fail: false, commands: [] };
  window.Worker = class extends EventTarget {
    constructor(url, options) {
      super();
      if (!String(url).endsWith("writing-worker.js")) return new NativeWorker(url, options);
      this.terminated = false;
    }
    postMessage({ id, command, payload }) {
      fakeWriting.commands.push({ command, payload });
      if (fakeWriting.hold && command === "generate") return;
      setTimeout(() => {
        if (this.terminated) return;
        let result;
        if (command === "status") result = { cached: fakeWriting.cached };
        else if (command === "load") { fakeWriting.cached = true; result = { ready: true, cached: true }; }
        else if (command === "remove") { fakeWriting.cached = false; result = { ready: false, cached: false }; }
        else result = { text: fakeWriting.output, elapsedMs: 1200 };
        this.dispatchEvent(new MessageEvent("message", { data: fakeWriting.fail ? { id, error: "Model failed. Text preserved." } : { id, result } }));
      }, 20);
    }
    terminate() { this.terminated = true; }
  };
});
const page = await context.newPage(), errors = [], requests = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", event => { if (event.type() === "error") errors.push(event.text()); });
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push(request.url()); });
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const origin = `chrome-extension://${new URL(worker.url()).hostname}`;
  await page.goto(`${origin}/editor.html`); await page.waitForSelector("#editor .cm-content");
  const content = page.locator("#editor .cm-content"), text = async () => (await content.locator(".cm-line").allTextContents()).join("\n");
  const open = async () => { await clickControl(page, "#openWritingTools"); await page.waitForFunction(() => document.getElementById("writingDialog").getAttribute("aria-busy") === "false"); };
  const generate = async () => { await page.locator("#writingGenerate").click(); await page.waitForFunction(() => document.getElementById("writingStop").hidden); };
  assert.deepEqual(await page.evaluate(() => fakeWriting.commands), [], "No worker/model activity before use");
  const stamp = page.locator('#workspaceFormatting [data-format="timestamp"]');
  assert.equal((await stamp.textContent()).trim(), ""); assert.match(await stamp.getAttribute("title"), /^Insert timestamp \(.+\)$/);
  // An empty document gets a neutral hint, not an error, and Generate stays off.
  await open();
  assert.equal(await page.textContent("#writingStatus"), "Write or select some text first.");
  assert.equal(await page.locator("#writingStatus.error").count(), 0, "Empty-document hint is not styled as an error");
  assert.equal(await page.locator("#writingGenerate").isDisabled(), true);
  await page.keyboard.press("Escape"); await page.waitForFunction(() => !document.getElementById("writingDialog").open);
  await page.evaluate(() => { fakeWriting.commands = []; });
  await content.fill("Original English text."); await open();
  assert.match(await page.textContent("#writingModel"), /SmolLM3 3B/);
  assert.match(await page.textContent("#writingLoad"), /1\.75 GB/);
  assert.equal(await page.locator("#writingAccept").isDisabled(), true);
  assert.equal(await page.locator("#writingGenerate").isDisabled(), true);
  assert.deepEqual((await page.evaluate(() => fakeWriting.commands)).map(v => v.command), ["status"]);
  await page.locator("#writingLoad").click(); await page.waitForFunction(() => !document.getElementById("writingGenerate").disabled);
  await generate();
  assert.equal(await text(), "Original English text.");
  assert.equal(await page.locator("#writingComparison .cm-content[contenteditable=true]").count(), 0);
  await mkdir(path.join(root, "artifacts"), { recursive: true });
  await page.screenshot({ path: path.join(root, "artifacts/writing-review-ui.png") });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.screenshot({ path: path.join(root, "artifacts/writing-review-ui-dark.png") });
  await page.emulateMedia({ colorScheme: "light" });
  await page.locator("#writingReject").click(); assert.equal(await text(), "Original English text.");
  await open(); await page.selectOption("#writingAction", "proofread"); await generate();
  await page.locator("#writingAccept").click(); assert.equal(await text(), "Corrected English text.");
  await content.press("ControlOrMeta+z"); assert.equal(await text(), "Original English text.");
  // Lossy proposals remain reviewable but cannot be accepted. A valid proposal
  // still follows the ordinary accept/reject/one-step-undo flow.
  const markdown = "See [spec](https://example.org/a).\n\n```json\n{\"enabled\": false}\n```";
  await content.fill(markdown); await open(); await page.selectOption("#writingAction", "shorten");
  assert.match(await page.locator('#writingAction option[value="shorten"]').textContent(), /experimental/);
  assert.equal(await page.locator("#writingActionHelp").isVisible(), true);
  await page.evaluate(source => { fakeWriting.output = source.replace("[spec](https://example.org/a)", "spec"); }, markdown);
  await generate();
  assert.equal(await page.locator("#writingReview").isVisible(), true);
  assert.equal(await page.locator("#writingAccept").isDisabled(), true);
  assert.match(await page.textContent("#writingWarnings"), /links/);
  assert.match(await page.textContent("#writingStatus"), /Acceptance blocked/);
  assert.equal(await text(), markdown);
  await page.screenshot({ path: path.join(root, "artifacts/writing-markdown-blocked.png") });
  await page.locator("#writingReject").click(); assert.equal(await text(), markdown);
  await open();
  await page.evaluate(source => { fakeWriting.output = source.replace("false", "true"); }, markdown);
  await generate(); assert.equal(await page.locator("#writingAccept").isDisabled(), true);
  assert.match(await page.textContent("#writingWarnings"), /Code blocks/);
  await page.evaluate(source => { fakeWriting.output = source.replace("See", "Read"); }, markdown);
  await generate(); assert.equal(await page.locator("#writingAccept").isEnabled(), true);
  await page.locator("#writingAccept").click(); assert.equal(await text(), markdown.replace("See", "Read"));
  await content.press("ControlOrMeta+z"); assert.equal(await text(), markdown);
  // Selected passage acceptance preserves the surrounding text and is a single undo.
  await content.fill("Before.\nTesto italiano con erori.\nAfter.");
  await content.press("ControlOrMeta+Home"); await content.press("ArrowDown"); await content.press("Home"); await content.press("Shift+End");
  await page.evaluate(() => { fakeWriting.output = "Testo italiano con errori corretti."; });
  await open(); await page.selectOption("#writingLanguage", "it"); await generate();
  assert.equal(await page.evaluate(() => fakeWriting.commands.at(-1).payload.text), "Testo italiano con erori.");
  assert.equal(await page.evaluate(() => fakeWriting.commands.at(-1).payload.language), "it");
  await page.locator("#writingAccept").click(); assert.equal(await text(), "Before.\nTesto italiano con errori corretti.\nAfter.");
  await content.press("ControlOrMeta+z"); assert.equal(await text(), "Before.\nTesto italiano con erori.\nAfter.");
  // Simulate a remote linked-note edit while the modal holds a proposal.
  await open(); await generate();
  await content.evaluate(element => {
    const clipboardData = new DataTransfer(); clipboardData.setData("text/plain", "Remote edit");
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
  });
  const changedText = await text();
  await page.locator("#writingAccept").click();
  assert.match(await page.textContent("#writingStatus"), /document changed/); assert.equal(await text(), changedText);
  assert.equal(await page.locator("#writingAccept").isDisabled(), true);
  await page.locator("#writingReject").click();
  await open(); await page.evaluate(() => { fakeWriting.hold = true; }); await page.locator("#writingGenerate").click();
  await page.locator("#writingStop").click(); assert.equal(await text(), changedText); assert.equal(await page.locator("#writingAccept").isDisabled(), true);
  await page.locator("#writingReject").click(); await page.evaluate(() => { fakeWriting.hold = false; fakeWriting.fail = true; });
  await open(); assert.match(await page.textContent("#writingStatus"), /Model failed/); assert.equal(await text(), changedText);
  await page.evaluate(() => { fakeWriting.fail = false; }); await page.locator("#writingRemove").click();
  await page.waitForFunction(() => document.getElementById("writingStatus").textContent.includes("removed"));
  assert.equal(await page.evaluate(() => fakeWriting.cached), false);
  for (const width of [320, 480, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById("writingDialog").scrollWidth <= document.getElementById("writingDialog").clientWidth), true);
  }
  await page.locator("#writingReject").click();
  assert.deepEqual(errors, []); assert.deepEqual(requests, []);
  console.log("Writing review checks passed: SmolLM identity, opt-in download, read-only review, Markdown loss blocks acceptance, experimental Shorten, reject/accept/undo, Italian selection, stale source, cancellation/errors/removal, narrow layout and no network.");
} finally { await context.close(); await rm(profile, { recursive: true, force: true }); }
