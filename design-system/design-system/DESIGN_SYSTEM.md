# Jot it! — Design System v4 ("Marker and ink" on Material 3)

## v4 brand layer (2.0, provisional until the build review)

v4 keeps every v3.2 structure below and changes the brand layer
([ADR-0028](../../docs/decisions/0028-marker-and-ink-brand.md)):

- **Marker and ink.** One brand colour, marker yellow (seed `#ffd60a`, palette
  Y). It appears as fills only: the filled button (`--primary-bg`, dark ink
  `--primary-ink`), the New note tint, selection and the current library row
  (`--accent-soft`, `--accent-faint`). Pressed toggles and the active line are
  neutral (ADR-0033). Text, icons and focus rings are dark ink in light mode
  (`--accent` = N10) and marker yellow in dark mode. Never set yellow text on a
  light surface. Hover state layers are neutral grey.
- **Reading font.** `--font-reading` (Literata, OFL) for note content: the panel
  title and note, Markdown and plain-text documents, and the preview.
  Components use `--font-note`, which is `--font-reading` by default and the
  sans or mono stack when the user picks another writing font (ADR-0034).
  Interface text stays Roboto, code stays `--font-mono`.
- **Signature shape.** `--shape-signature` (pill with one 6px marker-tip
  corner) on `.writing-action--signature`: New note and Save file only. Icon
  buttons stay circular; no other control uses the signature.
- **Prose syntax.** Markdown editors colour markup from tokens (ink headings,
  `--muted-soft` markers, `--link` links) rather than a code theme.
- Contrast: `test/design-tokens.test.mjs` checks text pairs at 4.5:1 and focus
  at 3:1 in both themes.

Where v3.2 text below names blue, Chrome's primary or `--accent` as a link or
icon colour, read it through this layer.

# Design System v3.2 ("Chrome native" / Material 3), base layer

Reference for anyone (human or AI agent) changing `sidepanel.html` / `sidepanel.css`.
Goal: stop looking like a separate app bolted onto Chrome's side panel, and start
looking like it belongs there — built on Material 3, the same design language as
Chrome's own UI (bookmarks, reading list, history side panels).

v2 ("warm, Apple-ish") is preserved for reference in
`Jot it - New Design System v2 (warm).dc.html`. v3 supersedes it as the target.

## How this is applied (v3.2)

The design system is live code, not a hand-copied reference:

1. **`theme.css`** (repository root) holds every colour, shape and type token
   and the Roboto `@font-face` rules. Both `sidepanel.html` and `editor.html`
   load it before their own stylesheet. `tokens.css` in this folder is a
   reference copy of the same generated colour blocks.
2. **Colours are generated** by `scripts/design-tokens.mjs` (`npm run tokens`)
   from Material 3 tonal palettes (see
   [ADR-0016](../../docs/decisions/0016-shared-generated-material-theme.md)).
   To change a colour, edit a seed or the role table in that script and run
   `npm run tokens` — never edit hex values between the `@generated-tokens`
   markers. `npm test` fails if the generated blocks are stale.
3. **Writing first components** — grouped formatting, navigation and file
   buttons live in `lib/editor-surface.css`; both editors use them. Surface
   layout belongs in `sidepanel.css` / `editor/editor.css`. See
   [ADR-0022](../../docs/decisions/0022-writing-first-layout.md) and the
   [interface spec](../../docs/specs/editor-interface.md).
4. **Static references** — `Jot it - New Design System.dc.html` and
   `Current - Jot it Sidepanel.dc.html` preserve the earlier v3.1 foundations
   and screens, styled with generated `design-system/mockups.css` tokens.
   These historical screens are not a second specification of the current UI.
   Use actual browser-check light/dark captures to review Writing first.

Do not invent new colours outside the generated palette. If a new UI element
needs a colour, add a role to the table in `scripts/design-tokens.mjs`.

## Principles

- **Borrow Chrome's own materials.** Surface colors, border grays, and the
  primary blue are Material 3 baseline values — the same family Chrome's native
  side panels use — so the extension's chrome sits flush with the browser's.
- **One accent color, used tonally.** Blue (`--accent`) is the only saturated
  color. Hover/active states use *tonal* variants of it (`--accent-soft` at
  different strengths), not a separate gray hover state — this is the Material
  "state layer" pattern.
- **Flat, not glossy.** No gradients, no glassy highlights. Elevation comes from
  shadow (`--shadow`), not surface treatments. This is a deliberate departure
  from the v2 warm/Apple direction.
- **Icon buttons are circular.** Toolbar and header icon buttons are perfect
  circles at rest and on hover — the exact shape Chrome uses for its own
  toolbar icons. Everything else uses the rounded-rectangle shape scale below.
- **Neutral grays are cool, not warm.** Ink, borders, and muted text sit on
  Google's standard gray scale (`#1f1f1f`, `#5f6368`, `#dadce0`) rather than the
  warm off-black of v2.

## Typography

