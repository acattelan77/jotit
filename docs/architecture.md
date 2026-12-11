# Architecture

Source of truth for how Jot it! is actually built and how its pieces talk to
each other. If code changes invalidate anything here, update this file in the
same change (see [`AGENTS.md`](../AGENTS.md) ground rules).

## System shape

Jot it! is a static Chrome MV3 extension requiring Chrome 116+.
Panel controllers use native modules. The workspace and note editors share
CodeMirror and ship as separate local bundles under
[ADR-0017](decisions/0017-shared-codemirror-notes.md).

| Context | File(s) | Lifecycle |
|---|---|---|
| Service worker (background) | `background.js` | Event-driven; Chrome can kill and respawn it at any time. `debugEnabled` is reloaded from storage; `detachedWindows` and `openPanelTabs` are restored from `chrome.storage.session` by `lib/panel-session-state.js` (ADR-0029); `debugLogs` is in-memory and lost. |
| Side panel document | `sidepanel.html`, `sidepanel.js`, `panel/*.mjs`, `lib/note-utils.js`, `note-library.js` | Loaded either docked (`chrome.sidePanel`) or as a standalone popup window (`chrome.windows.create`) pointed at the same `sidepanel.html?standalone=1&...`. `NoteUtils` and `NoteLibrary` are classic-script globals loaded before the module entry point; `sidepanel.js` and `panel/*.mjs` are native ES modules. The two presentation modes branch via `isStandalone` (URL search param). The document imports `editor/dist/note-editor.js` for its writing surface. |
| Content script | `content-selection.js` | Registered by background with `chrome.scripting.registerContentScripts` only for the http(s) origins the user granted through **Page selections** ([ADR-0026](decisions/0026-optional-page-access.md)), `allFrames`, `document_idle`. Also injected on demand via `chrome.scripting.executeScript` into granted tabs when a `PING_SELECTION` probe gets no response (pages loaded before the grant, install or update). |
| Offscreen document | `offscreen.html`, `offscreen.js` | Created on demand by background (`chrome.offscreen`, reason `WORKERS`) when a page first uses the writing tools ([ADR-0031](decisions/0031-offscreen-writing-model-and-context-menu.md)). Hosts the single `editor/dist/writing-worker.js` and relays the worker protocol to pages over `jotit-writing` ports. Holds no notes or settings. |
| Standalone window | (no separate file) | Not a traditional `default_popup` — the manifest declares none. The "standalone window" is a `chrome.windows.create({type:"popup"})` loading `sidepanel.html`, functionally a second presentation of the side panel document. |

## Message passing

All cross-context communication goes through `chrome.runtime.sendMessage` /
`chrome.tabs.sendMessage` / `onMessage` listeners in `background.js`. Message
types (all handled centrally in background.js):

| Type | Sender → Receiver | Purpose |
|---|---|---|
| `WRITING_HOST_ENSURE` | panel/editor → background | Create the offscreen writing host if it does not exist ([ADR-0031](decisions/0031-offscreen-writing-model-and-context-menu.md)). Extension pages only. |
| `RUN_WRITING_COMMAND {action, pageUrl}` | background → panel/editor (broadcast) | Right-click writing command on an extension page. The document whose path matches `pageUrl` and that has focus runs it on its selection or note. |
| `DETACH_AND_OPEN {tabId}` | panel → background | Full detach: disable docked panel, open standalone window. |
| `REGISTER_DETACH_WINDOW {tabId, windowId}` | panel → background | Record tab↔window mapping for auto-reattach on window close. |
| `PANEL_OPEN {tabId}` / `PANEL_OPEN_ACTIVE` / `PANEL_CLOSE {tabId, windowId?}` | panel → background | Track which tabs have a visible panel (`openPanelTabs` Set). `PANEL_OPEN*` also flushes a command queued while the panel was opening. `PANEL_CLOSE` with a matching detached `windowId` removes its auto-reattach mapping when switching to the workspace. |
| `PAGE_SELECTION_CANDIDATE {text, url, title}` | content script → background → panel | Background only re-broadcasts if the panel is actually visible for that tab (checks `openPanelTabs`/detached-window map); otherwise silently drops it. |
| `RUN_PANEL_COMMAND {command}` | background → open panel | Forward a named `chrome.commands` shortcut to the open panel document. The panel accepts it only from the extension origin. |
| `CONTEXT_MENU_SELECTION {text, url, title, tabId, windowId}` | background → open panel | Forward a "Send selection to Jot it!" context-menu click. If no initialized panel acknowledges it, background queues it and retries on `PANEL_OPEN*` (ADR-0036). Accepted by the panel only from the extension-origin service worker. |
| `ACTIVATE_NOTES {windowId, noteId?, cursorOffset?}` | editor → docked panel | Restore the requested linked note, or show the existing draft for file documents. Acknowledge only after draft persistence; the editor then saves recovery and closes its own tab. |
| `DEBUG_LOG` / `GET_DEBUG_LOGS` / `CLEAR_DEBUG_LOGS` | any → background | Debug utility channel, gated by `debugLogsEnabled` storage flag. |
| `PING_SELECTION` | background → content script | Liveness probe used to decide whether to inject the content script on-demand. |

