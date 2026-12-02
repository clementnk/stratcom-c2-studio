"""
STRATCOM C2 STUDIO Desktop Executable Launcher.
Starts the embedded local backend (SRTM DEM + OSM Routing + SQLite + PMTiles Range Server)
and opens a native frameless desktop application window via Microsoft Edge App Mode (WebGL2).
"""
import os
import subprocess
import threading
import time
import webbrowser

from backend.server import APP_VERSION, get_writable_data_dir, start_server


BROWSER_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]


def find_app_browser() -> str:
    return next((p for p in BROWSER_CANDIDATES if os.path.exists(p)), "")


def wait_until_interrupted() -> None:
    try:
        while True:
            time.sleep(1.0)
    except KeyboardInterrupt:
        pass


def open_app_window(url: str) -> None:
    """Opens an Edge/Chrome app window and blocks until it closes; falls back to the default browser."""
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
            subprocess.Popen(cmd).wait()
            return
        except Exception:
            pass
    webbrowser.open(url)
    wait_until_interrupted()


def main():
    port_env = int(os.environ.get("STRATCOM_PORT", "0") or "0")
    headless = os.environ.get("STRATCOM_HEADLESS", "0") == "1"

    server, port, ctx = start_server(port=port_env)
    url = f"http://127.0.0.1:{port}/"
    print(f"[STRATCOM C2 STUDIO {APP_VERSION}] Backend active at {url}")
    print(f"  - SRTM DEM: {ctx.dem.source_label}")
    print(f"  - PMTiles:  {ctx.pmtiles_path.name} ({'OK' if ctx.pmtiles_path.exists() else 'MISSING'})")
    print(f"  - SQLite:   {ctx.db.db_path} ({ctx.db.get_soldier_count():,} soldiers)")

    threading.Thread(target=server.serve_forever, daemon=True).start()

    if headless:
        wait_until_interrupted()
    else:
        open_app_window(url)

    server.shutdown()


if __name__ == "__main__":
    main()
