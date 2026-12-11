import { createDatePicker } from "./panel/date-picker.mjs";
import { toLocalDateTimeValue } from "./panel/date-time.mjs";
import { createExportService } from "./panel/export-service.mjs";
import {
  createSaveFolderStore,
  ensureFolderAccess,
  SaveFolderAccessError,
} from "./panel/save-folder.mjs";
import { createPanelState, resetTitleTrackingForNewNote } from "./panel/state.mjs";
import { createStorage, debounce } from "./panel/storage.mjs";
import { openEditor } from "./editor/launch.mjs";
import { createNoteEditor, fencedMarkdown } from "./editor/dist/note-editor.js";
import { createWritingReview } from "./panel/writing-review.mjs";
import { mountFormattingToolbar } from "./lib/formatting-toolbar.mjs";
import { mountEditorZoom, mountTextSizeMenu } from "./lib/editor-zoom.mjs";
import { mountEditorFont, setEditorFont } from "./lib/editor-font.mjs";
import { createNoteLink, NOTE_CHANGE_KEY, NoteConflictError, reconcileNoteText } from "./lib/note-link.mjs";
import { createShortcutDialog } from "./lib/shortcut-dialog.mjs";
import { COMMANDS, findCommand, formatKey, isMacPlatform, isTextTarget, labelControl, primaryKey } from "./lib/shortcuts.mjs";
import { createPalette } from "./editor/palette.mjs";
import { serializeBackup, parseBackup, prepareRestore, noteContent, MAX_BACKUP_BYTES } from "./panel/note-backup.mjs";

const STORAGE_KEY = "noteDraft";
const meetingNameInput = document.getElementById("meetingName");
const titleLockButton = document.getElementById("titleLockButton");
const meetingDateInput = document.getElementById("meetingDate");
const meetingDateDisplay = document.getElementById("meetingDateDisplay");
const notesInput = document.getElementById("notes");
const setNowButton = document.getElementById("setNow");
const openDatePickerButton = document.getElementById("openDatePicker");
const datePicker = document.getElementById("datePicker");
const dateGrid = document.getElementById("dateGrid");
const dateMonthLabel = document.getElementById("dateMonth");
const datePrev = document.getElementById("datePrev");
const dateNext = document.getElementById("dateNext");
const dateToday = document.getElementById("dateToday");
const dateDone = document.getElementById("dateDone");
const timeHourDec = document.getElementById("timeHourDec");
const timeHourInc = document.getElementById("timeHourInc");
const timeMinuteDec = document.getElementById("timeMinuteDec");
const timeMinuteInc = document.getElementById("timeMinuteInc");
const timeHourValue = document.getElementById("timeHourValue");
const timeMinuteValue = document.getElementById("timeMinuteValue");
const openWindowButton = document.getElementById("openWindow");
const attachWindowButton = document.getElementById("attachWindow");
const saveButton = document.getElementById("saveBtn");
const clearButton = document.getElementById("clearBtn");
const saveAsBtn = document.getElementById("saveAsBtn");
const toolbar = document.getElementById("noteFormatting");
const statusMessage = document.getElementById("statusMessage");
const wordCount = document.getElementById("wordCount");
const characterCount = document.getElementById("characterCount");
const selectionCapture = document.getElementById("selectionCapture");
const selectionPreview = document.getElementById("selectionPreview");
const addSelectionBtn = document.getElementById("addSelectionBtn");
const dismissSelectionBtn = document.getElementById("dismissSelectionBtn");
const metaSection = document.getElementById("metaSection");
const notesSection = document.getElementById("notesSection");
const libraryToggleBtn = document.getElementById("libraryToggleBtn");
const libraryView = document.getElementById("libraryView");
const librarySearchInput = document.getElementById("librarySearch");
const libraryExportAllBtn = document.getElementById("libraryExportAllBtn");
const libraryList = document.getElementById("libraryList");
const libraryEmptyState = document.getElementById("libraryEmptyState");
const libraryImportBtn = document.getElementById("libraryImportBtn");
const libraryImportInput = document.getElementById("libraryImportInput");
const librarySortSelect = document.getElementById("librarySortSelect");
const libraryFilterSiteBtn = document.getElementById("libraryFilterSiteBtn");
const libraryMultiSelectBtn = document.getElementById("libraryMultiSelectBtn");
const libraryBulkBar = document.getElementById("libraryBulkBar");
const libraryBulkCount = document.getElementById("libraryBulkCount");
const libraryBulkDeleteBtn = document.getElementById("libraryBulkDeleteBtn");
const libraryBulkCancelBtn = document.getElementById("libraryBulkCancelBtn");

const NoteUtils = window.NoteUtils;
if (!NoteUtils) {
  throw new Error("NoteUtils not loaded.");
}

const NoteLibrary = window.NoteLibrary;
if (!NoteLibrary) {
  throw new Error("NoteLibrary not loaded.");
}

const {
  formatDateTime,
  sanitizeMeetingName,
  normalizeUrl,
  normalizeImageSrc,
  SUPPORTED_IMAGE_TYPES,
  buildLibraryEntry,
  getActiveTab,
} = NoteUtils;

const DEBUG_KEY = "debugLogsEnabled";
const TITLE_LOCK_KEY = "titleLockEnabled";
const MAX_PASTED_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGES_PER_PASTE = 8;
const state = createPanelState();
const storage = createStorage(
  chrome.storage.local,
  () => chrome.runtime.lastError || null
);
const storageGet = storage.get;
const storageGetMultiple = storage.get;
const storageSet = storage.set;
const storageRemove = storage.remove;
const noteLink = createNoteLink({ library: NoteLibrary, storage: chrome.storage.local });
let noteBaseline = null, openingEditor = false;
let dockedWindowId = null;
const urlParams = new URLSearchParams(window.location.search);
const isStandalone = urlParams.get("standalone") === "1";
const sourceTabIdParam = Number(urlParams.get("sourceTabId"));
const sourceTabId =
  Number.isInteger(sourceTabIdParam) && sourceTabIdParam > 0
    ? sourceTabIdParam
    : null;
const sourceTitleParam = urlParams.get("sourceTitle") || "";
const sourceUrlParam = urlParams.get("sourceUrl") || "";

if (isStandalone) {
  document.body.classList.add("standalone");
}

const TOAST_TRANSITION_MS = 160;

const showToast = (
  message,
  { timeoutMs = 1800, variant = "default" } = {}
) => {
  if (!statusMessage) return;
  window.clearTimeout(state.toastTimer);
  statusMessage.textContent = message || "";
  statusMessage.classList.toggle("is-visible", Boolean(message));
  statusMessage.classList.toggle("is-error", variant === "error");
  if (timeoutMs > 0) {
    state.toastTimer = window.setTimeout(() => {
      if (statusMessage.textContent === message) {
        statusMessage.classList.remove("is-visible");
        window.setTimeout(() => {
          if (statusMessage.textContent === message) {
            statusMessage.textContent = "";
            statusMessage.classList.remove("is-error");
          }
        }, TOAST_TRANSITION_MS);
      }
    }, timeoutMs);
  }
};

const debugLog = (message, data = {}) => {
  if (!state.debugEnabled) return;
  try {
    console.log("[Jot it][panel]", message, data);
    chrome.runtime.sendMessage({
      type: "DEBUG_LOG",
      scope: "panel",
      message,
      data,
    });
  } catch (error) {
    // ignore
  }
};

const loadDebugFlag = () => {
  chrome.storage.local.get(DEBUG_KEY, (result) => {
    if (chrome.runtime.lastError) return;
    state.debugEnabled = Boolean(result?.[DEBUG_KEY]);
  });
};

const updateTitleLockButton = () => {
  if (!titleLockButton) return;
  titleLockButton.checked = state.title.locked;
};

// Web images that couldn't be downloaded stay as links (ADR-0026).
const withKeptImagesNote = (message, exportData) =>
  exportData?.remoteImagesKept
    ? `${message.replace(/\.$/, "")}. Some web images stay as links; turn on Page selections to save them.`
    : message;

const setStatus = (message, timeoutMs = 0) => {
  showToast(message, { timeoutMs });
};

const reportError = (message, error) => {
  console.warn(message, error);
  showToast(message, { timeoutMs: 5000, variant: "error" });
};

const setTitleLocked = (locked, { persist = true } = {}) => {
  const nextValue = Boolean(locked);
  if (state.title.locked === nextValue) return;
  state.title.locked = nextValue;
  updateTitleLockButton();
  if (persist) {
    storageSet({ [TITLE_LOCK_KEY]: state.title.locked }).catch(() => {});
  }
};

const getSelectionPreviewText = (text) => {
  const normalized = (text || "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length > 110
    ? `${normalized.slice(0, 107).trim()}...`
    : normalized;
};

const clearPendingPageSelection = () => {
  state.editor.pendingSelection = null;
  if (selectionCapture) {
    selectionCapture.hidden = true;
  }
  if (selectionPreview) {
    selectionPreview.textContent = "";
  }
};

const showPendingPageSelection = (selection) => {
  const preview = getSelectionPreviewText(selection?.text || "");
  if (!preview || !selectionCapture || !selectionPreview) return;
  state.editor.pendingSelection = selection;
  selectionPreview.textContent = preview;
  selectionCapture.hidden = false;
};
if (chrome?.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[NOTE_CHANGE_KEY] && state.initialized && !openingEditor) {
      refreshCurrentNote().catch(error => reportError(error instanceof NoteConflictError ? error.message : "Couldn't sync this note.", error));
    }
    if (Object.prototype.hasOwnProperty.call(changes, DEBUG_KEY)) {
      state.debugEnabled = Boolean(changes[DEBUG_KEY].newValue);
    }
    if (Object.prototype.hasOwnProperty.call(changes, TITLE_LOCK_KEY)) {
      state.title.locked = Boolean(changes[TITLE_LOCK_KEY].newValue);
      updateTitleLockButton();
      state.storage.refreshed[TITLE_LOCK_KEY] = true;
    }
  });
}

loadDebugFlag();
debugLog("panel initialized");

const getCurrentHost = () => {
  if (!state.page.currentUrl) return null;
  const normalized = normalizeUrl(state.page.currentUrl) || state.page.currentUrl;
  try {
    return new URL(normalized).hostname;
  } catch (error) {
    return null;
  }
};

const recordPageVisit = (url, title) => {
  const normalized = normalizeUrl(url);
  if (!normalized) return;
  const safeTitle =
    typeof title === "string" && title.trim() ? title.trim() : normalized;
  const lastEntry = state.page.history[state.page.history.length - 1];
  if (lastEntry?.url === normalized) {
    lastEntry.title = safeTitle;
    return;
  }
  if (state.page.history.some((entry) => entry.url === normalized)) return;
  state.page.history.push({ url: normalized, title: safeTitle, visitedAt: Date.now() });
  if (state.page.history.length > 100) {
    state.page.history = state.page.history.slice(-100);
  }
};

