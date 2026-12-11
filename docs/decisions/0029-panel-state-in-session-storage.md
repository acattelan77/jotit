# 0029. Keep panel bookkeeping in session storage

Status: Accepted (amends 0002)
Date: 2026-12-11

## Context

ADR-0002 kept `detachedWindows` (detached window to source tab) and
`openPanelTabs` (tabs that show Jot it!) as in-memory `Map`/`Set` objects in
the service worker and accepted that Chrome's eviction of an idle worker
erases them. After an eviction, closing a detached window no longer reopened
the docked panel, and page selections from a tab with Jot it! open were
dropped as "panel closed" until the panel re-announced itself. Roadmap known
issue 1 tracked this, and the 2.0 plan (M1) schedules the fix.

## Decision

`lib/panel-session-state.js` owns both collections and mirrors them to
`chrome.storage.session` under `panelSessionState`. The service worker loads
it with `importScripts`. Every read and change waits for the stored snapshot
to load and runs in order, so a change made right after a restart is applied
on top of the restored state instead of being overwritten by it. Handlers
that answer messages (`PANEL_OPEN`, `PANEL_CLOSE`, `REGISTER_DETACH_WINDOW`,
`PAGE_SELECTION_CANDIDATE`) respond asynchronously after the state settles.

`debugLogs` stays in memory: losing diagnostic history on eviction is
acceptable.

## Consequences

- A restarted worker still knows which tabs show Jot it! and still reattaches
  the docked panel when a detached window closes. `test/panel-session-state.test.js`
  loads `background.js` twice against one session store to cover this.
- Session storage is cleared when the browser exits, which matches the
  lifetime of the tab and window ids it holds. It needs no new permission
  (`storage` already covers it).
- Each change writes the whole snapshot. The collections hold a handful of
  ids, so the cost is negligible.
- The context-menu path still probes for a live panel before queueing; the
  probe remains the most accurate signal and now complements stored state.
