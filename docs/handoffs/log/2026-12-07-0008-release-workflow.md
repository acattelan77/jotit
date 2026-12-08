# 2026-12-07 — Release workflow in CI

Agent/session: Claude Code (Opus 5.5)

## What I did

- Added `.github/workflows/release.yml`. It runs when a `v*.*.*` tag is pushed,
  or by hand with a tag input. It:
  1. checks out the tag and checks it matches `manifest.json`;
  2. runs `npm ci`, the committed `editor/dist` check and `npm test`;
  3. writes release notes from `CHANGELOG.md`;
  4. builds the ZIP with `npm run package`;
  5. runs all four Chromium checks with `JOTIT_EXTENSION_PATH` pointing at the
     unzipped package, so the shipped ZIP itself is what gets tested;
  6. uploads the ZIP as a workflow artifact;
  7. creates the release "Jot it! X.Y.Z" with the ZIP attached. If the release
     already exists, it only replaces the ZIP (`--clobber`).
- The workflow needs `contents: write` and uses `GITHUB_TOKEN`. It has no
  other secrets.
- Added `scripts/release-notes.mjs`, which prints the changelog section for a
  version and fails if it is missing or empty. The workflow adds a footer
  linking the full changelog and the compare view since the previous tag,
  the same format as the manual 1.10.0 release.
- Tests: `changelogSection` is covered, and a test checks that the current
  version has a changelog entry.
- Updated RELEASE_CHECKLIST.md (publishing step), the README Release section
  and the AGENTS.md map.

## Verified

- `npm test` passes (170 tests).
- The workflow YAML parses.
- Running the notes step locally for v1.10.0 reproduces the published release
  body (apart from a trailing blank line).
- The workflow itself hasn't run on GitHub yet. It will on the next tag push,
  or you can run it by hand for `v1.10.0`. That rebuild only replaces the
  identical ZIP.

## Left for next time

- Chrome Web Store upload is still manual. Automating it would need store API
  credentials as repository secrets.
