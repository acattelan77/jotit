# 2026-12-11 — 2.0 source formatting and hygiene

Agent/session: Codex

## What I did

Added .editorconfig and dependency-free npm run lint, wired into unit CI.
Expanded dense offscreen/writing-client statements in this separate formatting
PR. Scope and deliberate lint limits are documented in ADR-0037.

## Why

The owner requested formatting separate from logic changes. Kept the existing
style, avoided a new dependency and a repository-wide reformat, and left
historical docs/generated bundles/upstream notices with their producer's style.

## Verified

Lint passed for 118 maintained files. A temporary malformed new source file
correctly failed syntax/final-newline/trailing-whitespace checks and was removed.
All 267 unit tests and all eight browser drivers passed. npm run build yielded
identical committed bundles/notices, and esbuild's normalized/minified output
for both formatted modules was identical to release/2.0. No runtime logic change.

## Docs updated

Development guide, ADR-0037/index and roadmap resolved entry.

## Left for next time

User raised upgrade safety during the review. Same-ID updates should retain
storage, but new unpacked folders/IDs and uninstall/reinstall do not provide
that continuity. Full-note backup/restore is a proposed additional feature,
not implemented by formatting. Safe-update docs and export/import limitations
will be recorded with housecleaning. No identity/key was changed.
