// Opt-in real-model evaluation. Downloads SmolLM3 data into an isolated test profile.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { clickControl } from "./editor-browser-controls.mjs";
import { CASES } from "./benchmarks/writing-cases.mjs";
const root = path.resolve(import.meta.dirname, ".."), artifacts = path.join(root, "artifacts");
await mkdir(artifacts, { recursive: true });
const context = await chromium.launchPersistentContext(path.join(artifacts, "writing-evaluation-profile"), {
  executablePath: process.env.CHROMIUM_PATH || chromium.executablePath(), headless: true,
  ignoreDefaultArgs: ["--disable-extensions"], args: ["--no-sandbox", `--disable-extensions-except=${root}`, `--load-extension=${root}`],
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage(), results = [], requests = [], errors = [];
page.on("pageerror", error => errors.push(error.message));
page.on("console", event => { if (event.type() === "error") { const error = { text: event.text(), location: event.location() }; errors.push(error); console.log("BROWSER ERROR", JSON.stringify(error)); } });
await context.addInitScript(() => document.addEventListener("securitypolicyviolation", event => console.log("CSP DETAIL", JSON.stringify({ sourceFile: event.sourceFile, lineNumber: event.lineNumber, columnNumber: event.columnNumber, directive: event.effectiveDirective, blockedURI: event.blockedURI, sample: event.sample }))));
page.on("console", event => { if (event.text().startsWith("CSP DETAIL")) console.log(event.text()); });
context.on("requestfailed", request => console.log("Download failure", request.url().split("?")[0], request.failure()));
context.on("request", request => { if (/^https?:/.test(request.url())) requests.push({ url: request.url(), method: request.method(), body: request.postData() }); });
const samples = {
  en: {
    proofread: "The team have agree to send the report by 14 June. Maria will checks the figures. The budget is €1,500. We must not share client names.",
    reorganize: "Maria checks the figures. The report is due on 14 June. The budget is €1,500. We decided to use the current template. Luca sends the report after Maria's review. We must not share client names.",
    shorten: "We would like to make it clear that Maria is responsible for checking the figures. It is important to remember that the report is due on 14 June. The total budget that has been agreed is €1,500. Please also bear in mind that we must not share client names.",
  },
  it: {
    proofread: "Il team hanno deciso di inviare il rapporto entro il 14 giugno. Maria controllerà i dato. Il budget è di 1.500 euro. Non dobbiamo condividere i nomi dei clienti.",
    reorganize: "Maria controlla i dati. Il rapporto va inviato entro il 14 giugno. Il budget è di 1.500 euro. Abbiamo deciso di usare il modello attuale. Luca invia il rapporto dopo la revisione di Maria. Non dobbiamo condividere i nomi dei clienti.",
    shorten: "Vorremmo chiarire che Maria è la persona responsabile del controllo dei dati. È importante ricordare che il rapporto deve essere inviato entro il 14 giugno. Il budget totale che è stato concordato è di 1.500 euro. Ricordiamo inoltre che non dobbiamo condividere i nomi dei clienti.",
  },
};
try {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  await page.goto(`chrome-extension://${new URL(worker.url()).hostname}/editor.html`);
  await page.waitForSelector("#editor .cm-content");
  console.log("GPU", await page.evaluate(async () => { const a = await navigator.gpu?.requestAdapter(); return { available: !!a, f16: a?.features.has("shader-f16"), info: a?.info?.description }; }));
  const content = page.locator("#editor .cm-content");
  const replaceSource = async input => {
    await content.click(); await content.press("ControlOrMeta+a");
    await content.press("Backspace"); await page.keyboard.insertText(input);
  };
  await replaceSource(samples.en.proofread);
  await clickControl(page, "#openWritingTools");
  await page.waitForFunction(() => !document.getElementById("writingLoad").disabled);
  await page.locator("#writingLoad").click();
  const log = setInterval(async () => { try { console.log(await page.textContent("#writingStatus")); } catch {} }, 15_000);
  try { await page.waitForFunction(() => !document.getElementById("writingGenerate").disabled || (document.getElementById("writingStop").hidden && document.getElementById("writingStatus").classList.contains("error")), null, { timeout: 1_200_000 }); }
  finally { clearInterval(log); }
  assert.equal(await page.locator("#writingGenerate").isEnabled(), true, await page.textContent("#writingStatus"));
  await context.setOffline(true);
  const cases = Object.entries(samples).flatMap(([language, actions]) => Object.entries(actions).map(([action, input]) => ({ language, action, input, id: `${language}-${action}` })));
  cases.push(...CASES.filter(sample => /-shorten-markdown$/.test(sample.id)));
  for (const { language, action, input, id } of cases) {
    await page.locator("#writingReject").click();
    await replaceSource(input);
    await clickControl(page, "#openWritingTools");
    await page.selectOption("#writingAction", action); await page.selectOption("#writingLanguage", language);
    const requestCount = requests.length, start = Date.now();
    await page.locator("#writingGenerate").click();
    await page.waitForFunction(() => document.getElementById("writingStop").hidden, null, { timeout: 180_000 });
    if (!await page.locator("#writingReview").isVisible()) {
      const failure = { language, action, input, error: await page.textContent("#writingStatus"), elapsedMs: Date.now() - start };
      results.push(failure); console.log(JSON.stringify(failure)); continue;
    }
    const output = (await page.locator("#writingComparison .cm-merge-b .cm-line").allTextContents()).join("\n");
    const result = { id, language, action, input, output, elapsedMs: Date.now() - start, summary: await page.textContent("#writingSummary"), reviewWarning: await page.textContent("#writingWarnings"), acceptEnabled: await page.locator("#writingAccept").isEnabled(), requestsDuringGeneration: requests.length - requestCount };
    results.push(result); console.log(JSON.stringify(result));
    assert.equal((await content.locator(".cm-line").allTextContents()).join("\n"), input, "Generation must not change source");
    assert.equal(result.requestsDuringGeneration, 0, "Inference stays offline");
    assert.equal(result.acceptEnabled, output !== input, "Intact tested proposals can be reviewed and accepted");
    await page.screenshot({ path: path.join(artifacts, `writing-${id}.png`) });
    // Real proposal acceptance and one-step undo for each language.
    if (action === "proofread") {
      await page.locator("#writingAccept").click();
      assert.equal((await content.locator(".cm-line").allTextContents()).join("\n"), output);
      await content.press("ControlOrMeta+z");
      assert.equal((await content.locator(".cm-line").allTextContents()).join("\n"), input);
      await clickControl(page, "#openWritingTools");
    }
  }
  // Reload cached data with the browser offline, then generate again.
  await page.locator("#writingUnload").click();
  await context.setOffline(true);
  await page.locator("#writingLoad").click();
  await page.waitForFunction(() => !document.getElementById("writingGenerate").disabled || (document.getElementById("writingStop").hidden && document.getElementById("writingStatus").classList.contains("error")), null, { timeout: 120_000 });
  assert.equal(await page.locator("#writingGenerate").isEnabled(), true, await page.textContent("#writingStatus"));
  await page.selectOption("#writingAction", "proofread");
  await page.locator("#writingGenerate").click();
  await page.waitForFunction(() => document.getElementById("writingStop").hidden, null, { timeout: 120_000 });
  assert.equal(await page.locator("#writingReview").isVisible(), true);
  console.log("Cached load and local inference passed with browser networking offline.");
  await page.locator("#writingReject").click();
  await context.setOffline(false);
  assert.equal(results.length, 8);
  assert.equal(results.filter(result => result.error).length, 0, "All eight generations must complete");
  assert.deepEqual(errors, []);
  assert.ok(requests.every(request => request.method === "GET" && request.body === null));
  console.log("Completed", results.length, "real generations. Offscreen-worker download traffic is outside this request collector; this is not a full network trace.");
} finally {
  await writeFile(path.join(artifacts, "writing-evaluation.json"), JSON.stringify({ model: "SmolLM3-3B-q4f16_1-MLC", results, requests, errors, networkCoverage: "Page/context collector excludes offscreen-worker download traffic; offline mode requested for generation/cache reload." }, null, 2));
  await page.screenshot({ path: path.join(artifacts, "writing-evaluation-final.png") }).catch(() => {});
  await context.close();
}
