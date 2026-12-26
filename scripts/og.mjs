// Draws the 1200x630 sharing image from figure 1 of the built page: npm run build, then npm run og.
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce", colorScheme: "light" });
await page.goto("http://127.0.0.1:4180/");
await page.locator("#fig-1.live").waitFor();
await page.addStyleTag({
  content: `#theme, .nav, .controls, figcaption, .read, main > :not(#top) { display: none !important; }
    .sheet { max-width: none; height: 630px; overflow: hidden; padding: 0 60px; } .sheet::before { left: 96px; }
    .row { display: block; padding: 40px 0 0 76px; } h1 { font-size: 78px; line-height: 96px; } .lede { font-size: 34px; line-height: 48px; max-width: 900px; }
    #fig-1 { margin-top: 32px; } #ink { font-size: 150px; } .board { height: 290px; } .board::before { display: none; } #ink { top: 20px; } #steps { top: 216px; font-size: 20px; }`,
});
// Laying the steps out again fits them to the larger ink.
await page.locator("#words").evaluate((el) => { el.value = "read this slowly"; el.dispatchEvent(new Event("input")); });
await page.locator("#position").evaluate((el) => { el.value = Math.round(el.max * 0.62); el.dispatchEvent(new Event("input")); });
await page.screenshot({ path: "static/og.png" });
await browser.close();
