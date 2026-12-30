// facts.json in, one HTML page out.
import { DEMO, HIGH, describe, scene } from "./graph.js";
import { tell, verdict } from "./band.js";
import { lineHtml, setLine } from "./line.js";
import { arrow, brace, cross, dot, mark, ring, tick, underline } from "./marks.js";
import { write } from "./pen.js";

export const SITE = "https://john-c7.github.io/";
export const PORTFOLIO = "https://john-charles.vercel.app/";

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The page has no emoji, whatever the facts bring. */
const EMOJI = /(?![©®™])\p{Extended_Pictographic}[\uFE0F\u20E3\u{1F3FB}-\u{1F3FF}]*(\u200D\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*)*\s?|[\u{1F1E6}-\u{1F1FF}]{2}\s?/gu;
const plain = (facts) => JSON.parse(JSON.stringify(facts), (_, v) => (typeof v === "string" ? v.replace(EMOJI, "") : v));
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;
const each = (items, fn) => items.map(fn).join("\n");

const people = (authors) => authors.split(", ");
/** Names go in whole braces, so BibTeX never guesses which part is the surname. */
export function bibtex(p) {
  const [year, month] = p.isoDate.split("-");
  const conference = /conference|proceedings/i.test(p.venue);
  const vol = p.detail.match(/Vol\. (\d+)/)?.[1];
  const issue = p.detail.match(/Issue (\d+)/)?.[1];
  const pages = p.detail.match(/pp\. ([\d–-]+)/)?.[1]?.replace("–", "--");
  const fields = {
    title: `{${p.title}}`,
    author: people(p.authors).map((a) => `{${a.replace(/^Dr\. /, "")}}`).join(" and "),
    [conference ? "booktitle" : "journal"]: p.venue.replace(/ — .*|, MAT Journals$/, ""),
    volume: vol, number: issue, pages, year, month: String(Number(month)), url: p.links[0].href,
  };
  const body = Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(",\n");
  return `@${conference ? "inproceedings" : "article"}{nandihal${year}${conference ? "implementation" : "comprehensive"},\n${body}\n}`;
}

export function jsonLd(f) {
  const me = {
    "@type": "Person", "@id": `${SITE}#me`, name: f.person.name, jobTitle: f.person.role, url: SITE, image: `${SITE}og.png`,
    worksFor: { "@type": "Organization", name: f.person.company }, alumniOf: f.education[0].school,
    knowsAbout: ["Handwriting recognition", "Optical character recognition", "Connectionist temporal classification"],
    sameAs: [PORTFOLIO, f.links.github, f.links.linkedin],
  };
  const papers = f.papers.map((p) => ({
    "@type": "ScholarlyArticle", headline: p.title, datePublished: p.isoDate, isPartOf: p.venue, url: p.links[0].href,
    author: people(p.authors).map((name) => (name === f.person.name ? { "@id": me["@id"] } : { "@type": "Person", name })),
  }));
  // "<" is escaped so no string in the facts can close the script tag.
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "ProfilePage", url: SITE, mainEntity: { "@id": me["@id"] } }, me, ...papers] }).replace(/</g, "\\u003c");
}

// Error rates here run from 0.18% to 28%, so the plot's scale is logarithmic, from 0.1% to 40%. Anything outside stands at its end.
export const at = (v) => Math.min(100, Math.max(0, ((Math.log10(parseFloat(v)) + 1) / (Math.log10(40) + 1)) * 100 || 0));
const near = (v) => Number(v.toFixed(1));

const KEYWORDS = /\b(structure|where|def|instance|inductive|theorem|if|then|else|by|fun|match|with|cases|intro|exact|refine|simp only|by_cases|induction)\b/g;
/** Lean in two inks. Every line is a block of its own, so a long one can wrap with its second half set in. */
function codeLine(line) {
  const text = esc(line);
  const inked = /^\/-/.test(line) ? `<span class="soft">${text}</span>` : text.replace(KEYWORDS, "<b>$1</b>");
  return `<span class="ln">${inked}\n</span>`;
}
const codeBlock = (lines) => (lines.length ? `<pre>${lines.map(codeLine).join("")}</pre>` : "");

