#!/usr/bin/env python3
"""CI validator for Gun-Smith Studio data integrity and syntax."""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []

idx_p = ROOT / "data" / "index.json"
fp_p = ROOT / "data" / "footprints.json"
models_dir = ROOT / "data" / "models"

for req in (idx_p, fp_p):
    if not req.exists():
        errors.append(f"Missing required file: {req}")
    else:
        try:
            json.loads(req.read_text(encoding="utf-8"))
        except Exception as e:
            errors.append(f"Invalid JSON in {req}: {e}")

model_files = sorted(models_dir.glob("*.json")) if models_dir.exists() else []
if not model_files:
    errors.append("No model JSON files found in data/models/")

for mf in model_files:
    try:
        doc = json.loads(mf.read_text(encoding="utf-8"))
        if not doc.get("id"):
            errors.append(f"{mf.name}: missing id")
    except Exception as e:
        errors.append(f"{mf.name}: invalid JSON ({e})")

if errors:
    print(f"CI CHECK FAILED ({len(errors)} error(s)):")
    for err in errors[:30]:
        print("  -", err)
    sys.exit(1)

print(f"CI CHECK PASSED: {len(model_files)} model JSONs + index.json + footprints.json verified.")
