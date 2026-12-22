# The VOTD Hall of Fame

A standalone, editorial recognition platform for Tableau's **Viz of the Day**, built with Astro, plain CSS and vanilla TypeScript. It lives at:

```
/dashboard/viz-of-the-day/
```

It is reached from the **Dashboards** page, where the filter tabs are **All**, **Makeover Monday** and **VOTD**. The VOTD card opens the Hall of Fame. There is deliberately no separate item in the main site navigation.

There are no conventional business-intelligence KPI templates and no invented content. The visual language is editorial; the single chart is a purpose-built view-growth timeline. The experience is built around creator recognition: a hero, a latest-honoree spotlight, an engagement-filtered top-three achievements leaderboard with a view-growth timeline, a searchable collection and a month/year archive.

---

## 1. Project structure

```text
src/
├── pages/
│   └── dashboard/viz-of-the-day.astro  # Static shell + skeletons; data fetched and rendered in the browser
├── layouts/
│   └── VotdLayout.astro         # Standalone document shell (Head, fonts, global styles)
├── data/
│   ├── viz_of_the_day.json      # THE source of truth (imported by votd.ts)
│   ├── votd.ts                  # JSON parsing, derived metrics, dedupe, aggregates
│   └── votd-metrics.ts          # Engagement measures and deterministic top-three ranking
├── scripts/
│   └── votd-hall-of-fame.ts     # Client-side gallery, search/filter/sort, detail panels, motion, hydration
└── styles/
    └── votd.css                 # Full visual system for the Hall of Fame

scripts/
├── fetch-votd-thumbnails.mjs    # Mirrors the JSON's thumbnail URLs into public/images/votd-thumbnails/
└── validate-votd.mjs            # Asserts the initial dataset against the supplied benchmarks

public/images/
├── profile.png                  # Site-wide profile photo
└── votd-thumbnails/             # Local copies of the exact JSON thumbnails
```

### Why thumbnails are mirrored

`thumbnail_url` points at `www.tableau.com`. Tableau returns **403** to browser image requests that do not originate from its own pages, so hotlinked thumbnails fail on an external site. `scripts/fetch-votd-thumbnails.mjs` downloads the exact images referenced by the JSON once and stores them locally; the dashboard prefers `/images/votd-thumbnails/<slug>.<ext>` and falls back to the remote URL only if no mirror exists.

If a thumbnail is missing or fails at runtime, an on-brand “thumbnail unavailable” SVG fallback is used — never a stock photo.

To refresh or add images after editing the JSON:

```bash
npm run fetch:thumbnails
# replace existing files instead:
node scripts/fetch-votd-thumbnails.mjs --force
```

`npm run build` runs the mirror script automatically before Astro builds, so new CSV rows pick up their thumbnails in CI when the network is available. Failures are non-fatal.

### Dashboard integration

The Hall of Fame is a normal dashboard entry in `src/data/dashboards.ts`:

```ts
{
  title: 'The VOTD Hall of Fame',
  competition: 'VOTD',
  url: '/dashboard/viz-of-the-day/',
  // ...
}
```

`src/components/pages/Dashboard.astro` derives its filter tabs from the `competition` values, so **All**, **Makeover Monday** and **VOTD** appear automatically. Selecting VOTD filters the dashboard grid to the Hall of Fame card, and the card opens this page.

---

## 2. Data source and requirements

**File:** `src/data/viz_of_the_day.json` — the schema contract and validation
benchmark (`npm run validate:votd`). The **live source of truth** for the
dashboard is the n8n Data Table, fetched in the browser on every load (see §4).
Nothing is hard-coded in the UI and nothing is baked in at build time.

### Required columns

