import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, baseURL }, info) => {
  info.problems = [];
  page.on("console", (m) => m.type() === "error" && info.problems.push(m.text()));
  page.on("pageerror", (e) => info.problems.push(String(e)));
  page.on("response", (r) => r.status() >= 400 && r.url().startsWith(baseURL) && info.problems.push(`${r.status()} ${r.url()}`));
});
test.afterEach(async ({}, info) => expect(info.problems, "console errors and failed requests").toEqual([]));

const isMobile = (info) => info.project.name === "mobile";
const visit = async (page, colorScheme = "light", reducedMotion = "reduce") => {
  await page.emulateMedia({ colorScheme, reducedMotion });
  await page.goto("/");
  await expect(page.locator("#fig-1")).toHaveClass(/live/);
};
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const theme of ["light", "dark"])
  test(`page is accessible and fits, ${theme}`, async ({ page }, info) => {
    await visit(page, theme);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message || ""}`).slice(0, 5).join(" | ")}`)).toEqual([]);
    const at = `screenshots/${info.project.name}-${theme}`;
    await page.screenshot({ path: `${at}-top.png` });
    await page.screenshot({ path: `${at}-full.png`, fullPage: true });
    await page.locator("#results").scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${at}-results.png` });
  });

test("fits a 320 pixel phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await visit(page);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("the figure reads the line, follows the keyboard and takes new words", async ({ page }, info) => {
  await visit(page);
  const read = page.locator("#read");
  const position = page.getByRole("slider", { name: "How far the line has been read" });
  await expect(read).toHaveText("read this slowly");
  await position.focus();
  await page.keyboard.press("Home");
  await expect(position).toHaveAttribute("aria-valuetext", "nothing read yet");
  await page.keyboard.press("End");
  await expect(read).toHaveText("read this slowly");

  await page.getByLabel("Write your own").fill("hello billie");
  await expect(read).toHaveText("hello billie");
  // Nothing written may run off the board.
  const spill = await page.locator("#ink").evaluate((el) => el.getBoundingClientRect().right - el.parentElement.getBoundingClientRect().right);
  if (!isMobile(info)) expect(spill).toBeLessThanOrEqual(0);
  await page.getByLabel("Write your own").fill("नमस्ते");
  await expect(position).toBeVisible();
});

test("with motion allowed, the figure plays by itself and finishes", async ({ page }) => {
  await visit(page, "light", "no-preference");
  await expect(page.locator("#read")).toHaveText("read this slowly", { timeout: 15000 });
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
  await expect(page.locator("pre").first()).toContainText("@article{nandihal2025");
});

test("without JavaScript the page still holds everything", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL);
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(8);
  await expect(page.locator("#read")).toHaveText("read this slowly");
  await expect(page.locator(".controls")).toBeHidden();
  await context.close();
});
