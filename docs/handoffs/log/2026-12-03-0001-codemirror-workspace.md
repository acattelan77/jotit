# 2026-12-03 — CodeMirror workspace first release

Agent/session: Codex

## What I did

Implemented the agreed first release on `feat/codemirror-workspace`: a full-tab
CodeMirror editor, separate document tabs and undo histories, local file
open/save/Save as, recovery, and independent copies between notes and text.
Bumped the package, manifest and visible panel version to 1.6.0.

CodeMirror and language support are bundled locally, with pinned dependencies,
a lockfile and generated license notices. Generated assets are committed so
the extension can still be loaded unpacked without building. Added CI build
reproducibility and headless extension-flow checks.

## Why

The user requested a Notepad++ style editor while retaining the Chrome
extension. The existing note converter is unsuitable for exact file editing;
text documents therefore have their own model and persistence. See
[ADR-0011](../../decisions/0011-codemirror-workspace.md) for the architecture,
dependency/build exception, style nonce, and workspace-local shortcut decision.

## Verified

- 127 Node tests pass, including file byte fidelity, malformed/binary/oversized
  input, write failure/abort, byte conflicts, permission denial, concurrent
  edits during a save, recovery snapshots and failed-write ordering.
- The unpacked extension passes the Playwright flow with Chrome for Testing
  159 on Linux: syntax, undo, multiple tabs/cursors, regex replacement, session
  and file-handle restore, single-workspace lock, BOM/CRLF byte preservation,
  external conflicts, Save as, denied permission, failed writes, note copying,
  closing/discarding, dark/light and narrow layouts, and recovery failure/retry.
- A 50,000-line text document stays virtualized, restores its text, cursor and
  scroll after reload, and supports edits at the end of the document.
- Browser checks assert no console/page/CSP errors and no HTTP requests.
- Runtime-only ZIP assembly is validated by loading the extracted package
  through the same browser suite. The suite accepts `JOTIT_EXTENSION_PATH`.

The browser suite uses real origin-private FileSystemFileHandles in place of
the OS picker, with permission/write/quota failures injected at API boundaries.
It does not exercise native OS picker UI or real cross-restart permission prompts.
The environment's system Chromium could not load extensions via its command-line
flags; Chrome for Testing installed with Playwright works. Set `CHROMIUM_PATH`
when using a compatible existing executable.

## Docs updated

Architecture, glossary, roadmap, workspace spec, ADRs/index, repository entry
instructions, README, privacy policy and release checklist.

## Left for next time

- Release checks on real macOS/Windows: OS file dialogs and permissions,
  hardware shortcuts, international input/IME and assistive technology.
- Folder/file tree/search, split views, diffs, batch edits, macros and broader
  encodings are explicitly deferred from this first release.
- Recovery is browser-local best effort storage, with a 200ms debounce and
  unload flush attempt. It is not a disk backup. Undo history is only retained
  within a live workspace, not across reloads. See the workspace spec.
