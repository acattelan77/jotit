// Pure helpers for the real-text writing evaluation (docs/evaluations/
// writing-real-text/). They turn MediaWiki wikitext and README Markdown into
// the passages Jot it! users would select, and find real typo fixes in a
// revision pair. No network here; build-set.mjs does the fetching.

// Remove balanced {{templates}} and [[File:...]] embeds, which can nest.
function stripBalanced(text, open, close, keep = () => false) {
  let out = "", depth = 0, start = 0;
  for (let i = 0; i < text.length;) {
    if (text.startsWith(open, i)) {
      if (depth === 0) start = i;
      depth++; i += open.length; continue;
    }
    if (depth && text.startsWith(close, i)) {
      depth--; i += close.length;
      if (depth === 0 && keep(text.slice(start, i))) out += text.slice(start, i);
      continue;
    }
    if (!depth) out += text[i];
    i++;
  }
  return out;
}

// File, image and category embeds: [[File:...|caption with [[links]]]].
const EMBED = /\[\[(?:File|Image|Immagine|Categoria|Category|Media):/iy;
function stripEmbeds(text) {
  let out = "";
  for (let i = 0; i < text.length;) {
    EMBED.lastIndex = i;
    if (!EMBED.test(text)) { out += text[i++]; continue; }
    let depth = 0, j = i;
    for (; j < text.length; j++) {
      if (text.startsWith("[[", j)) { depth++; j++; }
      else if (text.startsWith("]]", j)) { depth--; j++; if (!depth) break; }
    }
    i = j + 1;
  }
  return out;
}

export const wikiUrl = (lang, project, title) => `https://${lang}.${project}.org/wiki/${encodeURIComponent(title.replace(/ /g, "_")).replace(/%2F/g, "/")}`;

/**
 * Wikitext to Markdown. links: "text" keeps only the visible words (for
 * Proofread prose), "markdown" turns wiki links into Markdown links so link
 * preservation is tested (Reorganize, Shorten).
 */
export function wikitextToMarkdown(wikitext, { lang = "en", project = "wikipedia", links = "text" } = {}) {
  let text = String(wikitext).replace(/\r\n?/g, "\n");
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  text = text.replace(/<ref[^>/]*\/>/gi, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");
  text = stripBalanced(text, "{{", "}}");
  text = stripBalanced(text, "{|", "|}");
  text = stripEmbeds(text);
  text = text.replace(/\[\[([^\]|#]*)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]([\p{L}]*)/gu, (_, target, label, suffix) => {
    const visible = (label ?? target).trim() + suffix;
    if (links !== "markdown" || !target.trim()) return visible;
    return `[${visible}](${wikiUrl(lang, project, target.trim())})`;
  });
  text = text.replace(/\[(https?:\/\/[^\s\]]+)\s+([^\]]+)\]/g, (_, url, label) => links === "markdown" ? `[${label}](${url})` : label);
  text = text.replace(/\[(https?:\/\/[^\s\]]+)\]/g, "");
  text = text.replace(/'''''(.*?)'''''/g, "***$1***").replace(/'''(.*?)'''/g, "**$1**").replace(/''(.*?)''/g, "*$1*");
  text = text.replace(/^\*+\s*/gm, "- ").replace(/^#+\s*/gm, "1. ");
  text = text.replace(/^(={2,6})\s*(.*?)\s*\1\s*$/gm, (_, marks, title) => `${"#".repeat(marks.length)} ${title}`);
  text = text.replace(/<br\s*\/?>/gi, "\n").replace(/<\/?(?:small|big|span|div|sup|sub|nowiki|center|abbr|u|s)[^>]*>/gi, "");
  text = text.replace(/&nbsp;/g, " ").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&amp;/g, "&");
  text = text.replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").replace(/ +([,.;:])/g, "$1").replace(/\(\s*\)/g, "");
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

const words = text => text.match(/[\p{L}\p{N}'’]+|[^\s\p{L}\p{N}]/gu) || [];

/** Tokens removed and added between two short texts (longest common subsequence). */
export function changedTokens(before, after) {
  const a = words(before), b = words(after), n = a.length, m = b.length;
  const table = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const removed = [], added = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; }
    else if (table[i + 1][j] >= table[i][j + 1]) removed.push(a[i++]);
    else added.push(b[j++]);
  }
  removed.push(...a.slice(i)); added.push(...b.slice(j));
  return { removed, added };
}

// Paragraphs split on blank lines, keeping each fenced code block whole.
function paragraphs(text) {
  const out = [];
  let current = [], fence = null;
  for (const line of String(text).split("\n")) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line);
    if (marker) fence = fence ? (marker[1][0] === fence ? null : fence) : marker[1][0];
    if (!line.trim() && !fence) { if (current.length) out.push(current.join("\n").trim()); current = []; }
    else current.push(line);
  }
  if (current.length) out.push(current.join("\n").trim());
  return out.filter(Boolean);
}
const isProse = text => !/^(#|-|\d+\.|\||!|:|;|<)/.test(text) && /[.!?]$/.test(text) && text.split(/\s+/).length >= 20;

/**
 * Finds a real typo or grammar fix in a revision pair: exactly one prose
 * paragraph changed, by at most `maxTokens` tokens on each side, and the
 * change survives wikitext cleaning (it is in the visible text).
 */
export function typoFixPassage(beforeWikitext, afterWikitext, { lang = "en", maxTokens = 3, minLength = 150, maxLength = 1500 } = {}) {
  const before = paragraphs(wikitextToMarkdown(beforeWikitext, { lang }));
  const after = paragraphs(wikitextToMarkdown(afterWikitext, { lang }));
  if (before.length !== after.length) return null;
  const changed = before.map((text, index) => [text, after[index]]).filter(([a, b]) => a !== b);
  if (changed.length !== 1) return null;
  const [input, reference] = changed[0];
  if (!isProse(input) || !isProse(reference) || input.length < minLength || input.length > maxLength) return null;
  const { removed, added } = changedTokens(input, reference);
  if (!removed.length && !added.length) return null;
  if (removed.length > maxTokens || added.length > maxTokens) return null;
  // Numbers or dates changing is a factual edit, not a typo.
  if ([...removed, ...added].some(token => /\d/.test(token))) return null;
  return { input, reference, removed, added };
}

/** The Markdown section under `heading` (any level), up to the next heading of the same or a higher level. */
export function markdownSection(markdown, heading) {
  const lines = String(markdown).replace(/\r\n?/g, "\n").split("\n");
  let start = -1, level = 0, fence = false;
  const out = [];
  for (const [index, line] of lines.entries()) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const match = !fence && /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (start < 0) {
      if (match && match[2] === heading) { start = index; level = match[1].length; }
      continue;
    }
    if (match && match[1].length <= level) break;
    out.push(line);
  }
  if (start < 0) throw new Error(`Section not found: ${heading}`);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Whole paragraphs from the start of `text`, up to `limit` characters. */
export function leadingParagraphs(text, limit = 1500) {
  const out = [];
  let length = 0;
  for (const part of paragraphs(text)) {
    if (out.length && length + part.length + 2 > limit) break;
    out.push(part); length += part.length + 2;
  }
  return out.join("\n\n");
}

/**
 * Reshapes structured text into loose notes, the input Reorganize is for:
 * headings are dropped, list items and sentences of prose paragraphs become
 * separate lines in source order, code blocks and links stay as they are.
 */
export function looseNotes(markdown) {
  const blocks = [];
  let fence = null, current = [];
  for (const line of String(markdown).split("\n")) {
    const marker = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) { current.push(line); if (marker && marker[1][0] === fence) { blocks.push(current.join("\n")); current = []; fence = null; } continue; }
    if (marker) { fence = marker[1][0]; current = [line]; continue; }
    if (/^#{1,6}\s/.test(line) || !line.trim()) continue;
    const item = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").trim();
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) { blocks.push(item); continue; }
    blocks.push(...item.split(/(?<=[.!?])\s+(?=[\p{Lu}\d[`])/u));
  }
  if (current.length) blocks.push(current.join("\n"));
  return blocks.filter(Boolean).join("\n\n");
}

export const TYPO_SUMMARIES = {
  en: /\b(typo|typos|spelling|grammar|grammatical|misspell\w*|copy ?edit\w*|punctuation)\b/i,
  it: /(refus|ortografi|grammatic|typo|errore di battitura|punteggiatura|correzione minore)/i,
};
