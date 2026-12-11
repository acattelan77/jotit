# 2026-12-10 — Restore visible selection on the active editor line

Agent/session: Codex

## What I did

Fixed the shared CodeMirror theme: the active line now uses a translucent fill,
and focused/inactive selections have distinct semantic colours. Updated the
canonical token generator and its three generated stylesheets, plus the shared
editor source and rebuilt workspace/note bundles. The gutter retains its existing
active-line marker. No dependency, storage or runtime-module boundary changed.

Added selection checks to the existing core browser suite for the workspace and
sidebar in light/dark mode, both focused and after blur. The helper waits for
CodeMirror's focus-class update, checks selection geometry and composited colour
contrast, and records screenshots/measurements under `artifacts/selection-visibility/`.

## Why

The owner reported invisible selection on the active line. The line's opaque
background covered CodeMirror's lower selection layer. Sharing the same accent
token for line/selection also prevented a useful distinction. A focused-colour
selector with the full selection-layer path now matches CodeMirror's specificity.

## Verified

- The new regression check failed against the original theme: active-line alpha
  was 1 and effective selected/unselected background contrast was exactly 1.
- After the fix, all eight combinations passed (two surfaces × two schemes ×
  focused/inactive). Computed background contrast ranged from 1.46 to 1.76,
  with line alpha 0.08 light / 0.10 dark. This is a regression measure, not a
  claim of general accessibility certification. Inspected selected-text captures.
- Fresh `npm ci`, `npm run tokens`, `npm run build`, all 228 unit tests, the
  complete core editor/browser suite and writing-review suite passed. No page,
  CSP or unexpected network errors. The review flow remains intact.
- Script syntax and `git diff --check` passed. No real-model download was needed.

## Docs updated

Interface and note-editor specs, roadmap and Unreleased changelog. Also corrected
the note-editor spec's stale claim that Timestamp has a visible label.

## Left for next time

This was the original uncommitted fix; PR preparation on 2026-12-11 adapts it
to `release/2.0` and its marker palette (see the later handoff). It remains unreleased. The existing 1.17.3 installer/unpacked
release and installed Chrome extension were not modified. A later release must
include the regenerated theme copies and both editor bundles. Current comparison
captures are retained as small evidence; test profiles are temporary and closed.
