# 2026-12-07 — Colour fenced code blocks in Markdown

Agent/session: Claude Code (Opus 5.5)

## What I did

Markdown documents now colour fenced code blocks whose tag names a bundled
language or its extension (`js`, `py`, `yml`, ...). `fenceLanguage()` in
`editor/documents.mjs` maps the tag; `editor/workspace.mjs` passes it to
`markdown({ codeLanguages })`, reusing the existing language packages, so no
new dependency. Rebuilt `editor/dist/`.

## Why

User request. Unknown tags (e.g. `rust`) stay plain rather than pulling in
`@codemirror/language-data`, which would be a new dependency needing an ADR.

## Verified

`npm test` (163 pass, new fence-tag test). All four browser checks pass on
macOS; `check-editor-browser.mjs` now asserts a fenced `js` keyword is coloured
and a `rust` block is not. Screenshot checked for js/python/sql fences.

## Docs updated

`docs/specs/editor-workspace.md`; `docs/plan/roadmap.md` backlog #5 (CSP
console warning when overwriting coloured code — pre-existing, found here).

## Left for next time

Backlog #5. More fence languages would need either more language packages or
`@codemirror/language-data` (ADR first).
