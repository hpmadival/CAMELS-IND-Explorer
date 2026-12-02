// Left panel: colour-by picker, legend, filters (drag on histograms), layers, base map.
import { D, label, unit, isText, fmt, tidy, rampColor, PALETTE, OTHER, esc, quantile } from "./data.js";
import { S, emit, on, computePass, addFilter } from "./state.js";
import { currentScale } from "./map.js";

const $ = (id) => document.getElementById(id);
const W = 264, H = 46, BINS = 30;

// ---------------------------------------------------------------- attribute picker (modal)
let pickCb = null;
export function openPicker(current, cb, onlyNumbers = false) {
  pickCb = cb;
  const m = $("picker"), input = $("picker-search");
  m.hidden = false;
  input.value = "";
  renderPicker("", current, onlyNumbers);
  input.oninput = () => renderPicker(input.value, current, onlyNumbers);
  setTimeout(() => input.focus(), 30);
}
function renderPicker(q, current, onlyNumbers) {
  q = q.trim().toLowerCase();
  const list = $("picker-list");
  let html = "";
  for (const g of D.meta.groups.concat(["Location and names"]).filter((v, i, a) => a.indexOf(v) === i)) {
    const items = D.meta.catalog.filter((c) => c.group === g && (!onlyNumbers || c.type === "number") && c.key !== "cwc_site_name" && c.key !== "ghi_stn_id"
      && (!q || (c.label + " " + c.desc + " " + c.key).toLowerCase().includes(q)));
    if (!items.length) continue;
    html += `<div class="g">${esc(g)}</div>` + items.map((c) => `<button data-key="${c.key}" class="${c.key === current ? "cur" : ""}">${esc(c.label)}${c.unit ? ` <span style="display:inline">(${esc(c.unit)})</span>` : ""}<span>${esc(c.desc)}</span></button>`).join("");
  }
  list.innerHTML = html || '<div class="empty">Nothing matches.</div>';
  list.querySelectorAll("button").forEach((b) => (b.onclick = () => { $("picker").hidden = true; pickCb && pickCb(b.dataset.key); }));
}

// ---------------------------------------------------------------- legend
export function renderLegend() {
  const sc = currentScale(), k = S.colorBy;
  $("color-label").textContent = label(k);
  $("color-group").textContent = D.cat[k] ? D.cat[k].group : "";
  if (!sc) return;
  if (sc.type === "cat") {
    $("legend").innerHTML = `<div class="cats">${sc.cats.map((c, i) => `<span><i style="background:${sc.colors[i]}"></i>${esc(c)}</span>`).join("")}${sc.hasOther ? `<span><i style="background:${OTHER}"></i>Other</span>` : ""}</div>`;
    return;
  }
  const stops = Array.from({ length: 9 }, (_, i) => rampColor(i / 8)).join(",");
  const u = unit(k);
  $("legend").innerHTML = `<div class="ramp" style="background:linear-gradient(90deg,${stops})"></div>
    <div class="ends"><span>${fmt(sc.lo, k)}</span><span>${esc(u)}</span><span>${fmt(sc.hi, k)}</span></div>
    ${sc.canLog ? `<label><input type="checkbox" id="log-toggle" ${S.log ? "checked" : ""}> Log scale (for skewed values)</label>` : ""}`;
  const lt = $("log-toggle");
  if (lt) lt.onchange = () => { S.log = lt.checked; emit("color"); };
}

// ---------------------------------------------------------------- filters
function domainOf(key) {
  const v = D.cols[key].filter((x) => x !== null && isFinite(x)).sort((a, b) => a - b);
  let lo = quantile(v, 0.01), hi = quantile(v, 0.99);
  if (!(hi > lo)) { lo = v[0]; hi = v[v.length - 1]; }
  return [lo, hi];
}

