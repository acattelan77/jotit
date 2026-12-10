import { DEFAULT_EXCLUDES, compileSearch, directoryAccess, exclusions, listDirectory } from "./folder-files.mjs";
import { applyReplacement, restoreReplacement } from "./replacements.mjs";
import { decodeFile } from "./documents.mjs";
import { MergeView } from "@codemirror/merge";
import { EditorState } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import { rememberRecentFolder } from "./navigation.mjs";

export function createFolderWorkspace({ store, openFile, assertEditable, refreshDocument, withMutation, message }) {
  const $ = id => document.getElementById(id);
  let root = null, worker = null, timer, generation = 0, treeGeneration = 0, plan = null, applying = false, cancellation;
  let review;
  let indexWorker, indexTimer, indexReject, cachedIndex, indexEpoch = 0;
  function cancelIndex() {
    indexEpoch++;
    indexWorker?.terminate(); indexWorker = null; clearTimeout(indexTimer);
    indexReject?.(new DOMException("Quick Open closed.", "AbortError")); indexReject = null;
  }
  const options = () => ({ query: $("folderQuery").value, regex: $("folderRegex").checked,
    caseSensitive: $("folderCase").checked, filter: $("filenameFilter").value,
    excluded: $("excludedFolders").value, replacement: $("folderReplacement").value });
  function report(error) { if (error.name !== "AbortError") message(error.message, true); }
  function searchMode(show) {
    $("folderSearch").hidden = !show;
    $("fileTree").hidden = show;
    $("showFiles").setAttribute("aria-pressed", String(!show));
    $("showSearch").setAttribute("aria-pressed", String(show));
  }
  function cancelSearch(text = "Search canceled.") {
    generation++;
    worker?.terminate(); worker = null; clearTimeout(timer);
    $("cancelFolderSearch").hidden = true;
    $("searchFolder").disabled = false;
    $("previewReplacement").disabled = false;
    if (text) $("folderProgress").textContent = text;
  }
  async function renderDirectory(handle, parent, prefix, token) {
    try {
      const entries = await listDirectory(handle, exclusions($("excludedFolders").value));
      if (token !== treeGeneration) return;
      parent.replaceChildren();
      for (const { name, handle: child } of entries) {
        const path = prefix + name;
        if (child.kind === "directory") {
          const details = document.createElement("details"), summary = document.createElement("summary"), children = document.createElement("div");
          summary.textContent = name;
          details.append(summary, children);
          let loaded = false;
          details.addEventListener("toggle", () => {
            if (details.open && !loaded) { loaded = true; renderDirectory(child, children, path + "/", token); }
          });
          parent.append(details);
        } else if (!$("filenameFilter").value || path.toLowerCase().includes($("filenameFilter").value.toLowerCase())) {
          const button = document.createElement("button");
          button.textContent = name; button.title = path;
          button.onclick = () => openFile(child, { path }).catch(report);
          parent.append(button);
        }
      }
      if (!parent.childNodes.length) parent.textContent = "No matching files.";
    } catch (error) { if (token === treeGeneration) { parent.textContent = error.message; $("reconnectFolder").hidden = false; } }
  }
  async function refreshTree() {
    cancelIndex(); cachedIndex = null;
    const token = ++treeGeneration;
    if (root) await renderDirectory(root, $("fileTree"), "", token);
  }
  async function rememberFolder() {
    await store.saveFolder(root ? { handle: root, excluded: $("excludedFolders").value } : null);
  }
  async function selectFolder(selected, excluded = $("excludedFolders").value) {
    if (applying) throw new Error("Finish the replacement operation first.");
    await store.saveFolder({ handle: selected, excluded });
    cancelSearch(""); cancelIndex(); cachedIndex = null; root = selected; plan = null;
    $("excludedFolders").value = excluded;
    $("folderResults").replaceChildren(); searchMode(false);
    $("folderName").textContent = root.name;
    $("folderSidebar").hidden = false; $("reconnectFolder").hidden = true;
    await refreshTree();
    await store.saveRecentFolders(await rememberRecentFolder(await store.loadRecentFolders(), selected, excluded));
  }
  function startSearch(preview = false) {
    if (!root || applying) return;
    try { compileSearch(options()); } catch (error) { report(error); return; }
    cancelSearch("");
    plan = null;
    const job = generation;
    searchMode(true);
    $("folderResults").replaceChildren();
    $("folderProgress").textContent = preview ? "Preparing replacement preview…" : "Searching…";
    $("cancelFolderSearch").hidden = false;
    $("searchFolder").disabled = true;
    $("previewReplacement").disabled = true;
    try { worker = new Worker(chrome.runtime.getURL("editor/dist/folder-worker.js"), { type: "module" }); }
    catch (error) { cancelSearch("Search couldn't start."); report(error); return; }
    const watchdog = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { cancelSearch("Search stopped: a file or regular expression took too long. Narrow the search."); }, 8_000);
    };
    watchdog();
    worker.onerror = event => { if (job !== generation) return; cancelSearch("Search failed."); message(event.message || "Folder search failed.", true); };
    worker.onmessage = event => {
      if (job !== generation) return;
      watchdog();
      const data = event.data;
      if (data.type === "results") {
        const fragment = document.createDocumentFragment();
        for (const match of data.matches) {
          const button = document.createElement("button"), snippet = document.createElement("small");
          button.textContent = `${data.path}:${match.line}:${match.column}`;
          snippet.textContent = match.snippet;
          button.append(snippet);
          button.onclick = () => openFile(data.handle, { ...match, path: data.path }).catch(report);
          fragment.append(button);
        }
        $("folderResults").append(fragment);
      } else if (data.type === "progress") {
        $("folderProgress").textContent = `${data.stats.scanned} files searched · ${data.stats.matches} matches · ${data.stats.skipped} skipped`;
      } else if (data.type === "error") {
        cancelSearch("Search failed."); message(data.message, true);
      } else if (data.type === "done") {
        cancelSearch("");
        $("folderProgress").textContent = `${data.stats.scanned} files searched · ${data.stats.matches} matches · ${data.stats.skipped} skipped${data.stats.limited ? " · Scan limit reached; narrow the filter" : data.stats.matches > data.stats.resultCount ? " · First 2,000 matches shown" : ""}`;
        if (preview) {
          if (data.stats.limited) { message("Scan limit reached. Narrow the filename filter before replacing files.", true); return; }
          plan = { root, entries: data.entries };
          showPreview();
        }
      }
    };
    try { worker.postMessage({ root, options: options(), preview }); }
    catch (error) { cancelSearch("Search couldn't start."); report(error); }
  }
  function showPreview() {
    if (!plan?.entries.length) { message("No file contents would change."); return; }
    $("replacementSummary").textContent = `${plan.entries.length} files in “${root.name}”. Uncheck files you want to keep unchanged.`;
    $("replacementFiles").replaceChildren(...plan.entries.map(entry => {
      const row = document.createElement("div"), label = document.createElement("label"), check = document.createElement("input");
      row.className = "replacement-file";
      check.type = "checkbox"; check.checked = true; check.dataset.path = entry.path;
      label.append(check, ` ${entry.path} · ${entry.count} matches`);
      const snippets = document.createElement("div"); snippets.className = "replacement-snippets";
      const before = document.createElement("pre"), after = document.createElement("pre");
      before.textContent = `Before (excerpt)\n${entry.beforeSnippet}`;
      after.textContent = `After (excerpt)\n${entry.afterSnippet}`;
      const compare = document.createElement("button"); compare.textContent = "View full diff";
      compare.onclick = () => {
        $("replacementDiffTitle").textContent = entry.path;
        $("replacementDiffDialog").showModal();
        const config = bytes => ({ doc: decodeFile(bytes).text, extensions: [
          EditorView.cspNonce.of("jotit-codemirror"), EditorState.readOnly.of(true), EditorView.editable.of(false), lineNumbers(),
          EditorView.theme({}, { dark: matchMedia("(prefers-color-scheme: dark)").matches }),
        ] });
        review?.destroy();
        review = new MergeView({ parent: $("replacementDiff"), a: config(entry.before), b: config(entry.after),
          diffConfig: { scanLimit: 500, timeout: 1_000 } });
      };
      snippets.append(before, after); row.append(label, snippets, compare);
      return row;
    }));
    $("replacementDialog").showModal();
  }
  async function mutate(action) {
    applying = true; cancellation = new AbortController();
    cancelSearch("");
    $("cancelFolderSearch").hidden = false;
    $("cancelFolderSearch").textContent = "Stop after this file";
    $("folderSidebar").querySelectorAll("button,input").forEach(element => { if (element.id !== "cancelFolderSearch") element.disabled = true; });
    try { await withMutation(() => action(cancellation.signal)); }
    finally {
      applying = false; cancellation = null;
      $("folderSidebar").querySelectorAll("button,input").forEach(element => element.disabled = false);
      $("cancelFolderSearch").textContent = "Cancel";
      $("cancelFolderSearch").hidden = true;
      refreshTree();
    }
  }
  async function apply() {
    if (!plan || applying) return;
    const selected = new Set([...$("replacementFiles").querySelectorAll("input:checked")].map(input => input.dataset.path));
    const chosen = { root: plan.root, entries: plan.entries.filter(entry => selected.has(entry.path)) };
    if (!chosen.entries.length) { message("Select at least one file.", true); return; }
    // Start the permission request directly from the Apply button's activation.
    const permission = directoryAccess(chosen.root, "readwrite");
    permission.catch(() => {});
    $("replacementDialog").close();
    plan = null;
    try {
      await mutate(async signal => {
        await permission;
        const batch = await applyReplacement(chosen, { store, signal, assertEditable, onProgress: async entry => {
          $("folderProgress").textContent = `Replaced ${entry.path}`;
          await refreshDocument(entry);
        } });
        message(`Updated ${batch.entries.length} files. Originals are available in Recover replacements.`);
      });
    } catch (error) { report(error); }
  }
  async function showRecovery() {
    try {
      const batches = (await store.batches()).sort((a, b) => b.createdAt - a.createdAt);
      $("recoveryBatches").replaceChildren(...batches.map(batch => {
        const row = document.createElement("div"), heading = document.createElement("p"), restore = document.createElement("button");
        row.className = "recovery-batch";
        heading.textContent = `${new Date(batch.createdAt).toLocaleString()} · ${batch.root.name} · ${batch.entries.length} files · ${batch.status}`;
        row.append(heading);
        if (batch.status !== "restored") {
          restore.textContent = "Restore originals";
          restore.onclick = async () => {
            const permission = directoryAccess(batch.root, "readwrite");
            permission.catch(() => {});
            $("recoveryDialog").close();
            try {
              await mutate(async signal => {
                await permission;
                await restoreReplacement(batch, { store, signal, assertEditable, onProgress: refreshDocument });
                message("Original file contents restored.");
              });
            } catch (error) { report(error); }
          };
          row.append(restore);
        } else {
          const remove = document.createElement("button"); remove.textContent = "Delete restored backup";
          remove.onclick = async () => { try { await store.deleteBatch(batch.id); row.remove(); } catch (error) { report(error); } };
          row.append(remove);
        }
        return row;
      }));
      if (!batches.length) $("recoveryBatches").textContent = "No replacement backups yet.";
      $("recoveryDialog").showModal();
    } catch (error) { report(error); }
  }
  $("openFolder").onclick = async () => {
    if (applying) return;
    try {
      if (!window.showDirectoryPicker) throw new Error("Folder access is unavailable in this browser.");
      const selected = await window.showDirectoryPicker({ mode: "read" });
      await selectFolder(selected);
    } catch (error) { report(error); }
  };
  $("closeFolder").onclick = async () => {
    cancelSearch(""); cancelIndex(); cachedIndex = null; treeGeneration++; root = null; plan = null;
    $("folderSidebar").hidden = true; await rememberFolder().catch(report);
  };
  $("refreshFolder").onclick = () => refreshTree();
  $("reconnectFolder").onclick = async () => {
    try { await directoryAccess(root); $("reconnectFolder").hidden = true; await refreshTree(); } catch (error) { report(error); }
  };
  $("showFiles").onclick = () => searchMode(false);
  $("showSearch").onclick = () => searchMode(true);
  $("searchFolder").onclick = () => startSearch(false);
  $("previewReplacement").onclick = () => startSearch(true);
  $("cancelFolderSearch").onclick = () => { if (applying) cancellation?.abort(); else cancelSearch(); };
  $("cancelReplacementPreview").onclick = () => { $("replacementDialog").close(); plan = null; };
  $("applyReplacement").onclick = apply;
  $("recoverReplacements").onclick = showRecovery;
  $("openRecovery").onclick = showRecovery;
  $("closeRecovery").onclick = () => $("recoveryDialog").close();
  $("closeReplacementDiff").onclick = () => $("replacementDiffDialog").close();
  $("replacementDiffDialog").addEventListener("close", () => { review?.destroy(); review = null; });
  for (const id of ["folderQuery", "folderRegex", "folderCase", "filenameFilter", "excludedFolders", "folderReplacement"]) {
    $(id).addEventListener("input", () => {
      cancelSearch(""); plan = null;
      $("folderResults").replaceChildren();
      $("folderProgress").textContent = "Search settings changed. Run Search to refresh.";
      if (["filenameFilter", "excludedFolders"].includes(id)) refreshTree();
      if (id === "excludedFolders") rememberFolder().catch(report);
    });
  }
  return {
    cancelIndex,
    getRoot: () => root,
    async openRecent(entry) {
      await directoryAccess(entry.handle);
      await selectFolder(entry.handle, entry.excluded ?? DEFAULT_EXCLUDES);
    },
    async index() {
      if (!root) return { entries: [], hint: "Open a folder to search its filenames." };
      const source = root, epoch = indexEpoch;
      if (await source.queryPermission({ mode: "read" }) !== "granted") throw new Error("Reconnect the folder to search its filenames.");
      if (source !== root || epoch !== indexEpoch) throw new DOMException("Folder changed.", "AbortError");
      if (cachedIndex) return cachedIndex;
      cancelIndex();
      const job = indexEpoch;
      return new Promise((resolve, reject) => {
        indexReject = reject;
        const fail = error => { const callback = indexReject; indexReject = null; indexWorker?.terminate(); indexWorker = null; clearTimeout(indexTimer); callback?.(error); };
        try {
          indexWorker = new Worker(chrome.runtime.getURL("editor/dist/folder-worker.js"), { type: "module" });
          const watchdog = () => { clearTimeout(indexTimer); indexTimer = setTimeout(() => fail(new Error("Filename listing took too long. Refresh or open a smaller folder.")), 8_000); };
          watchdog();
          indexWorker.onerror = event => { if (job === indexEpoch) fail(new Error(event.message || "Couldn't list folder files.")); };
          indexWorker.onmessage = event => {
            if (job !== indexEpoch) return;
            watchdog();
            if (event.data.type === "error") fail(new Error(event.data.message));
            if (event.data.type === "done") {
              cachedIndex = { entries: event.data.entries, hint: event.data.limited ? "Folder listing limit reached · Some files are not listed" : `${root.name} · Refresh folder to discover new files` };
              indexReject = null; indexWorker.terminate(); indexWorker = null; clearTimeout(indexTimer); resolve(cachedIndex);
            }
          };
          indexWorker.postMessage({ action: "index", root, excluded: $("excludedFolders").value });
        } catch (error) { fail(error); }
      });
    },
    async restore() {
      cancelSearch(""); cancelIndex(); cachedIndex = null; treeGeneration++; root = null; plan = null;
      $("folderResults").replaceChildren(); $("fileTree").replaceChildren(); searchMode(false);
      $("folderSidebar").hidden = true; $("reconnectFolder").hidden = true;
      const saved = await store.loadFolder();
      if (!saved?.handle) return;
      root = saved.handle;
      $("excludedFolders").value = saved.excluded ?? DEFAULT_EXCLUDES;
      $("folderName").textContent = root.name; $("folderSidebar").hidden = false;
      if (await root.queryPermission({ mode: "read" }) === "granted") await refreshTree();
      else { $("fileTree").textContent = "Reconnect to browse this folder."; $("reconnectFolder").hidden = false; }
    },
  };
}
