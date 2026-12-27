// "What happens to one line of handwriting": progress and a size in, a list of shapes out.
// Nothing here touches the page, so the same pictures can be tested, drawn on a canvas or saved as SVG.
import { BLANK, STEP, TALL, layOutOnGrid } from "./ctc.js";
import { bounds, place, write } from "./pen.js";

export const LINE = "every letter counts";
export const SECOND = "every letler counts";
export const STEPS = 5;
/** How far into each step its still picture is taken. */
export const RESTS = [0.95, 0.97, 0.49, 0.95, 1];
const ABOVE = write("some lines are worn out");
const OURS = write(LINE);
const BELOW = write("even the smallest one");

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ramp = (t, a, b) => {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
};

/* The strip: our line at its real size, 64 pixels tall --------------------- */
const MARGIN = 2;
const box = bounds(OURS.strokes);
const EM = (TALL - 2 * MARGIN) / box.h;
export const WIDE = Math.ceil((box.w * EM + 2 * MARGIN) / STEP) * STEP;
const BASE = MARGIN - box.t * EM;
const LEFT = MARGIN - box.l * EM;
export const steps = layOutOnGrid(OURS.letters.map((l) => ({ char: l.char, x: LEFT + l.x * EM })), WIDE);

/** Grey values, 0 for ink and 255 for paper, of strokes drawn on a w by h grid of pixels. */
export function raster(strokes, w, h) {
  const grey = new Uint8ClampedArray(w * h).fill(255);
  for (const s of strokes)
    for (let i = 0; i < s.length; i++) {
      const [a, b] = [s[Math.max(0, i - 1)], s[i]];
      const r = Math.max(a[2], b[2]) + 1;
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); y < Math.min(h, Math.max(a[1], b[1]) + r); y++)
        for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)); x < Math.min(w, Math.max(a[0], b[0]) + r); x++) {
          const u = clamp(((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / (dx * dx + dy * dy || 1));
          const far = Math.hypot(x + 0.5 - a[0] - dx * u, y + 0.5 - a[1] - dy * u);
          grey[y * w + x] = Math.min(grey[y * w + x], 255 - 225 * clamp(mix(a[2], b[2], u) - far + 0.5));
        }
    }
  return grey;
}
let cached;
export const strip = () => (cached ??= { w: WIDE, h: TALL, grey: raster(place(OURS.strokes, LEFT, BASE, EM), WIDE, TALL) });

/* Print, one letter at a time so that each can move -------------------------- */
// Widths of the print face at weight 600, in em. Fixed here so the layout is the same everywhere.
const ADVANCE = { " ": 0.303, c: 0.502, e: 0.555, l: 0.301, n: 0.565, o: 0.567, r: 0.368, s: 0.497, t: 0.36, u: 0.559, v: 0.509, y: 0.499 };
export const printed = (text) => [...text].reduce((w, c) => w + ADVANCE[c], 0);

/* A worn page ---------------------------------------------------------------- */
const noise = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const wear = (() => {
  const r = noise(2917);
  const blob = (x, y, size) => Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    const d = size * (0.86 + 0.09 * Math.sin(a * 3 + x * 9) + 0.05 * Math.sin(a * 5 + y * 7)+ 0.008 * r());
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });
  return {
    stains: [blob(0.8, 0.2, 0.15), blob(0.1, 0.86, 0.11), blob(0.93, 0.66, 0.045)],
    specks: Array.from({ length: 150 }, () => [r(), r(), 0.0008 + 0.0024 * r() ** 3]),
  };
})();
const wavy = (strokes, by) => (by < 0.0005 ? strokes : strokes.map((s) => s.map(([x, y, r]) => [x, y + by * Math.sin(x * 1.25 + 0.6), r])));
const bends = new Map();
/** Our line, still bent by some amount. It straightens in small steps, each worked out once. */
const bent = (by) => {
  const key = Math.round(by * 500);
  if (!bends.has(key)) bends.set(key, wavy(OURS.strokes, key / 500));
  return bends.get(key);
};
const ABOVE_BENT = wavy(ABOVE.strokes, 0.07);
const BELOW_BENT = wavy(BELOW.strokes, -0.08);

