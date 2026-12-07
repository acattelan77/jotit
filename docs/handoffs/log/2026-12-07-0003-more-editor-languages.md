# 2026-12-07 — Add XML, Bash and more editor languages

Agent/session: Claude Code (Opus 5.5)

## What I did

Added XML, Shell (Bash), C/C++, Java, PHP, Go, Rust, TOML, INI/Properties and
Dockerfile to the editor, with filename detection and Markdown fence aliases.
See [ADR-0015](../../decisions/0015-additional-editor-languages.md). Rebuilt
`editor/dist/` (notices now cover 44 packages).

## Why

User request. Official Lezer packages where they exist; legacy stream modes
for shell/TOML/INI/Dockerfile. `language-data` rejected (size, dynamic imports).

## Verified

`npm test` (163 pass; detection and fence tests extended). All four browser
checks pass on macOS; the editor check now also asserts a fenced `bash` block
is coloured. Screenshots checked for Bash and XML.

## Docs updated

ADR-0015 (new) and the decisions index; `docs/specs/editor-workspace.md`.

## Left for next time

Legacy-mode languages have colouring only, not structural folding. Bundle is
~1.16 MB; watch growth if adding more.