const normalizePageHistory = (entries) => {
  if (!Array.isArray(entries)) return [];
  const normalizedEntries = [];
  entries.forEach((entry) => {
    const url = normalizeUrl(entry?.url);
    if (!url || normalizedEntries.some((item) => item.url === url)) return;
    const title =
      typeof entry?.title === "string" && entry.title.trim()
        ? entry.title.trim()
        : url;
    const visitedAt = Number.isFinite(entry?.visitedAt)
      ? entry.visitedAt
      : Date.now();
    normalizedEntries.push({ url, title, visitedAt });
  });
  return normalizedEntries.slice(-100);
};

const {
  downloadImageAttachments,
  downloadMarkdown,
  prepareNoteExport,
  writeAttachmentsToDirectory,
  writeNoteToDirectory,
  writeTextFile,
} = createExportService({
  noteUtils: NoteUtils,
  normalizePageHistory,
});

const shouldAutoUpdateTitle = () => {
  if (state.title.locked || state.title.userEdited) return false;
  return !hasNoteContent() || !meetingNameInput.value.trim();
};

// Jot it's own pages (the editor tab, a detached panel) are not the page the
// note is about: don't take their title or record them as a visited page.
const isOwnExtensionPage = (url) =>
  typeof url === "string" && url.startsWith(chrome.runtime.getURL(""));

const updateTitleFromActiveTab = async () => {
  if (isStandalone) {
    if (Number.isInteger(sourceTabId)) {
      try {
        const tab = await new Promise((resolve) => {
          chrome.tabs.get(sourceTabId, (result) => {
            if (chrome.runtime.lastError) {
              resolve(null);
              return;
            }
            resolve(result || null);
          });
        });
        if (tab && isOwnExtensionPage(tab.url)) return;
        if (tab) {
          const title = typeof tab.title === "string" ? tab.title.trim() : "";
          state.title.currentPage = title;
          if (shouldAutoUpdateTitle()) {
            meetingNameInput.value = title;
            state.title.lastAutomatic = title;
            state.title.userEdited = false;
          }
          state.page.currentUrl = typeof tab.url === "string" ? tab.url : "";
          recordPageVisit(state.page.currentUrl, state.title.currentPage);
          debouncedSaveDraft();
          return;
        }
      } catch (error) {
        // fall through to params
      }
    }
    if (sourceTitleParam) {
      state.title.currentPage = sourceTitleParam;
      if (shouldAutoUpdateTitle()) {
        meetingNameInput.value = sourceTitleParam;
        state.title.lastAutomatic = sourceTitleParam;
        state.title.userEdited = false;
      }
      if (sourceUrlParam) {
        state.page.currentUrl = sourceUrlParam;
      }
      recordPageVisit(state.page.currentUrl, state.title.currentPage);
      debouncedSaveDraft();
      return;
    }
  }
  const tab = await getActiveTab();
  if (!tab || isOwnExtensionPage(tab.url)) return;
  const title = typeof tab.title === "string" ? tab.title.trim() : "";
  state.title.currentPage = title;
  const tabId = Number.isInteger(tab.id) ? tab.id : null;
  const tabUrl = typeof tab.url === "string" ? tab.url : "";
  const tabChanged = tabId !== state.title.lastTabId || tabUrl !== state.title.lastTabUrl;
  const shouldUpdateTitle = shouldAutoUpdateTitle();
  if (!tabChanged && !shouldUpdateTitle) return;
  let didUpdate = false;
  if (shouldUpdateTitle) {
    meetingNameInput.value = title;
    state.title.lastAutomatic = title;
    state.title.userEdited = false;
    didUpdate = true;
  }
  if (tabChanged) {
    state.title.lastTabId = tabId;
    state.title.lastTabUrl = tabUrl;
    state.page.currentUrl = tabUrl;
    recordPageVisit(state.page.currentUrl, state.title.currentPage);
    didUpdate = true;
  }
  if (didUpdate) {
    debouncedSaveDraft();
  }
};

const announcePanelOpen = (tabId) => {
  if (!Number.isInteger(tabId)) return;
  chrome.runtime.sendMessage({ type: "PANEL_OPEN", tabId }, () => {
    if (chrome.runtime.lastError) {
      // Background may be sleeping; ignore.
    }
  });
};

const setPanelTabId = (tabId) => {
  if (openingEditor) return;
  if (!Number.isInteger(tabId)) return;
  if (state.page.panelTabId === tabId) return;
  if (state.page.panelTabId) {
    chrome.runtime.sendMessage({ type: "PANEL_CLOSE", tabId: state.page.panelTabId }, () => {
      if (chrome.runtime.lastError) {
        // Background may be sleeping; ignore.
      }
    });
  }
  state.page.panelTabId = tabId;
  announcePanelOpen(state.page.panelTabId);
};

const syncPanelOpenState = () => {
  if (openingEditor) return;
  if (state.page.panelTabId) {
    announcePanelOpen(state.page.panelTabId);
    return;
  }
  chrome.runtime.sendMessage({ type: "PANEL_OPEN_ACTIVE" }, (response) => {
    if (chrome.runtime.lastError) {
      return;
    }
    if (response?.tabId && Number.isInteger(response.tabId)) {
      state.page.panelTabId = response.tabId;
    }
  });
};


const pluralize = (count, singular, plural = `${singular}s`) =>
  `${count} ${count === 1 ? singular : plural}`;

const wordSegmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: "word" })
    : null;

const countWords = (text) => {
  const normalized = (text || "").trim();
  if (!normalized) return 0;
  if (wordSegmenter) {
    return Array.from(wordSegmenter.segment(normalized)).filter(
      (segment) => segment.isWordLike
    ).length;
  }
  return normalized.split(/\s+/).filter(Boolean).length;
};

const updateEditorStats = () => {
  const text = (noteEditor.selectedText || noteEditor.text).replace(/(!\[[^\]\n]*\]\()data:image\/[^)\s]+\)/gi, "$1)");
  wordCount.textContent = pluralize(countWords(text), "word");
  characterCount.textContent = pluralize(text.length, "character");
  wordCount.parentElement.title = `${wordCount.textContent}, ${characterCount.textContent}`;
};

const hasNoteContent = () => Boolean(noteEditor.text.trim());

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result || "")));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });

const markdownImage = ({ src, alt = "Image" }) => {
  const safeSrc = normalizeImageSrc(src);
  if (!safeSrc) return "";
  const label = alt.replace(/[\r\n\[\]]/g, " ").trim() || "Image";
  return `![${label}](${encodeMarkdownDestination(safeSrc)})`;
};

const encodeMarkdownDestination = (url) => url.replaceAll("(", "%28").replaceAll(")", "%29");

const getClipboardImageFiles = (clipboard) => {
  const items = Array.from(clipboard?.items || []);
  return items
    .filter(
      (item) =>
        item.kind === "file" &&
        SUPPORTED_IMAGE_TYPES.has((item.type || "").toLowerCase())
    )
    .map((item) => item.getAsFile())
    .filter(Boolean)
    .slice(0, MAX_IMAGES_PER_PASTE);
};

const getClipboardHtmlImages = (clipboard) => {
  const html = clipboard?.getData("text/html") || "";
  if (!html.trim()) return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  return Array.from(doc.querySelectorAll("img"))
    .map((img) => ({
      src: normalizeImageSrc(img.currentSrc || img.src || img.getAttribute("src") || ""),
      alt: img.getAttribute("alt") || "Web image",
    }))
    .filter((image) => image.src)
    .slice(0, MAX_IMAGES_PER_PASTE);
};

const insertPastedImageFiles = async (files) => {
  const revision = noteEditor.revision;
  const images = [];
  for (const file of files) {
    if (file.size > MAX_PASTED_IMAGE_BYTES) {
      showToast("Image is too large to paste.", { timeoutMs: 2600, variant: "error" });
      continue;
    }
    try {
      const src = await readFileAsDataUrl(file);
      const image = markdownImage({ src, alt: file.name || "Pasted image" });
      if (image) images.push(image);
    } catch (error) {
      reportError("Couldn't paste image.", error);
    }
  }
  if (images.length && revision === noteEditor.revision) {
    noteEditor.insert(images.join("\n\n"), { block: true });
    showToast("Image added.", { timeoutMs: 1600 });
  }
};

const handleNotePaste = (event) => {
  const clipboard = event.clipboardData;
  if (!clipboard) return false;
  const files = getClipboardImageFiles(clipboard);
  if (files.length) {
    void insertPastedImageFiles(files);
    return true;
  }
  const images = getClipboardHtmlImages(clipboard).map(markdownImage).filter(Boolean);
  if (!images.length) return false;
  noteEditor.insert(images.join("\n\n"), { block: true });
  showToast("Image reference added.", { timeoutMs: 1600 });
  return true;
};

const getFormData = () => ({
  meetingName: meetingNameInput.value,
  meetingDate: meetingDateInput.value,
  notes: noteEditor.text,
  pageUrl: state.page.currentUrl,
  pageHistory: normalizePageHistory(state.page.history),
});

const getDraftData = (formData = getFormData()) => ({
  ...formData,
  cursorOffset: noteEditor.selection.head,
  editorFocused: noteEditor.hasFocus,
  libraryEntryId: state.library.currentEntryId,
});

const setFormData = ({
  meetingName,
  meetingDate,
  notes,
  pageUrl,
  pageHistory: savedPageHistory,
  libraryEntryId,
}) => {
  meetingNameInput.value = meetingName || "";
  meetingDateInput.value = meetingDate || toLocalDateTimeValue();
  datePickerController.updateDisplay();
  state.page.currentUrl = pageUrl || state.page.currentUrl;
  state.page.history = normalizePageHistory(savedPageHistory);
  state.library.currentEntryId = libraryEntryId || null;
  noteBaseline = libraryEntryId ? (notes || "") : null;
  noteEditor.setText(notes || "");
  updateEditorStats();
};

const persistDraft = async (formData, draft, titleWasEdited) => {
  if (hasRealNoteContent(formData, titleWasEdited) || draft.libraryEntryId) {
    try {
      await persistNoteToLibrary(formData, draft);
      return;
    } catch (error) {
      reportError(error instanceof NoteConflictError ? error.message : "Couldn't save this note to your library.", error);
      if (error instanceof NoteConflictError) return;
    }
  }
  try {
    await storageSet({ [STORAGE_KEY]: { ...draft, libraryEntryId: state.library.currentEntryId } });
  } catch (error) {
    reportError("Couldn't save draft locally.", error);
  }
};

const saveDraft = () => {
  const formData = getFormData();
  const draft = getDraftData(formData);
  const titleWasEdited = state.title.userEdited;
  state.draftSaveQueue = state.draftSaveQueue.then(
    () => persistDraft(formData, draft, titleWasEdited),
    () => persistDraft(formData, draft, titleWasEdited)
  );
  return state.draftSaveQueue;
};

const debouncedSaveDraft = debounce(saveDraft, 300);

