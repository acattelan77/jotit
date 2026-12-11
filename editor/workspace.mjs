import { Compartment, EditorSelection, EditorState, Transaction } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, rectangularSelection } from "@codemirror/view";
import { defaultKeymap, historyKeymap, indentWithTab, isolateHistory } from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, indentOnInput,
  indentUnit, LanguageSupport, StreamLanguage } from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap, snippet } from "@codemirror/autocomplete";
import { openSearchPanel, searchKeymap, highlightSelectionMatches, gotoLine } from "@codemirror/search";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { markdown } from "@codemirror/lang-markdown";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { yaml } from "@codemirror/lang-yaml";
import { xml } from "@codemirror/lang-xml";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { php } from "@codemirror/lang-php";
import { go } from "@codemirror/lang-go";
import { rust } from "@codemirror/lang-rust";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { toml } from "@codemirror/legacy-modes/mode/toml";
import { properties } from "@codemirror/legacy-modes/mode/properties";
import { dockerFile } from "@codemirror/legacy-modes/mode/dockerfile";
import { MergeView } from "@codemirror/merge";
import { createDocument, decodeFile, detectLanguage, encodeFile, ensureWriteAccess, isDirty,
  fenceLanguage, LANGUAGES, MAX_FILE_BYTES, NEW_FILE_TYPES, newFileType, newFileName, untitledFileName, readHandle, writeDocument } from "./documents.mjs";
import { createEditorStore, createSessionWriter } from "./storage.mjs";
import { createFolderWorkspace } from "./folder-workspace.mjs";
import { transformText, TOOL_OPTIONS, isLineTool } from "./text-tools.mjs";
import { createPalette } from "./palette.mjs";
import { createShortcutDialog } from "../lib/shortcut-dialog.mjs";
import { formatKey, primaryKey, labelControl, findCommand, isTextTarget } from "../lib/shortcuts.mjs";
import { bookmarks as bookmarkField, bookmarkGutter, toggleBookmark, nextBookmark, normalizeBookmarks } from "./bookmarks.mjs";
import { createDiskMonitor, inspectDisk } from "./disk-changes.mjs";
import { createIcon, initializeInterface, revealActiveTab, mountPreviewResizer, normalizePreviewSplit } from "./interface.mjs";
import { appearance, appearanceExtensions, colorScheme, markdownEditingKeys, proseTypography, sourceEditorExtensions } from "./source-editor.mjs";
import { applyMarkdownFormat } from "./markdown-format.mjs";
import { mountFormattingToolbar } from "../lib/formatting-toolbar.mjs";
import { mountEditorZoom } from "../lib/editor-zoom.mjs";
import { mountListBox } from "../lib/list-box.mjs";
import { EDITOR_FONTS, mountEditorFont, setEditorFont } from "../lib/editor-font.mjs";
import { createNoteLink, NOTE_CHANGE_KEY, reconcileNoteText } from "../lib/note-link.mjs";
import { returnToSidebar } from "./notes-navigation.mjs";
import { renderMarkdownPreview } from "./markdown-preview.mjs";
import { createSnippetManager, templateFilename } from "./snippets.mjs";
import { createMacroManager, replayMacro } from "./macros.mjs";
import { createProjectManager } from "./projects.mjs";
import { mountWritingLayout, WRITING_WIDTH_PRESETS } from "./writing-layout.mjs";

const $ = id => document.getElementById(id);
const store = createEditorStore();
const writeSession = createSessionWriter(store);
const noteLink = createNoteLink({ library: window.NoteLibrary, storage: chrome.storage.local });
let noteSyncQueue = Promise.resolve();
let workspaceTab, returningToNotes = false;
const languageConfig = new Compartment(), wrapping = new Compartment(), indentation = new Compartment();
const editability = new Compartment();
const states = new Map();
let documents = [], activeId, view, saveTimer, busy = false, inboxQueue = Promise.resolve();
let revision = 0, persistedRevision = -1;
let closing = false;
let primaryView, secondaryView, primaryId, secondaryId = null, mergeView, mutating = false;
let folders, palette, diskComparison, snippets, macros, projects;
let projectId = null;
let previewOpen = false, previewTimer, previewSplit = .5, previewResizer;
let writingLayout, pageScrollView, pageScrollId;
const boundedWriting = doc => (doc?.language === "markdown" || doc?.language === "text") && writingLayout?.value !== "full";
const wrappingExtension = doc => doc.wrap || boundedWriting(doc) ? EditorView.lineWrapping : [];
const sessionSnapshot = (overrides = {}) => ({ version: 1, documents, activeId, primaryId, secondaryId, previewOpen, previewSplit, projectId, ...overrides });
const paneDocuments = new WeakMap();
const restoringScroll = new WeakSet();

const current = () => documents.find(doc => doc.id === activeId);
const diskMonitor = createDiskMonitor({
  getDocuments: () => [primaryId, secondaryId].map(id => documents.find(doc => doc.id === id)).filter(Boolean),
  isBusy: () => busy || closing || mutating || document.hidden,
  onUpdate: () => { if (view) updateStatus(); },
});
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
  if (!restoringScroll.has(candidate) && !$("editorRow").hidden) {
    doc.scrollTop = readScrollTop(candidate);
    doc.scrollLeft = candidate.scrollDOM.scrollLeft;
  }
  doc.bookmarks = candidate.state.field(bookmarkField);
}
function capture() { if (primaryView) captureView(primaryView); if (secondaryView) captureView(secondaryView); }
function restoreScroll(doc, candidate = view) {
  const { scrollTop = 0, scrollLeft = 0 } = doc;
  restoringScroll.add(candidate);
  // Restore after CodeMirror measures the now-visible editor and its virtual
  // document height. Assigning scrollTop while the workspace is hidden loses it.
  candidate.requestMeasure({
    key: "document-scroll",
    read: () => candidate === pageScrollView ? candidate.scrollDOM.getBoundingClientRect().top + window.scrollY : 0,
    write: pageTop => {
      if (paneDocuments.get(candidate) === doc.id) {
        if (candidate === pageScrollView) window.scrollTo(0, scrollTop > 0 ? pageTop + scrollTop : 0);
        else candidate.scrollDOM.scrollTop = scrollTop;
        candidate.scrollDOM.scrollLeft = scrollLeft;
      }
      restoringScroll.delete(candidate);
    },
  });
}
// Recovery stores offsets relative to the source, independent of its scroll owner.
function readScrollTop(candidate) {
  return candidate === pageScrollView
    ? Math.max(0, -candidate.scrollDOM.getBoundingClientRect().top)
    : candidate.scrollDOM.scrollTop;
}
function updateScrollMode() {
  const doc = documents.find(item => item.id === primaryId);
  const next = primaryView && !secondaryView && !$("editorRow").hidden && !previewOpen &&
    ["markdown", "text"].includes(doc?.language) ? primaryView : null;
  const nextId = next ? doc.id : null;
  if (next === pageScrollView && nextId === pageScrollId) return;
  const previous = pageScrollView, previousId = pageScrollId;
  const previousDoc = documents.find(item => item.id === previousId);
  if (previous && paneDocuments.get(previous) === previousId && previousDoc && !restoringScroll.has(previous) && !$("editorRow").hidden) previousDoc.scrollTop = readScrollTop(previous);
  pageScrollView = next; pageScrollId = nextId;
  document.documentElement.dataset.scrollMode = next ? "page" : "pane";
  window.scrollTo(0, 0);
  if (previous && paneDocuments.get(previous) === previousId && previousDoc) restoreScroll(previousDoc, previous);
  if (next) restoreScroll(doc, next);
}
window.addEventListener("scroll", () => { if (pageScrollView) scheduleRecovery(); }, { passive: true });

