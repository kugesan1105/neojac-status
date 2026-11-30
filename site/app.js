const STATUS = {
  supported: { label: "Supported", tip: "Works today and is documented or tested" },
  partial: { label: "Partial", tip: "Works with limits; the summary says which" },
  "in-progress": { label: "In progress", tip: "A pull request or owner is on it" },
  missing: { label: "Missing", tip: "Not there yet" },
  unknown: { label: "Needs check", tip: "Not documented; someone needs to verify it" },
  open: { label: "Open", tip: "The bug is still there" },
  fixed: { label: "Fixed", tip: "Fixed on main" },
};
const STATUS_ORDER = ["missing", "open", "partial", "in-progress", "unknown", "supported", "fixed"];
const FIX_IN = {
  open: { label: "Open repo", tip: "Fixable in the open neojac repo: abstractions, plugins, stdjac, docs" },
  private: { label: "Private compiler", tip: "Needs the closed-source compiler or toolchain" },
  both: { label: "Both", tip: "Needs work in the compiler and in the open repo" },
  tbd: { label: "To be decided", tip: "Where the fix belongs is not known yet" },
};
const PRIORITY = {
  P0: "P0: blocks production use",
  P1: "P1: needed for production",
  P2: "P2: important, not blocking",
  P3: "P3: nice to have",
};
const KIND = { feature: "Production readiness", unsupported: "Not supported", bug: "Bugs" };
const WEIGHT = { P0: 4, P1: 3, P2: 2, P3: 1 };
const CREDIT = { supported: 1, partial: 0.5, "in-progress": 0.25 };

const TABS = [
  {
    id: "overview", label: "Overview",
    title: "Is neojac production grade yet?",
    blurb: "Everything an app needs to go from dev to users on neojac: what works, what is missing, what is broken and what blocks it. One CSV in the repo is the source; a merged pull request updates this page.",
  },
  {
    id: "production", label: "Production readiness", filter: (i) => i.kind === "feature", group: "area",
    title: "Production readiness",
    blurb: "Every capability a production app needs, by area. Supported means it works today; the rest is the road.",
  },
  {
    id: "unsupported", label: "Not supported", filter: (i) => i.kind === "unsupported", cards: true,
    title: "Not supported",
    blurb: "The big things people will ask about first. What neojac cannot do yet, and what is partly there.",
  },
  {
    id: "bugs", label: "Bugs", filter: (i) => i.kind === "bug", group: "area",
    title: "Bugs",
    blurb: "Things that work wrongly or slowly, section by section: server and HTTP, database, scale, by llm, the language and more. From GitHub issues and from building real apps on neojac.",
  },
  {
    id: "blockers", label: "Blockers", hot: true, group: "area",
    filter: (i) => i.blocker === "yes" && !done(i),
    title: "Blockers",
    blurb: "What stops a real app from going to production on neojac today. Each one has to be fixed or worked around before launch.",
  },
  {
    id: "private", label: "Private compiler", group: "kind",
    filter: (i) => (i.fix_in === "private" || i.fix_in === "both") && !done(i),
    title: "Needs the private compiler",
    blurb: "Work that cannot be done from the open repo: it needs the closed-source compiler or toolchain, alone or together with open-repo changes.",
  },
];

const FILTERS = [
  { key: "area", label: "All sections" },
  { key: "priority", label: "Any priority", values: Object.keys(PRIORITY), names: (v) => PRIORITY[v] },
  { key: "status", label: "Any status", names: (v) => STATUS[v]?.label ?? v },
  { key: "fix_in", label: "Fix anywhere", values: Object.keys(FIX_IN), names: (v) => FIX_IN[v].label },
];

const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const done = (i) => i.status === "supported" || i.status === "fixed";
const byPriority = (a, b) => a.priority.localeCompare(b.priority)
  || STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
  || a.id.localeCompare(b.id);

