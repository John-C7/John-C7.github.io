// Copies the facts both sites share out of a Portfolio checkout into facts.json.
//   node scripts/facts.mjs ../Portfolio
// Only the fields named here are read, so nothing else in Portfolio can end up on this page.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const dir = resolve(process.argv[2] || "portfolio", "frontend/src/data");
const load = (file) => import(pathToFileURL(resolve(dir, file)).href);
const content = await load("content.js");
const { caseById } = await load("caseStudies.js");

const pick = (from, ...keys) => {
  for (const key of keys) if (from?.[key] === undefined) throw new Error(`Portfolio has no "${key}" where one was expected`);
  return Object.fromEntries(keys.map((key) => [key, from[key]]));
};
const ocr = caseById["ocr-llm"];

const facts = {
  person: { ...pick(content.profile, "name", "location", "email"), ...pick(content.experience[0], "role", "company") },
  links: pick(content.links, "github", "linkedin", "kaggle"),
  papers: content.research.map((r) => pick(r, "title", "venue", "detail", "date", "isoDate", "authors", "abstract", "links")),
  ocr: { ...pick(ocr, "table", "more", "links"), decisions: ocr.decisions.map((d) => pick(d, "choice", "why", "cost")) },
  projects: content.featured.filter((f) => f.id !== "ocr-llm").map((f) => pick(f, "id", "title", "kicker", "visibility", "summary", "links")),
  planned: content.drawingBoard.filter((d) => d.title === "proofgate").map((d) => pick(d, "title", "status", "blurb")),
  hackathons: content.hackathonWins.map((f) => pick(f, "title", "kicker", "summary", "links")),
  education: [pick(content.education, "school", "degree", "period", "score"), ...content.schooling.map((s) => ({ ...pick(s, "level", "school", "score"), period: s.period || "" }))],
  awards: content.achievements.map((a) => ({ ...pick(a, "date", "title", "org"), body: a.body || "" })),
  work: content.experience.map((e) => pick(e, "company", "role", "period", "lines")),
};
writeFileSync(new URL("../facts.json", import.meta.url), `${JSON.stringify(facts, null, 2)}\n`);
console.log(`facts.json: ${facts.papers.length} papers, ${facts.projects.length} projects, ${facts.awards.length} awards`);
