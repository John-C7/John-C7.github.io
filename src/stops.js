// Where the arrow keys stop: at the start of a section where there is one within reach, and otherwise a screenful
// further on. No step is longer than the window, so turning pages never skips a line, and none is only a few lines.
const LINE = 32;
const EPS = 4;

/** `tops` are the starts of the sections in order, `high` is the window and `end` the furthest the page scrolls. */
export function stops(tops, high, end) {
  const page = Math.max(LINE, Math.floor((high - 2 * LINE) / LINE) * LINE);
  const all = [0];
  while (all.at(-1) < end) {
    const at = all.at(-1);
    const top = tops.find((t) => t > at + page / 3);
    all.push(Math.min(top <= at + page ? top : at + page, end));
  }
  return all;
}

/** The next stop after `y` in a direction, 1 or -1. Undefined at either end. */
export const from = (all, y, way) => (way > 0 ? all.find((s) => s > y + EPS) : all.findLast((s) => s < y - EPS));