| Column | Use |
| --- | --- |
| `author_profile` | Creator handle; builds `https://public.tableau.com/app/profile/{author_profile}` |
| `author_name` | Creator display name |
| `workbook_repo_url` | Visualization identifier/slug and stable card key |
| `viz_url` | Tableau visualization link |
| `initial_view_count` / `last_view_count` | View snapshots |
| `initial_favorites_count` / `last_favorites_count` | Favorite snapshots |
| `initial_reactions_sad` / `last_reactions_sad` | Sad reaction snapshots |
| `initial_reactions_insightful` / `last_reactions_insightful` | Insightful reaction snapshots |
| `initial_reactions_nominate` / `last_reactions_nominate` | Nominate reaction snapshots |
| `initial_reactions_love` / `last_reactions_love` | Love reaction snapshots |
| `thumbnail_url` | Source image (mirrored locally) |
| `curated_at` | Feature date, `YYYY-MM-DD`; drives “newest” and month/year grouping |

### Derived values

For every record:

```text
viewGrowth         = lastViews - initialViews
favoriteGrowth     = lastFavorites - initialFavorites
loveGrowth         = lastLove - initialLove
insightfulGrowth   = lastInsightful - initialInsightful
nominateGrowth     = lastNominate - initialNominate
sadGrowth          = lastSad - initialSad
totalReactionGrowth = loveGrowth + insightfulGrowth + nominateGrowth + sadGrowth
```

Missing or non-numeric snapshots become `null`; growth is `null` when either side is missing, and the interface renders `—` rather than a misleading zero. Aggregates sum only available values.

`title` is derived from the workbook slug with `humanizeSlug()` (`LegoVoronoi` → `Lego Voronoi`, `B2VB-W18US…` → `B2VB W18 US …`). The JSON has no separate viz-title field, so this readable form of the workbook name is what the KPI cards show above the creator name.

The humaniser is deterministic and applied to every row, so future VOTDs are covered automatically:

- hashtags are dropped (`My Viz #MakeoverMonday` → `My Viz`; a `#` glued inside a slug just becomes a word break),
- four-digit year ranges stay joined (`Report2023-2025` → `Report 2023-2025`),
- `vs` is separated (`SalesvsProfit…` → `Sales vs Profit…`),
- a small contraction dictionary restores apostrophes (`Im` → `I'm`, `Dont` → `Don't`, …),
- `TITLE_OVERRIDES` in `src/data/votd.ts` holds full-title fixes the rules cannot infer (`ImDreamingofaSnowyChristmas` → `I'm Dreaming of a Snowy Christmas`, `SalesvsProfitSuperstoreReport2023-2025` → `Sales vs Profit Superstore Report 2023-2025`). Add an entry there when a new slug needs special treatment.

Duplicates are removed by workbook slug, keeping the most recent curated row. The latest honoree is always the record with the highest `curated_at`; it is never selected manually.

The Standout Achievements section is a stack of five blocks under one heading — no filter pills. Each engagement measure (views, favorites, love, insightful, nominate) gets its own sub-heading (icon, label and caption) and renders the **top three** honorees from `topEngagement()` in `src/data/votd-metrics.ts`. Every card leads with the **viz title** (two-line clamp) and the **creator name** right beneath it (12px, one step below the 15.5px title), with the metric and feature date pinned to the bottom of the card so they line up across a row. Ties are broken deterministically by latest views, then newer feature date, then creator name, so every ranking is stable across builds. `topBy()` in `src/data/votd.ts` remains available for tie-aware single-winner comparisons and is used by the validation script.

View growth has its own section instead — **“Views After the Feature”** (`#growth`, linked from the top nav) — because the dumbbell timeline is a different kind of reading: one row per feature date rather than a top-three ranking.

### View-growth timeline

The **Views After the Feature** section is a dumbbell timeline, not a ranking list.

