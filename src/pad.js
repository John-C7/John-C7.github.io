// "Your turn": a sheet to write on, and what is left of the writing once it has been prepared for the model.
import { BLANK, STEP, TALL, collapse } from "./ctc.js";
import { colours, fresh, nibs, picture } from "./paint.js";
import { bounds, fromPointer } from "./pen.js";
import { prepare, toGrey, zoom } from "./prep.js";

const $ = (sel) => document.querySelector(sel);
const sheet = $("#sheet");
const strip = $("#strip");
const room = $("#strip-room");
const said = $("#said");
const field = $("#words");
const position = $("#position");
const read = $("#read");
const [undo, clear] = [$("#undo"), $("#clear")];
const HAND = "Hand";
const SAMPLE = "write here";
const PEN = "#151b4a";

let strokes = []; // finished strokes, as [x, y, r] in a sheet that is 1 wide
let raw = null; // the one being drawn, as [x, y, pressure, ms] in pixels
let pointer = null;
let text = SAMPLE; // typed, or the sample, or nothing once there is a stroke
let sampled = true;
let ready = null;
let timer;

const wide = () => sheet.clientWidth;
const nib = () => Math.max(1.8, Math.min(3.6, wide() / 260));
const scaled = (s, k) => s.map((p) => p.map((v) => v * k));

/** Where typed words go: as large as the sheet allows, in the middle. */
function typeset(ctx, w, h) {
  ctx.font = `100px ${HAND}`;
  const at100 = ctx.measureText(text);
  const size = Math.min(100 * ((w * 0.86) / Math.max(1, at100.width)), h * 0.5);
  const k = size / 100;
  const x = (w - at100.width * k) / 2;
  const y = h * 0.6;
  return {
    size, x, y,
    ink: { l: x - at100.actualBoundingBoxLeft * k, t: y - at100.actualBoundingBoxAscent * k, w: (at100.actualBoundingBoxLeft + at100.actualBoundingBoxRight) * k, h: (at100.actualBoundingBoxAscent + at100.actualBoundingBoxDescent) * k },
    letters: [...text].map((char, i) => ({ char, x: x + ctx.measureText(text.slice(0, i)).width * k })),
  };
}

function drawSheet() {
  const { ctx, w, h } = fresh(sheet);
  ctx.fillStyle = PEN;
  if (text) {
    const t = typeset(ctx, w, h);
    ctx.globalAlpha = sampled ? 0.38 : 1;
    ctx.font = `${t.size}px ${HAND}`;
    ctx.fillText(text, t.x, t.y);
    ctx.globalAlpha = 1;
  }
  const all = strokes.map((s) => scaled(s, w));
  if (raw) all.push(fromPointer(raw, nib()));
  if (all.length) ctx.fill(nibs(all));
}

/** Crops, scales and greys what is on the sheet. */
function prepareInk() {
  const { ctx, w, h } = fresh(sheet);
  const typed = text && typeset(ctx, w, h);
  drawSheet();
  const drawn = strokes.map((s) => scaled(s, w));
  ready = typed || drawn.length ? prepare(typed ? typed.ink : bounds(drawn), typed && typed.letters) : null;
  if (!ready) return;
  const small = Object.assign(document.createElement("canvas"), { width: ready.w, height: TALL });
  const c = small.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#fff";
  c.fillRect(0, 0, ready.w, TALL);
  c.fillStyle = PEN;
  c.setTransform(ready.scale, 0, 0, ready.scale, ready.x, ready.y);
  if (typed) {
    c.font = `${typed.size}px ${HAND}`;
    c.fillText(text, typed.x, typed.y);
  } else c.fill(nibs(drawn));
  ready.picture = picture({ w: ready.w, h: TALL, grey: toGrey(c.getImageData(0, 0, ready.w, TALL).data) });
  const whose = sampled ? "This line" : "Your line";
  said.textContent = `${whose} is ${ready.w} × ${TALL} pixels. The model would read it in ${ready.count} steps.`;
  strip.setAttribute("aria-label", `${whose}, cropped, grey and ${TALL} pixels tall, cut every ${STEP} pixels`);
  $("#follow").toggleAttribute("data-off", !typed);
  position.disabled = !typed;
  position.max = ready.count;
  position.value = ready.count;
}