async function persist() {
  if (closing) return false;
  clearTimeout(saveTimer);
  capture();
  const version = revision;
  try {
    await writeSession(sessionSnapshot());
    persistedRevision = Math.max(version, persistedRevision);
    if (version === revision) document.documentElement.dataset.recoveryState = "saved";
    if (await syncLinkedNotes()) {
      await writeSession(sessionSnapshot());
    }
    return true;
  } catch (error) {
    document.documentElement.dataset.recoveryState = "failed";
    message(`Couldn't save recovery data: ${error.message}. Keep this tab open and save your files.`, true);
    return false;
  }
}
function scheduleRecovery() {
  revision++;
  document.documentElement.dataset.recoveryState = "saving";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 200);
}
// Legacy stream modes are defined once; LanguageSupport exposes .language for fenced code.
const legacy = Object.fromEntries(Object.entries({ shell, toml, ini: properties, dockerfile: dockerFile })
  .map(([key, mode]) => [key, new LanguageSupport(StreamLanguage.define(mode))]));
function languageExtension(language) {
  return ({ javascript: () => javascript({ jsx: true }), typescript: () => javascript({ typescript: true, jsx: true }),
    json, html, css, xml, markdown: markdownWithCode, python, sql, yaml, cpp, java, php, go, rust,
    shell: () => legacy.shell, toml: () => legacy.toml, ini: () => legacy.ini, dockerfile: () => legacy.dockerfile,
  })[language]?.() || [];
}
function documentLanguageExtensions(language) {
  const syntax = languageExtension(language);
  return language === "text" || language === "markdown" ? [syntax, proseTypography] : syntax;
}
// Fenced code blocks reuse the bundled language packages; unknown tags stay plain.
function markdownWithCode() {
  return markdown({ codeLanguages: info => {
    const language = fenceLanguage(info);
    return language ? languageExtension(language).language : null;
  } });
}
function newScratch(extension = "md") {
  let number = 1;
  while (documents.some(doc => doc.name === `Untitled ${number}.${extension}`)) number++;
  return createDocument({ name: `Untitled ${number}.${extension}` });
}

