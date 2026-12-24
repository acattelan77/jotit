# 0043. Check JavaScript and release assets before every push

Status: Proposed. Owner acceptance is recorded on [#36](https://github.com/acattelan77/jotit/issues/36)
Date: 2026-12-24

## Context

The owner requested reproducible checks and code ownership while preserving the
public personal repository and packaged Chrome extension. ADR-0037 checks syntax
and whitespace. Full JavaScript checking exposes existing Chrome and DOM typing
gaps that should be resolved separately from repository changes.

## Decision

Keep npm and the runtime described in ADR-0017. Add TypeScript only as a pinned
development dependency. Check JavaScript without emitting files, starting with
the 15 modules in tsconfig.json. Expand coverage in reviewed changes. Keep
syntax checks across the full maintained source tree. Use the same fast command
locally and in the existing Unit tests job. Run disposable Chromium flows
separately. Compare generated assets with the index and flag untracked files.

Pin workflow actions, Node and npm. Keep the release build and browser checks
read-only and transfer the tested archive and notes to a separate publishing job.
Use CODEOWNERS and server rules for all clients. Local Claude hooks provide
additional feedback and can be overridden by local configuration. Type checking
runs from the shared command and CI. A Claude session can finish and report
failed or unavailable checks.

## Consequences

The application and license payload stay unchanged. Browser UI controllers
outside the checked set still rely on syntax, unit and Chromium checks. Changes
to bundled editor output require owner review because the bundle can contain
storage and file-writing logic. A local Git hook cannot certify server policy.
