# neojac status

A page that shows how close neojac is to production grade: what it supports, what is missing,
the bugs, the blockers, and what needs the private compiler.

Everything on the page comes from one file, [`data/items.csv`](data/items.csv). It opens in
Excel, Numbers or Google Sheets. Merging a pull request to `main` redeploys the site on Cloudflare Pages.

## The views

The page shows only what still needs work: rows marked `supported` or `fixed` stay in the CSV but are not shown.

| View | Shows |
|---|---|
| Overview | A card per section: what is open there, its blockers and bugs; and the big things not supported |
| Apps | Every row of `data/apps.csv`: the 16 apps of the battle-test programme (jaseci-labs/jac#10959) and other runs, each with its status, jacify-lab PR and findings |
| Not supported | `kind` `unsupported` (the big ones, as cards), then `kind` `feature` (every smaller missing piece), by section |
| Bugs | `kind` `bug`, by section, then topic |
| Downloads | The latest release of `downloads.repo` in `config.json` (neojac-t3code): a download button for the visitor's system and every installer, read live from GitHub |

Blockers (`blocker` is `yes`) and work for the private compiler (`fix_in` is `private` or `both`) are filters on every
view, not views of their own: the "Blockers only" switch and "Fix anywhere". `#/overview?blockers=1` lists every
blocker.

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
| `found_by` | Who or what found it, e.g. `GitHub issues`, `Ledger app`, `isso port`. Several are separated by `; `. A name with a link in `config.json`'s `found_by` map links to it, and the page's "Found by" filter lists every name |
| `updated` | `YYYY-MM-DD` |

## The apps

`data/apps.csv` holds one row per app or run:

| Column | Values |
|---|---|
| `id` | `01`–`16` for the programme's apps; anything else (`R2`, `R3`…) is shown under "Other runs" |
| `name`, `like`, `tier`, `team`, `stress`, `target`, `surfaces` | From the programme's table |
| `status` | `not-started`, `building`, `pr-open`, `merged`, `done`, `paused` |
| `owner` | The GitHub login of whoever leads it |
| `pr` | The pull request's number in jaseci-labs/jacify-lab, or a full link |
| `version` | The neojac release the run used |
| `found_by` | The name its findings carry in `data/items.csv`'s `found_by` column, so the card can count and link them |
| `notes` | One or two lines: what the run showed |

When a team opens its jacify-lab PR: set `status` to `pr-open`, fill in `pr`, `version` and `found_by`, add the
name and the PR's link to `config.json`'s `found_by` map, and add its findings to `data/items.csv` with that name.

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
