# 2026-12-07 — Release packaging script

Agent/session: Claude Code (Opus 5.5)

## What I did

- Added `scripts/package-release.mjs` (`npm run package`). It builds
  `artifacts/jot-it-<version>.zip` using `git archive HEAD`, with the
  `jot-it-<version>/` prefix, from `RUNTIME_PATHS`. That constant is now the
  single list of runtime files.
- The script stops with an error when:
  - `manifest.json` and `package.json` versions disagree;
  - a runtime path is missing;
  - a runtime path has uncommitted changes.
- `-- --list` prints the files without writing anything.
- Added `test/package-release.test.mjs`. It checks that:
  - every file the manifest references is in the package;
  - every local `src`/`href` in the HTML pages is in the package;
  - every CSS `url()` is in the package;
  - every relative JS import, `getURL` and `Worker` path is in the package
    (it follows these transitively and skips the esbuild bundles);
  - each runtime path has committed files;
  - no docs, tests, scripts, design files or Markdown would be packaged.
- `RELEASE_CHECKLIST.md` packaging section now says to use `npm run package`.
- README Release section and the AGENTS.md map now mention the script.

## Why

The 1.9.0 and 1.10.0 zips were built by hand from a list kept in
`RELEASE_CHECKLIST.md`. A new runtime file such as `theme.css` could have been
left out without anyone noticing.

## Verified

- `npm test` passes (169 tests).
- Removing `theme.css` and `fonts/` from the list makes the coverage test
  fail.
- `npm run package` at `b117cf5` produces 29 files. The file list and the
  contents are identical to the `jot-it-1.10.0.zip` attached to the GitHub
  release.

## Docs updated

RELEASE_CHECKLIST.md, README.md, AGENTS.md.

## Left for next time

- Not wired into CI. The script could be run in CI to attach the zip to
  GitHub releases automatically.
