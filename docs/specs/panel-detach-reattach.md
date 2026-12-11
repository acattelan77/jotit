# Spec: Panel Detach / Reattach

## Purpose

Let the user pop the note editor out of the docked side panel into its own
floating window — useful for repositioning relative to a video call or
another window — and bring it back later without losing draft state.

## Behavior

- **Detach:** clicking the header's **Detach panel** icon sends `DETACH_AND_OPEN {tabId}`.
  Background disables the docked panel for that tab
  (`sidePanel.setOptions({enabled:false})`) and opens a
  `chrome.windows.create({type:"popup"})`
  window at `sidepanel.html?standalone=1&sourceTabId=<id>&sourceTitle=...&sourceUrl=...`.
  After background confirms the popup exists, the docked panel saves its draft,
  unregisters itself as open for the source tab, and closes itself. Disabling
  the side panel prevents reopening for that tab, but does not by itself close
  a side panel document that Chrome is already showing.
- If popup creation fails or returns no window, background best-effort re-enables
  and reopens the docked panel and restores its open-state bookkeeping.
- **Standalone document behavior:** detects `isStandalone` from the URL
  params. Title/URL auto-fill and tab-change listeners key off
  `sourceTabId` (via `chrome.tabs.get`/`chrome.tabs.onUpdated`) instead of
  `chrome.tabs.query({active:true})` — a standalone window has no "active
  tab" concept of its own; it tracks the tab it detached from, even if the
  user switches focus to other tabs.
- **Reattach (explicit):** clicking the standalone window's **Reattach panel** header icon directly calls `chrome.sidePanel.setOptions`/`open` for the source
  tab, then `window.close()`.
- **Reattach (implicit, window closed without clicking reattach):**
  `chrome.windows.onRemoved` in background best-effort re-enables and
  reopens the docked panel for the tab that was mapped to that window
  (`detachedWindows`). The mapping is kept in `chrome.storage.session`, so it
  survives service-worker eviction (ADR-0029). It is still a fallback, not
  the primary path.
- The draft (autosaved state) is shared regardless of presentation — it's
  the same `chrome.storage.local["noteDraft"]` whether docked or standalone,
  so detaching/reattaching does not lose in-progress text.
- Choosing **Editor** deliberately ends the current presentation after
  importing the note. For a detached window, the close notification removes
  its auto-reattach mapping first, so closing it does not reopen the sidebar.
  See [editor-workspace.md](editor-workspace.md).

## Invariants

- Only one presentation (docked or standalone) should be usable at a time
  for a given source tab — detaching disables the docked panel for that tab
  specifically, it doesn't just open a second window alongside it.
- A standalone window must never silently fall back to treating "whatever
  tab is active in the browser" as its source — that would leak page-title
  auto-fill or selection capture from the wrong page. Always route through
  `sourceTabId`.

## Session-storage bookkeeping

`detachedWindows` (the tabId↔windowId map enabling implicit reattach) and
`openPanelTabs` live in `lib/panel-session-state.js`, mirrored to
`chrome.storage.session`, so they survive service-worker eviction but not a
browser restart. See [ADR-0029](../decisions/0029-panel-state-in-session-storage.md).
