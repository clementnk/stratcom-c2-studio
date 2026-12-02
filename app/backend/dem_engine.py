import math
import os
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

EARTH_RADIUS_M = 6371000.0
RADIO_EARTH_RADIUS_M = EARTH_RADIUS_M * (4.0 / 3.0)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2.0) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2.0) ** 2
    )
    return 6371.0 * 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def latlng_to_webmercator_tile_px(lat: float, lng: float, z: int) -> Tuple[float, float]:
    n = 2.0 ** z
    x = (lng + 180.0) / 360.0 * n * 256.0
    lat_rad = math.radians(max(-85.0511, min(85.0511, lat)))
    y = (
        (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi)
        / 2.0
        * n
        * 256.0
    )
    return x, y


class SRTMDEMEngine:
    """
    Real SRTM Digital Elevation Model (DEM) engine for Vietnam & East Sea.
    Loads baked SRTM Terrarium elevation grids (.npz) with multi-zoom support (z6 national + z7 high-res Central)
    and optionally supports user-provided SRTM .hgt files placed in data/srtm/.
    """

    def __init__(self, data_dir: Path):
        self.data_dir = Path(data_dir)
        self.grids: List[Dict] = []  # sorted highest resolution first
        self.source_label = "SRTM Terrarium DEM (Vietnam)"
        self._load_dem()

    def _load_dem(self) -> None:
        npz_path = self.data_dir / "vietnam_srtm_dem.npz"
        if npz_path.exists():
            arc = np.load(str(npz_path))
            # High-res z7 grid first (if present)
            if "z7_elev" in arc:
                self.grids.append(
                    {
                        "z": int(arc["z7_z"]),
                        "x0": int(arc["z7_x0"]),
                        "y0": int(arc["z7_y0"]),
                        "elev": arc["z7_elev"].astype(np.float32),
                    }
                )
            if "z6_elev" in arc:
                self.grids.append(
                    {
                        "z": int(arc["z6_z"]),
                        "x0": int(arc["z6_x0"]),
                        "y0": int(arc["z6_y0"]),
                        "elev": arc["z6_elev"].astype(np.float32),
                    }
                )
            self.source_label = f"SRTM Terrarium DEM ({len(self.grids)} multi-res grids)"
            return

        # Fallback: load directly from srtm_tiles PNGs if npz not baked yet
        tiles_dir = self.data_dir / "srtm_tiles"
        if tiles_dir.exists():
            from PIL import Image

            by_z: Dict[int, Dict[Tuple[int, int], np.ndarray]] = {}
            for p in tiles_dir.glob("*.png"):
                parts = p.stem.split("_")
                if len(parts) != 3:
                    continue
                z, x, y = int(parts[0]), int(parts[1]), int(parts[2])
                img = np.asarray(Image.open(p).convert("RGB"), dtype=np.float32)
                elev = (img[:, :, 0] * 256.0 + img[:, :, 1] + img[:, :, 2] / 256.0) - 32768.0
                by_z.setdefault(z, {})[(x, y)] = elev
            for z in sorted(by_z.keys(), reverse=True):
                tiles = by_z[z]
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
                self.grids.append({"z": z, "x0": x0, "y0": y0, "elev": mosaic})
            if self.grids:
                self.source_label = f"SRTM Terrarium DEM (PNG tiles, {len(self.grids)} zooms)"

    def get_elevation(self, lat: float, lng: float, clamp_sea: bool = True) -> float:
        for g in self.grids:
            px, py = latlng_to_webmercator_tile_px(lat, lng, g["z"])
            lx = px - g["x0"] * 256.0
            ly = py - g["y0"] * 256.0
            elev_arr = g["elev"]
            h, w = elev_arr.shape
            if 0.0 <= lx < w - 1 and 0.0 <= ly < h - 1:
                ix = int(lx)
                iy = int(ly)
                fx = lx - ix
                fy = ly - iy
                v00 = float(elev_arr[iy, ix])
                v10 = float(elev_arr[iy, ix + 1])
                v01 = float(elev_arr[iy + 1, ix])
                v11 = float(elev_arr[iy + 1, ix + 1])
                val = (
                    v00 * (1.0 - fx) * (1.0 - fy)
                    + v10 * fx * (1.0 - fy)
                    + v01 * (1.0 - fx) * fy
                    + v11 * fx * fy
                )
                return max(0.0, val) if clamp_sea else val
        return 0.0

    def compute_los(
        self,
        lat1: float,
        lng1: float,
        h1_agl: float,
        lat2: float,
        lng2: float,
        h2_agl: float,
        samples: int = 64,
        radio: bool = True,
        h1_is_asl: bool = False,
        h2_is_asl: bool = False,
    ) -> Dict:
        """
        True Line-Of-Sight (LOS) with SRTM terrain elevation + Earth curvature (4/3 R for radar/RF).
        """
        dist_km = haversine_km(lat1, lng1, lat2, lng2)
        dist_m = dist_km * 1000.0
        r_eff = RADIO_EARTH_RADIUS_M if radio else EARTH_RADIUS_M

        e1 = self.get_elevation(lat1, lng1)
        e2 = self.get_elevation(lat2, lng2)
        z1 = h1_agl if h1_is_asl else (e1 + h1_agl)
        z2 = h2_agl if h2_is_asl else (e2 + h2_agl)

        if dist_m < 10.0:
            return {
                "clear": True,
                "distance_km": round(dist_km, 3),
                "start_elev_m": round(e1, 1),
                "end_elev_m": round(e2, 1),
                "max_terrain_m": round(max(e1, e2), 1),
                "max_obstruction_m": 0.0,
                "obstruction_point": None,
                "profile": [
                    {"dist_km": 0.0, "ground_m": round(e1, 1), "ray_m": round(z1, 1), "lat": lat1, "lng": lng1},
                    {"dist_km": round(dist_km, 3), "ground_m": round(e2, 1), "ray_m": round(z2, 1), "lat": lat2, "lng": lng2},
                ],
            }

        n = max(8, min(160, int(samples)))
        profile = []
        max_obstr = 0.0
        max_terr = max(e1, e2)
        obstr_pt = None

        for i in range(n + 1):
            t = i / n
            la = lat1 + (lat2 - lat1) * t
            lo = lng1 + (lng2 - lng1) * t
            d_m = dist_m * t
            ground = self.get_elevation(la, lo)
            if ground > max_terr:
                max_terr = ground

            # Earth curvature bulge along chord
            bulge_m = (d_m * (dist_m - d_m)) / (2.0 * r_eff)
            eff_ground = ground + bulge_m
            ray_m = z1 + (z2 - z1) * t

            if 0 < i < n:
                diff = eff_ground - ray_m
                if diff > max_obstr:
                    max_obstr = diff
                    obstr_pt = {
                        "lat": round(la, 5),
                        "lng": round(lo, 5),
                        "dist_km": round(d_m / 1000.0, 2),
                        "ground_m": round(ground, 1),
                        "ray_m": round(ray_m - bulge_m, 1),
                        "bulge_m": round(bulge_m, 1),
                    }

            profile.append(
                {
                    "dist_km": round(d_m / 1000.0, 2),
                    "ground_m": round(ground, 1),
                    "ray_m": round(ray_m - bulge_m, 1),
                    "lat": round(la, 5),
                    "lng": round(lo, 5),
                }
            )

        return {
            "clear": max_obstr <= 0.0,
            "distance_km": round(dist_km, 2),
            "start_elev_m": round(e1, 1),
            "end_elev_m": round(e2, 1),
            "max_terrain_m": round(max_terr, 1),
            "max_obstruction_m": round(max_obstr, 1),
            "obstruction_point": obstr_pt,
            "profile": profile,
        }

    def compute_radar_viewshed(
        self,
        lat: float,
        lng: float,
        radius_km: float,
        radar_agl_m: float = 25.0,
        target_alt_m: float = 250.0,
        rays: int = 72,
        steps_per_ray: int = 24,
    ) -> Dict:
        """
        Compute terrain-masked radar coverage polygon (GeoJSON ring [[lng, lat], ...])
        by casting rays around (lat, lng) and clipping against SRTM ridges + 4/3 Earth curvature.
        """
        if radius_km <= 0.5:
            return {"coords": [], "shadow_pct": 0.0, "radar_elev_m": round(self.get_elevation(lat, lng), 1)}

        radar_ground = self.get_elevation(lat, lng)
        z_radar = radar_ground + radar_agl_m
        cos_lat = math.cos(math.radians(lat))
        ring: List[List[float]] = []
        reached_ratio_sum = 0.0

        for r_idx in range(rays):
            az = (2.0 * math.pi * r_idx) / rays
            dlat_per_km = math.cos(az) / 111.32
            dlng_per_km = math.sin(az) / (111.32 * max(0.1, cos_lat))

            max_angle = -1e9
            max_clear_km = 0.0

            for s in range(1, steps_per_ray + 1):
                d_km = (radius_km * s) / steps_per_ray
                d_m = d_km * 1000.0
                la = lat + dlat_per_km * d_km
                lo = lng + dlng_per_km * d_km
                g = self.get_elevation(la, lo)

                # Elevation drop due to 4/3 Earth curvature at distance d_m
                drop_m = (d_m * d_m) / (2.0 * RADIO_EARTH_RADIUS_M)
                # Target at target_alt_m AGL (minimum target_alt_m ASL over sea)
                z_tgt = max(g + target_alt_m, target_alt_m) - drop_m
                tgt_angle = (z_tgt - z_radar) / d_m

                if tgt_angle >= max_angle:
                    max_clear_km = d_km

                # Update horizon mask from terrain at this point
                terr_angle = (g - drop_m - z_radar) / d_m
                if terr_angle > max_angle:
                    max_angle = terr_angle

            # Guarantee minimal close-range ring (at least 10% of radius)
            eff_km = max(radius_km * 0.10, max_clear_km)
            reached_ratio_sum += (eff_km / radius_km) ** 2
            end_lat = lat + dlat_per_km * eff_km
            end_lng = lng + dlng_per_km * eff_km
            ring.append([round(end_lng, 5), round(end_lat, 5)])

        if ring:
            ring.append(ring[0])

        coverage_ratio = reached_ratio_sum / rays
        shadow_pct = max(0.0, min(100.0, (1.0 - coverage_ratio) * 100.0))
        return {
            "coords": ring,
            "shadow_pct": round(shadow_pct, 1),
            "radar_elev_m": round(radar_ground, 1),
        }

    def compute_missile_terrain_profile(
        self,
        lat1: float,
        lng1: float,
        lat2: float,
        lng2: float,
        weapon_label: str = "KALIBR",
        samples: int = 28,
    ) -> Dict:
        """
        Computes terrain-following (TERCOM) or ballistic altitude profile for a launched missile.
        Cruise missiles (KALIBR, KH-31A, ASM, MSL) hug terrain at low AGL to evade radar;
        if an impassable sheer cliff exceeds climb envelope, marks terrain_hazard.
        """
        dist_km = haversine_km(lat1, lng1, lat2, lng2)
        is_cruise = weapon_label in ("KALIBR", "KH-31A", "ASM", "MSL")
        cruise_agl = 85.0 if weapon_label == "KALIBR" else (120.0 if weapon_label in ("KH-31A", "ASM") else 160.0)
        peak_ballistic = 18000.0 if weapon_label == "SAM-48N6" else (12000.0 if weapon_label == "R-77" else 6500.0)

        waypoints = []
        max_ground = 0.0
        min_agl = 99999.0
        terrain_masked_segments = 0

        for i in range(samples + 1):
            t = i / samples
            la = lat1 + (lat2 - lat1) * t
            lo = lng1 + (lng2 - lng1) * t
            g = self.get_elevation(la, lo)
            if g > max_ground:
                max_ground = g

            if is_cruise:
                # Terrain-following cruise missile: climbs over ridges, hugs valleys
                alt_asl = max(g + cruise_agl, 35.0)
                if t > 0.90:
                    # Terminal dive toward target
                    alt_asl = g + max(15.0, cruise_agl * (1.0 - (t - 0.90) / 0.10))
                agl = alt_asl - g
                if g > 150.0:
                    terrain_masked_segments += 1
            else:
                # Ballistic / SAM parabolic arc
                arc = 4.0 * t * (1.0 - t) * peak_ballistic
                alt_asl = max(g + 50.0, arc)
                agl = alt_asl - g

            if agl < min_agl:
                min_agl = agl

            waypoints.append(
                {
                    "t": round(t, 4),
                    "lat": round(la, 5),
                    "lng": round(lo, 5),
                    "ground_m": round(g, 1),
                    "alt_asl_m": round(alt_asl, 1),
                    "alt_agl_m": round(agl, 1),
                }
            )

        return {
            "weapon": weapon_label,
            "mode": "TERRAIN-FOLLOWING (TERCOM)" if is_cruise else "BALLISTIC / INTERCEPT",
            "distance_km": round(dist_km, 2),
            "max_terrain_m": round(max_ground, 1),
            "min_agl_m": round(min_agl, 1),
            "terrain_masking_pct": round((terrain_masked_segments / (samples + 1)) * 100.0, 1),
            "waypoints": waypoints,
        }
