import { markdownLanguage } from "@codemirror/lang-markdown";

const children = node => { const out = []; for (let child = node.firstChild; child; child = child.nextSibling) out.push(child); return out; };
const destination = value => value.replace(/^<|>$/g, "").replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, "$1");
const reference = value => value.replace(/^\[|\]$/g, "").trim().replace(/\s+/g, " ").toLowerCase();

// Parse Markdown rather than matching link/fence-shaped text inside code. Counts
// matter: retaining one of two equal links or code blocks still loses content.
function inventory(source) {
  source = source.replace(/\r\n?/g, "\n");
  const tree = markdownLanguage.parser.parse(source), refs = new Map(), items = new Map();
  const text = node => source.slice(node.from, node.to);
  const add = (kind, value) => { const key = JSON.stringify([kind, value]); items.set(key, (items.get(key) || 0) + 1); };
  tree.iterate({ enter(node) {
    if (node.name !== "LinkReference") return;
    const parts = children(node.node), label = parts.find(p => p.name === "LinkLabel"), url = parts.find(p => p.name === "URL");
    if (label && url && !refs.has(reference(text(label)))) refs.set(reference(text(label)), destination(text(url)));
  } });
  tree.iterate({ enter(node) {
    const parts = children(node.node);
    if (node.name === "FencedCode" || node.name === "CodeBlock") {
      const code = parts.filter(p => p.name === "CodeText");
      // CodeText excludes Markdown container indentation. Keep literal code and
      // blank lines, so moving a block into a list does not change its payload.
      let body = "";
      for (const [i, part] of code.entries()) {
        if (i) body += source.slice(code[i - 1].to, part.from).replace(/[^\n]/g, "");
        body += text(part);
      }
      const info = parts.find(p => p.name === "CodeInfo");
      add("block", [node.name, info ? text(info).trim() : "", body, parts.filter(p => p.name === "CodeMark").length]);
      return false;
    }
    if (node.name === "InlineCode") { add("inline", text(node)); return false; }
    if (!["Link", "Image", "Autolink"].includes(node.name)) return;
    const url = parts.find(p => p.name === "URL"), label = parts.find(p => p.name === "LinkLabel");
    let target;
    if (url) target = destination(text(url));
    else if (parts.some(p => p.name === "LinkMark" && text(p) === "(")) target = "";
    else {
      const close = parts.find(p => p.name === "LinkMark" && text(p) === "]");
      const visibleLabel = close ? source.slice(parts[0].to, close.from) : "";
      target = refs.get(reference(label && text(label) !== "[]" ? text(label) : visibleLabel));
    }
    if (target !== undefined) {
      if (node.name === "Autolink" && /^[^:]+@/.test(target)) target = "mailto:" + target;
      add(node.name === "Image" ? "image" : "link", target);
    }
  } });
  return items;
}

export function writingPreservationIssues(target, proposed) {
  // Use the entire document to resolve reference definitions outside a selection
  // and detect partial edits that break a surrounding link or code block.
  const before = inventory(target.documentText);
  const after = inventory(target.documentText.slice(0, target.from) + proposed + target.documentText.slice(target.to));
  const missing = new Set();
  for (const [key, count] of before) if ((after.get(key) || 0) < count) missing.add(JSON.parse(key)[0]);
  const issues = [];
  if (missing.has("link") || missing.has("image")) issues.push("Markdown links or images were removed or their destinations changed.");
  if (missing.has("block")) issues.push("Code blocks were removed or changed, including their language, contents or closing fence.");
  if (missing.has("inline")) issues.push("Inline code was removed or changed.");
  return issues;
}
