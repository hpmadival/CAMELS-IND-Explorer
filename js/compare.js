// Compare up to 8 catchments: cards side by side, then the same charts for all, then attributes in a table.
import { D, val, title, siteName, basinName, fmt, area, loadTS, label, unit, esc, PALETTE, MONTHS, download, csvCell } from "./data.js";
import { S, emit, toggleCompare } from "./state.js";
import { multiLines, fdc, monthlyMean, aggregate } from "./charts.js";
import { openPicker } from "./sidebar.js";
import { searchItems } from "./search.js";

const page = () => document.getElementById("compare");
const colors = new Map();   // colour stays with the catchment, even when others are removed
function colorOf(id) {
  if (!colors.has(id)) { const used = new Set([...colors.entries()].filter(([k]) => S.cmp.includes(k)).map(([, c]) => c)); colors.set(id, PALETTE.find((c) => !used.has(c)) || PALETTE[0]); }
  return colors.get(id);
}
let source = "obs";
let rows = ["cwc_area", "p_mean", "pet_mean", "aridity_p_pet", "q_mean", "runoff_ratio", "bfi", "slope_fdc", "elev_mean", "slope_mean", "trees_frac", "crops_frac", "num_dams", "flow_availability"];

export async function showCompare() {
  const p = page(); p.hidden = false;
  [...colors.keys()].forEach((k) => { if (!S.cmp.includes(k)) colors.delete(k); });
  const ids = S.cmp.slice();
  p.innerHTML = `<div class="page-inner">
    <div class="row-between"><div><h1>Compare catchments</h1><div class="muted">Up to 8 catchments. Flows are divided by catchment area (mm/day) so big and small catchments compare fairly.</div></div>
      <div style="display:flex;gap:8px;position:relative"><div class="search" style="width:300px;margin:0"><input id="c-add" type="search" placeholder="Add a catchment: ID, site or river" autocomplete="off"><div class="search-results" id="c-res" hidden></div></div>
      ${ids.length ? '<button class="btn small" id="c-clear">Clear all</button>' : ""}</div></div>
    ${ids.length ? `<div class="cmp-cards">${ids.map((id) => `<div class="cmp-card" style="--c:${colorOf(id)}"><div class="row-between"><span class="t">${esc(siteName(id))}</span><button class="icon-btn" data-rm="${id}" aria-label="Remove">×</button></div>
        <div class="s">${id} · ${esc(basinName(id.slice(0, 2)))}</div><div style="font-size:13px">${fmt(area(id), "cwc_area")} km² · rain ${fmt(val("p_mean", id))} mm/day · runoff ratio ${fmt(val("runoff_ratio", id))} · observed flow ${fmt(val("flow_availability", id))}%</div>
        <button class="linkish" data-open="${id}" style="font-size:13px">Open full analysis →</button></div>`).join("")}</div>
      <div class="toolbar"><span class="muted">Flow to use:</span><div class="seg" id="c-src"><button data-v="obs">Observed</button><button data-v="lstm">LSTM model</button></div><span class="muted" style="font-size:12px">The LSTM model has no gaps, so it is useful where observed flow is short.</span></div>
      <div class="count" id="c-note" hidden></div>
      <div class="grid2"><section class="card"><h2>Seasonal pattern</h2><div class="chart" id="c-season" style="height:320px"></div></section>
        <section class="card"><h2>Flow duration curves</h2><div class="chart" id="c-fdc" style="height:320px"></div></section></div>
      <section class="card"><h2>Runoff each year</h2><div class="chart" id="c-year" style="height:300px"></div><div class="sub">Years with less than 80% data are left out.</div></section>
      <section class="card"><div class="toolbar"><h2 style="margin-right:auto">Attributes side by side</h2><button class="btn small" id="c-addrow">+ Add attribute</button><button class="btn small" id="c-dl">Download (CSV)</button></div><div class="scrollbox" id="c-table"></div></section>`
    : `<div class="card empty">Nothing to compare yet. Add catchments with the search box above, or with <b>+ Compare</b> on any catchment.</div>`}
  </div>`;

  const add = p.querySelector("#c-add"), res = p.querySelector("#c-res");
  add.oninput = () => {
    const items = searchItems(add.value).filter((x) => x.type === "c").slice(0, 8);
    res.hidden = !items.length;
    res.innerHTML = items.map((x) => `<button data-id="${x.id}"><span>${esc(x.text)}</span><span class="kind">${x.id}</span></button>`).join("");
    res.querySelectorAll("button").forEach((b) => (b.onclick = () => { toggleCompare(b.dataset.id); }));
  };
  const clr = p.querySelector("#c-clear");
  if (clr) clr.onclick = () => { S.cmp = []; emit("compare"); };
  p.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => toggleCompare(b.dataset.rm)));
  p.querySelectorAll("[data-open]").forEach((b) => (b.onclick = () => { S.sel = b.dataset.open; S.view = "full"; emit("select"); emit("view"); }));
  if (!ids.length) return;
  p.querySelectorAll("#c-src button").forEach((b) => { b.classList.toggle("on", b.dataset.v === source); b.onclick = () => { source = b.dataset.v; showCompare(); }; });
  p.querySelector("#c-addrow").onclick = () => openPicker(null, (k) => { if (!rows.includes(k)) rows.push(k); renderTable(ids); });
  p.querySelector("#c-dl").onclick = () => {
    const out = [["Attribute", "Unit", ...ids.map((id) => `${siteName(id)} (${id})`)].map(csvCell).join(",")];
    rows.forEach((k) => out.push([label(k), unit(k), ...ids.map((id) => val(k, id))].map(csvCell).join(",")));
    download("CAMELS-IND comparison.csv", out.join("\n"));
  };
  renderTable(ids);

  const all = await Promise.all(ids.map((id) => loadTS(id)));
  if (page().hidden) return;
  const season = [], fd = [], yr = [], missing = [];
  let years = null;
  ids.forEach((id, i) => {
    const ts = all[i]; if (!ts) return;
    const a = area(id), k = a > 0 ? 86.4 / a : null; if (!k) return;
    const q = (source === "obs" ? ts.obs : ts.lstm).map((v) => (v === null ? null : v * k));
    if (q.filter((v) => v !== null).length < 365) { missing.push(siteName(id)); return; }
    const name = siteName(id), color = colorOf(id);
    season.push({ name, color, data: monthlyMean(ts.t, q), symbols: true });
    fd.push({ name, color, data: fdc(q, 300) });
    const Y = aggregate(ts.t, q, "Yearly", "sum", 0.8);
    years = years || Y.t.map((t) => new Date(t).getUTCFullYear());
    yr.push({ name, color, data: Y.v.map((v) => (v === null ? null : Math.round(v))), symbols: true });
  });
  const note = p.querySelector("#c-note");
  if (missing.length) note.innerHTML = `<b>Not shown:</b> ${missing.map(esc).join(", ")} — less than a year of ${source === "obs" ? "observed" : "model"} flow.${source === "obs" ? " Switch to <b>LSTM model</b> to include them." : ""}`;
  note.hidden = !missing.length;
  multiLines(p.querySelector("#c-season"), { cats: MONTHS, lines: season, yName: "Mean flow (mm/day)" });
  multiLines(p.querySelector("#c-fdc"), { xType: "value", lines: fd, yName: "Daily flow (mm/day)", log: true, xName: "Percent of time flow is equalled or exceeded (%)" });
  multiLines(p.querySelector("#c-year"), { cats: years || [], lines: yr, yName: "Runoff (mm/year)" });
}

function renderTable(ids) {
  const head = `<tr><th>Attribute</th>${ids.map((id) => `<th style="text-align:right"><span style="color:${colorOf(id)}">●</span> ${esc(siteName(id))}</th>`).join("")}<th></th></tr>`;
  const body = rows.map((k) => `<tr title="${esc(D.cat[k]?.desc || "")}"><td>${esc(label(k))}${unit(k) ? ` <span class="muted">(${esc(unit(k))})</span>` : ""}</td>${ids.map((id) => `<td class="num">${esc(fmt(val(k, id), k))}</td>`).join("")}<td><button class="icon-btn" data-rmrow="${k}" aria-label="Remove row" style="font-size:16px">×</button></td></tr>`).join("");
  const box = page().querySelector("#c-table");
  box.innerHTML = `<table class="tbl"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  box.querySelectorAll("[data-rmrow]").forEach((b) => (b.onclick = () => { rows = rows.filter((r) => r !== b.dataset.rmrow); renderTable(ids); }));
}

export function hideCompare() { const p = page(); p.hidden = true; p.innerHTML = ""; }
