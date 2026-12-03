"""
Downloads high-resolution SRTM Terrarium elevation tiles (z=8 and z=9) for Vietnam's 4 major theaters
(Da Nang/Central, Hanoi/Haiphong, HCMC/Bien Hoa, Cam Ranh/Nha Trang) so zoomed-in maps are sharp and clear.
"""
import math
import urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parent.parent
TILES_DIR = ROOT / "app" / "data" / "srtm_tiles"
TILES_DIR.mkdir(parents=True, exist_ok=True)
HEADERS = {"User-Agent": "STRATCOM-C2-Studio/9.7"}


def latlng_to_tile(lat: float, lng: float, z: int):
    n = 2 ** z
    x = int((lng + 180.0) / 360.0 * n)
    lat_rad = math.radians(lat)
    y = int((1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n)
    return x, y


def download_tile(task):
    z, x, y = task
    dest = TILES_DIR / f"{z}_{x}_{y}.png"
    if dest.exists() and dest.stat().st_size > 1000:
        return "skip"
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25) as r:
        dest.write_bytes(r.read())
    return "ok"


def main():
    tasks = set()

    # z=8 for all 4 major theaters (Da Nang, Hanoi/Haiphong, HCMC/Mekong, Cam Ranh/Nha Trang)
    theaters_z8 = [
        (15.2, 16.7, 107.2, 108.9),   # Central (Hue - Da Nang - Quang Nam - Quang Ngai)
        (20.4, 21.8, 105.4, 107.4),   # North (Hanoi - Hai Phong - Ha Long - Lang Son)
        (10.0, 11.4, 105.8, 107.3),   # South (HCMC - Bien Hoa - Tay Ninh - Can Tho)
        (11.5, 12.6, 108.6, 109.6),   # Cam Ranh - Nha Trang
    ]
    for lat1, lat2, lng1, lng2 in theaters_z8:
        x1, y2 = latlng_to_tile(lat1, lng1, 8)
        x2, y1 = latlng_to_tile(lat2, lng2, 8)
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                tasks.add((8, x, y))

    # z=9 ultra-sharp for core tactical zones (Da Nang, Hanoi, HCMC)
    cores_z9 = [
        (15.75, 16.30, 107.85, 108.55),  # Da Nang - Hai Van - Ba Na - Hoi An
        (20.80, 21.25, 105.65, 106.85),  # Hanoi - Hai Phong
        (10.65, 11.10, 106.45, 106.95),  # HCMC - Bien Hoa
    ]
    for lat1, lat2, lng1, lng2 in cores_z9:
        x1, y2 = latlng_to_tile(lat1, lng1, 9)
        x2, y1 = latlng_to_tile(lat2, lng2, 9)
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                tasks.add((9, x, y))

    print(f"Fetching {len(tasks)} high-res SRTM tiles (z=8 & z=9)...")
    ok = skip = err = 0
    with ThreadPoolExecutor(max_workers=8) as ex:
        for res in ex.map(download_tile, sorted(tasks)):
            if res == "ok":
                ok += 1
            elif res == "skip":
                skip += 1
            else:
                err += 1
    print(f"Done: {ok} downloaded, {skip} skipped, {err} errors.")


if __name__ == "__main__":
    main()
