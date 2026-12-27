import { redraw as redrawTop } from "./top.js";
import { redraw as redrawReading } from "./reading.js";
import { redraw as redrawPad } from "./pad.js";

const root = document.documentElement;
const $ = (sel) => document.querySelector(sel);

/* Theme ------------------------------------------------------------------ */
const button = $("#theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme || (systemDark.matches ? "dark" : "light")) === "dark";
const label = () => (button.innerHTML = `${isDark() ? "Light" : "Dark"}<span class="sr"> page</span>`);
const repaint = () => {
  label();
  redrawTop();
  redrawReading();
  redrawPad();
};
button.hidden = false;
label();
button.addEventListener("click", () => {
  const change = () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try {
      localStorage.setItem("theme", root.dataset.theme);
    } catch {}
    repaint();
  };
  // The new colour spreads from the button like ink from a spill.
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const box = button.getBoundingClientRect();
  root.style.setProperty("--spill", `${box.left + box.width / 2}px ${box.top + box.height / 2}px`);
  document.startViewTransition(change);
});
systemDark.addEventListener("change", repaint);

/* A drawing whose box has changed size is drawn again -------------------- */
const sizes = new Map();
const watch = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const size = `${Math.round(contentRect.width)} ${Math.round(contentRect.height)}`;
    const before = sizes.get(target);
    sizes.set(target, size);
    if (before && before !== size) target.redraw();
  }
});
for (const [sel, redraw] of [["#signature", redrawTop], ["#reading .story", redrawReading], ["#stage", redrawReading], ["#sheet", redrawPad]]) {
  const el = $(sel);
  el.redraw = redraw;
  watch.observe(el);
}

/* Copy a citation or the address ------------------------------------------ */
for (const b of document.querySelectorAll("[data-copy]")) {
  const text = b.textContent;
  b.hidden = false;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy || b.parentElement.querySelector("pre").textContent);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Select the text to copy it";
    }
    setTimeout(() => (b.textContent = text), 1800);
  });
}

/* Mark where the reader is -------------------------------------------------- */
const links = [...document.querySelectorAll(".bar nav a")];
const places = links.map((a) => $(a.hash));
let current = -1;
const mark = () => {
  const now = places.findLastIndex((el) => el.getBoundingClientRect().top <= innerHeight * 0.45);
  if (now === current) return;
  links[current]?.removeAttribute("aria-current");
  links[now]?.setAttribute("aria-current", "true");
  current = now;
};
addEventListener("scroll", mark, { passive: true });
mark();

// Without this by the time the page has loaded, it goes back to what it is without scripts.
root.classList.add("ready");
