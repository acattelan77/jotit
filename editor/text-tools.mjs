function transformExisting(text, action, indent = "2") {
  if (action === "json") {
    try { JSON.parse(text); }
    catch (error) { throw new Error(`Invalid JSON: ${error.message}`); }
    // Validate with JSON.parse, but format the original tokens: stringify would
    // round large number literals and discard duplicate object keys.
    const tokens = text.match(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:]+/g) || [];
    const unit = indent === "tab" ? "\t" : " ".repeat(Number(indent));
    let depth = 0, output = "";
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i], previous = tokens[i - 1];
      if (token === "{" || token === "[") {
        output += token; depth++;
        if (tokens[i + 1] !== (token === "{" ? "}" : "]")) output += "\n" + unit.repeat(depth);
      } else if (token === "}" || token === "]") {
        depth--;
        if (previous !== (token === "}" ? "{" : "[")) output += "\n" + unit.repeat(depth);
        output += token;
      } else if (token === ",") output += ",\n" + unit.repeat(depth);
      else if (token === ":") output += ": ";
      else output += token;
    }
    return output + (text.endsWith("\n") ? "\n" : "");
  }
  if (action === "upper") return text.toLocaleUpperCase();
  if (action === "lower") return text.toLocaleLowerCase();
  const finalNewline = text.endsWith("\n");
  let lines = (finalNewline ? text.slice(0, -1) : text).split("\n");
  if (action === "sort") lines.sort();
  else if (action === "deduplicate") lines = [...new Set(lines)];
  else if (action === "trim") lines = lines.map(line => line.replace(/[\t ]+$/g, ""));
  else throw new Error("Choose a text tool.");
  return lines.join("\n") + (finalNewline ? "\n" : "");
}

