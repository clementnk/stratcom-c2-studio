"""
STRATCOM C2 STUDIO Desktop Executable Launcher.
Starts the embedded local backend (SRTM DEM + OSM Routing + SQLite + PMTiles Range Server)
and opens a native frameless desktop application window via Microsoft Edge App Mode (WebGL2).

Process lifetime:
- Single instance: a second launch just opens a window on the already-running server and exits.
- Edge/Chrome app window: the app exits when that window closes.
- Default-browser fallback: a heartbeat watchdog exits when the page has been closed.
"""
import json
import logging
import os
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Optional

from backend.server import APP_VERSION, get_writable_data_dir, start_server

log = logging.getLogger("stratcom.launcher")

BROWSER_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]

# Watchdog thresholds (seconds). Hidden/minimized pages get timers throttled to ~1/min, hence the margins.
HEARTBEAT_TIMEOUT_S = 150
NO_PAGE_TIMEOUT_S = 180
BYE_GRACE_S = 20
WATCHDOG_POLL_S = 5.0


# ------------------------------------------------------------------------------------------- logging
def setup_logging(data_dir: Path) -> None:
    level = logging.DEBUG if os.environ.get("STRATCOM_DEBUG") else logging.INFO
    fmt = logging.Formatter("%(asctime)s %(levelname)s [%(name)s] %(message)s")
    root = logging.getLogger()
    root.setLevel(level)
    fh = RotatingFileHandler(data_dir / "app.log", maxBytes=1_000_000, backupCount=3, encoding="utf-8")
    fh.setFormatter(fmt)
    root.addHandler(fh)
    if sys.stderr is not None:  # dev mode / console build
        sh = logging.StreamHandler()
        sh.setFormatter(fmt)
        root.addHandler(sh)

    def _excepthook(exc_type, exc, tb):
        logging.getLogger("stratcom").critical("Uncaught exception", exc_info=(exc_type, exc, tb))

    sys.excepthook = _excepthook
    threading.excepthook = lambda a: _excepthook(a.exc_type, a.exc_value, a.exc_traceback)


def show_message(text: str) -> None:
    """Native message box (the windowed .exe has no console)."""
    try:
        import ctypes

        ctypes.windll.user32.MessageBoxW(None, text, f"STRATCOM C2 STUDIO {APP_VERSION}", 0x40)
    except Exception:
        print(text)