/** The checked file, whole and in order: longer proofs folded, and `notes` as [start of a line, words] beside theirs. */
export function code(source, notes = [], note = (words) => words) {
  const lines = source.trimEnd().split("\n");
  let [out, open] = ["", []];
  const flush = () => {
    out += codeBlock(open);
    open = [];
  };
  for (let i = 0; i < lines.length; i++) {
    open.push(lines[i]);
    const words = notes.find(([start]) => lines[i].startsWith(start))?.[1];
    if (words) {
      flush();
      out += note(words);
    }
    if (/^theorem .*:= by$/.test(lines[i])) {
      let end = i + 1;
      while (lines[end]?.trim()) end++;
      if (end - i < 4) continue;
      flush();
      out += `<details><summary>The proof, ${end - i - 1} lines</summary>${codeBlock(lines.slice(i + 1, end))}</details>`;
      i = end - 1;
    }
  }
  flush();
  return out;
}

/** Awards from the same month stand together, so that a brace can hold three or more of them. */
export const byMonth = (awards) => awards.reduce((all, x) => {
  if (all.at(-1)?.[0].date === x.date) all.at(-1).push(x);
  else all.push([x]);
  return all;
}, []);

const row = (id, name, body, under) => `<section class="row" id="${id}" aria-labelledby="${id}-h">
<header><h2 id="${id}-h">${name}${under}</h2></header>
<div class="body">
${body}
</div>
</section>`;

/** Small marks beside the contact links, drawn in the colour of the text. */
const ICONS = {
  Email: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M2 4.5h20v15H2zl10 8 10-8"/>',
  LinkedIn: '<path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/>',
  GitHub: '<path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/>',
};
const reach = (kind, items) => `<nav class="reach ${kind}" aria-label="Get in touch"><ul>${items.map(([name, href]) => `<li><a href="${esc(href)}"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONS[name]}</svg>${name}</a></li>`).join("")}</ul></nav>`;

const LINE = "read this slowly";
const COUNT = ["", "", "", "three", "four", "five", "six"];

