import { decodeFile, MAX_FILE_BYTES, sameBytes } from "./documents.mjs";

export async function inspectDisk(doc) {
  const handle = doc.handle, baseline = doc.baseline;
  if (!handle || !baseline) return { status: "unbacked", handle, baseline };
  try {
    if (await handle.queryPermission({ mode: "read" }) !== "granted") return { status: "permission", handle, baseline };
    const file = await handle.getFile();
    if (file.size > MAX_FILE_BYTES) return { status: "unsupported", message: "The disk file exceeds the 10 MiB editing limit.", handle, baseline };
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (sameBytes(bytes, baseline)) return { status: "unchanged", bytes, decoded: decodeFile(bytes), handle, baseline };
    try { return { status: "changed", bytes, decoded: decodeFile(bytes), handle, baseline }; }
    catch (error) { return { status: "unsupported", message: error.message, handle, baseline }; }
  } catch (error) {
    const status = error.name === "NotFoundError" ? "missing" : ["NotAllowedError", "SecurityError"].includes(error.name) ? "permission" : "error";
    return { status, message: error.message, handle, baseline };
  }
}

export function createDiskMonitor({ getDocuments, isBusy, onUpdate }) {
  const results = new Map();
  let running;
  return {
    get: id => results.get(id),
    forget(id) { results.delete(id); onUpdate(); },
    dismiss(id) { const result = results.get(id); if (result) result.dismissed = true; onUpdate(); },
    check(force = false) {
      if (running) return running;
      if (isBusy()) return Promise.resolve();
      running = (async () => {
        const documents = getDocuments();
        for (const id of results.keys()) if (!documents.some(doc => doc.id === id)) results.delete(id);
        for (const doc of documents) {
          if (!doc.handle) continue;
          const result = await inspectDisk(doc);
          // A Save/Save as or reload during I/O invalidates this observation.
          if (isBusy() || doc.handle !== result.handle || doc.baseline !== result.baseline || !getDocuments().includes(doc)) continue;
          const old = results.get(doc.id);
          if (!force && old?.dismissed && old.status === result.status &&
              (result.bytes && old.bytes ? sameBytes(result.bytes, old.bytes) : !result.bytes && !old.bytes)) result.dismissed = true;
          results.set(doc.id, result);
        }
        onUpdate();
      })().finally(() => { running = null; });
      return running;
    },
  };
}