# ------------------------------------------------------------------------------------ single instance
class SingleInstance:
    """Holds an OS-level lock on <data_dir>/instance.lock for the lifetime of the process."""

    def __init__(self, data_dir: Path):
        self.lock_path = data_dir / "instance.lock"
        self.info_path = data_dir / "instance.json"
        self._fh = None

    def acquire(self) -> bool:
        self._fh = open(self.lock_path, "a+b")
        try:
            if os.name == "nt":
                import msvcrt

                self._fh.seek(0)
                msvcrt.locking(self._fh.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(self._fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
        except OSError:
            self._fh.close()
            self._fh = None
            return False

    def publish(self, port: int) -> None:
        self.info_path.write_text(json.dumps({"port": port, "pid": os.getpid()}), encoding="utf-8")

    def running_url(self) -> Optional[str]:
        """URL of the already-running instance, if it answers."""
        try:
            port = int(json.loads(self.info_path.read_text(encoding="utf-8"))["port"])
            url = f"http://127.0.0.1:{port}/"
            with urllib.request.urlopen(url + "api/health", timeout=3) as r:
                if r.status == 200:
                    return url
        except Exception:
            pass
        return None


# ------------------------------------------------------------------------------------------ browser
def find_app_browser() -> str:
    return next((p for p in BROWSER_CANDIDATES if os.path.exists(p)), "")


def app_browser_cmd(browser_exe: str, url: str) -> list:
    profile_dir = get_writable_data_dir() / "webview_profile"
    profile_dir.mkdir(parents=True, exist_ok=True)
    return [
        browser_exe,
        f"--app={url}",
        f"--user-data-dir={profile_dir}",
        "--window-size=1600,960",
        "--disable-features=TranslateUI",
        "--no-first-run",
        "--no-default-browser-check",
    ]


def heartbeat_watchdog(ctx, stop: threading.Event) -> None:
    """Sets `stop` once the browser page is gone (no heartbeat / explicit bye)."""
    while not stop.wait(WATCHDOG_POLL_S):
        now = time.monotonic()
        if ctx.bye_at is not None and now - ctx.bye_at > BYE_GRACE_S:
            log.info("Page closed (bye) - shutting down")
            break
        if ctx.last_heartbeat is None:
            if now - ctx.started_at > NO_PAGE_TIMEOUT_S:
                log.info("No page connected after %ss - shutting down", NO_PAGE_TIMEOUT_S)
                break
        elif now - ctx.last_heartbeat > HEARTBEAT_TIMEOUT_S:
            log.info("No heartbeat for %ss - shutting down", HEARTBEAT_TIMEOUT_S)
            break
    stop.set()


def run_ui(url: str, ctx, stop: threading.Event) -> None:
    browser_exe = find_app_browser()
    if browser_exe:
        try:
            launched_at = time.monotonic()
            proc = subprocess.Popen(app_browser_cmd(browser_exe, url))

            def _wait():
                proc.wait()
                elapsed = time.monotonic() - launched_at
                if elapsed < 5.0:
                    # Edge/Chrome handed off the --app window to an already-running browser/Startup Boost process
                    # and exited immediately. Keep the backend alive and track liveness via heartbeat_watchdog.
                    log.info(
                        "Browser launcher exited after %.2fs (code %s — handed off to existing browser); "
                        "keeping backend alive with heartbeat watchdog",
                        elapsed,
                        proc.returncode,
                    )
                    threading.Thread(target=heartbeat_watchdog, args=(ctx, stop), daemon=True).start()
                    return
                log.info("App window closed after %.1fs (exit code %s)", elapsed, proc.returncode)
                stop.set()

            threading.Thread(target=_wait, daemon=True).start()
            return
        except Exception:
            log.exception("Could not start app browser; falling back to default browser")
    webbrowser.open(url)
    threading.Thread(target=heartbeat_watchdog, args=(ctx, stop), daemon=True).start()


# --------------------------------------------------------------------------------------------- main
def main():
    data_dir = get_writable_data_dir()
    # Keep every temp file (SQLite temp, Edge app-window temp...) on the app's drive, not C:\...\Temp.
    # Child processes (the Edge/Chrome window) inherit this environment.
    tmp_dir = data_dir / "tmp"
    tmp_dir.mkdir(exist_ok=True)
    os.environ["TMP"] = os.environ["TEMP"] = os.environ["SQLITE_TMPDIR"] = str(tmp_dir)
    setup_logging(data_dir)
    headless = os.environ.get("STRATCOM_HEADLESS", "0") == "1"

    instance = SingleInstance(data_dir)
    if not instance.acquire():
        url = instance.running_url()
        log.info("Another instance is running (%s)", url)
        if headless:
            return
        if url:
            browser_exe = find_app_browser()
            if browser_exe:
                subprocess.Popen(app_browser_cmd(browser_exe, url))  # Edge reuses the running profile window
            else:
                webbrowser.open(url)
        else:
            show_message("STRATCOM C2 STUDIO đang chạy (đang khởi động hoặc bị treo). Vui lòng thử lại sau ít giây.")
        return

    port_env = int(os.environ.get("STRATCOM_PORT", "0") or "0")
    server, port, ctx = start_server(port=port_env)
    instance.publish(port)
    url = f"http://127.0.0.1:{port}/"
    log.info("STRATCOM C2 STUDIO %s backend active at %s", APP_VERSION, url)
    log.info("SRTM DEM: %s", ctx.dem.source_label)
    log.info("PMTiles: %s (%s)", ctx.pmtiles_path.name, "OK" if ctx.pmtiles_path.exists() else "MISSING")
    log.info("SQLite: %s (%s soldiers)", ctx.db.db_path, f"{ctx.db.get_soldier_count():,}")

    threading.Thread(target=server.serve_forever, daemon=True).start()

    if headless:
        stop = threading.Event()
        try:
            while not stop.wait(1.0):
                pass
        except KeyboardInterrupt:
            pass
    else:
        native_ok = False
        try:
            import webview

            storage_dir = data_dir / "webview_profile"
            storage_dir.mkdir(parents=True, exist_ok=True)
            log.info("Launching native desktop window (pywebview / WebView2)")
            webview.create_window(
                title=f"STRATCOM C2 STUDIO {APP_VERSION}",
                url=url,
                width=1600,
                height=960,
                min_size=(1100, 680),
                resizable=True,
                background_color="#08090B",
            )
            webview.start(
                gui="edgechromium",
                private_mode=False,
                storage_path=str(storage_dir),
            )
            native_ok = True
        except Exception:
            log.exception("Native pywebview window unavailable; falling back to browser app mode")

        if not native_ok:
            stop = threading.Event()
            run_ui(url, ctx, stop)
            try:
                while not stop.wait(1.0):
                    pass
            except KeyboardInterrupt:
                pass

    log.info("Shutting down")
    server.shutdown()


if __name__ == "__main__":
    main()
