# 0016. One shared, generated Material 3 theme for the panel and the editor

Status: Accepted
Date: 2026-12-07
Amends: [0014](0014-compact-editor-interface.md) (font and colour tokens)

Layout amended by [0022](0022-writing-first-layout.md): navigation, editing
and file actions follow the owner-approved Writing first design.
Brand amended by [0028](0028-marker-and-ink-brand.md): marker and ink accent
roles, a reading font for note content and a signature shape.

## Context

The side panel (Material 3, Roboto, pill fields, circular icon buttons) and the
editor workspace (Inter, a separate indigo palette, 7px rectangles) were styled
independently and read as two different products. The panel's colour values
were also hand-copied from `design-system/tokens.css` with no sync, and a few
states (error toast, editor error message) used hard-coded colours.

Options considered: keep two stylesheets and copy values by hand (status quo,
drifts); adopt a component library such as Material Web (needs a bundler for
the unbundled panel, ADR-0001/0009); or share one token file and generate its
colours from Material 3 tonal palettes.

## Decision

- **`theme.css`** at the repository root is the single source of colour, shape
  and type for both pages. `sidepanel.html` and `editor.html` load it before
  their own stylesheet. The editor uses the panel's token names (`--ink`,
  `--muted-soft`, `--accent-faint`, …) and no longer defines its own palette.
- **Colours are generated**, not hand-picked. `scripts/design-tokens.mjs`
  (`npm run tokens`) builds Material 3 tonal palettes with
  `@material/material-color-utilities` (Apache-2.0, **devDependency only**,
  nothing ships in the extension) from five seeds: Chrome's primary blue
  `#0b57d0`, Chrome's container blue `#d3e3fd` (HCT keeps one hue per palette,
  and a single-seed palette turns Chrome's light blues violet), Chrome's divider
  grey `#dadce0` for neutrals, plus highlight/success/warning seeds (success and
  warning are harmonized toward the primary). A role table maps every token to
  a palette tone for light and dark. The script rewrites only the regions
  between `@generated-tokens` markers in `theme.css` and the design-system
  copy; `test/design-tokens.test.mjs` fails if they are stale.
- **One font**: Roboto (self-hosted, already in `fonts/`) for both pages,
  replacing the editor's Inter. Monospace stays a system stack.
- **Shared components** use the same values in both stylesheets: circular
  icon buttons (32px, 18px icons, 1.8 stroke), pill text buttons and search
  field, the native `<details>` menu (`.action-menu` / `.menu-panel`), the
  brand lockup ("Jot it! | Notes" / "Jot it! | Editor"), and a full-width status
  bar footer.
- **Panel flow**: the header holds New note, Library, Editor and a More menu
  (Save .md, Save as…, Copy note to editor, Detach/Reattach). The separate
  "Open editor ↗ / Copy note to editor" chip row is gone. The note title and
  date are styled as the note's heading rather than as two boxed fields, so
  the note body is the one card. The panel no longer takes its own extension
  pages (the editor tab, a detached panel) as the note's context title.
  The More menu and sidebar footer were superseded by
  [ADR-0019](0019-direct-note-commands-and-editor-library.md), which exposes
  all six note commands directly as header icons.

## Consequences

- Changing a colour means editing a seed or the role table and running
  `npm run tokens`; hex values in `theme.css` are output, not source.
- The generated palette differs slightly from v3's hand-picked values (e.g.
  `#0856cf` instead of `#0b57d0`), since each role is a tone of one palette.
- `theme.css` is a new runtime file and must be packaged (RELEASE_CHECKLIST).
- `fonts/Inter.woff2` was removed; Roboto is the only packaged font.
- Export and Save as now take two clicks (More → Save). That is deliberate:
  notes autosave to the library, and file export is the secondary action.
  Superseded by ADR-0019: both actions are now directly available in the header.
- The material-color-utilities ESM build uses extensionless imports that Node
  cannot resolve, so the script bundles it in memory with esbuild (already a
  devDependency) before importing it.
