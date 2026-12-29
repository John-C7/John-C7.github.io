// Figure 2 as SVG. Time runs right, price runs up, and every fifth price stands on a rule of the page.
import { WIDTH, ledger } from "./band.js";
import { outline } from "./pen.js";
import { cross, ring, press } from "./marks.js";

const [LINE, RULE, TOP, ROWS] = [32, 22, 125, 11];
export const HIGH = LINE * ROWS;
export const [LOW, HIGHEST] = [TOP - (ROWS - 1) * 5, TOP];
const [LEFT, FIRST, GAP, TAIL, TURN] = [42, 70, 60, 24, 30];

export const yOf = (price) => RULE + ((TOP - price) * LINE) / 5;
export const priceAt = (y) => Math.min(HIGHEST, Math.max(LOW, Math.round(TOP - ((y - RULE) * 5) / LINE)));
const xOf = (event) => FIRST + event * GAP;
const ease = (t) => t * t * (3 - 2 * t);
const part = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const n = (v) => Math.round(v * 10) / 10;

/** The reference price at a place in time. It turns just before the event that moves it. */
export function refAt(refs, x) {
  const event = Math.min(refs.length - 1, Math.max(1, Math.ceil((x - FIRST) / GAP)));
  if (refs.length < 2) return refs[0];
  return refs[event - 1] + (refs[event] - refs[event - 1]) * ease(part(x, xOf(event) - TURN, xOf(event)));
}

const shake = (x, k) => 0.7 * Math.sin(x / 19 + k) + 0.4 * Math.sin(x / 7.3 + k * 2);
function along(from, to, y, r, k) {
  const count = Math.max(2, Math.ceil((to - from) / 5));
  return Array.from({ length: count + 1 }, (_, i) => {
    const x = from + ((to - from) * i) / count;
    return [x, y(x) + shake(x, k), r(i / count)];
  });
}
const shape = (strokes, colour) => `<path class="${colour}" d="${strokes.map(outline).join("")}"/>`;
const moved = (strokes, x, y) => strokes.map((s) => s.map(([a, b, r]) => [a + x, b + y, r]));

/** Everything on the paper once the last event has come to `t`, from 0 to 1, on a figure `w` wide. */
export function scene(events, cancel, w, t = 1) {
  const { refs, orders, outside } = ledger(events, cancel);
  const count = events.length;
  const now = xOf(count ? count - 1 + ease(t) : 0) + TAIL;
  const shift = Math.max(0, now + 22 - w);
  const from = Math.max(LEFT, LEFT + shift - 60);
  const edge = (side) => (x) => yOf(refAt(refs, x) + side * WIDTH);
  let hatch = "";
  for (let x = Math.floor(from / 10) * 10; x < now; x += 10) {
    const [a, b] = [Math.max(LEFT, x + shake(x, 3)), x + 26 + 2 * shake(x, 5)];
    if (b <= now) hatch += `M${n(a)} ${n(edge(-1)(a) - 2)}L${n((a + b) / 2 + shake(x, 1))} ${n((edge(-1)(a) + edge(1)(b)) / 2)}L${n(b)} ${n(edge(1)(b) + 2)}`;
  }
  let threads = "";
  const [dots, red] = [[], []];
  let words = "";
  for (const o of orders) {
    const [x, y] = [xOf(o.at), yOf(o.price)];
    const fresh = o.at === count ? part(t, 0.45, 0.9) : 1;
    if (!fresh) continue;
    if (o.refused) {
      red.push(...moved(cross(15, o.at), x - 7.5, y - 7.5));
      // Only the newest one is named: two names side by side would run into each other.
      words = `<text x="${n(x)}" y="${n(y < 50 ? y + 30 : y - 14)}">refused</text>`;
      continue;
    }
    dots.push([[x, y, 4.6 * fresh]]);
    const end = o.gone ? Math.min(now, xOf(o.gone)) : now;
    if (end > x + 8) threads += `M${n(x + 9)} ${y}H${n(end)}`;
    const struck = o.gone && (o.gone === count ? part(t, 0.65, 1) : 1);
    if (struck) red.push(along(x - 13, x - 13 + (end - x + 24) * struck, () => y, (u) => press(u, 1.5), o.at));
  }
  if (t > 0.9 || !count) for (const o of outside) {
    dots.push([[now - 6, yOf(o.price), 4.6]]);
    red.push(...moved(ring(34, 30, o.at), now - 23, yOf(o.price) - 15));
  }
  const label = w - now > 130 ? `<text class="pen" x="${n(now + 10)}" y="${n(yOf(refAt(refs, now)) - 1)}">reference price</text>` : "";
  const scale = Array.from({ length: 5 }, (_, i) => TOP - 5 - i * 10).map((p) => `<text x="0" y="${yOf(p) - 1}">${p}</text>`).join("");
  const line = (side, r, k) => along(from, now, edge(side), () => r, k);
  return `<g class="scale">${scale}</g><svg x="${LEFT}" width="${n(w - LEFT)}" height="${HIGH}" viewBox="${n(LEFT + shift)} 0 ${n(w - LEFT)} ${HIGH}"><path class="hatch" d="${hatch}"/>${shape([line(-1, 0.55, 1), line(1, 0.55, 2), line(0, 1.25, 4)], "pen")}<path class="thread" d="${threads}"/>${shape(dots, "pen")}${shape(red, "red")}<g class="words">${words}${label}</g></svg>`;
}

/** The picture for someone who can't see it. */
export function describe(events, cancel) {
  const { ref, waiting, outside } = ledger(events, cancel);
  return `Graph of the price over time. The reference price is ${ref}, with a hatched band from ${ref - WIDTH} to ${ref + WIDTH}. ${waiting.length ? `Waiting: ${waiting.map((o) => o.price).join(", ")}.` : "No order waits."}${outside.length ? ` Outside the band: ${outside.map((o) => o.price).join(", ")}.` : ""}`;
}

/** What the button places: mostly near the price, now and then too far from it. */
const TRIES = [6, -7, 14, -3, 9, -13];
export const nextOrder = (ref, placed) => Math.min(HIGHEST, Math.max(LOW, ref + TRIES[placed % TRIES.length]));
export const DEMO = [{ order: 105 }, { order: 93 }, { move: 90 }];
