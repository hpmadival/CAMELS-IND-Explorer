// Full analysis page for one catchment: every chart, signatures, landscape, data quality, weather, all attributes, downloads.
import { D, val, title, basinName, fmt, area, loadTS, label, unit, esc, download, csvCell, tidy, LAND, OBS, MODEL } from "./data.js";
import { S, emit, toggleCompare } from "./state.js";
import { hydrograph, fdcChart, seasonalChart, waterBalance, availabilityStrip, smallMultiples, aggregate, monthlyMean, toMM } from "./charts.js";
import { landBar } from "./panel.js";

const page = () => document.getElementById("full");
let opts = { units: "m³/s", step: "Daily", model: true, weather: ["prcp", "tmax", "pet_gleam"] };

const SIGS = [["bfi", "higher = more groundwater-fed"], ["runoff_ratio", ""], ["slope_fdc", "higher = flashier"], ["q_mean", ""],
  ["q_90", ""], ["q_10", ""], ["q_zero", ""], ["cen_time", ""], ["streamflow_elas", ""], ["gini_flow", ""], ["freq_q_high", ""], ["freq_q_low", ""]];

function share(key, v) {
  if (v === null || v === undefined || typeof v !== "number") return "";
  const all = D.cols[key].filter((x) => x !== null && isFinite(x));
  if (all.length < 10) return "";
  const below = all.filter((x) => x < v).length;
  return `higher than ${Math.round((100 * below) / all.length)}% of catchments`;
}

