# Release Checklist - Chrome Web Store

## Versioning

- [ ] Bump the version in `manifest.json`.
- [ ] Keep `package.json` and `manifest.json` versions in sync.
- [ ] Add the release's user-facing changes to `CHANGELOG.md`.
- [ ] Update store release notes.

## Behavior

- [ ] Load the unpacked extension in a fresh Chrome profile.
- [ ] Open the side panel from the toolbar action.
- [ ] Open the side panel from the configured extension command.
- [ ] Confirm the active page title prefills the context field.
- [ ] Edit the context title and verify the lock prevents page changes from
  replacing it.
- [ ] Set the date and time with the date picker.
- [ ] Use the editor formatting toolbar: bold, italic, heading, bullet list,
  numbered list, inline code, code block, highlight, and timestamp. Confirm
  there is no Link button (removed to keep the toolbar from overflowing at
  the panel's real width).
- [ ] Open `chrome://extensions/shortcuts` and confirm every Jot it! command
  is listed. Confirm the four suggested defaults are assigned when not in
  conflict, then assign and real-keypress-test at least one formatting, date,
  and library command. Confirm New note and Open library open the panel when
  needed, while contextual commands with no open panel are no-ops. See
  [docs/specs/keyboard-shortcuts.md](docs/specs/keyboard-shortcuts.md).
- [ ] Paste plain multi-line text into the editor and confirm it inserts as
  normal prose (not a code block); confirm pasting into an existing code
  block still appends inline.
- [ ] Confirm a fresh panel opens directly to the note without an autosave banner.
- [ ] Type in the sidebar and confirm autosave is silent, including after reload.
- [ ] Confirm Escape closes the date picker when it's open, and does
  nothing else.
- [ ] Confirm the panel toolbar does not overflow or clip any icon at the
  real side-panel width (~380px), not just at a wide test-window width.
- [ ] Confirm labeled New note/Library and Open editor/Detach icons fit at
  320–520px; Save as/Save file stay below writing. The docked header has no
  duplicate brand; detached windows retain one. No destination/version text.
- [ ] On a fresh install, confirm Chrome's install prompt does not mention
  website data, **Page selections** is off, and selecting page text offers
  nothing. Right-click **Send selection to Jot it!** still inserts text.
- [ ] Turn on **Page selections**, accept Chrome's prompt, and without
  reloading the page confirm selecting text shows **Add selection**. Turn it
  off and confirm the checkbox clears and new selections are not offered.
- [ ] Export a note with a pasted web image with page access off; confirm the
  export succeeds and the image stays a link. Repeat with access on and
  confirm it becomes an attachment.
- [ ] Select text on a webpage while the panel is open and confirm the
  **Add selection** control appears.
- [ ] Click **Add selection** and confirm the selected text inserts with the
  page link.
- [ ] Confirm selected text is not inserted automatically.
- [ ] Before an unpacked update, record the extension id/profile, back up notes,
  replace files at the same path and Reload (never uninstall first). Verify ids,
  draft, exact note bodies/images, pins and history after the update.
- [ ] Restore a note backup into a separate test installation: verify metadata,
  conflict copies, repeated import, current draft protection and optional backed-up
  draft opening. Verify Store migration separately before retiring an old copy.
- [ ] Confirm selected text is not offered when Jot it! is closed for that tab.
- [ ] Paste a local image into the editor and confirm it previews in the note.
- [ ] Export a note with a pasted image and confirm Obsidian renders the
  `attachments/` image reference.
- [ ] Copy a supported web image, paste it into the editor, and confirm export
  creates a safe image attachment.
- [ ] Export a note and confirm date, time, and pages visited are written as
  YAML frontmatter, not as a section at the bottom of the note.
- [ ] Save directly to Downloads.
- [ ] Use Save As and choose a destination.
- [ ] Detach the panel into a standalone window.
- [ ] Reattach the standalone window to the side panel.
- [ ] Clear the note and confirm the saved draft is removed.
- [ ] Write a note and confirm it appears in the library automatically, with
  no explicit save action.
- [ ] Confirm an editor with only an auto-filled title and no body text does
  not create a library entry.
- [ ] Open the library, search for a note, and confirm results match title,
  body, and visited-page text.
- [ ] Click a library row and confirm it loads into the editor and the view
  switches back to the editor (no confirmation dialog).
- [ ] Use a library row's Save button and confirm it exports that note without
  opening it into the editor.
- [ ] Delete a library row and confirm it's removed from the list, and that
  any previously exported file for that note is untouched on disk.
- [ ] Use **Export all** with the folder picker available, and again with it
  unavailable (or cancelled), and confirm both paths produce correctly
  structured per-note folders.
- [ ] Click **New note** while the library view is open and confirm the view
  switches back to a clean, empty editor.
- [ ] Pin a note and confirm it sorts to the top of the list regardless of
  the active sort mode, and that pinning does not change its "last updated"
  time.
- [ ] Switch the sort control between Recently updated, Recently created,
  and Title A–Z and confirm the order changes correctly.
- [ ] Toggle the "This site" filter and confirm only notes with a visited
  page on the current site remain.
- [ ] Use **Select** to multi-select several notes and bulk-delete them;
  confirm exactly the selected notes are removed and the mode exits
  cleanly.
- [ ] Use **Import** to load a `.md` file this app previously exported and
  confirm the resulting library entry's title, date/time, body, and visited
  pages match the original note.

## Text workspace

- [ ] Use File → Open library, search title/body text,
  and open a saved note. Reopening it reuses its linked document; edits reach
  the same library entry. Empty/error states keep other documents intact.

- [ ] Run `npm ci && npm run build && npm test` and verify committed assets match.
- [ ] Run `npm run test:browser` against an extension-capable Chromium executable.
- [ ] Use the Open editor icon with a typed note; the same Markdown body
  appears in the workspace before the sidebar closes. Reopening the same note
  reuses its document. A launch failure keeps the sidebar and text open.
- [ ] Click Notes in the editor: it opens the docked sidebar in the same window,
  restores the current linked note/caret and closes the editor tab. Save/open
  failures keep the editor and text intact. Reopen the editor and confirm its
  other documents remain in recovery.
- [ ] Edit the linked note in both surfaces and verify the same library entry
  and matching draft update, including after reload. An unrelated draft is
  preserved; divergent concurrent edits report a conflict without overwriting.
- [ ] Confirm File → New file defaults to Markdown, offers txt/json/code types,
  updates the name extension and language, and cancels without creating a tab. Confirm the footer omits routine
  file-save/recovery labels; dirty tabs, save feedback and errors still work.
- [ ] Open files through the actual OS picker on macOS and Windows; cancel a picker.
- [ ] Save and Save as; deny/revoke permission and re-grant after restarting Chrome.
- [ ] Verify conflict reporting after a native application edits the same file.
- [ ] Reopen Chrome and verify scratch text, file changes, tabs and cursor restore.
- [ ] Check real keyboard shortcuts, IME/RTL input, screen reader navigation,
  zoom and light/dark mode on supported platforms.
- [ ] Continue a note in the workspace, copy a page selection to it, and copy a
  workspace selection to a new note. Only the continued note remains linked.
- [ ] Confirm ordinary note formatting, capture, export and library still work.
- [ ] Confirm no workspace console errors, CSP violations or network requests.

## Folder workflows

- [ ] Open a real folder on macOS and Windows; deny/regrant access after restart.
- [ ] Expand nested folders, filter filenames, change exclusions and Refresh.
- [ ] Search literal/regex text, navigate results, and cancel a slow regex.
- [ ] Preview replacements, inspect full diffs and select only some files.
- [ ] Confirm dirty buffers/stale previews prevent writes and failed backup
  persistence writes no files.
- [ ] Interrupt a multi-file batch; reopen the editor and restore original bytes.
- [ ] Confirm recovery refuses later external edits and preserves CRLF/BOM.
- [ ] Edit/save both split panes, switch documents and restore the arrangement.
- [ ] Compare buffers read only; apply/undo tools and reject invalid JSON.
- [ ] Include `editor/dist/folder-worker.js` in the packaged runtime ZIP.

## Daily navigation and external files

- [ ] Run all six Chromium suites, including the full-profile browser restart.
- [ ] Check Quick Open/Commands keyboard selection and native picker activation.
- [ ] Cancel filename indexing; switch/refresh folders and confirm stale results stop.
- [ ] Reopen recent folders, deny/regrant access and forget history without file changes.
- [ ] Toggle/navigate bookmarks, edit lines before them and restore after restarting.
- [ ] Modify a backing file outside the editor; compare/reload explicitly.
- [ ] Reload dirty text and verify its local copy is persisted first; quota failure
  must cancel reload with the buffer intact.
- [ ] Dismiss a disk notice and confirm Save still refuses the external conflict.
- [ ] Deny read access, remove/change encoding of files and confirm edits remain.
- [ ] Native Mac/Windows dialogs, hardware shortcuts, IME and accessibility remain
  pending until real-device verification is available; automated checks do not
  require the user to test now.

## Editor interface

- [ ] Check File/Edit/View/Tools by keyboard, Escape focus restoration and menu
  dismissal; mirrors must retain disabled/pressed state and picker activation.
- [ ] When investigating slow-runner timing, run
  `JOTIT_TEST_CPU_RATE=4 node scripts/check-interface-browser.mjs`; folder/file
  clicks must wait for the preceding operation to finish, not only a visible label.
  The same environment setting is supported by `scripts/check-roadmap-browser.mjs`;
  snippet/template typing must wait for editor focus after insertion.
- [ ] Inspect light/dark and 375–2048px layouts, active-tab visibility and explorer
  collapse without changing open documents. See `docs/specs/editor-interface.md`.

## Privacy And Permissions

- [ ] Confirm `PRIVACY.md` matches actual behavior, including the note
  library (IndexedDB, on-device only, retained until deleted or uninstalled).
- [ ] Confirm the extension still makes no background network requests, aside
  from explicit model-data downloads and user-initiated downloads of pasted web
  image attachments. Model inference and cached loading must stay offline.
- [ ] Confirm no analytics or tracking code is present.
- [ ] Confirm image paste still rejects SVG and arbitrary pasted HTML.
- [ ] Verify every permission is still needed:
  - `sidePanel`
  - `storage`
  - `downloads`
  - `tabs`
  - `scripting`
  - `http://*/*`
  - `https://*/*`
- [ ] Prepare Chrome Web Store permission explanations for active-page context,
  local draft storage, Markdown export, and selected-text insertion.

## Design And Assets

- [ ] Verify the current logo and extension icons render clearly in the toolbar,
  extension details page, and Chrome Web Store preview.
- [ ] Confirm the side panel matches the current design system in light mode.
- [ ] Confirm the side panel matches the current design system in dark mode.
- [ ] Capture current product screenshots from the real extension UI for the
  store listing.

## Packaging

- [ ] Commit everything first (including a fresh `editor/dist/`), then run
  `npm run package`. It writes `artifacts/jot-it-<version>.zip` from the
  committed runtime files at `HEAD` and refuses to run if any of them has
  uncommitted changes or the versions disagree.
- [ ] The runtime file list lives in `RUNTIME_PATHS` in
  `scripts/package-release.mjs`. When you add a runtime file, add it there;
  `test/package-release.test.mjs` fails if the manifest, an HTML page or a
  module references a file the package would miss, or if development files
  (docs, tests, scripts, design notes) would be included.
- [ ] Check the contents with `npm run package -- --list` before upload.
- [ ] Publish the GitHub release by pushing the version tag from the merged
  `main` commit: `git tag vX.Y.Z && git push origin vX.Y.Z`. The Release
  workflow (`.github/workflows/release.yml`):
  1. checks that the tag matches `manifest.json`;
  2. runs the unit tests and the committed-bundle check;
  3. builds the ZIP with `npm run package`;
  4. runs the Chromium checks against the unzipped package;
  5. creates "Jot it! X.Y.Z" with the ZIP attached and the `CHANGELOG.md`
     section as notes.

  It fails if the changelog has no section for the version. If the release
  already exists, it only replaces the ZIP. To rebuild a tag, use Actions →
  Release → Run workflow. Rebuilds use the selected workflow revision's release
  scripts and writing-test fixture/regression, while application runtime files
  and browser scenarios remain at the tag. Test fixtures never enter the ZIP.
  For the 2.0.0 recovery only, a push of the corrected workflow revision to
  `codex/publish-v2.0.0` also rebuilds the existing `v2.0.0` tag through all the
  same checks. This supports publication through existing Git write access
  when the API credential cannot dispatch workflows; it never moves the tag.
- [ ] Download the ZIP from the release (or the workflow artifact) for the
  Chrome Web Store upload.

## Final Review

- [ ] Confirm there are no errors in the extension service worker console.
- [ ] Confirm there are no errors in the side-panel console.
- [ ] Install the packaged ZIP locally and repeat a smoke test.


## Editor productivity

- [ ] Drag the preview divider in both directions; check arrow/Shift/Home/End
  resizing, Enter/double-click reset, reload/project restoration and narrow stacking.
- [ ] Preview Markdown in light/dark and narrow/split layouts; verify raw HTML
  is inert and no remote images/resources load automatically.
- [ ] Save/edit/delete a snippet, navigate placeholders with Tab/Shift+Tab and
  create a template without changing its original document.
- [ ] Apply case, line, encoding and table tools; check one-step undo and
  malformed input preserving every selection.
- [ ] Record, rename, restart and play a macro; undo once; check invalid
  destination offsets reject the whole playback.
- [ ] Capture/new/rename/delete projects; switch named/loose workspaces with
  unsaved text, split panes, preview and folders; verify restart restoration.
- [ ] Revoke folder permission and reopen a project: no automatic permission
  prompt; Reconnect requests access and denial preserves document text.
- [ ] Check the real Mac/Windows pickers and prompts; automated OPFS fixtures
  do not replace these native release checks.


## Writing first presentation

- [ ] Verify compact date trigger, native Lock title state and existing shortcuts.
  Use current time is inside the picker; Done/Escape restore trigger focus.
- [ ] Check formatting groups and icon-only Timestamp at 320px and with touch input.
- [ ] Check top navigation, tabs/local tools and bottom Save as/Save file in
  Markdown, code, preview, split and comparison views; file-menu mirrors keep
  user activation and disabled state.
- [ ] Check docked/detached/light/dark and short/tall layouts. Library hides
  current-note file actions; autosave remains silent and notes remain in sync.

## Local writing prototype

- [ ] Verify ordinary editing starts with no model requests. Open Tools → Local
  writing tools; inspect model identity, size, source, license and explicit download.
- [ ] Run `npm run test:writing-model` on supported hardware; review all English/Italian
  outputs and timings. Inference and cached loads must work without network.
- [ ] Check read-only diff, Reject/Escape, Accept/undo, selected-text boundaries,
  stale-source refusal, Stop, interrupted download retry, unload and cache removal.
- [ ] Verify SmolLM3 identity, the ~1.75 GB optional download and experimental
  Shorten label/help. Reject proposals that lose Markdown link/image destinations
  or alter/remove code blocks and inline code; valid proposals retain accept/undo.
- [ ] Confirm unsupported GPU/cache/download failures keep notes intact; no cloud fallback.
- [ ] Confirm all bundled executable WASM stays local, runtime hash matches and
  third-party/runtime notices are included in the release package.
