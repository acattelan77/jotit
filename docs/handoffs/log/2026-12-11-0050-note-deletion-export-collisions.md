# 2026-12-11 — Active-note deletion and export collisions

Agent/session: Codex

## What I did

Implemented only the two fixes requested after the product review, with regression
coverage and corresponding documentation. No release/version, permission,
dependency, installed-extension, model or unrelated feature changes.

- Single and bulk deletion share panel cleanup: suspend editing/commands, cancel
  debounced saves, drain pending queues, then delete under the existing per-note
  Web Lock. The shared note-link helper clears only a matching persisted draft
  before deleting the library entry and restores it on a failed library delete
  when the slot is still empty. A draft-removal failure prevents deletion.
- Successful active deletion resets the live note, identity, body baseline,
  page history and pending selection. Library stays open. Other notes and drafts
  are preserved. Incoming note/writing commands cannot switch content mid-delete;
  queued page selections remain unacknowledged until deletion finishes.
- Save file, Save as, library-row Save and Export all share collision-safe note
  writers. Directory exports allocate unused Markdown/attachment filenames under
  one extension-wide export lock and rewrite image references. Downloads uses
  `uniquify` for images, waits for completed image download filenames, then writes
  Markdown with the actual suffixed/encoded relative paths. Existing destination
  layouts and picker/remembered-folder behavior are retained.
- Added unit cases and a browser helper invoked by the existing editor driver.
  Rebuilt committed `editor/dist/workspace.js` because it includes `lib/note-link.mjs`.

## Why

Deleting the active entry previously left a stale draft/baseline and blocked New
note. Direct-folder exports reused filenames, and uniquified Markdown revisions
still referenced attachments overwritten by later exports. The adopted behavior is
clear-active-note deletion and new collision-suffixed export files, not replacement.

## Verified

- `npm ci --offline`, `npm run build`, source hygiene and all 245 unit tests in
  41 suites passed. Generated bundle/notices were produced by the normal build.
- All ten browser drivers passed in isolated Chrome for Testing profiles with
  the new regression helper included. The affected editor and writing-menu drivers
  were rechecked after the final incoming-command guards.
- Regression cases cover cancellation, unrelated deletion, active/bulk deletion,
  a held in-flight autosave, deletion failure rollback, New note and reload;
  shared-lock rejection of a late linked save; concurrent/repeated text and image
  directory exports; interrupted/pending Downloads images; preserved earlier file
  bytes and image references that resolve to each revision's correct bytes.
- Browser directory checks use real browser-private file handles; native pickers
  and Downloads dialogs/metadata are substituted. Synthetic MIME-tagged image
  bytes test reference/write fidelity, not image decoding. No personal notes or
  installed Chrome profile were used. Empty-editor assertions explicitly exclude
  CodeMirror's rendered placeholder and await asynchronous note switching.

Receipts: ignored `artifacts/deletion-export-unit.log`,
`artifacts/deletion-export-full-browser.log`, and focused diagnostic logs/runners.

## Docs updated

Export, Library and draft specs; architecture/module ownership; Unreleased
changelog; README; roadmap; and the prior review/MVP documents' two resolved
findings. Historical review source links are pinned to its original commit so
source line references remain valid. No ADR is needed: existing storage schemas,
module boundaries and message types remain unchanged; these are correctness fixes.

## Left for next time

Native picker/Downloads/physical-key acceptance remains separate from automated
fixtures. Exports are not multi-file transactions: a failed export can leave new
attachments, and the extension's lock does not coordinate unrelated applications
writing the destination. An image download that fails or takes over 30 seconds
prevents that note's Markdown export rather than guessing an attachment path.

The earlier report's other findings, including default-folder management and
experimental AI quality, remain outside this patch. The owner's follow-up asked
for removal advice; no feature removal was authorized or implemented. Existing
untracked review docs/handoffs were preserved. No commit, push or release was made.
