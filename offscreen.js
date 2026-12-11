// Offscreen host for the local writing model (ADR-0030). One worker, one
// model in GPU memory, shared by the side panel, the editor and right-click
// commands. Pages connect with a runtime port; this document only relays the
// worker protocol and never stores or sends text anywhere else.
const PORT_NAME = "jotit-writing";
const STOPPED = "Local model stopped. Your text is unchanged.";
const extensionOrigin = chrome.runtime.getURL("");
let worker = null, sequence = 0;
const pending = new Map(); // worker request id -> { port, id }

const send = (port, message) => {
  try {
    port.postMessage(message);
  } catch {}
};

function stopWorker() {
  worker?.terminate();
  worker = null;
  for (const { port, id } of pending.values()) {
    send(port, { id, error: STOPPED });
  }
  pending.clear();
}

function ensureWorker() {
  if (worker) return worker;
  worker = new Worker("./editor/dist/writing-worker.js", { type: "module" });
  worker.addEventListener("message", ({ data }) => {
    const request = pending.get(data?.id);
    if (!request) return;
    if (data.progress) {
      send(request.port, { id: request.id, progress: data.progress });
      return;
    }
    pending.delete(data.id);
    send(request.port, data.error
      ? { id: request.id, error: data.error }
      : { id: request.id, result: data.result });
  });
  worker.addEventListener("error", stopWorker);
  worker.addEventListener("messageerror", stopWorker);
  return worker;
}

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== PORT_NAME) return;
  // Only the extension's own pages, never content scripts on web pages.
  if (port.sender?.id !== chrome.runtime.id ||
      !String(port.sender?.url || "").startsWith(extensionOrigin)) {
    port.disconnect();
    return;
  }
  port.onMessage.addListener(message => {
    if (!message || typeof message !== "object" || !Number.isInteger(message.id)) return;
    if (message.command === "stop") {
      stopWorker();
      return;
    }
    const id = ++sequence;
    pending.set(id, { port, id: message.id });
    ensureWorker().postMessage({ id, command: message.command, payload: message.payload || {} });
  });
  port.onDisconnect.addListener(() => {
    // The page went away: its answers have nowhere to go. Work already
    // running finishes in the worker, which stays loaded for other pages.
    for (const [id, request] of pending) {
      if (request.port === port) pending.delete(id);
    }
  });
});
