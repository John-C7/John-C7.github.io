// Pen strokes as plain geometry. A stroke is a list of [x, y, r]: a round nib of radius r at x, y.
import GLYPHS from "./glyphs.js";

const unpack = (flat) => {
  const pts = [flat.slice(0, 3)];
  for (let i = 3; i < flat.length; i += 3) {
    const [x, y] = pts.at(-1);
    pts.push([x + flat[i], y + flat[i + 1], flat[i + 2]]);
  }
  return pts;
};

/** The strokes of a line in writing order, 1 em = 1, from x = 0 on the baseline y = 0. */
export function write(text) {
  const strokes = [];
  const letters = [];
  let x = 0;
  for (const char of text) {
    const [advance, ...rest] = GLYPHS[char];
    letters.push({ char, x: x / 1000, width: advance / 1000 });
    for (const s of rest) strokes.push(unpack(s).map((p) => [(p[0] + x) / 1000, p[1] / 1000, p[2] / 1000]));
    x += advance;
  }
  return { strokes, letters, width: x / 1000 };
}

export const place = (strokes, x, y, em) => strokes.map((s) => s.map((p) => [x + p[0] * em, y + p[1] * em, p[2] * em]));

export function bounds(strokes) {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of strokes)
    for (const [x, y, n] of s) [l, t, r, b] = [Math.min(l, x - n), Math.min(t, y - n), Math.max(r, x + n), Math.max(b, y + n)];
  return { l, t, r, b, w: r - l, h: b - t };
}

/**
 * When the pen passes each point, from 0 to 1. It slows down in tight curves, eases in and out of a stroke,
 * and takes a moment to travel through the air to the next one.
 */
export function schedule(strokes) {
  let t = 0;
  let last;
  const times = strokes.map((s) => {
    const size = Math.max(...s.map((p) => p[2])) * 20;
    if (last) t += 0.05 + 0.12 * Math.min(2, Math.hypot(s[0][0] - last[0], s[0][1] - last[1]) / size);
    last = s.at(-1);
    return s.map((p, i) => {
      if (!i) return t;
      const [a, c] = [s[i - 1], s[i + 1] ?? p];
      const step = Math.hypot(p[0] - a[0], p[1] - a[1]);
      const turn = Math.abs(Math.atan2((p[0] - a[0]) * (c[1] - p[1]) - (p[1] - a[1]) * (c[0] - p[0]), (p[0] - a[0]) * (c[0] - p[0]) + (p[1] - a[1]) * (c[1] - p[1])));
      const edge = Math.min(i, s.length - i) < s.length / 8 ? 1.6 : 1;
      return (t += (step / size) * (1 + 2.2 * Math.min(1, (turn * size) / (step || 1) / 10)) * edge);
    });
  });
  return times.map((s) => s.map((v) => v / (t || 1)));
}

/** What is on the paper at time t: whole strokes, then a part of the one being drawn. */
export function upTo(strokes, times, t) {
  const out = [];
  for (let k = 0; k < strokes.length; k++) {
    const [s, at] = [strokes[k], times[k]];
    if (at[0] > t || t <= 0) break;
    const n = at.findIndex((v) => v > t);
    if (n < 0) out.push(s);
    else {
      const [a, b] = [s[n - 1], s[n]];
      const f = (t - at[n - 1]) / (at[n] - at[n - 1] || 1);
      out.push([...s.slice(0, n), a.map((v, i) => v + (b[i] - v) * f)]);
    }
  }
  return out;
}

/** Raw pointer samples [x, y, pressure, ms] to a smooth stroke. Fast is thin; a real pen's pressure wins. */
export function fromPointer(samples, size) {
  if (samples.length < 2) return samples.map(([x, y]) => [x, y, size]);
  let r = size;
  const nib = samples.map(([x, y, pressure, ms], i) => {
    const [px, py, , before] = samples[i - 1] ?? samples[1];
    const speed = Math.hypot(x - px, y - py) / Math.max(1, Math.abs(ms - before));
    const want = pressure === null ? size * (1.25 - 0.6 * Math.min(1, speed / 1.6)) : size * (0.45 + 1.1 * pressure);
    return [x, y, (r += (want - r) * 0.3)];
  });
  return smooth(nib, 3);
}

/** Curves between midpoints with the points as control points, so no corner shows. */
export function smooth(line, step) {
  // The width is evened out a little too, or its small steps show along the edge.
  const pts = line.map((p, i) => (i && line[i + 1] ? [p[0], p[1], (line[i - 1][2] + 2 * p[2] + line[i + 1][2]) / 4] : p));
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, c, b] = [i === 1 ? pts[0] : mid(pts[i - 2], pts[i - 1]), pts[i - 1], mid(pts[i - 1], pts[i])];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) {
      const u = k / n;
      out.push(a.map((v, j) => (1 - u) ** 2 * v + 2 * u * (1 - u) * c[j] + u * u * b[j]));
    }
  }
  return [...out, pts.at(-1)];
}
const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