export function page(facts, css, lean = "", date = new Date()) {
  const f = plain(facts);
  const { person, links, ocr } = f;
  let marks = 0;
  /** Every mark on the page has its own seed, so no two are the same. */
  const pen = (shape, w, h, kind) => mark(shape(w, h, ++marks), w, h, kind, `m${marks}`);
  const still = (shape, size, kind) => mark(shape(size, ++marks), size, size, kind);
  const note = (words, up = 1, kind = "") => `<p class="note ${kind}" style="--up:${up}">${pen(arrow, 40, 20, "arrow")}${esc(words)}</p>`;

  const repo = ocr.links.find((l) => l.kind === "github").href;
  const authors = (list) => people(list).map((a) => (a === person.name ? `<b class="name me">${esc(a)}${pen(underline, 130, 8, "under")}</b>` : `<span class="name">${esc(a)}</span>`)).join(", ");
  const description = "John Charles JT researches handwriting recognition: two published papers, measured results for a compact model, and the systems built around them.";

  const line = setLine(LINE, (char) => write(char).width);

  const papers = each(f.papers.map((p, i) => ({ ...p, n: i + 1 })), (p) => `<article class="item">
<h3>${esc(p.title)}</h3>
<p>${authors(p.authors)}</p>
<p class="soft"><i>${esc(p.venue.replace(" — ", ", "))}</i>. ${esc(p.detail)}. ${esc(p.date)}.</p>
<p class="gap">${esc(p.abstract)}</p>
${/\bCER\b/.test(p.abstract) && /\bWER\b/.test(p.abstract) ? note("CER counts wrong characters, WER wrong words", 2) : ""}
<p class="links">${each(p.links, (l) => `<a href="${esc(l.href)}">${esc(l.label)}<span class="sr">: ${esc(p.title)}</span></a>`)}</p>
<details><summary>Cite<span class="sr"> ${esc(p.title)}</span></summary><pre class="cite" tabindex="0" role="region" aria-label="BibTeX for paper ${p.n}">${esc(bibtex(p))}</pre><button data-copy hidden>Copy BibTeX</button></details>
</article>`);

  const [, a, b] = ocr.table.head;
  const key = (cls) => still(cls === "a" ? dot : cross, 14, `key ${cls}`);
  const best = (v, yes) => (yes ? `<b class="best">${esc(v)}${pen(ring, 76, 32, "ring")}</b>` : `<span>${esc(v)}</span>`);
  const dots = (x, y) => {
    const [from, to] = [Math.min(at(x), at(y)), Math.max(at(x), at(y))].map(near);
    const put = (v, cls) => `<span style="left:${near(at(v))}%">${key(cls)}</span>`;
    return `<td role="cell" class="plot" aria-hidden="true"><div>${[0.1, 1, 10].map((v) => `<i style="left:${near(at(v))}%"></i>`).join("")}<span class="tie" style="left:${from}%;width:${near(to - from)}%">${mark(underline(60, 6, ++marks), 60, 6, "")}</span>${put(y, "b")}${put(x, "a")}</div></td>`;
  };
  const results = `<p>${esc(ocr.table.caption)} The compact one is mine: small enough to read a line on a laptop CPU.</p>
<table role="table">
<caption class="sr">${esc(ocr.table.caption)}</caption>
<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col"><span class="sr">Test set</span></th><th role="columnheader" scope="col">${key("a")}${esc(a.replace(/-CTC v[\d.]+/, ""))}</th><th role="columnheader" scope="col">${key("b")}${esc(b)}</th><th role="columnheader" scope="col" class="sr">Both, on a log scale</th></tr></thead>
<tbody role="rowgroup">
${each(ocr.table.rows.map((r, i) => [...r, ocr.table.best[i]]), ([name, x, y, won]) => `<tr role="row"><th role="rowheader" scope="row">${esc(name)}</th><td role="cell">${best(x, won === 1)}</td><td role="cell">${best(y, won === 2)}${won === 2 ? note("TrOCR wins this one", 1, "inrow") : ""}</td>${dots(x, y)}</tr>`)}
</tbody>
</table>
<p class="scale" aria-hidden="true">${[0.1, 1, 10].map((v) => `<span style="left:${near(at(v))}%">${v}%</span>`).join("")}</p>
${note("further left is better", 1)}
<p class="small soft">The dots and crosses stand on a log scale: each short line is ten times the one before it.</p>
<p class="gap soft">${esc(ocr.table.note)}</p>
<p class="gap soft">${esc(ocr.more)}</p>
<p class="gap links">${link(repo, "Code, findings and evaluation")} ${link(`${PORTFOLIO}#/case/ocr-llm`, "Architecture drawing")}</p>`;

  const proofs = `${each(f.planned, (p) => `<article class="item"><h3>${esc(p.title)} <span class="kind">private</span></h3>
<p>I am building this. ${esc(p.blurb)} <span class="soft">${esc(p.status)}</span></p></article>`)}
<p class="gap">Here is the idea in small. An exchange keeps a rule: no order may wait at a price too far from the reference price.</p>

<figure id="fig-2">
<div id="graph" role="img" aria-label="${esc(describe(DEMO, true))}"><svg viewBox="0 0 680 ${HIGH}" preserveAspectRatio="xMinYMin slice" aria-hidden="true">${scene(DEMO, true, 680)}</svg></div>
<ol class="argument">
<li>${still((s, n) => arrow(40, 20, n), 40, "arrow")}The empty book keeps the rule. <code>empty_safe</code></li>
<li>${still((s, n) => arrow(40, 20, n), 40, "arrow")}If the book keeps it before an event, it keeps it after. <code>step_safe</code><span id="broken" hidden><span class="run"><span class="ink">this case</span></span> <span class="run"><span class="ink">is not proved</span></span></span></li>
<li data-now>${still((s, n) => arrow(40, 20, n), 40, "arrow")}So it keeps it after any number of events. <code>always_safe</code></li>
</ol>
<p class="claim">${still(tick, 24, "yes")}${still(cross, 20, "no")}<b>Every waiting order is inside the band.</b> <span id="state">${esc(verdict(DEMO, true).words)}</span></p>
<p id="said" role="status" aria-live="off">${esc(tell(DEMO, true))}</p>
<div class="controls">
<button id="order">Place an order</button><button id="up">Price goes up</button><button id="down">Price goes down</button><button id="replay">Play it again</button>
<label class="pull">Price <input type="range" id="price" min="85" max="115" value="90" autocomplete="off"></label>
<label class="check"><input type="checkbox" id="cancel" autocomplete="off" checked> Cancel the orders left outside</label>
</div>
<figcaption><b>Figure 2. Proving a rule.</b> Time runs to the right and price runs up. The blue line is the reference price, and the hatched band reaches 10 to either side of it. Each dot is an order. A red line strikes out one that was cancelled, and a cross marks one that was refused. <span class="needs-js">Tap the graph to place an order at that price.</span> <i>A small example written for this page, on a made-up exchange.</i></figcaption>
</figure>

<h3 class="gap">The same example in Lean</h3>
<p class="soft">Lean checks this file on every change to the site. Its theorems are named beside the three steps of the argument.</p>
<div class="code gap">${code(lean, [["def Safe", "the rule: every order, no exceptions"], ["def step", "one event in, the next book out"], ["theorem always_safe", "a list of events, however long"]], (words) => note(words, 1))}</div>
<p class="links gap">${link("https://github.com/John-C7/john-c7.github.io/blob/main/lean/Band.lean", "Band.lean on GitHub")}</p>`;

  const projects = each(f.projects, (p) => `<article class="item"><h3>${esc(p.title)} <span class="kind">${p.visibility === "private" ? "private" : "open source"}</span></h3>
<p${/^["“]/.test(p.summary) ? ' class="hang"' : ""}>${esc(p.summary.replace(/"([^"]+)"/g, "“$1”"))}</p>
<p class="links">${link(`${PORTFOLIO}#/case/${p.id}`, `${p.title}, drawn and explained`)} ${each(p.links, (l) => `<a href="${esc(l.href)}">${esc(l.label)}<span class="sr"> for ${esc(p.title)}</span></a>`)}</p></article>`)
    + `\n<p class="gap">Shorter ones, from hackathons:</p>
<ul class="short">${each(f.hackathons, (h) => `<li>${link(h.links[0].href, h.title)} <span class="soft">${esc(h.kicker.replace(/^[^\w]+/, "").replace(" · ", ", "))}</span></li>`)}</ul>
<p>${link(PORTFOLIO, "The rest are on my projects site")}.</p>`;

  const education = each(f.education, (e) => `<div class="item"><h3>${esc(e.degree || e.level)}</h3><p>${esc(e.school)}</p><p class="soft">${[e.score, e.period.replace(" — ", " to ")].filter(Boolean).map(esc).join(", ")}</p></div>`);
  const award = (x) => `<li><span class="when">${esc(x.date)}</span><p>${esc(x.title.replace(" — ", ", "))}, <span class="soft">${esc(x.org.replace(" · ", ", "))}</span></p></li>`;
  const awards = `<ol class="dated">${each(byMonth(f.awards), (all) => (all.length > 2 ? `<li class="held"><ol>${each(all, award)}</ol>${pen(brace, 14, 190, "brace")}${note(`${COUNT[all.length] ?? all.length} in one month`, 2, "plain")}</li>` : each(all, award)))}</ol>`;
  const work = each(f.work, (w) => `<div class="item"><h3>${esc(w.company)}</h3><p class="soft">${esc(w.role)}, ${esc(w.period.replace(" — ", " to ").replace("Joined", "joined"))}</p>${each(w.lines, (l) => `<p>${esc(l)}</p>`)}</div>`);

  const sections = [
    ["papers", "Papers", papers], ["results", "Results", results], ["proofs", "Proofs", proofs],
    ["projects", "Projects", projects], ["education", "Education", education], ["awards", "Awards and organising", awards], ["work", "Work", work],
    ["contact", "Contact", `<p>Write to me about handwriting recognition, documents or either paper: ${link(`mailto:${person.email}`, person.email)}.</p>
<p class="links">${link(links.github, "GitHub")} ${link(links.linkedin, "LinkedIn")} ${link(links.kaggle, "Kaggle")} ${link(PORTFOLIO, "Projects site")}</p>
<p class="gap">${link("#contents", "Back to the contents")}</p>`],
  ];
  const ways = [["Email", `mailto:${person.email}`], ["LinkedIn", links.linkedin], ["GitHub", links.github]];
  const contents = ["papers", "results", "proofs", "projects", "education", "contact"].map((id) => sections.find((s) => s[0] === id));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(person.name)}, handwriting recognition</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}">
