// Right panel: summary of a clicked catchment, or of a clicked basin.
import { D, val, title, siteName, river, basinName, fmt, area, loadTS, LAND, label, unit, esc, download, csvCell, MONTHS, OBS, tidy } from "./data.js";
import { S, emit, toggleCompare } from "./state.js";
import { hydrograph, seasonalChart, fdcChart, aggregate, monthlyMean, draw, compareHist } from "./charts.js";
import { openPicker } from "./sidebar.js";
import { zoomToCatchment, zoomToBasin } from "./map.js";

const panel = () => document.getElementById("right");
const tile = (k, v, u) => `<div class="tile"><div class="k">${esc(k)}</div><div class="v">${v}${u ? ` <small>${esc(u)}</small>` : ""}</div></div>`;

export function closePanel() { panel().hidden = true; panel().innerHTML = ""; }

export function landBar(id) {
  const parts = LAND.map(([k, n, c]) => [n, c, val(k, id) || 0]).filter((p) => p[2] > 0.005);
  if (!parts.length) return "";
  return `<div class="landbar">${parts.map(([n, c, v]) => `<div title="${n}: ${(v * 100).toFixed(0)}%" style="flex:${v};background:${c}"></div>`).join("")}</div>
    <div class="landkey">${parts.map(([n, c, v]) => `<span><i style="background:${c}"></i>${n} ${(v * 100).toFixed(0)}%</span>`).join("")}</div>`;
}

export async function showCatchment(id) {
  const p = panel(); p.hidden = false;
  const net = D.net[id] || { up: [], parent: null };
  const av = val("flow_availability", id);
  const inCmp = S.cmp.includes(id);
  p.innerHTML = `
    <div class="panel-head">
      <div class="row-between"><span class="muted" style="font-size:12px">Gauge ${id} · ${esc(basinName(id.slice(0, 2)))} basin</span><button class="icon-btn" id="p-close" aria-label="Close panel">×</button></div>
      <h2>${esc(title(id))}</h2>
      <div class="muted" style="font-size:13px">${fmt(area(id), "cwc_area")} km² · ${net.up.length} gauge${net.up.length === 1 ? "" : "s"} upstream · observed flow on ${fmt(av)}% of days</div>
      ${net.parent ? `<div style="font-size:13px">Drains into <button class="linkish" data-goto="${net.parent}">${esc(title(net.parent))}</button></div>` : ""}
    </div>
    <div class="panel-sec"><div class="tiles">
      ${tile("Mean rainfall", fmt(val("p_mean", id)), "mm/day")}${tile("Runoff ratio", fmt(val("runoff_ratio", id)))}${tile("Baseflow index", fmt(val("bfi", id)))}
    </div>${val("runoff_ratio", id) === null ? '<div class="muted" style="font-size:12px">Flow signatures need observed flow, which is too short here. The LSTM model flow is shown instead.</div>' : ""}</div>
    <div class="panel-sec"><h3>Hydrograph, monthly <small><span style="color:${OBS}">━</span> observed <span style="color:#eb6834">━</span> LSTM model</small></h3><div class="chart" id="p-hydro" style="height:160px"><div class="muted" style="padding:50px 0;text-align:center">Loading…</div></div></div>
    <div class="panel-sec" style="flex-direction:row;gap:12px">
      <div style="flex:1;min-width:0"><h3>Seasonal pattern</h3><div class="chart" id="p-season" style="height:150px"></div></div>
      <div style="flex:1;min-width:0"><h3>Flow duration curve</h3><div class="chart" id="p-fdc" style="height:150px"></div></div>
    </div>
    <div class="panel-sec" style="padding-bottom:14px"><h3>Land cover</h3>${landBar(id)}</div>
    <div class="panel-foot">
      <button class="btn primary" id="p-full" style="flex:1">Open full analysis</button>
      <button class="btn ${inCmp ? "on" : ""}" id="p-cmp">${inCmp ? "✓ In compare" : "+ Compare"}</button>
      <button class="btn" id="p-zoom" title="Zoom to catchment" aria-label="Zoom to catchment">⤢</button>
    </div>`;
  p.querySelector("#p-close").onclick = () => { S.sel = null; emit("select"); };
  p.querySelector("#p-full").onclick = () => { S.view = "full"; emit("view"); };
  p.querySelector("#p-cmp").onclick = () => { if (!toggleCompare(id)) alert("Compare holds up to 8 catchments. Remove one first."); else showCatchment(id); };
  p.querySelector("#p-zoom").onclick = () => zoomToCatchment(id);
  p.querySelectorAll("[data-goto]").forEach((b) => (b.onclick = () => { S.sel = b.dataset.goto; emit("select"); zoomToCatchment(S.sel); }));

  const ts = await loadTS(id);
  if (S.sel !== id || !ts) { if (!ts) p.querySelector("#p-hydro").innerHTML = '<div class="muted">Time series not available.</div>'; return; }
  const m = aggregate(ts.t, ts.obs, "Monthly", "mean", 0.5), l = aggregate(ts.t, ts.lstm, "Monthly"), r = ts.prcp ? aggregate(ts.t, ts.prcp, "Monthly", "sum") : null;
  hydrograph(p.querySelector("#p-hydro"), { t: m.t, obs: m.v, lstm: l.v, rain: r ? r.v : null, unitFlow: "m³/s", unitRain: "mm", compact: true });
  const a = area(id), k = a > 0 ? 86.4 / a : null, mm = (arr) => (k ? arr.map((v) => (v === null ? null : v * k)) : null);
  seasonalChart(p.querySelector("#p-season"), { rain: ts.prcp ? monthlyMean(ts.t, ts.prcp) : null, obs: mm(monthlyMean(ts.t, ts.obs)), lstm: mm(monthlyMean(ts.t, ts.lstm)), unitFlow: "mm/day", compact: true });
  fdcChart(p.querySelector("#p-fdc"), { obs: ts.obs.some((x) => x !== null) ? ts.obs : null, lstm: ts.lstm, unitFlow: "m³/s", compact: true });
}

