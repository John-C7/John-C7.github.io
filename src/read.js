// Figure 1: the line is written, then read letter by letter. The slider and the text field work on the same steps.
import { collapse } from "./ctc.js";
import { lineHtml, setLine } from "./line.js";
import { calm, whenSeen, writer } from "./script.js";

const $ = (sel) => document.querySelector(sel);
const [figure, line, head, out, range, field] = ["#fig-1", "#line", "#head", "#read", "#position", "#words"].map($);
const SAMPLE = [...line.querySelectorAll(".ink")].map((el) => el.textContent).join("");
const pen = writer(() => [...line.querySelectorAll(".ink")]);
let steps = [];
let place = 0;
let run = 0;

/** The steps as they stand in the page, whoever put them there. */
function gather() {
  steps = [...line.querySelectorAll("i")].map((el) => ({ el, char: el.classList.contains("space") ? " " : el.textContent }));
  range.max = steps.length;
}

function move(n) {
  range.value = place = n;
  steps.forEach(({ el }, i) => el.toggleAttribute("data-seen", i < n));
  const at = steps[Math.max(0, n - 1)].el;
  const next = steps[n]?.el;
  // The head stands halfway to the next step, or a little past the last one.
  const same = next?.parentElement === at.parentElement;
  const x = n ? at.offsetLeft + (same ? (next.offsetLeft - at.offsetLeft) / 2 : 9) : -4;
  head.style.transform = `translate(${at.parentElement.offsetLeft + x}px, ${at.parentElement.offsetTop}px)`;
  const text = collapse(steps.slice(0, n).map((s) => s.char));
  out.textContent = text || "\u00a0";
  range.setAttribute("aria-valuetext", text || "nothing read yet");
}

function finish() {
  run++;
  pen.stop();
  figure.dataset.state = "read";
  move(steps.length);
}

function read() {
  const mine = ++run;
  pen.stop();
  figure.dataset.state = "reading";
  if (calm.matches) return finish();
  const ms = Math.min(2600, steps.length * 58);
  let from;
  const tick = (now) => {
    if (mine !== run) return;
    const n = Math.min(steps.length, Math.floor(((now - (from ??= now)) / ms) * steps.length));
    if (n !== place) move(n);
    if (n < steps.length) requestAnimationFrame(tick);
    else figure.dataset.state = "read";
  };
  move(0);
  requestAnimationFrame(tick);
}

async function begin() {
  if (calm.matches) return finish();
  const mine = ++run;
  move(0);
  figure.dataset.state = "writing";
  if ((await pen.play(2400)) && mine === run) read();
}

range.addEventListener("input", () => {
  const n = Number(range.value);
  finish();
  move(n);
});
$("#again").addEventListener("click", read);

const ruler = document.createElement("canvas").getContext("2d");
field.addEventListener("input", () => {
  // The two fonts cover plain Latin letters, so anything else is left out.
  const text = field.value.replace(/[^ -~]/g, "").trimStart() || SAMPLE;
  ruler.font = "100px Hand";
  const set = setLine(text, (char) => ruler.measureText(char).width / 100);
  line.innerHTML = lineHtml(set);
  line.style.setProperty("--wide", set.wide);
  line.style.setProperty("--tall", set.tall);
  gather();
  finish();
});

let width = line.clientWidth;
new ResizeObserver(() => {
  if (line.clientWidth === width) return;
  width = line.clientWidth;
  figure.dataset.state === "writing" ? finish() : move(place);
}).observe(line);
calm.addEventListener("change", () => calm.matches && finish());

gather();
document.fonts.load("80px Hand").finally(() => (calm.matches ? finish() : whenSeen(line, begin)));
