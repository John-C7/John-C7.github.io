// lean/Band.lean again, for the figure. A book is a reference price and the prices of the orders that wait.
export const WIDTH = 10;

export const inside = (ref, price) => ref - WIDTH <= price && price <= ref + WIDTH;
export const safe = (book) => book.orders.every((p) => inside(book.ref, p));

/** One event: { order: price } or { move: ref }. Without `cancel`, a move leaves outside orders waiting. */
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

const list = (orders) => orders.map((o) => o.price).join(" and ");
/** What the last event did, in a sentence. */
export function tell(events, cancel) {
  if (!events.length) return "The book is empty.";
  const now = ledger(events, cancel);
  const band = `${now.ref - WIDTH} to ${now.ref + WIDTH}`;
  const last = events.at(-1);
  if ("order" in last) return now.orders.at(-1).refused ? `An order at ${last.order} is refused. The band is ${band}.` : `An order at ${last.order} waits. The band is ${band}.`;
  const struck = now.orders.filter((o) => o.gone === events.length);
  return `The price is ${now.ref}, so the band is ${band}.${struck.length ? ` The order at ${list(struck)} is struck out.` : ""}${now.outside.length ? ` The order at ${list(now.outside)} still waits outside it.` : ""}`;
}
