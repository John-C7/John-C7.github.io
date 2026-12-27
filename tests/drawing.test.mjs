import test from "node:test";
import assert from "node:assert/strict";
import { WIDTH, inside, ledger, run, safe, step, tell } from "../src/band.js";
import { BLANK, collapse } from "../src/ctc.js";
import { DEMO, HIGH, HIGHEST, LOW, describe, nextOrder, priceAt, refAt, scene, yOf } from "../src/graph.js";
import { cut, lineHtml, setLine } from "../src/line.js";
import { arrow, brace, cross, dot, hand, mark, ring, tick, underline } from "../src/marks.js";
import { known, outline, schedule, upTo, write } from "../src/pen.js";

test("the pen starts with nothing, ends with everything and never goes back", () => {
  const { strokes } = write("read this slowly");
  const times = schedule(strokes);
  const flat = times.flat();
  assert.equal(upTo(strokes, times, 0).length, 0);
  assert.deepEqual(upTo(strokes, times, 1), strokes);
  assert.ok(flat.every((t, i) => t >= 0 && t <= 1 && t >= (flat[i - 1] ?? 0)));
  assert.equal(flat.at(-1), 1);
});

test("every word the page writes by hand is known as strokes", () => {
  for (const words of ["read this slowly", "this case", "is not proved"]) assert.ok(known(words), words);
  assert.ok(!known("quiz"));
});

test("an outline is closed, and stays within a nib of its stroke", () => {
  const d = outline([[0, 0, 2], [10, 0, 2], [10, 10, 2]]);
  assert.match(d, /Z$/);
  for (const [, x, y] of d.slice(d.lastIndexOf("M")).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) assert.ok(x >= -2 && x <= 12 && y >= -2 && y <= 12, `${x} ${y}`);
});

test("a pen mark is the same for the same seed, differs for another, and keeps to its box", () => {
  assert.notEqual(hand(1)(), hand(2)());
  const shapes = [["underline", (n) => underline(130, 8, n), 130, 8], ["ring", (n) => ring(76, 32, n), 76, 32], ["arrow", (n) => arrow(40, 20, n), 40, 20], ["brace", (n) => brace(14, 190, n), 14, 190], ["cross", (n) => cross(15, n), 15, 15], ["tick", (n) => tick(20, n), 20, 20], ["dot", (n) => dot(14, n), 14, 14]];
  for (const [name, shape, w, h] of shapes) {
    assert.deepEqual(shape(3), shape(3), name);
    assert.notDeepEqual(shape(3), shape(4), name);
    for (let seed = 1; seed < 60; seed++) for (const [x, y, r] of shape(seed).flat()) assert.ok(r > 0 && x > -3 && x < w + 3 && y > -3 && y < h + 3, `${name} ${seed}: ${x} ${y} ${r}`);
    assert.doesNotMatch(mark(shape(1), w, h, name, "m1"), /NaN|undefined/);
  }
});

test("pen strokes taper: thin where they start, thinner where they end", () => {
  const [line] = underline(120, 8, 5);
  const thick = Math.max(...line.map((p) => p[2]));
  assert.ok(line[0][2] < thick * 0.5 && line.at(-1)[2] < thick * 0.3);
});

test("the line of figure 1 is cut at a space, and reads back as itself over both parts", () => {
  assert.deepEqual(cut("read this slowly"), ["read this ", "slowly"]);
  assert.deepEqual(cut("billie"), ["billie"]);
  for (const text of ["read this slowly", "still still", "a", "iiii ll", "a b", "ends in space "]) {
    const { runs, wide, tall } = setLine(text, (c) => (c === " " ? 0.5 : c === "i" ? 0.23 : 0.6));
    assert.equal(runs.map((r) => r.text).join(""), text);
    assert.equal(collapse(runs.flatMap((r) => r.steps.map((s) => s.char))), text);
    assert.ok(tall <= wide && tall > 0);
  }
});

test("steps stand inside their line in reading order, blanks and repeats marked, and typed code stays text", () => {
  const set = setLine("read this slowly", (c) => write(c).width);
  const html = lineHtml(set);
  const count = set.runs.reduce((n, r) => n + r.steps.length, 0);
  assert.equal(html.match(/<i data-seen/g).length, count);
  assert.equal(html.match(/class="blank"/g).length, set.runs.flatMap((r) => r.steps).filter((s) => s.char === BLANK).length);
  assert.match(html, /class="again"/);
  for (const r of set.runs) for (const [i, s] of r.steps.entries()) assert.ok(s.x >= (r.steps[i - 1]?.x ?? 0) && s.x + s.width <= r.width + 1e-9);
  assert.ok(!lineHtml(setLine("<b>&", () => 0.5)).includes("<b>"));
});

