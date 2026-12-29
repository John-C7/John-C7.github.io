// Pen marks: underlines, rings, arrows, braces. Each is a list of strokes, [x, y, r] like the letters in pen.js.
import { outline } from "./pen.js";

/** The same seed always gives the same hand. */
export function hand(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A pen lands quickly, presses, and lifts off slowly: thin ends, the last one thinner. */
export const press = (u, r) => r * (0.3 + 0.7 * Math.min(1, u / 0.08)) * (0.15 + 0.85 * Math.min(1, (1 - u) / 0.22) ** 0.7);

function draw(n, r, seed, wobble, at) {
  const next = hand(seed);
  const [a, b, c, d] = [next() * 6.3, next() * 6.3, 4 + next() * 3, 9 + next() * 5];
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const [x, y] = at(u, next);
    const w = wobble * (0.7 * Math.sin(a + u * c) + 0.3 * Math.sin(b + u * d));
    return [x + w * 0.4, y + w, press(u, r)];
  });
}

export const underline = (w, h, seed) => [draw(20, 1.1, seed, 1, (u) => [1 + u * (w - 2), h * 0.6 - u * h * 0.16])];

/** A little more than once around, and never closing on itself. */
export const ring = (w, h, seed) => [draw(40, 1, seed, 0.5, (u) => {
  const angle = -2 - u * 6.9;
  const out = 0.88 + 0.1 * u;
  return [w / 2 + (w / 2 - 1.5) * out * Math.cos(angle), h / 2 + (h / 2 - 1.5) * out * Math.sin(angle)];
})];

/** From the right to a head on the left. */
export const arrow = (w, h, seed) => {
  const [y, dip] = [h * 0.55, h * 0.3];
  return [
    draw(16, 1, seed, 0.5, (u) => [w - 1 - u * (w - 4), y - dip * Math.sin(u * 2.6) + 1]),
    draw(12, 1, seed + 7, 0.2, (u) => (u < 0.5 ? [11 - u * 16, y - 7.5 + u * 13] : [3 + (u - 0.5) * 19, y - 1 + (u - 0.5) * 13])),
  ];
};

export const brace = (w, h, seed) => [draw(48, 1.1, seed, 0.3, (u) => {
  const half = Math.min(1, Math.abs(u - 0.5) * 2);
  // Out from the top, down, a point in the middle, and the same again.
  const x = 0.5 + 0.42 * (1 - Math.min(1, half / 0.16)) ** 2 - 0.42 * Math.max(0, (half - 0.84) / 0.16) ** 2;
  return [x * w, 1.5 + u * (h - 3)];
})];

export const cross = (s, seed) => [
  draw(10, 1.3, seed, 0.3, (u) => [1.5 + u * (s - 3), 2 + u * (s - 4)]),
  draw(10, 1.3, seed + 3, 0.3, (u) => [s - 2 - u * (s - 4), 1.5 + u * (s - 3)]),
];
export const tick = (s, seed) => [draw(16, 1.5, seed, 0.2, (u) => (u < 0.3 ? [s * (0.1 + u * 0.85), s * (0.55 + u * 1.1)] : [s * (0.355 + (u - 0.3) * 0.85), s * (0.88 - (u - 0.3) * 1.15)]))];
/** A dot the size a pen makes when it is turned on the spot. */
export const dot = (s, seed) => [draw(14, 0.9, seed, 0.25, (u) => [s / 2 + s * 0.27 * Math.cos(u * 8), s / 2 + s * 0.27 * Math.sin(u * 8)]), [[s / 2, s / 2, s * 0.27]]];

/**
 * A mark as SVG. With an id it can be drawn on: a mask follows the middle of the stroke, and the style
 * sheet moves its dash. Without one it is simply there.
 */
export function mark(strokes, w, h, kind, id = "") {
  const middle = strokes.map((s) => `M${s.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`).join("");
  const mask = id ? `<mask id="${id}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="${w + 8}" height="${h + 8}"><path pathLength="1" d="${middle}"/></mask>` : "";
  return `<svg class="mark ${kind}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${mask}<path${id ? ` mask="url(#${id})"` : ""} d="${strokes.map(outline).join("")}"/></svg>`;
}
