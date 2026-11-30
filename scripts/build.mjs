import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { readRecords, validate, ALLOWED } from "./lib.mjs";

const root = new URL("..", import.meta.url).pathname;
const config = JSON.parse(readFileSync(`${root}config.json`, "utf8"));
const { header, records } = readRecords(`${root}data/items.csv`);
const errors = validate(header, records);

if (errors.length) {
  console.error(`data/items.csv has ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

if (process.argv.includes("--check")) {
  console.log(`data/items.csv: ${records.length} rows, all valid`);
  process.exit(0);
}

const out = `${root}dist`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(`${root}site`, out, { recursive: true });
cpSync(`${root}data/items.csv`, `${out}/items.csv`);
cpSync(`${root}data/template.csv`, `${out}/template.csv`);
const built = new Date().toISOString();
writeFileSync(`${out}/items.json`, JSON.stringify({
  built, config, areas: ALLOWED.area, items: records,
}));
console.log(`dist/: ${records.length} items, built ${built}`);
