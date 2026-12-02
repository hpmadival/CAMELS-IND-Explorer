// Search across gauge IDs, site names, rivers and basins.
import { D, siteName, river, basinName, esc } from "./data.js";
import { S, emit } from "./state.js";
import { zoomToCatchment, zoomToBasin } from "./map.js";

let index = null;
function build() {
  index = D.ids.map((id) => ({ type: "c", id, text: `${siteName(id)}${river(id) ? ", " + river(id) : ""}`, sub: `Gauge ${id} · ${basinName(id.slice(0, 2))}`,
    hay: `${id} ${+id} ${siteName(id)} ${river(id)} ${basinName(id.slice(0, 2))}`.toLowerCase() }));
  D.meta.basins.forEach((b) => index.push({ type: "b", id: b.code, text: `${b.name} basin`, sub: `${b.n} gauges`, hay: `${b.name} basin ${b.code}`.toLowerCase() }));
}

export function searchItems(q) {
  if (!index) build();
  q = q.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/);
  const hits = index.filter((x) => words.every((w) => x.hay.includes(w)));
  hits.sort((a, b) => (b.type === "b") - (a.type === "b") || (b.hay.startsWith(q) - a.hay.startsWith(q)) || a.text.localeCompare(b.text));
  return hits.slice(0, 12);
}

export function initSearch() {
  const input = document.getElementById("search-input"), box = document.getElementById("search-results");
  let items = [], hl = 0;
  const choose = (x) => {
    box.hidden = true; input.value = ""; input.blur();
    if (x.type === "b") { S.basin = x.id; S.sel = null; S.view = "basins"; emit("view"); emit("basin"); zoomToBasin(x.id); }
    else { S.sel = x.id; S.basin = null; if (S.view !== "catchments") { S.view = "catchments"; emit("view"); } emit("select"); zoomToCatchment(x.id); }
  };
  const render = () => {
    box.hidden = !items.length;
    box.innerHTML = items.map((x, i) => `<button class="${i === hl ? "hl" : ""}" data-i="${i}"><span>${esc(x.text)}</span><span class="kind">${esc(x.sub)}</span></button>`).join("");
    box.querySelectorAll("button").forEach((b) => (b.onmousedown = (e) => { e.preventDefault(); choose(items[+b.dataset.i]); }));
  };
  input.oninput = () => { items = searchItems(input.value); hl = 0; render(); };
  input.onkeydown = (e) => {
    if (e.key === "ArrowDown") { hl = Math.min(items.length - 1, hl + 1); render(); e.preventDefault(); }
    else if (e.key === "ArrowUp") { hl = Math.max(0, hl - 1); render(); e.preventDefault(); }
    else if (e.key === "Enter" && items[hl]) choose(items[hl]);
    else if (e.key === "Escape") { box.hidden = true; input.blur(); }
  };
  input.onblur = () => setTimeout(() => (box.hidden = true), 120);
}
