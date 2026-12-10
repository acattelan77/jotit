import { markdownLanguage } from "@codemirror/lang-markdown";

export const MAX_PREVIEW_CHARS = 512 * 1024;
const element = (tag, children = [], attrs = {}) => ({ tag, children, attrs });
const childrenOf = node => { const out = []; for (let child = node.firstChild; child; child = child.nextSibling) out.push(child); return out; };
const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
function textValue(value) {
  return value.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, "$1").replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, key) => {
    if (key[0] !== "#") return entities[key] ?? whole;
    const code = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "\ufffd";
  });
}
export function previewLink(value) {
  const url = textValue(value).trim();
  return /^(https?:\/\/|mailto:|#)/i.test(url) && !/[\u0000-\u0020\u007f]/.test(url) ? url : null;
}
export function previewImage(value) {
  return /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z\d+/=\r\n]+$/i.test(value) ? value : null;
}

// A DOM-shaped model, never HTML. Only fixed tags and validated attributes
// cross into the renderer; source markup cannot create executable elements.
export function markdownPreviewModel(source) {
  if (source.length > MAX_PREVIEW_CHARS) throw new Error("Preview is limited to 512 Ki characters. Your source remains editable.");
  const tree = markdownLanguage.parser.parse(source), references = new Map(), headingIds = new Map();
  const slice = node => source.slice(node.from, node.to);
  for (const node of childrenOf(tree.topNode)) if (node.name === "LinkReference") {
    const parts = childrenOf(node), label = parts.find(child => child.name === "LinkLabel"), url = parts.find(child => child.name === "URL");
    if (label && url) references.set(slice(label).replace(/^\[|\]$/g, "").toLowerCase(), slice(url));
  }
  let count = 0;
  function inline(node, depth) {
    const result = []; let position = node.from;
    const addText = value => {
      let position = 0;
      for (const match of value.matchAll(/==([^=\n]+)==/g)) {
        if (match.index > position) result.push(textValue(value.slice(position, match.index)));
        result.push(element("mark", [textValue(match[1])])); position = match.index + match[0].length;
      }
      if (position < value.length) result.push(textValue(value.slice(position)));
    };
    for (const child of childrenOf(node)) {
      addText(source.slice(position, child.from));
      if (!/^(?:HeaderMark|EmphasisMark|CodeMark|LinkMark|URL|LinkTitle|LinkLabel|ListMark|QuoteMark|TableDelimiter|StrikethroughMark|SubscriptMark|SuperscriptMark)$/.test(child.name)) {
        result.push(...render(child, depth + 1));
      }
      position = child.to;
    }
    addText(source.slice(position, node.to));
    return result;
  }
  function render(node, depth = 0) {
    if (++count > 50_000 || depth > 64) return [slice(node)];
    const name = node.name, parts = childrenOf(node);
    if (name === "LinkReference" || name === "TableDelimiter" || name === "QuoteMark" || name === "ListMark") return [];
    if (name === "FencedCode" || name === "CodeBlock") {
      const code = parts.filter(child => child.name === "CodeText");
      return [element("pre", [element("code", [code.map(slice).join("\n")])])];
    }
    if (name === "InlineCode") {
      let text = slice(node).replace(/^`+|`+$/g, "").replace(/\n/g, " ");
      if (/^ .* $/.test(text) && /[^ ]/.test(text)) text = text.slice(1, -1);
      return [element("code", [text])];
    }
    if (name === "HTMLBlock" || name === "HTMLTag" || name === "CommentBlock" || name === "ProcessingInstruction") return [slice(node)];
    if (name === "HardBreak") return [element("br")];
    if (name === "HorizontalRule") return [element("hr")];
    if (name === "Escape" || name === "Entity") return [textValue(slice(node))];
    if (name === "TaskMarker") return [element("input", [], { type: "checkbox", disabled: "", ...(slice(node).toLowerCase().includes("x") && { checked: "" }) }), " "];
    if (name === "Link" || name === "Image" || name === "Autolink") {
      const urlPart = parts.find(child => child.name === "URL"), labelPart = parts.find(child => child.name === "LinkLabel");
      const rawLabel = slice(node).match(/^!?\[([^\]]*)\]/)?.[1] || "";
      let url = urlPart ? slice(urlPart) : references.get((labelPart ? slice(labelPart).replace(/^\[|\]$/g, "") : rawLabel).toLowerCase()) || "";
      if (name === "Autolink") url = slice(node).slice(1, -1);
      if (name === "Autolink" && /^[^:]+@/.test(url)) url = `mailto:${url}`;
      const label = name === "Autolink" ? [slice(node).slice(1, -1)] : inline(node, depth);
      if (name === "Image") {
        const local = previewImage(url);
        if (local) return [element("img", [], { src: local, alt: textValue(rawLabel) })];
        return [element("span", [`Image: ${textValue(rawLabel) || "attachment"}${url ? ` (${url})` : ""}`], { class: "preview-image-placeholder" })];
      }
      const href = previewLink(url);
      return [element(href ? "a" : "span", label.length ? label : [textValue(rawLabel)], href ? { href } : {})];
    }
    const heading = /^(?:ATXHeading|SetextHeading)([1-6])$/.exec(name);
    if (heading) {
      const content = inline(node, depth);
      if (typeof content[0] === "string") content[0] = content[0].trimStart();
      if (typeof content.at(-1) === "string") content[content.length - 1] = content.at(-1).trimEnd();
      const slug = slice(node).replace(/^#+\s*|\s*#+$/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "section";
      const number = headingIds.get(slug) || 0; headingIds.set(slug, number + 1);
      return [element(`h${heading[1]}`, content, { id: number ? `${slug}-${number}` : slug })];
    }
    const tags = { Document: "div", Paragraph: "p", BulletList: "ul", OrderedList: "ol", ListItem: "li", Blockquote: "blockquote", Emphasis: "em", StrongEmphasis: "strong", Strikethrough: "del", Subscript: "sub", Superscript: "sup", Table: "table", TableRow: "tr", Task: "span" };
    if (name === "TableHeader") return [element("thead", [element("tr", parts.filter(child => child.name === "TableCell").flatMap(child => render(child, depth + 1)))])];
    if (name === "TableCell") return [element(node.parent?.name === "TableHeader" ? "th" : "td", inline(node, depth))];
    const tag = tags[name];
    if (tag) {
      const isInline = /^(?:Paragraph|Emphasis|StrongEmphasis|Strikethrough|Subscript|Superscript|Task)$/.test(name);
      let content = isInline ? inline(node, depth) : parts.flatMap(child => render(child, depth + 1));
      if (name === "ListItem") content = parts.filter(child => child.name !== "ListMark").flatMap(child => render(child, depth + 1));
      return [element(tag, content, name === "OrderedList" ? { start: /^\d+/.exec(slice(node))?.[0] || "1" } : {})];
    }
    return [textValue(slice(node))];
  }
  return render(tree.topNode)[0];
}

export function renderMarkdownPreview(parent, source) {
  const model = markdownPreviewModel(source), document = parent.ownerDocument;
  const build = value => {
    if (typeof value === "string") return document.createTextNode(value);
    const node = document.createElement(value.tag);
    for (const [name, content] of Object.entries(value.attrs)) node.setAttribute(name, content);
    node.append(...value.children.map(build));
    return node;
  };
  parent.replaceChildren(build(model));
}
