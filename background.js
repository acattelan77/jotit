importScripts("lib/panel-session-state.js", "lib/writing-commands.js");

const configurePanelBehavior = async () => {
  if (!chrome.sidePanel?.setPanelBehavior) return;
  try {
    // Keep the browser-managed action behavior enabled so `_execute_action`
    // keyboard shortcuts (e.g. Atlas/Chromium extension shortcuts) open the
    // side panel, while we still handle `chrome.action.onClicked` explicitly.
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (error) {
    // Ignore if a Chromium variant does not fully support panel behavior config.
  }
};

const CONTEXT_MENU_SEND_SELECTION = "send-selection-to-jot-it";
const { contextMenuItems, parseContextMenuId, actionForCommand } =
  globalThis.JotItWritingCommands;

// One "Jot it!" submenu per surface, generated from the writing commands
// (ADR-0030). Web pages: Send selection plus writing tools on the selection.
// Extension pages (panel, editor): writing tools on the selection or note.
const createContextMenus = () => {
  if (!chrome.contextMenus?.create) return;
  chrome.contextMenus.removeAll(() => {
    void chrome.runtime.lastError;
    for (const item of contextMenuItems(chrome.runtime.getURL(""))) {
      chrome.contextMenus.create(item, () => void chrome.runtime.lastError);
    }
  });
};

// The local writing model runs in one offscreen document shared by every
// extension page (ADR-0030). Pages ask for it here; only this worker can
// create it.
const WRITING_HOST_PATH = "offscreen.html";
let creatingWritingHost = null;
const ensureWritingHost = async () => {
  if (!chrome.offscreen?.createDocument) {
    throw new Error("This version of Chrome can't run the local writing model.");
  }
  const url = chrome.runtime.getURL(WRITING_HOST_PATH);
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [url],
    });
    if (contexts.length) return;
  }
  if (!creatingWritingHost) {
    creatingWritingHost = chrome.offscreen
      .createDocument({
        url: WRITING_HOST_PATH,
        reasons: ["WORKERS"],
        justification:
          "Runs the optional on-device writing model in one worker shared by the side panel, the editor and the right-click menu.",
      })
      .catch((error) => {
        // Another page created it first.
        if (!/single offscreen|already/i.test(String(error))) throw error;
      })
      .finally(() => {
        creatingWritingHost = null;
      });
  }
  await creatingWritingHost;
};

// Page access is optional (ADR-0026). The selection helper is registered
// only for the http(s) origins the user granted, so the extension needs no
// install-time host permission.
const PAGE_ACCESS_ORIGINS = ["http://*/*", "https://*/*"];
const SELECTION_SCRIPT_ID = "jot-it-selection";

