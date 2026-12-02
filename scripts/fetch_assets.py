import os
import sys
import math
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENDOR = ROOT / "app" / "web" / "vendor"
DATA = ROOT / "app" / "data"
VENDOR.mkdir(parents=True, exist_ok=True)
DATA.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "STRATCOM-C2-Studio/8.9"}

VENDOR_FILES = {
    "maplibre-gl.js": "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js",
    "maplibre-gl.css": "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css",
    "pmtiles.js": "https://unpkg.com/pmtiles@3.2.0/dist/pmtiles.js",
    "tailwindcss.js": "https://cdn.tailwindcss.com",
}

def download(url: str, dest: Path):
    if dest.exists() and dest.stat().st_size > 1000:
        print(f"[SKIP] {dest.name} ({dest.stat().st_size:,} bytes)")
        return True
    print(f"[GET]  {url} -> {dest.name}")
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()
    dest.write_bytes(data)
    print(f"[OK]   {dest.name} ({len(data):,} bytes)")
    return True

def main():
    for name, url in VENDOR_FILES.items():
        download(url, VENDOR / name)

    # Download real SRTM Terrarium elevation PNG tiles for Vietnam (z=6, covering lat 8..24, lng 102..116)
    # At z=6: x in [50..52], y in [27..30] (12 tiles, 256x256 each -> real SRTM elevation!)
    dem_tiles_dir = DATA / "srtm_tiles"
    dem_tiles_dir.mkdir(exist_ok=True)
    z = 6
    for x in range(50, 53):
        for y in range(27, 31):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
            dest = dem_tiles_dir / f"{z}_{x}_{y}.png"
            download(url, dest)

    # Also download z=7 high-res SRTM tiles for Central Vietnam (Da Nang / Truong Son / Hai Van)
    # lat 15..17.5, lng 106.5..109.5 -> z=7: x in [101..102], y in [57..59]
    z7 = 7
    for x in range(101, 103):
        for y in range(57, 60):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z7}/{x}/{y}.png"
            dest = dem_tiles_dir / f"{z7}_{x}_{y}.png"
            download(url, dest)

    print("ALL ASSETS DOWNLOADED SUCCESSFULLY.")

if __name__ == "__main__":
    main()
