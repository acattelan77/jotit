// Word-level difference between two passages, for the compact writing review
// in the side panel (ADR-0030). Returns runs of { type: "same" | "removed" |
// "added", text }. Whitespace is kept with the token before it, so joining the
// "same" and "added" runs gives the proposed text back exactly, and joining
// "same" and "removed" gives the original.
const tokens = text => String(text).match(/\s+|[\p{L}\p{N}_'’-]+|[^\s\p{L}\p{N}_'’-]/gu) || [];

export const MAX_DIFF_CELLS = 2_000_000;

export function wordDiff(before, after) {
  const a = tokens(before), b = tokens(after);
  // Trim the common prefix and suffix so typical small edits stay cheap.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const runs = [];
  const push = (type, text) => {
    if (!text) return;
    const last = runs.at(-1);
    if (last?.type === type) last.text += text; else runs.push({ type, text });
  };
  push("same", a.slice(0, start).join(""));
  const midA = a.slice(start, endA), midB = b.slice(start, endB);
  const n = midA.length, m = midB.length;
  if (n * m > MAX_DIFF_CELLS) {
    push("removed", midA.join("")); push("added", midB.join(""));
  } else {
    // Longest common subsequence table, filled from the end.
    const width = m + 1, table = new Uint32Array((n + 1) * width);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = midA[i] === midB[j] ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) { push("same", midA[i]); i++; j++; }
      else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) push("removed", midA[i++]);
      else push("added", midB[j++]);
    }
    while (i < n) push("removed", midA[i++]);
    while (j < m) push("added", midB[j++]);
  }
  push("same", a.slice(endA).join(""));
  return runs;
}