const getGrantedPageOrigins = async () => {
  if (!chrome.permissions?.getAll) return [];
  try {
    const { origins = [] } = await chrome.permissions.getAll();
    return origins.filter((origin) => /^(\*|https?):\/\//i.test(origin));
  } catch (error) {
    return [];
  }
};

const syncSelectionScriptRegistration = async () => {
  const scripting = chrome.scripting;
  if (!scripting?.registerContentScripts) return [];
  const origins = await getGrantedPageOrigins();
  try {
    const existing = await scripting.getRegisteredContentScripts({
      ids: [SELECTION_SCRIPT_ID],
    });
    const current = existing[0]?.matches || [];
    const unchanged =
      current.length === origins.length &&
      current.every((match) => origins.includes(match));
    if (existing.length && unchanged) return origins;
    if (existing.length) {
      await scripting.unregisterContentScripts({ ids: [SELECTION_SCRIPT_ID] });
    }
    if (origins.length) {
      await scripting.registerContentScripts([
        {
          id: SELECTION_SCRIPT_ID,
          matches: origins,
          js: ["content-selection.js"],
          runAt: "document_idle",
          allFrames: true,
          persistAcrossSessions: true,
        },
      ]);
    }
  } catch (error) {
    debugLog("background", "selection script sync failed", {
      error: String(error),
    });
  }
  return origins;
};

const hasPageAccessForUrl = async (url) => {
  if (!chrome.permissions?.contains) return false;
  try {
    const { origin } = new URL(url);
    return await chrome.permissions.contains({ origins: [`${origin}/*`] });
  } catch (error) {
    return false;
  }
};

chrome.runtime.onInstalled.addListener(() => {
  void configurePanelBehavior();
  createContextMenus();
  void syncSelectionScriptRegistration();
});

chrome.runtime.onStartup.addListener(() => {
  void configurePanelBehavior();
  void syncSelectionScriptRegistration();
});

chrome.permissions?.onAdded?.addListener(() => {
  (async () => {
    await syncSelectionScriptRegistration();
    // Tabs that already show Jot it! get the helper now rather than after a
    // reload; ensureSelectionScript skips tabs that already have it.
    const tabIds = new Set(await panelState.trackedTabIds());
    const active = await getActiveTab();
    if (Number.isInteger(active?.id)) tabIds.add(active.id);
    for (const tabId of tabIds) await ensureSelectionScript(tabId);
  })();
});

chrome.permissions?.onRemoved?.addListener(() => {
  void syncSelectionScriptRegistration();
});

void configurePanelBehavior();

// Open panels and detached windows, mirrored to chrome.storage.session so a
// service-worker restart keeps them (ADR-0029).
const panelState = self.PanelSessionState.createPanelSessionState(
  chrome.storage?.session,
  {
    onError: (stage, error) =>
      debugLog("background", `panel state ${stage} failed`, { error: String(error) }),
  }
);
const DEBUG_KEY = "debugLogsEnabled";
const PANEL_COMMANDS = new Set([
  "new-note",
  "save-note",
  "save-note-as",
  "open-library",
  "detach-sidebar",
  "reattach-sidebar",
  "toggle-title-lock",
  "open-date-picker",
  "set-date-time-now",
  "previous-month",
  "next-month",
  "set-date-picker-today",
  "close-date-picker",
  "decrease-hour",
  "increase-hour",
  "decrease-minute",
  "increase-minute",
  "add-page-selection",
  "dismiss-page-selection",
  "format-bold",
  "format-italic",
  "format-heading",
  "format-bullet-list",
  "format-numbered-list",
  "format-inline-code",
  "format-code-block",
  "format-highlight",
  "insert-timestamp",
  "focus-library-search",
  "export-library",
  "toggle-library-current-site",
  "toggle-library-multi-select",
  "delete-selected-library-notes",
  "writing-proofread",
  "writing-reorganize",
  "writing-shorten",
]);
const OPEN_IF_NEEDED_COMMANDS = new Set(["new-note", "open-library"]);
const RESTRICTED_MESSAGE_TYPES = new Set([
  "DETACH_AND_OPEN",
  "REGISTER_DETACH_WINDOW",
  "PANEL_OPEN",
  "PANEL_OPEN_ACTIVE",
  "PANEL_CLOSE",
  "WRITING_HOST_ENSURE",
]);
let pendingPanelCommands = [];
let pendingContextMenuSelections = [];
let debugEnabled = false;
let debugLogs = [];

const loadDebugFlag = () => {
  chrome.storage.local.get(DEBUG_KEY, (result) => {
    if (chrome.runtime.lastError) return;
    debugEnabled = Boolean(result?.[DEBUG_KEY]);
  });
};

const debugLog = (scope, message, data = {}) => {
  if (!debugEnabled) return;
  const entry = {
    ts: new Date().toISOString(),
    scope,
    message,
    data,
  };
  debugLogs.push(entry);
  if (debugLogs.length > 200) {
    debugLogs = debugLogs.slice(-200);
  }
  console.log("[Jot it][debug]", entry);
};

const ensurePanelOptions = async (tabId, source) => {
  if (!Number.isInteger(tabId)) return;
  try {
    await chrome.sidePanel.setOptions({
      tabId,
      enabled: true,
      path: "sidepanel.html",
    });
    debugLog("background", "PANEL_OPTIONS", { tabId, source });
  } catch (error) {
    debugLog("background", "PANEL_OPTIONS failed", {
      tabId,
      source,
      error: String(error),
    });
  }
};

const ensureWindowPanelOptions = async (source) => {
  if (!chrome.sidePanel?.setOptions) return;
  try {
    await chrome.sidePanel.setOptions({
      enabled: true,
      path: "sidepanel.html",
    });
    debugLog("background", "WINDOW_PANEL_OPTIONS", { source });
  } catch (error) {
    debugLog("background", "WINDOW_PANEL_OPTIONS failed", {
      source,
      error: String(error),
    });
  }
};


chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (Object.prototype.hasOwnProperty.call(changes, DEBUG_KEY)) {
    debugEnabled = Boolean(changes[DEBUG_KEY].newValue);
  }
});

