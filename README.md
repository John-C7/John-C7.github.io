# john-c7.github.io

The source of [john-c7.github.io](https://john-c7.github.io/): one page about my handwriting recognition research, in blue-black ink on blotting-paper pink. Handwriting on the page is what was written, print is what has been read. It has no framework and no runtime dependencies. My projects have [their own site](https://john-charles.vercel.app/).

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
| `src/style.css` | All of the look, light and dark |
| `src/glyphs.js`, `src/pen.js` | Letters as pen strokes, and the pace a pen writes them at |
| `src/ink.js`, `src/top.js` | The signature that is written and then read, and the last line of the page |
| `src/ctc.js` | The merging rule and the 4 pixel steps |
| `src/story.js` | "What happens to one line of handwriting": `frame(progress, size)` gives a list of shapes |
| `src/paint.js`, `src/svg.mjs` | Those shapes on a canvas, or as SVG files for readers without JavaScript |
| `src/reading.js` | Ties the story to the scroll, or to five still pictures when less motion is asked for |
| `src/prep.js`, `src/pad.js` | "Your turn": the sheet, and the crop to 64 grey pixels |
| `src/main.js` | Starts all of it, and holds the theme and copy buttons |
| `scripts/ink.py` | Finds the pen strokes inside the handwriting font. Run it again only for new letters |

`pen.js`, `ctc.js`, `story.js` and `prep.js` never touch the page, so `npm test` covers them without a browser.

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

`publish.yml` builds and publishes on every push to `main` and once a day, with the newest facts from Portfolio. If Portfolio can't be read, it uses the copy in this repository. No access token is involved. The Pages source must be **GitHub Actions** (Settings, Pages).

GitHub pauses scheduled workflows after 60 days without a commit here, and emails first. One click on the workflow's page turns the schedule back on.

Fonts: Atkinson Hyperlegible Next and La Belle Aurore, both under the SIL Open Font License (`fonts/`).