**Trust boundary:** `DETACH_AND_OPEN`, `REGISTER_DETACH_WINDOW`,
`PANEL_OPEN`, `PANEL_OPEN_ACTIVE`, `PANEL_CLOSE`, and the `DEBUG_LOG*` family are only accepted
by background from senders whose `sender.id === chrome.runtime.id` and whose
URL is the extension's own origin — i.e., only the side panel document, not
arbitrary web pages. `RUN_PANEL_COMMAND` and `CONTEXT_MENU_SELECTION` are
likewise accepted by the panel only from the extension-origin service worker.
`ACTIVATE_NOTES` is accepted only from the extension's `editor.html` and only
by an initialized docked panel in the requested window. Standalone pages and
panels in other windows do not acknowledge it.
`PAGE_SELECTION_CANDIDATE` is
deliberately unrestricted since it legitimately originates from content
scripts on arbitrary sites.

## Key flows

### Opening the panel
`chrome.action.onClicked` → `openSidePanelFromActionClick(tab)` in
background.js → `chrome.sidePanel.open({windowId})` when the window id is
available (fires immediately, before awaiting anything, to preserve the
user-gesture context Chrome requires). Opening at window scope keeps one
docked panel presentation visible while the user browses across tabs. If a
Chromium variant rejects the window-scoped open, background falls back to a
tab-scoped open; on continued failure (e.g. a competing sidebar in some
Chromium variants), it opens a standalone window. On success: the active tab
is added to `openPanelTabs` and `ensureSelectionScript(tabId)` injects the
content script if needed and the tab's origin is granted.
The panel document itself runs `init()` on load: restores
draft/context/title-lock from storage, updates the title from the active tab
only while the note is still empty/unstarted, and calls
`syncPanelOpenState()` to register itself with background
(belt-and-suspenders alongside the background-side registration).

### Detach → standalone window → reattach
User clicks the detach button → panel sends `DETACH_AND_OPEN {tabId}` →
background disables the docked panel for that tab and opens
`sidepanel.html?standalone=1&sourceTabId=<id>&...` as
a popup window, and records the mapping in `detachedWindows`. The standalone
document detects `isStandalone` from the URL and drives its title/URL updates
off `sourceTabId` (via `chrome.tabs.get`/`onUpdated`) instead of querying the
active tab. Reattach: clicking the reattach button directly calls
`chrome.sidePanel.setOptions/open` then `window.close()`. If the user just
closes the standalone window without clicking reattach, `chrome.windows.onRemoved`
in background.js best-effort re-enables and reopens the docked panel for the
mapped tab.

### Capturing a page selection
`content-selection.js` listens for `selectionchange`/`mouseup`/`keyup`,
debounces (200ms), trims/truncates (4000 chars), dedupes identical text sent
within 1s, and sends `PAGE_SELECTION_CANDIDATE`. Background drops it unless
the panel is visible for that tab; otherwise re-broadcasts it. The panel's
listener dedupes and — in standalone mode — filters by `sourceTabId`. Nothing
is inserted automatically: the panel shows a preview bar with **Add
selection** / dismiss. Clicking **Add selection** inserts the text as a code
block with the clickable source link as its own paragraph directly below the
block, at the last known caret position.

### Sending a selection via the browser context menu
Right-clicking selected page text offers a **Jot it!** submenu with **Send
selection to Jot it!** and the writing tools (`chrome.contextMenus`, items
generated from `lib/writing-commands.js` on install/update; web pages use
`contexts: ["selection"]`, ADR-0031). A writing tool sends the same payload
with an `action` field; the panel then opens its writing review on the plain
selection text (Copy, Add to note) instead of inserting it. Nothing is written
back to the page. The click lands in background's
`contextMenus.onClicked`, which trims/truncates the text (4000 chars, same
cap as the content-script path) and probes for a live panel document with a
`CONTEXT_MENU_SELECTION` message. Probing is deliberate: the stored
`openPanelTabs`/`detachedWindows` bookkeeping (ADR-0029) says which panels
were opened, but only a message round-trip proves one is listening now.

Unlike the passive capture above, the menu click is itself the user's
confirmation, so the panel inserts immediately — same
code-block-plus-source-link shape via the shared
`insertPageSelectionIntoNote()` helper, which also records the page visit,
clears any pending-selection preview for the same text, and saves the
draft. The panel dedupes identical text+URL re-deliveries within 5s
(`CONTEXT_MENU_DEDUPE_MS`), so a double click on the menu item or a queued
payload flushed right after a direct delivery can't insert twice.

If no initialized panel acknowledges the payload, background queues it in
`chrome.storage.session["pendingContextMenuSelections"]`. Background is the
sole queue reader/writer; serialized operations restore the current snapshot
before appending or flushing, so a new click after worker eviction preserves
previous selections. `PANEL_OPEN*` retries delivery after draft restoration.
A selection is removed only after `{ok:true}` from a panel that handled it;
unacknowledged items remain queued and items over 15 minutes old expire.
See [ADR-0036](decisions/0036-acknowledged-context-menu-queue.md).

