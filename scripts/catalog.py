"""Plain-English names, units and descriptions for every CAMELS-IND attribute.
Source: CAMELS-IND data description (Mangukiya et al., 2025), Table 3.
Format of each line:  column | label | unit | description
"""

GROUPS = {
    "name": "Location and names", "topo": "Topography", "clim": "Climate",
    "hydro": "Hydrological signatures", "land": "Land cover", "soil": "Soil",
    "geol": "Geology", "anth": "Human influence",
}

TABLE = """
ghi_stn_id | GHI station code | - | Station code used in the GHI dataset (Goteti, 2023)
cwc_site_name | Site name | - | Name of the gauging station
river_basin | River basin | - | CWC river basin
cwc_river | River | - | River or tributary at the gauge
ghi_group | GHI group | - | Group assigned in the GHI dataset (G1 or G2)
flow_availability | Observed flow available | % | Share of days from 1980 to 2020 with observed streamflow
cwc_lat | Gauge latitude | ° | Latitude of the gauging station (CWC)
cwc_lon | Gauge longitude | ° | Longitude of the gauging station (CWC)
ghi_lat | Gauge latitude (GHI) | ° | Latitude of the station after GHI relocation onto the river network
ghi_lon | Gauge longitude (GHI) | ° | Longitude of the station after GHI relocation onto the river network
elev_mean | Mean elevation | m | Catchment mean elevation (SRTM 90 m)
elev_median | Median elevation | m | Catchment median elevation
elev_min | Lowest elevation | m | Catchment minimum elevation
elev_max | Highest elevation | m | Catchment maximum elevation
slope_mean | Mean slope | % | Catchment mean slope
slope_median | Median slope | % | Catchment median slope
slope_min | Lowest slope | % | Catchment minimum slope
slope_max | Highest slope | % | Catchment maximum slope
cwc_area | Catchment area | km² | Drainage area reported by CWC
ghi_area | Catchment area (GHI) | km² | Drainage area from the GHI dataset
gauge_elevation | Gauge elevation | m | Elevation of the gauging station
dpsbar | Drainage path slope | m/km | Catchment mean drainage path slope
p_mean | Mean rainfall | mm/day | Mean daily precipitation (IMD)
p_max | Highest daily rainfall | mm/day | Maximum daily precipitation
p_mean_anum | Annual rainfall | mm | Average total precipitation per year
p_monthly_variability | Rainfall variation within the year | - | Variation of rainfall across months (higher = more uneven)
p_annual_variability | Rainfall variation between years | - | Variation of annual rainfall from year to year (higher = more variable)
p_unif | Rainfall concentration | - | 0 = rain spread evenly through the year, 1 = all yearly rain on a single day
high_prec_freq | Heavy-rain days | days/year | Days with rain at least 5 times the mean daily rainfall
high_prec_dur | Length of heavy-rain spells | days | Average run of consecutive heavy-rain days
max_high_prec_dur | Longest heavy-rain spell | days | Longest run of consecutive heavy-rain days
high_prec_timing | Season of heavy rain | season | Season with most heavy-rain days
low_prec_freq | Dry days | days/year | Days with rain below 1 mm
low_prec_dur | Length of dry spells | days | Average run of consecutive dry days
max_low_prec_dur | Longest dry spell | days | Longest run of consecutive dry days
low_prec_timing | Season of dry days | season | Season with most dry days
asynchronicity | Rain and evaporation out of step | - | How far the yearly cycles of rain and potential evaporation differ (Feng et al., 2019)
tmin_mean | Mean daily minimum temperature | °C | Average of daily minimum temperature (IMD)
tmax_mean | Mean daily maximum temperature | °C | Average of daily maximum temperature (IMD)
pet_mean | Mean potential evaporation | mm/day | Mean daily potential evapotranspiration (Singer et al., 2021)
pet_min | Lowest potential evaporation | mm/day | Minimum daily potential evapotranspiration
pet_max | Highest potential evaporation | mm/day | Maximum daily potential evapotranspiration
pet_mean_anum | Annual potential evaporation | mm | Average total potential evapotranspiration per year
pet_gleam_mean | Mean potential evaporation (GLEAM) | mm/day | Mean daily potential evapotranspiration from GLEAM
aet_gleam_mean | Mean actual evaporation (GLEAM) | mm/day | Mean daily actual evapotranspiration from GLEAM
evap_canopy_mean | Mean canopy evaporation | mm/day | Mean daily evaporation from the plant canopy (IMDAA)
evap_canopy_min | Lowest canopy evaporation | mm/day | Minimum daily evaporation from the plant canopy
evap_canopy_max | Highest canopy evaporation | mm/day | Maximum daily evaporation from the plant canopy
evap_canopy_anum | Annual canopy evaporation | mm | Average total canopy evaporation per year
evap_surface_mean | Mean soil evaporation | mm/day | Mean daily evaporation from the soil surface (IMDAA)
evap_surface_min | Lowest soil evaporation | mm/day | Minimum daily evaporation from the soil surface
evap_surface_max | Highest soil evaporation | mm/day | Maximum daily evaporation from the soil surface
evap_surface_anum | Annual soil evaporation | mm | Average total soil evaporation per year
aridity_p_pet | Aridity index (rain ÷ potential evaporation) | - | Mean annual rain divided by mean annual potential evaporation. Higher = wetter
aridity_pet_aet | Evaporation deficit index | - | (Potential − actual evaporation) ÷ potential evaporation. Higher = drier
ai_mean | Aridity index (global map) | - | Catchment average of the global aridity index (Trabucco and Zomer, 2018). Higher = wetter
rel_hum_mean | Mean relative humidity | % | Mean daily relative humidity at 2 m
srad_lw_mean | Mean long-wave radiation | W/m² | Mean daily downward long-wave radiation at the surface
srad_sw_mean | Mean short-wave radiation | W/m² | Mean daily downward short-wave (solar) radiation at the surface
wind_mean | Mean wind speed | m/s | Mean daily wind speed at 10 m
sm_lvl1_mean | Soil moisture, 0–10 cm | kg/m² | Mean daily soil moisture in the top layer
sm_lvl2_mean | Soil moisture, 10–35 cm | kg/m² | Mean daily soil moisture in layer 2
sm_lvl3_mean | Soil moisture, 35–100 cm | kg/m² | Mean daily soil moisture in layer 3
sm_lvl4_mean | Soil moisture, 1–3 m | kg/m² | Mean daily soil moisture in layer 4
q_mean | Mean flow | mm/day | Mean daily streamflow divided by catchment area
runoff_ratio | Runoff ratio | - | Mean flow ÷ mean rainfall: the share of rain that leaves as river flow
streamflow_elas | Flow sensitivity to rain | - | How strongly yearly flow changes when yearly rain changes (elasticity)
slope_fdc | Slope of flow duration curve | - | Steepness of the middle part of the flow duration curve. Steep = flashy river
bfi | Baseflow index | - | Share of flow that comes from slow groundwater-fed baseflow
q_cv | Flow variability | % | Coefficient of variation of daily flow
q_10 | Low flow, 10th percentile | mm/day | Flow exceeded 90% of the time
q_25 | Flow, 25th percentile | mm/day | Flow exceeded 75% of the time
q_50 | Median flow | mm/day | Flow exceeded half of the time
q_75 | Flow, 75th percentile | mm/day | Flow exceeded 25% of the time
q_90 | High flow, 90th percentile | mm/day | Flow exceeded only 10% of the time
q_zero | Zero-flow days | days/year | Days per year with no flow
q_low_days | Length of low-flow spells | days | Average run of days with flow below the 25th percentile
freq_q_low | Low-flow days | days/year | Days per year with flow below the 25th percentile
q_high_days | Length of high-flow spells | days | Average run of days with flow above the 95th percentile
freq_q_high | High-flow days | days/year | Days per year with flow above the 95th percentile
annual_q | Annual flow volume | MCM/year | Mean yearly flow volume
mean_anum_flow | Annual flow volume, 1950–2020 | MCM/year | Mean yearly flow volume over 1950–2020 (GHI)
cen_time | Half-flow date | day of year | Day of the year when half of the yearly flow has passed
gini_flow | Flow concentration | - | 0 = flow spread evenly through the year, 1 = all flow on one day
annual_max_1day | Yearly 1-day peak flow | m³/s | Mean of the yearly highest 1-day flow
annual_max_3day | Yearly 3-day peak flow | m³/s | Mean of the yearly highest 3-day flow
annual_max_7day | Yearly 7-day peak flow | m³/s | Mean of the yearly highest 7-day flow
annual_max_30day | Yearly 30-day peak flow | m³/s | Mean of the yearly highest 30-day flow
annual_max_90day | Yearly 90-day peak flow | m³/s | Mean of the yearly highest 90-day flow
annual_min_7day | Yearly 7-day lowest flow | m³/s | Mean of the yearly lowest 7-day flow
month_1day_max | Month of peak flow | month | Month in which the yearly peak usually occurs
month_1day_min | Month of lowest flow | month | Month in which the yearly minimum usually occurs
doy_min_flow | Day of lowest flow | day of year | Day of the year with the lowest flow
doy_max_flow | Day of peak flow | day of year | Day of the year with the highest flow
doy_min_flow_7 | Day of lowest 7-day flow | day of year | Day of the year with the lowest 7-day flow
doy_max_flow_7 | Day of peak 7-day flow | day of year | Day of the year with the highest 7-day flow
mean_jan_flow | January flow volume | MCM/month | Mean January flow volume, 1950–2020
mean_feb_flow | February flow volume | MCM/month | Mean February flow volume, 1950–2020
mean_mar_flow | March flow volume | MCM/month | Mean March flow volume, 1950–2020
mean_apr_flow | April flow volume | MCM/month | Mean April flow volume, 1950–2020
mean_may_flow | May flow volume | MCM/month | Mean May flow volume, 1950–2020
mean_jun_flow | June flow volume | MCM/month | Mean June flow volume, 1950–2020
mean_jul_flow | July flow volume | MCM/month | Mean July flow volume, 1950–2020
mean_aug_flow | August flow volume | MCM/month | Mean August flow volume, 1950–2020
mean_sep_flow | September flow volume | MCM/month | Mean September flow volume, 1950–2020
mean_oct_flow | October flow volume | MCM/month | Mean October flow volume, 1950–2020
mean_nov_flow | November flow volume | MCM/month | Mean November flow volume, 1950–2020
mean_dec_flow | December flow volume | MCM/month | Mean December flow volume, 1950–2020
cv_jan_flow | January flow variability | % | Coefficient of variation of daily flow in January
cv_feb_flow | February flow variability | % | Coefficient of variation of daily flow in February
cv_mar_flow | March flow variability | % | Coefficient of variation of daily flow in March
cv_apr_flow | April flow variability | % | Coefficient of variation of daily flow in April
cv_may_flow | May flow variability | % | Coefficient of variation of daily flow in May
cv_jun_flow | June flow variability | % | Coefficient of variation of daily flow in June
cv_jul_flow | July flow variability | % | Coefficient of variation of daily flow in July
cv_aug_flow | August flow variability | % | Coefficient of variation of daily flow in August
cv_sep_flow | September flow variability | % | Coefficient of variation of daily flow in September
cv_oct_flow | October flow variability | % | Coefficient of variation of daily flow in October
cv_nov_flow | November flow variability | % | Coefficient of variation of daily flow in November
cv_dec_flow | December flow variability | % | Coefficient of variation of daily flow in December
mean_swmn_flow | Southwest monsoon flow volume | MCM/season | Mean flow volume in June–September, 1950–2020
mean_atmn_flow | Retreating monsoon flow volume | MCM/season | Mean flow volume in October–November, 1950–2020
mean_wint_flow | Winter flow volume | MCM/season | Mean flow volume in December–February, 1950–2020
mean_sumr_flow | Summer flow volume | MCM/season | Mean flow volume in March–May, 1950–2020
q_mean_swmn | Mean monsoon flow | mm/day | Mean daily flow in June–September
q_5_swmn | Monsoon flow, 5th percentile | mm/day | 5th percentile of daily flow in June–September
q_25_swmn | Monsoon flow, 25th percentile | mm/day | 25th percentile of daily flow in June–September
q_50_swmn | Median monsoon flow | mm/day | Median daily flow in June–September
q_75_swmn | Monsoon flow, 75th percentile | mm/day | 75th percentile of daily flow in June–September
q_95_swmn | Monsoon flow, 95th percentile | mm/day | 95th percentile of daily flow in June–September
rise_rate_mean | Mean rise rate | m³/s per day | Mean of day-to-day increases in flow
rise_rate_median | Median rise rate | m³/s per day | Median of day-to-day increases in flow
rise_days | Rising days | days/year | Days per year when flow rises
fall_rate_mean | Mean fall rate | m³/s per day | Mean of day-to-day decreases in flow
fall_rate_median | Median fall rate | m³/s per day | Median of day-to-day decreases in flow
fall_days | Falling days | days/year | Days per year when flow falls
num_hyd_alt | Flow reversals | per year | Mean number of changes from rising to falling flow per year
water_frac | Water share | fraction | Share of catchment covered by water (2017–2022)
trees_frac | Forest share | fraction | Share of catchment covered by trees (2017–2022)
flooded_veg_frac | Flooded vegetation share | fraction | Share covered by flooded vegetation (2017–2022)
crops_frac | Cropland share | fraction | Share of catchment covered by crops (2017–2022)
built_area_frac | Built-up share | fraction | Share of catchment that is built-up (2017–2022)
bare_frac | Bare ground share | fraction | Share of bare ground (2017–2022)
range_frac | Rangeland share | fraction | Share of rangeland (2017–2022)
dom_land_cover | Main land cover | - | Most common land cover (2017–2022)
dom_land_cover_frac | Share of main land cover | fraction | Share of the catchment under its most common land cover
lai_mean | Mean leaf area index | - | Catchment mean leaf area index (2001–2020)
lai_min | Lowest leaf area index | - | Minimum leaf area index (2001–2020)
lai_max | Highest leaf area index | - | Maximum leaf area index (2001–2020)
lai_diff | Leaf area index range | - | Maximum minus minimum leaf area index
soil_depth | Soil depth | m | Mean soil and sediment thickness
soil_conductivity_top | Topsoil conductivity | cm/day | Mean saturated hydraulic conductivity of topsoil
soil_conductivity_sub | Subsoil conductivity | cm/day | Mean saturated hydraulic conductivity of subsoil
soil_awc_top | Topsoil water content | m³/m³ | Mean available water content of topsoil
soil_awc_sub | Subsoil water content | m³/m³ | Mean available water content of subsoil
soil_awsc_min | Lowest soil water storage | mm/m | Minimum available water storage capacity of the soil
soil_awsc_max | Highest soil water storage | mm/m | Maximum available water storage capacity of the soil
soil_awsc_major | Soil water storage | mm/m | Available water storage capacity over most of the catchment
sand_frac_top | Sand in topsoil | % weight | Sand share in topsoil (0–30 cm)
sand_frac_sub | Sand in subsoil | % weight | Sand share in subsoil (30–100 cm)
silt_frac_top | Silt in topsoil | % weight | Silt share in topsoil (0–30 cm)
silt_frac_sub | Silt in subsoil | % weight | Silt share in subsoil (30–100 cm)
clay_frac_top | Clay in topsoil | % weight | Clay share in topsoil (0–30 cm)
clay_frac_sub | Clay in subsoil | % weight | Clay share in subsoil (30–100 cm)
gravel_frac_top | Gravel in topsoil | % volume | Gravel share in topsoil (0–30 cm)
gravel_frac_sub | Gravel in subsoil | % volume | Gravel share in subsoil (30–100 cm)
bulkdens_top_major | Topsoil bulk density | kg/dm³ | Bulk density of topsoil over most of the catchment
bulkdense_top_mean | Topsoil bulk density (mean) | kg/dm³ | Area-mean bulk density of topsoil
bulkdens_sub_major | Subsoil bulk density | kg/dm³ | Bulk density of subsoil over most of the catchment
bulkdens_sub_mean | Subsoil bulk density (mean) | kg/dm³ | Area-mean bulk density of subsoil
org_carb_top_major | Topsoil organic carbon | % weight | Organic carbon in topsoil over most of the catchment
org_carb_top_mean | Topsoil organic carbon (mean) | % weight | Area-mean organic carbon in topsoil
org_carb_sub_major | Subsoil organic carbon | % weight | Organic carbon in subsoil over most of the catchment
org_carb_sub_mean | Subsoil organic carbon (mean) | % weight | Area-mean organic carbon in subsoil
organic_frac_top | Topsoil organic matter | fraction | Mean organic matter share in topsoil
organic_frac_sub | Subsoil organic matter | fraction | Mean organic matter share in subsoil
hsg_major | Hydrological soil group | - | Hydrological soil group over most of the catchment (A = sandy, D = clayey)
wtd | Water table depth | m | Catchment mean depth to the water table
geol_porosity | Rock porosity | - | Mean subsurface porosity
geol_permeability | Rock permeability (log) | log m² | Mean subsurface permeability
geol_class_1st | Main rock type | - | Most common geological class
geol_class_1st_frac | Share of main rock type | fraction | Share of catchment under the most common rock type
geol_class_2nd | Second rock type | - | Second most common geological class
geol_class_2nd_frac | Share of second rock type | fraction | Share of catchment under the second rock type
carb_rocks_frac | Carbonate rock share | fraction | Share of catchment on carbonate sedimentary rocks
num_dams | Large and medium dams | count | Number of large and medium dams in the catchment
res_store_sum | Dam storage (large and medium) | thousand m³ | Total storage of large and medium dams
n_dams | All dams | count | Total number of dams in the catchment
first_dam_year | First dam built | year | Year the first dam was built
last_dam_year | Latest dam built | year | Year the most recent dam was built
total_storage | Total reservoir storage | m³ | Total storage of all reservoirs
reservoir_index | Reservoir index | - | Total storage ÷ mean annual flow volume. Higher = more regulated river
irrigation_frac | Dams for irrigation | fraction | Share of dams used for irrigation
hydroelec_frac | Dams for hydropower | fraction | Share of dams used for hydropower
drinking_frac | Dams for drinking water | fraction | Share of dams used for drinking water
flood_frac | Dams for flood control | fraction | Share of dams used for flood storage
overflow_frac | Dams for overflow control | fraction | Share of dams used for overflow control
navigation_frac | Dams for navigation | fraction | Share of dams used for navigation
tailing_frac | Dams for mine tailings | fraction | Share of dams storing mining by-products
pop_density_2000 | Population density 2000 | people/km² | Mean population density in 2000
pop_density_2005 | Population density 2005 | people/km² | Mean population density in 2005
pop_density_2010 | Population density 2010 | people/km² | Mean population density in 2010
pop_density_2015 | Population density 2015 | people/km² | Mean population density in 2015
pop_density_2020 | Population density 2020 | people/km² | Mean population density in 2020
urban_frac_1985 | Urban share 1985 | fraction | Share of urban land in 1985
urban_frac_1995 | Urban share 1995 | fraction | Share of urban land in 1995
urban_frac_2005 | Urban share 2005 | fraction | Share of urban land in 2005
crops_frac_1985 | Cropland share 1985 | fraction | Share of cropland in 1985
crops_frac_1995 | Cropland share 1995 | fraction | Share of cropland in 1995
crops_frac_2005 | Cropland share 2005 | fraction | Share of cropland in 2005
"""

