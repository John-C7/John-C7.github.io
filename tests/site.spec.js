import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }, info) => {
  info.problems = [];
  page.on("console", (m) => m.type() === "error" && info.problems.push(m.text()));
  page.on("pageerror", (e) => info.problems.push(String(e)));
  page.on("response", (r) => r.status() >= 400 && r.url().startsWith(baseURL) && info.problems.push(`${r.status()} ${r.url()}`));
  page.on("request", (r) => !r.url().startsWith(baseURL) && !/^(data|blob):/.test(r.url()) && info.problems.push(`third party: ${r.url()}`));
});
test.afterEach(async ({}, info) => expect(info.problems, "console errors and failed requests").toEqual([]));

const isMobile = (info) => info.project.name === "mobile";
const visit = async (page, colorScheme = "light", reducedMotion = "reduce") => {
  await page.emulateMedia({ colorScheme, reducedMotion });
  await page.goto("/");
  await expect(page.locator("#name")).toHaveAttribute("data-state", reducedMotion === "reduce" ? "read" : /writing|reading|read/);
  await expect(page.locator("#said")).toContainText("64 pixels");
};
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
/** How many different colours a canvas holds, roughly: one means that nothing is drawn. */
const shades = (canvas) => canvas.evaluate((el) => {
  const { data } = el.getContext("2d").getImageData(0, 0, el.width, el.height);
  const seen = new Set();
  for (let i = 0; i < data.length; i += 4 * 97) seen.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4},${data[i + 3] >> 4}`);
  return seen.size;
});
/** Scrolls the story to a point between 0 and 1 of its steps, and waits for the drawing to catch up. */
const storyAt = async (page, share) => {
  await page.evaluate((s) => {
    const steps = document.querySelector("#reading .steps").getBoundingClientRect();
    scrollTo({ top: scrollY + steps.top + steps.height * s - innerHeight * 0.6, behavior: "instant" });
  }, share);
  await page.waitForTimeout(700);
};

for (const theme of ["light", "dark"])
  test(`page is accessible and fits, ${theme}`, async ({ page }) => {
    await visit(page, theme);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message || ""}`).slice(0, 5).join(" | ")}`)).toEqual([]);
  });

for (const reducedMotion of ["reduce", "no-preference"])
  test(`fits a 320 pixel phone, motion ${reducedMotion}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await visit(page, "light", reducedMotion);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });

test("the first screen holds the name, the sentence and both links", async ({ page }, info) => {
  const sizes = isMobile(info) ? [[390, 844], [360, 740]] : [[1440, 900], [1280, 720], [768, 1024]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await visit(page);
    for (const target of [page.getByRole("heading", { level: 1 }), page.getByRole("link", { name: "Read the papers" }), page.getByRole("link", { name: "Watch it read a line" })]) await expect(target, `${width} by ${height}`).toBeInViewport({ ratio: 1 });
    const spill = await page.locator("#name").evaluate((el) => [...el.querySelectorAll("h1 span")].at(-1).getBoundingClientRect().right - el.getBoundingClientRect().right);
    expect(spill, `${width} by ${height}`).toBeLessThanOrEqual(1);
  }
});

test("the name is written, read, and can be written again", async ({ page }) => {
  await visit(page, "light", "no-preference");
  const name = page.locator("#name");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("John Charles JT");
  await expect(name).toHaveAttribute("data-state", "read", { timeout: 15000 });
  await page.getByRole("button", { name: "Write it again" }).click();
  await expect(name).toHaveAttribute("data-state", "writing");
  await expect(name).toHaveAttribute("data-state", "read", { timeout: 15000 });
});

test("the story follows the scroll, and the bar always offers a way out", async ({ page }) => {
  await visit(page, "light", "no-preference");
  const canvas = page.locator("#stage canvas");
  const picture = () => canvas.evaluate((el) => el.toDataURL().length);
  await storyAt(page, 0.1);
  await expect(canvas).toBeInViewport();
  const first = await picture();
  expect(await shades(canvas)).toBeGreaterThan(3);
  await storyAt(page, 0.5);
  expect(await picture()).not.toBe(first);
  await page.getByRole("navigation").getByRole("link", { name: "Papers" }).click();
  await expect(page.getByRole("heading", { name: "Papers", exact: true })).toBeInViewport();
});

test("with less motion, all five steps stand as finished pictures", async ({ page }) => {
  await visit(page);
  await expect(page.locator("#stage")).toBeHidden();
  const stills = page.locator(".still canvas");
  await expect(stills).toHaveCount(5);
  for (let i = 0; i < 5; i++) expect(await shades(stills.nth(i)), `step ${i + 1}`).toBeGreaterThan(3);
});

test("motion can be switched off while the page is open", async ({ page }) => {
  await visit(page, "light", "no-preference");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#name")).toHaveAttribute("data-state", "read");
  await expect(page.locator(".still canvas").first()).toBeVisible();
  expect(await shades(page.locator(".still canvas").first())).toBeGreaterThan(3);
});

