import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { wikitextToMarkdown, typoFixPassage, markdownSection, leadingParagraphs, looseNotes, TYPO_SUMMARIES } from "../scripts/writing-eval/real-text.mjs";
import { scoreCase, verdicts } from "../scripts/writing-eval/score.mjs";

const prose = "The colosseum is an oval amphitheatre in the centre of the city of Rome, Italy. It is the largest ancient amphiteatre ever built, and is still the largest standing amphitheatre in the world today, despite it's age and the many earthquakes that hit the area.";

test("wikitext becomes the visible text, or Markdown with links", () => {
  const wiki = "The [[Colosseum|colosseum]] stands{{sfn|Smith|2001}} in [[Rome]].<ref>Note</ref>[[File:A.jpg|thumb|The [[Colosseum]]]] ''Italic'' and '''bold'''.\n\n== History ==\n* item [https://example.org ext]\n# step";
  assert.equal(wikitextToMarkdown(wiki), "The colosseum stands in Rome. *Italic* and **bold**.\n\n## History\n- item ext\n1. step");
  assert.match(wikitextToMarkdown(wiki, { links: "markdown", lang: "it", project: "wikivoyage" }), /\[Rome\]\(https:\/\/it\.wikivoyage\.org\/wiki\/Rome\)/);
  assert.match(wikitextToMarkdown(wiki, { links: "markdown" }), /\[ext\]\(https:\/\/example\.org\)/);
});

test("a real typo fix is one prose paragraph with a few changed words, not numbers", () => {
  const fixed = prose.replace("amphiteatre", "amphitheatre").replace("it's", "its");
  const passage = typoFixPassage(`Intro para that is short.\n\n${prose}`, `Intro para that is short.\n\n${fixed}`);
  assert.deepEqual([passage.input, passage.reference, passage.removed, passage.added], [prose, fixed, ["amphiteatre", "it's"], ["amphitheatre", "its"]]);
  assert.equal(typoFixPassage(prose, prose), null, "no change");
  assert.equal(typoFixPassage(prose, prose.replace("Rome, Italy", "Rome, 1999")), null, "numbers are factual edits");
  assert.equal(typoFixPassage(prose, prose.replace("the many earthquakes that hit the area", "wars, fires and the many earthquakes")), null, "rewrites are not typo fixes");
  assert.equal(typoFixPassage(`${prose}\n\nOther.`, `${prose}`), null, "paragraph count changed");
  assert.ok(TYPO_SUMMARIES.en.test("fix typo")); assert.ok(TYPO_SUMMARIES.it.test("corretto refuso")); assert.ok(!TYPO_SUMMARIES.en.test("Added history section"));
});

test("README sections keep code blocks whole and become loose notes for Reorganize", () => {
  const readme = "# Lib\n\nIntro.\n\n## Use\n\nFirst point. Second point with [link](https://e.org).\n\n- item one\n- item two\n\n```js\nconst a = 1;\n\nconst b = 2;\n```\n\n### Deeper\n\nMore.\n\n## Next\n\nOther.";
  const section = markdownSection(readme, "Use");
  assert.ok(section.startsWith("First point.") && section.includes("More.") && !section.includes("Other."));
  assert.throws(() => markdownSection(readme, "Missing"), /not found/);
  const limited = leadingParagraphs(section, 120);
  assert.ok(!limited.includes("```") || /```js[\s\S]*```/.test(limited), "never cuts a fence");
  assert.equal(looseNotes(section), "First point.\n\nSecond point with [link](https://e.org).\n\nitem one\n\nitem two\n\n```js\nconst a = 1;\n\nconst b = 2;\n```\n\nMore.");
});

test("scoring: exact fixes pass, lost links fail, manual review decides the rest", () => {
  const proof = { id: "en-proofread-1", action: "proofread", language: "en", input: prose, reference: prose.replace("amphiteatre", "amphitheatre") };
  assert.equal(scoreCase(proof, { text: proof.reference }).pass, true);
  const partial = scoreCase(proof, { text: prose });
  assert.deepEqual([partial.pass, partial.unchanged, partial.decided], [false, true, false]);
  assert.equal(scoreCase(proof, { text: prose }, { acceptable: false }).decided, true);
  const short = { id: "en-shorten-1", action: "shorten", language: "en", input: "Use [the guide](https://e.org/g) before you start, because it explains everything you will need to know." };
  assert.equal(scoreCase(short, { text: "Read the guide first." }, { acceptable: true }).pass, false, "lost link");
  assert.equal(scoreCase(short, { text: "Read [the guide](https://e.org/g) first." }, { acceptable: true }).pass, true);
  assert.equal(scoreCase(short, { text: short.input }, { acceptable: true }).pass, false, "not shorter");
  const all = [scoreCase(proof, { text: proof.reference }), scoreCase(short, { text: "x" })];
  const result = verdicts(all);
  assert.equal(result.proofread.status, "featured");
  assert.equal(result.shorten.status, "experimental", "a lost link decides the case");
  assert.equal(result.reorganize.status, "pending", "no cases yet");
});

test("sources describe 24 to 30 passages and only open licences", () => {
  const sources = JSON.parse(readFileSync(new URL("../docs/evaluations/writing-real-text/sources.json", import.meta.url), "utf8"));
  const total = Object.values(sources.targets).flatMap(Object.values).reduce((a, b) => a + b, 0);
  assert.ok(total >= 24 && total <= 30, `${total} passages`);
  for (const action of ["reorganize", "shorten"]) for (const language of ["en", "it"]) {
    const planned = sources.sections.filter(item => item.action === action && item.language === language).length + (language === "en" ? sources.readmes.filter(item => item.action === action).length : 0);
    assert.equal(planned, sources.targets[action][language], `${action} ${language}`);
  }
  for (const item of sources.readmes) {
    const license = JSON.parse(readFileSync(new URL(`../node_modules/${item.package}/package.json`, import.meta.url), "utf8")).license;
    assert.ok(["MIT", "Apache-2.0"].includes(license), `${item.package}: ${license}`);
  }
});
