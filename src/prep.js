// What happens to a written line before the model sees it: a crop, 64 pixels tall, a whole number of steps wide.
import { STEP, TALL, layOutOnGrid } from "./ctc.js";

const EDGE = 2;

/**
 * From the ink's box { l, t, w, h } to the size of the strip and where the ink lands on it.
 * A dash or a dot is given some paper above and below, or it would be stretched into a wall.
 * With letters ([{ char, x }], x as on the sheet) the steps get a letter each.
 */
export function prepare(ink, letters) {
  const h = Math.max(ink.h, ink.w / 24, 12);
  const scale = (TALL - 2 * EDGE) / h;
  const wide = Math.max(2, Math.ceil((ink.w * scale + 2 * EDGE) / STEP)) * STEP;
  const x = EDGE - ink.l * scale;
  const y = TALL / 2 - (ink.t + ink.h / 2) * scale;
  const steps = letters && layOutOnGrid(letters.map((l) => ({ char: l.char, x: x + l.x * scale })), wide);
  const w = steps ? Math.max(wide, steps.length * STEP) : wide;
  return { w, h: TALL, x, y, scale, steps, count: w / STEP };
}

/** How large to show one of its pixels: as large as fits, but never too small to make out. */
export const zoom = (w, room, tallest) => Math.min(tallest / TALL, Math.max(2.25, room / w));

/** Colour to grey, the way a scanner's software does it. */
export function toGrey(rgba) {
  const grey = new Uint8ClampedArray(rgba.length / 4);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return grey;
}
