const STATUS = {
  supported: { label: "Supported", tip: "Works today and is documented or tested" },
  partial: { label: "Partial", tip: "Works with limits; the summary says which" },
  "in-progress": { label: "In progress", tip: "A pull request or owner is on it" },
  missing: { label: "Missing", tip: "Not there yet" },
  unknown: { label: "Needs check", tip: "Not documented; someone needs to verify it" },
  open: { label: "Open", tip: "The bug is still there" },
  fixed: { label: "Fixed", tip: "Fixed on main" },
};
const STATUS_ORDER = ["missing", "open", "partial", "in-progress", "unknown"];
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
const KIND = { unsupported: "Not supported: the big ones", feature: "Not supported: missing pieces", bug: "Bugs" };

const TABS = [
  {
    id: "overview", label: "Overview",
    title: "neojac status",
    blurb: "",
  },
  {
    id: "unsupported", label: "Not supported", filter: (i) => i.kind === "unsupported" || i.kind === "feature", mixed: true,
    title: "Not supported",
    blurb: "What neojac cannot do yet: the big things people ask about first, then every smaller missing piece, section by section.",
  },
  {
    id: "apps", label: "Apps", appsView: true,
    title: "The 16 apps",
    blurb: "The battle-test programme (jaseci-labs/jac#10959): 16 apps, each modelled on a real product and built to break one scale surface. Each run lands as a pull request in jacify-lab, with its findings.",
  },
  {
    id: "bugs", label: "Bugs", filter: (i) => i.kind === "bug", group: "area",
    title: "Bugs",
    blurb: "What works wrongly or slowly, section by section. From GitHub issues and from building real apps on neojac.",
  },
  {
    id: "downloads", label: "Downloads", downloadsView: true,
    title: "Downloads",
    blurb: "",
  },
];

const FILTERS = [
  { key: "area", label: "All sections" },
  { key: "priority", label: "Any priority", values: Object.keys(PRIORITY), names: (v) => PRIORITY[v] },
  { key: "status", label: "Any status", names: (v) => STATUS[v]?.label ?? v },
  { key: "fix_in", label: "Fix anywhere", values: Object.keys(FIX_IN), names: (v) => FIX_IN[v].label },
  { key: "found_by", label: "Found by anyone", multi: true },
];
const foundBy = (i) => (i.found_by || "").split(";").map((x) => x.trim()).filter(Boolean);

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
const refLabel = (kind, ref) => {
  if (!/^https?:/.test(ref)) return `#${ref}`;
  const m = ref.match(/github\.com\/([^/]+\/([^/]+))\/(?:issues|pull)\/(\d+)/);
  if (!m) return kind === "pull" ? "PR" : "issue";
  return m[1] === DATA.config.issues_repo ? `#${m[3]}` : `${m[2]}#${m[3]}`;
};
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

function stackBar(items) {
  const n = items.length || 1;
  const counts = {};
  for (const i of items) counts[i.status] = (counts[i.status] ?? 0) + 1;
  return `<div class="bar">${["partial", "in-progress", "unknown", "missing"]
    .filter((s) => counts[s])
    .map((s) => `<span class="b-${s}" style="width:${(counts[s] / n) * 100}%" data-tip="${counts[s]} ${esc(STATUS[s].label.toLowerCase())}"></span>`)
    .join("")}</div>`;
}

/* ---------- downloads ---------- */
const INSTALLERS = [
  { os: "win", arch: "x64", name: "Windows", detail: "x64, setup program", ext: /\.exe$/i },
  { os: "win", arch: "arm64", name: "Windows", detail: "arm64, setup program", ext: /\.exe$/i },
  { os: "mac", arch: "arm64", name: "macOS", detail: "Apple Silicon, disk image", ext: /\.dmg$/i },
  { os: "mac", arch: "x64", name: "macOS", detail: "Intel, disk image", ext: /\.dmg$/i },
  { os: "linux", arch: "x64", name: "Linux", detail: "x86_64, .deb", ext: /\.deb$/i },
  { os: "linux", arch: "arm64", name: "Linux", detail: "arm64, .deb", ext: /\.deb$/i },
];
const ARCH = { arm64: /arm64|aarch64/i, x64: /x64|x86_64|amd64/i };
const ARCH_LABEL = { arm64: "arm64", x64: "x64" };
let release = { status: "idle" };
let visitor = { os: null, arch: "x64" };
let menuOpen = false;

