# john-c7.github.io

The source of [john-c7.github.io](https://john-c7.github.io/): one page about my handwriting recognition research, drawn as a sheet of ruled paper. It has no framework and no runtime dependencies. My projects have [their own site](https://john-charles.vercel.app/).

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
| `src/style.css` | The ruled page. Everything sits on a 32 pixel line |
| `src/ctc.js`, `src/reader.js` | Figure 1: the reading rule, and drawing it |

`facts.json` is copied from the data files in [React-Vercel-Portfolio](https://github.com/John-C7/React-Vercel-Portfolio), so a paper or a number is written once and both sites agree. The wording and design here are this page's own. To copy the facts by hand:

```bash
git clone https://github.com/John-C7/React-Vercel-Portfolio portfolio
npm run facts -- portfolio
```

## Test it

```bash
npm ci
npm test                              # the reading rule, the facts and the citations
npx playwright install chromium       # once
npm run build && npm run test:e2e     # desktop and phone, light and dark, with axe
npm run og                            # redraws static/og.png while `npm run serve` runs
```

## Publishing

`publish.yml` builds and publishes on every push to `main` and once a day, with the newest facts from Portfolio. If Portfolio can't be read, it uses the copy in this repository. No access token is involved. The Pages source must be **GitHub Actions** (Settings, Pages).

GitHub pauses scheduled workflows after 60 days without a commit here, and emails first. One click on the workflow's page turns the schedule back on.

Fonts: STIX Two Text and La Belle Aurore, both under the SIL Open Font License (`fonts/`).
