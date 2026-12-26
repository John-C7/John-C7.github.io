import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLANK, collapse, layOut } from "../src/ctc.js";
import { bibtex, jsonLd, page, SITE } from "../src/page.mjs";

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
});

test("the page has both papers, every result and one address", () => {
  for (const p of facts.papers) assert.ok(html.includes(`<h3>${p.title}</h3>`), p.title);
  for (const row of facts.ocr.table.rows) for (const cell of row) assert.ok(html.includes(cell), cell);
  assert.equal(html.match(/rel="canonical" href="([^"]+)"/)[1], SITE);
  assert.doesNotMatch(html, /undefined|\[object|NaN/);
});

test("private projects carry no code link, and every link out is https", () => {
  for (const p of facts.projects) assert.equal(p.links.length > 0, p.visibility === "public", p.title);
  for (const [, href] of html.matchAll(/<a href="([^"#][^"]*)"/g)) assert.match(href, /^(https:\/\/|mailto:)/);
});

test("citations are complete", () => {
  const [article, talk] = facts.papers.map(bibtex);
  assert.match(article, /^@article[\s\S]+volume = \{11\}[\s\S]+number = \{1\}/);
  assert.match(talk, /^@inproceedings[\s\S]+pages = \{11--19\}/);
  assert.doesNotMatch(jsonLd(facts), /</);
});
