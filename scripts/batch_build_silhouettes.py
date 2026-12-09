#!/usr/bin/env python3
import json, sys
from pathlib import Path
from extract_stock_dimensions import extract

LEN_MAP = {"mannlicher_full": 38.0, "military_m95m": 37.5, "fclass_benchrest": 33.5, "mdt_acc_elite": 36.0}

def run(ref_dir, out_json="data/stock_silhouettes.json"):
    d = Path(out_json)
    if d.exists():
        with open(d, "r", encoding="utf-8") as f: db = json.load(f)
    else:
        db = {"version": "2.0", "profiles": {}}
    profs = db.setdefault("profiles", {})
    ok, skip = 0, 0
    for img in sorted(Path(ref_dir).glob("*")):
        if img.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}: continue
        key = img.stem.lower().replace("-", "_")
        res = extract(str(img), LEN_MAP.get(key, 31.0))
        bh, fd = res["params"]["buttHeight"], res["params"]["forendDepth"]
        if not (3.4 <= bh <= 6.2 and 0.6 <= fd <= 2.8):
            print(f"SKIP {key}: out-of-range butt={bh} forend={fd}")
            skip += 1; continue
        res["source"] = img.name
        profs[key] = res
        print(f"OK   {key}: {res['params']}")
        ok += 1
    db["version"] = "2.0"
    with open(d, "w", encoding="utf-8") as f: json.dump(db, f, indent=2)
    print(f"Done: {ok} updated, {skip} skipped -> {out_json}")

if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else "assets/stock_refs")
