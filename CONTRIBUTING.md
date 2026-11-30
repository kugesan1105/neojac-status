# Contributing

There are two ways to change the page. Use whichever is easier for you.

## 1. A pull request

1. Edit [`data/items.csv`](data/items.csv), either on GitHub (the pencil icon) or in a spreadsheet saved back as CSV.
2. Keep to the values in the [README's column table](README.md#the-columns).
3. Open a pull request. A check runs on it, and Cloudflare posts a preview link for it.

A good row:

```csv
F-051,feature,Read replicas for the store,Scale,Multiple instances,P2,missing,no,open,,123,,"Reads go to the one store, so read-heavy apps cannot scale out.",docs/apps/data.md,2026-12-01
```

## 2. Send a sheet

Download the [blank sheet](data/template.csv), or the full current sheet from the page's footer.
Fill in or change rows. Keep each row's `id` as it is so the change lands on the right row, and
use a new `id` for a new row. Then save it as **CSV UTF-8** and send it to the maintainer.

You only need to fill in the cells you are changing. An empty cell leaves the current value alone.

## What makes a good item

- **One thing per row.** "Postgres store", not "databases".
- **Say what the user suffers.** "Every call fails until a restart", not "datetime bug".
- **Point at evidence**, in `source`: a doc page, a `file:line`, an issue or a test you ran.
- **Blocker means a real app cannot go to production** without it fixed or worked around.
- **Private** means the fix needs the closed-source compiler. If you are not sure, write `tbd`.
