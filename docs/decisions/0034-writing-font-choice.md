# 0034. A writing font choice for note text, serif by default

Status: Accepted, provisional until the 2.0 build review (extends 0028)
Date: 2026-12-11

## Context

[0028](0028-marker-and-ink-brand.md) set Literata, a serif, as the reading
font for note content in the panel, Markdown and plain-text documents and the
preview. On 2026-12-11 the owner said he likes it but that it is not right for
every kind of note, and asked for a font choice in the editor and the notes
panel, for example monospace or sans serif when a note holds code.

Code files in the workspace (JSON, JavaScript and the other code languages)
already use the monospace face; only Markdown and plain text use the reading
font. Options considered: a per-document font, a per-file-type font, or one
writing font shared by both surfaces.

## Decision

- **One writing font**, stored locally as `editorFont` (`serif`, `sans` or
  `mono`, default `serif`) and shared by the panel and the workspace like text
  zoom. It applies to note text: the panel note and title, Markdown and
  plain-text documents, and the Markdown preview. Code files stay monospace
  whatever the setting. A new `--font-note` token carries the choice;
  `--font-reading` stays Literata.
- **Where to change it.** In the panel, the footer's Text size button becomes
  "Text size and font", and its menu gains a Font select under the zoom
  controls. In the workspace, a Font select sits in the status bar next to
  the zoom controls. Both are native selects, so keyboard and screen reader
  use come for free.
- **Commands.** Writing font: Serif, Sans serif and Monospace are in the
  command registry (View group, panel and workspace, no keys), so they appear
  in both command palettes.

## Consequences

People who write code-heavy notes can switch without losing the serif look by
default. The choice is global, not per note: a note that mixes prose and code
uses one face, and code blocks inside Markdown follow the writing font, not
monospace. A per-note font would need a stored field on every note and a
migration, which 2.0 does not justify. The Sans and Mono faces are the
existing Roboto and system monospace stacks, so the package size does not
change. No permissions, messages or manifest fields change.