const datePickerController = createDatePicker({
  elements: {
    input: meetingDateInput,
    display: meetingDateDisplay,
    picker: datePicker,
    grid: dateGrid,
    monthLabel: dateMonthLabel,
    openButton: openDatePickerButton,
    previousButton: datePrev,
    nextButton: dateNext,
    todayButton: dateToday,
    doneButton: dateDone,
    setNowButton,
    hourDecreaseButton: timeHourDec,
    hourIncreaseButton: timeHourInc,
    minuteDecreaseButton: timeMinuteDec,
    minuteIncreaseButton: timeMinuteInc,
    hourValue: timeHourValue,
    minuteValue: timeMinuteValue,
  },
  formatDateTime: date => `${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date)} · ${new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(date)}`,
  onChange: debouncedSaveDraft,
});

// Library side effect of autosave, never of Save/Save As — see ADR-0007 and
// docs/specs/note-library.md. `data` is the same pre-export
// shape getFormData() already builds (Markdown with data-URI/remote image
// references intact, not the attachments/-rewritten export form), so a
// library entry can be reloaded straight back into the editor via
// Markdown with no conversion step. Conflicts preserve both editors' text;
// other library failures still allow the independent draft fallback.
const persistNoteToLibrary = async (data, draft) => {
  const now = Date.now();
  // Allocate before I/O so overlapping first saves share the same identity.
  const id = state.library.currentEntryId || NoteLibrary.generateId();
  state.library.currentEntryId = id;
  const existing = await NoteLibrary.getEntry(id);
  const metadata = buildLibraryEntry({
    data: { ...data, pageHistory: normalizePageHistory(data.pageHistory) },
    existing, id, now,
  });
  await noteLink.save({ id, text: data.notes, baseline: noteBaseline,
    metadata, draft });
  state.library.currentEntryId = id;
  noteBaseline = data.notes;
};

const refreshCurrentNote = async () => {
  await state.draftSaveQueue;
  if (state.library.viewOpen) await loadLibraryList();
  const id = state.library.currentEntryId;
  if (!id) return;
  const entry = await noteLink.read(id);
  if (!entry || state.library.currentEntryId !== id) return;
  const result = reconcileNoteText(noteEditor.text, noteBaseline, entry.notes);
  noteBaseline = result.baseline;
  if (result.text !== noteEditor.text) {
    debouncedSaveDraft.cancel();
    const caret = noteEditor.selection.head;
    noteEditor.setText(result.text);
    noteEditor.restoreCaret(Math.min(caret, result.text.length), noteEditor.hasFocus);
    updateEditorStats();
  }
};

const saveNoteToLibrary = (data) => {
  state.library.saveQueue = state.library.saveQueue.then(
    () => persistNoteToLibrary(data),
    () => persistNoteToLibrary(data)
  );
  return state.library.saveQueue;
};

// Whether the editor holds real, user-authored content worth keeping as
// its own library entry — deliberately stricter than "editor is non-empty":
// the title auto-fills from the active tab as soon as the panel opens (see
// context-title-suggestion.md), so a plain non-empty check would spawn a
// library entry from that alone. Require actual note-body Markdown (including
// an image or formatting block), or a deliberately edited title.
const hasRealNoteContent = (
  data = getFormData(),
  titleWasEdited = state.title.userEdited
) =>
  Boolean(
    String(data.notes || "").trim() ||
      (titleWasEdited && String(data.meetingName || "").trim())
  );

// Ensures the note currently in the editor is captured in the library
// before switching away from it (New note / opening a different library
// entry) — normal autosave already keeps it within ~300ms, this just
// removes any dependency on that debounce's timing for an action that's
// about to replace the editor's content outright.
const flushLibrarySync = async () => {
  await state.draftSaveQueue;
  const data = getFormData();
  if (!hasRealNoteContent(data) && !state.library.currentEntryId) return;
  await saveNoteToLibrary(data);
};

const noteSnippet = (markdown, maxLen = 90) => {
  const plain = (markdown || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*_>#=~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen).trimEnd()}…` : plain;
};

const openLibraryEntry = async (id) => {
  // No confirmation needed: the note currently in the editor is already
  // autosaved to its own library entry (or about to be, via this flush) —
  // switching to a different one doesn't discard anything.
  let entry;
  try {
    await flushLibrarySync();
    entry = await NoteLibrary.getEntry(id);
  } catch (error) {
    reportError("Couldn't open that note.", error);
    return;
  }
  if (!entry) return;
  setFormData({
    meetingName: entry.title,
    meetingDate: entry.meetingDate,
    notes: entry.notes,
    pageUrl: state.page.currentUrl,
    pageHistory: entry.pageHistory,
    libraryEntryId: entry.id,
  });
  debouncedSaveDraft();
  setLibraryViewOpen(false);
};

const deleteLibraryEntryPrompt = async (entry) => {
  const label = entry.title || "this note";
  const confirmed = window.confirm(
    `Remove "${label}" from the library? This only removes it from Jot it! — it does not delete or affect the exported .md file already on disk.`
  );
  if (!confirmed) return;
  try {
    await NoteLibrary.deleteEntry(entry.id);
    if (state.library.currentEntryId === entry.id) {
      state.library.currentEntryId = null;
    }
    await loadLibraryList();
  } catch (error) {
    reportError("Couldn't remove that note from the library.", error);
  }
};

// Pinned entries always sort first regardless of the chosen sort mode;
// within each group (pinned / not pinned), "updated" reuses the
// already-reverse-chronological order NoteLibrary.listEntries() returns
// (an IndexedDB cursor on the updatedAt index), "created"/"title" re-sort
// client-side over the already-loaded cache — the library is expected to
// stay at a personal-notes scale, not a scale where this matters.
const sortLibraryEntries = (entries, mode) => {
  const copy = [...entries];
  if (mode === "created") {
    copy.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } else if (mode === "title") {
    copy.sort((a, b) =>
      (a.title || "").localeCompare(b.title || "", undefined, {
        sensitivity: "base",
      })
    );
  }
  return copy;
};

const entryMatchesCurrentSite = (entry, host) => {
  if (!host) return false;
  return (entry.pageHistory || []).some((page) => {
    try {
      return new URL(page.url).hostname === host;
    } catch (error) {
      return false;
    }
  });
};

const updateLibraryBulkBar = () => {
  if (!libraryBulkBar) return;
  libraryBulkBar.hidden = !state.library.multiSelect;
  const count = state.library.selectedIds.size;
  if (libraryBulkCount) {
    libraryBulkCount.textContent = `${pluralize(count, "note")} selected`;
  }
  if (libraryBulkDeleteBtn) {
    libraryBulkDeleteBtn.disabled = count === 0;
  }
};

const exitLibraryMultiSelectMode = () => {
  state.library.multiSelect = false;
  state.library.selectedIds.clear();
  libraryMultiSelectBtn?.classList.remove("active");
  libraryMultiSelectBtn?.setAttribute("aria-pressed", "false");
  updateLibraryBulkBar();
  renderLibraryList(librarySearchInput?.value || "");
};

// Pin/unpin never touches updatedAt/createdAt — it's a display-order
// preference, not an edit to the note itself, so it shouldn't bump a note
// to the top of "recently updated" or count as a real change.
const toggleLibraryEntryPinned = async (entry) => {
  try {
    await NoteLibrary.putEntry({ ...entry, pinned: !entry.pinned });
    await loadLibraryList();
  } catch (error) {
    reportError("Couldn't update that note.", error);
  }
};

const deleteSelectedLibraryEntries = async () => {
  const ids = Array.from(state.library.selectedIds);
  if (!ids.length) return;
  const confirmed = window.confirm(
    `Remove ${pluralize(ids.length, "note")} from the library? This only removes them from Jot it! — it does not delete or affect any exported .md files already on disk.`
  );
  if (!confirmed) return;
  try {
    for (const id of ids) {
      await NoteLibrary.deleteEntry(id);
      if (state.library.currentEntryId === id) state.library.currentEntryId = null;
    }
    showToast(`Deleted ${pluralize(ids.length, "note")}`, { timeoutMs: 1800 });
  } catch (error) {
    reportError("Couldn't remove some notes from the library.", error);
  } finally {
    exitLibraryMultiSelectMode();
    await loadLibraryList();
  }
};

const renderLibraryList = (searchTerm) => {
  if (!libraryList) return;
  const term = (searchTerm || "").trim().toLowerCase();
  const currentHost = getCurrentHost();

  let base = state.library.entries;
  if (state.library.filterThisSite) {
    base = base.filter((entry) => entryMatchesCurrentSite(entry, currentHost));
  }

  const filtered = !term
    ? base
    : base.filter((entry) => {
        const haystack = [
          entry.title || "",
          entry.notes || "",
          ...(entry.pageHistory || []).map((page) => page.title || ""),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(term);
      });

  const sorted = sortLibraryEntries(filtered, state.library.sortMode);
  const ordered = [
    ...sorted.filter((entry) => entry.pinned),
    ...sorted.filter((entry) => !entry.pinned),
  ];

  libraryList.innerHTML = "";
  // Select is a mode for existing notes, so it only shows when there are some (ADR-0033).
  if (libraryMultiSelectBtn) libraryMultiSelectBtn.hidden = !state.library.entries.length;

  if (libraryEmptyState) {
    if (!state.library.entries.length) {
      libraryEmptyState.hidden = false;
      libraryEmptyState.textContent =
        "Notes save here automatically as you write.";
    } else if (!ordered.length && term) {
      libraryEmptyState.hidden = false;
      libraryEmptyState.textContent = "No notes match your search.";
    } else if (!ordered.length && state.library.filterThisSite) {
      libraryEmptyState.hidden = false;
      libraryEmptyState.textContent = "No saved notes from this site yet.";
    } else {
      libraryEmptyState.hidden = true;
    }
    const emptyWrapper = document.getElementById("libraryEmpty");
    if (emptyWrapper) emptyWrapper.hidden = libraryEmptyState.hidden;
    const emptyImport = document.getElementById("libraryEmptyImportBtn");
    if (emptyImport) emptyImport.hidden = state.library.entries.length > 0;
  }

  ordered.forEach((entry) => {
    const row = document.createElement("div");
    row.className = "library-row";
    if (entry.pinned) row.classList.add("is-pinned");
    if (entry.id === state.library.currentEntryId) row.classList.add("is-current");
    row.dataset.id = entry.id;

    if (state.library.multiSelect) {
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "library-row__checkbox";
      checkbox.checked = state.library.selectedIds.has(entry.id);
      checkbox.setAttribute(
        "aria-label",
        `Select "${entry.title || "Untitled note"}"`
      );
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          state.library.selectedIds.add(entry.id);
        } else {
          state.library.selectedIds.delete(entry.id);
        }
        updateLibraryBulkBar();
      });
      row.appendChild(checkbox);
    }

    const open = document.createElement("button");
    open.type = "button";
    open.className = "library-row__open";

    const titleEl = document.createElement("span");
    titleEl.className = "library-row__title";
    titleEl.textContent = entry.title || "Untitled note";

    const dateEl = document.createElement("span");
    dateEl.className = "library-row__date";
    dateEl.textContent = formatDateTime(new Date(entry.updatedAt));

    const snippetEl = document.createElement("span");
    snippetEl.className = "library-row__snippet";
    snippetEl.textContent = noteSnippet(entry.notes);

    open.append(titleEl, dateEl, snippetEl);
    open.addEventListener("click", () => {
      if (state.library.multiSelect) {
        const checkbox = row.querySelector(".library-row__checkbox");
        if (checkbox) {
          checkbox.checked = !checkbox.checked;
          checkbox.dispatchEvent(new Event("change"));
        }
        return;
      }
      openLibraryEntry(entry.id);
    });
    row.appendChild(open);

    if (!state.library.multiSelect) {
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "library-row__pin";
      pin.classList.toggle("is-pinned", Boolean(entry.pinned));
      pin.setAttribute("aria-pressed", String(Boolean(entry.pinned)));
      const pinLabel = entry.pinned ? "Unpin note" : "Pin note";
      pin.setAttribute("aria-label", pinLabel);
      pin.title = pinLabel;
      pin.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M12 17v5" />' +
        '<path d="M9 3h6l1 5 3 2-1 3H6l-1-3 3-2z" />' +
        "</svg>";
      pin.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleLibraryEntryPinned(entry);
      });
      row.appendChild(pin);

      const save = document.createElement("button");
      save.type = "button";
      save.className = "library-row__save";
      save.setAttribute("aria-label", "Save .md");
      save.title = "Save .md";
      save.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />' +
        '<polyline points="7 10 12 15 17 10" />' +
        '<line x1="12" y1="15" x2="12" y2="3" />' +
        "</svg>";
      save.addEventListener("click", (event) => {
        event.stopPropagation();
        exportLibraryEntry(entry);
      });
      row.appendChild(save);

      const del = document.createElement("button");
      del.type = "button";
      del.className = "library-row__delete";
      del.setAttribute("aria-label", "Remove from library");
      del.title = "Remove from library (does not delete the exported file)";
      del.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<polyline points="4 7 20 7" />' +
        '<path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />' +
        '<line x1="10" y1="11" x2="10" y2="17" />' +
        '<line x1="14" y1="11" x2="14" y2="17" />' +
        "</svg>";
      del.addEventListener("click", (event) => {
        event.stopPropagation();
        deleteLibraryEntryPrompt(entry);
      });
      row.appendChild(del);
    }

    libraryList.appendChild(row);
  });
  applyLibraryRoving();
};