const turned = (deg, x, y, scale) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180) * scale, Math.sin((deg * Math.PI) / 180) * scale];
  return [c, s, -s, c, x, y];
};
const through = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];

/** Everything that depends only on the size of the drawing. */
export function layout({ w, h }) {
  const small = w < 560;
  const m = small ? 16 : 32;
  const inner = w - 2 * m;
  const label = small ? 13 : 16;
  const fit = inner / WIDE;
  // One slice has to be wide enough to hold a letter. When the whole line doesn't fit like that, it scrolls past.
  const read = fit >= 2.1 ? fit : Math.max(fit, Math.min(3, (h * (small ? 0.5 : 0.46)) / TALL));
  const top = small ? 34 : Math.round(h * 0.1);
  const under = top + TALL * read;
  const token = clamp(read * STEP * (small ? 1.55 : 1.35), 10, 17);
  const row = under + token * 1.7;
  const big = Math.min(inner / printed(LINE), 96);
  const table = Math.min(inner / (printed(LINE) + 1.4), 68);
  // Where there is no height for both, the strip makes way for the vote.
  const tight = small || h < 560;
  const free = tight ? 14 : under + 14;
  return {
    w, h, small, tight, m, inner, label, fit, read, top, under, token, row, big, table,
    result: small ? h * 0.74 : row + (h - row) * 0.52,
    rows: [0.27, 0.58, 0.9].map((f) => free + (h - free - (tight ? 14 : 30)) * f),
  };
}

export function frame(progress, size, model) {
  const g = { ...layout(size), model };
  const p = clamp(progress, 0, STEPS);
  const ops = [];
  const add = (op, ...rest) => ops.push([op, ...rest]);
  if (p < 2.3) page(add, g, p);
  if (p > 1) line(add, g, p);
  if (p > 2) tokens(add, g, p);
  if (p > 2 && p < 3.2) lens(add, g, p);
  if (p > 4) vote(add, g, p - 4);
  return ops;
}

/** Where our line lies on the page, in stage pixels. */
function scan({ w, h, small }) {
  const pw = Math.min(w * 0.9, h * (small ? 1.25 : 1));
  const ph = Math.min(pw * 0.8, h * 0.88);
  const at = turned(-1.6, w / 2, h / 2, 1);
  const em = (pw * 0.84) / ABOVE.width;
  const spot = (deg, x, y) => turned(deg - 1.6, ...through(at, (x - 0.5) * pw, (y - 0.5) * ph), em);
  return { pw, ph, at, em, lines: [spot(1.7, 0.08, 0.27), spot(-3.4, 0.15, 0.58), spot(1.5, 0.1, 0.83)] };
}
const BOX = [[-0.14, -0.86], [OURS.width + 0.12, -0.86], [OURS.width + 0.12, 0.76], [-0.14, 0.76]];

