import { decodeFile, encodeFile, MAX_FILE_BYTES } from "./documents.mjs";

export const DEFAULT_EXCLUDES = ".git,node_modules,.venv,venv,dist,build,coverage";
export const MAX_PREVIEW_BYTES = 25 * 1024 * 1024;
export const MAX_SCAN_FILES = 10_000;
export const MAX_RESULTS = 2_000;

export async function directoryAccess(handle, mode = "read") {
  if (await handle.queryPermission({ mode }) === "granted") return;
  if (await handle.requestPermission({ mode }) !== "granted") throw new Error(`Access to “${handle.name}” was denied. Allow access when prompted, then try this action again.`);
}

export function exclusions(value = DEFAULT_EXCLUDES) {
  return new Set(value.split(",").map(name => name.trim()).filter(Boolean));
}

export async function indexFolder({ root, excluded = DEFAULT_EXCLUDES }, emit = () => {}) {
  const excludedNames = exclusions(excluded), entries = [];
  let visited = 0, limited = false;
  async function walk(directory, prefix = "", depth = 0) {
    if (depth > 32) { limited = true; return; }
    for await (const [name, handle] of directory.entries()) {
      if (++visited > MAX_SCAN_FILES) { limited = true; return; }
      if (handle.kind === "directory") {
        if (!excludedNames.has(name)) await walk(handle, `${prefix}${name}/`, depth + 1);
      } else entries.push({ path: prefix + name, handle });
      if (visited % 50 === 0) emit({ type: "progress", count: entries.length });
      if (visited > MAX_SCAN_FILES) return;
    }
  }
  await walk(root);
  return { entries, limited };
}

export async function listDirectory(directory, excluded = new Set()) {
  const entries = [];
  for await (const [name, handle] of directory.entries()) {
    if (handle.kind === "directory" && excluded.has(name)) continue;
    entries.push({ name, handle });
    if (entries.length >= MAX_SCAN_FILES) throw new Error("This directory has too many entries to display. Open a smaller folder.");
  }
  return entries.sort((a, b) => (a.handle.kind === b.handle.kind ? 0 : a.handle.kind === "directory" ? -1 : 1) || a.name.localeCompare(b.name));
}

export function compileSearch({ query, regex = false, caseSensitive = false }) {
  if (!query) throw new Error("Enter text to search for.");
  const source = regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  try { return new RegExp(source, `gmu${caseSensitive ? "" : "i"}`); }
  catch (error) { throw new Error(`Invalid regular expression: ${error.message}`); }
}

export function findMatches(text, pattern, limit = MAX_RESULTS) {
  const matches = [];
  let count = 0, line = 1, lineStart = 0, lastOffset = 0;
  pattern.lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    count++;
    if (matches.length < limit) {
      let newline;
      while ((newline = text.indexOf("\n", lastOffset)) !== -1 && newline < match.index) {
        line++; lineStart = newline + 1; lastOffset = newline + 1;
      }
      const end = text.indexOf("\n", match.index);
      matches.push({ from: match.index, to: match.index + match[0].length, line,
        column: match.index - lineStart + 1, snippet: text.slice(lineStart, end < 0 ? text.length : end).slice(0, 180) });
    }
  }
  return { matches, count };
}

export function replaceText(text, pattern, replacement, regex) {
  pattern.lastIndex = 0;
  return regex ? text.replace(pattern, replacement) : text.replace(pattern, () => replacement);
}

// Used only in the worker: a pathological regex can always be terminated by UI.
export async function scanFolder({ root, options, preview = false }, emit = () => {}) {
  const pattern = compileSearch(options), excluded = exclusions(options.excluded);
  const stats = { scanned: 0, skipped: 0, matches: 0, resultCount: 0, bytes: 0, limited: false };
  const entries = [];
  let previewBytes = 0, visited = 0;
  async function walk(directory, prefix = "", depth = 0) {
    if (depth > 32) { stats.skipped++; return; }
    for await (const [name, handle] of directory.entries()) {
      if (++visited > MAX_SCAN_FILES) { stats.limited = true; return; }
      const path = prefix + name;
      if (handle.kind === "directory") {
        if (!excluded.has(name)) await walk(handle, path + "/", depth + 1);
      } else if (!options.filter || path.toLowerCase().includes(options.filter.toLowerCase())) {
        try {
          const file = await handle.getFile();
          if (file.size > MAX_FILE_BYTES) { stats.skipped++; continue; }
          stats.bytes += file.size;
          if (stats.bytes > 100 * 1024 * 1024) { stats.limited = true; return; }
          const before = new Uint8Array(await file.arrayBuffer());
          const decoded = decodeFile(before);
          const { matches, count } = findMatches(decoded.text, pattern, Math.max(0, MAX_RESULTS - stats.resultCount));
          stats.scanned++; stats.matches += count; stats.resultCount += matches.length;
          if (count) {
            if (preview) {
              const text = replaceText(decoded.text, pattern, options.replacement, options.regex);
              const after = encodeFile({ ...decoded, text });
              if (after.length > MAX_FILE_BYTES) throw new RangeError(`${path} would exceed the 10 MiB editing limit. Narrow the replacement.`);
              if (text !== decoded.text) {
                previewBytes += before.byteLength + after.byteLength;
                if (previewBytes > MAX_PREVIEW_BYTES || entries.length >= 500) throw new RangeError("Replacement preview exceeds 25 MiB or 500 files. Narrow the filename filter.");
                entries.push({ path, handle, before, after, count,
                  beforeSnippet: decoded.text.slice(Math.max(0, (matches[0]?.from || 0) - 60), (matches[0]?.from || 0) + 240),
                  afterSnippet: text.slice(Math.max(0, (matches[0]?.from || 0) - 60), (matches[0]?.from || 0) + 240) });
              }
            } else if (matches.length) emit({ type: "results", path, handle, matches });
          }
          emit({ type: "progress", stats: { ...stats } });
        } catch (error) {
          if (error instanceof RangeError) throw error;
          if (error.name === "NotAllowedError" || error.name === "SecurityError") throw error;
          stats.skipped++;
        }
      }
      if (stats.limited) return;
    }
  }
  await walk(root);
  return { entries, stats };
}
