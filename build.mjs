// Builds the site into dist/. No dependencies: node build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { SITE, page } from "./src/page.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const css = read("src/style.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "");

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", page(JSON.parse(read("facts.json")), css));
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc></url>\n</urlset>\n`);
for (const file of ["reader.js", "ctc.js"]) cpSync(`src/${file}`, `dist/${file}`);
cpSync("static", "dist", { recursive: true });
cpSync("fonts", "dist/fonts", { recursive: true });
