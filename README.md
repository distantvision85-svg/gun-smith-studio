# Gun-Smith Studio (v5.2.16)

Modular browser-based 3D parametric rifle stock CAD, action-inlet blueprint generator, and 1:1 firearm specification studio with an optional Python CAD/vision backend.

## Architecture & Source-of-Truth Pipeline

### Catalog & Research Data
- `data/models/<rifle_id>.json` + `data/footprints.json` — Normalized catalog (**656 verified firearms**, **274 action footprints**, zero duplicate legacy stubs).
- `data/schema.json` — JSON Schema (draft 2020-12) enforcing unit-suffixed dimensions, `actionFamily`, `fidelity_status`, `footprintId`, `provenance`, and `fidelity_score`.
- `data/index.json` + `data/tag_index.json` — Enriched catalog index (`displayName`, `tags[]`, `hasParts`, `hasContours`) and inverted tag lookup.
- `data/part_contours.json` — Multi-view (`X-Y` + `X-Z`) component contours with `byModel` index.
- `data/catalogs/*.json` — Auto-generated category shards + `catalog_manifest.json`.
- `scripts/build_data.py` — Validates all models against `data/schema.json` and regenerates `index.json`, `tag_index.json`, `catalogs/*.json`, and `gun_gunstock_database.json`.
- `scripts/research_scraper.py` — Stdlib-only multi-source 1:1 research scraper (Google Patents, Internet Archive, Wikimedia Commons, Wikipedia Infobox) with metric-to-inch normalization, thread/BOM extraction, consensus/conflict staging, and a 0–100 catalog fidelity auditor.

### Frontend ES Modules (`src/`)
- `src/data/loader.js` & `src/data/search.js` — Lazy-loading catalog/model fetcher with in-memory/in-flight promise deduplication, dynamic `footprints.json` hydration, 40-model LRU cap, and $O(1)$ tag-index search.
- `src/state/store.js` — Reactive state store with 50-step JSON-snapshot Undo/Redo history and `localStorage` persistence.
- `src/scene/scene.js` & `src/scene/pbr-materials.js` — Three.js WebGL studio viewport with damped orbit controls, zero-CPU idle-sleep `requestAnimationFrame` scheduling, recursive GPU disposal (`sharedCached`-aware), and procedural/photo-backed PBR texture synthesis.
- `src/geometry/` — Parametric stock lofting, dual-inlet cutters, action-family builders, and 1:1 assemblies (`vl63-assembly.js`, `m95m-assembly.js`).
- `src/cad/cad-exports.js` & `src/cad/exporters.js` — Binary STL (mirror-winding safe, helper/overlay excluded), 2D/CNC DXF, and parametric JSON exporters.
- `src/ui/ui-bindings.js` & `src/app.js` — Event bindings with `rAF`-coalesced parametric/ergo/slicer sliders, `120 ms` debounced search, and HTML-escaped catalog filtering.
- `sw.js` — Three-tier offline PWA Service Worker (Cache-First for pinned CDNs & `?v=` ES modules, Stale-While-Revalidate for `data/`/`assets/`/`css/`, Network-First for HTML navigations; `/api/` always bypassed).

### Optional Python Backend (`server.py`)
- Multi-process `JobManager` (`ProcessPoolExecutor`) with SSE job streaming (`/api/jobs/<id>/stream`), CAD compilation, photo contour tracing, assembly clearance analysis, and strict path-traversal / model-slug validation.

## Development & Verification

```bash
# 1. Validate & rebuild catalog artifacts after editing data/models/*.json
python3 scripts/build_data.py

# 2. Run all 5 CI suites (catalog JSON, ES import versions, regression guards, server.py security & JobManager, research scraper)
python3 scripts/ci_check.py

# 3. Audit catalog 1:1 fidelity scores
python3 scripts/research_scraper.py --audit-catalog

# 4. Serve static frontend locally (or run python3 server.py for full CAD/vision API)
python3 -m http.server 8080
```

## Automated Checks
- **CI Syntax & Catalog Validation** (`scripts/ci_check.py`) runs on every push/PR across all 656 model JSONs, ES module `?v=` cache-busters, regression guards, `server.py` security/concurrency invariants, and `research_scraper.py` unit checks.
- **WebGL Smoke Test** (`tests/webgl-smoke.mjs`) verifies browser boot and Three.js rendering during GitHub Pages deployment.
