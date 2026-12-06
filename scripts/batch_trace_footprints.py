#!/usr/bin/env python3
"""
Gun-Smith Studio — Batch Reference Photo Tracer & Component Assembly Datum Builder (v104)
Reads ~/gun-smith-studio/refs/reference_database_manifest.json + data/footprints.json + data/index.json:
  1. Traces calibrated 2D outer silhouettes from each footprint's reference photo using
     scripts/photo_segmentation.py (OpenCV/rembg when available, graceful datum fallback otherwise).
  2. Builds 4 structured component-assembly datums per footprint (receiver_assembly, lower_inlet,
     action_hardware, profile_silhouette) anchored to Datum O = (0, 0, 0).
  3. Updates data/part_contours.json (preserving all existing hand-calibrated Verified parts such as
     vl63 and m95m untouched!) across all 274 footprints / 655 models.
  4. Writes data/footprint_refs.json for Gun-Smith Studio's Reference Photos & Components sidebar UI.

Usage in Cloud Shell:
  python3 ~/gun-smith-studio/scripts/batch_trace_footprints.py
"""
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
REFS_DIR = ROOT / "refs"
SCRIPTS_DIR = ROOT / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

HAS_SEG = False
try:
    from photo_segmentation import trace_photo_contour
    import cv2  # noqa: F401
    from PIL import Image  # noqa: F401
    HAS_SEG = True
except Exception:
    HAS_SEG = False


def build_footprint_components(fid: str, entry: dict, traced_contour=None):
    """Build calibrated engineering component datums anchored to Datum O = (0,0,0)."""
    sc = entry.get("actionScrews") or {}
    lg = entry.get("recoilLug") or {}
    li = entry.get("lowerInlet") or {}
    c2c = float(sc.get("centerToCenter_in") or 6.50)
    front_x = float(sc.get("frontX_in") or 0.65)
    rear_x = float(sc.get("rearX_in") or -(c2c - front_x))
    pillar_od = float(sc.get("pillarOD_in") or 0.375)
    lug_w = float(lg.get("width_in") or 1.10)
    lug_t = float(lg.get("thickness_in") or 0.25)
    lug_d = float(lg.get("depthBelowReceiver_in") or 0.55)
    mag_s = float(li.get("magWellStartX_in") or -3.60)
    mag_e = float(li.get("magWellEndX_in") or -0.40)
    mag_w = float(li.get("magWellWidth_in") or 0.90)
    mag_d = float(li.get("magWellDepth_in") or 2.10)
    tg_len = float(li.get("triggerGuardLen_in") or 7.40)

    datum_ref = f'{c2c:.3f}" C2C ({sc.get("threadSpec", "Standard")})'
    prefix = fid.lower()
    comps = {}

    # 1. Receiver & Recoil Lug Assembly
    rec_len = max(5.2, abs(rear_x) + 0.8)
    comps[f"{prefix}:receiver_assembly"] = {
        "name": f"{entry.get('label', fid)} — Receiver & Recoil Lug",
        "epistemic": "Footprint-Datum",
        "datum_ref": datum_ref,
        "pivot": [0.0, 0.0],
        "thickness_z": round(lug_w, 3),
        "outer_contour": [
            [0.0, 0.62],
            [round(-rec_len, 3), 0.52],
            [round(-rec_len, 3), -0.44],
            [round(-lug_t - 0.10, 3), -0.48],
            [round(-lug_t - 0.10, 3), round(-0.48 - lug_d, 3)],
            [0.0, round(-0.48 - lug_d, 3)],
        ],
    }

    # 2. Lower Inlet (Magazine Well & Trigger Guard Envelope)
    comps[f"{prefix}:lower_inlet"] = {
        "name": f"{entry.get('label', fid)} — Magazine Well & Trigger Guard",
        "epistemic": "Footprint-Datum",
        "datum_ref": datum_ref,
        "pivot": [round((mag_s + mag_e) * 0.5, 3), -1.45],
        "thickness_z": round(mag_w, 3),
        "outer_contour": [
            [round(mag_e, 3), -1.35],
            [round(mag_e - 0.25, 3), round(-1.35 - mag_d * 0.42, 3)],
            [round(mag_s, 3), round(-1.35 - mag_d * 0.45, 3)],
            [round(mag_s - 0.35, 3), -1.52],
            [round(mag_e - tg_len, 3), -1.56],
            [round(mag_e - tg_len, 3), -1.38],
        ],
    }

    # 3. Action Screws & Bedding Pillars
    comps[f"{prefix}:action_hardware"] = {
        "name": f"{entry.get('label', fid)} — Action Screws & Pillars",
        "epistemic": "Footprint-Datum",
        "datum_ref": datum_ref,
        "pivot": [round(front_x, 3), -0.80],
        "thickness_z": round(pillar_od, 3),
        "screws": {
            "frontX_in": round(front_x, 3),
            "rearX_in": round(rear_x, 3),
            "centerToCenter_in": round(c2c, 3),
            "pillarOD_in": round(pillar_od, 3),
            "threadSpec": sc.get("threadSpec", ""),
        },
        "outer_contour": [
            [round(front_x + pillar_od * 0.5, 3), -0.60],
            [round(front_x + pillar_od * 0.5, 3), -1.65],
            [round(front_x - pillar_od * 0.5, 3), -1.65],
            [round(front_x - pillar_od * 0.5, 3), -0.60],
        ],
    }

    # 4. Calibrated Full-Profile Photo Silhouette (when OpenCV/rembg traced a valid polygon)
    if traced_contour and len(traced_contour) >= 8:
        comps[f"{prefix}:profile_silhouette"] = {
            "name": f"{entry.get('label', fid)} — Photo-Traced Silhouette",
            "epistemic": "Photo-Traced",
            "datum_ref": datum_ref,
            "pivot": [0.0, 0.0],
            "thickness_z": round(max(1.25, lug_w + 0.35), 3),
            "outer_contour": traced_contour,
        }
    return comps


