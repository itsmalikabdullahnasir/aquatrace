"""Average NASA's GRACE / GRACE-FO water storage over each district, month by month.

Source: NASA GSFC mascons RL06 v2.0 (half-degree file). One mascon covers about
100 km and the true resolution is nearer 300 km, so neighbouring districts share
most of their signal. The values are changes in ALL water (groundwater, soil,
rivers, snow), not groundwater alone.
"""
import csv
import json
from datetime import datetime, timedelta
from pathlib import Path

import netCDF4
import numpy as np
from shapely import STRtree, box
from shapely.geometry import shape
from trend import fit_trend

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "gsfc_mascons.nc"


def weights(geom, lons, lats, cells, tree) -> np.ndarray:
    """Share of the district inside each half-degree cell, corrected for latitude."""
    w = np.zeros((len(lats), len(lons)))
    for k in tree.query(geom):
        cell = cells[k]
        i, j = divmod(int(k), len(lons))
        w[i, j] = geom.intersection(cell).area * np.cos(np.radians(lats[i]))
    return w / w.sum()


def main() -> None:
    districts = json.loads((ROOT / "data" / "districts.geojson").read_text())["features"]
    d = netCDF4.Dataset(RAW)
    lon, lat = d["lon"][:].data, d["lat"][:].data
    lon180 = np.where(lon > 180, lon - 360, lon)
    jj = np.where((lon180 > 68) & (lon180 < 77))[0]
    ii = np.where((lat > 27) & (lat < 38))[0]
    lons, lats = lon180[jj], lat[ii]
    grid = np.ma.filled(d["lwe_thickness"][:, ii, jj].astype(float), np.nan)
    start = datetime(2002, 1, 1)
    dates = [start + timedelta(days=float(x)) for x in d["time"][:]]
    years = np.array([x.year + (x.timetuple().tm_yday - 0.5) / 365.25 for x in dates])

    cells = [box(x - 0.25, y - 0.25, x + 0.25, y + 0.25) for y in lats for x in lons]
    tree = STRtree(cells)
    base = (years >= 2004) & (years < 2010)
    rows, trends = [], {}
    for f in districts:
        w = weights(shape(f["geometry"]), lons, lats, cells, tree)
        series = np.nansum(grid * w, axis=(1, 2))
        series = series - series[base].mean()
        slug = f["properties"]["slug"]
        rows += [[slug, x.strftime("%Y-%m-%d"), round(v, 2)] for x, v in zip(dates, series)]
        recent = years >= 2015
        trends[slug] = {
            "all": fit_trend(years, series),
            "since2015": fit_trend(years[recent], series[recent]),
            "latest_cm": round(float(series[-1]), 1),
            "last12_cm": round(float(series[-12:].mean()), 1),
            "months": len(series),
        }
    with open(ROOT / "data" / "satellite_tws.csv", "w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(["district", "month", "anomaly_cm"])
        writer.writerows(rows)
    result = {"first": dates[0].strftime("%Y-%m-%d"), "last": dates[-1].strftime("%Y-%m-%d"), "districts": trends}
    (ROOT / "data" / "satellite_trends.json").write_text(json.dumps(result, indent=1))
    print(len(rows), "readings,", result["first"], "to", result["last"])


if __name__ == "__main__":
    main()