test("a typed line is prepared and read, and follows the keyboard", async ({ page }) => {
  await visit(page);
  const read = page.locator("#read");
  const position = page.getByRole("slider", { name: "How far the line has been read" });
  await expect(read).toHaveText("write here");
  await page.getByLabel("or type a line").fill("hello billie");
  await expect(read).toHaveText("hello billie");
  await expect(page.locator("#said")).toHaveText(/^Your line is \d+ × 64 pixels\. The model would read it in \d+ steps\.$/);
  await position.focus();
  await page.keyboard.press("Home");
  await expect(position).toHaveAttribute("aria-valuetext", "nothing read yet");
  await page.keyboard.press("End");
  await expect(position).toHaveAttribute("aria-valuetext", "hello billie");
  await page.getByLabel("or type a line").fill("नमस्ते");
  await expect(read).toHaveText("write here");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("a hand-drawn line is measured, and can be undone and cleared", async ({ page }) => {
  await visit(page);
  const sheet = page.locator("#sheet");
  await sheet.scrollIntoViewIfNeeded();
  const box = await sheet.boundingBox();
  const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
  const draw = async (points) => {
    await page.mouse.move(...at(...points[0]));
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...at(...p), { steps: 6 });
    await page.mouse.up();
  };
  const said = page.locator("#said");
  const undo = page.getByRole("button", { name: "Undo" });
  await draw([[0.2, 0.3], [0.3, 0.7], [0.4, 0.3]]);
  await expect(said).toContainText("Your line is");
  const one = await said.textContent();
  await expect(page.getByRole("slider")).toBeHidden();
  await draw([[0.6, 0.3], [0.8, 0.6]]);
  await expect(said).not.toHaveText(one);
  await undo.click();
  await expect(said).toHaveText(one);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(said).toContainText("This line is");
  await expect(undo).toHaveAttribute("aria-disabled", "true");
});

test("the page colour can be switched and is remembered", async ({ page }) => {
  await visit(page);
  await page.getByRole("button", { name: "Dark page" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Light page" })).toBeVisible();
});

test("a citation opens from the keyboard", async ({ page }) => {
  await visit(page);
  await page.locator("summary").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("pre").first()).toBeVisible();
  await expect(page.locator("pre").first()).toContainText("@article{nandihal2025");
});

test("the chart keeps every value on the page and its two dots apart", async ({ page }) => {
  await visit(page);
  for (const row of await page.locator("tbody tr").all()) {
    const [a, b] = await Promise.all([".a span", ".b span"].map((s) => row.locator(s).boundingBox()));
    expect(a.x + a.width <= b.x || b.x + b.width <= a.x).toBe(true);
    for (const v of [a, b]) {
      expect(v.x).toBeGreaterThanOrEqual(0);
      expect(v.x + v.width).toBeLessThanOrEqual(page.viewportSize().width);
    }
  }
});

test("without JavaScript the page still holds everything", async ({ browser, baseURL }, info) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL);
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(10);
  await expect(page.locator(".still img")).toHaveCount(5);
  await expect(page.locator("#signature span").first()).toBeVisible();
  await expect(page.locator(".live")).toBeHidden();
  await expect(page.locator("#theme")).toBeHidden();
  await page.screenshot({ path: `screenshots/${info.project.name}-no-script.png` });
  await context.close();
});

/* Pictures for people to look at. They fail only when the page does. */
const SECTIONS = ["write", "papers", "results", "choices", "projects", "education", "contact"];
for (const theme of ["light", "dark"])
  test(`captures, ${theme}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const shot = (name) => page.screenshot({ path: `screenshots/${info.project.name}-${theme}-${name}.png` });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "no-preference" });
    await page.goto("/");
    for (const ms of [300, 900, 1200]) {
      await page.waitForTimeout(ms);
      await shot(`top-writing-${ms}`);
    }
    await expect(page.locator("#name")).toHaveAttribute("data-state", /read/, { timeout: 15000 });
    await page.waitForTimeout(350);
    await shot("top-reading");
    await expect(page.locator("#name")).toHaveAttribute("data-state", "read", { timeout: 15000 });
    await page.waitForTimeout(400);
    await shot("top");
    await page.locator("#reading").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await shot("reading");
    for (const share of [0, 12, 25, 33, 42, 50, 60, 68, 75, 85, 92, 100]) {
      await storyAt(page, share / 100);
      await shot(`story-${String(share).padStart(3, "0")}`);
    }
    for (const id of SECTIONS) {
      await page.locator(`#${id}`).evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      await page.waitForTimeout(id === "contact" ? 1000 : 300);
      await shot(id);
    }
    await page.waitForTimeout(2200);
    await shot("contact-written");
    await page.locator("#results .chart").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.waitForTimeout(300);
    await shot("results-chart");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/${info.project.name}-${theme}-full.png`, fullPage: true });
  });

test("a slow scroll, on video", async ({ browser, baseURL }, info) => {
  test.setTimeout(180_000);
  const { viewport, isMobile: mobile, hasTouch } = info.project.use;
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch, reducedMotion: "no-preference", recordVideo: { dir: "screenshots/video", size: viewport } });
  const page = await context.newPage();
  await page.goto(baseURL);
  await page.waitForTimeout(4500);
  await page.evaluate(() => new Promise((done) => {
    document.documentElement.style.scrollBehavior = "auto";
    const step = () => {
      scrollBy(0, 9);
      scrollY + innerHeight >= document.documentElement.scrollHeight - 1 ? done() : requestAnimationFrame(step);
    };
    step();
  }));
  await page.waitForTimeout(3000);
  const video = page.video();
  await context.close();
  await video.saveAs(`screenshots/video/${info.project.name}.webm`);
});