loadDebugFlag();

const ensureSelectionScript = async (tabId) => {
  if (!Number.isInteger(tabId)) return;
  debugLog("background", "ensureSelectionScript", { tabId });
  const tab = await new Promise((resolve) => {
    chrome.tabs.get(tabId, (result) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      resolve(result || null);
    });
  });
  const tabUrl = typeof tab?.url === "string" ? tab.url : "";
  if (!/^https?:/i.test(tabUrl)) {
    debugLog("background", "skip inject (non-http)", { tabId, url: tabUrl });
    return;
  }
  if (!(await hasPageAccessForUrl(tabUrl))) {
    debugLog("background", "skip inject (no page access)", { tabId });
    return;
  }
  const hasListener = await new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, { type: "PING_SELECTION" }, (response) => {
      if (chrome.runtime.lastError) {
        resolve(false);
        return;
      }
      resolve(Boolean(response?.ok));
    });
  });

  if (hasListener || !chrome.scripting?.executeScript) return;

  try {
    debugLog("background", "inject content-selection", { tabId });
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ["content-selection.js"],
    });
    debugLog("background", "inject success", { tabId });
  } catch (error) {
    // Ignore injection errors for restricted pages.
    debugLog("background", "inject failed", {
      tabId,
      url: tabUrl,
      error: String(error),
    });
  }
};

const getActiveTab = () =>
  new Promise((resolve) => {
    chrome.tabs.query({ active: true, lastFocusedWindow: true }, (tabs) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      if (tabs && tabs.length) {
        resolve(tabs[0]);
        return;
      }
      chrome.tabs.query({ active: true }, (fallbackTabs) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(fallbackTabs && fallbackTabs.length ? fallbackTabs[0] : null);
      });
    });
  });

const getTabById = (tabId) =>
  new Promise((resolve) => {
    if (!Number.isInteger(tabId)) {
      resolve(null);
      return;
    }
    chrome.tabs.get(tabId, (result) => {
      if (chrome.runtime.lastError) {
        resolve(null);
        return;
      }
      resolve(result || null);
    });
  });

const openDetachedPanelWindowForTab = async (tab, source = "unknown") => {
  if (!tab?.id) {
    return { ok: false, error: "No active tab found." };
  }

  debugLog("background", "DETACH_AND_OPEN", { tabId: tab.id, source });

  try {
    await ensurePanelOptions(tab.id, `detach_open:${source}`);
    await chrome.sidePanel.setOptions({
      tabId: tab.id,
      enabled: false,
      path: "sidepanel.html",
    });
    void panelState.removePanelTab(tab.id);
    debugLog("background", "DETACH_PANEL (pre-open)", { tabId: tab.id, source });
  } catch (error) {
    debugLog("background", "DETACH_PANEL failed (pre-open)", {
      tabId: tab.id,
      source,
      error: String(error),
    });
  }

  const url = new URL(chrome.runtime.getURL("sidepanel.html"));
  url.searchParams.set("standalone", "1");
  url.searchParams.set("sourceTabId", String(tab.id));
  if (tab.title) {
    url.searchParams.set("sourceTitle", tab.title);
  }
  if (tab.url) {
    url.searchParams.set("sourceUrl", tab.url);
  }

  let createdWindow;
  try {
    createdWindow = await chrome.windows.create({
      url: url.toString(),
      type: "popup",
      width: 420,
      height: 720,
    });
    if (!Number.isInteger(createdWindow?.id)) {
      throw new Error("Failed to open detached window.");
    }
  } catch (error) {
    try {
      await chrome.sidePanel.setOptions({
        tabId: tab.id,
        enabled: true,
        path: "sidepanel.html",
      });
      await chrome.sidePanel.open({ tabId: tab.id });
      await panelState.addPanelTab(tab.id);
    } catch (restoreError) {
      // Best effort restore; ignore.
    }
    return { ok: false, error: String(error) };
  }

  await panelState.setDetachedWindow(createdWindow.id, tab.id);

  await ensureSelectionScript(tab.id);

  return { ok: true, windowId: createdWindow.id };
};