def main():
    t0 = time.time()
    manifest_path = REFS_DIR / "reference_database_manifest.json"
    if not manifest_path.exists():
        print(f"ERROR: {manifest_path} not found. Run build_footprint_refs_pass3.py first.")
        sys.exit(1)

    manifest = json.loads(manifest_path.read_text())
    fp_data = json.loads((DATA_DIR / "footprints.json").read_text())["footprints"]
    idx_data = json.loads((DATA_DIR / "index.json").read_text())
    models = idx_data.get("models", idx_data) if isinstance(idx_data, dict) else idx_data

    pc_path = DATA_DIR / "part_contours.json"
    pc = json.loads(pc_path.read_text())
    components = pc.setdefault("components", {})
    by_model = pc.setdefault("byModel", {})

    # Map footprint -> representative OAL for silhouette calibration
    fp_oal = {}
    fp_members = {}
    for m in models:
        fid = m.get("footprintId")
        if not fid:
            continue
        fp_members.setdefault(fid, []).append(m["id"])
        if fid not in fp_oal:
            mfile = DATA_DIR / m.get("file", f"models/{m['id']}.json")
            if mfile.exists():
                try:
                    md = json.loads(mfile.read_text())
                    oal = md.get("dimensions", {}).get("overallLength_in") or md.get("overallLength_in")
                    if oal:
                        fp_oal[fid] = float(oal)
                except Exception:
                    pass

    print(f"Batch tracing {len(fp_data)} footprints (OpenCV/rembg tracing={'ON' if HAS_SEG else 'OFF -> datum-only'})...", flush=True)
    footprint_refs = {}
    traced_ok = 0

    for i, (fid, entry) in enumerate(fp_data.items(), 1):
        ref_info = manifest.get("footprints", {}).get(fid, {})
        images = ref_info.get("images", [])
        traced_contour = None
        trace_backend = "datum_only"

        if HAS_SEG and images:
            img_path = REFS_DIR / images[0]["rel_path"]
            if img_path.exists():
                try:
                    target_len = fp_oal.get(fid, 42.0)
                    res = trace_photo_contour(str(img_path), target_length_in=target_len, max_points=64)
                    pts = res.get("contour_in") or res.get("points") or []
                    if len(pts) >= 8:
                        traced_contour = [[round(float(x), 3), round(float(y), 3)] for x, y in pts]
                        trace_backend = res.get("backend", "opencv")
                        traced_ok += 1
                except Exception:
                    traced_contour = None

        new_comps = build_footprint_components(fid, entry, traced_contour)
        comp_keys = []
        for ck, cv in new_comps.items():
            # Never overwrite hand-calibrated Verified components
            if ck not in components or components[ck].get("epistemic") != "Verified":
                components[ck] = cv
            comp_keys.append(ck)

        # Link component keys to every member model of this footprint
        for mid in fp_members.get(fid, []):
            existing_keys = list(by_model.get(mid, []))
            for ck in comp_keys:
                if ck not in existing_keys:
                    existing_keys.append(ck)
            by_model[mid] = existing_keys

        footprint_refs[fid] = {
            "footprintId": fid,
            "label": entry.get("label", fid),
            "actionFamily": entry.get("actionFamily", ""),
            "traceBackend": trace_backend,
            "hasPhotoSilhouette": traced_contour is not None,
            "componentKeys": comp_keys,
            "images": [
                {
                    "url": f"refs/{im['rel_path']}",
                    "title": im.get("source_title") or im.get("commons_title") or im["filename"],
                    "sourceUrl": im.get("source_url", ""),
                }
                for im in images[:4]
            ],
        }

        if i % 50 == 0 or i == len(fp_data):
            print(f"[{i}/{len(fp_data)}] photo_traced={traced_ok} components={len(components)} ({time.time()-t0:.1f}s)", flush=True)

    pc["version"] = "3.8"
    pc["updated"] = time.strftime("%Y-%m-%d", time.gmtime())
    pc_path.write_text(json.dumps(pc, separators=(",", ":")))

    refs_out = DATA_DIR / "footprint_refs.json"
    refs_out.write_text(json.dumps({
        "version": "1.0",
        "updated": time.strftime("%Y-%m-%d", time.gmtime()),
        "totalFootprints": len(footprint_refs),
        "photoTracedCount": traced_ok,
        "footprints": footprint_refs,
    }, separators=(",", ":")))

    print(f"DONE in {time.time()-t0:.1f}s:")
    print(f"  - Updated {pc_path} ({len(components)} components across {len(by_model)} models)")
    print(f"  - Wrote   {refs_out} ({len(footprint_refs)} footprints, {traced_ok} photo-traced silhouettes)")


if __name__ == "__main__":
    main()
