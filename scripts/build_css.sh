#!/usr/bin/env sh
# Rebuilds the precompiled Tailwind CSS after editing classes in app/web/index.html.
# Requires the Tailwind v3.4.17 standalone CLI at tools/tailwindcss.exe
# (https://github.com/tailwindlabs/tailwindcss/releases/tag/v3.4.17 -> tailwindcss-windows-x64.exe).
cd "$(dirname "$0")/.." || exit 1
./tools/tailwindcss.exe --content app/web/index.html -o app/web/vendor/tailwind.min.css --minify