<meta property="og:type" content="profile">
<meta property="og:url" content="${SITE}">
<meta property="og:title" content="${esc(person.name)}, handwriting recognition">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A ruled page with the words read this slowly in blue handwriting, read letter by letter">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#fbfcff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#10172b" media="(prefers-color-scheme: dark)">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/stix.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/hand.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
<script>document.documentElement.classList.add("js");addEventListener("load",()=>{const c=document.documentElement.classList;c.contains("ready")||c.remove("js")});try{const t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch{}</script>
<script type="module" src="main.js"></script>
${["read", "prove", "script", "pen", "glyphs", "line", "ctc", "band", "graph", "marks", "turn", "stops"].map((m) => `<link rel="modulepreload" href="${m}.js">`).join("\n")}
<script type="application/ld+json">${jsonLd(f)}</script>
</head>
<body>
<a class="skip" href="#papers">Skip to the papers</a>
<div class="sheet">
<button id="theme" hidden>Dark page</button>
<main>
<div class="row" id="top">
<header><p class="today"><span class="sr">This page is from </span><time datetime="${date.toISOString().slice(0, 10)}">${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</time></p>
${reach("aside", ways)}
<p class="turn soft needs-js"><kbd aria-hidden="true">←</kbd> <kbd aria-hidden="true">→</kbd> <span class="sr">Left and right arrow keys </span>turn page</p></header>
<div class="body">
<h1>${esc(person.name)}</h1>
<p class="lede">I teach small models to read handwriting, and build the systems around them. By day I'm an ${esc(person.role)} at ${esc(person.company)} in ${esc(person.location.split(",")[0])}.</p>
${reach("inline", ways.slice(0, 2))}
<nav id="contents" aria-label="Contents"><ul>${contents.map(([id, name]) => `<li>${link(`#${id}`, name)}</li>`).join("")}</ul></nav>

<figure id="fig-1">
<div class="board"><div id="line" aria-hidden="true" style="--wide:${line.wide.toFixed(3)};--tall:${line.tall.toFixed(3)}">${lineHtml(line)}</div><div id="head" aria-hidden="true"></div></div>
<p id="read">${LINE}</p>
${note("a dot is a blank: nothing new here", 3)}
<div class="controls"><input type="range" id="position" min="0" max="1" value="1" autocomplete="off" aria-label="How far the line has been read"><button id="again">Read it again</button><label>Write your own <input id="words" type="text" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="your name"></label></div>
<figcaption><b>Figure 1. Reading a line.</b> A recognition model slides along the ink and names a letter, or a blank, at every step. Merge the repeats, drop the blanks, and the text is left. The blanks are what keep two l's in a row apart. <i>The steps here are laid out from the words themselves, not predicted by my model. The merging rule is the real one.</i></figcaption>
</figure>
</div>
</div>

${sections.map(([id, name, body]) => row(id, name, body, pen(underline, 110, 8, "under"))).join("\n")}
</main>
</div>
</body>
</html>
`;
}
