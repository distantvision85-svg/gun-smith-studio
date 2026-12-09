#!/usr/bin/env python3
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
EXTS = {".png", ".jpg", ".jpeg", ".webp"}
def classify(p, f):
    with Image.open(p) as im:
        w, h, exif = im.size[0], im.size[1], bool(im.getexif())
        a = np.array(im.convert("RGBA"))
    alp = bool(a[:, :, 3].min() < 250)
    rgb = a[:, :, :3].astype(np.float32)
    std = float(np.mean(np.std(np.vstack([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), axis=0)))
    sat = float(np.mean(np.max(rgb, axis=2) - np.min(rgb, axis=2)))
    asp = round(w / max(1, h), 2)
    orig = "patent_drawing" if (f == "patents" or (sat < 12 and std < 28)) else ("studio_cutout" if (alp or std < 18) else ("user_photo" if exif else "web_photo"))
    role = "bare_stock_side" if f in ("stocks", "stock_style_examples") else ("patent_blueprint" if f == "patents" else ("full_rifle_side" if asp >= 2.1 else "part_closeup"))
    return {"path": p.as_posix(), "file": p.name, "w": w, "h": h, "aspect": asp, "hasExif": exif, "hasAlpha": alp, "bgStd": round(std, 1), "origin": orig, "role": role, "status": "unprocessed", "epistemic": "indexed", "contributions": []}
def build_index(refs="refs", out="data/ref_collections.json"):
    root, cols, cnt = Path(refs), {}, {"total": 0, "byOrigin": {}, "byRole": {}}
    for img in sorted(root.rglob("*")):
        if not img.is_file() or img.suffix.lower() not in EXTS or "_qa" in img.parts: continue
        rel = img.relative_to(root); f = rel.parts[0] if len(rel.parts) > 1 else "_root"
        try: m = classify(img, f)
        except Exception: continue
        cols.setdefault(f, []).append(m); cnt["total"] += 1
        cnt["byOrigin"][m["origin"]] = cnt["byOrigin"].get(m["origin"], 0) + 1
        cnt["byRole"][m["role"]] = cnt["byRole"].get(m["role"], 0) + 1
    by_id = {}
    if Path("data/index.json").exists():
        import re
        norm = lambda x: re.sub(r"[^a-z0-9]", "", x.lower())
        nmap = {norm(k): k for k in cols if k not in ("stocks", "stock_style_examples", "patents")}
        for m in json.load(open("data/index.json", encoding="utf-8")).get("models", []):
            mid = m.get("id", ""); n = norm(mid)
            hit = mid if mid in cols else nmap.get(n)
            if not hit:
                for nk, fk in nmap.items():
                    if len(nk) >= 4 and (n.startswith(nk) or nk.startswith(n)): hit = fk; break
            if hit: by_id[mid] = hit
    raw_base = "https://raw.githubusercontent.com/distantvision85-svg/gun-smith-studio/main/"
    with open(out, "w", encoding="utf-8") as fp: json.dump({"version": "1.1", "rawBase": raw_base, "summary": {**cnt, "mappedModels": len(by_id)}, "byModelId": by_id, "collections": cols}, fp, indent=2)
    print("Indexed", cnt["total"], "images across", len(cols), "collections", cnt["byOrigin"])
if __name__ == "__main__": build_index(sys.argv[1] if len(sys.argv) > 1 else "refs")
