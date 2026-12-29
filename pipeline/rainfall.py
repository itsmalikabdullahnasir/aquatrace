"""Yearly rainfall for each district centre from NASA POWER (free, no key)."""
import csv
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = (
    "https://power.larc.nasa.gov/api/temporal/monthly/point?parameters=PRECTOTCORR"
    "&community=AG&longitude={lon}&latitude={lat}&start=2002&end=2025&format=JSON"
)


def fetch(p: dict) -> list:
    for attempt in range(4):
        try:
            with urllib.request.urlopen(URL.format(**p), timeout=60) as r:
                data = json.load(r)["properties"]["parameter"]["PRECTOTCORR"]
            # Keys are YYYYMM; month 13 is the yearly mean in mm per day.
            return [[p["slug"], int(k[:4]), round(v * 365.25)] for k, v in data.items() if k.endswith("13") and v >= 0]
        except OSError:
            time.sleep(3 * (attempt + 1))
    raise SystemExit(f"No rainfall for {p['slug']}")


def main() -> None:
    districts = [f["properties"] for f in json.loads((ROOT / "data" / "districts.geojson").read_text())["features"]]
    with ThreadPoolExecutor(4) as pool:
        rows = [r for part in pool.map(fetch, districts) for r in part]
    with open(ROOT / "data" / "rainfall.csv", "w", newline="") as out:
        writer = csv.writer(out)
        writer.writerow(["district", "year", "rain_mm"])
        writer.writerows(rows)
    print(len(rows), "district-years")


if __name__ == "__main__":
    main()