function histSVG(f, k) {
  const key = f.key, col = D.cols[key];
  const [lo, hi] = f._dom || (f._dom = domainOf(key));
  const other = computePass(k);           // effect of all the other filters
  const all = new Array(BINS).fill(0), sh = new Array(BINS).fill(0), inSel = new Array(BINS).fill(0);
  const bin = (v) => Math.max(0, Math.min(BINS - 1, Math.floor(((v - lo) / (hi - lo)) * BINS)));
  col.forEach((v, i) => {
    if (v === null || !isFinite(v)) return;
    const b = bin(v); all[b]++;
    if (other[i]) { sh[b]++; if (v >= f.lo && v <= f.hi) inSel[b]++; }
  });
  const max = Math.max(1, ...all), bw = W / BINS;
  const x = (v) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * W;
  let s = "";
  if (!f.full) s += `<rect x="${x(f.lo)}" y="0" width="${Math.max(2, x(f.hi) - x(f.lo))}" height="${H}" fill="#eaf2fc"/>`;
  for (let b = 0; b < BINS; b++) {
    const hA = (all[b] / max) * (H - 2), hS = (sh[b] / max) * (H - 2), hI = (inSel[b] / max) * (H - 2);
    if (hA) s += `<rect x="${b * bw + 0.5}" y="${H - hA}" width="${bw - 1.5}" height="${hA}" fill="#e3e7ed"/>`;
    if (hS) s += `<rect x="${b * bw + 0.5}" y="${H - hS}" width="${bw - 1.5}" height="${hS}" fill="#b9c7d8"/>`;
    if (hI) s += `<rect x="${b * bw + 0.5}" y="${H - hI}" width="${bw - 1.5}" height="${hI}" fill="#2a78d6"/>`;
  }
  return `<svg width="${W}" height="${H}" role="img" aria-label="Histogram of ${esc(label(key))}. Drag to choose a range.">${s}</svg>`;
}

function catChips(f, k) {
  const counts = {}, other = computePass(k);
  D.cols[f.key].forEach((v, i) => { if (v && other[i]) counts[tidy(v)] = (counts[tidy(v)] || 0) + 1; });
  const cats = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 14);
  return `<div class="chips">${cats.map((c) => `<button class="chip ${f.cats.has(c) ? "on" : ""}" data-cat="${esc(c)}">${esc(c)} <span style="opacity:.7">${counts[c]}</span></button>`).join("")}</div>`;
}

export function renderFilters() {
  const box = $("filters");
  box.innerHTML = S.filters.map((f, k) => {
    const rng = f.cats ? (f.cats.size ? `${f.cats.size} chosen` : "all") : (f.full ? "all" : `${fmt(f.lo, f.key)} – ${fmt(f.hi, f.key)}`);
    return `<div class="filter" data-k="${k}"><div class="head"><span class="name" title="${esc(D.cat[f.key]?.desc || "")}">${esc(label(f.key))}${unit(f.key) && !f.cats ? ` <span class="muted">(${esc(unit(f.key))})</span>` : ""}</span>
      <span class="rng">${esc(rng)}</span><button class="x" title="Remove this filter" aria-label="Remove filter">×</button></div>${f.cats ? catChips(f, k) : histSVG(f, k)}</div>`;
  }).join("");
  box.querySelectorAll(".filter").forEach((el) => {
    const k = +el.dataset.k, f = S.filters[k];
    el.querySelector(".x").onclick = () => { S.filters.splice(k, 1); emit("filters"); };
    if (f.cats) {
      el.querySelectorAll(".chip").forEach((c) => (c.onclick = () => { const v = c.dataset.cat; f.cats.has(v) ? f.cats.delete(v) : f.cats.add(v); emit("filters"); }));
    } else brush(el.querySelector("svg"), f, el);
  });
  renderCount();
}

function brush(svg, f, el) {
  const [lo, hi] = f._dom;
  const toVal = (px) => lo + (Math.max(0, Math.min(W, px)) / W) * (hi - lo);
  let x0 = null, raf = 0;
  svg.onpointerdown = (e) => { svg.setPointerCapture(e.pointerId); x0 = e.offsetX; };
  svg.onpointermove = (e) => {
    if (x0 === null || Math.abs(e.offsetX - x0) < 3) return;
    const a = Math.min(x0, e.offsetX), b = Math.max(x0, e.offsetX);
    f.lo = a <= 1 ? -Infinity : toVal(a); f.hi = b >= W - 1 ? Infinity : toVal(b); f.full = false;
    el.querySelector(".rng").textContent = `${f.lo === -Infinity ? "min" : fmt(f.lo, f.key)} – ${f.hi === Infinity ? "max" : fmt(f.hi, f.key)}`;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; emit("filtersLive"); });
  };
  svg.onpointerup = (e) => {
    if (x0 !== null && Math.abs(e.offsetX - x0) < 3) { f.lo = -Infinity; f.hi = Infinity; f.full = true; }
    x0 = null;
    emit("filters");
  };
}

