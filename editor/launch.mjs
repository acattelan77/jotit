import { createEditorStore } from "./storage.mjs";

export async function openEditor(payload, { waitForImport = false } = {}) {
  const store = createEditorStore();
  let incomingId;
  if (payload) {
    incomingId = crypto.randomUUID();
    await store.enqueue({ ...payload, id: incomingId });
  }
  // The workspace drains the durable inbox on focus. The launch lock avoids
  // opening two workspaces from simultaneous side-panel clicks.
  await navigator.locks.request("jotit-editor-launch", async () => {
    const url = chrome.runtime.getURL("editor.html");
    const tabs = await chrome.tabs.query({});
    const existing = tabs.find(tab => tab.url?.split("#")[0] === url);
    if (existing) {
      await chrome.tabs.update(existing.id, { active: true });
      await chrome.windows.update(existing.windowId, { focused: true });
      await chrome.runtime.sendMessage({ type: "EDITOR_INBOX_READY" }).catch(() => {});
      return;
    }
    await chrome.tabs.create({ url });
  });
  if (waitForImport && incomingId) {
    const deadline = Date.now() + 15_000;
    while ((await store.pending()).some(item => item.id === incomingId)) {
      if (Date.now() > deadline) throw new Error("The editor hasn't finished opening this note. Your sidebar is kept open; try again.");
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
}