/* Figure 2, against lean/Band.lean ------------------------------------------- */
const random = (n, seed) => {
  const next = hand(seed);
  return Array.from({ length: n }, () => (next() < 0.6 ? { order: Math.round(60 + next() * 80) } : { move: Math.round(80 + next() * 40) }));
};
const EMPTY = { ref: 100, orders: [] };

test("with cancelling, no run of events ever leaves an order outside the band", () => {
  for (let seed = 1; seed <= 300; seed++) {
    let book = EMPTY;
    for (const event of random(60, seed)) {
      book = step(book, event);
      assert.ok(safe(book), `${seed}: ${JSON.stringify(book)}`);
    }
  }
});

test("without cancelling a counterexample is found, and it is the one Lean refutes", () => {
  const broken = Array.from({ length: 50 }, (_, i) => random(30, i + 1)).filter((events) => !safe(run(EMPTY, events, false)));
  assert.ok(broken.length > 0);
  assert.deepEqual(run(EMPTY, [{ order: 105 }, { move: 90 }], false), { ref: 90, orders: [105] });
  assert.ok(!safe({ ref: 90, orders: [105] }));
});

test("the band includes both its ends, and an order outside changes nothing", () => {
  assert.deepEqual([89, 90, 110, 111].map((p) => inside(100, p)), [false, true, true, false]);
  assert.equal(WIDTH, 10);
  assert.equal(step(EMPTY, { order: 111 }), EMPTY);
});

test("the figure's record of orders agrees with the book, with cancelling and without", () => {
  for (const cancel of [true, false])
    for (let seed = 1; seed < 80; seed++) {
      const events = random(25, seed);
      const [book, now] = [run(EMPTY, events, cancel), ledger(events, cancel)];
      assert.deepEqual(now.waiting.map((o) => o.price), book.orders.toReversed());
      assert.equal(now.ref, book.ref);
      assert.equal(now.outside.length === 0, safe(book));
    }
});

test("every price stands on its rule, and a tap gives back the price under it", () => {
  for (let p = LOW; p <= HIGHEST; p++) assert.equal(priceAt(yOf(p)), p);
  for (let p = LOW; p <= HIGHEST; p += 5) assert.equal((yOf(p) - 22) % 32, 0);
  assert.deepEqual([priceAt(-50), priceAt(HIGH + 50)], [HIGHEST, LOW]);
});

test("the reference price turns without a jump and arrives with its event", () => {
  const { refs } = ledger([...DEMO, { move: 110 }]);
  for (let x = 40; x < 400; x++) assert.ok(Math.abs(refAt(refs, x + 1) - refAt(refs, x)) < 1.5);
  assert.equal(refAt(refs, 70 + 3 * 60), 90);
  assert.equal(refAt(refs, 1000), 110);
});

test("every moment of figure 2 can be drawn, at every width", () => {
  for (const w of [262, 332, 680])
    for (const cancel of [true, false])
      for (const events of [[], DEMO, random(3, 4), random(40, 9)])
        for (const t of [0, 0.3, 0.7, 1]) assert.doesNotMatch(scene(events, cancel, w, t), /NaN|undefined|Infinity/);
  assert.ok(!scene(DEMO, true, 332).includes("refused"));
  assert.ok(scene([{ order: 120 }], true, 332).includes("refused"));
});

test("the first showing strikes one order out, and without cancelling it breaks the rule", () => {
  assert.equal(tell([], true), "The book is empty.");
  assert.match(tell(DEMO, true), /80 to 100\. The order at 105 is struck out\./);
  assert.match(tell(DEMO, false), /The order at 105 still waits outside it\./);
  assert.match(describe(DEMO, false), /Outside the band: 105\./);
  assert.match(tell([{ order: 120 }], true), /refused/);
});

test("the button's orders stay on the graph, and some of them are refused", () => {
  const tries = Array.from({ length: 6 }, (_, i) => nextOrder(100, i));
  assert.ok(tries.some((p) => inside(100, p)) && tries.some((p) => !inside(100, p)));
  for (const ref of [85, 115]) for (let i = 0; i < 12; i++) assert.ok(nextOrder(ref, i) >= LOW && nextOrder(ref, i) <= HIGHEST);
});
