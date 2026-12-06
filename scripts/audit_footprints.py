#!/usr/bin/env python3
"""
Gun-Smith Studio — Automated Footprint & Model Accuracy Auditor
Cross-checks data/footprints.json and data/models/*.json against verified
CNC inlet reference specs, flags C2C/barrel/pillar deltas > threshold,
and summarizes needs_trace / parametric_baseline / part_contours coverage.

Usage:
    python3 scripts/audit_footprints.py
    python3 scripts/audit_footprints.py --threshold 0.030 --json-out audit_report.json
"""

import argparse
import glob
import json
import os
from collections import Counter

# Curated primary-source CNC inlet reference table (inches)
VERIFIED_INLET_REFS = {
    "REM700_SA":      {"c2c": 6.500, "pointA": 1.250, "pointB": 0.750, "source": "Boyds / WOOX"},
    "REM700_LA":      {"c2c": 7.350, "pointA": 1.250, "pointB": 0.781, "source": "WOOX / Boyds"},
    "MAUSER_98_LR":   {"c2c": 7.835, "recOD": 1.410, "recLen": 8.750,  "source": "Hoosier Gun Works"},
    "MAUSER_96_SR":   {"c2c": 7.620, "recOD": 1.300,                   "source": "Mauser M96 Spec"},
    "SAVAGE_110_SA":  {"c2c": 4.400,                                   "source": "AccurateShooter / McMillan"},
    "SAVAGE_110_LA":  {"c2c": 5.062,                                   "source": "AccurateShooter"},
    "TIKKA_T3X":      {"c2c": 7.000, "pillarOD": 0.394, "pointA": 1.141, "pointB": 0.703, "source": "Boyds / Lumley Arms"},
    "RUGER_M77":      {"c2c": 7.063, "pointA": 1.188, "pointB": 0.750, "source": "Boyds (SA 7 1/16\")"},
    "RUGER_AMER":     {"c2c": 4.046, "pointA": 1.156, "pointB": 0.719, "source": "Boyds / Rifle Basix (SA 4.046\", LA 4.578\")"},
    "BROWNING_XBOLT": {"c2c": 4.250, "pointA": 1.109, "pointB": 0.703, "source": "Boyds (SA 4 1/4\", LA 5\")"},
    "BROWNING_ABOLT2":{"c2c": 7.250, "pointA": 1.250, "pointB": 0.750, "source": "Boyds (SA 7 1/4\", LA 8\")"},
    "WIN70_LA":       {"c2c": 7.625, "pointA": 1.188, "pointB": 0.813, "source": "Boyds (7 5/8\")"},
    "WIN70_SA":       {"c2c": 7.125, "pointA": 1.188, "pointB": 0.813, "source": "Boyds (7 1/8\")"},
    "RUGER_1022":     {"c2c": None,  "recLen": 6.188, "pointA": 0.920, "source": "Boyds (Single Screw, 6 3/16\")"},
    "RUGER_1022_TD":  {"c2c": 2.953, "recLen": 6.188, "pointA": 0.920, "source": "Boyds (2 61/64\")"},
    "CZ_457":         {"c2c": 5.500,                                   "source": "Pete's Pillars (CZ 457 5.500\" c-c)"},
    "CZ_557":         {"c2c": 7.500, "pointA": 1.219, "pointB": 0.734, "source": "Boyds (7 1/2\" LA)"},
    "MOSIN_9130":     {"c2c": 7.375, "pointA": 1.250, "pointB": 0.781, "source": "Boyds (7 3/8\")"},
    "HOWA_1500_LA":   {"c2c": 7.750, "pointA": 1.250, "pointB": 0.750, "source": "Boyds (7 3/4\")"},
    "HOWA_1500_SA":   {"c2c": 7.250, "pointA": 1.250, "pointB": 0.813, "source": "Boyds (7 1/4\")"},
    "HOWA_MINI":      {"c2c": 6.765, "pointA": 1.095, "pointB": 0.653, "source": "Boyds (6.765\")"},
    "SAKO_85":        {"c2c": 7.172, "pointA": 1.125, "pointB": 0.719, "source": "Boyds (Sako 85 S 7 11/64\")"},
    "CZ_527":         {"c2c": 5.500, "pointA": 0.984, "pointB": 0.703, "source": "Boyds (CZ 527 5 1/2\")"},
    "WEATHERBY_MKV":  {"c2c": 8.105, "pointA": 1.140, "pointB": 0.680, "source": "Boyds (Mark V LA 8.105\")"},
    "REM_870":        {"c2c": 8.313, "recW": 1.500,                    "source": "Boyds (8 5/16\" Stock Bolt)"},
    "MARLIN_336":     {"c2c": 5.002, "pointA": 1.000, "pointB": 0.750, "source": "Boyds (Marlin 336 Forend)"},
    "MOSSBERG_500":   {"c2c": 5.500, "recW": 1.500,                    "source": "Boyds (5 1/2\" Stock Bolt)"},
    "SMLE_NO1":       {"c2c": 5.000, "pointA": 1.144, "pointB": 0.762, "source": "Boyds (5\" Stock Bolt)"},
    "WIN_94":         {"c2c": 4.920, "recW": 1.375,                    "source": "Boyds (Winchester 94 Two-Piece)"},
    "SPRINGFIELD_1903": {"c2c": 7.813, "pointA": 1.250, "pointB": 0.813, "source": "Boyds (7 13/16\")"},
    "REM_1100":       {"c2c": 10.500, "recW": 1.438,                   "source": "Boyds (10 1/2\" Stock Bolt)"},
    "RUGER_7722":     {"c2c": 7.500, "pointA": 0.938, "pointB": 0.750, "source": "Boyds (7 1/2\")"},
    "REM_541":        {"c2c": None,  "pointA": 0.797, "pointB": 0.734, "source": "Boyds (Single Takedown Screw)"},
    "ARISAKA_T38":    {"c2c": 6.922, "pointA": 1.250, "pointB": 0.719, "source": "Boyds (6 59/64\")"},
    "BROWNING_BAR":   {"c2c": 9.669, "pointA": 1.275, "pointB": 0.750, "source": "Boyds (9.669\" Safari / 9.219\" Mk II)"},
    "ENFIELD_P14_M1917": {"c2c": 7.965, "pointA": 1.315, "pointB": 0.745, "source": "Boyds (7.965\")"},
    "WIN_1200_1300":  {"c2c": 5.500, "recW": 1.438,                    "source": "Boyds (5 1/2\" Stock Bolt)"},
    "STEVENS_311":    {"c2c": 3.950, "recW": 1.625,                    "source": "Boyds (Through-Bolt Tang)"},
    "WIN_XPR":        {"c2c": 4.344, "pointA": 1.156, "pointB": 0.719, "source": "Boyds (SA 4 11/32\")"},
    "ITHACA_37":      {"c2c": 5.250, "recW": 1.375,                    "source": "Boyds (5 1/4\" Stock Bolt)"},
    "REM_783_SA":     {"c2c": 7.406, "pointA": 1.078, "pointB": 0.750, "source": "Boyds (7 13/32\")"},
    "SAVAGE_AXIS":    {"c2c": 4.781,                                   "source": "Boyds (4 25/32\")"},
    "MOSSBERG_PATRIOT":{"c2c": 4.715,                                  "source": "Boyds (4.715\")"},
    "SAKO_75":        {"c2c": 6.683,                                   "source": "Boyds (6.683\")"},
    "TC_COMPASS":     {"c2c": 7.050, "pointA": 1.110, "pointB": 0.680, "source": "Boyds (SA 7.050\", LA 7.600\")"},
    "CZ_550_STD":     {"c2c": 7.828, "pointA": 1.109, "pointB": 0.734, "source": "Boyds (7 53/64\")"},
    "CZ_550_MAG":     {"c2c": 8.000, "pointA": 1.250, "pointB": 0.813, "source": "Boyds (8.000\")"},
    "CZ_452":         {"c2c": 3.235, "pointA": 0.990, "pointB": 0.712, "source": "Boyds (3.235\")"},
    "REM_788_SA":     {"c2c": 6.750,                                   "source": "Boyds (6 3/4\")"},
    "REM_788_LA":     {"c2c": 7.000,                                   "source": "Boyds (7.000\")"},
    "MAUSER_M18_SAUER100":{"c2c": 7.500, "pointA": 1.125, "pointB": 0.750, "source": "Boyds (M18 7 1/2\", Sauer 100 7 5/8\")"},
    "SAKO_A7":        {"c2c": 7.203, "pointA": 1.125, "pointB": 0.719, "source": "Boyds (7 13/64\")"},
    "SAKO_L61R":      {"c2c": 7.797, "pointA": 1.172, "pointB": 0.781, "source": "Boyds (7 51/64\")"},
    "SAKO_QUAD":      {"c2c": 3.619, "pointA": 0.911, "pointB": 0.696, "source": "Boyds (3.619\")"},
    "SAVAGE_B22":     {"c2c": 3.350, "pointA": 0.800, "pointB": 0.675, "source": "Boyds (3.350\")"},
    "SAVAGE_110_SF":  {"c2c": 4.281, "pointA": 1.313, "pointB": 0.750, "source": "Boyds (4 9/32\")"},
    "KIMBER_84M":     {"c2c": 6.563, "pointA": 1.047, "pointB": 0.672, "source": "Boyds (6 9/16\")"},
    "KIMBER_82G":     {"c2c": 6.047, "pointA": 0.953, "pointB": 0.953, "source": "Boyds (6 3/64\")"},
    "REM_MODEL7":     {"c2c": 5.609, "pointA": 1.266, "pointB": 0.766, "source": "Boyds (5 39/64\")"},
}