// The library list is one tab stop; arrows move between notes and letter
// keys act on the focused note (command registry, ADR-0030).
const libraryRows = () => Array.from(libraryList?.querySelectorAll(".library-row") || []);
const applyLibraryRoving = () => {
  const rows = libraryRows();
  const target = rows.find((row) => row.dataset.id === state.library.focusId)
    || rows.find((row) => row.dataset.id === state.library.currentEntryId) || rows[0];
  for (const row of rows) {
    for (const control of row.querySelectorAll("button, input")) control.tabIndex = -1;
    row.querySelector(".library-row__open").tabIndex = row === target ? 0 : -1;
  }
};
const focusLibraryRow = (row) => {
  if (!row) return;
  state.library.focusId = row.dataset.id;
  applyLibraryRoving();
  row.querySelector(".library-row__open")?.focus();
};
const libraryEntryFor = (row) => state.library.entries.find((entry) => entry.id === row?.dataset.id);

libraryList?.addEventListener("keydown", async (event) => {
  const row = event.target.closest?.(".library-row");
  if (!row || event.defaultPrevented || event.altKey) return;
  const rows = libraryRows();
  const index = rows.indexOf(row);
  const mod = isMacPlatform() ? event.metaKey : event.ctrlKey;
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const entry = libraryEntryFor(row);
  if (mod) {
    if (key === "a" && state.library.multiSelect) {
      event.preventDefault();
      for (const item of rows) state.library.selectedIds.add(item.dataset.id);
      for (const checkbox of libraryList.querySelectorAll(".library-row__checkbox")) checkbox.checked = true;
      updateLibraryBulkBar();
    }
    return;
  }
  const move = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: rows.length - 1 }[key];
  if (move !== undefined) {
    event.preventDefault();
    focusLibraryRow(rows[Math.max(0, Math.min(rows.length - 1, move))]);
    return;
  }
  if (key === "/") { event.preventDefault(); librarySearchInput?.focus(); return; }
  if (key === "Escape") { event.preventDefault(); setLibraryViewOpen(false); return; }
  if (!entry) return;
  if (state.library.multiSelect) {
    if (key === " ") {
      event.preventDefault();
      const checkbox = row.querySelector(".library-row__checkbox");
      checkbox.checked = !checkbox.checked;
      checkbox.dispatchEvent(new Event("change"));
    } else if (key === "Delete" || key === "Backspace") {
      event.preventDefault();
      await deleteSelectedLibraryEntries();
    }
    return;
  }
  if (key === "p") { event.preventDefault(); state.library.focusId = entry.id; await toggleLibraryEntryPinned(entry); focusLibraryRow(libraryRows().find((item) => item.dataset.id === entry.id)); }
  else if (key === "e") { event.preventDefault(); await exportLibraryEntry(entry); }
  else if (key === "Delete" || key === "Backspace") {
    event.preventDefault();
    const neighbour = rows[index + 1] || rows[index - 1];
    state.library.focusId = neighbour?.dataset.id || null;
    await deleteLibraryEntryPrompt(entry);
    const next = libraryRows().find((item) => item.dataset.id === state.library.focusId) || libraryRows()[Math.min(index, libraryRows().length - 1)];
    if (next) focusLibraryRow(next); else librarySearchInput?.focus();
  }
});
librarySearchInput?.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown") {
    const rows = libraryRows();
    if (!rows.length) return;
    event.preventDefault();
    focusLibraryRow(rows.find((row) => row.querySelector(".library-row__open").tabIndex === 0) || rows[0]);
  } else if (event.key === "Escape" && !librarySearchInput.value) {
    event.preventDefault();
    setLibraryViewOpen(false);
  }
});

const loadLibraryList = async () => {
  if (!libraryList) return;
  try {
    state.library.entries = await NoteLibrary.listEntries();
  } catch (error) {
    reportError("Couldn't load saved notes.", error);
    state.library.entries = [];
  }
  renderLibraryList(librarySearchInput?.value || "");
  updateLibraryBulkBar();
};

const setLibraryViewOpen = (open) => {
  state.library.viewOpen = open;
  if (libraryView) libraryView.hidden = !open;
  if (metaSection) metaSection.hidden = open;
  if (notesSection) notesSection.hidden = open;
  document.getElementById("panelFileActions").hidden = open;
  if (open) datePickerController.close();
  libraryToggleBtn?.classList.toggle("active", open);
  libraryToggleBtn?.setAttribute("aria-pressed", String(open));
  const sectionLabel = document.getElementById("panelSectionLabel");
  if (sectionLabel) sectionLabel.textContent = open ? "Library" : "Notes";
  if (!open && state.library.multiSelect) {
    exitLibraryMultiSelectMode();
  }
  if (open) {
    loadLibraryList();
    librarySearchInput?.focus();
  } else {
    noteEditor.focus();
  }
};

// Remembered save folder (ADR-0010). When set, Save and the library row
// export write into it instead of Downloads; Save As and Export all open
// their directory picker there. Access problems are always reported, never
// silently redirected to Downloads.
const saveFolderStore = createSaveFolderStore();

const loadSaveFolder = async () => {
  try {
    state.saveFolder.handle = await saveFolderStore.get();
  } catch (error) {
    reportError("Couldn't load the save folder.", error);
  }
};

const getPickerStartIn = () =>
  state.saveFolder.handle ? { startIn: state.saveFolder.handle } : {};

// Resolves to the remembered folder with write access, or null when Save
// should use Downloads. Must run before any slow await so the click's user
// gesture is still valid for Chrome's permission prompt.
const getWritableSaveFolder = async () => {
  const { handle } = state.saveFolder;
  return handle ? ensureFolderAccess(handle) : null;
};

const reportSaveFolderError = (error) => {
  if (error instanceof SaveFolderAccessError) {
    reportError(error.message, error);
    return;
  }
  const name = state.saveFolder.handle?.name || "the save folder";
  const message = `Couldn't write to "${name}". It may have been moved or deleted — use Save as to choose another folder.`;
  reportError(message, error);
  window.alert(message);
};

// Exports a single library entry straight to disk without opening it into
// the editor first — mirrors handleSave's exact single-note behavior
// (folder only if the note has image attachments, silent saveAs:false
// download falling back to saveAs:true on error), just operating on a
// stored entry's data instead of the live editor. Export construction is
// shared through prepareNoteExport(); only this path's disk-write fallback
// remains specific to the row action.
const exportLibraryEntry = async (entry) => {
  let saveFolder;
  try {
    saveFolder = await getWritableSaveFolder();
  } catch (error) {
    reportSaveFolderError(error);
    return;
  }
  const data = {
    meetingName: entry.title,
    meetingDate: entry.meetingDate,
    notes: entry.notes,
    pageHistory: entry.pageHistory,
  };
  try {
    const {
      downloadFilename,
      exportData,
      hasAttachments,
      exportRoot,
      noteDownloadFilename,
    } = await prepareNoteExport(data);
    const mimeType = "text/markdown";

    if (saveFolder) {
      try {
        await writeNoteToDirectory(saveFolder, {
          downloadFilename,
          exportData,
          exportRoot,
        });
      } catch (error) {
        reportSaveFolderError(error);
        return;
      }
      showToast(withKeptImagesNote(`Exported to "${saveFolder.name}"`, exportData), { timeoutMs: 1800 });
      return;
    }

    try {
      await downloadMarkdown(exportData.markdown, noteDownloadFilename, {
        saveAs: false,
        conflictAction: "uniquify",
        mimeType,
      });
      await downloadImageAttachments(exportData.attachments, exportRoot);
    } catch (error) {
      if (hasAttachments) {
        reportError("Image export failed. Please try again.", error);
        window.alert("Image export failed. Please try again.");
        return;
      }
      await downloadMarkdown(exportData.markdown, noteDownloadFilename, {
        saveAs: true,
        conflictAction: "uniquify",
        mimeType,
      });
      await downloadImageAttachments(exportData.attachments, exportRoot);
    }
    showToast(
      withKeptImagesNote(hasAttachments ? "Exported note folder to Downloads" : "Exported to Downloads", exportData),
      { timeoutMs: 1800 }
    );
  } catch (error) {
    reportError(`Couldn't export "${entry.title || "a note"}".`, error);
    window.alert("Save failed. Please try again.");
  }
};

// Reverses toYamlString (JSON.stringify) for the frontmatter scalars this
// app itself writes — not a general YAML parser, see toYamlString's own
// comment in buildYamlFrontmatter. Falls back to the raw trimmed string if
// JSON.parse fails, so a hand-edited file with an unquoted value still
// imports something reasonable instead of throwing.
const parseYamlScalarString = (raw) => {
  const trimmed = (raw || "").trim();
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    return trimmed.replace(/^"|"$/g, "");
  }
};

