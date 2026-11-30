# neojac status

A page that shows how close neojac is to production grade: what it supports, what is missing,
the bugs, the blockers, and what needs the private compiler.

Everything on the page comes from one file, [`data/items.csv`](data/items.csv). It opens in
Excel, Numbers or Google Sheets. Merging a pull request to `main` redeploys the site on Cloudflare Pages.

## The views

| View | Shows rows where |
|---|---|
| Overview | everything: readiness score, readiness by area, blockers, work in flight |
| Production readiness | `kind` is `feature` |
| Not supported | `kind` is `unsupported`: the big capabilities people ask about first |
| Bugs | `kind` is `bug`, grouped by section, then topic |
| Blockers | `blocker` is `yes` and the item is not supported or fixed |
| Private compiler | `fix_in` is `private` or `both` and the item is not supported or fixed |

## The columns

| Column | Values |
|---|---|
| `id` | Unique. `F-` feature, `U-` not supported, `B-` bug, then a number: `F-051` |
| `kind` | `feature`, `unsupported`, `bug` |
| `title` | One line |
| `area` | The section: `Server & HTTP`, `Database`, `Scale`, `Auth & security`, `by llm`, `Jobs & schedule`, `Files & mail`, `UI & pages`, `Mobile & desktop`, `Deploy & hosting`, `Observability`, `Language`, `Runtime performance`, `Memory`, `Tooling`, `Ecosystem` |
| `topic` | Optional sub-section inside it, free text: `restspec`, `Requests & replies`, `Performance`, `Tools`… Reuse an existing one where it fits |
| `priority` | `P0` blocks production use · `P1` needed for production · `P2` important · `P3` nice to have |
| `status` | features: `supported`, `partial`, `in-progress`, `missing`, `unknown` · bugs: `open`, `in-progress`, `fixed` |
| `blocker` | `yes` or `no` |
| `fix_in` | `open` (the open neojac repo), `private` (the closed compiler), `both`, `tbd` |
| `owner` | A GitHub login, or empty |
| `issue`, `pr` | A number in jaseci-labs/neojac, or a full `https://` link |
| `summary` | One or two sentences: what happens, what it costs |
| `source` | Where the evidence is: a doc path, `file:line`, a test |
| `updated` | `YYYY-MM-DD` |

Readiness is weighted by priority: P0 counts 4, P1 3, P2 2, P3 1. A supported item counts in
full, a partial one half, and an in-progress one a quarter.

## Working on it

```sh
npm run check      # check every row; this also runs on every pull request
npm run dev        # build to dist/ and serve it on http://localhost:8788
```

To take in a sheet someone sent (see [CONTRIBUTING.md](CONTRIBUTING.md)):

```sh
node scripts/merge.mjs their-sheet.csv           # dry run: lists every change
node scripts/merge.mjs their-sheet.csv --write   # applies it to data/items.csv
```

## Deploying (Cloudflare Pages)

The project is connected to this repository. Its settings:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `node scripts/build.mjs` |
| Build output directory | `dist` |

A bad row fails the build, so a broken sheet never reaches the site. Every pull request also
gets its own preview link.

`config.json` holds the page's title, this repository's name (`tracker_repo`, for the
"Suggest a change" links) and the repository the issue numbers point to (`issues_repo`).