// ------------------------------------------------------------------ basin
function mainChain(code) {
  const members = D.ids.filter((id) => id.slice(0, 2) === code);
  const tops = members.filter((id) => !D.net[id] || !D.net[id].parent || D.net[id].parent.slice(0, 2) !== code);
  if (!tops.length) return [];
  let cur = tops.sort((a, b) => (area(b) || 0) - (area(a) || 0))[0];
  const chain = [cur];
  for (;;) {
    const kids = members.filter((id) => D.net[id] && D.net[id].parent === cur);
    if (!kids.length) break;
    cur = kids.sort((a, b) => (area(b) || 0) - (area(a) || 0))[0];
    chain.push(cur);
  }
  return chain.reverse();   // upstream first
}

function weighted(code, key) {
  let n = 0, d = 0;
  D.ids.forEach((id) => { if (id.slice(0, 2) !== code) return; const v = val(key, id), w = val("poly_area", id) || 1; if (v !== null && isFinite(v)) { n += v * w; d += w; } });
  return d ? n / d : null;
}

let basinAttr = "bfi";
export function showBasin(code) {
  const b = D.basins[code], p = panel(); p.hidden = false;
  const chain = mainChain(code);
  const members = D.ids.filter((id) => id.slice(0, 2) === code);
  p.innerHTML = `
    <div class="panel-head">
      <div class="row-between"><span class="muted" style="font-size:12px">CWC basin ${code}</span><button class="icon-btn" id="p-close" aria-label="Close panel">×</button></div>
      <h2>${esc(b.name)} basin</h2>
      <div class="muted" style="font-size:13px">${b.n} gauges · ${b.n_good} with good observed flow · ${fmt(b.area)} km²</div>
    </div>
    <div class="panel-sec"><div class="tiles">
      ${tile("Mean rainfall", fmt(weighted(code, "p_mean")), "mm/day")}${tile("Aridity index", fmt(weighted(code, "aridity_p_pet")))}${tile("Forest share", fmt(100 * (weighted(code, "trees_frac") || 0)), "%")}
    </div><div class="muted" style="font-size:12px">Averages of its catchments, weighted by area. Aridity index = rain ÷ potential evaporation (higher = wetter).</div></div>
    <div class="panel-sec"><h3>Main river chain, upstream → downstream <small>${chain.length} gauges</small></h3>
      <div class="chain">${chain.map((id) => `<button data-id="${id}"><span class="dot ${id === S.sel ? "sel" : ""}"></span><span><b style="font-weight:600">${esc(siteName(id))}</b><br><span class="meta">${esc(river(id))} · ${fmt(area(id), "cwc_area")} km² · flow data ${fmt(val("flow_availability", id))}%</span></span></button>`).join("")}</div>
      <div class="muted" style="font-size:12px">From the basin outlet, the chain follows the bigger branch at each junction. Each gauge collects all the area above it. Click one to open it.</div></div>
    <div class="panel-sec"><h3>Seasonal flow of its gauges <small>mm/day · observed</small></h3><div class="chart" id="b-season" style="height:170px"></div><div class="muted" id="b-note" style="font-size:12px"></div></div>
    <div class="panel-sec" style="padding-bottom:14px"><h3>This basin vs all of Peninsular India</h3>
      <button class="picker-btn" id="b-attr" style="min-height:32px">${esc(label(basinAttr))} <span class="muted">change ▾</span></button>
      <div class="chart" id="b-hist" style="height:140px"></div></div>
    <div class="panel-foot">
      <button class="btn primary" id="b-cmp" style="flex:1">Compare main-chain gauges</button>
      <button class="btn" id="b-dl">Download table</button>
    </div>`;
  p.querySelector("#p-close").onclick = () => { S.basin = null; emit("basin"); };
  p.querySelectorAll(".chain button").forEach((btn) => (btn.onclick = () => { S.sel = btn.dataset.id; S.view = "catchments"; emit("view"); emit("select"); zoomToCatchment(S.sel); }));
  p.querySelector("#b-cmp").onclick = () => { S.cmp = chain.slice(-8); S.view = "compare"; emit("compare"); emit("view"); };
  p.querySelector("#b-dl").onclick = () => {
    const keys = D.meta.catalog.map((c) => c.key);
    const rows = [["Gauge ID", ...keys.map((k) => label(k) + (unit(k) ? ` (${unit(k)})` : ""))].map(csvCell).join(",")];
    members.forEach((id) => rows.push([id, ...keys.map((k) => val(k, id))].map(csvCell).join(",")));
    download(`CAMELS-IND ${b.name} basin attributes.csv`, rows.join("\n"));
  };
  p.querySelector("#b-attr").onclick = () => openPicker(basinAttr, (k) => { basinAttr = k; showBasin(code); }, true);

  const good = members.filter((id) => D.seasonal[id] && D.seasonal[id].qo && (val("flow_availability", id) || 0) > 30);
  const chainSet = new Set(chain);
  const lines = good.map((id) => ({ name: siteName(id), type: "line", data: D.seasonal[id].qo, showSymbol: false,
    lineStyle: { width: chainSet.has(id) ? 2 : 1, color: chainSet.has(id) ? OBS : "#b7c7db" }, itemStyle: { color: chainSet.has(id) ? OBS : "#b7c7db" }, z: chainSet.has(id) ? 3 : 1, emphasis: { focus: "series" } }));
  const peaks = good.map((id) => Math.max(...D.seasonal[id].qo.filter((v) => v !== null))).sort((x, y) => x - y);
  const cap = peaks.length > 4 ? peaks[Math.floor(peaks.length * 0.9)] * 1.15 : null;
  const over = cap ? good.filter((id, i) => Math.max(...D.seasonal[id].qo.filter((v) => v !== null)) > cap).map(siteName) : [];
  p.querySelector("#b-note").textContent = over.length ? `Above the chart top: ${over.join(", ")} (very high flow per km²).` : "";
  draw(p.querySelector("#b-season"), {
    grid: { left: 40, right: 10, top: 8, bottom: 22 },
    xAxis: { type: "category", data: MONTHS.map((m) => m[0]), axisLabel: { color: "#4b5260", fontSize: 11 }, axisLine: { lineStyle: { color: "#c9ced6" } } },
    yAxis: { type: "value", max: cap ? +cap.toPrecision(2) : null, axisLabel: { color: "#4b5260", fontSize: 11 }, splitLine: { lineStyle: { color: "#eef1f5" } } },
    tooltip: { trigger: "item", formatter: (pt) => `${esc(pt.seriesName)}<br>${MONTHS[pt.dataIndex]}: ${fmt(pt.value)} mm/day` },
    series: lines,
  });
  compareHist(p.querySelector("#b-hist"), { all: D.cols[basinAttr], group: members.map((id) => val(basinAttr, id)), groupName: `${b.name} basin` });
}

export function refreshPanel() {
  if (S.view === "basins" && S.basin) showBasin(S.basin);
  else if (S.sel && S.view === "catchments") showCatchment(S.sel);
  else closePanel();
}
