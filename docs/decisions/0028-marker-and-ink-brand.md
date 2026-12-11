# 0028. Marker and ink brand on the Material 3 token system

Status: Accepted, provisional until the 2.0 build review (amends 0016; pressed
states and the active line amended by [0033](0033-side-panel-layout-batch-b.md))
Date: 2026-12-11

## Context

Jot it! looked like part of Chrome because it used Chrome's own blue seed,
grey neutrals and Roboto. The owner chose, on 2026-12-10, to stay Chrome-native
in Jot it!'s own colours: a marker-yellow accent with dark ink text, an openly
licensed reading font for note content, and one signature shape on the main
actions (plan: `docs/plan/v2-plan.md`, M2). The owner also asked for the 2.0
work to proceed without stopping for approvals, with choices confirmed on the
final build.

Two accent variants were rendered in light and dark at 280, 360 and 1280px:

- **A, golden accent.** Links, focus, pressed icons and the filled button use a
  dark marker tone (Y40, olive gold). Readable, but the filled button and
  icons turn olive and lose the marker feel.
- **B, ink and marker.** Text, icons and focus stay dark ink in light mode;
  the marker yellow is used only as fills: primary actions, selection, pressed
  states and the active line. In dark mode the accent becomes marker yellow,
  which reads well on dark surfaces.

Reading faces sampled on a real note: Literata, Source Serif 4 and iA Writer
Quattro (all SIL OFL 1.1).

## Decision

- **Variant B.** `scripts/design-tokens.mjs` adds a `marker` seed (`#ffd60a`,
  palette Y, not harmonized). Accent roles map to ink (N10) in light and Y85
  in dark; container and selection roles to marker tones; hover state layers
  become neutral; the filled button is Y85 with Y10 ink in both themes, with a
  new `--primary-hover` role. Yellow is never used as text on a light surface.
  A unit test checks the main text and focus pairs at WCAG AA in both themes.
- **Literata** for note content only: the panel note and title, Markdown and
  plain-text documents in the workspace, and the Markdown preview. Interface
  text stays Roboto; code stays monospace. Latin subset, variable weight,
  normal and italic, about 106 KB in total, licence in `fonts/Literata-OFL.txt`.
- **Signature shape.** `--shape-signature: 18px 18px 18px 6px`, a pill with one
  marker-tip corner, applied through `.writing-action--signature` to New note
  and Save file (panel) and Save file (workspace) only. Icon buttons stay circular.
- **Prose syntax colours.** Markdown and plain-text editors use a token-driven
  highlight style (ink headings without underline, muted markup, link colour)
  instead of the code themes, so prose follows the brand in both themes.
  `@lezer/highlight`, already bundled through CodeMirror, is now a direct,
  pinned dependency for its `tags`.
- The app icon is unchanged.

## Consequences

The extension is recognisable at a glance (yellow actions, serif notes) while
keeping Chrome's grey surfaces and Roboto chrome. Dark-mode containers use
neutral greys where low marker tones turn olive. The reading font adds about
106 KB to the package. Choices are provisional and listed in
`docs/plan/v2-review-choices.md`; changing the variant is a role-table edit and
`npm run tokens`.
