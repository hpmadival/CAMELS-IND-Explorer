// Attributes page: scatter plot, distributions, correlation matrix and a table across catchments.
// Uses only the catchments left after the filters, so filters and charts work together.
import { D, val, title, siteName, basinName, fmt, label, unit, isText, tidy, esc, PALETTE, OTHER, rampColor, download, csvCell, makeScale, quantile } from "./data.js";
import { S, emit, shownIds } from "./state.js";
import { draw, short } from "./charts.js";
import { openPicker } from "./sidebar.js";
import { zoomToCatchment } from "./map.js";

const page = () => document.getElementById("attributes");
const A = { tab: "Scatter", x: "aridity_p_pet", y: "runoff_ratio", c: "river_basin", logX: false, logY: false, dist: "bfi", by: "river_basin",
  corr: ["p_mean", "pet_mean", "aridity_p_pet", "high_prec_freq", "q_mean", "runoff_ratio", "bfi", "slope_fdc", "elev_mean", "slope_mean", "trees_frac", "crops_frac", "soil_depth", "reservoir_index"],
  sortKey: null, sortDir: -1 };
const AX = { axisLine: { lineStyle: { color: "#c9ced6" } }, axisTick: { lineStyle: { color: "#c9ced6" } }, axisLabel: { color: "#4b5260", fontSize: 11 }, splitLine: { lineStyle: { color: "#eef1f5" } }, nameTextStyle: { color: "#4b5260", fontSize: 12 } };

function spearman(xs, ys) {
  const pairs = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => x !== null && y !== null && isFinite(x) && isFinite(y));
  if (pairs.length < 5) return { r: null, n: pairs.length };
  const rank = (arr) => { const o = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const r = new Array(arr.length); let i = 0;
    while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[o[k][1]] = avg; i = j + 1; } return r; };
  const rx = rank(pairs.map((p) => p[0])), ry = rank(pairs.map((p) => p[1])), n = pairs.length, mx = (n + 1) / 2;
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < n; i++) { a += (rx[i] - mx) * (ry[i] - mx); b += (rx[i] - mx) ** 2; c += (ry[i] - mx) ** 2; }
  return { r: a / Math.sqrt(b * c), n };
}
const strength = (r) => (r === null ? "" : Math.abs(r) >= 0.7 ? "strong" : Math.abs(r) >= 0.4 ? "moderate" : Math.abs(r) >= 0.2 ? "weak" : "almost no");

const pickBtn = (id, key, cap) => `<label class="fld"><span>${cap}</span><button class="picker-btn" id="${id}">${key ? esc(label(key)) : "Nothing"} <span class="muted">change ▾</span></button></label>`;

export function showAnalysis() {
  const p = page(); p.hidden = false;
  const ids = shownIds();
  p.innerHTML = `<div class="page-inner">
    <div class="row-between"><div><h1>Attributes across catchments</h1>
      <div class="muted">Using <b>${ids.length}</b> of ${D.ids.length} catchments${ids.length < D.ids.length ? " (the ones left after your filters)" : ""}. Look for patterns between catchment properties.</div></div>
      <div class="seg" id="an-tabs">${["Scatter", "Distribution", "Correlation", "Table"].map((t) => `<button data-t="${t}" class="${t === A.tab ? "on" : ""}">${t === "Scatter" ? "Scatter plot" : t === "Correlation" ? "Correlation matrix" : t}</button>`).join("")}</div></div>
    <div id="an-body"></div></div>`;
  p.querySelectorAll("#an-tabs button").forEach((b) => (b.onclick = () => { A.tab = b.dataset.t; showAnalysis(); }));
  ({ Scatter: scatter, Distribution: distribution, Correlation: correlation, Table: table })[A.tab](ids, p.querySelector("#an-body"));
}

