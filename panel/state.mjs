/** Creates the mutable state owned by one side-panel document. */

export const createPanelState = () => ({
  toastTimer: null,
  title: {
    lastAutomatic: "",
    currentPage: "",
    userEdited: false,
    lastTabId: null,
    lastTabUrl: "",
    locked: false,
  },
  page: {
    currentUrl: "",
    panelTabId: null,
    history: [],
  },
  editor: {
    lastInsertedSelection: { text: "", url: "" },
    lastInsertedAt: 0,
    pendingSelection: null,
  },
  library: {
    currentEntryId: null,
    viewOpen: false,
    deleting: false,
    entries: [],
    sortMode: "updated",
    filterThisSite: false,
    multiSelect: false,
    selectedIds: new Set(),
    focusId: null,
    saveQueue: Promise.resolve(),
    backup: { busy: false, pending: null },
  },
  saveFolder: {
    handle: null,
  },
  draftSaveQueue: Promise.resolve(),
  storage: {
    refreshed: {},
  },
  debugEnabled: false,
  initialized: false,
});

export const resetTitleTrackingForNewNote = (state) => {
  if (!state?.title) return;
  state.title.lastAutomatic = "";
  state.title.currentPage = "";
  state.title.userEdited = false;
  state.title.lastTabId = null;
  state.title.lastTabUrl = "";
};
