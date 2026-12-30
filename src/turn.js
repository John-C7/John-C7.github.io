// Left and right arrow keys turn the page on a wide screen. Scrolling is left as it is.
import { calm } from "./script.js";
import { from, stops } from "./stops.js";

const root = document.documentElement;
const wide = matchMedia("(min-width: 900px)");
const places = [...document.querySelectorAll("main > .row")];
let turning;

const go = (y) => scrollTo({ top: y, behavior: "instant" });
function turn(way) {
  // A second press doesn't wait for the page that is still turning.
  turning?.skipTransition();
  const tops = places.map((el, i) => (i ? Math.round(el.getBoundingClientRect().top + scrollY) : 0));
  const y = from(stops(tops, innerHeight, Math.floor(root.scrollHeight - innerHeight)), scrollY, way);
  if (y === undefined) return;
  if (calm.matches || !document.startViewTransition) return go(y);
  root.classList.remove("turn-on", "turn-back");
  root.classList.add(way > 0 ? "turn-on" : "turn-back");
  const mine = (turning = document.startViewTransition(() => go(y)));
  mine.ready.catch(() => {});
  mine.finished.finally(() => {
    if (turning !== mine) return;
    turning = undefined;
    root.classList.remove("turn-on", "turn-back");
  });
}

addEventListener("keydown", (e) => {
  const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!way || !wide.matches || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  // Sliders and text boxes use these keys themselves.
  if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
  e.preventDefault();
  turn(way);
});
