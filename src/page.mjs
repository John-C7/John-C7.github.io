// facts.json in, one HTML page out.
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

/** What the table shows, in words, but only while it still shows it. */
export function finding(table) {
  const size = table.caption.match(/(\d+M)-parameter TrOCR/)?.[1];
  const wins = (unit, side) => table.rows.filter(([name]) => name.endsWith(unit)).every(([, a, b]) => (side ? parseFloat(b) < parseFloat(a) : parseFloat(a) < parseFloat(b)));
  const words = table.rows.filter(([name]) => name.endsWith("words"));
  const holds = size && table.rows.some(([name]) => name.endsWith("characters")) && wins("characters", 0) && words.length === 1 && words[0][0].startsWith("IAM") && wins("words", 1);
  return holds ? `Fewer wrong characters than a ${size}-parameter TrOCR on every set. More wrong words on IAM.` : table.caption;
}

// Error rates here run from 0.18% to 28%, so the chart's scale is logarithmic, from 0.1% to 40%. Anything outside stands at its end.
export const at = (v) => Math.min(100, Math.max(0, ((Math.log10(parseFloat(v)) + 1) / (Math.log10(40) + 1)) * 100 || 0));
const near = (v) => v.toFixed(1);

const story = (model) => [
  ["A scan comes in", "Pages arrive crooked, stained and speckled. The first job is to find each line of writing and put a box around it."],
  ["The line is cut out", "It is straightened, cleaned, turned to greyscale and scaled, so that every line is 64 pixels tall."],
  ["It is read in slices", `${model} slides along the ink 4 pixels at a time and names a letter, or a blank, at every step. A line takes about 60 to 80 ms on a laptop CPU.`],
  ["Repeats merge, blanks drop out", "Merge the repeats, drop the blanks, and the text is left. The blanks are what keep two t’s in a row apart."],
  ["A second engine gets a vote", "PP-OCRv6 reads the same line. The two readings are lined up and every word is voted on. Words the vote is unsure of are flagged, and LLM correction may touch flagged words only."],
];
export const STILL = { w: 720, h: 560 };