function detectVisitor() {
  const ua = navigator.userAgent;
  const os = /Windows/.test(ua) ? "win" : /Macintosh|Mac OS X/.test(ua) ? "mac" : /Linux|X11/.test(ua) && !/Android/.test(ua) ? "linux" : null;
  visitor = { os, arch: os === "mac" ? "arm64" : "x64" };
  navigator.userAgentData?.getHighEntropyValues?.(["architecture"]).then((h) => {
    if (h.architecture === "arm") visitor.arch = "arm64";
    else if (h.architecture === "x86") visitor.arch = "x64";
    if (state.tab === "downloads") render();
  }).catch(() => {});
}

function loadRelease() {
  const repo = DATA.config.downloads?.repo;
  if (!repo || release.status !== "idle") return;
  release = { status: "loading" };
  fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } })
    .then(async (res) => {
      if (res.status === 404) return { status: "none" };
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
      const r = await res.json();
      const files = INSTALLERS.map((p) => ({ ...p, asset: r.assets.find((a) => p.ext.test(a.name) && ARCH[p.arch].test(a.name)) }))
        .filter((p) => p.asset);
      return { status: "ready", version: r.tag_name.replace(/^v/, ""), url: r.html_url, files };
    })
    .catch((err) => ({ status: "error", message: err.message }))
    .then((next) => { release = next; if (state.tab === "downloads") render(); });
}

const megabytes = (bytes) => `${Math.round(bytes / 1048576)} MB`;
const download = (p) => `<a class="dl-row" href="${esc(p.asset.browser_download_url)}"><b>${esc(p.name)}</b><span>${esc(p.detail)}</span></a>`;

