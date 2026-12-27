// Draws the 1200x630 sharing image from figure 1 of the built page: npm run build, npm run serve, then npm run og.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce", colorScheme: "light" });
await page.goto("http://127.0.0.1:4180/");
await page.locator('#fig-1[data-state="read"]').waitFor();
await page.addStyleTag({
  content: `#theme, #contents, .controls, figcaption, #read, .note, .today, main > :not(#top) { display: none !important; }
    :root { --l: 48px !important; } body { background-position: 0 33px !important; }
    .sheet { max-width: none; height: 630px; overflow: hidden; padding: 0 60px; } .sheet::before { left: 96px; }
    .row { display: block; padding: 0 0 0 76px; } .body { max-width: none; } h1 { font-size: 78px; top: 9px; } .lede { font-size: 34px; margin-top: 0; max-width: 900px; top: -1px; }
    #fig-1 { margin-top: 0; } .run { font-size: 150px; } #line .ink { top: calc(var(--l) * 2 + 32px - 0.151em); } #line i { font-size: 24px; }`,
});
await page.locator("#position").evaluate((el) => { el.value = Math.round(el.max * 0.62); el.dispatchEvent(new Event("input")); });
await page.screenshot({ path: "static/og.png" });
await browser.close();