export function page(facts, css) {
  const f = plain(facts);
  const { person, links, ocr } = f;
  const code = ocr.links.find((l) => l.kind === "github").href;
  const authors = (list) => people(list).map((a) => (a === person.name ? `<b class="me">${esc(a)}</b>` : `<span class="who">${esc(a)}</span>`)).join(", ");
  const description = "John Charles JT researches handwriting recognition: two published papers, measured results for a compact model, and the systems built around them.";
  const iam = ocr.table.rows.map((r) => [r[1], r[0].match(/^IAM, ([\d,]+) lines, characters$/)?.[1]]).find(([, n]) => n);

  const [, a, b] = ocr.table.head;
  const steps = each(story(a), ([title, text], i) => `<li class="step"><div class="say"><h3>${esc(title)}</h3><p>${esc(text)}</p></div><div class="still"><canvas role="img" aria-label="${esc(title)}, drawn"></canvas><img src="steps/${i + 1}.svg" width="${STILL.w}" height="${STILL.h}" loading="lazy" alt="${esc(title)}, drawn"></div></li>`);

  const papers = each(f.papers.map((p, i) => ({ ...p, n: i + 1 })), (p) => `<article class="sheet">
<p class="soft">${esc(p.venue.replace(" — ", ", "))}. ${esc(p.detail)}. ${esc(p.date)}.</p>
<h3>${esc(p.title)}</h3>
<p class="authors">${authors(p.authors)}</p>
<p>${esc(p.abstract)}</p>
<div class="actions">${each(p.links, (l, i) => `<a class="button${i ? "" : " full"}" href="${esc(l.href)}">${esc(l.label)}<span class="sr">: ${esc(p.title)}</span></a>`)}
<details><summary class="button">Cite<span class="sr"> ${esc(p.title)}</span></summary></details>
<div class="cite"><pre tabindex="0" role="region" aria-label="BibTeX for paper ${p.n}">${esc(bibtex(p))}</pre><button class="button" data-copy hidden>Copy BibTeX</button></div></div>
</article>`);

  // Each value sits on the outer side of its dot, so that two close ones never cover each other.
  const cell = (v, other, cls, best) => `<td role="cell" class="dot ${cls} ${parseFloat(v) < parseFloat(other) ? "left" : "right"}" style="--x:${near(at(v))};--mid:${near((at(v) + at(other)) / 2)}"><span>${best ? `<b>${esc(v)}</b>` : esc(v)}</span></td>`;
  const chart = `<div class="chart" style="--one:${near(at(1))};--ten:${near(at(10))}"><table role="table">
<caption>${esc(ocr.table.caption)}</caption>
<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col"><span class="sr">Test set</span></th><th role="columnheader" scope="col" class="key a">${esc(a)}</th><th role="columnheader" scope="col" class="key b">${esc(b)}</th></tr></thead>
<tbody role="rowgroup">
${each(ocr.table.rows.map((r, i) => [...r, ocr.table.best[i]]), ([name, x, y, best]) => `<tr role="row" style="--from:${near(Math.min(at(x), at(y)))};--to:${near(Math.max(at(x), at(y)))}"><th role="rowheader" scope="row">${esc(name)}</th>${cell(x, y, "a", best === 1)}${cell(y, x, "b", best === 2)}</tr>`)}
</tbody>
</table>
<p class="axis" aria-hidden="true">${[0.1, 1, 10].map((v) => `<span style="--x:${near(at(v))}">${v}%</span>`).join("")}</p></div>
<p class="soft small">The scale is logarithmic: each mark is ten times the one before it.</p>`;

  const choices = each(ocr.decisions, (d) => `<article class="choice"><h3>${esc(d.choice)}</h3><p>${esc(d.why)}</p>${d.cost ? `<p class="soft">The price: ${esc(d.cost[0].toLowerCase() + d.cost.slice(1))}</p>` : ""}${/v4 design.*n-gram rescorer/.test(d.why) ? `<p class="struck" aria-hidden="true"><span>v4 design</span><span>n-gram rescorer</span></p>` : ""}</article>`);

  const caseLink = (p) => link(`${PORTFOLIO}#/case/${p.id}`, `${p.title}, drawn and explained`);
  const projects = each(f.projects, (p) => `<article class="project"><h3>${esc(p.title)}</h3>
<div><p>${esc(p.summary)}</p>
<p class="links"><span class="kind">${p.visibility === "private" ? "Private" : "Open source"}</span> <span class="main">${caseLink(p)}</span> ${each(p.links, (l) => `<a href="${esc(l.href)}">${esc(l.label)}<span class="sr"> for ${esc(p.title)}</span></a>`)}</p></div></article>`)
    + each(f.planned, (p) => `\n<article class="project"><h3>${esc(p.title)}</h3>\n<div><p>${esc(p.blurb)}</p><p class="links"><span class="kind">Private</span> <span class="soft">${esc(p.status)}</span></p></div></article>`)
    + `\n<p class="more">Shorter ones, from hackathons: ${f.hackathons.map((h) => `${link(h.links[0].href, h.title)} (${esc(h.kicker.replace(/^[^\w]+/, "").replace(" · ", ", "))})`).join(" and ")}. ${link(PORTFOLIO, "The rest are on my projects site")}.</p>`;

  const education = each(f.education, (e) => `<li><h3>${esc(e.degree || e.level)}</h3><p>${esc(e.school)}</p><p class="soft">${[e.score, e.period.replace(" — ", " to ")].filter(Boolean).map(esc).join(", ")}</p></li>`);
  const awards = each(f.awards, (x) => `<li><h3>${esc(x.title.replace(" — ", ", "))}</h3><p class="soft">${esc(x.org.replace(" · ", ", "))}, ${esc(x.date)}</p></li>`);
  const work = each(f.work, (w) => `<li><h3>${esc(w.company)}</h3><p class="soft">${esc(w.role)}, ${esc(w.period.replace(" — ", " to ").replace("Joined", "joined"))}</p>${each(w.lines, (l) => `<p>${esc(l)}</p>`)}</li>`);
  const column = (id, name, items) => `<section id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${name}</h2><ul>${items}</ul></section>`;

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
<meta property="og:image:alt" content="John Charles JT in blue-black handwriting on pink, with a red line part-way through reading it into print">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f6bfb5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#151b4a" media="(prefers-color-scheme: dark)">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/print.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
<script>document.documentElement.classList.add("js");addEventListener("load",()=>{const c=document.documentElement.classList;c.contains("ready")||c.remove("js")});try{const t=localStorage.getItem("theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch{}</script>
<script type="module" src="main.js"></script>
${["top", "ink", "reading", "pad", "paint", "pen", "glyphs", "story", "ctc", "prep"].map((m) => `<link rel="modulepreload" href="${m}.js">`).join("\n")}
<script type="application/ld+json">${jsonLd(f)}</script>
</head>
<body>
<a class="skip" href="#papers">Skip to the papers</a>
<header class="bar">
<a class="home" href="#top">John<span> Charles JT</span></a>
<nav aria-label="Page">${link("#papers", "Papers")}${link("#results", "Results")}${link("#projects", "Projects")}${link("#contact", "Contact")}</nav>
<button id="theme" hidden>Dark<span class="sr"> page</span></button>
</header>
<main>
<section id="top" class="hero" aria-label="Introduction">
<div id="name">
<div class="ink" id="signature" aria-hidden="true"><span>John</span> <span>Charles</span> <span>JT</span><canvas></canvas></div>
<h1>${person.name.split(" ").map((w) => `<span data-text="${esc(w)}">${esc(w)}</span>`).join(" ")}</h1>
<div class="head" aria-hidden="true"></div>
</div>
<div class="intro">
<p class="lede">I teach small models to read handwriting, and build the systems around them. By day I'm an ${esc(person.role)} at ${esc(person.company)} in ${esc(person.location.split(",")[0])}.</p>
<p class="actions"><a class="button full" href="#papers">Read the papers</a> <a class="button" href="#reading">Watch it read a line</a></p>
</div>
<div class="proof"><p>${link("#papers", `${f.papers.length} published papers`)}</p>${iam ? `<p>${link("#results", `${iam[0]} character error on ${iam[1]} IAM test lines`)}</p>` : ""}<button id="again" hidden>Write it again</button></div>
</section>

<section id="reading" aria-labelledby="reading-h">
<div class="wrap opening">
<h2 id="reading-h">What happens to one line of handwriting</h2>
<div><p>How my recogniser reads a page, followed along a single line, in five steps.</p>
<p class="soft small">Drawn for this page: the slices and the second engine's slip are not model output. The 64 pixels, the 4 pixel steps and the merging rule are the real ones.</p>
<p><a class="quiet" href="#papers">Skip to the papers</a></p></div>
</div>
<div class="story">
<div id="stage" data-model="${esc(a)}"><canvas role="img" aria-label="The line “every letter counts” is boxed on a stained page, cut out, read in slices, merged into text and checked against a second engine, as the steps describe"></canvas></div>
<ol class="steps">
${steps}
</ol>
</div>
</section>

<section id="write" class="blot" aria-labelledby="write-h">
<div class="wrap opening">
<h2 id="write-h">Your turn</h2>
<p>Write a line with a finger, a pen or a mouse. When you stop, it is cropped, turned to greyscale and scaled to 64 pixels, the size my model reads.</p>
</div>
<div class="wrap live">
<div class="blank"><canvas id="sheet" role="img" aria-label="A sheet to write on. The text field below does the same for typed words."></canvas></div>
<div class="tools"><button class="button" id="undo">Undo</button><button class="button" id="clear">Clear</button><label for="words">or type a line</label><input id="words" type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
<p id="said" role="status" aria-live="off">&nbsp;</p>
<div id="strip-room" tabindex="0" role="region" aria-label="The prepared line"><canvas id="strip" role="img"></canvas></div>
<div id="follow"><input type="range" id="position" min="0" max="1" value="0" aria-label="How far the line has been read"><output id="read" for="position" aria-live="off">&nbsp;</output></div>
<p class="soft small">My model isn't running here. The height, the greys and the 4 pixel steps are what it works from, but the clean-up is simplified. Letters under a typed line are laid out from the words themselves, not predicted.</p>
</div>
<noscript><p class="wrap">Writing on this page needs JavaScript. The five pictures above show what would happen to your line.</p></noscript>
</section>

<section id="papers" class="desk" aria-labelledby="papers-h">
<div class="wrap">
<h2 id="papers-h">Papers</h2>
<div class="sheets">
${papers}
</div>
</div>
</section>

<section id="results" class="inked" aria-labelledby="results-h">
<div class="wrap">
<h2 id="results-h"><span class="sr">Results: </span>${esc(finding(ocr.table))}</h2>
<p class="under">The compact model is mine: small enough to read a line on a laptop CPU.</p>
${chart}
<div class="notes"><p>${esc(ocr.table.note)}</p><p>${esc(ocr.more)}</p></div>
<p class="actions"><a class="button full" href="${esc(code)}">Code, findings and evaluation</a> <a class="button" href="${PORTFOLIO}#/case/ocr-llm">Architecture drawing</a></p>
</div>
</section>

<section id="choices" aria-labelledby="choices-h">
<div class="wrap">
<h2 id="choices-h">Choices, and what failed</h2>
<div class="choices">
${choices}
</div>
</div>
</section>

<section id="projects" aria-labelledby="projects-h">
<div class="wrap">
<h2 id="projects-h">Projects</h2>
${projects}
</div>
</section>

<div class="wrap record">
${column("education", "Education", education)}
${column("awards", "Awards and organising", awards)}
${column("work", "Work", work)}
</div>

<section id="contact" class="blot" aria-labelledby="contact-h">
<div class="wrap">
<h2 id="contact-h" class="sr">Contact</h2>
<div class="ink" id="farewell" aria-hidden="true"><span>write</span> <span>to me</span><canvas></canvas></div>
<p class="lede">About handwriting recognition, documents or either paper.</p>
<p class="mail">${link(`mailto:${person.email}`, person.email)}</p>
<p class="actions"><button class="button" data-copy="${esc(person.email)}" hidden>Copy the address</button> ${[[links.github, "GitHub"], [links.linkedin, "LinkedIn"], [links.kaggle, "Kaggle"], [PORTFOLIO, "Projects site"]].map(([href, text]) => `<a class="button" href="${esc(href)}">${text}</a>`).join(" ")}</p>
</div>
</section>
</main>
</body>
</html>
`;
}
