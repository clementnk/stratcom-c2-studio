"""
STRATCOM C2 STUDIO v9.0 Desktop Executable Launcher.
Starts the embedded local backend (SRTM DEM + OSM Routing + SQLite + PMTiles Range Server)
and opens a native frameless desktop application window via Microsoft Edge App Mode (WebGL2).
"""
import os
import subprocess
import sys
import threading
import time
import webbrowser
from pathlib import Path

from backend.server import start_server, get_writable_data_dir


EDGE_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]


def find_app_browser() -> str:
    for p in EDGE_CANDIDATES:
        if os.path.exists(p):
            return p
    return ""


def main():
    port_env = int(os.environ.get("STRATCOM_PORT", "0") or "0")
    no_browser = os.environ.get("STRATCOM_HEADLESS", "0") == "1"

    server, port, ctx = start_server(port=port_env)
    url = f"http://127.0.0.1:{port}/"
    print(f"[STRATCOM C2 STUDIO v9.0] Backend active at {url}")
    print(f"  - SRTM DEM: {ctx.dem.source_label}")
    print(f"  - PMTiles:  {ctx.pmtiles_path.name} ({'OK' if ctx.pmtiles_path.exists() else 'MISSING'})")
    print(f"  - SQLite:   {ctx.db.db_path} ({ctx.db.get_soldier_count():,} soldiers)")

    srv_thread = threading.Thread(target=server.serve_forever, daemon=True)
    srv_thread.start()

    if no_browser:
        try:
            while True:
                time.sleep(1.0)
        except KeyboardInterrupt:
            server.shutdown()
        return

    browser_exe = find_app_browser()
    if browser_exe:
        profile_dir = get_writable_data_dir() / "webview_profile"
        profile_dir.mkdir(parents=True, exist_ok=True)
        cmd = [
            browser_exe,
            f"--app={url}",
            f"--user-data-dir={profile_dir}",
            "--window-size=1600,960",
            "--disable-features=TranslateUI",
            "--no-first-run",
            "--no-default-browser-check",
        ]
        try:
            proc = subprocess.Popen(cmd)
            proc.wait()
        except Exception:
            webbrowser.open(url)
            try:
                while True:
                    time.sleep(1.0)
            except KeyboardInterrupt:
                pass
    else:
        webbrowser.open(url)
        try:
            while True:
                time.sleep(1.0)
        except KeyboardInterrupt:
            pass

    server.shutdown()


if __name__ == "__main__":
    main()
