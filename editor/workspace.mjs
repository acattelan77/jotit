import { Compartment, EditorSelection, EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter,
  drawSelection, rectangularSelection, dropCursor } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab, isolateHistory } from "@codemirror/commands";
import { bracketMatching, defaultHighlightStyle, foldGutter, foldKeymap, indentOnInput,
  indentUnit, syntaxHighlighting } from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap } from "@codemirror/autocomplete";
import { openSearchPanel, searchKeymap, highlightSelectionMatches, gotoLine } from "@codemirror/search";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { yaml } from "@codemirror/lang-yaml";
import { oneDarkHighlightStyle } from "@codemirror/theme-one-dark";
import { MergeView } from "@codemirror/merge";
import { createDocument, decodeFile, encodeFile, ensureWriteAccess, isDirty,
  LANGUAGES, MAX_FILE_BYTES, readHandle, writeDocument } from "./documents.mjs";
import { createEditorStore, createSessionWriter } from "./storage.mjs";
import { createFolderWorkspace } from "./folder-workspace.mjs";
import { transformText } from "./text-tools.mjs";

const $ = id => document.getElementById(id);
const store = createEditorStore();
const writeSession = createSessionWriter(store);
const languageConfig = new Compartment(), wrapping = new Compartment(), indentation = new Compartment();
const appearance = new Compartment();
const editability = new Compartment();
const colorScheme = matchMedia("(prefers-color-scheme: dark)");
const appearanceExtensions = () => colorScheme.matches
  ? [EditorView.theme({}, { dark: true }), syntaxHighlighting(oneDarkHighlightStyle)]
  : syntaxHighlighting(defaultHighlightStyle);
const states = new Map();
let documents = [], activeId, view, saveTimer, busy = false, inboxQueue = Promise.resolve();
let revision = 0, persistedRevision = -1;
let closing = false;
let primaryView, secondaryView, primaryId, secondaryId = null, mergeView, mutating = false;
const paneDocuments = new WeakMap();