/* Step 1, a scan, and most of step 2, cutting our line out of it */
function page(add, g, p) {
  const s = scan(g);
  const lift = ramp(p, 1.08, 1.75);
  const gone = ramp(p, 2, 2.25);
  const drop = lift * Math.max(0, g.top + TALL * g.fit + (g.small ? 26 : 44) - (g.h - s.ph) / 2) + gone * g.h * 0.4;
  const alpha = mix(1, 0.62, lift) * (1 - gone);
  const down = (m) => [...m.slice(0, 5), m[5] + drop];
  const sheet = (x, y) => through(down(s.at), (x - 0.5) * s.pw, (y - 0.5) * s.ph);
  const corners = (x0, y0, x1, y1) => [sheet(x0, y0), sheet(x1, y0), sheet(x1, y1), sheet(x0, y1)];
  add("shape", corners(0, 0, 1, 1), "scan", alpha);
  add("shape", corners(0, 0.44, 1, 1), "shade", alpha * 0.3);
  for (const [i, stain] of wear.stains.entries()) {
    const round = stain.map(([x, y]) => sheet(clamp(x), clamp(0.5 + (y - 0.5) * (s.pw / s.ph))));
    add("shape", round, "stain", alpha * (i ? 0.3 : 0.24));
    add("path", [...round, round[0]], "stain", alpha * 0.55, 1.5);
  }
  add("path", [sheet(0, 0.44), sheet(1, 0.44)], "shade", alpha, 1.5);
  // Ink from the back of the sheet, showing through the wrong way round.
  add("ink", BELOW_BENT, "ink", alpha * 0.07, flipped(down(s.lines[0]), s.em));
  add("ink", ABOVE_BENT, "ink", alpha * 0.5, down(s.lines[0]));
  add("ink", BELOW_BENT, "ink", alpha * 0.42, down(s.lines[2]));
  add("specks", wear.specks.map(([x, y, r]) => [...sheet(x, y), r * s.pw]), "ink", alpha * 0.34 * (1 - lift * 0.4));
  if (lift > 0) add("shape", BOX.map((c) => through(down(s.lines[1]), ...c)), "field", ramp(p, 1.08, 1.2) * (1 - gone));
  if (p <= 1) {
    add("ink", bent(0.09), "ink", 0.56, s.lines[1]);
    const drawn = ramp(p, 0.3, 0.66);
    if (drawn > 0) add("path", part([...BOX, BOX[0]].map((c) => through(s.lines[1], ...c)), drawn), "cut", 1, g.small ? 2 : 3);
  }
}
const flipped = ([a, b, c, d, e, f], em) => [-a, -b, c, d, e + a * 9.4, f + b * 9.4 + em * 0.35];

/** The first part of a run of points, by length. */
function part(pts, t) {
  const lengths = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  const out = [pts[0]];
  for (const [i, len] of lengths.entries()) {
    const u = Math.min(1, left / len);
    out.push([mix(pts[i][0], pts[i + 1][0], u), mix(pts[i][1], pts[i + 1][1], u)]);
    if ((left -= len) <= 0) break;
  }
  return out;
}

/* How far the red head has come, in slices, and what the drawing scrolls to -- */
const headAt = (p) => steps.length * clamp((p - 2.2) / 0.64);
/** The blank between the two t's. */
const KEEP = steps.findIndex((s, i) => s.char === BLANK && steps[i - 1]?.char === "t" && steps[i + 1]?.char === "t");

function camera(g, p) {
  const span = WIDE * g.read - g.inner;
  const aim = (slice) => clamp(slice * STEP * g.read - g.inner * 0.55, 0, span);
  return mix(aim(headAt(p)), aim(KEEP), ramp(p, 3, 3.16)) * ramp(p, 2, 2.15);
}