// ------------------------------------------------------------------ scatter
function scatter(ids, box) {
  box.innerHTML = `<section class="card">
    <div class="an-controls">${pickBtn("a-x", A.x, "X axis")}${pickBtn("a-y", A.y, "Y axis")}${pickBtn("a-c", A.c, "Colour")}
      <label class="check" style="font-size:13px"><input type="checkbox" id="a-lx" ${A.logX ? "checked" : ""}> Log X</label>
      <label class="check" style="font-size:13px"><input type="checkbox" id="a-ly" ${A.logY ? "checked" : ""}> Log Y</label>
      <button class="btn small" id="a-swap">Swap X and Y</button></div>
    <div id="a-r" class="count"></div>
    <div class="chart" id="a-chart" style="height:560px"></div>
    <div class="sub">Each dot is one catchment. Hover for its name; click to open it on the map.</div></section>`;
  box.querySelector("#a-x").onclick = () => openPicker(A.x, (k) => { A.x = k; showAnalysis(); }, true);
  box.querySelector("#a-y").onclick = () => openPicker(A.y, (k) => { A.y = k; showAnalysis(); }, true);
  box.querySelector("#a-c").onclick = () => openPicker(A.c, (k) => { A.c = k; showAnalysis(); });
  box.querySelector("#a-lx").onchange = (e) => { A.logX = e.target.checked; showAnalysis(); };
  box.querySelector("#a-ly").onchange = (e) => { A.logY = e.target.checked; showAnalysis(); };
  box.querySelector("#a-swap").onclick = () => { [A.x, A.y] = [A.y, A.x]; [A.logX, A.logY] = [A.logY, A.logX]; showAnalysis(); };

  const ok = (v, lg) => v !== null && v !== undefined && isFinite(v) && (!lg || v > 0);
  const pts = ids.map((id) => [val(A.x, id), val(A.y, id), id]).filter((p) => ok(p[0], A.logX) && ok(p[1], A.logY));
  const sp = spearman(pts.map((p) => p[0]), pts.map((p) => p[1]));
  box.querySelector("#a-r").innerHTML = sp.r === null ? "Not enough catchments with both values."
    : `Spearman rank correlation <b>${sp.r.toFixed(2)}</b> across ${sp.n} catchments — a ${strength(sp.r)} ${sp.r >= 0 ? "positive" : "negative"} link (${sp.r >= 0 ? "when one is higher, the other tends to be higher too" : "when one is higher, the other tends to be lower"}). Near ±1 = strong, near 0 = no link.`;

  const sc = makeScale(A.c, false);
  let series;
  if (sc.type === "cat") {
    const groups = {};
    pts.forEach((p) => { const v = val(A.c, p[2]); const g = v ? (sc.cats.includes(tidy(v)) ? tidy(v) : "Other") : "No value"; (groups[g] = groups[g] || []).push(p); });
    const order = sc.cats.filter((c) => groups[c]).concat(["Other", "No value"].filter((c) => groups[c]));
    series = order.map((g) => ({ name: g, type: "scatter", data: groups[g], symbolSize: 9, itemStyle: { color: g === "Other" || g === "No value" ? OTHER : PALETTE[sc.cats.indexOf(g)], borderColor: "#fff", borderWidth: 1, opacity: 0.9 } }));
  } else {
    series = [{ name: label(A.y), type: "scatter", symbolSize: 9, data: pts.map((p) => ({ value: p, itemStyle: { color: sc.color(val(A.c, p[2])) || "#c9ced6", borderColor: "#fff", borderWidth: 1 } })) }];
  }
  const c = draw(box.querySelector("#a-chart"), {
    grid: { left: 70, right: 24, top: sc.type === "cat" ? 50 : 20, bottom: 56 },
    legend: sc.type === "cat" ? { top: 0, left: 0, textStyle: { color: "#4b5260", fontSize: 12 } } : undefined,
    xAxis: { type: A.logX ? "log" : "value", scale: true, name: `${label(A.x)}${unit(A.x) ? ` (${unit(A.x)})` : ""}`, nameLocation: "middle", nameGap: 32, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } },
    yAxis: { type: A.logY ? "log" : "value", scale: true, name: `${label(A.y)}${unit(A.y) ? ` (${unit(A.y)})` : ""}`, nameLocation: "middle", nameGap: 50, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } },
    tooltip: { trigger: "item", formatter: (pt) => { const d = pt.value || pt.data.value; const id = d[2];
      return `<b>${esc(title(id))}</b><br>Gauge ${id} · ${esc(basinName(id.slice(0, 2)))}<br>${esc(label(A.x))}: ${fmt(d[0], A.x)}<br>${esc(label(A.y))}: ${fmt(d[1], A.y)}<br>${esc(label(A.c))}: ${esc(fmt(val(A.c, id), A.c))}`; } },
    visualMap: undefined, series,
  });
  c.off("click");
  c.on("click", (e) => { const d = e.value || (e.data && e.data.value); if (!d) return; openOnMap(d[2]); });
}

