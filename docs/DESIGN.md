# Interface guidance

Checked against 2.1.1 on 2026-12-24.

Use the [interface spec](specs/editor-interface.md) for layout and interaction
and [ADR-0028](decisions/0028-marker-and-ink-brand.md) for marker and ink.
Generate [theme.css](../theme.css) with `npm run tokens` from
[design tokens](../scripts/design-tokens.mjs). Share controls through
[editor-surface.css](../lib/editor-surface.css). The design-system directory
contains reference mockups. Live behavior belongs in the extension and specs.

- Keep navigation, context, writing controls and explicit disk actions distinct.
  Leave the text area usable at narrow widths. Respect the user's writing font,
  zoom and width choices. Avoid a duplicate header when Chrome supplies it.
- Use concise English action names consistently across buttons, menus, tooltips
  and keyboard help. Distinguish Save file, automatic local persistence and backup.
- Check empty, pending, disabled, focused, selected, failure, conflict and recovery
  states. Keep focus visible and restore it after dismissing dialogs. Give every
  icon a name. Test Escape, keyboard traversal and long titles.
- Verify light and dark modes, docked and detached panels and the workspace.
  Inspect 390px and 1280px views, the 320px minimum test case, overflow menus,
  sticky bars, caret visibility and a long note. Attach only synthetic evidence.
  Record any native keys or OS behavior that remain untested.