let DATA = { items: [], areas: [], config: {} };
let state = { tab: "overview", q: "", f: {}, blockersOnly: false, open: null };

/* ---------- links ---------- */
const gh = (repo, kind, ref) => /^https?:/.test(ref) ? ref : `https://github.com/${repo}/${kind}/${ref}`;
const refLabel = (kind, ref) => /^https?:/.test(ref) ? (kind === "pull" ? "PR" : "issue") : `#${ref}`;
function refs(i) {
  const repo = DATA.config.issues_repo;
  let h = "";
  if (i.issue) h += `<a class="ref" href="${esc(gh(repo, "issues", i.issue))}" target="_blank" rel="noopener" data-tip="GitHub issue" onclick="event.stopPropagation()">${esc(refLabel("issues", i.issue))}</a>`;
  if (i.pr) h += `<a class="ref" href="${esc(gh(repo, "pull", i.pr))}" target="_blank" rel="noopener" data-tip="Pull request" onclick="event.stopPropagation()">PR ${esc(refLabel("pull", i.pr))}</a>`;
  return h;
}
function avatar(login) {
  if (!login) return "";
  const safe = encodeURIComponent(login);
  return `<img class="avatar" src="https://github.com/${safe}.png?size=48" alt="" loading="lazy" data-login="${esc(login)}">`;
}

/* ---------- small parts ---------- */
const pill = (s) => `<span class="pill s-${esc(s)}" data-tip="${esc(STATUS[s]?.tip ?? "")}"><span class="dot"></span>${esc(STATUS[s]?.label ?? s)}</span>`;
const prio = (p) => `<span class="prio ${esc(p)}" data-tip="${esc(PRIORITY[p] ?? "")}">${esc(p)}</span>`;
const blockerTag = (i) => i.blocker === "yes" && !done(i)
  ? `<span class="tag blocker" data-tip="Blocks production use"><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M3.8 12.2 12.2 3.8"/></svg>Blocker</span>` : "";
const fixTag = (i) => i.fix_in === "private" || i.fix_in === "both"
  ? `<span class="tag private" data-tip="${esc(FIX_IN[i.fix_in].tip)}"><svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>${esc(FIX_IN[i.fix_in].label)}</span>` : "";
const statusColor = (s) => ({ supported: "var(--ok)", fixed: "var(--ok)", partial: "var(--warn)", "in-progress": "var(--info)", missing: "var(--bad)", open: "var(--bad)" })[s] ?? "var(--none)";

function score(items) {
  let got = 0, all = 0;
  for (const i of items) { const w = WEIGHT[i.priority] ?? 1; all += w; got += w * (CREDIT[i.status] ?? 0); }
  return all ? Math.round((got / all) * 100) : 0;
}

function stackBar(items) {
  const n = items.length || 1;
  const counts = {};
  for (const i of items) counts[i.status] = (counts[i.status] ?? 0) + 1;
  return `<div class="bar">${["supported", "partial", "in-progress", "unknown", "missing"]
    .filter((s) => counts[s])
    .map((s) => `<span class="b-${s}" style="width:${(counts[s] / n) * 100}%" data-tip="${counts[s]} ${esc(STATUS[s].label.toLowerCase())}"></span>`)
    .join("")}</div>`;
}

