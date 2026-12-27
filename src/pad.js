// "Your turn": a sheet to write on, and what is left of the writing once it has been prepared for the model.
import { BLANK, STEP, TALL, collapse } from "./ctc.js";
import { colours, fresh, pathOf, picture } from "./paint.js";
import { bounds, fromPointer, place } from "./pen.js";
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

let strokes = []; // finished strokes, as [x, y, r] in pixels of the sheet they were begun on
let begun; // the size of that sheet
let raw = null; // the one being drawn, as [x, y, pressure, ms] in pixels
let pointer = null;
let text = SAMPLE; // typed, or the sample, or nothing once there is a stroke
let sampled = true;
let ready = null;
let timer;
let due = 0;
const { ink } = colours();

const wide = () => sheet.clientWidth;
const nib = () => Math.max(1.8, Math.min(3.6, wide() / 260));
/** Where the strokes lie on the sheet as it is now, which may have been turned or resized: [scale, x, y]. */
const fit = () => {
  const [w, h] = [wide(), sheet.clientHeight];
  const k = Math.min(w / begun[0], h / begun[1]);
  return [k, (w - begun[0] * k) / 2, (h - begun[1] * k) / 2];
};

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

/** Hands back where the typed words went, if there are any. */
function drawSheet() {
  const { ctx, w, h } = fresh(sheet);
  ctx.fillStyle = ink;
  if (raw) ctx.fill(pathOf(fromPointer(raw, nib())));
  if (strokes.length) {
    const [k, x, y] = fit();
    ctx.translate(x, y);
    ctx.scale(k, k);
    for (const s of strokes) ctx.fill(pathOf(s));
  }
  if (!text) return;
  const t = typeset(ctx, w, h);
  ctx.font = `${t.size}px ${HAND}`;
  ctx.fillText(text, t.x, t.y);
  if (sampled) {
    // Faded as a whole, so that letters don't darken where they cross.
    ctx.globalCompositeOperation = "destination-in";
    ctx.globalAlpha = 0.38;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  return t;
}
/** However fast the pointer reports, the sheet is drawn once for each picture on the screen. */
const drawSoon = () => (due ||= requestAnimationFrame(() => {
  due = 0;
  drawSheet();
}));

/** Crops, scales and greys what is on the sheet. */
function prepareInk() {
  const typed = drawSheet();
  if (!typed && !strokes.length) return;
  ready = prepare(typed ? typed.ink : bounds(strokes), typed?.letters);
  const small = Object.assign(document.createElement("canvas"), { width: ready.w, height: TALL });
  const c = small.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#fff";
  c.fillRect(0, 0, ready.w, TALL);
  c.fillStyle = ink;
  c.setTransform(ready.scale, 0, 0, ready.scale, ready.x, ready.y);
  if (typed) {
    c.font = `${typed.size}px ${HAND}`;
    c.fillText(text, typed.x, typed.y);
  } else for (const s of strokes) c.fill(pathOf(s));
  ready.picture = picture({ w: ready.w, h: TALL, grey: toGrey(c.getImageData(0, 0, ready.w, TALL).data) });
  const whose = sampled ? "This line" : "Your line";
  const words = `${whose} is ${ready.w} × ${TALL} pixels. Cut every ${STEP} pixels, that is ${ready.count} slices.`;
  if (said.textContent !== words) said.textContent = words;
  strip.setAttribute("aria-label", `${whose}, cropped, grey and ${TALL} pixels tall, cut every ${STEP} pixels`);
  $("#follow").toggleAttribute("data-off", !typed);
  position.disabled = !typed;
  position.max = ready.count;
  position.value = ready.count;
}

function drawStrip() {
  if (!ready) return;
  const theme = colours();
  const tall = strip.clientHeight - 28; // the letters stand below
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
  ctx.globalAlpha = 0.45;
  const mark = (x, wide, below) => {
    ctx.fillStyle = theme.red;
    ctx.fillRect(x, tall, wide, below);
    ctx.fillStyle = theme.cut;
    ctx.fillRect(x, top, wide, TALL * k);
  };
  for (let i = 0; i <= ready.count; i++) mark(Math.min(w - 1, i * STEP * k - 0.5), 1, 6);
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
  const x = at * STEP * k;
  mark(Math.min(w - 3, Math.max(0, x - 1.5)), 3, 32);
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
  clearTimeout(timer);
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
/** The size is read out only once the reader has begun, and then only when the line is finished. */
const listen = () => said.setAttribute("aria-live", "polite");
sheet.addEventListener("pointerdown", (e) => {
  if (pointer !== null || e.button) return;
  e.preventDefault();
  pointer = e.pointerId;
  sheet.setPointerCapture(pointer);
  clearTimeout(timer);
  listen();
  if (!strokes.length) begun = [wide(), sheet.clientHeight];
  text = field.value = "";
  sampled = false;
  raw = [sample(e)];
  drawSheet();
});
sheet.addEventListener("pointermove", (e) => {
  if (e.pointerId !== pointer) return;
  const events = e.getCoalescedEvents?.() ?? [];
  for (const one of events.length ? events : [e]) raw.push(sample(one));
  drawSoon();
});
function lift(e) {
  if (e.pointerId !== pointer) return;
  const [k, x, y] = fit();
  strokes.push(...place([fromPointer(raw, nib())], -x / k, -y / k, 1 / k));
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
  usable();
  drawSheet();
};
undo.addEventListener("click", () => {
  if (!strokes.length) return;
  strokes.pop();
  restart();
  update();
});
clear.addEventListener("click", () => {
  strokes = [];
  text = field.value = "";
  restart();
  update();
});

/* Or typing -------------------------------------------------------------------- */
field.addEventListener("input", () => {
  // The two fonts cover plain Latin letters, so anything else is left out.
  text = field.value.replace(/[^ -~]/g, "").replace(/\s+/g, " ").trim();
  strokes = [];
  listen();
  restart();
  settle();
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
