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
  await expect(page.locator("html")).toHaveClass(/ready/);
};
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const painted = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const bring = (locator, block = "center") => locator.evaluate((el, at) => el.scrollIntoView({ block: at, behavior: "instant" }), block);
const [LINE, RULE] = [32, 22];

for (const [theme, motion] of [["light", "reduce"], ["dark", "reduce"], ["light", "no-preference"], ["dark", "no-preference"]])
  test(`page is accessible and fits, ${theme}, motion ${motion}`, async ({ page }) => {
    await visit(page, theme, motion);
    await bring(page.locator("#line"));
    await expect(page.locator("#fig-1")).toHaveAttribute("data-state", "read", { timeout: 15000 });
    await bring(page.locator("#graph"));
    await expect(page.locator("#fig-2")).toHaveAttribute("data-state", "ready", { timeout: 15000 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${n.any[0]?.message || ""}`).slice(0, 5).join(" | ")}`)).toEqual([]);
  });

test("nothing runs off the page or into anything else, at any width", async ({ page }, info) => {
  for (const width of isMobile(info) ? [320, 360, 390, 480] : [600, 768, 900, 1024, 1239, 1240, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await visit(page);
    for (const summary of await page.locator("summary").all()) await summary.click();
    expect(await overflow(page), `${width} wide`).toBeLessThanOrEqual(0);
    const out = await page.evaluate(() => [...document.querySelectorAll("main :is(h1, h2, h3, p, li, th, td, pre, button, input, label)")].filter((el) => {
      const b = el.getBoundingClientRect();
      return b.width > 1 && (b.left < 0 || b.right > document.documentElement.clientWidth + 0.5);
    }).map((el) => `${el.tagName} ${el.textContent.slice(0, 30)}`));
    expect(out, `${width} wide`).toEqual([]);
    // Notes in the margin must not lie on each other or on the text.
    const notes = await page.locator(".note").evaluateAll((all) => all.map((n) => n.getBoundingClientRect()).map((b) => [b.left, b.top, b.right, b.bottom]));
    for (const [i, a] of notes.entries()) for (const b of notes.slice(i + 1)) expect(a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] - 1 || b[1] >= a[3] - 1, `${width}: ${a} and ${b}`).toBe(true);
  }
});

test("text rests on the rules, all the way down the page", async ({ page }) => {
  await visit(page);
  await page.evaluate(() => document.fonts.ready);
  const off = await page.evaluate(([line, rule]) => {
    const out = [];
    for (const el of document.querySelectorAll("h1, h2, h3, p, li, th, summary, #line .ink, figcaption, .ln, #words")) {
      if (!el.getClientRects().length || el.closest(".sr, .scale") || getComputedStyle(el).position === "sticky") continue;
      // An empty inline-block has its foot on the baseline of its line.
      const foot = Object.assign(document.createElement("span"), { style: "display:inline-block;width:0;height:0;text-indent:0" });
      // In a flex or grid box the foot would be an item of its own, so its first child is measured.
      const home = el.tagName === "INPUT" ? el.parentElement : /flex|grid/.test(getComputedStyle(el).display) ? el.firstElementChild : el;
      home.prepend(foot);
      const y = foot.getBoundingClientRect().bottom + scrollY;
      foot.remove();
      const away = ((((y - rule) % line) + line) % line + line / 2) % line - line / 2;
      if (away < -3.5 || away > 1.5) out.push(`${el.tagName}.${el.className} "${el.textContent.trim().slice(0, 24)}" ${away.toFixed(1)}`);
    }
    return out;
  }, [LINE, RULE]);
  expect(off).toEqual([]);
});

