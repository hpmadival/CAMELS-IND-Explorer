"""
Turn the CAMELS-IND dataset into small files the web app can load quickly.

Usage:
    python scripts/prepare_data.py --src <CAMELS_IND_All_Catchments folder> --out site/data

What it writes (all in --out):
    meta.json            attribute catalogue, basins, weather variable names, data credit
    attributes.json      every attribute for every catchment (column layout, small)
    catchments.geojson   simplified catchment boundaries (big ones first, so small ones draw on top)
    basins.geojson       the 15 CWC basin outlines
    network.json         which catchments sit inside which (upstream / downstream)
    seasonal.json        monthly mean flow and rain, yearly data availability, per catchment
    ts/<id>.json         daily observed flow, LSTM flow and rainfall, plus monthly weather, per catchment
"""

import argparse
import glob
import json
import math
import os
import sys
import time

import numpy as np
import pandas as pd
import geopandas as gpd
from shapely.geometry import mapping

sys.path.insert(0, os.path.dirname(__file__))
from catalog import CATALOG, GROUPS, FORCINGS, BASIN_NAMES  # noqa: E402

TEXT_COLS = {"ghi_stn_id", "cwc_site_name", "river_basin", "cwc_river", "ghi_group", "high_prec_timing",
             "low_prec_timing", "dom_land_cover", "geol_class_1st", "geol_class_2nd", "hsg_major"}
START, END = "1980-01-01", "2020-12-31"


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def gid(x):
    """Gauge id as the official 5-digit text, e.g. 3001 -> '03001'."""
    s = str(x).strip()
    try:
        return f"{int(float(s)):05d}"
    except ValueError:
        return s


def find_root(src):
    for dirpath, dirnames, _ in os.walk(src, followlinks=True):
        if "attributes_csv" in dirnames:
            return dirpath
    raise SystemExit(f"Could not find an 'attributes_csv' folder inside {src}")


def clean(v, nd):
    if v is None or (isinstance(v, float) and not math.isfinite(v)):
        return None
    return round(float(v), nd)


def series_out(a, big=1, small=3):
    """Round flows: 3 decimals below 10, 1 decimal above; None for missing."""
    out = []
    for v in a:
        if v is None or not np.isfinite(v):
            out.append(None)
        elif abs(v) >= 10:
            out.append(round(float(v), big))
        else:
            out.append(round(float(v), small))
    return out


def rnd_geom(geom, nd=4):
    def r(c):
        if isinstance(c[0], (float, int)):
            return [round(c[0], nd), round(c[1], nd)]
        return [r(x) for x in c]
    m = mapping(geom)
    m["coordinates"] = r(m["coordinates"])
    return m


