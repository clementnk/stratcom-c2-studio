# -*- mode: python ; coding: utf-8 -*-
# Single PyInstaller spec for all versions.
# The version is read from APP_VERSION in app/backend/server.py (single source of truth).
#
# Build:   pyinstaller --noconfirm STRATCOM_C2_Studio.spec
# Output:  dist/STRATCOM_C2_Studio_<ver>/STRATCOM_C2_Studio_<ver>.exe  (+ _internal/ with the runtime & data)
#
# onedir (not onefile): nothing is unpacked to %TEMP% on every launch -> much faster startup.
# UPX disabled: UPX-packed PyInstaller binaries are a common antivirus false-positive trigger.
# To distribute, zip the whole dist/STRATCOM_C2_Studio_<ver>/ folder.
import re
from pathlib import Path

_server_src = Path(SPECPATH, "app", "backend", "server.py").read_text(encoding="utf-8")
APP_VERSION = re.search(r'^APP_VERSION\s*=\s*"([^"]+)"', _server_src, re.M).group(1)
APP_NAME = f"STRATCOM_C2_Studio_{APP_VERSION}"

a = Analysis(
    ['app/launcher.py'],
    pathex=['app'],
    binaries=[],
    datas=[('app/web', 'web'), ('app/data/vietnam_srtm_dem.npz', 'data'), ('app/data/vietnam_tactical.pmtiles', 'data')],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['matplotlib', 'scipy', 'sklearn', 'PIL', 'tkinter', 'pypdf', 'pdfplumber', 'docx', 'openpyxl', 'pytest'],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name=APP_NAME,
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    upx_exclude=[],
    name=APP_NAME,
)