// Reads back a file this app exported (buildMarkdown/buildYamlFrontmatter) —
// deliberately scoped to round-tripping Jot it!'s own export format, not
// arbitrary Markdown/frontmatter from other tools. Returns null if the file
// doesn't start with a "---" frontmatter block at all; anything narrower
// than that (a missing field, an unexpected pages_visited shape) degrades
// gracefully field-by-field rather than rejecting the whole import, since a
// partially-recovered note is more useful than none.
const parseImportedNote = (text) => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text || "");
  if (!match) return null;
  const [, frontmatter, rest] = match;
  const lines = frontmatter.split(/\r?\n/);
  let title = "";
  let date = "";
  let time = "";
  const importedPageHistory = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const titleMatch = /^title:\s*(.+)$/.exec(line);
    if (titleMatch) {
      title = parseYamlScalarString(titleMatch[1]);
      continue;
    }
    const dateMatch = /^date:\s*(.+)$/.exec(line);
    if (dateMatch) {
      date = dateMatch[1].trim();
      continue;
    }
    const timeMatch = /^time:\s*(.+)$/.exec(line);
    if (timeMatch) {
      time = parseYamlScalarString(timeMatch[1]);
      continue;
    }
    if (/^pages_visited:\s*$/.test(line)) {
      let j = i + 1;
      while (j < lines.length && /^\s*-\s+/.test(lines[j])) {
        const itemMatch = /^\s*-\s+(.+)$/.exec(lines[j]);
        if (itemMatch) {
          const linkString = parseYamlScalarString(itemMatch[1]);
          const linkMatch = /^\[([^\]]*)\]\(([^)]*)\)$/.exec(linkString);
          if (linkMatch) {
            importedPageHistory.push({
              title: linkMatch[1] || linkMatch[2],
              url: linkMatch[2],
              visitedAt: Date.now(),
            });
          }
        }
        j += 1;
      }
      i = j - 1;
    }
  }

  const meetingDate =
    date && time ? `${date}T${time}` : toLocalDateTimeValue();
  let body = (rest || "").replace(/^\r?\n+/, "");
  const headingMatch = /^#[^\n]*\r?\n\r?\n?/.exec(body);
  if (headingMatch) {
    body = body.slice(headingMatch[0].length);
  }

  return {
    title: title || "Imported note",
    meetingDate,
    notes: body.trim(),
    pageHistory: importedPageHistory,
  };
};

const importLibraryEntryFromFile = async (file) => {
  try {
    const text = await file.text();
    const parsed = parseImportedNote(text);
    if (!parsed) {
      reportError(
        "That file doesn't look like a Jot it! export.",
        new Error("no frontmatter block found")
      );
      return;
    }
    const now = Date.now();
    await NoteLibrary.putEntry({
      id: NoteLibrary.generateId(),
      title: sanitizeMeetingName(parsed.title),
      meetingDate: parsed.meetingDate,
      notes: parsed.notes,
      pageHistory: normalizePageHistory(parsed.pageHistory),
      createdAt: now,
      updatedAt: now,
    });
    showToast("Note imported.", { timeoutMs: 1800 });
    await loadLibraryList();
  } catch (error) {
    reportError("Couldn't import that file.", error);
  }
};

// One-click "get everything back onto disk" — reuses the exact same
// per-note export mechanics as Save As (buildObsidianImageExport,
// writeTextFile/writeAttachmentsToDirectory, or the chrome.downloads
// fallback), just looped over every library entry. Every note gets its
// own subfolder under the chosen destination (<slug>/<filename>.md, +
// attachments/ if needed) — unlike a single Save As, this always creates
// a folder per note (even with no images) since many notes are being
// written into one shared destination and need distinguishable paths.
// See docs/specs/note-library.md.
const exportAllNotes = async () => {
  let directoryHandle = null;
  if (typeof window.showDirectoryPicker === "function") {
    try {
      directoryHandle = await window.showDirectoryPicker({
        mode: "readwrite",
        ...getPickerStartIn(),
      });
    } catch (error) {
      if (error?.name === "AbortError") return;
      reportError("Couldn't open folder picker.", error);
      return;
    }
  }

  await saveDraft();

  let entries;
  try {
    entries = await NoteLibrary.listEntries();
  } catch (error) {
    reportError("Couldn't load the note library.", error);
    return;
  }
  if (!entries.length) {
    showToast("No saved notes to export", { timeoutMs: 1800 });
    return;
  }

  let successCount = 0;
  for (const entry of entries) {
    const data = {
      meetingName: entry.title,
      meetingDate: entry.meetingDate,
      notes: entry.notes,
      pageHistory: entry.pageHistory,
    };
    try {
      const {
        downloadFilename,
        exportData,
        exportRoot: entryFolderName,
      } = await prepareNoteExport(data, { forceFolder: true });

      if (directoryHandle) {
        const entryDir = await directoryHandle.getDirectoryHandle(
          entryFolderName,
          { create: true }
        );
        await writeTextFile(
          entryDir,
          downloadFilename,
          exportData.markdown,
          "text/markdown"
        );
        await writeAttachmentsToDirectory(entryDir, exportData.attachments);
      } else {
        await downloadMarkdown(
          exportData.markdown,
          `${entryFolderName}/${downloadFilename}`,
          { saveAs: false, conflictAction: "uniquify", mimeType: "text/markdown" }
        );
        await downloadImageAttachments(exportData.attachments, entryFolderName);
        // Chrome warns/blocks after a handful of downloads triggered in
        // quick succession from one page — throttle between notes.
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      successCount += 1;
    } catch (error) {
      reportError(`Couldn't export "${entry.title || "a note"}".`, error);
    }
  }

  showToast(`Exported ${successCount} of ${entries.length} notes`, {
    timeoutMs: 2400,
  });
};

const handleSave = async () => {
  let saveFolder;
  try {
    saveFolder = await getWritableSaveFolder();
  } catch (error) {
    reportSaveFolderError(error);
    return;
  }
  await saveDraft();
  const data = getFormData();
  let prepared;
  try {
    prepared = await prepareNoteExport(data);
  } catch (error) {
    reportError("Couldn't prepare this note for export.", error);
    window.alert("Save failed. Please try again.");
    return;
  }
  const { exportData, hasAttachments, exportRoot, noteDownloadFilename } =
    prepared;
  const mimeType = "text/markdown";

  if (saveFolder) {
    try {
      await writeNoteToDirectory(saveFolder, prepared);
    } catch (error) {
      reportSaveFolderError(error);
      return;
    }
    showToast(withKeptImagesNote(`Exported to "${saveFolder.name}"`, exportData), { timeoutMs: 1800 });
    noteEditor.focus();
    return;
  }

  try {
    await downloadMarkdown(exportData.markdown, noteDownloadFilename, {
      saveAs: false,
      conflictAction: "uniquify",
      mimeType,
    });
    await downloadImageAttachments(exportData.attachments, exportRoot);
  } catch (error) {
    if (hasAttachments) {
      reportError("Image export failed. Please try again.", error);
      window.alert("Image export failed. Please try again.");
      return;
    }
    try {
      await downloadMarkdown(exportData.markdown, noteDownloadFilename, {
        saveAs: true,
        conflictAction: "uniquify",
        mimeType,
      });
      await downloadImageAttachments(exportData.attachments, exportRoot);
    } catch (fallbackError) {
      reportError("Save failed. Please try again.", fallbackError);
      window.alert("Save failed. Please try again.");
      return;
    }
  }
  showToast(
    withKeptImagesNote(hasAttachments ? "Exported note folder to Downloads" : "Exported to Downloads", exportData),
    { timeoutMs: 1800 }
  );
  noteEditor.focus();
};

const handleSaveAs = async ({ preferDirectoryPicker = true } = {}) => {
  let directoryHandle = null;
  if (preferDirectoryPicker && typeof window.showDirectoryPicker === "function") {
    try {
      directoryHandle = await window.showDirectoryPicker({
        mode: "readwrite",
        ...getPickerStartIn(),
      });
    } catch (error) {
      if (error?.name === "AbortError") return;
      reportError("Couldn't open folder picker.", error);
      return;
    }
  }
  await saveDraft();
  const data = getFormData();
  let prepared;
  try {
    prepared = await prepareNoteExport(data);
  } catch (error) {
    reportError("Couldn't prepare this note for export.", error);
    window.alert("Save failed. Please try again.");
    return;
  }
  const {
    downloadFilename,
    exportData,
    hasAttachments,
    exportRoot,
    noteDownloadFilename,
  } = prepared;

  if (directoryHandle) {
    try {
      await writeTextFile(
        directoryHandle,
        downloadFilename,
        exportData.markdown,
        "text/markdown"
      );
      await writeAttachmentsToDirectory(
        directoryHandle,
        exportData.attachments
      );
      showToast(
        withKeptImagesNote(hasAttachments ? "Saved note and attachments." : "File saved.", exportData),
        { timeoutMs: 1800 }
      );
      noteEditor.focus();
      return;
    } catch (error) {
      reportError("Save failed. Please try another folder.", error);
      window.alert("Save failed. Please try another folder.");
      return;
    }
  }

  try {
    await downloadMarkdown(exportData.markdown, noteDownloadFilename, {
      saveAs: !hasAttachments,
      conflictAction: "uniquify",
      mimeType: "text/markdown",
    });
    await downloadImageAttachments(exportData.attachments, exportRoot);
    showToast(
      withKeptImagesNote(hasAttachments ? "Exported note folder to Downloads" : "File saved.", exportData),
      { timeoutMs: 1800 }
    );
    noteEditor.focus();
  } catch (error) {
    reportError("Save failed. Please try again.", error);
    window.alert("Save failed. Please try again.");
  }
};

const handleClear = async () => {
  // No confirmation needed: the current note (if any) is already autosaved
  // to its own library entry (or about to be, via this flush) — starting a
  // new note doesn't lose it, it stays findable in the library.
  try { await flushLibrarySync(); }
  catch (error) {
    reportError(error instanceof NoteConflictError ? error.message : "Couldn't save this note. Your note is kept open.", error);
    return;
  }

  setFormData({
    meetingName: "",
    meetingDate: toLocalDateTimeValue(),
    notes: "",
    pageHistory: [],
  });
  resetTitleTrackingForNewNote(state);
  state.page.history = [];
  updateTitleFromActiveTab().catch(() => {});
  try {
    await storageRemove(STORAGE_KEY);
  } catch (error) {
    reportError("Couldn't clear the saved draft.", error);
  }
  updateEditorStats();
  setLibraryViewOpen(false);
};

const CONTEXT_MENU_DEDUPE_MS = 5000;
// Queued context-menu payloads older than this are dropped instead of
// inserting hours-old text into whatever note happens to be open later.
const QUEUED_CONTEXT_MENU_SELECTION_TTL_MS = 15 * 60 * 1000;
const PENDING_CONTEXT_MENU_SELECTIONS_KEY = "pendingContextMenuSelections";

let lastWritingRequest = { key: "", at: 0 };

const handleContextMenuSelection = (payload) => {
  if (typeof payload?.text !== "string" || !payload.text.trim()) return;
  if (isStandalone && Number.isInteger(sourceTabId)) {
    if (payload.tabId !== sourceTabId) return;
  } else if (!isStandalone && payload.detachedForTab) {
    // A detached window owns this tab and will insert; a docked panel
    // receiving the same broadcast must not duplicate it.
    return;
  }
  if (
    Number.isFinite(payload.queuedAt) &&
    Date.now() - payload.queuedAt > QUEUED_CONTEXT_MENU_SELECTION_TTL_MS
  ) {
    debugLog("CONTEXT_MENU_SELECTION expired", { url: payload.url || "" });
    return;
  }
  const text = payload.text.trim();
  const url = typeof payload.url === "string" ? payload.url : "";
  const effectiveUrl = url || state.page.currentUrl;
  const now = Date.now();
  if (typeof payload.action === "string") {
    // Writing command on a web page selection: review and copy only.
    const key = `${payload.action}\n${effectiveUrl}\n${text}`;
    if (key === lastWritingRequest.key && now - lastWritingRequest.at < CONTEXT_MENU_DEDUPE_MS) return;
    lastWritingRequest = { key, at: now };
    setLibraryViewOpen(false);
    writingReview.open({
      action: payload.action,
      origin: "page",
      text,
      url,
      title: typeof payload.title === "string" ? payload.title : "",
    });
    return;
  }
  // Identical re-deliveries (double click on the menu item, or a queued
  // payload flushed right after a direct delivery) must not insert twice.
  if (
    text === state.editor.lastInsertedSelection.text &&
    effectiveUrl === state.editor.lastInsertedSelection.url &&
    now - state.editor.lastInsertedAt < CONTEXT_MENU_DEDUPE_MS
  ) {
    debugLog("CONTEXT_MENU_SELECTION deduped", { url: effectiveUrl });
    return;
  }
  debugLog("CONTEXT_MENU_SELECTION received", {
    length: text.length,
    url,
    tabId: payload.tabId,
  });
  insertPageSelectionIntoNote({
    text,
    url,
    title: typeof payload.title === "string" ? payload.title : "",
  });
};

// Background queues selections in storage.session when no panel is
// listening; consume any that were waiting when this document loaded.
const consumeQueuedContextMenuSelections = () => {
  if (!chrome.storage?.session) return;
  chrome.storage.session.get(PENDING_CONTEXT_MENU_SELECTIONS_KEY, (result) => {
    if (chrome.runtime.lastError) return;
    const items = result?.[PENDING_CONTEXT_MENU_SELECTIONS_KEY];
    if (!Array.isArray(items) || !items.length) return;
    chrome.storage.session.remove(PENDING_CONTEXT_MENU_SELECTIONS_KEY);
    items.forEach((item) => handleContextMenuSelection(item));
  });
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;
  if (message.type === "ACTIVATE_NOTES") {
    if (sender?.id !== chrome.runtime.id || sender?.url !== chrome.runtime.getURL("editor.html") ||
        !state.initialized || openingEditor || isStandalone || dockedWindowId !== message.windowId) return;
    (async () => {
      if (!message.noteId || message.noteId === state.library.currentEntryId) await refreshCurrentNote();
      else if (message.noteId) {
        await flushLibrarySync();
        const entry = await NoteLibrary.getEntry(message.noteId);
        if (!entry) throw new Error("This note is no longer in the library. Your editor is kept open.");
        setFormData({ meetingName: entry.title, meetingDate: entry.meetingDate,
          notes: entry.notes, pageHistory: entry.pageHistory, libraryEntryId: entry.id });
      }
      setLibraryViewOpen(false);
      if (Number.isInteger(message.cursorOffset)) noteEditor.restoreCaret(message.cursorOffset, true);
      debouncedSaveDraft.cancel();
      await saveDraft();
      const saved = (await storageGet(STORAGE_KEY))[STORAGE_KEY];
      if (!saved || saved.notes !== noteEditor.text ||
          (message.noteId && saved.libraryEntryId !== message.noteId)) {
        throw new Error("Couldn't prepare the notes sidebar. Your editor is kept open.");
      }
      sendResponse({ ok: true });
    })().catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message.type === "RUN_PANEL_COMMAND") {
    const isTrustedSender =
      sender?.id === chrome.runtime.id &&
      sender?.url === chrome.runtime.getURL("background.js");
    if (!isTrustedSender) {
      sendResponse({ ok: false, error: "Untrusted sender." });
      return;
    }
    Promise.resolve(runPanelCommand(message.command))
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        reportError("Couldn't run keyboard command.", error);
        sendResponse({ ok: false, error: String(error) });
      });
    return true;
  }
  if (message.type === "RUN_WRITING_COMMAND") {
    const isTrustedSender =
      sender?.id === chrome.runtime.id &&
      sender?.url === chrome.runtime.getURL("background.js");
    if (!isTrustedSender || !state.initialized) return;
    // Broadcast to every Jot it! page: only the focused panel that was
    // right-clicked runs it.
    let path = "";
    try { path = new URL(message.pageUrl).pathname; } catch {}
    if (path !== location.pathname || !document.hasFocus()) return;
    setLibraryViewOpen(false);
    writingReview.open({ action: message.action, origin: "note" });
    return;
  }
  if (message.type === "CONTEXT_MENU_SELECTION") {
    const isTrustedSender =
      sender?.id === chrome.runtime.id &&
      sender?.url === chrome.runtime.getURL("background.js");
    if (!isTrustedSender) return;
    handleContextMenuSelection(message);
    return;
  }
  if (message.type !== "PAGE_SELECTION_CANDIDATE") return;
  if (typeof message.text !== "string" || !message.text.trim()) return;
  const now = Date.now();
  const incomingUrl =
    typeof message.url === "string" ? message.url : "";
  debugLog("PAGE_SELECTION_CANDIDATE received", {
    length: message.text.length,
    url: incomingUrl,
    tabId: message.tabId,
  });
  if (
    message.text === state.editor.lastInsertedSelection.text &&
    incomingUrl === state.editor.lastInsertedSelection.url &&
    now - state.editor.lastInsertedAt < 1000
  ) {
    debugLog("PAGE_SELECTION_CANDIDATE deduped", { url: incomingUrl });
    return;
  }
  const senderTabId = Number.isInteger(message.tabId)
    ? message.tabId
    : sender?.tab?.id;
  if (isStandalone && Number.isInteger(sourceTabId)) {
    if (senderTabId !== sourceTabId) return;
  }
  showPendingPageSelection({
    text: message.text,
    url: message.url || state.page.currentUrl,
    title: message.title || "",
    tabId: senderTabId,
    receivedAt: now,
  });
});

