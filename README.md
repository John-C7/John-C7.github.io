# john-c7.github.io

The source of [john-c7.github.io](https://john-c7.github.io/): one page of notes about my research, handwritten and set on ruled paper. It has no framework and no runtime dependencies. My projects have [their own site](https://john-charles.vercel.app/).

## Run it

Needs Node 20.19 or newer.

```bash
npm run build     # writes dist/
npm run serve     # http://127.0.0.1:4180
```

## Where things are

| Path | Holds |
| --- | --- |
| `facts.json` | Papers, results, projects, education, awards and work |
| `src/page.mjs` | Turns the facts into the page, the citations and the structured data |
| `src/style.css` | All of the look, light and dark. One 32px line height, and every baseline rests on a rule |
| `src/glyphs.js`, `src/pen.js` | Letters as pen strokes, and the pace a pen writes them at |
| `src/marks.js` | Underlines, rings, arrows and braces, drawn from a seed |
| `src/ctc.js`, `src/line.js`, `src/read.js` | Figure 1: the merging rule, the line with its steps, and the reading |
| `src/band.js`, `src/graph.js`, `src/prove.js` | Figure 2: the price band, its graph, and the buttons around it |
| `lean/Band.lean` | The same band with its proof. The page shows this file, and `lean.yml` runs Lean on it |
| `src/stops.js`, `src/turn.js` | Left and right arrow keys turning the page, on wide screens |
| `src/script.js`, `src/main.js` | Writing on a canvas; the theme, copy buttons and pen marks |
| `scripts/ink.py` | Finds the pen strokes inside the handwriting font. Run it again only for new letters |

Both figures are in the page as finished pictures, so it reads the same without JavaScript. `pen.js`, `marks.js`, `ctc.js`, `line.js`, `band.js`, `graph.js` and `stops.js` never touch the page, so `npm test` covers them without a browser.

`facts.json` is copied from the data files in [React-Vercel-Portfolio](https://github.com/John-C7/React-Vercel-Portfolio), so a paper or a number is written once and both sites agree. The wording and design here are this page's own. To copy the facts by hand:

```bash
git clone https://github.com/John-C7/React-Vercel-Portfolio portfolio
npm run facts -- portfolio
```

## Test it

```bash
npm ci
npm test                              # the drawings, the reading rule, the facts and the citations; also runs before publishing
npm run test:editorial                # how the page is worded; on pull requests only, so new facts can't hold up publishing
npx playwright install chromium       # once
npm run build && npm run test:e2e     # desktop and phone, light and dark, with axe; pictures and video in screenshots/
npm run og                            # redraws static/og.png while `npm run serve` runs
```

## Publishing

`publish.yml` builds and publishes on every push to `main` and once a day, with the newest facts from Portfolio. Nothing goes out unless Lean accepts `lean/Band.lean`, the same check that runs on pull requests. If Portfolio can't be read, it uses the copy in this repository. No access token is involved. The Pages source must be **GitHub Actions** (Settings, Pages).

GitHub pauses scheduled workflows after 60 days without a commit here, and emails first. One click on the workflow's page turns the schedule back on.

Fonts: STIX Two and La Belle Aurore, both under the SIL Open Font License (`fonts/`).
