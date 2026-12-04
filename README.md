# CAMELS-IND Explorer

A fast, map-first website for exploring **CAMELS-IND**: daily streamflow, catchment-average weather and about
200 catchment attributes for **472 river catchments in Peninsular India, 1980–2020**.

**Live site:** https://hpmadival.github.io/CAMELS-IND-Explorer/

![A short tour of CAMELS-IND Explorer: basin map, the Krishna basin, a catchment, its full analysis, and the Attributes page](docs/demo.gif)

## What you can do

- **Map:** basins are coloured by default; switch to catchment shapes or gauge points. Colour by any attribute (rainfall, aridity, baseflow index, forest share, dams…).
  Show values on catchments, on gauge points, or as basin averages. Smaller catchments are drawn on top of bigger ones.
- **Filter by dragging:** drag across a histogram to keep only catchments in that range. The map and the other
  histograms update straight away. Combine as many filters as you like, plus a basin filter.
- **Click a catchment:** a side panel shows its key numbers, a monthly hydrograph, seasonal pattern,
  flow duration curve, land cover, and the gauges upstream of it (dashed outlines on the map).
- **Full analysis page:** daily hydrograph with rain (zoom anywhere in 1980–2020, m³/s or mm/day, daily/monthly/yearly),
  flow duration curve, seasonal pattern, water balance by year, hydrological signatures with how each compares to all
  catchments, landscape, data quality (including how well the LSTM model matches observations), monthly weather,
  all 211 attributes, and downloads (CSV and GeoJSON).
- **Basins:** click any of the 15 CWC basins to see its summary, the chain of gauges along its main river from
  upstream to downstream, the seasonal flow of all its gauges, and how the basin compares with the rest of Peninsular India.
- **Attributes:** scatter plots (with correlation), distributions and box plots by basin, a correlation matrix,
  and a sortable table — across all catchments or only the ones left after your filters.
- **Compare:** put up to 8 catchments side by side, on the same charts and in one table.
- **Share:** the address bar always holds the current view, so you can copy the link and send it.
- Layers you can switch on and off: catchments, gauges, CWC basins, rivers, state boundaries;
  base map Light, Terrain, Satellite or None.

## How it works

The website is plain HTML and JavaScript. It runs entirely in the visitor's browser, so every click is instant and it
never "sleeps". GitHub hosts it for free (GitHub Pages).

The data is **not** stored in this repository. Each time you change something in the repository, GitHub automatically:

1. downloads CAMELS-IND from Zenodo (only the first time; it keeps a copy after that),
2. runs `scripts/prepare_data.py`, which turns it into small files the website can load quickly,
3. publishes the website.

You can watch this under the **Actions** tab. It takes about 5 minutes.

## Folders

| Folder or file | What it is |
|---|---|
| `web/` | The website: `index.html`, styles (`css/`), code (`js/`), the map and chart libraries (`vendor/`), and `social-preview.jpg` (the picture shown when the link is shared) |
| `docs/demo.gif` | The short tour shown at the top of this page |
| `layers/` | River network and state boundaries, already simplified for the web |
| `scripts/prepare_data.py` | Turns the CAMELS-IND download into web files |
| `scripts/catalog.py` | Plain-English names, units and descriptions for all 211 attributes |
| `scripts/make_layers.py` | One-time script that made the files in `layers/` |
| `.github/workflows/deploy.yml` | The automatic build-and-publish steps GitHub follows |
| `requirements.txt` | Python packages for the data step |

## Run it on your own computer

You need **Python 3.10 or newer**. The steps below take about 5 minutes.

**1. Get the code.** Click the green **Code** button on this page → **Download ZIP**, and unzip it.
(Or, if you use Git: `git clone https://github.com/hpmadival/CAMELS-IND-Explorer.git`)

**2. Get the data.** Download `CAMELS_IND_All_Catchments.zip` (about 350 MB) from
[Zenodo](https://doi.org/10.5281/zenodo.14999580) and unzip it anywhere on your computer.

**3. Open a terminal in the code folder** (the folder that has `README.md` in it).
On Windows: open the folder in File Explorer, click the address bar, type `cmd` and press Enter.

**4. Run these commands.** Change the path after `--src` to where you unzipped the data in step 2.

On **Windows**:

```
pip install -r requirements.txt
python scripts\prepare_data.py --src "C:\path\to\CAMELS_IND_All_Catchments" --out site\data
xcopy web site /E /I /Y
xcopy layers site\layers /E /I /Y
cd site
python -m http.server 8000
```

On **Mac or Linux**:

```
pip install -r requirements.txt
python3 scripts/prepare_data.py --src "/path/to/CAMELS_IND_All_Catchments" --out site/data
cp -r web/. site/
cp -r layers site/layers
cd site
python3 -m http.server 8000
```

The data step takes about a minute. It ends with a line like
`done. 472 catchments, output 130 MB in site/data`.

**5. Open http://localhost:8000 in your browser.** Keep the terminal window open while you use the app;
press `Ctrl+C` in it to stop.

Opening `index.html` directly (by double-clicking) will not work, because browsers block web pages from
loading data files straight from your disk. The small web server in the last command is what gets around that.

You only need to run the data step once. Next time, just open a terminal in the `site` folder and run
`python -m http.server 8000` again.

## Credits

- **Data:** CAMELS-IND v2.2. Mangukiya, N. K., Kumar, K. B., Dey, P., Sharma, S., Bejagam, V., Mujumdar, P. P.,
  and Sharma, A. (2025). *CAMELS-IND: hydrometeorological time series and catchment attributes for 228 catchments in
  Peninsular India.* Earth System Science Data, 17, 461–491. https://doi.org/10.5194/essd-17-461-2025.
  Dataset: https://doi.org/10.5281/zenodo.14999580, licence CC BY 4.0. This explorer is an independent tool and is not
  made by the CAMELS-IND authors.
- **River network and state boundaries:** Department of Water Resources, River Development & Ganga Rejuvenation https://www.data.gov.in/resource/shapefile-rivers and Survey of India.
- **Base maps:** Esri Light Gray Canvas, World Topographic Map and World Imagery.
- **Software:** MapLibre GL JS (BSD 3-Clause) and Apache ECharts (Apache 2.0), licences in `web/vendor/`.