/* Steps 2 and 3, the strip ---------------------------------------------------- */
function line(add, g, p) {
  const s = scan(g);
  const free = ramp(p, 1.08, 1.75);
  // On a phone the strip comes close to be read, then steps back so that the whole line shows again.
  const back = ramp(p, 3.28, 3.5);
  const zoom = ramp(p, 2, 2.15) * (1 - back);
  const k = mix(g.fit, g.read, zoom);
  const cam = camera(g, p) * (1 - back);
  const [x, y] = [g.m - cam, g.top];
  const alpha = g.tight ? 1 - ramp(p, 4, 4.14) : 1;
  if (!alpha) return;
  const rect = [[x, y], [x + WIDE * k, y], [x + WIDE * k, y + TALL * k], [x, y + TALL * k]];
  const from = BOX.map((c) => through(s.lines[1], ...c));
  const now = rect.map((c, i) => c.map((v, j) => mix(from[i][j], v, free)));
  add("shape", now, "paper", alpha);
  if (p < 2.15) {
    const target = [EM * k, 0, 0, EM * k, x + LEFT * k, y + BASE * k];
    const angle = mix(Math.atan2(s.lines[1][1], s.lines[1][0]), 0, free);
    const em = mix(s.em, EM * k, free);
    const m = turned((angle * 180) / Math.PI, mix(s.lines[1][4], target[4], free), mix(s.lines[1][5], target[5], free), em);
    add("ink", bent(0.09 * (1 - ramp(p, 1.3, 1.8))), "ink", mix(0.56, 1, ramp(p, 1.2, 1.7)) * (1 - ramp(p, 2.03, 2.13)), m);
  }
  if (free < 1) add("path", [...now, now[0]], "cut", 1 - ramp(p, 1.55, 1.75), g.small ? 2 : 3);
  const pixels = ramp(p, 2.02, 2.13);
  if (pixels > 0) {
    add("pixels", x, y, k, pixels * alpha);
    const cuts = ramp(p, 2.08, 2.2) * alpha * (1 - 0.6 * ramp(p, 3, 3.2));
    if (cuts > 0) add("cuts", x, y, STEP * k, steps.length, TALL * k, "cut", cuts * 0.5);
  }
  // The measure beside it.
  const sized = ramp(p, 1.72, 1.9) * alpha;
  if (sized > 0) {
    const [bx, t] = [g.m * 0.5, g.small ? 3 : 5];
    const mid = y + (TALL * k) / 2;
    const near = sized * (g.read === g.fit ? 1 : clamp(1 - zoom * 4));
    if (near) for (const way of [-1, 1]) {
      const end = mid + (way * TALL * k * sized) / 2;
      add("path", [[bx, mid], [bx, end]], "text", near, 1.5);
      add("path", [[bx - t, end], [bx + t, end]], "text", near, 1.5);
    }
    add("text", "64 pixels tall", g.m, y - g.label * 0.75, g.label, "text", sized);
    const sliced = ramp(p, 2.1, 2.2) * (1 - ramp(p, 3, 3.1));
    if (sliced > 0) add("text", g.small ? "a cut every 4" : "a cut every 4 pixels", g.w - g.m, y - g.label * 0.75, g.label, "text", sliced, "right");
  }
  const reading = ramp(p, 2.14, 2.2) * (1 - ramp(p, 2.94, 3));
  if (reading > 0) {
    const hx = x + headAt(p) * STEP * g.read;
    add("path", [[hx, y - 6], [hx, g.row + g.token * 0.55]], "red", reading, 3);
    add("path", [[hx, y], [hx, g.under]], "cut", reading, 3);
  }
}

/* Step 3's close-up: the slices around the head, and the guess for the one under it */
function lens(add, g, p) {
  const alpha = ramp(p, 2.12, 2.24) * (1 - ramp(p, 3, 3.12));
  if (!alpha) return;
  const at = clamp(headAt(p), 0, steps.length - 0.01);
  const i = Math.floor(at);
  const char = steps[i].char;
  const from = g.row + g.token * 1.6;
  const free = g.h - from;
  if (g.small) {
    // No room for the close-up on a phone, where the strip itself is already large.
    const y = from + free * 0.62;
    add("text", char === BLANK ? "This slice says blank" : char === " " ? "This slice says space" : "This slice says", g.m, y, g.label + 2, "text", alpha);
    if (char.trim()) add("text", char, g.m + 122, y + 6, Math.min(56, free * 0.75), "text", alpha);
    return;
  }
  const around = 5;
  const k = Math.min((free * 0.86) / TALL, (g.inner * 0.42) / ((2 * around + 1) * STEP));
  const [x, y, w, h] = [g.m, from + (free - TALL * k) * 0.45, (2 * around + 1) * STEP * k, TALL * k];
  add("shape", [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], "paper", alpha);
  add("window", x, y, w, h, (i - around) * STEP, k, alpha);
  add("cuts", x, y, STEP * k, 2 * around + 1, h, "cut", alpha * 0.3);
  const cut = [[x + around * STEP * k, y], [x + (around + 1) * STEP * k, y]];
  add("path", [...cut, [cut[1][0], y + h], [cut[0][0], y + h], cut[0]], "cut", alpha, 4);
  const gx = x + w + g.inner * 0.09;
  add("text", "This slice says", gx, y + g.label, g.label + 2, "text", alpha);
  const size = Math.min(h * 0.78, g.inner * 0.4);
  if (char.trim()) add("text", char, gx, y + h * 0.5 + size * 0.28, size, "text", alpha);
  else {
    add("dot", gx + 12, y + h * 0.5, 12, "soft", alpha);
    add("text", char ? "space" : "blank", gx + 40, y + h * 0.5 + 14, 42, "text", alpha);
  }
}