const supportsFormatting = doc => Boolean(doc && detectLanguage(doc.name) === "markdown");
const canFormat = () => supportsFormatting(current()) && $("comparison").hidden && !mutating;
function makeState(doc) {
  const extensions = [
    sourceEditorExtensions("Text editor"),
    EditorView.scrollMargins.of(candidate => candidate === pageScrollView ? {
      top: $("primaryPane").querySelector(".writing-ruler").getBoundingClientRect().bottom + 8,
      bottom: document.querySelector(".workspace-footer").getBoundingClientRect().height + 8,
    } : {}),
    rectangularSelection(), foldGutter(), indentOnInput(),
    bookmarkField.init(state => normalizeBookmarks(doc.bookmarks, state.doc)), bookmarkGutter,
    bracketMatching(), closeBrackets(), autocompletion(), highlightSelectionMatches(),
    editability.of([]),
    EditorState.allowMultipleSelections.of(true),
    languageConfig.of(documentLanguageExtensions(doc.language)),
    wrapping.of(wrappingExtension(doc)),
    indentation.of(indentUnit.of(doc.indent === "tab" ? "\t" : " ".repeat(Number(doc.indent) || 2))),
    markdownEditingKeys(() => canFormat() && current().id === doc.id),
    keymap.of([{ key: "Mod-s", run: () => { run(() => saveFile(false)); return true; } },
      { key: "Mod-p", run: () => { showQuickOpen(); return true; } },
      { key: "Mod-Shift-p", run: () => { showCommands(); return true; } },
      { key: "F2", run: () => jumpBookmark(1) }, { key: "Shift-F2", run: () => jumpBookmark(-1) },
      { key: "Mod-F2", run: () => toggleLineBookmark() },
      ...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap,
      ...foldKeymap, ...completionKeymap, indentWithTab]),
    EditorView.updateListener.of(update => {
      for (const transaction of update.transactions) macros?.record(transaction, paneDocuments.get(update.view));
      if (update.docChanged || update.selectionSet || update.startState.field(bookmarkField) !== update.state.field(bookmarkField)) {
        captureView(update.view);
        updateStatus();
        scheduleRecovery();
      }
    }),
  ];
  let selection;
  try {
    if (doc.selection) selection = EditorSelection.fromJSON(doc.selection);
    if (selection?.ranges.some(range => range.to > doc.text.length)) selection = undefined;
  } catch { selection = undefined; }
  return EditorState.create({ doc: doc.text, selection, extensions });
}
function updateFormattingToolbar() {
  $("workspaceFormatting").hidden = !canFormat();
}
function updateStatus() {
  const doc = current();
  if (!doc) return;
  updateScrollMode();
  updateFormattingToolbar();
  document.title = `${isDirty(doc) ? "● " : ""}${doc.name} — Jot it!`;
  $("encoding").textContent = `UTF-8${doc.bom ? " BOM" : ""} · ${doc.eol}`;
  $("language").value = doc.language;
  $("indent").value = doc.indent;
  $("wrap").setAttribute("aria-pressed", String(doc.wrap || boundedWriting(doc)));
  $("wrap").disabled = mutating || boundedWriting(doc);
  $("wrap").title = boundedWriting(doc) ? "Word wrap is on for bounded writing widths. Choose Full width to turn it off." : "Toggle word wrap";
  const selection = view.state.selection.main;
  const line = view.state.doc.lineAt(selection.head);
  $("toggleBookmark").setAttribute("aria-pressed", String(view.state.field(bookmarkField).includes(line.from)));
  $("position").textContent = `Ln ${line.number}, Col ${selection.head - line.from + 1}${selection.empty ? "" : ` · ${selection.to - selection.from} selected`}`;
  $("createNote").disabled = busy || view.state.selection.ranges.every(range => range.empty);
  for (const item of documents) {
    const tab = document.getElementById(`tab-${item.id}`);
    if (tab) {
      tab.textContent = item.name;
      tab.setAttribute("aria-description", isDirty(item) ? "Unsaved changes" : "Saved to file");
      tab.closest(".document-tab").classList.toggle("is-dirty", isDirty(item));
    }
  }
  updateDiskBanner();
  updatePreview();
}
function updatePreview() {
  const markdown = current()?.language === "markdown";
  $("togglePreview").disabled = !markdown || mutating;
  $("togglePreview").hidden = !markdown;
  $("togglePreview").setAttribute("aria-pressed", String(previewOpen && markdown));
  $("markdownPreview").hidden = !previewOpen || !markdown || !$("comparison").hidden;
  previewResizer?.setEnabled(!$("markdownPreview").hidden && !mutating);
  clearTimeout(previewTimer);
  if ($("markdownPreview").hidden) return;
  previewTimer = setTimeout(() => {
    try { renderMarkdownPreview($("previewContent"), view.state.doc.toString()); }
    catch (error) { $("previewContent").textContent = error.message; }
  }, 120);
}
function updateDiskBanner() {
  const doc = current(), observation = doc && diskMonitor.get(doc.id);
  const visible = observation && !observation.dismissed && !["unchanged", "unbacked"].includes(observation.status);
  $("diskBanner").hidden = !visible;
  if (!visible) return;
  const notices = {
    changed: `${doc.name} changed on disk. Your editor contents are kept.`,
    permission: `Allow access to check ${doc.name}. Your editor contents are kept.`,
    missing: `${doc.name} is missing on disk. Save as a new file to keep this document.`,
    unsupported: `${doc.name}: ${observation.message} Editor contents are kept.`,
    error: `Couldn't check ${doc.name}: ${observation.message}`,
  };
  const notice = notices[observation.status] || "Disk file changed.";
  if ($("diskNotice").textContent !== notice) $("diskNotice").textContent = notice;
  $("compareDisk").hidden = $("reloadDisk").hidden = observation.status !== "changed";
  $("allowFileAccess").hidden = observation.status !== "permission";
  $("reloadDisk").textContent = isDirty(doc) ? "Keep edits & reload" : "Reload from disk";
  for (const id of ["compareDisk", "reloadDisk", "allowFileAccess", "keepLocalEdits"]) $(id).disabled = busy || mutating;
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
    close.append(createIcon("close"));
    close.className = "close";
    close.setAttribute("aria-label", `Close ${doc.name}`);
    close.disabled = busy || mutating;
    close.onclick = () => run(() => closeDocument(doc));
    const fileIcon = createIcon("file"); fileIcon.classList.add("tab-icon");
    const dirty = document.createElement("span"); dirty.className = "tab-dirty"; dirty.setAttribute("aria-hidden", "true");
    wrapper.append(fileIcon, tab, dirty, close);
    return wrapper;
  }));
  $("editor").setAttribute("aria-labelledby", `tab-${primaryId}`);
  if (secondaryId) $("secondaryEditor").setAttribute("aria-labelledby", `tab-${secondaryId}`);
  const primary = documents.find(doc => doc.id === primaryId);
  $("primaryLabel").textContent = `${secondaryId ? "Left pane · " : ""}${primary?.relativePath || primary?.name || ""}`;
  $("primaryLabel").hidden = !secondaryId && !primary?.relativePath;
  $("secondaryDocument").replaceChildren(...documents.filter(doc => doc.id !== primaryId).map(doc => new Option(doc.name, doc.id, false, doc.id === secondaryId)));
  $("secondaryPane").hidden = !secondaryId;
  $("toggleSplit").setAttribute("aria-pressed", String(Boolean(secondaryId)));
  updateStatus();
  revealActiveTab();
}
function paneState(doc) {
  const saved = states.get(doc.id);
  return saved ? saved.update({ effects: [appearance.reconfigure(appearanceExtensions()), editability.reconfigure([]), wrapping.reconfigure(wrappingExtension(doc))] }).state : makeState(doc);
}
function createPane(parent, id) {
  const candidate = new EditorView({ parent, state: paneState(documents.find(doc => doc.id === id)) });
  paneDocuments.set(candidate, id);
  candidate.scrollDOM.addEventListener("scroll", scheduleRecovery, { passive: true });
  candidate.dom.addEventListener("focusin", () => {
    if (mutating || (view === candidate && activeId === paneDocuments.get(candidate))) return;
    if (activeId !== paneDocuments.get(candidate)) macros?.stop("Recording stopped when the document changed.");
    view = candidate; activeId = paneDocuments.get(candidate); renderTabs(); scheduleRecovery();
  });
  return candidate;
}
function closeComparison() {
  mergeView?.destroy(); mergeView = null;
  diskComparison = null;
  $("compareLeft").disabled = $("compareRight").disabled = false;
  $("comparison").hidden = true; $("editorRow").hidden = false;
  updateScrollMode();
  updateFormattingToolbar();
}
function activate(id) {
  if (mutating) return;
  if (id !== activeId) macros?.stop("Recording stopped when the document changed.");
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
  diskMonitor.check();
}
function addDocument(doc) {
  documents.push(doc);
  activate(doc.id);
}
async function run(action, rethrow = false) {
  if (busy || closing) { if (rethrow) throw new Error("Finish the current file operation first."); return; }
  busy = true;
  for (const id of ["openFile", "openFolder", "projectButton", "projectFolder", "saveFile", "saveAs", "newDocument", "createNote", "quickOpen", "openLibrary", "commandPalette", "recentFolders", "checkDiskChanges"]) $(id).disabled = true;
  updateDiskBanner();
  document.querySelectorAll(".close").forEach(button => button.disabled = true);
  try { return await action(); }
  catch (error) { if (rethrow) throw error; if (error.name !== "AbortError") message(error.message || "This action failed. Your document is still open.", true); }
  finally {
    if (closing) return;
    busy = false;
    for (const id of ["openFile", "openFolder", "projectButton", "projectFolder", "saveFile", "saveAs", "newDocument", "quickOpen", "openLibrary", "commandPalette", "recentFolders", "checkDiskChanges"]) $(id).disabled = false;
    document.querySelectorAll(".close").forEach(button => button.disabled = false);
    updateStatus();
    drainInbox();
    diskMonitor.check();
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
    await writeSession(sessionSnapshot({ documents: nextDocuments, activeId: nextActive, primaryId: nextPrimary, secondaryId: nextSecondary }));
    documents = nextDocuments;
    activeId = nextActive;
    primaryId = nextPrimary; secondaryId = nextSecondary;
    persistedRevision = revision;
    document.documentElement.dataset.recoveryState = "saved";
  } catch (error) {
    message(`Couldn't update recovery data: ${error.message}. Document kept open.`, true);
    return;
  } finally { closing = false; primaryView.dom.inert = false; if (secondaryView) secondaryView.dom.inert = false; }
  states.delete(doc.id);
  diskMonitor.forget(doc.id);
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
  diskMonitor.forget(doc.id);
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
  if (busy || closing) return Promise.resolve();
  inboxQueue = inboxQueue.catch(() => {}).then(async () => {
    for (const payload of await store.pending()) {
      if (busy || closing) return;
      // If the previous acknowledgement failed, the durable source ID prevents duplicates.
      if (payload.noteId) {
        await openLinkedNote(payload.noteId, payload.name);
      } else if (!documents.some(doc => doc.sourceId === payload.id)) {
        addDocument(createDocument({ name: payload.name || "Note.md", text: payload.text || "", sourceId: payload.id }));
      }
      if (await persist()) await store.acknowledge(payload.id);
    }
  });
  return inboxQueue.catch(error => message(`Couldn't open incoming text: ${error.message}`, true));
}