- One row per `curated_at` date, newest first; the latest feature is the top row.
- Each row is a dumbbell drawn on **actual view counts**: a **grey dot** at the count when the viz was featured (also printed in the sticky left column) and a **gold dot** at its latest count, with that count printed in gold right beside the dot. The line between them is the growth. There is no percentage column — the percentage lives in the tooltip.
- The axis is **total views**, linear, from `0` to the **highest count in the data** (the final tick).
- `countTicks()` in `src/data/votd-metrics.ts` builds an evenly spaced ladder (`0 · 500 · 1,000 · 1,500 … · 17,000` for the current data): a round step roughly 40 intervals wide, with the axis always ending exactly on the next multiple of that step above the data maximum (16,786 → 17,000) instead of the exact data value.
- The axis maximum is drawn on a second label tier so it never collides with the tick below it. On phones every second tick label is hidden.
- The plot is **horizontally scrollable**: the canvas is `var(--db-gutter) + plot + label gutter` wide (12px per 1,000 views, minimum 560px), so the timeline always pans to the highest count instead of compressing. The row labels and the axis header stay pinned (sticky left / sticky top), the vertical viewport shows **10 rows** at a time, and both directions use a thin gold scrollbar plus a fade that disappears at the end of each axis.
- Dots are positioned with `position: absolute` percentages of the axis maximum, so each dumbbell starts where its own count sits — a 200 → 1,000 viz spans 200 to 1,000, not 0 to the increase.
- Hovering or keyboard-focusing a row reveals the date, creator or creators, initial/latest totals, percentage increase and additional views.
- Rows are laid out with CSS custom properties (`--db-gutter`, `--db-row`, `--db-axis`, `--db-label`, `--db-plot`).

Important: the dataset stores only the first and latest snapshots plus the VOTD feature date. The timeline therefore groups growth by **feature date**, not by the exact day a view was recorded. The interface says this explicitly.

### Snapshot semantics

The dataset’s snapshot semantics still matter: views and favorites are recorded totals, not unique visitors. A note beneath the achievements leaderboard states that growth is the difference between the first and latest capture and that measurement periods vary by visualization.

---

## 3. Rendering and interaction model

1. Astro compiles the static shell: hero, section headings, filter toolbar and skeleton placeholders only.
2. The client script fetches the live feed and builds **everything** in the browser — spotlight, achievements leaderboard, archive and collection — normalising, deduping and ranking from the fetched rows.
3. While the fetch is in flight the dashboard shows loading skeletons; if the feed fails, a retry banner appears.
   - search by creator, handle, slug (including camel-case splitting) or date;
   - achievement filters (View Growth, Favorites, Love);
   - five sort modes (newest, views, view growth, favorites gained, love);
   - month filtering from the archive, with an active-filter chip and clear action;
   - six-per-page pagination showing three page numbers at a time (“1 2 3” → “>” → “4 5 6”), with ‹ › arrows that only appear while a neighbouring group of pages exists, and a live “Showing 7–12 of 17” range;
   - a stacked Standout Achievements section: five sub-headed blocks (Most Viewed, Most Favorites, Most Loved, Most Insightful, Most Nominated), each showing its top three honorees as viz-title + creator cards;
   - a separate **“Views After the Feature”** section with the view-growth dumbbell timeline — one grey→gold dumbbell per VOTD feature date on a view-count axis ending on the data maximum, gold latest-count labels beside each dot, hover/focus details, and a 10-row window that pans horizontally and vertically;
   - per-card Achievements panels with `aria-expanded` / `aria-controls`;
   - scroll reveals, hover elevation and reduced-motion support;
   - graceful image fallback;
   - empty states and a reset action.
5. Filters, search, sorting and month selection compose together. Changing any of them resets pagination and re-renders immediately (search is debounced by 140 ms).

All external Tableau links use `target="_blank"` and `rel="noopener noreferrer"`.

---

## 4. Live JSON feed from n8n

The dashboard is rendered **entirely in the browser** from the live n8n Data
Table (hosted on PikaPods). One build-time environment variable points the
client script at the feed:

```bash
PUBLIC_VOTD_DATA_URL=https://<your-pikapods-host>/webhook/votd-live npm run build
```

There is no build-time dataset fallback: while the fetch is in flight the
dashboard shows shimmering skeletons, and if the feed cannot be reached the
visitor sees a retry banner (plus a console warning). On success the client
normalises, dedupes (newest snapshot per workbook) and re-renders everything. `cache: 'no-cache'` ensures every reload gets fresh rows.

### The n8n side (PikaPods)

Import [`docs/n8n-votd-live-feed.json`](n8n-votd-live-feed.json) into your n8n
workspace and activate it. The workflow has three nodes:

