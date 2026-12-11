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
the pinned local WASM and license notices. These files are part of the extension,
not disposable build residue. The build verifies the model runtime offline.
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

The optional writing WASM has a separate [source-build recipe](../scripts/wasm/README.md)
and [verification record](evaluations/source-built-writing-wasm.md). It requires a
native compiler stack and is never rebuilt or fetched by ordinary editor builds.

## Verification

Run checks appropriate to the change. `npm test` targets the project’s `test/`
files explicitly so downloaded compiler/toolchain tests under `artifacts/` cannot
be discovered accidentally. The normal browser suite uses isolated
profiles and a writing-worker double; it does not download model weights.
Real-model evaluation is explicit through `npm run test:writing-model`.
Benchmark commands, pins and grading live in
[`scripts/benchmarks/README.md`](../scripts/benchmarks/README.md).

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
  evidence belong in `docs/evaluations/` and `scripts/benchmarks/`.

After the replacement release is verified, remove superseded ZIPs, prototype
copies, failed-run captures and redundant generated summaries. Existing tracked
ADRs, handoffs, changelog history and measured reports remain historical evidence;
do not delete or rewrite Git history merely to tidy a working directory.

Test profiles such as `gemma-evaluation-profile`, `writing-evaluation-profile`
and `writing-model-benchmark/profile` contain large model/GPU/browser caches.
They can be deleted after closing their test browsers and retaining the small
results. The next opt-in evaluation must download model data again. The generated
benchmark `extension/` directory can likewise be rebuilt by its runner. These
directories are not installed user Chrome profiles.

Before removing an unpacked build, verify it is not Chrome's active extension
folder or obtain explicit authorization to remove it. Deleting a loaded folder
breaks that installation. Moving to a different unpacked path gives Chrome a
different extension identity and note library; updating an existing installation
means replacing contents at its existing path. See the [installation guide](../README.md#install-from-github).

Release packaging and published asset verification live in
[`RELEASE_CHECKLIST.md`](../RELEASE_CHECKLIST.md). Historical release assets can
be downloaded again; failed unpublished candidates can be rebuilt from their tags.
