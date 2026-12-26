// Draws the 1200x630 sharing image from the top of the built page: npm run build, npm run serve, then npm run og.
import { chromium } from "@playwright/test";

const READ = 0.62; // how far the red line has come
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce", colorScheme: "light" });
await page.goto("http://127.0.0.1:4180/");
await page.locator('[data-state="read"]').waitFor();
await page.addStyleTag({
  content: `.bar, .intro, .proof, main > :not(#top) { display: none !important; }
    #name { --w: 1064px !important; } .hero { min-height: 630px; padding: 150px 68px 0; }
    .head { opacity: 1 !important; transform: translateX(${READ * 1064}px); }
    h1 { background: linear-gradient(90deg, var(--title) ${READ * 100}%, var(--quiet) 0) text; color: transparent !important; }`,
});
await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
await page.screenshot({ path: "static/og.png" });
await browser.close();