function openOnMap(id) { S.sel = id; S.basin = null; S.view = "catchments"; emit("view"); emit("select"); zoomToCatchment(id); }

// ------------------------------------------------------------------ distribution
function boxStats(arr) {
  const v = arr.filter((x) => x !== null && isFinite(x)).sort((a, b) => a - b);
  if (v.length < 3) return null;
  const q1 = quantile(v, 0.25), q2 = quantile(v, 0.5), q3 = quantile(v, 0.75), iqr = q3 - q1;
  const lo = v.find((x) => x >= q1 - 1.5 * iqr), hi = [...v].reverse().find((x) => x <= q3 + 1.5 * iqr);
  return { box: [lo, q1, q2, q3, hi], out: v.filter((x) => x < lo || x > hi), n: v.length };
}

function distribution(ids, box) {
  box.innerHTML = `<section class="card">
    <div class="an-controls">${pickBtn("d-v", A.dist, "Attribute")}${pickBtn("d-by", A.by, "Split by")}</div>
    <div class="grid2"><div><h2>How many catchments</h2><div class="chart" id="d-hist" style="height:420px"></div></div>
      <div><h2>Spread in each group</h2><div class="chart" id="d-box" style="height:420px"></div></div></div>
    <div class="sub">Box plot: the box holds the middle half of the catchments, the line inside is the median, whiskers reach the usual range, and dots are unusual values.</div></section>`;
  box.querySelector("#d-v").onclick = () => openPicker(A.dist, (k) => { A.dist = k; showAnalysis(); }, true);
  box.querySelector("#d-by").onclick = () => openPicker(A.by, (k) => { A.by = k; showAnalysis(); });
  const vals = ids.map((id) => val(A.dist, id)).filter((x) => x !== null && isFinite(x)).sort((a, b) => a - b);
  if (!vals.length) { box.querySelector("#d-hist").innerHTML = '<div class="empty">No values.</div>'; return; }
  const lo = quantile(vals, 0.01), hi = quantile(vals, 0.99), B = 30, w = (hi - lo) / B || 1, cnt = new Array(B).fill(0);
  vals.forEach((x) => cnt[Math.max(0, Math.min(B - 1, Math.floor((x - lo) / w)))]++);
  draw(box.querySelector("#d-hist"), {
    grid: { left: 56, right: 16, top: 16, bottom: 56 },
    xAxis: { type: "category", data: cnt.map((_, i) => fmt(lo + (i + 0.5) * w)), name: `${label(A.dist)}${unit(A.dist) ? ` (${unit(A.dist)})` : ""}`, nameLocation: "middle", nameGap: 34, ...AX, axisLabel: { ...AX.axisLabel, interval: 4 } },
    yAxis: { type: "value", name: "Number of catchments", nameLocation: "middle", nameGap: 38, ...AX },
    tooltip: { trigger: "axis" }, series: [{ type: "bar", data: cnt, itemStyle: { color: "#2a78d6", borderRadius: [3, 3, 0, 0] }, barCategoryGap: "8%" }],
  });
  // groups
  const groups = {};
  if (isText(A.by)) ids.forEach((id) => { const g = tidy(val(A.by, id) || "No value"); (groups[g] = groups[g] || []).push(val(A.dist, id)); });
  else {
    const bv = ids.map((id) => val(A.by, id)).filter((x) => x !== null && isFinite(x)).sort((a, b) => a - b);
    const t = [quantile(bv, 1 / 3), quantile(bv, 2 / 3)];
    ids.forEach((id) => { const v = val(A.by, id); if (v === null) return; const g = v <= t[0] ? `Low (≤ ${fmt(t[0])})` : v <= t[1] ? "Middle" : `High (> ${fmt(t[1])})`; (groups[g] = groups[g] || []).push(val(A.dist, id)); });
  }
  let names = Object.keys(groups).filter((g) => boxStats(groups[g]));
  if (isText(A.by)) names.sort((a, b) => boxStats(groups[a]).box[2] - boxStats(groups[b]).box[2]);
  else names = ["Low", "Middle", "High"].map((p) => names.find((n) => n.startsWith(p))).filter(Boolean);
  const stats = names.map((g) => boxStats(groups[g]));
  const shortName = (n) => n.replace("West flowing rivers", "WFR").replace("East flowing rivers", "EFR").replace(/ to /, "–");
  draw(box.querySelector("#d-box"), {
    grid: { left: 56, right: 16, top: 16, bottom: names.length > 6 ? 110 : 56 },
    xAxis: { type: "category", data: names.map(shortName), ...AX, axisLabel: { ...AX.axisLabel, rotate: names.length > 6 ? 35 : 0, interval: 0 } },
    yAxis: { type: "value", scale: true, name: `${label(A.dist)}${unit(A.dist) ? ` (${unit(A.dist)})` : ""}`, nameLocation: "middle", nameGap: 40, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } },
    tooltip: { trigger: "item", formatter: (pt) => pt.seriesType === "boxplot" ? `<b>${esc(names[pt.dataIndex])}</b> (${stats[pt.dataIndex].n} catchments)<br>median ${fmt(pt.value[3])}<br>middle half ${fmt(pt.value[2])} – ${fmt(pt.value[4])}` : `${fmt(pt.value[1])}` },
    series: [
      { type: "boxplot", data: stats.map((s) => s.box), itemStyle: { color: "#eaf2fc", borderColor: "#2a78d6", borderWidth: 1.5 }, boxWidth: [8, 40] },
      { type: "scatter", data: stats.flatMap((s, i) => s.out.map((v) => [i, v])), symbolSize: 5, itemStyle: { color: "#9aa4b2" } },
    ],
  });
}

