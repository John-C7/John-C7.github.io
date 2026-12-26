// Big words in pen strokes: the signature at the top and the last line at the bottom.
import { bounds, place, schedule, upTo, write } from "./pen.js";
import { fresh, nibs } from "./paint.js";

/** Between two baselines, in em. The style sheet sets the same distance for the plain text version. */
export const PITCH = 0.95;

/** Words on one line, or one under another: the first on the left, the last on the right, any others between. */
export function compose(words, { stacked, w, em }) {
  const lines = (stacked ? words : [words.join(" ")]).map((t) => write(t).strokes);
  const top = -bounds(lines[0]).t * em;
  return lines.flatMap((strokes, i) => {
    const box = bounds(strokes);
    const free = Math.max(0, w - box.w * em);
    const share = lines.length > 1 ? i / (lines.length - 1) : 0;
    return place(strokes, free * share - box.l * em, top + i * PITCH * em, em);
  });
}

/** Hands back play(ms), which writes the words and says when it is done, and show(), which just has them there. */
export function pen(el) {
  const canvas = el.querySelector("canvas");
  const words = [...el.querySelectorAll("span")].map((s) => s.textContent);
  let run = 0;
  const draw = (t) => {
    const style = getComputedStyle(el);
    const { ctx, w } = fresh(canvas);
    const strokes = compose(words, { stacked: style.getPropertyValue("--stacked").trim() === "1", w, em: parseFloat(style.fontSize) });
    ctx.fillStyle = style.color;
    ctx.fill(nibs(t < 1 ? upTo(strokes, schedule(strokes), t) : strokes));
  };
  return {
    show: () => (run++, draw(1)),
    clear: () => (run++, draw(0)),
    play: (ms) => new Promise((done) => {
      const mine = ++run;
      let from;
      const tick = (now) => {
        if (mine !== run) return done(false);
        const t = (now - (from ??= now)) / ms;
        draw(t);
        if (t < 1) requestAnimationFrame(tick);
        else done(true);
      };
      requestAnimationFrame(tick);
    }),
  };
}
