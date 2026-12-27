import test from "node:test";
import assert from "node:assert/strict";
import { STEP, TALL, collapse } from "../src/ctc.js";
import { bounds, fromPointer, schedule, smooth, upTo, write } from "../src/pen.js";
import { prepare, toGrey, zoom } from "../src/prep.js";
import { LINE, RESTS, STEPS, WIDE, frame, layout, progressAt, spans, steps, strip } from "../src/story.js";
import { still } from "../src/svg.mjs";

const SIZES = [[835, 844], [742, 664], [768, 430], [390, 265], [320, 218]].map(([w, h]) => ({ w, h }));
const texts = (ops) => ops.filter(([op]) => op === "text");

test("the pen starts with nothing, ends with everything and never goes back", () => {
  const { strokes } = write("John Charles JT");
  const times = schedule(strokes);
  const flat = times.flat();
  assert.equal(upTo(strokes, times, 0).length, 0);
  assert.deepEqual(upTo(strokes, times, 1), strokes);
  assert.ok(flat.every((t, i) => t >= 0 && t <= 1 && t >= (flat[i - 1] ?? 0)));
  assert.equal(flat.at(-1), 1);
});

test("a stroke from a pointer is smooth and stays where the hand was", () => {
  const samples = [[10, 10, null, 0], [40, 12, null, 16], [70, 40, null, 32], [70, 80, null, 48]];
  const box = bounds([fromPointer(samples, 3)]);
  assert.ok(box.l >= 5 && box.t >= 5 && box.r <= 76 && box.b <= 86);
  assert.ok(fromPointer(samples, 3).flat().every(Number.isFinite));
  assert.deepEqual(fromPointer([[5, 6, null, 0]], 3), [[5, 6, 3]]);
  const [light, heavy] = [0.1, 1].map((p) => fromPointer(samples.map(([x, y, , ms]) => [x, y, p, ms]), 3).at(-1)[2]);
  assert.ok(heavy > light);
});

test("the strip is 64 pixels tall, cut every 4, and reads back as the line", () => {
  assert.equal(strip().grey.length, WIDE * 64);
  assert.equal(TALL, 64);
  assert.equal(WIDE, steps.length * 4);
  assert.ok(steps.every((s, i) => s.x === i * 4 && s.width === 4));
  assert.equal(collapse(steps.map((s) => s.char)), LINE);
  const dark = strip().grey.filter((v) => v < 128).length / strip().grey.length;
  assert.ok(dark > 0.03 && dark < 0.25, `ink covers ${dark}`);
});

test("every point of the story can be drawn at every size, with nothing undefined", () => {
  const sound = (v) => (Array.isArray(v) ? v.every(sound) : typeof v === "number" ? Number.isFinite(v) : v !== undefined);
  for (const size of SIZES)
    for (let p = 0; p <= STEPS; p += 0.05) {
      const ops = frame(p, size, "A model");
      assert.ok(ops.length > 0, `${p}`);
      assert.ok(sound(ops), `step ${p} at ${size.w} by ${size.h}`);
    }
});

test("words in the drawing stay on the stage at rest, and rows don't run into each other", () => {
  for (const size of SIZES) {
    for (const [i, rest] of RESTS.entries())
      for (const [, text, x, y, px, , , align] of texts(frame(i + rest, size, "Conformer-CTC v3"))) {
        // On a phone the strip and its letters scroll past in step 3, so only their height counts there.
        const wide = text.length * px * 0.56;
        assert.ok(y > 0 && y < size.h, `"${text}" at ${y} of ${size.h}`);
        if (i !== 2 || text.length > 1) assert.ok((align === "right" ? x - wide : x) >= 0 && (align === "right" ? x : x + wide * 0.95) <= size.w + 1, `"${text}" from ${x} at ${size.w} wide`);
      }
    const { rows, table, label } = layout(size);
    for (let r = 1; r < rows.length; r++) assert.ok(rows[r] - rows[r - 1] > table * 0.9 + label, `${size.w} by ${size.h}`);
  }
});

test("the story moves in small steps, so scrolling never makes it jump", () => {
  for (const size of SIZES) {
    const place = (p) => texts(frame(p, size)).filter(([, t]) => t === "y").map(([, , x, y]) => [x, y])[0];
    let before = place(3.02);
    for (let p = 3.03; p < 4; p += 0.01) {
      const now = place(p);
      assert.ok(Math.hypot(now[0] - before[0], now[1] - before[1]) < size.w * 0.2, `at ${p}`);
      before = now;
    }
  }
});

