// Figure 1 as HTML: the handwriting with its steps below, used for the page and again when a reader types a line.
import { BLANK, layOut } from "./ctc.js";

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const near = (v) => Math.round(v * 1000) / 1000;

/** One line on a wide page is two on a phone, cut at the space nearest the middle. */
export function cut(text) {
  const spaces = [...text].flatMap((c, i) => (c === " " && text.slice(i).trim() && text.slice(0, i).trim() ? [i + 1] : []));
  if (!spaces.length) return [text];
  const at = spaces.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, at), text.slice(at)];
}

/** `widthOf` gives a letter's width in em. Steps are placed as a share of their run, because their own type is smaller. */
export function setLine(text, widthOf) {
  const runs = cut(text).map((part) => {
    const letters = [...part].map((char) => ({ char, width: widthOf(char) }));
    return { text: part, width: letters.reduce((sum, l) => sum + l.width, 0), steps: layOut(letters) };
  });
  const widths = runs.map((r) => r.width);
  return { runs, wide: widths.reduce((a, b) => a + b, 0), tall: Math.max(...widths) };
}

export const lineHtml = ({ runs }) => runs.map(({ text, width, steps }) => `<span class="run" style="width:${near(width)}em"><span class="ink">${esc(text)}</span>${steps.map((s, i) => {
  const kind = s.char === BLANK ? "blank" : [s.char === " " ? "space" : "", steps[i - 1]?.char === s.char ? "again" : ""].filter(Boolean).join(" ");
  return `<i data-seen${kind ? ` class="${kind}"` : ""} style="left:${near(((s.x + s.width / 2) / width) * 100)}%">${s.char === " " ? "" : esc(s.char)}</i>`;
}).join("")}</span>`).join("");
