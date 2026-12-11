// Builds the real-text evaluation set once and freezes it in
// docs/evaluations/writing-real-text/set.json, with source URL, revision and
// licence per passage. Needs network access to en/it.wikipedia.org and
// en/it.wikivoyage.org; README passages come from the pinned packages in
// node_modules. Run: node scripts/writing-eval/build-set.mjs [--refresh]
import { readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { wikitextToMarkdown, typoFixPassage, markdownSection, leadingParagraphs, looseNotes, wikiUrl, TYPO_SUMMARIES } from "./real-text.mjs";
import { MAX_WRITING_INPUT } from "../../editor/writing-proposals.mjs";

const root = path.resolve(import.meta.dirname, "../.."), folder = path.join(root, "docs/evaluations/writing-real-text");
const output = path.join(folder, "set.json");
const sources = JSON.parse(await readFile(path.join(folder, "sources.json"), "utf8"));
if (!process.argv.includes("--refresh")) {
  try { await access(output); console.log("set.json exists; pass --refresh to rebuild it. A frozen set keeps results comparable."); process.exit(0); } catch {}
}
const CC_BY_SA = "CC BY-SA 4.0";
// Generic client name: no personal or project details go to Wikimedia.
const headers = { "User-Agent": "writing-tools-evaluation/1.0 (one-off research script)", "Api-User-Agent": "writing-tools-evaluation/1.0" };
const api = async (lang, project, params) => {
  const url = new URL(`https://${lang}.${project}.org/w/api.php`);
  for (const [key, value] of Object.entries({ format: "json", formatversion: "2", ...params })) url.searchParams.set(key, value);
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers });
    if (response.ok) return response.json();
    if (attempt === 3) throw new Error(`${url.host} answered ${response.status}`);
    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
  }
};
const contents = async (lang, project, revids) => {
  const data = await api(lang, project, { action: "query", prop: "revisions", revids: revids.join("|"), rvprop: "ids|content", rvslots: "main" });
  const map = new Map();
  for (const page of data.query?.pages || []) for (const revision of page.revisions || []) map.set(revision.revid, revision.slots.main.content);
  return map;
};

const cases = [];
const add = (entry) => {
  if (entry.input.length > MAX_WRITING_INPUT) throw new Error(`${entry.id} is longer than the tool accepts`);
  cases.push(entry);
};

// Proofread: the text before a real typo or grammar fix, with the fix as reference.
for (const [lang, titles] of Object.entries(sources.proofreadPages)) {
  let found = 0;
  for (const title of titles) {
    if (found >= sources.targets.proofread[lang]) break;
    const data = await api(lang, "wikipedia", { action: "query", prop: "revisions", titles: title, rvprop: "ids|comment|size|timestamp", rvlimit: "500" });
    const revisions = data.query?.pages?.[0]?.revisions || [];
    for (let i = 0; i < revisions.length - 1 && found < sources.targets.proofread[lang]; i++) {
      const revision = revisions[i], parent = revisions[i + 1];
      if (revision.parentid !== parent.revid || !TYPO_SUMMARIES[lang].test(revision.comment || "")) continue;
      if (Math.abs(revision.size - parent.size) > 40) continue;
      const texts = await contents(lang, "wikipedia", [parent.revid, revision.revid]);
      const passage = typoFixPassage(texts.get(parent.revid) || "", texts.get(revision.revid) || "", { lang });
      if (!passage) continue;
      found++;
      add({
        id: `${lang}-proofread-${found}`, action: "proofread", language: lang, input: passage.input, reference: passage.reference,
        diagnostics: { removed: passage.removed, added: passage.added },
        source: { url: `https://${lang}.wikipedia.org/w/index.php?diff=${revision.revid}&oldid=${parent.revid}`, page: wikiUrl(lang, "wikipedia", title), revision: parent.revid, fixedIn: revision.revid, timestamp: revision.timestamp, summary: revision.comment, licence: CC_BY_SA, attribution: `Wikipedia contributors, "${title}"`, reshaping: "Visible text of the one changed paragraph; templates, references and files removed." },
      });
      break; // one passage per page keeps the set varied
    }
  }
  if (found < sources.targets.proofread[lang]) console.warn(`Only ${found} ${lang} proofread passages; add pages to sources.json.`);
}

