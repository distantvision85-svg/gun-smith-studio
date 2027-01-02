# Changelog

All notable changes to Gun-Smith Studio are documented in this file.

## [5.2.16] - 2027-01-02
### Documentation
- Updated `README.md` to reflect the 656-model catalog, `server.py` backend, 3-tier PWA cache, 5-suite CI validator, and 1:1 research scraper pipeline.
- Added `CHANGELOG.md` covering `v5.2.8`–`v5.2.16`.
- Added JSDoc and Google-style Python docstrings documenting architectural invariants across `src/data/loader.js`, `src/state/store.js`, `src/scene/pbr-materials.js`, `src/scene/scene.js`, `src/cad/cad-exports.js`, `src/ui/ui-bindings.js`, `sw.js`, and `server.py`.

## [5.2.15] - 2027-01-02
### Fixed
- Eliminated `server.py` `JobManager.submit()` race where fast workers could have terminal `completed`/`failed` states overwritten back to `running`; added a terminal-state guard in `_update()` and a CI Suite 4 unit test.
- Fixed GPU texture leaks in `src/scene/pbr-materials.js` and `src/app.js` by separating procedural canvas caching from `THREE.CanvasTexture` allocation, reusing cached textures, downscaling swatch thumbnails to `64x64`, disposing replaced fallback textures on image load, and removing unused `brushed_steel` PNG encoding.
- Escaped catalog fields in `runFilter()` dropdown rendering to prevent malformed DOM or markup injection from custom imported firearms.

### Performance
- Added `requestAnimationFrame` coalescing to parametric, ergonomics (`rng-scope-height`, `rng-eye-relief`), and station-slicer sliders.
- Added `120 ms` debounce and unchanged-signature skipping to catalog and specs search inputs.
- Added in-memory/in-flight promise memoization for `index.json`, `footprints.json`, `tag_index.json`, and `part_contours.json`, plus in-flight deduplication and a 40-model LRU cache cap in `src/data/loader.js`.

## [5.2.14] - 2027-01-01
### Changed
- Removed 26 duplicate `parametric_baseline` legacy stubs from `data/models/` and `data/index.json` (682 -> 656 verified models; mean catalog fidelity score 60.8 -> 63.2/100).
- Added a `data/index.json` file-reference integrity guard to `scripts/ci_check.py`.

## [5.2.13] - 2026-12-31
### Fixed
- Hardened Playwright WebGL smoke test boot retry and timeout handling in `tests/webgl-smoke.mjs`.

## [5.2.12] - 2026-12-31
### Added
- Stdlib-only multi-source 1:1 research scraper (`scripts/research_scraper.py`) supporting Google Patents, Internet Archive, Wikimedia Commons, and Wikipedia Infobox extraction, metric-to-inch normalization, BOM/thread parsing, consensus/conflict staging, and 0–100 catalog fidelity auditing.
- Added `provenance` and `fidelity_score` schema definitions in `data/schema.json` and unit tests in `scripts/ci_check.py` Suite 5.

## [5.2.11] - 2026-12-31
### Changed
- Populated all 27 missing `actionFamily` records across `data/models/`, promoted `sako_vl63_finnwolf` to `verified_bom_and_specs`, and added an `actionFamily` CI guard.

## [5.2.9 - 5.2.10] - 2026-12-31
### Added
- True zero-CPU idle-sleep `requestAnimationFrame` loop in `src/scene/scene.js`.
- Three-tier PWA Service Worker caching in `sw.js` (`gss-cache-v146`).
- Unified `createStudioStore` Undo/Redo stack (`src/state/store.js`), dynamic `/api/health` version reporting in `server.py`, and 4-suite `scripts/ci_check.py`.

## [5.2.8] - 2026-12-31
### Fixed
- Resolved 10 frontend/backend bugs including secondary AI-compiled GLB disposal, watertight fallback STL end-caps, `server.py` path-traversal & Gemini model-slug validation, and helper/overlay exclusion in `exportCompleteAssemblySTL()`.