/* ---------- filtering ---------- */
function matches(i, q) {
  if (!q) return true;
  const hay = [i.id, i.title, i.area, i.topic, i.summary, i.source, i.owner, i.issue && `#${i.issue}`, i.pr && `#${i.pr}`, STATUS[i.status]?.label]
    .join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
function applyFilters(items) {
  return items.filter((i) => matches(i, state.q)
    && Object.entries(state.f).every(([k, v]) => !v || i[k] === v)
    && (!state.blockersOnly || i.blocker === "yes"));
}
const tabItems = (tab) => DATA.items.filter(tab.filter ?? (() => true));

/* ---------- routing ---------- */
function readHash() {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const p = new URLSearchParams(query ?? "");
  state.tab = TABS.some((t) => t.id === path) ? path : "overview";
  state.q = p.get("q") ?? "";
  state.f = Object.fromEntries(FILTERS.map((f) => [f.key, p.get(f.key) ?? ""]));
  state.blockersOnly = p.get("blockers") === "1";
  state.open = p.get("item");
}
function writeHash(replace = true) {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  for (const [k, v] of Object.entries(state.f)) if (v) p.set(k, v);
  if (state.blockersOnly) p.set("blockers", "1");
  if (state.open) p.set("item", state.open);
  const h = `#/${state.tab}${p.toString() ? "?" + p : ""}`;
  if (h !== location.hash) (replace ? history.replaceState : history.pushState).call(history, null, "", h);
}
function go(tab, f = {}) {
  state.tab = tab;
  state.f = { ...Object.fromEntries(FILTERS.map((x) => [x.key, ""])), ...f };
  state.blockersOnly = false;
  state.q = "";
  $("#q").value = "";
  writeHash(false);
  render();
  scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- render ---------- */
function renderTabs() {
  $("#tabs").innerHTML = TABS.map((t) => {
    const n = t.id === "overview" ? "" : tabItems(t).length;
    const hot = t.hot && n ? " hot" : "";
    return `<button class="tab" role="tab" data-tab="${t.id}" aria-selected="${t.id === state.tab}">
      <span>${esc(t.label)}</span>${n !== "" ? `<span class="count${hot}">${n}</span>` : ""}</button>`;
  }).join("");
}

function renderIntro(tab) {
  const searching = tab.id === "overview" && state.q;
  $("#intro").innerHTML = searching
    ? `<h1>Search</h1><p>Everything that matches “${esc(state.q)}”, across all views.</p>`
    : `<h1>${esc(tab.title)}</h1><p>${esc(tab.blurb)}</p>`;
}

function renderFilters(tab, base) {
  const el = $("#filters");
  if (tab.id === "overview" && !state.q) { el.hidden = true; return; }
  el.hidden = false;
  const opts = (f) => {
    const values = f.values ?? (f.key === "area" ? DATA.areas : STATUS_ORDER);
    const present = new Set(base.map((i) => i[f.key]));
    return values.filter((v) => present.has(v) || state.f[f.key] === v)
      .map((v) => `<option value="${esc(v)}"${state.f[f.key] === v ? " selected" : ""}>${esc(f.names ? f.names(v) : v)}</option>`).join("");
  };
  const shown = applyFilters(base).length;
  const any = state.q || state.blockersOnly || Object.values(state.f).some(Boolean);
  el.innerHTML = FILTERS.map((f) => `<label class="select"><select data-filter="${f.key}" class="${state.f[f.key] ? "set" : ""}" aria-label="${esc(f.label)}">
      <option value="">${esc(f.label)}</option>${opts(f)}</select></label>`).join("")
    + (tab.id === "blockers" ? "" : `<button class="toggle" type="button" id="blk" aria-pressed="${state.blockersOnly}"><span class="sw"></span>Blockers only</button>`)
    + `<span class="spacer"></span><span class="result">${shown} of ${base.length}</span>`
    + (any ? `<button class="linkbtn" id="clear" type="button">Clear</button>` : "");
}

function rowHtml(i, showArea) {
  return `<div class="row" data-id="${esc(i.id)}" style="--c:${statusColor(i.status)}" tabindex="0" role="button">
    <div>${pill(i.status)}</div>
    <div class="main">
      <div class="title"><span>${esc(i.title)}</span><span class="id">${esc(i.id)}</span></div>
      ${i.summary ? `<div class="summary">${esc(i.summary)}</div>` : ""}
    </div>
    <div class="meta">
      ${showArea ? `<span class="tag">${esc(i.area)}${i.topic ? ` · ${esc(i.topic)}` : ""}</span>` : ""}
      ${blockerTag(i)}${fixTag(i)}${refs(i)}${avatar(i.owner)}${prio(i.priority)}
      <svg class="chev" viewBox="0 0 16 16"><path d="m6 3.5 4.5 4.5L6 12.5"/></svg>
    </div>
  </div>`;
}

function groupedList(items, by) {
  if (!items.length) return emptyHtml();
  const keys = by === "area" ? DATA.areas : by === "priority" ? Object.keys(PRIORITY) : Object.keys(KIND);
  const name = (k) => by === "kind" ? KIND[k] : by === "priority" ? PRIORITY[k] : k;
  return keys.map((k) => {
    const g = items.filter((i) => i[by] === k).sort(byPriority);
    if (!g.length) return "";
    const progress = by === "area" && g.every((i) => i.kind !== "bug")
      ? `${stackBar(g)}<span class="gp">${score(g)}%</span>` : "";
    let body;
    if (by === "area" && g.some((i) => i.topic)) {
      const topics = [...new Set(g.map((i) => i.topic || "Other"))];
      const first = (t) => g.findIndex((i) => (i.topic || "Other") === t);
      topics.sort((a, b) => first(a) - first(b));
      body = topics.map((t) => {
        const tg = g.filter((i) => (i.topic || "Other") === t);
        return `<div class="subhead"><span>${esc(t)}</span><span class="n">${tg.length}</span></div>${tg.map((i) => rowHtml(i, false)).join("")}`;
      }).join("");
    } else body = g.map((i) => rowHtml(i, by !== "area")).join("");
    return `<section class="group" id="sec-${esc(k.replace(/\W+/g, "-").toLowerCase())}"><div class="group-head"><h3>${esc(name(k))}</h3><span class="n">${g.length}</span>${progress}</div>
      <div class="card rows">${body}</div></section>`;
  }).join("");
}

function cardsHtml(items) {
  if (!items.length) return emptyHtml();
  return `<div class="cap-grid">${items.sort(byPriority).map((i) => `
    <article class="card cap" data-id="${esc(i.id)}" tabindex="0" role="button">
      <div class="top-line">${pill(i.status)}${blockerTag(i)}${prio(i.priority)}</div>
      <h3>${esc(i.title)}</h3>
      <p>${esc(i.summary)}</p>
      <div class="foot-line"><span class="tag">${esc(i.area)}</span>${fixTag(i)}${refs(i)}${avatar(i.owner)}</div>
    </article>`).join("")}</div>`;
}

const emptyHtml = () => `<div class="empty"><b>Nothing matches</b>Try another filter, or clear them.</div>`;

function overviewHtml() {
  const feats = DATA.items.filter((i) => i.kind === "feature");
  const bugs = DATA.items.filter((i) => i.kind === "bug" && i.status !== "fixed");
  const blockers = DATA.items.filter((i) => i.blocker === "yes" && !done(i));
  const flight = DATA.items.filter((i) => i.status === "in-progress");
  const priv = DATA.items.filter((i) => (i.fix_in === "private" || i.fix_in === "both") && !done(i));
  const pct = score(feats);
  const C = 2 * Math.PI * 34;
  const supported = feats.filter((i) => i.status === "supported").length;

  const areas = DATA.areas.map((a) => [a, feats.filter((i) => i.area === a)]).filter(([, g]) => g.length);
  const legend = ["supported", "partial", "in-progress", "unknown", "missing"]
    .map((s) => `<span><i class="b-${s}" style="background:${statusColor(s)}"></i>${STATUS[s].label}</span>`).join("");
  const mini = (list) => list.length ? `<ul class="mini">${list.map((i) => `<li data-id="${esc(i.id)}" tabindex="0" role="button">
      ${prio(i.priority)}<span class="t">${esc(i.title)}</span><span class="who">${refs(i)}${avatar(i.owner)}</span></li>`).join("")}</ul>`
    : `<p class="hint">None right now.</p>`;
  const unsupported = DATA.items.filter((i) => i.kind === "unsupported" && !done(i)).sort(byPriority);

  return `
  <div class="kpis">
    <button class="card kpi hero" data-go="production" type="button">
      <svg class="ring" viewBox="0 0 84 84" role="img" aria-label="${pct}% ready">
        <defs><linearGradient id="ember" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>
        <circle class="track" cx="42" cy="42" r="34"/>
        <circle class="arc" cx="42" cy="42" r="34" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}" transform="rotate(-90 42 42)"/>
        <text x="42" y="49" text-anchor="middle">${pct}%</text>
      </svg>
      <div><div class="label">Production readiness</div>
        <div class="value">${supported}<span style="color:var(--faint);font-size:18px"> / ${feats.length}</span></div>
        <div class="sub" data-tip="Supported counts fully, partial half, in progress a quarter; P0 weighs 4, P1 3, P2 2, P3 1">capabilities supported · weighted by priority</div></div>
    </button>
    <button class="card kpi" data-go="blockers" type="button"><div class="label">Blockers</div><div class="value" style="color:var(--bad)">${blockers.length}</div><div class="sub">stop a production launch</div></button>
    <button class="card kpi" data-go="bugs" type="button"><div class="label">Open bugs</div><div class="value">${bugs.length}</div><div class="sub"><b>${bugs.filter((i) => i.priority === "P0").length} P0</b> · ${bugs.filter((i) => i.priority === "P1").length} P1</div></button>
    <button class="card kpi" data-go="production" data-f-status="in-progress" type="button"><div class="label">In flight</div><div class="value" style="color:var(--info)">${flight.length}</div><div class="sub">with an open PR or owner</div></button>
    <button class="card kpi" data-go="private" type="button"><div class="label">Private compiler</div><div class="value">${priv.length}</div><div class="sub">need the closed source</div></button>
  </div>

  <div class="grid-2">
    <section class="card panel">
      <h2>Readiness by section<button class="more" data-go="production" type="button">All capabilities →</button></h2>
      <div class="legend">${legend}</div>
      <div class="areas">${areas.map(([a, g]) => `<div class="area-row" data-go="production" data-f-area="${esc(a)}" tabindex="0" role="button">
        <span class="name">${esc(a)}</span>${stackBar(g)}<span class="pct">${score(g)}%</span></div>`).join("")}</div>
    </section>
    <div style="display:flex;flex-direction:column;gap:16px">
      <section class="card panel">
        <h2><span style="color:var(--bad)">●</span> Blocking production<button class="more" data-go="blockers" type="button">All →</button></h2>
        <p class="hint">Fix these and a real app can ship.</p>
        ${mini(blockers.sort(byPriority).slice(0, 6))}
      </section>
      <section class="card panel">
        <h2><span style="color:var(--info)">●</span> In flight<button class="more" data-go="production" data-f-status="in-progress" type="button">All →</button></h2>
        <p class="hint">Open pull requests and owners.</p>
        ${mini(flight.sort(byPriority).slice(0, 6))}
      </section>
    </div>
  </div>

  <section class="card panel">
    <h2>Not supported yet<button class="more" data-go="unsupported" type="button">See all →</button></h2>
    <p class="hint">The big things people ask about first.</p>
    <div class="chips">${unsupported.map((i) => `<span class="chip" data-id="${esc(i.id)}" tabindex="0" role="button" data-tip="${esc(i.summary)}"><span class="dot" style="background:${statusColor(i.status)}"></span>${esc(i.title)}</span>`).join("")}</div>
  </section>`;
}

function searchHtml() {
  const hits = applyFilters(DATA.items);
  if (!hits.length) return emptyHtml();
  return groupedList(hits, "kind");
}

function render() {
  const tab = TABS.find((t) => t.id === state.tab);
  document.title = tab.id === "overview" ? "neojac status" : `${tab.label} · neojac status`;
  renderTabs();
  renderIntro(tab);
  const base = tab.id === "overview" ? DATA.items : tabItems(tab);
  renderFilters(tab, base);
  const view = $("#view");
  if (tab.id === "overview") view.innerHTML = state.q ? searchHtml() : overviewHtml();
  else if (tab.cards) view.innerHTML = cardsHtml(applyFilters(base));
  else view.innerHTML = groupedList(applyFilters(base), tab.group);
  for (const img of view.querySelectorAll("img.avatar")) {
    img.addEventListener("error", () => img.remove(), { once: true });
    img.setAttribute("data-tip", "@" + img.dataset.login);
  }
  renderDrawer();
}

/* ---------- drawer ---------- */
function renderDrawer() {
  const d = $("#drawer"), scrim = $("#scrim");
  const i = DATA.items.find((x) => x.id === state.open);
  if (!i) {
    d.classList.remove("open"); d.setAttribute("aria-hidden", "true"); scrim.hidden = true; return;
  }
  const repo = DATA.config.issues_repo, tracker = DATA.config.tracker_repo;
  const sourceHtml = i.source ? esc(i.source).replace(/(stdjac|abstractions|docs|examples)\/[\w./-]+(:\d+)?/g,
    (m) => `<a class="ref" href="https://github.com/${esc(repo)}/blob/main/${m.replace(/:(\d+)$/, "#L$1")}" target="_blank" rel="noopener">${m}</a>`) : "—";
  d.innerHTML = `
    <div class="d-head">
      <div class="d-top"><span class="id">${esc(i.id)}</span><span class="tag">${esc(KIND[i.kind])}</span>
        <button class="btn icon" id="close" type="button" aria-label="Close" data-tip="Close (Esc)"><svg viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15"/></svg></button></div>
      <h2>${esc(i.title)}</h2>
      <div class="d-pills">${pill(i.status)}${prio(i.priority)}${blockerTag(i)}${fixTag(i)}</div>
    </div>
    <div class="d-body">
      ${i.summary ? `<p class="d-summary">${esc(i.summary)}</p>` : ""}
      <dl>
        <dt>Section</dt><dd>${esc(i.area)}${i.topic ? ` <span style="color:var(--faint)">›</span> ${esc(i.topic)}` : ""}</dd>
        <dt>Priority</dt><dd>${esc(PRIORITY[i.priority] ?? i.priority)}</dd>
        <dt>Fix belongs in</dt><dd>${esc(FIX_IN[i.fix_in]?.label ?? i.fix_in)} <span style="color:var(--faint)">· ${esc(FIX_IN[i.fix_in]?.tip ?? "")}</span></dd>
        <dt>Owner</dt><dd>${i.owner ? `${avatar(i.owner)}<a class="ref" href="https://github.com/${encodeURIComponent(i.owner)}" target="_blank" rel="noopener">@${esc(i.owner)}</a>` : `<span style="color:var(--faint)">Nobody yet</span>`}</dd>
        <dt>GitHub</dt><dd>${refs(i) || `<span style="color:var(--faint)">No issue or PR</span>`}</dd>
        <dt>Source</dt><dd>${sourceHtml}</dd>
        <dt>Updated</dt><dd><code>${esc(i.updated || "—")}</code></dd>
      </dl>
      <div class="d-actions">
        ${i.issue ? `<a class="btn primary" href="${esc(gh(repo, "issues", i.issue))}" target="_blank" rel="noopener">Open issue <svg viewBox="0 0 16 16"><path d="M6 3h7v7M13 3 4 12"/></svg></a>` : ""}
        ${i.pr ? `<a class="btn" href="${esc(gh(repo, "pull", i.pr))}" target="_blank" rel="noopener">Open PR</a>` : ""}
        ${tracker ? `<a class="btn" href="https://github.com/${esc(tracker)}/blob/main/data/items.csv" target="_blank" rel="noopener">Suggest a change</a>` : ""}
        <button class="btn" id="copy" type="button">Copy link</button>
      </div>
    </div>`;
  scrim.hidden = false;
  d.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => { d.classList.add("open"); d.focus({ preventScroll: true }); });
}
function openItem(id) { state.open = id; writeHash(false); renderDrawer(); }
function closeItem() { if (!state.open) return; state.open = null; writeHash(false); renderDrawer(); }

/* ---------- events ---------- */
function bind() {
  $("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) go(b.dataset.tab); });
  $("#view").addEventListener("click", (e) => {
    const g = e.target.closest("[data-go]");
    if (g) { const f = {}; for (const [k, v] of Object.entries(g.dataset)) if (k.startsWith("f")) f[k.slice(1).toLowerCase()] = v; return go(g.dataset.go, f); }
    const it = e.target.closest("[data-id]");
    if (it && !e.target.closest("a")) openItem(it.dataset.id);
  });
  $("#view").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const t = e.target.closest("[data-id], [data-go]");
    if (t && t === e.target) { e.preventDefault(); t.click(); }
  });
  $("#view").addEventListener("pointermove", (e) => {
    const c = e.target.closest(".cap");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
  $("#filters").addEventListener("change", (e) => {
    const s = e.target.closest("[data-filter]");
    if (s) { state.f[s.dataset.filter] = s.value; writeHash(); render(); }
  });
  $("#filters").addEventListener("click", (e) => {
    if (e.target.closest("#blk")) { state.blockersOnly = !state.blockersOnly; writeHash(); render(); }
    if (e.target.closest("#clear")) { state.f = {}; state.q = ""; state.blockersOnly = false; $("#q").value = ""; writeHash(); render(); }
  });
  let t;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = e.target.value.trim(); writeHash(); render(); }, 90);
  });
  $("#scrim").addEventListener("click", closeItem);
  $("#drawer").addEventListener("click", (e) => {
    if (e.target.closest("#close")) closeItem();
    const c = e.target.closest("#copy");
    if (c) navigator.clipboard?.writeText(location.href).then(() => { c.textContent = "Copied"; setTimeout(() => (c.textContent = "Copy link"), 1400); });
  });
  $("#theme").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  });
  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if (e.key === "Escape") { if (state.open) closeItem(); else if (typing) document.activeElement.blur(); }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "/") { e.preventDefault(); $("#q").focus(); }
    const n = Number(e.key);
    if (n >= 1 && n <= TABS.length && !state.open) go(TABS[n - 1].id);
  });
  addEventListener("hashchange", () => { readHash(); $("#q").value = state.q; render(); });
}

function footer() {
  const tracker = DATA.config.tracker_repo;
  const when = new Date(DATA.built);
  $("#foot").innerHTML = `
    <span>${DATA.items.length} items · updated ${esc(when.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }))}</span>
    <span class="grow"></span>
    <a href="items.csv" download>Download CSV</a>
    <a href="template.csv" download>Blank sheet</a>
    ${tracker ? `<a href="https://github.com/${esc(tracker)}" target="_blank" rel="noopener">Source on GitHub</a>` : ""}
    <span>Keys: <kbd>/</kbd> search · <kbd>1</kbd>–<kbd>6</kbd> views · <kbd>Esc</kbd> close</span>`;
  const c = $("#contribute");
  if (tracker) c.href = `https://github.com/${tracker}/blob/main/CONTRIBUTING.md`; else c.remove();
}

async function main() {
  try {
    const res = await fetch("items.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`items.json answered ${res.status}`);
    DATA = await res.json();
  } catch (err) {
    $("#view").innerHTML = `<div class="empty"><b>Could not load the data</b>${esc(err.message)}</div>`;
    return;
  }
  readHash();
  $("#q").value = state.q;
  bind();
  footer();
  render();
}
main();
