#!/usr/bin/env python3
"""
Gun-Smith Studio — CAD / Mesh (.STEP, .IGES, .STL, .OBJ, .GLB) to Aligned .GLB + JSON Datum Extractor

Aligns a 3D barreled-action CAD/mesh file to Gun-Smith Studio's coordinate convention:
  - Bore centerline along +X (muzzle toward +X, tang toward -X)
  - Symmetry plane centered at Z = 0
  - Optional recoil-lug datum offset anchored to X = 0
  - Units normalized to inches (auto-converts mm -> in when --units mm)

Exports:
  1. Lightweight binary .GLB ready for Gun-Smith Studio's "Load .GLB / .GLTF Action" button
  2. JSON datum snippet (bounding envelope, receiver/breech/muzzle estimates) for footprints.json

Dependencies:
    pip install trimesh numpy
    (Optional for .STEP/.IGES direct import: pip install cadquery or cascadio)

Usage:
    python3 scripts/cad_to_gss.py action.stl --units mm --out-glb rem700_action.glb --out-json rem700_datums.json
"""

import argparse
import json
import os
import sys


def convert_cad_to_gss(input_path: str, units: str, lug_x_offset: float, out_glb: str, out_json: str):
    try:
        import numpy as np
        import trimesh
    except ImportError:
        print("Missing dependency: install with `pip install trimesh numpy`", file=sys.stderr)
        sys.exit(2)

    ext = os.path.splitext(input_path)[1].lower()
    if ext in (".step", ".stp", ".iges", ".igs"):
        try:
            import cadquery as cq
            import tempfile
            shape = cq.importers.importStep(input_path)
            with tempfile.NamedTemporaryFile(suffix=".stl", delete=False) as tf:
                tmp_stl = tf.name
            cq.exporters.export(shape, tmp_stl, tolerance=0.05, angularTolerance=0.1)
            mesh = trimesh.load(tmp_stl, force="mesh")
            os.remove(tmp_stl)
        except ImportError:
            print("For .STEP/.IGES input, install `cadquery` (or export .STL/.OBJ/.GLB from FreeCAD/Fusion 360 first).", file=sys.stderr)
            sys.exit(2)
    else:
        mesh = trimesh.load(input_path, force="mesh")

    if mesh.is_empty:
        raise ValueError(f"Loaded empty mesh from {input_path}")

    # Convert units to inches
    if units == "mm":
        mesh.apply_scale(1.0 / 25.4)
    elif units == "m":
        mesh.apply_scale(39.37007874)

    # Align longest principal axis (barrel/action length) along +X
    extents = mesh.extents
    longest = int(np.argmax(extents))
    if longest == 1:
        mesh.apply_transform(trimesh.transformations.rotation_matrix(-np.pi / 2, [0, 0, 1]))
    elif longest == 2:
        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, [0, 1, 0]))

    # Center Y/Z on bounding box and shift X so recoil lug / datum sits at X = 0
    bounds = mesh.bounds
    center = (bounds[0] + bounds[1]) * 0.5
    mesh.apply_translation([-bounds[0][0] - lug_x_offset, -center[1], -center[2]])

    # Extract cross-section envelope estimates along X
    b_min, b_max = mesh.bounds
    oal_in = float(b_max[0] - b_min[0])
    max_width_in = float(b_max[2] - b_min[2])
    max_height_in = float(b_max[1] - b_min[1])

    # Sample receiver zone (first 25% of OAL) vs muzzle zone (last 10% of OAL)
    verts = mesh.vertices
    rec_mask = verts[:, 0] <= (b_min[0] + oal_in * 0.28)
    muz_mask = verts[:, 0] >= (b_max[0] - oal_in * 0.08)
    rec_od = float(verts[rec_mask, 2].ptp()) if rec_mask.any() else max_width_in
    muz_od = float(verts[muz_mask, 2].ptp()) if muz_mask.any() else 0.65

    datums = {
        "sourceFile": os.path.basename(input_path),
        "units": "inches",
        "overallLength_in": round(oal_in, 4),
        "maxWidth_in": round(max_width_in, 4),
        "maxHeight_in": round(max_height_in, 4),
        "estimatedReceiverOD_in": round(rec_od, 4),
        "estimatedMuzzleOD_in": round(muz_od, 4),
        "boundsMin_in": [round(float(v), 4) for v in b_min],
        "boundsMax_in": [round(float(v), 4) for v in b_max],
        "triangleCount": int(len(mesh.faces)),
    }

    if out_glb:
        scene = trimesh.Scene(mesh)
        scene.export(out_glb, file_type="glb")
        print(f"Exported aligned GLB -> {out_glb} ({os.path.getsize(out_glb):,} bytes)")

    if out_json:
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(datums, f, indent=2)
        print(f"Exported datum JSON -> {out_json}")
    else:
        print(json.dumps(datums, indent=2))


def main():
    ap = argparse.ArgumentParser(description="Convert .STEP/.STL/.OBJ barreled action to aligned Gun-Smith Studio .GLB + datum JSON.")
    ap.add_argument("input", help="Path to input .step/.stl/.obj/.glb file")
    ap.add_argument("--units", choices=["in", "mm", "m"], default="mm", help="Input file units (default: mm)")
    ap.add_argument("--lug-offset", type=float, default=7.5, help="Distance in inches from rear tang to recoil lug datum (X=0)")
    ap.add_argument("--out-glb", default="", help="Output .glb path")
    ap.add_argument("--out-json", default="", help="Output datum .json path")
    args = ap.parse_args()
    convert_cad_to_gss(args.input, args.units, args.lug_offset, args.out_glb, args.out_json)


if __name__ == "__main__":
    main()