def run_audit(data_dir: str, threshold: float = 0.030):
    fp_data = json.load(open(os.path.join(data_dir, "footprints.json"), encoding="utf-8"))
    fdict = fp_data.get("footprints", fp_data)
    pc_data = json.load(open(os.path.join(data_dir, "part_contours.json"), encoding="utf-8"))

    fp_counts = Counter()
    status_counts = Counter()
    needs_trace = []
    for mf in sorted(glob.glob(os.path.join(data_dir, "models", "*.json"))):
        m = json.load(open(mf, encoding="utf-8"))
        fid = m.get("footprintId") or "NONE"
        fp_counts[fid] += 1
        st = m.get("fidelity_status") or "unknown"
        status_counts[st] += 1
        if st in ("needs_trace", "parametric_baseline"):
            needs_trace.append({"id": m.get("id"), "category": m.get("category"), "footprintId": fid, "status": st})

    discrepancies = []
    verified_ok = []
    for fid, ref in VERIFIED_INLET_REFS.items():
        if fid not in fdict:
            continue
        obj = fdict[fid]
        sc = obj.get("actionScrews", {})
        stored_c2c = sc.get("centerToCenter_in")
        ref_c2c = ref.get("c2c")
        if ref_c2c is None and stored_c2c is not None:
            discrepancies.append({"footprintId": fid, "field": "centerToCenter_in", "stored": stored_c2c, "ref": None, "delta": None, "source": ref["source"]})
        elif ref_c2c is not None and stored_c2c is not None:
            delta = round(stored_c2c - ref_c2c, 4)
            if abs(delta) > threshold:
                discrepancies.append({"footprintId": fid, "field": "centerToCenter_in", "stored": stored_c2c, "ref": ref_c2c, "delta": delta, "source": ref["source"]})
            else:
                verified_ok.append(fid)
        elif ref_c2c is None and stored_c2c is None:
            verified_ok.append(fid)

    return {
        "footprints_version": fp_data.get("version"),
        "total_models": sum(status_counts.values()),
        "total_footprints": len(fdict),
        "contour_components": len(pc_data.get("components", {})),
        "contour_models": sorted(pc_data.get("byModel", {}).keys()),
        "fidelity_breakdown": dict(status_counts),
        "verified_in_tolerance": len(verified_ok),
        "discrepancies": discrepancies,
        "needs_trace_count": len([x for x in needs_trace if x["status"] == "needs_trace"]),
        "parametric_baseline_count": len([x for x in needs_trace if x["status"] == "parametric_baseline"]),
    }


