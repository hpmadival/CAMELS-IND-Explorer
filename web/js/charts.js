// Chart helpers built on ECharts. One colour per meaning: observed = blue, LSTM model = orange, rain = light blue.
import { OBS, MODEL, RAIN, MONTHS, PALETTE, fmt } from "./data.js";

const FONT = "Inter, Segoe UI, system-ui, sans-serif";
export const short = (v) => { const a = Math.abs(v); return a >= 1e6 ? +(v / 1e6).toPrecision(3) + "M" : a >= 1e3 ? +(v / 1e3).toPrecision(3) + "k" : a >= 1 ? +v.toPrecision(3) + "" : a === 0 ? "0" : +v.toPrecision(2) + ""; };
const AX = { axisLine: { lineStyle: { color: "#c9ced6" } }, axisTick: { lineStyle: { color: "#c9ced6" } }, axisLabel: { color: "#4b5260", fontSize: 11 }, splitLine: { lineStyle: { color: "#eef1f5" } }, nameTextStyle: { color: "#4b5260", fontSize: 11 } };
const base = (o) => ({ animation: false, textStyle: { fontFamily: FONT }, ...o });
const observers = new WeakMap();

export function draw(el, option) {
  if (!el) return null;
  let c = echarts.getInstanceByDom(el);
  if (!c) {
    c = echarts.init(el, null, { renderer: "canvas" });
    const ro = new ResizeObserver(() => c.resize());
    ro.observe(el); observers.set(el, ro);
  }
  c.setOption(base(option), true);
  return c;
}

// --------------------------------------------------------------------------- time series helpers
export function toMM(arr, areaKm2) {
  if (!(areaKm2 > 0)) return null;
  const k = 86.4 / areaKm2;
  return arr.map((v) => (v === null ? null : v * k));
}

// Aggregate a daily series to months or years. mode 'mean' or 'sum'. minFrac = share of days needed.
export function aggregate(t, arr, step, mode = "mean", minFrac = 0.8) {
  if (step === "Daily") return { t: Array.from(t), v: arr };
  const keyOf = (ms) => { const d = new Date(ms); return step === "Monthly" ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) : Date.UTC(d.getUTCFullYear(), 0, 1); };
  const groups = new Map();
  for (let i = 0; i < t.length; i++) {
    const k = keyOf(t[i]); let g = groups.get(k);
    if (!g) groups.set(k, (g = { s: 0, n: 0, all: 0 }));
    g.all++;
    if (arr[i] !== null && arr[i] !== undefined) { g.s += arr[i]; g.n++; }
  }
  const T = [], V = [];
  for (const [k, g] of groups) { T.push(k); V.push(g.n >= g.all * minFrac ? (mode === "sum" ? g.s * (g.all / g.n) : g.s / g.n) : null); }
  return { t: T, v: V };
}

export function monthlyMean(t, arr) {
  const s = new Array(12).fill(0), n = new Array(12).fill(0);
  for (let i = 0; i < t.length; i++) { const v = arr[i]; if (v === null || v === undefined) continue; const m = new Date(t[i]).getUTCMonth(); s[m] += v; n[m]++; }
  return s.map((x, m) => (n[m] ? x / n[m] : null));
}

export function fdc(arr, maxPts = 400) {
  const v = arr.filter((x) => x !== null && x !== undefined && isFinite(x)).sort((a, b) => b - a);
  if (!v.length) return [];
  const out = [], step = Math.max(1, Math.floor(v.length / maxPts));
  for (let i = 0; i < v.length; i += step) out.push([((i + 1) / (v.length + 1)) * 100, Math.max(v[i], 1e-3)]);
  out.push([(v.length / (v.length + 1)) * 100, Math.max(v[v.length - 1], 1e-3)]);
  return out;
}

const pairs = (t, v) => { const o = new Array(t.length); for (let i = 0; i < t.length; i++) o[i] = [t[i], v[i]]; return o; };

