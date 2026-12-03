"""
Bakes real SRTM Terrarium PNG tiles into:
1. app/data/vietnam_srtm_dem.npz (fast float16/int16 elevation grids for real-time LOS & Radar masking)
2. app/data/vietnam_tactical.pmtiles (genuine PMTiles v3 archive with shaded relief + bathymetry + contours
   for 100% offline MapLibre GL rendering across z=4..8)
"""
import gzip
import io
import json
import math
import struct
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "app" / "data"
TILES_DIR = DATA / "srtm_tiles"


# ==================== PMTILES V3 HILBERT & VARINT ====================
def _rot(n: int, x: int, y: int, rx: int, ry: int) -> Tuple[int, int]:
    if ry == 0:
        if rx == 1:
            x = n - 1 - x
            y = n - 1 - y
        x, y = y, x
    return x, y


def zxy_to_tileid(z: int, x: int, y: int) -> int:
    if z == 0:
        return 0
    acc = (4**z - 1) // 3
    n = 1 << z
    tx, ty = x, y
    d = 0
    s = n >> 1
    while s > 0:
        rx = 1 if (tx & s) > 0 else 0
        ry = 1 if (ty & s) > 0 else 0
        d += s * s * ((3 * rx) ^ ry)
        tx, ty = _rot(n, tx, ty, rx, ry)
        s >>= 1
    return acc + d


def encode_varint(val: int) -> bytes:
    out = bytearray()
    while True:
        b = val & 0x7F
        val >>= 7
        if val:
            out.append(b | 0x80)
        else:
            out.append(b)
            break
    return bytes(out)


def write_pmtiles_v3(out_path: Path, tiles: List[Tuple[int, int, int, bytes]], bounds: Tuple[float, float, float, float]):
    """
    Writes a spec-compliant PMTiles v3 archive (PNG raster tiles, uncompressed tile payloads, gzipped metadata & root directory).
    """
    # Sort tiles by Hilbert tile_id
    items = sorted(((zxy_to_tileid(z, x, y), z, x, y, payload) for z, x, y, payload in tiles), key=lambda t: t[0])

    min_z = min(t[1] for t in items)
    max_z = max(t[1] for t in items)
    min_lon, min_lat, max_lon, max_lat = bounds
    center_lon = (min_lon + max_lon) / 2.0
    center_lat = (min_lat + max_lat) / 2.0

    # Deduplicate identical tiles (e.g. flat ocean tiles)
    blob_map: Dict[bytes, Tuple[int, int]] = {}
    tile_data = bytearray()
    entries: List[Tuple[int, int, int, int]] = []  # (tile_id, offset, length, run_length)

    for tid, _z, _x, _y, payload in items:
        if payload in blob_map:
            off, length = blob_map[payload]
        else:
            off = len(tile_data)
            length = len(payload)
            tile_data.extend(payload)
            blob_map[payload] = (off, length)
        entries.append((tid, off, length, 1))

    # Serialize PMTiles v3 directory
    dir_buf = bytearray()
    dir_buf.extend(encode_varint(len(entries)))
    last_id = 0
    for tid, _off, _length, _rl in entries:
        dir_buf.extend(encode_varint(tid - last_id))
        last_id = tid
    for _tid, _off, _length, rl in entries:
        dir_buf.extend(encode_varint(rl))
    for _tid, _off, length, _rl in entries:
        dir_buf.extend(encode_varint(length))
    for i, (_tid, off, length, _rl) in enumerate(entries):
        if i > 0 and off == entries[i - 1][1] + entries[i - 1][2]:
            dir_buf.extend(encode_varint(0))
        else:
            dir_buf.extend(encode_varint(off + 1))

    root_dir_gz = gzip.compress(bytes(dir_buf), compresslevel=6)
    metadata_json = json.dumps(
        {
            "name": "STRATCOM Vietnam 2026 Offline Tactical Terrain",
            "format": "png",
            "attribution": "SRTM DEM / STRATCOM C2 Offline",
        }
    ).encode("utf-8")
    metadata_gz = gzip.compress(metadata_json, compresslevel=6)

    root_dir_offset = 127
    root_dir_length = len(root_dir_gz)
    metadata_offset = root_dir_offset + root_dir_length
    metadata_length = len(metadata_gz)
    leaf_dirs_offset = metadata_offset + metadata_length
    leaf_dirs_length = 0
    tile_data_offset = leaf_dirs_offset
    tile_data_length = len(tile_data)

    # Pack 127-byte PMTiles v3 header
    # Magic(7) + Version(1) + 11*uint64(88) + 4*uint8(4) + 2*uint8(2) + 4*int32(16) + uint8(1) + 2*int32(8) = 127 bytes
    header = struct.pack(
        "<7sBQQQQQQQQQQQBBBBBBiiiiBii",
        b"PMTiles",
        3,  # spec version 3
        root_dir_offset,
        root_dir_length,
        metadata_offset,
        metadata_length,
        leaf_dirs_offset,
        leaf_dirs_length,
        tile_data_offset,
        tile_data_length,
        len(entries),       # addressed tiles count
        len(entries),       # tile entries count
        len(blob_map),      # tile contents count
        1,                  # clustered = True
        2,                  # internal_compression = gzip (2)
        1,                  # tile_compression = none (1)
        2,                  # tile_type = PNG (2)
        min_z,
        max_z,
        int(round(min_lon * 1e7)),
        int(round(min_lat * 1e7)),
        int(round(max_lon * 1e7)),
        int(round(max_lat * 1e7)),
        6,                  # center_zoom
        int(round(center_lon * 1e7)),
        int(round(center_lat * 1e7)),
    )
    assert len(header) == 127, f"Header must be 127 bytes, got {len(header)}"

    with open(out_path, "wb") as f:
        f.write(header)
        f.write(root_dir_gz)
        f.write(metadata_gz)
        f.write(tile_data)

    print(f"[PMTILES] Wrote {out_path.name}: {len(entries)} tiles ({len(blob_map)} unique), {out_path.stat().st_size / 1024:.1f} KB")


