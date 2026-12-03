const DB_NAME = "jotit-editor";

export function createEditorStore(indexedDB = globalThis.indexedDB) {
  let database;
  const open = () => database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("state");
      request.result.createObjectStore("inbox", { keyPath: "id" });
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
