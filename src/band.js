// lean/Band.lean again, for the figure. A book is a reference price and the prices of the orders that wait.
export const WIDTH = 10;

export const inside = (ref, price) => ref - WIDTH <= price && price <= ref + WIDTH;
export const safe = (book) => book.orders.every((p) => inside(book.ref, p));

/** One event: { order: price } or { move: ref }. Without `cancel` this is `forgetful`: a move leaves outside orders waiting. */
export function step(book, event, cancel = true) {
  if ("order" in event) return inside(book.ref, event.order) ? { ...book, orders: [event.order, ...book.orders] } : book;
  return { ref: event.move, orders: cancel ? book.orders.filter((p) => inside(event.move, p)) : book.orders };
}
export const run = (book, events, cancel) => events.reduce((b, e) => step(b, e, cancel), book);

/** The same story with dates: when each order came, whether it was refused, and which event cancelled it. */
export function ledger(events, cancel = true, ref = 100) {
  const orders = [];
  const refs = [ref];
  events.forEach((event, i) => {
    const at = i + 1;
    if ("order" in event) orders.push({ price: event.order, at, refused: !inside(ref, event.order), gone: 0 });
    else {
      ref = event.move;
      if (cancel) for (const o of orders) if (!o.refused && !o.gone && !inside(ref, o.price)) o.gone = at;
    }
    refs.push(ref);
  });
  const waiting = orders.filter((o) => !o.refused && !o.gone);
  return { ref, refs, orders, waiting, outside: waiting.filter((o) => !inside(ref, o.price)) };
}

/** Prices in a sentence, each once, and never more than two by name, so that the space kept for the sentence is enough. */
export function list(orders) {
  const prices = [...new Set(orders.map((o) => o.price))];
  const named = prices.length > 3 ? [...prices.slice(0, 2), `${prices.length - 2} more`] : prices;
  return named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}` : `${named[0]}`;
}
const theOrders = (orders, one, many) => (orders.length ? ` The order${orders.length > 1 ? "s" : ""} at ${list(orders)} ${orders.length > 1 ? many : one}.` : "");

/** How far the argument carries: the step to mark (0 to 2), and what to say of the rule. */
export function verdict(events, cancel = true) {
  const { outside } = ledger(events, cancel);
  if (outside.length) return { holds: false, step: 1, words: `Not now: ${list(outside)} ${outside.length > 1 ? "are" : "is"} outside.` };
  // The last step speaks of any number of events, and only cancelling makes that true.
  if (cancel) return { holds: true, step: Math.min(2, Math.ceil(events.length / 2)), words: "This holds now." };
  const broke = events.some((_, i) => ledger(events.slice(0, i), cancel).outside.length);
  return { holds: true, step: events.length ? 1 : 0, words: broke ? "It holds again, but it did break." : "This holds so far." };
}

/** What the last event did, in a sentence. */
export function tell(events, cancel) {
  if (!events.length) return "The book is empty.";
  const now = ledger(events, cancel);
  const band = `${now.ref - WIDTH} to ${now.ref + WIDTH}`;
  const last = events.at(-1);
  if ("order" in last) return now.orders.at(-1).refused ? `An order at ${last.order} is refused. The band is ${band}.` : `An order at ${last.order} waits. The band is ${band}.`;
  const struck = now.orders.filter((o) => o.gone === events.length);
  return `The price is ${now.ref}, so the band is ${band}.${theOrders(struck, "is struck out", "are struck out")}${theOrders(now.outside, "still waits outside it", "still wait outside it")}`;
}