const insertPageSelectionIntoNote = (selection) => {
  if (!selection?.text?.trim()) return;
  const url = selection.url || state.page.currentUrl;
  if (selection.url || selection.title) {
    recordPageVisit(selection.url, selection.title);
  }
  insertSelectionWithLink(selection.text, url);
  debugLog("selection inserted", { url });
  state.editor.lastInsertedSelection = { text: selection.text, url: url || "" };
  state.editor.lastInsertedAt = Date.now();
  clearPendingPageSelection();
  debouncedSaveDraft();
};

const addPendingPageSelection = () => {
  insertPageSelectionIntoNote(state.editor.pendingSelection);
};
const handleMeetingNameInput = () => {
  const value = meetingNameInput.value.trim();
  state.title.userEdited = value !== "" && value !== state.title.lastAutomatic;
  setTitleLocked(true);
  debouncedSaveDraft();
};

const insertSelectionWithLink = (text, url) => {
  if (!text) return;
  const normalizedUrl = normalizeUrl(url);
  const block = fencedMarkdown(text.replace(/\r\n?/g, "\n"));
  const source = normalizedUrl ? `\n\n<${normalizedUrl}>` : "";
  noteEditor.insert(block + source, { block: true });
};

const attachTabListeners = () => {
  if (!chrome.tabs) return;
  if (isStandalone) {
    if (Number.isInteger(sourceTabId)) {
      chrome.tabs.onUpdated?.addListener((tabId, info) => {
        if (tabId !== sourceTabId) return;
        if (!state.initialized) return;
        if (info.title || info.url) {
          updateTitleFromActiveTab().catch(() => {});
        }
      });
    }
    return;
  }
  chrome.tabs.onActivated?.addListener((info) => {
    if (!state.initialized || openingEditor) return;
    if (info?.tabId) {
      setPanelTabId(info.tabId);
    }
    updateTitleFromActiveTab().catch(() => {});
  });
  chrome.tabs.onUpdated?.addListener((tabId, info) => {
    if (!state.initialized || openingEditor) return;
    if (info.title || info.url) {
      updateTitleFromActiveTab().catch(() => {});
    }
  });
};

const toggleLibraryCurrentSiteFilter = () => {
  state.library.filterThisSite = !state.library.filterThisSite;
  libraryFilterSiteBtn?.classList.toggle("active", state.library.filterThisSite);
  libraryFilterSiteBtn?.setAttribute("aria-pressed", String(state.library.filterThisSite));
  renderLibraryList(librarySearchInput?.value || "");
};

const toggleLibraryMultiSelectMode = () => {
  state.library.multiSelect = !state.library.multiSelect;
  state.library.selectedIds.clear();
  libraryMultiSelectBtn?.classList.toggle("active", state.library.multiSelect);
  libraryMultiSelectBtn?.setAttribute("aria-pressed", String(state.library.multiSelect));
  updateLibraryBulkBar();
  renderLibraryList(librarySearchInput?.value || "");
};

const detachSidebar = async () => {
  const tab = await getActiveTab();
  const tabId = Number.isInteger(state.page.panelTabId) ? state.page.panelTabId : tab?.id;
  try {
    const response = await chrome.runtime.sendMessage({
      type: "DETACH_AND_OPEN",
      tabId,
    });
    if (!response?.ok) {
      throw new Error(response?.error || "Detach failed.");
    }
    if (!isStandalone) {
      saveDraft();
      if (Number.isInteger(tabId)) {
        chrome.runtime.sendMessage({ type: "PANEL_CLOSE", tabId }, () => {
          if (chrome.runtime.lastError) {
            // Background may be sleeping; ignore.
          }
        });
      }
      window.close();
    }
  } catch (error) {
    reportError("Couldn't detach the sidebar.", error);
  }
};

const reattachSidebar = async () => {
  const tabId = sourceTabId || (await getActiveTab())?.id;
  if (!tabId) return;
  try {
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: true,
      path: "sidepanel.html",
    });
    await chrome.sidePanel.open({ tabId });
    window.close();
  } catch (error) {
    reportError("Couldn't reattach the sidebar.", error);
  }
};

