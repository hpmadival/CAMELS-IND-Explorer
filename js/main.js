// Starts the app and connects the pieces.
import { D, loadCore, esc } from "./data.js";
import { S, on, emit, refreshPass, loadHash, addFilter, saveHash } from "./state.js";
import { initMap, paint, highlight, setLayers, setBasemap, resize, zoomToBasin, zoomToCatchment, zoomAll } from "./map.js";
import { initSidebar, renderLegend, renderFilters, syncSeg } from "./sidebar.js";
import { showCatchment, showBasin, closePanel } from "./panel.js";
import { showFull, hideFull } from "./full.js";
import { showCompare, hideCompare } from "./compare.js";
import { initSearch } from "./search.js";
import { showAnalysis, hideAnalysis } from "./analysis.js";

const $ = (id) => document.getElementById(id);

function applyView() {
  document.querySelectorAll(".view-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === (S.view === "full" ? "catchments" : S.view)));
  if (S.view !== "full") hideFull();
  if (S.view !== "compare") hideCompare();
  if (S.view !== "attributes") hideAnalysis();
  if (S.view === "attributes") { showAnalysis(); return; }
  if (S.view === "full" && S.sel) { showFull(S.sel); return; }
  if (S.view === "full") S.view = "catchments";
  if (S.view === "compare") { showCompare(); return; }
  $("map-note").textContent = S.view === "basins" || S.display === "basin" ? "Basins coloured by the average of their catchments · click a basin for its summary, or a gauge dot for its data" : "Click a catchment to see its data · smaller catchments are drawn on top";
  setLayers(); paint(); renderLegend(); highlight();
  if (S.view === "basins") { if (S.basin) showBasin(S.basin); else closePanel(); }
  else if (S.sel) showCatchment(S.sel); else closePanel();
  requestAnimationFrame(resize);
}

function about() {
  const m = D.meta;
  $("about-body").innerHTML = `
    <p>A quick way to explore <b>CAMELS-IND</b>: daily streamflow, catchment-average weather and about 200 catchment attributes for
    <b>${m.n} river catchments in Peninsular India, 1980–2020</b>, including LSTM-model streamflow for every catchment.</p>
    <h3>How to use it</h3>
    <p><b>Map:</b> basins are coloured by the average of their catchments; switch to <i>Catchments</i> or <i>Gauges</i> to colour each catchment. Choose any attribute in the left panel. Click a catchment or gauge for its summary, then <i>Open full analysis</i> for everything about it.<br>
    <b>Filter:</b> drag across a histogram to keep only catchments in that range. The map and the other histograms update straight away. Click a histogram once to clear it.<br>
    <b>Basins:</b> switch to <i>Basins</i> to see each CWC basin, its main river from upstream to downstream, and how it differs from the rest.<br>
    <b>Attributes:</b> scatter plots, distributions, a correlation matrix and a sortable table across all catchments (or only the ones left after your filters).<br>
    <b>Compare:</b> add up to 8 catchments and see them on the same charts.<br>
    The address bar always holds your current view, so you can copy it and share it.</p>
    <h3>Please cite the data</h3><p>${esc(m.credit)}</p>
    <h3>Other map layers</h3><p>River network and state boundaries: supplied by the app author from public Indian sources, simplified for the web.
    Base maps: Esri (Light Gray Canvas, World Topographic Map, World Imagery). Map drawing: MapLibre GL JS. Charts: Apache ECharts.</p>
    <p class="muted">Data prepared on ${esc(m.built)}. This explorer is an independent tool and is not made by the CAMELS-IND authors.</p>`;
  $("about").hidden = false;
}

async function start() {
  try { await loadCore(); }
  catch (e) { $("loading").innerHTML = `Could not load the data files (${esc(e.message)}).<br>If you opened index.html directly, run a small web server instead — see the README.`; return; }
  loadHash();
  if (!S.filters.length) ["p_mean", "bfi", "flow_availability"].forEach(addFilter);
  refreshPass();

  // order matters: the filter result must be ready before the panels redraw
  on("filters", () => { refreshPass(); paint(); if (S.view === "attributes") showAnalysis(); });
  on("filtersLive", () => { refreshPass(); paint(); });

  await initMap();
  $("loading").hidden = true;
  initSidebar();
  initSearch();
  setBasemap();

  on("color", () => { paint(); renderLegend(); });
  on("display", () => { setLayers(); paint(); renderLegend(); $("map-note").textContent = S.display === "basin" ? "Basins coloured by the average of their catchments · click a basin for its summary, or a gauge dot for its data" : "Click a catchment to see its data · smaller catchments are drawn on top"; });
  on("layers", setLayers);
  on("basemap", () => { setBasemap(); syncSeg(); });
  on("select", () => {
    highlight();
    if (S.view === "full" && S.sel) return;
    if (S.view === "catchments") { if (S.sel) showCatchment(S.sel); else closePanel(); requestAnimationFrame(resize); }
  });
  on("basin", () => {
    highlight();
    if (S.basin) { if (S.view !== "basins") { S.view = "basins"; applyView(); } else showBasin(S.basin); requestAnimationFrame(() => zoomToBasin(S.basin)); }
    else { closePanel(); zoomAll(); }
    requestAnimationFrame(resize);
  });
  on("view", applyView);
  on("compare", () => {
    $("cmp-count").textContent = S.cmp.length;
    if (S.view === "compare") showCompare();
  });

  document.querySelectorAll(".view-btn").forEach((b) => (b.onclick = () => {
    S.view = b.dataset.view;
    if (S.view === "catchments") S.basin = null;
    applyView(); saveHash();
  }));
  $("brand").onclick = (e) => { e.preventDefault(); S.view = "catchments"; S.sel = null; S.basin = null; applyView(); zoomAll(); saveHash(); };
  $("about-btn").onclick = about;
  $("cmp-count").textContent = S.cmp.length;

  applyView();
  if (S.sel && S.view === "catchments") zoomToCatchment(S.sel);
  if (S.basin && S.view === "basins") zoomToBasin(S.basin);
  saveHash();
}

// a link pasted or edited by hand (the app itself never fires this)
window.addEventListener("hashchange", () => location.reload());

start();
