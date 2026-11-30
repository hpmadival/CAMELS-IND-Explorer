// The map: catchment polygons, basins, rivers, states, gauges, base maps.
import { D, makeScale, val, title, basinName, fmt, label, unit, isText, tidy, SEL, esc } from "./data.js";
import { S, emit, passes } from "./state.js";

export let map = null;
let scale = null;
const tip = () => document.getElementById("tip");

const BASEMAPS = {
  light: { tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"], attr: "Tiles © Esri — Esri, HERE, Garmin, FAO, NOAA, USGS" },
  terrain: { tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"], attr: "Tiles © Esri — Esri, HERE, Garmin, FAO, NOAA, USGS" },
  satellite: { tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], attr: "Imagery © Esri, Maxar, Earthstar Geographics" },
};

function gaugeGeo() {
  return {
    type: "FeatureCollection",
    features: D.ids.map((id) => {
      const lat = val("cwc_lat", id) ?? val("ghi_lat", id), lon = val("cwc_lon", id) ?? val("ghi_lon", id);
      return lat === null || lon === null ? null : { type: "Feature", id: +id, properties: { id }, geometry: { type: "Point", coordinates: [lon, lat] } };
    }).filter(Boolean),
  };
}

export function initMap() {
  const sources = { catchments: { type: "geojson", data: D.geo }, basins: { type: "geojson", data: D.basinsGeo }, gauges: { type: "geojson", data: gaugeGeo() },
    states: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    riversMajor: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
    riversMinor: { type: "geojson", data: { type: "FeatureCollection", features: [] } } };
  const layers = [{ id: "bg", type: "background", paint: { "background-color": "#eef2f6" } }];
  for (const [k, b] of Object.entries(BASEMAPS)) {
    sources["bm-" + k] = { type: "raster", tiles: b.tiles, tileSize: 256, attribution: b.attr, maxzoom: 16 };
    layers.push({ id: "bm-" + k, type: "raster", source: "bm-" + k, layout: { visibility: k === S.basemap ? "visible" : "none" }, paint: { "raster-opacity": k === "light" ? 1 : 0.9 } });
  }
  layers.push(
    { id: "basins-fill", type: "fill", source: "basins", layout: { visibility: "none" }, paint: { "fill-color": ["coalesce", ["feature-state", "c"], "#d7dce3"], "fill-opacity": 0.85 } },
    { id: "catch-fill", type: "fill", source: "catchments", paint: { "fill-color": ["coalesce", ["feature-state", "c"], "#cfd5dd"], "fill-opacity": ["case", ["boolean", ["feature-state", "on"], true], 0.78, 0.04] } },
    { id: "catch-line", type: "line", source: "catchments", paint: { "line-color": "#ffffff", "line-opacity": ["case", ["boolean", ["feature-state", "on"], true], 0.45, 0.15], "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.2, 7, 0.5, 10, 1] } },
    { id: "states-line", type: "line", source: "states", layout: { visibility: "none" }, paint: { "line-color": "#8a6d9e", "line-width": 1, "line-dasharray": [3, 2] } },
    { id: "basins-line", type: "line", source: "basins", paint: { "line-color": "#4b5260", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 1, 9, 2.2], "line-opacity": 0.75 } },
    { id: "rivers-minor", type: "line", source: "riversMinor", minzoom: 8, paint: { "line-color": "#7fb0e4", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.4, 11, 1], "line-opacity": 0.55 } },
    { id: "rivers-major", type: "line", source: "riversMajor", paint: { "line-color": "#5a9be3", "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 8, 1.2, 11, 2.2], "line-opacity": 0.6 } },
    { id: "catch-up", type: "line", source: "catchments", filter: ["in", ["get", "id"], ["literal", []]], paint: { "line-color": "#1f2328", "line-width": 1.4, "line-dasharray": [2, 1.5] } },
    { id: "basin-sel", type: "line", source: "basins", filter: ["==", ["get", "code"], ""], paint: { "line-color": SEL, "line-width": 3.5 } },
    { id: "catch-sel", type: "line", source: "catchments", filter: ["==", ["get", "id"], ""], paint: { "line-color": SEL, "line-width": 3.2 } },
    { id: "gauges", type: "circle", source: "gauges", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 1.8, 7, 3.2, 10, 5.5],
      "circle-color": ["coalesce", ["feature-state", "c"], "#2b3440"],
      "circle-stroke-color": "#ffffff", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 4, 0.5, 8, 1],
      "circle-opacity": ["case", ["boolean", ["feature-state", "on"], true], 1, 0.15], "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "on"], true], 1, 0.15] } },
    { id: "gauge-sel", type: "circle", source: "gauges", filter: ["==", ["get", "id"], ""], paint: { "circle-radius": 7, "circle-color": SEL, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } },
  );
  map = new maplibregl.Map({
    container: "map", style: { version: 8, sources, layers }, bounds: [[68, 8], [90, 24.5]], fitBoundsOptions: { padding: 20 },
    attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, maxZoom: 13, minZoom: 3,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 110 }), "bottom-right");
  // Start as soon as our own layers exist; do not wait for background map tiles (slow networks).
  return new Promise((res) => {
    let done = false;
    const go = () => { if (done || !map.getSource("catchments") || !map.getLayer("gauges")) return; done = true; wire(); res(); };
    map.on("styledata", go);
    map.on("load", go);
    const poll = setInterval(() => { go(); if (done) clearInterval(poll); }, 60);
  });
}

async function loadLayer(src, file) {
  if (loadLayer[src]) return;
  loadLayer[src] = true;
  try { const j = await (await fetch("layers/" + file)).json(); map.getSource(src).setData(j); } catch (e) { loadLayer[src] = false; }
}

export function setLayers() {
  const L = S.layers, vis = (on) => (on ? "visible" : "none");
  const basinMode = S.display === "basin" || S.view === "basins";
  map.setLayoutProperty("catch-fill", "visibility", vis(L.catchments && S.display === "polygons" && S.view !== "basins"));
  map.setLayoutProperty("catch-line", "visibility", vis(L.catchments && !basinMode));
  map.setLayoutProperty("gauges", "visibility", vis(L.gauges || S.display === "gauges"));
  map.setLayoutProperty("basins-line", "visibility", vis(L.basins || basinMode));
  map.setLayoutProperty("basins-fill", "visibility", vis(basinMode));
  map.setLayoutProperty("rivers-major", "visibility", vis(L.rivers));
  map.setLayoutProperty("rivers-minor", "visibility", vis(L.rivers));
  map.setLayoutProperty("states-line", "visibility", vis(L.states));
  map.setPaintProperty("gauges", "circle-radius", S.display === "gauges" && !basinMode
    ? ["interpolate", ["linear"], ["zoom"], 4, 4, 7, 6.5, 10, 9] : ["interpolate", ["linear"], ["zoom"], 4, 1.8, 7, 3.2, 10, 5.5]);
  if (L.rivers) { loadLayer("riversMajor", "rivers_major.geojson"); loadLayer("riversMinor", "rivers_minor.geojson"); }
  if (L.states) loadLayer("states", "states.geojson");
}

export function setBasemap() {
  for (const k of Object.keys(BASEMAPS)) map.setLayoutProperty("bm-" + k, "visibility", k === S.basemap ? "visible" : "none");
}

export function currentScale() { return scale; }

// Colour every catchment, gauge and basin for the chosen attribute and filters.
export function paint() {
  scale = makeScale(S.colorBy, S.log);
  const col = D.cols[S.colorBy] || [];
  D.ids.forEach((id, i) => {
    const c = scale.color(col[i]) || "#cfd5dd";
    const on = !S.pass || S.pass[i] === 1;
    map.setFeatureState({ source: "catchments", id: +id }, { c, on });
    map.setFeatureState({ source: "gauges", id: +id }, { c: S.display === "gauges" ? c : "#2b3440", on });
  });
  // basin average: area-weighted mean (numbers) or most common value (text) of the catchments shown
  for (const b of D.meta.basins) {
    let num = 0, den = 0; const counts = {};
    D.ids.forEach((id, i) => {
      if (id.slice(0, 2) !== b.code || (S.pass && !S.pass[i])) return;
      const v = col[i]; if (v === null || v === undefined) return;
      if (scale.type === "cat") counts[tidy(v)] = (counts[tidy(v)] || 0) + 1;
      else { const w = val("poly_area", id) || 1; num += v * w; den += w; }
    });
    let c = null;
    if (scale.type === "cat") { const top = Object.keys(counts).sort((a, z) => counts[z] - counts[a])[0]; c = top ? scale.color(top) : null; b._avg = top || null; }
    else { b._avg = den ? num / den : null; c = den ? scale.color(num / den) : null; }
    map.setFeatureState({ source: "basins", id: +b.code }, { c: c || "#e1e5ea" });
  }
}

export function highlight() {
  const id = S.sel || "";
  map.setFilter("catch-sel", ["==", ["get", "id"], id]);
  map.setFilter("gauge-sel", ["==", ["get", "id"], id]);
  map.setFilter("catch-up", ["in", ["get", "id"], ["literal", id && D.net[id] ? D.net[id].up : []]]);
  map.setFilter("basin-sel", ["==", ["get", "code"], S.basin || ""]);
}

function bboxOf(geom) {
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  const walk = (c) => { if (typeof c[0] === "number") { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); } else c.forEach(walk); };
  walk(geom.coordinates);
  return [[x0, y0], [x1, y1]];
}
export function zoomToCatchment(id) {
  map.resize();
  const f = D.shape[id];
  if (f) map.fitBounds(bboxOf(f.geometry), { padding: { top: 60, bottom: 60, left: 60, right: 60 }, maxZoom: 10, duration: 700 });
}
export function zoomToBasin(code) {
  map.resize();
  const f = D.basinShape[code];
  if (f) map.fitBounds(bboxOf(f.geometry), { padding: 40, duration: 700 });
}
export function zoomAll() { map.fitBounds([[68, 8], [90, 24.5]], { padding: 20, duration: 600 }); }
export const resize = () => map && map.resize();