function drawStrip() {
  if (!ready) return;
  const theme = colours();
  const tall = room.clientHeight - 40;
  const k = zoom(ready.w, room.clientWidth, tall);
  strip.style.width = `${ready.w * k}px`;
  const { ctx, w } = fresh(strip);
  const top = tall - TALL * k;
  ctx.fillStyle = theme.paper;
  ctx.fillRect(0, top, w, TALL * k);
  ctx.imageSmoothingEnabled = false;
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(ready.picture, 0, top, w, TALL * k);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = theme.red;
  ctx.globalAlpha = 0.45;
  for (let i = 0; i <= ready.count; i++) ctx.fillRect(Math.min(w - 1, i * STEP * k - 0.5), top, 1, TALL * k + 6);
  ctx.globalAlpha = 1;
  if (!ready.steps) return;
  const at = Number(position.value);
  const size = Math.min(17, STEP * k * 1.35);
  ctx.font = `600 ${size}px "Print", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = theme.text;
  for (const [i, s] of ready.steps.slice(0, at).entries()) {
    const x = (i + 0.5) * STEP * k;
    // A space is a letter to the model, so it is shown as one.
    if (s.char !== BLANK) ctx.fillText(s.char === " " ? "–" : s.char, x, tall + 26);
    else {
      ctx.beginPath();
      ctx.arc(x, tall + 21, 1.8, 0, 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = theme.red;
  const x = at * STEP * k;
  ctx.fillRect(Math.min(w - 3, Math.max(0, x - 1.5)), top, 3, TALL * k + 32);
  const merged = collapse(ready.steps.slice(0, at).map((s) => s.char));
  read.textContent = merged || "\u00a0";
  position.setAttribute("aria-valuetext", merged || "nothing read yet");
  if (x < room.scrollLeft + 24 || x > room.scrollLeft + room.clientWidth - 24) room.scrollLeft = x - room.clientWidth / 2;
}

/** Marked, not disabled: a button that is switched off under a reader's finger drops their place on the page. */
function usable() {
  undo.setAttribute("aria-disabled", !strokes.length);
  clear.setAttribute("aria-disabled", !strokes.length && !field.value);
}
function update() {
  usable();
  prepareInk();
  drawStrip();
  room.scrollLeft = 0;
}
const settle = () => {
  clearTimeout(timer);
  timer = setTimeout(update, 500);
};

/* Writing by hand ------------------------------------------------------------- */
const sample = (e) => {
  const box = sheet.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top, e.pointerType === "pen" && e.pressure ? e.pressure : null, e.timeStamp];
};
sheet.addEventListener("pointerdown", (e) => {
  if (pointer !== null || e.button) return;
  e.preventDefault();
  pointer = e.pointerId;
  sheet.setPointerCapture(pointer);
  clearTimeout(timer);
  text = field.value = "";
  sampled = false;
  raw = [sample(e)];
  drawSheet();
});
sheet.addEventListener("pointermove", (e) => {
  if (e.pointerId !== pointer) return;
  const events = e.getCoalescedEvents?.() ?? [];
  for (const one of events.length ? events : [e]) raw.push(sample(one));
  drawSheet();
});
function lift(e) {
  if (e.pointerId !== pointer) return;
  strokes.push(scaled(fromPointer(raw, nib()), 1 / wide()));
  raw = pointer = null;
  usable();
  drawSheet();
  settle();
}
sheet.addEventListener("pointerup", lift);
sheet.addEventListener("pointercancel", lift);

/** An empty sheet shows the sample again, so the strip below always has something in it. */
const restart = () => {
  sampled = !strokes.length && !text;
  if (sampled) text = SAMPLE;
  update();
};
undo.addEventListener("click", () => {
  strokes.pop();
  restart();
});
clear.addEventListener("click", () => {
  strokes = [];
  text = field.value = "";
  restart();
});

/* Or typing -------------------------------------------------------------------- */
field.addEventListener("input", () => {
  // The two fonts cover plain Latin letters, so anything else is left out.
  text = field.value.replace(/[^ -~]/g, "").replace(/\s+/g, " ").trim();
  strokes = [];
  restart();
});
position.addEventListener("input", drawStrip);

export function redraw() {
  if (!wide()) return;
  const at = position.value;
  const [was, end] = [ready?.count, position.max];
  update();
  if (was === ready?.count && at !== end) {
    position.value = at;
    drawStrip();
  }
}

document.fonts.load(`40px ${HAND}`).then(redraw, redraw);