// --------------------------------------------------------------------------- charts
export function hydrograph(el, { t, obs, lstm, rain, unitFlow, unitRain, start, end, compact = false, showSlider = true }) {
  const series = [], hasRain = rain && rain.some((x) => x !== null);
  const many = t.length > 600;
  if (hasRain) series.push(many
    ? { name: "Rainfall", type: "line", xAxisIndex: 0, yAxisIndex: 0, data: pairs(t, rain), showSymbol: false, step: "middle", lineStyle: { width: 0.6, color: RAIN }, areaStyle: { color: RAIN, opacity: 0.75 }, sampling: "max" }
    : { name: "Rainfall", type: "bar", xAxisIndex: 0, yAxisIndex: 0, data: pairs(t, rain), itemStyle: { color: RAIN }, barMaxWidth: 8 });
  const fi = hasRain ? 1 : 0;
  if (lstm && lstm.some((x) => x !== null)) series.push({ name: "LSTM model flow", type: "line", xAxisIndex: fi, yAxisIndex: fi, data: pairs(t, lstm), showSymbol: false, sampling: lstm.some((x) => x === null) ? undefined : "lttb", lineStyle: { width: 1.2, color: MODEL }, itemStyle: { color: MODEL }, connectNulls: false });
  if (obs && obs.some((x) => x !== null)) series.push({ name: "Observed flow", type: "line", xAxisIndex: fi, yAxisIndex: fi, data: pairs(t, obs), showSymbol: false, sampling: obs.some((x) => x === null) ? undefined : "lttb", lineStyle: { width: 1.7, color: OBS }, itemStyle: { color: OBS }, connectNulls: false, z: 3 });
  const grids = hasRain
    ? [{ left: compact ? 44 : 64, right: 16, top: compact ? 8 : 36, height: compact ? "26%" : "24%" }, { left: compact ? 44 : 64, right: 16, top: compact ? "38%" : "36%", bottom: compact ? 22 : showSlider ? 70 : 30 }]
    : [{ left: compact ? 44 : 64, right: 16, top: compact ? 10 : 36, bottom: compact ? 22 : showSlider ? 70 : 30 }];
  const xAxes = grids.map((g, i) => ({ type: "time", gridIndex: i, ...AX, axisLabel: { ...AX.axisLabel, show: i === grids.length - 1, hideOverlap: true }, splitLine: { show: false } }));
  const yAxes = hasRain
    ? [{ type: "value", gridIndex: 0, inverse: true, name: compact ? "" : `Rain (${unitRain})`, nameLocation: "middle", nameGap: 44, ...AX, splitNumber: 2 },
       { type: "value", gridIndex: 1, name: compact ? "" : `Flow (${unitFlow})`, nameLocation: "middle", nameGap: 48, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } }]
    : [{ type: "value", gridIndex: 0, name: compact ? "" : `Flow (${unitFlow})`, nameLocation: "middle", nameGap: 48, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } }];
  const xIdx = grids.map((_, i) => i);
  return draw(el, {
    grid: grids, xAxis: xAxes, yAxis: yAxes, series,
    legend: compact ? undefined : { top: 0, right: 10, itemWidth: 16, textStyle: { color: "#4b5260", fontSize: 12 }, data: series.map((s) => s.name).reverse() },
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { trigger: "axis", axisPointer: { type: "line" }, valueFormatter: (v) => (v === null || v === undefined ? "–" : fmt(v)) },
    dataZoom: compact ? [] : [{ type: "inside", xAxisIndex: xIdx, startValue: start, endValue: end }, ...(showSlider ? [{ type: "slider", xAxisIndex: xIdx, startValue: start, endValue: end, height: 26, bottom: 18, borderColor: "#e6e9ef", fillerColor: "rgba(42,120,214,0.15)", handleStyle: { color: "#2a78d6" }, dataBackground: { lineStyle: { color: "#9aa4b2" }, areaStyle: { color: "#e6ebf2" } } }] : [])],
  });
}

export function fdcChart(el, { obs, lstm, unitFlow, compact = false }) {
  const s = [];
  if (lstm) s.push({ name: "LSTM model flow", type: "line", data: fdc(lstm), showSymbol: false, lineStyle: { width: 1.4, color: MODEL }, itemStyle: { color: MODEL } });
  if (obs) s.push({ name: "Observed flow", type: "line", data: fdc(obs), showSymbol: false, lineStyle: { width: 2, color: OBS }, itemStyle: { color: OBS } });
  return draw(el, {
    grid: { left: compact ? 38 : 60, right: 14, top: compact ? 8 : 30, bottom: compact ? 20 : 44 },
    legend: compact ? undefined : { top: 0, right: 0, textStyle: { color: "#4b5260", fontSize: 12 } },
    xAxis: { type: "value", min: 0, max: 100, name: compact ? "" : "Percent of time flow is equalled or exceeded (%)", nameLocation: "middle", nameGap: 28, ...AX },
    yAxis: { type: "log", name: compact ? "" : `Daily flow (${unitFlow})`, nameLocation: "middle", nameGap: 44, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } },
    tooltip: { trigger: "axis", valueFormatter: (v) => fmt(v) }, series: s,
  });
}

