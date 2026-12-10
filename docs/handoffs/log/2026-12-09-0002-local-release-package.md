# 2026-12-09 — Build the local 1.11.3 package

Agent/session: Codex

## What I did

Installed locked dependencies, rebuilt the editor, and packaged release
`e763634` with the existing release script. Created
`artifacts/jot-it-1.11.3.zip` and extracted it into
`artifacts/jot-it-1.11.3/` for loading as an unpacked Chrome extension.

## Why

The user requested the latest installer built on this Mac. The documented
installation format is the extension ZIP and extracted runtime folder.

## Verified

- Rebuilt `editor/dist/` matches the committed release exactly.
- All 170 unit tests passed.
- ZIP integrity passed; it contains the 34 committed runtime files.
- All four Chromium suites passed against the extracted package: editor,
  folder, daily workflows (including browser restart), and interface.
- ZIP SHA-256: `dd2ec0b584369b2d519b93453be32ce0eb484cf14e8458c8bed441d1424a4e57`.

Dependency installation and Chromium required execution outside the sandbox.
Browser checks used a separate temporary profile; no installation into the
user's browser was performed.

## Docs updated

Only this handoff. No runtime, architecture or backlog changes.

## Left for next time

The package and extracted folder are gitignored; this handoff is uncommitted.
For an existing unpacked installation, replace files at the same installed
folder path and reload it to retain its extension-local data, per README.
The pre-existing `jotit-1.8.1/` directory was left untouched.
