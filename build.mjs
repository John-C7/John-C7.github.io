// Builds the site into dist/. No dependencies: node build.mjs
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { SITE, STILL, page } from "./src/page.mjs";
import { RESTS } from "./src/story.js";
import { still } from "./src/svg.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const css = read("src/style.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "");

// Comments on lines of their own and indentation stay behind. Nothing in src has either inside a string.
const lean = (js) => js.replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*$/gm, "").replace(/^[ \t]*\/\/.*$/gm, "").replace(/\n\s+/g, "\n");

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/steps", { recursive: true });
const facts = JSON.parse(read("facts.json"));
writeFileSync("dist/index.html", page(facts, css));
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc></url>\n</urlset>\n`);
for (const file of readdirSync("src")) if (file.endsWith(".js")) writeFileSync(`dist/${file}`, lean(read(`src/${file}`)));
RESTS.forEach((rest, i) => writeFileSync(`dist/steps/${i + 1}.svg`, still(i + rest, STILL, facts.ocr.table.head[1])));
cpSync("static", "dist", { recursive: true });
cpSync("fonts", "dist/fonts", { recursive: true });