const openSidePanelFromActionClick = async (clickedTab) => {
  const tab =
    clickedTab && Number.isInteger(clickedTab.id) ? clickedTab : await getActiveTab();
  if (!tab) return;

  const tabId = Number.isInteger(tab.id) ? tab.id : null;
  const windowId = Number.isInteger(tab.windowId) ? tab.windowId : null;

  if (!tabId && !windowId) return;

  // Start enabling the window panel, but do not await before `open()` to preserve
  // the click gesture context required by `chrome.sidePanel.open()`.
  const ensurePanelPromise = ensureWindowPanelOptions("action_click");

  try {
    if (windowId) {
      await chrome.sidePanel.open({ windowId });
    } else if (tabId) {
      await chrome.sidePanel.open({ tabId });
    }
  } catch (error) {
    if (!tabId) throw error;
    await ensurePanelPromise;
    await ensurePanelOptions(tabId, "action_click_tab_fallback");
    try {
      await chrome.sidePanel.open({ tabId });
    } catch (retryError) {
      debugLog("background", "ACTION_CLICK side panel blocked", {
        tabId,
        error: String(retryError),
      });

      // Atlas and other Chromium variants can refuse the extension side panel
      // when their own sidebar occupies the same UI slot. Fall back to the
      // existing standalone popup window in that case.
      const fallbackResult = await openDetachedPanelWindowForTab(
        tab,
        "action_click_fallback"
      );
      if (fallbackResult?.ok) {
        return;
      }
      throw retryError;
    }
  }

  await ensurePanelPromise;

  if (!tabId) return;

  await panelState.addPanelTab(tabId);
  debugLog("background", "ACTION_CLICK open", { tabId });
  await ensureSelectionScript(tabId);
};

chrome.action.onClicked.addListener((tab) => {
  (async () => {
    try {
      await openSidePanelFromActionClick(tab);
    } catch (error) {
      debugLog("background", "ACTION_CLICK open failed", {
        tabId: Number.isInteger(tab?.id) ? tab.id : null,
        error: String(error),
      });
    }
  })();
});

const sendPanelCommand = (command, { openIfNeeded = false } = {}) => {
  chrome.runtime.sendMessage({ type: "RUN_PANEL_COMMAND", command }, (response) => {
    if (chrome.runtime.lastError) {
      debugLog("background", "COMMAND panel unavailable", {
        command,
        error: chrome.runtime.lastError.message || "",
      });
      if (openIfNeeded) {
        const shouldOpenPanel = pendingPanelCommands.length === 0;
        pendingPanelCommands.push(command);
        if (!shouldOpenPanel) return;
        openSidePanelFromActionClick().catch((error) => {
          pendingPanelCommands = [];
          debugLog("background", "COMMAND open panel failed", {
            command,
            error: String(error),
          });
        });
      }
      return;
    }
    if (!response?.ok) {
      debugLog("background", "COMMAND panel failed", {
        command,
        error: response?.error || "Unknown error.",
      });
    }
  });
};

const flushPendingPanelCommands = () => {
  const commands = pendingPanelCommands;
  pendingPanelCommands = [];
  commands.forEach((command) => sendPanelCommand(command));
};

const MAX_CONTEXT_MENU_SELECTION_LENGTH = 4000;
const PENDING_CONTEXT_MENU_SELECTIONS_KEY = "pendingContextMenuSelections";