function valueLine(v) {
  const k = S.colorBy, u = unit(k);
  return `${esc(label(k))}: <b style="display:inline">${esc(fmt(v, k))}</b>${u && !isText(k) && v !== null ? " " + esc(u) : ""}`;
}

function wire() {
  const t = tip();
  const pickCatch = (pt) => {
    const fs = map.queryRenderedFeatures(pt, { layers: ["catch-fill", "catch-line"].filter((l) => map.getLayoutProperty(l, "visibility") !== "none") });
    if (!fs.length) return null;
    fs.sort((a, b) => a.properties.a - b.properties.a);
    return fs[0].properties.id;
  };
  const pickGauge = (pt) => {
    if (map.getLayoutProperty("gauges", "visibility") === "none") return null;
    const fs = map.queryRenderedFeatures([[pt.x - 5, pt.y - 5], [pt.x + 5, pt.y + 5]], { layers: ["gauges"] });
    return fs.length ? fs[0].properties.id : null;
  };
  const pickBasin = (pt) => { const fs = map.queryRenderedFeatures(pt, { layers: ["basins-fill"] }); return fs.length ? fs[0].properties.code : null; };
  const basinMode = () => S.display === "basin" || S.view === "basins";

  map.on("mousemove", (e) => {
    let html = null;
    const gHover = basinMode() ? pickGauge(e.point) : null;
    if (gHover) html = `<b>${esc(title(gHover))}</b>Gauge ${gHover} · ${esc(basinName(gHover.slice(0, 2)))}<br>${valueLine(val(S.colorBy, gHover))}`;
    else if (basinMode()) {
      const code = pickBasin(e.point);
      if (code) { const b = D.basins[code]; html = `<b>${esc(b.name)} basin</b>${b.n} gauges<br>${valueLine(b._avg)} <span style="color:#6b7280">(average)</span>`; }
    } else {
      const id = pickGauge(e.point) || pickCatch(e.point);
      if (id) html = `<b>${esc(title(id))}</b>Gauge ${id} · ${esc(basinName(id.slice(0, 2)))}<br>${valueLine(val(S.colorBy, id))}${passes(id) ? "" : '<br><span style="color:#6b7280">Hidden by filters</span>'}`;
    }
    map.getCanvas().style.cursor = html ? "pointer" : "";
    if (!html) { t.hidden = true; return; }
    t.innerHTML = html; t.hidden = false;
    const r = map.getContainer().getBoundingClientRect();
    t.style.left = Math.min(r.left + e.point.x + 14, window.innerWidth - 290) + "px";
    t.style.top = r.top + e.point.y + 14 + "px";
  });
  map.on("mouseout", () => (t.hidden = true));
  map.on("click", (e) => {
    t.hidden = true;
    if (basinMode()) {
      const gid = pickGauge(e.point);
      if (gid) { S.sel = gid; S.basin = null; if (S.view !== "catchments") { S.view = "catchments"; emit("view"); } emit("select"); return; }
      const code = pickBasin(e.point);
      if (code) { S.basin = code; S.sel = null; if (S.view !== "basins") S.view = "basins"; emit("basin"); }
      return;
    }
    const id = pickGauge(e.point) || pickCatch(e.point);
    if (id) { S.sel = id; S.basin = null; emit("select"); }
  });
}
