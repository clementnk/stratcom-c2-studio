# -*- mode: python ; coding: utf-8 -*-
# Single PyInstaller spec for all versions.
# The version is read from APP_VERSION in app/backend/server.py (single source of truth).
# Build:  pyinstaller --noconfirm STRATCOM_C2_Studio.spec
import re
from pathlib import Path

_server_src = Path(SPECPATH, "app", "backend", "server.py").read_text(encoding="utf-8")
APP_VERSION = re.search(r'^APP_VERSION\s*=\s*"([^"]+)"', _server_src, re.M).group(1)
EXE_NAME = f"STRATCOM_C2_Studio_{APP_VERSION}"

a = Analysis(
    ['app/launcher.py'],
    pathex=['app'],
    binaries=[],
    datas=[('app/web', 'web'), ('app/data/vietnam_srtm_dem.npz', 'data'), ('app/data/vietnam_tactical.pmtiles', 'data')],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['matplotlib', 'scipy', 'sklearn', 'PIL', 'tkinter', 'pypdf', 'pdfplumber', 'docx', 'openpyxl'],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name=EXE_NAME,
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
