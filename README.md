# Yusra Imran — Portfolio

Astro-powered personal site for dashboards, blog posts and data-storytelling projects.

## Featured: The VOTD Hall of Fame

An independent recognition platform for Tableau's Viz of the Day, live at
[`/dashboard/viz-of-the-day/`](https://y-imran.github.io/dashboard/viz-of-the-day/).

It is a standalone editorial experience — not a conventional BI dashboard — with a latest-honoree
spotlight, an engagement-filtered top-three achievements leaderboard, a searchable/filterable
collection and a month/year archive. It renders **fully in the browser**: the page ships only a
skeleton shell, fetches the live rows from the n8n webhook on every load, and nothing is baked in
at build time (`src/data/viz_of_the_day.json` stays as the schema contract and validation
benchmark).

Open it from **Dashboards → VOTD** (the dashboard tabs are All, Makeover Monday and VOTD).

- Full documentation: [`docs/votd-hall-of-fame.md`](docs/votd-hall-of-fame.md)
- Data validation: `npm run validate:votd`
- Thumbnail mirroring: `npm run fetch:thumbnails`

---

# Astro Starter Kit: Minimal

```sh
npm create astro@latest -- --template minimal
```

> 🧑‍🚀 **Seasoned astronaut?** Delete this file. Have fun!

## 🚀 Project Structure

Inside of your Astro project, you'll see the following folders and files:

```text
/
├── public/
├── src/
│   └── pages/
│       └── index.astro
└── package.json
```

Astro looks for `.astro` or `.md` files in the `src/pages/` directory. Each page is exposed as a route based on its file name.

There's nothing special about `src/components/`, but that's where we like to put any Astro/React/Vue/Svelte/Preact components.

Any static assets, like images, can be placed in the `public/` directory.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm install`             | Installs dependencies                            |
| `npm run dev`             | Starts local dev server at `localhost:4321`      |
| `npm run build`           | Builds the site to `./dist/` (mirrors VOTD thumbnails first) |
| `npm run preview`         | Preview your build locally                       |
| `npm run validate:votd`   | Verifies the VOTD dataset against the brief's benchmarks |
| `npm run fetch:thumbnails`| Mirrors VOTD thumbnails into `public/images/votd-thumbnails/` |
| `npm run astro ...`       | Run CLI commands like `astro add`, `astro check` |
| `npm run astro -- --help` | Get help using the Astro CLI                     |

## 👀 Want to learn more?

Feel free to check [our documentation](https://docs.astro.build) or jump into our [Discord server](https://astro.build/chat).