async function openLinkedNote(id, name) {
  const entry = await noteLink.read(id);
  if (!entry) throw new Error("This note is no longer in the library. Your open documents are kept.");
  const existing = documents.find(doc => doc.noteId === id);
  if (existing) {
    activate(existing.id);
    await refreshLinkedNotes();
  } else {
    addDocument(createDocument({ name: name || `${entry.title || "Note"}.md`, text: entry.notes,
      noteId: id, noteBaseline: entry.notes }));
  }
}

function showLibrary() {
  if (busy || mutating || !palette) return;
  palette.open({ title: "Library", placeholder: "Search notes…",
    load: async () => {
      const entries = await window.NoteLibrary.listEntries();
      entries.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      return { hint: entries.length ? "" : "No saved notes yet.", items: entries.map(entry => ({
        label: entry.title || "Untitled note",
        detail: `${entry.meetingDate?.replace("T", " ") || ""} · ${entry.notes.replace(/\s+/g, " ").slice(0, 140)}`,
        keywords: `${entry.notes} ${(entry.pageHistory || []).map(page => `${page.title || ""} ${page.url || ""}`).join(" ")}`,
        run: () => run(async () => { await openLinkedNote(entry.id); await persist(); }, true),
      })) };
    },
  });
}

function syncLinkedNotes() {
  noteSyncQueue = noteSyncQueue.catch(() => {}).then(async () => {
    let synced = false;
    for (const doc of documents.filter(doc => doc.noteId && doc.text !== doc.noteBaseline)) {
      const text = doc.text;
      try {
        await noteLink.save({ id: doc.noteId, text, baseline: doc.noteBaseline });
        doc.noteBaseline = text;
        synced = true;
      } catch (error) {
        message(`Couldn't sync “${doc.name}”: ${error.message}`, true);
      }
    }
    return synced;
  });
  return noteSyncQueue;
}