export const TOOL_OPTIONS = [
  ["sort", "Sort lines", "Lines"], ["deduplicate", "Remove duplicate lines", "Lines"], ["trim", "Trim trailing whitespace", "Lines"],
  ["reverse", "Reverse lines", "Lines"], ["number", "Number lines", "Lines"], ["unnumber", "Remove line numbers", "Lines"], ["join", "Join lines", "Lines"], ["split-sentences", "Split sentences into lines", "Lines"],
  ["upper", "UPPERCASE", "Case"], ["lower", "lowercase", "Case"], ["title", "Title Case", "Case"], ["sentence", "Sentence case", "Case"],
  ["snake", "snake_case", "Case"], ["kebab", "kebab-case", "Case"], ["camel", "camelCase", "Case"], ["pascal", "PascalCase", "Case"],
  ["json", "Format JSON", "Data"], ["json-minify", "Compact JSON", "Data"],
  ["url-encode", "URL encode", "Encode/decode"], ["url-decode", "URL decode", "Encode/decode"],
  ["base64-encode", "Base64 encode UTF-8", "Encode/decode"], ["base64-decode", "Base64 decode UTF-8", "Encode/decode"],
  ["html-escape", "Escape HTML characters", "Encode/decode"], ["html-unescape", "Unescape HTML characters", "Encode/decode"],
  ["csv-tsv", "CSV to tab-separated text", "Tables"], ["tsv-csv", "Tab-separated text to CSV", "Tables"],
  ["csv-markdown", "CSV to Markdown table", "Tables"], ["tsv-markdown", "Tab-separated text to Markdown table", "Tables"],
  ["align-tsv", "Align tab-separated columns", "Tables"], ["trim-csv", "Trim CSV cell whitespace", "Tables"],
];
export const isLineTool = action => ["sort", "deduplicate", "trim", "reverse", "number", "unnumber", "join", "split-sentences"].includes(action);
const words = text => text.replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2").replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const upperFirst = word => word ? word[0].toLocaleUpperCase() + word.slice(1).toLocaleLowerCase() : "";
export function parseDelimited(text, delimiter) {
  const rows = [], row = []; let cell = "", quoted = false, closed = false, started = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') { cell += '"'; index++; }
      else if (character === '"') { quoted = false; closed = true; }
      else cell += character;
    } else if (character === delimiter) { row.push(cell); cell = ""; closed = started = false; }
    else if (character === "\n") { row.push(cell); rows.push([...row]); row.length = 0; cell = ""; closed = started = false; }
    else if (character === '"' && !started) { quoted = true; started = true; }
    else {
      if (closed || character === '"' || character === "\r") throw new Error("Malformed delimited text. Use LF lines and quote whole cells containing delimiters.");
      cell += character; started = true;
    }
  }
  if (quoted) throw new Error("A quoted cell is not closed.");
  if (cell || row.length || started || !rows.length) { row.push(cell); rows.push(row); }
  return rows;
}
const writeDelimited = (rows, delimiter) => rows.map(row => row.map(cell => cell.includes(delimiter) || /["\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell).join(delimiter)).join("\n");
export function transformText(text, action, indent = "2") {
  if (["sort", "deduplicate", "trim", "upper", "lower", "json"].includes(action)) return transformExisting(text, action, indent);
  if (action === "json-minify") {
    try { JSON.parse(text); } catch (error) { throw new Error(`Invalid JSON: ${error.message}`); }
    return text.replace(/("(?:\\.|[^"\\])*")|\s+/g, (match, string) => string || "") + (text.endsWith("\n") ? "\n" : "");
  }
  if (action === "title") return text.replace(/\p{L}[\p{L}\p{M}'’]*/gu, upperFirst);
  if (action === "sentence") return text.toLocaleLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_, prefix, letter) => prefix + letter.toLocaleUpperCase());
  if (["snake", "kebab", "camel", "pascal"].includes(action)) return text.split("\n").map(line => {
    const parts = words(line).map(word => word.toLocaleLowerCase());
    if (action === "snake" || action === "kebab") return parts.join(action === "snake" ? "_" : "-");
    return parts.map((word, index) => action === "camel" && !index ? word : upperFirst(word)).join("");
  }).join("\n");
  if (action === "url-encode") return encodeURIComponent(text);
  if (action === "url-decode") { try { return decodeURIComponent(text); } catch { throw new Error("Invalid URL-encoded text."); } }
  if (action === "base64-encode") {
    const bytes = new TextEncoder().encode(text); let binary = "";
    for (let index = 0; index < bytes.length; index += 8192) binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
    return btoa(binary);
  }
  if (action === "base64-decode") {
    try {
      const compact = text.replace(/\s/g, "");
      if (!/^(?:[A-Za-z\d+/]{4})*(?:[A-Za-z\d+/]{2}==|[A-Za-z\d+/]{3}=)?$/.test(compact)) throw new Error();
      return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(compact), character => character.charCodeAt(0)));
    } catch { throw new Error("Invalid Base64 or non-UTF-8 content."); }
  }
  if (action === "html-escape") return text.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  if (action === "html-unescape") return text.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, value => {
    const names = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
    if (names[value.toLowerCase()]) return names[value.toLowerCase()];
    const code = /^&#x/i.test(value) ? parseInt(value.slice(3, -1), 16) : Number(value.slice(2, -1));
    if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) throw new Error("Invalid HTML character reference.");
    return String.fromCodePoint(code);
  });
  const finalNewline = text.endsWith("\n"), suffix = finalNewline ? "\n" : "";
  let lines = (finalNewline ? text.slice(0, -1) : text).split("\n");
  if (action === "reverse") return lines.reverse().join("\n") + suffix;
  if (action === "number") return lines.map((line, index) => `${index + 1}. ${line}`).join("\n") + suffix;
  if (action === "unnumber") return lines.map(line => line.replace(/^\s*\d+[.)]\s/, "")).join("\n") + suffix;
  if (action === "join") return lines.join(" ") + suffix;
  if (action === "split-sentences") return lines.join("\n").replace(/([.!?])[\t ]+/g, "$1\n") + suffix;
  if (["csv-tsv", "tsv-csv", "csv-markdown", "tsv-markdown", "align-tsv", "trim-csv"].includes(action)) {
    const rows = parseDelimited(text, action.startsWith("csv") || action === "trim-csv" ? "," : "\t");
    if (action === "csv-tsv") return writeDelimited(rows, "\t") + suffix;
    if (action === "tsv-csv") return writeDelimited(rows, ",") + suffix;
    if (action === "trim-csv") return writeDelimited(rows.map(row => row.map(cell => cell.trim())), ",") + suffix;
    if (rows.some(row => row.length !== rows[0].length)) throw new Error("Table rows must have the same number of columns.");
    if (action === "align-tsv") {
      const widths = rows[0].map((_, index) => rows.reduce((width, row) => Math.max(width, [...row[index]].length), 0));
      return rows.map(row => row.map((cell, index) => cell + " ".repeat(widths[index] - [...cell].length)).join("  ").trimEnd()).join("\n") + suffix;
    }
    const rowText = row => `| ${row.map(cell => cell.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\n/g, "<br>")).join(" | ")} |`;
    return [rowText(rows[0]), rowText(rows[0].map(() => "---")), ...rows.slice(1).map(rowText)].join("\n") + suffix;
  }
  throw new Error("Choose a text tool.");
}
