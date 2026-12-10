import { LANGUAGES } from "./documents.mjs";
export const DEFAULT_SNIPPETS = [
  { id: "meeting", name: "Meeting notes", kind: "template", language: "markdown", body: "# ${1:Meeting title}\n\n## Attendees\n${2:Names}\n\n## Notes\n${3:Discussion}\n\n## Actions\n- [ ] ${4:Next action}\n${0}" },
  { id: "tasks", name: "Task list", kind: "snippet", language: "markdown", body: "- [ ] ${1:Task}\n- [ ] ${2:Task}\n${0}" },
  { id: "link", name: "Markdown link", kind: "snippet", language: "markdown", body: "[${1:label}](${2:https://example.com})${0}" },
];
export function validateSnippet(value) {
  if (!value || typeof value.id !== "string" || !value.id || value.id.length > 100 ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 80 ||
      !["snippet", "template"].includes(value.kind) || !(value.language === "any" || Object.hasOwn(LANGUAGES, value.language)) ||
      typeof value.body !== "string" || value.body.length > 65_536) {
    throw new Error("Use a name up to 80 characters and a snippet up to 64 Ki characters.");
  }
  return { id: value.id, name: value.name.trim(), kind: value.kind, language: value.language, body: value.body };
}
export function validateSnippets(value) {
  if (value === undefined) return DEFAULT_SNIPPETS.map(item => ({ ...item }));
  if (!value || value.version !== 1 || !Array.isArray(value.items) || value.items.length > 100) throw new Error("Unsupported snippet library. Stored data was left untouched.");
  const items = value.items.map(validateSnippet);
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error("The snippet library contains duplicate IDs.");
  return items;
}
export function templateFilename(name, language) {
  const ext = { markdown: "md", text: "txt", javascript: "js", typescript: "ts", json: "json", html: "html", css: "css", xml: "xml", python: "py", sql: "sql", yaml: "yaml", shell: "sh", cpp: "cpp", java: "java", php: "php", go: "go", rust: "rs", toml: "toml", ini: "ini", dockerfile: "dockerfile" }[language] || "txt";
  return `${name.replace(/[\\/:*?"<>|]/g, "-")}.${ext}`;
}
export function createSnippetManager({ store, onInsert, onError }) {
  const $ = id => document.getElementById(id), dialog = $("snippetDialog");
  let items = [], selected, dirty = false, saving = false;
  const fail = error => { $("snippetMessage").textContent = error.message; };
  $("snippetLanguage").append(new Option("Any language", "any"), ...Object.entries(LANGUAGES).map(([id, name]) => new Option(name, id)));
  function read() { return validateSnippet({ id: selected, name: $("snippetName").value, kind: $("snippetKind").value, language: $("snippetLanguage").value, body: $("snippetBody").value }); }
  function edit(item) {
    selected = item.id; $("snippetName").value = item.name; $("snippetKind").value = item.kind;
    $("snippetLanguage").value = item.language; $("snippetBody").value = item.body;
    $("snippetList").value = item.id; $("snippetDelete").disabled = !items.some(value => value.id === item.id);
    $("snippetMessage").textContent = ""; dirty = false;
  }
  const mayDiscard = () => !saving && (!dirty || window.confirm("Discard unsaved snippet changes?"));
  function render() {
    $("snippetList").replaceChildren(...items.map(item => new Option(`${item.kind === "template" ? "Template" : "Snippet"} · ${item.name}`, item.id)));
    $("snippetList").value = selected;
  }
  async function save() {
    if (saving) throw new Error("Finish saving this snippet first.");
    const item = read(), next = items.filter(value => value.id !== item.id).concat(item);
    if (next.length > 100) throw new Error("Keep at most 100 snippets and templates.");
    saving = true;
    dialog.querySelectorAll("button,input,select,textarea").forEach(element => element.disabled = true);
    try { await store.saveSnippets({ version: 1, items: next }); items = next; dirty = false; render(); edit(item); return item; }
    finally { saving = false; dialog.querySelectorAll("button,input,select,textarea").forEach(element => element.disabled = false); $("snippetDelete").disabled = !items.some(value => value.id === selected); }
  }
  for (const id of ["snippetName", "snippetKind", "snippetLanguage", "snippetBody"]) $(id).addEventListener("input", () => { dirty = true; });
  $("snippetList").onchange = () => { const item = items.find(value => value.id === $("snippetList").value); if (mayDiscard() && item) edit(item); else $("snippetList").value = selected; };
  $("snippetNew").onclick = () => { if (mayDiscard()) edit({ id: crypto.randomUUID(), name: "", kind: "snippet", language: "markdown", body: "" }); };
  $("snippetSave").onclick = () => save().catch(fail);
  $("snippetInsert").onclick = async () => { try { const item = await save(); dialog.close(); await onInsert(item); } catch (error) { if (dialog.open) fail(error); else onError(error); } };
  $("snippetDelete").onclick = async () => {
    if (!window.confirm("Delete this snippet or template?")) return;
    try { const next = items.filter(item => item.id !== selected); await store.saveSnippets({ version: 1, items: next }); items = next; render(); edit(items[0] || { id: crypto.randomUUID(), name: "", kind: "snippet", language: "markdown", body: "" }); } catch (error) { fail(error); }
  };
  const close = () => { if (mayDiscard()) dialog.close(); };
  $("snippetClose").onclick = close; dialog.addEventListener("cancel", event => { event.preventDefault(); close(); });
  return { async open() { items = validateSnippets(await store.loadSnippets()); selected = items[0]?.id; render(); edit(items[0] || { id: crypto.randomUUID(), name: "", kind: "snippet", language: "markdown", body: "" }); dialog.showModal(); } };
}
