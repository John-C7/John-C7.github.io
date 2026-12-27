// The same drawings as SVG files, for readers without JavaScript. Only the build uses this.
import { frame, strip } from "./story.js";

const C = { field: "#f6bfb5", paper: "#fff", scan: "#fbfafd", shade: "#c3bfd6", stain: "#d9897c", ink: "#151b4a", text: "#151b4a", soft: "#474c78", red: "#c4122f", cut: "#c4122f" };
const n = (v) => +v.toFixed(1);
const points = (pts) => pts.map((p) => `${n(p[0])},${n(p[1])}`).join(" ");
const fade = (alpha) => (alpha < 1 ? ` opacity="${+alpha.toFixed(2)}"` : "");

/** Runs of equal grey as paths, one for each of eight greys. */
function pixels(x, y, k, from = 0, to = strip().w) {
  const { w, h, grey } = strip();
  const runs = {};
  for (let row = 0; row < h; row++)
    for (let col = Math.max(0, from); col < Math.min(w, to); ) {
      const v = Math.round(grey[row * w + col] / 32);
      let end = col + 1;
      while (end < Math.min(w, to) && Math.round(grey[row * w + end] / 32) === v) end++;
      if (v < 8) (runs[v] ??= []).push(`M${col} ${row}h${end - col}v1h-${end - col}z`);
      col = end;
    }
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${+k.toFixed(3)})" shape-rendering="crispEdges">${Object.entries(runs).map(([v, d]) => `<path fill="rgb(${v * 32},${v * 32},${v * 32})" d="${d.join("")}"/>`).join("")}</g>`;
}

const DRAW = {
  shape: (pts, c, a) => `<polygon points="${points(pts)}" fill="${C[c]}"${fade(a)}/>`,
  path: (pts, c, a, w) => `<polyline points="${points(pts)}" fill="none" stroke="${C[c]}" stroke-width="${w}"${fade(a)}/>`,
  ink: (strokes, c, a, m) => `<g transform="matrix(${m.map((v) => +v.toFixed(3)).join(" ")}) scale(.001)" fill="none" stroke="${C[c]}"${fade(a)}>${strokes.map((s) => `<polyline stroke-width="${Math.round((s.reduce((t, p) => t + p[2], 0) / s.length) * 2000)}" points="${s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map((p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`).join(" ")}"/>`).join("")}</g>`,
  specks: (dots, c, a) => `<g fill="${C[c]}"${fade(a)}>${dots.map((d) => `<circle cx="${n(d[0])}" cy="${n(d[1])}" r="${n(d[2])}"/>`).join("")}</g>`,
  dot: (x, y, r, c, a) => DRAW.specks([[x, y, r]], c, a),
  text: (t, x, y, size, c, a, align) => `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" fill="${C[c]}"${align ? ' text-anchor="end"' : ""}${fade(a)}>${t}</text>`,
  cuts: (x, y, step, count, h, c, a) => `<path stroke="${C[c]}" stroke-width="1"${fade(a)} d="${Array.from({ length: count + 1 }, (_, i) => `M${n(x + i * step)} ${n(y)}v${n(h)}`).join("")}"/>`,
  pixels: (x, y, k) => pixels(x, y, k),
  window: (x, y, w, h, from, k) => pixels(x - from * k, y, k, Math.floor(from), Math.ceil(from + w / k)),
};

export function still(progress, size, model) {
  const shapes = frame(progress, size, model).map(([op, ...rest]) => DRAW[op](...rest)).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size.w} ${size.h}" width="${size.w}" height="${size.h}" font-family="'Atkinson Hyperlegible Next',Arial,sans-serif" font-weight="600" stroke-linecap="round" stroke-linejoin="round"><rect width="100%" height="100%" fill="${C.field}"/>${shapes}</svg>\n`;
}
