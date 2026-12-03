export function fuzzyScore(label, query) {
  const text = label.toLowerCase(), needle = query.trim().toLowerCase().replace(/\s+/g, "");
  if (!needle) return 0;
  const basename = text.slice(text.lastIndexOf("/") + 1);
  if (basename === needle) return 10_000;
  if (basename.startsWith(needle)) return 8_000 - basename.length;
  if (text.includes(needle)) return 6_000 - text.indexOf(needle) - text.length / 100;
  let position = -1, gaps = 0;
  for (const character of needle) {
    const next = text.indexOf(character, position + 1);
    if (next < 0) return -Infinity;
    gaps += next - position - 1; position = next;
  }
  return 3_000 - gaps - text.length / 100;
}

export function rankItems(items, query, limit = 80) {
  return items.map((item, index) => ({ item, index, score: Math.max(fuzzyScore(item.label, query), item.keywords ? fuzzyScore(item.keywords, query) - 2_000 : -Infinity) }))
    .filter(result => Number.isFinite(result.score))
    .sort((a, b) => b.score - a.score || a.index - b.index).slice(0, limit).map(result => result.item);
}

export async function rememberRecentFolder(recent, handle, excluded, now = Date.now()) {
  let previous;
  const others = [];
  for (const entry of recent || []) {
    let same = false;
    try { same = await handle.isSameEntry(entry.handle); } catch {}
    if (same) previous = entry;
    else others.push(entry);
  }
  return [{ id: previous?.id || crypto.randomUUID(), handle, name: handle.name, excluded, lastOpened: now }, ...others].slice(0, 10);
}