// The service worker is the sole queue consumer (ADR-0036). Read the latest
// session snapshot for every operation, and serialize read/deliver/write so
// a new click cannot overwrite a previous worker's undelivered selection.
let contextMenuQueue = Promise.resolve();
const updateContextMenuQueue = (operation) => {
  const result = contextMenuQueue.then(async () => {
    const area = chrome.storage?.session;
    if (area) {
      const stored = await area.get(PENDING_CONTEXT_MENU_SELECTIONS_KEY);
      pendingContextMenuSelections = Array.isArray(stored?.[PENDING_CONTEXT_MENU_SELECTIONS_KEY])
        ? stored[PENDING_CONTEXT_MENU_SELECTIONS_KEY] : [];
    }
    pendingContextMenuSelections = await operation(pendingContextMenuSelections);
    if (area) await area.set({ [PENDING_CONTEXT_MENU_SELECTIONS_KEY]: pendingContextMenuSelections });
  });
  contextMenuQueue = result.catch(error => {
    debugLog("background", "CONTEXT_MENU_SELECTION queue failed", { error: String(error) });
  });
  return contextMenuQueue;
};

const forwardContextMenuSelection = (payload) => new Promise(resolve => {
  chrome.runtime.sendMessage({ type: "CONTEXT_MENU_SELECTION", ...payload }, response => {
    // A listener can exist without accepting this payload (wrong window,
    // detached owner, or a panel still restoring its draft).
    resolve(!chrome.runtime.lastError && response?.ok === true);
  });
});

// Best-effort docked-panel open for the context-menu flow. Deliberately NO
// detached-window fallback (unlike the action-click path): some Chromium
// variants reject sidePanel.open() from a context-menu event regardless of
// user activation, and the detached fallback then opens a second, unwanted
// Jot it! window next to the user's existing panel. If the open fails, the
// payload simply stays queued until the panel next announces or loads.
const tryOpenSidePanelForContextMenu = async (tab) => {
  const windowId = Number.isInteger(tab?.windowId) ? tab.windowId : null;
  const tabId = Number.isInteger(tab?.id) ? tab.id : null;
  if (windowId) {
    try {
      await chrome.sidePanel.open({ windowId });
      return;
    } catch (error) {
      debugLog("background", "CONTEXT_MENU_SELECTION sidePanel.open rejected", {
        windowId,
        error: String(error),
      });
    }
  }
  if (!tabId) return;
  try {
    await ensurePanelOptions(tabId, "context_menu_tab_fallback");
    await chrome.sidePanel.open({ tabId });
  } catch (retryError) {
    debugLog("background", "CONTEXT_MENU_SELECTION sidePanel.open rejected", {
      tabId,
      error: String(retryError),
    });
  }
};

const queueContextMenuSelection = async (payload, tab) => {
  await updateContextMenuQueue(items => [...items, payload]);
  void tryOpenSidePanelForContextMenu(tab);
};

const deliverContextMenuSelection = async (payload, tab) => {
  if (await forwardContextMenuSelection(payload)) return;
  await queueContextMenuSelection(payload, tab);
  // Registration may have raced the storage write. Retry once without
  // opening another presentation; otherwise the next PANEL_OPEN retries.
  await flushPendingContextMenuSelections();
};

const flushPendingContextMenuSelections = () => updateContextMenuQueue(async items => {
  const remaining = [];
  for (const payload of items) {
    if (Number.isFinite(payload.queuedAt) && Date.now() - payload.queuedAt > 15 * 60 * 1000) continue;
    if (!await forwardContextMenuSelection(payload)) remaining.push(payload);
  }
  return remaining;
});

// Writing commands on the extension's own pages run there, on the selection
// or the whole note, with the usual review (ADR-0031). The message is a
// broadcast; the page whose path matches and that has focus handles it.
const runWritingCommandInExtensionPage = (action, info) => {
  chrome.runtime.sendMessage(
    {
      type: "RUN_WRITING_COMMAND",
      action,
      pageUrl: typeof info.frameUrl === "string" && info.frameUrl ? info.frameUrl : info.pageUrl || "",
    },
    () => void chrome.runtime.lastError
  );
};

