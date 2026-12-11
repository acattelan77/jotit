import { StateField } from "@codemirror/state";
import { Decoration, EditorView, WidgetType } from "@codemirror/view";
import { isolateHistory } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import { createMarkdownEditor } from "./source-editor.mjs";
import { applyMarkdownFormat, fencedMarkdown } from "./markdown-format.mjs";

export { fencedMarkdown };
// The side panel's writing review (ADR-0030) uses the same proposal, safety
// and transport code as the editor, from this bundle.
export { createWritingClient } from "./writing-client.mjs";
export { WRITING_MODEL } from "./writing-model-config.mjs";
export { writingTarget, acceptedWritingChange, preserveWritingEdges, writingReviewWarnings, detectWritingLanguage, MAX_WRITING_INPUT } from "./writing-proposals.mjs";
export { writingPreservationIssues } from "./writing-preservation.mjs";
export { wordDiff } from "../lib/word-diff.mjs";

class ImagePreview extends WidgetType {
  constructor(src, label) {
    super();
    this.src = src;
    this.label = label;
  }
  eq(other) {
    return this.src === other.src && this.label === other.label;
  }
  toDOM() {
    const preview = document.createElement("span");
    preview.className = "note-image";
    const image = document.createElement("img");
    image.src = this.src;
    image.alt = this.label;
    preview.append(image);
    return preview;
  }
}

export function createNoteEditor(parent, { onUpdate, onSave, onPaste, openLink, normalizeImageSrc }) {
  const imageDecorations = state => {
    const images = [];
    const text = state.doc.toString();
    for (const match of text.matchAll(/!\[([^\]\n]*)\]\((data:image\/[^)\s]+)\)/gi)) {
      let node = syntaxTree(state).resolveInner(match.index + 1, 1);
      while (node && !["Image", "CodeText", "FencedCode", "CodeBlock", "InlineCode"].includes(node.name)) node = node.parent;
      if (node && node.name !== "Image") continue;
      const src = normalizeImageSrc(match[2]);
      if (src?.startsWith("data:")) {
        const widget = new ImagePreview(src, match[1] || "Image");
        images.push(Decoration.replace({ widget }).range(match.index, match.index + match[0].length));
      }
    }
    return Decoration.set(images);
  };
  const images = StateField.define({
    create: imageDecorations,
    update: (value, transaction) => transaction.docChanged ? imageDecorations(transaction.state) : value,
    provide: field => [
      EditorView.decorations.from(field),
      EditorView.atomicRanges.of(view => view.state.field(field)),
    ],
  });
  const { view, reset } = createMarkdownEditor(parent, {
    onUpdate, onSave, extensions: [images],
    handlers: {
      paste: onPaste,
      click(event, editor) {
        if (!(event.metaKey || event.ctrlKey)) return false;
        const position = editor.posAtCoords({ x: event.clientX, y: event.clientY });
        if (position === null) return false;
        for (let node = syntaxTree(editor.state).resolveInner(position, 1); node; node = node.parent) {
          if (node.name === "Image") return false;
          if (node.name === "Link" || node.name === "Autolink") {
            const url = node.getChild("URL");
            if (url) return openLink(editor.state.sliceDoc(url.from, url.to));
          }
        }
        return false;
      },
    },
  });
  let revision = 0;
  return {
    get text() { return view.state.doc.toString(); },
    get selection() { return view.state.selection.main; },
    get selectionRanges() { return view.state.selection.ranges.map(({ from, to }) => ({ from, to })); },
    get selectedText() { return view.state.sliceDoc(this.selection.from, this.selection.to); },
    get hasFocus() { return view.hasFocus; },
    get revision() { return revision; },
    focus: () => view.focus(),
    requestMeasure: () => view.requestMeasure(),
    setText(text) {
      revision++;
      reset(text);
    },
    restoreCaret(offset, focus) {
      const anchor = Math.max(0, Math.min(offset, view.state.doc.length));
      view.dispatch({ selection: { anchor }, scrollIntoView: focus });
      if (focus) view.focus();
    },
    insert(text, { block = false } = {}) {
      const { from, to } = view.state.selection.main;
      const before = block && from > 0 && view.state.sliceDoc(from - 1, from) !== "\n" ? "\n\n" : "";
      const after = block ? "\n\n" : "";
      const insert = before + text + after;
      view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length },
        scrollIntoView: true, userEvent: "input.jot" });
      view.focus();
    },
    format: command => applyMarkdownFormat(view, command),
    // Accepted writing suggestion: one undo step restores the original.
    replaceRange({ from, to, insert }) {
      view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length },
        scrollIntoView: true, annotations: [isolateHistory.of("full")], userEvent: "input.writing" });
      view.focus();
    },
  };
}
