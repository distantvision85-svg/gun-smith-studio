#!/usr/bin/env python3
"""Extract level, butt-left, bare-stock 128-station profiles from side-view photos.
Usage: python3 scripts/extract_stock_silhouettes.py --input refs/stocks --out data/stock_silhouettes.json
"""
import argparse, json, math, pathlib
import cv2, numpy as np

def level_mask_pca(mask: np.ndarray) -> np.ndarray:
    ys, xs = np.where(mask > 0)
    pts = np.column_stack((xs, ys)).astype(np.float64)
    mean = pts.mean(axis=0)
    cov = np.cov((pts - mean).T)
    vals, vecs = np.linalg.eigh(cov)
    major = vecs[:, np.argmax(vals)]
    angle_deg = math.degrees(math.atan2(major[1], major[0]))
    if angle_deg > 90: angle_deg -= 180
    if angle_deg < -90: angle_deg += 180
    h, w = mask.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle_deg, 1.0)
    return cv2.warpAffine(mask, M, (w, h), flags=cv2.INTER_NEAREST)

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
    clean = level_mask_pca(clean)

    # Auto-orient butt-left (taller end at u=0)
    nz = cv2.findNonZero(clean)
    x0, y0, bw, bh = cv2.boundingRect(nz)
    left_h = np.count_nonzero(clean[:, x0:x0 + max(1, bw // 8)])
    right_h = np.count_nonzero(clean[:, x0 + bw - max(1, bw // 8):x0 + bw])
    if right_h > left_h * 1.1:
        clean = cv2.flip(clean, 1)
        x0, y0, bw, bh = cv2.boundingRect(cv2.findNonZero(clean))

    aspect = round(bh / max(bw, 1), 4)
    bare_stock_valid = (0.12 <= aspect <= 0.30)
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
    return {"source": img_path.name, "aspect": aspect, "bareStockValid": bare_stock_valid, "stations": stations}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", default="refs/stocks")
    ap.add_argument("--out", default="data/stock_silhouettes.json")
    args = ap.parse_args()
    profiles = {}
    for p in sorted(pathlib.Path(args.input).glob("*")):
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp"):
            prof = extract_128_stations(p)
            profiles[p.stem.lower()] = prof
            tag = "OK" if prof["bareStockValid"] else f"FLAG(aspect={prof['aspect']})"
            print(f"{p.stem:20s} -> 128 stations [{tag}]")
    out_p = pathlib.Path(args.out)
    out_p.write_text(json.dumps({"version": "2.0", "profiles": profiles}, indent=2), encoding="utf-8")
    print(f"Wrote {len(profiles)} leveled butt-left profiles -> {out_p}")

if __name__ == "__main__":
    main()