// Reorganize and Shorten from Wikipedia and Wikivoyage sections.
const counters = {};
const nextId = (language, action) => { const key = `${language}-${action}`; counters[key] = (counters[key] || 0) + 1; return `${key}-${counters[key]}`; };
for (const item of sources.sections) {
  const { language: lang, project, title, heading, action } = item;
  const parsed = await api(lang, project, { action: "parse", page: title, prop: "sections|revid", redirects: "1" });
  const section = parsed.parse?.sections?.find(entry => entry.line.replace(/<[^>]+>/g, "") === heading);
  if (!section) { console.warn(`No section "${heading}" in ${project} ${lang} ${title}`); continue; }
  const data = await api(lang, project, { action: "query", prop: "revisions", titles: parsed.parse.title, rvprop: "ids|content", rvslots: "main", rvsection: section.index });
  const revision = data.query.pages[0].revisions[0];
  const markdown = leadingParagraphs(wikitextToMarkdown(revision.slots.main.content, { lang, project, links: "markdown" }).replace(/^#{1,6} .*\n+/, ""), 1500);
  add({
    id: nextId(lang, action), action, language: lang, input: action === "reorganize" ? looseNotes(markdown) : markdown,
    source: { url: `https://${lang}.${project}.org/w/index.php?oldid=${revision.revid}#${encodeURIComponent(heading.replace(/ /g, "_"))}`, page: wikiUrl(lang, project, parsed.parse.title), revision: revision.revid, licence: CC_BY_SA, attribution: `${project === "wikivoyage" ? "Wikivoyage" : "Wikipedia"} contributors, "${parsed.parse.title}", section "${heading}"`, reshaping: action === "reorganize" ? "Section as Markdown with wiki links as Markdown links, first paragraphs up to 1,500 characters, then reshaped into loose notes: headings dropped, one sentence or list item per line." : "Section as Markdown with wiki links as Markdown links, first paragraphs up to 1,500 characters." },
  });
}

// README passages from the exact package versions in package-lock.json.
const lock = JSON.parse(await readFile(path.join(root, "package-lock.json"), "utf8"));
for (const item of sources.readmes) {
  const directory = path.join(root, "node_modules", item.package);
  const meta = JSON.parse(await readFile(path.join(directory, "package.json"), "utf8"));
  if (!["MIT", "Apache-2.0"].includes(meta.license)) throw new Error(`${item.package} is ${meta.license}, not MIT or Apache-2.0`);
  const version = lock.packages[`node_modules/${item.package}`]?.version;
  const markdown = leadingParagraphs(markdownSection(await readFile(path.join(directory, "README.md"), "utf8"), item.heading), 1500);
  add({
    id: nextId("en", item.action), action: item.action, language: "en", input: item.action === "reorganize" ? looseNotes(markdown) : markdown,
    source: { url: `https://www.npmjs.com/package/${item.package}/v/${version}`, package: `${item.package}@${version}`, file: "README.md", section: item.heading, licence: meta.license, attribution: `${item.package} authors`, reshaping: item.action === "reorganize" ? "README section, first paragraphs up to 1,500 characters, reshaped into loose notes: headings dropped, one sentence or list item per line; code blocks and links kept." : "README section, first paragraphs up to 1,500 characters." },
  });
}

cases.sort((a, b) => a.action.localeCompare(b.action) || a.language.localeCompare(b.language) || a.id.localeCompare(b.id, "en", { numeric: true }));
await writeFile(output, JSON.stringify({ built: new Date().toISOString().slice(0, 10), note: "Openly licensed real text. CC BY-SA 4.0 and the package licences apply to these passages only, not to the extension code.", cases }, null, 2) + "\n");
const count = action => cases.filter(entry => entry.action === action).length;
console.log(`Wrote ${cases.length} passages: ${count("proofread")} proofread, ${count("reorganize")} reorganize, ${count("shorten")} shorten.`);
