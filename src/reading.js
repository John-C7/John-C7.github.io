// Scrolls the story. Its drawing comes from story.js, one picture for every point of the way.
import { colours, fresh, paint } from "./paint.js";
import { RESTS, STEPS, frame, progressAt, spans, strip } from "./story.js";

const scrolls = matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 500px)");
const steps = [...document.querySelectorAll("#reading .step")];
const says = steps.map((s) => s.querySelector(".say"));
const stage = document.querySelector("#stage");
const canvas = stage.querySelector("canvas");
let theme = colours();
let shown = null;
let near = false;
let waiting = 0;
let last = 0;

const draw = (on, p) => {
  const { ctx, w, h } = fresh(on);
  if (w && h) paint(ctx, frame(p, { w, h }, stage.dataset.model), theme);
};

function target() {
  const box = stage.getBoundingClientRect();
  const beside = steps[0].getBoundingClientRect().right <= box.left + 1;
  if (beside) return progressAt(steps.map((s) => s.getBoundingClientRect()), innerHeight * 0.55);
  return progressAt(spans(says.map((s) => s.getBoundingClientRect().top)), parseFloat(getComputedStyle(stage).top) + box.height + 48);
}

function tick(now) {
  waiting = 0;
  if (!near || !scrolls.matches) return;
  const goal = target();
  const gap = goal - (shown ??= goal);
  // A mouse wheel moves in jumps, so the drawing follows a little behind and smooths them out.
  const pace = 1 - Math.exp(-Math.min(50, now - last || 16) / 70);
  last = now;
  shown = Math.abs(gap) < 0.002 || Math.abs(gap) > 1.5 ? goal : shown + gap * pace;
  draw(canvas, shown);
  if (shown !== goal) ask();
}
function ask() {
  if (!waiting && near) waiting = requestAnimationFrame(tick);
}

function stills() {
  for (const [i, s] of steps.entries()) draw(s.querySelector("canvas"), i + RESTS[i]);
}

export function redraw() {
  theme = colours();
  if (scrolls.matches) {
    last = 0;
    near ? ask() : (shown = null);
  } else stills();
}

new IntersectionObserver((entries) => {
  near = entries.at(-1).isIntersecting;
  ask();
}, { rootMargin: "20% 0px" }).observe(document.querySelector("#reading .story"));
addEventListener("scroll", ask, { passive: true });
scrolls.addEventListener("change", redraw);
redraw();
document.fonts.load('600 20px "Print"').then(redraw, redraw);
// The strip takes a moment to work out, so it is ready before the scroll gets there.
(self.requestIdleCallback ?? setTimeout)(() => strip());
if (steps.length !== STEPS) console.warn("The page and the drawing disagree about the number of steps");
