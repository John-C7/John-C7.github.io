// Puts shapes on a canvas. Colours are names here and come from the page's theme.
import { TALL } from "./ctc.js";
import { strip } from "./story.js";

const FACE = '"Print", "Print Fallback", sans-serif';
// Paper is light in both themes, so what is drawn on it keeps its colour.
const FIXED = { shade: "#c3bfd6", stain: "#d9897c", ink: "#151b4a", cut: "#c4122f" };

/** The page's colours, read once for each theme. */
export function colours() {
  const css = getComputedStyle(document.documentElement);
  const read = (name) => css.getPropertyValue(`--${name}`).trim();
  return { ...FIXED, paper: read("sheet"), scan: read("scan"), field: read("blot"), text: read("ink"), soft: read("soft"), red: read("red") };
}

/**
 * Round-nib strokes as one path, so that overlaps don't darken when the ink is see-through.
 * Each stroke is one ribbon, there and back, because side by side pieces leave hairlines between them.
 * Circles round off its ends and its sharp turns.
 */
export function nibs(strokes, path = new Path2D()) {
  for (const s of strokes) {
    const [there, back] = [[], []];
    let last;
    s.forEach(([x, y, r], i) => {
      const [a, b, q] = s[i - 1] ?? [x, y, r];
      const len = Math.hypot(x - a, y - b);
      const n = len ? [(y - b) / len, (a - x) / len] : last;
      if (!i || i === s.length - 1 || i % 8 === 0) dot(path, x, y, r);
      if (last && n[0] * last[0] + n[1] * last[1] < 0.96) dot(path, a, b, q);
      if (len) {
        there.push([a + n[0] * q, b + n[1] * q], [x + n[0] * r, y + n[1] * r]);
        back.push([a - n[0] * q, b - n[1] * q], [x - n[0] * r, y - n[1] * r]);
      }
      last = n;
    });
    [...there, ...back.reverse()].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    if (there.length) path.closePath();
  }
  return path;
}
const dot = (path, x, y, r) => {
  path.moveTo(x + r, y);
  path.arc(x, y, r, 0, 7);
};
const paths = new WeakMap();
/** The path of one stroke, made once. */
export function pathOf(stroke) {
  if (!paths.has(stroke)) paths.set(stroke, nibs([stroke]));
  return paths.get(stroke);
}
const pathOfAll = (strokes) => {
  if (!paths.has(strokes)) paths.set(strokes, nibs(strokes));
  return paths.get(strokes);
};

/** Grey pixels as a small picture, to be drawn larger without smoothing. */
export function picture({ w, h, grey }) {
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(w, h);
  grey.forEach((v, i) => image.data.set([v, v, v, 255], i * 4));
  ctx.putImageData(image, 0, 0);
  return canvas;
}
let pixels;

const trace = (ctx, pts) => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
};

const DRAW = {
  shape(ctx, c, pts, colour, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c[colour];
    trace(ctx, pts);
    ctx.fill();
  },
  path(ctx, c, pts, colour, alpha, width) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = c[colour];
    ctx.lineWidth = width;
    trace(ctx, pts);
    ctx.stroke();
  },
  ink(ctx, c, strokes, colour, alpha, matrix) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c[colour];
    ctx.transform(...matrix);
    ctx.fill(pathOfAll(strokes));
    ctx.restore();
  },
  specks(ctx, c, dots, colour, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c[colour];
    ctx.beginPath();
    for (const [x, y, r] of dots) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 7);
    }
    ctx.fill();
  },
  dot: (ctx, c, x, y, r, colour, alpha) => DRAW.specks(ctx, c, [[x, y, r]], colour, alpha),
  text(ctx, c, text, x, y, size, colour, alpha, align = "left") {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c[colour];
    ctx.font = `600 ${size}px ${FACE}`;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  },
  cuts(ctx, c, x, y, step, n, h, colour, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = c[colour];
    for (let i = 0; i <= n; i++) ctx.fillRect(x + i * step - 0.5, y, 1, h);
  },
  pixels(ctx, c, x, y, k, alpha) {
    pixels ??= picture(strip());
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pixels, x, y, pixels.width * k, pixels.height * k);
  },
  window(ctx, c, x, y, w, h, from, k, alpha) {
    pixels ??= picture(strip());
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pixels, x - from * k, y, pixels.width * k, TALL * k);
    ctx.restore();
  },
};

export function paint(ctx, ops, theme) {
  ctx.lineCap = ctx.lineJoin = "round";
  for (const [op, ...rest] of ops) DRAW[op](ctx, theme, ...rest);
  ctx.globalAlpha = 1;
}

/** Sizes a canvas to its box at the screen's real resolution and clears it. */
export function fresh(canvas) {
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const dpr = Math.min(devicePixelRatio || 1, 2.5);
  const ctx = canvas.getContext("2d");
  const [bw, bh] = [Math.round(w * dpr), Math.round(h * dpr)];
  if (canvas.width !== bw || canvas.height !== bh) Object.assign(canvas, { width: bw, height: bh });
  ctx.setTransform(bw / w || 1, 0, 0, bh / h || 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}