# ==================== DEM SHADED RELIEF RENDERER ====================
def render_tactical_tile(elev: np.ndarray, pixel_size_m: float) -> bytes:
    """
    Renders a crisp dark-tactical military IR/Topo shaded relief PNG tile from real SRTM elevation data.
    """
    h, w = elev.shape
    # Compute hillshade (NW light azimuth 315 deg, altitude 45 deg)
    dy, dx = np.gradient(elev, pixel_size_m)
    slope = np.arctan(np.hypot(dx, dy) * 2.2)
    aspect = np.arctan2(-dx, dy)
    az = math.radians(315.0)
    alt = math.radians(45.0)
    shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
    shade = np.clip(shade * 1.15, 0.55, 1.35)

    r = np.zeros((h, w), dtype=np.float32)
    g = np.zeros((h, w), dtype=np.float32)
    b = np.zeros((h, w), dtype=np.float32)

    is_sea = elev <= 0.5
    is_land = ~is_sea

    # Bathymetry (clear, bright tactical navy-blue so sea vs land is unmistakably legible)
    depth = np.clip(-elev, 0.0, 4500.0)
    t_sea = np.clip(depth / 3200.0, 0.0, 1.0)
    r[is_sea] = 24.0 + (1.0 - t_sea[is_sea]) * 30.0
    g[is_sea] = 52.0 + (1.0 - t_sea[is_sea]) * 48.0
    b[is_sea] = 86.0 + (1.0 - t_sea[is_sea]) * 58.0

    # Land hypsometric bright tactical green -> olive-tan -> mountain highland ramp
    e_land = np.clip(elev, 0.0, 3200.0)
    t_low = np.clip(e_land / 300.0, 0.0, 1.0)
    t_high = np.clip((e_land - 300.0) / 1500.0, 0.0, 1.0)

    lr = 62.0 + t_low * 46.0 + t_high * 76.0
    lg = 92.0 + t_low * 34.0 + t_high * 46.0
    lb = 58.0 + t_low * 22.0 + t_high * 58.0

    r[is_land] = lr[is_land] * shade[is_land]
    g[is_land] = lg[is_land] * shade[is_land]
    b[is_land] = lb[is_land] * shade[is_land]

    # Coastline crisp bright highlight (where land borders sea)
    sea_pad = np.pad(is_sea, 1, mode="edge")
    coast = is_land & (
        sea_pad[:-2, 1:-1] | sea_pad[2:, 1:-1] | sea_pad[1:-1, :-2] | sea_pad[1:-1, 2:]
    )
    r[coast] = 178.0
    g[coast] = 232.0
    b[coast] = 152.0

    # Clear 250m elevation contour lines on land
    contour_band = np.floor(e_land / 250.0)
    cb_pad = np.pad(contour_band, 1, mode="edge")
    contour = is_land & (e_land > 50.0) & (
        (contour_band != cb_pad[:-2, 1:-1]) | (contour_band != cb_pad[1:-1, :-2])
    )
    r[contour] = np.minimum(255.0, r[contour] + 28.0)
    g[contour] = np.minimum(255.0, g[contour] + 34.0)
    b[contour] = np.minimum(255.0, b[contour] + 22.0)

    rgb = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=-1).astype(np.uint8)
    img = Image.fromarray(rgb, mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def main():
    by_z: Dict[int, Dict[Tuple[int, int], np.ndarray]] = {}
    for p in sorted(TILES_DIR.glob("*.png")):
        parts = p.stem.split("_")
        if len(parts) != 3:
            continue
        z, x, y = int(parts[0]), int(parts[1]), int(parts[2])
        img = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32)
        elev = (img[:, :, 0] * 256.0 + img[:, :, 1] + img[:, :, 2] / 256.0) - 32768.0
        by_z.setdefault(z, {})[(x, y)] = elev

    if 6 not in by_z:
        raise RuntimeError("Missing z=6 SRTM tiles in app/data/srtm_tiles!")

    # Build mosaics for z6 and z7
    save_dict = {}
    mosaics = {}
    for z, tiles in by_z.items():
        xs = sorted({k[0] for k in tiles})
        ys = sorted({k[1] for k in tiles})
        x0, y0 = xs[0], ys[0]
        h = (ys[-1] - y0 + 1) * 256
        w = (xs[-1] - x0 + 1) * 256
        mosaic = np.zeros((h, w), dtype=np.float32)
        for (tx, ty), arr in tiles.items():
            ox = (tx - x0) * 256
            oy = (ty - y0) * 256
            mosaic[oy : oy + 256, ox : ox + 256] = arr
        mosaics[z] = (x0, y0, mosaic)
        save_dict[f"z{z}_z"] = np.int32(z)
        save_dict[f"z{z}_x0"] = np.int32(x0)
        save_dict[f"z{z}_y0"] = np.int32(y0)
        save_dict[f"z{z}_elev"] = np.round(mosaic).astype(np.int16)

    npz_path = DATA / "vietnam_srtm_dem.npz"
    np.savez_compressed(str(npz_path), **save_dict)
    print(f"[DEM] Saved {npz_path.name} ({npz_path.stat().st_size / 1024:.1f} KB)")

    # Helper to sample best-available mosaic at any (z, x, y) tile with smooth bilinear interpolation
    def get_tile_elev(z: int, x: int, y: int) -> np.ndarray:
        if z in by_z and (x, y) in by_z[z]:
            return by_z[z][(x, y)]
        # Prefer highest-res mosaic that covers this tile (check z7, then z6)
        for src_z in (7, 6):
            if src_z not in mosaics:
                continue
            x0, y0, m = mosaics[src_z]
            mh, mw = m.shape
            scale = 2.0 ** (src_z - z)
            px0 = (x * scale - x0) * 256.0
            py0 = (y * scale - y0) * 256.0
            px1 = px0 + scale * 256.0
            py1 = py0 + scale * 256.0
            if src_z == 7 and (px0 < 0 or py0 < 0 or px1 > mw or py1 > mh):
                continue
            # Bilinear interpolation (zero blocky nearest-neighbor artifacts!)
            xs = np.clip(np.linspace(px0, px1, 256, endpoint=False), 0, mw - 1.001)
            ys = np.clip(np.linspace(py0, py1, 256, endpoint=False), 0, mh - 1.001)
            ix = xs.astype(np.int32)
            iy = ys.astype(np.int32)
            fx = (xs - ix)[None, :]
            fy = (ys - iy)[:, None]
            v00 = m[np.ix_(iy, ix)]
            v10 = m[np.ix_(iy, ix + 1)]
            v01 = m[np.ix_(iy + 1, ix)]
            v11 = m[np.ix_(iy + 1, ix + 1)]
            return (
                v00 * (1.0 - fx) * (1.0 - fy)
                + v10 * fx * (1.0 - fy)
                + v01 * (1.0 - fx) * fy
                + v11 * fx * fy
            )
        return np.zeros((256, 256), dtype=np.float32)

    # Generate high-res PMTiles v3 raster pyramid: z=3 (wide zoom-out) through z=9 (sharp tactical zoom-in!)
    pm_tiles: List[Tuple[int, int, int, bytes]] = []
    tile_ranges = {
        3: (range(6, 7), range(3, 4)),
        4: (range(12, 14), range(6, 8)),
        5: (range(25, 27), range(13, 16)),
        6: (range(50, 53), range(27, 31)),
        7: (range(100, 105), range(55, 62)),
    }
    seen_zxy = set()
    for z, (xr, yr) in tile_ranges.items():
        pixel_m = 156543.03 * math.cos(math.radians(16.0)) / (2.0**z)
        for x in xr:
            for y in yr:
                arr = get_tile_elev(z, x, y)
                png_bytes = render_tactical_tile(arr, pixel_m)
                pm_tiles.append((z, x, y, png_bytes))
                seen_zxy.add((z, x, y))

    # Add ALL real high-res z=8 and z=9 SRTM tiles directly for razor-sharp tactical zoom!
    for z in (8, 9):
        if z not in by_z:
            continue
        pixel_m = 156543.03 * math.cos(math.radians(16.0)) / (2.0**z)
        for (x, y), arr in sorted(by_z[z].items()):
            if (z, x, y) in seen_zxy:
                continue
            png_bytes = render_tactical_tile(arr, pixel_m)
            pm_tiles.append((z, x, y, png_bytes))
            seen_zxy.add((z, x, y))

    # Also synthesize smooth z=10 tiles (4x256=512px per z9 tile) for ultra-sharp Da Nang/Hanoi/HCMC close-up!
    if 9 in by_z:
        pixel_m10 = 156543.03 * math.cos(math.radians(16.0)) / (2.0**10)
        for (x9, y9), arr9 in sorted(by_z[9].items()):
            # Upsample 256x256 -> 512x512 smoothly with bilinear interpolation
            ys = np.clip(np.linspace(0, 255, 512), 0, 254.999)
            xs = np.clip(np.linspace(0, 255, 512), 0, 254.999)
            ix, iy = xs.astype(np.int32), ys.astype(np.int32)
            fx, fy = (xs - ix)[None, :], (ys - iy)[:, None]
            up = (
                arr9[np.ix_(iy, ix)] * (1 - fx) * (1 - fy)
                + arr9[np.ix_(iy, ix + 1)] * fx * (1 - fy)
                + arr9[np.ix_(iy + 1, ix)] * (1 - fx) * fy
                + arr9[np.ix_(iy + 1, ix + 1)] * fx * fy
            )
            for dx in (0, 1):
                for dy in (0, 1):
                    sub = up[dy * 256 : (dy + 1) * 256, dx * 256 : (dx + 1) * 256]
                    pm_tiles.append((10, x9 * 2 + dx, y9 * 2 + dy, render_tactical_tile(sub, pixel_m10)))

    pm_path = DATA / "vietnam_tactical.pmtiles"
    write_pmtiles_v3(pm_path, pm_tiles, bounds=(101.25, 5.6, 118.125, 27.0))

    # Sanity test elevations at key Vietnam landmarks
    import sys
    sys.path.insert(0, str(ROOT / "app"))
    from backend.dem_engine import SRTMDEMEngine
    eng = SRTMDEMEngine(DATA)
    for name, la, lo in [
        ("Fansipan (Lào Cai)", 22.3033, 103.7750),
        ("Đèo Hải Vân (Đà Nẵng)", 16.1880, 108.1300),
        ("Đỉnh Bà Nà (Đà Nẵng)", 15.9977, 107.9881),
        ("Ngọc Linh (Kon Tum)", 15.0667, 107.9833),
        ("Sân bay Đà Nẵng", 16.0439, 108.1994),
        ("Biển Đông (Hoàng Sa)", 16.5000, 111.6000),
    ]:
        print(f"  [SRTM CHECK] {name:24s} -> {eng.get_elevation(la, lo):7.1f} m ASL")

    # Test LOS: Da Nang Airport -> West over Ba Na Mountain
    los_blocked = eng.compute_los(16.0439, 108.1994, 25, 15.9500, 107.7500, 50)
    los_sea = eng.compute_los(16.0439, 108.1994, 25, 16.1500, 108.6000, 50)
    print(f"  [LOS CHECK] Đà Nẵng -> Tây Trường Sơn: clear={los_blocked['clear']}, max_obstr={los_blocked['max_obstruction_m']}m, peak={los_blocked['max_terrain_m']}m")
    print(f"  [LOS CHECK] Đà Nẵng -> Biển Đông:      clear={los_sea['clear']}, max_obstr={los_sea['max_obstruction_m']}m")


if __name__ == "__main__":
    main()