const runPanelCommand = async (command) => {
  switch (command) {
    case "new-note":
      await handleClear();
      return;
    case "save-note":
      await handleSave();
      return;
    case "save-note-as":
      // A command event is not a side-panel click, so it cannot reliably
      // open File System Access' directory picker. The Downloads Save As
      // dialog remains a keyboard-safe equivalent.
      await handleSaveAs({ preferDirectoryPicker: false });
      return;
    case "open-library":
      setLibraryViewOpen(true);
      return;
    case "detach-sidebar":
      await detachSidebar();
      return;
    case "reattach-sidebar":
      await reattachSidebar();
      return;
    case "toggle-title-lock":
      setTitleLocked(!state.title.locked);
      if (!state.title.locked) updateTitleFromActiveTab().catch(() => {});
      return;
    case "open-date-picker":
      datePickerController.open();
      return;
    case "set-date-time-now":
      datePickerController.setNow();
      return;
    case "previous-month":
      datePickerController.shiftMonth(-1);
      return;
    case "next-month":
      datePickerController.shiftMonth(1);
      return;
    case "set-date-picker-today":
      datePickerController.setToday();
      return;
    case "close-date-picker":
      datePickerController.close();
      return;
    case "decrease-hour":
      datePickerController.adjustTime({ hourDelta: -1 });
      return;
    case "increase-hour":
      datePickerController.adjustTime({ hourDelta: 1 });
      return;
    case "decrease-minute":
      datePickerController.adjustTime({ minuteDelta: -1 });
      return;
    case "increase-minute":
      datePickerController.adjustTime({ minuteDelta: 1 });
      return;
    case "add-page-selection":
      addPendingPageSelection();
      return;
    case "dismiss-page-selection":
      clearPendingPageSelection();
      return;
    case "format-bold":
      noteEditor.format("bold");
      return;
    case "format-italic":
      noteEditor.format("italic");
      return;
    case "format-heading":
      noteEditor.format("heading");
      return;
    case "format-bullet-list":
      noteEditor.format("ul");
      return;
    case "format-numbered-list":
      noteEditor.format("ol");
      return;
    case "format-inline-code":
      noteEditor.format("code");
      return;
    case "format-code-block":
      noteEditor.format("codeblock");
      return;
    case "format-highlight":
      noteEditor.format("highlight");
      return;
    case "insert-timestamp":
      noteEditor.format("timestamp");
      return;
    case "focus-library-search":
      setLibraryViewOpen(true);
      librarySearchInput?.focus();
      return;
    case "export-library":
      setLibraryViewOpen(true);
      await exportAllNotes();
      return;
    case "toggle-library-current-site":
      setLibraryViewOpen(true);
      toggleLibraryCurrentSiteFilter();
      return;
    case "toggle-library-multi-select":
      setLibraryViewOpen(true);
      toggleLibraryMultiSelectMode();
      return;
    case "delete-selected-library-notes":
      setLibraryViewOpen(true);
      await deleteSelectedLibraryEntries();
      return;
    case "writing-proofread":
    case "writing-reorganize":
    case "writing-shorten":
      setLibraryViewOpen(false);
      writingReview.open({ action: command.slice("writing-".length), origin: "note" });
      return;
    default:
      throw new Error(`Unknown panel command: ${command}`);
  }
};

const init = async () => {
  loadSaveFolder();
  // Time controls are rendered dynamically in the date picker.
  let draft = null;
  try {
    const result = await storageGetMultiple([
      STORAGE_KEY,
      TITLE_LOCK_KEY,
    ]);
    if (
      Object.prototype.hasOwnProperty.call(result, TITLE_LOCK_KEY) &&
      !state.storage.refreshed[TITLE_LOCK_KEY]
    ) {
      state.title.locked = Boolean(result[TITLE_LOCK_KEY]);
    }
    if (result && result[STORAGE_KEY]) {
      draft = result[STORAGE_KEY];
      setFormData(draft);
    } else {
      meetingDateInput.value = toLocalDateTimeValue();
      datePickerController.updateDisplay();
    }
  } catch (error) {
    reportError("Couldn't load the saved draft.", error);
    meetingDateInput.value = toLocalDateTimeValue();
    datePickerController.updateDisplay();
  }
  updateTitleLockButton();
  state.title.userEdited = Boolean(meetingNameInput.value.trim());
  if (!isStandalone && !await chrome.tabs.getCurrent()) {
    dockedWindowId = (await chrome.windows.getCurrent()).id;
  }
  state.initialized = true;
  notesInput.inert = false;
  toolbar.inert = false;
  if (Number.isInteger(draft?.cursorOffset)) {
    noteEditor.restoreCaret(draft.cursorOffset, draft.editorFocused);
  }
  updateTitleFromActiveTab().catch(() => {});
  if (isStandalone && Number.isInteger(sourceTabId)) {
    setPanelTabId(sourceTabId);
  } else {
    const tab = await getActiveTab();
    if (tab?.id) {
      setPanelTabId(tab.id);
    }
  }
  updateEditorStats();
  syncPanelOpenState();
  consumeQueuedContextMenuSelections();
  // Covers the migration gap for a draft that already had real body
  // content before this feature existed (or one the user never touches
  // again after this reload) — every other case is covered by the
  // autosave in saveDraft() reacting to the next edit. Deliberately checks
  // body text directly rather than hasRealNoteContent()'s title fallback:
  // init() always sets state.title.userEdited from whatever title the draft
  // happened to have (see above), even if it was only ever auto-filled,
  // so the title-based signal isn't trustworthy immediately after a
  // reload the way it is when it's set live by the user actually typing.
  if (hasNoteContent()) {
    saveNoteToLibrary(getFormData()).catch(() => {});
  }
};

attachTabListeners();

// Optional page access (ADR-0026): page-selection capture and web-image
// attachments need host access that Chrome grants only on request.
const PAGE_ACCESS = { origins: ["http://*/*", "https://*/*"] };
const pageAccessToggle = document.getElementById("pageAccessToggle");

const refreshPageAccessToggle = async () => {
  if (!pageAccessToggle || !chrome.permissions?.contains) return;
  try {
    pageAccessToggle.checked = await chrome.permissions.contains(PAGE_ACCESS);
  } catch (error) {
    pageAccessToggle.checked = false;
  }
};

pageAccessToggle?.addEventListener("change", () => {
  if (!chrome.permissions?.request) return;
  // request() must run inside the click's user gesture, before any await.
  const action = pageAccessToggle.checked
    ? chrome.permissions.request(PAGE_ACCESS)
    : chrome.permissions.remove(PAGE_ACCESS);
  action
    .then(() => refreshPageAccessToggle())
    .then(() => {
      if (!pageAccessToggle.checked) clearPendingPageSelection();
    })
    .catch((error) => {
      reportError("Couldn't change page access.", error);
      refreshPageAccessToggle();
    });
});

chrome.permissions?.onAdded?.addListener(() => refreshPageAccessToggle());
chrome.permissions?.onRemoved?.addListener(() => refreshPageAccessToggle());
refreshPageAccessToggle();

titleLockButton?.addEventListener("click", () => {
  const nextValue = !state.title.locked;
  setTitleLocked(nextValue);
  if (!nextValue) {
    updateTitleFromActiveTab().catch(() => {});
  }
});

document.getElementById("openEditorBtn").addEventListener("click", async () => {
  if (openingEditor || !state.initialized) return;
  openingEditor = true;
  const button = document.getElementById("openEditorBtn");
  button.disabled = true;
  document.querySelector("main.panel").inert = true;
  notesInput.inert = toolbar.inert = true;
  meetingNameInput.disabled = true;
  debouncedSaveDraft.cancel();
  try {
    const originWindow = await chrome.windows.getCurrent();
    const tabId = state.page.panelTabId || sourceTabId || (await getActiveTab())?.id;
    await saveDraft();
    const data = getFormData();
    // An explicit switch to the editor also creates an empty Markdown note.
    await saveNoteToLibrary(data);
    await storageSet({ [STORAGE_KEY]: getDraftData(data) });
    await openEditor({ name: `${sanitizeMeetingName(data.meetingName) || "Note"}.md`,
      text: data.notes, noteId: state.library.currentEntryId }, { waitForImport: true });
    if (Number.isInteger(tabId)) {
      await chrome.runtime.sendMessage({ type: "PANEL_CLOSE", tabId,
        ...(isStandalone && { windowId: originWindow.id }) });
    }
    if (!isStandalone && chrome.sidePanel.close) {
      try { await chrome.sidePanel.close({ tabId }); }
      catch { await chrome.sidePanel.close({ windowId: originWindow.id }); }
    } else {
      window.close();
    }
  } catch (error) {
    reportError("Couldn't switch to the editor.", error);
  } finally {
    openingEditor = false;
    button.disabled = false;
    document.querySelector("main.panel").inert = false;
    notesInput.inert = toolbar.inert = false;
    meetingNameInput.disabled = false;
  }
});
document.getElementById("selectionToEditorBtn").addEventListener("click", () => {
  const selection = state.editor.pendingSelection;
  if (!selection?.text) return;
  openEditor({ name: "Page selection.md", text: selection.text })
    .catch(error => reportError("Couldn't copy this selection to the editor.", error));
});

meetingNameInput.addEventListener("input", handleMeetingNameInput);
addSelectionBtn?.addEventListener("click", addPendingPageSelection);
dismissSelectionBtn?.addEventListener("click", clearPendingPageSelection);
const noteEditor = createNoteEditor(notesInput, {
  onSave: handleSave,
  onPaste: handleNotePaste,
  normalizeImageSrc,
  openLink(text) {
    if (!/^(https?:|mailto:)/i.test(text)) return false;
    const url = normalizeUrl(text);
    if (!url) return false;
    chrome.tabs.create({ url });
    return true;
  },
  onUpdate(update) {
    if (update.docChanged || update.selectionSet || update.focusChanged) updateEditorStats();
    if (update.docChanged) debouncedSaveDraft();
  },
});
const writingReview = createWritingReview({
  noteEditor,
  notify: (message) => setStatus(message, 3000),
  addToNote(text, url, title) {
    if (url || title) recordPageVisit(url, title);
    const normalizedUrl = normalizeUrl(url);
    noteEditor.insert(text + (normalizedUrl ? `\n\n<${normalizedUrl}>` : ""), { block: true });
    debouncedSaveDraft();
  },
});
mountFormattingToolbar(toolbar, command => noteEditor.format(command));
mountEditorZoom(document.getElementById("editorZoom"), noteEditor.requestMeasure);
mountEditorFont(document.getElementById("editorFont"), noteEditor.requestMeasure);
mountTextSizeMenu(document.getElementById("textSizeBtn"), document.getElementById("textSizeMenu"));

window.addEventListener("beforeunload", () => {
  saveDraft();
  if (state.page.panelTabId) {
    chrome.runtime.sendMessage({ type: "PANEL_CLOSE", tabId: state.page.panelTabId }, () => {
      if (chrome.runtime.lastError) {
        // Background may be sleeping; ignore.
      }
    });
  }
});

