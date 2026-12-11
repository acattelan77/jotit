# Jot it! 2.0 security assessment

Historical 2.0 assessment. Version 2.1.0 removes the AI/offscreen/model runtime
under [ADR-0041](../decisions/0041-remove-experimental-ai-writing.md); related
findings below apply to earlier versions. Retained-feature/asset findings remain
separate follow-ups. This is not a new security assessment of 2.1.0.


Assessed 2026-12-11 against `release/2.0` commit
`4585d05f5863a498384ef780ce18225b282776a2`. File/line evidence below refers to
that commit unless explicitly marked as added here. This is a source review
and automated Chromium assessment, not a penetration-test certification.

## Result and scope

No confirmed critical or high security vulnerability was found. Current
`npm audit --json` returned zero vulnerabilities at every severity. The
following medium/low findings remain distinct from that database result.

Reviewed the manifest, service-worker events and messages, panel draft/library
persistence and keyboard routing, editor recovery/file access/preview, context
menus, offscreen port host and writing-worker download gate. All 267 baseline
unit tests and all eight browser drivers passed. Browser writing tests use a
deterministic worker, not a real downloaded model. A separate bug-fix PR
[#19](https://github.com/acattelan77/jotit/pull/19) covers reproduced detach
rollback and context-menu queue loss; it is not assumed merged here.

## Findings by severity

| ID | Severity | Evidence | Finding and disposition |
|---|---|---|---|
| S1 | Medium, hardening | `content-selection.js:48`, `background.js:222`, `sidepanel.js:107` | `storage.local` retains Chrome's default content-script access. The selection helper needs only a debug flag, but that context can technically read the draft/preferences. A web page cannot directly call this isolated-world API, and no page-to-script bridge was found. Recommend `setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"})` plus a narrowly scoped debug-setting response, with install/startup and capture tests. Deferred because it changes the documented debug/message boundary; no observed note exfiltration. `storage.session` is already restricted by Chrome's default and no code broadens it. |
| S2 | Medium, distribution | `theme.css:168`, `fonts/Roboto-{400,500,700}.ttf` name records | The three Roboto 3.015 fonts identify the Roboto Classic project and OFL URL but shipped without a readable OFL notice. **Fixed here:** add the matching upstream `fonts/Roboto-OFL.txt`; `fonts/` is already packaged. A font-family licence regression checks all CSS font references. These specific fonts are OFL 1.1, not the older Roboto Apache release. |
| S3 | Medium, provenance gap | `editor/writing-model-config.mjs:6`, `editor/dist/WRITING_RUNTIME_NOTICE.txt:3`, `scripts/build-editor.mjs:20` | WASM has a pinned source commit, SHA-256 and a generated Apache-2.0 assertion. WebLLM/MLC source and the original SmolLM3 model are Apache-2.0. However the exact binary-host repository has no root LICENSE at the pinned ref (GitHub API 404); a source project's licence alone does not establish a binary's full build inputs/notices. **Unresolved distribution gate:** obtain the supplier's binary redistribution/build provenance or reproduce it from identified licensed sources before publishing. Do not treat the generated assertion as independent evidence. No binary was removed or replaced in this assessment. |
| S4 | Low, defence in depth | `background.js:818`, `sidepanel.js:1750` | Passive selection routing relies on Chrome supplying `sender.tab` and on the packaged helper's 4,000-character cap; the background does not explicitly require `sender.id === runtime.id`, revalidate field sizes, or bind the panel's candidate receiver to background. No external-message listener, externally-connectable declaration, or page bridge exists, so an arbitrary site cannot invoke this path. Recommend schema/size checks and an explicit panel sender check in a dedicated change; no confirmed privilege escalation. |
| S5 | Low, network exposure | `manifest.json:92`, `panel/export-service.mjs:49` | `connect-src http: https:` accommodates arbitrary user-specified web-image attachments and explicit model downloads. It also permits cleartext image GETs; URL paths/query strings reach the image host and redirects may reach another host. Credentials/referrers are omitted. Retain for current compatibility; an HTTPS-only policy requires a product decision about existing HTTP attachments. No note-body upload, telemetry or cloud inference path was found. |
| S6 | Low, asset provenance | `manifest.json:8`, `icons/icon_{16,32,48,128}.png`, `editor/interface.mjs:3`, `lib/formatting-toolbar.mjs:4` | Runtime icons consist of the existing app logo and inline SVG path constants, without an external icon dependency. Their origin/rights are not recorded in an asset manifest. Confirm that these are project-owned or record the original icon source/licence before Store distribution. Do not infer ownership merely because files are tracked. |

S3 and S6 are evidence gaps, not assertions that the assets are proprietary or
that infringement occurred. Approval alone cannot replace missing rights:
retain authoritative redistribution evidence or replace/rebuild the assets.

## Permissions and manifest

[Chrome's permission reference](https://developer.chrome.com/docs/extensions/reference/permissions-list)
and [storage access model](https://developer.chrome.com/docs/extensions/reference/api/storage)
were consulted on the assessment date.

| Permission | Runtime use and evidence | Can it be removed without changing 2.0 behaviour? |
|---|---|---|
| `sidePanel` | `background.js:264` and `background.js:451`: configure/open docked panel; detach/return paths | No; it is the primary note surface. |
| `storage` | `panel/storage.mjs:3`, `lib/panel-session-state.js:20`: local draft/settings and worker-restart session state | No. IndexedDB itself does not need this permission, but Chrome storage does. |
| `downloads` | `panel/export-service.mjs:246`: user-initiated Markdown/attachment export and fallback when a directory picker is unavailable | No while this export path is supported. |
| `tabs` | `lib/note-utils.js:55`, `sidepanel.js:360`: active title/URL, navigation context and site filter without requiring Page selections | No for current automatic context. Finding/opening the extension's own editor does not itself need `tabs`. ADR-0032 records the narrower `activeTab`/opt-in context alternative and the owner review decision. |
| `scripting` | `background.js:87`, `background.js:323`: register or inject the packaged selection helper after an optional origin grant | No for passive capture. Could move to optional permissions together with its opt-in flow in a separate design change. |
| `contextMenus` | `background.js:19`, `lib/writing-commands.js:50`: Send selection plus writing tools on page selections and extension editing surfaces | No for the new right-click commands. It does not grant passive website access. |
| `offscreen` | `background.js:37`, `offscreen.js:18`: one shared on-device model worker with reason `WORKERS` | No while panel and workspace share this model host (ADR-0031). The port checks both extension id and origin. |

No mandatory host permissions, declarative content scripts,
`web_accessible_resources`, `externally_connectable` or sandbox pages are
present (`manifest.json:1`). Optional `http://*/*` and `https://*/*` access is
requested only by the Page selections control (`sidepanel.js:2108`); registered
helpers use the granted origins (`background.js:108`). No permission is plainly
unused. Reducing `tabs`, moving `scripting` to optional, or limiting host scope
changes behaviour and must retain ADR-0032/0026's explicit trade-offs.

CSP (`manifest.json:91`) permits only local scripts and WASM compilation,
blocks objects/frames/base URL changes, and uses local/data images and local
fonts. `wasm-unsafe-eval` enables the bundled model; it does not permit JavaScript
`eval`. CodeMirror's fixed nonce is for its generated styles, not executable
inline scripts (`editor/source-editor.mjs:31`). No `unsafe-inline`, JavaScript
`unsafe-eval`, remote script URL or remote executable model library was found
in application source. `worker-src` falls back to local `script-src`.

## Injection and message boundaries

- Note text stays Markdown/plain text in CodeMirror; library titles/snippets
  use `textContent` (`sidepanel.js:925`). Preview builds fixed DOM tags using
  `createTextNode`/`createElement`, rejects active link schemes and treats raw
  HTML as text (`editor/markdown-preview.mjs:14`, `:110`). It never fetches
  remote preview images. Existing preview tests cover script/HTML, entity-
  encoded active schemes, SVG and remote image rejection.
- Active `innerHTML` assignments in `sidepanel.js:868`, `:958`, `:974`, `:991`,
  `panel/date-picker.mjs:61` and `lib/formatting-toolbar.mjs:38` clear a list
  or insert fixed source-controlled icons/labels. No note/title/model output
  reaches them. Legacy `htmlToMarkdown` uses a detached `innerHTML` sink at
  `lib/note-utils.js:202`; neither converter has a production caller after
  CodeMirror migration. Remove the unused conversion code in housecleaning;
  do not revive it as a sanitizer.
- Privileged background messages require the extension id plus its origin
  (`background.js:729`); debug read/clear is similarly gated (`:859`). Panel
  command/context-menu handlers require the exact background URL
  (`sidepanel.js:1712`), and `ACTIVATE_NOTES` requires the editor URL, initialized
  docked panel and target window (`:1689`). Offscreen ports require the extension
  id/origin (`offscreen.js:32`). No `window.postMessage` bridge to web pages or
  external message/port listener was found. S4 records the passive exception.
- Links open only after explicit navigation, with allowed schemes; Markdown
  export escapes YAML scalar data (`panel/export-service.mjs:160`). Download
  filenames and filesystem attachment paths are constrained by generated names,
  not raw title paths (`:204`, `:299`). Exported Markdown is user content and
  consumers have their own rendering/security policies.

## Model and network review

`editor/writing-worker.mjs:8` replaces the worker's fetch boundary. Remote GETs
are allowed only during an explicit `load` with `download:true`; paths must
match the pinned SmolLM3 revision and enumerated data filenames
(`editor/writing-model-config.mjs:4`, `:24`). Local-only cache loads cannot fetch
missing shards. `Cache.add`/`addAll` use the same gate. Prompts never enter URLs
or request bodies. Requests omit credentials/referrer, though Hugging Face/CDN
still see ordinary request metadata. Redirects are followed by fetch; immutable
revision paths are not per-shard content hashes.

Executable WASM is a local packaged file with a build SHA-256 check and runtime
integrity setting (`scripts/build-editor.mjs:20`,
`editor/writing-model-config.mjs:21`); normal builds verify offline and do not
fetch code. Explicit runtime refresh is a developer script. Model output is
read-only text until explicit guarded acceptance with undo. Structural Markdown
checks do not prove semantic accuracy or make model instructions trustworthy.
All three tools remain experimental pending the real-text evaluation.

Outside this download, network use found in runtime is the explicit export of
user-referenced remote images (`panel/export-service.mjs:49`). There is no
analytics, application server, remote font/script, sync service, note upload or
cloud inference. This is bounded source/test evidence, not proof about arbitrary
future package versions or a compromised browser/profile.

## Dependency and asset licences

`npm ci` installed 61 packages on macOS arm64. All **86 locked dependency
entries**, including platform-specific optional packages absent on this host,
declare recognised open-source licences: MIT 77, Apache-2.0 7, BSD-3-Clause 1,
0BSD 1. No missing/unknown declaration or proprietary npm package was found.
Reproduce the inventory from `package-lock.json.packages` and compare installed
`node_modules/*/package.json` metadata. Dev tooling is excluded from release
packaging. Metadata is an inventory input, not a complete legal provenance audit.

| Asset | Licence/evidence | Distribution status |
|---|---|---|
| CodeMirror, Lezer, DOM helpers, loglevel | MIT, with package versions and full texts in `editor/dist/THIRD_PARTY_NOTICES.txt:1` | Notices generated by `scripts/build-editor.mjs:27` and included by packaging. |
| WebLLM, prebundled MLC runtime/tokenizer/xgrammar | Apache-2.0; generated notices and installed metadata | Included notices cover the declared packages; S3 separately tracks the standalone compiled model binary. |
| Literata WOFF2 pair | OFL 1.1; `fonts/Literata-OFL.txt:1` | Licence/copyright included under packaged `fonts/`. |
| Roboto TTF trio | OFL 1.1; embedded name records match [Roboto Classic's OFL](https://raw.githubusercontent.com/googlefonts/roboto-classic/main/OFL.txt) | Matching notice added here; do not substitute the older Apache Roboto licence. |
| SmolLM3 weights (optional, not in ZIP) | [Original model card](https://huggingface.co/HuggingFaceTB/SmolLM3-3B) declares Apache-2.0; MLC conversion revision pinned | Not downloaded by this assessment. Exact conversion/binary provenance still needs S3's evidence. |
| App logo and inline SVG geometry | Existing tracked app assets; no third-party package | Rights/source confirmation remains S6. |

The repository itself has no root LICENSE. That does not make the owner's own
code unshippable, but it does not grant third parties an open-source licence.
Choosing a project-wide licence is the owner's decision; no licence was invented.

## Unconfirmed concerns and verification limits

- Abrupt document/process termination during the 300ms draft debounce or an
  outstanding IndexedDB write may leave the last edits unpersisted. Existing
  reload/recovery checks pass; no reproducible lost-note sequence was obtained.
  Do not describe asynchronous `beforeunload` writes as a durability guarantee.
- A synchronous `runtime.connect`/worker-construction failure may escape the
  writing transport's normal error handling (`editor/writing-client.mjs:25`,
  `offscreen.js:41`). Ordinary disconnect/cancel tests pass. No natural Chrome
  reproduction was obtained; keep this separate from confirmed bugs.
- Native side-panel closing, macOS hardware shortcuts, native context-menu
  availability and native file pickers remain the owner build review. Headless
  tests cannot establish OS interception/gesture behaviour.
- Real WebGPU inference, model quality and a full 1.75 GB download/redirect trace
  were not rerun. No model data or user's actual notes were uploaded/downloaded.
- This assessment reviewed tracked files and common credential patterns; it is
  not a complete historical secret scan or binary reverse engineering.

## Addendum: approved upgrade-safety feature

Reviewed backup/restore PR [#23](https://github.com/acattelan77/jotit/pull/23)
at `c2cdc62cc4cd8360be639ec5166ff5803d8d03f0` after the owner approved it.
Evidence in this addendum refers to that commit, not the initial candidate.

- `panel/note-backup.mjs:66` validates the format/version, fields, types, dates,
  counts and encoded size before restoration; unknown fields/versions and
  duplicate source ids fail closed. JSON text is parsed as data, never evaluated.
- `note-library.js:135` merges inside one readwrite transaction, reading each
  original/derived-id collision before writing. It never replaces existing
  entries; quota/write failure aborts the merge. Id mappings use Map rather
  than untrusted object-property assignment. Repeated restores reuse equal
  content/context/pins without resetting existing save timestamps.
- `sidepanel.js:2264` downloads an explicitly requested local JSON Blob through
  the existing downloads permission. The file contains note data in plaintext,
  which PRIVACY.md discloses. No new origin grant, permission, endpoint, model
  download or remote attachment fetch was introduced.
- `sidepanel.js:2306` guards optional draft activation after preserving the
  current note. Library merge and draft persistence are explicitly separate;
  errors are reported and imported notes remain in Library. Backup does not
  claim to include unflushed workspace buffers or backing files.
- Six focused unit tests and the nine-driver browser suite pass on the feature
  branch. New coverage checks same-identity version-update retention using
  established schema fixtures and cross-identity/profile restore, exact
  whitespace/images/metadata, collision preservation, repeated imports,
  transaction rollback, cancellation, invalid files, safe title rendering,
  narrow layout and no network. The native download chooser is substituted;
  Store migration/native picker verification is still release QA.

No additional high/critical finding was confirmed. This mitigates migration
risk without changing current extension identities; an arbitrary new manifest
key must not be added as a supposed automatic recovery for an old identity.
The original S1/S3/S4/S5/S6 recommendations/evidence gates remain open.

## GitHub publication recheck — 2026-12-11

After PR #24 merged at `b70ffd7b2e230ef183a308a490e192291b0ddee3`, the owner
authorized main integration and GitHub publication (no Store submission).
The exact pinned binary repository root was rechecked through GitHub's tree
API: no LICENSE/NOTICE or build-input manifest is present there. Upstream
[issue #166](https://github.com/mlc-ai/binary-mlc-llm-libs/issues/166) requests
licensing/build-input clarification for this binary family, including a
comment about the same pinned repository commit; no supplier response was
present at this recheck. This is additional evidence that S3 remains unresolved,
not evidence of infringement. Main already contains the same WASM bytes.

The full build, lint, 228 unit tests and nine browser drivers pass on the merged
review candidate. They do not establish redistribution rights. At this recheck,
publication awaited a choice of reproducible licensed-source rebuild, removal of optional
writing tools from the distributed build, or authoritative supplier evidence.
No release date or tag had been set. The subsequent owner decision is recorded below.

## GitHub publication risk acceptance — 2026-12-11

The project owner explicitly instructed: "I accept the licensing uncertainty.
Document it and publish 2.0.0 on GitHub with the current WASM."
They also prohibited Chrome Web Store submission. This decision authorizes
GitHub publication despite the unresolved S3 evidence gap and supersedes the
earlier requirement to resolve that gap before this GitHub release.

The shipped `editor/dist/smollm3-3b.wasm` remains unchanged, with SHA-256
`30edb32fe3793a6c8bb19441b0f14c93d6b65d08fd92b532afd34f80e946c2c9`,
from binary repository commit `5b7251f3bdce957be2a7bf73a6f6c560d9874df4`.
No supplier licence clarification, build manifest or additional attribution
evidence was obtained. S3 remains unresolved: owner acceptance is a publication
decision, not proof of licence compliance or a claim that the binary is unlawful.
Existing runtime notices are retained; their Apache-2.0 assertion is not promoted
to independently verified evidence.

The release notes disclose this uncertainty. A licensed-source rebuild or
authoritative supplier evidence remains follow-up work. This acceptance is
limited to GitHub 2.0.0; it does not clear S3/S6 or the other Chrome Web Store
submission gates and does not authorize a Store submission.

## GitHub 2.0.1 follow-up — 2026-12-11

After accepting the current WASM uncertainty for 2.0.0, the owner requested
merging PR #29, rerunning tests, creating a fresh ZIP and publishing on GitHub.
The 2.0.1 writing-width update uses the same binary and notices; its SHA-256
remains the value recorded above. This follow-up publication does not resolve
S3 or establish additional licensing evidence. The release notes retain the
disclosure. Chrome Web Store submission remains outside the authorized scope.

## Source-built WASM follow-up — 2026-12-11

S3 is addressed for the replacement standalone model library in the separate
follow-up change, rather than retroactively clearing the supplier binary shipped
in 2.0.0/2.0.1. The [source-build record](../evaluations/source-built-writing-wasm.md)
links the immutable MLC/TVM/TIRx/FFI/DLPack/Emscripten inputs, source licence hashes,
actual output and linker-map evidence, full redistributed notices and successful
real SmolLM3 inference. Normal builds verify the committed binary and notice
bundle offline; the supplier-binary downloader is removed. See [ADR-0040](../decisions/0040-source-built-writing-wasm.md).

This closes the missing-build-input evidence for this replacement, subject to
review of the recorded inputs/notices. It does not establish new rights for
unrelated logos/SVG assets (S6), rebuild the existing quantized model/tokenizer
data, or certify Store compliance. The real-model harness's request collector
does not observe offscreen-worker downloads, as documented in its evaluation;
do not describe that run as a complete network trace.
