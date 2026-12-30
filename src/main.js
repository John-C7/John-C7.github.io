import "./read.js";
import "./prove.js";
import "./turn.js";

const root = document.documentElement;
const $ = (sel) => document.querySelector(sel);

/* Theme ------------------------------------------------------------------ */
const button = $("#theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme || (systemDark.matches ? "dark" : "light")) === "dark";
const label = () => (button.textContent = isDark() ? "Light page" : "Dark page");
button.hidden = false;
label();
button.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {}
  label();
});
systemDark.addEventListener("change", label);

/* Copy a citation --------------------------------------------------------- */
for (const b of document.querySelectorAll("[data-copy]")) {
  const text = b.textContent;
  b.hidden = false;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.parentElement.querySelector("pre").textContent);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Select the text to copy it";
    }
    setTimeout(() => (b.textContent = text), 1800);
  });
}

/* Pen marks are drawn when they come into view ---------------------------- */
const seen = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    seen.unobserve(target);
    target.classList.add("drawn");
  }
}, { rootMargin: "0px 0px -12% 0px" });
for (const mark of document.querySelectorAll(".mark:has(mask)")) seen.observe(mark);

/* Mark in the contents where the reader is -------------------------------- */
const links = [...document.querySelectorAll("#contents a")];
const places = links.map((a) => $(a.hash));
let current = -1;
const here = () => {
  const now = places.findLastIndex((el) => el.getBoundingClientRect().top <= innerHeight * 0.45);
  if (now === current) return;
  links[current]?.removeAttribute("aria-current");
  links[now]?.setAttribute("aria-current", "true");
  current = now;
};
addEventListener("scroll", here, { passive: true });
here();

// Without this by the time the page has loaded, it goes back to what it is without scripts.
root.classList.add("ready");