// Rain (top panel) and flow (bottom panel) by month. Two panels, never two y-axes on one panel.
export function seasonalChart(el, { rain, obs, lstm, unitFlow, compact = false }) {
  const hasRain = rain && rain.some((x) => x !== null);
  const grids = hasRain ? [{ left: compact ? 40 : 60, right: 12, top: compact ? 6 : 50, height: compact ? "34%" : "28%" }, { left: compact ? 40 : 60, right: 12, top: compact ? "54%" : "58%", bottom: 24 }] : [{ left: compact ? 40 : 60, right: 12, top: 24, bottom: 24 }];
  const s = [];
  if (hasRain) s.push({ name: "Rainfall (mm/day)", type: "bar", xAxisIndex: 0, yAxisIndex: 0, data: rain, itemStyle: { color: RAIN }, barCategoryGap: "25%" });
  const fi = hasRain ? 1 : 0;
  if (lstm) s.push({ name: "LSTM model flow", type: "line", xAxisIndex: fi, yAxisIndex: fi, data: lstm, symbolSize: compact ? 3 : 6, lineStyle: { width: 1.4, color: MODEL }, itemStyle: { color: MODEL } });
  if (obs) s.push({ name: "Observed flow", type: "line", xAxisIndex: fi, yAxisIndex: fi, data: obs, symbolSize: compact ? 4 : 7, lineStyle: { width: 2, color: OBS }, itemStyle: { color: OBS } });
  return draw(el, {
    grid: grids,
    xAxis: grids.map((g, i) => ({ type: "category", gridIndex: i, data: compact ? MONTHS.map((m) => m[0]) : MONTHS, ...AX, axisLabel: { ...AX.axisLabel, show: i === grids.length - 1 } })),
    yAxis: grids.map((g, i) => ({ type: "value", gridIndex: i, ...AX, axisLabel: { ...AX.axisLabel, formatter: short }, splitNumber: 3, name: compact ? "" : (hasRain && i === 0 ? "Rain (mm/day)" : `Flow (${unitFlow})`), nameLocation: "middle", nameGap: 44 })),
    tooltip: { trigger: "axis", valueFormatter: (v) => fmt(v) }, series: s,
    legend: compact ? undefined : { top: 0, right: 0, textStyle: { color: "#4b5260", fontSize: 12 }, data: s.map((x) => x.name) },
  });
}

export function waterBalance(el, { years, rain, runoff }) {
  return draw(el, {
    grid: { left: 60, right: 14, top: 30, bottom: 30 },
    legend: { top: 0, right: 0, textStyle: { color: "#4b5260", fontSize: 12 } },
    xAxis: { type: "category", data: years, ...AX },
    yAxis: { type: "value", name: "mm/year", nameLocation: "middle", nameGap: 44, ...AX },
    tooltip: { trigger: "axis", formatter: (ps) => { const y = ps[0].axisValue, r = ps.find((p) => p.seriesName === "Rainfall")?.value, q = ps.find((p) => p.seriesName.startsWith("Runoff"))?.value;
      return `<b>${y}</b><br>Rainfall: ${fmt(r)} mm<br>Runoff: ${fmt(q)} mm<br>Runoff ratio: ${r && q !== null && q !== undefined ? (q / r).toFixed(2) : "–"}`; } },
    series: [{ name: "Rainfall", type: "bar", data: rain, itemStyle: { color: RAIN } }, { name: "Runoff (flow ÷ area)", type: "bar", data: runoff, itemStyle: { color: OBS } }],
  });
}

export function availabilityStrip(el, av) {
  const years = av.map((_, i) => 1980 + i);
  return draw(el, {
    grid: { left: 10, right: 10, top: 6, bottom: 22 },
    xAxis: { type: "category", data: years, ...AX, axisLabel: { ...AX.axisLabel, interval: 9 }, axisTick: { show: false } },
    yAxis: { type: "value", max: 100, show: false },
    tooltip: { trigger: "axis", formatter: (p) => `${p[0].axisValue}: ${p[0].value}% of days have observed flow` },
    series: [{ type: "bar", data: av.map((v) => ({ value: v, itemStyle: { color: v >= 80 ? "#1f5aa8" : v >= 30 ? "#74a8e6" : v > 0 ? "#c4daf5" : "#eceff3" } })), barCategoryGap: "12%" }],
  });
}

