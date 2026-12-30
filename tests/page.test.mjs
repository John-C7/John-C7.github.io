import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLANK, collapse, layOut } from "../src/ctc.js";
import { from, stops } from "../src/stops.js";
import { at, bibtex, byMonth, code, jsonLd, page, SITE } from "../src/page.mjs";

// The facts change without a commit here, and these tests stand between them and the published page. So what is
// asked of the real facts holds for any facts, and exact values come from the made-up ones.
const facts = JSON.parse(readFileSync(new URL("../facts.json", import.meta.url)));
const lean = readFileSync(new URL("../lean/Band.lean", import.meta.url), "utf8");
const html = page(facts, "", lean, new Date("2026-12-27T12:00:00Z"));

test("reading merges repeats, drops blanks and keeps doubles a blank apart", () => {
  assert.equal(collapse(["h", "h", BLANK, "i", "i"]), "hi");
  assert.equal(collapse(["l", BLANK, "l"]), "ll");
  assert.equal(collapse(["l", "l"]), "l");
  assert.equal(collapse([]), "");
});

test("every laid-out line reads back as itself, whatever the letter widths", () => {
  for (const text of ["read this slowly", "still still", "aaa bbb", "  ", "John Charles JT"])
    for (const width of [0.05, 0.2, 0.4, 0.9]) assert.equal(collapse(layOut([...text].map((char) => ({ char, width }))).map((s) => s.char)), text);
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

test("each row rings the better of its two values, and says so only where TrOCR wins", () => {
  const rows = html.split("<tbody")[1].split("</tbody>")[0].split("<tr").slice(1);
  for (const [i, [, x, y]] of facts.ocr.table.rows.entries()) {
    const best = facts.ocr.table.best[i];
    assert.equal(best, parseFloat(x) < parseFloat(y) ? 1 : 2);
    assert.equal(rows[i].match(/class="best">([^<]+)/)[1], best === 1 ? x : y);
    assert.equal(rows[i].includes("TrOCR wins this one"), best === 2);
  }
});

test("the chart's scale runs from 0.1% to 40%, and nothing leaves it", () => {
  for (const [value, place] of [["0.1%", 0], ["40%", 100], ["0.18%", 9.8], ["1%", 38.4], ["28.27%", 94.2], ["0%", 0], ["0.01%", 0], ["100%", 100], ["none", 0]]) assert.equal(Number(at(value).toFixed(1)), place, value);
  for (const [, ...values] of facts.ocr.table.rows) for (const v of values) assert.ok(at(v) >= 0 && at(v) <= 100, v);
});

test("what is only planned is shown as private, with its status and no link", () => {
  for (const p of facts.planned) {
    const row = html.split("<article").find((part) => part.includes(`<h3>${p.title} `)).split("</article>")[0];
    assert.ok(row.includes(">private<") && row.includes(p.status) && !row.includes("<a "), p.title);
  }
});

test("emoji in the facts stay off the page, and the words around them stay on", () => {
  const cheerful = structuredClone(facts);
  cheerful.awards[0].title = "🥈 Second 👩🏽‍💻 place ❤️ 🇮🇳 1st";
  const out = page(cheerful, "");
  assert.ok(out.includes("<p>Second place 1st, "));
  assert.doesNotMatch(out, /\p{Extended_Pictographic}/u);
});

test("the Lean on the page is the whole of the checked file, in order", () => {
  // Reads the text between the tags, and leaves out what a summary says.
  const words = (h) => h.split("<").map((part, i) => (i === 0 ? part : part.startsWith("summary>") ? "" : part.slice(part.indexOf(">") + 1))).join("");
  const plain = (h) => words(h).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  assert.equal(plain(code(lean)), lean);
  const block = html.split('<div class="code')[1].split("</div>")[0];
  assert.equal(block.match(/class="note/g).length, 3);
  assert.equal(plain(block.replace(/<p class="note[\s\S]*?<\/p>/g, "")).replace(/^[^>]*>/, ""), lean);
  assert.doesNotMatch(lean, /\bsorry\b/);
  assert.deepEqual([...block.matchAll(/The proof, (\d+) lines/g)].map((m) => Number(m[1])), [13, 3, 7]);
  const named = [...html.split('<ol class="argument">')[1].split("</ol>")[0].matchAll(/<code>(\w+)<\/code>/g)].map((m) => m[1]);
  assert.equal(named.length, 3);
  for (const name of named) assert.ok(lean.includes(`theorem ${name} `), name);
});

test("three or more awards of one month are held together, and none is lost", () => {
  const award = (date, title) => ({ date, title, org: "Someone" });
  const groups = byMonth([award("May 2024", "a"), award("Feb 2024", "b"), award("Feb 2024", "c"), award("Feb 2024", "d"), award("Jan 2024", "e")]);
  assert.deepEqual(groups.map((g) => g.length), [1, 3, 1]);
  for (const x of facts.awards) assert.ok(html.includes(x.date) && html.includes(x.title.replace(" — ", ", ")), x.title);
});

test("every fact is on the page", () => {
  const strings = [...facts.education.flatMap((e) => [e.school, e.score]), ...facts.work.flatMap((w) => [w.company, w.role, ...w.lines]), ...facts.hackathons.map((h) => h.title), ...facts.planned.flatMap((p) => [p.blurb, p.status]), facts.ocr.more, facts.ocr.table.note];
  for (const s of strings) assert.ok(html.includes(s.replace(/&/g, "&amp;").replace(/"/g, "&quot;")), s);
});

test("turning pages stops at sections, skips no line and never moves by only a few", () => {
  const [high, end] = [800, 4300];
  const all = stops([0, 760, 1200, 1300, 4000], high, end);
  assert.deepEqual(all, [0, 736, 1200, 1936, 2672, 3408, 4000, 4300]);
  for (const [i, y] of all.entries()) if (i) assert.ok(y - all[i - 1] <= high, `${all[i - 1]} to ${y}`);
  assert.equal(from(all, 0, -1), undefined);
  assert.equal(from(all, end, 1), undefined);
  assert.equal(from(all, 1000, 1), 1200);
  assert.equal(from(all, 1000, -1), 736);
  assert.deepEqual(stops([0], 800, 0), [0]);
});

test("every pen mark has an id of its own", () => {
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(new Set(ids).size, ids.length);
});
