// One place for what the user has chosen. Other modules listen for changes.
import { D, isText, tidy } from "./data.js";

export const S = {
  view: "catchments",            // catchments | basins | compare | full
  colorBy: "aridity_p_pet",
  log: false,
  display: "basin",              // basin | polygons | gauges  (basin colour map is the default)
  filters: [],                   // {key, lo, hi} for numbers, {key, cats:Set} for text
  basins: new Set(),             // basin codes chosen with chips (empty = all)
  sel: null,                     // selected catchment id
  basin: null,                   // selected basin code
  cmp: [],                       // catchments in Compare (max 8)
  layers: { catchments: true, gauges: true, basins: true, rivers: false, states: false },
  basemap: "light",
  pass: null,                    // Uint8Array: 1 if catchment passes all filters
};

const listeners = {};
export const on = (evt, fn) => (listeners[evt] = listeners[evt] || []).push(fn);
export const emit = (evt, arg) => { (listeners[evt] || []).forEach((fn) => fn(arg)); saveHash(); };

function passOne(f, i) {
  const v = D.cols[f.key][i];
  if (f.cats) return f.cats.size === 0 || (v !== null && f.cats.has(tidy(v)));
  if (f.full) return true;
  return v !== null && v >= f.lo && v <= f.hi;
}

// skip = index of a filter to leave out (used so each histogram shows the effect of the *other* filters)
export function computePass(skip = -1) {
  const n = D.ids.length, out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let ok = S.basins.size === 0 || S.basins.has(D.ids[i].slice(0, 2));
    for (let k = 0; ok && k < S.filters.length; k++) if (k !== skip) ok = passOne(S.filters[k], i);
    out[i] = ok ? 1 : 0;
  }
  return out;
}
export function refreshPass() { S.pass = computePass(); }
export const passes = (id) => !S.pass || S.pass[D.idx[id]] === 1;
export const shownIds = () => D.ids.filter((id, i) => !S.pass || S.pass[i]);

export function addFilter(key) {
  if (S.filters.some((f) => f.key === key)) return;
  if (isText(key)) S.filters.push({ key, cats: new Set() });
  else {
    const v = D.cols[key].filter((x) => x !== null && isFinite(x));
    S.filters.push({ key, lo: Math.min(...v), hi: Math.max(...v), full: true });
  }
}

export function toggleCompare(id) {
  const i = S.cmp.indexOf(id);
  if (i >= 0) S.cmp.splice(i, 1);
  else if (S.cmp.length < 8) S.cmp.push(id);
  else return false;
  emit("compare");
  return true;
}

// ---- shareable link: the address bar keeps the current view ----
let restoring = false;
export function saveHash() {
  if (restoring) return;
  const p = new URLSearchParams();
  if (S.view !== "catchments") p.set("view", S.view);
  if (S.sel) p.set("c", S.sel);
  if (S.basin) p.set("b", S.basin);
  if (S.colorBy !== "aridity_p_pet") p.set("color", S.colorBy);
  if (S.display !== "basin") p.set("show", S.display);
  if (S.cmp.length) p.set("cmp", S.cmp.join(","));
  if (S.layers.rivers) p.set("rivers", "1");
  if (S.basins.size) p.set("basins", [...S.basins].join(","));
  const f = S.filters.filter((x) => (x.cats ? x.cats.size : !x.full)).map((x) => x.cats ? `${x.key}:${[...x.cats].join("|")}` : `${x.key}:${+x.lo.toPrecision(4)}~${+x.hi.toPrecision(4)}`);
  if (f.length) p.set("f", f.join(";"));
  const h = p.toString();
  history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
}

export function loadHash() {
  restoring = true;
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get("view")) S.view = p.get("view");
  if (p.get("rivers") === "1") S.layers.rivers = true;
  if (p.get("c") && D.idx[p.get("c")] !== undefined) S.sel = p.get("c");
  if (p.get("b") && D.basins[p.get("b")]) S.basin = p.get("b");
  if (p.get("color") && D.cat[p.get("color")]) S.colorBy = p.get("color");
  if (p.get("show")) S.display = p.get("show");
  if (p.get("cmp")) S.cmp = p.get("cmp").split(",").filter((id) => D.idx[id] !== undefined).slice(0, 8);
  if (p.get("basins")) p.get("basins").split(",").forEach((b) => D.basins[b] && S.basins.add(b));
  if (p.get("f")) {
    p.get("f").split(";").forEach((s) => {
      const [key, rest] = s.split(":");
      if (!D.cat[key] || !rest) return;
      if (isText(key)) S.filters.push({ key, cats: new Set(rest.split("|")) });
      else { const [lo, hi] = rest.split("~").map(Number); if (!isNaN(lo) && !isNaN(hi)) S.filters.push({ key, lo, hi }); }
    });
  }
  restoring = false;
}