CATALOG = {}
for line in TABLE.strip().splitlines():
    col, label, unit, desc = [x.strip() for x in line.split("|")]
    CATALOG[col] = {"label": label, "unit": "" if unit == "-" else unit, "desc": desc}

FORCINGS = {
    "prcp": ("Rainfall", "mm/day"), "tmax": ("Maximum temperature", "°C"), "tmin": ("Minimum temperature", "°C"),
    "tavg": ("Mean temperature", "°C"), "srad_lw": ("Long-wave radiation", "W/m²"),
    "srad_sw": ("Short-wave radiation", "W/m²"), "wind_u": ("Wind, east–west part", "m/s"),
    "wind_v": ("Wind, north–south part", "m/s"), "wind": ("Wind speed", "m/s"), "rel_hum": ("Relative humidity", "%"),
    "pet": ("Potential evaporation", "mm/day"), "pet_gleam": ("Potential evaporation (GLEAM)", "mm/day"),
    "aet_gleam": ("Actual evaporation (GLEAM)", "mm/day"), "evap_canopy": ("Canopy evaporation", "mm/day"),
    "evap_surface": ("Soil evaporation", "mm/day"), "sm_lvl1": ("Soil moisture 0–10 cm", "kg/m²"),
    "sm_lvl2": ("Soil moisture 10–35 cm", "kg/m²"), "sm_lvl3": ("Soil moisture 35–100 cm", "kg/m²"),
    "sm_lvl4": ("Soil moisture 1–3 m", "kg/m²"),
}

BASIN_NAMES = {
    "03": "Godavari", "04": "Krishna", "05": "Cauvery", "06": "Subarnarekha", "07": "Brahmani and Baitarni",
    "08": "Mahanadi", "09": "Pennar", "10": "Mahi", "11": "Sabarmati", "12": "Narmada", "13": "Tapi",
    "14": "West flowing rivers, Tapi to Tadri", "15": "West flowing rivers, Tadri to Kanyakumari",
    "16": "East flowing rivers, Mahanadi to Pennar", "17": "East flowing rivers, Pennar to Kanyakumari",
}
