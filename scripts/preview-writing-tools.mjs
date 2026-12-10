// Opens the prototype with synthetic notes in a separate test profile.
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { clickControl } from "./editor-browser-controls.mjs";
const root = path.resolve(import.meta.dirname, ".."), profile = path.join(root, "artifacts/writing-evaluation-profile");
await mkdir(profile, { recursive: true });
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: false,
  ignoreDefaultArgs: ["--disable-extensions"], args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  viewport: { width: 1440, height: 1000 },
});
const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
const page = context.pages()[0] || await context.newPage();
await page.goto(`chrome-extension://${new URL(worker.url()).hostname}/editor.html`);
await page.waitForSelector("#editor .cm-content");
await page.locator("#editor .cm-content").fill("Il team hanno deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dato. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.");
await clickControl(page, "#openWritingTools");
await page.waitForFunction(() => !document.getElementById("writingLoad").disabled);
await page.selectOption("#writingAction", "proofread"); await page.selectOption("#writingLanguage", "it");
// A preview never starts a download automatically; cached data may be loaded.
if ((await page.textContent("#writingLoad")).includes("cached")) {
  await page.locator("#writingLoad").click();
  await page.waitForFunction(() => !document.getElementById("writingGenerate").disabled || document.getElementById("writingStatus").classList.contains("error"), null, { timeout: 120_000 });
  if (await page.locator("#writingGenerate").isEnabled()) {
    await page.locator("#writingGenerate").click();
    await page.waitForFunction(() => document.getElementById("writingStop").hidden, null, { timeout: 120_000 });
    await page.screenshot({ path: path.join(root, "artifacts/writing-live-review.png") });
  }
}
await page.bringToFront();
console.log("Prototype opened with synthetic Italian text in an isolated profile. Existing Chrome notes are untouched. Close this test browser when finished.");
await new Promise(resolve => context.on("close", resolve));
