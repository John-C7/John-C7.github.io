// The reading rule behind CTC models, and the toy steps figure 1 uses.
export const BLANK = "";
/** How far the reading head moves at a time, in em of the handwriting. */
export const STEP = 0.15;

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
    for (let i = 0; i < n; i++) steps.push({ x: x + (width * i) / n, width: width / n, char: i === 1 || (i === 2 && n > 2 && char !== " ") ? char : BLANK });
    x += width;
  }
  return steps;
}
