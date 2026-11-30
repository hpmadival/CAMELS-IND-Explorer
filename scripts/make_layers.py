"""One-time: shrink the river network and state boundaries to web-sized GeoJSON for the map.
Run:  python make_layers.py <River_Network.shp> <India_State_Boundary.shp> <CAMELS shapefiles_catchment folder> <out folder>"""
import sys, json, glob, os
import geopandas as gpd, pandas as pd
from shapely.geometry import mapping

def rnd(geom, nd):
    def r(c):
        if isinstance(c[0], (float, int)): return [round(c[0], nd), round(c[1], nd)]
        return [r(x) for x in c]
    m = mapping(geom); m['coordinates'] = r(m['coordinates']); return m

def write(gdf, path, props, nd=4):
    feats = [{"type": "Feature", "properties": {k: (None if pd.isna(row[k]) else row[k]) for k in props},
              "geometry": rnd(row.geometry, nd)} for _, row in gdf.iterrows() if row.geometry is not None and not row.geometry.is_empty]
    with open(path, "w") as f:
        json.dump({"type": "FeatureCollection", "features": feats}, f, separators=(",", ":"))
    print(path, len(feats), round(os.path.getsize(path) / 1e6, 2), "MB")

rivers_shp, states_shp, shp_dir, out = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
basins = pd.concat([gpd.read_file(p) for p in sorted(glob.glob(os.path.join(shp_dir, "[0-9][0-9]_*", "[0-9][0-9]_*.shp")))
                    if not p.endswith(("_catchments.shp", "_stations.shp"))]).to_crs(4326)
area = basins.union_all().buffer(0.02)
xmin, ymin, xmax, ymax = area.bounds

r = gpd.read_file(rivers_shp, columns=["rivname", "ba_name", "sub_basin", "length_km"]).to_crs(4326)
r = r[r.intersects(area)].copy()
r["geometry"] = r.geometry.intersection(area)
tot = r.groupby("rivname")["length_km"].transform("sum")
r["major"] = (tot >= 150).astype(int)
r["geometry"] = r.geometry.simplify(0.003, preserve_topology=False)
r = r[~r.geometry.is_empty]
r["rivname"] = r["rivname"].fillna("").str.strip()
write(r[r.major == 1], os.path.join(out, "rivers_major.geojson"), ["rivname", "sub_basin"], 3)
write(r[r.major == 0], os.path.join(out, "rivers_minor.geojson"), ["rivname"], 3)

s = gpd.read_file(states_shp).to_crs(4326)
s = s.clip((xmin - 3, ymin - 3, xmax + 3, ymax + 3))
s["geometry"] = s.geometry.simplify(0.01)
s["name"] = s["STATE"].str.title()
write(s, os.path.join(out, "states.geojson"), ["name"], 3)