export function multiLines(el, { cats, lines, yName, log = false, xName = "", xType = "category", height }) {
  return draw(el, {
    grid: { left: 60, right: 14, top: lines.length > 4 ? 60 : 36, bottom: xName ? 46 : 28 },
    legend: { top: 0, left: 0, type: "plain", itemGap: 12, textStyle: { color: "#4b5260", fontSize: 12 } },
    xAxis: xType === "category" ? { type: "category", data: cats, name: xName, nameLocation: "middle", nameGap: 28, ...AX } : { type: "value", min: 0, max: 100, name: xName, nameLocation: "middle", nameGap: 28, ...AX },
    yAxis: { type: log ? "log" : "value", name: yName, nameLocation: "middle", nameGap: 44, ...AX, axisLabel: { ...AX.axisLabel, formatter: short } },
    tooltip: { trigger: "axis", valueFormatter: (v) => fmt(v) },
    series: lines.map((l) => ({ name: l.name, type: "line", data: l.data, showSymbol: l.symbols ?? false, symbolSize: 6, connectNulls: false, lineStyle: { width: l.width || 2, color: l.color, opacity: l.opacity ?? 1 }, itemStyle: { color: l.color }, z: l.z || 2, emphasis: { focus: "series" } })),
  });
}

// Histogram of one attribute: all catchments (light) with a group on top (orange outline).
export function compareHist(el, { all, group, name, groupName }) {
  const v = all.filter((x) => x !== null && isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return draw(el, { series: [] });
  const lo = v[Math.floor(v.length * 0.01)], hi = v[Math.floor(v.length * 0.99)] || v[v.length - 1], B = 20, w = (hi - lo) / B || 1;
  const cnt = (arr) => { const c = new Array(B).fill(0); arr.forEach((x) => { if (x === null || !isFinite(x)) return; c[Math.max(0, Math.min(B - 1, Math.floor((x - lo) / w)))]++; }); return c; };
  const a = cnt(all), g = cnt(group), sa = a.reduce((x, y) => x + y, 0) || 1, sg = g.reduce((x, y) => x + y, 0) || 1;
  const cats = a.map((_, i) => fmt(lo + (i + 0.5) * w));
  return draw(el, {
    grid: { left: 10, right: 10, top: 26, bottom: 24 },
    legend: { top: 0, left: 0, textStyle: { color: "#4b5260", fontSize: 11 }, itemWidth: 12 },
    xAxis: { type: "category", data: cats, ...AX, axisLabel: { ...AX.axisLabel, interval: 4 } }, yAxis: { type: "value", show: false },
    tooltip: { trigger: "axis", valueFormatter: (x) => `${Math.round(x)}%` },
    series: [
      { name: "All 472 catchments", type: "bar", data: a.map((x) => (100 * x) / sa), itemStyle: { color: "#c9dbf2" }, barCategoryGap: "8%" },
      { name: groupName, type: "line", step: "middle", data: g.map((x) => (100 * x) / sg), showSymbol: false, lineStyle: { color: MODEL, width: 2.2 }, itemStyle: { color: MODEL } },
    ],
  });
}

export function smallMultiples(el, { t, vars }) {
  const n = vars.length, gh = 100 / n;
  return draw(el, {
    title: vars.map((v, i) => ({ text: v.name, top: `${i * gh}%`, left: 60, textStyle: { fontSize: 12, fontWeight: 600, color: "#4b5260" } })),
    grid: vars.map((_, i) => ({ left: 60, right: 14, top: `${i * gh + 6}%`, height: `${gh - 12}%` })),
    xAxis: vars.map((_, i) => ({ type: "time", gridIndex: i, ...AX, axisLabel: { ...AX.axisLabel, show: i === n - 1 }, splitLine: { show: false } })),
    yAxis: vars.map((v, i) => ({ type: "value", gridIndex: i, scale: true, ...AX, splitNumber: 2, axisLabel: { ...AX.axisLabel, formatter: short } })),
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    tooltip: { trigger: "axis", valueFormatter: (x) => fmt(x) },
    dataZoom: [{ type: "inside", xAxisIndex: vars.map((_, i) => i) }],
    series: vars.map((v, i) => ({ name: v.name, type: "line", xAxisIndex: i, yAxisIndex: i, data: pairs(t, v.data), showSymbol: false, lineStyle: { width: 1.2, color: PALETTE[i % PALETTE.length] }, itemStyle: { color: PALETTE[i % PALETTE.length] } })),
  });
}
