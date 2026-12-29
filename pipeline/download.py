"""Fetch the newest NASA GSFC mascon file. Its name changes with every release."""
import re
import urllib.request
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]
PAGE = "https://earth.gsfc.nasa.gov/geo/data/grace-mascons"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; aquatrace-research/1.0)"}


def newest(html: str) -> str:
    links = re.findall(r'href="([^"]*GSFC\.glb_\.\d{6}_(\d{6})_[^"]*OBP-ICE6GD_HALFDEGREE\.nc)"', html)
    if not links:
        raise SystemExit("NASA's page no longer lists the half-degree file.")
    return max(links, key=lambda x: x[1])[0]


def main() -> None:
    with urllib.request.urlopen(urllib.request.Request(PAGE, headers=HEADERS), timeout=60) as r:
        url = urljoin(PAGE, newest(r.read().decode("utf-8", "replace")))
    out = ROOT / "data" / "raw" / "gsfc_mascons.nc"
    out.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=120) as r, open(out, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    print("saved", url.rsplit("/", 1)[1])


if __name__ == "__main__":
    main()
