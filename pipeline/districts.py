"""Punjab and KP district shapes from geoBoundaries, simplified for the web."""
import json
import zipfile
from pathlib import Path

from shapely.geometry import mapping, shape

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "geoboundaries-pak-adm2.zip"
OUT = ROOT / "data" / "districts.geojson"

PUNJAB = """Attock Bahawalnagar Bahawalpur Bhakkar Chakwal Dera_Ghazi_Khan Faisalabad Gujranwala
Gujrat Hafizabad Jhang Jhelum Kasur Khanewal Khushab Lahore Layyah Lodhran Mandi_Bahauddin Mianwali
Multan Muzaffargarh Narowal Okara Pakpattan Rahim_Yar_Khan Rajanpur Rawalpindi Sahiwal Sargodha
Sheikhpura Sialkot Toba_Tek_Singh Vihari""".split()
KP = """Abbottabad Bajaur Bannu Battagram Buner Charsadda Chitral Dera_Ismail_Khan Hangu Haripur
Karak Khyber Kohat Kohistan Kurram Lakki_Marwat Lower_Dir Malakand Mansehra Mardan Mohmand
North_Waziristan Nowshera Orakzai Peshawar Shangla South_Waziristan Swabi Swat Tank
Upper_Dir""".split()
PROVINCE = {n.replace("_", " "): "Punjab" for n in PUNJAB}
PROVINCE |= {n.replace("_", " "): "Khyber Pakhtunkhwa" for n in KP}
RENAME = {"Sheikhpura": "Sheikhupura"}


def slug(name: str) -> str:
    return name.lower().replace(" ", "-")


def main() -> None:
    with zipfile.ZipFile(RAW) as z:
        source = json.loads(z.read("geoBoundaries-PAK-ADM2.geojson"))
    features = []
    for f in source["features"]:
        original = f["properties"]["shapeName"].strip()
        if original not in PROVINCE:
            continue
        name = RENAME.get(original, original)
        geom = shape(f["geometry"]).buffer(0).simplify(0.008, preserve_topology=True)
        centre = geom.representative_point()
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "slug": slug(name),
                    "name": name,
                    "province": PROVINCE[original],
                    "lon": round(centre.x, 4),
                    "lat": round(centre.y, 4),
                },
                "geometry": json.loads(json.dumps(mapping(geom)), parse_float=lambda x: round(float(x), 4)),
            }
        )
    missing = set(PROVINCE) - {f["properties"]["shapeName"].strip() for f in source["features"]}
    if missing:
        raise SystemExit(f"Not found in the boundary file: {sorted(missing)}")
    features.sort(key=lambda f: f["properties"]["slug"])
    OUT.write_text(json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")))
    print(len(features), "districts,", OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
