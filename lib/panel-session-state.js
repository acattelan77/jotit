// Which tabs show Jot it! and which detached windows belong to which tab.
//
// The service worker can be evicted at any time (ADR-0002). This bookkeeping
// used to live only in memory, so after an eviction the worker forgot open
// panels and detached windows: page selections were dropped and closing a
// detached window no longer reattached the docked panel. The state is now
// mirrored to chrome.storage.session, which survives worker restarts but is
// cleared when the browser exits, matching the lifetime of tabs and windows.
//
// Every operation waits for the stored state to load and runs in order, so a
// change made right after a restart is not overwritten by the older snapshot.
(() => {
  const STORAGE_KEY = "panelSessionState";

  const isId = (value) => Number.isInteger(value);

  const createPanelSessionState = (storageArea, { onError = () => {} } = {}) => {
    const detachedWindows = new Map();
    const openPanelTabs = new Set();

    const load = async () => {
      if (!storageArea?.get) return;
      try {
        const result = await storageArea.get(STORAGE_KEY);
        const stored = result?.[STORAGE_KEY];
        for (const tabId of Array.isArray(stored?.openPanelTabs) ? stored.openPanelTabs : []) {
          if (isId(tabId)) openPanelTabs.add(tabId);
        }
        for (const pair of Array.isArray(stored?.detachedWindows) ? stored.detachedWindows : []) {
          if (Array.isArray(pair) && isId(pair[0]) && isId(pair[1])) {
            detachedWindows.set(pair[0], pair[1]);
          }
        }
      } catch (error) {
        onError("load", error);
      }
    };

    const persist = async () => {
      if (!storageArea?.set) return;
      try {
        await storageArea.set({
          [STORAGE_KEY]: {
            openPanelTabs: [...openPanelTabs],
            detachedWindows: [...detachedWindows.entries()],
          },
        });
      } catch (error) {
        onError("persist", error);
      }
    };

    let queue = load();

    // Runs `operation` after every earlier one; persists when it reports a change.
    const run = (operation) => {
      const result = queue.then(async () => {
        const { changed = false, value } = operation() || {};
        if (changed) await persist();
        return value;
      });
      queue = result.catch(() => {});
      return result;
    };

    const hasDetachedWindowForTabSync = (tabId) => {
      for (const mappedTabId of detachedWindows.values()) {
        if (mappedTabId === tabId) return true;
      }
      return false;
    };

    return {
      ready: () => run(() => ({})),
      addPanelTab: (tabId) =>
        run(() => {
          if (!isId(tabId) || openPanelTabs.has(tabId)) return {};
          openPanelTabs.add(tabId);
          return { changed: true };
        }),
      removePanelTab: (tabId) =>
        run(() => ({ changed: openPanelTabs.delete(tabId) })),
      // A panel closing in a detached window also ends that window's mapping.
      closePanel: (tabId, windowId) =>
        run(() => {
          let changed = openPanelTabs.delete(tabId);
          if (isId(windowId) && detachedWindows.get(windowId) === tabId) {
            detachedWindows.delete(windowId);
            changed = true;
          }
          return { changed };
        }),
      setDetachedWindow: (windowId, tabId) =>
        run(() => {
          if (!isId(windowId) || !isId(tabId)) return {};
          if (detachedWindows.get(windowId) === tabId) return {};
          detachedWindows.set(windowId, tabId);
          return { changed: true };
        }),
      // Removes the window's mapping and returns the tab it belonged to, or null.
      takeDetachedWindow: (windowId) =>
        run(() => {
          if (!detachedWindows.has(windowId)) return { value: null };
          const tabId = detachedWindows.get(windowId);
          detachedWindows.delete(windowId);
          return { changed: true, value: isId(tabId) ? tabId : null };
        }),
      hasDetachedWindowForTab: (tabId) =>
        run(() => ({ value: hasDetachedWindowForTabSync(tabId) })),
      isPanelVisibleForTab: (tabId) =>
        run(() => ({
          value: openPanelTabs.has(tabId) || hasDetachedWindowForTabSync(tabId),
        })),
      trackedTabIds: () =>
        run(() => ({ value: [...new Set([...openPanelTabs, ...detachedWindows.values()])] })),
      snapshot: () =>
        run(() => ({
          value: {
            openPanelTabs: [...openPanelTabs],
            detachedWindows: [...detachedWindows.entries()],
          },
        })),
    };
  };

  const api = { STORAGE_KEY, createPanelSessionState };

  if (typeof self !== "undefined") {
    self.PanelSessionState = api;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();