function locatorSVG(id) {
  const shape = D.shape[id], basin = D.basinShape[id.slice(0, 2)];
  if (!shape) return "";
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  const walk = (c, fn) => (typeof c[0] === "number" ? fn(c) : c.forEach((k) => walk(k, fn)));
  walk((basin || shape).geometry.coordinates, ([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
  const W = 280, H = 170, kx = Math.cos(((y0 + y1) / 2) * Math.PI / 180);
  const s = Math.min((W - 16) / ((x1 - x0) * kx), (H - 16) / (y1 - y0));
  const px = ([x, y]) => `${(8 + (x - x0) * kx * s).toFixed(1)},${(8 + (y1 - y) * s).toFixed(1)}`;
  const path = (g) => {
    let d = "";
    const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
    rings.forEach((r) => { d += "M" + r.map(px).join("L") + "Z"; });
    return d;
  };
  const lat = val("cwc_lat", id), lon = val("cwc_lon", id);
  const g = lat !== null ? px([lon, lat]).split(",") : null;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Map of the catchment inside its basin">
    ${basin ? `<path d="${path(basin.geometry)}" fill="#eef2f6" stroke="#9aa4b2" stroke-width="1"/>` : ""}
    <path d="${path(shape.geometry)}" fill="#c4daf5" stroke="${OBS}" stroke-width="1.5" fill-rule="evenodd"/>
    ${g ? `<circle cx="${g[0]}" cy="${g[1]}" r="5" fill="${MODEL}" stroke="#fff" stroke-width="2"/>` : ""}</svg>`;
}

function skill(o, m) {
  const a = [], b = [];
  for (let i = 0; i < o.length; i++) if (o[i] !== null && m[i] !== null) { a.push(o[i]); b.push(m[i]); }
  if (a.length < 365) return null;
  const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  const mo = mean(a), mm = mean(b);
  let num = 0, den = 0, so = 0, sm = 0, cov = 0;
  for (let i = 0; i < a.length; i++) { num += (a[i] - b[i]) ** 2; den += (a[i] - mo) ** 2; so += (a[i] - mo) ** 2; sm += (b[i] - mm) ** 2; cov += (a[i] - mo) * (b[i] - mm); }
  const r = cov / Math.sqrt(so * sm), alpha = Math.sqrt(sm / so), beta = mm / mo;
  return { nse: 1 - num / den, kge: 1 - Math.sqrt((r - 1) ** 2 + (alpha - 1) ** 2 + (beta - 1) ** 2), n: a.length };
}

export async function showFull(id) {
  const p = page(); p.hidden = false; p.scrollTop = 0;
  const net = D.net[id] || { up: [], parent: null };
  const inCmp = S.cmp.includes(id);
  const fact = (k, v) => `<div class="fact"><div class="k">${esc(k)}</div><div class="v">${v}</div></div>`;
  p.innerHTML = `<div class="page-inner">
    <div class="row-between"><button class="btn small" id="f-back">← Back to map</button>
      <div style="display:flex;gap:8px"><button class="btn small ${inCmp ? "on" : ""}" id="f-cmp">${inCmp ? "✓ In compare" : "+ Compare"}</button></div></div>
    <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:stretch">
      <div style="flex:999 1 600px;min-width:0;display:flex;flex-direction:column;gap:8px">
        <div class="muted" style="font-size:13px">Gauge ${id} · ${esc(basinName(id.slice(0, 2)))} basin${net.parent ? ` · drains into <button class="linkish" data-goto="${net.parent}">${esc(title(net.parent))}</button>` : ""}</div>
        <h1>${esc(title(id))}</h1>
        <div class="facts">${fact("Area", fmt(area(id), "cwc_area") + " km²")}${fact("Mean rainfall", fmt(val("p_mean", id)) + " mm/day")}${fact("Aridity index", fmt(val("aridity_p_pet", id)))}${fact("Runoff ratio", fmt(val("runoff_ratio", id)))}${fact("Observed flow data", fmt(val("flow_availability", id)) + "%")}${fact("Gauges upstream", net.up.length)}</div>
      </div>
      <div class="card" style="flex:1 1 280px;padding:8px">${locatorSVG(id)}</div>
    </div>
    <nav class="secnav" aria-label="Sections"><a href="#s-flow">Flow</a><a href="#s-season">Seasons and years</a><a href="#s-sig">Signatures</a><a href="#s-land">Landscape</a><a href="#s-qual">Data quality</a><a href="#s-wx">Weather</a><a href="#s-att">All attributes</a><a href="#s-dl">Download</a></nav>
    <section class="card" id="s-flow">
      <div class="toolbar"><h2 style="margin-right:auto">Hydrograph</h2>
        <div class="seg" id="f-units"><button data-v="m³/s">m³/s</button><button data-v="mm/day">mm/day</button></div>
        <div class="seg" id="f-step"><button data-v="Daily">Daily</button><button data-v="Monthly">Monthly</button><button data-v="Yearly">Yearly</button></div>
        <label class="check" style="font-size:13px"><input type="checkbox" id="f-model" ${opts.model ? "checked" : ""}> LSTM model flow</label></div>
      <div class="chart" id="f-hydro" style="height:430px"><div class="muted" style="padding:120px;text-align:center">Loading daily data…</div></div>
      <div class="sub">Rain hangs from the top, flow sits below. Drag the bar at the bottom or scroll on the chart to zoom. Gaps = no observed data.</div>
    </section>
    <div class="grid3" id="s-season">
      <section class="card"><h2>Flow duration curve</h2><div class="chart" id="f-fdc" style="height:260px"></div><div class="sub">Left = rare floods, right = dry-season low flows. A steep curve means a flashy river.</div></section>
      <section class="card"><h2>Seasonal pattern</h2><div class="chart" id="f-season" style="height:260px"></div><div class="sub">Average of each calendar month over 1980–2020.</div></section>
      <section class="card"><h2>Water balance by year</h2><div class="chart" id="f-wb" style="height:260px"></div><div class="sub">Rain vs observed runoff (mm/year). Years with less than 80% data are left out. Hover for the runoff ratio.</div></section>
    </div>
    <div class="grid3">
      <section class="card" id="s-sig"><h2>Hydrological signatures</h2><div class="sig">${SIGS.map(([k, note]) => { const v = val(k, id); return `<div title="${esc(D.cat[k]?.desc || "")}">${esc(label(k))}<br><b>${fmt(v, k)}</b> ${esc(unit(k))}<div class="r">${esc(share(k, v) || note)}</div></div>`; }).join("")}</div>
        <div class="sub">From observed flow. Blank when the record is too short.</div></section>
      <section class="card" id="s-land"><h2>Landscape</h2><div style="font-size:13px">Land cover</div>${landBar(id)}
        <div class="sig" style="margin-top:6px">${["elev_mean", "slope_mean", "soil_depth", "hsg_major", "geol_class_1st", "num_dams", "reservoir_index", "pop_density_2020"].map((k) => `<div title="${esc(D.cat[k]?.desc || "")}">${esc(label(k))}<br><b>${esc(fmt(val(k, id), k))}</b> ${typeof val(k, id) === "number" ? esc(unit(k)) : ""}</div>`).join("")}</div></section>
      <section class="card" id="s-qual"><h2>Data quality</h2><div style="font-size:13px">Days with observed flow, each year 1980–2020</div><div class="chart" id="f-av" style="height:90px"></div>
        <div id="f-skill" class="sig"></div><div class="sub">Dark = almost complete year, pale = mostly missing, grey = no data.</div></section>
    </div>
    <section class="card" id="s-wx"><div class="toolbar"><h2 style="margin-right:auto">Weather, monthly means</h2><div class="chips" id="f-wxvars"></div></div><div class="chart" id="f-wx" style="height:360px"></div></section>
    <section class="card" id="s-att"><div class="toolbar"><h2 style="margin-right:auto">All attributes</h2><input type="search" id="f-attq" placeholder="Search attributes" style="height:32px;border:1px solid #d9dee6;border-radius:8px;padding:0 10px;width:260px"></div><div class="scrollbox" id="f-att"></div></section>
    <section class="card" id="s-dl"><div class="toolbar"><h2 style="margin-right:auto">Download</h2>
      <button class="btn primary small" id="dl-daily">Daily flow and rain (CSV)</button><button class="btn small" id="dl-wx">Monthly weather (CSV)</button>
      <button class="btn small" id="dl-att">Attributes (CSV)</button><button class="btn small" id="dl-geo">Boundary (GeoJSON)</button></div>
      <div class="sub">${esc(D.meta.credit)}</div></section>
  </div>`;

  p.querySelector("#f-back").onclick = () => { S.view = "catchments"; emit("view"); };
  p.querySelector("#f-cmp").onclick = () => { if (!toggleCompare(id)) alert("Compare holds up to 8 catchments. Remove one first."); else showFull(id); };
  p.querySelectorAll("[data-goto]").forEach((b) => (b.onclick = () => { S.sel = b.dataset.goto; emit("select"); showFull(S.sel); }));
  p.querySelectorAll(".secnav a").forEach((a) => (a.onclick = (e) => { e.preventDefault(); p.querySelector(a.getAttribute("href")).scrollIntoView({ behavior: "smooth", block: "start" }); }));
  renderAttTable(id, "");
  p.querySelector("#f-attq").oninput = (e) => renderAttTable(id, e.target.value);
  availabilityStrip(p.querySelector("#f-av"), (D.seasonal[id] && D.seasonal[id].av) || []);

  const ts = await loadTS(id);
  if (!ts || S.sel !== id || page().hidden) return;
  const a = area(id);
  const drawHydro = () => {
    p.querySelectorAll("#f-units button").forEach((b) => b.classList.toggle("on", b.dataset.v === opts.units));
    p.querySelectorAll("#f-step button").forEach((b) => b.classList.toggle("on", b.dataset.v === opts.step));
    let obs = ts.obs, lstm = ts.lstm;
    if (opts.units === "mm/day") { obs = toMM(obs, a) || obs; lstm = toMM(lstm, a) || lstm; }
    const O = aggregate(ts.t, obs, opts.step, "mean", 0.5), L = aggregate(ts.t, lstm, opts.step), R = ts.prcp ? aggregate(ts.t, ts.prcp, opts.step, "sum") : null;
    const end = O.t[O.t.length - 1], start = opts.step === "Daily" ? end - 10 * 365.25 * 864e5 : O.t[0];
    hydrograph(p.querySelector("#f-hydro"), { t: O.t, obs: O.v, lstm: opts.model ? L.v : null, rain: R ? R.v : null, unitFlow: opts.units, unitRain: { Daily: "mm/day", Monthly: "mm/month", Yearly: "mm/year" }[opts.step], start, end });
  };
  p.querySelectorAll("#f-units button").forEach((b) => (b.onclick = () => { opts.units = b.dataset.v; drawHydro(); }));
  p.querySelectorAll("#f-step button").forEach((b) => (b.onclick = () => { opts.step = b.dataset.v; drawHydro(); }));
  p.querySelector("#f-model").onchange = (e) => { opts.model = e.target.checked; drawHydro(); };
  drawHydro();

  const hasObs = ts.obs.some((x) => x !== null);
  fdcChart(p.querySelector("#f-fdc"), { obs: hasObs ? ts.obs : null, lstm: ts.lstm, unitFlow: "m³/s" });
  const k = a > 0 ? 86.4 / a : null, mm = (arr) => (k ? arr.map((v) => (v === null ? null : v * k)) : null);
  seasonalChart(p.querySelector("#f-season"), { rain: ts.prcp ? monthlyMean(ts.t, ts.prcp) : null, obs: hasObs ? mm(monthlyMean(ts.t, ts.obs)) : null, lstm: mm(monthlyMean(ts.t, ts.lstm)), unitFlow: "mm/day" });
  if (ts.prcp && k) {
    const R = aggregate(ts.t, ts.prcp, "Yearly", "sum", 0.8), Q = aggregate(ts.t, mm(ts.obs), "Yearly", "sum", 0.8);
    waterBalance(p.querySelector("#f-wb"), { years: R.t.map((t) => new Date(t).getUTCFullYear()), rain: R.v.map((v) => (v === null ? null : Math.round(v))), runoff: Q.v.map((v) => (v === null ? null : Math.round(v))) });
  } else p.querySelector("#f-wb").innerHTML = '<div class="muted" style="padding:40px;text-align:center">Needs rainfall and catchment area.</div>';
  const sk = hasObs ? skill(ts.obs, ts.lstm) : null;
  p.querySelector("#f-skill").innerHTML = sk
    ? `<div>LSTM vs observed, NSE<br><b>${sk.nse.toFixed(2)}</b><div class="r">1 = perfect, below 0 = poor</div></div><div>LSTM vs observed, KGE<br><b>${sk.kge.toFixed(2)}</b><div class="r">over ${sk.n.toLocaleString()} days with both</div></div>`
    : `<div style="grid-column:span 2">Too little observed flow to check the LSTM model here.</div>`;

  // weather
  const wm = ts.wm || {}, wvars = D.meta.weather.filter((w) => wm[w.key]);
  const drawWx = () => {
    const chosen = wvars.filter((w) => opts.weather.includes(w.key));
    p.querySelector("#f-wxvars").innerHTML = wvars.map((w) => `<button class="chip ${opts.weather.includes(w.key) ? "on" : ""}" data-w="${w.key}">${esc(w.label)}</button>`).join("");
    p.querySelectorAll("#f-wxvars .chip").forEach((c) => (c.onclick = () => { const w = c.dataset.w; opts.weather = opts.weather.includes(w) ? opts.weather.filter((x) => x !== w) : [...opts.weather, w].slice(-5); drawWx(); }));
    const el = p.querySelector("#f-wx");
    if (!chosen.length) { el.style.height = "60px"; el.innerHTML = '<div class="muted" style="padding:20px">Pick one or more variables above.</div>'; return; }
    el.style.height = 80 + 120 * chosen.length + "px";
    const n = wm[chosen[0].key].length, t = Array.from({ length: n }, (_, i) => Date.UTC(1980 + Math.floor(i / 12), i % 12, 1));
    smallMultiples(el, { t, vars: chosen.map((w) => ({ name: `${w.label} (${w.unit})`, data: wm[w.key] })) });
  };
  if (wvars.length) drawWx(); else p.querySelector("#f-wx").innerHTML = '<div class="muted" style="padding:20px">No weather file for this catchment.</div>';

  // downloads
  p.querySelector("#dl-daily").onclick = () => {
    const rows = ["Date,Observed flow (m3/s),LSTM model flow (m3/s),Rainfall (mm/day)"];
    for (let i = 0; i < ts.t.length; i++) rows.push([new Date(ts.t[i]).toISOString().slice(0, 10), ts.obs[i], ts.lstm[i], ts.prcp ? ts.prcp[i] : null].map(csvCell).join(","));
    download(`CAMELS-IND ${id} daily flow and rain.csv`, rows.join("\n"));
  };
  p.querySelector("#dl-wx").onclick = () => {
    if (!wvars.length) return;
    const rows = [["Month", ...wvars.map((w) => `${w.label} (${w.unit})`)].map(csvCell).join(",")];
    const n = wm[wvars[0].key].length;
    for (let i = 0; i < n; i++) rows.push([`${1980 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`, ...wvars.map((w) => wm[w.key][i])].map(csvCell).join(","));
    download(`CAMELS-IND ${id} monthly weather.csv`, rows.join("\n"));
  };
  p.querySelector("#dl-att").onclick = () => {
    const rows = ["Group,Attribute,Value,Unit,Column in file"];
    D.meta.catalog.forEach((c) => rows.push([c.group, c.label, val(c.key, id), c.unit, c.key].map(csvCell).join(",")));
    download(`CAMELS-IND ${id} attributes.csv`, rows.join("\n"));
  };
  p.querySelector("#dl-geo").onclick = () => download(`CAMELS-IND ${id} boundary.geojson`, JSON.stringify({ type: "FeatureCollection", features: [D.shape[id]] }), "application/geo+json");
}

function renderAttTable(id, q) {
  q = q.trim().toLowerCase();
  let html = '<table class="tbl"><thead><tr><th>Attribute</th><th style="text-align:right">Value</th><th>Unit</th><th>Compared with all catchments</th></tr></thead><tbody>';
  for (const g of D.meta.groups) {
    const items = D.meta.catalog.filter((c) => c.group === g && (!q || (c.label + " " + c.desc + " " + c.key).toLowerCase().includes(q)));
    if (!items.length) continue;
    html += `<tr class="grp"><td colspan="4">${esc(g)}</td></tr>`;
    html += items.map((c) => { const v = val(c.key, id); return `<tr title="${esc(c.desc)} · column: ${c.key}"><td>${esc(c.label)}</td><td class="num">${esc(fmt(v, c.key))}</td><td class="muted">${typeof v === "number" ? esc(c.unit) : ""}</td><td class="muted">${esc(c.type === "number" ? share(c.key, v) : "")}</td></tr>`; }).join("");
  }
  page().querySelector("#f-att").innerHTML = html + "</tbody></table>";
}

export function hideFull() { const p = page(); p.hidden = true; p.innerHTML = ""; }
