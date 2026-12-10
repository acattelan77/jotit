export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const LANGUAGES = {
  text: "Plain text", markdown: "Markdown", javascript: "JavaScript", typescript: "TypeScript",
  json: "JSON", html: "HTML", css: "CSS", xml: "XML", python: "Python", sql: "SQL", yaml: "YAML",
  shell: "Shell (Bash)", cpp: "C / C++", java: "Java", php: "PHP", go: "Go", rust: "Rust",
  toml: "TOML", ini: "INI / Properties", dockerfile: "Dockerfile",
};

export const NEW_FILE_TYPES = [
  ["markdown", "md"], ["text", "txt"], ["json", "json"],
  ["javascript", "js"], ["typescript", "ts"], ["html", "html"], ["css", "css"],
  ["xml", "xml"], ["python", "py"], ["sql", "sql"], ["yaml", "yaml"],
  ["shell", "sh"], ["cpp", "cpp"], ["java", "java"], ["php", "php"],
  ["go", "go"], ["rust", "rs"], ["toml", "toml"], ["ini", "ini"], ["dockerfile", ""],
].map(([id, extension]) => ({ id, extension, language: id, label: `${LANGUAGES[id]}${extension ? ` (.${extension})` : " (no extension)"}` })).concat([
  { id: "csv", extension: "csv", language: "text", label: "CSV (.csv)" },
  { id: "tsv", extension: "tsv", language: "text", label: "TSV (.tsv)" },
]);

export function newFileType(id) {
  const type = NEW_FILE_TYPES.find(type => type.id === id);
  if (!type) throw new Error("Choose a supported file type.");
  return type;
}

export function newFileName(value, typeId) {
  const type = newFileType(typeId);
  let name = typeof value === "string" ? value.trim() : "";
  if (!name || name === "." || name === ".." || /[<>:"/\\|?*\u0000-\u001f]/.test(name)) throw new Error("Enter a file name without path separators or reserved characters.");
  if (type.extension && !name.toLowerCase().endsWith(`.${type.extension}`)) name += `.${type.extension}`;
  if (name.length > 180) throw new Error("Use a file name up to 180 characters.");
  return name;
}

export function untitledFileName(typeId, documents) {
  const type = newFileType(typeId), names = new Set(documents.map(doc => doc.name.toLowerCase()));
  let number = 1, name;
  do { name = type.extension ? `Untitled ${number}.${type.extension}` : number === 1 ? "Dockerfile" : `Dockerfile ${number}`; number++; } while (names.has(name.toLowerCase()));
  return name;
}

const EXTENSIONS = {
  md: "markdown", markdown: "markdown", js: "javascript", mjs: "javascript", cjs: "javascript",
  jsx: "javascript", ts: "typescript", mts: "typescript", cts: "typescript", tsx: "typescript",
  json: "json", html: "html", htm: "html", css: "css",
  xml: "xml", svg: "xml", xsd: "xml", xsl: "xml", xslt: "xml", plist: "xml", rss: "xml", atom: "xml",
  py: "python", sql: "sql", yml: "yaml", yaml: "yaml",
  sh: "shell", bash: "shell", zsh: "shell", ksh: "shell", bashrc: "shell", zshrc: "shell", bash_profile: "shell",
  c: "cpp", h: "cpp", cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp", hh: "cpp", hxx: "cpp",
  java: "java", php: "php", phtml: "php", go: "go", rs: "rust", toml: "toml",
  ini: "ini", cfg: "ini", conf: "ini", properties: "ini", env: "ini", editorconfig: "ini",
  dockerfile: "dockerfile",
};

// Uses the extension, or the whole name for extensionless files such as Dockerfile.
export function detectLanguage(name) {
  return EXTENSIONS[name.split(".").pop().toLowerCase()] || "text";
}

const FENCE_ALIASES = { "c++": "cpp", golang: "go", docker: "dockerfile", console: "shell", shellsession: "shell" };

// Maps a Markdown fence tag (```js, ```python {.x}, ...) to a LANGUAGES key, or null.
export function fenceLanguage(info) {
  const tag = String(info || "").trim().split(/[\s{,]/)[0].toLowerCase();
  if (!tag) return null;
  const language = FENCE_ALIASES[tag] || (LANGUAGES[tag] ? tag : detectLanguage(`x.${tag}`));
  return language === "text" || language === "markdown" ? null : language;
}

// Text files never pass through the note editor's HTML/Markdown conversion.
export function decodeFile(bytes) {
  if (bytes.length > MAX_FILE_BYTES) throw new Error("This file exceeds the 10 MB editing limit.");
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bom ? bytes.subarray(3) : bytes);
  } catch {
    throw new Error("This file is not valid UTF-8. Convert a copy to UTF-8 before opening it.");
  }
  if (text.includes("\0")) throw new Error("Binary files cannot be edited as text.");
  const withoutCRLF = text.replace(/\r\n/g, "");
  if (withoutCRLF.includes("\r") || (text.includes("\r\n") && withoutCRLF.includes("\n"))) {
    throw new Error("Mixed or legacy line endings are not supported. Normalize a copy before opening it.");
  }
  return { text: text.replace(/\r\n/g, "\n"), eol: text.includes("\r\n") ? "CRLF" : "LF", bom };
}

export function encodeFile({ text, eol, bom }) {
  const normalized = text.replace(/\r\n?/g, "\n");
  return new TextEncoder().encode((bom ? "\uFEFF" : "") + (eol === "CRLF" ? normalized.replace(/\n/g, "\r\n") : normalized));
}

export function sameBytes(a, b) {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

export function createDocument({ name = "Untitled.md", text = "", ...options } = {}) {
  return {
    id: crypto.randomUUID(), name, text, savedText: null, eol: "LF", bom: false,
    language: detectLanguage(name), wrap: false, indent: "2", selection: null,
    scrollTop: 0, scrollLeft: 0, bookmarks: [], handle: null, baseline: null, ...options,
  };
}

export function isDirty(doc) {
  return doc.savedText === null || doc.text !== doc.savedText;
}

export async function readHandle(handle) {
  const file = await handle.getFile();
  if (file.size > MAX_FILE_BYTES) throw new Error("This file exceeds the 10 MB editing limit.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const decoded = decodeFile(bytes);
  return createDocument({ name: file.name, ...decoded, handle, baseline: bytes,
    savedText: decoded.text });
}

export async function ensureWriteAccess(handle) {
  const options = { mode: "readwrite" };
  if (await handle.queryPermission(options) === "granted") return;
  if (await handle.requestPermission(options) !== "granted") {
    throw new Error("Write access was denied. Your changes remain in the editor; allow access or use Save as.");
  }
}

// Snapshot before I/O: edits made while a write is pending remain dirty afterwards.
export async function writeDocument(doc, handle, { checkConflict = true } = {}) {
  const snapshot = { text: doc.text, eol: doc.eol, bom: doc.bom };
  const bytes = encodeFile(snapshot);
  if (checkConflict && doc.baseline) {
    const file = await handle.getFile();
    if (file.size !== doc.baseline.length || !sameBytes(new Uint8Array(await file.arrayBuffer()), doc.baseline)) {
      throw new Error("The file changed on disk. Save as a different file to keep both versions, or close and reopen the disk version.");
    }
  }
  const writable = await handle.createWritable();
  try {
    await writable.write(bytes);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
  doc.handle = handle;
  doc.name = handle.name;
  doc.savedText = snapshot.text;
  doc.baseline = bytes;
}
