# Gun-Smith Studio — Modular ES-Module Project (v5.2 / Modular v12)

## Architecture & Source-of-Truth Pipeline
- `data/models/<rifle_id>.json` + `data/footprints.json` — Normalized source of truth (**655 firearms**, **274 action footprints**, **0** redundant unitless/sibling fields)
- `data/schema.json` — JSON Schema (draft 2020-12, v3.1) enforcing unit-suffixed fields, `fidelity_status` enums, `footprintId`, and `tags[]`
- `data/index.json` (v3.0) + `data/tag_index.json` (v1.0) — Enriched catalog index (`displayName`, `tags[]`, `hasParts`, `hasContours`) + inverted tag lookup
- `data/part_contours.json` (v3.3) — Multi-view (`X-Y` + `X-Z`) component contours with `byModel` index
- `data/catalogs/*.json` — 9 auto-generated category shards + `catalog_manifest.json` (v5.2)
- `scripts/build_data.py` — Validates all 655 models against `schema.json` and regenerates `index.json`, `tag_index.json`, `catalogs/*.json`, and `gun_gunstock_database.json`
- `src/data/loader.js` & `src/data/search.js` — Lazy-loading model fetcher with dynamic `footprints.json` hydration and $O(1)$ tag-index search
- `src/state/store.js`, `src/geometry/dual-inlet.js`, `src/cad/exporters.js`, `src/app.js` — Studio state, geometry, and CAM exporters
- `apps_script/Code.gs` — Google Apps Script backend (v5.2) for Drive JSON + Google Sheets sync

## Workflow
```bash
# 1. Validate & rebuild all indexes/shards after editing any data/models/*.json
python3 scripts/build_data.py

# 2. Serve locally over HTTP
python3 -m http.server 8080
```