def dump(obj, path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True, help="CAMELS-IND folder (or a folder that contains it)")
    ap.add_argument("--out", required=True, help="Output folder, e.g. site/data")
    args = ap.parse_args()
    root = find_root(args.src)
    out = args.out
    os.makedirs(os.path.join(out, "ts"), exist_ok=True)
    log("CAMELS-IND folder:", root)

    # ------------------------------------------------------------------ attributes
    frames, groups = [], {}
    for f in sorted(glob.glob(os.path.join(root, "attributes_csv", "camels_ind_*.csv"))):
        key = os.path.basename(f).replace("camels_ind_", "").replace(".csv", "")
        df = pd.read_csv(f, dtype=str, keep_default_na=False)
        df["gauge_id"] = df["gauge_id"].map(gid)
        df = df.drop_duplicates("gauge_id").set_index("gauge_id")
        for c in df.columns:
            groups.setdefault(c, GROUPS.get(key, key.title()))
        frames.append(df)
    att = pd.concat(frames, axis=1)
    att = att.loc[:, ~att.columns.duplicated()]
    for c in att.columns:
        v = att[c].replace({"": None, "NA": None, "NaN": None, "nan": None})
        att[c] = v if c in TEXT_COLS else pd.to_numeric(v, errors="coerce")
    att = att.sort_index()
    ids = list(att.index)
    log("catchments:", len(ids), " attributes:", att.shape[1])

    area = att["cwc_area"].where(att["cwc_area"] > 0, att.get("ghi_area"))

    # ------------------------------------------------------------------ streamflow
    def read_flow(name):
        p = os.path.join(root, "streamflow_timeseries", name)
        if not os.path.exists(p):
            return None
        df = pd.read_csv(p)
        idx = pd.to_datetime(dict(year=df.pop("year"), month=df.pop("month"), day=df.pop("day")))
        df.index = idx
        df.columns = [gid(c) for c in df.columns]
        df = df.apply(pd.to_numeric, errors="coerce")
        return df.where(df >= 0)

    obs = read_flow("streamflow_observed.csv")
    lstm = read_flow("lstm_pred_streamflow.csv")
    days = pd.date_range(START, END, freq="D")
    obs = obs.reindex(days) if obs is not None else pd.DataFrame(index=days)
    lstm = lstm.reindex(days) if lstm is not None else pd.DataFrame(index=days)
    log("streamflow read: observed", obs.shape, " LSTM", lstm.shape)

    # ------------------------------------------------------------------ per-catchment time series
    forc_dir = os.path.join(root, "catchment_mean_forcings")
    seasonal = {}
    weather_vars = None
    years = list(range(1980, 2021))
    for k, cid in enumerate(ids):
        o = obs[cid] if cid in obs else pd.Series(np.nan, index=days)
        m = lstm[cid] if cid in lstm else pd.Series(np.nan, index=days)
        rec = {"start": START, "obs": series_out(o.values), "lstm": series_out(m.values)}
        rain = None
        fp = os.path.join(forc_dir, f"{cid}.csv")
        if os.path.exists(fp):
            f = pd.read_csv(fp)
            f.index = pd.to_datetime(dict(year=f.pop("year"), month=f.pop("month"), day=f.pop("day")))
            f = f.reindex(days)
            f.columns = [c.split("(")[0].strip() for c in f.columns]
            f = f.apply(pd.to_numeric, errors="coerce")
            if "prcp" in f:
                rain = f["prcp"]
                rec["prcp"] = [None if not np.isfinite(v) else round(float(v), 1) for v in rain.values]
            mon = f.resample("MS").mean()
            weather_vars = weather_vars or [c for c in f.columns if c in FORCINGS]
            rec["wm"] = {c: [clean(v, 2) for v in mon[c].values] for c in f.columns if c in FORCINGS}
        dump(rec, os.path.join(out, "ts", f"{cid}.json"))

        a = area.get(cid)
        to_mm = (86.4 / a) if (a is not None and np.isfinite(a) and a > 0) else None
        s = {}
        if to_mm:
            if o.notna().sum() > 365:
                s["qo"] = [clean(v * to_mm, 3) for v in o.groupby(o.index.month).mean().reindex(range(1, 13)).values]
            if m.notna().sum() > 365:
                s["qm"] = [clean(v * to_mm, 3) for v in m.groupby(m.index.month).mean().reindex(range(1, 13)).values]
        if rain is not None:
            s["p"] = [clean(v, 2) for v in rain.groupby(rain.index.month).mean().reindex(range(1, 13)).values]
        s["av"] = [int(round(100 * o[str(y)].notna().mean())) for y in years]
        seasonal[cid] = s
        if (k + 1) % 50 == 0:
            log(f"time series: {k + 1}/{len(ids)}")
    dump(seasonal, os.path.join(out, "seasonal.json"))
    log("time series written")

    # ------------------------------------------------------------------ shapes
    shp_dir = os.path.join(root, "shapefiles_catchment")
    if not os.path.isdir(shp_dir):
        shp_dir = os.path.join(root, "shapefile_catchment")
    cat_path = glob.glob(os.path.join(shp_dir, "merged", "*catchments*.shp"))[0]
    cats = gpd.read_file(cat_path).to_crs(4326)
    cats["id"] = cats["gauge_id"].map(gid)
    cats = cats.dissolve("id").reset_index()
    eq = cats.to_crs(6933)
    cats["poly_area"] = eq.area / 1e6

    # nesting: catchment A is upstream of B when at least 90% of A lies inside B
    log("working out which catchments sit inside which ...")
    geoms = list(eq.geometry.buffer(0))
    areas = list(cats["poly_area"])
    cid_list = list(cats["id"])
    tree = eq.sindex
    contains = {c: [] for c in cid_list}
    for i, g in enumerate(geoms):
        for j in tree.query(g):
            if i == j or areas[j] <= areas[i]:
                continue
            inter = g.intersection(geoms[j]).area
            if inter >= 0.9 * g.area:
                contains[cid_list[j]].append(cid_list[i])
    parent = {}
    for big, smalls in contains.items():
        for s_ in smalls:
            if s_ not in parent or areas[cid_list.index(big)] < areas[cid_list.index(parent[s_])]:
                parent[s_] = big
    network = {c: {"parent": parent.get(c), "up": sorted(contains[c])} for c in cid_list}
    dump(network, os.path.join(out, "network.json"))

    simp = cats.copy()
    simp["geometry"] = simp.geometry.simplify(0.003, preserve_topology=True)
    simp = simp.sort_values("poly_area", ascending=False)
    feats = [{"type": "Feature", "id": int(r.id), "properties": {"id": r.id, "a": round(r.poly_area, 1)},
              "geometry": rnd_geom(r.geometry)} for r in simp.itertuples()]
    dump({"type": "FeatureCollection", "features": feats}, os.path.join(out, "catchments.geojson"))
    log("catchments.geojson:", len(feats), "shapes")

    basin_rows = []
    for p in sorted(glob.glob(os.path.join(shp_dir, "[0-9][0-9]_*", "[0-9][0-9]_*.shp"))):
        if p.endswith(("_catchments.shp", "_stations.shp")):
            continue
        code = os.path.basename(p)[:2]
        g = gpd.read_file(p).to_crs(4326)
        geom = g.union_all() if hasattr(g, "union_all") else g.unary_union
        basin_rows.append({"code": code, "geometry": geom})
    basins = gpd.GeoDataFrame(basin_rows, crs=4326)
    basins["area"] = basins.to_crs(6933).area / 1e6
    basins["geometry"] = basins.geometry.simplify(0.005, preserve_topology=True)
    bfeats = [{"type": "Feature", "id": int(r.code),
               "properties": {"code": r.code, "name": BASIN_NAMES.get(r.code, r.code), "area": round(r.area)},
               "geometry": rnd_geom(r.geometry, 3)} for r in basins.itertuples()]
    dump({"type": "FeatureCollection", "features": bfeats}, os.path.join(out, "basins.geojson"))
    log("basins.geojson:", len(bfeats), "basins")

    # ------------------------------------------------------------------ attributes + meta
    att = att.copy()
    att["basin_code"] = [c[:2] for c in att.index]
    att["poly_area"] = cats.set_index("id")["poly_area"].reindex(att.index).round(1)
    att["n_upstream"] = [len(network.get(c, {}).get("up", [])) for c in att.index]
    cols = {}
    for c in att.columns:
        if c in TEXT_COLS or c == "basin_code":
            cols[c] = [None if (v is None or (isinstance(v, float) and np.isnan(v))) else str(v) for v in att[c]]
        else:
            cols[c] = [clean(v, 4) for v in att[c]]
    dump({"ids": ids, "cols": cols}, os.path.join(out, "attributes.json"))

    catalog = []
    for c in att.columns:
        if c in ("basin_code", "poly_area", "n_upstream"):
            continue
        info = CATALOG.get(c, {"label": c.replace("_", " ").capitalize(), "unit": "", "desc": ""})
        catalog.append({"key": c, "group": groups.get(c, "Other"), "type": "text" if c in TEXT_COLS else "number", **info})
    catalog.append({"key": "n_upstream", "group": "Location and names", "type": "number",
                    "label": "Gauges upstream", "unit": "count", "desc": "Number of other CAMELS-IND catchments inside this one"})
    basins_meta = []
    for b in bfeats:
        code = b["properties"]["code"]
        members = [c for c in ids if c[:2] == code]
        basins_meta.append({"code": code, "name": b["properties"]["name"], "area": b["properties"]["area"],
                            "n": len(members),
                            "n_good": int(sum((att.loc[c, "flow_availability"] or 0) > 30 for c in members))})
    meta = {
        "title": "CAMELS-IND Explorer", "period": [START, END], "n": len(ids),
        "groups": list(dict.fromkeys(GROUPS.values())), "catalog": catalog, "basins": basins_meta,
        "weather": [{"key": v, "label": FORCINGS[v][0], "unit": FORCINGS[v][1]} for v in (weather_vars or [])],
        "credit": "CAMELS-IND v2.2 — Mangukiya, N. K., Kumar, K. B., Dey, P., Sharma, S., Bejagam, V., Mujumdar, P. P., "
                  "and Sharma, A. (2025). Earth System Science Data, 17, 461–491. https://doi.org/10.5194/essd-17-461-2025. "
                  "Data: https://doi.org/10.5281/zenodo.14999580 (CC BY 4.0).",
        "built": time.strftime("%Y-%m-%d"),
    }
    dump(meta, os.path.join(out, "meta.json"))
    total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(out) for f in fs)
    log(f"done. {len(ids)} catchments, output {total / 1e6:.1f} MB in {out}")


if __name__ == "__main__":
    main()
