# Development and local artifacts

## Source and generated runtime

Use the locked dependencies and existing build:

```sh
npm ci
npm run lint
npm run build
npm test
npm run test:browser
```

Commit editor source changes together with regenerated `editor/dist/` bundles,
and license notices. These files are part of the extension,
not disposable build residue. The editor and folder-worker build runs offline.
Build boundaries and module ownership live in [architecture](architecture.md).

`node_modules/` is an ignored dependency installation restored by `npm ci`.
`.playwright-cli/`, OS metadata and local agent settings are ignored, not source.
Do not delete shared tooling caches or browser profiles outside this repository
as part of ordinary repository cleanup.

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

Before removing an unpacked build, verify it is not Chrome's active extension
folder or obtain explicit authorization to remove it. Deleting a loaded folder
breaks that installation. Moving to a different unpacked path gives Chrome a
different extension identity and note library; updating an existing installation
means replacing contents at its existing path. See the [installation guide](../README.md#install-from-github).

Release packaging and published asset verification live in
[`RELEASE_CHECKLIST.md`](../RELEASE_CHECKLIST.md). Historical release assets can
be downloaded again; failed unpublished candidates can be rebuilt from their tags.
