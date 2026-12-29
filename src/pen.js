// Pen strokes as plain geometry. A stroke is a list of [x, y, r]: a round nib of radius r at x, y.
import GLYPHS from "./glyphs.js";

/** Whether every letter of a line is known as strokes. */
export const known = (text) => [...text].every((char) => GLYPHS[char]);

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

const f = (v) => Math.round(v * 100) / 100;
const round = ([x, y, r]) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 1 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-2 * r)} 0`;

/**
 * The outline of a round-nib stroke as SVG path data: one ribbon, there and back, because side by side
 * pieces leave hairlines between them. Circles round off its ends and its sharp turns.
 */
export function outline(stroke) {
  const [there, back] = [[], []];
  let out = "";
  let last;
  stroke.forEach((p, i) => {
    const [x, y, r] = p;
    const [a, b, q] = stroke[i - 1] ?? p;
    const len = Math.hypot(x - a, y - b);
    const n = len ? [(y - b) / len, (a - x) / len] : last;
    if (r > 0.3 && (!i || i === stroke.length - 1)) out += round(p);
    if (last && n[0] * last[0] + n[1] * last[1] < 0.9) out += round([a, b, q]);
    if (len) {
      there.push([a + n[0] * q, b + n[1] * q], [x + n[0] * r, y + n[1] * r]);
      back.push([a - n[0] * q, b - n[1] * q], [x - n[0] * r, y - n[1] * r]);
    }
    last = n;
  });
  const edge = [...there, ...back.reverse()].map(([x, y]) => `${f(x)} ${f(y)}`);
  return edge.length ? `${out}M${edge.join("L")}Z` : out;
}
