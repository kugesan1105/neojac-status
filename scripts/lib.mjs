import { readFileSync } from "node:fs";

export const COLUMNS = [
  "id", "kind", "title", "area", "topic", "priority", "status", "blocker", "fix_in",
  "owner", "issue", "pr", "summary", "source", "found_by", "updated",
];

export const ALLOWED = {
  kind: ["feature", "unsupported", "bug"],
  area: [
    "Server & HTTP", "Database", "Scale", "Auth & security", "by llm", "Jobs & schedule",
    "Files & mail", "UI & pages", "Mobile & desktop", "Deploy & hosting", "Observability",
    "Language", "Runtime performance", "Memory", "Tooling", "Ecosystem",
  ],
  priority: ["P0", "P1", "P2", "P3"],
  status: ["supported", "partial", "in-progress", "missing", "unknown", "open", "fixed"],
  blocker: ["yes", "no"],
  fix_in: ["open", "private", "both", "tbd"],
};

export const STATUS_BY_KIND = {
  feature: ["supported", "partial", "in-progress", "missing", "unknown"],
  unsupported: ["supported", "partial", "in-progress", "missing", "unknown"],
  bug: ["open", "in-progress", "fixed"],
};

export function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

export function toCsv(header, records) {
  const cell = (v) => {
    v = v ?? "";
    return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return [header, ...records.map((r) => header.map((h) => r[h]))]
    .map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

export function readRecords(path) {
  const rows = parseCsv(readFileSync(path, "utf8"));
  if (!rows.length) return { header: [], records: [] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const records = rows.slice(1).map((r) =>
    Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
  return { header, records };
}

export function validate(header, records) {
  const errors = [];
  for (const c of COLUMNS) if (!header.includes(c)) errors.push(`missing column "${c}"`);
  for (const h of header) if (!COLUMNS.includes(h)) errors.push(`unknown column "${h}"`);
  const seen = new Set();
  records.forEach((r, i) => {
    const at = `row ${i + 2} (${r.id || "no id"})`;
    if (!r.id) errors.push(`${at}: id is empty`);
    else if (seen.has(r.id)) errors.push(`${at}: id is used twice`);
    seen.add(r.id);
    if (!r.title) errors.push(`${at}: title is empty`);
    for (const [col, allowed] of Object.entries(ALLOWED)) {
      if (!allowed.includes(r[col])) {
        errors.push(`${at}: ${col} "${r[col]}" is not one of: ${allowed.join(", ")}`);
      }
    }
    if (STATUS_BY_KIND[r.kind] && !STATUS_BY_KIND[r.kind].includes(r.status)) {
      errors.push(`${at}: a ${r.kind} has status ${STATUS_BY_KIND[r.kind].join(" | ")}, not "${r.status}"`);
    }
    for (const col of ["issue", "pr"]) {
      if (r[col] && !/^(\d+|https:\/\/\S+)$/.test(r[col])) {
        errors.push(`${at}: ${col} is a number or a https:// link, not "${r[col]}"`);
      }
    }
    if (r.updated && !/^\d{4}-\d{2}-\d{2}$/.test(r.updated)) {
      errors.push(`${at}: updated is YYYY-MM-DD, not "${r.updated}"`);
    }
  });
  return errors;
}

export const APP_COLUMNS = [
  "id", "name", "like", "tier", "team", "stress", "target", "surfaces",
  "status", "owner", "pr", "version", "found_by", "notes", "updated",
];
export const APP_STATUS = ["not-started", "building", "pr-open", "merged", "done", "paused"];

export function validateApps(header, records) {
  const errors = [];
  for (const c of APP_COLUMNS) if (!header.includes(c)) errors.push(`missing column "${c}"`);
  for (const h of header) if (!APP_COLUMNS.includes(h)) errors.push(`unknown column "${h}"`);
  const seen = new Set();
  records.forEach((r, i) => {
    const at = `row ${i + 2} (${r.id || "no id"})`;
    if (!r.id) errors.push(`${at}: id is empty`);
    else if (seen.has(r.id)) errors.push(`${at}: id is used twice`);
    seen.add(r.id);
    if (!r.name) errors.push(`${at}: name is empty`);
    if (!APP_STATUS.includes(r.status)) errors.push(`${at}: status "${r.status}" is not one of: ${APP_STATUS.join(", ")}`);
    if (r.tier && !/^[1-4]$/.test(r.tier)) errors.push(`${at}: tier is 1 to 4, not "${r.tier}"`);
    if (r.pr && !/^(\d+|https:\/\/\S+)$/.test(r.pr)) errors.push(`${at}: pr is a number or a https:// link, not "${r.pr}"`);
    if (r.updated && !/^\d{4}-\d{2}-\d{2}$/.test(r.updated)) errors.push(`${at}: updated is YYYY-MM-DD, not "${r.updated}"`);
  });
  return errors;
}