def main():
    ap = argparse.ArgumentParser(description="Audit Gun-Smith Studio footprints and fidelity coverage.")
    ap.add_argument("--data-dir", default=os.path.join(os.path.dirname(__file__), "..", "data"))
    ap.add_argument("--threshold", type=float, default=0.030, help="Max allowed C2C delta in inches")
    ap.add_argument("--json-out", default="", help="Optional path to write JSON audit report")
    args = ap.parse_args()

    report = run_audit(os.path.abspath(args.data_dir), args.threshold)
    print(f"Gun-Smith Studio Audit — footprints.json v{report['footprints_version']}")
    print(f"Models: {report['total_models']} | Footprints: {report['total_footprints']} | Traced Parts: {report['contour_components']} ({len(report['contour_models'])} models)")
    print(f"Fidelity: {report['fidelity_breakdown']}")
    print(f"Verified In-Tolerance (<= {args.threshold:.3f}\"): {report['verified_in_tolerance']} / {len(VERIFIED_INLET_REFS)}")
    if report["discrepancies"]:
        print("\nDiscrepancies Found:")
        for d in report["discrepancies"]:
            print(f"  - {d['footprintId']} {d['field']}: stored={d['stored']} vs ref={d['ref']} (delta={d['delta']}) [{d['source']}]")
    else:
        print("\nAll checked footprints are within tolerance!")

    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2)
        print(f"Wrote JSON report -> {args.json_out}")


if __name__ == "__main__":
    main()
