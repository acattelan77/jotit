import { Compartment, EditorState, Prec } from "@codemirror/state";
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers,
  highlightActiveLineGutter, dropCursor, placeholder } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { HighlightStyle, defaultHighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { markdown } from "@codemirror/lang-markdown";
import { oneDarkHighlightStyle } from "@codemirror/theme-one-dark";
import { applyMarkdownFormat } from "./markdown-format.mjs";
import { COMMANDS, codemirrorKey } from "../lib/shortcuts.mjs";

export const colorScheme = matchMedia("(prefers-color-scheme: dark)");
export const appearance = new Compartment();
// Prose (Markdown and plain text) reads as ink on paper in both themes: the
// generated tokens colour it, so it follows the brand instead of a code theme.
const proseHighlight = HighlightStyle.define([
  { tag: [tags.heading, tags.strong], color: "var(--ink)", fontWeight: "700", textDecoration: "none" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: [tags.link, tags.url], color: "var(--link)" },
  { tag: [tags.processingInstruction, tags.punctuation, tags.contentSeparator, tags.quote], color: "var(--muted-soft)" },
  { tag: tags.monospace, fontFamily: "var(--font-mono)", color: "var(--code-ink)" },
]);
export const proseTypography = [EditorView.editorAttributes.of({ class: "cm-prose" }), Prec.high(syntaxHighlighting(proseHighlight))];
export const appearanceExtensions = () => colorScheme.matches
  ? [EditorView.theme({}, { dark: true }), syntaxHighlighting(oneDarkHighlightStyle)]
  : syntaxHighlighting(defaultHighlightStyle);

export function sourceEditorExtensions(label, { spellcheck = false } = {}) {
  return [
    EditorView.cspNonce.of("jotit-codemirror"),
    lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(),
    drawSelection(), dropCursor(), history(),
    appearance.of(appearanceExtensions()),
    EditorView.contentAttributes.of({ "aria-label": label, spellcheck: String(spellcheck) }),
    EditorView.theme({
      "&": { color: "var(--ink)", backgroundColor: "var(--surface)" },
      ".cm-gutters": { backgroundColor: "var(--bg)", color: "var(--muted-soft)", borderColor: "var(--border)" },
      ".cm-activeLine": { backgroundColor: "var(--editor-active-line)" },
      ".cm-activeLineGutter": { backgroundColor: "var(--accent-faint)" },
      ".cm-cursor, .cm-dropCursor": { borderLeftColor: "var(--ink)" },
      ".cm-selectionBackground": { backgroundColor: "var(--editor-selection-inactive)" },
      "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": { backgroundColor: "var(--editor-selection)" },
      ".cm-panels, .cm-tooltip": { color: "var(--ink)", backgroundColor: "var(--bg)" },
    }),
  ];
}

// Formatting keys come from the command registry (lib/shortcuts.mjs), so the
// panel, the workspace, tooltips and help always agree.
export function markdownEditingKeys(enabled) {
  const bindings = [];
  for (const command of COMMANDS) {
    if (!command.format) continue;
    for (const binding of command.keys) bindings.push({ key: codemirrorKey(binding), run: view => enabled() && applyMarkdownFormat(view, command.format) });
  }
  return Prec.high(keymap.of(bindings));
}

export function createMarkdownEditor(parent, { onUpdate, onSave, handlers, extensions = [] }) {
  const stateExtensions = [
    sourceEditorExtensions("Notes", { spellcheck: true }),
    proseTypography,
    markdown(), markdownEditingKeys(() => true), EditorView.lineWrapping,
    keymap.of([{ key: "Mod-s", run: () => { onSave(); return true; } }, ...defaultKeymap, ...historyKeymap]),
    placeholder("Write a note…"),
    EditorView.domEventHandlers(handlers),
    EditorView.updateListener.of(onUpdate),
    extensions,
  ];
  const makeState = doc => EditorState.create({ doc, extensions: stateExtensions });
  const view = new EditorView({ parent, state: makeState("") });
  colorScheme.addEventListener("change", () => view.dispatch({ effects: appearance.reconfigure(appearanceExtensions()) }));
  return {
    view,
    reset(doc) {
      view.setState(makeState(doc).update({ effects: appearance.reconfigure(appearanceExtensions()) }).state);
    },
  };
}
