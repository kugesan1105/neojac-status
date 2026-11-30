import { writeFileSync } from "node:fs";
import { readRecords, validate, toCsv, COLUMNS } from "./lib.mjs";

const incoming = process.argv[2];
if (!incoming) {
  console.error("usage: node scripts/merge.mjs <sheet.csv> [--write]");
  console.error("  Rows are matched by id: a known id updates the cells the sheet fills in,");
  console.error("  a new id adds a row. Without --write it only shows what would change.");
  process.exit(2);
}

const root = new URL("..", import.meta.url).pathname;
const target = `${root}data/items.csv`;
const base = readRecords(target);
const add = readRecords(incoming);
const byId = new Map(base.records.map((r) => [r.id, r]));
const today = new Date().toISOString().slice(0, 10);
const changes = [];

for (const row of add.records) {
  if (!row.id) { changes.push("skipped a row with no id"); continue; }
  const have = byId.get(row.id);
  if (!have) {
    const fresh = Object.fromEntries(COLUMNS.map((c) => [c, row[c] ?? ""]));
    fresh.updated ||= today;
    base.records.push(fresh);
    byId.set(row.id, fresh);
    changes.push(`+ ${row.id}  ${fresh.title}`);
    continue;
  }
  const diffs = [];
  for (const c of COLUMNS) {
    if (c === "id" || c === "updated" || !(c in row) || row[c] === "") continue;
    if (row[c] !== have[c]) { diffs.push(`${c}: "${have[c]}" → "${row[c]}"`); have[c] = row[c]; }
  }
  if (diffs.length) {
    have.updated = row.updated || today;
    changes.push(`~ ${row.id}  ${diffs.join("; ")}`);
  }
}

const errors = validate(COLUMNS, base.records);
for (const c of changes) console.log(c);
if (!changes.length) console.log("nothing to change");
if (errors.length) {
  console.error(`\nthe merged sheet has ${errors.length} problem(s); nothing written:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
if (process.argv.includes("--write")) {
  writeFileSync(target, toCsv(COLUMNS, base.records));
  console.log(`\nwrote data/items.csv (${base.records.length} rows)`);
} else if (changes.length) {
  console.log("\ndry run: add --write to save");
}