Background makes a **best-effort** `chrome.sidePanel.open()` attempt with
**no detached-window fallback**: some Chromium variants reject this from a
context-menu event. The payload's `windowId` routes it to the originating
browser window's docked panel; `detachedForTab` routes it to the detached
window instead. Standalone panels also require their `sourceTabId` to match.
Existing session items without `windowId` retain legacy routing. Five-second
in-panel deduplication covers immediate retries; delivery is not an atomic
transaction with note persistence, so interruption after insertion but before
queue persistence can still cause a later replay.

### Save / Save As (export)
Entirely local to the panel document — no messaging involved. Both handlers:
read form data, then delegate deterministic Markdown/frontmatter, filename,
image rewriting, and attachment collection to the export service in
`panel/export-service.mjs`.

- **Save** (`handleSave`): if a save folder is remembered
  ([ADR-0010](decisions/0010-remembered-save-folder.md)), writes into it via
  File System Access; otherwise `chrome.downloads.download` with
  `saveAs:false` first, falling back to `saveAs:true` on error.
- **Save As** (`handleSaveAs`): tries `window.showDirectoryPicker()` (File
  System Access API) first and writes files directly if available;
  otherwise falls back to `chrome.downloads.download` with
  `saveAs: !hasAttachments`.

Both handlers share `exportService.prepareNoteExport()`; only their
disk-writing and fallback mechanisms differ.

Every keystroke also independently autosaves the *draft* (not an export) to
`chrome.storage.local["noteDraft"]` via a 300ms-debounced save — unrelated to
the explicit Save/Save As actions above. That same autosave is also what
keeps the [note library](#note-library-indexeddb) up to date — see
[ADR-0007](decisions/0007-autosave-to-library.md). Save/Save As first flush
that same autosave path, then export;
they are not a separate library-saving workflow.

### Keyboard shortcuts

Jot it! declares its shortcuts through Chrome's `commands` API, not a
page-level `keydown` listener. That lets Chrome expose all stable commands in
`chrome://extensions/shortcuts` and resolve extension conflicts itself. The
four suggested defaults are Command/Ctrl+Shift+Y (Open Jot it!), U (New note),
K (Export note), and L (Open library); all other commands begin unassigned and
are user-configurable. They are browser-scoped, so they work while Chrome has
focus. Open Jot it!, New note, and Open library open the panel if necessary;
the remaining panel-local commands require it to already be open. See
[keyboard-shortcuts.md](specs/keyboard-shortcuts.md) and
[ADR-0008](decisions/0008-chrome-extension-commands.md).

`lib/shortcuts.mjs` is the command registry: ids, labels, groups, surfaces and
keys for every command, checked against the manifest and the service worker's
forwarding list. The Keyboard shortcuts dialog (`lib/shortcut-dialog.mjs`, in
the panel header and the workspace Tools menu) lists every key and the live
global bindings, and runs the real-hardware key test. The panel reuses the
workspace command palette (`editor/palette.mjs`). See
[ADR-0030](decisions/0030-command-registry-and-key-test.md).

Panel and workspace keys are page-level handlers driven by the registry: the
panel's capture-phase listener in `sidepanel.js` (formatting and Save stay
with CodeMirror inside the note), the workspace's document listener behind
its CodeMirror keymap, `markdownEditingKeys()` for formatting in both editors,
plus list keys in the library and plain keys in the date picker. They are
provisional until the 2.0 key test, because page-level keys failed on the
owner's Mac in 2026-07 (see the 2026-07-10 handoff entries).

## Data model

### Note draft — `chrome.storage.local["noteDraft"]`

```js
{
  meetingName: string,       // raw #meetingName input value
  meetingDate: string,       // "YYYY-MM-DDTHH:MM", local time, no timezone
  notes: string,              // Markdown source from CodeMirror
  pageUrl: string,
  pageHistory: Array<{        // visited source pages for this draft, max 100
    url: string,
    title: string,
    visitedAt: number,
  }>,
  cursorOffset: number|null,  // caret offset in the Markdown source
  editorFocused: boolean,
}
```

The panel reads and writes Markdown directly. Existing drafts and library
entries already use that format. Legacy caret offsets were measured in
display text and restore approximately. Pasted images stay in Markdown as
`![alt](src)` references. CodeMirror shows local data images as thumbnails
and keeps remote URLs for explicit export.
`pageHistory` is saved with the draft so one note can accumulate source pages
across tab switches and still export the same `pages_visited` list after a
panel reload.

### Other storage keys

| Key | Shape | Written by | Read by |
|---|---|---|---|
| `noteDraft` | see above | panel | panel |
| `titleLockEnabled` | boolean | panel | panel |
| `debugLogsEnabled` | boolean | any context (debug console) | all three contexts, via `chrome.storage.onChanged` |
| `editorTextZoom` | percentage from 75 to 200, default 100 | panel and workspace | panel and workspace via `chrome.storage.onChanged` |
| `editorWritingWidth` | 480–1200px in 8px steps or `"full"`, default 816 | workspace width controller | workspace width controller via `chrome.storage.onChanged`; workspace-only presentation, not note/recovery data (ADR-0039) |
| `noteLibraryChange` | `{id, token}` identifying a changed library note | shared note-link helper | panel and workspace via `chrome.storage.onChanged` |