1. **Dashboard Request** — Webhook, GET, path `votd-live`, response mode
   "When Last Node Finishes". "Allowed Origins (CORS)" stays `*` (or restrict
   it to `https://y-imran.github.io` for tighter control).
2. **Read VOTD Rows** — Data Table · Row · Get. Filter `id` · Is Not Empty (a
   bare "return all" is not allowed by the node), Return All enabled, ordered
   by `curated_at` ascending. Point `Data table` at your `viz_of_the_day`
   table.
3. **Wrap as Records** — Aggregate · All Item Data into a single `records`
   field, so the response is `{ "records": [ ... ] }`.

The production URL is `https://<host>/webhook/votd-live` once the workflow is
**Active** (the `/webhook-test/…` URL only works while listening in the
editor). Test it with `curl https://<host>/webhook/votd-live` — you should
receive the `{ "records": [...] }` envelope.

### Wiring the dashboard to it

**GitHub Pages:** set the URL once in *Settings → Secrets and variables →
Actions → Variables* as `PUBLIC_VOTD_DATA_URL` — `.github/workflows/deploy.yml`
already injects it. An empty/absent variable leaves the dashboard with a
"feed not configured" notice (there is no snapshot fallback any more).

**Local dev:** create `.env` in the project root with the same variable.

### Record shapes

The documented camelCase records are the canonical contract:

```json
{ "records": [ ... ] }
```

or a bare array. Each record:

```json
{
  "id": "MyWorkbook",
  "authorProfile": "creator.handle",
  "authorName": "Creator Name",
  "slug": "MyWorkbook",
  "title": "My Workbook",
  "vizUrl": "https://public.tableau.com/app/profile/...",
  "thumbnailUrl": "https://...",
  "imageUrl": "/images/votd-thumbnails/MyWorkbook.jpg",
  "curatedAt": "2026-12-20",
  "initialViews": 100,
  "lastViews": 900,
  "initialFavorites": 1,
  "lastFavorites": 9,
  "initialLove": 2,
  "lastLove": 15,
  "initialInsightful": 0,
  "lastInsightful": 4,
  "initialNominate": 0,
  "lastNominate": 2,
  "initialSad": 0,
  "lastSad": 0
}
```

The client additionally accepts **raw Data Table rows verbatim** — snake_case
columns (`author_profile`, `initial_view_count`, `last_reactions_love`,
`workbook_repo_url`, `thumbnail_url`, `curated_at`, …) are mapped
automatically, titles are humanised from the workbook slug with the same
`humanizeSlug()` rules, and derived growth fields are recomputed when omitted.
So the workflow above needs no transformation node at all.

### Notes and caveats

- **Multiple snapshots:** if the table ever holds more than one row per
  workbook, the client keeps the most recently curated one (same rule as the
  build-time layer).
- **Thumbnails for brand-new VOTDs:** mirrored images in
  `public/images/votd-thumbnails/` only exist after a static build runs
  (`npm run fetch:thumbnails` runs at `prebuild`). A row added to the live
  table after the last deploy hotlinks its Tableau `thumbnail_url`, which
  Tableau blocks with 403 — those cards gracefully fall back to the
  placeholder image until the next deploy re-mirrors.
- **Security:** the webhook is a public, read-only GET of data that is already
  public. If that ever changes, add Header Auth to the Webhook node and a
  corresponding `Authorization` header on the client fetch.

## 5. Validation

The supplied 15-record dataset is verified against the brief's benchmarks:

```bash
npm run validate:votd
```

It checks:

- 17 unique VOTDs;
- latest views `38,767`, initial views `26,681`, additional views `12,086`;
- latest favorites `319`, initial favorites `223`, additional favorites `96`;
- Love `+90`, Insightful `+17`, Nominate `+17`, Sad `0`, total reactions `124`;
- latest feature: Ethan Feiza, `2026-12-18`;
- Most View Growth: Michael McCusker, `+1,709`;
- Most Favorites (Favorite Magnet): Angela Henderson, `+19`;
- Most Loved: Angela Henderson, `+18`;
- top-three leaderboards:
  - Most Viewed: Israel Ayoola (16,786), Devi Arnita (3,349), Elena Cherednikova (2,941)
  - Most View Growth: Michael McCusker (+1,709), Blake Feiza (+1,517), Israel Ayoola (+1,277)
  - Most Favorites: Angela Henderson (+19), Whitney Wood (+11), Michael McCusker (+8)
  - Most Loved: Angela Henderson (+18), Blake Feiza (+12), Whitney Wood (+10)
