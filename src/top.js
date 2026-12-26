// The name, written and then read. Also the line at the foot of the page, written once it is in view.
import { pen } from "./ink.js";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const name = document.querySelector("#name");
const again = document.querySelector("#again");
const signature = pen(document.querySelector("#signature"));
const farewell = pen(document.querySelector("#farewell"));
const words = [...name.querySelectorAll("h1 span")];
const head = name.querySelector(".head");
let run = 0;
let farewellDone = false;

/** Lights up the printed name as far as the head has come. */
function light(x) {
  for (const w of words) w.style.setProperty("--seen", `${Math.min(100, Math.max(0, ((x - w.offsetLeft) / w.offsetWidth) * 100))}%`);
}
function finish() {
  run++;
  name.dataset.state = "read";
  signature.show();
}
const sweep = (mine) => new Promise((done) => {
  const wide = name.clientWidth;
  let from;
  name.dataset.state = "reading";
  const tick = (now) => {
    if (mine !== run) return;
    const t = Math.min(1, (now - (from ??= now)) / 1100);
    const x = wide * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
    head.style.transform = `translateX(${x}px)`;
    light(x);
    if (t < 1) requestAnimationFrame(tick);
    else done();
  };
  requestAnimationFrame(tick);
});

async function play() {
  if (still.matches) return finish();
  const mine = ++run;
  name.dataset.state = "writing";
  light(0);
  if (!(await signature.play(2800)) || mine !== run) return;
  await sweep(mine);
  if (mine === run) name.dataset.state = "read";
}

const seen = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    seen.unobserve(target);
    if (target === name) play();
    else {
      farewellDone = true;
      still.matches ? farewell.show() : farewell.play(2400);
    }
  }
}, { threshold: 0.35 });
seen.observe(name);
seen.observe(document.querySelector("#farewell"));

again.hidden = false;
again.addEventListener("click", play);
still.addEventListener("change", () => {
  if (!still.matches) return;
  finish();
  if (farewellDone) farewell.show();
});

/** A new width or a new theme: put what is there down again, finished. */
export function redraw() {
  if (name.dataset.state) finish();
  if (farewellDone) farewell.show();
}