The remembered save folder is not in `chrome.storage` (a
`FileSystemDirectoryHandle` is not JSON-serializable): it lives in the
IndexedDB database `"jotit-save-folder"`, store `"handles"`, key
`"saveFolder"` — see [ADR-0010](decisions/0010-remembered-save-folder.md).
| `pendingContextMenuSelections` (**storage.session**, not local) | array of `CONTEXT_MENU_SELECTION` payloads | background | background flush |

### Note library (IndexedDB)

A second, separate persistence layer from everything above — see
[ADR-0006](decisions/0006-note-library-via-indexeddb.md) (storage) and
[ADR-0007](decisions/0007-autosave-to-library.md) (when entries are
created — autosave, not explicit Save/Save As). Browsable/searchable
history of the user's notes, scoped entirely to the panel document
(`note-library.js`, exposing `window.NoteLibrary`, loaded before
`sidepanel.js`). No manifest permission, no background/content-script
involvement.

- **Database:** `"jotit-library"`, version 1.
- **Object store:** `"notes"`, `keyPath: "id"` (a `crypto.randomUUID()`).
- **Index:** `"updatedAt"` (non-unique) — entries are listed by opening a
  cursor on this index with direction `"prev"`, giving reverse-chronological
  order without loading and sorting in JS.

Entry shape:

```js
{
  id: string,               // uuid
  title: string,
  meetingDate: string,      // "YYYY-MM-DDTHH:MM", same shape as the draft
  notes: string,             // pre-export Markdown — same shape getFormData()
                              // builds for the draft: data-URI images inline,
                              // remote images as plain URL references. NOT
                              // the attachments/-rewritten export form (see
                              // ADR-0006's "images as Blobs" deviation note).
  pageHistory: [{url, title, visitedAt}],
  createdAt: number,        // ms epoch, set once
  updatedAt: number,        // ms epoch, bumped on every save
  pinned: boolean,          // optional — added 2026-07-10, absent on older
                              // entries (falsy read, treated as unpinned)
}
```

`pinned` is toggled independently of everything else (`toggleLibraryEntryPinned`,
`sidepanel.js`) and deliberately does **not** bump `updatedAt` — pinning is a
display-order preference, not an edit to the note. Pinned entries always
render first in the library list regardless of the active sort mode; no new
IndexedDB index was needed since the library re-sorts client-side over the
already-loaded cache (see [note-library.md](specs/note-library.md)).
Normal autosaves preserve the existing `pinned` field.

- **Written by:** the panel's `saveDraft()` persistence path — the
  same debounced (300ms) autosave that writes `chrome.storage.local`'s
  draft — whenever `hasRealNoteContent()` is true or the draft already has a
  library ID. `saveNoteToLibrary()` is also called once from
  `init()` for a restored draft that already has real content (covers a
  draft written before this existed, or one never edited again after a
  reload), and from `flushLibrarySync()` for an immediate, non-debounced
  write right before the editor's content is about to be replaced (New
  note, opening a different library entry). **Save and Save As flush autosave
  before export**, rather than owning
  a separate library-saving flow; see
  [export-and-save.md](specs/export-and-save.md). The common persistence path
  updates both library and draft through `lib/note-link.mjs`; a library failure
  still falls back to the draft, except a conflicting edit must not overwrite
  either stored copy. Existing notes also persist edits that clear the body.
  Linked workspace documents update that same library entry and matching draft.
- **`hasRealNoteContent()`** gates automatic creation: real note-body text,
  or a title the user *deliberately* typed/edited (`userEditedTitle`) —
  not just the title auto-filling from the active tab on panel open (see
  [context-title-suggestion.md](specs/context-title-suggestion.md)), which
  would otherwise spawn an empty library entry from simply opening the
  panel on any page.
  Existing library IDs also save a body cleared to empty. Explicitly choosing
  Editor may create an empty note so both surfaces can share its identity.
- **Read/updated by:** `openLibraryEntry()` (flushes the current note first,
  then loads the target entry back into the editor via
  `setFormData`, see the `notes` field above and ADR-0007), `renderLibraryList()` / `loadLibraryList()` (the
  list/search UI), `exportAllNotes()` (bulk export, reuses the normal
  per-note export path in a loop).
- **`state.library.currentEntryId`** (`panel/state.mjs`) tracks which
  entry, if any, the open editor content corresponds to; persisted in the
  draft (`noteDraft.libraryEntryId`) so it survives a panel reload. Further
  autosaves update that same entry rather than creating a duplicate; "New
  note" flushes the current note (if any) then resets it to `null`, so the
  next autosave with real content starts a fresh entry.
- **`navigator.storage.persist()`** is requested once per session
  (`note-library.js`, best-effort — logs the outcome via `console.info`,
  never throws). Confirmed in testing: on a fresh, low-engagement origin
  Chrome denies the grant (`persisted: false`) — expected, not a bug; see
  [ADR-0006](decisions/0006-note-library-via-indexeddb.md).

### Exported Markdown

```markdown
---
title: "<meeting name, JSON-string-escaped>"
date: 2026-07-09
time: "14:45"
datetime: "2026-07-09T14:45"
pages_visited:
  - "[Page Title](https://example.com/page)"
---

# <meeting name>

<note body markdown>
```