test("the drawing knows how far the steps have scrolled", () => {
  const boxes = [[100, 300], [300, 500], [500, 700]].map(([top, bottom]) => ({ top, bottom }));
  assert.deepEqual([0, 100, 200, 300, 450, 700, 900].map((y) => progressAt(boxes, y)), [0, 0, 0.5, 1, 1.75, 3, 3]);
});

test("on a phone, the text of the step in turn is always clear of the drawing", () => {
  const [line, pitch] = [361, 405];
  for (let first = 1200; first > -1700; first -= 7) {
    const tops = Array.from({ length: STEPS }, (_, i) => first + i * pitch);
    const p = progressAt(spans(tops), line);
    if (p < STEPS) assert.ok(tops[Math.floor(p)] >= line, `${p}`);
    if (p > 0 && p < STEPS) assert.ok(tops[Math.floor(p)] <= line + pitch, `${p}`);
  }
});

test("the pictures on a phone fill the stage, with about as much room above as below", () => {
  for (const size of [{ w: 390, h: 265 }, { w: 320, h: 218 }])
    for (const p of [3.95, 5]) {
      const ops = frame(p, size, "A model");
      const ys = ops.flatMap(([op, ...r]) => (op === "text" ? [r[2] - r[3] * 0.72, r[2]] : op === "path" ? r[0].map((c) => c[1]) : []));
      const [above, below] = [Math.min(...ys), size.h - Math.max(...ys)];
      assert.ok(above >= 0 && below >= 0 && Math.abs(above - below) < size.h * 0.12 && above + below < size.h * 0.3, `${p} at ${size.w}: ${above} above, ${below} below`);
    }
});

test("large ink has no corners", () => {
  const turn = (s) => Math.max(...s.slice(2).map((c, i) => {
    const [a, b] = [s[i], s[i + 1]];
    const [u, v] = [[b[0] - a[0], b[1] - a[1]], [c[0] - b[0], c[1] - b[1]]];
    return Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]));
  }), 0);
  const large = write("write to me").strokes.map((s) => s.map((p) => p.map((v) => v * 280)));
  const [before, after] = [large, large.map((s) => smooth(s, 2))].map((all) => all.reduce((sum, s) => sum + turn(s), 0));
  assert.ok(after < before * 0.6, `${before} to ${after}`);
  for (const [i, s] of large.entries()) assert.deepEqual([smooth(s, 2)[0], smooth(s, 2).at(-1)], [s[0], s.at(-1)], `${i}`);
});

test("written ink becomes 64 pixels tall and a whole number of steps", () => {
  for (const ink of [{ l: 20, t: 30, w: 300, h: 90 }, { l: 0, t: 0, w: 4, h: 4 }, { l: 5, t: 50, w: 500, h: 2 }, { l: 9, t: 9, w: 3, h: 200 }]) {
    const p = prepare(ink);
    assert.equal(p.h, TALL);
    assert.equal(p.w, p.count * STEP);
    assert.ok(p.w >= 8 && p.w < 1600, `${p.w}`);
    const [left, top, right, bottom] = [p.x + ink.l * p.scale, p.y + ink.t * p.scale, p.x + (ink.l + ink.w) * p.scale, p.y + (ink.t + ink.h) * p.scale];
    assert.ok(left >= 0 && top >= 0 && right <= p.w && bottom <= TALL);
  }
});

test("typed letters keep to the grid and read back as typed", () => {
  for (const text of ["hello billie", "still", "a", "iiii ll"]) {
    const letters = [...text].map((char, i) => ({ char, x: 20 + i * 11 }));
    const p = prepare({ l: 20, t: 10, w: text.length * 11, h: 40 }, letters);
    assert.equal(p.steps.length, p.count);
    assert.equal(collapse(p.steps.map((s) => s.char)), text);
  }
});

test("grey is grey, and small strips are shown large", () => {
  assert.deepEqual([...toGrey([255, 255, 255, 255, 0, 0, 0, 255])], [255, 0]);
  assert.equal(zoom(100, 1200, 224), 3.5);
  assert.equal(zoom(600, 340, 224), 2.25);
});

test("each step has a still picture for readers without JavaScript", () => {
  for (const [i, rest] of RESTS.entries()) assert.doesNotMatch(still(i + rest, { w: 720, h: 560 }, "A model"), /NaN|undefined|null/);
});
