// How the page is worded. These run on pull requests only (npm run test:editorial), because new facts from
// Portfolio could trip them, and that should not hold up publishing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { page } from "../src/page.mjs";

const facts = JSON.parse(readFileSync(new URL("../facts.json", import.meta.url)));
const html = page(facts, "", readFileSync(new URL("../lean/Band.lean", import.meta.url), "utf8"));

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
  assert.ok(words(html).includes("Proving a rule"));
});

test("no emoji and no exclamation marks reach the page", () => {
  // Without the Lean file, whose first comment opens with "/-!".
  assert.doesNotMatch(words(page(facts, "")), /\p{Extended_Pictographic}|!/u);
});

test("proofgate is shown as private, with what works and what is still a design", () => {
  const row = html.split("<article").find((part) => part.includes("<h3>proofgate "));
  assert.match(row, />private</);
  assert.match(row, /made-up exchange/);
  assert.match(row, /still a design/);
});

test("public projects link to their code", () => {
  for (const p of facts.projects) assert.equal(p.links.length > 0, p.visibility === "public", p.title);
});
