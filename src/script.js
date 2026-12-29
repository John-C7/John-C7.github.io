// Writes handwriting stroke by stroke. The words are real text in the page. While the pen moves, a canvas
// stands in for them: the strokes uncover the letters, so the last frame is the text itself.
import { known, outline, place, schedule, upTo, write } from "./pen.js";

export const calm = matchMedia("(prefers-reduced-motion: reduce)");
const [ASCENT, SIDE, TALL] = [1.0772, 0.3, 1.95]; // of the handwriting font, in em

export function writer(inks) {
  let run = 0;
  const clear = () => {
    for (const ink of inks()) {
      ink.parentElement.querySelector("canvas")?.remove();
      ink.classList.remove("hidden");
    }
  };
  /** Says true when the last stroke is down, false if something else came first. */
  function play(ms) {
    const mine = ++run;
    clear();
    if (calm.matches || !inks().every((ink) => known(ink.textContent))) return Promise.resolve(true);
    let far = 0;
    const parts = inks().map((ink) => {
      const text = ink.textContent;
      const letters = document.createRange();
      letters.selectNodeContents(ink);
      const [box, home] = [letters.getBoundingClientRect(), ink.parentElement.getBoundingClientRect()];
      const { fontSize, color } = getComputedStyle(ink);
      const em = parseFloat(fontSize);
      const { strokes, width } = write(text);
      const [w, h] = [(width + 2 * SIDE) * em, TALL * em];
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      const canvas = Object.assign(document.createElement("canvas"), { width: w * dpr, height: h * dpr });
      canvas.style.cssText = `left:${box.left - home.left - SIDE * em}px;top:${box.top - home.top}px;width:${w}px;height:${h}px`;
      const ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      ctx.font = `${em}px Hand`;
      ctx.fontKerning = "none";
      ctx.fillStyle = color;
      const [x, y] = [SIDE * em, Math.round(ASCENT * em)];
      const wide = place(strokes, x, y, em).map((s) => s.map(([a, b, r]) => [a, b, r * 1.5 + em * 0.012]));
      const air = place(strokes, far, 0, 1);
      far += width;
      ink.parentElement.append(canvas);
      ink.classList.add("hidden");
      return { ctx, w, h, x, y, text, wide, air };
    });
    const times = schedule(parts.flatMap((p) => p.air));
    for (const p of parts) p.times = times.splice(0, p.air.length);
    return new Promise((done) => {
      let from;
      const tick = (now) => {
        if (mine !== run) return done(false);
        const t = (now - (from ??= now)) / ms;
        if (t >= 1) return clear(), done(true);
        for (const { ctx, w, h, x, y, text, wide, times } of parts) {
          ctx.globalCompositeOperation = "source-over";
          ctx.clearRect(0, 0, w, h);
          ctx.fill(new Path2D(upTo(wide, times, t).map(outline).join("")));
          ctx.globalCompositeOperation = "source-in";
          ctx.fillText(text, x, y);
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  return { play, stop: () => (run++, clear()) };
}

/** Calls `then` once, when enough of the element is on the screen. */
export function whenSeen(el, then, threshold = 0.4) {
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    then();
  }, { threshold });
  seen.observe(el);
}