function downloadsHtml() {
  const repo = DATA.config.downloads?.repo;
  const releases = repo ? `https://github.com/${repo}/releases` : "";
  const files = release.status === "ready" ? release.files : [];
  const pick = files.find((p) => p.os === visitor.os && p.arch === visitor.arch) ?? files.find((p) => p.os === visitor.os) ?? files[0];
  let action;
  if (release.status === "ready" && pick) {
    action = `<div class="dl-split sm">
        <a class="dl-main" href="${esc(pick.asset.browser_download_url)}">Download for ${esc(pick.name)}</a>
        <button class="dl-more" id="dl-more" type="button" aria-expanded="${menuOpen}" aria-label="Other systems"><svg viewBox="0 0 16 16"><path d="m4 6 4 4 4-4"/></svg></button>
        <div class="dl-menu" ${menuOpen ? "" : "hidden"}>${files.map(download).join("")}<a class="dl-row all" href="${esc(release.url)}" target="_blank" rel="noopener"><b>All downloads</b></a></div>
      </div>
      <span class="dl-note">${esc(release.version)} · ${esc(megabytes(pick.asset.size))} · ${esc(pick.os === "mac" ? pick.detail.split(",")[0] : ARCH_LABEL[pick.arch])}</span>`;
  } else if (release.status === "loading" || release.status === "idle") {
    action = `<span class="dl-note">Finding the latest release…</span>`;
  } else {
    const why = release.status === "none" ? "No public release yet." : "Could not reach GitHub.";
    action = `<span class="dl-note">${why}</span>${releases ? `<a class="btn" href="${esc(releases)}" target="_blank" rel="noopener">Releases on GitHub ↗</a>` : ""}`;
  }
  const ext = DATA.config.downloads?.vscode_extension;
  const plugin = DATA.config.downloads?.opencode_plugin;
  const claude = DATA.config.downloads?.claude_plugin;
  const orca = DATA.config.downloads?.orca_plugin;
  const code = (text) => `<span class="dl-code"><code>${esc(text)}</code><button class="dl-copy" type="button" data-copy="${esc(text)}" title="Copy" aria-label="Copy"></button></span>`;
  const ovsx = ext ? `https://open-vsx.org/extension/${ext.split(".").map(encodeURIComponent).join("/")}` : "";
  const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${text}</a>`;
  const btn = (href, text) => `<a class="btn" href="${esc(href)}" target="_blank" rel="noopener">${text} ↗</a>`;
  const card = (t) => `<article class="dl-card${t.wide ? " wide" : ""}">
      <header><span class="dl-logos">${t.logos.map((l) => `<img class="dl-logo${l.tile ? " tile" : ""}" src="${l.src}" alt="" width="38" height="38">`).join("")}</span><div><h3>${t.name}</h3><span class="dl-kind">${t.kind}</span></div></header>
      <div class="dl-act">${t.action}</div>
      <details class="dl-how"><summary title="How to set up" aria-label="How to set up"></summary><ol>${t.steps.map((x) => `<li>${x}</li>`).join("")}</ol></details>
    </article>`;
  const row = (t) => `<div class="dl-prow">
      <span class="dl-logos">${t.logos.map((l) => `<img class="dl-logo${l.tile ? " tile" : ""}" src="${l.src}" alt="" width="38" height="38">`).join("")}</span>
      <div><h3>${t.name}</h3><span class="dl-kind">${t.kind}</span></div>
      ${t.action}
      <details class="dl-how"><summary title="How to set up" aria-label="How to set up"></summary><ol>${t.steps.map((x) => `<li>${x}</li>`).join("")}</ol></details>
    </div>`;
  const tools = [
    ext && { name: "VS Code", kind: "Extension", logos: [{ src: "img/tools/vscode.png", tile: true }],
      action: btn(`https://marketplace.visualstudio.com/items?itemName=${encodeURIComponent(ext)}`, "Open in Marketplace"),
      steps: ["Install the Jac extension.", "Open a neojac project. If neojac is missing, the extension offers to install it.", "Run <b>Jac: Show Architecture</b> or <b>Jac: Show App</b>."] },
    ext && { name: "Cursor and Antigravity", kind: "Extension", logos: [{ src: "img/tools/cursor.png" }, { src: "img/tools/antigravity.png" }],
      action: btn(ovsx, "Open in Open VSX"),
      steps: ["In the editor's extensions, search for <b>Jac</b> and install it.", "If asked, pick neojac with <b>Jac: Select Environment</b>.", "Open a neojac project: the panels open from the command palette, and the agent uses neojac by itself."] },
    repo && { name: "neojac-t3code", kind: "Desktop app", logos: [{ src: "img/logo.svg", tile: true }],
      action,
      steps: [`Install neojac from ${link("https://neojac.dev/", "neojac.dev")}.`, "Download and install the app.", "Open a neojac project: the Architecture and App tabs sit beside the chat."] },
    claude && { name: "Claude Code", kind: "Plugin", wide: true, logos: [{ src: "img/tools/claude.svg", tile: true }],
      action: code(`/plugin marketplace add ${claude}\n/plugin install neojac@neojac`),
      steps: ["Run the two commands inside Claude Code.", "Restart Claude Code in a neojac project.", `Want the panels too? Run Claude Code in VS Code, Cursor or Antigravity with the Jac extension. ${link(`https://github.com/${claude}#readme`, "Setup notes ↗")}`] },
    plugin && { name: "OpenCode", kind: "Plugin", wide: true, logos: [{ src: "img/tools/opencode.png" }],
      action: code(`opencode plugin add github:${plugin}`),
      steps: ["Run the command in a terminal.", `Open a neojac project in the ${link("https://opencode.ai/download", "OpenCode desktop app")}.`, `Open the side panel for the Architecture and App tabs. ${link(`https://github.com/${plugin}#readme`, "Setup notes ↗")}`] },
    orca && { name: "Orca", kind: "Plugin", wide: true, logos: [{ src: "img/tools/orca.png" }],
      action: code(`orca plugin install ${orca}`),
      steps: ["Run the command in a terminal.", "Orca asks you to approve the plugin: run the command it prints.", `Open a neojac project in Orca and pick Architecture or App in the right sidebar. ${link(`https://github.com/${orca}#readme`, "Setup notes ↗")}`] },
  ].filter(Boolean);
  return `
  <section class="dl-hero">
    <h1>neojac<span>One download.</span></h1>
    <p class="dl-lead">A studio on your own machine: an agent that builds with you, your project's architecture drawn as it changes, and every toolchain and package ecosystem already inside.</p>
    <a class="dl-split dl-main" href="https://neojac.dev/" target="_blank" rel="noopener">Get neojac ↗</a>
    <p class="dl-meta">For Windows, macOS and Linux, from neojac.dev. Free, with no account.</p>
  </section>
  <section class="dl-others">
    <h2>Or bring neojac to the coding tool you already use</h2>
    <div class="dl-grid">${tools.filter((t) => !t.wide).map(card).join("")}</div>
    <div class="dl-plugins">${tools.filter((t) => t.wide).map(row).join("")}</div>
  </section>`;
}

/* ---------- filtering ---------- */
function matches(i, q) {
  if (!q) return true;
  const hay = [i.id, i.title, i.area, i.topic, i.summary, i.source, i.found_by, i.owner, i.issue && `#${i.issue}`, i.pr && `#${i.pr}`, STATUS[i.status]?.label]
    .join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
function applyFilters(items) {
  return items.filter((i) => matches(i, state.q)
    && Object.entries(state.f).every(([k, v]) => !v || (k === "found_by" ? foundBy(i).includes(v) : i[k] === v))
    && (!state.blockersOnly || i.blocker === "yes"));
}
const tabItems = (tab) => DATA.items.filter(tab.filter ?? (() => true));

/* ---------- routing ---------- */
function readHash() {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const p = new URLSearchParams(query ?? "");
  const OLD = { production: ["unsupported", {}], blockers: ["overview", { blockers: "1" }], private: ["overview", { fix_in: "private" }] };
  let tabId = path;
  if (OLD[path]) { tabId = OLD[path][0]; for (const [k, v] of Object.entries(OLD[path][1])) if (!p.has(k)) p.set(k, v); }
  state.tab = TABS.some((t) => t.id === tabId) ? tabId : "overview";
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
    const n = t.id === "overview" || t.downloadsView ? "" : t.appsView ? `${programme().filter((a) => a.status !== "not-started").length}/${programme().length}` : tabItems(t).length;
    const hot = t.hot && n ? " hot" : "";
    return `<button class="tab" role="tab" data-tab="${t.id}" aria-selected="${t.id === state.tab}">
      <span>${esc(t.label)}</span>${n !== "" ? `<span class="count${hot}">${n}</span>` : ""}</button>`;
  }).join("");
}

function renderIntro(tab) {
  const searching = tab.id === "overview" && (state.q || state.blockersOnly || Object.values(state.f).some(Boolean));
  $("#intro").innerHTML = searching
    ? (state.q
      ? `<h1>Search</h1><p>Everything that matches “${esc(state.q)}”, across all views.</p>`
      : state.blockersOnly
        ? `<h1>Blockers</h1><p>What stops a real app from going to production on neojac today, missing or broken.</p>`
        : state.f.found_by
          ? `<h1>Found by ${esc(state.f.found_by)}</h1><p>Every open item this run found, missing or broken.</p>`
        : state.f.area
          ? `<h1>${esc(state.f.area)}</h1><p>Everything still open in this section: what is missing, its bugs and its blockers.</p>`
          : `<h1>Everything open</h1><p>Every open item that matches the filters, missing or broken.</p>`)
    : tab.downloadsView ? ""
    : tab.id === "overview"
      ? `<div class="hero"><div class="hero-text"><h1>${esc(tab.title)}</h1></div><div class="hero-art" aria-hidden="true"></div></div>`
      : `<h1>${esc(tab.title)}</h1><p>${esc(tab.blurb)}</p>`;
}

function renderFilters(tab, base) {
  const el = $("#filters");
  if (tab.appsView || tab.downloadsView) { el.hidden = true; return; }
  if (tab.id === "overview" && !state.q && !state.blockersOnly && !Object.values(state.f).some(Boolean)) { el.hidden = true; return; }
  el.hidden = false;
  const opts = (f) => {
    const values = f.values ?? (f.key === "area" ? DATA.areas
      : f.multi ? [...new Set(DATA.items.flatMap(foundBy))].sort() : STATUS_ORDER);
    const present = new Set(f.multi ? base.flatMap(foundBy) : base.map((i) => i[f.key]));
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
      ? stackBar(g) : "";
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

const APP_STATUS = {
  "not-started": { label: "Not started", cls: "s-unknown" },
  building: { label: "Building", cls: "s-in-progress" },
  "pr-open": { label: "PR open", cls: "s-partial" },
  merged: { label: "Merged", cls: "s-supported" },
  done: { label: "Done", cls: "s-supported" },
  paused: { label: "Paused", cls: "s-unknown" },
};
const programme = () => (DATA.apps || []).filter((a) => /^\d+$/.test(a.id));
const otherRuns = () => (DATA.apps || []).filter((a) => !/^\d+$/.test(a.id));
const LAB = "jaseci-labs/jacify-lab";

function appCard(a, small) {
  const st = APP_STATUS[a.status] ?? { label: a.status, cls: "s-unknown" };
  const open = a.found_by ? DATA.items.filter((i) => foundBy(i).includes(a.found_by)) : [];
  const blockers = open.filter((i) => i.blocker === "yes").length;
  const pr = a.pr ? (/^https?:/.test(a.pr) ? a.pr : `https://github.com/${LAB}/pull/${a.pr}`) : "";
  return `<article class="card app${a.status === "not-started" ? " idle" : ""}">
    <header>
      ${small ? "" : `<span class="app-no">${esc(a.id)}</span>`}
      <div class="app-name"><h3>${esc(a.name)}</h3><span>like ${esc(a.like)}</span></div>
      <span class="pill ${st.cls}"><span class="dot"></span>${esc(st.label)}</span>
    </header>
    ${small ? `<p class="app-line">${esc(a.stress)}</p>` : `
    <dl class="app-facts">
      <dt>Breaks</dt><dd>${esc(a.stress)}</dd>
      <dt>Target</dt><dd>${esc(a.target)}</dd>
      <dt>Surfaces</dt><dd class="faint">${esc(a.surfaces)}</dd>
    </dl>`}
    ${a.notes ? `<p class="app-note">${esc(a.notes)}</p>` : ""}
    <footer>
      ${small ? "" : `<span class="tag" data-tip="Tier ${esc(a.tier)} of 4, heaviest is 4; team of ${esc(a.team)}">Tier ${esc(a.tier)} · ${esc(a.team)} people</span>`}
      ${a.version ? `<span class="tag" data-tip="neojac version the run used">neojac ${esc(a.version)}</span>` : ""}
      ${avatar(a.owner)}
      <span class="grow"></span>
      ${a.found_by ? `<a class="app-link${blockers ? " hot" : ""}" href="#/overview?found_by=${encodeURIComponent(a.found_by)}">${open.length} open finding${open.length === 1 ? "" : "s"}${blockers ? ` · ${blockers} blocker${blockers === 1 ? "" : "s"}` : ""} →</a>` : ""}
      ${pr ? `<a class="app-link" href="${esc(pr)}" target="_blank" rel="noopener">PR #${esc(a.pr.replace(/.*\//, ""))} ↗</a>` : `<span class="faint small">No PR yet</span>`}
    </footer>
  </article>`;
}

function appsHtml() {
  const apps = programme(), other = otherRuns();
  const count = (st) => apps.filter((a) => a.status === st).length;
  const steps = ["not-started", "building", "pr-open", "merged", "done"].filter((st) => count(st) || st !== "paused");
  return `
  <div class="app-steps">${steps.map((st) => `<div class="app-step"><span class="pill ${APP_STATUS[st].cls}"><span class="dot"></span>${APP_STATUS[st].label}</span><b>${count(st)}</b></div>`).join("")}</div>
  <div class="app-grid">${apps.map((a) => appCard(a, false)).join("")}</div>
  ${other.length ? `<section class="group" style="margin-top:28px"><div class="group-head"><h3>Other runs</h3><span class="n">${other.length}</span><span class="hint" style="margin-left:6px">Ports of existing open-source apps, outside the 16</span></div>
  <div class="app-grid small">${other.map((a) => appCard(a, true)).join("")}</div></section>` : ""}`;
}

function mixedHtml(items) {
  const big = items.filter((i) => i.kind === "unsupported");
  const rest = items.filter((i) => i.kind !== "unsupported");
  if (!items.length) return emptyHtml();
  return (big.length ? `<section class="group"><div class="group-head"><h3>The big ones</h3><span class="n">${big.length}</span></div>${cardsHtml(big)}</section>` : "")
    + (rest.length ? `<div class="group-head" style="margin-top:8px"><h3>Every missing piece, by section</h3><span class="n">${rest.length}</span></div>${groupedList(rest, "area")}` : "");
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

const emptyHtml = () => `<div class="empty"><img class="empty-art" src="img/flame.webp" alt="" width="120" height="120" loading="lazy"><b>Nothing matches</b>Try another filter, or clear them.</div>`;

function overviewHtml() {
  const unsupported = DATA.items.filter((i) => i.kind === "unsupported").sort(byPriority);
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const sections = DATA.areas.map((a) => {
    const all = DATA.items.filter((i) => i.area === a).sort(byPriority);
    return {
      a, all,
      blockers: all.filter((i) => i.blocker === "yes").length,
      bugs: all.filter((i) => i.kind === "bug").length,
      build: all.filter((i) => i.kind !== "bug").length,
      moving: all.filter((i) => i.status === "in-progress").length,
    };
  }).filter((x) => x.all.length)
    .sort((x, y) => y.blockers - x.blockers || y.all.length - x.all.length);

  const card = (x) => `
    <article class="card sec${x.blockers ? " hot" : ""}" data-go="overview" data-f-area="${esc(x.a)}" tabindex="0" role="button">
      <header>
        <h3>${esc(x.a)}</h3>
        <span class="big">${x.all.length}<small>open</small></span>
      </header>
      <div class="stats">
        ${x.blockers ? `<span class="stat bad">${plural(x.blockers, "blocker")}</span>` : ""}
        ${x.bugs ? `<span class="stat">${plural(x.bugs, "bug")}</span>` : ""}
        ${x.build ? `<span class="stat">${x.build} to build</span>` : ""}
        ${x.moving ? `<span class="stat info">${x.moving} in progress</span>` : ""}
      </div>
      <ul>${x.all.slice(0, 3).map((i) => `<li data-id="${esc(i.id)}">${prio(i.priority)}<span>${esc(i.title)}</span></li>`).join("")}</ul>
      ${x.all.length > 3 ? `<span class="more-line">+ ${x.all.length - 3} more →</span>` : `<span class="more-line">Open section →</span>`}
    </article>`;

  return `
  <section class="sections">
    <div class="sec-head"><h2>By section</h2>${(() => { const n = DATA.items.filter((i) => i.blocker === "yes").length; return n ? `<a class="blk-link" href="#/overview?blockers=1">${n} blocker${n === 1 ? "" : "s"} →</a>` : ""; })()}</div>
    <div class="sec-grid">${sections.map(card).join("")}</div>
  </section>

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
  $("#tabs [aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  renderIntro(tab);
  const base = tab.id === "overview" ? DATA.items : tabItems(tab);
  renderFilters(tab, base);
  const view = $("#view");
  const filtered = state.q || state.blockersOnly || Object.values(state.f).some(Boolean);
  if (tab.downloadsView) { loadRelease(); view.innerHTML = downloadsHtml(); }
  else if (tab.appsView) view.innerHTML = appsHtml();
  else if (tab.id === "overview") view.innerHTML = filtered ? searchHtml() : overviewHtml();
  else if (tab.mixed) view.innerHTML = mixedHtml(applyFilters(base));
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
        <dt>Found by</dt><dd>${foundBy(i).map((w) => {
          const url = DATA.config.found_by?.[w];
          return url ? `<a class="ref" href="${esc(url)}" target="_blank" rel="noopener">${esc(w)}</a>` : `<span class="tag">${esc(w)}</span>`;
        }).join("") || "—"}</dd>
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
  // A setup popover closes on a click outside it, and opening one closes the others.
  document.addEventListener("click", (e) => {
    for (const d of document.querySelectorAll(".dl-how[open]")) if (!d.contains(e.target)) d.open = false;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") for (const d of document.querySelectorAll(".dl-how[open]")) d.open = false;
  });
  $("#view").addEventListener("click", (e) => {
    if (e.target.closest("#dl-more")) { menuOpen = !menuOpen; return render(); }
    const copy = e.target.closest(".dl-copy");
    if (copy) {
      navigator.clipboard?.writeText(copy.dataset.copy).then(() => { copy.classList.add("done"); setTimeout(() => copy.classList.remove("done"), 1400); });
      return;
    }
    const li = e.target.closest(".sec li[data-id]");
    if (li) return openItem(li.dataset.id);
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
    if (e.key === "Escape" && menuOpen) { menuOpen = false; render(); return; }
    if (e.key === "Escape") { if (state.open) closeItem(); else if (typing) document.activeElement.blur(); }
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "/") { e.preventDefault(); $("#q").focus(); }
    const n = Number(e.key);
    if (n >= 1 && n <= TABS.length && !state.open) go(TABS[n - 1].id);
  });
  addEventListener("click", (e) => {
    if (menuOpen && !e.target.closest(".dl-split")) { menuOpen = false; render(); }
  });
  addEventListener("hashchange", () => { readHash(); $("#q").value = state.q; render(); });
}

function footer() {
  const tracker = DATA.config.tracker_repo;
  const when = new Date(DATA.built);
  $("#foot").innerHTML = `
    <span>${DATA.items.length} open items · updated ${esc(when.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }))}</span>
    <span class="grow"></span>
    <a href="items.csv" download>Download CSV</a>
    <a href="template.csv" download>Blank sheet</a>
    ${tracker ? `<a href="https://github.com/${esc(tracker)}" target="_blank" rel="noopener">Source on GitHub</a>` : ""}
    <span>Keys: <kbd>/</kbd> search · <kbd>1</kbd>–<kbd>${TABS.length}</kbd> views · <kbd>Esc</kbd> close</span>`;
  const c = $("#contribute");
  if (tracker) c.href = `https://github.com/${tracker}/blob/main/CONTRIBUTING.md`; else c.remove();
}

async function main() {
  try {
    const res = await fetch("items.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`items.json answered ${res.status}`);
    DATA = await res.json();
    DATA.items = DATA.items.filter((i) => !done(i));
  } catch (err) {
    $("#view").innerHTML = `<div class="empty"><b>Could not load the data</b>${esc(err.message)}</div>`;
    return;
  }
  readHash();
  detectVisitor();
  $("#q").value = state.q;
  const narrow = matchMedia("(max-width: 680px)");
  const placeholder = () => { $("#q").placeholder = narrow.matches ? "Search" : "Search features, bugs, issues…"; };
  placeholder(); narrow.addEventListener("change", placeholder);
  bind();
  footer();
  render();
}
main();
