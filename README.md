# STRATCOM C2 Studio

Offline desktop wargame / C2 simulator: Python stdlib backend (SRTM DEM, OSM routing, SQLite, PMTiles range server)
+ MapLibre GL frontend, opened in an Edge/Chrome app window. Runs 100% offline.

## Layout

| Path | What |
|---|---|
| `app/launcher.py` | Entry point: single instance, logging, app window, watchdog |
| `app/backend/` | `server.py` (HTTP API, `APP_VERSION`), `database.py`, `dem_engine.py`, `osm_routing.py` |
| `app/web/index.html` | Page markup |
| `app/web/assets/js/NN-*.js` | App code — classic scripts sharing one global scope, loaded in numeric order |
| `app/web/assets/css/` | `app.css` (app styles), `fonts.css` (bundled Inter / IBM Plex Mono) |
| `app/web/vendor/` | MapLibre, PMTiles, precompiled Tailwind CSS |
| `tests/` | `unittest` suite |
| `legacy/` | Old v8.8 sources (history only) |

## Common tasks

```sh
python app/launcher.py                          # run from source (data in app/data)
python -m unittest discover -s tests -v         # tests (isolated temp data dir)
sh scripts/build_css.sh                         # after changing Tailwind classes (needs tools/tailwindcss.exe v3.4.17)
sh scripts/build.sh                             # build dist/STRATCOM_C2_Studio_<ver>/ (caches kept in .build-cache/)
python scripts/verify_exe.py                    # end-to-end check of the built exe (temp data dir)
```

Bump `APP_VERSION` in `app/backend/server.py` for a new release; the spec and scripts read it from there.
Distribute by zipping the whole `dist/STRATCOM_C2_Studio_<ver>/` folder.

## User data (never on C:)

Everything the app writes stays on the drive where the app lives. The built app keeps its DB, rotating backups
(`backups/`, newest 5, at most one per hour), `app.log`, temp files and the browser profile in
`stratcom_data/` **beside** the app folder (e.g. `dist/stratcom_data/`), so rebuilding or replacing
`dist/STRATCOM_C2_Studio_<ver>/` never deletes it. Put an empty `portable.txt` next to the exe to keep data inside
the app folder instead. `STRATCOM_DATA_DIR` overrides both. A DB from older locations is copied over on first run.
Tests and `verify_exe.py` use `.tmp/` in the project; `scripts/build.sh` keeps PyInstaller caches in `.build-cache/`.

Environment: `STRATCOM_PORT` (fixed port), `STRATCOM_HEADLESS=1` (no window), `STRATCOM_DEBUG=1` (verbose log).

## Save format

Saves carry `format: {schema, app, savedAt}`. When the payload shape changes, bump `SAVE_SCHEMA` in
`assets/js/06-campaign.js` and add an upgrade step in `migrateSave()`. Newer-schema saves are refused with a clear message.
