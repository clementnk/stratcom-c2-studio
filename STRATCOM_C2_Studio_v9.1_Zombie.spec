# -*- mode: python ; coding: utf-8 -*-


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
    name='STRATCOM_C2_Studio_v9.1_Zombie',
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