/* Steps 3 to 5: the letters under the slices, merged, and set as print --------- */
const merged = [];
for (const [i, s] of steps.entries()) if (s.char !== BLANK && s.char !== steps[i - 1]?.char) merged.push(i);

function tokens(add, g, p) {
  const x0 = g.m - camera(g, p);
  const head = headAt(p);
  const centre = (i) => x0 + (i + 0.5) * STEP * g.read;
  const slide = (n) => ramp(p, 3.32 + 0.1 * (n / merged.length), 3.62 + 0.1 * (n / merged.length));
  const join = ramp(p, 3.1, 3.26);
  const vanish = ramp(p, 3.24, 3.36);
  const seat = seats(g.big, g.m + (g.inner - printed(LINE) * g.big) / 2);
  const next = lined(g);
  const last = ramp(p, 4.02, 4.2);
  for (const [i, s] of steps.entries()) {
    if (i >= head && p < 3) break;
    const n = merged.indexOf(i);
    if (n >= 0) {
      const u = slide(n);
      const size = mix(mix(g.token, g.big, u), g.table, last);
      const lead = (ADVANCE[s.char] * size) / 2;
      const x = mix(mix(centre(i), seat[n] + (ADVANCE[s.char] * g.big) / 2, u), next[n] + (ADVANCE[s.char] * g.table) / 2, last) - lead;
      const y = mix(mix(g.row, g.result, u), g.rows[0], last);
      if (s.char === " ") {
        if (u < 1) add("path", [[x, y - 1], [x, y + 3], [x + 2 * lead * 1.6, y + 3], [x + 2 * lead * 1.6, y - 1]], "soft", 1 - vanish, 1.5);
      } else add("text", s.char, x, y, size, "text", 1);
    } else if (s.char === BLANK) {
      if (i !== KEEP && vanish < 1) add("dot", centre(i), g.row - g.token * 0.3, g.small ? 1.6 : 2, "text", 0.7 * (1 - vanish));
    } else if (join < 1) {
      const size = g.token;
      if (s.char === " ") continue;
      add("text", s.char, mix(centre(i), centre(i - 1), join) - (ADVANCE[s.char] * size) / 2, g.row, size, "text", 1 - ramp(p, 3.2, 3.26));
    }
  }
  if (head > KEEP || p >= 3) kept(add, g, p, centre(KEEP), seat);
}

/** The blank between the two t's, the reason they aren't read as one. */
function kept(add, g, p, x, seat) {
  const after = [...LINE].findIndex((c, i) => c === "t" && LINE[i - 1] === "t");
  const u = ramp(p, 3.32 + 0.1 * (after / LINE.length), 3.62 + 0.1 * (after / LINE.length));
  const away = 1 - ramp(p, 4, 4.12);
  if (!away) return;
  const cx = mix(x, seat[after], u);
  const cy = mix(g.row - g.token * 0.3, g.result - g.big * 0.3, u);
  add("dot", cx, cy, mix(g.small ? 1.6 : 2, g.small ? 2.5 : 4, u), "red", p < 3 ? 0.7 : away);
  const shown = ramp(p, 3.08, 3.24) * away;
  if (!shown) return;
  const r = mix(g.token * 1.35, g.big * 0.6, u);
  add("path", part(ring(cx, cy, r), shown), "red", 1, g.small ? 2 : 3);
  const text = "This blank keeps the two t’s apart";
  const wide = g.label * 15.6;
  const tx = clamp(cx - wide / 2, g.m, g.w - g.m - wide);
  const ty = cy + r + g.label * 1.9;
  add("path", [[cx, cy + r + 2], [cx, ty - g.label * 1.05]], "red", shown, 1.5);
  add("text", text, tx, ty, g.label, "text", shown);
}
/** A loop a hand would draw: it overshoots where it closes. */
const ring = (x, y, r) => Array.from({ length: 41 }, (_, i) => {
  const a = -1.9 + (i / 40) * Math.PI * 2.12;
  return [x + Math.cos(a) * r * (1 + 0.05 * Math.sin(a * 2)), y + Math.sin(a) * r * (0.94 + 0.05 * (i / 40))];
});

