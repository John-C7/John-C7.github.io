import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BLANK, collapse, layOut, layOutOnGrid } from "../src/ctc.js";
import { at, bibtex, finding, jsonLd, page, SITE } from "../src/page.mjs";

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
  for (const p of facts.projects) assert.equal(p.links.length > 0, p.visibility === "public", p.title);
  for (const [, href] of html.matchAll(/<a href="([^"#][^"]*)"/g)) assert.match(href, /^(https:\/\/|mailto:)/);
});

test("citations are complete", () => {
  const [article, talk] = facts.papers.map(bibtex);
  assert.match(article, /^@article[\s\S]+volume = \{11\}[\s\S]+number = \{1\}/);
  assert.match(talk, /^@inproceedings[\s\S]+pages = \{11--19\}/);
  assert.doesNotMatch(jsonLd(facts), /</);
});

test("the results heading says only what the table shows", () => {
  const { table } = facts.ocr;
  const said = finding(table);
  if (said !== table.caption) {
    assert.ok(table.caption.includes(said.match(/\d+M-parameter/)[0]));
    for (const [name, a, b] of table.rows) assert.equal(parseFloat(a) < parseFloat(b), !name.endsWith("words"), name);
  }
  const worse = structuredClone(table);
  worse.rows[0][1] = "9.99%";
  assert.equal(finding(worse), table.caption);
  const better = structuredClone(table);
  better.rows[1][1] = "1.00%";
  assert.equal(finding(better), table.caption);
});

test("the chart's scale runs from 0.1% to 40% and holds every value", () => {
  assert.equal(Math.round(at("0.1%")), 0);
  assert.equal(Math.round(at("40%")), 100);
  for (const [, ...values] of facts.ocr.table.rows) for (const v of values) assert.ok(at(v) >= 0 && at(v) <= 100, v);
});

test("proofgate is shown as private and not built yet", () => {
  const row = html.match(/<h3>proofgate<\/h3>[\s\S]*?<\/article>/)[0];
  assert.match(row, /Private/);
  assert.match(row, /No code yet/);
  assert.doesNotMatch(row, /<a /);
});

test("no emoji and no exclamation marks reach the page", () => {
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]*>/g, "");
  assert.doesNotMatch(text, /\p{Extended_Pictographic}|!/u);
});
