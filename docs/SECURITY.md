# Security and trust boundaries

Checked against 2.1.1 on 2026-12-24. See the [privacy policy](../PRIVACY.md),
[message and storage model](architecture.md) and [permission map](plan/store-submission.md).

## Assets and authority

Protect notes, selected text, source URLs, inline images, drafts, recovery
copies, directory handles, exported files and the ability to publish releases.

| Actor | Access | Enforcement and limits |
|---|---|---|
| Local user | Notes, Library, workspace and selected files | Chrome extension identity, profile storage and user-granted file handles |
| Panel and editor | Read and update local data, export or restore on request | Extension origin, field validation, note locks, file checks and recovery |
| Service worker | Panel lifecycle, commands, context menu and capture routing | Chrome APIs and sender checks on privileged messages |
| Content script | Observe selections on granted pages | Optional origins and isolated execution. Local storage access remains a hardening concern |
| Web page | Supplies untrusted text, titles, links and image references | No direct privileged command channel. Never execute page or note markup |
| Developer or agent | Propose reviewed source changes | Branch rules, required CI and code owners. No production secrets in test jobs |
| Release publisher | Upload a checked installer on an authorized release | Separate owner authorization, versioned tag and GitHub workflow token |

## Threats and limits

Treat page text, incoming messages, pasted URLs, Markdown, imports, backups and
repository contributions as untrusted. Validate before mutation. Render preview
with fixed DOM construction. Keep existing CSP restrictions. A remote image
requested during export can disclose its URL to the destination and redirects.
Check both permission denial and revocation. Local profile access, quota failure,
concurrent edits and stale file handles can cause loss. Local storage and exported
backups are not an encrypted vault. Protect them as private files.

No application secret is needed. Only the owner manages release access and
secrets in GitHub. Keep tokens out of code, logs, artifacts and browser data.
Run verification on disposable profiles with synthetic data. Use [GitHub private vulnerability reporting](https://github.com/acattelan77/jotit/security/advisories/new)
for sensitive findings. Never include private notes or credentials.

## Decisions and review

The local-first commitment is [ADR-0004](decisions/0004-local-first-no-telemetry.md).
Optional host access is [ADR-0026](decisions/0026-optional-page-access.md).
The tabs decision remains provisional in [ADR-0032](decisions/0032-keep-tabs-permission.md).
The [historical assessment](security/v2-assessment.md) predates removal of AI.
No additional owner risk acceptance is recorded here. Record any future
acceptance with owner, date, scope, justification and review conditions.
See Issues [#47](https://github.com/acattelan77/jotit/issues/47),
[#48](https://github.com/acattelan77/jotit/issues/48) and
[#49](https://github.com/acattelan77/jotit/issues/49) for unresolved boundaries.

The canonical protected paths are in `.github/CODEOWNERS`.
Any changes to trust boundaries, credentials, data handling, file writes,
network access, agent rules, CI or publishing require Alessandro even if a new
file is outside that map. Update the map when adding such a path.