`pages_visited` entries are single markdown-link strings (`"[title](url)"`),
not nested `{title, url}` objects — Obsidian's frontmatter Properties panel
only renders text/list-of-scalar properties as clickable links; nested object
arrays fall back to an unstyled raw-JSON display. Don't reintroduce the
nested form without checking that constraint first.

`pages_visited: []` is emitted when no pages were visited. All scalar
frontmatter values go through `toYamlString`, which is `JSON.stringify` —
this happens to produce valid YAML for the strings this codebase actually
emits, but it is not a general-purpose YAML encoder (see
[ADR-0003](decisions/0003-hand-rolled-markdown-conversion.md)).

Filenames: `"YYYY-MM-DD - hHH:MM - <safe title>.md"`
(`NoteUtils.buildFilename`). Notes with images export as a folder:
`<slugified-title>/<filename>.md` + `<slugified-title>/attachments/<note>-image-N.<ext>`.

## Portable note backups

Library backup/restore is separate from Markdown export. `panel/note-backup.mjs`
validates/serializes the versioned portable note/draft format and prepares
conflict descriptors. `note-library.js.mergeBackupEntries` owns the atomic,
additive IndexedDB merge; `sidepanel.js` owns file download, review and optional
draft activation. There is no new database version, storage key, permission or
network call. Schema, bounds, matching and failure semantics live in the
[backup spec](specs/note-backup.md) and [ADR-0038](decisions/0038-portable-note-backups.md).

## Module map

The side-panel module graph is intentionally shallow and one-directional:
`sidepanel.js` imports `panel/*.mjs`; panel modules do not import the entry
point or each other except for the date picker importing pure date helpers.
See [ADR-0009](decisions/0009-native-sidepanel-modules.md).