test("the first screen holds the name, the sentence and the contents", async ({ page }, info) => {
  for (const [width, height] of isMobile(info) ? [[390, 844], [360, 740]] : [[1440, 900], [1280, 720], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await visit(page);
    for (const target of [page.getByRole("heading", { level: 1 }), page.locator(".lede"), page.locator("#contents"), page.locator(".reach:visible")]) await expect(target, `${width} by ${height}`).toBeInViewport({ ratio: 1 });
  }
});

/* Figure 1 ------------------------------------------------------------------- */
test("the line is written, then read, and can be read again", async ({ page }) => {
  await visit(page, "light", "no-preference");
  await bring(page.locator("#line"));
  const figure = page.locator("#fig-1");
  await expect(figure).toHaveAttribute("data-state", "writing");
  await expect(page.locator("#line canvas").first()).toBeAttached();
  await expect(figure).toHaveAttribute("data-state", "read", { timeout: 15000 });
  await expect(page.locator("#line canvas")).toHaveCount(0);
  await expect(page.locator("#read")).toHaveText("read this slowly");
  await page.getByRole("button", { name: "Read it again" }).click();
  await expect(figure).toHaveAttribute("data-state", "reading");
  await expect(figure).toHaveAttribute("data-state", "read", { timeout: 15000 });
});

test("a typed line is read back, and the slider follows the keyboard", async ({ page }) => {
  await visit(page);
  const read = page.locator("#read");
  const position = page.getByRole("slider", { name: "How far the line has been read" });
  await page.getByLabel("Write your own").fill("hello billie");
  await expect(read).toHaveText("hello billie");
  await position.focus();
  await page.keyboard.press("Home");
  await expect(position).toHaveAttribute("aria-valuetext", "nothing read yet");
  await page.keyboard.press("End");
  await expect(position).toHaveAttribute("aria-valuetext", "hello billie");
  for (const text of ["WWWWWWWWWWWWWWWW", "a", "नमस्ते"]) {
    await page.getByLabel("Write your own").fill(text);
    expect(await overflow(page), text).toBeLessThanOrEqual(0);
  }
  await expect(read).toHaveText("read this slowly");
});

/* Figure 2 ------------------------------------------------------------------- */
const said = (page) => page.locator("#said");
test("the band plays once, then an order can be placed and refused", async ({ page }) => {
  await visit(page, "light", "no-preference");
  await bring(page.locator("#graph"));
  const figure = page.locator("#fig-2");
  await expect(figure).toHaveAttribute("data-state", "ready", { timeout: 15000 });
  await expect(said(page)).toContainText("The order at 105 is struck out.");
  const graph = page.locator("#graph");
  await graph.click({ position: { x: 200, y: 22 + 32 } });
  await expect(said(page)).toHaveText("An order at 120 is refused. The band is 80 to 100.");
  await graph.click({ position: { x: 200, y: 22 + 32 * 7 } });
  await expect(said(page)).toHaveText("An order at 90 waits. The band is 80 to 100.");
  await expect(graph).toHaveAttribute("aria-label", /Waiting: 93, 90\./);
});

test("without cancelling, the proof breaks at the order left outside, and mends", async ({ page }) => {
  await visit(page);
  const broken = page.getByText("is not proved");
  await expect(broken).toBeHidden();
  await expect(page.locator("#state")).toHaveText("This holds now.");
  await page.getByLabel("Cancel the orders left outside").focus();
  await page.keyboard.press("Space");
  await expect(broken).toBeVisible();
  await expect(page.locator("#state")).toHaveText("Not now: 105 is outside.");
  await page.keyboard.press("Space");
  await expect(broken).toBeHidden();
});

test("the price moves by button and by slider, one move for one drag", async ({ page }) => {
  await visit(page);
  await page.getByRole("button", { name: "Price goes up" }).click();
  await expect(said(page)).toContainText("The price is 100");
  const slider = page.getByRole("slider", { name: "Price" });
  await expect(slider).toHaveValue("100");
  await slider.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  await expect(said(page)).toContainText("The price is 104, so the band is 94 to 114. The order at 93 is struck out.");
  await page.getByRole("button", { name: "Place an order" }).click();
  await expect(said(page)).toContainText("An order at 110 waits.");
});

test("letting go of the slider ends the move, so a second drag is a new one", async ({ page }) => {
  await visit(page);
  const slider = page.getByRole("slider", { name: "Price" });
  await bring(slider);
  const box = await slider.boundingBox();
  const drag = async (...places) => {
    await page.mouse.move(box.x + box.width * places[0], box.y + box.height / 2);
    await page.mouse.down();
    for (const at of places.slice(1)) await page.mouse.move(box.x + box.width * at, box.y + box.height / 2);
    await page.mouse.up();
  };
  // Starts at 90 with 93 waiting. Up to about 113 strikes it out, and coming back must not bring it back.
  await drag(0.2, 0.5, 0.95);
  await expect(said(page)).toContainText("The order at 93 is struck out.");
  await drag(0.95, 0.5, 0.2);
  await expect(said(page)).not.toContainText("struck out");
  await expect(page.locator("#graph")).toHaveAttribute("aria-label", /No order waits\./);
});

test("nothing the figure says moves its buttons", async ({ page }, info) => {
  for (const width of isMobile(info) ? [320, 340, 360, 371, 390, 430, 480] : [520, 521, 600, 768, 1024, 1239, 1240, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await visit(page);
    await page.evaluate(() => document.fonts.ready);
    const top = () => page.locator("#order").evaluate((el) => el.getBoundingClientRect().top + scrollY);
    const click = (id, times = 1) => page.locator(id).evaluate((el, n) => { while (n--) el.click(); }, times);
    const home = await top();
    const same = async (when) => expect(Math.abs((await top()) - home), `${width} wide, ${when}`).toBeLessThan(1);
    await click("#cancel");
    await same("one order outside");
    await click("#up", 3);
    await click("#order", 12);
    await click("#down", 3);
    await expect(page.locator("#state")).toContainText("more are outside");
    await same("many orders outside");
    await click("#cancel");
    await same("many orders struck out");
    await click("#order", 6);
    await same("an order refused");
  }
});

test("motion can be switched off while a figure moves", async ({ page }) => {
  await visit(page, "light", "no-preference");
  await bring(page.locator("#line"));
  await expect(page.locator("#fig-1")).toHaveAttribute("data-state", "writing");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#fig-1")).toHaveAttribute("data-state", "read");
  await expect(page.locator("#fig-2")).toHaveAttribute("data-state", "ready");
});

/* The rest of the page --------------------------------------------------------- */
test("pen marks are drawn when they come into view", async ({ page }) => {
  await visit(page, "light", "no-preference");
  const mark = page.locator("#contact-h .mark");
  await expect(mark).not.toHaveClass(/drawn/);
  await bring(mark);
  await expect(mark).toHaveClass(/drawn/);
  await expect.poll(() => mark.locator("mask path").evaluate((el) => parseFloat(getComputedStyle(el).strokeDashoffset))).toBe(0);
});

test("the contents mark one place at most, and the last line leads back to them", async ({ page }) => {
  await visit(page);
  const marked = page.locator("#contents [aria-current]");
  await expect(marked).toHaveCount(0);
  await bring(page.locator("#results"), "start");
  await expect(marked).toHaveText("Results");
  await page.getByRole("link", { name: "Back to the contents" }).click();
  await expect(page.locator("#contents")).toBeInViewport();
});

test("contact links stand in the margin on a wide screen, and under the sentence on a phone", async ({ page }, info) => {
  await visit(page);
  const shown = page.locator(".reach a:visible");
  await expect(shown).toHaveText(isMobile(info) ? ["Email", "LinkedIn"] : ["Email", "LinkedIn", "GitHub"]);
  await expect(shown.first()).toHaveAttribute("href", /^mailto:/);
  await expect(shown.nth(1)).toHaveAttribute("href", /linkedin\.com\/in\//);
  const top = (sel) => page.locator(sel).evaluate((el) => el.getBoundingClientRect().top);
  if (isMobile(info)) {
    expect(await top(".reach.inline")).toBeGreaterThan(await top(".lede"));
    expect(await top("#contents")).toBeGreaterThan(await top(".reach.inline"));
  } else expect(await top(".reach.aside")).toBeGreaterThan(await top(".today"));
});

for (const motion of ["reduce", "no-preference"])
  test(`arrow keys turn the page on a wide screen only, motion ${motion}`, async ({ page }, info) => {
    await visit(page, "light", motion);
    const y = () => page.evaluate(() => scrollY);
    await page.keyboard.press("ArrowRight");
    if (isMobile(info)) {
      await painted(page);
      expect(await y()).toBe(0);
      return;
    }
    await expect.poll(y).toBeGreaterThan(300);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(y).toBe(0);
    // Pressed fast, all the way to the end and back.
    for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowRight");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY)).toBeLessThan(2);
    for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowLeft");
    await expect.poll(y).toBe(0);
    // A slider keeps its own arrow keys.
    await page.locator("#price").evaluate((el) => el.focus({ preventScroll: true }));
    const before = await y();
    await page.keyboard.press("ArrowRight");
    await painted(page);
    expect(await y()).toBe(before);
    await expect(page.locator("#price")).toHaveValue("91");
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
  const cite = page.locator(".cite").first();
  await expect(cite).toBeHidden();
  await page.locator("#papers summary").first().focus();
  await page.keyboard.press("Enter");
  await expect(cite).toBeVisible();
  await expect(cite).toContainText("@article{nandihal2025");
});

test("the dots stand where their values are on the scale, and no value is cut off", async ({ page }) => {
  await visit(page);
  const off = await page.locator("tbody tr").evaluateAll((rows) => Math.max(...rows.flatMap((row) => {
    const plot = row.querySelector(".plot div").getBoundingClientRect();
    return ["a", "b"].map((cls, i) => {
      const dot = row.querySelector(`.key.${cls}`).getBoundingClientRect();
      const value = parseFloat(row.children[i + 1].textContent);
      return Math.abs(dot.left + dot.width / 2 - (plot.left + (plot.width * (Math.log10(value) + 1)) / (Math.log10(40) + 1)));
    });
  })));
  expect(off).toBeLessThan(1.5);
});

test("controls are large enough for a finger", async ({ page }) => {
  await visit(page);
  const small = await page.locator(".controls :is(button, input:not([type=checkbox]), label), #theme").evaluateAll((all) => all.filter((el) => el.getBoundingClientRect().height < 43.5).map((el) => el.outerHTML.slice(0, 60)));
  expect(small).toEqual([]);
});

const finished = async (page) => {
  await expect(page.locator("#line .run").first()).toBeVisible();
  await expect(page.locator("#line .ink").first()).not.toHaveCSS("color", "rgba(0, 0, 0, 0)");
  await expect(page.locator("#read")).toHaveText("read this slowly");
  await expect(page.locator("#graph .red")).toBeAttached();
  await expect(page.locator(".controls").first()).toBeHidden();
};
test("if a script fails, both figures stand finished", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.route("**/line.js", (route) => route.abort());
  await page.goto(baseURL);
  await expect(page.locator("html")).not.toHaveClass(/js/);
  await finished(page);
  await context.close();
});

test("without JavaScript the page still holds everything", async ({ browser, baseURL }, info) => {
  const { viewport, isMobile: mobile } = info.project.use;
  const context = await browser.newContext({ javaScriptEnabled: false, viewport, isMobile: mobile });
  const page = await context.newPage();
  await page.goto(baseURL);
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(8);
  await finished(page);
  await expect(page.locator("#theme")).toBeHidden();
  await page.screenshot({ path: `screenshots/${info.project.name}-no-script.png`, fullPage: true });
  await context.close();
});

/* Pictures for people to look at. They fail only when the page does. */
const SECTIONS = ["papers", "results", "proofs", "projects", "education", "awards", "contact"];
for (const theme of ["light", "dark"])
  test(`captures, ${theme}`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const shot = (name) => page.screenshot({ path: `screenshots/${info.project.name}-${theme}-${name}.png` });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "no-preference" });
    await page.goto("/");
    await shot("top");
    await bring(page.locator("#line"));
    let frame = 0;
    for (const ms of [500, 700, 700, 900, 900]) {
      await page.waitForTimeout(ms);
      await shot(`fig-1-${++frame}`);
    }
    await expect(page.locator("#fig-1")).toHaveAttribute("data-state", "read", { timeout: 15000 });
    await shot("fig-1-read");
    for (const id of SECTIONS) {
      await bring(page.locator(`#${id}`), "start");
      await page.waitForTimeout(600);
      await shot(id);
    }
    await page.locator("#replay").evaluate((el) => el.click());
    await bring(page.locator("#graph"), "start");
    for (const at of [1, 2, 3, 4, 5]) {
      await page.waitForTimeout(700);
      await shot(`fig-2-${at}`);
    }
    await page.locator("#cancel").evaluate((el) => el.click());
    for (const at of [1, 2, 3]) {
      await page.waitForTimeout(700);
      await shot(`fig-2-broken-${at}`);
    }
    await page.locator("#order").evaluate((el) => { el.click(); el.click(); el.click(); });
    await page.waitForTimeout(900);
    await shot("fig-2-refused");
    await bring(page.locator(".code"), "start");
    await page.waitForTimeout(600);
    await shot("lean");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await painted(page);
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