chrome.contextMenus?.onClicked.addListener((info, tab) => {
  const parsed = parseContextMenuId(info.menuItemId);
  const legacy = info.menuItemId === CONTEXT_MENU_SEND_SELECTION;
  if (!parsed && !legacy) return;
  const action = parsed?.command.action || null;
  if (parsed?.surface === "ext") {
    if (action) runWritingCommandInExtensionPage(action, info);
    return;
  }
  void handleContextMenuSelection(info, tab, action);
});

const handleContextMenuSelection = async (info, tab, action = null) => {
  const text =
    typeof info.selectionText === "string" ? info.selectionText.trim() : "";
  if (!text) return;
  const tabId = Number.isInteger(tab?.id) ? tab.id : null;
  const detachedForTab =
    Number.isInteger(tabId) && (await panelState.hasDetachedWindowForTab(tabId));
  const payload = {
    text: text.slice(0, MAX_CONTEXT_MENU_SELECTION_LENGTH),
    url: typeof info.pageUrl === "string" ? info.pageUrl : "",
    title: typeof tab?.title === "string" ? tab.title : "",
    tabId,
    windowId: Number.isInteger(tab?.windowId) ? tab.windowId : null,
    queuedAt: Date.now(),
    // Lets a docked panel skip the insert when a detached window owns this
    // tab (both would otherwise receive the broadcast and insert twice).
    detachedForTab,
  };
  // A writing command on a web page: the panel reviews the plain selection
  // text and offers Copy and Add to note. Nothing is written into the page,
  // so no host access is needed.
  if (action) payload.action = action;
  debugLog("background", "CONTEXT_MENU_SELECTION", {
    tabId,
    action,
    textLength: payload.text.length,
    url: payload.url,
  });
  // Probe for a live panel document first; only if nothing is listening do
  // we queue and try to open the panel.
  await deliverContextMenuSelection(payload, tab);
};