saveButton.addEventListener("click", handleSave);
saveAsBtn?.addEventListener("click", handleSaveAs);
clearButton.addEventListener("click", handleClear);
libraryToggleBtn?.addEventListener("click", () => {
  setLibraryViewOpen(!state.library.viewOpen);
});
librarySearchInput?.addEventListener("input", () => {
  renderLibraryList(librarySearchInput.value);
});
libraryExportAllBtn?.addEventListener("click", exportAllNotes);
libraryImportBtn?.addEventListener("click", () => libraryImportInput?.click());
document.getElementById("libraryEmptyImportBtn")?.addEventListener("click", () => libraryImportInput?.click());
libraryImportInput?.addEventListener("change", () => {
  const file = libraryImportInput.files?.[0];
  libraryImportInput.value = "";
  if (file) importLibraryEntryFromFile(file);
});
librarySortSelect?.addEventListener("change", () => {
  state.library.sortMode = librarySortSelect.value;
  renderLibraryList(librarySearchInput?.value || "");
});
libraryFilterSiteBtn?.addEventListener("click", toggleLibraryCurrentSiteFilter);
libraryMultiSelectBtn?.addEventListener("click", toggleLibraryMultiSelectMode);
libraryBulkCancelBtn?.addEventListener("click", exitLibraryMultiSelectMode);
libraryBulkDeleteBtn?.addEventListener("click", deleteSelectedLibraryEntries);
// Portable note backups deliberately do not share the Markdown export format.
const backupButton = document.getElementById("noteBackupBtn");
const restoreButton = document.getElementById("noteRestoreBtn");
const restoreInput = document.getElementById("noteRestoreInput");
const restoreDialog = document.getElementById("noteRestoreDialog");
const restoreConfirm = document.getElementById("noteRestoreConfirm");
const restoreCancel = document.getElementById("noteRestoreCancel");
const restoreDraft = document.getElementById("noteRestoreOpenDraft");
const restoreStatus = document.getElementById("noteRestoreStatus");
const setBackupBusy = busy => {
  state.library.backup.busy = busy;
  for (const button of [backupButton, restoreButton, restoreConfirm, restoreCancel, restoreDraft]) button.disabled = busy;
  restoreDialog.setAttribute("aria-busy", String(busy));
};
const createNoteBackup = async () => {
  if (!state.initialized || state.library.backup.busy) return;
  setBackupBusy(true);
  try {
    await Promise.allSettled([state.draftSaveQueue, state.library.saveQueue]);
    // Capture live text even if its debounced/local-storage save has failed.
    const live = getDraftData();
    const draft = live.notes.length || state.title.userEdited || live.libraryEntryId ? live : null;
    const notes = await NoteLibrary.listEntries();
    const text = serializeBackup({ notes, draft, appVersion: chrome.runtime.getManifest().version });
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    try {
      await new Promise((resolve, reject) => chrome.downloads.download({ url,
        filename: `jot-it-notes-${new Date().toISOString().slice(0, 10)}.json`, saveAs: true,
        conflictAction: "uniquify" }, result => {
        const error = chrome.runtime.lastError;
        if (error || !result) reject(error || new Error("Backup download did not start."));
        else resolve();
      }));
    } finally { URL.revokeObjectURL(url); }
    showToast("Backup download started.", { timeoutMs: 2500 });
  } catch (error) { reportError("Couldn't create note backup. " + error.message, error); }
  finally { setBackupBusy(false); }
};
const previewNoteRestore = async file => {
  if (!file || state.library.backup.busy) return;
  setBackupBusy(true);
  state.library.backup.pending = null;
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new Error("Backups are limited to 128 MiB.");
    const backup = parseBackup(await file.text());
    state.library.backup.pending = backup;
    document.getElementById("noteRestoreSummary").textContent =
      `${pluralize(backup.notes.length, "note")} and ${backup.draft ? "an active draft" : "no active draft"}, backed up ${new Date(backup.exportedAt).toLocaleString()}. Inline images and note metadata are included. Your current note stays open by default.`;
    restoreDraft.checked = false;
    document.getElementById("noteRestoreDraftOption").hidden = !backup.draft;
    restoreStatus.textContent = "";
    restoreDialog.showModal();
  } catch (error) { reportError("Couldn't read note backup. " + error.message, error); }
  finally { setBackupBusy(false); }
};
const restoreNoteBackup = async () => {
  const backup = state.library.backup.pending;
  if (!backup || state.library.backup.busy) return;
  setBackupBusy(true);
  restoreStatus.textContent = "Restoring notes…";
  try {
    const plan = await prepareRestore(backup);
    let source = null;
    if (restoreDraft.checked && plan.draft) {
      // Preserve the currently visible note before any optional switch.
      debouncedSaveDraft.cancel();
      const before = JSON.stringify(getFormData());
      await flushLibrarySync();
      if (!state.library.currentEntryId && getFormData().notes.length) await saveNoteToLibrary(getFormData());
      if (before === JSON.stringify(getFormData())) source = JSON.stringify(getDraftData());
    }
    const result = await NoteLibrary.mergeBackupEntries(plan.descriptors,
      (a, b) => noteContent(a) === noteContent(b));
    let opened = false;
    if (source !== null && source === JSON.stringify(getDraftData())) {
      const saved = plan.draft;
      setFormData({ ...saved, libraryEntryId: result.idMap.get(plan.draftId) });
      state.title.userEdited = Boolean(saved.meetingName.trim());
      debouncedSaveDraft.cancel();
      await saveDraft();
      const stored = (await storageGet(STORAGE_KEY))[STORAGE_KEY];
      if (stored?.notes !== saved.notes || stored?.libraryEntryId !== state.library.currentEntryId) {
        throw new Error("Notes are restored in Library, but the active draft could not be saved. Open it from Library after resolving the storage error.");
      }
      opened = true;
    }
    await loadLibraryList();
    restoreDialog.close();
    if (opened) {
      setLibraryViewOpen(false);
      if (Number.isInteger(plan.draft.cursorOffset)) noteEditor.restoreCaret(plan.draft.cursorOffset, true);
    }
    showToast(`Restored ${pluralize(result.added, "note")}; ${result.reused} already present, ${result.conflicts} separate copies.${restoreDraft.checked && !opened ? " Draft is available in Library; your current note was kept." : ""}`,
      { timeoutMs: 6000 });
  } catch (error) {
    restoreStatus.textContent = "Restore failed. " + error.message;
    reportError("Couldn't restore note backup.", error);
  } finally { setBackupBusy(false); }
};
backupButton.addEventListener("click", createNoteBackup);
restoreButton.addEventListener("click", () => restoreInput.click());
restoreInput.addEventListener("change", () => {
  const file = restoreInput.files?.[0];
  restoreInput.value = "";
  void previewNoteRestore(file);
});
restoreConfirm.addEventListener("click", restoreNoteBackup);
restoreCancel.addEventListener("click", () => restoreDialog.close());
restoreDialog.addEventListener("cancel", event => {
  if (state.library.backup.busy) event.preventDefault();
});
restoreDialog.addEventListener("close", () => {
  if (!restoreDialog.open) state.library.backup.pending = null;
});

const shortcutsButton = document.getElementById("shortcutsBtn");
const shortcutDialog = createShortcutDialog({ surface: "panel", restoreFocus: () => shortcutsButton?.focus() });
shortcutsButton?.addEventListener("click", () => shortcutDialog.open());

// Panel keyboard layer (ADR-0030): keys, the command palette and tooltips all
// come from the command registry in lib/shortcuts.mjs. CodeMirror handles
// formatting and Save first while the note has focus.
const closeLibraryIfOpen = () => { if (state.library.viewOpen) setLibraryViewOpen(false); };
let paletteReturnFocus = null;
const panelPalette = createPalette({
  onError: (error) => reportError("Couldn't run that command.", error),
  restoreFocus: () => { if (document.activeElement === document.body || !document.activeElement) paletteReturnFocus?.focus?.(); },
});
const panelActions = {
  "command-palette": () => openPanelPalette(),
  "shortcut-help": () => shortcutDialog.open(),
  "save-note-as": () => handleSaveAs({ preferDirectoryPicker: true }),
  "focus-title": () => { closeLibraryIfOpen(); meetingNameInput.focus(); meetingNameInput.select(); },
  "focus-note": () => { closeLibraryIfOpen(); noteEditor.focus(); },
  "open-editor": () => document.getElementById("openEditorBtn").click(),
  "backup-notes": createNoteBackup,
  "restore-note-backup": () => { setLibraryViewOpen(true); restoreInput.click(); },
  "import-notes": () => { setLibraryViewOpen(true); libraryImportInput?.click(); },
  "toggle-page-access": () => pageAccessToggle?.click(),
  "font-serif": () => setEditorFont("serif"),
  "font-sans": () => setEditorFont("sans"),
  "font-mono": () => setEditorFont("mono"),
};
const runRegistryCommand = (id) => (panelActions[id] ? panelActions[id]() : runPanelCommand(id));
const paletteAvailable = (command) => {
  if (!command.surfaces.some((surface) => surface === "panel" || surface === "global")) return false;
  if (["open-jot-it", "command-palette"].includes(command.id)) return false;
  if (command.id === "detach-sidebar") return !openWindowButton?.hidden;
  if (command.id === "reattach-sidebar") return !attachWindowButton?.hidden;
  if (["add-page-selection", "dismiss-page-selection"].includes(command.id)) return Boolean(state.editor.pendingSelection);
  if (command.id === "delete-selected-library-notes") return state.library.multiSelect;
  return true;
};
function openPanelPalette() {
  paletteReturnFocus = document.activeElement;
  const items = COMMANDS.filter(paletteAvailable).map((command) => {
    const binding = primaryKey(command.id);
    return { label: command.label, group: command.group, keywords: `${command.group} ${command.id.replace(/-/g, " ")}`,
      shortcut: binding ? formatKey(binding) : "", run: () => runRegistryCommand(command.id) };
  });
  panelPalette.open({ title: "Commands", placeholder: "Find a Jot it! action…", initial: items });
}
// Capture phase, so panel keys win over CodeMirror defaults such as Mod+/
// (toggle comment); formatting and Save stay with CodeMirror inside the note.
document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")) return;
  const match = findCommand(event, { surface: "panel", inText: isTextTarget(event.target) });
  if (!match || ["new-note", "open-library", "open-jot-it"].includes(match.command.id)) return;
  const inNote = Boolean(event.target.closest?.("#notes"));
  if (inNote && (match.command.format || match.command.id === "save-note")) return;
  event.preventDefault();
  event.stopPropagation();
  Promise.resolve(runRegistryCommand(match.command.id)).catch((error) => reportError("Couldn't run that shortcut.", error));
}, true);
labelControl(saveButton, "save-note");
labelControl(document.getElementById("saveAsBtn"), "save-note-as");
labelControl(shortcutsButton, "shortcut-help");
openWindowButton?.addEventListener("click", detachSidebar);
attachWindowButton?.addEventListener("click", reattachSidebar);


window.addEventListener("focus", () => {
  if (!state.initialized) return;
  updateTitleFromActiveTab().catch(() => {});
  syncPanelOpenState();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.initialized) {
    updateTitleFromActiveTab().catch(() => {});
    syncPanelOpenState();
  }
});

window.JotDebug = {
  enable() {
    chrome.storage.local.set({ [DEBUG_KEY]: true });
  },
  disable() {
    chrome.storage.local.set({ [DEBUG_KEY]: false });
  },
  dump(callback = console.log) {
    chrome.runtime.sendMessage({ type: "GET_DEBUG_LOGS" }, (response) => {
      callback(response);
    });
  },
  clear() {
    chrome.runtime.sendMessage({ type: "CLEAR_DEBUG_LOGS" });
  },
};

init().catch((error) => {
  console.warn("Jot it! init failed:", error);
});
