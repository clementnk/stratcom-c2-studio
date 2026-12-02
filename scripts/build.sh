#!/usr/bin/env sh
# Builds dist/STRATCOM_C2_Studio_<ver>/ with every PyInstaller cache/temp kept on the project drive
# (PyInstaller would otherwise cache under %LOCALAPPDATA%\pyinstaller and use %TEMP% on C:).
cd "$(dirname "$0")/.." || exit 1
mkdir -p .build-cache/tmp
export PYINSTALLER_CONFIG_DIR="$PWD/.build-cache/pyinstaller"
export TMP="$PWD/.build-cache/tmp" TEMP="$PWD/.build-cache/tmp"
python -m PyInstaller --noconfirm --workpath .build-cache/build STRATCOM_C2_Studio.spec
