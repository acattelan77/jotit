# 2026-12-07 — Roboto in the writing area

Agent/session: Codex

## What I did

Applied the existing bundled Roboto stack to the note body and workspace
documents in Plain text or Markdown mode. Code and data modes use the
system monospace stack. Workspace font selection follows each pane's
language setting, including in document comparisons.

## Verified

Rebuilt the committed editor bundles and ran all 170 unit tests and four
Chromium checks. The browser suite checks computed fonts for the sidebar,
Plain text, Markdown and JavaScript.

## Docs updated

Updated the design system typography section, the note and workspace
specs, and the roadmap.

## Left for next time

The published 1.11.1 ZIP predates this typography change.
