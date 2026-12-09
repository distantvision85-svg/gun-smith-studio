#!/usr/bin/env python3
import json, sys
from pathlib import Path
from extract_stock_dimensions import extract
LEN = {"mannlicher_full": 38.0, "mannlicher_stutzen": 38.0, "military_m95m": 37.5, "fclass_benchrest": 33.5, "mdt_acc_elite": 36.0}
EXTS = {".png", ".jpg", ".jpeg", ".webp"}
def run(dirs=("refs/stocks", "refs/stock_style_examples"), out="data/stock_silhouettes.json", col_p="data/ref_collections.json"):
    d = Path(out); db = json.load(open(d, encoding="utf-8")) if d.exists() else {"version": "2.1", "profiles": {}}
    col = json.load(open(col_p, encoding="utf-8")) if Path(col_p).exists() else None
    profs, ok, sk = db.setdefault("profiles", {}), 0, 0
    for rd in dirs:
        p = Path(rd)
        if not p.exists(): continue
        for img in sorted(p.glob("*")):
            if img.suffix.lower() not in EXTS: continue
            k = img.stem.lower().replace("-", "_")
            try: res = extract(str(img), LEN.get(k, 31.0), qa_out=f"refs/_qa/{k}.png")
            except Exception as e: print(f"ERR  {k}: {e}"); sk += 1; continue
            pr = res["params"]
            is_ch = any(w in k for w in ("chassis","cadex","mdt","krg","xlr","bullpup"))
            v = 3.4 <= pr["buttHeight"] <= 6.3 and 0.6 <= pr["forendDepth"] <= 2.9 and 1.0 <= pr["wristHeight"] <= (4.8 if is_ch else 2.4)
            if col and p.name in col.get("collections", {}):
                for it in col["collections"][p.name]:
                    if it["file"] == img.name:
                        it["status"] = "auto_extracted" if v else "needs_manual_mask"
                        if v and "silhouette_xy" not in it["contributions"]: it["contributions"].append("silhouette_xy")
            if not v: print(f"SKIP {k}: needs_manual_mask {pr}"); sk += 1; continue
            res["source"] = img.as_posix(); profs[k] = res; ok += 1
            print(f"OK   {k}: deg={res['deskewDeg']} flip={res['flipped']} butt={pr['buttHeight']}")
    db["version"] = "2.1"
    with open(d, "w", encoding="utf-8") as f: json.dump(db, f, indent=2)
    if col:
        with open(col_p, "w", encoding="utf-8") as f: json.dump(col, f, indent=2)
    print(f"Done: {ok} updated, {sk} flagged needs_manual_mask")
if __name__ == "__main__": run(tuple(sys.argv[1:]) if len(sys.argv) > 1 else ("refs/stocks", "refs/stock_style_examples"))
