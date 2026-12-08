import { EditorSelection } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";

const inlineMarkers = { bold: "**", italic: "*", highlight: "==" };
const lineMarkers = { heading: /^(#{1,6})[ \t]+/, ul: /^[-+*][ \t]+/, ol: /^\d+[.)][ \t]+/ };

function backticks(text, minimum) {
  const runs = text.match(/`+/g) || [];
  return "`".repeat(runs.reduce((length, run) => Math.max(length, run.length + 1), minimum));
}

export function fencedMarkdown(text) {
  const fence = backticks(text, 3);
  return `${fence}\n${text}\n${fence}`;
}

function inlineChange(state, range, format) {
  const { from, to } = range;
  const text = state.sliceDoc(from, to);
  const marker = format === "code" ? backticks(text, 1) : inlineMarkers[format];
  const padding = format === "code" && (/^`|`$/.test(text) || (/^ .* $/.test(text) && text.trim())) ? " " : "";
  const wrap = marker + padding;
  if (text.length >= marker.length * 2 && !range.empty && text.startsWith(marker) && text.endsWith(marker) && format !== "code") {
    const insert = text.slice(marker.length, -marker.length);
    return { changes: { from, to, insert }, range: EditorSelection.range(from, from + insert.length) };
  }
  const start = from - wrap.length;
  const end = to + wrap.length;
  if (start >= 0 && end <= state.doc.length && state.sliceDoc(start, from) === wrap && state.sliceDoc(to, end) === padding + marker &&
      (format !== "italic" || (state.sliceDoc(Math.max(0, start - 1), start) !== "*" && state.sliceDoc(end, end + 1) !== "*"))) {
    return { changes: { from: start, to: end, insert: text }, range: EditorSelection.range(start, start + text.length) };
  }
  return { changes: { from, to, insert: wrap + text + padding + marker },
    range: EditorSelection.range(from + wrap.length, to + wrap.length) };
}

function lineChange(state, range, format) {
  const first = state.doc.lineAt(range.from);
  const last = state.doc.lineAt(Math.max(range.from, range.to - (range.empty ? 0 : 1)));
  const lines = state.sliceDoc(first.from, last.to).split("\n");
  const pattern = lineMarkers[format];
  const remove = lines.every(line => pattern.test(line));
  const output = lines.map((line, index) => {
    if (remove) return line.replace(pattern, "");
    const marker = format === "heading" ? "## " : format === "ul" ? "- " : `${index + 1}. `;
    return marker + line.replace(pattern, "");
  });
  const insert = output.join("\n");
  const caret = first.from + Math.max(0, range.head - first.from + output[0].length - lines[0].length);
  return { changes: { from: first.from, to: last.to, insert },
    range: range.empty ? EditorSelection.cursor(caret) : EditorSelection.range(first.from, first.from + insert.length) };
}

function blockChange(state, range) {
  const first = state.doc.lineAt(range.from);
  const last = state.doc.lineAt(Math.max(range.from, range.to - (range.empty ? 0 : 1)));
  const text = state.sliceDoc(first.from, last.to);
  let node = syntaxTree(state).resolveInner(range.from, 1);
  while (node && node.name !== "FencedCode") node = node.parent;
  if (node && range.to <= node.to) {
    const marks = node.getChildren("CodeMark");
    if (marks.length === 2) {
      const start = state.doc.lineAt(marks[0].from).to + 1;
      const end = Math.max(start, state.doc.lineAt(marks[1].from).from - 1);
      const insert = state.sliceDoc(start, end);
      const caret = node.from + Math.min(insert.length, Math.max(0, range.head - start));
      return { changes: { from: node.from, to: node.to, insert },
        range: range.empty ? EditorSelection.cursor(caret) : EditorSelection.range(node.from, node.from + insert.length) };
    }
  }
  const block = fencedMarkdown(text);
  const body = first.from + block.indexOf("\n") + 1;
  return { changes: { from: first.from, to: last.to, insert: block },
    range: EditorSelection.range(body + range.from - first.from, body + Math.min(range.to, last.to) - first.from) };
}

export function applyMarkdownFormat(view, format) {
  const { state } = view;
  if (state.readOnly) return false;
  let transaction;
  if (format === "timestamp") {
    const { from, to } = state.selection.main;
    const now = new Date();
    const stamp = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} — `;
    transaction = { changes: { from, to, insert: stamp }, selection: { anchor: from + stamp.length } };
  } else if (lineMarkers[format] || format === "codeblock") {
    const range = state.selection.main;
    const { changes, range: selection } = format === "codeblock" ? blockChange(state, range) : lineChange(state, range, format);
    transaction = { changes, selection: EditorSelection.create([selection]) };
  } else {
    transaction = state.changeByRange(range => inlineChange(state, range, format));
  }
  view.dispatch({ ...transaction, scrollIntoView: true, userEvent: "input.format" });
  view.focus();
  return true;
}
