import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { readRecords, validate, validateApps, ALLOWED } from "./lib.mjs";

const root = new URL("..", import.meta.url).pathname;
const config = JSON.parse(readFileSync(`${root}config.json`, "utf8"));
const { header, records } = readRecords(`${root}data/items.csv`);
const apps = readRecords(`${root}data/apps.csv`);
let failed = false;
for (const [file, errs] of [["data/items.csv", validate(header, records)], ["data/apps.csv", validateApps(apps.header, apps.records)]]) {
  if (!errs.length) continue;
  failed = true;
  console.error(`${file} has ${errs.length} problem(s):`);
  for (const e of errs) console.error(`  - ${e}`);
}
if (failed) process.exit(1);

if (process.argv.includes("--check")) {
  console.log(`data/items.csv: ${records.length} rows, data/apps.csv: ${apps.records.length} rows, all valid`);
  process.exit(0);
}

const out = `${root}dist`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(`${root}site`, out, { recursive: true });
cpSync(`${root}data/items.csv`, `${out}/items.csv`);
cpSync(`${root}data/template.csv`, `${out}/template.csv`);
cpSync(`${root}data/apps.csv`, `${out}/apps.csv`);
const built = new Date().toISOString();
writeFileSync(`${out}/items.json`, JSON.stringify({
  built, config, areas: ALLOWED.area, items: records, apps: apps.records,
}));
console.log(`dist/: ${records.length} items, built ${built}`);
