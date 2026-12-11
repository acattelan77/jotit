// Copies the extension to a temporary folder with the real writing worker
// replaced by the deterministic fake, for browser checks of the writing UI.
import { cp, copyFile, mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export async function fakeWritingExtension(root) {
  const target = await mkdtemp(path.join(os.tmpdir(), "jotit-writing-ext-"));
  const skip = new Set(["node_modules", ".git", "artifacts", "docs", "design-system", "test"]);
  await cp(root, target, { recursive: true, filter: source => !skip.has(path.relative(root, source).split(path.sep)[0]) });
  await copyFile(path.join(root, "scripts/fixtures/fake-writing-worker.js"), path.join(target, "editor/dist/writing-worker.js"));
  return target;
}

// Runs in an extension page: talks to the fake worker through the same
// offscreen host and port the product uses.
export async function installFakeControls(page) {
  await page.evaluate(() => {
    window.fakeCall = (command, payload = {}) => new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ type: "WRITING_HOST_ENSURE" }, response => {
        if (!response?.ok) { reject(new Error(response?.error || "no host")); return; }
        const port = chrome.runtime.connect({ name: "jotit-writing" });
        port.onMessage.addListener(message => { if (message.id === 1) { port.disconnect(); resolve(message.result); } });
        port.postMessage({ id: 1, command, payload });
      });
    });
    window.offscreenOpen = async () => (await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] })).length > 0;
  });
}
