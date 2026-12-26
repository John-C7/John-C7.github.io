// The reading rule behind CTC models, and the toy steps the drawings on this page use.
export const BLANK = "";
/** Lines are scaled to 64 pixels tall and read 4 pixels at a time. */
export const TALL = 64;
export const STEP = 4;

/** Best-path decoding: merge neighbouring repeats, then drop the blanks. */
export function collapse(steps) {
  return steps.filter((s, i) => s !== steps[i - 1] && s !== BLANK).join("");
}

/**
 * Lays steps over a written line: `letters` is [{ char, width }]. Each letter starts with a blank, which
 * is what keeps the two l's of "still" apart, and a wide letter is named twice, the way a model does.
 */
export function layOut(letters, step = STEP) {
  const steps = [];
  let x = 0;
  for (const { char, width } of letters) {
    const n = Math.max(2, Math.round(width / step));
    for (let i = 0; i < n; i++) steps.push({ x: x + (width * i) / n, width: width / n, char: i === 1 || (i === 2 && n > 3) ? char : BLANK });
    x += width;
  }
  return steps;
}

/** The same, for letters with an x of their own, with every letter's edge moved to the 4 pixel grid. */
export function layOutOnGrid(letters, width) {
  const edge = letters.map((l) => Math.round(l.x / STEP) * STEP);
  edge[0] = 0;
  edge.push(Math.round(width / STEP) * STEP);
  for (let i = 1; i < edge.length; i++) edge[i] = Math.max(edge[i], edge[i - 1] + 2 * STEP);
  return layOut(letters.map(({ char }, i) => ({ char, width: edge[i + 1] - edge[i] })));
}
