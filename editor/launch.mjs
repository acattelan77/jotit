import { createEditorStore } from "./storage.mjs";

export async function openEditor(payload) {
  if (payload) {
    await createEditorStore().enqueue({ ...payload, id: crypto.randomUUID() });
  }
  // The workspace drains the durable inbox on focus. The launch lock avoids
  // opening two workspaces from simultaneous side-panel clicks.
  return navigator.locks.request("jotit-editor-launch", async () => {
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
}
