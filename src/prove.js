// Figure 2: a book the reader can push around, with the proof beside it.
import { ledger, tell, verdict } from "./band.js";
import { DEMO, HIGH, describe, nextOrder, priceAt, scene } from "./graph.js";
import { calm, whenSeen, writer } from "./script.js";

const $ = (sel) => document.querySelector(sel);
const [figure, graph, said, slider, cancel, broken] = ["#fig-2", "#graph", "#said", "#price", "#cancel", "#broken"].map($);
const steps = [...figure.querySelectorAll(".argument li")];
const red = writer(() => [...broken.querySelectorAll(".ink")]);
let events = [...DEMO];
let run = 0;
let placed = 0;
let sliding = false;

const paint = (t) => {
  // Before the first layout there is no room to draw in. The observer below paints once there is.
  if (!graph.clientWidth) return;
  const svg = graph.firstElementChild;
  svg.setAttribute("viewBox", `0 0 ${graph.clientWidth} ${HIGH}`);
  svg.innerHTML = scene(events, cancel.checked, graph.clientWidth, t);
};
const price = () => ledger(events, cancel.checked).ref;

/** Everything around the graph, once an event is over. */
function settle() {
  const { holds, step, words } = verdict(events, cancel.checked);
  figure.toggleAttribute("data-broken", !holds);
  $("#state").textContent = words;
  if (broken.hidden !== holds) {
    broken.hidden = holds;
    holds ? red.stop() : red.play(1500);
  }
  point(step);
  graph.setAttribute("aria-label", describe(events, cancel.checked));
  said.textContent = tell(events, cancel.checked);
  slider.value = price();
}
const point = (n) => steps.forEach((li, i) => li.toggleAttribute("data-now", i === n));

/** Draws the last event as it happens. Says false if another one came in between. */
function happen() {
  const mine = ++run;
  if (calm.matches || !events.length) return paint(1), settle(), Promise.resolve(true);
  const ms = "move" in events.at(-1) ? 900 : 600;
  point(1);
  return new Promise((done) => {
    let from;
    const tick = (now) => {
      if (mine !== run) return done(false);
      const t = Math.min(1, (now - (from ??= now)) / ms);
      paint(t);
      if (t < 1) return requestAnimationFrame(tick);
      settle();
      done(true);
    };
    requestAnimationFrame(tick);
  });
}

async function play() {
  sliding = false;
  events = [];
  figure.dataset.state = "playing";
  if (calm.matches) events = [...DEMO];
  await happen();
  for (const event of calm.matches ? [] : DEMO) {
    const mine = run;
    await new Promise((done) => setTimeout(done, 350));
    if (mine !== run) return;
    events = [...events, event];
    if (!(await happen())) return;
  }
  figure.dataset.state = "ready";
}

/** The reader's own events. From here on, what happens is also read out. */
function add(event) {
  said.setAttribute("aria-live", "polite");
  figure.dataset.state = "ready";
  sliding = false;
  events = [...events, event];
  happen();
}
function shift(by) {
  const to = Math.min(Number(slider.max), Math.max(Number(slider.min), price() + by));
  if (to !== price()) add({ move: to });
  else said.textContent = `The graph ends here, at ${to}.`;
}

$("#order").addEventListener("click", () => add({ order: nextOrder(price(), placed++) }));
$("#up").addEventListener("click", () => shift(10));
$("#down").addEventListener("click", () => shift(-10));
$("#replay").addEventListener("click", play);
graph.addEventListener("click", (e) => add({ order: priceAt(e.clientY - graph.getBoundingClientRect().top) }));
slider.addEventListener("input", () => {
  // One drag is one move of the price, however many places it passes.
  const move = { move: Number(slider.value) };
  if (!sliding) add(move);
  else events = [...events.slice(0, -1), move];
  sliding = true;
  run++;
  paint(1);
  settle();
});
// Letting go ends the drag, so the next one is a move of its own.
for (const end of ["pointerdown", "pointerup", "pointercancel", "blur"]) slider.addEventListener(end, () => (sliding = false));
cancel.addEventListener("change", () => {
  // The same events again under the other rule, so the difference is only the rule.
  said.setAttribute("aria-live", "polite");
  figure.dataset.state = "ready";
  run++;
  paint(1);
  settle();
});

let width = 0;
new ResizeObserver(() => {
  if (graph.clientWidth === width) return;
  width = graph.clientWidth;
  paint(1);
}).observe(graph);
calm.addEventListener("change", () => {
  if (!calm.matches) return;
  red.stop();
  if (figure.dataset.state !== "ready") play();
});

if (calm.matches) play();
else {
  // Emptied while it is still out of sight, so nothing vanishes in front of the reader.
  events = [];
  paint(1);
  settle();
  whenSeen(graph, () => figure.dataset.state !== "ready" && play());
}