chrome.commands?.onCommand.addListener((command) => {
  if (command === "open-jot-it") {
    (async () => {
      try {
        await openSidePanelFromActionClick();
      } catch (error) {
        debugLog("background", "COMMAND open-jot-it failed", {
          error: String(error),
        });
      }
    })();
    return;
  }

  if (!PANEL_COMMANDS.has(command)) return;

  sendPanelCommand(command, {
    openIfNeeded: OPEN_IF_NEEDED_COMMANDS.has(command),
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object") return;
  const senderUrl = sender?.url || "";
  const trustedOrigin = chrome.runtime.getURL("");
  const isTrustedSender =
    sender?.id === chrome.runtime.id && senderUrl.startsWith(trustedOrigin);

  if (RESTRICTED_MESSAGE_TYPES.has(message.type) && !isTrustedSender) {
    sendResponse({ ok: false, error: "Untrusted sender." });
    return;
  }

  if (message.type === "WRITING_HOST_ENSURE") {
    ensureWritingHost()
      .then(() => sendResponse({ ok: true }))
      .catch((error) => sendResponse({ ok: false, error: error?.message || String(error) }));
    return true;
  }

  if (message.type === "DETACH_AND_OPEN") {
    (async () => {
      try {
        let tab = null;
        if (Number.isInteger(message.tabId)) {
          tab = await getTabById(message.tabId);
        }
        if (!tab) {
          tab = await getActiveTab();
        }
        const result = await openDetachedPanelWindowForTab(tab, "message");
        sendResponse(result);
      } catch (error) {
        sendResponse({ ok: false, error: String(error) });
      }
    })();
    return true;
  }

  if (
    message.type === "REGISTER_DETACH_WINDOW" &&
    Number.isInteger(message.tabId) &&
    Number.isInteger(message.windowId)
  ) {
    debugLog("background", "REGISTER_DETACH_WINDOW", {
      tabId: message.tabId,
      windowId: message.windowId,
    });
    panelState
      .setDetachedWindow(message.windowId, message.tabId)
      .then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === "PANEL_OPEN" && Number.isInteger(message.tabId)) {
    debugLog("background", "PANEL_OPEN", { tabId: message.tabId });
    panelState.addPanelTab(message.tabId).then(() => {
      void ensureSelectionScript(message.tabId);
      sendResponse({ ok: true });
      flushPendingPanelCommands();
      flushPendingContextMenuSelections();
    });
    return true;
  }

  if (message.type === "PANEL_OPEN_ACTIVE") {
    (async () => {
      const tab = await getActiveTab();
      if (!tab?.id) {
        sendResponse({ ok: false, error: "No active tab." });
        return;
      }
      await panelState.addPanelTab(tab.id);
      debugLog("background", "PANEL_OPEN_ACTIVE", { tabId: tab.id });
      ensureSelectionScript(tab.id);
      sendResponse({ ok: true, tabId: tab.id });
      flushPendingPanelCommands();
      flushPendingContextMenuSelections();
    })();
    return true;
  }

  if (message.type === "PANEL_CLOSE" && Number.isInteger(message.tabId)) {
    debugLog("background", "PANEL_CLOSE", { tabId: message.tabId });
    panelState
      .closePanel(message.tabId, message.windowId)
      .then(() => sendResponse({ ok: true }));
    return true;
  }

  if (message.type === "PAGE_SELECTION_CANDIDATE" && sender?.tab?.id) {
    const tabId = sender.tab.id;
    panelState.isPanelVisibleForTab(tabId).then((panelVisibleForTab) => {
      if (!panelVisibleForTab) {
        debugLog("background", "PAGE_SELECTION_CANDIDATE dropped (panel closed)", {
          tabId,
          url: message.url || "",
        });
        sendResponse({ ok: true, dropped: true });
        return;
      }
      debugLog("background", "PAGE_SELECTION_CANDIDATE", {
        tabId,
        textLength: typeof message.text === "string" ? message.text.length : 0,
        url: message.url || "",
      });
      const fallbackUrl = typeof sender.tab.url === "string" ? sender.tab.url : "";
      const fallbackTitle =
        typeof sender.tab.title === "string" ? sender.tab.title : "";
      chrome.runtime.sendMessage(
        {
          type: "PAGE_SELECTION_CANDIDATE",
          text: message.text,
          tabId,
          url: message.url || fallbackUrl,
          title: message.title || fallbackTitle,
        },
        () => {
          if (chrome.runtime.lastError) {
            // No side panel listening; ignore.
            debugLog("background", "PAGE_SELECTION_CANDIDATE forward failed", {
              error: chrome.runtime.lastError?.message || "",
            });
          }
        }
      );
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message.type === "DEBUG_LOG") {
    if (!isTrustedSender) {
      sendResponse({ ok: false, error: "Untrusted sender." });
      return;
    }
    debugLog(message.scope || "unknown", message.message || "", message.data || {});
    sendResponse({ ok: true });
    return;
  }

  if (message.type === "GET_DEBUG_LOGS") {
    if (!isTrustedSender) {
      sendResponse({ ok: false, error: "Untrusted sender." });
      return;
    }
    sendResponse({ ok: true, logs: debugLogs });
    return;
  }

  if (message.type === "CLEAR_DEBUG_LOGS") {
    if (!isTrustedSender) {
      sendResponse({ ok: false, error: "Untrusted sender." });
      return;
    }
    debugLogs = [];
    sendResponse({ ok: true });
    return;
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void panelState.removePanelTab(tabId);
});

chrome.windows.onRemoved.addListener((windowId) => {
  (async () => {
    const tabId = await panelState.takeDetachedWindow(windowId);
    if (!Number.isInteger(tabId)) return;
    try {
      await chrome.sidePanel.setOptions({
        tabId,
        enabled: true,
        path: "sidepanel.html",
      });
      await chrome.sidePanel.open({ tabId });
    } catch (error) {
      // Best-effort reattach/open; ignore if the tab is gone.
    }
  })();
});
