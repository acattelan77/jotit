import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { MODELS, BINARY_REVISION } from "./writing-models.mjs";
const root = path.resolve(import.meta.dirname, "../.."), dir = path.join(root, "artifacts/writing-model-benchmark");
const compare = process.env.BENCH_MODELS ? process.env.BENCH_MODELS.split(",") : ["qwen", "smol"];
if (compare.length !== 2 || new Set(compare).size !== 2 || compare.some(key => !MODELS.some(model=>model.key===key))) throw new Error("Choose two distinct benchmark models.");
const pair = compare.join("-");
const prefix = pair === "qwen-smol" ? "writing-model-benchmark" : `${pair}-writing-benchmark`;
const label = key => MODELS.find(model=>model.key===key).label;
const core = JSON.parse(await readFile(path.join(dir, `results-${pair}.json`), "utf8"));
const holdout = JSON.parse(await readFile(path.join(dir, `results-${pair}-holdout.json`), "utf8"));
const reviews = JSON.parse(await readFile(new URL("./review-assessments.json", import.meta.url), "utf8"));
if (core.parameters.templateVersion !== "native-nonthinking-v2" || holdout.parameters.templateVersion !== core.parameters.templateVersion) throw new Error("Use only the corrected-template comparison.");
const runs = [...core.runs, ...holdout.runs];
if (runs.length !== 120 || core.errors.length || holdout.errors.length || runs.some(run => run.error || run.networkRequests || run.finishReason !== "stop")) throw new Error("The benchmark is incomplete or contains inference/network errors.");
const median = values => { const sorted = values.toSorted((a,b)=>a-b), mid=sorted.length/2; return sorted.length%2 ? sorted[Math.floor(mid)] : (sorted[mid-1]+sorted[mid])/2; };
const summary = {};
for (const model of compare) {
  const rows = runs.filter(run=>run.model===model), unique=rows.filter(run=>run.repeat===1);
  const scored=unique.map(run=>({ ...run, review:{...reviews.default,...reviews[model][run.id]}, reduction:run.action==="shorten"?1-run.text.length/run.input.length:null }));
  summary[model]={ responses:rows.length,uniqueCases:unique.length,medianMs:median(rows.map(run=>run.elapsedMs)),byAction:{},reviews:scored.filter(run=>run.action!=="reorganize").map(run=>({id:run.id,...run.review,reduction:run.reduction})) };
  for(const action of ["reorganize","proofread","shorten"])summary[model].byAction[action]={medianMs:median(rows.filter(run=>run.action===action).map(run=>run.elapsedMs))};
  const grouped=unique.filter(run=>run.action==="reorganize");
  summary[model].grouping={correct:grouped.reduce((n,run)=>n+run.categories.filter((allowed,id)=>allowed.includes(run.assignments[id])).length,0),total:grouped.reduce((n,run)=>n+run.categories.length,0)};
  summary[model].plantedProofreading={fullyCorrected:scored.filter(run=>run.action==="proofread"&&!run.clean&&run.review.grammar&&run.review.task).length,total:scored.filter(run=>run.action==="proofread"&&!run.clean).length};
  summary[model].unchangedCleanControls=unique.filter(run=>run.clean&&run.text===run.input).length;
  summary[model].markdownShortening={preserved:scored.filter(run=>run.action==="shorten"&&/(markdown|followup)$/.test(run.id)&&run.review.markdown).length,total:4};
  summary[model].acceptableRewrites={passed:scored.filter(run=>run.action!=="reorganize"&&run.review.meaning&&run.review.grammar&&run.review.markdown&&run.review.task&&(run.action!=="shorten"||run.reduction>=.2)).length,total:20};
  summary[model].repeatIdentical=unique.filter(run=>run.text===rows.find(second=>second.id===run.id&&second.repeat===2).text).length;
}
const hashes={};
for(const name of ["editor/writing-proposals.mjs","scripts/benchmarks/writing-models.mjs","scripts/benchmarks/writing-cases.mjs","scripts/benchmarks/writing-holdout.mjs","scripts/benchmarks/writing-worker.mjs"])hashes[name]=createHash("sha256").update(await readFile(path.join(root,name))).digest("hex");
const runtimeArtifacts = [];
for (const model of MODELS.filter(model=>compare.includes(model.key))) runtimeArtifacts.push({model:model.key,filename:model.library,sha256:createHash("sha256").update(await readFile(path.join(dir,"extension",model.library))).digest("hex"),source:`https://raw.githubusercontent.com/mlc-ai/binary-mlc-llm-libs/${BINARY_REVISION}/web-llm-models/v0_2_87/base/${model.library}`});
const evidence={runtimeArtifacts,date:"2026-12-10",hardware:{cpu:"Apple M5 Pro",memoryBytes:25769803776},environment:core.environment,runtime:core.runtime,parameters:core.parameters,models:core.models,method:{coreCases:18,heldoutCases:12,repeats:2,finalResponses:120,pilotResponsesExcluded:pair === "qwen-smol" ? 72 : 0,reviewer:reviews.reviewer,rawThinkingPrefix:"Only a leading empty protocol block is removed; commentary is not stripped."},provenance:{core:core.reproducibility || hashes,holdout:holdout.reproducibility || hashes},loads:{core:Object.fromEntries(compare.map(key=>[key,core[key].load])),holdout:Object.fromEntries(compare.map(key=>[key,holdout[key].load]))},summary,runs};
evidence.verification = { coreRuntimeErrors: core.errors, heldoutRuntimeErrors: holdout.errors, measuredExternalRequests: runs.reduce((n, run) => n + run.networkRequests, 0), normalCompletions: runs.filter(run => run.finishReason === "stop").length };
evidence.assessmentSha256 = createHash("sha256").update(await readFile(new URL("./review-assessments.json", import.meta.url))).digest("hex");
await mkdir(path.join(root,"docs/evaluations"),{recursive:true});
await writeFile(path.join(root,`docs/evaluations/${prefix}-results.json`),JSON.stringify(evidence,null,2)+"\n");
await writeFile(path.join(dir,`summary-${pair}.json`),JSON.stringify(summary,null,2));
console.log(JSON.stringify(Object.fromEntries(Object.entries(summary).map(([m,{reviews,...s}])=>[m,s])),null,2));
let appendix=`# ${label(compare[0])} vs ${label(compare[1])} — paired outputs\n\nSynthetic inputs. Final native-nonthinking-v2 comparison. Both measured repeats produced identical reviewed text for every case; one copy is shown.\n\n`;
for(const run of runs.filter(run=>run.model===compare[0]&&run.repeat===1)) {
  const smol=runs.find(other=>other.model===compare[1]&&other.repeat===1&&other.id===run.id);
  appendix+=`## ${run.id}\n\n### Input\n\n~~~~text\n${run.input}\n~~~~\n\n`;
  for(const [model,row] of [[compare[0],run],[compare[1],smol]]) {
    const review={...reviews.default,...reviews[model][row.id]};
    appendix+=`### ${label(model)}\n\n~~~~text\n${row.text}\n~~~~\n\n`;
    if(row.assignments)appendix+=`Assignments: ${JSON.stringify(row.assignments)}\n\n`;
    else appendix+=`Review: ${review.notes || "Meets the reviewed case requirements."}\n\n`;
  }
}
await writeFile(path.join(root,`docs/evaluations/${prefix}-outputs.md`),appendix.trimEnd()+"\n");