// ------------------------------------------------------------------ correlation
function correlation(ids, box) {
  box.innerHTML = `<section class="card">
    <div class="toolbar"><span class="muted" style="margin-right:auto">Spearman rank correlation between each pair of attributes. Red = both rise together, blue = one rises as the other falls, grey = no link. Click a square to see that pair as a scatter plot.</span>
      <button class="btn small" id="c-add">+ Add attribute</button><button class="btn small" id="c-reset">Reset list</button></div>
    <div class="chips" id="c-list">${A.corr.map((k) => `<button class="chip on" data-k="${k}" title="Remove">${esc(label(k))} ×</button>`).join("")}</div>
    <div class="chart" id="c-chart" style="height:${Math.max(420, 150 + 38 * A.corr.length)}px"></div></section>`;
  box.querySelector("#c-add").onclick = () => openPicker(null, (k) => { if (!A.corr.includes(k)) A.corr.push(k); showAnalysis(); }, true);
  box.querySelector("#c-reset").onclick = () => { A.corr = ["p_mean", "pet_mean", "aridity_p_pet", "high_prec_freq", "q_mean", "runoff_ratio", "bfi", "slope_fdc", "elev_mean", "slope_mean", "trees_frac", "crops_frac", "soil_depth", "reservoir_index"]; showAnalysis(); };
  box.querySelectorAll("#c-list .chip").forEach((c) => (c.onclick = () => { A.corr = A.corr.filter((k) => k !== c.dataset.k); showAnalysis(); }));
  const keys = A.corr.filter((k) => D.cat[k] && !isText(k));
  if (keys.length < 2) return;
  const cols = keys.map((k) => ids.map((id) => val(k, id)));
  const data = [];
  keys.forEach((_, i) => keys.forEach((__, j) => { const r = i === j ? { r: 1 } : spearman(cols[i], cols[j]); data.push([j, i, r.r === null ? "-" : +r.r.toFixed(2)]); }));
  const names = keys.map(label);
  const c = draw(box.querySelector("#c-chart"), {
    grid: { left: 230, right: 70, top: 10, bottom: 170 },
    xAxis: { type: "category", data: names, ...AX, axisLabel: { ...AX.axisLabel, rotate: 40, interval: 0 }, splitArea: { show: false } },
    yAxis: { type: "category", data: names, inverse: true, ...AX, axisLabel: { ...AX.axisLabel, interval: 0 } },
    visualMap: { min: -1, max: 1, calculable: false, orient: "vertical", right: 0, top: "middle", itemHeight: 200, text: ["+1", "−1"], textStyle: { color: "#4b5260" },
      inRange: { color: ["#2a78d6", "#9cc2ee", "#f1f1f1", "#f2a7a2", "#e34948"] } },
    tooltip: { formatter: (p) => `${esc(names[p.value[1]])}<br>vs ${esc(names[p.value[0]])}<br>correlation <b>${p.value[2]}</b>` },
    series: [{ type: "heatmap", data, label: { show: true, fontSize: 10, color: "#1f2328", formatter: (p) => (p.value[2] === "-" ? "" : p.value[2].toFixed(2)) }, itemStyle: { borderColor: "#fff", borderWidth: 2 } }],
  });
  c.off("click");
  c.on("click", (e) => { const [j, i] = e.value; if (i === j) return; A.x = keys[j]; A.y = keys[i]; A.tab = "Scatter"; showAnalysis(); });
}

