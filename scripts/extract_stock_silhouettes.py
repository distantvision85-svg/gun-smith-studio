#!/usr/bin/env python3
"""Extract 128-station normalized (yTop, yBot) stock profiles from side-view photos.
Usage: python3 scripts/extract_stock_silhouettes.py --input refs/stocks --out data/stock_silhouettes.json
"""
import argparse, json, pathlib
import cv2, numpy as np

def extract_128_stations(img_path: pathlib.Path, n_stations: int = 128) -> dict:
    img = cv2.imread(str(img_path))
    if img is None:
        raise ValueError(f"Could not read image: {img_path}")
    h, w = img.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    rect = (int(w * 0.03), int(h * 0.05), int(w * 0.94), int(h * 0.90))
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, rect, bgd, fgd, 5, cv2.GC_INIT_WITH_RECT)
    bin_mask = np.where((mask == 2) | (mask == 0), 0, 255).astype(np.uint8)
    contours, _ = cv2.findContours(bin_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not contours:
        raise ValueError(f"No silhouette contour found in {img_path.name}")
    largest = max(contours, key=cv2.contourArea)
    clean = np.zeros((h, w), np.uint8)
    cv2.drawContours(clean, [largest], -1, 255, thickness=cv2.FILLED)
    x0, y0, bw, bh = cv2.boundingRect(largest)
    stations = []
    for i in range(n_stations):
        u = i / (n_stations - 1)
        px = min(x0 + bw - 1, max(x0, int(round(x0 + u * (bw - 1)))))
        ys = np.where(clean[:, px] > 0)[0]
        if len(ys) == 0:
            continue
        y_top = round(float((y0 + bh / 2.0 - ys.min()) / bw), 5)
        y_bot = round(float((y0 + bh / 2.0 - ys.max()) / bw), 5)
        stations.append({"u": round(u, 5), "yTop": y_top, "yBot": y_bot})
    return {"source": img_path.name, "aspect": round(bh / max(bw, 1), 4), "stations": stations}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="refs/stocks", help="Folder of side-view stock photos")
    ap.add_argument("--out", default="data/stock_silhouettes.json")
    args = ap.parse_args()
    in_dir = pathlib.Path(args.input)
    profiles = {}
    for p in sorted(in_dir.glob("*")):
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            profiles[p.stem.lower()] = extract_128_stations(p)
            print(f"Extracted 128 stations: {p.stem}")
    out_p = pathlib.Path(args.out)
    out_p.write_text(json.dumps({"version": "1.0", "profiles": profiles}, indent=2), encoding="utf-8")
    print(f"Wrote {len(profiles)} stock profiles -> {out_p}")

if __name__ == "__main__":
    main()