The canonical side-panel responsibility map lives in the
[glossary](glossary.md#side-panel-module-map). Keep module responsibilities there
rather than duplicating the table here.

The classic-script globals are retained to keep Node tests and browser loading
simple without a build step. New cohesive panel behavior should go in the
module that owns it; coordination across features stays in `sidepanel.js`.

## Permissions (manifest.json)

`sidePanel`, `storage`, `downloads`, `tabs`, `scripting`, `contextMenus`, `offscreen`, plus
`optional_host_permissions: ["http://*/*", "https://*/*"]`, requested only from
the panel's **Page selections** checkbox
([ADR-0026](decisions/0026-optional-page-access.md)). Each maps to a specific
runtime need — see the permission justifications in
[Store submission](plan/store-submission.md) if you're
considering adding or removing one; permission changes need a Chrome Web
Store review justification, don't add one speculatively. `contextMenus`
backs the Jot it! right-click submenu (see
[Sending a selection via the browser context menu](#sending-a-selection-via-the-browser-context-menu)).
`offscreen` hosts the optional writing model in one document shared by the
panel, the editor and the menu ([ADR-0031](decisions/0031-offscreen-writing-model-and-context-menu.md)).

## Design system reference

`theme.css` (root) is the live, shared theme: colour, shape and type tokens and
Roboto and Literata `@font-face` rules, loaded first by both `sidepanel.html` and
`editor.html`. Its colour blocks are generated by `scripts/design-tokens.mjs`
(`npm run tokens`, dev-only, ADR-0016); `test/design-tokens.test.mjs` fails if
they are stale. `design-system/` (mockups styled by the generated `mockups.css`, a reference
copy of the generated `tokens.css`, `DESIGN_SYSTEM.md`) is documentation, not runtime code, and is
excluded from release packaging (see `RELEASE_CHECKLIST.md`).

## Known fragility

See [`docs/plan/roadmap.md`](plan/roadmap.md) for the full, prioritized list
(hand-rolled
frontmatter and manual version synchronization). That
list is the working backlog —
don't re-derive it from scratch, extend it.


## Full tab text workspace

`editor.html` loads `theme.css`, `editor/editor.css`, `note-library.js`, and the committed
`editor/dist/workspace.js`. `npm run build` bundles `editor/workspace.mjs` and
its CodeMirror dependencies with esbuild and emits third party license notices.
The side-panel modules are not bundled. Generated styles use the manifest's
`jotit-codemirror` style nonce; `script-src` stays self-only.

| Module | Responsibility |
|---|---|
| `editor/workspace.mjs` | CodeMirror state per document, workspace UI including the Library palette, shared linked-note opening, file/recovery orchestration, lifetime Web Lock, and editor-local keymaps |
| `editor/source-editor.mjs`, `editor/markdown-format.mjs` | Shared CodeMirror configuration and Markdown commands |
| `editor/note-editor.mjs` | Panel editor lifecycle, image thumbnails, Markdown link clicks and note insertion |
| `lib/formatting-toolbar.mjs`, `lib/editor-surface.css` | Shared formatting controls and editor surface styles |
| `lib/editor-menus.mjs` | Shared keyboard and pointer interaction for disclosure menus |
| `lib/shortcuts.mjs`, `lib/shortcut-dialog.mjs` | Command registry, key matching and labels; Keyboard shortcuts dialog and key test |
| `lib/note-link.mjs` | Shared note identity, locked writes, body conflict checks, matching-draft updates and change notifications |
| `editor/interface.mjs` | Local SVG icons, disclosure-menu interaction, action-state mirrors, temporary explorer visibility, active-tab scrolling and preview divider interaction/bounds |
| `editor/writing-layout.mjs` | Workspace prose-page width normalization, ruler gestures, width dialog, ordered local preference writes and stale-read protection (ADR-0039) |
| `editor/documents.mjs` | Document model, new-file type/name validation, UTF-8 and line-ending fidelity, file-size checks, byte comparisons, permission and write adapters |
| `editor/storage.mjs` | IndexedDB session/inbox, productivity-library and atomic project transactions; ordered snapshot writer |
| `editor/writing-tools.mjs`, `editor/writing-proposals.mjs` | Local-writing dialog, source capture, read-only proposal comparison, guarded acceptance, prompts and passage grouping |
| `editor/writing-client.mjs`, `editor/writing-worker.mjs`, `editor/writing-model-config.mjs` | Cancelable RPC to the offscreen host over a runtime port, pinned SmolLM3 configuration, gated model-data downloads and local WebGPU inference |
| `offscreen.html`, `offscreen.js` | Offscreen host: one writing worker shared by all pages, request relay by port and id (ADR-0031) |
| `lib/writing-commands.js`, `lib/word-diff.mjs`, `panel/writing-review.mjs` | Writing command list, menu items and featured/experimental status; word diff; the side panel's compact writing review |
| `editor/writing-preservation.mjs` | Existing Markdown parser → link/code inventories; structural proposal checks used before review acceptance and again when applying |
| `editor/markdown-preview.mjs` | Existing Markdown parser → bounded safe DOM model; validated links/images |
| `editor/snippets.mjs` | Local snippet/template validation and library UI; existing CodeMirror placeholders |
| `editor/macros.mjs` | Bounded caret-relative edit recording, preflight playback and local library UI |
| `editor/projects.mjs` | Named-project manager, folder groups and workspace-switch coordination |
| `lib/editor-projects.mjs` | Shared project catalog/session validation and storage key helpers; shipped for native storage imports |
| `editor/launch.mjs` | Durable incoming text, serialized workspace tab activation/creation and optional import-acknowledgement wait, imported by the panel |
| `editor/notes-navigation.mjs` | Start sidebar opening in the user gesture, wait for prepared-note acknowledgement and close only the originating editor tab |

Database `jotit-editor` version 2 retains `state` and `inbox` and adds `batches` and
`batchProgress` (keyPath `id`). Session shape: `{version: 1, documents, activeId, primaryId, secondaryId, previewOpen, previewSplit, projectId}`.
Missing `previewOpen`/`projectId` in older sessions default to false/null.
`previewSplit` is the preferred source-group fraction, normalized to 0.2–0.8
with default 0.5 for absent/invalid values (ADR-0023).
A document includes `id`, `name`, normalized-LF `text`, `savedText` (null for
scratch documents), `eol`, `bom`, `language`, `wrap`, `indent`, `selection`,
`scrollTop`, `scrollLeft`, `bookmarks` (line-start offsets), optional file `handle`, byte `baseline`, and optional
`sourceId` for inbox deduplication. Linked notes also carry `noteId` and
`noteBaseline` (the last synchronized Markdown body). Handles are stored by structured clone.
CodeMirror undo state is held in memory per tab and rebuilt on session restore.

`jotit-editor-workspace` is held with Web Locks for the page lifetime to prevent
competing session writers. `jotit-editor-launch` serializes launcher calls.
The panel puts `{id,name,text,noteId?}` into the inbox, activates/creates the workspace,
and sends `EDITOR_INBOX_READY` as a wake-up hint. The workspace accepts that
hint only from extension-page senders and also drains on startup/focus. Inbox
entries are deleted only after a successful recovery transaction. The payload
ID is kept as `sourceId` to deduplicate a failed acknowledgement.

The sidebar's Editor action flushes the current note, sends its library ID,
and waits for acknowledgement before closing the original presentation. Modern
Chrome uses `sidePanel.close` for a docked panel; older Chrome and standalone
windows use `window.close`. Linked imports reuse an existing document by
`noteId`. Both surfaces serialize body writes with `jotit-note-<id>` Web Locks,
check their baseline to reject divergent edits, and preserve existing metadata.
`noteLibraryChange` wakes the other surface to adopt remote text when it has no
conflicting local edit. Workspace recovery saves before note synchronization;
note-sync failures leave the recovery copy and live text intact. See
[ADR-0018](decisions/0018-edit-the-same-note-in-the-workspace.md).

Library uses the existing navigation palette and reads `NoteLibrary.listEntries`.
Choosing a result and draining a linked inbox payload share `openLinkedNote`,
so both reuse a workspace document by note ID and preserve its synchronization.
This adds no storage key or cross-context message. The sidebar commands and
footer removal are documented in
[ADR-0019](decisions/0019-direct-note-commands-and-editor-library.md).

Notes starts `sidePanel.open` synchronously from the click using the editor
tab's cached window ID, then persists the workspace and synchronizes its
active linked note. `ACTIVATE_NOTES` is retried while the panel initializes.
The panel flushes its prior note before switching, restores the requested
library entry and acknowledges its saved draft. The editor saves recovery
again before `tabs.remove` closes only that editor tab. Any failure keeps
the editor open. A panel is identified by its non-tab context and window;
ordinary extension tabs and detached windows cannot acknowledge the switch.
See [ADR-0020](decisions/0020-return-to-notes-sidebar.md).

Text files never pass through NoteUtils or get note frontmatter. Selection to
note writes a fresh NoteLibrary entry, without replacing the panel's active
note. Recovery data remains separate from backing files and from note storage;
linked note bodies are also written back to the library and matching draft.
See [editor-workspace.md](specs/editor-workspace.md) for user-facing behavior.


### Folder workflows and pane ownership

[ADR-0012](decisions/0012-folder-search-and-replacement-recovery.md) extends the
workspace. `editor/folder-workspace.mjs` owns folder UI, lazy tree rendering,
worker lifecycle/watchdog, preview and recovery dialogs. It receives open-file,
unsaved-buffer checks, committed-file refresh and mutation-lock callbacks from
`workspace.mjs`. `folder-files.mjs` owns pure query/replace helpers, directory
iteration, bounded scanning and byte previews. The separately bundled
`editor/dist/folder-worker.js` imports `folder-worker.mjs` and executes scans in
a dedicated worker, posting results/progress/done/errors. Cancellation terminates
that worker; no regex executes on the UI thread after compilation.

`state["folder"]` contains `{handle, excluded, id?}` or null. Version 2 upgrades keep
all existing session/inbox data. `batches` contains `{id,createdAt,root,status,
entries}`; immutable original/replacement bytes are stored once.
`batchProgress` holds `{id,status,statuses}` for small per-file progress updates
without rewriting the byte snapshots. The storage adapter merges both on reads.
Each entry has `{path,handle,before,after,count,status}` with byte
arrays and status pending/writing/applied/restored. Batch status is prepared,
applied,incomplete or restored. `replacements.mjs` owns byte preflight, durable
original/intent/completion writes, sequential application, and conflict-aware
restoration. Backups are persisted before the first file write; disk writes
never occur inside an IndexedDB transaction. Native concurrent writes cannot
be excluded by these APIs. See the folder spec for limits and behavior.

`workspace.mjs` maps each live pane view to a document ID. `primaryId` and optional
`secondaryId` must differ; `activeId` and `view` identify the focused pane. Capture
records both panes; in-memory CodeMirror states retain inactive documents' undo
histories. During batch mutation all live views are read-only and switching
is blocked. Committed file bytes update the corresponding open document and
baseline. MergeView renders read-only comparison snapshots. `text-tools.mjs`
provides pure transformations, applied as one isolated undo transaction.


### Daily navigation and external observations

[ADR-0013](decisions/0013-daily-navigation-and-external-file-checks.md) adds
editor-local navigation metadata without another database migration.
`editor/palette.mjs` owns the shared accessible dialog, keyboard selection and
asynchronous-result generation guards. `navigation.mjs` owns fuzzy ranking and
identity-based recent-folder ordering. `folder-workspace.mjs` manages a separate
filename-index worker/cache and cancels it when navigation closes or the source
folder/exclusions/Refresh changes. The worker's `action: "index"` traverses
filenames/handles only and returns `{entries,limited}`.

`state["recentFolders"]` is an array of up to ten
`{id,handle,name,excluded,lastOpened}` entries. Folder selection updates it;
forgetting it leaves `state["folder"]` and document recovery untouched.
`bookmarks.mjs` supplies a CodeMirror state field, mapped line-start offsets,
gutter and wraparound navigation. Capture stores offsets on each document;
exports/saves still serialize only text bytes. These additions are backwards
compatible with existing version-1 sessions in database version 2.

`disk-changes.mjs` checks granted read permissions and compares bounded file
bytes, returning unchanged/changed/permission/missing/unsupported/error results.
Its in-memory monitor ignores observations invalidated by save/handle/baseline
changes. It monitors live panes only and skips hidden/busy states; results are
not added to recovery snapshots. `workspace.mjs` owns the banner and explicit
compare/reload actions. Before dirty reload, the session writer commits an
independent scratch copy. The backing buffer is replaced only after that write
succeeds; regular disk saves still compare the original saved byte baseline.

### Editor presentation

[ADR-0014](decisions/0014-compact-editor-interface.md) groups actions into native
disclosure menus. `interface.mjs` forwards menu mirrors synchronously to existing
button handlers and observes disabled/pressed attributes to keep them aligned.
Header, menu, toolbar and status controls share the batch mutation lock. Explorer
collapse uses an in-memory CSS class; selecting a folder resets it. A resize
observer keeps the active tab within its scroll strip. The two editing surfaces use the same grouped Markdown formatting controls and
shared navigation/file-button styles in `lib/editor-surface.css`. The editor stylesheet
uses the shared `theme.css` (Roboto, generated tokens) with local assets.
[ADR-0022](decisions/0022-writing-first-layout.md) separates top navigation,
note/document context, source-local editing tools and bottom file actions. The
workspace File menu placement is amended by [ADR-0023](decisions/0023-preview-width-and-new-file-controls.md). The
sidebar suppresses its internal brand only when docked; title locking still uses
`titleLockEnabled`, and the custom date picker still writes `meetingDate`.
See [editor-interface.md](specs/editor-interface.md) for interaction behavior.


### Editor productivity

[ADR-0021](decisions/0021-offline-editor-productivity.md) extends the editor without
new dependencies. Behavior/limits belong in
[editor-productivity.md](specs/editor-productivity.md). `workspace.mjs` connects
these modules to the focused CodeMirror view. Preview uses the existing
Markdown parser and fixed DOM creation, never source HTML. Its visibility is
stored in the recovery session. Snippet insertions use CodeMirror's existing
placeholder support; macros compose validated changes before a single dispatch.

Additional records in the existing version-2 database's `state` store:

| Key | Shape / purpose |
|---|---|
| `snippets` | `{version:1,items:[{id,name,kind,language,body}]}`; absent initializes examples, empty does not |
| `macros` | `{version:1,items:[{id,name,steps}]}`; steps hold caret-relative `changes:[{from,to,insert}]`, relative selection `ranges:[{anchor,head}]` and `main` |
| `projects` | `{version:1,activeId:null\|string,items:[{id,name,folders,activeFolderId}]}`; folders are `{id,handle,excluded}` |
| `project-session:<id>` / `project-session:loose` | Version-1 recovery session per named/loose workspace |
| `project-folder:<id>` / `project-folder:loose` | Selected folder snapshot for that workspace |

`state["session"]` and `state["folder"]` remain the active runtime recovery
records, compatible with the launcher and existing folder UI. Every session
write atomically refreshes its per-project snapshot; stale writes for a different
active project are rejected. Switching first awaits recovery, freezes the editor,
then atomically snapshots the previous workspace and installs the validated
selected session, catalog active ID and folder. Only after commit does the page
reload; failed transactions keep the current editor alive. Undo histories reset
with that reload. Loose recovery/folder state is retained on first use.

Folder selection updates active project metadata; roots are checked/deduplicated
by handle identity. A group has one selected root, shared by the tree, Quick Open,
search and replacements. Restoring resets/cancels prior tree/search/index state,
checks permission without requesting it and offers Reconnect when needed.
Project removal deletes only its catalog/session/folder records. Linked library
notes, disk files, shared snippets/macros, recent roots and replacement backups
remain independent. No disk write occurs inside a project transaction.

### Local writing prototype

[ADR-0024](decisions/0024-local-gemma-writing-review.md) adds optional local
writing inference; [ADR-0025](decisions/0025-smollm-writing-preservation.md) changes
the model to SmolLM3 3B. The worker is bundled as `editor/dist/writing-worker.js`.
WebLLM 0.2.89 runs quantized SmolLM3 3B. `writing-model-config.mjs` owns its immutable
model-data revision, local WASM path and SHA256. The executable
`editor/dist/smollm3-3b.wasm` is packaged with the extension; normal builds verify
its checksum offline. [ADR-0040](decisions/0040-source-built-writing-wasm.md)
records its source-built provenance. The explicit maintainer [recipe](../scripts/wasm/README.md)
uses pinned licensed sources and records build inputs/output hashes; it is not part
of startup or the normal build. The generated runtime notice preserves source and
system-library licences. SmolLM uses its native non-thinking template with a
system end delimiter, empty-thinking assistant history prefix and
`enable_thinking=false`. Chat is reset before each request. Only a leading empty
thinking protocol block is removed from reviewed output; substantive commentary
is retained. CSP adds only `wasm-unsafe-eval`; scripts remain self-only.

Since [ADR-0031](decisions/0031-offscreen-writing-model-and-context-menu.md) the
worker runs in the offscreen document, not in the editor page. Pages use
`createWritingClient()`, which asks background for the host and connects a
`jotit-writing` port; the host maps each page's request ids to its own worker
ids and drops replies for pages that disconnected. The side panel reaches the
same client and review helpers through `editor/dist/note-editor.js`, and
`panel/writing-review.mjs` owns its compact review.

No page creates the host or the model on startup. Opening the dialog or a
review performs a cache lookup; loading/downloading occurs only on an explicit
model button, or on a writing command when the model is already downloaded.
Client/worker messages are `{id, command, payload}`; commands are `status`,
`load {download}`, `generate {action, language, text}`, and `remove`. Replies are
`{id, result}` or `{id, error}`; load emits `{id, progress}`. Cancellation (`stop`) terminates
the shared worker and rejects all pending requests, from every page. Timers and request IDs discard late results.

WebLLM uses Cache Storage scopes `webllm/model`, `webllm/config`, `webllm/wasm`.
These are separate from notes/recovery IndexedDB. In the worker, both fetch and
Cache.add/addAll are gated: only GETs for the local WASM and an allowlist of files
under the pinned model revision are allowed. Remote data fetches are enabled only
inside explicit downloading; credentials/referrers are omitted. CDN redirects
serve the weight bytes. Generation operates on loaded memory with network disabled.
Proposals stay in memory until accepted through the normal editor transaction.
No note storage schema or cloud inference path is added.
Behavior and bounds live in [local-writing-tools.md](specs/local-writing-tools.md).
