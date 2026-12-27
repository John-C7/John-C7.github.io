import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLANK, collapse, layOut, layOutOnGrid } from "../src/ctc.js";
import { at, bibtex, finding, jsonLd, page, SITE } from "../src/page.mjs";

// The facts change without a commit here, and these tests stand between them and the published page. So what is
// asked of the real facts holds for any facts, and exact values come from the made-up ones.
const facts = JSON.parse(readFileSync(new URL("../facts.json", import.meta.url)));
const html = page(facts, "");

test("reading merges repeats, drops blanks and keeps doubles a blank apart", () => {
  assert.equal(collapse(["h", "h", BLANK, "i", "i"]), "hi");
  assert.equal(collapse(["l", BLANK, "l"]), "ll");
  assert.equal(collapse(["l", "l"]), "l");
  assert.equal(collapse([]), "");
});

test("every laid-out line reads back as itself, whatever the letter widths", () => {
  for (const text of ["read this slowly", "still still", "aaa bbb", "  ", "John Charles JT"])
    for (const width of [3, 14, 40, 90]) assert.equal(collapse(layOut([...text].map((char) => ({ char, width }))).map((s) => s.char)), text);
  for (const wide of [40, 300, 311]) {
    const steps = layOutOnGrid([..."still still"].map((char, i) => ({ char, x: (i * wide) / 11 })), wide);
    assert.equal(collapse(steps.map((s) => s.char)), "still still");
    assert.ok(steps.every((s, i) => s.x === i * 4), "every step is a 4 pixel slice");
  }
});

test("the page has both papers, every result and one address", () => {
  for (const p of facts.papers) assert.ok(html.includes(`<h3>${p.title}</h3>`), p.title);
  for (const row of facts.ocr.table.rows) for (const cell of row) assert.ok(html.includes(cell), cell);
  assert.equal(html.match(/rel="canonical" href="([^"]+)"/)[1], SITE);
  assert.doesNotMatch(html, /undefined|\[object|NaN/);
});

test("private projects carry no code link, and every link out is https", () => {
  for (const p of facts.projects) if (p.visibility !== "public") assert.equal(p.links.length, 0, p.title);
  const hrefs = [...html.matchAll(/<a [^>]*href="([^"#][^"]*)"/g)].map(([, href]) => href);
  assert.ok(hrefs.length > facts.papers.length);
  for (const href of hrefs) assert.match(href, /^(https:\/\/|mailto:)/);
});

const paper = (more) => ({ title: "A made-up title", authors: "Dr. Ada Example, Ben Sample", links: [{ href: "https://example.com/1" }], ...more });
test("citations are complete", () => {
  const article = bibtex(paper({ venue: "Journal of Examples, MAT Journals", detail: "Vol. 11, Issue 1", isoDate: "2025-01" }));
  assert.match(article, /^@article[\s\S]+journal = \{Journal of Examples\}[\s\S]+volume = \{11\}[\s\S]+number = \{1\}/);
  assert.match(article, /author = \{\{Ada Example\} and \{Ben Sample\}\}/);
  assert.match(bibtex(paper({ venue: "Example Conference", detail: "Somewhere · pp. 11–19", isoDate: "2025-05" })), /^@inproceedings[\s\S]+pages = \{11--19\}/);
  for (const p of facts.papers) assert.ok(bibtex(p).includes(`title = {{${p.title}}}`), p.title);
  assert.doesNotMatch(jsonLd(facts), /</);
});

test("the results heading says only what the table shows", () => {
  const rows = [["IAM, 10 lines, characters", "4.00%", "5.00%"], ["IAM, 10 lines, words", "16.00%", "13.00%"], ["Other, 5 lines, characters", "0.20%", "28.00%"]];
  const table = { caption: "Ours against a 9M-parameter TrOCR.", rows };
  assert.equal(finding(table), "Fewer wrong characters than a 9M-parameter TrOCR on every set. More wrong words on IAM.");
  for (const [row, col, value] of [[0, 1, "9.99%"], [1, 1, "1.00%"], [2, 2, "0.10%"]]) {
    const changed = structuredClone(table);
    changed.rows[row][col] = value;
    assert.equal(finding(changed), table.caption);
  }
  const { table: real } = facts.ocr;
  if (finding(real) !== real.caption) for (const [name, a, b] of real.rows) assert.equal(parseFloat(a) < parseFloat(b), !name.endsWith("words"), name);
});

test("the chart's scale runs from 0.1% to 40%, and nothing leaves it", () => {
  for (const [value, place] of [["0.1%", 0], ["40%", 100], ["0.18%", 9.8], ["1%", 38.4], ["28.27%", 94.2], ["0%", 0], ["0.01%", 0], ["100%", 100], ["none", 0]]) assert.equal(Number(at(value).toFixed(1)), place, value);
  for (const [, ...values] of facts.ocr.table.rows) for (const v of values) assert.ok(at(v) >= 0 && at(v) <= 100, v);
});

test("what is only planned is shown as private, with its status and no link", () => {
  for (const p of facts.planned) {
    const row = html.split("<article").find((part) => part.includes(`<h3>${p.title}</h3>`)).split("</article>")[0];
    assert.ok(row.includes("Private") && row.includes(p.status) && !row.includes("<a "), p.title);
  }
});

test("emoji in the facts stay off the page, and the words around them stay on", () => {
  const cheerful = structuredClone(facts);
  cheerful.awards[0].title = "🥈 Second 👩🏽‍💻 place ❤️ 🇮🇳 1st";
  const out = page(cheerful, "");
  assert.ok(out.includes("<h3>Second place 1st</h3>"));
  assert.doesNotMatch(out, /\p{Extended_Pictographic}/u);
});

test("the story names the model that the results name", () => {
  const other = structuredClone(facts);
  other.ocr.table.head[1] = "Another model";
  assert.match(page(other, ""), /<p>Another model slides along the ink/);
  assert.match(page(other, ""), /data-model="Another model"/);
});