// ------------------------------------------------------------------ table
function table(ids, box) {
  const cols = ["cwc_site_name", "cwc_river", "river_basin", "cwc_area", "p_mean", "aridity_p_pet", "q_mean", "runoff_ratio", "bfi", "slope_fdc", "elev_mean", "trees_frac", "num_dams", "flow_availability"];
  let rows = ids.slice();
  if (A.sortKey) rows.sort((a, b) => { const x = val(A.sortKey, a), y = val(A.sortKey, b); if (x === null) return 1; if (y === null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * A.sortDir; });
  box.innerHTML = `<section class="card"><div class="toolbar"><span class="muted" style="margin-right:auto">Click a column name to sort. Click a row to open that catchment. The download has all 211 attributes.</span>
    <button class="btn small primary" id="t-dl">Download all attributes (CSV)</button></div>
    <div class="scrollbox" style="max-height:620px"><table class="tbl"><thead><tr><th>Gauge</th>${cols.map((k) => `<th class="sortable" data-k="${k}" style="${isText(k) ? "" : "text-align:right"}">${esc(label(k))}${A.sortKey === k ? (A.sortDir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((id) => `<tr data-id="${id}" style="cursor:pointer"><td>${id}</td>${cols.map((k) => `<td class="${isText(k) ? "" : "num"}">${esc(fmt(val(k, id), k))}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
  box.querySelectorAll("th.sortable").forEach((th) => (th.onclick = () => { const k = th.dataset.k; A.sortDir = A.sortKey === k ? -A.sortDir : -1; A.sortKey = k; showAnalysis(); }));
  box.querySelectorAll("tbody tr").forEach((tr) => (tr.onclick = () => openOnMap(tr.dataset.id)));
  box.querySelector("#t-dl").onclick = () => {
    const keys = D.meta.catalog.map((c) => c.key);
    const out = [["Gauge ID", ...keys.map((k) => label(k) + (unit(k) ? ` (${unit(k)})` : ""))].map(csvCell).join(",")];
    rows.forEach((id) => out.push([id, ...keys.map((k) => val(k, id))].map(csvCell).join(",")));
    download("CAMELS-IND attributes.csv", out.join("\n"));
  };
}

export function hideAnalysis() { const p = page(); p.hidden = true; p.innerHTML = ""; }
