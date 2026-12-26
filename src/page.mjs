// facts.json in, one HTML page out.
export const SITE = "https://john-c7.github.io/";
export const PORTFOLIO = "https://john-charles.vercel.app/";

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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

// Error rates here run from 0.18% to 28%, so the plot's scale is logarithmic, from 0.1% to 40%.
const at = (v) => ((Math.log10(parseFloat(v)) + 1) / (Math.log10(40) + 1)) * 100;

const row = (id, name, body, cls = "body") => `<section class="row" id="${id}" aria-labelledby="${id}-h">
<header><h2 id="${id}-h">${name}</h2></header>
<div class="${cls}">
${body}
</div>
</section>`;

export function page(f, css) {
  const { person, links, ocr } = f;
  const code = ocr.links.find((l) => l.kind === "github").href;
  const bold = (authors) => people(authors).map((a) => (a === person.name ? `<b class="name">${esc(a)}</b>` : `<span class="name">${esc(a)}</span>`)).join(", ");
  const description = "John Charles JT researches handwriting recognition: two published papers, measured results for a compact model, and the systems built around them.";

  const papers = each(f.papers.map((p, i) => ({ ...p, n: i + 1 })), (p) => `<article class="item">
<h3>${esc(p.title)}</h3>
<p>${bold(p.authors)}</p>
<p class="soft"><i>${esc(p.venue)}</i>. ${esc(p.detail)}. ${esc(p.date)}.</p>
<p class="abstract">${esc(p.abstract)}</p>
<p class="links">${each(p.links, (l) => `<a href="${esc(l.href)}">${esc(l.label)}<span class="sr">: ${esc(p.title)}</span></a>`)}</p>
<details><summary>Cite<span class="sr"> ${esc(p.title)}</span></summary><pre tabindex="0" role="region" aria-label="BibTeX for paper ${p.n}">${esc(bibtex(p))}</pre><button data-copy hidden>Copy BibTeX</button></details>
</article>`);

  const [, a, b] = ocr.table.head;
  const results = `<p>${esc(ocr.table.caption)} The compact one is mine: small enough to read a line on a laptop CPU.</p>
<table>
<caption class="sr">${esc(ocr.table.caption)}</caption>
<thead><tr><th scope="col">Test set</th><th class="plot" scope="col"><span class="sr">Both, drawn on a log scale</span><svg aria-hidden="true">${[0.1, 1, 10].map((v) => `<text x="${at(v).toFixed(1)}%" y="21">${v}%</text>`).join("")}</svg></th><th scope="col"><span class="key">${esc(a.replace("-CTC v3", ""))}</span></th><th scope="col"><span class="key b">${esc(b)}</span></th></tr></thead>
<tbody>
${each(ocr.table.rows.map((r, i) => [...r, ocr.table.best[i]]), ([name, x, y, best]) => `<tr><th scope="row">${esc(name)}</th><td class="plot" aria-hidden="true"><svg><line x1="0" x2="100%" y1="15.5" y2="15.5"/><rect x="${at(y).toFixed(1)}%" y="10" width="11" height="11" rx="2"/><circle cx="${at(x).toFixed(1)}%" cy="15.5" r="5.5"/></svg></td><td>${best === 1 ? `<b>${esc(x)}</b>` : esc(x)}</td><td>${best === 2 ? `<b>${esc(y)}</b>` : esc(y)}</td></tr>`)}
</tbody>
</table>
<p class="soft">${esc(ocr.table.note)}</p>
<p class="soft">${esc(ocr.more)}</p>
<p class="links">${link(code, "Code, findings and evaluation")} ${link(`${PORTFOLIO}#/case/ocr-llm`, "Architecture drawing")}</p>`;

  const choices = each(ocr.decisions, (d) => `<div class="item"><h3>${esc(d.choice)}</h3><p>${esc(d.why)}${d.cost ? ` <span class="soft">The price: ${esc(d.cost[0].toLowerCase() + d.cost.slice(1))}</span>` : ""}</p></div>`);

  const projects = each(f.projects, (p) => `<article class="item"><h3>${esc(p.title)} <span class="kind">${p.visibility === "private" ? "private" : "open source"}</span></h3>
<p>${esc(p.summary)}</p>
<p class="links">${link(`${PORTFOLIO}#/case/${p.id}`, `${p.title}, drawn and explained`)} ${each(p.links, (l) => `<a href="${esc(l.href)}">${esc(l.label)}<span class="sr"> for ${esc(p.title)}</span></a>`)}</p></article>`)
    + each(f.planned, (p) => `\n<article class="item"><h3>${esc(p.title)} <span class="kind">private</span></h3>\n<p>${esc(p.blurb)} <span class="soft">${esc(p.status)}</span></p></article>`)
    + `\n<p class="gap">Shorter ones, from hackathons: ${f.hackathons.map((h) => `${link(h.links[0].href, h.title)} (${esc(h.kicker.replace(/^[^\w]+/, ""))})`).join(" and ")}. ${link(PORTFOLIO, "The rest are on my projects site")}.</p>`;

  const education = each(f.education, (e) => `<div class="item"><h3>${esc(e.degree || e.level)}</h3><p>${esc(e.school)}</p><p class="soft">${[e.score, e.period.replace(" — ", " to ")].filter(Boolean).map(esc).join(", ")}</p></div>`);
  const awards = `<ol class="dated">${each(f.awards, (x) => `<li><span class="when">${esc(x.date)}</span><p>${esc(x.title.replace(" — ", ", "))}, <span class="soft">${esc(x.org)}</span></p></li>`)}</ol>`;
  const work = each(f.work, (w) => `<div class="item"><h3>${esc(w.company)}</h3><p class="soft">${esc(w.role)}, ${esc(w.period.replace(" — ", " to ").replace("Joined", "joined"))}</p>${each(w.lines, (l) => `<p>${esc(l)}</p>`)}</div>`);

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
<script>try{const t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch{}</script>
<script type="application/ld+json">${jsonLd(f)}</script>
</head>
<body>
<a class="skip" href="#papers">Skip to the papers</a>
<div class="sheet">
<button id="theme" hidden>Dark page</button>
<main>
<div class="row" id="top">
<header></header>
<div class="wide">
<h1>${esc(person.name)}</h1>
<p class="lede body">I teach small models to read handwriting, and build the systems around them. By day I'm an ${esc(person.role)} at ${esc(person.company)} in ${esc(person.location.split(",")[0])}.</p>
<nav aria-label="Page"><ul class="nav"><li>${link("#papers", "Papers")}</li><li>${link("#results", "Results")}</li><li>${link("#projects", "Projects")}</li><li>${link("#education", "Education")}</li><li>${link("#contact", "Contact")}</li></ul></nav>

<figure id="fig-1">
<div class="board"><span id="ink" aria-hidden="true">read this slowly</span><div id="steps" aria-hidden="true"></div><div id="head" aria-hidden="true"></div></div>
<p class="read" id="read">read this slowly</p>
<div class="controls"><input type="range" id="position" min="0" max="1" value="0" aria-label="How far the line has been read"><button id="again">Read it again</button><label>Write your own <input id="words" type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="your name"></label></div>
<figcaption><b>Figure 1. Reading a line.</b> A recognition model slides along the ink and names a letter, or a blank, at every step. Merge the repeats, drop the blanks, and the text is left. The blanks are what keep two l's in a row apart. <i>The steps here are laid out from the words themselves, not predicted by my model. The merging rule is the real one.</i></figcaption>
</figure>
</div>
</div>

${row("papers", "Papers", papers)}
${row("results", "Results", results, "wide body-wide")}
${row("choices", "Choices, and what failed", choices)}
${row("projects", "Projects", projects)}
${row("education", "Education", education)}
${row("awards", "Awards and organising", awards)}
${row("work", "Work", work)}
${row("contact", "Contact", `<p>Write to me about handwriting recognition, documents or either paper: ${link(`mailto:${person.email}`, person.email)}.</p>
<p class="links">${link(links.github, "GitHub")} ${link(links.linkedin, "LinkedIn")} ${link(links.kaggle, "Kaggle")} ${link(PORTFOLIO, "Projects site")}</p>`)}
</main>
</div>
<script type="module" src="reader.js"></script>
</body>
</html>
`;
}