Roboto (400/500/700), self-hosted in `fonts/` and declared in `theme.css`, for
the interface and the writing area in notes, Markdown and plain text. Use the
bundled weights to avoid synthetic weights.
Code and data modes use `--font-mono` (system monospace stack).

Scale:
- H1 / panel title: 19–22px / 700
- Section heading (e.g. "Decisions" in notes): 1.15–1.4em / 600–700
- Body / editor text: 15px / 400, line-height 1.7
- Field text: 14px / 500
- Caption / metadata / version number: 11–12px / 500, `--muted-soft`
- Minimum: 11px for captions and shortcut hints only; controls, help text and
  status bars use at least 12px.
- Chrome injects `body { font-size: 75% }` into extension pages, so each page's
  `body` must restate its font size and family; never rely on the inherited
  default.

Menu items carry an icon when any sibling in the same menu does, and each icon
is used for one command only (`editor/interface.mjs` holds the set).

## Color tokens

Exact values live in `theme.css` (generated). Palettes: P primary (seed
`#0b57d0`), S container blue (`#d3e3fd`), N/V neutrals (`#dadce0`), E error
(M3 standard), plus highlight, success and warning. Main roles:

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` / `--panel` | N98 | N12 | Page and chrome background |
| `--surface` | N100 | N17 | Inputs, editor, cards, menus |
| `--surface-muted` | V94 | N22 | Toolbars, search field |
| `--surface-ghost-hover` / `-active` | S90 / S85 | S30 / S35 | Hover and pressed state layers |
| `--ink` | N10 | N90 | Primary text |
| `--muted` / `--muted-soft` | V30 / V40 | V80 / V65 | Secondary / caption text |
| `--icon` | V30 | V65 | Icons at rest |
| `--accent` / `--accent-strong` | P40 / P30 | P80 / P90 | Links, focus, active states |
| `--accent-soft` / `--accent-faint` | S90 / S95 | S30 / S25 | Selected and info tints |
| `--border` / `--border-soft` | V87 / N92 | V30 / N20 | Control borders / dividers |
| `--primary-bg` / `--primary-ink` | P40 / P100 | P80 / P20 | Filled button |
| `--error-bg` / `--error-ink` | E40 / E100 | E80 / E20 | Error snackbar |
| `--error-container` / `--on-error-container` | E95 / E30 | E25 / E90 | Inline error message |
| `--success` / `--warning` | G40 / W45 | G80 / W80 | Status dots |

## Shape

- **Icon buttons — circular** (`border-radius: 50%`), 30–34px diameter. This
  replaces the rounded-square icon buttons from v2 and is the single biggest
  visual signal of "Chrome native."
- `--radius-sm` (10px): calendar day cells, chips, small tags
- `--radius-md` (16px): toolbar, inputs, date/time steppers
- `--radius-lg` (24px): popovers, cards, panel-level containers
- `--radius` (16px): general default (editor container)
- `--radius-full`: pill — text buttons, search field, menu triggers, chips
- Menus use `--radius-sm` with 6px item corners; dialogs use `--radius-lg`.

## Shared components (panel and editor)

These look the same on both surfaces; keep `sidepanel.css` and
`editor/editor.css` in step when changing one.

- **Brand lockup**: retain the existing app icon/wordmark in standalone windows
  and the full editor. Chrome owns the docked brand header; do not repeat it.
- **Icon button**: 32px circle, 18px outline icon, 1.8 stroke, `--icon` at
  rest; hover `--surface-ghost-hover` with `--accent-strong` icon.
  Secondary Open editor/Detach actions use icons with hover/focus labels.
  New note/Library are labeled navigation pills; file actions are labeled pills
  at the bottom, with Save file filled and Save as quiet.
- **Menu** (`details.action-menu` > `.menu-panel`): `--surface`, 1px
  `--border-soft`, `--shadow`, 6px padding; items 34px tall, 13px text, 18px
  `--icon` icon, 12px gap, hover `--surface-ghost-hover`; `hr` dividers in
  `--border-soft`. Closes on item, outside click and Escape.
- **Status/settings and file actions**: separate groups at the bottom, 1px
  `--border-soft` divider, `--surface`,
  11px `--muted-soft` text; position/counts and settings. The workspace omits
  routine file-save and recovery labels; failures use its message bar.
- **Info banner** (editor disk/message bar):
  `--accent-faint`, no border, `--ink` text.
- **Pressed toggle** (`aria-pressed="true"`, e.g. Library, Split, Preview):
  `--surface-ghost-active` background, `--ink` icon and label, on both
  surfaces. Marker tints are kept for actions (ADR-0033).
- **Overflow menus**: the formatting bar's More formatting menu and the panel's
  Text size menu use the Menu look below; they never replace a primary action.
- **List row** (panel library, like the editor's file tree and Quick Open
  results): no border, `--radius-sm`, transparent at rest, `--surface-ghost`
  on hover, `--accent-faint` for the current item; title 14/500, meta
  12/400 `--muted-soft`, snippet 13/400 `--muted`. Row actions are 32px icon
  buttons revealed on hover/focus (always shown without hover).
- **Search field**: 40px pill, `--surface-muted`, no border; on focus
  `--surface` with a 2px `--border-focus` ring (editor Quick Open uses the
  same pill).
- **Filter chip**: 32px pill, 1px `--border`, 13/500 `--muted`; selected =
  `--accent-soft` fill, no outline, leading ✓. Sort menus are borderless
  pill selects.
- **Date picker**: `--surface` popover, `--radius-md`, 36px circular days,
  selected day `--primary-bg`/`--primary-ink`, today outlined in `--accent`,
  "Today" text button + "Done" filled button, right-aligned.
- **Note heading** (panel): the title is a borderless 20px/500 input and the
  date a 13px `--muted-soft` line; focus shows an `--border-focus` underline.
  The note body is the only card.

## Components & states

Reference mockup: `Jot it - New Design System.dc.html` (open in browser) shows
all of the below live, in both light and dark.

**Icon button** (header actions, toolbar, date-picker controls)
- Shape: perfect circle, not rounded-square.
- Rest: transparent bg, `--icon` color, no border (Material buttons are
  typically borderless; rely on the icon + state layer, not an outline).
- Hover: bg → `--surface-ghost-hover` (tonal blue state layer), color → `--accent-strong`.
- Active/pressed: bg → `--surface-ghost-active` (one step darker tint).
- Always paired with a dark tooltip (`--tooltip-bg`/`--tooltip-ink`, small 4px
  radius rectangle — Material "plain tooltip" shape, not a pill) on hover,
  matching the existing `data-label` attribute pattern.

**Text input / date field / editor container**
- Rest: `--surface` bg, 1px `--border`, `--radius-md` (16px) corners.
- Focus: border → `--accent` (`--border-focus`), plus a 3px accent-tinted glow
  (`box-shadow: 0 0 0 3px var(--accent-soft)`).

**Primary button** (if/when one is needed)
- Flat `--primary-bg` fill (solid, no gradient), white ink, `--primary-shadow`
  (a crisp Material elevation-1 shadow, not a soft diffuse one), pill radius
  (`border-radius: 20px` / fully rounded) — Material 3's default filled-button
  shape.

**Toast** (`#statusMessage`)
- Neutral confirmations ("Exported to Downloads", "File saved"): Material
  "snackbar" shape — dark ink surface (`--tooltip-bg`/`--tooltip-ink`), small
  8px corner radius rectangle (not a pill), left-aligned padding.