function renderCount() {
  const active = S.basins.size + S.filters.filter((f) => (f.cats ? f.cats.size : !f.full)).length;
  const fs = document.getElementById("filter-state");
  if (fs) fs.textContent = active ? `${active} on` : "off";
  if (active && !renderCount.opened) { document.getElementById("filter-box").open = true; renderCount.opened = true; }
  const n = S.pass ? S.pass.reduce((a, b) => a + b, 0) : D.ids.length;
  const good = D.ids.filter((id, i) => (!S.pass || S.pass[i]) && (D.cols.flow_availability[i] || 0) > 30).length;
  $("count").innerHTML = `Showing <b>${n}</b> of ${D.ids.length} catchments <span class="muted">· ${good} with good observed flow</span>`;
}

function renderBasinChips() {
  const short = (n) => n.replace("West flowing rivers, ", "WFR ").replace("East flowing rivers, ", "EFR ").replace(" and ", " & ");
  $("basin-chips").innerHTML = `<button class="chip ${S.basins.size ? "" : "on"}" data-b="">All basins</button>` +
    D.meta.basins.map((b) => `<button class="chip ${S.basins.has(b.code) ? "on" : ""}" data-b="${b.code}" title="${esc(b.name)} · ${b.n} gauges">${esc(short(b.name))}</button>`).join("");
  $("basin-sum").textContent = S.basins.size ? `Basins: ${[...S.basins].map((c) => short(D.basins[c].name)).join(", ")}` : "Basins: all";
  $("basin-chips").querySelectorAll(".chip").forEach((c) => (c.onclick = () => {
    const b = c.dataset.b;
    if (!b) S.basins.clear(); else S.basins.has(b) ? S.basins.delete(b) : S.basins.add(b);
    emit("filters");
  }));
}

export function initSidebar() {
  $("color-btn").onclick = () => openPicker(S.colorBy, (k) => { S.colorBy = k; S.log = false; emit("color"); });
  $("add-filter").onclick = () => openPicker(null, (k) => { addFilter(k); emit("filters"); });
  $("reset-filters").onclick = () => { S.filters.forEach((f) => { if (f.cats) f.cats.clear(); else { f.lo = -Infinity; f.hi = Infinity; f.full = true; } }); S.basins.clear(); emit("filters"); };
  document.querySelectorAll("#display-seg button").forEach((b) => (b.onclick = () => { S.display = b.dataset.display; emit("display"); }));
  document.querySelectorAll("[data-layer]").forEach((c) => (c.onchange = () => { S.layers[c.dataset.layer] = c.checked; emit("layers"); }));
  document.querySelectorAll("#basemap-seg button").forEach((b) => (b.onclick = () => { S.basemap = b.dataset.basemap; emit("basemap"); }));
  document.querySelectorAll(".modal").forEach((m) => {
    m.addEventListener("click", (e) => { if (e.target === m || e.target.hasAttribute("data-close")) m.hidden = true; });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.querySelectorAll(".modal").forEach((m) => (m.hidden = true)); });
  on("filters", () => { renderBasinChips(); renderFilters(); });
  on("filtersLive", renderCount);
  on("display", syncSeg);
  on("basemap", syncSeg);
  renderBasinChips(); renderFilters(); syncSeg();
}

export function syncSeg() {
  document.querySelectorAll("#display-seg button").forEach((b) => b.classList.toggle("on", b.dataset.display === S.display));
  document.querySelectorAll("#basemap-seg button").forEach((b) => b.classList.toggle("on", b.dataset.basemap === S.basemap));
  document.querySelectorAll("[data-layer]").forEach((c) => (c.checked = !!S.layers[c.dataset.layer]));
}