const current = () => documents.find(doc => doc.id === activeId);
function message(text, error = false) {
  $("message").textContent = text;
  $("message").hidden = !text;
  $("message").classList.toggle("error", error);
}
function captureView(candidate) {
  const doc = documents.find(item => item.id === paneDocuments.get(candidate));
  if (!doc || !candidate) return;
  states.set(doc.id, candidate.state);
  doc.text = candidate.state.doc.toString();
  doc.selection = candidate.state.selection.toJSON();
  doc.scrollTop = candidate.scrollDOM.scrollTop;
  doc.scrollLeft = candidate.scrollDOM.scrollLeft;
}
function capture() { if (primaryView) captureView(primaryView); if (secondaryView) captureView(secondaryView); }
function restoreScroll(doc, candidate = view) {
  const { scrollTop = 0, scrollLeft = 0 } = doc;
  // Restore after CodeMirror measures the now-visible editor and its virtual
  // document height. Assigning scrollTop while the workspace is hidden loses it.
  candidate.requestMeasure({
    key: "document-scroll",
    read: () => null,
    write: () => {
      if (paneDocuments.get(candidate) === doc.id) {
        candidate.scrollDOM.scrollTop = scrollTop;
        candidate.scrollDOM.scrollLeft = scrollLeft;
      }
    },
  });
}
async function persist() {
  if (closing) return false;
  clearTimeout(saveTimer);
  capture();
  const version = revision;
  try {
    await writeSession({ version: 1, documents, activeId, primaryId, secondaryId });
    persistedRevision = Math.max(version, persistedRevision);
    if (version === revision) $("recoveryStatus").textContent = "Saved locally for recovery";
    return true;
  } catch (error) {
    $("recoveryStatus").textContent = "Recovery save failed";
    message(`Couldn't save recovery data: ${error.message}. Keep this tab open and save your files.`, true);
    return false;
  }
}
function scheduleRecovery() {
  revision++;
  $("recoveryStatus").textContent = "Saving recovery copy…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 200);
}
function languageExtension(language) {
  return ({ javascript: () => javascript({ jsx: true }), typescript: () => javascript({ typescript: true, jsx: true }),
    json, html, css, markdown, python, sql, yaml })[language]?.() || [];
}
function newScratch() {
  let number = 1;
  while (documents.some(doc => doc.name === `Untitled ${number}.txt`)) number++;
  return createDocument({ name: `Untitled ${number}.txt` });
}
function makeState(doc) {
  const extensions = [
    EditorView.cspNonce.of("jotit-codemirror"),
    lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), drawSelection(),
    rectangularSelection(), dropCursor(), history(), foldGutter(), indentOnInput(),
    bracketMatching(), closeBrackets(), autocompletion(), highlightSelectionMatches(),
    appearance.of(appearanceExtensions()),
    editability.of([]),
    EditorState.allowMultipleSelections.of(true),
    languageConfig.of(languageExtension(doc.language)),
    wrapping.of(doc.wrap ? EditorView.lineWrapping : []),
    indentation.of(indentUnit.of(doc.indent === "tab" ? "\t" : " ".repeat(Number(doc.indent) || 2))),
    EditorView.contentAttributes.of({ "aria-label": "Text editor", spellcheck: "false" }),
    keymap.of([{ key: "Mod-s", run: () => { run(() => saveFile(false)); return true; } },
      ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap,
      ...foldKeymap, ...completionKeymap, indentWithTab]),
    EditorView.updateListener.of(update => {
      if (update.docChanged || update.selectionSet) {
        captureView(update.view);
        updateStatus();
        scheduleRecovery();
      }
    }),
    EditorView.theme({
      "&": { color: "var(--text)", backgroundColor: "var(--surface)" },
      ".cm-gutters": { backgroundColor: "var(--bg)", color: "var(--muted)", borderColor: "var(--border)" },
      ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--tonal)" },
      ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--text)" },
      "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "var(--tonal)" },
      ".cm-panels, .cm-tooltip": { color: "var(--text)", backgroundColor: "var(--bg)" },
    }),
  ];
  let selection;
  try {
    if (doc.selection) selection = EditorSelection.fromJSON(doc.selection);
    if (selection?.ranges.some(range => range.to > doc.text.length)) selection = undefined;
  } catch { selection = undefined; }
  return EditorState.create({ doc: doc.text, selection, extensions });
}
function updateStatus() {
  const doc = current();
  if (!doc) return;
  document.title = `${isDirty(doc) ? "● " : ""}${doc.name} — Jot it!`;
  $("fileStatus").textContent = doc.handle ? (isDirty(doc) ? "Unsaved file changes" : "Saved to file") : "Not saved to a file";
  $("encoding").textContent = `UTF-8${doc.bom ? " BOM" : ""} · ${doc.eol}`;
  $("language").value = doc.language;
  $("indent").value = doc.indent;
  $("wrap").setAttribute("aria-pressed", String(doc.wrap));
  const selection = view.state.selection.main;
  const line = view.state.doc.lineAt(selection.head);
  $("position").textContent = `Ln ${line.number}, Col ${selection.head - line.from + 1}${selection.empty ? "" : ` · ${selection.to - selection.from} selected`}`;
  $("createNote").disabled = busy || view.state.selection.ranges.every(range => range.empty);
  for (const item of documents) {
    const tab = document.getElementById(`tab-${item.id}`);
    if (tab) tab.textContent = `${isDirty(item) ? "● " : ""}${item.name}`;
  }
}
function renderTabs() {
  $("tabs").replaceChildren(...documents.map(doc => {
    const wrapper = document.createElement("div");
    wrapper.className = "document-tab";
    const tab = document.createElement("button");
    tab.id = `tab-${doc.id}`;
    tab.role = "tab";
    tab.setAttribute("aria-selected", String(doc.id === activeId));
    tab.setAttribute("aria-controls", "editor");
    tab.tabIndex = doc.id === activeId ? 0 : -1;
    tab.title = doc.relativePath || doc.name;
    tab.onclick = () => activate(doc.id);
    tab.onkeydown = event => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const index = documents.indexOf(doc);
      const next = event.key === "Home" ? 0 : event.key === "End" ? documents.length - 1
        : (index + (event.key === "ArrowLeft" ? -1 : 1) + documents.length) % documents.length;
      activate(documents[next].id);
      document.getElementById(`tab-${activeId}`).focus();
    };
    const close = document.createElement("button");
    close.textContent = "×";
    close.className = "close";
    close.setAttribute("aria-label", `Close ${doc.name}`);
    close.disabled = busy || mutating;
    close.onclick = () => run(() => closeDocument(doc));
    wrapper.append(tab, close);
    return wrapper;
  }));
  $("editor").setAttribute("aria-labelledby", `tab-${primaryId}`);
  if (secondaryId) $("secondaryEditor").setAttribute("aria-labelledby", `tab-${secondaryId}`);
  $("primaryLabel").textContent = `${secondaryId ? "Left pane · " : ""}${documents.find(doc => doc.id === primaryId)?.name || ""}`;
  $("secondaryDocument").replaceChildren(...documents.filter(doc => doc.id !== primaryId).map(doc => new Option(doc.name, doc.id, false, doc.id === secondaryId)));
  $("secondaryPane").hidden = !secondaryId;
  $("toggleSplit").setAttribute("aria-pressed", String(Boolean(secondaryId)));
  updateStatus();
}
function paneState(doc) {
  const saved = states.get(doc.id);
  return saved ? saved.update({ effects: [appearance.reconfigure(appearanceExtensions()), editability.reconfigure([])] }).state : makeState(doc);
}
function createPane(parent, id) {
  const candidate = new EditorView({ parent, state: paneState(documents.find(doc => doc.id === id)) });
  paneDocuments.set(candidate, id);
  candidate.scrollDOM.addEventListener("scroll", scheduleRecovery, { passive: true });
  candidate.dom.addEventListener("focusin", () => {
    if (mutating || (view === candidate && activeId === paneDocuments.get(candidate))) return;
    view = candidate; activeId = paneDocuments.get(candidate); renderTabs(); scheduleRecovery();
  });
  return candidate;
}
function closeComparison() {
  mergeView?.destroy(); mergeView = null;
  $("comparison").hidden = true; $("editorRow").hidden = false;
}
function activate(id) {
  if (mutating) return;
  closeComparison();
  capture();
  activeId = id;
  if (id === primaryId) view = primaryView;
  else if (id === secondaryId) view = secondaryView;
  else if (view === secondaryView) secondaryId = id;
  else primaryId = id;
  const doc = current();
  paneDocuments.set(view, id);
  view.setState(paneState(doc));
  restoreScroll(doc);
  renderTabs();
  view.focus();
  scheduleRecovery();
}
function addDocument(doc) {
  documents.push(doc);
  activate(doc.id);
}
async function run(action, rethrow = false) {
  if (busy) { if (rethrow) throw new Error("Finish the current file operation first."); return; }
  busy = true;
  for (const id of ["openFile", "saveFile", "saveAs", "newDocument", "createNote"]) $(id).disabled = true;
  document.querySelectorAll(".close").forEach(button => button.disabled = true);
  try { return await action(); }
  catch (error) { if (rethrow) throw error; if (error.name !== "AbortError") message(error.message || "This action failed. Your document is still open.", true); }
  finally {
    busy = false;
    for (const id of ["openFile", "saveFile", "saveAs", "newDocument"]) $(id).disabled = false;
    document.querySelectorAll(".close").forEach(button => button.disabled = false);
    updateStatus();
    drainInbox();
  }
}
async function closeDocument(doc) {
  capture();
  if (isDirty(doc) && (doc.text || doc.savedText !== null)) {
    $("closeDescription").textContent = `“${doc.name}” has changes that are not saved to a file. Closing discards its recovery copy. Save it first if you want to keep it.`;
    const result = await new Promise(resolve => {
      $("closeDialog").addEventListener("close", () => resolve($("closeDialog").returnValue), { once: true });
      $("closeDialog").showModal();
    });
    if (result !== "discard") return;
  }
  const index = documents.indexOf(doc);
  const nextDocuments = documents.filter(item => item !== doc);
  if (!nextDocuments.length) nextDocuments.push(newScratch());
  let nextActive = activeId === doc.id ? nextDocuments[Math.min(index, nextDocuments.length - 1)].id : activeId;
  const nextPrimary = nextDocuments.some(item => item.id === primaryId) ? primaryId : nextActive;
  const nextSecondary = nextDocuments.some(item => item.id === secondaryId) && secondaryId !== nextPrimary ? secondaryId : null;
  if (nextActive !== nextPrimary && nextActive !== nextSecondary) nextActive = nextPrimary;
  clearTimeout(saveTimer);
  closing = true;
  primaryView.dom.inert = true;
  if (secondaryView) secondaryView.dom.inert = true;
  revision++;
  try {
    // Commit the proposed session before discarding anything from the live UI.
    await writeSession({ version: 1, documents: nextDocuments, activeId: nextActive, primaryId: nextPrimary, secondaryId: nextSecondary });
    documents = nextDocuments;
    activeId = nextActive;
    primaryId = nextPrimary; secondaryId = nextSecondary;
    persistedRevision = revision;
    $("recoveryStatus").textContent = "Saved locally for recovery";
  } catch (error) {
    message(`Couldn't update recovery data: ${error.message}. Document kept open.`, true);
    return;
  } finally { closing = false; primaryView.dom.inert = false; if (secondaryView) secondaryView.dom.inert = false; }
  states.delete(doc.id);
  closeComparison();
  paneDocuments.set(primaryView, primaryId); primaryView.setState(paneState(documents.find(item => item.id === primaryId)));
  if (secondaryId) { paneDocuments.set(secondaryView, secondaryId); secondaryView.setState(paneState(documents.find(item => item.id === secondaryId))); }
  else { secondaryView?.destroy(); secondaryView = null; }
  view = activeId === secondaryId ? secondaryView : primaryView;
  if (activeId !== primaryId && activeId !== secondaryId) { activeId = primaryId; view = primaryView; }
  restoreScroll(current());
  renderTabs();
  view.focus();
}
async function openFiles() {
  if (!window.showOpenFilePicker) { $("fileInput").click(); return; }
  const handles = await window.showOpenFilePicker({ multiple: true });
  for (const handle of handles) {
    try {
      await openHandle(handle);
    } catch (error) { message(`Couldn't open ${handle.name}: ${error.message}`, true); }
  }
  await persist();
}
async function openHandle(handle, match) {
  let doc;
  for (const existing of documents) if (existing.handle && await handle.isSameEntry(existing.handle)) { doc = existing; break; }
  if (doc) activate(doc.id);
  else { doc = await readHandle(handle); doc.relativePath = match?.path; addDocument(doc); }
  if (match?.from !== undefined) {
    const position = Math.min(match.from, view.state.doc.length);
    view.dispatch({ selection: { anchor: position, head: Math.min(match.to ?? position, view.state.doc.length) }, effects: EditorView.scrollIntoView(position, { y: "center" }) });
  }
  await persist();
}
async function saveFile(saveAs) {
  closeComparison();
  capture();
  const doc = current();
  let handle = doc.handle;
  if (saveAs || !handle) {
    if (!window.showSaveFilePicker) {
      downloadCopy(doc);
      return;
    }
    handle = await window.showSaveFilePicker({ suggestedName: doc.name });
  }
  // Request permission before any unrelated asynchronous work loses activation.
  await ensureWriteAccess(handle);
  let sameEntry = false;
  if (doc.handle) sameEntry = await handle.isSameEntry(doc.handle);
  // Save As must not overwrite another open document's backing file.
  for (const other of documents) {
    if (other !== doc && other.handle && await handle.isSameEntry(other.handle)) {
      throw new Error("That file is already open in another document tab. Choose a different name.");
    }
  }
  await writeDocument(doc, handle, { checkConflict: sameEntry });
  revision++;
  renderTabs();
  const recovered = await persist();
  if (recovered) message(`Saved ${doc.name} to file.`);
}
function downloadCopy(doc) {
  const url = URL.createObjectURL(new Blob([encodeFile(doc)], { type: "text/plain" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = doc.name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  message("Downloaded a copy. The editor is not connected to that file; use Save as to download later changes.");
}
function drainInbox() {
  if (busy) return Promise.resolve();
  inboxQueue = inboxQueue.catch(() => {}).then(async () => {
    for (const payload of await store.pending()) {
      if (busy) return;
      // If the previous acknowledgement failed, the durable source ID prevents duplicates.
      if (!documents.some(doc => doc.sourceId === payload.id)) {
        addDocument(createDocument({ name: payload.name || "Note.md", text: payload.text || "", sourceId: payload.id }));
      }
      if (await persist()) await store.acknowledge(payload.id);
    }
  });
  return inboxQueue.catch(error => message(`Couldn't open incoming text: ${error.message}`, true));
}
async function selectionToNote() {
  const text = view.state.selection.ranges.map(range => view.state.sliceDoc(range.from, range.to)).filter(Boolean).join("\n");
  if (!text) return;
  const title = current().name.replace(/\.[^.]+$/, "");
  const now = new Date();
  const entry = {
    id: crypto.randomUUID(), title, notes: text, meetingDate: new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16),
    pageHistory: [], createdAt: now.getTime(), updatedAt: now.getTime(),
  };
  await window.NoteLibrary.putEntry(entry);
  message(`Created “${title}” in your note library. Open Notes → Library to view it.`);
}
function toggleSplit() {
  if (mutating) return;
  closeComparison(); capture();
  if (secondaryView) {
    if (view === secondaryView) { view = primaryView; activeId = primaryId; }
    secondaryView.destroy(); secondaryView = null; secondaryId = null;
  } else {
    let doc = documents.find(item => item.id !== primaryId);
    if (!doc) { doc = newScratch(); documents.push(doc); }
    secondaryId = doc.id;
    secondaryView = createPane($("secondaryEditor"), secondaryId);
    $("secondaryPane").hidden = false;
    restoreScroll(doc, secondaryView);
  }
  renderTabs(); scheduleRecovery();
}
function showComparison() {
  if (documents.length < 2) { message("Open at least two documents to compare."); return; }
  capture();
  $("compareLeft").replaceChildren(...documents.map(doc => new Option(doc.name, doc.id, false, doc.id === activeId)));
  const other = documents.find(doc => doc.id !== activeId);
  $("compareRight").replaceChildren(...documents.map(doc => new Option(doc.name, doc.id, false, doc.id === other.id)));
  renderComparison();
}
function renderComparison() {
  const left = documents.find(doc => doc.id === $("compareLeft").value);
  const right = documents.find(doc => doc.id === $("compareRight").value);
  if (!left || !right) return;
  mergeView?.destroy();
  $("comparison").hidden = false; $("editorRow").hidden = true;
  const config = doc => ({ doc: doc.text, extensions: [EditorView.cspNonce.of("jotit-codemirror"),
    EditorState.readOnly.of(true), EditorView.editable.of(false), lineNumbers(),
    languageExtension(doc.language), ...[appearanceExtensions()].flat(),
    EditorView.contentAttributes.of({ "aria-label": `Compare ${doc.name} (read only)` })] });
  mergeView = new MergeView({ parent: $("mergeView"), a: config(left), b: config(right),
    highlightChanges: true, gutter: true, diffConfig: { scanLimit: 500, timeout: 1_000 } });
}
function applyTool() {
  if (mutating) return;
  closeComparison();
  const action = $("textTool").value;
  if (!action) { message("Choose a text tool first."); return; }
  const doc = view.state.doc;
  let ranges = view.state.selection.ranges.filter(range => !range.empty).map(range => ({ from: range.from, to: range.to }));
  if (!ranges.length) ranges = [{ from: 0, to: doc.length }];
  if (["sort", "deduplicate", "trim"].includes(action)) ranges = ranges.map(range => ({ from: doc.lineAt(range.from).from, to: doc.lineAt(Math.max(range.from, range.to - 1)).to }));
  ranges.sort((a, b) => a.from - b.from);
  const merged = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.from <= last.to) last.to = Math.max(last.to, range.to);
    else merged.push({ ...range });
  }
  const changes = merged.map(range => ({ ...range, insert: transformText(doc.sliceString(range.from, range.to), action, current().indent) }));
  view.dispatch({ changes, annotations: isolateHistory.of("full") });
  view.focus(); message("Text tool applied. Undo reverses this change.");
}
async function assertEditable(handle) {
  capture();
  for (const doc of documents) if (doc.handle && await handle.isSameEntry(doc.handle) && isDirty(doc)) {
    throw new Error(`${doc.name} has unsaved editor changes. Save or close it before changing files in a batch.`);
  }
}
async function refreshDocument(entry) {
  for (const doc of documents) {
    if (!doc.handle || !await entry.handle.isSameEntry(doc.handle)) continue;
    const decoded = decodeFile(entry.after);
    Object.assign(doc, decoded, { savedText: decoded.text, baseline: entry.after });
    const candidate = [primaryView, secondaryView].find(item => item && paneDocuments.get(item) === doc.id);
    if (candidate) candidate.dispatch({ changes: { from: 0, to: candidate.state.doc.length, insert: decoded.text } });
    else if (states.has(doc.id)) states.set(doc.id, states.get(doc.id).update({ changes: { from: 0, to: states.get(doc.id).doc.length, insert: decoded.text } }).state);
  }
  renderTabs(); revision++; await persist();
}
async function withMutation(action) {
  return run(async () => {
    capture(); mutating = true;
    $("tabs").inert = true;
    document.querySelectorAll(".actions button,.actions select").forEach(element => element.disabled = true);
    for (const candidate of [primaryView, secondaryView].filter(Boolean)) candidate.dispatch({ effects: editability.reconfigure([EditorState.readOnly.of(true), EditorView.editable.of(false)]) });
    try { return await action(); }
    finally {
      mutating = false; $("tabs").inert = false;
      document.querySelectorAll(".actions button,.actions select").forEach(element => element.disabled = false);
      for (const candidate of [primaryView, secondaryView].filter(Boolean)) candidate.dispatch({ effects: editability.reconfigure([]) });
      await persist();
    }
  }, true);
}
async function initialize() {
  const session = await store.load();
  if (session && (session.version !== 1 || !Array.isArray(session.documents))) {
    throw new Error("This saved workspace has an unsupported format. Recovery data was left untouched.");
  }
  documents = session?.documents || [];
  if (!documents.length) documents.push(newScratch());
  activeId = documents.some(doc => doc.id === session?.activeId) ? session.activeId : documents[0].id;
  for (const [value, label] of Object.entries(LANGUAGES)) $("language").add(new Option(label, value));
  primaryId = documents.some(doc => doc.id === session?.primaryId) ? session.primaryId : activeId;
  secondaryId = documents.some(doc => doc.id === session?.secondaryId) && session.secondaryId !== primaryId ? session.secondaryId : null;
  primaryView = createPane($("editor"), primaryId);
  if (secondaryId) secondaryView = createPane($("secondaryEditor"), secondaryId);
  view = activeId === secondaryId ? secondaryView : primaryView;
  activeId = paneDocuments.get(view);
  $("workspace").hidden = false;
  restoreScroll(documents.find(doc => doc.id === primaryId), primaryView);
  if (secondaryView) restoreScroll(documents.find(doc => doc.id === secondaryId), secondaryView);
  message("");
  renderTabs();
  $("newDocument").onclick = () => run(async () => { addDocument(newScratch()); await persist(); });
  $("openFile").onclick = () => run(openFiles);
  $("saveFile").onclick = () => run(() => saveFile(false));
  $("saveAs").onclick = () => run(() => saveFile(true));
  $("find").onclick = () => { openSearchPanel(view); };
  $("goToLine").onclick = () => { gotoLine(view); };
  $("toggleSplit").onclick = toggleSplit;
  $("secondaryDocument").onchange = () => {
    if (mutating) return;
    capture(); view = secondaryView; secondaryId = $("secondaryDocument").value;
    activate(secondaryId);
  };
  $("compareDocuments").onclick = showComparison;
  $("closeComparison").onclick = closeComparison;
  $("compareLeft").onchange = $("compareRight").onchange = renderComparison;
  $("applyTextTool").onclick = () => run(async () => applyTool());
  $("createNote").onclick = () => run(selectionToNote);
  $("openNotes").onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL("sidepanel.html?standalone=1") });
  $("language").onchange = () => {
    current().language = $("language").value;
    view.dispatch({ effects: languageConfig.reconfigure(languageExtension(current().language)) });
    scheduleRecovery(); view.focus();
  };
  $("indent").onchange = () => {
    current().indent = $("indent").value;
    view.dispatch({ effects: indentation.reconfigure(indentUnit.of(current().indent === "tab" ? "\t" : " ".repeat(Number(current().indent)))) });
    scheduleRecovery(); view.focus();
  };
  $("wrap").onclick = () => {
    current().wrap = !current().wrap;
    view.dispatch({ effects: wrapping.reconfigure(current().wrap ? EditorView.lineWrapping : []) });
    updateStatus(); scheduleRecovery(); view.focus();
  };
  $("fileInput").onchange = () => run(async () => {
    for (const file of $("fileInput").files) {
      try {
        if (file.size > MAX_FILE_BYTES) throw new Error("This file exceeds the 10 MB editing limit.");
        addDocument(createDocument({ name: file.name, ...decodeFile(new Uint8Array(await file.arrayBuffer())) }));
      } catch (error) { message(`Couldn't open ${file.name}: ${error.message}`, true); }
    }
    $("fileInput").value = "";
    await persist();
  });
  window.addEventListener("focus", drainInbox);
  colorScheme.addEventListener("change", () => {
    for (const candidate of [primaryView, secondaryView].filter(Boolean)) candidate.dispatch({ effects: appearance.reconfigure(appearanceExtensions()) });
    if (mergeView) renderComparison();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) persist(); else drainInbox(); });
  window.addEventListener("pagehide", persist);
  window.addEventListener("beforeunload", event => {
    if (revision > persistedRevision) { persist(); event.preventDefault(); event.returnValue = ""; }
  });
  chrome.runtime.onMessage.addListener((request, sender) => {
    if (sender.id === chrome.runtime.id && sender.url?.startsWith(chrome.runtime.getURL("")) && request.type === "EDITOR_INBOX_READY") drainInbox();
  });
  navigator.storage.persist().catch(() => {});
  const folders = createFolderWorkspace({ store, openFile: (handle, match) => run(() => openHandle(handle, match), true), assertEditable, refreshDocument, withMutation, message });
  await folders.restore().catch(error => message(`Couldn't restore the folder: ${error.message}`, true));
  await drainInbox();
  await persist();
  view.focus();
}

// Holding this lock for the page lifetime prevents two tabs writing one session.
navigator.locks.request("jotit-editor-workspace", { ifAvailable: true }, async lock => {
  if (!lock) {
    message("Your editor is already open in another tab.");
    const button = document.createElement("button");
    button.textContent = "Go to editor";
    button.onclick = async () => {
      const own = await chrome.tabs.getCurrent();
      const tabs = await chrome.tabs.query({});
      const other = tabs.find(tab => tab.id !== own.id && tab.url === chrome.runtime.getURL("editor.html"));
      if (other) { await chrome.tabs.update(other.id, { active: true }); await chrome.windows.update(other.windowId, { focused: true }); }
      else location.reload();
    };
    $("message").append(" ", button);
    return;
  }
  try { await initialize(); }
  catch (error) { message(`Couldn't open the workspace: ${error.message}`, true); }
  await new Promise(() => {});
}).catch(error => message(`Couldn't start the editor: ${error.message}`, true));
