"""Unit tests for the SRTM DEM engine (vectorized paths must match the scalar reference)."""
import random
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "app"))

from backend.dem_engine import SRTMDEMEngine, haversine_km  # noqa: E402

DEM = SRTMDEMEngine(ROOT / "app" / "data")


class TestDEM(unittest.TestCase):
    def test_grids_loaded(self):
        self.assertGreaterEqual(len(DEM.grids), 1)

    def test_vectorized_matches_scalar(self):
        rnd = random.Random(7)
        lats = [rnd.uniform(8, 24) for _ in range(500)]
        lngs = [rnd.uniform(102, 116) for _ in range(500)]
        vec = DEM.get_elevations(np.array(lats), np.array(lngs))
        ref = np.array([DEM.get_elevation(a, b) for a, b in zip(lats, lngs)])
        np.testing.assert_allclose(vec, ref, atol=1e-3)

    def test_outside_coverage_is_zero(self):
        self.assertEqual(DEM.get_elevation(48.0, 2.0), 0.0)
        self.assertEqual(float(DEM.get_elevations(np.array([48.0]), np.array([2.0]))[0]), 0.0)

    def test_known_terrain(self):
        # Ba Na hills (~1400m) are high; open sea east of Da Nang is 0 (clamped)
        self.assertGreater(DEM.get_elevation(15.995, 107.99), 600)
        self.assertEqual(DEM.get_elevation(16.1, 108.6), 0.0)

    def test_los_blocked_by_mountain_and_clear_over_sea(self):
        blocked = DEM.compute_los(16.07, 108.22, 10, 15.95, 107.85, 10)
        self.assertFalse(blocked["clear"])
        self.assertIsNotNone(blocked["obstruction_point"])
        sea = DEM.compute_los(16.2, 108.6, 30, 16.3, 108.8, 30)
        self.assertTrue(sea["clear"])
        self.assertIsNone(sea["obstruction_point"])

    def test_los_profile_optional(self):
        r = DEM.compute_los(16.0, 108.0, 25, 16.3, 107.8, 25, include_profile=False)
        self.assertEqual(r["profile"], [])

    def test_viewshed_ring_and_shadow(self):
        r = DEM.compute_radar_viewshed(16.0, 108.2, 120, rays=72)
        self.assertEqual(len(r["coords"]), 73)
        self.assertTrue(0.0 <= r["shadow_pct"] <= 100.0)
        # every ring vertex lies within the requested radius (+ small tolerance)
        for lng, lat in r["coords"]:
            self.assertLessEqual(haversine_km(16.0, 108.2, lat, lng), 121.0)
        self.assertEqual(DEM.compute_radar_viewshed(16.0, 108.2, 0.3)["coords"], [])

    def test_missile_profile_modes(self):
        cruise = DEM.compute_missile_terrain_profile(16.0, 108.2, 15.6, 108.4, "KALIBR")
        self.assertIn("TERCOM", cruise["mode"])
        ballistic = DEM.compute_missile_terrain_profile(16.0, 108.2, 15.6, 108.4, "SAM-48N6")
        self.assertIn("BALLISTIC", ballistic["mode"])
        self.assertGreater(max(w["alt_asl_m"] for w in ballistic["waypoints"]), 10000)


if __name__ == "__main__":
    unittest.main()
