import { BLANK, collapse, layOut } from "./ctc.js";

const root = document.documentElement;
const $ = (sel) => document.querySelector(sel);

/* Theme ------------------------------------------------------------------ */
const button = $("#theme");
const isDark = () => (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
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
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", label);

/* Copy a citation --------------------------------------------------------- */
for (const b of document.querySelectorAll("[data-copy]")) {
  b.hidden = false;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.parentElement.querySelector("pre").textContent);
      b.textContent = "Copied";
    } catch {
      b.textContent = "Select the text to copy it";
    }
    setTimeout(() => (b.textContent = "Copy BibTeX"), 1800);
  });
}

/* Figure 1 ---------------------------------------------------------------- */
const ink = $("#ink");
const strip = $("#steps");
const head = $("#head");
const out = $("#read");
const range = $("#position");
const field = $("#words");
let steps = [];

function draw() {
  const node = ink.firstChild;
  const letters = [];
  let left = Infinity;
  if (node)
    for (let i = 0; i < node.length; i++) {
      const r = document.createRange();
      r.setStart(node, i);
      r.setEnd(node, i + 1);
      const box = r.getBoundingClientRect();
      left = Math.min(left, box.left);
      letters.push({ char: node.data[i], width: box.width });
    }
  const offset = node ? left - strip.getBoundingClientRect().left : 0;
  steps = layOut(letters);
  strip.replaceChildren(
    ...steps.map((s, i) => {
      const el = document.createElement("i");
      el.style.left = `${offset + s.x + s.width / 2}px`;
      if (s.char === BLANK) el.className = "blank";
      else {
        el.textContent = s.char === " " ? "␣" : s.char;
        if (steps[i - 1]?.char === s.char) el.className = "again";
      }
      return el;
    })
  );
  strip.dataset.offset = offset;
  range.max = steps.length;
}

function move(n) {
  range.value = n;
  [...strip.children].forEach((el, i) => el.toggleAttribute("data-seen", i < n));
  const last = steps[n - 1];
  head.style.transform = `translateX(${last ? Number(strip.dataset.offset) + last.x + last.width : Number(strip.dataset.offset)}px)`;
  const text = collapse(steps.slice(0, n).map((s) => s.char));
  out.textContent = text || "\u00a0";
  range.setAttribute("aria-valuetext", text || "nothing read yet");
}

let timer;
const stop = () => clearInterval(timer);
function play() {
  stop();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return move(steps.length);
  let n = 0;
  move(0);
  timer = setInterval(() => (n < steps.length ? move(++n) : stop()), 55);
}

range.addEventListener("input", () => (stop(), move(Number(range.value))));
field.addEventListener("input", () => {
  // The two fonts cover plain Latin letters, so anything else is left out.
  ink.textContent = field.value.replace(/[^ -~]/g, "").trimStart() || " ";
  stop();
  draw();
  move(steps.length);
});
$("#again").addEventListener("click", play);
let width = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === width) return;
  width = innerWidth;
  const done = Number(range.value) === steps.length;
  stop();
  draw();
  move(done ? steps.length : Math.min(Number(range.value), steps.length));
});

document.fonts.load('80px "Hand"').finally(() => {
  $("#fig-1").classList.add("live");
  draw();
  play();
});
