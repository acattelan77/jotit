import { StateEffect, StateField, RangeSet } from "@codemirror/state";
import { gutter, GutterMarker } from "@codemirror/view";

export const toggleBookmark = StateEffect.define();
export function normalizeBookmarks(positions, doc) {
  return [...new Set((positions || []).filter(Number.isInteger).map(position => doc.lineAt(Math.max(0, Math.min(doc.length, position))).from))].sort((a, b) => a - b);
}
export const bookmarks = StateField.define({
  create: () => [],
  update(value, transaction) {
    let next = transaction.docChanged
      ? normalizeBookmarks(value.map(position => transaction.changes.mapPos(position, 1)), transaction.newDoc) : value;
    for (const effect of transaction.effects) if (effect.is(toggleBookmark)) {
      const position = transaction.newDoc.lineAt(Math.max(0, Math.min(transaction.newDoc.length, effect.value))).from;
      next = next.includes(position) ? next.filter(item => item !== position) : [...next, position].sort((a, b) => a - b);
    }
    return next;
  },
});
class BookmarkMarker extends GutterMarker {
  toDOM() {
    const marker = document.createElement("span");
    marker.textContent = "◆"; marker.className = "bookmark-marker"; marker.title = "Bookmarked line";
    marker.setAttribute("aria-hidden", "true"); return marker;
  }
}
const marker = new BookmarkMarker();
export const bookmarkGutter = gutter({
  class: "cm-bookmark-gutter",
  markers: view => RangeSet.of(view.state.field(bookmarks).map(position => marker.range(position))),
  initialSpacer: () => marker,
  domEventHandlers: { mousedown(view, line, event) {
    if (view.state.readOnly) return false;
    event.preventDefault(); view.dispatch({ effects: toggleBookmark.of(line.from) }); return true;
  } },
});

export function nextBookmark(positions, position, direction) {
  if (!positions.length) return null;
  return direction > 0 ? positions.find(item => item > position) ?? positions[0]
    : [...positions].reverse().find(item => item < position) ?? positions.at(-1);
}
