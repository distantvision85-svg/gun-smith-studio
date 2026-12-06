# Gun-Smith Studio v70 — Backend & Modeling Engine Upgrade Guide

## Included Files
- `apps_script/gun_smith_studio_apps_script_v53.gs` — Google Apps Script backend with `LockService`, batch endpoints (`batchSaveContours`, `batchUpdateModels`), sharded/delta sync (`getModelBundle`, `getDelta`), 3-tier component inheritance (`resolveModelComponents`, `propagateFootprint`), chunked catalog rebuild (`runChunkedCatalogRebuild`), and fixed `Rifles Catalog` sheet column mapping.
- `server.py` — Multi-worker local server (`ProcessPoolExecutor` + SSE `/api/jobs/<id>/stream`) preserving Windows ES-module MIME types and exposing `/api/health`, `/api/trace`, `/api/cad/compile`, `/api/validate/global`, and `/api/propagate/footprint`.
- `scripts/cad_engine.py` — `build123d` (OpenCASCADE) parametric B-Rep stock & component compiler exporting `.STEP`, `.GLB` (dual LOD), and `.STL` with automatic watertight STL fallback if `build123d` is not yet installed.
- `scripts/photo_segmentation.py` — Automatic segmentation cascade (`SAM 2` -> `BiRefNet/rembg` -> `OpenCV CLAHE + GrabCut` -> `PIL`) plus optional `Depth Anything V2` surface-relief sampling.
- `scripts/global_validator.py` — Parallel catalog validator (sidewall `>= 0.20"`, shared origin, `46" x 35" x 8"` CNC bed envelope), local footprint propagator, and closed-loop Apps Script queue poller.
- `src/backend/manifold-inlet-bridge.js` — Browser ES-module integrating `manifold-3d` WASM for 60 FPS watertight live inletting and SSE client helpers for `server.py`.

## Drop-In Setup
1. **Apps Script:** Replace your `Code.gs` contents with `gun_smith_studio_apps_script_v53.gs`, redeploy your Web App, and optionally attach a nightly time-driven trigger to `runChunkedCatalogRebuild`.
2. **Local Repo:** Extract `server.py`, `scripts/`, `src/backend/manifold-inlet-bridge.js`, and `requirements.txt` into your Gun-Smith Studio root folder.
3. **Install Dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
4. **Run the Local Server:**
   ```bash
   python server.py --port 8000 --workers 4
   ```
   Check `http://127.0.0.1:8000/api/health` to confirm active kernels (`build123d`, `rembg_birefnet`, `opencv`).
5. **Optional Closed-Loop Cloud Sync:**
   ```bash
   python scripts/global_validator.py --data-dir data --sync-url "YOUR_APPS_SCRIPT_WEB_APP_URL" --watch
   ```