const seats = (size, x, text = LINE) => [...text].map((c) => {
  const at = x;
  x += ADVANCE[c] * size;
  return at;
});

/** The three words as columns wide enough for both engines' reading: [{ word, x, letters }] */
function columns(g, text = LINE) {
  const [ours, theirs] = [LINE.split(" "), SECOND.split(" ")];
  const widest = ours.map((w, i) => Math.max(printed(w), printed(theirs[i])) * g.table);
  const space = (g.inner - widest.reduce((a, b) => a + b)) / 2;
  let x = g.m;
  return text.split(" ").map((word, i) => {
    const col = { word, x, letters: seats(g.table, x, word) };
    x += widest[i] + space;
    return col;
  });
}
/** Where every letter of the line goes in those columns. A space sits after its word. */
const lined = (g) => columns(g).flatMap(({ word, x, letters }) => [...letters, x + printed(word) * g.table]);

/* Step 5: a second engine, and a vote on every word ------------------------------- */
function vote(add, g, t) {
  const second = columns(g, SECOND);
  const words = LINE.split(" ");
  const [a, b, c] = g.rows;
  const name = (text, y, alpha) => alpha && add("text", text, g.m, y - g.table * 0.72 - g.label * 0.75, g.label, "text", alpha);
  name(g.model, a, ramp(t, 0.12, 0.24));
  const come = ramp(t, 0.2, 0.38);
  name("PP-OCRv6", b, come);
  name("The vote", c, ramp(t, 0.6, 0.7));
  for (const [i, col] of second.entries()) {
    const same = col.word === words[i];
    if (come) for (const [k, ch] of [...col.word].entries()) add("text", ch, col.letters[k] + (1 - come) * g.inner * 0.12, b, g.table, "text", come);
    const mid = col.x + (printed(words[i]) * g.table) / 2;
    const met = ramp(t, 0.36 + i * 0.05, 0.46 + i * 0.05);
    const [y0, y1] = [a + g.table * 0.3, b - g.table * 0.72 - g.label * 1.9];
    if (met) add("path", part([[mid, y0], [mid, y1]], met), same ? "text" : "red", 1, same ? 2 : 3, same ? 0 : 5);
    if (!same && met) {
      const k = [...col.word].findIndex((ch, n) => ch !== words[i][n]);
      add("path", part([[col.letters[k] - g.table * 0.05, b + g.table * 0.17], [col.letters[k] + ADVANCE[col.word[k]] * g.table + g.table * 0.05, b + g.table * 0.17]], met), "red", 1, g.small ? 3 : 5);
    }
    const won = ramp(t, 0.58 + i * 0.05, 0.72 + i * 0.05);
    if (won) {
      const at = seats(g.table, col.x, words[i]);
      for (const [k, ch] of [...words[i]].entries()) add("text", ch, at[k], mix(b + g.table * 0.6, c, won), g.table, "text", won);
    }
    const flag = ramp(t, 0.76, 0.88);
    if (!same && flag) {
      const [l, r, top, bottom] = [col.x - g.table * 0.2, col.x + printed(words[i]) * g.table + g.table * 0.2, c - g.table * 0.86, c + g.table * 0.3];
      add("path", part([[l, bottom], [l, top], [r, top], [r, bottom], [l, bottom]], flag), "red", 1, g.small ? 2 : 3);
      add("text", "flagged", r, top - g.label * 0.5, g.label, "text", flag, "right");
    }
  }
}

/**
 * Below the drawing, a step lasts until its text comes up to the drawing, so the text in turn is never covered.
 * From the top edges of the texts to the boxes progressAt takes.
 */
export const spans = (tops) => tops.map((bottom, i) => ({ top: tops[i - 1] ?? 2 * tops[0] - tops[1], bottom }));

/** Progress from the step boxes on screen: which box holds the reading line, and how far down it. */
export function progressAt(boxes, y) {
  if (y <= boxes[0].top) return 0;
  const i = boxes.findIndex((b) => y < b.bottom);
  if (i < 0) return boxes.length;
  return i + clamp((y - boxes[i].top) / (boxes[i].bottom - boxes[i].top));
}
