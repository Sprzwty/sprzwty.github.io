# sprzwty.github.io

Personal blog of Wang Tongyu — a React SPA driven entirely by two Notion databases (diary + articles). There is no in-app editor; writing happens in Notion, and GitHub Actions syncs it to static data files and deploys the built site.

**Live site →** <https://sprzwty.github.io>

**Notion 创作工作流 →** [docs/NOTION_SYNC.md](docs/NOTION_SYNC.md)

---

## Stack

| Layer | Tool |
|---|---|
| Framework | React 18 + Vite 6 + TypeScript |
| Routing | react-router with ordinary addresses; the build writes an HTML file for each page |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Content source | Notion (2 databases) via `@notionhq/client` + `notion-to-md` |
| Markdown rendering | `react-markdown` + remark-gfm/math + rehype-katex/highlight |
| CI / Deploy | GitHub Actions → `gh-pages` branch |
| Node version | 22.18+ |

## Local development

```bash
npm install
npm run dev          # http://localhost:5173
```

The repo ships with placeholder content in `src/app/data/posts.ts` / `life-events.ts`, so `npm run dev` works out of the box without any Notion credentials. To pull your real content:

```bash
$env:NOTION_TOKEN = "secret_xxx"
$env:NOTION_DIARY_DATABASE_ID = "..."
$env:NOTION_BLOG_DATABASE_ID = "..."
npm run sync
```

See [docs/NOTION_SYNC.md](docs/NOTION_SYNC.md) for the full authoring workflow and field reference.

## Build

```bash
npm run build         # outputs to dist/
npm run preview       # shows dist/ locally, by the rules of GitHub Pages
```

## Tests

```bash
npm test              # scripts and data
npm run test:browser  # the main tasks in dist/, in five browsers and screen sizes
```

The browser tests need `npm run build` first and, once, `npx playwright install firefox webkit`. Without those two, run `npm run test:browser -- --project=chrome --project=phone`.

## Study app

`public/saa/` is an offline course for the AWS SAA-C03 exam, served at `/saa/`. It is plain HTML and JavaScript without a build step, and no page links to it. Lessons and questions are in `public/saa/content/`, one file per area; the study rules are in `logic.js`, the diagrams in `visuals/`, the simulators in `sims.js`. The review area shows the notes in `notion-sync/study/aws-saa-*.md`; the build copies them (`scripts/build-saa-notes.mjs`) and gives the offline copy its version (`scripts/stamp-saa.mjs`).

```bash
node scripts/check-saa.mjs                    # checks the content
node scripts/check-saa-visuals.mjs            # checks the diagrams and exercises
node scripts/build-saa-file.mjs saa.html      # packs everything into one file
```

## Deployment

`.github/workflows/deploy.yml` runs on push to `master` (except pushes that only change `notion-sync/`), after every `sync-to-notion.yml` run (which has the 6-hour schedule), and on demand (`workflow_dispatch`). Each run: syncs both Notion databases → tests and builds the site → tests the main tasks in Chrome → commits changed data files → publishes `dist/` to the `gh-pages` branch via `peaceiris/actions-gh-pages`. If a test fails, the site stays as it is.

`.github/workflows/check.yml` runs the same tests for every other branch, also in Firefox and in WebKit, the engine of Safari.

## License

All rights reserved — see [LICENSE](LICENSE). This repository, including its source code, written content, images, and personal data, is not open source. Third-party UI component attributions are listed in [ATTRIBUTIONS.md](ATTRIBUTIONS.md).