- Errors: same shape, `--error-bg` / `--error-ink` (M3 error role) — the one
  intentional exception to the single-accent rule, reserved strictly for
  failure states.

**Autosave status**
- Autosave is silent: no success message or ambient status text. Reserve
  snackbar styling for explicit exports and errors.

**Title lock toggle**
- Unlocked: ghost circular icon button, open-padlock icon.
- Locked: bg → `--surface-muted`, closed-padlock icon, `--icon-strong` color —
  a subtle "engaged" look, not a color change.

**Context suggestion link** ("Use last: …")
- Plain text button, `--muted` color, no border/background, `--ink` on hover.
  Never gets a background — it's a low-emphasis affordance.

**Pending selection strip** ("Add selection")
- Low-emphasis action row, not an input and not a snackbar. Use
  `--surface-ghost` with `--border-soft`, `--radius-sm`, compact vertical
  padding, and 11px muted italic preview text. The action is a small tonal pill
  using `--accent-soft` / `--accent-strong`; dismiss is a circular icon button.

**Date & time popover**
- Container: `--surface` bg, `--border`, `--radius-lg` (24px), `--shadow`.
- Selected day: `--accent-soft` bg, `--accent` border, `--accent-strong` text,
  `--radius-sm`, circular day cells (matches Chrome/Android's own date pickers).
- "Done" button uses the flat primary fill; "Today" stays ghost/text button.

**Empty editor state**
- Centered icon in an `--accent-soft` circular badge (not rounded-square —
  circles read as more "Google"), `--ink` headline, `--muted-soft` subtext.
  Use when the editor and title are both empty.

## App icon

Keep the current Jot it! logo and extension icons unless a future task
explicitly asks for a logo redesign. Standalone panel branding should use the existing
icon asset without adding gloss, gradients, or extra decorative treatment around
it.

## What NOT to do

- Don't add a second accent hue "for variety" — everything non-neutral should
  be a shade of the one accent blue (or the reserved error red).
- Don't add gradients or glossy highlights anywhere — flat fills only.
- Don't round icon buttons as squares/squircles — they must be circular.
- Don't warm up the neutral scale — ink, borders, and muted text stay on the
  cool Google gray scale, not the warm off-black from v2.
- Don't drop the rounded-corner scale below 10px anywhere on rectangular
  elements, or mix in fully sharp corners.
- Don't restyle the tooltip/data-label mechanism — only its colors/radius.
