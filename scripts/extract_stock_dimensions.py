#!/usr/bin/env python3
import json, sys, numpy as np
from PIL import Image

def extract(path, length_in=31.0, barrel_r=0.42, flip=False, n=128):
    arr = np.array(Image.open(path).convert("RGBA"))
    if flip: arr = arr[:, ::-1, :]
    if arr[:, :, 3].min() < 250:
        m = arr[:, :, 3] > 128
    else:
        rgb = arr[:, :, :3].astype(np.float32)
        bg = np.median(np.vstack([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), axis=0)
        m = np.linalg.norm(rgb - bg, axis=2) > 28.0
    ys, xs = np.where(m)
    x0, x1 = int(xs.min()), int(xs.max())
    L = max(1, x1 - x0)
    us = np.linspace(0.0, 1.0, n)
    top, bot = np.zeros(n), np.zeros(n)
    for i, u in enumerate(us):
        col = np.where(m[:, min(m.shape[1]-1, max(0, int(round(x0 + u*L))))])[0]
        top[i], bot[i] = (col.min(), col.max()) if len(col) else (top[i-1], bot[i-1])
    f = (us >= 0.62) & (us <= 0.94)
    sl, ic = np.polyfit(us[f]*L, top[f], 1)
    ppi = L / float(length_in)
    yt = -(top - (sl*us*L + ic)) / ppi - barrel_r
    yb = -(bot - (sl*us*L + ic)) / ppi - barrel_r
    at = lambda u: int(round(u*(n-1)))
    rec = slice(at(0.50), at(0.62))
    p = {
        "dropComb": round(float(-np.max(yt[at(0.18):at(0.32)])), 2),
        "dropHeel": round(float(-yt[at(0.02)]), 2),
        "buttHeight": round(float(yt[at(0.02)] - yb[at(0.02)]), 2),
        "wristHeight": round(float(np.min(yt[at(0.34):at(0.44)] - yb[at(0.34):at(0.44)])), 2),
        "gripDepth": round(max(0.0, float(np.median(yb[rec]) - np.min(yb[at(0.34):at(0.48)]))), 2),
        "receiverStockDepth": round(float(np.median(yt[rec] - yb[rec])), 2),
        "forendDepth": round(float(np.median(yt[f] - yb[f])), 2)
    }
    st = [{"u": round(float(u), 4), "yTop": round(float(a), 3), "yBot": round(float(b), 3)} for u, a, b in zip(us, yt, yb)]
    return {"datum": "bore_centerline_in", "bareStockValid": True, "stockLengthIn": length_in, "params": p, "stations": st}

if __name__ == "__main__":
    print(json.dumps(extract(sys.argv[1], float(sys.argv[2]) if len(sys.argv)>2 else 31.0), indent=2))
