import { validateProjectCatalog, validateProjectSession, projectSessionKey, activeProjectFolder } from "../lib/editor-projects.mjs";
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
  async function projectTransaction(action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("state", "readwrite"), state = tx.objectStore("state");
      let result, failure;
      const request = state.get("projects");
      request.onsuccess = () => {
        try { action(state, validateProjectCatalog(request.result), value => { result = value; }, error => { failure = error; tx.abort(); }); }
        catch (error) { failure = error; tx.abort(); }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () => reject(failure || tx.error || new Error("Couldn't save project data."));
    });
  }
  const loadProjects = () => transaction("state", "readonly", state => state.get("projects"));
  async function saveFolder(folder) {
    const initial = await loadProjects();
    if (!initial) return transaction("state", "readwrite", state => state.put(folder, "folder"));
    const catalog = validateProjectCatalog(initial), item = catalog.items.find(item => item.id === catalog.activeId);
    let known;
    if (item && folder) for (const entry of item.folders) {
      try { if (entry.id === folder.id || await entry.handle.isSameEntry(folder.handle)) { known = entry.id; break; } } catch {}
    }
    return projectTransaction((state, current) => {
      if (current.activeId !== catalog.activeId) throw new Error("The project changed while selecting a folder. Retry in the current project.");
      const project = current.items.find(item => item.id === current.activeId);
      if (project) {
        if (folder) {
          const entry = { id: known || crypto.randomUUID(), handle: folder.handle, excluded: folder.excluded || "" };
          project.folders = project.folders.filter(item => item.id !== entry.id).concat(entry);
          project.activeFolderId = entry.id;
        } else project.activeFolderId = null;
        validateProjectCatalog(current);
      }
      state.put(folder, "folder"); state.put(folder, `project-folder:${current.activeId || "loose"}`); state.put(current, "projects");
    });
  }
  return {
    load: () => transaction("state", "readonly", store => store.get("session")),
    save: session => projectTransaction((state, catalog) => {
      const id = session.projectId ?? null;
      if (catalog.activeId !== id) throw new Error("The workspace changed before this save. Existing project data was kept.");
      if (id !== null && !catalog.items.some(item => item.id === id)) throw new Error("The project no longer exists. Your editor contents are kept.");
      if (id !== null) validateProjectSession(session);
      state.put(session, "session"); state.put(session, projectSessionKey(id));
      catalog.activeId = id; state.put(catalog, "projects");
    }),
    enqueue: payload => transaction("inbox", "readwrite", store => store.put(payload)),
    pending: () => transaction("inbox", "readonly", store => store.getAll()),
    acknowledge: id => transaction("inbox", "readwrite", store => store.delete(id)),
    loadFolder: () => transaction("state", "readonly", store => store.get("folder")),
    saveFolder,
    loadRecentFolders: () => transaction("state", "readonly", store => store.get("recentFolders")),
    saveRecentFolders: recent => transaction("state", "readwrite", store => store.put(recent, "recentFolders")),
    loadSnippets: () => transaction("state", "readonly", store => store.get("snippets")),
    saveSnippets: value => transaction("state", "readwrite", store => store.put(value, "snippets")),
    loadMacros: () => transaction("state", "readonly", store => store.get("macros")),
    saveMacros: value => transaction("state", "readwrite", store => store.put(value, "macros")),
    loadProjects,
    loadProjectSession: id => transaction("state", "readonly", state => state.get(projectSessionKey(id))),
    saveProject: (project, session) => projectTransaction((state, catalog) => {
      const previous = catalog.items.find(item => item.id === project.id);
      catalog.items = catalog.items.filter(item => item.id !== project.id).concat(project);
      validateProjectCatalog(catalog);
      if (session) state.put(validateProjectSession({ ...session, projectId: project.id }), projectSessionKey(project.id));
      if (catalog.activeId === project.id && previous?.activeFolderId !== project.activeFolderId) {
        const folder = activeProjectFolder(project); state.put(folder, "folder"); state.put(folder, `project-folder:${project.id}`);
      }
      state.put(catalog, "projects");
    }),
    switchProject: (id, previousSession) => projectTransaction((state, catalog, finish, fail) => {
      const project = id === null ? null : catalog.items.find(item => item.id === id);
      if (id !== null && !project) throw new Error("This project no longer exists.");
      validateProjectSession(previousSession);
      state.put(previousSession, projectSessionKey(previousSession.projectId ?? null));
      const previousFolder = state.get("folder");
      previousFolder.onsuccess = () => state.put(previousFolder.result || null, `project-folder:${previousSession.projectId || "loose"}`);
      const request = state.get(projectSessionKey(id));
      request.onsuccess = () => {
        try {
          const session = { ...validateProjectSession(request.result), projectId: id };
          const folderRequest = state.get(`project-folder:${id || "loose"}`);
          folderRequest.onsuccess = () => {
            try {
              const folder = project ? activeProjectFolder(project) : folderRequest.result || null;
              catalog.activeId = id; state.put(catalog, "projects"); state.put(session, "session"); state.put(folder, "folder");
              finish({ session, folder, catalog });
            } catch (error) { fail(error); }
          };
        } catch (error) { fail(error); }
      };
    }),
    deleteProject: id => projectTransaction((state, catalog) => {
      if (catalog.activeId === id) throw new Error("Open another workspace before deleting this project.");
      catalog.items = catalog.items.filter(item => item.id !== id);
      state.put(catalog, "projects"); state.delete(projectSessionKey(id)); state.delete(`project-folder:${id}`);
    }),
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