async function refreshLinkedNotes() {
  await noteSyncQueue;
  if (closing) return;
  capture();
  for (const doc of documents.filter(doc => doc.noteId)) {
    try {
      const entry = await noteLink.read(doc.noteId);
      if (!entry) continue;
      const result = reconcileNoteText(doc.text, doc.noteBaseline, entry.notes);
      doc.noteBaseline = result.baseline;
      if (result.text === doc.text) continue;
      doc.text = result.text;
      const candidate = [primaryView, secondaryView].find(item => item && paneDocuments.get(item) === doc.id);
      if (candidate) candidate.dispatch({ changes: { from: 0, to: candidate.state.doc.length, insert: result.text } });
      else states.delete(doc.id);
    } catch (error) { message(`Couldn't sync “${doc.name}”: ${error.message}`, true); }
  }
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
  diskComparison = null;
  $("compareLeft").disabled = $("compareRight").disabled = false;
  $("compareLeft").replaceChildren(...documents.map(doc => new Option(doc.name, doc.id, false, doc.id === activeId)));
  const other = documents.find(doc => doc.id !== activeId);
  $("compareRight").replaceChildren(...documents.map(doc => new Option(doc.name, doc.id, false, doc.id === other.id)));
  renderComparison();
}
function renderComparison() {
  const left = diskComparison?.left || documents.find(doc => doc.id === $("compareLeft").value);
  const right = diskComparison?.right || documents.find(doc => doc.id === $("compareRight").value);
  if (!left || !right) return;
  mergeView?.destroy();
  $("comparison").hidden = false; $("editorRow").hidden = true;
  updateScrollMode();
  updateFormattingToolbar();
  const config = doc => ({ doc: doc.text, extensions: [EditorView.cspNonce.of("jotit-codemirror"),
    EditorState.readOnly.of(true), EditorView.editable.of(false), lineNumbers(),
    documentLanguageExtensions(doc.language), ...[appearanceExtensions()].flat(),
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
  if (isLineTool(action)) ranges = ranges.map(range => ({ from: doc.lineAt(range.from).from, to: doc.lineAt(Math.max(range.from, range.to - 1)).to }));
  ranges.sort((a, b) => a.from - b.from);
  const merged = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range.from <= last.to) last.to = Math.max(last.to, range.to);
    else merged.push({ ...range });
  }
  const changes = merged.map(range => ({ ...range, insert: transformText(doc.sliceString(range.from, range.to), action, current().indent) }));
  view.dispatch({ changes, annotations: [isolateHistory.of("full"), Transaction.userEvent.of("input.tool")] });
  view.focus(); message("Text tool applied. Undo reverses this change.");
}
function showQuickOpen() {
  if (busy || mutating || !palette) return;
  capture();
  palette.open({ title: "Quick Open", placeholder: "Type a filename or path…",
    initial: documents.map(doc => ({ label: doc.relativePath || doc.name, detail: `${isDirty(doc) ? "Unsaved · " : ""}Open document`, run: () => activate(doc.id) })),
    onCancel: () => folders.cancelIndex(),
    load: async () => {
      const listing = await folders.index();
      return { hint: listing.hint, items: listing.entries.map(entry => ({ label: entry.path,
        detail: `Folder file · ${folders.getRoot()?.name || ""}`, run: () => run(() => openHandle(entry.handle, { path: entry.path }), true) })) };
    },
  });
}
function showCommands() {
  if (busy || mutating || !palette) return;
  const registryIds = { quickOpen: "workspace-quick-open", saveFile: "workspace-save", saveAs: "workspace-save-as", openFile: "workspace-open-file",
    find: "workspace-find", goToLine: "workspace-go-to-line", toggleSplit: "workspace-split", togglePreview: "workspace-preview", toggleBookmark: "workspace-toggle-bookmark", openShortcuts: "workspace-shortcut-help" };
  const shortcut = id => { const binding = primaryKey(id); return binding ? formatKey(binding) : ""; };
  // Palette groups follow the menus (ADR-0035).
  const groups = { newDocument: "File", openFile: "File", openFolder: "File", recentFolders: "File", saveFile: "File", saveAs: "File", openRecovery: "File", projectButton: "File",
    find: "Edit", goToLine: "Edit", toggleBookmark: "Edit", showBookmarks: "Edit",
    quickOpen: "Navigate", openNotes: "Navigate", openLibrary: "Navigate",
    toggleSplit: "View", compareDocuments: "View", wrap: "View", togglePreview: "View", writingWidth: "View", checkDiskChanges: "View", showSearch: "View", refreshFolder: "View", reconnectFolder: "File", compareDisk: "View", reloadDisk: "File",
    openSnippets: "Tools", recordMacro: "Tools", openMacros: "Tools", openShortcuts: "Help" };
  const command = (label, id, keywords = "") => ({ label, keywords, group: groups[id] || "Tools", shortcut: registryIds[id] ? shortcut(registryIds[id]) : "", run: () => $(id).click() });
  const items = [command("New file…", "newDocument", "create txt md json"), command("Open file…", "openFile"), command("Open folder…", "openFolder"),
    command("Quick Open…", "quickOpen", "file find navigation"), command("Recent folders…", "recentFolders"),
    command("Save file", "saveFile"), command("Save file as…", "saveAs"), command("Find and replace", "find", "regex search"),
    command("Go to line", "goToLine"), command("Toggle split view", "toggleSplit"), command("Compare open documents", "compareDocuments"),
    command("Toggle word wrap", "wrap"), command("Toggle line bookmark", "toggleBookmark"), command("List bookmarks…", "showBookmarks"),
    { label: "Next bookmark", group: "Navigate", shortcut: shortcut("workspace-next-bookmark"), run: () => jumpBookmark(1) }, { label: "Previous bookmark", group: "Navigate", shortcut: shortcut("workspace-previous-bookmark"), run: () => jumpBookmark(-1) },
    command("Check files for external changes", "checkDiskChanges"), command("Recover replacements…", "openRecovery"),
    command("Open notes", "openNotes"), command("Open library", "openLibrary", "notes browse"),
    command("Snippets and templates", "openSnippets", "insert reusable text"), command("Keyboard shortcuts", "openShortcuts", "keys help test"), command("Markdown preview", "togglePreview"),
    ...EDITOR_FONTS.map(font => ({ label: `Writing font: ${font.label}`, group: "View", keywords: "typeface serif sans mono text view", run: () => setEditorFont(font.value) })),
    command("Writing width…", "writingWidth", "page margins reading ruler"),
    ...WRITING_WIDTH_PRESETS.map(item => ({ label: `Writing width: ${item.label}`, group: "View", keywords: "page margins reading ruler", run: () => writingLayout.set(item.value) })),
    command("Record/stop editing macro", "recordMacro"), command("Saved macros", "openMacros"), command("Projects", "projectButton"),
    { label: "Forget recent folders", group: "File", run: async () => { await store.saveRecentFolders([]); message("Recent folder history cleared. Open documents are kept."); } },
  ];
  if (folders.getRoot()) items.push(command("Search folder", "showSearch"), command("Refresh folder files", "refreshFolder"), command("Reconnect folder", "reconnectFolder"));
  if (diskMonitor.get(activeId)?.status === "changed") items.push(command("Compare current file with disk", "compareDisk"), command("Reload current file from disk (keep unsaved edits)", "reloadDisk"));
  for (const [action, label] of [["sort", "Sort lines"], ["deduplicate", "Remove duplicate lines"], ["upper", "Convert to uppercase"], ["lower", "Convert to lowercase"], ["trim", "Trim trailing whitespace"], ["json", "Format and validate JSON"]]) {
    items.push({ label, group: "Tools", keywords: "text tools", run: () => { $("textTool").value = action; return run(async () => applyTool()); } });
  }
  palette.open({ title: "Commands", placeholder: "Find an editor action…", initial: items });
}
function showRecentFolders() {
  if (busy || !palette) return;
  palette.open({ title: "Recent folders", placeholder: "Find a recent folder…", load: async () => {
    const recent = await store.loadRecentFolders() || [];
    return { hint: recent.length ? "Selected folders stay on this device" : "No recent folders yet. Use Open folder to add one.",
      items: recent.map(entry => ({ label: entry.name, detail: `Last opened ${new Date(entry.lastOpened).toLocaleString()}`, run: () => folders.openRecent(entry) })) };
  } });
}
function toggleLineBookmark() {
  if (mutating || !view) return false;
  closeComparison(); view.dispatch({ effects: toggleBookmark.of(view.state.selection.main.head) }); view.focus(); return true;
}
function jumpBookmark(direction) {
  if (mutating || !view) return false;
  closeComparison();
  const position = nextBookmark(view.state.field(bookmarkField), view.state.doc.lineAt(view.state.selection.main.head).from, direction);
  if (position === null) { message("No bookmarks in this document."); return true; }
  view.dispatch({ selection: { anchor: position }, effects: EditorView.scrollIntoView(position, { y: "center" }) }); view.focus(); return true;
}
function showBookmarks() {
  if (busy || !palette) return;
  capture(); const items = [];
  for (const doc of documents) {
    const text = states.get(doc.id)?.doc || EditorState.create({ doc: doc.text }).doc;
    for (const position of doc.bookmarks || []) {
      const line = text.lineAt(Math.min(position, text.length));
      items.push({ label: `${doc.relativePath || doc.name}:${line.number}`, detail: line.text.slice(0, 180), run: () => {
        activate(doc.id); view.dispatch({ selection: { anchor: line.from }, effects: EditorView.scrollIntoView(line.from, { y: "center" }) });
      } });
    }
  }
  palette.open({ title: "Bookmarks", placeholder: "Find a bookmarked file or line…", initial: items, emptyHint: items.length ? "Open documents" : "Use Bookmark line to mark a line." });
}
async function compareWithDisk(doc) {
  if (!doc?.handle) return;
  await run(async () => {
    const observation = await inspectDisk(doc);
    if (!observation.decoded) throw new Error(observation.message || "Allow file access to compare this document with disk.");
    capture(); closeComparison();
    diskComparison = { left: { ...doc, name: `Editor · ${doc.name}`, text: doc.text },
      right: { name: `Disk · ${doc.name}`, text: observation.decoded.text, language: doc.language } };
    $("compareLeft").replaceChildren(new Option(diskComparison.left.name, "editor"));
    $("compareRight").replaceChildren(new Option(diskComparison.right.name, "disk"));
    $("compareLeft").disabled = $("compareRight").disabled = true;
    renderComparison();
  });
}
async function reloadFromDisk(doc) {
  if (!doc?.handle) return;
  try {
    await withMutation(async () => {
      const observation = await inspectDisk(doc);
      if (!observation.decoded) throw new Error(observation.message || "Allow file access before reloading. Editor contents were kept.");
      capture(); let copy;
      if (isDirty(doc)) {
        let name = `${doc.name} (local edits)`, number = 2;
        while (documents.some(item => item.name === name)) name = `${doc.name} (local edits ${number++})`;
        copy = createDocument({ name, text: doc.text, language: doc.language, eol: doc.eol, bom: doc.bom, bookmarks: [...(doc.bookmarks || [])] });
        documents.push(copy); revision++;
        if (!await persist()) {
          documents.splice(documents.indexOf(copy), 1); renderTabs();
          throw new Error("Couldn't preserve the local edits. Reload canceled; your original document is still open.");
        }
      }
      Object.assign(doc, observation.decoded, { savedText: observation.decoded.text, baseline: observation.bytes,
        selection: null, scrollTop: 0, scrollLeft: 0 });
      const state = makeState(doc).update({ effects: editability.reconfigure([EditorState.readOnly.of(true), EditorView.editable.of(false)]) }).state;
      states.set(doc.id, state);
      const candidate = [primaryView, secondaryView].find(item => item && paneDocuments.get(item) === doc.id);
      if (candidate) { candidate.setState(state); restoreScroll(doc, candidate); }
      diskMonitor.forget(doc.id); closeComparison(); renderTabs(); revision++;
      if (await persist()) message(`Reloaded ${doc.name}.${copy ? ` Previous edits are kept in “${copy.name}”.` : ""}`);
    });
  } catch (error) { message(error.message, true); }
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
    diskMonitor.forget(doc.id);
    const candidate = [primaryView, secondaryView].find(item => item && paneDocuments.get(item) === doc.id);
    if (candidate) candidate.dispatch({ changes: { from: 0, to: candidate.state.doc.length, insert: decoded.text } });
    else if (states.has(doc.id)) states.set(doc.id, states.get(doc.id).update({ changes: { from: 0, to: states.get(doc.id).doc.length, insert: decoded.text } }).state);
  }
  renderTabs(); revision++; await persist();
}
async function withMutation(action) {
  return run(async () => {
    capture(); mutating = true;
    updateFormattingToolbar();
    $("tabs").inert = true;
    document.querySelectorAll(".editor-controls button,.editor-controls select").forEach(element => element.disabled = true);
    for (const candidate of [primaryView, secondaryView].filter(Boolean)) candidate.dispatch({ effects: editability.reconfigure([EditorState.readOnly.of(true), EditorView.editable.of(false)]) });
    try { return await action(); }
    finally {
      mutating = false; $("tabs").inert = false;
      updateFormattingToolbar();
      document.querySelectorAll(".editor-controls button,.editor-controls select").forEach(element => element.disabled = false);
      for (const candidate of [primaryView, secondaryView].filter(Boolean)) candidate.dispatch({ effects: editability.reconfigure([]) });
      await persist();
    }
  }, true);
}
async function initialize() {
  initializeInterface();
  $("textTool").replaceChildren(new Option("Choose a transformation…", ""));
  for (const group of [...new Set(TOOL_OPTIONS.map(item => item[2]))]) {
    const options = document.createElement("optgroup"); options.label = group;
    options.append(...TOOL_OPTIONS.filter(item => item[2] === group).map(([id, label]) => new Option(label, id)));
    $("textTool").append(options);
  }
  workspaceTab = await chrome.tabs.getCurrent();
  chrome.tabs.onAttached.addListener((tabId, info) => {
    if (tabId === workspaceTab?.id) workspaceTab.windowId = info.newWindowId;
  });
  mountEditorZoom($("editorZoom"), () => {
    document.querySelectorAll(".cm-editor").forEach(element => EditorView.findFromDOM(element)?.requestMeasure());
  });
  mountEditorFont($("editorFont"), () => {
    document.querySelectorAll(".cm-editor").forEach(element => EditorView.findFromDOM(element)?.requestMeasure());
  });
  writingLayout = mountWritingLayout({
    onChange: () => {
      for (const candidate of [primaryView, secondaryView].filter(Boolean)) {
        const doc = documents.find(item => item.id === paneDocuments.get(candidate));
        if (doc) candidate.dispatch({ effects: wrapping.reconfigure(wrappingExtension(doc)) });
        candidate.requestMeasure();
      }
      if (view) updateStatus();
    },
    onError: text => message(text, true),
  });
  mountFormattingToolbar($("workspaceFormatting"), command => {
    if (canFormat()) applyMarkdownFormat(view, command);
  });
  const session = await store.load();
  if (session && (session.version !== 1 || !Array.isArray(session.documents))) {
    throw new Error("This saved workspace has an unsupported format. Recovery data was left untouched.");
  }
  documents = session?.documents || [];
  previewOpen = Boolean(session?.previewOpen);
  previewSplit = normalizePreviewSplit(session?.previewSplit);
  previewResizer = mountPreviewResizer({ container: $("editorRow"), separator: $("previewDivider"), source: $("sourcePanes"),
    onChange: ratio => { previewSplit = ratio; scheduleRecovery(); },
    onResize: () => { primaryView?.requestMeasure(); secondaryView?.requestMeasure(); },
  });
  previewResizer.setValue(previewSplit);
  projectId = session?.projectId ?? null;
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
  await refreshLinkedNotes();
  let previousFileType = "markdown";
  $("newDocumentType").append(...NEW_FILE_TYPES.map(type => new Option(type.label, type.id)));
  $("newDocument").onclick = () => {
    if (busy || mutating || closing) return;
    previousFileType = "markdown"; $("newDocumentType").value = previousFileType;
    $("newDocumentName").value = untitledFileName(previousFileType, documents);
    $("newDocumentError").textContent = "";
    $("newDocumentDialog").showModal(); $("newDocumentName").select();
  };
  $("newDocumentType").onchange = () => {
    const next = $("newDocumentType").value, previous = newFileType(previousFileType), field = $("newDocumentName");
    if (field.value === untitledFileName(previousFileType, documents)) field.value = untitledFileName(next, documents);
    else {
      const stem = previous.extension && field.value.toLowerCase().endsWith(`.${previous.extension}`) ? field.value.slice(0, -previous.extension.length - 1) : field.value;
      try { field.value = newFileName(stem, next); } catch {}
    }
    previousFileType = next; $("newDocumentError").textContent = "";
  };
  $("cancelNewDocument").onclick = () => $("newDocumentDialog").close();
  $("newDocumentDialog").addEventListener("close", () => view.focus());
  $("newDocumentForm").onsubmit = event => {
    event.preventDefault();
    if (busy || mutating || closing) return;
    try {
      const type = newFileType($("newDocumentType").value), name = newFileName($("newDocumentName").value, type.id);
      $("newDocumentDialog").close();
      run(async () => { addDocument(createDocument({ name, language: type.language })); await persist(); });
    } catch (error) { $("newDocumentError").textContent = error.message; }
  };
  $("quickOpen").onclick = showQuickOpen;
  $("openLibrary").onclick = showLibrary;
  $("openSnippets").onclick = () => {
    if (!busy && !mutating) snippets.open().catch(error => message(error.message, true));
  };
  const shortcutDialog = createShortcutDialog({ surface: "workspace", restoreFocus: () => view?.focus() });
  $("openShortcuts").onclick = () => { shortcutDialog.open(); };
  const stepDocument = direction => {
    if (busy || mutating || documents.length < 2) return;
    const index = documents.findIndex(doc => doc.id === activeId);
    activate(documents[(index + direction + documents.length) % documents.length].id);
  };
  const click = id => () => $(id).click();
  const workspaceActions = {
    "workspace-save": click("saveFile"), "workspace-save-as": click("saveAs"), "workspace-open-file": click("openFile"),
    "workspace-quick-open": showQuickOpen, "workspace-commands": showCommands, "workspace-preview": click("togglePreview"),
    "workspace-split": click("toggleSplit"), "workspace-previous-document": () => stepDocument(-1), "workspace-next-document": () => stepDocument(1),
    "workspace-next-bookmark": () => jumpBookmark(1), "workspace-previous-bookmark": () => jumpBookmark(-1),
    "workspace-toggle-bookmark": toggleLineBookmark, "workspace-find": click("find"), "workspace-go-to-line": click("goToLine"),
    "workspace-shortcut-help": () => shortcutDialog.open(),
  };
  // Workspace keys from the command registry (ADR-0030). CodeMirror handles
  // the same keys first while the editor has focus; this covers the rest.
  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")) return;
    const match = findCommand(event, { surface: "workspace", inText: isTextTarget(event.target) });
    const action = match && workspaceActions[match.command.id];
    if (!action) return;
    event.preventDefault();
    action();
  });
  for (const [element, id] of [["saveFile", "workspace-save"], ["saveAs", "workspace-save-as"], ["find", "workspace-find"], ["toggleSplit", "workspace-split"], ["togglePreview", "workspace-preview"]]) labelControl($(element), id);
  $("openMacros").onclick = () => { if (!busy && !mutating) macros.open().catch(error => message(error.message, true)); };
  $("projectButton").onclick = () => { if (!busy && !mutating) projects.open().catch(error => message(error.message, true)); };
  $("commandPalette").onclick = showCommands;
  $("recentFolders").onclick = showRecentFolders;
  $("toggleBookmark").onclick = toggleLineBookmark;
  $("showBookmarks").onclick = showBookmarks;
  $("compareDisk").onclick = () => compareWithDisk(current());
  $("reloadDisk").onclick = () => reloadFromDisk(current());
  $("keepLocalEdits").onclick = () => { diskMonitor.dismiss(activeId); message("Editor contents kept. Use Save as to preserve both versions of a changed file."); };
  $("allowFileAccess").onclick = async () => {
    try {
      const doc = current();
      const permission = doc.handle.requestPermission({ mode: "read" });
      await run(async () => { if (await permission !== "granted") throw new Error("File access was denied. Editor contents were kept."); });
      await diskMonitor.check(true);
    } catch (error) { message(error.message, true); }
  };
  $("checkDiskChanges").onclick = async () => { if (busy) return; await diskMonitor.check(true); if ($("diskBanner").hidden) message("Visible files checked."); };
  $("openFile").onclick = () => run(openFiles);
  $("saveFile").onclick = () => run(() => saveFile(false));
  $("saveAs").onclick = () => run(() => saveFile(true));
  $("find").onclick = () => { openSearchPanel(view); };
  $("goToLine").onclick = () => { gotoLine(view); };
  $("toggleSplit").onclick = toggleSplit;
  $("togglePreview").onclick = () => { capture(); previewOpen = !previewOpen; updateScrollMode(); updatePreview(); scheduleRecovery(); };
  $("previewContent").onclick = event => {
    const anchor = event.target.closest("a[href]");
    if (!anchor) return;
    event.preventDefault();
    const href = anchor.getAttribute("href");
    if (href.startsWith("#")) {
      const target = [...$("previewContent").querySelectorAll("[id]")].find(node => node.id === href.slice(1));
      target?.scrollIntoView({ block: "start" });
    } else chrome.tabs.create({ url: href });
  };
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
  $("openNotes").onclick = async () => {
    if (busy || mutating || closing || returningToNotes) return;
    returningToNotes = true;
    $("workspace").inert = true;
    try {
      await returnToSidebar({
        tab: workspaceTab,
        openPanel: options => chrome.sidePanel.open(options),
        prepare: async () => {
          if (!await persist()) throw new Error("Couldn't save the editor session. Your editor is kept open.");
          const doc = current();
          if (doc.noteId && doc.text !== doc.noteBaseline) {
            throw new Error("Resolve this note's synchronization error before switching to Notes. Your editor is kept open.");
          }
          return doc.noteId ? { noteId: doc.noteId, cursorOffset: view.state.selection.main.head } : {};
        },
        activate: request => chrome.runtime.sendMessage(request),
        closeTab: async tabId => {
          if (!await persist()) throw new Error("Couldn't save the editor session. Your editor is kept open.");
          if (current().noteId && current().text !== current().noteBaseline) {
            throw new Error("This note has unsynchronized edits. Your editor is kept open.");
          }
          await chrome.tabs.remove(tabId);
        },
      });
    } catch (error) { message(`Couldn't return to Notes: ${error.message}`, true); }
    finally { returningToNotes = false; $("workspace").inert = false; }
  };
  $("language").onchange = () => {
    current().language = $("language").value;
    view.dispatch({ effects: [languageConfig.reconfigure(documentLanguageExtensions(current().language)), wrapping.reconfigure(wrappingExtension(current()))] });
    updateStatus(); scheduleRecovery(); view.focus();
  };
  $("indent").onchange = () => {
    current().indent = $("indent").value;
    view.dispatch({ effects: indentation.reconfigure(indentUnit.of(current().indent === "tab" ? "\t" : " ".repeat(Number(current().indent)))) });
    scheduleRecovery(); view.focus();
  };
  $("wrap").onclick = () => {
    if (boundedWriting(current())) return;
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
  window.addEventListener("focus", refreshLinkedNotes);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[NOTE_CHANGE_KEY]) refreshLinkedNotes();
  });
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
  folders = createFolderWorkspace({ store, openFile: (handle, match) => run(() => openHandle(handle, match), true), assertEditable, refreshDocument, withMutation, message });
  palette = createPalette({ onError: error => { if (error.name !== "AbortError") message(error.message, true); }, restoreFocus: () => view?.focus() });
  for (const id of ["snippetList", "macroList", "projectList", "projectFolders"]) mountListBox($(id));
  snippets = createSnippetManager({ store, onError: error => message(error.message, true), onInsert: async item => {
    if (busy || mutating) throw new Error("Finish the current operation first.");
    const language = item.language === "any" ? current().language : item.language;
    if (item.kind === "template") addDocument(createDocument({ name: templateFilename(item.name, language), language }));
    const selection = view.state.selection.main;
    view.dispatch({ annotations: isolateHistory.of("full") });
    snippet(item.body)(view, null, selection.from, selection.to);
    view.dispatch({ annotations: isolateHistory.of("full") });
    await persist(); view.focus();
  } });
  macros = createMacroManager({ store, getDocumentId: () => activeId, focusEditor: () => view.focus(), canRecord: () => !busy && !mutating && !closing, message,
    play: macro => {
      if (busy || mutating) throw new Error("Finish the current operation first.");
      const result = replayMacro(view.state, macro);
      view.dispatch({ ...result, annotations: [isolateHistory.of("full"), Transaction.userEvent.of("input.macro")] });
      view.focus();
    },
  });
  const prepareProject = async () => {
    await macros.stop();
    if (!await persist()) throw new Error("Couldn't preserve this workspace. Keep it open and retry.");
  };
  projects = createProjectManager({ store, snapshot: () => structuredClone(sessionSnapshot()), prepare: prepareProject, message,
    restoreFolder: () => folders.restore(), withWorkspace: action => run(action, true),
    switchWorkspace: id => run(async () => {
      $("workspace").inert = true;
      try { await prepareProject(); } catch (error) { $("workspace").inert = false; throw error; }
      capture(); clearTimeout(saveTimer);
      closing = true; $("workspace").inert = true;
      try {
        await store.switchProject(id, structuredClone(sessionSnapshot()));
        persistedRevision = revision;
        location.reload();
      } catch (error) { closing = false; $("workspace").inert = false; throw error; }
    }, true),
  });
  const openFolder = $("openFolder").onclick;
  $("openFolder").onclick = () => run(async () => { await openFolder(); await projects.refresh(); });
  $("closeFolder").addEventListener("click", () => setTimeout(() => projects.refresh().catch(error => message(error.message, true)), 0));
  await folders.restore().catch(error => message(`Couldn't restore the folder: ${error.message}`, true));
  await drainInbox();
  await persist();
  await projects.refresh();
  view.focus();
  diskMonitor.check();
  window.addEventListener("focus", () => diskMonitor.check());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) diskMonitor.check(); });
  setInterval(() => diskMonitor.check(), 10_000);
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
