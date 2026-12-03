const DB_NAME = "jotit-editor";

export function createEditorStore(indexedDB = globalThis.indexedDB) {
  let database;
  const savedBatches = new Set();
  const open = () => database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("state")) db.createObjectStore("state");
      if (!db.objectStoreNames.contains("inbox")) db.createObjectStore("inbox", { keyPath: "id" });
      if (!db.objectStoreNames.contains("batches")) db.createObjectStore("batches", { keyPath: "id" });
      if (!db.objectStoreNames.contains("batchProgress")) db.createObjectStore("batchProgress", { keyPath: "id" });
    };
    request.onerror = () => { database = null; reject(request.error); };
    request.onblocked = () => { database = null; reject(new Error("Editor storage is blocked. Close other Jot it editor tabs and retry.")); };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); database = null; };
      resolve(db);
    };
  });
  async function transaction(store, mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = action(tx.objectStore(store));
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error("Editor storage failed."));
    });
  }
  return {
    load: () => transaction("state", "readonly", store => store.get("session")),
    save: session => transaction("state", "readwrite", store => store.put(session, "session")),
    enqueue: payload => transaction("inbox", "readwrite", store => store.put(payload)),
    pending: () => transaction("inbox", "readonly", store => store.getAll()),
    acknowledge: id => transaction("inbox", "readwrite", store => store.delete(id)),
    loadFolder: () => transaction("state", "readonly", store => store.get("folder")),
    saveFolder: folder => transaction("state", "readwrite", store => store.put(folder, "folder")),
    loadRecentFolders: () => transaction("state", "readonly", store => store.get("recentFolders")),
    saveRecentFolders: recent => transaction("state", "readwrite", store => store.put(recent, "recentFolders")),
    async putBatch(batch) {
      // Original bytes are immutable and written once. Per-file intent and
      // completion updates only write small progress records, not 25 MiB again.
      if (!savedBatches.has(batch.id)) {
        const existing = await transaction("batches", "readonly", store => store.get(batch.id));
        if (!existing) await transaction("batches", "readwrite", store => store.put(batch));
        savedBatches.add(batch.id);
      }
      await transaction("batchProgress", "readwrite", store => store.put({ id: batch.id,
        status: batch.status, statuses: (batch.entries || []).map(entry => entry.status) }));
    },
    async batches() {
      const originals = await transaction("batches", "readonly", store => store.getAll());
      const progress = new Map((await transaction("batchProgress", "readonly", store => store.getAll())).map(item => [item.id, item]));
      return originals.map(batch => ({ ...batch, status: progress.get(batch.id)?.status || batch.status,
        entries: (batch.entries || []).map((entry, index) => ({ ...entry, status: progress.get(batch.id)?.statuses[index] || entry.status })) }));
    },
    async deleteBatch(id) {
      const db = await open();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(["batches", "batchProgress"], "readwrite");
        tx.objectStore("batches").delete(id); tx.objectStore("batchProgress").delete(id);
        tx.oncomplete = resolve; tx.onabort = tx.onerror = () => reject(tx.error);
      });
      savedBatches.delete(id);
    },
  };
}

// Snapshot at enqueue time and keep writes ordered, including after a failed write.
export function createSessionWriter(store) {
  let queue = Promise.resolve();
  return session => {
    const snapshot = structuredClone(session);
    queue = queue.catch(() => {}).then(() => store.save(snapshot));
    return queue;
  };
}
