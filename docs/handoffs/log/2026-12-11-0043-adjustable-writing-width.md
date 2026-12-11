# 2026-12-11 — Adjustable editor writing width

Agent/session: Codex

## What I did

Implemented the owner's Google Docs-like reading-width request on
`codex/editor-writing-width`, based on post-release main. Markdown/plain-text
workspace panes now default to a centered 816px page with a draggable ruler,
keyboard-accessible handles, presets and a custom slider. View → Writing width
and the command palette expose the same controls. The preference persists,
fits smaller panes/preview, and preserves text, selection, undo and document
wrap settings. Code documents retain their existing layout.

Copied the five changed runtime files into the existing unpacked installation
at `artifacts/jot-it-2.0.0`, after verifying each matched the published tag.
Previous files are in ignored `artifacts/writing-width-previous-files`; hashes
of the preview are in `artifacts/writing-width/installed-preview-sha256.json`.
No Chrome storage or user notes were accessed or changed by this copy. The
user must use Notes, then reopen the editor to load the preview safely.

## Why

The full-window note layout made long lines difficult to read. See
[ADR-0039](../../decisions/0039-adjustable-writing-width.md) for the presentation
and preference-storage decision. Published 2.0.0, its tag and its ZIP are unchanged.

## Verified

- `npm ci`, build and lint passed.
- All 231 unit tests in 40 suites passed.
- All ten browser drivers passed, including the new writing-layout driver:
  default geometry/gutter alignment, real drag and keyboard/range controls,
  presets, unchanged source/caret/undo, narrow viewport fitting, mixed code/prose
  splits, preview, profile restart, stale asynchronous reads, failed preference
  writes and external preference removal. No runtime/CSP errors or network calls.
- Inspected synthetic-content desktop, dark and narrow screenshots. A capture
  immediately after repeated viewport/theme changes showed stale compositor
  pixels; fresh dark-mode captures after animation frames were clean, with one
  header and correct body/footer geometry at 1600px and 375px.
- `git diff --check` passed. Native user-profile editor reopening is pending;
  browser tests used isolated profiles, not the owner's note content.

## Docs updated

ADR/index, architecture, editor interface/workspace specs, roadmap, README and
Unreleased changelog. Generated editor bundles rebuilt and included.

## Left for next time

Review/merge the draft feature PR before a future release. Do not republish
2.0.0 or submit to the Chrome Web Store for this feature. Prior local untracked
handoffs 0036, 0037, 0040 and 0042 were left untouched and excluded from this PR.
