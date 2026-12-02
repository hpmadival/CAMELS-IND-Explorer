// Loads the prepared data files and offers small helpers used across the app.

export const PALETTE = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
export const OTHER = "#a3a9b3";
// One colour per CWC basin (15), soft enough to sit under gauge dots.
export const BASIN_COLORS = { "03": "#4e79a7", "04": "#f28e2b", "05": "#59a14f", "06": "#b07aa1", "07": "#edc948", "08": "#76b7b2",
  "09": "#e15759", "10": "#9c755f", "11": "#ff9da7", "12": "#86bcb6", "13": "#d37295", "14": "#a0cbe8", "15": "#8cd17d", "16": "#ffbe7d", "17": "#bab0ac" };
export const SEQ = ["#e3eefb", "#c4daf5", "#9cc2ee", "#74a8e6", "#4f8ddc", "#2f72c8", "#1f5aa8", "#154585", "#0b3d7a"];
export const OBS = "#2a78d6", MODEL = "#eb6834", RAIN = "#8db9ea", SEL = "#eb6834";
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const LAND = [
  ["trees_frac", "Forest", "#1baf7a"], ["crops_frac", "Cropland", "#eda100"], ["range_frac", "Rangeland", "#c9b37a"],
  ["built_area_frac", "Built-up", "#6b7280"], ["water_frac", "Water", "#2a78d6"], ["bare_frac", "Bare", "#d8c8b8"],
  ["flooded_veg_frac", "Flooded vegetation", "#6250d6"],
];

export const D = { meta: null, ids: [], cols: {}, idx: {}, cat: {}, geo: null, basinsGeo: null, net: {}, seasonal: {}, ts: new Map() };

export async function loadCore(base = "data/") {
  const get = (f) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
  const [meta, att, geo, basins, net, seasonal] = await Promise.all([
    get("meta.json"), get("attributes.json"), get("catchments.geojson"), get("basins.geojson"), get("network.json"), get("seasonal.json"),
  ]);
  D.meta = meta; D.ids = att.ids; D.cols = att.cols; D.geo = geo; D.basinsGeo = basins; D.net = net; D.seasonal = seasonal;
  D.ids.forEach((id, i) => (D.idx[id] = i));
  D.basins = {};
  meta.basins.forEach((b) => (D.basins[b.code] = b));
  D.cols.basin_name = D.ids.map((id) => (D.basins[id.slice(0, 2)] ? D.basins[id.slice(0, 2)].name : null));
  meta.catalog.unshift({ key: "basin_name", group: "Location and names", type: "text", label: "CWC basin", unit: "", desc: "The CWC river basin the catchment belongs to (15 basins)" });
  meta.catalog.forEach((c) => (D.cat[c.key] = c));
  D.basins = {};
  meta.basins.forEach((b) => (D.basins[b.code] = b));
  D.shape = {};
  geo.features.forEach((f) => (D.shape[f.properties.id] = f));
  D.basinShape = {};
  basins.features.forEach((f) => (D.basinShape[f.properties.code] = f));
}

export async function loadTS(id) {
  if (D.ts.has(id)) return D.ts.get(id);
  const p = fetch(`data/ts/${id}.json`).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (!j) return null;
    const n = j.obs.length, t0 = Date.parse(j.start + "T00:00:00Z");
    j.t = new Float64Array(n);
    for (let i = 0; i < n; i++) j.t[i] = t0 + i * 864e5;
    return j;
  }).catch(() => null);
  D.ts.set(id, p);
  if (D.ts.size > 40) D.ts.delete(D.ts.keys().next().value);
  return p;
}

export const val = (key, id) => { const c = D.cols[key]; return c ? c[D.idx[id]] : null; };
export const label = (key) => (D.cat[key] ? D.cat[key].label : key);
export const unit = (key) => (D.cat[key] ? D.cat[key].unit : "");
export const isText = (key) => D.cat[key] && D.cat[key].type === "text";
export const area = (id) => { const a = val("cwc_area", id); return a > 0 ? a : (val("ghi_area", id) || val("poly_area", id)); };
export const siteName = (id) => tidy(val("cwc_site_name", id) || id);
export const river = (id) => tidy(val("cwc_river", id) || "");
export const basinOf = (id) => id.slice(0, 2);
export const basinName = (code) => (D.basins[code] ? D.basins[code].name : code);
export const title = (id) => `${siteName(id)}${river(id) ? ", " + river(id) : ""}`;

export function tidy(s) {
  if (!s) return "";
  s = String(s).replace(/\s+/g, " ").trim();
  if (s === s.toUpperCase() || s === s.toLowerCase()) s = s.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase());
  return s.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export function fmt(v, key) {
  if (v === null || v === undefined || (typeof v === "number" && !isFinite(v))) return "–";
  if (typeof v === "string") return tidy(v);
  const u = key ? unit(key) : "";
  if (u === "year") return String(Math.round(v));
  const a = Math.abs(v);
  if (a >= 10000) return Math.round(v).toLocaleString("en-IN");
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  if (a >= 1) return v.toFixed(2);
  if (a === 0) return "0";
  return v.toPrecision(2);
}

export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const p = (sorted.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
}

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex([r, g, b]) { return "#" + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join(""); }
export function rampColor(t) {
  t = Math.max(0, Math.min(1, t));
  const p = t * (SEQ.length - 1), i = Math.floor(p), f = p - i;
  if (i >= SEQ.length - 1) return SEQ[SEQ.length - 1];
  const a = hexToRgb(SEQ[i]), b = hexToRgb(SEQ[i + 1]);
  return rgbToHex(a.map((x, k) => x + (b[k] - x) * f));
}

// Build a colour scale for an attribute: numbers get a light->dark blue ramp, text gets fixed categorical colours.
export function makeScale(key, useLog) {
  const raw = D.cols[key] || [];
  if (key === "basin_name") {
    const byName = {};
    D.meta.basins.forEach((b) => (byName[b.name] = BASIN_COLORS[b.code] || OTHER));
    return { type: "cat", cats: D.meta.basins.map((b) => b.name), colors: D.meta.basins.map((b) => BASIN_COLORS[b.code]), hasOther: false, color: (v) => (v ? byName[v] || OTHER : null) };
  }
  if (isText(key)) {
    const counts = {};
    raw.forEach((v) => { if (v) counts[tidy(v)] = (counts[tidy(v)] || 0) + 1; });
    const cats = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
    const top = cats.slice(0, 7), map = {};
    top.forEach((c, i) => (map[c] = PALETTE[i]));
    return { type: "cat", cats: top, colors: top.map((_, i) => PALETTE[i]), hasOther: cats.length > 7, color: (v) => (v ? map[tidy(v)] || OTHER : null) };
  }
  const nums = raw.filter((v) => v !== null && isFinite(v)).sort((a, b) => a - b);
  const canLog = nums.length && nums[0] > 0;
  const logOn = useLog && canLog;
  const tr = (v) => (logOn ? Math.log10(v) : v);
  let lo = quantile(nums, 0.02), hi = quantile(nums, 0.98);
  if (!(hi > lo)) { lo = nums[0]; hi = nums[nums.length - 1]; }
  const a = tr(lo), b = tr(hi);
  return {
    type: "num", lo, hi, log: logOn, canLog,
    color: (v) => (v === null || v === undefined || !isFinite(v) ? null : rampColor(b > a ? (tr(v) - a) / (b - a) : 0.5)),
  };
}

export function download(name, text, type = "text/csv") {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const csvCell = (v) => (v === null || v === undefined ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
