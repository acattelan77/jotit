# Development and local artifacts

## Source and generated runtime

Use Node 26.10.0 and npm 11.19.1 as pinned in `.node-version` and
`package.json`. Use a clean checkout with no personal profiles or secrets.
Allow dependency and Chromium downloads during setup only. Run locally or in an
isolated agent environment with access to GitHub for PR operations.

```sh
npm ci
npm run check
npx playwright-core install chromium
npm run verify
```

Commit editor source changes together with regenerated `editor/dist/` bundles,
and license notices. These files are part of the extension,
not disposable build residue. The editor and folder-worker build runs offline.
Build boundaries and module ownership live in [architecture](architecture.md).

`node_modules/` is an ignored dependency installation restored by `npm ci`.
`.playwright-cli/`, OS metadata and local agent settings are ignored, not source.
Do not delete shared tooling caches or browser profiles outside this repository
as part of ordinary repository cleanup.

## Fast checks and ownership

Before every push run `npm run check` (target under two minutes). It runs
lint, no-emit JavaScript checks scoped by `tsconfig.json`, unit and policy
tests, build and generated-file comparison with the index. Stage reviewed
regenerations before the final check. Run one suite with
`node --test test/repository-integrity.test.js`. See [ADR-0043](decisions/0043-repository-checks.md).
Keep npm's one-day minimum release age. Changes to tool versions, CI or the
policy require owner review. The Chromium job and [verify skill](../.claude/skills/verify/SKILL.md)
cover real extension pages separately. Verify native browser behavior manually.

## Source hygiene

`.editorconfig` defines two-space indentation, LF and final newlines.
`npm run lint` checks maintained source whitespace, JavaScript syntax and JSON
without new dependencies. It includes new unignored files and excludes generated
bundles, upstream notices and historical docs/mockups (ADR-0037). This is a
syntax/hygiene check, not semantic linting. Keep formatting PRs separate from
behaviour changes.

## Verification

Run checks appropriate to the change. `npm test` targets the project’s `test/`
files explicitly so downloaded compiler/toolchain tests under `artifacts/` cannot
be discovered accidentally. The browser suite uses isolated profiles and synthetic
content; native file dialogs and selected browser APIs are substituted. It covers
notes/editor, folders, daily navigation, interface, productivity, shortcuts, backup
and writing layout. There is no model download or GPU test requirement in 2.1.0.

For slow-runner investigation, `JOTIT_TEST_CPU_RATE=4` enables CPU throttling in
the interface and roadmap browser drivers. Wait for operations and focus to
complete instead of adding arbitrary delays or weakening assertions.

## Artifact retention

`artifacts/` contains ignored, local outputs. It is not a second source tree or
a permanent archive of every release. Keep:

- The current version's Mac-built ZIP and unpacked directory, using the version
  from `manifest.json` rather than a separately maintained version number here.
- The verified published ZIP under `github-release-<version>/`, when retained
  for comparison with the local build.
- Small raw evaluation/benchmark JSON and selected review captures needed to
  support recorded findings. Tracked reports, cases, assessments and result
  evidence belong in `docs/evaluations/`. The retired AI toolchain/harness is available
  from historical Git tags, not the current runtime.

After the replacement release is verified, remove superseded ZIPs, prototype
copies, failed-run captures and redundant generated summaries. Existing tracked
ADRs, handoffs, changelog history and measured reports remain historical evidence;
do not delete or rewrite Git history merely to tidy a working directory.

Retired experimental test profiles/toolchain outputs may be removed after their
browsers close and useful receipts are retained. Historical evaluation reports,
private note backups and installed unpacked folders are not disposable test output.

### Private machine records

Keep machine-specific installation/profile handoffs under ignored
`artifacts/local-handoffs/`, with a local index. When present,
`artifacts/local-installation.json` records the last verified loaded path and
identity. The owner consults these records before cleanup and verifies live
Chrome state before removing any unpacked build. Use approved, redacted
information for agent-assisted cleanup. A versioned folder name can contain a
newer runtime. Keep note snapshots, backup receipts and profile details private.
Record shareable release and build evidence on the related GitHub Issue.

Protect directories containing `manifest.json`, installation rollback copies and
note/data backups by default. Keep the current installer and published comparison
copy. Superseded downloaded ZIP copies and temporary source copies can be removed
after their replacements are verified; Git history and release tags retain source.
Retain a local cleanup receipt with removed paths and previous branch heads.

Before removing an unpacked build, verify it is not Chrome's active extension
folder or obtain explicit authorization to remove it. Deleting a loaded folder
breaks that installation. Moving to a different unpacked path gives Chrome a
different extension identity and note library; updating an existing installation
means replacing contents at its existing path. See the [installation guide](../README.md#install-from-github).

Release packaging and published asset verification live in
[`RELEASE_CHECKLIST.md`](../RELEASE_CHECKLIST.md). Historical release assets can
be downloaded again; failed unpublished candidates can be rebuilt from their tags.
