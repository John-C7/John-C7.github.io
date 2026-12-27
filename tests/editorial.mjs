// How the page is worded. These run on pull requests only (npm run test:editorial), because new facts from
// Portfolio could trip them, and that should not hold up publishing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { finding, page } from "../src/page.mjs";

const facts = JSON.parse(readFileSync(new URL("../facts.json", import.meta.url)));
const html = page(facts, "");

/** The words between the tags, read in one pass. Scripts and styles are left out whole. */
function words(source) {
  const out = [];
  let hidden = "";
  for (let at = 0; at < source.length; ) {
    const open = source.indexOf("<", at);
    if (open < 0) {
      out.push(source.slice(at));
      break;
    }
    if (!hidden) out.push(source.slice(at, open));
    const close = source.indexOf(">", open);
    const name = source.slice(open + 1, close).split(" ")[0].toLowerCase();
    if (hidden) hidden = name === `/${hidden}` ? "" : hidden;
    else if (name === "script" || name === "style") hidden = name;
    at = hidden && name !== hidden ? open + 1 : close + 1;
  }
  return out.join(" ");
}

test("the words are found without the code around them", () => {
  assert.equal(words('<p>one</p><script>if (a < b) c("two")</script><b class="x">three</b>').split(/\s+/).filter(Boolean).join(" "), "one three");
  assert.ok(words(html).includes("What happens to one line of handwriting"));
});

test("no emoji and no exclamation marks reach the page", () => {
  assert.doesNotMatch(words(html), /\p{Extended_Pictographic}|!/u);
});

test("proofgate is shown as private and not built yet", () => {
  const row = html.split("<article").find((part) => part.includes("<h3>proofgate</h3>"));
  assert.match(row, /Private/);
  assert.match(row, /No code yet/);
});

test("the results heading states the finding, not only the caption", () => {
  assert.notEqual(finding(facts.ocr.table), facts.ocr.table.caption);
});

test("public projects link to their code", () => {
  for (const p of facts.projects) assert.equal(p.links.length > 0, p.visibility === "public", p.title);
});