- view-growth timeline: 17 feature days, from 2026-11-25 to 2026-12-18; totals 26,681 initial, 38,767 latest, 12,086 growth; view-count axis ticks 0 / 500 / 1,000 … 16,500 / 17,000 (the axis ends on the next round step above the 16,786 maximum); 10 of 17 rows visible, the plot pans sideways to the highest count; the largest increase is +1,548% (Blake Feiza), the smallest +8.2% (Israel Ayoola); the latest day contributes +273 views
- integrity: unique slugs, creators, viz links, thumbnails and non-negative view growth.

When the archive grows beyond the initial snapshot, update the `EXPECTED` object in `scripts/validate-votd.mjs` or keep it as a historical regression test.

---

## 6. Local development

```bash
npm install
npm run dev          # http://localhost:4321/dashboard/viz-of-the-day/
npm run validate:votd
npm run build
npm run preview
```

The repository `AGENTS.md` recommends the background dev server:

```bash
astro dev --background
astro dev status
astro dev logs
astro dev stop
```

---

## 7. Deploying to GitHub Pages

The repository already contains `.github/workflows/deploy.yml`, which builds with Astro and publishes `dist/` using GitHub Pages.

1. Push to `main` (or run the workflow manually).
2. In **Settings → Pages**, set the source to **GitHub Actions**.
3. Confirm `site` in `astro.config.mjs` matches the deployed origin (`https://y-imran.github.io`).
4. If the site is ever served from a repository subpath (e.g. `https://user.github.io/repo/`), add the `base` option in `astro.config.mjs` and make the root-relative asset/link paths (`/data/...`, `/dashboard/...`, `/`) base-aware. The current configuration is a user-site root deploy, so no `base` is needed.
5. Ensure the `public/images/votd-thumbnails/` folder is committed. CI can download missing mirrors, but committing them makes the build deterministic and offline-safe.

No server or database is required.

---

## 8. Accessibility and performance notes

- Semantic landmarks (`header`, `nav`, `main`, `section`, `footer`) and a skip link.
- Visible `:focus-visible` styling on links, buttons, inputs and selects.
- Labelled search, sort and filter controls; `aria-pressed` on the collection filter buttons and month buttons; `aria-expanded`/`aria-controls` on Achievement panels; live result count.
- `prefers-reduced-motion` disables reveals, hover/transition motion and smooth scrolling.
- Thumbnails are lazy-loaded in the collection, eager/high-priority for the spotlight, with explicit dimensions and 16:9 `object-fit: cover`.
- The gallery renders one page of six cards at a time, so the DOM stays light even when the JSON grows.
- The page is static HTML plus one small client module; no charting or framework runtime is shipped.

---

## 9. Extending the archive

- **New VOTDs:** add records to `src/data/viz_of_the_day.json` (following the schema below), run `npm run fetch:thumbnails` (or `npm run build`), and the latest spotlight, engagement leaderboards, view-growth timeline, archive and collection update automatically.
- **Annual collections:** the archive is grouped by year and month. Add a year-level control beside the month buttons using the same state pattern for filters.
- **Creator pages:** `author_profile` is already a stable identifier; a creator detail route can reuse `VotdRecord` from `src/data/votd.ts`.
- **More community reactions:** `sadGrowth` is already calculated and included in the total reaction growth aggregate and validation benchmark. It can be added as another engagement leaderboard when required.
- **Dashboard discovery:** the VOTD entry lives in `src/data/dashboards.ts`, so the Dashboard filter tabs are generated from the same `competition` field as every other dashboard.
- **A different visual system:** all colours, spacing and typography live in `src/styles/votd.css` under the `.votd-body` scope, so the theme can be changed without touching data or behaviour.
