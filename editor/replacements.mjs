import { sameBytes } from "./documents.mjs";
import { MAX_PREVIEW_BYTES } from "./folder-files.mjs";

async function contents(handle, expected) {
  const file = await handle.getFile();
  if (file.size !== expected.length) return false;
  return sameBytes(new Uint8Array(await file.arrayBuffer()), expected);
}
async function writeBytes(handle, bytes) {
  const stream = await handle.createWritable();
  try { await stream.write(bytes); await stream.close(); }
  catch (error) { await stream.abort().catch(() => {}); throw error; }
}
function checkCancelled(signal) {
  if (signal?.aborted) throw new DOMException("Replacement stopped. Completed files can be restored from recovery.", "AbortError");
}

export async function applyReplacement({ root, entries }, { store, assertEditable = async () => {}, onProgress = () => {}, signal } = {}) {
  if (!entries.length) throw new Error("Select at least one file.");
  if (entries.length > 500 || entries.reduce((sum, item) => sum + item.before.length + item.after.length, 0) > MAX_PREVIEW_BYTES) throw new Error("Replacement exceeds the preview limit.");
  // Preflight every target before the first write. Permissions are obtained by
  // the caller directly from the Apply click, before reaching this function.
  for (const entry of entries) {
    checkCancelled(signal);
    await assertEditable(entry.handle);
    if (!await contents(entry.handle, entry.before)) throw new Error(`${entry.path} changed since the preview. Preview again before applying.`);
  }
  const batch = { id: crypto.randomUUID(), createdAt: Date.now(), root, status: "prepared",
    entries: entries.map(({ beforeSnippet, afterSnippet, ...entry }) => ({ ...entry, status: "pending" })) };
  await store.putBatch(batch); // A quota/storage failure here guarantees zero file writes.
  try {
    for (const entry of batch.entries) {
      checkCancelled(signal);
      await assertEditable(entry.handle);
      if (!await contents(entry.handle, entry.before)) throw new Error(`${entry.path} changed before writing; replacement stopped.`);
      entry.status = "writing";
      await store.putBatch(batch); // Durable intent also covers tab/browser shutdown during a write.
      await writeBytes(entry.handle, entry.after);
      entry.status = "applied";
      await store.putBatch(batch);
      await onProgress(entry);
    }
    batch.status = "applied";
    await store.putBatch(batch);
    return batch;
  } catch (error) {
    batch.status = "incomplete";
    await store.putBatch(batch).catch(() => {});
    throw new Error(`${error.message} Open Recover replacements to restore completed changes.`, { cause: error });
  }
}

export async function restoreReplacement(batch, { store, assertEditable = async () => {}, onProgress = () => {}, signal } = {}) {
  const restore = [];
  for (const entry of batch.entries) {
    checkCancelled(signal);
    if (entry.status === "pending" || entry.status === "restored") continue;
    await assertEditable(entry.handle);
    if (await contents(entry.handle, entry.before)) continue;
    if (!await contents(entry.handle, entry.after)) throw new Error(`${entry.path} changed after replacement. Recovery stopped without overwriting it.`);
    restore.push(entry);
  }
  for (const entry of restore) {
    checkCancelled(signal);
    if (!await contents(entry.handle, entry.after)) throw new Error(`${entry.path} changed before recovery. Recovery stopped.`);
    await writeBytes(entry.handle, entry.before);
    entry.status = "restored";
    await store.putBatch(batch);
    await onProgress({ ...entry, after: entry.before });
  }
  batch.status = "restored";
  await store.putBatch(batch);
  return batch;
}
